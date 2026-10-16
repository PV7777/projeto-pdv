# Dominio de Vendas

## Responsabilidade

O dominio de Vendas controla a composicao comercial da operacao: abertura, itens, quantidades,
precos, descontos por item, totais, confirmacao e cancelamento comercial. Ele nao calcula
tributos, autoriza pagamentos, movimenta estoque nem transmite documentos fiscais.

## Estados

```text
DRAFT ──confirmar──> CONFIRMED ──cancelar──> CANCELLED
```

- `DRAFT`: itens podem ser incluidos, alterados e removidos.
- `CONFIRMED`: composicao e totais ficam imutaveis.
- `CANCELLED`: estado terminal, registrado com data e motivo auditavel.

O status fiscal e o status financeiro sao independentes deste fluxo. A camada de aplicacao sera
responsavel por coordenar pagamento, estoque e fiscal antes de concluir transicoes que dependam
desses dominios.

## Invariantes atuais

1. Venda sempre pertence a um tenant, estabelecimento e terminal validos.
2. Somente venda `DRAFT` aceita alteracoes em itens.
3. Identificadores de venda, produto e item sao UUIDs.
4. Quantidade e estritamente positiva e possui no maximo quatro casas decimais.
5. Preco unitario e nao negativo e possui no maximo dez casas decimais.
6. Total bruto do item e `quantidade × preco unitario`, arredondado em duas casas por
   `ROUND_HALF_UP`.
7. Desconto do item fica entre zero e o total bruto do proprio item.
8. Venda vazia ou com total zero nao pode ser confirmada.
9. Venda confirmada nao pode ter sua composicao alterada.
10. Cancelamento exige venda confirmada e motivo entre 5 e 255 caracteres.

## Decisoes de precisao

- Contratos recebem decimais como strings.
- O dominio usa `decimal.js`; nenhum valor financeiro passa por `number`.
- Quantidades preservam ate quatro casas.
- Precos unitarios preservam ate dez casas.
- Totais comerciais possuem duas casas.

Essas regras tratam o calculo comercial. O motor fiscal tera politicas explicitas de precisao e
arredondamento para cada tributo.

## Limites intencionais deste incremento

- Desconto global ainda nao existe. Ele exigira rateio deterministico entre itens e tratamento
  de residuo de centavos antes da geracao fiscal.
- Pagamentos, troco e estornos pertencem ao dominio de Pagamentos.
- Reserva e baixa pertencem ao dominio de Estoque.
- NCM, CFOP, CST, CSOSN e valores tributarios pertencem ao snapshot fiscal.
- Persistencia e reidratacao serao introduzidas junto do repositorio e das migracoes.
