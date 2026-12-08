const test = require('node:test');
const assert = require('node:assert/strict');

process.env.S3_PUBLIC_URL = 'https://enyagasambu.rw/minio/nmo-images/';

const pool = require('../src/config/db');
const { approve, assign } = require('../src/controllers/taxAdvisoryController');

const SPECIALIST_ROLE = 'Tax Advisory Client Support Specialist';

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function createConn(handlers) {
  const calls = { queries: [], committed: 0, rolledBack: 0, released: false };
  const conn = {
    calls,
    async beginTransaction() {},
    async commit() { calls.committed += 1; },
    async rollback() { calls.rolledBack += 1; },
    release() { calls.released = true; },
    async query(sql, params) {
      calls.queries.push({ sql, params });
      for (const handler of handlers) {
        const result = handler(sql, params);
        if (result !== undefined) return result;
      }
      if (sql.startsWith('UPDATE advisory_requests')) return [{ affectedRows: 1 }, []];
      if (sql.includes('advisory_request_status_history')) return [{ insertId: 1 }, []];
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
  return conn;
}

function installPool(t, conn) {
  const originalGetConnection = pool.getConnection;
  const originalQuery = pool.query;
  t.after(() => {
    pool.getConnection = originalGetConnection;
    pool.query = originalQuery;
  });
  pool.getConnection = async () => conn;
  pool.query = async (sql) => {
    if (sql.includes('INSERT INTO notifications')) return [{ insertId: 1 }, []];
    throw new Error(`Unexpected pool query: ${sql}`);
  };
}

function handlesRequest(row) {
  return (sql) => (sql.includes('FROM advisory_requests') && sql.includes('FOR UPDATE') ? [[row], []] : undefined);
}

function handlesSpecialist(id, username) {
  return (sql) => (sql.includes('FROM staff') && sql.includes('executive_role') ? [[{ id, username }], []] : undefined);
}

function handlesStaffName(name) {
  return (sql) => (sql.includes('SELECT username FROM staff WHERE id = ?') ? [[{ username: name }], []] : undefined);
}

test('approve assigns a request that has not been approved yet', async (t) => {
  const conn = createConn([
    handlesRequest({ id: 7, reference: 'TAX-2026-000001', full_name: 'Aline', status: 'new', approved_at: null, assigned_to: null }),
    handlesSpecialist(31, 'advisor.one'),
  ]);
  installPool(t, conn);

  const res = createResponse();
  await approve(
    { params: { id: '7' }, body: { specialistId: 31 }, user: { id: 1, role: 'admin' } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(conn.calls.committed, 1);

  const update = conn.calls.queries.find(({ sql }) => sql.startsWith('UPDATE advisory_requests'));
  assert.ok(update.sql.includes('approved_at = NOW()'), 'unapproved request must be approved');
  assert.deepEqual(update.params, ['approved', 31, 1, 7]);

  const history = conn.calls.queries.find(({ sql }) => sql.includes('advisory_request_status_history'));
  assert.equal(history.params[2], 'approved');
  assert.match(history.params[3], /Approved and assigned to advisor\.one/);
});

test('approve reassigns an already approved request to another specialist', async (t) => {
  const conn = createConn([
    handlesRequest({ id: 7, reference: 'TAX-2026-000001', full_name: 'Aline', status: 'in_progress', approved_at: '2026-12-01 10:00:00', assigned_to: 31 }),
    handlesSpecialist(32, 'advisor.two'),
    handlesStaffName('advisor.one'),
  ]);
  installPool(t, conn);

  const res = createResponse();
  await approve(
    { params: { id: '7' }, body: { specialistId: 32 }, user: { id: 1, role: 'admin' } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.message, 'Request reassigned');
  assert.deepEqual(res.body.assignedTo, { id: 32, name: 'advisor.two' });
  assert.equal(conn.calls.committed, 1);

  const updates = conn.calls.queries.filter(({ sql }) => sql.startsWith('UPDATE advisory_requests'));
  assert.equal(updates.length, 1, 'reassignment must not rewrite approval columns');
  assert.ok(!updates[0].sql.includes('approved_at'), 'approval timestamp must be preserved');
  assert.deepEqual(updates[0].params, [32, 7]);

  const history = conn.calls.queries.find(({ sql }) => sql.includes('advisory_request_status_history'));
  assert.equal(history.params[3], 'Reassigned from advisor.one to advisor.two');
});

test('approve is idempotent when the specialist is unchanged', async (t) => {
  const conn = createConn([
    handlesRequest({ id: 7, reference: 'TAX-2026-000001', full_name: 'Aline', status: 'approved', approved_at: '2026-12-01 10:00:00', assigned_to: 31 }),
    handlesSpecialist(31, 'advisor.one'),
    handlesStaffName('advisor.one'),
  ]);
  installPool(t, conn);

  const res = createResponse();
  await approve(
    { params: { id: '7' }, body: { specialistId: 31 }, user: { id: 1, role: 'admin' } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.match(res.body.message, /already approved/);
  assert.equal(conn.calls.queries.filter(({ sql }) => sql.startsWith('UPDATE advisory_requests')).length, 0);
  assert.equal(conn.calls.committed, 0);
});

test('assign moves a request without silently approving it', async (t) => {
  const conn = createConn([
    handlesRequest({ reference: 'TAX-2026-000001', full_name: 'Aline', status: 'new', assigned_to: null }),
    handlesSpecialist(31, 'advisor.one'),
  ]);
  installPool(t, conn);

  const res = createResponse();
  await assign(
    { params: { id: '7' }, body: { staffId: 31 }, user: { id: 1, role: 'admin' } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(conn.calls.committed, 1);

  const update = conn.calls.queries.find(({ sql }) => sql.startsWith('UPDATE advisory_requests'));
  assert.ok(!update.sql.includes('approved_at'), 'assigning must not approve the request');
  assert.ok(!update.sql.includes('status ='), 'assigning must not change status');
  assert.deepEqual(update.params, [31, 7]);
});

test('assign repeatedly keeps one specialist and records the previous owner', async (t) => {
  const conn = createConn([
    handlesRequest({ reference: 'TAX-2026-000001', full_name: 'Aline', status: 'approved', assigned_to: 31 }),
    handlesSpecialist(32, 'advisor.two'),
    handlesStaffName('advisor.one'),
  ]);
  installPool(t, conn);

  const res = createResponse();
  await assign(
    { params: { id: '7' }, body: { staffId: 32 }, user: { id: 1, role: 'admin' } },
    res
  );

  assert.equal(res.statusCode, 200);
  const history = conn.calls.queries.find(({ sql }) => sql.includes('advisory_request_status_history'));
  assert.equal(history.params[3], 'Reassigned from advisor.one to advisor.two');
});

test('assign ignores a no-op request to the same specialist', async (t) => {
  const conn = createConn([
    handlesRequest({ reference: 'TAX-2026-000001', full_name: 'Aline', status: 'approved', assigned_to: 31 }),
    handlesSpecialist(31, 'advisor.one'),
  ]);
  installPool(t, conn);

  const res = createResponse();
  await assign(
    { params: { id: '7' }, body: { staffId: 31 }, user: { id: 1, role: 'admin' } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(conn.calls.queries.filter(({ sql }) => sql.startsWith('UPDATE advisory_requests')).length, 0);
  assert.equal(conn.calls.committed, 0);
});

test('assign rejects a staff member who is not a tax advisory specialist', async (t) => {
  const conn = createConn([
    handlesRequest({ reference: 'TAX-2026-000001', full_name: 'Aline', status: 'new', assigned_to: null }),
    (sql) => (sql.includes('FROM staff') ? [[], []] : undefined),
  ]);
  installPool(t, conn);

  const res = createResponse();
  await assign(
    { params: { id: '7' }, body: { staffId: 99 }, user: { id: 1, role: 'admin' } },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, new RegExp(SPECIALIST_ROLE));
  assert.equal(conn.calls.committed, 0);
});
