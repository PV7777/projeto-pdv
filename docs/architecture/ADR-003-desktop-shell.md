# ADR-003: Aplicativo desktop com Electron

- Status: aceito
- Data: 2026-10-14

## Contexto

O PDV precisa ser iniciado por um executavel no computador do caixa, funcionar sem depender do
navegador e futuramente acessar dispositivos locais como impressora, balanca, leitor e
certificado digital.

## Decisao

A interface React sera distribuida dentro de uma casca Electron. A mesma SPA continuara podendo
ser executada no navegador para desenvolvimento e integracoes remotas.

O renderer nao tera acesso direto ao Node.js. Recursos locais serao expostos por uma API minima
no preload, usando `contextBridge` e canais IPC explicitamente permitidos.

Configuracao obrigatoria da janela:

- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: true`
- bloqueio de navegacao para enderecos externos
- abertura de links externos somente pelo navegador padrao do sistema

## Evolucao planejada

1. Empacotar uma versao portatil para homologacao.
2. Incorporar persistencia local e sincronizacao com servidor central.
3. Criar adaptadores isolados para impressora, leitor, balanca e certificado.
4. Adicionar instalador, assinatura de codigo e atualizacao controlada.

## Consequencias

O artefato Windows fica maior do que uma SPA pura, pois inclui o Chromium. Em compensacao, o
ambiente de execucao passa a ser previsivel e permite integracao segura com hardware do caixa.
