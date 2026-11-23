const pool = require('../config/db');
const { uploadToS3, deleteFromS3Url } = require('../services/s3Service');
const { logger } = require('../config/logger');

exports.listPublicPartners = async (req, res) => {
  try {
    const [partners] = await pool.query(
      `SELECT id, name, logo_url, website_url
       FROM partners
       WHERE active = 1
       ORDER BY sort_order, id`
    );
    return res.json({ partners });
  } catch (err) {
    logger.error('[Partners] public list error:', err);
    return res.status(500).json({ message: 'Could not load partners' });
  }
};

exports.listAllPartners = async (req, res) => {
  try {
    const [partners] = await pool.query(
      `SELECT id, name, logo_url, website_url, active, sort_order, created_at, updated_at
       FROM partners
       ORDER BY sort_order, id`
    );
    return res.json({ partners });
  } catch (err) {
    logger.error('[Partners] admin list error:', err);
    return res.status(500).json({ message: 'Could not load partners' });
  }
};

exports.createPartner = async (req, res) => {
  const { name, website_url, active, sort_order } = req.body;
  if (!name || !String(name).trim()) {
    return res.status(400).json({ message: 'Partner name is required' });
  }

  let logoUrl = null;
  try {
    if (req.file) {
      const { url } = await uploadToS3(req.file);
      logoUrl = url;
    }

    const [result] = await pool.query(
      `INSERT INTO partners (name, logo_url, website_url, active, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
      [
        String(name).trim(),
        logoUrl,
        website_url ? String(website_url).trim() || null : null,
        active === 'false' || active === false ? 0 : 1,
        parseInt(sort_order) || 0,
      ]
    );
    const [[row]] = await pool.query('SELECT * FROM partners WHERE id = ?', [result.insertId]);
    return res.status(201).json({ partner: row });
  } catch (err) {
    logger.error('[Partners] create error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.updatePartner = async (req, res) => {
  const { name, website_url, active, sort_order, remove_logo } = req.body;
  try {
    const [[existing]] = await pool.query(
      'SELECT id, logo_url FROM partners WHERE id = ?',
      [req.params.id]
    );
    if (!existing) return res.status(404).json({ message: 'Partner not found' });

    let logoUrl = existing.logo_url;
    let logoExplicit = false;
    let uploadedNewLogo = false;

    if (remove_logo === 'true' || remove_logo === true) {
      if (existing.logo_url) {
        await deleteFromS3Url(existing.logo_url);
      }
      logoUrl = null;
      logoExplicit = true;
    } else if (req.file) {
      const { url } = await uploadToS3(req.file);
      logoUrl = url;
      logoExplicit = true;
      uploadedNewLogo = true;
    }

    const logoSql = logoExplicit ? 'logo_url = ?' : 'logo_url = logo_url';
    const logoParam = logoExplicit ? logoUrl : null;

    await pool.query(
      `UPDATE partners SET
         name = COALESCE(?, name),
         website_url = COALESCE(?, website_url),
         ${logoSql},
         active = COALESCE(?, active),
         sort_order = COALESCE(?, sort_order)
       WHERE id = ?`,
      [
        name ? String(name).trim() : null,
        website_url !== undefined ? (website_url ? String(website_url).trim() : null) : null,
        logoParam,
        active !== undefined ? (active === 'false' || active === false ? 0 : 1) : null,
        sort_order !== undefined ? parseInt(sort_order) : null,
        req.params.id,
      ]
    );

    const [[row]] = await pool.query('SELECT * FROM partners WHERE id = ?', [req.params.id]);
    res.json({ partner: row });

    if (uploadedNewLogo && existing.logo_url) {
      await deleteFromS3Url(existing.logo_url);
    }
  } catch (err) {
    logger.error('[Partners] update error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.deletePartner = async (req, res) => {
  try {
    const [[existing]] = await pool.query(
      'SELECT id, logo_url FROM partners WHERE id = ?',
      [req.params.id]
    );
    if (!existing) return res.status(404).json({ message: 'Partner not found' });

    await pool.query('DELETE FROM partners WHERE id = ?', [req.params.id]);

    if (existing.logo_url) {
      await deleteFromS3Url(existing.logo_url);
    }

    res.json({ message: 'Partner deleted' });
  } catch (err) {
    logger.error('[Partners] delete error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
