import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LicensingService } from '../src/modules/licensing/licensing.service';

describe('LicensingService', () => {
  const directories: string[] = [];
  afterEach(() => {
    vi.useRealTimers();
    directories.splice(0).forEach((directory) => rmSync(directory, { recursive: true }));
  });

  it('emite, ativa, valida e revoga uma licença vinculada ao dispositivo', () => {
    const directory = mkdtempSync(join(tmpdir(), 'pdv-license-service-'));
    directories.push(directory);
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    const privatePath = join(directory, 'private.pem');
    const publicPath = join(directory, 'public.pem');
    writeFileSync(privatePath, privateKey.export({ type: 'pkcs8', format: 'pem' }));
    writeFileSync(publicPath, publicKey.export({ type: 'spki', format: 'pem' }));
    const values: Record<string, string> = {
      LICENSE_DATA_PATH: join(directory, 'licenses.json'),
      LICENSE_PRIVATE_KEY_PATH: privatePath,
      LICENSE_PUBLIC_KEY_PATH: publicPath,
    };
    const service = new LicensingService({ get: (key: string) => values[key] } as never);
    const invite = service.issueInvite('Empresa teste', 7);
    expect(invite.organizationCode).toMatch(/^EMP-[A-F0-9]{8}$/);
    expect(service.listInvites()[0]).not.toHaveProperty('codeHash');
    const deviceFingerprint = 'A'.repeat(64);
    const installationId = '12345678-1234-1234-1234-123456789012';
    expect(service.claimInvite({ code: invite.code, installationId, deviceFingerprint }))
      .toEqual({ organizationCode: invite.organizationCode, companyName: 'Empresa teste' });
    expect(service.claimInvite({ code: invite.code, installationId, deviceFingerprint }).organizationCode)
      .toBe(invite.organizationCode);
    expect(() => service.claimInvite({ code: invite.code,
      installationId: '87654321-1234-1234-1234-123456789012', deviceFingerprint }))
      .toThrow('já foi utilizado');
    const issued = service.issue({
      organizationCode: 'EMP-1234ABCD',
      plan: 'PROFESSIONAL',
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      maxActivations: 1,
      offlineGraceDays: 0,
    });
    expect(service.list()).toHaveLength(1);
    expect(service.list()[0]).not.toHaveProperty('activationCodeHash');
    const activated = service.activate({
      activationCode: issued.activationCode,
      organizationCode: 'EMP-1234ABCD',
      installationId: 'installation-1',
      deviceFingerprint: 'device-1',
    });
    expect(service.validate(activated.token).valid).toBe(true);
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.parse(issued.expiresAt) + 1));
    expect(() => service.validate(activated.token)).toThrow('vencida');
    vi.useRealTimers();
    expect(() =>
      service.activate({
        activationCode: issued.activationCode,
        organizationCode: 'EMP-1234ABCD',
        installationId: 'installation-2',
        deviceFingerprint: 'device-2',
      }),
    ).toThrow('limite de computadores');
    service.revoke(issued.licenseId);
    expect(() => service.validate(activated.token)).toThrow('revogada');
  });
});
