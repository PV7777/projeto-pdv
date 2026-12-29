import { describe, expect, it } from 'vitest';

import { validateEnvironment } from '../src/config/environment.schema';

describe('validateEnvironment', () => {
  it('aplica valores padrao seguros', () => {
    expect(validateEnvironment({})).toEqual({
      NODE_ENV: 'development',
      APP_NAME: 'pdv-api',
      PORT: 3_000,
      LICENSE_DATA_PATH: '../../.local-data/licenses.json',
      LICENSE_PRIVATE_KEY_PATH: '../../.local-secrets/license-private.pem',
      LICENSE_PUBLIC_KEY_PATH: '../desktop/license-public.pem',
      LICENSE_ADMIN_TOKEN: 'development-admin-token-change-me',
    });
  });

  it('converte uma porta valida recebida como texto', () => {
    expect(validateEnvironment({ PORT: '4100' }).PORT).toBe(4_100);
  });

  it('rejeita uma porta fora do intervalo TCP', () => {
    expect(() => validateEnvironment({ PORT: '70000' })).toThrow(
      'Configuracao de ambiente invalida',
    );
  });

  it('exige token administrativo próprio em produção', () => {
    expect(() => validateEnvironment({ NODE_ENV: 'production' })).toThrow('LICENSE_ADMIN_TOKEN');
  });
});
