const test = require('node:test');
const assert = require('node:assert/strict');

const pool = require('../src/config/db');
const { updateProfile, updateStaffEmail } = require('../src/controllers/executiveController');

const TAX_ROLE = 'Tax Advisory Client Support Specialist';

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

function staffUser(overrides = {}) {
  return {
    id: 2,
    role: 'moderator',
    is_staff: true,
    executive_role: TAX_ROLE,
    ...overrides,
  };
}

test('tax advisors cannot change their own email through updateProfile', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  const statements = [];
  pool.query = async (sql) => {
    statements.push(sql);
    if (sql.includes('SELECT id, email FROM staff WHERE id = ?')) {
      return [[{ id: 2, email: 'tax.advisor@enyagasambu.rw' }], []];
    }
    return [[], []];
  };

  const req = { user: staffUser(), body: { name: 'Tax Advisor', email: 'attacker@example.com', phone: '+250 788 000 000' }, headers: {} };
  const res = createResponse();

  await updateProfile(req, res);

  assert.equal(res.statusCode, 403);
  assert.match(res.body.message, /admin, CEO, CTO, or COO/);
  assert.equal(statements.some((sql) => sql.startsWith('UPDATE staff SET')), false);
});

test('tax advisors can update their name and phone while keeping their email', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  const statements = [];
  pool.query = async (sql) => {
    statements.push(sql);
    if (sql.includes('SELECT id, email FROM staff WHERE id = ?')) {
      return [[{ id: 2, email: 'tax.advisor@enyagasambu.rw' }], []];
    }
    if (sql.includes('SELECT id, username, email, phone, role, executive_role FROM staff WHERE id = ?')) {
      return [[{ id: 2, username: 'Tax Advisor', email: 'tax.advisor@enyagasambu.rw', phone: '+250 788 999 000', role: 'moderator', executive_role: TAX_ROLE }], []];
    }
    return [[], []];
  };

  const req = {
    user: staffUser(),
    body: { name: 'Tax Advisor', email: 'tax.advisor@enyagasambu.rw', phone: '+250 788 999 000' },
    headers: {},
  };
  const res = createResponse();

  await updateProfile(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.user.phone, '+250 788 999 000');
  assert.equal(statements.some((sql) => sql.startsWith('UPDATE staff SET')), true);
  assert.equal(statements.some((sql) => sql.includes('WHERE email = ? AND id != ?')), false);
});

test('plain admins can change a staff email', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  const statements = [];
  pool.query = async (sql) => {
    statements.push(sql);
    if (sql.includes('SELECT id, username, email FROM staff WHERE id = ?')) {
      return [[{ id: 2, username: 'tax_advisor_01', email: 'tax.advisor@enyagasambu.rw' }], []];
    }
    return [[], []];
  };

  const req = { user: { id: 1, role: 'admin', is_staff: true, executive_role: null }, params: { id: '2' }, body: { email: 'new.advisor@enyagasambu.rw' }, headers: {} };
  const res = createResponse();

  await updateStaffEmail(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.email, 'new.advisor@enyagasambu.rw');
  assert.equal(statements.some((sql) => sql.startsWith('UPDATE staff SET email = ?')), true);
});

test('updateStaffEmail rejects an email already used by another staff account', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  pool.query = async (sql) => {
    if (sql.includes('SELECT id, username, email FROM staff WHERE id = ?')) {
      return [[{ id: 2, username: 'tax_advisor_01', email: 'tax.advisor@enyagasambu.rw' }], []];
    }
    if (sql.includes('SELECT id FROM staff WHERE email = ? AND id != ?')) {
      return [[{ id: 3 }], []];
    }
    return [[], []];
  };

  const req = { user: { id: 1, role: 'admin', is_staff: true, executive_role: null }, params: { id: '2' }, body: { email: 'tax.advisor2@enyagasambu.rw' }, headers: {} };
  const res = createResponse();

  await updateStaffEmail(req, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /already in use/);
});
