const test = require('node:test');
const assert = require('node:assert/strict');

const pool = require('../src/config/db');
const { resolveActiveClaims } = require('../src/services/authSessionService');

test('resolveActiveClaims refreshes staff permissions from an active staff record', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  pool.query = async () => [[{
    id: 9,
    username: 'ceo',
    email: 'ceo@example.com',
    phone: '0788000000',
    role: 'admin',
    executive_role: 'CEO',
  }]];

  const claims = await resolveActiveClaims({
    id: 9,
    is_staff: true,
    role: 'moderator',
    executive_role: 'CFO',
  });

  assert.equal(claims.role, 'admin');
  assert.equal(claims.executive_role, 'CEO');
  assert.equal(claims.username, 'ceo');
});

test('resolveActiveClaims rejects disabled staff sessions', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });
  pool.query = async () => [[]];

  await assert.rejects(
    resolveActiveClaims({ id: 9, is_staff: true, role: 'admin' }),
    /inactive/
  );
});

test('resolveActiveClaims leaves marketplace user claims unchanged', async () => {
  const claims = { id: 7, role: 'user' };
  assert.equal(await resolveActiveClaims(claims), claims);
});
