import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';

export type LicensePlan = 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';

export type LicenseEntitlement = {
  version: 1;
  licenseId: string;
  organizationCode: string;
  installationId: string;
  deviceFingerprint: string;
  plan: LicensePlan;
  features: string[];
  issuedAt: string;
  expiresAt: string;
  offlineGraceDays: number;
};

function decodePart(value: string): Buffer {
  return Buffer.from(value, 'base64url');
}

export function signLicense(payload: LicenseEntitlement, privateKeyPem: string): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = sign(null, Buffer.from(encodedPayload), createPrivateKey(privateKeyPem));
  return `${encodedPayload}.${signature.toString('base64url')}`;
}

export function verifyLicense(token: string, publicKeyPem: string): LicenseEntitlement {
  const [encodedPayload, encodedSignature, extra] = token.split('.');
  if (!encodedPayload || !encodedSignature || extra) throw new Error('Licença malformada.');
  const valid = verify(
    null,
    Buffer.from(encodedPayload),
    createPublicKey(publicKeyPem),
    decodePart(encodedSignature),
  );
  if (!valid) throw new Error('Assinatura da licença inválida.');
  const payload = JSON.parse(decodePart(encodedPayload).toString('utf8')) as LicenseEntitlement;
  if (payload.version !== 1 || !payload.licenseId || !payload.organizationCode)
    throw new Error('Conteúdo da licença inválido.');
  return payload;
}
