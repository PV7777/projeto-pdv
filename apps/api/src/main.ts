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

  await app.listen(
    config.get('PORT', { infer: true }),
    config.get('NODE_ENV', { infer: true }) === 'production' ? '0.0.0.0' : '127.0.0.1',
  );
}

void bootstrap();
