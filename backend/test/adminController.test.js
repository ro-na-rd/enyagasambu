const test = require('node:test');
const assert = require('node:assert/strict');

process.env.S3_PUBLIC_URL = 'https://example.test';

const pool = require('../src/config/db');
const { getAdminListing, toggleListingStatus, bulkUpdateListings } = require('../src/controllers/adminController');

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

test('getAdminListing returns listing details, parsed attributes, and images', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  pool.query = async (sql, params) => {
    if (sql.includes('FROM listings l')) {
      assert.deepEqual(params, ['42']);
      return [[{ id: 42, title: 'Listing', attributes: '{"rooms":"2"}' }], []];
    }
    if (sql.includes('FROM listing_images')) {
      return [[{ id: 7, image_url: 'https://example.test/image.jpg', is_primary: 1 }], []];
    }
    throw new Error(`Unexpected query: ${sql}`);
  };

  const res = createResponse();
  await getAdminListing({ params: { id: '42' } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.listing.attributes, { rooms: '2' });
  assert.equal(res.body.listing.images[0].id, 7);
});

test('getAdminListing returns 404 for a missing listing', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  pool.query = async () => [[], []];

  const res = createResponse();
  await getAdminListing({ params: { id: '42' } }, res);

  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { message: 'Listing not found' });
});

test('toggleListingStatus reposts a listing for the requested number of days', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  const calls = [];
  pool.query = async (sql, params) => {
    calls.push({ sql, params });
    if (sql.startsWith('UPDATE listings')) return [{ affectedRows: 1 }, []];
    if (sql === 'SELECT expires_at FROM listings WHERE id = ?') {
      return [[{ expires_at: '2027-03-10T00:00:00.000Z' }], []];
    }
    throw new Error(`Unexpected query: ${sql}`);
  };

  const res = createResponse();
  await toggleListingStatus({ params: { id: '5' }, body: { status: 'active', duration_days: 30 } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.message, 'Listing reposted for 30 days');
  assert.equal(res.body.expires_at, '2027-03-10T00:00:00.000Z');
  assert.deepEqual(calls[0].params, [30, '5']);
  assert.match(calls[0].sql, /DATE_ADD\(NOW\(\), INTERVAL \? DAY\)/);
});

test('toggleListingStatus defaults to 90 days when no duration is supplied', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  let updateParams = null;
  pool.query = async (sql, params) => {
    if (sql.startsWith('UPDATE listings')) { updateParams = params; return [{ affectedRows: 1 }, []]; }
    return [[{ expires_at: null }], []];
  };

  const res = createResponse();
  await toggleListingStatus({ params: { id: '5' }, body: { status: 'active' } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.message, 'Listing reposted for 90 days');
  assert.deepEqual(updateParams, [90, '5']);
});

test('toggleListingStatus rejects an out-of-range or non-numeric duration', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  let queried = false;
  pool.query = async () => { queried = true; return [[], []]; };

  for (const duration_days of [0, 366, 'abc', 1.5]) {
    const res = createResponse();
    await toggleListingStatus({ params: { id: '5' }, body: { status: 'active', duration_days } }, res);
    assert.equal(res.statusCode, 400, `expected 400 for duration ${duration_days}`);
  }
  assert.equal(queried, false);
});

test('toggleListingStatus leaves expires_at untouched for non-active status changes', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  const calls = [];
  pool.query = async (sql, params) => {
    calls.push({ sql, params });
    return [{ affectedRows: 1 }, []];
  };

  const res = createResponse();
  await toggleListingStatus({ params: { id: '5' }, body: { status: 'sold' } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls[0].params, ['sold', '5']);
  assert.doesNotMatch(calls[0].sql, /expires_at/);
});

test('bulkUpdateListings sets expiry when bulk-activating listings', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  let captured = null;
  pool.query = async (sql, params) => {
    captured = { sql, params };
    return [{ affectedRows: 2 }, []];
  };

  const res = createResponse();
  await bulkUpdateListings({ body: { ids: [1, 2], action: 'status', value: 'active', duration_days: 14 } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.affectedRows, 2);
  assert.match(captured.sql, /expires_at = DATE_ADD\(NOW\(\), INTERVAL \? DAY\)/);
  assert.deepEqual(captured.params, [14, 1, 2]);
});

test('bulkUpdateListings rejects invalid extend duration', async (t) => {
  const originalQuery = pool.query;
  t.after(() => { pool.query = originalQuery; });

  let queried = false;
  pool.query = async () => { queried = true; return [[], []]; };

  const res = createResponse();
  await bulkUpdateListings({ body: { ids: [1], action: 'extend', value: 0 } }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(queried, false);
});
