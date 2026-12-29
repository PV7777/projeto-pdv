const assert = require('node:assert/strict');
const { mkdtempSync, writeFileSync, existsSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { DatabaseSync } = require('node:sqlite');
const { createPdvDatabase } = require('../database.cjs');
const { prepareLocalKeyRecovery, resetLocalTwoFactor } = require('../local-key-recovery.cjs');

test('recupera banco sem apagar usuários e guarda cópias antes de redefinir o 2FA', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-key-recovery-'));
  const databasePath = path.join(directory, 'pdv.sqlite');
  const database = createPdvDatabase(databasePath);
  try {
    const admin = database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste',
      username: 'admin', password: 'Teste@123' });
    database.beginTwoFactor(admin);
  } finally { database.close(); }
  writeFileSync(path.join(directory, 'authentication.key'), 'chave-antiga');
  try {
    const prepared = await prepareLocalKeyRecovery(directory);
    assert.equal(existsSync(prepared.databaseBackupPath), true);
    assert.equal(existsSync(prepared.keyBackupPath), true);
    assert.equal(existsSync(prepared.keyPath), false);
    assert.equal(resetLocalTwoFactor(databasePath), 1);
    const sql = new DatabaseSync(databasePath, { readOnly: true });
    try {
      const user = sql.prepare('SELECT username, totp_enabled, totp_secret_encrypted FROM users').get();
      assert.equal(user.username, 'admin');
      assert.equal(user.totp_enabled, 0);
      assert.equal(user.totp_secret_encrypted, null);
    } finally { sql.close(); }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
