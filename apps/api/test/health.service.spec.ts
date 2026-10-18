import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';

import type { Environment } from '../src/config/environment.schema';
import { HealthService } from '../src/modules/health/application/health.service';

describe('HealthService', () => {
  it('retorna a identidade do servico e um instante ISO 8601', () => {
    const config = new ConfigService<Environment, true>({
      NODE_ENV: 'test',
      APP_NAME: 'pdv-api-test',
      PORT: 3_000,
    });
    const service = new HealthService(config);

    const report = service.getReport();

    expect(report.status).toBe('ok');
    expect(report.service).toBe('pdv-api-test');
    expect(Number.isNaN(Date.parse(report.timestamp))).toBe(false);
  });
});
