# Roteiro de integração fiscal: NFC-e/NF-e

Este documento começa onde o modo local termina. O aplicativo já calcula e congela os tributos,
seleciona CFOP interno/interestadual, reserva numeração e gera um rascunho XML para diagnóstico. O
rascunho **não é uma NFC-e autorizada** e não pode ser entregue como documento fiscal.

## 1. Validar a operação com a contabilidade

1. Confirmar CRT/regime tributário de cada empresa e filial.
2. Revisar NCM, CEST, origem, CFOP, CST/CSOSN e alíquotas por grupo de produtos.
3. Definir quando se aplicam ICMS-ST, FCP, DIFAL, redução de base, IPI e benefícios fiscais.
4. Obter os códigos vigentes de CST e `cClassTrib` de IBS/CBS e definir as alíquotas aplicáveis.
5. Registrar por escrito a vigência de cada regra. Não usar um perfil genérico para operações
   diferentes.

As tabelas e leiautes da Reforma Tributária devem ser versionados, pois continuam recebendo
atualizações. Consulte os [informes técnicos do Portal da NF-e](https://www.nfe.fazenda.gov.br/portal/listaConteudo.aspx?AspxAutoDetectCookieSupport=1&tipoConteudo=hXzemuyNHW4%3D)
e o [cronograma oficial da Receita Federal](https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/programas-e-atividades/reforma-tributaria-do-consumo/orientacoes-da-reforma-tributaria).

## 2. Credenciar cada empresa na SEFAZ

1. Solicitar à Secretaria da Fazenda da UF o credenciamento de NFC-e, modelo 65.
2. Solicitar acesso primeiro ao ambiente de homologação.
3. Obter o CSC e seu identificador para o QR Code da NFC-e.
4. Confirmar série, numeração inicial e regras estaduais de contingência.
5. Repetir o processo para cada CNPJ/inscrição estadual/UF atendido pelo sistema.

O credenciamento não é uma única API nacional. Endereços, disponibilidade e regras podem variar
por UF e ambiente.

## 3. Adquirir e instalar o certificado

1. Adquirir certificado ICP-Brasil compatível com o CNPJ emissor; o A1 é o formato recomendado para
   automação local.
2. Importar o arquivo PFX/P12 usando uma tela protegida e nunca gravar a senha em texto simples.
3. Guardar o certificado e a senha cifrados com proteção do Windows.
4. Exibir validade, CNPJ do titular e aviso antecipado de expiração.

O MOC exige assinatura das mensagens XML e certificado com o CNPJ de estabelecimento da empresa.
Consulte o [MOC 7.0 oficial](https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?conteudo=LrBx7WT9PuA%3D).

## 4. Incorporar os artefatos oficiais

1. Baixar os schemas XSD vigentes de NF-e/NFC-e.
2. Fixar a versão do schema no código e registrar a data de publicação.
3. Importar as tabelas oficiais de NCM, CFOP, meios de pagamento, CST e `cClassTrib`.
4. Criar um processo controlado de atualização dessas tabelas, com histórico e rollback.
5. Substituir o rascunho local pelo XML oficial modelo 65 validado no XSD.

## 5. Implementar os adaptadores

Separar os componentes abaixo para que mudanças estaduais ou de fornecedor não contaminem a venda:

1. `FiscalXmlBuilder`: monta o XML oficial a partir do snapshot imutável.
2. `FiscalSchemaValidator`: valida o XML no XSD antes de transmiti-lo.
3. `CertificateVault`: importa, cifra e disponibiliza o A1 somente durante a assinatura.
4. `XmlSigner`: assina o `infNFe` conforme XMLDSig.
5. `SefazClient`: consulta status, envia lote, consulta recibo e protocolo.
6. `ContingencyManager`: controla indisponibilidade, reenvio e reconciliação.
7. `DanfeNfceRenderer`: gera QR Code e DANFE somente com regras/URLs oficiais da UF.
8. `FiscalEventClient`: cancelamento, inutilização e demais eventos permitidos.

## 6. Tratar estados e idempotência

Fluxo mínimo recomendado:

`PENDING_CONFIGURATION → READY_TO_SIGN → SIGNED → QUEUED → SENT → AUTHORIZED`

Saídas alternativas:

- `REJECTED`: corrigir cadastro/regra e gerar uma nova tentativa auditada.
- `CONTINGENCY`: emitir conforme a modalidade permitida e reconciliar posteriormente.
- `CANCEL_REQUESTED → CANCELLED`: manter XML, evento e protocolo.
- `DENIED`: não reutilizar a numeração.

Cada envio deve possuir identificador idempotente. Nunca criar duas notas para a mesma venda por
causa de timeout.

## 7. Homologar antes da produção

1. Emitir venda simples, múltiplos itens, desconto, CPF/CNPJ e todos os meios de pagamento.
2. Testar consumidor sem identificação, contribuinte e não contribuinte.
3. Testar operação interna e interestadual.
4. Exercitar rejeições: NCM, CFOP, CST, total, duplicidade e certificado expirado.
5. Testar cancelamento, inutilização, indisponibilidade e recuperação após queda de energia.
6. Conferir XML, DANFE, QR Code, protocolo e escrituração com a contabilidade.
7. Guardar as evidências de homologação por UF e versão do sistema.

## 8. Liberar produção gradualmente

1. Ativar uma empresa e um terminal piloto.
2. Começar com monitoramento e suporte acompanhando cada rejeição.
3. Comparar diariamente vendas, notas autorizadas, cancelamentos e caixa.
4. Bloquear produção se certificado, CSC, schema ou credenciamento estiverem inválidos.
5. Só expandir após fechamento sem divergências e restauração de backup testada.

## 9. Integrações que deverão ser contratadas ou credenciadas

- SEFAZ da UF: credenciamento, CSC e webservices de homologação/produção.
- Autoridade certificadora ICP-Brasil: certificado A1.
- Provedor TEF: SDK, contrato e homologação de adquirentes.
- Serviço central do PDV: licenciamento, sincronização, atualização e observabilidade.

Não é obrigatório contratar uma API fiscal terceirizada. É possível integrar diretamente com a
SEFAZ, mas um provedor fiscal reduz manutenção de endpoints, schemas, contingência e particularidades
estaduais. Essa decisão deve considerar volume, UFs atendidas, custo e capacidade de suporte.

## 10. Componentes gratuitos incorporados ao aplicativo

- Consulta de CEP pelo ViaCEP, com validação de formato e tempo limite.
- Leitura real do certificado A1 pelo armazenamento criptográfico nativo do Windows.
- Validação da senha, presença da chave privada e data de validade antes de armazenar o PFX.
- Senha do A1 protegida pelo Windows e identificação do arquivo por SHA-256.
- Consulta direta do serviço NFC-e 4.00 da SVRS em homologação ou produção.
- Download de atualização por HTTPS somente quando o SHA-256 informado no manifesto confere.

A consulta direta da SVRS está habilitada para AC, AL, AP, CE, DF, ES, PA, PB, PI, RJ, RN, RO,
RR, SC, SE e TO. Outros autorizadores deverão ser adicionados e homologados por UF antes da venda do
sistema nessas regiões. A consulta de status não autoriza notas: montagem no leiaute oficial,
validação XSD, XMLDSig, envio, contingência, eventos e DANFE ainda precisam seguir as etapas acima.
