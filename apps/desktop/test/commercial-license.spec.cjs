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

test('validação antiga não sobrescreve uma licença recém-ativada', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-license-race-'));
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const identity = { organizationCode: 'EMP-1234ABCD', installationId: 'installation-1' };
  const signed = (licenseId) => {
    const payload = Buffer.from(JSON.stringify({ version: 1, ...identity,
      licenseId, deviceFingerprint: machineFingerprint(),
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(), offlineGraceDays: 0,
    })).toString('base64url');
    return `${payload}.${sign(null, Buffer.from(payload), privateKey).toString('base64url')}`;
  };
  const oldToken = signed('old');
  const newToken = signed('new');
  writeFileSync(path.join(directory, 'commercial-license.dat'),
    Buffer.from(JSON.stringify({ token: oldToken })).toString('base64'));
  const manager = createCommercialLicenseManager({ userDataPath: directory,
    safeStorage: { isEncryptionAvailable: () => false }, serverUrl: 'https://licenses.invalid',
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString() });
  const originalFetch = global.fetch;
  let finishValidation;
  try {
    global.fetch = async (url) => url.endsWith('/validate')
      ? new Promise((resolve) => { finishValidation = resolve; })
      : { ok: true, json: async () => ({ token: newToken }) };
    const pending = manager.refresh(identity);
    await manager.activate('new-code', identity);
    finishValidation({ ok: false, status: 400,
      json: async () => ({ message: 'Licença inexistente ou revogada.' }) });
    assert.equal((await pending).entitlement.licenseId, 'new');
    assert.equal(manager.load(identity).entitlement.licenseId, 'new');
  } finally {
    global.fetch = originalFetch;
    rmSync(directory, { recursive: true, force: true });
  }
});

test('licença ativada continua legível quando a chave do Windows muda', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-license-portable-'));
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const identity = { organizationCode: 'EMP-1234ABCD', installationId: 'installation-1' };
  const payload = Buffer.from(JSON.stringify({ version: 1, ...identity,
    deviceFingerprint: machineFingerprint(),
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(), offlineGraceDays: 0,
  })).toString('base64url');
  const token = `${payload}.${sign(null, Buffer.from(payload), privateKey).toString('base64url')}`;
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const originalFetch = global.fetch;
  try {
    global.fetch = async () => ({ ok: true, json: async () => ({ token }) });
    const manager = createCommercialLicenseManager({ userDataPath: directory,
      safeStorage: { isEncryptionAvailable: () => true,
        encryptString: () => { throw new Error('não deve cifrar'); } },
      serverUrl: 'https://licenses.invalid', publicKeyPem });
    assert.equal((await manager.activate('code', identity)).status, 'ACTIVE');
    const reopened = createCommercialLicenseManager({ userDataPath: directory,
      safeStorage: { isEncryptionAvailable: () => true,
        decryptString: () => { throw new Error('chave diferente'); } },
      serverUrl: 'https://licenses.invalid', publicKeyPem });
    assert.equal(reopened.load(identity).status, 'ACTIVE');
  } finally {
    global.fetch = originalFetch;
    rmSync(directory, { recursive: true, force: true });
  }
});
