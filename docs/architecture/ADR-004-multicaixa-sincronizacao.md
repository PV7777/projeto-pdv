# ADR-004 — Caixa local e sincronização central

Status: preparação implementada; transporte e serviço central pendentes.

## Objetivo

Um único instalador Windows funciona sem servidor para uma loja com um caixa. Em uma loja com
vários caixas, cada instalação continua registrando vendas localmente e compartilha catálogo,
estoque e vendas por um serviço central. Esse serviço pode rodar em uma VPS; nenhum computador
da loja precisa ser designado como servidor no modo conectado.

## Identidade e permissões

Cada empresa possui `organization_id` e código público. Cada instalação possui `installation_id`.
O operador escolhe Caixa ou Gerência/Administração antes de entrar; a escolha é verificada contra
o perfil autenticado no backend e não concede permissões por si só. Gerente ainda não é um papel
separado: hoje a opção de gestão corresponde ao administrador. Antes de múltiplas lojas, criar
identidade estável de estabelecimento e de terminal de caixa distinta da instalação/licença.

## Entrega de operações

O caixa gera um UUID por tentativa de venda. O banco local grava esse UUID na venda com unicidade
por empresa. Repetir o mesmo UUID e o mesmo corpo retorna o recibo anterior; reutilizá-lo com
outros dados é rejeitado. Na mesma transação, a venda cria um registro em `sync_outbox`.

O futuro cliente de sincronização deve ler a outbox em ordem, enviar por HTTPS, aguardar um recibo
durável do servidor e só então reconhecer o evento localmente. O servidor deve ter unicidade por
`organization_id + operation_id + event_type` e retornar a mesma resposta em reenvios. A fila
local não deve ser apagada por timeout ou erro de rede. Não reenviar pagamentos externos sem
consultar o resultado da transação original.

O evento local `SALE_COMPLETED` está pronto para transporte, mas ainda não existe um servidor
central que o receba. Antes de ativá-lo, versionar o esquema do evento, incluir identidades de
loja/terminal e criar a projeção central de estoque com política explícita para venda simultânea
ou venda offline acima do saldo. O banco PostgreSQL central deve ser a fonte da visão consolidada.

A outbox local agora registra quantidade e horário das tentativas, próxima tentativa e último erro.
Falhas aplicam espera exponencial limitada a uma hora; eventos posteriores não ultrapassam um
evento adiado. O recibo remoto só deve ser gravado após confirmação durável do servidor. O status
local informa total pendente, fila adiada e evento mais antigo.

O cliente de transporte já aceita um endpoint HTTPS, envia um evento por vez com chave de
idempotência e hash do corpo, e exige recibo com o mesmo `operationId`. O estado da fila aparece
no centro de implantação. O transporte permanece desligado até existir o serviço central e uma
credencial própria por instalação; ligar um destino arbitrário poderia expor dados de vendas.
Além de `SALE_COMPLETED`, a outbox registra `SALE_CANCELLED` e `SALE_RETURNED` na mesma transação
das alterações locais. A ordem segue a inserção dos eventos, inclusive quando recebem o mesmo
horário. O serviço central deverá aplicar esses eventos de modo idempotente.

## Instalação

Distribuir um instalador NSIS por usuário, com atalhos e atualização controlada. Primeiro acesso:
criar empresa/administrador no modo local ou informar código de vinculação no modo multicaixa.
O vínculo multicaixa ainda não está implementado. O usuário final não deve instalar Node.js,
PostgreSQL nem copiar arquivos SQLite para uma pasta de rede.

## Critérios antes de comercializar multicaixa

1. Dois caixas compartilhando preços, clientes e estoque via serviço central.
2. Venda offline seguida de reconexão, com um único registro central.
3. Timeout após commit remoto seguido de reenvio, sem duplicação.
4. Dois caixas vendendo a última unidade, com divergência sinalizada e resolvida.
5. Restauração de backup local sem repetir operações já confirmadas.
6. Teste de carga com 200 terminais simulados e métricas de p95, CPU, RAM, disco, conexões e
   crescimento da fila. Dimensionar a VPS pelos resultados, sem assumir que 200 terminais
   representam 200 conexões simultâneas ao PostgreSQL.

## Licenciamento

O painel de emissão está em `/api/v1/licenses/admin/panel`, protegido para operações por token
administrativo. Uma licença de 30 dias usa validade de 30 dias e tolerância offline zero. Após o
vencimento, novas operações comerciais são bloqueadas; consultas e backup permanecem acessíveis.
Produção requer token próprio, chave privada fora do instalador, HTTPS, persistência transacional
central para licenças e monitoramento. O repositório JSON atual serve apenas para desenvolvimento
e homologação.
