import { z } from 'zod';

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_NAME: z.string().trim().min(1).default('pdv-api'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3_000),
  LICENSE_DATA_PATH: z.string().trim().min(1).default('../../.local-data/licenses.json'),
  LICENSE_PRIVATE_KEY_PATH: z
    .string()
    .trim()
    .min(1)
    .default('../../.local-secrets/license-private.pem'),
  LICENSE_PUBLIC_KEY_PATH: z.string().trim().min(1).default('../desktop/license-public.pem'),
  LICENSE_ADMIN_TOKEN: z.string().trim().min(24).default('development-admin-token-change-me'),
});

export type Environment = z.infer<typeof environmentSchema>;

export function validateEnvironment(input: Record<string, unknown>): Environment {
  if (input.NODE_ENV === 'production' &&
      (!input.LICENSE_ADMIN_TOKEN || input.LICENSE_ADMIN_TOKEN === 'development-admin-token-change-me'))
    throw new Error('Configuracao de ambiente invalida: defina LICENSE_ADMIN_TOKEN exclusivo em produção.');
  const result = environmentSchema.safeParse(input);

  if (!result.success) {
    throw new Error(`Configuracao de ambiente invalida: ${z.prettifyError(result.error)}`);
  }

  return result.data;
}
