import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

import { AppModule } from './app.module';
import type { Environment } from './config/environment.schema';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });
  const config = app.get(ConfigService<Environment, true>);

  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1');

  await app.listen(config.get('PORT', { infer: true }), '0.0.0.0');
}

void bootstrap();
