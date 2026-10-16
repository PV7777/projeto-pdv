import { Body, Controller, Headers, HttpException, HttpStatus, Param, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Environment } from '../../config/environment.schema';
import type { LicensePlan } from './license-token';
import { LicensingService } from './licensing.service';

@Controller('licenses')
export class LicensingController {
  constructor(
    private readonly service: LicensingService,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  @Post('activate')
  activate(@Body() body: Record<string, unknown>) {
    return this.execute(() =>
      this.service.activate({
        activationCode: String(body.activationCode ?? ''),
        organizationCode: String(body.organizationCode ?? ''),
        installationId: String(body.installationId ?? ''),
        deviceFingerprint: String(body.deviceFingerprint ?? ''),
      }),
    );
  }

  @Post('validate')
  validate(@Body() body: Record<string, unknown>) {
    return this.execute(() => this.service.validate(String(body.token ?? '')));
  }

  @Post('admin/issue')
  issue(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    this.assertAdmin(authorization);
    return this.execute(() =>
      this.service.issue({
        organizationCode: String(body.organizationCode ?? ''),
        plan: String(body.plan ?? '') as LicensePlan,
        expiresAt: String(body.expiresAt ?? ''),
        maxActivations: Number(body.maxActivations),
        offlineGraceDays: Number(body.offlineGraceDays),
        features: Array.isArray(body.features) ? body.features.map(String) : undefined,
      }),
    );
  }

  @Post('admin/:id/revoke')
  revoke(@Headers('authorization') authorization: string | undefined, @Param('id') id: string) {
    this.assertAdmin(authorization);
    return this.execute(() => this.service.revoke(id));
  }

  private assertAdmin(authorization: string | undefined): void {
    const expected = `Bearer ${this.config.get('LICENSE_ADMIN_TOKEN', { infer: true })}`;
    if (authorization !== expected)
      throw new HttpException('Credencial administrativa inválida.', HttpStatus.UNAUTHORIZED);
  }

  private execute<T>(operation: () => T): T {
    try {
      return operation();
    } catch (error) {
      throw new HttpException(
        error instanceof Error ? error.message : 'Falha no licenciamento.',
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
