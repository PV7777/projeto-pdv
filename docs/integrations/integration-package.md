# Pacote de integração do PDV

O menu **Implantação → Exportar pacote de integração** gera um JSON versionado com o formato
`pdv-platform.integration.v1`.

O pacote contém a identificação da empresa e os dados operacionais necessários para um sistema
externo consolidar produtos, clientes, vendas, estoque, caixa, financeiro, fornecedores, entradas
e documentos fiscais.

Regras para o sistema consumidor:

- usar `organization.id` como identificador da empresa;
- usar os UUIDs internos como chaves idempotentes;
- tratar valores monetários como strings decimais;
- preservar `exportedAt` para auditoria da carga;
- importar vendas e devoluções de forma idempotente;
- não alterar o banco SQLite diretamente;
- evoluções incompatíveis devem criar `v2` do schema.

O pacote é uma etapa de interoperabilidade offline. Para sincronização automática, o próximo
passo é um conector HTTPS com fila local, confirmação por lote e reprocessamento de falhas.
