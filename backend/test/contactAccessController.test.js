const test = require('node:test');
const assert = require('node:assert/strict');

const pool = require('../src/config/db');
const { getContact, verifyOtp } = require('../src/controllers/contactAccessController');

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

test('getContact only checks unlock records owned by the authenticated buyer', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  const queries = [];
  pool.query = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes('SELECT id, user_id FROM listings')) return [[{ id: 42, user_id: 9 }], []];
    if (sql.includes('FROM contact_access_payments')) return [[], []];
    if (sql.includes('FROM contact_unlocks')) return [[], []];
    throw new Error(`Unexpected query: ${sql}`);
  };

  const res = createResponse();
  await getContact({ params: { listingId: '42' }, user: { id: 11 } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { unlocked: false });
  const legacyUnlockQuery = queries.find(({ sql }) => sql.includes('FROM contact_unlocks'));
  assert.deepEqual(legacyUnlockQuery.params, ['42', 11]);
});

test('verifyOtp persists an incorrect attempt so the three-attempt lock can work', async (t) => {
  const originalGetConnection = pool.getConnection;
  t.after(() => { pool.getConnection = originalGetConnection; });

  const calls = { commit: 0, rollback: 0, updates: [] };
  const connection = {
    beginTransaction: async () => {},
    query: async (sql, params) => {
      if (sql.includes('SELECT * FROM contact_access_payments')) {
        return [[{
          id: 7,
          status: 'verified',
          otp_code: '123456',
          otp_attempts: 1,
          otp_expires_at: new Date(Date.now() + 60_000),
        }], []];
      }
      if (sql.includes('UPDATE contact_access_payments SET otp_attempts')) {
        calls.updates.push(params);
        return [{ affectedRows: 1 }, []];
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
    commit: async () => { calls.commit += 1; },
    rollback: async () => { calls.rollback += 1; },
    release: () => {},
  };
  pool.getConnection = async () => connection;

  const res = createResponse();
  await verifyOtp({ body: { referenceId: 'payment-ref', code: '000000' } }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /1 attempt\(s\) remaining/);
  assert.deepEqual(calls.updates, [[7]]);
  assert.equal(calls.commit, 1);
  assert.equal(calls.rollback, 0);
});
