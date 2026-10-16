const { generateKeyPairSync } = require('node:crypto');
const { existsSync, mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const privatePath = path.join(root, '.local-secrets', 'license-private.pem');
const publicPath = path.join(root, 'apps', 'desktop', 'license-public.pem');

if (existsSync(privatePath) || existsSync(publicPath)) {
  console.log('Chaves já existem; nenhuma chave foi substituída.');
  process.exit(0);
}

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
mkdirSync(path.dirname(privatePath), { recursive: true });
writeFileSync(privatePath, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
writeFileSync(publicPath, publicKey.export({ type: 'spki', format: 'pem' }));
console.log('Par Ed25519 criado. A chave privada permaneceu em .local-secrets/.');
