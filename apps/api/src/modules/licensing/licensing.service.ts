import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'node:fs';

import type { Environment } from '../../config/environment.schema';
import { LicenseRepository } from './license.repository';
import {
  signLicense,
  verifyLicense,
  type LicenseEntitlement,
  type LicensePlan,
} from './license-token';

@Injectable()
export class LicensingService {
  private readonly repository: LicenseRepository;
  private readonly privateKey: string;
  private readonly publicKey: string;

  constructor(config: ConfigService<Environment, true>) {
    this.repository = new LicenseRepository(config.get('LICENSE_DATA_PATH', { infer: true }));
    this.privateKey = readFileSync(config.get('LICENSE_PRIVATE_KEY_PATH', { infer: true }), 'utf8');
    this.publicKey = readFileSync(config.get('LICENSE_PUBLIC_KEY_PATH', { infer: true }), 'utf8');
  }

  issue(input: {
    organizationCode: string;
    plan: LicensePlan;
    expiresAt: string;
    maxActivations: number;
    offlineGraceDays: number;
    features?: string[];
  }) {
    const organizationCode = String(input.organizationCode ?? '')
      .trim()
      .toUpperCase();
    if (!/^EMP-[A-F0-9]{8}$/.test(organizationCode)) throw new Error('Código da empresa inválido.');
    if (!['STARTER', 'PROFESSIONAL', 'ENTERPRISE'].includes(input.plan))
      throw new Error('Plano inválido.');
    if (
      !Number.isInteger(input.maxActivations) ||
      input.maxActivations < 1 ||
      input.maxActivations > 100
    )
      throw new Error('Quantidade de ativações inválida.');
    if (
      !Number.isInteger(input.offlineGraceDays) ||
      input.offlineGraceDays < 1 ||
      input.offlineGraceDays > 30
    )
      throw new Error('Tolerância offline inválida.');
    if (!Number.isFinite(Date.parse(input.expiresAt)) || Date.parse(input.expiresAt) <= Date.now())
      throw new Error('Validade da licença inválida.');
    const { record, activationCode } = this.repository.issue({
      organizationCode,
      plan: input.plan,
      expiresAt: new Date(input.expiresAt).toISOString(),
      maxActivations: input.maxActivations,
      offlineGraceDays: input.offlineGraceDays,
      features: input.features?.map(String) ?? ['POS', 'INVENTORY', 'FISCAL', 'REPORTS'],
    });
    return { licenseId: record.id, activationCode, ...record };
  }

  activate(input: {
    activationCode: string;
    organizationCode: string;
    installationId: string;
    deviceFingerprint: string;
  }) {
    const record = this.repository.findByCode(input.activationCode);
    if (!record || record.organizationCode !== String(input.organizationCode).toUpperCase())
      throw new Error('Código de ativação inválido para esta empresa.');
    if (record.revokedAt) throw new Error('Esta licença foi revogada.');
    if (Date.parse(record.expiresAt) <= Date.now()) throw new Error('Esta licença está vencida.');
    const existing = record.activations.find(
      (item) => item.installationId === input.installationId,
    );
    if (existing && existing.deviceFingerprint !== input.deviceFingerprint)
      throw new Error('A instalação foi movida para outro computador.');
    if (!existing) {
      if (record.activations.length >= record.maxActivations)
        throw new Error('O limite de computadores desta licença foi atingido.');
      record.activations.push({
        installationId: input.installationId,
        deviceFingerprint: input.deviceFingerprint,
        activatedAt: new Date().toISOString(),
      });
      this.repository.save(record);
    }
    return this.entitlement(record, input.installationId, input.deviceFingerprint);
  }

  validate(token: string) {
    const payload = verifyLicense(token, this.publicKey);
    const record = this.repository.findById(payload.licenseId);
    if (!record || record.revokedAt) throw new Error('Licença inexistente ou revogada.');
    if (Date.parse(record.expiresAt) <= Date.now()) throw new Error('Licença vencida.');
    return { valid: true, entitlement: payload, checkedAt: new Date().toISOString() };
  }

  revoke(id: string) {
    const record = this.repository.findById(id);
    if (!record) throw new Error('Licença não encontrada.');
    record.revokedAt = new Date().toISOString();
    this.repository.save(record);
    return { licenseId: id, revokedAt: record.revokedAt };
  }

  private entitlement(
    record: ReturnType<LicenseRepository['findById']> extends infer R
      ? Exclude<R, undefined>
      : never,
    installationId: string,
    deviceFingerprint: string,
  ) {
    const payload: LicenseEntitlement = {
      version: 1,
      licenseId: record.id,
      organizationCode: record.organizationCode,
      installationId,
      deviceFingerprint,
      plan: record.plan,
      features: record.features,
      issuedAt: new Date().toISOString(),
      expiresAt: record.expiresAt,
      offlineGraceDays: record.offlineGraceDays,
    };
    return {
      token: signLicense(payload, this.privateKey),
      entitlement: payload,
      checkedAt: new Date().toISOString(),
    };
  }
}
