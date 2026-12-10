/* Brand details printed on exported documents (logo, organisation contacts). */

const fs = require('node:fs');
const path = require('node:path');
const { logger } = require('../config/logger');

const DEFAULTS = {
  name: 'E-Nyagasambu',
  tagline: 'Digital Marketplace Rwanda',
  phone: '+250 781 687 719',
  email: 'support@enyagasambu.rw',
  website: 'www.enyagasambu.rw',
};

function getOrgDetails() {
  return {
    name: process.env.ORG_NAME || DEFAULTS.name,
    tagline: process.env.ORG_TAGLINE || DEFAULTS.tagline,
    phone: process.env.SUPPORT_PHONE || DEFAULTS.phone,
    email: process.env.SUPPORT_EMAIL || DEFAULTS.email,
    website: process.env.SUPPORT_WEBSITE || DEFAULTS.website,
  };
}

// Support contacts are editable from the admin site-content screen; use the
// published values when present and fall back to the shipped defaults.
async function loadOrgDetails(pool) {
  const org = getOrgDetails();
  try {
    const [rows] = await pool.query(
      "SELECT content_key, content FROM site_content WHERE content_key IN ('support.phone', 'support.email') AND status = 'published'"
    );
    for (const row of rows) {
      if (!row.content) continue;
      if (row.content_key === 'support.phone') org.phone = row.content;
      if (row.content_key === 'support.email') org.email = row.content;
    }
  } catch (err) {
    logger.error('[Export] site contacts unavailable, using defaults:', err.message);
  }
  return org;
}

let cachedLogo;

function getLogoJpeg() {
  if (cachedLogo !== undefined) return cachedLogo;
  try {
    cachedLogo = fs.readFileSync(path.join(__dirname, 'assets', 'e-nyagasambu-logo.jpg'));
  } catch (err) {
    logger.error('[Export] brand logo unavailable:', err.message);
    cachedLogo = null;
  }
  return cachedLogo;
}

// JPEG SOFn carries the pixel dimensions needed to keep the logo proportional.
function readJpegSize(buffer) {
  if (!buffer || buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = buffer.readUInt16BE(offset + 2);
    const isStartOfFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isStartOfFrame) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + length;
  }
  return null;
}

module.exports = { getOrgDetails, loadOrgDetails, getLogoJpeg, readJpegSize, DEFAULTS };
