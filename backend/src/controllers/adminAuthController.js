const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { logger } = require('../config/logger');
const { createSession } = require('../services/authSessionService');

const OTP_TTL_MINUTES = 10;

function generateCode() {
  return String(crypto.randomInt(100000, 1000000));
}

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const username = email;
  if (!username || !password) return res.status(400).json({ message: 'Username and password are required' });

  try {
    const [[staff]] = await pool.query(
      'SELECT * FROM staff WHERE (username = ? OR email = ?) AND is_active = 1 LIMIT 1',
      [username, email]
    );
    if (!staff) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, staff.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: staff.id, username: staff.username, email: staff.email || staff.username, phone: staff.phone, role: staff.role, is_staff: true, executive_role: staff.executive_role || null },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );
    await createSession(res, { id: staff.id, name: staff.username, username: staff.username, email: staff.email || staff.username, phone: staff.phone, role: staff.role, is_staff: true, executive_role: staff.executive_role || null });

    return res.json({
      token,
      role: staff.role,
      user: { id: staff.id, name: staff.username, email: staff.email || staff.username, phone: staff.phone, role: staff.role, executive_role: staff.executive_role || null },
    });
  } catch (err) {
    logger.error('[Admin login error]', err);
    return res.status(500).json({ message: 'Login failed' });
  }
};

exports.verifyOtp = async (req, res) => {
  const { email, code } = req.body;
  const username = email;
  if (!username || !code) return res.status(400).json({ message: 'Username and code are required' });

  try {
    const [[otpRow]] = await pool.query(
      `SELECT o.id, s.id AS staff_id, s.phone, s.role
       FROM staff_otps o
       JOIN staff s ON s.id = o.staff_id
       WHERE (s.username = ? OR s.email = ?) AND o.code = ? AND o.used = 0 AND o.expires_at > NOW()
       ORDER BY o.created_at DESC LIMIT 1`,
      [username, email, code]
    );

    if (!otpRow) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    await pool.query('UPDATE staff_otps SET used = 1 WHERE id = ?', [otpRow.id]);
    await pool.query('UPDATE staff SET last_login = NOW() WHERE id = ?', [otpRow.staff_id]);

    const [[staffInfo]] = await pool.query('SELECT username, email, phone, role, executive_role FROM staff WHERE id = ?', [otpRow.staff_id]);

    const token = jwt.sign(
      { id: otpRow.staff_id, username: staffInfo?.username, email: staffInfo?.email || staffInfo?.username, phone: otpRow.phone, role: otpRow.role, is_staff: true, executive_role: staffInfo?.executive_role || null },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );
    await createSession(res, { id: otpRow.staff_id, name: staffInfo?.username || 'Admin', username: staffInfo?.username, email: staffInfo?.email || staffInfo?.username, phone: otpRow.phone, role: otpRow.role, is_staff: true, executive_role: staffInfo?.executive_role || null });

    return res.json({ token, role: otpRow.role, user: { id: otpRow.staff_id, name: staffInfo?.username || 'Admin', email: staffInfo?.email || staffInfo?.username, phone: otpRow.phone, role: otpRow.role, executive_role: staffInfo?.executive_role || null } });
  } catch (err) {
    logger.error('[Admin verify OTP error]', err);
    return res.status(500).json({ message: 'Verification failed' });
  }
};

exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'Current password and new password are required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters' });
  }
  try {
    const [[staff]] = await pool.query(
      'SELECT password_hash FROM staff WHERE id = ?',
      [req.user.id]
    );
    if (!staff) return res.status(404).json({ message: 'Staff not found' });
    const valid = await bcrypt.compare(currentPassword, staff.password_hash);
    if (!valid) return res.status(401).json({ message: 'Current password is incorrect' });
    const hash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE staff SET password_hash = ? WHERE id = ?', [hash, req.user.id]);
    return res.json({ message: 'Password changed successfully' });
  } catch (err) {
    logger.error('[Admin changePassword error]', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.me = async (req, res) => {
  try {
    const [[staff]] = await pool.query(
      'SELECT id, username AS name, COALESCE(email, username) AS email, phone, role, executive_role FROM staff WHERE id = ? AND is_active = 1',
      [req.user.id]
    );
    if (!staff) return res.status(401).json({ message: 'Staff not found' });
    return res.json({ user: staff });
  } catch (err) {
    logger.error('[Admin me error]', err);
    return res.status(500).json({ message: 'Server error' });
  }
};
