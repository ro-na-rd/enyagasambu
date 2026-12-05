const test = require('node:test');
const assert = require('node:assert/strict');

const pool = require('../src/config/db');
const { getContact } = require('../src/controllers/contactAccessController');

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
