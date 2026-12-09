require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { logger } = require('../config/logger');

// Passwords are stored as bcrypt hashes (never plaintext).
const EXECUTIVES = [
  { username: 'ceo', email: 'ceo@enyagasambu.rw', passwordHash: '$2b$10$BFbPNkLULj4ZyR5ciRaH6u6YAJL7Dimr4vQxI7KCnWRKUqd3bZ66W', executive_role: 'CEO' },
  { username: 'cio', email: 'cio@enyagasambu.rw', passwordHash: '$2b$10$uBKM.pe4VW8bqDzvMu2GNOGWy7MU0GHeUFcROA2xP46A3HTrA/jK.', executive_role: 'CIO' },
  { username: 'coo', email: 'coo@enyagasambu.rw', passwordHash: '$2b$10$t7Ph0lK/Wg3bi1UKaKtnquKcAZPRvlIuGiaPw5Q6EKsII19iQg78G', executive_role: 'COO' },
  { username: 'cmo', email: 'cmo@enyagasambu.rw', passwordHash: '$2b$10$ornJ4hA5CnOj61AbxeCXluGhYJzVrwlCnhDu.znOKSQFelbbc4G9.', executive_role: 'CMO' },
  { username: 'cfo', email: 'cfo@enyagasambu.rw', passwordHash: '$2b$10$vTzLv68HWI0XflMimtJV4.3vlPGDXLAq5OMoUQNLP3WS0xOwrkFai', executive_role: 'CFO' },
];

async function main() {
  console.log('Seeding executive accounts...\n');

  for (const exec of EXECUTIVES) {
    const hash = exec.passwordHash;

    const [[existing]] = await pool.query(
      'SELECT id FROM staff WHERE username = ?',
      [exec.username]
    );

    if (existing) {
      await pool.query(
        'UPDATE staff SET executive_role = ?, role = ?, email = ?, password_hash = ? WHERE id = ?',
        [exec.executive_role, 'admin', exec.email, hash, existing.id]
      );
      console.log(`  Updated: ${exec.username} -> ${exec.executive_role} (email: ${exec.email}, id: ${existing.id})`);
    } else {
      const [result] = await pool.query(
        `INSERT INTO staff (username, email, password_hash, phone, role, executive_role, is_active)
         VALUES (?, ?, ?, ?, 'admin', ?, 1)`,
        [exec.username, exec.email, hash, '+250700000000', exec.executive_role]
      );
      console.log(`  Created: ${exec.username} -> ${exec.executive_role} (email: ${exec.email}, id: ${result.insertId})`);
    }
  }

  console.log('\n========================================');
  console.log('EXECUTIVE ACCOUNTS SEEDED');
  console.log('========================================');
  console.log('Login URL: /admin/login');
  console.log('');
  console.log('Seeded executives: CEO, CIO, COO, CMO, CFO');
  console.log('Passwords are stored as bcrypt hashes (not plaintext).');
  console.log('Use the configured credentials for each account, and change them after first login.');
  console.log('');
  console.log('Each executive can update their email, name, and phone');
  console.log('via the Profile page in the executive sidebar.');
  console.log('========================================');

  await pool.end();
  process.exit(0);
}

main().catch((err) => {
  logger.error('Seed failed:', err.message);
  process.exit(1);
});
