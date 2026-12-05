const { validationResult } = require('express-validator');
const crypto = require('crypto');
const { randomUUID: uuidv4 } = require('crypto');
const pool = require('../config/db');
const { requestToPay, getPaymentStatus } = require('../services/momoService');
const { sendSms } = require('../services/smsService');
const { uploadToS3 } = require('../services/s3Service');
const { notifyAdmins, notifyUser } = require('../services/notificationService');
const { loadCategoryFields, sanitizeAttributes, parseAttributes } = require('../services/categoryFieldsService');
const { logger } = require('../config/logger');
const { normalizeRwandaPhone: normalizePhone, isValidRwandaPhone } = require('../utils/phone');
const { canPostMarketplaceListingForFree } = require('../services/executivePolicyService');
const { getOrCreateStaffMarketplaceUser } = require('../services/marketplaceUserService');
const { sendEmail } = require('../services/emailService');

const LISTING_COST = 400;
const CONNECT_COST = 300;
const LISTING_DAYS = 3;
const BOOST_COST = 200;

async function getListingPrices() {
  try {
    const [rows] = await pool.query('SELECT setting_key, setting_value FROM platform_settings WHERE setting_key LIKE "listing_duration_%"');
    const prices = {};
    rows.forEach(r => {
      const days = r.setting_key.replace('listing_duration_', '').replace('_days', '');
      prices[parseInt(days)] = parseInt(r.setting_value);
    });
    return prices;
  } catch (err) {
    logger.error('Error fetching listing prices from settings:', err);
    return { 3: 500, 7: 1000, 30: 3500 }; // fallback to defaults
  }
}

function generateRenewalToken() {
  return crypto.randomBytes(6).toString('hex').toUpperCase();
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

async function notifyTaxAdvisors(listing) {
  try {
    const [advisors] = await pool.query(
      "SELECT email FROM staff WHERE is_active = 1 AND executive_role = 'Tax Advisory Client Support Specialist' AND email IS NOT NULL AND TRIM(email) != ''"
    );
    if (!advisors.length) return;

    const {
      id, title, description, price, currency, location, listing_type,
      category_id, sellerName, sellerPhone, expires_at
    } = listing;

    const priceText = price != null ? `${price} ${currency || 'RWF'}` : 'Not specified';
    const expiresText = expires_at ? new Date(expires_at).toLocaleString() : 'Not set';

    const subject = `New Marketplace Listing (#${id}) — ${title}`;
    const html = `
      <h2>New Marketplace Listing Posted</h2>
      <p>A new listing has been created on E-Nyagasambu and may require tax advisory review.</p>
      <table style="border-collapse:collapse" cellpadding="6">
        <tr><td style="border:1px solid #ccc;"><strong>Listing ID</strong></td><td style="border:1px solid #ccc;">${id}</td></tr>
        <tr><td style="border:1px solid #ccc;"><strong>Title</strong></td><td style="border:1px solid #ccc;">${title}</td></tr>
        <tr><td style="border:1px solid #ccc;"><strong>Description</strong></td><td style="border:1px solid #ccc;">${description || '—'}</td></tr>
        <tr><td style="border:1px solid #ccc;"><strong>Price</strong></td><td style="border:1px solid #ccc;">${priceText}</td></tr>
        <tr><td style="border:1px solid #ccc;"><strong>Type</strong></td><td style="border:1px solid #ccc;">${listing_type || 'sell'}</td></tr>
        <tr><td style="border:1px solid #ccc;"><strong>Location</strong></td><td style="border:1px solid #ccc;">${location || '—'}</td></tr>
        <tr><td style="border:1px solid #ccc;"><strong>Category ID</strong></td><td style="border:1px solid #ccc;">${category_id}</td></tr>
        <tr><td style="border:1px solid #ccc;"><strong>Seller</strong></td><td style="border:1px solid #ccc;">${sellerName}</td></tr>
        <tr><td style="border:1px solid #ccc;"><strong>Seller Phone</strong></td><td style="border:1px solid #ccc;">${sellerPhone || '—'}</td></tr>
        <tr><td style="border:1px solid #ccc;"><strong>Expires At</strong></td><td style="border:1px solid #ccc;">${expiresText}</td></tr>
      </table>
      <p><a href="${process.env.APP_URL || 'http://localhost:5000'}/admin/listings?id=${id}">View in Admin</a></p>
    `;

    for (const advisor of advisors) {
      await sendEmail(advisor.email, subject, html).catch((err) => {
        logger.error('[Tax Advisory Email] failed to ' + advisor.email + ':', err.message);
      });
    }
  } catch (err) {
    logger.error('[Tax Advisory Email] error:', err.message);
  }
}

exports.getListings = async (req, res) => {
  const { category, type, group, search, featured, advertised, sort, page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  // Public marketplace results must never include listings that can no longer
  // be contacted or purchased. Owners retrieve their historical listings via
  // the authenticated `/my` endpoint instead.
  let where = "l.status = 'active' AND (l.expires_at IS NULL OR l.expires_at > NOW())";
  const params = [];

  if (category) {
    where += ' AND c.slug = ?';
    params.push(category);
  }
  if (type) {
    where += ' AND l.listing_type = ?';
    params.push(type);
  }
  if (group) {
    where += ' AND c.type = ?';
    params.push(group);
  }
  if (search) {
    where += ' AND (l.title LIKE ? OR l.description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  if (advertised === '1' || advertised === 'true') {
    where += ' AND l.is_advert = 1';
  }

  try {
    const [rows] = await pool.query(
      `SELECT l.id, l.title, l.price, l.price_type, l.currency, l.location, l.listing_type, l.status,
              l.is_featured, l.is_advert, l.views, l.created_at, l.expires_at,
              c.name AS category_name, c.slug AS category_slug, c.type AS category_type,
              u.name AS seller_name,
              (SELECT image_url FROM listing_images WHERE listing_id = l.id AND is_primary = 1 LIMIT 1) AS primary_image,
              (SELECT COUNT(*) FROM listing_likes WHERE listing_id = l.id) AS like_count,
              (SELECT COUNT(*) FROM listing_ratings WHERE listing_id = l.id) AS rating_count,
              (SELECT COALESCE(AVG(stars), 0) FROM listing_ratings WHERE listing_id = l.id) AS rating_avg
       FROM listings l
       JOIN categories c ON l.category_id = c.id
       JOIN users u ON l.user_id = u.id
       WHERE ${where}
       ORDER BY ${sort === 'popular'
         ? '(SELECT COUNT(*) FROM listing_likes WHERE listing_id = l.id) DESC, l.views DESC, l.created_at DESC'
         : featured ? 'l.is_featured DESC, l.views DESC, l.created_at DESC' : 'l.is_featured DESC, l.created_at DESC'}
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM listings l JOIN categories c ON l.category_id = c.id WHERE ${where}`,
      params
    );

    return res.json({ listings: rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    logger.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.getListing = async (req, res) => {
  const { id } = req.params;
  const userId = req.user?.id;

  try {
    const [[listing]] = await pool.query(
      `SELECT l.*, c.name AS category_name, c.slug AS category_slug, c.type AS category_type,
              u.name AS seller_name, u.id AS seller_id, u.role AS seller_role,
              (SELECT COUNT(*) FROM listing_ratings WHERE listing_id = l.id) AS rating_count,
              (SELECT COALESCE(AVG(stars), 0) FROM listing_ratings WHERE listing_id = l.id) AS rating_avg
       FROM listings l
       JOIN categories c ON l.category_id = c.id
       JOIN users u ON l.user_id = u.id
       WHERE l.id = ?`,
      [id]
    );

    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    // Anonymous visitors and other users must not be able to inspect expired,
    // sold, disabled, or deleted listings. The owner can still access a
    // historical listing to manage or renew it through this endpoint.
    const isOwner = userId && userId === listing.seller_id;
    const isPubliclyVisible = listing.status === 'active'
      && (!listing.expires_at || new Date(listing.expires_at) > new Date());
    if (!isOwner && !isPubliclyVisible) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    await pool.query('UPDATE listings SET views = views + 1 WHERE id = ?', [id]);

    const [images] = await pool.query(
      'SELECT id, image_url, is_primary FROM listing_images WHERE listing_id = ?',
      [id]
    );

    let contactUnlocked = false;
    let sellerPhone = null;

    if (userId) {
      if (isOwner) {
        const [[seller]] = await pool.query('SELECT phone FROM users WHERE id = ?', [userId]);
        sellerPhone = seller?.phone;
        contactUnlocked = true;
      } else {
        const [[unlock]] = await pool.query(
          'SELECT id FROM contact_unlocks WHERE buyer_id = ? AND listing_id = ?',
          [userId, id]
        );
        if (unlock) {
          const [[seller]] = await pool.query('SELECT phone FROM users WHERE id = ?', [listing.seller_id]);
          sellerPhone = seller?.phone;
          contactUnlocked = true;
        }
      }
    }

    const categoryFields = await loadCategoryFields(listing.category_id);
    const attributes = parseAttributes(listing.attributes);

    return res.json({
      listing: {
        ...listing,
        attributes,
        category_fields: categoryFields.filter((field) => attributes[field.field_key] !== undefined),
        images,
        contactUnlocked,
        sellerPhone,
      },
    });
  } catch (err) {
    logger.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.createListing = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let userId;
    let isAdmin = false;
    let isExecutive = false;
    let postingFree = false;
    let postingFee = LISTING_COST;
    let user = null;
    let isGuest = false;

    // Validate category exists
    const { category_id } = req.body;
    if (!category_id) {
      await conn.rollback();
      return res.status(400).json({ message: 'Category is required' });
    }
    const [[category]] = await conn.query('SELECT id FROM categories WHERE id = ?', [category_id]);
    if (!category) {
      await conn.rollback();
      return res.status(400).json({ message: 'Invalid category' });
    }

    // Get or create user
    if (req.user) {
      const isStaff = req.user.is_staff === true;
      userId = isStaff ? await getOrCreateStaffMarketplaceUser(conn, req.user.id) : req.user.id;
      isAdmin = req.user.role === 'admin';
      isExecutive = canPostMarketplaceListingForFree(req.user) && !isAdmin;
      [[user]] = await conn.query('SELECT name, coins, phone, role, is_verified FROM users WHERE id = ? FOR UPDATE', [userId]);
    } else {
      const { guest_name, guest_phone } = req.body;
      if (!guest_name || !guest_phone) {
        await conn.rollback();
        return res.status(400).json({ message: 'Name and phone are required when not signed in.' });
      }
      const normalizedGuestPhone = normalizePhone(guest_phone);
      if (!isValidRwandaPhone(normalizedGuestPhone)) {
        await conn.rollback();
        return res.status(422).json({ message: 'Enter a valid Rwanda phone number (e.g. 0788123456).' });
      }
      // Check for duplicate guest phone
      const [existingPhone] = await conn.query('SELECT id FROM users WHERE phone = ?', [normalizedGuestPhone]);
      if (existingPhone.length > 0) {
        await conn.rollback();
        return res.status(409).json({ message: 'Phone number already registered. Please log in.' });
      }
      isGuest = true;
      const [result] = await conn.query(
        'INSERT INTO users (name, phone, password_hash, role) VALUES (?, ?, ?, ?)',
        [guest_name, normalizedGuestPhone, crypto.randomBytes(32).toString('hex'), 'user']
      );
      userId = result.insertId;
    }

    // Determine posting fee and duration based on user role
    let durationDays = LISTING_DAYS;
    if (!isGuest && !isAdmin && !isExecutive) {
      const [[userRow]] = await conn.query('SELECT role, can_post_free FROM users WHERE id = ?', [userId]);
      const isAmbassador = userRow?.role === 'ambassador';
      const isBroker = userRow?.role === 'broker';
      const isSupplier = userRow?.role === 'supplier';

      if (isSupplier && !user?.is_verified) {
        await conn.rollback();
        return res.status(403).json({ message: 'Verify your supplier email before posting listings.' });
      }

      if (isSupplier && req.body.phone?.trim()) {
        const supplierPhone = normalizePhone(req.body.phone);
        if (!isValidRwandaPhone(supplierPhone)) {
          await conn.rollback();
          return res.status(422).json({ message: 'Enter a valid supplier contact phone number.' });
        }
        await conn.query('UPDATE users SET phone = ? WHERE id = ?', [supplierPhone, userId]);
        user.phone = supplierPhone;
      }

      if (isAmbassador) {
        // Ambassadors MUST pay for posting
        postingFree = false;
        postingFee = LISTING_COST;
      } else if (isBroker || isSupplier) {
        // Brokers and suppliers check platform settings
        if (userRow?.can_post_free) {
          postingFree = true;
        } else {
          const [settingRows] = await conn.query("SELECT setting_key, setting_value FROM platform_settings WHERE setting_key IN ('posting_free','posting_fee')");
          const s = {};
          if (settingRows) settingRows.forEach(r => { s[r.setting_key] = r.setting_value; });
          postingFree = s.posting_free === 'true';
          postingFee = parseInt(s.posting_fee, 10) || LISTING_COST;
        }
      } else {
        // Regular users check platform settings
        if (userRow?.can_post_free) {
          postingFree = true;
        } else {
          const [settingRows] = await conn.query("SELECT setting_key, setting_value FROM platform_settings WHERE setting_key IN ('posting_free','posting_fee')");
          const s = {};
          if (settingRows) settingRows.forEach(r => { s[r.setting_key] = r.setting_value; });
          postingFree = s.posting_free === 'true';
          postingFee = parseInt(s.posting_fee, 10) || LISTING_COST;
        }
      }

      // Check for seller subscription (extends duration)
      const [[sub]] = await conn.query('SELECT * FROM seller_subscriptions WHERE user_id = ? AND (expires_at IS NULL OR expires_at > NOW())', [userId]);
      if (sub) durationDays = sub.listing_duration_days;

      // Deduct posting fee if not free
      if (!postingFree) {
        if (!user || user.coins < postingFee) {
          await conn.rollback();
          return res.status(402).json({
            message: isAmbassador
              ? `Ambassadors must pay ${postingFee} coins to post listings. This helps maintain platform quality.`
              : `Insufficient coins. You need ${postingFee} coins to list. Purchase coins or contact support.`
          });
        }
        await conn.query('UPDATE users SET coins = coins - ? WHERE id = ?', [postingFee, userId]);
      }
    } else if (isAdmin) {
      // Admins get extended duration and free posting
      durationDays = 90;
      postingFree = true;
    } else if (isExecutive) {
      postingFree = true;
    }

    // Validate listing data
    const { title, description, price, price_type, currency, location, listing_type } = req.body;
    if (!title || title.trim().length === 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Title is required' });
    }
    if (title.length > 200) {
      await conn.rollback();
      return res.status(400).json({ message: 'Title must be less than 200 characters' });
    }

    const categoryFields = await loadCategoryFields(category_id, conn);
    const { values: attributes, errors: attributeErrors } = sanitizeAttributes(categoryFields, req.body.attributes);
    if (attributeErrors.length) {
      await conn.rollback();
      return res.status(422).json({ message: attributeErrors.join(', ') });
    }

    // Validate key features and included items for phone numbers (anti-bypass)
    const phonePattern = /(\+?250\s*0?[7]\d{7}|0?7\d{7})/g;
    const allFeaturesText = [
      description || '',
      req.body.key_features || '',
      req.body.included_items || ''
    ].join(' ');
    if (phonePattern.test(allFeaturesText)) {
      await conn.rollback();
      return res.status(422).json({ message: 'Phone numbers are not allowed in description, key features, or included items.' });
    }

    // Store key features and included items as arrays in attributes
    const keyFeaturesArray = (req.body.key_features || '').split('\n').filter(l => l.trim());
    const includedItemsArray = (req.body.included_items || '').split('\n').filter(l => l.trim());
    if (keyFeaturesArray.length > 0) attributes.key_features = keyFeaturesArray;
    if (includedItemsArray.length > 0) attributes.included_items = includedItemsArray;

    const attributesJson = Object.keys(attributes).length ? JSON.stringify(attributes) : null;

    const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);

    const [result] = await conn.query(
      `INSERT INTO listings (user_id, category_id, title, description, price, price_type, currency, location, listing_type, attributes, status, expires_at, is_featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      [userId, category_id, title.trim(), description || null, price || null, price_type || 'fixed', currency || 'RWF', location, listing_type || 'sell', attributesJson, expiresAt, isAdmin ? 1 : 0]
    );

    // Record transaction if fee was paid
    if (!isGuest && !isAdmin && !isExecutive && !postingFree) {
      await conn.query(
        'INSERT INTO coin_transactions (user_id, amount, type, listing_id) VALUES (?, ?, ?, ?)',
        [userId, -postingFee, 'listing_fee', result.insertId]
      );
    }

    // Upload images
    if (req.files?.length) {
      const imageValues = [];
      for (let i = 0; i < req.files.length; i++) {
        const { url } = await uploadToS3(req.files[i]);
        imageValues.push([result.insertId, url, i === 0]);
      }
      await conn.query('INSERT INTO listing_images (listing_id, image_url, is_primary) VALUES ?', [imageValues]);
    }

    // Create renewal token for authenticated users (not guests or admins)
    const sellerPhone = user ? normalizePhone(user.phone) : normalizePhone(req.body.guest_phone || '');
    if (sellerPhone && !isGuest && !isAdmin && !isExecutive) {
      await createRenewalToken(conn, result.insertId, sellerPhone, expiresAt);
    }

    await conn.commit();

    // Send notifications
    const sellerName = isGuest ? (req.body.guest_name || 'Guest') : (user?.name || 'Seller');
    const listingTitle = title || 'a listing';
    notifyAdmins(
      'New listing posted',
      `${sellerName} posted "${listingTitle}" (${listing_type || 'sell'}).`,
      'info',
      `/admin/listings?id=${result.insertId}`
    );

    if (!isGuest && !isAdmin) {
      notifyUser(userId, 'Listing published', `Your listing "${listingTitle}" is now live on the platform.`, 'listing', `/listings/${result.insertId}`);
    }

    // Notify tax advisory specialists of the new listing (best-effort, never blocks the response)
    await notifyTaxAdvisors({
      id: result.insertId,
      title,
      description,
      price,
      currency,
      location,
      listing_type,
      category_id,
      sellerName,
      sellerPhone,
      expires_at,
    }).catch(() => {});

    return res.status(201).json({
      message: isAdmin ? 'Admin listing created successfully (free, featured, 90-day duration)' : 'Listing created successfully',
      listingId: result.insertId,
      expires_at: expiresAt,
      posting_fee_paid: !postingFree ? postingFee : 0,
      duration_days: durationDays
    });
  } catch (err) {
    await conn.rollback();
    logger.error('[Create listing error]', err);
    return res.status(500).json({ message: 'Server error during listing creation' });
  } finally {
    conn.release();
  }
};

exports.initiateListingPayment = async (req, res) => {
  const { title, description, price, price_type, currency, location, listing_type, category_id, duration_days = 3, provider = 'mtn' } = req.body;
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });

  const categoryFields = await loadCategoryFields(category_id);
  const { values: attributes, errors: attributeErrors } = sanitizeAttributes(categoryFields, req.body.attributes);
  if (attributeErrors.length) return res.status(422).json({ message: attributeErrors.join(', ') });

  const listingPrices = await getListingPrices();
  const requestedDuration = parseInt(duration_days, 10);
  const duration = Number.isInteger(requestedDuration) && listingPrices[requestedDuration] != null
    ? requestedDuration
    : Number(Object.keys(listingPrices).sort((a, b) => Number(a) - Number(b))[0] || 3);
  const amount = listingPrices[duration] || listingPrices[3];

  let sellerPhone;
  let guestName = '';
  let guestPhone = '';

  if (req.user) {
    sellerPhone = normalizePhone(req.user.phone || req.body.phone || '');
  } else {
    guestName = req.body.guest_name || '';
    guestPhone = normalizePhone(req.body.guest_phone || req.body.phone || '');
    sellerPhone = guestPhone;
  }

  if (!sellerPhone) return res.status(400).json({ message: 'Seller phone is required for payment' });
  if (!isValidRwandaPhone(sellerPhone)) {
    return res.status(422).json({ message: 'Enter a valid Rwanda phone number (e.g. 0788123456).' });
  }

  const images = [];
  if (req.files?.length) {
    for (const file of req.files) {
      const { url } = await uploadToS3(file);
      images.push(url);
    }
  }
  const payload = {
    title,
    description,
    price: price || null,
    price_type: price_type || 'fixed',
    currency: currency || 'RWF',
    location,
    listing_type: listing_type || 'sell',
    category_id,
    attributes,
    duration_days: duration,
    images,
    guest_name: guestName,
    guest_phone: guestPhone,
  };

  if (req.user) {
    payload.user_id = req.user.id;
  }

  const referenceId = uuidv4();
  let paymentStored = false;
  try {
    const [paymentResult] = await pool.query(
      'INSERT INTO payments (type, phone, provider, amount_rwf, status, provider_ref, payload) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ['listing_token', sellerPhone, provider, amount, 'pending', referenceId, JSON.stringify(payload)]
    );
    paymentStored = paymentResult.affectedRows === 1;

    await requestToPay({
      referenceId,
      amount,
      payerPhone: sellerPhone,
      payerMessage: `NMO listing payment for ${duration} days`,
      payeeNote: 'Nyagasambu Market Online listing token',
    });

    return res.json({ referenceId, amount_rwf: amount });
  } catch (err) {
    if (paymentStored) {
      await pool.query(
        "UPDATE payments SET status = 'failed' WHERE provider_ref = ? AND status = 'pending'",
        [referenceId]
      ).catch(() => {});
    }
    logger.error('[Listing payment initiate error]', err?.response?.data || err.message);
    return res.status(502).json({ message: 'Failed to initiate listing payment' });
  }
};

exports.confirmListingPayment = async (req, res) => {
  const { referenceId } = req.body;
  if (!referenceId) return res.status(400).json({ message: 'referenceId is required' });

  try {
    const [[payment]] = await pool.query('SELECT * FROM payments WHERE provider_ref = ? AND type = ?', [referenceId, 'listing_token']);
    if (!payment) return res.status(404).json({ message: 'Payment record not found' });
    if (payment.status === 'confirmed') {
      return res.json({ message: 'Listing already activated' });
    }

    const momoStatus = await getPaymentStatus(referenceId);
    if (momoStatus.status === 'SUCCESSFUL') {
      const wasAlreadyVerified = payment.status === 'verified';
      if (!wasAlreadyVerified) {
        await pool.query('UPDATE payments SET status = ? WHERE id = ?', ['verified', payment.id]);
      }

      const phone = normalizePhone(payment.phone);
      if (phone && !wasAlreadyVerified) {
        sendSms(phone, `Payment of ${payment.amount_rwf} RWF received for your listing. A verification code will be sent shortly.`).catch(() => { });
      }

      return res.json({ status: 'payment_verified', referenceId, amount_rwf: payment.amount_rwf });
    }

    if (momoStatus.status === 'FAILED') {
      await pool.query('UPDATE payments SET status = ? WHERE id = ?', ['failed', payment.id]);

      const phone = normalizePhone(payment.phone);
      if (phone) {
        sendSms(phone, 'Your payment has not been completed. Please complete the Mobile Money payment and try again.').catch(() => { });
      }

      return res.json({ status: 'failed', message: momoStatus.reason || 'Payment failed.' });
    }

    return res.json({ status: 'pending' });
  } catch (err) {
    logger.error('[Listing payment confirm error]', err?.response?.data || err.message);
    return res.status(502).json({ message: 'Could not verify payment status' });
  }
};

exports.initiateRenewal = async (req, res) => {
  const { seller_phone, renewal_token, days = 3, provider = 'mtn' } = req.body;
  if (!seller_phone || !renewal_token) return res.status(400).json({ message: 'seller_phone and renewal_token are required' });

  try {
    const normalizedPhone = normalizePhone(seller_phone);
    const [[tokenRow]] = await pool.query(
      `SELECT rt.id, rt.listing_id, l.title
       FROM renewal_tokens rt
       JOIN listings l ON l.id = rt.listing_id
       WHERE rt.seller_phone = ? AND rt.token = ? AND rt.used = 0 AND rt.valid_from <= NOW() AND rt.expires_at >= NOW()`,
      [normalizedPhone, renewal_token]
    );
    if (!tokenRow) return res.status(400).json({ message: 'Invalid or expired renewal token' });

    const listingPrices = await getListingPrices();
    const requestedDays = parseInt(days, 10);
    const renewDays = Number.isInteger(requestedDays) && listingPrices[requestedDays] != null
      ? requestedDays
      : Number(Object.keys(listingPrices).sort((a, b) => Number(a) - Number(b))[0] || 3);
    const amount = listingPrices[renewDays] || listingPrices[3];
    const referenceId = uuidv4();
    let paymentStored = false;

    try {
      const [paymentResult] = await pool.query(
        'INSERT INTO payments (type, phone, provider, amount_rwf, status, provider_ref, listing_id, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        ['listing_renewal', normalizedPhone, provider, amount, 'pending', referenceId, tokenRow.listing_id, JSON.stringify({ renewal_days: renewDays, renewal_token_id: tokenRow.id })]
      );
      paymentStored = paymentResult.affectedRows === 1;

      await requestToPay({
        referenceId,
        amount,
        payerPhone: normalizedPhone,
        payerMessage: `NMO renewal fee for listing ${tokenRow.title}`,
        payeeNote: 'Nyagasambu Market Online listing renewal',
      });

      return res.json({ referenceId, amount_rwf: amount });
    } catch (err) {
      if (paymentStored) {
        await pool.query(
          "UPDATE payments SET status = 'failed' WHERE provider_ref = ? AND status = 'pending'",
          [referenceId]
        ).catch(() => {});
      }
      throw err;
    }
  } catch (err) {
    logger.error('[Renewal initiate error]', err?.response?.data || err.message);
    return res.status(502).json({ message: 'Failed to initiate renewal payment' });
  }
};

exports.confirmRenewal = async (req, res) => {
  const { referenceId } = req.body;
  if (!referenceId) return res.status(400).json({ message: 'referenceId is required' });

  try {
    const [[payment]] = await pool.query('SELECT * FROM payments WHERE provider_ref = ? AND type = ?', [referenceId, 'listing_renewal']);
    if (!payment) return res.status(404).json({ message: 'Payment record not found' });
    if (payment.status === 'confirmed') {
      return res.json({ message: 'Renewal already confirmed' });
    }

    const momoStatus = await getPaymentStatus(referenceId);
    if (momoStatus.status === 'SUCCESSFUL') {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [[lockedPayment]] = await conn.query(
          'SELECT status, listing_id, payload FROM payments WHERE id = ? FOR UPDATE',
          [payment.id]
        );
        if (!lockedPayment) {
          await conn.rollback();
          return res.status(404).json({ message: 'Payment record not found' });
        }
        if (lockedPayment.status === 'confirmed') {
          await conn.rollback();
          return res.json({ message: 'Renewal already confirmed' });
        }
        await conn.query('UPDATE payments SET status = ? WHERE id = ?', ['confirmed', payment.id]);
        const payload = lockedPayment.payload ? JSON.parse(lockedPayment.payload) : {};
        const renewalDays = payload?.renewal_days || 3;

        const [[listing]] = await conn.query('SELECT expires_at FROM listings WHERE id = ? FOR UPDATE', [lockedPayment.listing_id]);
        if (!listing) {
          await conn.rollback();
          return res.status(404).json({ message: 'Listing not found' });
        }

        const currentExpires = listing.expires_at && new Date(listing.expires_at) > new Date() ? new Date(listing.expires_at) : new Date();
        const newExpires = new Date(currentExpires.getTime() + renewalDays * 24 * 60 * 60 * 1000);
        await conn.query('UPDATE listings SET expires_at = ? WHERE id = ?', [newExpires, lockedPayment.listing_id]);

        const renewalTokenId = payload?.renewal_token_id;
        if (renewalTokenId) {
          await conn.query('UPDATE renewal_tokens SET used = 1 WHERE id = ?', [renewalTokenId]);
        }

        await conn.commit();
        return res.json({ message: 'Listing renewed', expires_at: newExpires });
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    if (momoStatus.status === 'FAILED') {
      await pool.query('UPDATE payments SET status = ? WHERE id = ?', ['failed', payment.id]);
      return res.json({ status: 'failed', message: momoStatus.reason || 'Payment failed.' });
    }

    return res.json({ status: 'pending' });
  } catch (err) {
    logger.error('[Renewal confirm error]', err?.response?.data || err.message);
    return res.status(502).json({ message: 'Could not verify payment status' });
  }
};

exports.sendRenewalToken = async (req, res) => {
  const { seller_phone } = req.body;
  const { id } = req.params;
  if (!seller_phone) return res.status(400).json({ message: 'seller_phone is required' });

  const normalizedPhone = normalizePhone(seller_phone);
  try {
    const [[tokenRow]] = await pool.query(
      `SELECT rt.id, rt.token, rt.expires_at, l.title
       FROM renewal_tokens rt
       JOIN listings l ON l.id = rt.listing_id
       WHERE rt.listing_id = ? AND rt.seller_phone = ? AND rt.used = 0 AND rt.valid_from <= NOW() AND rt.expires_at >= NOW()`,
      [id, normalizedPhone]
    );
    if (!tokenRow) return res.status(400).json({ message: 'No active renewal token available' });

    const message = `Your NMO renewal token for listing "${tokenRow.title}" is ${tokenRow.token}. It expires at ${new Date(tokenRow.expires_at).toISOString()}.`;
    await sendSms(normalizedPhone, message);
    await pool.query('UPDATE renewal_tokens SET sent_at = NOW() WHERE id = ?', [tokenRow.id]);
    return res.json({ message: 'Renewal token sent' });
  } catch (err) {
    logger.error('[Send renewal token error]', err);
    return res.status(500).json({ message: 'Could not send renewal token' });
  }
};

exports.unlockContact = async (req, res) => {
  const { id } = req.params;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[listing]] = await conn.query(
      `SELECT id, user_id, status
       FROM listings
       WHERE id = ?
         AND status = 'active'
         AND (expires_at IS NULL OR expires_at > NOW())`,
      [id]
    );
    if (!listing) {
      await conn.rollback();
      return res.status(404).json({ message: 'Listing not found or inactive' });
    }
    if (listing.user_id === req.user.id) {
      await conn.rollback();
      return res.status(400).json({ message: 'You cannot connect to your own listing' });
    }

    const [[existing]] = await conn.query(
      'SELECT id FROM contact_unlocks WHERE buyer_id = ? AND listing_id = ?',
      [req.user.id, id]
    );
    if (existing) {
      await conn.rollback();
      const [[seller]] = await pool.query('SELECT phone FROM users WHERE id = ?', [listing.user_id]);
      return res.json({ alreadyUnlocked: true, sellerPhone: seller?.phone });
    }

    const [[user]] = await conn.query('SELECT coins FROM users WHERE id = ? FOR UPDATE', [req.user.id]);
    if (!user || user.coins < CONNECT_COST) {
      await conn.rollback();
      return res.status(402).json({ message: `Insufficient coins. You need ${CONNECT_COST} coins to connect.` });
    }

    await conn.query('UPDATE users SET coins = coins - ? WHERE id = ?', [CONNECT_COST, req.user.id]);
    await conn.query(
      'INSERT INTO contact_unlocks (buyer_id, listing_id) VALUES (?, ?)',
      [req.user.id, id]
    );
    await conn.query(
      'INSERT INTO coin_transactions (user_id, amount, type, listing_id) VALUES (?, ?, ?, ?)',
      [req.user.id, -CONNECT_COST, 'connect_fee', id]
    );

    await conn.commit();

    const [[seller]] = await pool.query('SELECT phone FROM users WHERE id = ?', [listing.user_id]);
    return res.json({ sellerPhone: seller?.phone });
  } catch (err) {
    await conn.rollback();
    logger.error(err);
    return res.status(500).json({ message: 'Server error' });
  } finally {
    conn.release();
  }
};

exports.myListings = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT l.*, c.name AS category_name,
              (SELECT image_url FROM listing_images WHERE listing_id = l.id AND is_primary = 1 LIMIT 1) AS primary_image
       FROM listings l JOIN categories c ON l.category_id = c.id
       WHERE l.user_id = ? AND l.status != 'deleted'
       ORDER BY l.created_at DESC`,
      [req.user.id]
    );
    return res.json({ listings: rows });
  } catch (err) {
    logger.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.boostListing = async (req, res) => {
  const { id } = req.params;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[listing]] = await conn.query(
      "SELECT id, user_id, status FROM listings WHERE id = ? AND status = 'active'",
      [id]
    );
    if (!listing) { await conn.rollback(); return res.status(404).json({ message: 'Listing not found' }); }
    if (listing.user_id !== req.user.id) { await conn.rollback(); return res.status(403).json({ message: 'Not your listing' }); }

    const [[user]] = await conn.query('SELECT coins FROM users WHERE id = ? FOR UPDATE', [req.user.id]);
    if (!user || user.coins < BOOST_COST) {
      await conn.rollback();
      return res.status(402).json({ message: `You need ${BOOST_COST} coins to boost this listing.` });
    }

    const featuredUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await conn.query('UPDATE users SET coins = coins - ? WHERE id = ?', [BOOST_COST, req.user.id]);
    await conn.query('UPDATE listings SET is_featured = 1, featured_until = ? WHERE id = ?', [featuredUntil, id]);
    await conn.query(
      "INSERT INTO coin_transactions (user_id, amount, type, listing_id) VALUES (?, ?, 'boost_fee', ?)",
      [req.user.id, -BOOST_COST, id]
    );

    await conn.commit();
    return res.json({ message: 'Listing boosted for 7 days', featuredUntil });
  } catch (err) {
    await conn.rollback();
    logger.error(err);
    return res.status(500).json({ message: 'Server error' });
  } finally {
    conn.release();
  }
};

exports.deleteListing = async (req, res) => {
  const { id } = req.params;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[listing]] = await conn.query(
      `SELECT id, user_id, title, status FROM listings WHERE id = ?`,
      [id]
    );

    if (!listing) {
      await conn.rollback();
      return res.status(404).json({ message: 'Listing not found' });
    }

    // Check ownership (admins can delete any listing)
    if (req.user.role !== 'admin' && listing.user_id !== req.user.id) {
      await conn.rollback();
      return res.status(403).json({ message: 'You can only delete your own listings' });
    }

    if (listing.status === 'deleted') {
      await conn.rollback();
      return res.status(400).json({ message: 'Listing already deleted' });
    }

    // Move to recycle bin
    const restoreUntil = new Date();
    restoreUntil.setDate(restoreUntil.getDate() + 30);

    await conn.query('UPDATE listings SET status = ? WHERE id = ?', ['deleted', id]);

    await conn.query(
      `INSERT INTO recycle_bin (item_type, item_id, original_data, deleted_by, deleted_role, restore_until)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ['listing', id, JSON.stringify(listing), req.user.id, req.user.role, restoreUntil]
    );

    await conn.commit();

    notifyAdmins('Listing moved to recycle bin', `Listing "${listing.title}" moved to recycle bin by ${req.user.name || req.user.role}`, 'recycle', '/admin/recycle-bin');

    if (listing.user_id !== req.user.id) {
      notifyUser(listing.user_id, 'Listing deleted', `Your listing "${listing.title}" has been moved to recycle bin. Contact support to restore it.`, 'recycle', '/recycle-bin');
    }

    return res.json({
      message: 'Listing moved to recycle bin',
      restore_until: restoreUntil,
      auto_delete_after_days: 30
    });
  } catch (err) {
    await conn.rollback();
    logger.error('[Delete listing error]', err);
    return res.status(500).json({ message: 'Server error during deletion' });
  } finally {
    conn.release();
  }
};
