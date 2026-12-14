const pool = require('../config/db');
const { logger } = require('../config/logger');

const PRICE_KEY_PREFIX = 'listing_duration_';
const FALLBACK_PRICES = { 3: 500, 7: 1000, 30: 3500, 60: 6500, 90: 9000, 180: 17000, 365: 32000 };

function parseDurationPrices(rows) {
  const prices = {};
  (rows || []).forEach((row) => {
    const key = String(row.setting_key || '');
    if (!key.startsWith(PRICE_KEY_PREFIX)) return;
    const days = parseInt(key.slice(PRICE_KEY_PREFIX.length), 10);
    const price = parseInt(row.setting_value, 10);
    if (Number.isInteger(days) && days > 0 && Number.isInteger(price) && price > 0) {
      prices[days] = price;
    }
  });
  return Object.keys(prices).length ? prices : { ...FALLBACK_PRICES };
}

async function getDurationPrices() {
  try {
    const [rows] = await pool.query(
      'SELECT setting_key, setting_value FROM platform_settings WHERE setting_key LIKE ?',
      [`${PRICE_KEY_PREFIX}%`]
    );
    return parseDurationPrices(rows);
  } catch (err) {
    logger.error('Error fetching listing duration prices:', err);
    return { ...FALLBACK_PRICES };
  }
}

function resolveDuration(prices, requested) {
  const days = parseInt(requested, 10);
  if (Number.isInteger(days) && prices[days] != null) return days;
  return Number(Object.keys(prices).sort((a, b) => Number(a) - Number(b))[0] || 3);
}

module.exports = { getDurationPrices, parseDurationPrices, resolveDuration, FALLBACK_PRICES, PRICE_KEY_PREFIX };
