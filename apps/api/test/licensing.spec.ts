import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import {
  signLicense,
  verifyLicense,
  type LicenseEntitlement,
} from '../src/modules/licensing/license-token';

describe('licença comercial assinada', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const entitlement: LicenseEntitlement = {
    version: 1,
    licenseId: 'license-1',
    organizationCode: 'EMP-1234ABCD',
    installationId: 'installation-1',
    deviceFingerprint: 'fingerprint-1',
    plan: 'PROFESSIONAL',
    features: ['POS', 'FISCAL'],
    issuedAt: '2026-10-16T12:00:00.000Z',
    expiresAt: '2027-10-16T12:00:00.000Z',
    offlineGraceDays: 7,
  };

  it('valida uma licença emitida pela chave privada correspondente', () => {
    const token = signLicense(entitlement, privatePem);
    expect(verifyLicense(token, publicPem)).toEqual(entitlement);
  });

  it('rejeita licença alterada depois da assinatura', () => {
    const token = signLicense(entitlement, privatePem);
    const [payload, signature] = token.split('.');
    const changed = Buffer.from(JSON.stringify({ ...entitlement, plan: 'ENTERPRISE' })).toString(
      'base64url',
    );
    expect(() => verifyLicense(`${changed}.${signature}`, publicPem)).toThrow(
      'Assinatura da licença inválida',
    );
    expect(payload).not.toBe(changed);
  });
});
