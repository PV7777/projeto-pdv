const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync, backup } = require('node:sqlite');

async function prepareLocalKeyRecovery(userDataPath) {
  const databasePath = path.join(userDataPath, 'pdv.sqlite');
  const keyPath = path.join(userDataPath, 'authentication.key');
  if (!fs.existsSync(databasePath) || !fs.existsSync(keyPath))
    throw new Error('O perfil anterior não possui banco e chave para recuperar.');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const databaseBackupPath = `${databasePath}.before-key-recovery-${stamp}.bak`;
  const keyBackupPath = `${keyPath}.before-key-recovery-${stamp}.bak`;
  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const integrity = database.prepare('PRAGMA integrity_check').get();
    if (integrity.integrity_check !== 'ok') throw new Error('O banco local está inconsistente.');
    await backup(database, databaseBackupPath);
  } finally { database.close(); }
  fs.renameSync(keyPath, keyBackupPath);
  return { databasePath, keyPath, databaseBackupPath, keyBackupPath };
}

function resetLocalTwoFactor(databasePath) {
  const database = new DatabaseSync(databasePath);
  try {
    database.exec('BEGIN IMMEDIATE');
    try {
      const result = database.prepare(`UPDATE users SET totp_secret_encrypted = NULL,
        totp_enabled = 0, totp_confirmed_at = NULL, totp_recovery_codes_json = '[]'
        WHERE totp_secret_encrypted IS NOT NULL OR totp_enabled = 1`).run();
      database.exec('COMMIT');
      return result.changes;
    } catch (error) { database.exec('ROLLBACK'); throw error; }
  } finally { database.close(); }
}

module.exports = { prepareLocalKeyRecovery, resetLocalTwoFactor };
