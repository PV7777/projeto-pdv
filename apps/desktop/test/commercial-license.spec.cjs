const assert = require('node:assert/strict');
const { generateKeyPairSync, sign } = require('node:crypto');
const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createCommercialLicenseManager, machineFingerprint } = require('../commercial-license.cjs');

test('licença sem tolerância vence no dia definido e revogação online permanece bloqueada', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-license-expiry-'));
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const identity = { organizationCode: 'EMP-1234ABCD', installationId: 'installation-1' };
  const entitlement = { version: 1, ...identity, deviceFingerprint: machineFingerprint(),
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(), offlineGraceDays: 0 };
  const signed = (value) => {
    const payload = Buffer.from(JSON.stringify(value)).toString('base64url');
    return `${payload}.${sign(null, Buffer.from(payload), privateKey).toString('base64url')}`;
  };
  const token = signed(entitlement);
  const filename = path.join(directory, 'commercial-license.dat');
  const store = (value) => writeFileSync(filename, Buffer.from(JSON.stringify(value)).toString('base64'));
  const manager = createCommercialLicenseManager({ userDataPath: directory,
    safeStorage: { isEncryptionAvailable: () => false }, serverUrl: 'https://licenses.invalid',
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString() });
  const originalFetch = global.fetch;
  try {
    store({ token });
    assert.equal(manager.load(identity).status, 'ACTIVE');
    global.fetch = async () => ({ ok: false, status: 400, json: async () => ({ message: 'Licença revogada.' }) });
    assert.equal((await manager.refresh(identity)).status, 'INVALID');
    assert.equal(manager.load(identity).status, 'INVALID');
    store({ token: signed({ ...entitlement, expiresAt: new Date(Date.now() - 1).toISOString() }) });
    assert.equal(manager.load(identity).status, 'EXPIRED');
  } finally {
    global.fetch = originalFetch;
    rmSync(directory, { recursive: true, force: true });
  }
});
