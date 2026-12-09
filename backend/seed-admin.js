require('dotenv').config();
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

async function seed() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'nmo_db',
    waitForConnections: true,
  });

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@nmo.com';
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH;

  if (!adminPassword && !adminPasswordHash) {
    throw new Error('Set ADMIN_PASSWORD or ADMIN_PASSWORD_HASH before seeding admin account.');
  }

  const hash = adminPasswordHash
    ? adminPasswordHash
    : await bcrypt.hash(adminPassword, 10);

  // Only seed moderator when an explicit hash is provided to avoid sharing admin password.
  const moderatorHash = process.env.MODERATOR_PASSWORD_HASH || null;

  await pool.query(
    `INSERT INTO staff (username, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE email = VALUES(email), password_hash = VALUES(password_hash), role = VALUES(role)`,
    [adminEmail, adminEmail, hash, '250700000000', 'admin']
  );

  if (moderatorHash) {
    await pool.query(
      `INSERT INTO staff (username, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE email = VALUES(email), password_hash = VALUES(password_hash), role = VALUES(role)`,
      ['moderator', 'moderator@nmo.com', moderatorHash, '250700000001', 'moderator']
    );
  }

  console.log('Admin user seeded:');
  console.log(`  ${adminEmail} (role: admin)`);
  if (moderatorHash) {
    console.log('  moderator@nmo.com (role: moderator)');
  } else {
    console.log('  moderator not seeded (set MODERATOR_PASSWORD_HASH to seed it).');
  }
  console.log('Passwords are stored as bcrypt hashes.');

  await pool.end();
}

seed().catch(console.error);
