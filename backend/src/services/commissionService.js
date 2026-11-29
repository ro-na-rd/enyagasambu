'use strict';

const pool = require('../config/db');

/**
 * Commission tier calculation.
 * Bracket method: the whole amount takes the rate of the bracket it falls in.
 * Round half up to whole RWF.
 */
function calculateCommission(dealType, amount) {
  if (!amount || amount < 0) return { rate_percent: 0, commission_amount: 0 };

  const amountNum = parseFloat(amount);
  let ratePercent = 0;

  if (dealType === 'rent') {
    // RENT tiers
    if (amountNum >= 0 && amountNum < 100000) ratePercent = 10;
    else if (amountNum >= 100000 && amountNum < 300000) ratePercent = 7;
    else if (amountNum >= 300000 && amountNum < 600000) ratePercent = 6;
    else if (amountNum >= 600000 && amountNum < 1000000) ratePercent = 5;
    else if (amountNum >= 1000000 && amountNum < 5000000) ratePercent = 4;
    else if (amountNum >= 5000000) ratePercent = 3;
  } else if (dealType === 'sale') {
    // SALES tiers
    if (amountNum >= 0 && amountNum < 300000) ratePercent = 5;
    else if (amountNum >= 300000 && amountNum < 1000000) ratePercent = 4;
    else if (amountNum >= 1000000 && amountNum < 3000000) ratePercent = 3;
    else if (amountNum >= 3000000 && amountNum < 5000000) ratePercent = 3; // provisional
    else if (amountNum >= 5000000 && amountNum < 10000000) ratePercent = 2.5;
    else if (amountNum >= 10000000) ratePercent = 2;
  }

  // Round half up to whole RWF
  const commissionAmount = Math.round(amountNum * (ratePercent / 100));

  return { rate_percent: ratePercent, commission_amount: commissionAmount };
}

/**
 * Calculate commission for a listing and store it in the commissions table.
 * Returns the commission object.
 */
async function calculateAndStoreCommission(listingId, dealType, dealAmount, tierVersion = 1) {
  const { rate_percent, commission_amount } = calculateCommission(dealType, dealAmount);

  await pool.query(
    `INSERT INTO commissions (listing_id, deal_type, deal_amount, rate_percent, commission_amount, tier_version, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [listingId, dealType, dealAmount, rate_percent, commission_amount, tierVersion]
  );

  return { listingId, dealType, dealAmount, rate_percent, commission_amount, tierVersion, status: 'pending' };
}

module.exports = {
  calculateCommission,
  calculateAndStoreCommission,
};
