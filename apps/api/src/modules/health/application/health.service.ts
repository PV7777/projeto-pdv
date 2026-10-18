import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Environment } from '../../../config/environment.schema';

export interface HealthReport {
  status: 'ok';
  service: string;
  timestamp: string;
}

@Injectable()
export class HealthService {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  getReport(): HealthReport {
    return {
      status: 'ok',
      service: this.config.get('APP_NAME', { infer: true }),
      timestamp: new Date().toISOString(),
    };
  }
}
