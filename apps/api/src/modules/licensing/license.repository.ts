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

export type EnrollmentInvite = {
  codeHash: string;
  organizationCode: string;
  companyName: string;
  expiresAt: string;
  createdAt: string;
  claimedInstallationId: string | null;
  claimedFingerprint: string | null;
  claimedAt: string | null;
};

type Store = { licenses: LicenseRecord[]; invites: EnrollmentInvite[] };

export class LicenseRepository {
  constructor(private readonly filename: string) {}

  private read(): Store {
    if (!existsSync(this.filename)) return { licenses: [], invites: [] };
    const store = JSON.parse(readFileSync(this.filename, 'utf8')) as Store;
    return { licenses: store.licenses ?? [], invites: store.invites ?? [] };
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

  list(): LicenseRecord[] {
    return this.read().licenses;
  }

  save(record: LicenseRecord): void {
    const store = this.read();
    const index = store.licenses.findIndex((item) => item.id === record.id);
    if (index < 0) throw new Error('Licença não encontrada.');
    store.licenses[index] = record;
    this.write(store);
  }

  issueInvite(companyName: string, expiresAt: string) {
    const code = randomBytes(20).toString('hex').toUpperCase().match(/.{1,5}/g)?.join('-') ?? '';
    const store = this.read();
    let organizationCode: string;
    do {
      organizationCode = `EMP-${randomBytes(4).toString('hex').toUpperCase()}`;
    } while (store.invites.some((invite) => invite.organizationCode === organizationCode));
    const invite: EnrollmentInvite = {
      codeHash: LicenseRepository.hashActivationCode(code), organizationCode, companyName,
      expiresAt, createdAt: new Date().toISOString(), claimedInstallationId: null,
      claimedFingerprint: null, claimedAt: null,
    };
    store.invites.push(invite);
    this.write(store);
    return { code, organizationCode, companyName, expiresAt };
  }

  claimInvite(code: string, installationId: string, deviceFingerprint: string) {
    const store = this.read();
    const invite = store.invites.find((item) => item.codeHash === LicenseRepository.hashActivationCode(code));
    if (!invite || Date.parse(invite.expiresAt) <= Date.now()) throw new Error('Convite inválido ou vencido.');
    if (invite.claimedInstallationId &&
        (invite.claimedInstallationId !== installationId || invite.claimedFingerprint !== deviceFingerprint))
      throw new Error('Este convite já foi utilizado em outra instalação.');
    if (!invite.claimedInstallationId) {
      invite.claimedInstallationId = installationId;
      invite.claimedFingerprint = deviceFingerprint;
      invite.claimedAt = new Date().toISOString();
      this.write(store);
    }
    return { organizationCode: invite.organizationCode, companyName: invite.companyName };
  }

  listInvites() {
    return this.read().invites.map(({ codeHash: _hash, ...invite }) => invite);
  }
}
