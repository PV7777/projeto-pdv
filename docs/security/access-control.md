# Controle de acesso, 2FA e recuperação

## Permissões por operador

Administradores possuem acesso integral. Cada operador recebe somente as permissões necessárias para sua função, separadas em operação, gestão e configuração.

As permissões são verificadas no processo principal do aplicativo. Ocultar uma tela no frontend não é considerado controle de segurança: uma chamada IPC sem a permissão correspondente também é rejeitada.

Para alterar um operador:

1. Entre com uma conta administrativa.
2. Abra **Sistema > Usuários**.
3. Selecione **Permissões** no operador.
4. Marque somente as atividades necessárias e salve.
5. Peça ao operador para sair e entrar novamente.

## Autenticação em dois fatores

O segundo fator usa TOTP padrão, funciona sem internet e é compatível com Microsoft Authenticator, Google Authenticator e aplicativos equivalentes.

Para ativar:

1. Em **Sistema > Usuários**, localize a conta atual.
2. Selecione **Ativar 2FA**.
3. Cadastre a chave exibida no aplicativo autenticador.
4. Guarde os oito códigos de recuperação fora do computador do caixa.
5. Informe o código de seis dígitos para confirmar.

A chave TOTP é cifrada com AES-256-GCM. A chave de cifragem local é protegida pelo mecanismo de credenciais do Windows quando disponível. Os códigos de recuperação são armazenados somente como hashes e cada código pode ser usado uma única vez.

Se outro usuário perder o autenticador, um administrador autorizado pode remover o 2FA dessa conta. A própria conta precisa informar um código TOTP válido para desativar sua proteção.

## Bloqueio e sessão

- Cinco tentativas inválidas de senha, TOTP ou recuperação bloqueiam temporariamente a conta por 15 minutos.
- A sessão expira após 30 minutos sem atividade.
- Alterações de permissões e 2FA entram na trilha de auditoria encadeada.
- Funcionários continuam vinculados somente à empresa do administrador que os criou.

## Backup e restauração

O aplicativo mantém até dez backups automáticos cifrados. A tela **Sistema > Backup** permite criar uma cópia imediata, restaurar a cópia automática mais recente e configurar uma pasta externa ou sincronizada.

Antes de restaurar, o aplicativo valida a integridade e as tabelas essenciais do banco. O arquivo atual é preservado como cópia de segurança anterior à restauração.
