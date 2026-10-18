# Marco 0: Fundacao

## Objetivo

Criar uma base executavel, estrita e pequena antes de introduzir persistencia ou regras fiscais.

## Entregas

- Monorepo npm preparado para API, frontend e pacotes compartilhados.
- API NestJS com configuracao de ambiente validada.
- Endpoint de saude versionado.
- Teste unitario, verificacao de tipos e build automatizaveis.
- Decisoes arquiteturais iniciais documentadas.

## Fora do escopo

- Banco de dados e migracoes.
- Autenticacao.
- Venda, caixa, pagamentos ou estoque.
- Calculo, XML, assinatura ou transmissao fiscal.
- Frontend.

## Criterios de aceite

1. `npm run typecheck` termina sem erros.
2. `npm test` termina sem falhas.
3. `npm run build` gera a API compilada.
4. `GET /api/v1/health` responde com estado operacional.
