# ADR-001: Monolito modular como ponto de partida

- Status: aceito
- Data: 2026-10-14

## Contexto

O PDV precisa manter consistencia entre venda, pagamento, estoque, caixa e solicitacao de
emissao fiscal. Ao mesmo tempo, o motor fiscal e as integracoes devem poder ser destacados
para processos ou servicos independentes quando a carga operacional justificar.

## Decisao

O backend comecara como um monolito modular em NestJS. Cada dominio tera fronteiras proprias
e nao acessara tabelas ou classes internas de outro dominio diretamente.

Os dominios iniciais serao:

- Vendas
- Caixa
- Pagamentos
- Catalogo
- Fiscal
- Integracoes
- Empresas e estabelecimentos
- Identidade e acesso

Comandos que alteram mais de um agregado serao coordenados pela camada de aplicacao. Eventos
de dominio representam fatos internos; eventos de integracao somente serao publicados depois
do commit da transacao, por meio de uma outbox.

O processo de emissao fiscal sera assincrono. A confirmacao financeira da venda e a autorizacao
fiscal terao estados separados, impedindo que indisponibilidade da SEFAZ corrompa a operacao
de caixa.

## Regras arquiteturais

1. Controllers validam transporte e delegam casos de uso; nao contem regra de negocio.
2. Dominio nao depende de NestJS, ORM, HTTP, Redis ou SDK de fornecedor fiscal.
3. Valores monetarios usam decimal, nunca ponto flutuante.
4. Documentos emitidos usam snapshots imutaveis dos dados comerciais e fiscais.
5. Toda operacao externa mutavel aceita chave de idempotencia.
6. Toda entidade de negocio pertence a um tenant e, quando aplicavel, a um estabelecimento.
7. Integracoes entre dominios usam portas explicitas ou eventos, nao importacoes acidentais.

## Consequencias

O MVP pode ser implantado como uma unica API, reduzindo custo operacional. As fronteiras
internas exigem disciplina adicional, mas permitem extrair o worker fiscal ou o modulo de
integracoes sem reescrever o dominio.
