const { app, BrowserWindow, ipcMain, shell, dialog, safeStorage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const https = require('node:https');
const { spawn } = require('node:child_process');
const { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } = require('node:crypto');
const { DatabaseSync, backup } = require('node:sqlite');
const { createPdvDatabase } = require('./database.cjs');
const { prepareLocalKeyRecovery, resetLocalTwoFactor } = require('./local-key-recovery.cjs');
const { labelSheetHtml } = require('./product-labels.cjs');
const { createCommercialLicenseManager, machineFingerprint } = require('./commercial-license.cjs');

const APP_PROTOCOLS = new Set(['http:', 'https:']);

function createMainWindow() {
  const mainWindow = new BrowserWindow({
    title: 'PDV Platform',
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    backgroundColor: '#f4f7fb',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const parsedUrl = new URL(url);
    if (APP_PROTOCOLS.has(parsedUrl.protocol)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url !== mainWindow.webContents.getURL()) {
      event.preventDefault();
    }
  });

  const rendererPath = path.join(__dirname, '..', 'web', 'dist', 'index.html');
  void mainWindow.loadFile(rendererPath);
}

let pdvDatabase;
let currentUser = null;
let sessionTouchedAt = 0;
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
let databasePath;
let backupTimer = null;
let licenseManager = null;
let automaticBackupStatus = {
  lastBackupAt: null,
  lastFileName: null,
  backupCount: 0,
  encrypted: true,
  retention: 10,
};

function automaticBackupDirectory() {
  return path.join(app.getPath('userData'), 'backups');
}

function deploymentSettingsPath() {
  return path.join(app.getPath('userData'), 'deployment-settings.json');
}

function readDeploymentSettings() {
  const defaults = {
    externalBackupDirectory: '',
    updateManifestUrl: '',
    updateChannel: 'STABLE',
    automaticUpdateCheck: false,
    certificate: null,
    licenseServerUrl: process.env.PDV_LICENSE_SERVER_URL || 'http://127.0.0.1:3000/api/v1',
  };
  try {
    return { ...defaults, ...JSON.parse(fs.readFileSync(deploymentSettingsPath(), 'utf8')) };
  } catch {
    return defaults;
  }
}

function writeDeploymentSettings(settings) {
  fs.writeFileSync(deploymentSettingsPath(), JSON.stringify(settings, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  return settings;
}

function validatePfxOnWindows(filePath, password) {
  const fileBase64 = Buffer.from(filePath, 'utf8').toString('base64');
  const passwordBase64 = Buffer.from(password, 'utf8').toString('base64');
  const script = `$ErrorActionPreference='Stop'
$file=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${fileBase64}'))
$password=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${passwordBase64}'))
$collection=New-Object Security.Cryptography.X509Certificates.X509Certificate2Collection
$flags=[Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet
$collection.Import([IO.File]::ReadAllBytes($file),$password,$flags)
$certificate=$collection | Where-Object {$_.HasPrivateKey} | Select-Object -First 1
if($null -eq $certificate){throw 'O arquivo não possui certificado com chave privada.'}
[PSCustomObject]@{subject=$certificate.Subject;issuer=$certificate.Issuer;serialNumber=$certificate.SerialNumber;thumbprint=$certificate.Thumbprint;validFrom=$certificate.NotBefore.ToUniversalTime().ToString('o');validUntil=$certificate.NotAfter.ToUniversalTime().ToString('o');hasPrivateKey=$certificate.HasPrivateKey} | ConvertTo-Json -Compress`;
  return new Promise((resolve, reject) => {
    const child = spawn(
      'powershell.exe',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', '-'],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0)
        return reject(
          new Error(
            /password|senha/i.test(stderr)
              ? 'A senha do certificado está incorreta.'
              : `Certificado A1 inválido: ${stderr.trim() || 'falha na leitura do arquivo.'}`,
          ),
        );
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch {
        reject(new Error('Não foi possível interpretar os dados do certificado A1.'));
      }
    });
    child.stdin.end(script);
  });
}

const STATE_CODES = {
  AC: '12',
  AL: '27',
  AP: '16',
  AM: '13',
  BA: '29',
  CE: '23',
  DF: '53',
  ES: '32',
  GO: '52',
  MA: '21',
  MT: '51',
  MS: '50',
  MG: '31',
  PA: '15',
  PB: '25',
  PR: '41',
  PE: '26',
  PI: '22',
  RJ: '33',
  RN: '24',
  RS: '43',
  RO: '11',
  RR: '14',
  SC: '42',
  SP: '35',
  SE: '28',
  TO: '17',
};
const SVRS_STATES = new Set([
  'AC',
  'AL',
  'AP',
  'CE',
  'DF',
  'ES',
  'PA',
  'PB',
  'PI',
  'RJ',
  'RN',
  'RO',
  'RR',
  'SC',
  'SE',
  'TO',
]);

function certificatePassword(settings) {
  if (!settings.certificate?.password || !settings.certificate.protectedByOs) return '';
  return safeStorage.decryptString(Buffer.from(settings.certificate.password, 'base64'));
}

function checkSefazStatus(company) {
  const settings = readDeploymentSettings();
  if (!settings.certificate) throw new Error('Importe e valide o certificado A1 primeiro.');
  const state = String(company.state ?? '').toUpperCase();
  if (!SVRS_STATES.has(state))
    throw new Error(
      `A consulta direta gratuita está habilitada inicialmente para UFs atendidas pela SVRS. UF atual: ${state || 'não informada'}.`,
    );
  const production = company.environment === 'PRODUCTION';
  const endpoint = production
    ? 'https://nfce.svrs.rs.gov.br/ws/NfeStatusServico/NfeStatusServico4.asmx'
    : 'https://nfce-homologacao.svrs.rs.gov.br/ws/NfeStatusServico/NfeStatusServico4.asmx';
  const body = `<?xml version="1.0" encoding="utf-8"?><soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"><soap12:Body><nfeDadosMsg xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeStatusServico4"><consStatServ xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><tpAmb>${production ? '1' : '2'}</tpAmb><cUF>${STATE_CODES[state]}</cUF><xServ>STATUS</xServ></consStatServ></nfeDadosMsg></soap12:Body></soap12:Envelope>`;
  const certificatePath = path.join(app.getPath('userData'), 'certificates', 'fiscal-a1.pfx');
  return new Promise((resolve, reject) => {
    const request = https.request(
      endpoint,
      {
        method: 'POST',
        pfx: fs.readFileSync(certificatePath),
        passphrase: certificatePassword(settings),
        headers: {
          'Content-Type': 'application/soap+xml; charset=utf-8',
          'Content-Length': Buffer.byteLength(body),
        },
        timeout: 15000,
      },
      (response) => {
        let responseBody = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => (responseBody += chunk));
        response.on('end', () => {
          const readTag = (tag) =>
            responseBody.match(new RegExp(`<${tag}>([^<]*)<\\/${tag}>`))?.[1] ?? '';
          const status = readTag('cStat');
          const reason = readTag('xMotivo');
          if (!status)
            return reject(new Error(`Resposta inválida da SEFAZ (HTTP ${response.statusCode}).`));
          resolve({
            status,
            reason,
            receivedAt: readTag('dhRecbto'),
            environment: production ? 'PRODUCTION' : 'HOMOLOGATION',
            endpoint,
          });
        });
      },
    );
    request.on('timeout', () =>
      request.destroy(new Error('Tempo limite excedido na consulta à SEFAZ.')),
    );
    request.on('error', reject);
    request.end(body);
  });
}

function writeDiagnostic(kind, error) {
  try {
    const directory = path.join(app.getPath('userData'), 'diagnostics');
    fs.mkdirSync(directory, { recursive: true });
    const entry = JSON.stringify({
      at: new Date().toISOString(),
      kind,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      version: app.getVersion(),
    });
    fs.appendFileSync(path.join(directory, 'application-errors.jsonl'), `${entry}\n`, 'utf8');
  } catch {
    // O diagnóstico nunca deve interromper a operação do caixa.
  }
}

async function checkConfiguredUpdate() {
  const settings = readDeploymentSettings();
  if (!settings.updateManifestUrl)
    throw new Error('Configure a URL HTTPS do manifesto de atualização.');
  const response = await fetch(settings.updateManifestUrl, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Servidor de atualização respondeu HTTP ${response.status}.`);
  const manifest = await response.json();
  if (!/^\d+\.\d+\.\d+$/.test(String(manifest.version ?? '')))
    throw new Error('Manifesto inválido: versão ausente ou incorreta.');
  if (!String(manifest.downloadUrl ?? '').startsWith('https://'))
    throw new Error('Manifesto inválido: download deve utilizar HTTPS.');
  settings.lastUpdateCheck = new Date().toISOString();
  settings.lastPublishedVersion = manifest.version;
  writeDeploymentSettings(settings);
  return { currentVersion: app.getVersion(), ...manifest };
}

function csvEscape(value) {
  const text = String(value ?? '');
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function rowsToCsv(rows) {
  if (!rows.length) return '\uFEFF';
  const headers = Object.keys(rows[0]);
  return `\uFEFF${headers.map(csvEscape).join(';')}\r\n${rows
    .map((row) => headers.map((header) => csvEscape(row[header])).join(';'))
    .join('\r\n')}\r\n`;
}

function parseCsv(content) {
  const text = String(content).replace(/^\uFEFF/, '');
  const delimiter =
    (text.split(/\r?\n/, 1)[0].match(/;/g) || []).length >=
    (text.split(/\r?\n/, 1)[0].match(/,/g) || []).length
      ? ';'
      : ',';
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"' && quoted && text[index + 1] === '"') {
      field += '"';
      index += 1;
    } else if (char === '"') quoted = !quoted;
    else if (char === delimiter && !quoted) {
      row.push(field.trim());
      field = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  const headers = (rows.shift() || []).map((header) => header.toLowerCase());
  return rows.map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])),
  );
}

function getBackupKey() {
  const keyPath = path.join(app.getPath('userData'), 'backup.key');
  if (fs.existsSync(keyPath)) {
    const stored = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
    const encoded = stored.protected
      ? safeStorage.decryptString(Buffer.from(stored.value, 'base64'))
      : stored.value;
    return Buffer.from(encoded, 'base64');
  }
  const key = randomBytes(32);
  const encoded = key.toString('base64');
  const protectedByOs = safeStorage.isEncryptionAvailable();
  const value = protectedByOs ? safeStorage.encryptString(encoded).toString('base64') : encoded;
  fs.writeFileSync(keyPath, JSON.stringify({ protected: protectedByOs, value }), {
    encoding: 'utf8',
    mode: 0o600,
  });
  return key;
}

function getAuthenticationKey() {
  const keyPath = path.join(app.getPath('userData'), 'authentication.key');
  if (fs.existsSync(keyPath)) {
    const stored = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
    try {
      const encoded = stored.protected
        ? safeStorage.decryptString(Buffer.from(stored.value, 'base64'))
        : stored.value;
      const key = Buffer.from(encoded, 'base64');
      if (key.length !== 32) throw new Error('Chave inválida.');
      return key;
    } catch {
      const error = new Error('Não foi possível desbloquear a chave do perfil local.');
      error.code = 'LOCAL_KEY_UNAVAILABLE';
      throw error;
    }
  }
  const key = randomBytes(32);
  const encoded = key.toString('base64');
  const protectedByOs = safeStorage.isEncryptionAvailable();
  const value = protectedByOs ? safeStorage.encryptString(encoded).toString('base64') : encoded;
  fs.writeFileSync(keyPath, JSON.stringify({ protected: protectedByOs, value }), {
    encoding: 'utf8',
    mode: 0o600,
  });
  return key;
}

function encryptBackup(sourcePath, targetPath) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getBackupKey(), iv);
  const encrypted = Buffer.concat([cipher.update(fs.readFileSync(sourcePath)), cipher.final()]);
  fs.writeFileSync(
    targetPath,
    Buffer.concat([Buffer.from('PDVBAK1'), iv, cipher.getAuthTag(), encrypted]),
  );
}

function decryptBackup(sourcePath, targetPath) {
  const contents = fs.readFileSync(sourcePath);
  if (contents.subarray(0, 7).toString() !== 'PDVBAK1')
    throw new Error('O backup protegido possui formato inválido.');
  const iv = contents.subarray(7, 19);
  const tag = contents.subarray(19, 35);
  const decipher = createDecipheriv('aes-256-gcm', getBackupKey(), iv);
  decipher.setAuthTag(tag);
  fs.writeFileSync(
    targetPath,
    Buffer.concat([decipher.update(contents.subarray(35)), decipher.final()]),
  );
}

function listAutomaticBackups() {
  const directory = automaticBackupDirectory();
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory)
    .filter((name) => /^PDV-auto-.*\.pdvbak$/.test(name))
    .map((name) => ({
      name,
      path: path.join(directory, name),
      stat: fs.statSync(path.join(directory, name)),
    }))
    .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);
}

function refreshAutomaticBackupStatus() {
  const backups = listAutomaticBackups();
  automaticBackupStatus = {
    ...automaticBackupStatus,
    lastBackupAt: backups[0]?.stat.mtime.toISOString() ?? null,
    lastFileName: backups[0]?.name ?? null,
    backupCount: backups.length,
  };
  return automaticBackupStatus;
}

async function createAutomaticBackup() {
  const directory = automaticBackupDirectory();
  fs.mkdirSync(directory, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const temporaryPath = path.join(directory, `.pending-${stamp}.sqlite`);
  const targetPath = path.join(directory, `PDV-auto-${stamp}.pdvbak`);
  const sourceDatabase = new DatabaseSync(databasePath, { readOnly: true });
  try {
    await backup(sourceDatabase, temporaryPath);
    encryptBackup(temporaryPath, targetPath);
    const externalDirectory = readDeploymentSettings().externalBackupDirectory;
    if (externalDirectory) {
      try {
        fs.mkdirSync(externalDirectory, { recursive: true });
        fs.copyFileSync(targetPath, path.join(externalDirectory, path.basename(targetPath)));
      } catch (error) {
        writeDiagnostic('EXTERNAL_BACKUP', error);
      }
    }
  } finally {
    sourceDatabase.close();
    if (fs.existsSync(temporaryPath)) fs.rmSync(temporaryPath);
  }
  for (const expired of listAutomaticBackups().slice(10)) fs.rmSync(expired.path);
  refreshAutomaticBackupStatus();
  return { ...automaticBackupStatus, path: targetPath };
}

function validateBackupDatabase(filePath) {
  const candidate = new DatabaseSync(filePath, { readOnly: true });
  try {
    const integrity = candidate.prepare('PRAGMA integrity_check').get();
    const tables = new Set(
      candidate
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all()
        .map((row) => row.name),
    );
    if (
      integrity.integrity_check !== 'ok' ||
      !['sales', 'products', 'users', 'company_settings'].every((table) => tables.has(table))
    )
      throw new Error('O arquivo selecionado não é um backup válido deste PDV.');
  } finally {
    candidate.close();
  }
}

function replaceDatabaseFrom(source) {
  const safetyPath = `${databasePath}.before-restore-${Date.now()}.bak`;
  pdvDatabase.close();
  pdvDatabase = null;
  fs.copyFileSync(databasePath, safetyPath);
  for (const suffix of ['-wal', '-shm']) {
    const sidecar = `${databasePath}${suffix}`;
    if (fs.existsSync(sidecar)) fs.rmSync(sidecar);
  }
  fs.copyFileSync(source, databasePath);
  app.relaunch();
  app.exit(0);
  return safetyPath;
}

const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>'"]/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;',
      })[char],
  );

function receiptHtml(receipt, paperWidth) {
  const paymentNames = {
    CASH: 'Dinheiro',
    PIX: 'PIX',
    DEBIT: 'Débito',
    CREDIT: 'Crédito',
    STORE_CREDIT: 'Crediário',
  };
  const companyName =
    receipt.company.tradeName || receipt.company.legalName || 'Empresa não configurada';
  const items = receipt.items
    .map(
      (item) =>
        `<tr><td><b>${escapeHtml(item.name)}</b><small>SKU ${escapeHtml(item.sku)} · ${escapeHtml(item.quantity)} ${escapeHtml(item.unit)} × R$ ${escapeHtml(item.unitPrice)}</small></td><td>R$ ${escapeHtml(item.total)}</td></tr>`,
    )
    .join('');
  const payments = receipt.payments
    .map((payment) => {
      const card = payment.cardBrand ? ` · ${escapeHtml(payment.cardBrand)}` : '';
      const installments = payment.method === 'CREDIT' ? ` · ${payment.installments}x` : '';
      const authorization = payment.authorizationCode
        ? ` · Aut. ${escapeHtml(payment.authorizationCode)}`
        : '';
      const capture = payment.captureMode === 'TEF' ? ' · TEF' : ' · Avulsa';
      const nsu = payment.nsu ? ` · NSU ${escapeHtml(payment.nsu)}` : '';
      return `${paymentNames[payment.method] ?? payment.method}: R$ ${payment.amount}${installments}${capture}${card}${authorization}${nsu}`;
    })
    .join('<br>');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page{size:${paperWidth}mm auto;margin:3mm}*{box-sizing:border-box}body{width:${paperWidth - 6}mm;margin:0;color:#000;font:10px Arial,sans-serif}h1{font-size:14px;margin:0 0 3px;text-align:center}p{margin:2px 0;text-align:center}.rule{border-top:1px dashed #000;margin:7px 0}table{width:100%;border-collapse:collapse}td{padding:4px 0;vertical-align:top}td:last-child{text-align:right;white-space:nowrap}small{display:block;font-size:8px;margin-top:2px}.totals{display:grid;grid-template-columns:1fr auto;gap:3px}.total{font-size:14px;font-weight:bold}.notice{font-weight:bold;text-align:center;margin:8px 0}.left{text-align:left}
  </style></head><body><h1>${escapeHtml(companyName)}</h1><p>${receipt.company.cnpj ? `CNPJ ${escapeHtml(receipt.company.cnpj)}` : 'CNPJ não configurado'}</p><p>${escapeHtml(receipt.company.street ?? '')} ${escapeHtml(receipt.company.number ?? '')} ${escapeHtml(receipt.company.city ?? '')}-${escapeHtml(receipt.company.state ?? '')}</p><div class="rule"></div><p class="notice">COMPROVANTE NÃO FISCAL</p><p>Venda #${receipt.number} · ${new Date(receipt.completedAt).toLocaleString('pt-BR')}</p><p>Operador: ${escapeHtml(receipt.operatorName)}</p>${receipt.customerName ? `<p>Cliente: ${escapeHtml(receipt.customerName)} ${escapeHtml(receipt.customerDocument)}</p>` : ''}<div class="rule"></div><table>${items}</table><div class="rule"></div><div class="totals"><span>Subtotal</span><span>R$ ${receipt.subtotal}</span><span>Desconto</span><span>R$ ${receipt.discount}</span><span class="total">TOTAL</span><span class="total">R$ ${receipt.total}</span></div><div class="rule"></div><div class="left">${payments}<br>Pago: R$ ${receipt.paid}<br>Troco: R$ ${receipt.change}</div>${receipt.status === 'CANCELLED' ? '<p class="notice">VENDA CANCELADA</p>' : ''}<div class="rule"></div><p>Obrigado pela preferência.</p></body></html>`;
}

function printerStatus(status) {
  const value = Number(status) || 0;
  const states = [
    [0x00000010, 'Sem papel', 'attention'],
    [0x00000008, 'Papel atolado', 'attention'],
    [0x00000080, 'Offline', 'attention'],
    [0x00400000, 'Tampa aberta', 'attention'],
    [0x00100000, 'Requer intervenção', 'attention'],
    [0x00000002, 'Erro', 'attention'],
    [0x00000200, 'Ocupada', 'busy'],
    [0x00000400, 'Imprimindo', 'busy'],
    [0x00000001, 'Pausada', 'attention'],
  ];
  const match = states.find(([flag]) => (value & flag) !== 0);
  if (!match) return { status: value, statusLabel: 'Pronta', statusKind: 'ready' };
  return { status: value, statusLabel: match[1], statusKind: match[2] };
}

async function printHtmlDocument({ html, paperWidth, printerName, silent }) {
  const printWindow = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  return new Promise((resolve, reject) => {
    printWindow.webContents.print(
      {
        silent: Boolean(silent && printerName),
        deviceName: printerName || undefined,
        printBackground: true,
        margins: { marginType: 'none' },
        pageSize: { width: paperWidth * 1000, height: 297000 },
      },
      (success, failureReason) => {
        printWindow.close();
        if (success) resolve({ printed: true });
        else reject(new Error(failureReason || 'Impressão cancelada.'));
      },
    );
  });
}

async function printSaleReceipt(input) {
  const receipt = pdvDatabase.getSaleReceipt(input.saleNumber);
  const settings = pdvDatabase.getSnapshot().printSettings;
  const paperWidth = Number(input.paperWidth ?? settings.paperWidth) === 58 ? 58 : 80;
  const printerName = String(input.printerName ?? settings.printerName ?? '');
  return printHtmlDocument({
    html: receiptHtml(receipt, paperWidth),
    paperWidth,
    printerName,
    silent: input.silent,
  });
}

async function printTestPage(input) {
  const paperWidth = Number(input.paperWidth) === 58 ? 58 : 80;
  const printerName = String(input.printerName ?? '').trim();
  if (!printerName) throw new Error('Selecione uma impressora antes de realizar o teste.');
  const snapshot = pdvDatabase.getSnapshot();
  const companyName =
    snapshot.company.tradeName || snapshot.company.legalName || 'Empresa não configurada';
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    @page{size:${paperWidth}mm auto;margin:3mm}*{box-sizing:border-box}body{width:${paperWidth - 6}mm;margin:0;color:#000;font:11px Arial,sans-serif;text-align:center}h1{font-size:15px;margin:0 0 8px}.rule{border-top:1px dashed #000;margin:8px 0}p{margin:4px 0}.detail{text-align:left;word-break:break-word}.ok{font-size:13px;font-weight:bold;margin-top:10px}
  </style></head><body><h1>TESTE DE IMPRESSÃO</h1><p>${escapeHtml(companyName)}</p><div class="rule"></div><div class="detail"><p><b>Impressora:</b> ${escapeHtml(printerName)}</p><p><b>Papel:</b> ${paperWidth} mm</p><p><b>Data:</b> ${escapeHtml(new Date().toLocaleString('pt-BR'))}</p></div><div class="rule"></div><p class="ok">Impressão configurada com sucesso.</p><p>Verifique o alinhamento e a legibilidade.</p></body></html>`;
  return printHtmlDocument({ html, paperWidth, printerName, silent: true });
}

function registerPdvHandlers() {
  ipcMain.handle('runtime:get-status', () => ({
    mode: 'desktop',
    ready: true,
    version: app.getVersion(),
    platform: process.platform,
  }));
  ipcMain.handle('auth:get-state', () => ({
    ...pdvDatabase.getAuthState(),
    user: currentUser,
    license: licenseManager?.getState() ?? null,
  }));
  ipcMain.handle('auth:bootstrap', async (_event, input) => {
    if (pdvDatabase.getAuthState().initialized) throw new Error('O administrador inicial já foi criado.');
    const inviteCode = String(input?.inviteCode ?? '').trim();
    if (!inviteCode) throw new Error('Informe o convite enviado pelo fornecedor do PDV.');
    if (String(input.name ?? '').trim().length < 2 ||
        !/^[a-z0-9._-]{3,32}$/.test(String(input.username ?? '').trim().toLowerCase()) ||
        String(input.password ?? '').length < 8)
      throw new Error('Confira nome, empresa, usuário e senha antes de usar o convite.');
    const requestedUrl = String(input.serverUrl ?? '').trim() || readDeploymentSettings().licenseServerUrl;
    const parsedUrl = new URL(requestedUrl);
    if (parsedUrl.protocol !== 'https:' &&
        !(parsedUrl.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(parsedUrl.hostname)))
      throw new Error('O servidor de licenças deve usar HTTPS.');
    const serverUrl = parsedUrl.href.replace(/\/$/, '');
    const pendingPath = path.join(app.getPath('userData'), 'pending-enrollment.json');
    const codeHash = createHash('sha256').update(inviteCode.toUpperCase()).digest('hex');
    let pending = null;
    try { pending = JSON.parse(fs.readFileSync(pendingPath, 'utf8')); } catch { /* Primeira tentativa. */ }
    const installationId = pending?.codeHash === codeHash ? pending.installationId : randomUUID();
    if (pending?.codeHash !== codeHash)
      fs.writeFileSync(pendingPath, JSON.stringify({ codeHash, installationId }), { mode: 0o600 });
    const response = await fetch(`${serverUrl}/licenses/enroll`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: inviteCode, installationId, deviceFingerprint: machineFingerprint() }),
      signal: AbortSignal.timeout(12_000),
    });
    const enrollment = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 400) fs.rmSync(pendingPath, { force: true });
      throw new Error(enrollment.message || 'Não foi possível validar o convite.');
    }
    if (!/^EMP-[A-F0-9]{8}$/.test(enrollment.organizationCode) ||
        typeof enrollment.companyName !== 'string' || enrollment.companyName.trim().length < 2)
      throw new Error('O servidor retornou um convite inválido.');
    currentUser = pdvDatabase.bootstrapAdmin({ ...input, companyName: enrollment.companyName,
      organizationCode: enrollment.organizationCode, installationId });
    const settings = readDeploymentSettings();
    writeDeploymentSettings({ ...settings, licenseServerUrl: serverUrl });
    licenseManager = createCommercialLicenseManager({ userDataPath: app.getPath('userData'), safeStorage, serverUrl });
    fs.rmSync(pendingPath, { force: true });
    sessionTouchedAt = Date.now();
    return currentUser;
  });
  ipcMain.handle('auth:login', (_event, input) => {
    const user = pdvDatabase.authenticate(input);
    if (input.accessProfile && input.accessProfile !== user.role)
      throw new Error('A área escolhida não corresponde ao perfil deste usuário.');
    currentUser = user;
    sessionTouchedAt = Date.now();
    const identity = pdvDatabase.getLicenseIdentity(currentUser);
    licenseManager.load(identity);
    void licenseManager
      .refresh(identity)
      .catch((error) => writeDiagnostic('LICENSE_REFRESH', error));
    return currentUser;
  });
  ipcMain.handle('auth:logout', () => {
    currentUser = null;
    sessionTouchedAt = 0;
    return true;
  });

  const secureSnapshot = (snapshot) => {
    if (!snapshot) return snapshot;
    const allowed = (permission) =>
      currentUser?.role === 'ADMIN' || currentUser?.permissions?.includes(permission);
    const identity = pdvDatabase.getLicenseIdentity(currentUser);
    const licenseState = licenseManager.load(identity);
    const trialActive =
      identity.databaseStatus === 'TRIAL' && Date.parse(identity.trialExpiresAt) > Date.now();
    const licensedCompany = {
      ...snapshot.company,
      licenseStatus: ['ACTIVE', 'GRACE'].includes(licenseState.status)
        ? licenseState.status
        : trialActive
          ? 'TRIAL'
          : licenseState.status,
      licenseExpiresAt: licenseState.entitlement?.expiresAt ??
        (trialActive ? identity.trialExpiresAt : ''),
      licenseReason: licenseState.reason,
    };
    return {
      ...snapshot,
      cashSummary: allowed('SALES_OVERRIDE') ? snapshot.cashSummary : snapshot.cashSummary && {
        ...snapshot.cashSummary,
        expectedAmount: null,
      },
      products: allowed('PRODUCT_MANAGE')
        ? snapshot.products
        : snapshot.products
            .filter((product) => product.active)
            .map((product) => ({ ...product, cost: '0.00', margin: 0 })),
      users: allowed('USER_MANAGE') ? snapshot.users : [],
      inventoryMovements: allowed('INVENTORY_MANAGE') ? snapshot.inventoryMovements : [],
      auditLog: allowed('AUDIT_VIEW') ? snapshot.auditLog : [],
      payables: allowed('FINANCE_MANAGE') ? snapshot.payables : [],
      suppliers: allowed('PURCHASE_MANAGE') ? snapshot.suppliers : [],
      purchaseInvoices: allowed('PURCHASE_MANAGE') ? snapshot.purchaseInvoices : [],
      fiscalProfiles: allowed('FISCAL_MANAGE') ? snapshot.fiscalProfiles : [],
      company: allowed('COMPANY_MANAGE')
        ? licensedCompany
        : {
            legalName: snapshot.company?.legalName ?? '',
            tradeName: snapshot.company?.tradeName ?? '',
            licenseStatus: licensedCompany.licenseStatus,
            licenseExpiresAt: licensedCompany.licenseExpiresAt,
            licenseReason: licensedCompany.licenseReason,
          },
    };
  };
  const secureResult = (result) =>
    result?.snapshot
      ? { ...result, snapshot: secureSnapshot(result.snapshot) }
      : result?.products && result?.recentSales
        ? secureSnapshot(result)
        : result;
  const requireUser = (handler) => (_event, input) => {
    if (!currentUser || Date.now() - sessionTouchedAt > SESSION_TIMEOUT_MS) {
      currentUser = null;
      sessionTouchedAt = 0;
      throw new Error('Sessão expirada. Entre novamente.');
    }
    sessionTouchedAt = Date.now();
    const result = handler(input);
    return result?.then ? result.then(secureResult) : secureResult(result);
  };
  const requireAdmin = (handler) =>
    requireUser((input) => {
      if (currentUser.role !== 'ADMIN')
        throw new Error('Operação permitida somente para administradores.');
      return handler(input);
    });
  const hasPermission = (permission) =>
    currentUser?.role === 'ADMIN' || currentUser?.permissions?.includes(permission);
  const requirePermission = (permission, handler) =>
    requireUser((input) => {
      if (!hasPermission(permission))
        throw new Error('Seu perfil não possui permissão para esta operação.');
      return handler(input);
    });
  const assertCommercialAccess = () => {
    const identity = pdvDatabase.getLicenseIdentity(currentUser);
    const state = licenseManager.load(identity);
    if (['ACTIVE', 'GRACE'].includes(state.status)) return;
    if (identity.databaseStatus === 'TRIAL' && Date.parse(identity.trialExpiresAt) > Date.now())
      return;
    throw new Error(
      `${state.reason} Consultas e backups continuam disponíveis; ative ou renove a licença para registrar novas operações.`,
    );
  };
  const requireLicensedUser = (handler) =>
    requireUser((input) => {
      assertCommercialAccess();
      return handler(input);
    });
  const requireLicensedAdmin = (handler) =>
    requireAdmin((input) => {
      assertCommercialAccess();
      return handler(input);
    });
  const requireLicensedPermission = (permission, handler) =>
    requirePermission(permission, (input) => {
      assertCommercialAccess();
      return handler(input);
    });
  const handlers = {
    'pdv:get-snapshot': requireUser(() => pdvDatabase.getSnapshot()),
    'pdv:save-promotion': requireLicensedAdmin((input) => pdvDatabase.savePromotion(input, currentUser)),
    'pdv:save-loyalty-settings': requireLicensedAdmin((input) => pdvDatabase.saveLoyaltySettings(input, currentUser)),
    'pdv:quote-sale': requireLicensedPermission('POS_SALE', (input) => pdvDatabase.quoteSale(input)),
    'pdv:list-quotations': requirePermission('POS_SALE', () => pdvDatabase.listQuotations()),
    'pdv:get-quotation': requirePermission('POS_SALE', (input) => pdvDatabase.getQuotation(input.id)),
    'pdv:create-quotation': requireLicensedPermission('POS_SALE', (input) =>
      pdvDatabase.createQuotation(input, currentUser)),
    'pdv:decline-quotation': requireLicensedPermission('POS_SALE', (input) =>
      pdvDatabase.declineQuotation(input.id, currentUser)),
    'pdv:open-cash': requireLicensedPermission('CASH_MANAGE', (input) =>
      pdvDatabase.openCash({ ...input, operatorName: currentUser.name }),
    ),
    'pdv:close-cash': requireLicensedPermission('CASH_MANAGE', (input) =>
      pdvDatabase.closeCash(input),
    ),
    'pdv:create-product': requireLicensedPermission('PRODUCT_MANAGE', (input) =>
      pdvDatabase.createProduct(input, currentUser),
    ),
    'pdv:export-product-labels': requireUser(async (input) => {
      if (!hasPermission('PRODUCT_MANAGE') && !hasPermission('POS_SALE'))
        throw new Error('Seu perfil não possui permissão para gerar etiquetas.');
      const product = pdvDatabase.getSnapshot().products.find((item) => item.id === input?.productId);
      if (!product) throw new Error('Produto não encontrado.');
      const quantity = Number(input?.quantity);
      const html = labelSheetHtml(product, quantity);
      const result = await dialog.showSaveDialog({
        title: 'Salvar etiquetas em PDF',
        defaultPath: `etiquetas-${product.sku}.pdf`,
        filters: [{ name: 'PDF', extensions: ['pdf'] }],
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      const pdfWindow = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
      try {
        await pdfWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
        fs.writeFileSync(result.filePath,
          await pdfWindow.webContents.printToPDF({ printBackground: true, pageSize: 'A4' }));
      } finally { pdfWindow.destroy(); }
      const openError = await shell.openPath(result.filePath);
      return { canceled: false, path: result.filePath, openError };
    }),
    'pdv:update-product': requireLicensedPermission('PRODUCT_MANAGE', (input) =>
      pdvDatabase.updateProduct(input, currentUser),
    ),
    'pdv:set-product-active': requireLicensedPermission('PRODUCT_MANAGE', (input) =>
      pdvDatabase.setProductActive(input, currentUser),
    ),
    'pdv:adjust-stock': requireLicensedPermission('INVENTORY_MANAGE', (input) =>
      pdvDatabase.adjustStock(input, currentUser),
    ),
    'pdv:apply-inventory-count-batch': requireLicensedPermission('INVENTORY_MANAGE', (input) =>
      pdvDatabase.applyInventoryCountBatch(input, currentUser),
    ),
    'pdv:finalize-sale': requireLicensedPermission('POS_SALE', (input) =>
      pdvDatabase.finalizeSale(input),
    ),
    'pdv:suspend-sale': requireLicensedPermission('POS_SALE', (input) =>
      pdvDatabase.suspendSale({ ...input, operatorName: currentUser.name }),
    ),
    'pdv:resume-suspended-sale': requireLicensedPermission('POS_SALE', (input) =>
      pdvDatabase.resumeSuspendedSale(input),
    ),
    'pdv:discard-suspended-sale': requireLicensedPermission('POS_SALE', (input) =>
      pdvDatabase.discardSuspendedSale(input),
    ),
    'pdv:return-sale': requireLicensedPermission('SALES_OVERRIDE', (input) =>
      pdvDatabase.registerSaleReturn({ ...input, operatorName: currentUser.name }),
    ),
    'pdv:create-customer': requireLicensedPermission('CUSTOMER_MANAGE', (input) =>
      pdvDatabase.createCustomer(input),
    ),
    'pdv:get-customer-history': requireLicensedPermission('CUSTOMER_MANAGE', (input) =>
      pdvDatabase.getCustomerHistory(input),
    ),
    'pdv:create-supplier': requireLicensedPermission('PURCHASE_MANAGE', (input) =>
      pdvDatabase.createSupplier(input, currentUser),
    ),
    'pdv:set-supplier-active': requireLicensedPermission('PURCHASE_MANAGE', (input) =>
      pdvDatabase.setSupplierActive(input, currentUser),
    ),
    'pdv:register-purchase-invoice': requireLicensedPermission('PURCHASE_MANAGE', (input) =>
      pdvDatabase.registerPurchaseInvoice(input, currentUser),
    ),
    'pdv:select-nfe-xml': requirePermission('PURCHASE_MANAGE', async () => {
      const result = await dialog.showOpenDialog({
        title: 'Selecionar XML da NF-e de entrada',
        properties: ['openFile'],
        filters: [{ name: 'XML da NF-e', extensions: ['xml'] }],
      });
      if (result.canceled || !result.filePaths[0]) return { canceled: true };
      const filePath = result.filePaths[0];
      const stats = fs.statSync(filePath);
      if (stats.size > 10 * 1024 * 1024) throw new Error('O XML selecionado excede 10 MB.');
      return {
        canceled: false,
        fileName: path.basename(filePath),
        content: fs.readFileSync(filePath, 'utf8'),
      };
    }),
    'pdv:cash-movement': requireLicensedPermission('CASH_MANAGE', (input) =>
      pdvDatabase.registerCashMovement(input),
    ),
    'pdv:settle-receivable': requireLicensedPermission('RECEIVABLE_MANAGE', (input) =>
      pdvDatabase.settleReceivable(input, currentUser),
    ),
    'pdv:create-payable': requireLicensedPermission('FINANCE_MANAGE', (input) =>
      pdvDatabase.createPayable(input, currentUser),
    ),
    'pdv:settle-payable': requireLicensedPermission('FINANCE_MANAGE', (input) =>
      pdvDatabase.settlePayable(input, currentUser),
    ),
    'pdv:cancel-payable': requireLicensedPermission('FINANCE_MANAGE', (input) =>
      pdvDatabase.cancelPayable(input, currentUser),
    ),
    'pdv:anonymize-customer': requirePermission('CUSTOMER_PRIVACY', (input) =>
      pdvDatabase.anonymizeCustomer(input, currentUser),
    ),
    'pdv:export-customer-privacy': requirePermission('CUSTOMER_PRIVACY', async (input) => {
      const data = pdvDatabase.getCustomerPrivacyData(input.customerId, currentUser);
      const result = await dialog.showSaveDialog({
        title: 'Exportar dados pessoais do cliente',
        defaultPath: `dados-cliente-${new Date().toISOString().slice(0, 10)}.json`,
        filters: [{ name: 'Dados JSON', extensions: ['json'] }],
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2), 'utf8');
      return { canceled: false, path: result.filePath };
    }),
    'pdv:update-product-fiscal': requireLicensedPermission('FISCAL_MANAGE', (input) =>
      pdvDatabase.updateProductFiscal(input, currentUser),
    ),
    'pdv:create-fiscal-profile': requireLicensedPermission('FISCAL_MANAGE', (input) =>
      pdvDatabase.createFiscalProfile(input, currentUser),
    ),
    'pdv:set-fiscal-profile-active': requireLicensedPermission('FISCAL_MANAGE', (input) =>
      pdvDatabase.setFiscalProfileActive(input, currentUser),
    ),
    'pdv:export-fiscal-draft': requirePermission('FISCAL_MANAGE', async (input) => {
      const draft = pdvDatabase.getFiscalDraft(input.documentId);
      const result = await dialog.showSaveDialog({
        title: 'Exportar rascunho fiscal local',
        defaultPath: draft.fileName,
        filters: [{ name: 'XML local', extensions: ['xml'] }],
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      fs.writeFileSync(result.filePath, draft.xml, 'utf8');
      return { canceled: false, path: result.filePath };
    }),
    'pdv:revalidate-fiscal-queue': requireLicensedPermission('FISCAL_MANAGE', () =>
      pdvDatabase.revalidateFiscalQueue(currentUser),
    ),
    'pdv:cancel-sale': requireLicensedPermission('SALES_OVERRIDE', (input) =>
      pdvDatabase.cancelSale({ ...input, operatorName: currentUser.name }),
    ),
    'pdv:create-user': requireAdmin((input) => pdvDatabase.createUser(input, currentUser)),
    'pdv:update-user-permissions': requireAdmin((input) =>
      pdvDatabase.updateUserPermissions(input, currentUser),
    ),
    'pdv:set-user-active': requireAdmin((input) => pdvDatabase.setUserActive(input, currentUser)),
    'pdv:reset-user-password': requireAdmin((input) =>
      pdvDatabase.resetUserPassword(input, currentUser),
    ),
    'pdv:begin-two-factor': requireUser(() => pdvDatabase.beginTwoFactor(currentUser)),
    'pdv:confirm-two-factor': requireUser((input) => {
      const result = pdvDatabase.confirmTwoFactor(input, currentUser);
      currentUser = result.user;
      return result;
    }),
    'pdv:disable-own-two-factor': requireUser((input) => {
      const result = pdvDatabase.disableOwnTwoFactor(input, currentUser);
      currentUser = result.user;
      return result;
    }),
    'pdv:reset-user-two-factor': requireAdmin((input) =>
      pdvDatabase.resetUserTwoFactor(input, currentUser),
    ),
    'pdv:activate-license': requireUser(async (input) => {
      const identity = pdvDatabase.getLicenseIdentity(currentUser);
      const state = await licenseManager.activate(String(input.licenseKey ?? ''), identity);
      return pdvDatabase.applyCommercialLicense(state.entitlement, currentUser);
    }),
    'pdv:save-company': requirePermission('COMPANY_MANAGE', (input) =>
      pdvDatabase.saveCompany(input, currentUser),
    ),
    'pdv:save-print-settings': requirePermission('SETTINGS_MANAGE', (input) =>
      pdvDatabase.savePrintSettings(input, currentUser),
    ),
    'pdv:save-payment-settings': requirePermission('SETTINGS_MANAGE', (input) =>
      pdvDatabase.savePaymentSettings(input, currentUser),
    ),
    'pdv:get-tef-status': requireUser(() => pdvDatabase.getTefStatus()),
    'pdv:authorize-tef-payment': requireLicensedUser((input) =>
      pdvDatabase.authorizeTefPayment(input),
    ),
    'pdv:list-printers': requireUser(async () => {
      const window = BrowserWindow.getAllWindows().find((item) => !item.isDestroyed());
      return window
        ? (await window.webContents.getPrintersAsync()).map((printer) => ({
            name: printer.name,
            displayName: printer.displayName,
            description: printer.description,
            isDefault: printer.isDefault,
            ...printerStatus(printer.status),
          }))
        : [];
    }),
    'pdv:test-printer': requirePermission('SETTINGS_MANAGE', (input) => printTestPage(input)),
    'pdv:print-receipt': requireUser((input) => printSaleReceipt(input)),
    'pdv:get-reports': requirePermission('REPORT_VIEW', (input) => pdvDatabase.getReports(input)),
    'pdv:export-report': requirePermission('REPORT_VIEW', async (input) => {
      const format = String(input?.format ?? '').toUpperCase();
      if (!['CSV', 'PDF'].includes(format)) throw new Error('Formato de relatório inválido.');
      const report = pdvDatabase.getReports({ from: input?.from, to: input?.to });
      const sections = [
        ['Resumo', [report.summary]], ['Formas de pagamento', report.payments],
        ['Produtos vendidos', report.products], ['Vendas por dia', report.daily],
        ['Estoque baixo', report.lowStock], ['Produtos sem venda', report.dormantProducts],
        ['Curva ABC', report.abc],
      ];
      const extension = format.toLowerCase();
      const result = await dialog.showSaveDialog({
        title: 'Exportar relatório gerencial',
        defaultPath: `relatorio-${report.period.from}-${report.period.to}.${extension}`,
        filters: [{ name: format, extensions: [extension] }],
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      if (format === 'CSV') {
        const rows = sections.flatMap(([section, entries]) => entries.map((entry) => ({ secao: section, ...entry })));
        const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
        fs.writeFileSync(result.filePath, rowsToCsv(rows.map((row) => Object.fromEntries(columns.map((column) => [column, row[column] ?? ''])))), 'utf8');
      } else {
        const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
        const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{font:12px Arial;color:#222;padding:20px}h1{font-size:22px}h2{font-size:15px;margin-top:24px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:5px;text-align:left;overflow-wrap:anywhere}th{background:#eee}@page{size:A4;margin:15mm}</style></head><body><h1>Relatório gerencial</h1><p>Período: ${escapeHtml(report.period.from)} a ${escapeHtml(report.period.to)}</p><p>Margem bruta estimada com o custo atual dos produtos.</p>${sections.map(([title, entries]) => `<h2>${escapeHtml(title)}</h2>${entries.length ? `<table><thead><tr>${Object.keys(entries[0]).map((key) => `<th>${escapeHtml(key)}</th>`).join('')}</tr></thead><tbody>${entries.map((entry) => `<tr>${Object.values(entry).map((value) => `<td>${escapeHtml(value)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p>Sem registros.</p>'}`).join('')}</body></html>`;
        const pdfWindow = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
        try {
          await pdfWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
          const pdf = await pdfWindow.webContents.printToPDF({ printBackground: true });
          fs.writeFileSync(result.filePath, pdf);
        } finally { pdfWindow.destroy(); }
      }
      return { canceled: false, path: result.filePath };
    }),
    'pdv:export-csv': requirePermission('REPORT_VIEW', async (input) => {
      const kind = String(input?.kind ?? '').toUpperCase();
      const labels = {
        PRODUCTS: 'produtos',
        CUSTOMERS: 'clientes',
        SALES: 'vendas',
        INVENTORY: 'estoque',
      };
      if (!labels[kind]) throw new Error('Tipo de exportação inválido.');
      const rows = pdvDatabase.getExportRows(kind);
      const result = await dialog.showSaveDialog({
        title: `Exportar ${labels[kind]}`,
        defaultPath: `${labels[kind]}-${new Date().toISOString().slice(0, 10)}.csv`,
        filters: [{ name: 'Planilha CSV', extensions: ['csv'] }],
      });
      if (result.canceled || !result.filePath) return { canceled: true, count: 0 };
      fs.writeFileSync(result.filePath, rowsToCsv(rows), 'utf8');
      return { canceled: false, path: result.filePath, count: rows.length };
    }),
    'pdv:export-integration-package': requirePermission('DEPLOYMENT_MANAGE', async () => {
      const snapshot = pdvDatabase.getSnapshot();
      const exportedAt = new Date().toISOString();
      const packageData = {
        schema: 'pdv-platform.integration.v1',
        exportedAt,
        organization: {
          id: currentUser.organizationId,
          code: currentUser.organizationCode,
          name: currentUser.organizationName,
          installationId: currentUser.installationId,
        },
        data: {
          company: snapshot.company,
          products: snapshot.products,
          customers: snapshot.customers,
          sales: snapshot.recentSales,
          inventoryMovements: snapshot.inventoryMovements,
          cashClosings: snapshot.cashClosings,
          receivables: snapshot.receivables,
          payables: snapshot.payables,
          suppliers: snapshot.suppliers,
          purchaseInvoices: snapshot.purchaseInvoices,
          fiscalDocuments: snapshot.fiscalDocuments,
        },
      };
      const result = await dialog.showSaveDialog({
        title: 'Exportar pacote de integração',
        defaultPath: `pdv-integracao-${new Date().toISOString().slice(0, 10)}.json`,
        filters: [{ name: 'Pacote JSON de integração', extensions: ['json'] }],
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      fs.writeFileSync(result.filePath, JSON.stringify(packageData, null, 2), 'utf8');
      return {
        canceled: false,
        path: result.filePath,
        schema: packageData.schema,
        exportedAt,
      };
    }),
    'pdv:download-product-template': requirePermission('PRODUCT_MANAGE', async () => {
      const result = await dialog.showSaveDialog({
        title: 'Salvar modelo de importação de produtos',
        defaultPath: 'modelo-importacao-produtos.csv',
        filters: [{ name: 'Planilha CSV', extensions: ['csv'] }],
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      const headers = [
        'sku',
        'codigo_barras',
        'nome',
        'unidade',
        'preco',
        'custo',
        'estoque',
        'estoque_minimo',
        'tipo',
        'controla_estoque',
        'categoria',
        'marca',
        'localizacao',
        'ncm',
        'cest',
        'cfop',
        'cst_csosn',
        'perfil_fiscal',
      ];
      fs.writeFileSync(result.filePath, `\uFEFF${headers.join(';')}\r\n`, 'utf8');
      return { canceled: false, path: result.filePath };
    }),
    'pdv:import-products-csv': requireLicensedPermission('PRODUCT_MANAGE', async () => {
      const result = await dialog.showOpenDialog({
        title: 'Importar produtos por CSV',
        properties: ['openFile'],
        filters: [{ name: 'Planilha CSV', extensions: ['csv'] }],
      });
      if (result.canceled || !result.filePaths[0]) return { canceled: true };
      const rows = parseCsv(fs.readFileSync(result.filePaths[0], 'utf8'));
      if (!rows.length) throw new Error('O arquivo CSV não possui produtos.');
      if (rows.length > 5000) throw new Error('Importe no máximo 5.000 produtos por arquivo.');
      const profiles = pdvDatabase.getSnapshot().fiscalProfiles;
      let imported = 0;
      const errors = [];
      rows.forEach((row, index) => {
        try {
          const profileName = String(row.perfil_fiscal ?? '')
            .trim()
            .toLowerCase();
          const profile = profiles.find((item) => item.name.toLowerCase() === profileName);
          pdvDatabase.createProduct(
            {
              sku: row.sku,
              barcode: row.codigo_barras,
              name: row.nome,
              unit: row.unidade || 'UN',
              price: row.preco,
              cost: row.custo || '0',
              stock: row.estoque || '0',
              minimumStock: row.estoque_minimo || '0',
              itemType: row.tipo || 'RESALE',
              tracksInventory: String(row.controla_estoque).toUpperCase() === 'NAO' ? '' : 'on',
              category: row.categoria,
              brand: row.marca,
              location: row.localizacao,
              ncm: row.ncm,
              cest: row.cest,
              cfop: row.cfop,
              taxCode: row.cst_csosn,
              fiscalProfileId: profile?.id || '',
            },
            currentUser,
          );
          imported += 1;
        } catch (error) {
          if (errors.length < 20)
            errors.push(
              `Linha ${index + 2}: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
      });
      return {
        canceled: false,
        snapshot: pdvDatabase.getSnapshot(),
        imported,
        rejected: rows.length - imported,
        errors,
      };
    }),
    'pdv:get-deployment-status': requirePermission('DEPLOYMENT_MANAGE', () => {
      const settings = readDeploymentSettings();
      return {
        ...settings,
        certificate: settings.certificate ? { ...settings.certificate, password: undefined } : null,
        appVersion: app.getVersion(),
        osProtection: safeStorage.isEncryptionAvailable(),
        tef: pdvDatabase.getTefStatus(),
        sync: pdvDatabase.getSyncStatus(),
      };
    }),
    'pdv:select-external-backup-directory': requirePermission('BACKUP_MANAGE', async () => {
      const result = await dialog.showOpenDialog({
        title: 'Selecionar pasta externa ou sincronizada',
        properties: ['openDirectory', 'createDirectory'],
      });
      if (result.canceled || !result.filePaths[0]) return { canceled: true };
      const settings = readDeploymentSettings();
      settings.externalBackupDirectory = result.filePaths[0];
      writeDeploymentSettings(settings);
      return { canceled: false, directory: result.filePaths[0] };
    }),
    'pdv:sync-external-backup': requirePermission('BACKUP_MANAGE', async () => {
      const settings = readDeploymentSettings();
      if (!settings.externalBackupDirectory)
        throw new Error('Selecione primeiro uma pasta externa ou sincronizada.');
      fs.mkdirSync(settings.externalBackupDirectory, { recursive: true });
      const created = await createAutomaticBackup();
      const target = path.join(settings.externalBackupDirectory, path.basename(created.path));
      fs.copyFileSync(created.path, target);
      return { path: target, createdAt: created.lastBackupAt };
    }),
    'pdv:save-update-settings': requirePermission('DEPLOYMENT_MANAGE', (input) => {
      const settings = readDeploymentSettings();
      const url = String(input?.updateManifestUrl ?? '').trim();
      if (url && new URL(url).protocol !== 'https:')
        throw new Error('O servidor de atualização deve utilizar HTTPS.');
      settings.updateManifestUrl = url;
      settings.updateChannel = input?.updateChannel === 'BETA' ? 'BETA' : 'STABLE';
      settings.automaticUpdateCheck = Boolean(input?.automaticUpdateCheck);
      writeDeploymentSettings(settings);
      return {
        ...settings,
        certificate: settings.certificate ? { ...settings.certificate, password: undefined } : null,
      };
    }),
    'pdv:check-for-update': requirePermission('DEPLOYMENT_MANAGE', async () => {
      return checkConfiguredUpdate();
    }),
    'pdv:download-verified-update': requirePermission('DEPLOYMENT_MANAGE', async () => {
      const manifest = await checkConfiguredUpdate();
      const expectedHash = String(manifest.sha256 ?? '').toUpperCase();
      if (!/^[A-F0-9]{64}$/.test(expectedHash))
        throw new Error('O manifesto precisa informar o SHA-256 da nova versão.');
      const result = await dialog.showSaveDialog({
        title: 'Salvar atualização verificada',
        defaultPath: `PDV-Platform-${manifest.version}-Windows-x64.exe`,
        filters: [{ name: 'Aplicativo Windows', extensions: ['exe'] }],
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      const response = await fetch(manifest.downloadUrl, { signal: AbortSignal.timeout(120000) });
      if (!response.ok) throw new Error(`Download respondeu HTTP ${response.status}.`);
      const declaredSize = Number(response.headers.get('content-length') || 0);
      if (declaredSize > 300 * 1024 * 1024)
        throw new Error('O arquivo de atualização excede 300 MB.');
      const contents = Buffer.from(await response.arrayBuffer());
      if (contents.length > 300 * 1024 * 1024)
        throw new Error('O arquivo de atualização excede 300 MB.');
      const actualHash = createHash('sha256').update(contents).digest('hex').toUpperCase();
      if (actualHash !== expectedHash)
        throw new Error('A atualização foi descartada porque o SHA-256 não confere.');
      fs.writeFileSync(result.filePath, contents, { mode: 0o700 });
      return {
        canceled: false,
        path: result.filePath,
        version: manifest.version,
        sha256: actualHash,
      };
    }),
    'pdv:import-a1-certificate': requirePermission('FISCAL_MANAGE', async (input) => {
      const result = await dialog.showOpenDialog({
        title: 'Selecionar certificado digital A1',
        properties: ['openFile'],
        filters: [{ name: 'Certificado A1', extensions: ['pfx', 'p12'] }],
      });
      if (result.canceled || !result.filePaths[0]) return { canceled: true };
      const source = result.filePaths[0];
      const stat = fs.statSync(source);
      if (!stat.size || stat.size > 5 * 1024 * 1024)
        throw new Error('O certificado deve possuir até 5 MB.');
      const password = String(input?.password ?? '');
      const certificateDetails = await validatePfxOnWindows(source, password);
      if (new Date(certificateDetails.validUntil).getTime() <= Date.now())
        throw new Error('O certificado digital selecionado está vencido.');
      const protectedByOs = safeStorage.isEncryptionAvailable();
      if (!protectedByOs)
        throw new Error(
          'O Windows não disponibilizou proteção segura para a senha do certificado.',
        );
      const certificateDirectory = path.join(app.getPath('userData'), 'certificates');
      fs.mkdirSync(certificateDirectory, { recursive: true });
      const target = path.join(certificateDirectory, 'fiscal-a1.pfx');
      fs.copyFileSync(source, target);
      fs.chmodSync(target, 0o600);
      const contents = fs.readFileSync(target);
      const settings = readDeploymentSettings();
      settings.certificate = {
        fileName: path.basename(source),
        fingerprintSha256: createHash('sha256').update(contents).digest('hex').toUpperCase(),
        importedAt: new Date().toISOString(),
        protectedByOs,
        password: safeStorage.encryptString(password).toString('base64'),
        subject: certificateDetails.subject,
        issuer: certificateDetails.issuer,
        serialNumber: certificateDetails.serialNumber,
        validFrom: certificateDetails.validFrom,
        validUntil: certificateDetails.validUntil,
        thumbprint: certificateDetails.thumbprint,
      };
      writeDeploymentSettings(settings);
      return { canceled: false, certificate: { ...settings.certificate, password: undefined } };
    }),
    'pdv:lookup-cep': requireUser(async (input) => {
      const cep = String(input?.cep ?? '').replace(/\D/g, '');
      if (!/^\d{8}$/.test(cep)) throw new Error('Informe um CEP com 8 dígitos.');
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(`Consulta de CEP indisponível (HTTP ${response.status}).`);
      const address = await response.json();
      if (address.erro) throw new Error('CEP não encontrado.');
      return {
        zipCode: address.cep,
        street: address.logradouro ?? '',
        district: address.bairro ?? '',
        city: address.localidade ?? '',
        state: address.uf ?? '',
        ibgeCode: address.ibge ?? '',
      };
    }),
    'pdv:check-sefaz-status': requirePermission('FISCAL_MANAGE', () =>
      checkSefazStatus(pdvDatabase.getSnapshot().company),
    ),
    'pdv:get-security-status': requirePermission('BACKUP_MANAGE', () => ({
      ...refreshAutomaticBackupStatus(),
      loginAttemptLimit: 5,
      loginLockMinutes: 15,
      sessionTimeoutMinutes: 30,
      isolation: 'ORGANIZATION',
    })),
    'pdv:create-automatic-backup': requirePermission('BACKUP_MANAGE', () =>
      createAutomaticBackup(),
    ),
    'pdv:restore-latest-automatic-backup': requirePermission('BACKUP_MANAGE', () => {
      const latest = listAutomaticBackups()[0];
      if (!latest) throw new Error('Nenhum backup automático está disponível.');
      const temporaryPath = path.join(automaticBackupDirectory(), `.restore-${Date.now()}.sqlite`);
      try {
        decryptBackup(latest.path, temporaryPath);
        validateBackupDatabase(temporaryPath);
        const safetyPath = replaceDatabaseFrom(temporaryPath);
        return { restored: true, safetyPath };
      } finally {
        if (fs.existsSync(temporaryPath)) fs.rmSync(temporaryPath);
      }
    }),
    'pdv:create-backup': requirePermission('BACKUP_MANAGE', async () => {
      const result = await dialog.showSaveDialog({
        title: 'Salvar backup do PDV',
        defaultPath: `PDV-backup-${new Date().toISOString().slice(0, 10)}.sqlite`,
        filters: [{ name: 'Backup SQLite', extensions: ['sqlite'] }],
      });
      if (result.canceled || !result.filePath) return { canceled: true };
      const sourceDatabase = new DatabaseSync(databasePath, { readOnly: true });
      try {
        await backup(sourceDatabase, result.filePath);
      } finally {
        sourceDatabase.close();
      }
      return { canceled: false, path: result.filePath };
    }),
    'pdv:restore-backup': requirePermission('BACKUP_MANAGE', async () => {
      const result = await dialog.showOpenDialog({
        title: 'Selecionar backup do PDV',
        properties: ['openFile'],
        filters: [{ name: 'Backup SQLite', extensions: ['sqlite', 'db'] }],
      });
      if (result.canceled || !result.filePaths[0]) return { canceled: true };
      const source = result.filePaths[0];
      validateBackupDatabase(source);
      const safetyPath = replaceDatabaseFrom(source);
      return { canceled: false, safetyPath };
    }),
  };
  for (const [channel, handler] of Object.entries(handlers)) ipcMain.handle(channel, handler);
}

app.whenReady().then(async () => {
  const originalDataPath = app.getPath('userData');
  let securityKey;
  try {
    securityKey = getAuthenticationKey();
  } catch (error) {
    if (error.code !== 'LOCAL_KEY_UNAVAILABLE') throw error;
    writeDiagnostic('LOCAL_KEY_UNAVAILABLE', error);
    const choice = dialog.showMessageBoxSync({
      type: 'warning', title: 'Perfil local indisponível',
      message: 'Não foi possível abrir a chave de segurança deste perfil.',
      detail: 'Você pode recuperar o banco e manter o usuário e a senha anteriores. Isso cria cópias de segurança e desativa os códigos de segundo fator antigos. Backups protegidos pela chave antiga ainda dependerão do acesso original do Windows. Também é possível abrir um perfil novo sem alterar o anterior.',
      buttons: ['Recuperar dados locais', 'Abrir perfil novo', 'Fechar'], defaultId: 2, cancelId: 2,
    });
    if (choice === 2) { app.quit(); return; }
    if (choice === 0) {
      const recovery = await prepareLocalKeyRecovery(originalDataPath);
      try {
        securityKey = getAuthenticationKey();
        const disabledUsers = resetLocalTwoFactor(recovery.databasePath);
        writeDiagnostic('LOCAL_KEY_RECOVERED', `Segundo fator desativado para ${disabledUsers} usuário(s).`);
      } catch (recoveryError) {
        if (fs.existsSync(recovery.keyPath)) fs.rmSync(recovery.keyPath);
        fs.renameSync(recovery.keyBackupPath, recovery.keyPath);
        throw recoveryError;
      }
    } else {
      const recoveryPath = path.join(path.dirname(originalDataPath), 'pdv-platform-recovery');
      fs.mkdirSync(recoveryPath, { recursive: true });
      app.setPath('userData', recoveryPath);
      securityKey = getAuthenticationKey();
    }
  }
  databasePath = path.join(app.getPath('userData'), 'pdv.sqlite');
  pdvDatabase = createPdvDatabase(databasePath, { securityKey });
  licenseManager = createCommercialLicenseManager({
    userDataPath: app.getPath('userData'),
    safeStorage,
    serverUrl: readDeploymentSettings().licenseServerUrl,
  });
  refreshAutomaticBackupStatus();
  registerPdvHandlers();
  createMainWindow();
  const deployment = readDeploymentSettings();
  if (deployment.automaticUpdateCheck && deployment.updateManifestUrl)
    void checkConfiguredUpdate().catch((error) => writeDiagnostic('UPDATE_CHECK', error));
  void createAutomaticBackup().catch((error) => writeDiagnostic('AUTOMATIC_BACKUP', error));
  backupTimer = setInterval(
    () =>
      void createAutomaticBackup().catch((error) =>
        writeDiagnostic('AUTOMATIC_BACKUP', error),
      ),
    12 * 60 * 60 * 1000,
  );
  backupTimer.unref();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
}).catch((error) => {
  writeDiagnostic('STARTUP', error);
  dialog.showErrorBox('Erro ao iniciar o PDV',
    `O aplicativo não pôde iniciar. Seus dados foram preservados.\n\n${error.message}`);
  app.quit();
});

process.on('uncaughtException', (error) => writeDiagnostic('UNCAUGHT_EXCEPTION', error));
process.on('unhandledRejection', (error) => writeDiagnostic('UNHANDLED_REJECTION', error));

app.on('before-quit', () => {
  if (backupTimer) clearInterval(backupTimer);
  pdvDatabase?.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
