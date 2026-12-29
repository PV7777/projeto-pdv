# Licenciamento comercial

## Modelo adotado

O servidor é a única parte que possui a chave privada Ed25519. O aplicativo distribui apenas a
chave pública e, portanto, consegue validar licenças sem conseguir emiti-las.

A licença vincula empresa, instalação, computador, plano, recursos, validade e tolerância offline.
O vencimento bloqueia novas operações comerciais, mas preserva login, consultas, relatórios e
backups para que nenhum cliente perca acesso aos próprios dados.

## Preparação do servidor

1. Execute `npm run license:keys` uma única vez em ambiente seguro.
2. Guarde `.local-secrets/license-private.pem` fora do repositório e em cofre de segredos.
3. Distribua `apps/desktop/license-public.pem` dentro do instalador.
4. Configure as variáveis descritas em `.env.example`.
5. Em produção, publique a API exclusivamente por HTTPS e troque `LICENSE_ADMIN_TOKEN`.

Nunca envie a chave privada ao cliente nem a inclua no executável.

## Emissão

Antes da primeira instalação, cadastre o nome da empresa em **Convidar cliente** no painel.
O painel gera um convite de uso único com validade de até 30 dias e reserva o código da empresa.
O cliente digita esse convite no primeiro acesso e cria o administrador. O nome e o código da
empresa vêm do servidor, sem cadastro livre no aplicativo. O primeiro acesso exige conexão;
depois disso, o caixa local pode operar sem conexão dentro das regras da licença.

O convite não é uma licença comercial: ele autoriza o cadastro inicial. Emita a chave de
ativação para o código da empresa reservado e entregue-a separadamente ao administrador.
Convites usados ou vencidos aparecem no painel sem revelar novamente o código secreto.

Para uso administrativo em desenvolvimento, abra `/api/v1/licenses/admin/panel` na API e
informe o `LICENSE_ADMIN_TOKEN`. O painel gera licenças de 30 dias por padrão, lista estados
e permite revogação. A tolerância offline padrão do painel é zero: após o vencimento, novas
operações comerciais ficam bloqueadas. Login, consultas, relatórios e backups permanecem
disponíveis.

Requisição administrativa para `POST /api/v1/licenses/admin/issue`, com o cabeçalho
`Authorization: Bearer <LICENSE_ADMIN_TOKEN>`:

```json
{
  "organizationCode": "EMP-1234ABCD",
  "plan": "PROFESSIONAL",
  "expiresAt": "2027-10-16T23:59:59.000Z",
  "maxActivations": 2,
  "offlineGraceDays": 0,
  "features": ["POS", "INVENTORY", "FISCAL", "REPORTS"]
}
```

A resposta contém o código de ativação exibido uma única vez ao operador comercial.

## Ativação no cliente

O cliente informa o código em **Empresa → Licença → Ativar instalação**. O aplicativo envia o
código da empresa, UUID da instalação e impressão digital do Windows ao servidor. A licença
assinada retornada é verificada e armazenada com a proteção de credenciais do Windows.

## Revogação

Use `POST /api/v1/licenses/admin/<licenseId>/revoke`. Na próxima validação online a instalação
será recusada. Se a rede estiver indisponível, a licença permanece utilizável somente até o fim da
validade mais a tolerância offline assinada.

## Produção

Antes de disponibilizar comercialmente, substitua o repositório JSON do módulo por PostgreSQL,
coloque a API atrás de TLS, limite requisições, registre auditoria administrativa e mantenha uma
rotina testada de rotação e recuperação da chave privada.
