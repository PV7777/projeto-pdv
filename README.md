# PDV Platform

Sistema modular de frente de caixa desktop com base fiscal brasileira e preparação para integrações.

## Estado atual

O aplicativo Windows já opera vendas, caixa, estoque, clientes, fornecedores, entradas por NF-e,
devoluções, pagamentos avulsos/TEF de homologação, impressão, relatórios e administração de
usuários. Os itens vendidos preservam um snapshot tributário imutável. Cada instalação possui
empresa, licença e dados isolados, além de backup local automático criptografado.

O caixa também permite salvar orçamentos com validade e observações, consultar seu histórico,
recusar propostas e carregar um orçamento pendente para venda. O valor é conferido novamente na
finalização; mudanças de preço ou promoção exigem criar um novo orçamento. Orçamentos não
reservam estoque.

No cadastro de produtos, a ação **Etiquetas** gera um PDF A4 com até 96 etiquetas por produto,
incluindo nome, preço, SKU e código de barras Code 128. Confira alinhamento e leitura com a
impressora e o leitor usados na loja antes de imprimir em lote.

Cancelamentos exigem caixa aberto, motivo e forma de restituição. O sistema registra o valor
calculado para restituição, devolve o estoque e inclui restituições em dinheiro na
conferência do caixa, mesmo quando a venda ocorreu em outro turno. Para PIX ou cartão, o estorno
é externo: conclua-o e informe a referência da operação antes de registrar o cancelamento ou a devolução.
Vendas, cancelamentos e devoluções entram na fila local de sincronização em ordem.

O módulo fiscal local também calcula ICMS-ST, FCP, DIFAL, redução de base e campos configuráveis de
IBS/CBS/Imposto Seletivo, seleciona CFOP interno ou interestadual pela UF do cliente e cria uma fila
de rascunhos XML. Esses rascunhos não são documentos autorizados. O roteiro de integração está em
[`fiscal-go-live.md`](fiscal-go-live.md).

Emissão, assinatura e transmissão de NFC-e/NF-e para a SEFAZ continuam planejadas para a etapa de
integrações externas; os comprovantes atuais são não fiscais.

## Requisitos locais

- Node.js 24 ou superior
- npm 11 ou superior
- PostgreSQL será usado na futura operação central/sincronizada; o desktop funciona hoje com SQLite

## Comandos

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build
```

Para executar como aplicativo desktop durante o desenvolvimento:

```bash
npm run desktop
```

Para gerar o executavel portatil do Windows:

```bash
npm run build:desktop
```

O arquivo final sera criado na pasta `release`.

Se o Windows não conseguir desbloquear a chave de um perfil local antigo, o aplicativo mostra
um aviso. É possível recuperar o banco original, mantendo usuários, senhas e vendas; antes disso,
o programa salva cópias do banco e da chave antiga e desativa o segundo fator anterior. Os backups
criptografados com a chave antiga ainda dependem da proteção original do Windows. Também é
possível abrir um perfil novo sem alterar o banco anterior; ele começa sem usuários e vendas.

Para gerar o instalador Windows com atalhos:

```bash
npm run build:installer
```

O painel de emissão de licenças fica em `http://localhost:3000/api/v1/licenses/admin/panel`
quando a API está em execução. Ele usa `LICENSE_ADMIN_TOKEN`, que deve ser definido com um
segredo próprio em produção. O modo multicaixa central ainda está em preparação; consulte
[`ADR-004`](docs/architecture/ADR-004-multicaixa-sincronizacao.md).

Para cadastrar uma instalação nova, emita primeiro um convite de acesso único no mesmo painel.
O cliente informa o convite na primeira abertura, cria o administrador e recebe automaticamente
o código da empresa associado ao convite. O primeiro cadastro exige acesso ao servidor de licenças.
Se o servidor não estiver no computador local, informe sua URL HTTPS na tela inicial; o endereço
será guardado para a ativação e validação posterior da licença. Instalações já cadastradas
continuam entrando normalmente.

Com a API e o frontend em execução de desenvolvimento:

- Interface: `http://localhost:5174`
- API: `http://localhost:3000/api/v1/health`

## Organização

- `apps/api`: API REST e orquestracao dos dominios.
- `apps/web`: SPA do PDV orientada por teclado.
- `apps/desktop`: aplicativo Electron, banco local, segurança, impressão e backups.
- `packages`: contratos e bibliotecas compartilhadas, quando surgirem casos reais de reuso.
- `docs/architecture`: decisoes arquiteturais versionadas.
- `docs/roadmap`: escopo e criterios de aceite de cada incremento.
