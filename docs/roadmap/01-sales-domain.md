# Marco 1: Nucleo do dominio de Vendas

## Entregas

- Agregado `Sale` independente de NestJS e de persistencia.
- Entidade interna `SaleItem` exposta apenas por snapshots imutaveis.
- Objetos de valor `Money`, `Quantity` e `UnitPrice`.
- Estados `DRAFT`, `CONFIRMED` e `CANCELLED`.
- Eventos de dominio para abertura, alteracoes, confirmacao e cancelamento.
- Testes das invariantes, transicoes e precisao decimal.

## Fora do escopo

- Banco de dados, repositorio e reidratacao.
- Endpoints REST e autenticacao.
- Pagamentos, estoque e fiscal.
- Desconto global e rateio entre itens.

## Criterios de aceite

1. Nenhum arquivo do dominio importa NestJS ou ORM.
2. Dinheiro nao usa ponto flutuante binario.
3. Venda confirmada e imutavel em sua composicao.
4. Transicoes invalidas retornam erros de dominio com codigos estaveis.
5. Eventos podem ser drenados pelo publicador da camada de aplicacao.
6. Typecheck, testes, formatacao e build permanecem aprovados.
