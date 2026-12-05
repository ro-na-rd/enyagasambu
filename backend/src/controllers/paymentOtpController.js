const crypto = require('crypto');
const pool = require('../config/db');
const { sendSms } = require('../services/smsService');
const { loadCategoryFields, sanitizeAttributes } = require('../services/categoryFieldsService');
const { computeAuctionWindow } = require('../services/auctionPricing');
const { logger } = require('../config/logger');
const { normalizeRwandaPhone: normalizePhone } = require('../utils/phone');

const OTP_TTL_MINUTES = 5;
const MAX_OTP_ATTEMPTS = 3;

function generateCode() {
  return crypto.randomInt(100000, 999999).toString();
}

function generateRenewalToken() {
  return crypto.randomBytes(6).toString('hex').toUpperCase();
}

function resolvePaymentOwner(payment, payload, user) {
  const paymentOwnerId = Number(payload.user_id);
  if (Number.isInteger(paymentOwnerId) && paymentOwnerId > 0) {
    if (!user || Number(user.id) !== paymentOwnerId) {
      return { error: 'Sign in to the account that started this payment' };
    }
    return { userId: paymentOwnerId };
  }

  if (!user) return { userId: null };

  const paymentPhone = normalizePhone(payment.phone || '');
  const accountPhone = normalizePhone(user.phone || '');
  if (!paymentPhone || paymentPhone !== accountPhone) {
    return { error: 'Sign in with the account that matches the payment phone number' };
  }

  return { userId: user.id };
}

async function createRenewalToken(conn, listingId, sellerPhone, expiresAt) {
  const validFrom = new Date(expiresAt.getTime() - 24 * 60 * 60 * 1000);
  const tokenExpiresAt = new Date(validFrom.getTime() + 48 * 60 * 60 * 1000);
  const token = generateRenewalToken();
  await conn.query(
    'INSERT INTO renewal_tokens (listing_id, seller_phone, token, valid_from, expires_at) VALUES (?, ?, ?, ?, ?)',
    [listingId, sellerPhone, token, validFrom, tokenExpiresAt]
  );
  return token;
}

exports.sendPaymentOtp = async (req, res) => {
  const { referenceId } = req.body;
  if (!referenceId) return res.status(400).json({ message: 'referenceId is required' });

  try {
    const [[payment]] = await pool.query(
      "SELECT * FROM payments WHERE provider_ref = ? AND type IN ('listing_token','auction_token')",
      [referenceId]
    );
    if (!payment) return res.status(404).json({ message: 'Payment record not found' });
    if (payment.status !== 'verified') {
      return res.status(400).json({ message: 'Payment has not been verified yet' });
    }

    const phone = normalizePhone(payment.phone);
    if (!phone) return res.status(400).json({ message: 'Phone number not found on payment' });

    await pool.query(
      'UPDATE payment_otps SET verified = 1 WHERE payment_id = ? AND verified = 0',
      [payment.id]
    );

    const code = generateCode();
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    await pool.query(
      'INSERT INTO payment_otps (payment_id, phone, code, expires_at) VALUES (?, ?, ?, ?)',
      [payment.id, phone, code, expiresAt]
    );

    const message = `Your NMO verification code is: ${code}. This code expires in ${OTP_TTL_MINUTES} minutes. Do not share this code with anyone.`;
    await sendSms(phone, message);

    return res.json({ message: `Verification code sent to ${phone}` });
  } catch (err) {
    logger.error('[Payment OTP send error]', err);
    return res.status(500).json({ message: 'Failed to send verification code' });
  }
};

exports.verifyPaymentOtp = async (req, res) => {
  const { referenceId, code } = req.body;
  if (!referenceId || !code) return res.status(400).json({ message: 'referenceId and code are required' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[payment]] = await conn.query(
      "SELECT * FROM payments WHERE provider_ref = ? AND type IN ('listing_token','auction_token') FOR UPDATE",
      [referenceId]
    );
    if (!payment) {
      await conn.rollback();
      return res.status(404).json({ message: 'Payment record not found' });
    }

    if (payment.status === 'confirmed') {
      await conn.rollback();
      return res.status(400).json({ message: 'This payment has already been used' });
    }

    if (payment.status !== 'verified') {
      await conn.rollback();
      return res.status(400).json({ message: 'Payment has not been verified yet' });
    }

    const [[otp]] = await conn.query(
      `SELECT id FROM payment_otps
       WHERE payment_id = ? AND code = ? AND verified = 0 AND expires_at > NOW()
       FOR UPDATE`,
      [payment.id, code]
    );

    if (!otp) {
      const [[lastOtp]] = await conn.query(
        'SELECT id FROM payment_otps WHERE payment_id = ? AND verified = 0 ORDER BY id DESC LIMIT 1 FOR UPDATE',
        [payment.id]
      );
      if (lastOtp) {
        await conn.query('UPDATE payment_otps SET attempts = attempts + 1 WHERE id = ?', [lastOtp.id]);
        const [[withAttempts]] = await conn.query(
          'SELECT attempts FROM payment_otps WHERE id = ?',
          [lastOtp.id]
        );
        if (withAttempts.attempts >= MAX_OTP_ATTEMPTS) {
          await conn.rollback();
          return res.status(429).json({ message: 'Too many incorrect attempts. Request a new code.', locked: true });
        }
      }
      const [[expiredOtp]] = await conn.query(
        'SELECT id FROM payment_otps WHERE payment_id = ? AND code = ? AND verified = 0',
        [payment.id, code]
      );
      await conn.rollback();
      if (expiredOtp) {
        return res.status(400).json({ message: 'Verification code expired. Request a new code.' });
      }
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    await conn.query('UPDATE payment_otps SET verified = 1 WHERE id = ?', [otp.id]);

    const payload = payment.payload ? JSON.parse(payment.payload) : {};

    const owner = resolvePaymentOwner(payment, payload, req.user);
    if (owner.error) {
      await conn.rollback();
      return res.status(403).json({ message: owner.error });
    }

    let userId = owner.userId;
    if (userId) {
      userId = Number(userId);
    } else {
      const guestName = payload.guest_name || 'Guest';
      const guestPhone = normalizePhone(payload.guest_phone || '');
      if (!guestPhone) {
        await conn.rollback();
        return res.status(400).json({ message: 'Guest phone is required' });
      }
      const [[existingUser]] = await conn.query(
        'SELECT id FROM users WHERE phone = ? LIMIT 1 FOR UPDATE',
        [guestPhone]
      );
      if (existingUser) {
        userId = existingUser.id;
      } else {
        const [result] = await conn.query(
          'INSERT INTO users (name, phone, password_hash, role) VALUES (?, ?, ?, ?)',
          [guestName, guestPhone, crypto.randomBytes(32).toString('hex'), 'user']
        );
        userId = result.insertId;
      }
    }

    const durationDays = payload.duration_days || (payment.type === 'auction_token' ? 7 : 3);
    const categoryFields = await loadCategoryFields(payload.category_id, conn);
    const { values: attributes } = sanitizeAttributes(categoryFields, payload.attributes);
    const attributesJson = Object.keys(attributes).length ? JSON.stringify(attributes) : null;

    let listingId;
    let expiresAt;

    if (payment.type === 'auction_token') {
      const window = computeAuctionWindow(durationDays);
      expiresAt = window.expires_at;
      const reserve = payload.reserve_price !== undefined && payload.reserve_price !== null && payload.reserve_price !== ''
        ? Number(payload.reserve_price)
        : null;
      const [auctionResult] = await conn.query(
        `INSERT INTO listings
           (user_id, category_id, title, description, price, price_type, currency, location,
            listing_type, attributes, status, expires_at, auction_start, minimum_increment,
            reserve_price, anti_sniping, sniping_window)
         VALUES (?, ?, ?, ?, ?, 'fixed', ?, ?, 'auction', ?, 'active', ?, ?, ?, ?, ?, ?)`,
        [
          userId, payload.category_id, payload.title, payload.description, payload.starting_price,
          payload.currency || 'RWF', payload.location || 'Kigali', attributesJson, expiresAt,
          window.auction_start, payload.minimum_increment, reserve,
          payload.anti_sniping ? 1 : 0, payload.sniping_window || 30,
        ]
      );
      listingId = auctionResult.insertId;
    } else {
      expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
      const [listingResult] = await conn.query(
        `INSERT INTO listings (user_id, category_id, title, description, price, price_type, currency, location, listing_type, attributes, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, payload.category_id, payload.title, payload.description, payload.price, payload.price_type, payload.currency || 'RWF', payload.location, payload.listing_type, attributesJson, expiresAt]
      );
      listingId = listingResult.insertId;
    }

    if (payload.images?.length) {
      const imageValues = payload.images.map((imageUrl, i) => [listingId, imageUrl, i === 0]);
      await conn.query('INSERT INTO listing_images (listing_id, image_url, is_primary) VALUES ?', [imageValues]);
    }

    await conn.query('UPDATE payments SET status = ?, listing_id = ? WHERE id = ?', ['confirmed', listingId, payment.id]);

    const sellerPhone = req.user ? normalizePhone(req.user.phone) : normalizePhone(payload.guest_phone || '');
    if (sellerPhone) {
      await createRenewalToken(conn, listingId, sellerPhone, expiresAt);
    }

    await conn.commit();

    if (sellerPhone) {
      sendSms(sellerPhone, 'Your post has been published successfully. Thank you for using our platform.').catch(() => {});
    }

    if (payment.type === 'auction_token') {
      return res.json({ auctionId: listingId, listingId, message: 'Auction published successfully' });
    }

    return res.json({ listingId, message: 'Post published successfully' });
  } catch (err) {
    await conn.rollback();
    logger.error('[Payment OTP verify error]', err);
    return res.status(500).json({ message: 'Server error' });
  } finally {
    conn.release();
  }
};

exports.resolvePaymentOwner = resolvePaymentOwner;

exports.resendPaymentOtp = async (req, res) => {
  const { referenceId } = req.body;
  if (!referenceId) return res.status(400).json({ message: 'referenceId is required' });

  try {
    const [[payment]] = await pool.query(
      "SELECT * FROM payments WHERE provider_ref = ? AND type IN ('listing_token','auction_token')",
      [referenceId]
    );
    if (!payment) return res.status(404).json({ message: 'Payment record not found' });
    if (payment.status !== 'verified') {
      return res.status(400).json({ message: 'Payment has not been verified yet' });
    }

    const phone = normalizePhone(payment.phone);
    if (!phone) return res.status(400).json({ message: 'Phone number not found' });

    await pool.query(
      'UPDATE payment_otps SET verified = 1 WHERE payment_id = ? AND verified = 0',
      [payment.id]
    );

    const code = generateCode();
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    await pool.query(
      'INSERT INTO payment_otps (payment_id, phone, code, expires_at) VALUES (?, ?, ?, ?)',
      [payment.id, phone, code, expiresAt]
    );

    const message = `Your NMO verification code is: ${code}. This code expires in ${OTP_TTL_MINUTES} minutes. Do not share this code with anyone.`;
    await sendSms(phone, message);

    return res.json({ message: `New verification code sent to ${phone}` });
  } catch (err) {
    logger.error('[Payment OTP resend error]', err);
    return res.status(500).json({ message: 'Failed to resend verification code' });
  }
};
