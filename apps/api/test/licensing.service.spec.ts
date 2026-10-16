import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { LicensingService } from '../src/modules/licensing/licensing.service';

describe('LicensingService', () => {
  const directories: string[] = [];
  afterEach(() =>
    directories.splice(0).forEach((directory) => rmSync(directory, { recursive: true })),
  );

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
    const issued = service.issue({
      organizationCode: 'EMP-1234ABCD',
      plan: 'PROFESSIONAL',
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      maxActivations: 1,
      offlineGraceDays: 7,
    });
    const activated = service.activate({
      activationCode: issued.activationCode,
      organizationCode: 'EMP-1234ABCD',
      installationId: 'installation-1',
      deviceFingerprint: 'device-1',
    });
    expect(service.validate(activated.token).valid).toBe(true);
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
