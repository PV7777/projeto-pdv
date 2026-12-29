const { createHash, createPublicKey, verify } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function machineFingerprint() {
  let machineGuid = '';
  if (process.platform === 'win32') {
    const result = spawnSync(
      'reg.exe',
      ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'],
      { encoding: 'utf8', windowsHide: true, timeout: 5_000 },
    );
    machineGuid = /MachineGuid\s+REG_SZ\s+([^\r\n]+)/i.exec(result.stdout ?? '')?.[1]?.trim() ?? '';
  }
  const source = [machineGuid, os.hostname(), os.arch(), os.platform()].join('|');
  return createHash('sha256').update(source).digest('hex').toUpperCase();
}

function verifyToken(token, publicKeyPem) {
  const parts = String(token ?? '').split('.');
  if (parts.length !== 2) throw new Error('Licença assinada malformada.');
  const [payloadPart, signaturePart] = parts;
  const valid = verify(
    null,
    Buffer.from(payloadPart),
    createPublicKey(publicKeyPem),
    Buffer.from(signaturePart, 'base64url'),
  );
  if (!valid) throw new Error('A assinatura da licença não é válida.');
  const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
  if (payload.version !== 1) throw new Error('Versão de licença incompatível.');
  return payload;
}

function createCommercialLicenseManager({ userDataPath, safeStorage, serverUrl, publicKeyPem }) {
  const filename = path.join(userDataPath, 'commercial-license.dat');
  const publicKey = publicKeyPem ?? fs.readFileSync(path.join(__dirname, 'license-public.pem'), 'utf8');
  const fingerprint = machineFingerprint();
  let state = { status: 'UNLICENSED', reason: 'Licença comercial ainda não ativada.' };

  function readContainer() {
    if (!fs.existsSync(filename)) return null;
    const stored = fs.readFileSync(filename);
    if (stored[0] === 0x7b) return JSON.parse(stored.toString('utf8'));
    try {
      const json = safeStorage.isEncryptionAvailable()
        ? safeStorage.decryptString(stored)
        : Buffer.from(stored.toString('utf8'), 'base64').toString('utf8');
      const container = JSON.parse(json);
      writeContainer(container);
      return container;
    } catch {
      throw new Error('Não foi possível ler a licença antiga. Reative com o código de licença.');
    }
  }

  function writeContainer(container) {
    // O token é público e assinado pelo servidor. Cifrar este arquivo com safeStorage
    // impedia a leitura após mudanças no perfil do Windows ou no executável portátil.
    const stored = Buffer.from(JSON.stringify(container), 'utf8');
    const temporary = `${filename}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(temporary, stored, { mode: 0o600 });
      fs.renameSync(temporary, filename);
    } finally {
      if (fs.existsSync(temporary)) fs.rmSync(temporary);
    }
  }

  function evaluate(container, identity) {
    if (container?.invalidReason)
      return { status: 'INVALID', reason: container.invalidReason };
    if (!container?.token)
      return { status: 'UNLICENSED', reason: 'Licença comercial ainda não ativada.' };
    const entitlement = verifyToken(container.token, publicKey);
    if (
      entitlement.organizationCode !== identity.organizationCode ||
      entitlement.installationId !== identity.installationId ||
      entitlement.deviceFingerprint !== fingerprint
    )
      throw new Error('A licença pertence a outra empresa, instalação ou computador.');
    const expiresAt = Date.parse(entitlement.expiresAt);
    const graceUntil = expiresAt + Number(entitlement.offlineGraceDays ?? 0) * 86_400_000;
    if (Date.now() > graceUntil)
      return {
        status: 'EXPIRED',
        reason: 'Licença vencida e período de tolerância encerrado.',
        entitlement,
      };
    return {
      status: Date.now() > expiresAt ? 'GRACE' : 'ACTIVE',
      reason:
        Date.now() > expiresAt ? 'Licença no período de tolerância.' : 'Licença comercial válida.',
      entitlement,
      lastOnlineAt: container.lastOnlineAt ?? '',
    };
  }

  function load(identity) {
    try {
      state = evaluate(readContainer(), identity);
    } catch (error) {
      state = { status: 'INVALID', reason: error instanceof Error ? error.message : String(error) };
    }
    return state;
  }

  async function request(endpoint, body) {
    const response = await fetch(`${String(serverUrl).replace(/\/$/, '')}${endpoint}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(result.message || `Servidor de licenças indisponível (${response.status}).`);
    return result;
  }

  async function activate(activationCode, identity) {
    const result = await request('/licenses/activate', {
      activationCode,
      organizationCode: identity.organizationCode,
      installationId: identity.installationId,
      deviceFingerprint: fingerprint,
    });
    const container = { token: result.token, lastOnlineAt: new Date().toISOString() };
    state = evaluate(container, identity);
    writeContainer(container);
    return state;
  }

  async function refresh(identity) {
    const container = readContainer();
    state = evaluate(container, identity);
    if (!container?.token || !['ACTIVE', 'GRACE'].includes(state.status)) return state;
    try {
      await request('/licenses/validate', { token: container.token });
      if (readContainer()?.token !== container.token) return load(identity);
      container.lastOnlineAt = new Date().toISOString();
      writeContainer(container);
      state = evaluate(container, identity);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      if (/revogada|vencida|inexistente/i.test(reason)) {
        if (readContainer()?.token !== container.token) return load(identity);
        container.invalidReason = reason;
        writeContainer(container);
        state = evaluate(container, identity);
        return state;
      }
      state = { ...state, reason: `${state.reason} Validação online pendente.` };
    }
    return state;
  }

  return { activate, refresh, load, getState: () => state, fingerprint };
}

module.exports = { createCommercialLicenseManager, machineFingerprint, verifyToken };
