# ADR-002: Convencoes iniciais da API

- Status: aceito
- Data: 2026-10-14

## Decisao

- A API publica sera REST sobre HTTPS e versionada pelo caminho `/api/v1`.
- Identificadores internos serao UUIDs; numeros comerciais sequenciais serao separados deles.
- Datas e horas trafegam em ISO 8601 com fuso explicito e ficam armazenadas como `timestamptz`.
- Erros terao codigo estavel, mensagem para humanos, detalhes estruturados e identificador de
  correlacao.
- Valores monetarios serao serializados como strings decimais nos contratos externos.
- Requisicoes de criacao e finalizacao aceitarao `Idempotency-Key`.
- Endpoints de listagem usarao paginacao por cursor quando a ordenacao puder crescer muito.

## Ainda nao decidido

- Estrategia de autenticacao entre sistemas.
- Politica de retencao de XML e eventos fiscais.
- Provedor inicial de assinatura e transmissao fiscal.
- Limites e cotas da API publica.

Esses pontos serao registrados em ADRs proprios antes da implementacao correspondente.
