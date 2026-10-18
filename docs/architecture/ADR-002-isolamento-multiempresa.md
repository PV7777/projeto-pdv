# ADR-002 — Isolamento multiempresa e propriedade dos usuários

## Status

Aceito.

## Contexto

O PDV será distribuído para empresas diferentes. Dados operacionais, credenciais e configurações
de uma empresa nunca podem ser exibidos ou alterados por usuários de outra empresa.

## Decisão

- Cada instalação desktop mantém seu banco SQLite em uma área privada do perfil do Windows. Esse
  arquivo é a fronteira física da empresa no modo local.
- Cada empresa recebe também um identificador imutável (`organization_id`) e um código público
  aleatório (`EMP-XXXXXXXX`). O código evita confundir contas com nomes semelhantes.
- O primeiro acesso cria uma empresa e seu administrador proprietário. Não existe administrador ou
  senha padrão compartilhados entre clientes.
- Todo funcionário criado recebe o `organization_id` do administrador autenticado e registra o
  `created_by_user_id`. Um operador não pode cadastrar outros usuários.
- Nome de usuário é único dentro do banco da instalação. Na futura API PostgreSQL, a identidade de
  acesso será a composição `organization_id + username`, permitindo nomes iguais em empresas
  diferentes sem misturar as contas.
- Toda tabela de negócio da futura API central (produto, cliente, caixa, estoque, venda, pagamento,
  documento fiscal e integração) deverá possuir `organization_id NOT NULL`. Consultas e comandos
  deverão obter esse identificador exclusivamente da sessão autenticada, nunca do corpo enviado pelo
  cliente.
- Webhooks, idempotência, backups e trilhas de auditoria também serão particionados por empresa.
- As tabelas operacionais do desktop possuem `organization_id`, e consultas, numerações, relatórios,
  devoluções e movimentações são filtrados pela organização autenticada.
- Cada instalação recebe `installation_id` e estado de licença. A chave local é vinculada à dupla
  empresa/instalação; um serviço de licenciamento remoto poderá substituir esse emissor no futuro.
- Após cinco senhas incorretas, o acesso é bloqueado por 15 minutos. A interface encerra sessões
  inativas após 30 minutos.
- O desktop cria backups automáticos a cada 12 horas, criptografados com AES-256-GCM e chave
  protegida pelo Windows quando disponível, mantendo as dez cópias mais recentes.

## Consequências

O modo desktop possui isolamento físico e identidade empresarial explícita. A migração futura para
sincronização central já tem uma chave de tenant definida, sem confiar em filtros enviados pela tela.
O licenciamento local reduz cópias acidentais, mas a proteção comercial definitiva exigirá validação
remota e assinatura assimétrica quando as APIs externas forem implementadas.
