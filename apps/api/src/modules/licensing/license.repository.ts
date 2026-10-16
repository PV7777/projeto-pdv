import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import type { LicensePlan } from './license-token';

export type LicenseRecord = {
  id: string;
  activationCodeHash: string;
  organizationCode: string;
  plan: LicensePlan;
  features: string[];
  expiresAt: string;
  maxActivations: number;
  offlineGraceDays: number;
  activations: { installationId: string; deviceFingerprint: string; activatedAt: string }[];
  revokedAt: string | null;
  createdAt: string;
};

type Store = { licenses: LicenseRecord[] };

export class LicenseRepository {
  constructor(private readonly filename: string) {}

  private read(): Store {
    if (!existsSync(this.filename)) return { licenses: [] };
    return JSON.parse(readFileSync(this.filename, 'utf8')) as Store;
  }

  private write(store: Store): void {
    mkdirSync(dirname(this.filename), { recursive: true });
    const temporary = `${this.filename}.tmp`;
    writeFileSync(temporary, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
    renameSync(temporary, this.filename);
  }

  static hashActivationCode(code: string): string {
    return createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
  }

  issue(
    input: Omit<
      LicenseRecord,
      'id' | 'activationCodeHash' | 'activations' | 'revokedAt' | 'createdAt'
    >,
  ) {
    const raw =
      randomBytes(15)
        .toString('hex')
        .toUpperCase()
        .match(/.{1,5}/g)
        ?.join('-') ?? '';
    const record: LicenseRecord = {
      ...input,
      id: randomUUID(),
      activationCodeHash: LicenseRepository.hashActivationCode(raw),
      activations: [],
      revokedAt: null,
      createdAt: new Date().toISOString(),
    };
    const store = this.read();
    store.licenses.push(record);
    this.write(store);
    return { record, activationCode: raw };
  }

  findByCode(code: string): LicenseRecord | undefined {
    return this.read().licenses.find(
      (item) => item.activationCodeHash === LicenseRepository.hashActivationCode(code),
    );
  }

  findById(id: string): LicenseRecord | undefined {
    return this.read().licenses.find((item) => item.id === id);
  }

  save(record: LicenseRecord): void {
    const store = this.read();
    const index = store.licenses.findIndex((item) => item.id === record.id);
    if (index < 0) throw new Error('Licença não encontrada.');
    store.licenses[index] = record;
    this.write(store);
  }
}
