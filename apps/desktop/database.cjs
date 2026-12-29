const {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomUUID,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const QUANTITY_SCALE = 10_000;
const LOGIN_ATTEMPT_LIMIT = 5;
const LOGIN_LOCK_MINUTES = 15;
const PERMISSIONS = new Set([
  'POS_SALE',
  'CASH_MANAGE',
  'CUSTOMER_MANAGE',
  'CUSTOMER_PRIVACY',
  'SALES_VIEW',
  'SALES_OVERRIDE',
  'RECEIVABLE_MANAGE',
  'PRODUCT_MANAGE',
  'INVENTORY_MANAGE',
  'PURCHASE_MANAGE',
  'FINANCE_MANAGE',
  'FISCAL_MANAGE',
  'REPORT_VIEW',
  'USER_MANAGE',
  'AUDIT_VIEW',
  'COMPANY_MANAGE',
  'SETTINGS_MANAGE',
  'DEPLOYMENT_MANAGE',
  'BACKUP_MANAGE',
]);
const CASHIER_DEFAULT_PERMISSIONS = [
  'POS_SALE',
  'CASH_MANAGE',
  'CUSTOMER_MANAGE',
  'SALES_VIEW',
  'RECEIVABLE_MANAGE',
];

function normalizedPermissions(value, role) {
  if (role === 'ADMIN') return ['*'];
  const values = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? (() => {
          try {
            return JSON.parse(value);
          } catch {
            return [];
          }
        })()
      : [];
  return [...new Set(values.map(String).filter((permission) => PERMISSIONS.has(permission)))];
}

function base32Encode(buffer) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const byte of buffer) bits += byte.toString(2).padStart(8, '0');
  let result = '';
  for (let index = 0; index < bits.length; index += 5)
    result += alphabet[Number.parseInt(bits.slice(index, index + 5).padEnd(5, '0'), 2)];
  return result;
}

function base32Decode(value) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = String(value)
    .replace(/[^A-Z2-7]/gi, '')
    .toUpperCase()
    .split('')
    .map((character) => alphabet.indexOf(character).toString(2).padStart(5, '0'))
    .join('');
  const bytes = [];
  for (let index = 0; index + 8 <= bits.length; index += 8)
    bytes.push(Number.parseInt(bits.slice(index, index + 8), 2));
  return Buffer.from(bytes);
}

function totpCode(secret, timestamp = Date.now()) {
  const counter = Math.floor(timestamp / 30_000);
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', base32Decode(secret)).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const number =
    (((digest[offset] & 0x7f) << 24) |
      (digest[offset + 1] << 16) |
      (digest[offset + 2] << 8) |
      digest[offset + 3]) %
    1_000_000;
  return String(number).padStart(6, '0');
}

function verifyTotp(secret, code) {
  const candidate = String(code ?? '').replace(/\D/g, '');
  if (candidate.length !== 6) return false;
  return [-1, 0, 1].some((window) => totpCode(secret, Date.now() + window * 30_000) === candidate);
}

function parseDecimal(value, scale, label) {
  const text = String(value ?? '')
    .trim()
    .replace(',', '.');
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) throw new Error(`${label} inválido.`);
  const decimals = String(scale).length - 1;
  const fraction = (match[2] ?? '').padEnd(decimals, '0');
  if (fraction.length > decimals) throw new Error(`${label} possui casas decimais demais.`);
  const result = Number(match[1]) * scale + Number(fraction || 0);
  if (!Number.isSafeInteger(result)) throw new Error(`${label} fora do limite permitido.`);
  return result;
}

function moneyToCents(value, label = 'Valor') {
  const text = String(value ?? '')
    .trim()
    .replace(/R\$|\s/g, '');
  const separator = Math.max(text.lastIndexOf(','), text.lastIndexOf('.'));
  const integerPart = separator >= 0 ? text.slice(0, separator) : text;
  const decimalPart = separator >= 0 ? text.slice(separator + 1) : '';
  const integerDigits = integerPart.replace(/\D/g, '') || '0';
  const decimalDigits = decimalPart.replace(/\D/g, '');
  const canonical = decimalDigits ? `${integerDigits}.${decimalDigits}` : integerDigits;
  return parseDecimal(canonical, 100, label);
}

function quantityToUnits(value, label = 'Quantidade') {
  const units = parseDecimal(value, QUANTITY_SCALE, label);
  if (units <= 0) throw new Error(`${label} deve ser maior que zero.`);
  return units;
}

function nonNegativeQuantityToUnits(value, label = 'Quantidade') {
  const units = parseDecimal(value || '0', QUANTITY_SCALE, label);
  if (units < 0) throw new Error(`${label} não pode ser negativo.`);
  return units;
}

function formatMoney(cents) {
  return (cents / 100).toFixed(2);
}

function formatQuantity(units) {
  return (units / QUANTITY_SCALE).toFixed(4).replace(/\.?0+$/, '');
}

function nowIso() {
  return new Date().toISOString();
}

function organizationCode() {
  return `EMP-${randomBytes(4).toString('hex').toUpperCase()}`;
}

function withTransaction(database, operation) {
  database.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

function createPdvDatabase(filename, options = {}) {
  const securityKey = Buffer.isBuffer(options.securityKey)
    ? options.securityKey
    : createHash('sha256').update(`pdv-test-key:${filename}`).digest();
  if (securityKey.length !== 32) throw new Error('Chave de segurança local inválida.');
  const encryptSecret = (secret) => {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', securityKey, iv);
    const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
  };
  const decryptSecret = (payload) => {
    const contents = Buffer.from(payload, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', securityKey, contents.subarray(0, 12));
    decipher.setAuthTag(contents.subarray(12, 28));
    return Buffer.concat([decipher.update(contents.subarray(28)), decipher.final()]).toString(
      'utf8',
    );
  };
  const database = new DatabaseSync(filename);
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;

    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL COLLATE NOCASE UNIQUE,
      name TEXT NOT NULL,
      owner_admin_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cash_sessions (
      id TEXT PRIMARY KEY,
      operator_name TEXT NOT NULL,
      opening_cents INTEGER NOT NULL CHECK (opening_cents >= 0),
      opened_at TEXT NOT NULL,
      closed_at TEXT,
      closing_counted_cents INTEGER,
      expected_cents INTEGER,
      difference_cents INTEGER,
      status TEXT NOT NULL CHECK (status IN ('OPEN', 'CLOSED'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_open_cash_session
      ON cash_sessions(status) WHERE status = 'OPEN';

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      sku TEXT NOT NULL COLLATE NOCASE UNIQUE,
      barcode TEXT COLLATE NOCASE UNIQUE,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      stock_units INTEGER NOT NULL DEFAULT 0 CHECK (stock_units >= 0),
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sales (
      id TEXT PRIMARY KEY,
      sale_number INTEGER NOT NULL UNIQUE,
      cash_session_id TEXT NOT NULL REFERENCES cash_sessions(id),
      subtotal_cents INTEGER NOT NULL,
      discount_cents INTEGER NOT NULL DEFAULT 0,
      total_cents INTEGER NOT NULL,
      paid_cents INTEGER NOT NULL,
      change_cents INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK (status IN ('COMPLETED', 'CANCELLED')),
      created_at TEXT NOT NULL,
      completed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sale_items (
      id TEXT PRIMARY KEY,
      sale_id TEXT NOT NULL REFERENCES sales(id),
      product_id TEXT NOT NULL REFERENCES products(id),
      sku TEXT NOT NULL,
      product_name TEXT NOT NULL,
      unit TEXT NOT NULL,
      quantity_units INTEGER NOT NULL CHECK (quantity_units > 0),
      unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
      gross_cents INTEGER NOT NULL,
      discount_cents INTEGER NOT NULL DEFAULT 0,
      total_cents INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      sale_id TEXT NOT NULL REFERENCES sales(id),
      method TEXT NOT NULL CHECK (method IN ('CASH', 'PIX', 'DEBIT', 'CREDIT', 'STORE_CREDIT')),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      installments INTEGER NOT NULL DEFAULT 1 CHECK (installments BETWEEN 1 AND 24),
      card_brand TEXT,
      authorization_code TEXT,
      capture_mode TEXT NOT NULL DEFAULT 'EXTERNAL',
      provider TEXT,
      transaction_id TEXT,
      nsu TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS receivables (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      sale_id TEXT NOT NULL REFERENCES sales(id),
      customer_id TEXT NOT NULL REFERENCES customers(id),
      installment_number INTEGER NOT NULL,
      due_date TEXT NOT NULL,
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      paid_cents INTEGER NOT NULL DEFAULT 0 CHECK (paid_cents >= 0),
      status TEXT NOT NULL CHECK (status IN ('OPEN', 'PARTIAL', 'PAID', 'CANCELLED')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (sale_id, installment_number)
    );

    CREATE TABLE IF NOT EXISTS receivable_receipts (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      receivable_id TEXT NOT NULL REFERENCES receivables(id),
      cash_session_id TEXT NOT NULL REFERENCES cash_sessions(id),
      method TEXT NOT NULL CHECK (method IN ('CASH', 'PIX', 'DEBIT', 'CREDIT')),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      operator_name TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_movements (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id),
      sale_id TEXT REFERENCES sales(id),
      type TEXT NOT NULL CHECK (type IN ('OPENING', 'ADJUSTMENT', 'SALE')),
      quantity_units INTEGER NOT NULL,
      balance_after_units INTEGER NOT NULL CHECK (balance_after_units >= 0),
      reason TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, document TEXT UNIQUE, phone TEXT,
      email TEXT, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS promotions (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      name TEXT NOT NULL,
      scope TEXT NOT NULL CHECK(scope IN ('PRODUCT','CATEGORY')),
      target TEXT NOT NULL,
      rate_basis INTEGER NOT NULL CHECK(rate_basis BETWEEN 1 AND 10000),
      starts_on TEXT NOT NULL,
      ends_on TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS loyalty_settings (
      organization_id TEXT PRIMARY KEY REFERENCES organizations(id),
      earn_basis INTEGER NOT NULL DEFAULT 500 CHECK(earn_basis BETWEEN 0 AND 10000)
    );
    CREATE TABLE IF NOT EXISTS loyalty_ledger (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      customer_id TEXT NOT NULL REFERENCES customers(id),
      sale_id TEXT REFERENCES sales(id),
      return_id TEXT,
      amount_cents INTEGER NOT NULL,
      kind TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sale_promotions (
      sale_item_id TEXT PRIMARY KEY REFERENCES sale_items(id),
      promotion_id TEXT NOT NULL REFERENCES promotions(id),
      discount_cents INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      legal_name TEXT NOT NULL,
      trade_name TEXT,
      cnpj TEXT NOT NULL,
      state_registration TEXT,
      phone TEXT,
      email TEXT,
      street TEXT,
      number TEXT,
      district TEXT,
      city TEXT,
      state TEXT,
      zip_code TEXT,
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (organization_id, cnpj)
    );
    CREATE INDEX IF NOT EXISTS suppliers_organization_name_idx
      ON suppliers(organization_id, legal_name COLLATE NOCASE);
    CREATE TABLE IF NOT EXISTS purchase_invoices (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      supplier_id TEXT NOT NULL REFERENCES suppliers(id),
      access_key TEXT,
      invoice_number TEXT NOT NULL,
      series TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      entry_date TEXT NOT NULL,
      total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
      source TEXT NOT NULL CHECK (source IN ('MANUAL', 'XML')),
      xml_file_name TEXT,
      notes TEXT,
      created_by_user_id TEXT REFERENCES users(id),
      created_at TEXT NOT NULL,
      posted_at TEXT NOT NULL,
      UNIQUE (organization_id, access_key)
    );
    CREATE INDEX IF NOT EXISTS purchase_invoices_organization_date_idx
      ON purchase_invoices(organization_id, entry_date DESC, created_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS purchase_invoices_supplier_number_idx
      ON purchase_invoices(organization_id, supplier_id, invoice_number, series);
    CREATE TABLE IF NOT EXISTS purchase_invoice_items (
      id TEXT PRIMARY KEY,
      purchase_invoice_id TEXT NOT NULL REFERENCES purchase_invoices(id),
      product_id TEXT NOT NULL REFERENCES products(id),
      supplier_code TEXT,
      description TEXT NOT NULL,
      ncm TEXT,
      cfop TEXT,
      unit TEXT NOT NULL,
      quantity_units INTEGER NOT NULL CHECK (quantity_units > 0),
      unit_cost_cents INTEGER NOT NULL CHECK (unit_cost_cents >= 0),
      total_cents INTEGER NOT NULL CHECK (total_cents >= 0)
    );
    CREATE INDEX IF NOT EXISTS purchase_invoice_items_invoice_idx
      ON purchase_invoice_items(purchase_invoice_id);
    CREATE TABLE IF NOT EXISTS suspended_sales (
      id TEXT PRIMARY KEY,
      cash_session_id TEXT NOT NULL REFERENCES cash_sessions(id),
      customer_id TEXT REFERENCES customers(id),
      label TEXT NOT NULL,
      sale_discount_cents INTEGER NOT NULL DEFAULT 0 CHECK (sale_discount_cents >= 0),
      operator_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS suspended_sale_items (
      id TEXT PRIMARY KEY,
      suspended_sale_id TEXT NOT NULL REFERENCES suspended_sales(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL REFERENCES products(id),
      quantity_units INTEGER NOT NULL CHECK (quantity_units > 0),
      discount_cents INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0)
    );
    CREATE TABLE IF NOT EXISTS quotations (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      number INTEGER NOT NULL,
      customer_id TEXT REFERENCES customers(id),
      status TEXT NOT NULL CHECK (status IN ('PENDING', 'DECLINED', 'SOLD')),
      valid_until TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      discount_cents INTEGER NOT NULL DEFAULT 0,
      total_cents INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      sold_at TEXT,
      UNIQUE(organization_id, number)
    );
    CREATE TABLE IF NOT EXISTS quotation_items (
      id TEXT PRIMARY KEY,
      quotation_id TEXT NOT NULL REFERENCES quotations(id),
      product_id TEXT NOT NULL REFERENCES products(id),
      name TEXT NOT NULL,
      quantity_units INTEGER NOT NULL,
      unit_price_cents INTEGER NOT NULL,
      discount_cents INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sale_returns (
      id TEXT PRIMARY KEY,
      return_number INTEGER NOT NULL UNIQUE,
      sale_id TEXT NOT NULL REFERENCES sales(id),
      cash_session_id TEXT NOT NULL REFERENCES cash_sessions(id),
      refund_method TEXT NOT NULL CHECK (refund_method IN ('CASH', 'PIX', 'DEBIT', 'CREDIT')),
      total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
      reason TEXT NOT NULL,
      operator_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sale_cancellations (
      sale_id TEXT PRIMARY KEY REFERENCES sales(id),
      organization_id TEXT NOT NULL,
      cash_session_id TEXT NOT NULL REFERENCES cash_sessions(id),
      refund_method TEXT NOT NULL CHECK (refund_method IN ('CASH', 'PIX', 'DEBIT', 'CREDIT')),
      refund_cents INTEGER NOT NULL CHECK (refund_cents >= 0),
      refund_reference TEXT NOT NULL DEFAULT '',
      operator_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sale_return_items (
      id TEXT PRIMARY KEY,
      return_id TEXT NOT NULL REFERENCES sale_returns(id),
      sale_item_id TEXT NOT NULL REFERENCES sale_items(id),
      product_id TEXT NOT NULL REFERENCES products(id),
      quantity_units INTEGER NOT NULL CHECK (quantity_units > 0),
      refund_cents INTEGER NOT NULL CHECK (refund_cents >= 0)
    );
    CREATE INDEX IF NOT EXISTS suspended_sales_cash_session_idx
      ON suspended_sales(cash_session_id);
    CREATE INDEX IF NOT EXISTS sale_returns_sale_idx ON sale_returns(sale_id);
    CREATE INDEX IF NOT EXISTS sale_return_items_sale_item_idx
      ON sale_return_items(sale_item_id);
    CREATE TABLE IF NOT EXISTS cash_movements (
      id TEXT PRIMARY KEY, cash_session_id TEXT NOT NULL REFERENCES cash_sessions(id),
      type TEXT NOT NULL CHECK (type IN ('SUPPLY', 'WITHDRAWAL')),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0), reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL, password_salt TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'CASHIER')),
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)), created_at TEXT NOT NULL,
      organization_id TEXT REFERENCES organizations(id),
      created_by_user_id TEXT REFERENCES users(id),
      permissions_json TEXT NOT NULL DEFAULT '[]',
      totp_secret_encrypted TEXT,
      totp_enabled INTEGER NOT NULL DEFAULT 0 CHECK (totp_enabled IN (0, 1)),
      totp_confirmed_at TEXT,
      totp_recovery_codes_json TEXT NOT NULL DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      actor_user_id TEXT REFERENCES users(id),
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS audit_log_organization_created_idx
      ON audit_log(organization_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS payables (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      supplier_id TEXT REFERENCES suppliers(id),
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      document_number TEXT,
      due_date TEXT NOT NULL,
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      paid_cents INTEGER NOT NULL DEFAULT 0 CHECK (paid_cents >= 0),
      status TEXT NOT NULL CHECK (status IN ('OPEN', 'PARTIAL', 'PAID', 'CANCELLED')),
      notes TEXT,
      created_by_user_id TEXT NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payable_payments (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      payable_id TEXT NOT NULL REFERENCES payables(id),
      cash_session_id TEXT REFERENCES cash_sessions(id),
      method TEXT NOT NULL CHECK (method IN ('CASH', 'PIX', 'DEBIT', 'CREDIT', 'BANK_TRANSFER')),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      operator_name TEXT NOT NULL,
      notes TEXT,
      paid_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS payables_organization_due_idx
      ON payables(organization_id, due_date, status);
    CREATE TABLE IF NOT EXISTS fiscal_profiles (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      name TEXT NOT NULL,
      description TEXT,
      tax_regime TEXT NOT NULL CHECK (tax_regime IN ('SIMPLES_NACIONAL', 'NORMAL')),
      merchandise_origin TEXT NOT NULL,
      cest TEXT,
      cfop_internal TEXT NOT NULL,
      cfop_interstate TEXT NOT NULL,
      icms_code TEXT NOT NULL,
      icms_rate_basis INTEGER NOT NULL DEFAULT 0 CHECK (icms_rate_basis BETWEEN 0 AND 10000),
      pis_code TEXT NOT NULL,
      pis_rate_basis INTEGER NOT NULL DEFAULT 0 CHECK (pis_rate_basis BETWEEN 0 AND 10000),
      cofins_code TEXT NOT NULL,
      cofins_rate_basis INTEGER NOT NULL DEFAULT 0 CHECK (cofins_rate_basis BETWEEN 0 AND 10000),
      ipi_code TEXT NOT NULL,
      ipi_rate_basis INTEGER NOT NULL DEFAULT 0 CHECK (ipi_rate_basis BETWEEN 0 AND 10000),
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (organization_id, name)
    );
    CREATE INDEX IF NOT EXISTS fiscal_profiles_organization_name_idx
      ON fiscal_profiles(organization_id, name COLLATE NOCASE);
    CREATE TABLE IF NOT EXISTS fiscal_documents (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id),
      sale_id TEXT NOT NULL REFERENCES sales(id),
      model TEXT NOT NULL DEFAULT '65',
      series INTEGER NOT NULL,
      document_number INTEGER NOT NULL,
      environment TEXT NOT NULL,
      status TEXT NOT NULL,
      schema_version TEXT NOT NULL,
      validation_json TEXT NOT NULL DEFAULT '[]',
      payload_xml TEXT NOT NULL,
      access_key TEXT,
      protocol TEXT,
      authorized_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (organization_id, model, series, document_number),
      UNIQUE (sale_id)
    );
    CREATE INDEX IF NOT EXISTS fiscal_documents_organization_created_idx
      ON fiscal_documents(organization_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS company_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1), legal_name TEXT, trade_name TEXT, cnpj TEXT,
      state_registration TEXT, phone TEXT, email TEXT, street TEXT, number TEXT,
      district TEXT, city TEXT, state TEXT, zip_code TEXT, tax_regime TEXT,
      nfce_series INTEGER, next_nfce_number INTEGER, environment TEXT, csc_id TEXT, csc_token TEXT,
      updated_at TEXT
    );
    INSERT OR IGNORE INTO company_settings (id, environment, nfce_series, next_nfce_number)
      VALUES (1, 'HOMOLOGATION', 1, 1);
    CREATE TABLE IF NOT EXISTS print_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1), printer_name TEXT,
      paper_width INTEGER NOT NULL DEFAULT 80 CHECK (paper_width IN (58, 80)),
      auto_print INTEGER NOT NULL DEFAULT 0 CHECK (auto_print IN (0, 1))
    );
    INSERT OR IGNORE INTO print_settings (id, paper_width, auto_print) VALUES (1, 80, 0);
    CREATE TABLE IF NOT EXISTS payment_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      external_enabled INTEGER NOT NULL DEFAULT 1 CHECK (external_enabled IN (0, 1)),
      tef_enabled INTEGER NOT NULL DEFAULT 1 CHECK (tef_enabled IN (0, 1)),
      tef_provider TEXT NOT NULL DEFAULT 'SIMULATOR',
      tef_environment TEXT NOT NULL DEFAULT 'HOMOLOGATION',
      updated_at TEXT
    );
    INSERT OR IGNORE INTO payment_settings
      (id, external_enabled, tef_enabled, tef_provider, tef_environment)
      VALUES (1, 1, 1, 'SIMULATOR', 'HOMOLOGATION');
    CREATE TABLE IF NOT EXISTS tef_transactions (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      environment TEXT NOT NULL,
      method TEXT NOT NULL CHECK (method IN ('DEBIT', 'CREDIT')),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      installments INTEGER NOT NULL CHECK (installments BETWEEN 1 AND 24),
      card_brand TEXT NOT NULL,
      authorization_code TEXT NOT NULL,
      nsu TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('APPROVED', 'CANCELLED')),
      created_at TEXT NOT NULL,
      consumed_sale_id TEXT REFERENCES sales(id)
    );
  `);

  function ensureColumn(table, column, definition) {
    const columns = database.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some((item) => item.name === column))
      database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
  ensureColumn('products', 'ncm', 'TEXT');
  ensureColumn('products', 'cfop', 'TEXT');
  ensureColumn('products', 'tax_code', 'TEXT');
  ensureColumn('products', 'item_type', "TEXT NOT NULL DEFAULT 'RESALE'");
  ensureColumn('products', 'tracks_inventory', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('products', 'category', 'TEXT');
  ensureColumn('products', 'brand', 'TEXT');
  ensureColumn('products', 'cost_cents', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('products', 'min_stock_units', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('products', 'location', 'TEXT');
  ensureColumn('products', 'cest', 'TEXT');
  ensureColumn('products', 'fiscal_profile_id', 'TEXT REFERENCES fiscal_profiles(id)');
  ensureColumn('organizations', 'installation_id', 'TEXT');
  ensureColumn('organizations', 'license_status', "TEXT NOT NULL DEFAULT 'TRIAL'");
  ensureColumn('organizations', 'license_expires_at', 'TEXT');
  ensureColumn('organizations', 'license_activated_at', 'TEXT');
  ensureColumn('organizations', 'license_id', 'TEXT');
  ensureColumn('organizations', 'license_plan', 'TEXT');
  ensureColumn('organizations', 'license_last_validated_at', 'TEXT');
  ensureColumn('audit_log', 'previous_hash', 'TEXT');
  ensureColumn('audit_log', 'entry_hash', 'TEXT');
  ensureColumn('customers', 'anonymized_at', 'TEXT');
  ensureColumn('cash_movements', 'payable_id', 'TEXT REFERENCES payables(id)');
  for (const [column, definition] of [
    ['icms_base_reduction_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['icms_st_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['fcp_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['difal_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['reform_enabled', 'INTEGER NOT NULL DEFAULT 0'],
    ['rtc_cst', 'TEXT'],
    ['tax_classification', 'TEXT'],
    ['ibs_state_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['ibs_municipal_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['cbs_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['selective_tax_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
  ])
    ensureColumn('fiscal_profiles', column, definition);
  ensureColumn('users', 'failed_login_attempts', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'locked_until', 'TEXT');
  ensureColumn('sales', 'customer_id', 'TEXT REFERENCES customers(id)');
  ensureColumn('sales', 'operation_id', 'TEXT');
  ensureColumn('sales', 'operation_hash', 'TEXT');
  ensureColumn('sales', 'customer_name', 'TEXT');
  ensureColumn('sales', 'customer_document', 'TEXT');
  ensureColumn('sales', 'cancelled_at', 'TEXT');
  ensureColumn('sales', 'cancellation_reason', 'TEXT');
  ensureColumn('customers', 'state', 'TEXT');
  ensureColumn('customers', 'taxpayer_indicator', "TEXT NOT NULL DEFAULT 'NON_TAXPAYER'");
  ensureColumn('sale_items', 'tracks_inventory', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('payments', 'installments', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('payments', 'card_brand', 'TEXT');
  ensureColumn('payments', 'authorization_code', 'TEXT');
  ensureColumn('payments', 'capture_mode', "TEXT NOT NULL DEFAULT 'EXTERNAL'");
  ensureColumn('payments', 'provider', 'TEXT');
  ensureColumn('payments', 'transaction_id', 'TEXT');
  ensureColumn('payments', 'nsu', 'TEXT');
  const paymentsDefinition = database
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'payments'")
    .get()?.sql;
  if (paymentsDefinition && !paymentsDefinition.includes("'STORE_CREDIT'")) {
    database.exec(`
      ALTER TABLE payments RENAME TO payments_legacy;
      CREATE TABLE payments (
        id TEXT PRIMARY KEY,
        sale_id TEXT NOT NULL REFERENCES sales(id),
        method TEXT NOT NULL CHECK (method IN ('CASH', 'PIX', 'DEBIT', 'CREDIT', 'STORE_CREDIT')),
        amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        installments INTEGER NOT NULL DEFAULT 1 CHECK (installments BETWEEN 1 AND 24),
        card_brand TEXT, authorization_code TEXT,
        capture_mode TEXT NOT NULL DEFAULT 'EXTERNAL', provider TEXT,
        transaction_id TEXT, nsu TEXT, created_at TEXT NOT NULL,
        organization_id TEXT REFERENCES organizations(id)
      );
      INSERT INTO payments
        (id, sale_id, method, amount_cents, installments, card_brand, authorization_code,
         capture_mode, provider, transaction_id, nsu, created_at, organization_id)
      SELECT id, sale_id, method, amount_cents, installments, card_brand, authorization_code,
         capture_mode, provider, transaction_id, nsu, created_at, organization_id
      FROM payments_legacy;
      DROP TABLE payments_legacy;
    `);
  }
  ensureColumn('users', 'organization_id', 'TEXT REFERENCES organizations(id)');
  ensureColumn('users', 'created_by_user_id', 'TEXT REFERENCES users(id)');
  ensureColumn('users', 'last_login_at', 'TEXT');
  ensureColumn('users', 'password_changed_at', 'TEXT');
  ensureColumn('users', 'permissions_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('users', 'totp_secret_encrypted', 'TEXT');
  ensureColumn('users', 'totp_enabled', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'totp_confirmed_at', 'TEXT');
  ensureColumn('users', 'totp_recovery_codes_json', "TEXT NOT NULL DEFAULT '[]'");
  database
    .prepare(
      `UPDATE users SET permissions_json = ?
      WHERE role = 'CASHIER' AND (permissions_json IS NULL OR permissions_json = '[]')`,
    )
    .run(JSON.stringify(CASHIER_DEFAULT_PERMISSIONS));
  ensureColumn('company_settings', 'organization_id', 'TEXT REFERENCES organizations(id)');
  for (const table of [
    'cash_sessions',
    'products',
    'sales',
    'sale_items',
    'payments',
    'inventory_movements',
    'customers',
    'purchase_invoice_items',
    'suspended_sales',
    'suspended_sale_items',
    'sale_returns',
    'sale_return_items',
    'cash_movements',
    'tef_transactions',
  ])
    ensureColumn(table, 'organization_id', 'TEXT REFERENCES organizations(id)');
  database.exec(`CREATE UNIQUE INDEX IF NOT EXISTS sales_organization_operation_idx
    ON sales(organization_id, operation_id) WHERE operation_id IS NOT NULL`);
  database.exec(`CREATE TABLE IF NOT EXISTS sync_outbox (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    operation_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    acknowledged_at TEXT,
    remote_receipt TEXT,
    UNIQUE(organization_id, operation_id, event_type)
  );
  CREATE INDEX IF NOT EXISTS sync_outbox_pending_idx ON sync_outbox(acknowledged_at, created_at);`);
  ensureColumn('quotations', 'sold_sale_id', 'TEXT');
  ensureColumn('sale_returns', 'refund_reference', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('sync_outbox', 'attempt_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('sync_outbox', 'last_attempt_at', 'TEXT');
  ensureColumn('sync_outbox', 'next_attempt_at', 'TEXT');
  ensureColumn('sync_outbox', 'last_error', 'TEXT');
  for (const [column, definition] of [
    ['ncm', 'TEXT'],
    ['cest', 'TEXT'],
    ['cfop', 'TEXT'],
    ['tax_code', 'TEXT'],
    ['fiscal_profile_id', 'TEXT'],
    ['fiscal_profile_name', 'TEXT'],
    ['tax_regime', 'TEXT'],
    ['merchandise_origin', 'TEXT'],
    ['cfop_internal', 'TEXT'],
    ['cfop_interstate', 'TEXT'],
    ['icms_code', 'TEXT'],
    ['icms_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['icms_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['pis_code', 'TEXT'],
    ['pis_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['pis_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['cofins_code', 'TEXT'],
    ['cofins_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['cofins_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['ipi_code', 'TEXT'],
    ['ipi_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['ipi_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['fiscal_base_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['total_tax_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['fiscal_complete', 'INTEGER NOT NULL DEFAULT 0'],
    ['icms_base_reduction_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['icms_st_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['icms_st_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['fcp_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['fcp_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['difal_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['difal_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['reform_enabled', 'INTEGER NOT NULL DEFAULT 0'],
    ['rtc_cst', 'TEXT'],
    ['tax_classification', 'TEXT'],
    ['ibs_state_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['ibs_state_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['ibs_municipal_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['ibs_municipal_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['cbs_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['cbs_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
    ['selective_tax_rate_basis', 'INTEGER NOT NULL DEFAULT 0'],
    ['selective_tax_amount_cents', 'INTEGER NOT NULL DEFAULT 0'],
  ])
    ensureColumn('sale_items', column, definition);
  ensureColumn(
    'inventory_movements',
    'purchase_invoice_id',
    'TEXT REFERENCES purchase_invoices(id)',
  );

  let activeOrganizationId = null;

  function recordAudit(actor, action, targetType, targetId, details = {}) {
    if (!actor?.id || !actor?.organizationId) return;
    const id = randomUUID();
    const createdAt = nowIso();
    const detailsJson = JSON.stringify(details);
    const previousHash =
      database
        .prepare(
          `SELECT entry_hash FROM audit_log WHERE organization_id = ? AND entry_hash IS NOT NULL
          ORDER BY created_at DESC, rowid DESC LIMIT 1`,
        )
        .get(actor.organizationId)?.entry_hash ?? '';
    const entryHash = createHash('sha256')
      .update(
        [
          previousHash,
          id,
          actor.organizationId,
          actor.id,
          action,
          targetType,
          targetId ?? '',
          detailsJson,
          createdAt,
        ].join('|'),
      )
      .digest('hex');
    database
      .prepare(
        `INSERT INTO audit_log
        (id, organization_id, actor_user_id, action, target_type, target_id, details_json,
         created_at, previous_hash, entry_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        actor.organizationId,
        actor.id,
        action,
        targetType,
        targetId ?? null,
        detailsJson,
        createdAt,
        previousHash || null,
        entryHash,
      );
  }

  function organizationForActor(actor) {
    if (!actor || actor.role !== 'ADMIN' || actor.organizationId !== activeOrganizationId)
      throw new Error(
        'Somente um administrador autenticado da empresa pode realizar esta operação.',
      );
    const organization = database
      .prepare('SELECT * FROM organizations WHERE id = ?')
      .get(actor.organizationId);
    if (!organization) throw new Error('Empresa do administrador não encontrada.');
    return organization;
  }

  function manageableUser(userId, actor) {
    const organization = organizationForActor(actor);
    const target = database
      .prepare('SELECT * FROM users WHERE id = ? AND organization_id = ?')
      .get(userId, actor.organizationId);
    if (!target) throw new Error('Usuário não encontrado nesta empresa.');
    if (target.id === actor.id)
      throw new Error('Use outro administrador para alterar sua própria conta.');
    if (target.id === organization.owner_admin_id)
      throw new Error('O administrador proprietário não pode ser alterado por esta operação.');
    if (target.role === 'ADMIN' && actor.id !== organization.owner_admin_id)
      throw new Error(
        'Somente o administrador proprietário pode gerenciar outros administradores.',
      );
    return { target, organization };
  }
  const existingUsers = database.prepare('SELECT COUNT(*) AS total FROM users').get().total;
  if (existingUsers > 0) {
    let organization = database.prepare('SELECT * FROM organizations LIMIT 1').get();
    if (!organization) {
      const company = database
        .prepare('SELECT legal_name, trade_name FROM company_settings WHERE id = 1')
        .get();
      const id = randomUUID();
      database
        .prepare('INSERT INTO organizations (id, code, name, created_at) VALUES (?, ?, ?, ?)')
        .run(
          id,
          organizationCode(),
          company?.trade_name || company?.legal_name || 'Empresa principal',
          nowIso(),
        );
      database
        .prepare('UPDATE users SET organization_id = ? WHERE organization_id IS NULL')
        .run(id);
      const owner = database
        .prepare("SELECT id FROM users WHERE role = 'ADMIN' ORDER BY created_at LIMIT 1")
        .get();
      if (owner)
        database
          .prepare('UPDATE organizations SET owner_admin_id = ? WHERE id = ?')
          .run(owner.id, id);
      database.prepare('UPDATE company_settings SET organization_id = ? WHERE id = 1').run(id);
      organization = database.prepare('SELECT * FROM organizations WHERE id = ?').get(id);
    }
    database
      .prepare('UPDATE users SET organization_id = ? WHERE organization_id IS NULL')
      .run(organization.id);
    database
      .prepare(
        'UPDATE company_settings SET organization_id = ? WHERE id = 1 AND organization_id IS NULL',
      )
      .run(organization.id);
    database
      .prepare(
        `UPDATE organizations SET installation_id = COALESCE(installation_id, ?),
        license_status = CASE WHEN license_status = 'TRIAL' AND license_expires_at IS NULL
          THEN 'ACTIVE' ELSE license_status END
        WHERE id = ?`,
      )
      .run(randomUUID(), organization.id);
    for (const table of [
      'cash_sessions',
      'products',
      'sales',
      'sale_items',
      'payments',
      'inventory_movements',
      'customers',
      'purchase_invoice_items',
      'suspended_sales',
      'suspended_sale_items',
      'sale_returns',
      'sale_return_items',
      'cash_movements',
      'tef_transactions',
    ])
      database
        .prepare(`UPDATE ${table} SET organization_id = ? WHERE organization_id IS NULL`)
        .run(organization.id);
  }

  database.exec(`
    DROP INDEX IF EXISTS one_open_cash_session;
    CREATE UNIQUE INDEX IF NOT EXISTS one_open_cash_session_per_organization
      ON cash_sessions(organization_id) WHERE status = 'OPEN';
    CREATE INDEX IF NOT EXISTS products_organization_name_idx
      ON products(organization_id, name COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS sales_organization_number_idx
      ON sales(organization_id, sale_number DESC);
    CREATE INDEX IF NOT EXISTS cash_sessions_organization_status_idx
      ON cash_sessions(organization_id, status);
    CREATE INDEX IF NOT EXISTS customers_organization_name_idx
      ON customers(organization_id, name COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS inventory_movements_organization_created_idx
      ON inventory_movements(organization_id, created_at DESC);
  `);

  const saleItemColumns = database.prepare('PRAGMA table_info(sale_items)').all();
  if (!saleItemColumns.some((column) => column.name === 'barcode')) {
    database.exec('ALTER TABLE sale_items ADD COLUMN barcode TEXT');
  }
  database.exec(`UPDATE sale_items SET barcode = (
    SELECT barcode FROM products WHERE products.id = sale_items.product_id
  ) WHERE barcode IS NULL`);

  const getOpenCash = {
    get: () =>
      activeOrganizationId
        ? database
            .prepare(
              "SELECT * FROM cash_sessions WHERE organization_id = ? AND status = 'OPEN' LIMIT 1",
            )
            .get(activeOrganizationId)
        : null,
  };

  function mapCash(row) {
    if (!row) return null;
    return {
      id: row.id,
      operatorName: row.operator_name,
      openingAmount: formatMoney(row.opening_cents),
      openedAt: row.opened_at,
      status: row.status,
    };
  }

  function cashSummary(session) {
    if (!session) return null;
    const sales = database
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN total_cents ELSE 0 END), 0) AS sales_total,
          COALESCE(SUM(change_cents), 0) AS change,
          COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END) AS sales_count
        FROM sales WHERE cash_session_id = ?`,
      )
      .get(session.id);
    const cashSales = database
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN p.method = 'CASH' THEN p.amount_cents ELSE 0 END), 0) AS cash_sales,
          COALESCE(SUM(CASE WHEN p.method <> 'CASH' THEN p.amount_cents ELSE 0 END), 0) AS non_cash_sales
        FROM payments p JOIN sales s ON s.id = p.sale_id
        WHERE s.cash_session_id = ?`,
      )
      .get(session.id);
    const cashSalesData = {
      cash_sales: cashSales.cash_sales,
      non_cash_sales: cashSales.non_cash_sales,
      sales_total: sales.sales_total,
      change: sales.change,
      sales_count: sales.sales_count,
    };
    const cashReturns = database
      .prepare(
        `SELECT COALESCE(SUM(total_cents), 0) AS total FROM sale_returns
        WHERE cash_session_id = ? AND refund_method = 'CASH'`,
      )
      .get(session.id).total;
    const cashCancellations = database.prepare(`SELECT COALESCE(SUM(refund_cents), 0) AS total
      FROM sale_cancellations WHERE cash_session_id = ? AND refund_method = 'CASH'`)
      .get(session.id).total;
    const receivableCash = database
      .prepare(
        `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM receivable_receipts
        WHERE cash_session_id = ? AND method = 'CASH'`,
      )
      .get(session.id).total;
    const movements = database
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN type = 'SUPPLY' THEN amount_cents ELSE 0 END), 0) AS supplies,
          COALESCE(SUM(CASE WHEN type = 'WITHDRAWAL' THEN amount_cents ELSE 0 END), 0) AS withdrawals
        FROM cash_movements WHERE cash_session_id = ?`,
      )
      .get(session.id);
    const expected =
      session.opening_cents +
      cashSalesData.cash_sales +
      receivableCash -
      cashSalesData.change -
      cashReturns -
      cashCancellations +
      movements.supplies -
      movements.withdrawals;
    const suspended = database
      .prepare('SELECT COUNT(*) AS total FROM suspended_sales WHERE cash_session_id = ?')
      .get(session.id).total;
    return {
      salesCount: cashSalesData.sales_count,
      salesTotal: formatMoney(cashSalesData.sales_total),
      cashSales: formatMoney(cashSalesData.cash_sales),
      nonCashSales: formatMoney(cashSalesData.non_cash_sales),
      receivableCash: formatMoney(receivableCash),
      cashReturns: formatMoney(cashReturns + cashCancellations),
      change: formatMoney(cashSalesData.change),
      supplies: formatMoney(movements.supplies),
      withdrawals: formatMoney(movements.withdrawals),
      expectedAmount: formatMoney(expected),
      suspendedSales: suspended,
    };
  }

  const formatRate = (basis) => (basis / 100).toFixed(2);
  const taxAmount = (baseCents, rateBasis) => Math.round((baseCents * rateBasis) / 10_000);
  const reducedTaxBase = (baseCents, reductionBasis) =>
    Math.round((baseCents * (10_000 - Number(reductionBasis || 0))) / 10_000);
  const xmlEscape = (value) =>
    String(value ?? '').replace(
      /[&<>'"]/g,
      (character) =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' })[character],
    );

  function listProducts() {
    return database
      .prepare(
        `SELECT p.*, fp.name AS fiscal_profile_name, fp.active AS fiscal_profile_active,
          fp.tax_regime AS fiscal_tax_regime, fp.merchandise_origin,
          fp.cfop_internal, fp.cfop_interstate, fp.icms_code, fp.icms_rate_basis,
          fp.pis_code, fp.pis_rate_basis, fp.cofins_code, fp.cofins_rate_basis,
          fp.ipi_code, fp.ipi_rate_basis, fp.icms_base_reduction_basis,
          fp.icms_st_rate_basis, fp.fcp_rate_basis, fp.difal_rate_basis,
          fp.reform_enabled, fp.rtc_cst, fp.tax_classification,
          fp.ibs_state_rate_basis, fp.ibs_municipal_rate_basis, fp.cbs_rate_basis,
          fp.selective_tax_rate_basis
        FROM products p
        LEFT JOIN fiscal_profiles fp ON fp.id = p.fiscal_profile_id
        WHERE (? IS NULL AND p.organization_id IS NULL) OR p.organization_id = ?
        ORDER BY p.active DESC, p.name COLLATE NOCASE`,
      )
      .all(activeOrganizationId, activeOrganizationId)
      .map((row) => {
        const configured = Boolean(row.fiscal_profile_id && row.fiscal_profile_active);
        const icmsBase = reducedTaxBase(row.price_cents, row.icms_base_reduction_basis);
        const amounts = configured
          ? {
              icms: taxAmount(icmsBase, row.icms_rate_basis),
              icmsSt: taxAmount(row.price_cents, row.icms_st_rate_basis),
              fcp: taxAmount(row.price_cents, row.fcp_rate_basis),
              difal: taxAmount(row.price_cents, row.difal_rate_basis),
              pis: taxAmount(row.price_cents, row.pis_rate_basis),
              cofins: taxAmount(row.price_cents, row.cofins_rate_basis),
              ipi: taxAmount(row.price_cents, row.ipi_rate_basis),
              ibsState: row.reform_enabled
                ? taxAmount(row.price_cents, row.ibs_state_rate_basis)
                : 0,
              ibsMunicipal: row.reform_enabled
                ? taxAmount(row.price_cents, row.ibs_municipal_rate_basis)
                : 0,
              cbs: row.reform_enabled ? taxAmount(row.price_cents, row.cbs_rate_basis) : 0,
              selectiveTax: row.reform_enabled
                ? taxAmount(row.price_cents, row.selective_tax_rate_basis)
                : 0,
            }
          : {
              icms: 0,
              icmsSt: 0,
              fcp: 0,
              difal: 0,
              pis: 0,
              cofins: 0,
              ipi: 0,
              ibsState: 0,
              ibsMunicipal: 0,
              cbs: 0,
              selectiveTax: 0,
            };
        return {
          id: row.id,
          sku: row.sku,
          barcode: row.barcode ?? '',
          name: row.name,
          unit: row.unit,
          price: formatMoney(row.price_cents),
          cost: formatMoney(row.cost_cents),
          margin:
            row.price_cents > 0
              ? Number((((row.price_cents - row.cost_cents) / row.price_cents) * 100).toFixed(2))
              : 0,
          stock: formatQuantity(row.stock_units),
          minimumStock: formatQuantity(row.min_stock_units),
          itemType: row.item_type,
          tracksInventory: Boolean(row.tracks_inventory),
          category: row.category ?? '',
          brand: row.brand ?? '',
          location: row.location ?? '',
          active: Boolean(row.active),
          ncm: row.ncm ?? '',
          cest: row.cest ?? '',
          cfop: row.cfop ?? '',
          taxCode: row.tax_code ?? '',
          fiscalProfileId: row.fiscal_profile_id ?? '',
          fiscalProfileName: row.fiscal_profile_name ?? '',
          fiscalProfileActive: Boolean(row.fiscal_profile_active),
          taxPreview: {
            configured,
            taxRegime: row.fiscal_tax_regime ?? '',
            merchandiseOrigin: row.merchandise_origin ?? '',
            cfopInternal: row.cfop_internal ?? '',
            cfopInterstate: row.cfop_interstate ?? '',
            icmsCode: row.icms_code ?? '',
            icmsBaseReduction: formatRate(row.icms_base_reduction_basis),
            icmsRate: configured ? formatRate(row.icms_rate_basis) : '0.00',
            icmsAmount: formatMoney(amounts.icms),
            icmsStRate: formatRate(row.icms_st_rate_basis),
            icmsStAmount: formatMoney(amounts.icmsSt),
            fcpRate: formatRate(row.fcp_rate_basis),
            fcpAmount: formatMoney(amounts.fcp),
            difalRate: formatRate(row.difal_rate_basis),
            difalAmount: formatMoney(amounts.difal),
            pisCode: row.pis_code ?? '',
            pisRate: configured ? formatRate(row.pis_rate_basis) : '0.00',
            pisAmount: formatMoney(amounts.pis),
            cofinsCode: row.cofins_code ?? '',
            cofinsRate: configured ? formatRate(row.cofins_rate_basis) : '0.00',
            cofinsAmount: formatMoney(amounts.cofins),
            ipiCode: row.ipi_code ?? '',
            ipiRate: configured ? formatRate(row.ipi_rate_basis) : '0.00',
            ipiAmount: formatMoney(amounts.ipi),
            reformEnabled: Boolean(row.reform_enabled),
            rtcCst: row.rtc_cst ?? '',
            taxClassification: row.tax_classification ?? '',
            ibsStateRate: formatRate(row.ibs_state_rate_basis),
            ibsStateAmount: formatMoney(amounts.ibsState),
            ibsMunicipalRate: formatRate(row.ibs_municipal_rate_basis),
            ibsMunicipalAmount: formatMoney(amounts.ibsMunicipal),
            cbsRate: formatRate(row.cbs_rate_basis),
            cbsAmount: formatMoney(amounts.cbs),
            selectiveTaxRate: formatRate(row.selective_tax_rate_basis),
            selectiveTaxAmount: formatMoney(amounts.selectiveTax),
            totalAmount: formatMoney(
              Object.values(amounts).reduce((sum, amount) => sum + amount, 0),
            ),
          },
        };
      });
  }

  function loyaltyBalance(customerId) {
    return database.prepare(`SELECT COALESCE(SUM(amount_cents),0) AS cents FROM loyalty_ledger
      WHERE organization_id = ? AND customer_id = ?`).get(activeOrganizationId, customerId).cents;
  }

  function activePromotions() {
    const today = nowIso().slice(0, 10);
    return database.prepare(`SELECT * FROM promotions WHERE organization_id = ? AND active = 1
      AND starts_on <= ? AND ends_on >= ? ORDER BY rate_basis DESC, created_at, id`)
      .all(activeOrganizationId, today, today);
  }

  function promotionFor(product, promotions) {
    return promotions.find((promo) =>
      promo.scope === 'PRODUCT' ? promo.target === product.id : promo.target === product.category,
    );
  }

  function getSnapshot() {
    const listSaleItems = database.prepare('SELECT * FROM sale_items WHERE sale_id = ?');
    const returnedBySaleItem = database.prepare(`SELECT
      COALESCE(SUM(quantity_units), 0) AS quantity_units,
      COALESCE(SUM(refund_cents), 0) AS refund_cents
      FROM sale_return_items WHERE sale_item_id = ?`);
    const listReturns = database.prepare(`SELECT return_number, refund_method, total_cents,
      reason, operator_name, created_at FROM sale_returns WHERE sale_id = ? ORDER BY return_number`);
    const listPayments = database.prepare(
      `SELECT method, amount_cents, installments, card_brand, authorization_code,
        capture_mode, provider, transaction_id, nsu
      FROM payments WHERE sale_id = ? ORDER BY created_at, rowid`,
    );
    const recentSales = database
      .prepare(
        `SELECT s.id, s.sale_number, s.total_cents, s.discount_cents, s.paid_cents,
          s.change_cents, s.completed_at, s.status, s.customer_name, s.customer_document,
          s.cancelled_at, s.cancellation_reason, c.operator_name,
          sc.refund_method AS cancellation_refund_method,
          sc.refund_cents AS cancellation_refund_cents,
          sc.refund_reference AS cancellation_refund_reference
        FROM sales s JOIN cash_sessions c ON c.id = s.cash_session_id
        LEFT JOIN sale_cancellations sc ON sc.sale_id = s.id
        WHERE s.organization_id = ?
        ORDER BY s.sale_number DESC LIMIT 20`,
      )
      .all(activeOrganizationId)
      .map((row) => {
        const returns = listReturns.all(row.id).map((item) => ({
          number: item.return_number,
          method: item.refund_method,
          total: formatMoney(item.total_cents),
          reason: item.reason,
          operatorName: item.operator_name,
          createdAt: item.created_at,
        }));
        const returnedCents = returns.reduce((total, item) => total + moneyToCents(item.total), 0);
        const items = listSaleItems.all(row.id).map((item) => {
          const returned = returnedBySaleItem.get(item.id);
          return {
            id: item.id,
            productId: item.product_id,
            name: item.product_name,
            sku: item.sku,
            barcode: item.barcode ?? '',
            unit: item.unit,
            quantity: formatQuantity(item.quantity_units),
            returnedQuantity: formatQuantity(returned.quantity_units),
            returnableQuantity: formatQuantity(item.quantity_units - returned.quantity_units),
            unitPrice: formatMoney(item.unit_price_cents),
            total: formatMoney(item.total_cents),
            fiscal: {
              complete: Boolean(item.fiscal_complete),
              ncm: item.ncm ?? '',
              cest: item.cest ?? '',
              cfop: item.cfop ?? '',
              taxCode: item.tax_code ?? '',
              profileName: item.fiscal_profile_name ?? '',
              taxRegime: item.tax_regime ?? '',
              merchandiseOrigin: item.merchandise_origin ?? '',
              fiscalBase: formatMoney(item.fiscal_base_cents),
              icmsCode: item.icms_code ?? '',
              icmsBaseReduction: formatRate(item.icms_base_reduction_basis),
              icmsRate: formatRate(item.icms_rate_basis),
              icmsAmount: formatMoney(item.icms_amount_cents),
              icmsStRate: formatRate(item.icms_st_rate_basis),
              icmsStAmount: formatMoney(item.icms_st_amount_cents),
              fcpRate: formatRate(item.fcp_rate_basis),
              fcpAmount: formatMoney(item.fcp_amount_cents),
              difalRate: formatRate(item.difal_rate_basis),
              difalAmount: formatMoney(item.difal_amount_cents),
              pisCode: item.pis_code ?? '',
              pisRate: formatRate(item.pis_rate_basis),
              pisAmount: formatMoney(item.pis_amount_cents),
              cofinsCode: item.cofins_code ?? '',
              cofinsRate: formatRate(item.cofins_rate_basis),
              cofinsAmount: formatMoney(item.cofins_amount_cents),
              ipiCode: item.ipi_code ?? '',
              ipiRate: formatRate(item.ipi_rate_basis),
              ipiAmount: formatMoney(item.ipi_amount_cents),
              reformEnabled: Boolean(item.reform_enabled),
              rtcCst: item.rtc_cst ?? '',
              taxClassification: item.tax_classification ?? '',
              ibsStateRate: formatRate(item.ibs_state_rate_basis),
              ibsStateAmount: formatMoney(item.ibs_state_amount_cents),
              ibsMunicipalRate: formatRate(item.ibs_municipal_rate_basis),
              ibsMunicipalAmount: formatMoney(item.ibs_municipal_amount_cents),
              cbsRate: formatRate(item.cbs_rate_basis),
              cbsAmount: formatMoney(item.cbs_amount_cents),
              selectiveTaxRate: formatRate(item.selective_tax_rate_basis),
              selectiveTaxAmount: formatMoney(item.selective_tax_amount_cents),
              totalTax: formatMoney(item.total_tax_cents),
            },
          };
        });
        return {
          number: row.sale_number,
          total: formatMoney(row.total_cents),
          discount: formatMoney(row.discount_cents),
          paid: formatMoney(row.paid_cents),
          change: formatMoney(row.change_cents),
          returnedTotal: formatMoney(returnedCents),
          returnStatus:
            returnedCents <= 0 ? 'NONE' : returnedCents >= row.total_cents ? 'FULL' : 'PARTIAL',
          completedAt: row.completed_at,
          operatorName: row.operator_name,
          status: row.status,
          customerName: row.customer_name ?? '',
          customerDocument: row.customer_document ?? '',
          cancelledAt: row.cancelled_at,
          cancellationReason: row.cancellation_reason,
          cancellationRefundMethod: row.cancellation_refund_method ?? '',
          cancellationRefund: formatMoney(row.cancellation_refund_cents ?? 0),
          cancellationRefundReference: row.cancellation_refund_reference ?? '',
          fiscalTotal: formatMoney(
            items.reduce((total, item) => total + moneyToCents(item.fiscal.totalTax), 0),
          ),
          fiscalComplete: items.every((item) => item.fiscal.complete),
          items,
          payments: listPayments.all(row.id).map((payment) => ({
            method: payment.method,
            amount: formatMoney(payment.amount_cents),
            installments: payment.installments,
            cardBrand: payment.card_brand ?? '',
            authorizationCode: payment.authorization_code ?? '',
            captureMode: payment.capture_mode,
            provider: payment.provider ?? '',
            transactionId: payment.transaction_id ?? '',
            nsu: payment.nsu ?? '',
          })),
          returns,
        };
      });
    const customers = database
      .prepare('SELECT * FROM customers WHERE organization_id = ? ORDER BY name COLLATE NOCASE')
      .all(activeOrganizationId)
      .map((row) => ({
        id: row.id,
        name: row.name,
        document: row.document ?? '',
        phone: row.phone ?? '',
        email: row.email ?? '',
        state: row.state ?? '',
        taxpayerIndicator: row.taxpayer_indicator ?? 'NON_TAXPAYER',
        anonymizedAt: row.anonymized_at ?? '',
        cashbackBalance: formatMoney(loyaltyBalance(row.id)),
      }));
    const session = getOpenCash.get();
    const cashClosings = database
      .prepare(
        `SELECT id, operator_name, opening_cents, opened_at, closed_at,
          closing_counted_cents, expected_cents, difference_cents
        FROM cash_sessions
        WHERE organization_id = ? AND status = 'CLOSED'
        ORDER BY closed_at DESC LIMIT 30`,
      )
      .all(activeOrganizationId)
      .map((row) => ({
        id: row.id,
        operatorName: row.operator_name,
        openingAmount: formatMoney(row.opening_cents),
        openedAt: row.opened_at,
        closedAt: row.closed_at,
        countedAmount: formatMoney(row.closing_counted_cents ?? 0),
        expectedAmount: formatMoney(row.expected_cents ?? 0),
        differenceAmount: formatMoney(row.difference_cents ?? 0),
        variationAmount: formatMoney((row.closing_counted_cents ?? 0) - row.opening_cents),
        status:
          row.difference_cents === 0
            ? 'MATCH'
            : row.difference_cents > 0
              ? 'SURPLUS'
              : 'SHORTAGE',
      }));
    const suspendedSales = session
      ? database
          .prepare(
            `SELECT ss.id, ss.label, ss.customer_id, ss.sale_discount_cents,
              ss.operator_name, ss.created_at, c.name AS customer_name,
              COUNT(ssi.id) AS item_count,
              COALESCE(SUM(ROUND((p.price_cents * ssi.quantity_units) / ?) - ssi.discount_cents), 0)
                AS items_total
            FROM suspended_sales ss
            LEFT JOIN customers c ON c.id = ss.customer_id
            JOIN suspended_sale_items ssi ON ssi.suspended_sale_id = ss.id
            JOIN products p ON p.id = ssi.product_id
            WHERE ss.cash_session_id = ?
            GROUP BY ss.id ORDER BY ss.created_at`,
          )
          .all(QUANTITY_SCALE, session.id)
          .map((item) => ({
            id: item.id,
            label: item.label,
            customerId: item.customer_id ?? '',
            customerName: item.customer_name ?? '',
            itemCount: item.item_count,
            total: formatMoney(Math.max(0, item.items_total - item.sale_discount_cents)),
            operatorName: item.operator_name,
            createdAt: item.created_at,
          }))
      : [];
    const cashMovements = session
      ? database
          .prepare(
            'SELECT * FROM cash_movements WHERE cash_session_id = ? ORDER BY created_at DESC',
          )
          .all(session.id)
          .map((row) => ({
            id: row.id,
            type: row.type,
            amount: formatMoney(row.amount_cents),
            reason: row.reason,
            createdAt: row.created_at,
          }))
      : [];
    const cashReturns = session
      ? database
          .prepare(
            `SELECT id, return_number, total_cents, reason, created_at
            FROM sale_returns
            WHERE cash_session_id = ? AND refund_method = 'CASH'
            ORDER BY created_at DESC`,
          )
          .all(session.id)
          .map((row) => ({
            id: `return-${row.id}`,
            type: 'RETURN',
            amount: formatMoney(row.total_cents),
            reason: `Devolução #${row.return_number} · ${row.reason}`,
            createdAt: row.created_at,
          }))
      : [];
    const cashCancellations = session
      ? database.prepare(`SELECT sc.sale_id, sc.refund_cents, sc.created_at,
          s.sale_number FROM sale_cancellations sc JOIN sales s ON s.id = sc.sale_id
          WHERE sc.cash_session_id = ? AND sc.refund_method = 'CASH'`)
          .all(session.id).map((row) => ({ id: `cancel-${row.sale_id}`, type: 'RETURN',
            amount: formatMoney(row.refund_cents),
            reason: `Cancelamento da venda #${row.sale_number}`, createdAt: row.created_at }))
      : [];
    const cashEvents = [...cashMovements, ...cashReturns, ...cashCancellations].sort((left, right) =>
      right.createdAt.localeCompare(left.createdAt),
    );
    const users = database
      .prepare(
        `SELECT u.id, u.name, u.username, u.role, u.active, u.organization_id,
          u.created_by_user_id, u.created_at, u.last_login_at, u.password_changed_at,
          u.permissions_json, u.totp_enabled, u.totp_confirmed_at,
          creator.name AS created_by_name
        FROM users u
        LEFT JOIN users creator ON creator.id = u.created_by_user_id
        WHERE (? IS NULL OR u.organization_id = ?)
        ORDER BY u.name COLLATE NOCASE`,
      )
      .all(activeOrganizationId, activeOrganizationId)
      .map((row) => ({
        id: row.id,
        name: row.name,
        username: row.username,
        role: row.role,
        active: Boolean(row.active),
        organizationId: row.organization_id ?? '',
        createdByUserId: row.created_by_user_id ?? '',
        createdByName: row.created_by_name ?? '',
        createdAt: row.created_at,
        lastLoginAt: row.last_login_at,
        passwordChangedAt: row.password_changed_at,
        permissions: normalizedPermissions(row.permissions_json, row.role),
        twoFactorEnabled: Boolean(row.totp_enabled),
        twoFactorConfirmedAt: row.totp_confirmed_at,
      }));
    const row = database.prepare('SELECT * FROM company_settings WHERE id = 1').get();
    const organization = row.organization_id
      ? database.prepare('SELECT * FROM organizations WHERE id = ?').get(row.organization_id)
      : null;
    const company = {
      organizationId: organization?.id ?? '',
      organizationCode: organization?.code ?? '',
      ownerAdminId: organization?.owner_admin_id ?? '',
      legalName: row.legal_name ?? '',
      tradeName: row.trade_name ?? '',
      cnpj: row.cnpj ?? '',
      stateRegistration: row.state_registration ?? '',
      phone: row.phone ?? '',
      email: row.email ?? '',
      street: row.street ?? '',
      number: row.number ?? '',
      district: row.district ?? '',
      city: row.city ?? '',
      state: row.state ?? '',
      zipCode: row.zip_code ?? '',
      taxRegime: row.tax_regime ?? '',
      nfceSeries: row.nfce_series,
      nextNfceNumber: row.next_nfce_number,
      environment: row.environment,
      cscId: row.csc_id ?? '',
      cscToken: row.csc_token ?? '',
      installationId: organization?.installation_id ?? '',
      licenseStatus: organization?.license_status ?? 'UNLICENSED',
      licenseExpiresAt: organization?.license_expires_at ?? '',
      licenseActivatedAt: organization?.license_activated_at ?? '',
      licenseId: organization?.license_id ?? '',
      licensePlan: organization?.license_plan ?? '',
      licenseLastValidatedAt: organization?.license_last_validated_at ?? '',
    };
    const printRow = database.prepare('SELECT * FROM print_settings WHERE id = 1').get();
    const printSettings = {
      printerName: printRow.printer_name ?? '',
      paperWidth: printRow.paper_width,
      autoPrint: Boolean(printRow.auto_print),
    };
    const paymentRow = database.prepare('SELECT * FROM payment_settings WHERE id = 1').get();
    const paymentSettings = {
      externalEnabled: Boolean(paymentRow.external_enabled),
      tefEnabled: Boolean(paymentRow.tef_enabled),
      tefProvider: paymentRow.tef_provider,
      tefEnvironment: paymentRow.tef_environment,
    };
    const inventoryMovements = database
      .prepare(
        `SELECT im.id, im.product_id, im.sale_id, im.purchase_invoice_id, im.type, im.quantity_units,
          im.balance_after_units, im.reason, im.created_at, p.name AS product_name,
          p.sku, p.unit, s.sale_number, pi.invoice_number AS purchase_invoice_number
        FROM inventory_movements im
        JOIN products p ON p.id = im.product_id
        LEFT JOIN sales s ON s.id = im.sale_id
        LEFT JOIN purchase_invoices pi ON pi.id = im.purchase_invoice_id
        WHERE im.organization_id = ?
        ORDER BY im.created_at DESC, im.rowid DESC LIMIT 250`,
      )
      .all(activeOrganizationId)
      .map((movement) => ({
        id: movement.id,
        productId: movement.product_id,
        productName: movement.product_name,
        sku: movement.sku,
        unit: movement.unit,
        type: movement.purchase_invoice_id ? 'PURCHASE' : movement.type,
        quantity: formatQuantity(movement.quantity_units),
        balanceAfter: formatQuantity(movement.balance_after_units),
        reason: movement.reason ?? '',
        saleNumber: movement.sale_number ?? null,
        purchaseInvoiceNumber: movement.purchase_invoice_number ?? '',
        createdAt: movement.created_at,
      }));
    const auditLog = activeOrganizationId
      ? database
          .prepare(
            `SELECT a.id, a.action, a.target_type, a.target_id, a.details_json,
              a.created_at, u.name AS actor_name
            FROM audit_log a
            JOIN users u ON u.id = a.actor_user_id
            WHERE a.organization_id = ?
            ORDER BY a.created_at DESC, a.rowid DESC LIMIT 250`,
          )
          .all(activeOrganizationId)
          .map((entry) => {
            let details = {};
            try {
              details = JSON.parse(entry.details_json || '{}');
            } catch {
              details = {};
            }
            return {
              id: entry.id,
              action: entry.action,
              actorName: entry.actor_name,
              targetType: entry.target_type,
              targetId: entry.target_id ?? '',
              details,
              createdAt: entry.created_at,
            };
          })
      : [];
    const hashedAuditEntries = activeOrganizationId
      ? database
          .prepare(
            `SELECT * FROM audit_log WHERE organization_id = ? AND entry_hash IS NOT NULL
            ORDER BY created_at, rowid`,
          )
          .all(activeOrganizationId)
      : [];
    let expectedPreviousHash = '';
    let auditChainValid = true;
    for (const entry of hashedAuditEntries) {
      const calculated = createHash('sha256')
        .update(
          [
            expectedPreviousHash,
            entry.id,
            entry.organization_id,
            entry.actor_user_id ?? '',
            entry.action,
            entry.target_type,
            entry.target_id ?? '',
            entry.details_json,
            entry.created_at,
          ].join('|'),
        )
        .digest('hex');
      if ((entry.previous_hash ?? '') !== expectedPreviousHash || entry.entry_hash !== calculated) {
        auditChainValid = false;
        break;
      }
      expectedPreviousHash = entry.entry_hash;
    }
    const auditIntegrity = {
      valid: auditChainValid,
      verifiedEntries: hashedAuditEntries.length,
      legacyEntries: Math.max(0, auditLog.length - hashedAuditEntries.length),
    };
    const payables = activeOrganizationId
      ? database
          .prepare(
            `SELECT p.*, s.legal_name AS supplier_name
            FROM payables p LEFT JOIN suppliers s ON s.id = p.supplier_id
            WHERE p.organization_id = ?
            ORDER BY CASE WHEN p.status IN ('OPEN', 'PARTIAL') THEN 0 ELSE 1 END,
              p.due_date, p.created_at DESC`,
          )
          .all(activeOrganizationId)
          .map((row) => ({
            id: row.id,
            supplierId: row.supplier_id ?? '',
            supplierName: row.supplier_name ?? '',
            description: row.description,
            category: row.category,
            documentNumber: row.document_number ?? '',
            dueDate: row.due_date,
            amount: formatMoney(row.amount_cents),
            paid: formatMoney(row.paid_cents),
            outstanding: formatMoney(row.amount_cents - row.paid_cents),
            status: row.status,
            overdue:
              ['OPEN', 'PARTIAL'].includes(row.status) &&
              row.due_date < new Date().toISOString().slice(0, 10),
            notes: row.notes ?? '',
            createdAt: row.created_at,
          }))
      : [];
    const suppliers = activeOrganizationId
      ? database
          .prepare(
            `SELECT * FROM suppliers WHERE organization_id = ?
            ORDER BY active DESC, legal_name COLLATE NOCASE`,
          )
          .all(activeOrganizationId)
          .map((supplier) => ({
            id: supplier.id,
            legalName: supplier.legal_name,
            tradeName: supplier.trade_name ?? '',
            cnpj: supplier.cnpj,
            stateRegistration: supplier.state_registration ?? '',
            phone: supplier.phone ?? '',
            email: supplier.email ?? '',
            street: supplier.street ?? '',
            number: supplier.number ?? '',
            district: supplier.district ?? '',
            city: supplier.city ?? '',
            state: supplier.state ?? '',
            zipCode: supplier.zip_code ?? '',
            active: Boolean(supplier.active),
          }))
      : [];
    const listPurchaseItems = database.prepare(
      `SELECT pii.*, p.sku, p.name AS product_name
      FROM purchase_invoice_items pii
      JOIN products p ON p.id = pii.product_id
      WHERE pii.purchase_invoice_id = ? ORDER BY pii.rowid`,
    );
    const purchaseInvoices = activeOrganizationId
      ? database
          .prepare(
            `SELECT pi.*, s.legal_name AS supplier_name, s.cnpj AS supplier_cnpj,
              u.name AS created_by_name
            FROM purchase_invoices pi
            JOIN suppliers s ON s.id = pi.supplier_id
            LEFT JOIN users u ON u.id = pi.created_by_user_id
            WHERE pi.organization_id = ?
            ORDER BY pi.entry_date DESC, pi.created_at DESC LIMIT 100`,
          )
          .all(activeOrganizationId)
          .map((invoice) => ({
            id: invoice.id,
            supplierId: invoice.supplier_id,
            supplierName: invoice.supplier_name,
            supplierCnpj: invoice.supplier_cnpj,
            accessKey: invoice.access_key ?? '',
            number: invoice.invoice_number,
            series: invoice.series,
            issueDate: invoice.issue_date,
            entryDate: invoice.entry_date,
            total: formatMoney(invoice.total_cents),
            source: invoice.source,
            xmlFileName: invoice.xml_file_name ?? '',
            notes: invoice.notes ?? '',
            createdByName: invoice.created_by_name ?? '',
            createdAt: invoice.created_at,
            items: listPurchaseItems.all(invoice.id).map((item) => ({
              id: item.id,
              productId: item.product_id,
              productName: item.product_name,
              sku: item.sku,
              supplierCode: item.supplier_code ?? '',
              description: item.description,
              ncm: item.ncm ?? '',
              cfop: item.cfop ?? '',
              unit: item.unit,
              quantity: formatQuantity(item.quantity_units),
              unitCost: formatMoney(item.unit_cost_cents),
              total: formatMoney(item.total_cents),
            })),
          }))
      : [];
    const fiscalProfiles = activeOrganizationId
      ? database
          .prepare(
            `SELECT * FROM fiscal_profiles WHERE organization_id = ?
            ORDER BY active DESC, name COLLATE NOCASE`,
          )
          .all(activeOrganizationId)
          .map((profile) => ({
            id: profile.id,
            name: profile.name,
            description: profile.description ?? '',
            taxRegime: profile.tax_regime,
            merchandiseOrigin: profile.merchandise_origin,
            cest: profile.cest ?? '',
            cfopInternal: profile.cfop_internal,
            cfopInterstate: profile.cfop_interstate,
            icmsCode: profile.icms_code,
            icmsRate: formatRate(profile.icms_rate_basis),
            icmsBaseReduction: formatRate(profile.icms_base_reduction_basis),
            icmsStRate: formatRate(profile.icms_st_rate_basis),
            fcpRate: formatRate(profile.fcp_rate_basis),
            difalRate: formatRate(profile.difal_rate_basis),
            pisCode: profile.pis_code,
            pisRate: formatRate(profile.pis_rate_basis),
            cofinsCode: profile.cofins_code,
            cofinsRate: formatRate(profile.cofins_rate_basis),
            ipiCode: profile.ipi_code,
            ipiRate: formatRate(profile.ipi_rate_basis),
            reformEnabled: Boolean(profile.reform_enabled),
            rtcCst: profile.rtc_cst ?? '',
            taxClassification: profile.tax_classification ?? '',
            ibsStateRate: formatRate(profile.ibs_state_rate_basis),
            ibsMunicipalRate: formatRate(profile.ibs_municipal_rate_basis),
            cbsRate: formatRate(profile.cbs_rate_basis),
            selectiveTaxRate: formatRate(profile.selective_tax_rate_basis),
            active: Boolean(profile.active),
          }))
      : [];
    const fiscalDocuments = activeOrganizationId
      ? database
          .prepare(
            `SELECT fd.*, s.sale_number, s.total_cents, s.completed_at
            FROM fiscal_documents fd
            JOIN sales s ON s.id = fd.sale_id
            WHERE fd.organization_id = ?
            ORDER BY fd.created_at DESC LIMIT 100`,
          )
          .all(activeOrganizationId)
          .map((document) => ({
            id: document.id,
            saleNumber: document.sale_number,
            model: document.model,
            series: document.series,
            number: document.document_number,
            environment: document.environment,
            status: document.status,
            schemaVersion: document.schema_version,
            validation: JSON.parse(document.validation_json || '[]'),
            total: formatMoney(document.total_cents),
            accessKey: document.access_key ?? '',
            protocol: document.protocol ?? '',
            createdAt: document.created_at,
            updatedAt: document.updated_at,
          }))
      : [];
    const products = listProducts();
    const companyChecks = [
      ['Razão social', Boolean(company.legalName)],
      ['CNPJ com 14 dígitos', String(company.cnpj).replace(/\D/g, '').length === 14],
      ['Inscrição estadual', Boolean(company.stateRegistration)],
      ['UF da empresa', /^[A-Z]{2}$/.test(String(company.state).toUpperCase())],
      ['Regime tributário', Boolean(company.taxRegime)],
    ].map(([label, ok]) => ({ label, ok: Boolean(ok) }));
    const productPending = products
      .filter((product) => product.active && product.itemType !== 'SERVICE')
      .map((product) => {
        const pending = [];
        if (!/^\d{8}$/.test(product.ncm)) pending.push('NCM');
        if (!/^\d{4}$/.test(product.cfop)) pending.push('CFOP');
        if (!/^\d{2,3}$/.test(product.taxCode)) pending.push('CST/CSOSN');
        if (!product.fiscalProfileId) pending.push('perfil tributário');
        else if (!product.fiscalProfileActive) pending.push('perfil tributário inativo');
        if (product.taxPreview.reformEnabled && !/^\d{3}$/.test(product.taxPreview.rtcCst))
          pending.push('CST da reforma');
        if (
          product.taxPreview.reformEnabled &&
          !/^\d{6}$/.test(product.taxPreview.taxClassification)
        )
          pending.push('classificação tributária');
        return { id: product.id, sku: product.sku, name: product.name, pending };
      })
      .filter((product) => product.pending.length);
    const fiscalAudit = {
      companyChecks,
      productPending,
      summary: {
        companyPending: companyChecks.filter((check) => !check.ok).length,
        productPending: productPending.length,
        documentsPending: fiscalDocuments.filter(
          (document) => document.status === 'PENDING_CONFIGURATION',
        ).length,
        documentsReady: fiscalDocuments.filter(
          (document) => document.status === 'READY_FOR_INTEGRATION',
        ).length,
      },
    };
    const receivables = database
      .prepare(
        `SELECT r.*, s.sale_number, c.name AS customer_name, c.document AS customer_document
        FROM receivables r
        JOIN sales s ON s.id = r.sale_id
        JOIN customers c ON c.id = r.customer_id
        WHERE r.organization_id = ?
        ORDER BY CASE WHEN r.status IN ('OPEN', 'PARTIAL') THEN 0 ELSE 1 END,
          r.due_date, s.sale_number, r.installment_number`,
      )
      .all(activeOrganizationId)
      .map((row) => ({
        id: row.id,
        saleNumber: row.sale_number,
        customerId: row.customer_id,
        customerName: row.customer_name,
        customerDocument: row.customer_document ?? '',
        installmentNumber: row.installment_number,
        dueDate: row.due_date,
        amount: formatMoney(row.amount_cents),
        paid: formatMoney(row.paid_cents),
        outstanding: formatMoney(row.amount_cents - row.paid_cents),
        status: row.status,
        overdue:
          ['OPEN', 'PARTIAL'].includes(row.status) &&
          row.due_date < new Date().toISOString().slice(0, 10),
        createdAt: row.created_at,
      }));
    return {
      cashSession: mapCash(session),
      promotions: database.prepare(`SELECT * FROM promotions WHERE organization_id = ? ORDER BY created_at DESC`)
        .all(activeOrganizationId).map((promo) => ({
          id: promo.id, name: promo.name, scope: promo.scope, target: promo.target,
          rate: formatRate(promo.rate_basis), startsOn: promo.starts_on, endsOn: promo.ends_on,
          active: Boolean(promo.active),
        })),
      loyaltyEarnRate: formatRate(database.prepare(`SELECT earn_basis FROM loyalty_settings WHERE organization_id = ?`)
        .get(activeOrganizationId)?.earn_basis ?? 500),
      pendingOperations: {
        suspendedSales: suspendedSales.length,
        fiscalConfiguration: fiscalAudit.summary.documentsPending,
        fiscalReady: fiscalAudit.summary.documentsReady,
      },
      cashSummary: cashSummary(session),
      cashClosings,
      products,
      recentSales,
      customers,
      cashMovements,
      cashEvents,
      suspendedSales,
      users,
      company,
      printSettings,
      paymentSettings,
      inventoryMovements,
      auditLog,
      auditIntegrity,
      payables,
      suppliers,
      purchaseInvoices,
      fiscalProfiles,
      fiscalDocuments,
      fiscalAudit,
      receivables,
    };
  }

  function savePaymentSettings(input, actor) {
    const externalEnabled = Boolean(input.externalEnabled);
    const tefEnabled = Boolean(input.tefEnabled);
    const tefProvider = String(input.tefProvider ?? 'SIMULATOR').toUpperCase();
    const tefEnvironment =
      String(input.tefEnvironment ?? 'HOMOLOGATION').toUpperCase() === 'PRODUCTION'
        ? 'PRODUCTION'
        : 'HOMOLOGATION';
    if (!externalEnabled && !tefEnabled)
      throw new Error('Mantenha ao menos uma forma de captura de cartão habilitada.');
    if (!new Set(['SIMULATOR', 'PAYGO']).has(tefProvider))
      throw new Error('Provedor TEF inválido.');
    if (tefEnabled && tefProvider === 'SIMULATOR' && tefEnvironment === 'PRODUCTION')
      throw new Error('O simulador TEF só pode ser utilizado em homologação.');
    database
      .prepare(
        `UPDATE payment_settings SET external_enabled = ?, tef_enabled = ?, tef_provider = ?,
        tef_environment = ?, updated_at = ? WHERE id = 1`,
      )
      .run(externalEnabled ? 1 : 0, tefEnabled ? 1 : 0, tefProvider, tefEnvironment, nowIso());
    recordAudit(actor, 'PAYMENT_SETTINGS_UPDATED', 'SETTINGS', 'payment', {
      externalEnabled,
      tefEnabled,
      tefProvider,
      tefEnvironment,
    });
    return getSnapshot();
  }

  function getTefStatus() {
    const settings = database.prepare('SELECT * FROM payment_settings WHERE id = 1').get();
    if (!settings.tef_enabled)
      return { ready: false, provider: settings.tef_provider, message: 'TEF desabilitado.' };
    if (settings.tef_provider === 'SIMULATOR')
      return {
        ready: settings.tef_environment === 'HOMOLOGATION',
        provider: 'SIMULATOR',
        message: 'Simulador local disponível somente para homologação.',
      };
    return {
      ready: false,
      provider: settings.tef_provider,
      message: 'Conector PayGo ainda não instalado e homologado neste computador.',
    };
  }

  function authorizeTefPayment(input) {
    if (!getOpenCash.get()) throw new Error('Abra o caixa antes de iniciar uma transação TEF.');
    const settings = database.prepare('SELECT * FROM payment_settings WHERE id = 1').get();
    if (!settings.tef_enabled) throw new Error('TEF está desabilitado nas configurações.');
    if (settings.tef_provider !== 'SIMULATOR')
      throw new Error('O conector PayGo precisa ser instalado e homologado para transacionar.');
    if (settings.tef_environment !== 'HOMOLOGATION')
      throw new Error('O simulador TEF não pode processar transações de produção.');
    const method = String(input.method ?? '').toUpperCase();
    if (!new Set(['DEBIT', 'CREDIT']).has(method))
      throw new Error('O TEF aceita cartão de débito ou crédito.');
    const amountCents = moneyToCents(input.amount, 'Valor do TEF');
    if (amountCents <= 0) throw new Error('Valor do TEF deve ser maior que zero.');
    const installments = method === 'CREDIT' ? Number(input.installments ?? 1) : 1;
    if (!Number.isInteger(installments) || installments < 1 || installments > 24)
      throw new Error('Quantidade de parcelas inválida.');
    const id = randomUUID();
    const compactId = id.replace(/-/g, '').toUpperCase();
    const authorizationCode = `HML${compactId.slice(0, 8)}`;
    const nsu = compactId.slice(-12);
    database
      .prepare(
        `INSERT INTO tef_transactions
        (id, organization_id, provider, environment, method, amount_cents, installments, card_brand,
         authorization_code, nsu, status, created_at)
        VALUES (?, ?, 'SIMULATOR', 'HOMOLOGATION', ?, ?, ?, 'SIMULADA', ?, ?, 'APPROVED', ?)`,
      )
      .run(
        id,
        activeOrganizationId,
        method,
        amountCents,
        installments,
        authorizationCode,
        nsu,
        nowIso(),
      );
    return {
      approved: true,
      transactionId: id,
      provider: 'SIMULATOR',
      cardBrand: 'SIMULADA',
      authorizationCode,
      nsu,
      message: 'Transação simulada aprovada para homologação.',
    };
  }

  function savePrintSettings(input, actor) {
    const paperWidth = Number(input.paperWidth) === 58 ? 58 : 80;
    database
      .prepare(
        `UPDATE print_settings SET printer_name = ?, paper_width = ?, auto_print = ? WHERE id = 1`,
      )
      .run(String(input.printerName ?? '').trim() || null, paperWidth, input.autoPrint ? 1 : 0);
    recordAudit(actor, 'PRINT_SETTINGS_UPDATED', 'SETTINGS', 'printing', {
      printerName: String(input.printerName ?? '').trim(),
      paperWidth,
      autoPrint: Boolean(input.autoPrint),
    });
    return getSnapshot();
  }

  function getSaleReceipt(saleNumber) {
    const sale = database
      .prepare(
        `SELECT s.*, c.operator_name FROM sales s
      JOIN cash_sessions c ON c.id = s.cash_session_id
      WHERE s.sale_number = ? AND s.organization_id = ?`,
      )
      .get(saleNumber, activeOrganizationId);
    if (!sale) throw new Error('Venda não encontrada.');
    const items = database
      .prepare(
        `SELECT product_name, sku, quantity_units, unit,
      unit_price_cents, discount_cents, total_cents FROM sale_items WHERE sale_id = ?`,
      )
      .all(sale.id)
      .map((item) => ({
        name: item.product_name,
        sku: item.sku,
        quantity: formatQuantity(item.quantity_units),
        unit: item.unit,
        unitPrice: formatMoney(item.unit_price_cents),
        discount: formatMoney(item.discount_cents),
        total: formatMoney(item.total_cents),
      }));
    const payments = database
      .prepare(
        `SELECT method, amount_cents, installments, card_brand, authorization_code,
          capture_mode, provider, transaction_id, nsu
        FROM payments WHERE sale_id = ? ORDER BY created_at, rowid`,
      )
      .all(sale.id)
      .map((payment) => ({
        method: payment.method,
        amount: formatMoney(payment.amount_cents),
        installments: payment.installments,
        cardBrand: payment.card_brand ?? '',
        authorizationCode: payment.authorization_code ?? '',
        captureMode: payment.capture_mode,
        provider: payment.provider ?? '',
        transactionId: payment.transaction_id ?? '',
        nsu: payment.nsu ?? '',
      }));
    const company = getSnapshot().company;
    return {
      number: sale.sale_number,
      status: sale.status,
      completedAt: sale.completed_at,
      operatorName: sale.operator_name,
      customerName: sale.customer_name ?? '',
      customerDocument: sale.customer_document ?? '',
      subtotal: formatMoney(sale.subtotal_cents),
      discount: formatMoney(sale.discount_cents),
      total: formatMoney(sale.total_cents),
      paid: formatMoney(sale.paid_cents),
      change: formatMoney(sale.change_cents),
      items,
      payments,
      company,
    };
  }

  function getFiscalDraft(documentId) {
    const document = database
      .prepare(
        `SELECT fd.payload_xml, fd.model, fd.series, fd.document_number, s.sale_number
        FROM fiscal_documents fd JOIN sales s ON s.id = fd.sale_id
        WHERE fd.id = ? AND fd.organization_id = ?`,
      )
      .get(documentId, activeOrganizationId);
    if (!document) throw new Error('Documento fiscal local não encontrado.');
    return {
      xml: document.payload_xml,
      fileName: `rascunho-NFCe-${document.series}-${document.document_number}-venda-${document.sale_number}.xml`,
    };
  }

  function getReports(input = {}) {
    const from = String(input.from ?? '0000-01-01');
    const to = String(input.to ?? '9999-12-31');
    const bounds = [`${from}T00:00:00.000Z`, `${to}T23:59:59.999Z`];
    const summary = database
      .prepare(
        `SELECT
      COUNT(*) AS sale_count,
      COALESCE(SUM(total_cents), 0) AS gross_total,
      COALESCE(SUM(discount_cents), 0) AS discount_total,
      COALESCE(AVG(total_cents), 0) AS average_ticket
      FROM sales WHERE organization_id = ? AND status = 'COMPLETED'
        AND completed_at BETWEEN ? AND ?`,
      )
      .get(activeOrganizationId, ...bounds);
    const cancelled = database
      .prepare(
        `SELECT COUNT(*) AS count,
      COALESCE(SUM(total_cents), 0) AS total FROM sales
      WHERE organization_id = ? AND status = 'CANCELLED'
        AND completed_at BETWEEN ? AND ?`,
      )
      .get(activeOrganizationId, ...bounds);
    const payments = database
      .prepare(
        `SELECT p.method, SUM(p.amount_cents) AS total
      FROM payments p JOIN sales s ON s.id = p.sale_id
      WHERE s.organization_id = ? AND s.status = 'COMPLETED'
        AND s.completed_at BETWEEN ? AND ?
      GROUP BY p.method ORDER BY total DESC`,
      )
      .all(activeOrganizationId, ...bounds)
      .map((row) => ({ method: row.method, total: formatMoney(row.total) }));
    const products = database
      .prepare(
        `SELECT si.product_name AS name, si.sku,
      SUM(si.quantity_units) AS quantity, SUM(si.total_cents) AS total
      FROM sale_items si JOIN sales s ON s.id = si.sale_id
      WHERE s.organization_id = ? AND s.status = 'COMPLETED'
        AND s.completed_at BETWEEN ? AND ?
      GROUP BY si.product_id, si.product_name, si.sku ORDER BY total DESC`,
      )
      .all(activeOrganizationId, ...bounds)
      .map((row) => ({
        name: row.name,
        sku: row.sku,
        quantity: formatQuantity(row.quantity),
        total: formatMoney(row.total),
      }));
    const daily = database
      .prepare(
        `SELECT substr(completed_at, 1, 10) AS date,
      COUNT(*) AS count, SUM(total_cents) AS total FROM sales
      WHERE organization_id = ? AND status = 'COMPLETED'
        AND completed_at BETWEEN ? AND ?
      GROUP BY substr(completed_at, 1, 10) ORDER BY date`,
      )
      .all(activeOrganizationId, ...bounds)
      .map((row) => ({ date: row.date, count: row.count, total: formatMoney(row.total) }));
    const lowStock = database
      .prepare(
        `SELECT name, sku, unit, stock_units, min_stock_units FROM products
      WHERE organization_id = ? AND active = 1 AND tracks_inventory = 1
        AND stock_units <= min_stock_units
      ORDER BY (stock_units - min_stock_units), name`,
      )
      .all(activeOrganizationId)
      .map((row) => ({
        name: row.name,
        sku: row.sku,
        unit: row.unit,
        stock: formatQuantity(row.stock_units),
        minimumStock: formatQuantity(row.min_stock_units),
      }));
    const margin = database.prepare(`SELECT COALESCE(SUM(si.total_cents - si.quantity_units * p.cost_cents / ?), 0) AS amount
      FROM sale_items si JOIN sales s ON s.id = si.sale_id
      JOIN products p ON p.id = si.product_id
      WHERE s.organization_id = ? AND s.status = 'COMPLETED' AND s.completed_at BETWEEN ? AND ?`).get(QUANTITY_SCALE, activeOrganizationId, ...bounds);
    const dormantProducts = database.prepare(`SELECT p.name, p.sku, p.stock_units, p.unit FROM products p
      WHERE p.organization_id = ? AND p.active = 1 AND p.tracks_inventory = 1 AND p.stock_units > 0
      AND NOT EXISTS (SELECT 1 FROM sale_items si JOIN sales s ON s.id = si.sale_id
        WHERE si.product_id = p.id AND s.organization_id = p.organization_id
        AND s.status = 'COMPLETED' AND s.completed_at BETWEEN ? AND ?)
      ORDER BY p.name COLLATE NOCASE LIMIT 20`).all(activeOrganizationId, ...bounds)
      .map((row) => ({ name: row.name, sku: row.sku, stock: formatQuantity(row.stock_units), unit: row.unit }));
    const totalProductRevenue = products.reduce((sum, row) => sum + Math.round(Number(String(row.total).replace(',', '.')) * 100), 0);
    let cumulativeRevenue = 0;
    const abc = products.map((row) => {
      const className = totalProductRevenue ? (cumulativeRevenue * 100 < totalProductRevenue * 80 ? 'A' : cumulativeRevenue * 100 < totalProductRevenue * 95 ? 'B' : 'C') : 'C';
      cumulativeRevenue += Math.round(Number(String(row.total).replace(',', '.')) * 100);
      return { ...row, class: className };
    });
    return {
      period: { from, to },
      summary: {
        sales: summary.sale_count,
        gross: formatMoney(summary.gross_total),
        discounts: formatMoney(summary.discount_total),
        averageTicket: formatMoney(Math.round(summary.average_ticket)),
        estimatedMargin: formatMoney(Math.round(margin.amount)),
        cancelledSales: cancelled.count,
        cancelledTotal: formatMoney(cancelled.total),
      },
      payments,
      products,
      daily,
      lowStock,
      dormantProducts,
      abc,
    };
  }

  function getExportRows(kind) {
    if (kind === 'PRODUCTS')
      return database
        .prepare(
          `SELECT sku, barcode, name, unit, price_cents, cost_cents, stock_units,
            min_stock_units, item_type, tracks_inventory, category, brand, location,
            ncm, cest, cfop, tax_code, active
          FROM products WHERE organization_id = ? ORDER BY name COLLATE NOCASE`,
        )
        .all(activeOrganizationId)
        .map((row) => ({
          sku: row.sku,
          codigo_barras: row.barcode,
          nome: row.name,
          unidade: row.unit,
          preco: formatMoney(row.price_cents),
          custo: formatMoney(row.cost_cents),
          estoque: formatQuantity(row.stock_units),
          estoque_minimo: formatQuantity(row.min_stock_units),
          tipo: row.item_type,
          controla_estoque: row.tracks_inventory ? 'SIM' : 'NAO',
          categoria: row.category ?? '',
          marca: row.brand ?? '',
          localizacao: row.location ?? '',
          ncm: row.ncm ?? '',
          cest: row.cest ?? '',
          cfop: row.cfop ?? '',
          cst_csosn: row.tax_code ?? '',
          ativo: row.active ? 'SIM' : 'NAO',
        }));
    if (kind === 'CUSTOMERS')
      return database
        .prepare(
          `SELECT name AS nome, document AS documento, phone AS telefone, email,
            state AS uf, taxpayer_indicator AS indicador_ie
          FROM customers WHERE organization_id = ? ORDER BY name COLLATE NOCASE`,
        )
        .all(activeOrganizationId);
    if (kind === 'SALES')
      return database
        .prepare(
          `SELECT sale_number AS venda, completed_at AS data, status,
            customer_name AS cliente, customer_document AS documento,
            subtotal_cents, discount_cents, total_cents, paid_cents, change_cents
          FROM sales WHERE organization_id = ? ORDER BY sale_number`,
        )
        .all(activeOrganizationId)
        .map((row) => ({
          venda: row.venda,
          data: row.data,
          status: row.status,
          cliente: row.cliente ?? '',
          documento: row.documento ?? '',
          subtotal: formatMoney(row.subtotal_cents),
          desconto: formatMoney(row.discount_cents),
          total: formatMoney(row.total_cents),
          pago: formatMoney(row.paid_cents),
          troco: formatMoney(row.change_cents),
        }));
    if (kind === 'INVENTORY')
      return database
        .prepare(
          `SELECT im.created_at AS data, p.sku, p.barcode AS codigo_barras,
            p.name AS produto, im.type AS tipo, im.quantity_units,
            im.balance_after_units, im.reason AS motivo
          FROM inventory_movements im JOIN products p ON p.id = im.product_id
          WHERE im.organization_id = ? ORDER BY im.created_at`,
        )
        .all(activeOrganizationId)
        .map((row) => ({
          data: row.data,
          sku: row.sku,
          codigo_barras: row.codigo_barras,
          produto: row.produto,
          tipo: row.tipo,
          quantidade: formatQuantity(row.quantity_units),
          saldo: formatQuantity(row.balance_after_units),
          motivo: row.motivo ?? '',
        }));
    throw new Error('Conjunto de exportação inválido.');
  }

  function passwordDigest(password, salt) {
    return scryptSync(password, salt, 64);
  }

  function createUserRecord(input, organizationId, createdByUserId = null) {
    const name = String(input.name ?? '').trim();
    const username = String(input.username ?? '')
      .trim()
      .toLowerCase();
    const password = String(input.password ?? '');
    const role = input.role === 'CASHIER' ? 'CASHIER' : 'ADMIN';
    const permissions = normalizedPermissions(
      input.permissions ?? (role === 'CASHIER' ? CASHIER_DEFAULT_PERMISSIONS : ['*']),
      role,
    );
    if (name.length < 2) throw new Error('Informe o nome do usuário.');
    if (!/^[a-z0-9._-]{3,32}$/.test(username))
      throw new Error('Usuário deve ter de 3 a 32 caracteres sem espaços.');
    if (password.length < 8) throw new Error('A senha deve possuir ao menos 8 caracteres.');
    if (!organizationId) throw new Error('A empresa do usuário não foi identificada.');
    const salt = randomBytes(16);
    const id = randomUUID();
    try {
      database
        .prepare(
          `INSERT INTO users
        (id, name, username, password_hash, password_salt, role, created_at,
          organization_id, created_by_user_id, permissions_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          name,
          username,
          passwordDigest(password, salt).toString('hex'),
          salt.toString('hex'),
          role,
          nowIso(),
          organizationId,
          createdByUserId,
          JSON.stringify(permissions),
        );
    } catch (error) {
      if (String(error.message).includes('UNIQUE'))
        throw new Error('Nome de usuário já cadastrado.');
      throw error;
    }
    return id;
  }

  function getAuthState() {
    return { initialized: database.prepare('SELECT COUNT(*) AS total FROM users').get().total > 0 };
  }

  function authenticate(input) {
    const username = String(input.username ?? '')
      .trim()
      .toLowerCase();
    const row = database
      .prepare('SELECT * FROM users WHERE username = ? AND active = 1')
      .get(username);
    if (!row) throw new Error('Usuário ou senha inválidos.');
    if (row.locked_until && new Date(row.locked_until).getTime() > Date.now())
      throw new Error(
        `Acesso temporariamente bloqueado até ${new Date(row.locked_until).toLocaleTimeString('pt-BR')}.`,
      );
    const actual = passwordDigest(
      String(input.password ?? ''),
      Buffer.from(row.password_salt, 'hex'),
    );
    const expected = Buffer.from(row.password_hash, 'hex');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      const attempts = Number(row.failed_login_attempts ?? 0) + 1;
      const lockedUntil =
        attempts >= LOGIN_ATTEMPT_LIMIT
          ? new Date(Date.now() + LOGIN_LOCK_MINUTES * 60_000).toISOString()
          : null;
      database
        .prepare('UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?')
        .run(lockedUntil ? 0 : attempts, lockedUntil, row.id);
      throw new Error('Usuário ou senha inválidos.');
    }
    if (row.totp_enabled) {
      const recoveryCode = String(input.twoFactorCode ?? '')
        .replace(/[^A-Z0-9]/gi, '')
        .toUpperCase();
      const recoveryHash = createHash('sha256').update(recoveryCode).digest('hex');
      const recoveryCodes = (() => {
        try {
          return JSON.parse(row.totp_recovery_codes_json || '[]');
        } catch {
          return [];
        }
      })();
      const recoveryIndex = recoveryCodes.indexOf(recoveryHash);
      let validTotp = false;
      if (recoveryIndex < 0) {
        try {
          validTotp = verifyTotp(decryptSecret(row.totp_secret_encrypted), input.twoFactorCode);
        } catch {
          throw new Error(
            'O autenticador pertence a outra instalação. Entre com um código de recuperação.',
          );
        }
      }
      if (!validTotp && recoveryIndex < 0) {
        const attempts = Number(row.failed_login_attempts ?? 0) + 1;
        const lockedUntil =
          attempts >= LOGIN_ATTEMPT_LIMIT
            ? new Date(Date.now() + LOGIN_LOCK_MINUTES * 60_000).toISOString()
            : null;
        database
          .prepare('UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?')
          .run(lockedUntil ? 0 : attempts, lockedUntil, row.id);
        throw new Error('Informe um código do autenticador ou um código de recuperação válido.');
      }
      if (!validTotp && recoveryIndex >= 0) {
        recoveryCodes.splice(recoveryIndex, 1);
        database
          .prepare('UPDATE users SET totp_recovery_codes_json = ? WHERE id = ?')
          .run(JSON.stringify(recoveryCodes), row.id);
      }
    }
    const organization = database
      .prepare('SELECT * FROM organizations WHERE id = ?')
      .get(row.organization_id);
    if (!organization) throw new Error('A empresa vinculada a este usuário não foi encontrada.');
    database
      .prepare(
        'UPDATE users SET last_login_at = ?, failed_login_attempts = 0, locked_until = NULL WHERE id = ?',
      )
      .run(nowIso(), row.id);
    activeOrganizationId = organization.id;
    const licenseStatus =
      organization.license_status === 'TRIAL' &&
      organization.license_expires_at &&
      new Date(organization.license_expires_at).getTime() < Date.now()
        ? 'EXPIRED'
        : organization.license_status;
    return {
      id: row.id,
      name: row.name,
      username: row.username,
      role: row.role,
      permissions: normalizedPermissions(row.permissions_json, row.role),
      twoFactorEnabled: Boolean(row.totp_enabled),
      organizationId: organization.id,
      organizationCode: organization.code,
      organizationName: organization.name,
      ownerAdminId: organization.owner_admin_id,
      installationId: organization.installation_id ?? '',
      licenseStatus,
      licenseExpiresAt: organization.license_expires_at ?? '',
    };
  }

  function bootstrapAdmin(input) {
    if (getAuthState().initialized) throw new Error('O administrador inicial já foi criado.');
    const companyName = String(input.companyName ?? '').trim();
    if (companyName.length < 2) throw new Error('Informe o nome da empresa.');
    if (input.organizationCode && !/^EMP-[A-F0-9]{8}$/.test(input.organizationCode))
      throw new Error('Código da empresa inválido.');
    const organizationId = randomUUID();
    const installationId = input.installationId || randomUUID();
    const trialExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    withTransaction(database, () => {
      database
        .prepare(
          `INSERT INTO organizations
        (id, code, name, installation_id, license_status, license_expires_at, created_at)
        VALUES (?, ?, ?, ?, 'TRIAL', ?, ?)`,
        )
        .run(
          organizationId,
          input.organizationCode || organizationCode(),
          companyName,
          installationId,
          trialExpiresAt,
          nowIso(),
        );
      const adminId = createUserRecord({ ...input, role: 'ADMIN' }, organizationId);
      database
        .prepare('UPDATE organizations SET owner_admin_id = ? WHERE id = ?')
        .run(adminId, organizationId);
      database
        .prepare(
          `UPDATE company_settings SET organization_id = ?, legal_name = ?, trade_name = ?,
        updated_at = ? WHERE id = 1`,
        )
        .run(organizationId, companyName, companyName, nowIso());
    });
    return authenticate(input);
  }

  function getLicenseIdentity(actor) {
    if (!actor || actor.organizationId !== activeOrganizationId)
      throw new Error('Empresa do usuário não identificada.');
    const organization = database
      .prepare('SELECT * FROM organizations WHERE id = ?')
      .get(actor.organizationId);
    if (!organization) throw new Error('Empresa do usuário não encontrada.');
    return {
      organizationId: organization.id,
      organizationCode: organization.code,
      installationId: organization.installation_id,
      trialExpiresAt: organization.license_expires_at ?? '',
      databaseStatus: organization.license_status,
    };
  }

  function applyCommercialLicense(entitlement, actor) {
    const identity = getLicenseIdentity(actor);
    const organization = database
      .prepare('SELECT * FROM organizations WHERE id = ?')
      .get(identity.organizationId);
    if (
      entitlement.organizationCode !== organization.code ||
      entitlement.installationId !== organization.installation_id
    )
      throw new Error('A licença não corresponde a esta empresa e instalação.');
    const validatedAt = nowIso();
    database
      .prepare(
        `UPDATE organizations SET license_status = 'ACTIVE', license_id = ?, license_plan = ?,
        license_expires_at = ?, license_activated_at = COALESCE(license_activated_at, ?),
        license_last_validated_at = ? WHERE id = ?`,
      )
      .run(
        entitlement.licenseId,
        entitlement.plan,
        entitlement.expiresAt,
        validatedAt,
        validatedAt,
        organization.id,
      );
    recordAudit(actor, 'COMMERCIAL_LICENSE_ACTIVATED', 'COMPANY', organization.id, {
      licenseId: entitlement.licenseId,
      plan: entitlement.plan,
      expiresAt: entitlement.expiresAt,
    });
    return getSnapshot();
  }

  function createUser(input, actor) {
    const organization = organizationForActor(actor);
    const role = input.role === 'ADMIN' ? 'ADMIN' : 'CASHIER';
    if (role === 'ADMIN' && actor.id !== organization.owner_admin_id)
      throw new Error('Somente o administrador proprietário pode cadastrar outro administrador.');
    const userId = createUserRecord({ ...input, role }, actor.organizationId, actor.id);
    recordAudit(actor, 'USER_CREATED', 'USER', userId, { role });
    return getSnapshot();
  }

  function updateUserPermissions(input, actor) {
    const { target } = manageableUser(String(input.userId ?? ''), actor);
    if (target.role === 'ADMIN') throw new Error('Administradores já possuem acesso integral.');
    const permissions = normalizedPermissions(input.permissions, target.role);
    if (!permissions.length) throw new Error('Selecione ao menos uma permissão para o operador.');
    database
      .prepare('UPDATE users SET permissions_json = ? WHERE id = ?')
      .run(JSON.stringify(permissions), target.id);
    recordAudit(actor, 'USER_PERMISSIONS_UPDATED', 'USER', target.id, {
      username: target.username,
      permissions,
    });
    return getSnapshot();
  }

  function beginTwoFactor(actor) {
    const row = database
      .prepare('SELECT id, username, totp_enabled FROM users WHERE id = ? AND organization_id = ?')
      .get(actor.id, actor.organizationId);
    if (!row) throw new Error('Usuário autenticado não encontrado.');
    if (row.totp_enabled) throw new Error('A autenticação em dois fatores já está ativa.');
    const secret = base32Encode(randomBytes(20));
    const recoveryCodes = Array.from({ length: 8 }, () => {
      const code = randomBytes(5).toString('hex').toUpperCase();
      return `${code.slice(0, 5)}-${code.slice(5)}`;
    });
    const recoveryHashes = recoveryCodes.map((code) =>
      createHash('sha256').update(code.replace('-', '')).digest('hex'),
    );
    database
      .prepare(
        `UPDATE users SET totp_secret_encrypted = ?, totp_enabled = 0,
        totp_confirmed_at = NULL, totp_recovery_codes_json = ? WHERE id = ?`,
      )
      .run(encryptSecret(secret), JSON.stringify(recoveryHashes), actor.id);
    const issuer = 'PDV Platform';
    const account = `${actor.organizationCode}:${row.username}`;
    return {
      secret,
      recoveryCodes,
      uri: `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`,
    };
  }

  function confirmTwoFactor(input, actor) {
    const row = database
      .prepare('SELECT totp_secret_encrypted FROM users WHERE id = ? AND organization_id = ?')
      .get(actor.id, actor.organizationId);
    if (!row?.totp_secret_encrypted) throw new Error('Inicie a configuração do segundo fator.');
    const secret = decryptSecret(row.totp_secret_encrypted);
    if (!verifyTotp(secret, input.code))
      throw new Error('Código de segurança inválido ou expirado.');
    const confirmedAt = nowIso();
    database
      .prepare('UPDATE users SET totp_enabled = 1, totp_confirmed_at = ? WHERE id = ?')
      .run(confirmedAt, actor.id);
    recordAudit(actor, 'USER_2FA_ENABLED', 'USER', actor.id, {});
    return { user: { ...actor, twoFactorEnabled: true }, snapshot: getSnapshot() };
  }

  function disableOwnTwoFactor(input, actor) {
    const row = database
      .prepare(
        'SELECT totp_secret_encrypted, totp_enabled, totp_recovery_codes_json FROM users WHERE id = ?',
      )
      .get(actor.id);
    if (!row?.totp_enabled) throw new Error('A autenticação em dois fatores não está ativa.');
    const candidate = String(input.code ?? '')
      .replace(/[^A-Z0-9]/gi, '')
      .toUpperCase();
    const recoveryHash = createHash('sha256').update(candidate).digest('hex');
    const recoveryCodes = (() => {
      try {
        return JSON.parse(row.totp_recovery_codes_json || '[]');
      } catch {
        return [];
      }
    })();
    const validRecovery = recoveryCodes.includes(recoveryHash);
    let validTotp = false;
    if (!validRecovery) {
      try {
        validTotp = verifyTotp(decryptSecret(row.totp_secret_encrypted), input.code);
      } catch {
        throw new Error('Use um código de recuperação para remover o 2FA nesta instalação.');
      }
    }
    if (!validRecovery && !validTotp) throw new Error('Código de segurança inválido ou expirado.');
    database
      .prepare(
        `UPDATE users SET totp_secret_encrypted = NULL, totp_enabled = 0,
        totp_confirmed_at = NULL, totp_recovery_codes_json = '[]' WHERE id = ?`,
      )
      .run(actor.id);
    recordAudit(actor, 'USER_2FA_DISABLED', 'USER', actor.id, {});
    return { user: { ...actor, twoFactorEnabled: false }, snapshot: getSnapshot() };
  }

  function resetUserTwoFactor(input, actor) {
    const { target } = manageableUser(String(input.userId ?? ''), actor);
    database
      .prepare(
        `UPDATE users SET totp_secret_encrypted = NULL, totp_enabled = 0,
        totp_confirmed_at = NULL, totp_recovery_codes_json = '[]' WHERE id = ?`,
      )
      .run(target.id);
    recordAudit(actor, 'USER_2FA_RESET', 'USER', target.id, { username: target.username });
    return getSnapshot();
  }

  function setUserActive(input, actor) {
    const { target } = manageableUser(String(input.userId ?? ''), actor);
    const active = Boolean(input.active);
    database.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, target.id);
    recordAudit(actor, active ? 'USER_ACTIVATED' : 'USER_DEACTIVATED', 'USER', target.id, {
      username: target.username,
    });
    return getSnapshot();
  }

  function resetUserPassword(input, actor) {
    const { target } = manageableUser(String(input.userId ?? ''), actor);
    const password = String(input.password ?? '');
    if (password.length < 8) throw new Error('A nova senha deve possuir ao menos 8 caracteres.');
    const salt = randomBytes(16);
    database
      .prepare(
        `UPDATE users SET password_hash = ?, password_salt = ?, password_changed_at = ?
        WHERE id = ?`,
      )
      .run(
        passwordDigest(password, salt).toString('hex'),
        salt.toString('hex'),
        nowIso(),
        target.id,
      );
    recordAudit(actor, 'USER_PASSWORD_RESET', 'USER', target.id, {
      username: target.username,
    });
    return getSnapshot();
  }

  function saveCompany(input, actor) {
    const cnpj = String(input.cnpj ?? '').replace(/\D/g, '');
    if (cnpj && cnpj.length !== 14) throw new Error('CNPJ deve possuir 14 dígitos.');
    const state = String(input.state ?? '')
      .trim()
      .toUpperCase();
    if (state && !/^[A-Z]{2}$/.test(state)) throw new Error('UF deve possuir duas letras.');
    database
      .prepare(
        `UPDATE company_settings SET legal_name=?, trade_name=?, cnpj=?,
      state_registration=?, phone=?, email=?, street=?, number=?, district=?, city=?, state=?,
      zip_code=?, tax_regime=?, nfce_series=?, next_nfce_number=?, environment=?, csc_id=?,
      csc_token=?, updated_at=? WHERE id=1`,
      )
      .run(
        String(input.legalName ?? '').trim(),
        String(input.tradeName ?? '').trim(),
        cnpj,
        String(input.stateRegistration ?? '').trim(),
        String(input.phone ?? '').trim(),
        String(input.email ?? '').trim(),
        String(input.street ?? '').trim(),
        String(input.number ?? '').trim(),
        String(input.district ?? '').trim(),
        String(input.city ?? '').trim(),
        state,
        String(input.zipCode ?? '').replace(/\D/g, ''),
        String(input.taxRegime ?? ''),
        Number(input.nfceSeries) || 1,
        Number(input.nextNfceNumber) || 1,
        input.environment === 'PRODUCTION' ? 'PRODUCTION' : 'HOMOLOGATION',
        String(input.cscId ?? '').trim(),
        String(input.cscToken ?? '').trim(),
        nowIso(),
      );
    const organizationName = String(input.tradeName ?? input.legalName ?? '').trim();
    if (organizationName && activeOrganizationId)
      database
        .prepare('UPDATE organizations SET name = ? WHERE id = ?')
        .run(organizationName, activeOrganizationId);
    recordAudit(actor, 'COMPANY_UPDATED', 'COMPANY', activeOrganizationId, {
      legalName: String(input.legalName ?? '').trim(),
      tradeName: String(input.tradeName ?? '').trim(),
      cnpj,
    });
    return getSnapshot();
  }

  function savePromotion(input, actor) {
    organizationForActor(actor);
    const name = String(input.name ?? '').trim();
    const scope = String(input.scope ?? '').toUpperCase();
    const target = String(input.target ?? '').trim();
    const startsOn = String(input.startsOn ?? '');
    const endsOn = String(input.endsOn ?? '');
    const rateBasis = rateToBasis(input.rate, 'Desconto da promoção');
    if (name.length < 3 || name.length > 80) throw new Error('Nome da promoção inválido.');
    if (!['PRODUCT', 'CATEGORY'].includes(scope)) throw new Error('Tipo da promoção inválido.');
    if (!rateBasis || rateBasis >= 10_000) throw new Error('Desconto da promoção deve estar entre 0,01% e 99,99%.');
    const validDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
    if (!validDay(startsOn) || !validDay(endsOn) || startsOn > endsOn)
      throw new Error('Período da promoção inválido.');
    if (scope === 'PRODUCT') {
      if (!database.prepare('SELECT id FROM products WHERE id = ? AND organization_id = ?').get(target, activeOrganizationId))
        throw new Error('Produto da promoção não encontrado.');
    } else if (!target || target.length > 80 || !database.prepare(`SELECT id FROM products WHERE category = ? AND organization_id = ? LIMIT 1`)
      .get(target, activeOrganizationId)) throw new Error('Categoria da promoção não encontrada.');
    const id = String(input.id ?? '').trim() || randomUUID();
    const existing = database.prepare('SELECT id FROM promotions WHERE id = ? AND organization_id = ?').get(id, activeOrganizationId);
    if (input.id && !existing) throw new Error('Promoção não encontrada.');
    if (existing) database.prepare(`UPDATE promotions SET name=?, scope=?, target=?, rate_basis=?, starts_on=?, ends_on=?, active=? WHERE id=? AND organization_id=?`)
      .run(name, scope, target, rateBasis, startsOn, endsOn, input.active === false ? 0 : 1, id, activeOrganizationId);
    else database.prepare(`INSERT INTO promotions (id,organization_id,name,scope,target,rate_basis,starts_on,ends_on,active,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .run(id, activeOrganizationId, name, scope, target, rateBasis, startsOn, endsOn, input.active === false ? 0 : 1, nowIso());
    recordAudit(actor, 'PROMOTION_SAVED', 'PROMOTION', id, { name, rate: formatRate(rateBasis) });
    return getSnapshot();
  }

  function saveLoyaltySettings(input, actor) {
    organizationForActor(actor);
    const basis = rateToBasis(input.earnRate, 'Taxa de cashback');
    database.prepare(`INSERT INTO loyalty_settings (organization_id,earn_basis) VALUES (?,?)
      ON CONFLICT(organization_id) DO UPDATE SET earn_basis=excluded.earn_basis`).run(activeOrganizationId, basis);
    recordAudit(actor, 'LOYALTY_SETTINGS_SAVED', 'LOYALTY', activeOrganizationId, { rate: formatRate(basis) });
    return getSnapshot();
  }

  function quoteSale(input) {
    if (!Array.isArray(input.items) || !input.items.length) throw new Error('Adicione ao menos um item.');
    const promotions = activePromotions();
    let itemsTotal = 0;
    let promotionTotal = 0;
    for (const item of input.items) {
      const product = database.prepare(`SELECT * FROM products WHERE id = ? AND organization_id = ? AND active = 1`)
        .get(item.productId, activeOrganizationId);
      if (!product) throw new Error('Um produto da venda não está mais disponível.');
      const quantity = quantityToUnits(item.quantity);
      if (product.tracks_inventory && product.stock_units < quantity)
        throw new Error(`Estoque insuficiente para ${product.name}.`);
      const gross = Math.round(product.price_cents * quantity / QUANTITY_SCALE);
      const manual = moneyToCents(item.discount ?? '0', 'Desconto do item');
      const promotion = promotionFor(product, promotions);
      const automatic = promotion ? Math.round(gross * promotion.rate_basis / 10_000) : 0;
      if (manual + automatic > gross) throw new Error(`Os descontos superam o valor de ${product.name}.`);
      itemsTotal += gross - manual - automatic;
      promotionTotal += automatic;
    }
    const saleDiscount = moneyToCents(input.saleDiscount ?? '0', 'Desconto da venda');
    const redeem = moneyToCents(input.redeemCashback ?? '0', 'Resgate de cashback');
    const customer = input.customerId ? database.prepare(`SELECT id FROM customers WHERE id = ? AND organization_id = ?`)
      .get(input.customerId, activeOrganizationId) : null;
    if (input.customerId && !customer) throw new Error('Cliente não encontrado.');
    if (redeem && !customer) throw new Error('Selecione um cliente para resgatar cashback.');
    if (saleDiscount + redeem > itemsTotal || (customer && redeem > Math.max(0, loyaltyBalance(customer.id))))
      throw new Error('Descontos ou cashback excedem o valor disponível.');
    return { total: formatMoney(itemsTotal - saleDiscount - redeem),
      promotionDiscount: formatMoney(promotionTotal),
      cashbackBalance: formatMoney(customer ? loyaltyBalance(customer.id) : 0) };
  }

  function openCash(input) {
    const operatorName = String(input.operatorName ?? '').trim();
    if (operatorName.length < 2) throw new Error('Informe o nome do operador.');
    const openingCents = moneyToCents(input.openingAmount, 'Valor de abertura');
    if (openingCents > 100_000_000)
      throw new Error('O fundo inicial não pode ultrapassar R$ 1.000.000,00.');
    if (getOpenCash.get()) throw new Error('Já existe um caixa aberto.');
    const session = { id: randomUUID(), operatorName, openingCents, openedAt: nowIso() };
    database
      .prepare(
        `INSERT INTO cash_sessions
        (id, organization_id, operator_name, opening_cents, opened_at, status)
        VALUES (?, ?, ?, ?, ?, 'OPEN')`,
      )
      .run(
        session.id,
        activeOrganizationId,
        session.operatorName,
        session.openingCents,
        session.openedAt,
      );
    return getSnapshot();
  }

  function closeCash(input) {
    const session = getOpenCash.get();
    if (!session) throw new Error('Não existe caixa aberto.');
    const suspendedCount = database
      .prepare('SELECT COUNT(*) AS total FROM suspended_sales WHERE cash_session_id = ?')
      .get(session.id).total;
    if (suspendedCount > 0)
      throw new Error('Recupere ou descarte as vendas suspensas antes de fechar o caixa.');
    const countedCents = moneyToCents(input.countedAmount, 'Valor contado');
    const cashSales = database
      .prepare(
        `SELECT COALESCE(SUM(p.amount_cents), 0) AS total
        FROM payments p JOIN sales s ON s.id = p.sale_id
        WHERE s.cash_session_id = ? AND p.method = 'CASH'`,
      )
      .get(session.id).total;
    const cashReturns = database
      .prepare(
        `SELECT COALESCE(SUM(total_cents), 0) AS total FROM sale_returns
        WHERE cash_session_id = ? AND refund_method = 'CASH'`,
      )
      .get(session.id).total;
    const cashCancellations = database.prepare(`SELECT COALESCE(SUM(refund_cents), 0) AS total
      FROM sale_cancellations WHERE cash_session_id = ? AND refund_method = 'CASH'`)
      .get(session.id).total;
    const receivableCash = database
      .prepare(
        `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM receivable_receipts
        WHERE cash_session_id = ? AND method = 'CASH'`,
      )
      .get(session.id).total;
    const change = database
      .prepare(
        `SELECT COALESCE(SUM(change_cents), 0) AS total
        FROM sales WHERE cash_session_id = ?`,
      )
      .get(session.id).total;
    const movements = database
      .prepare(
        `SELECT COALESCE(SUM(
      CASE WHEN type = 'SUPPLY' THEN amount_cents ELSE -amount_cents END), 0) AS total
      FROM cash_movements WHERE cash_session_id = ?`,
      )
      .get(session.id).total;
    const expectedCents =
      session.opening_cents + cashSales + receivableCash - change + movements -
      cashReturns - cashCancellations;
    const differenceCents = countedCents - expectedCents;
    const closedAt = nowIso();
    database
      .prepare(
        `UPDATE cash_sessions SET status = 'CLOSED', closed_at = ?,
        closing_counted_cents = ?, expected_cents = ?, difference_cents = ? WHERE id = ?`,
      )
      .run(closedAt, countedCents, expectedCents, differenceCents, session.id);
    return {
      snapshot: getSnapshot(),
      summary: {
        operatorName: session.operator_name,
        openedAt: session.opened_at,
        closedAt,
        openingAmount: formatMoney(session.opening_cents),
        expectedAmount: formatMoney(expectedCents),
        countedAmount: formatMoney(countedCents),
        differenceAmount: formatMoney(differenceCents),
        cashReturns: formatMoney(cashReturns + cashCancellations),
        receivableCash: formatMoney(receivableCash),
      },
    };
  }

  function settleReceivable(input, actor) {
    const session = getOpenCash.get();
    if (!session) throw new Error('Abra o caixa antes de receber uma parcela.');
    const amountCents = moneyToCents(input.amount, 'Valor recebido');
    const method = String(input.method ?? '').toUpperCase();
    if (!new Set(['CASH', 'PIX', 'DEBIT', 'CREDIT']).has(method))
      throw new Error('Forma de recebimento inválida.');
    return withTransaction(database, () => {
      const receivable = database
        .prepare(
          `SELECT * FROM receivables WHERE id = ? AND organization_id = ?
          AND status IN ('OPEN', 'PARTIAL')`,
        )
        .get(input.receivableId, activeOrganizationId);
      if (!receivable) throw new Error('Parcela não encontrada ou já encerrada.');
      const outstanding = receivable.amount_cents - receivable.paid_cents;
      if (amountCents > outstanding) throw new Error('O valor recebido supera o saldo da parcela.');
      const createdAt = nowIso();
      const paidCents = receivable.paid_cents + amountCents;
      const status = paidCents === receivable.amount_cents ? 'PAID' : 'PARTIAL';
      database
        .prepare(
          `INSERT INTO receivable_receipts
          (id, organization_id, receivable_id, cash_session_id, method, amount_cents,
           operator_name, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          randomUUID(),
          activeOrganizationId,
          receivable.id,
          session.id,
          method,
          amountCents,
          actor?.name ?? session.operator_name,
          String(input.notes ?? '').trim() || null,
          createdAt,
        );
      database
        .prepare('UPDATE receivables SET paid_cents = ?, status = ?, updated_at = ? WHERE id = ?')
        .run(paidCents, status, createdAt, receivable.id);
      recordAudit(actor, 'RECEIVABLE_SETTLED', 'RECEIVABLE', receivable.id, {
        amount: formatMoney(amountCents),
        method,
        status,
      });
      return getSnapshot();
    });
  }

  function listQuotations() {
    return database.prepare(`SELECT q.id, q.number, q.status, q.valid_until AS validUntil,
      q.notes, q.total_cents AS totalCents, q.created_at AS createdAt,
      c.name AS customerName FROM quotations q
      LEFT JOIN customers c ON c.id = q.customer_id
      WHERE q.organization_id = ? ORDER BY q.number DESC LIMIT 200`)
      .all(activeOrganizationId).map((row) => ({ ...row, total: formatMoney(row.totalCents),
        expired: row.status === 'PENDING' && row.validUntil < nowIso().slice(0, 10) }));
  }

  function createQuotation(input, actor) {
    if (!Array.isArray(input.items) || !input.items.length)
      throw new Error('Adicione ao menos um item ao orçamento.');
    const validUntil = String(input.validUntil ?? '');
    const validDate = new Date(`${validUntil}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(validUntil) ||
        !Number.isFinite(validDate.getTime()) ||
        validDate.toISOString().slice(0, 10) !== validUntil ||
        validUntil < nowIso().slice(0, 10))
      throw new Error('Informe uma validade igual ou posterior a hoje.');
    const notes = String(input.notes ?? '').trim();
    if (notes.length > 500) throw new Error('Observações devem ter no máximo 500 caracteres.');
    const customerId = String(input.customerId ?? '').trim() || null;
    if (customerId && !database.prepare('SELECT id FROM customers WHERE id = ? AND organization_id = ?')
      .get(customerId, activeOrganizationId)) throw new Error('Cliente não encontrado.');
    return withTransaction(database, () => {
      const items = input.items.map((item) => {
        const product = database.prepare(`SELECT * FROM products
          WHERE id = ? AND organization_id = ? AND active = 1`)
          .get(item.productId, activeOrganizationId);
        if (!product) throw new Error('Produto não encontrado ou inativo.');
        const quantityUnits = quantityToUnits(item.quantity);
        const discountCents = moneyToCents(item.discount ?? '0', 'Desconto do item');
        const grossCents = Math.round(product.price_cents * quantityUnits / QUANTITY_SCALE);
        if (discountCents > grossCents) throw new Error(`Desconto maior que o preço de ${product.name}.`);
        const promotion = promotionFor(product, activePromotions());
        const promotionCents = promotion
          ? Math.round(grossCents * promotion.rate_basis / 10_000) : 0;
        if (discountCents + promotionCents > grossCents)
          throw new Error(`Os descontos superam o valor de ${product.name}.`);
        return { product, quantityUnits, discountCents, promotionCents, grossCents };
      });
      const discountCents = moneyToCents(input.saleDiscount ?? '0', 'Desconto do orçamento');
      const subtotal = items.reduce((sum, item) => sum + item.grossCents -
        item.discountCents - item.promotionCents, 0);
      if (discountCents > subtotal) throw new Error('Desconto maior que o total do orçamento.');
      const id = randomUUID();
      const number = database.prepare(`SELECT COALESCE(MAX(number), 0) + 1 AS next
        FROM quotations WHERE organization_id = ?`).get(activeOrganizationId).next;
      database.prepare(`INSERT INTO quotations
        (id, organization_id, number, customer_id, status, valid_until, notes,
         discount_cents, total_cents, created_at) VALUES (?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?)`)
        .run(id, activeOrganizationId, number, customerId, validUntil, notes,
          discountCents, subtotal - discountCents, nowIso());
      const insert = database.prepare(`INSERT INTO quotation_items
        (id, quotation_id, product_id, name, quantity_units, unit_price_cents, discount_cents)
        VALUES (?, ?, ?, ?, ?, ?, ?)`);
      for (const item of items) insert.run(randomUUID(), id, item.product.id,
        item.product.name, item.quantityUnits, item.product.price_cents, item.discountCents);
      recordAudit(actor, 'QUOTATION_CREATED', 'QUOTATION', id, { number });
      return { id, number, total: formatMoney(subtotal - discountCents) };
    });
  }

  function getQuotation(id) {
    const quote = database.prepare(`SELECT * FROM quotations WHERE id = ? AND organization_id = ?`)
      .get(id, activeOrganizationId);
    if (!quote) throw new Error('Orçamento não encontrado.');
    const items = database.prepare(`SELECT product_id AS productId, name,
      quantity_units AS quantityUnits, unit_price_cents AS unitPriceCents,
      discount_cents AS discountCents FROM quotation_items WHERE quotation_id = ? ORDER BY rowid`)
      .all(id).map((item) => ({ ...item, quantity: formatQuantity(item.quantityUnits),
        unitPrice: formatMoney(item.unitPriceCents), discount: formatMoney(item.discountCents) }));
    return { id: quote.id, number: quote.number, status: quote.status,
      validUntil: quote.valid_until, customerId: quote.customer_id ?? '', notes: quote.notes,
      saleDiscount: formatMoney(quote.discount_cents), total: formatMoney(quote.total_cents), items };
  }

  function declineQuotation(id, actor) {
    const changed = database.prepare(`UPDATE quotations SET status = 'DECLINED'
      WHERE id = ? AND organization_id = ? AND status = 'PENDING'`).run(id, activeOrganizationId).changes;
    if (!changed) throw new Error('Orçamento pendente não encontrado.');
    recordAudit(actor, 'QUOTATION_DECLINED', 'QUOTATION', id, {});
    return listQuotations();
  }

  function suspendSale(input) {
    const session = getOpenCash.get();
    if (!session) throw new Error('Abra o caixa antes de suspender uma venda.');
    if (!Array.isArray(input.items) || input.items.length === 0)
      throw new Error('Adicione ao menos um item antes de suspender.');
    const label = String(input.label ?? '').trim();
    if (label.length < 2) throw new Error('Informe uma identificação para a venda suspensa.');
    if (label.length > 60) throw new Error('A identificação deve possuir no máximo 60 caracteres.');
    const saleDiscountCents = moneyToCents(input.saleDiscount ?? '0', 'Desconto da venda');
    const customer = input.customerId
      ? database
          .prepare('SELECT id FROM customers WHERE id = ? AND organization_id = ?')
          .get(input.customerId, activeOrganizationId)
      : null;
    if (input.customerId && !customer) throw new Error('Cliente não encontrado.');
    return withTransaction(database, () => {
      const normalizedItems = input.items.map((item) => {
        const product = database
          .prepare('SELECT * FROM products WHERE id = ? AND organization_id = ? AND active = 1')
          .get(item.productId, activeOrganizationId);
        if (!product) throw new Error('Um produto não está mais disponível.');
        const quantityUnits = quantityToUnits(item.quantity);
        if (product.tracks_inventory && product.stock_units < quantityUnits)
          throw new Error(`Estoque insuficiente para ${product.name}.`);
        const grossCents = Math.round((product.price_cents * quantityUnits) / QUANTITY_SCALE);
        const discountCents = moneyToCents(item.discount ?? '0', 'Desconto do item');
        if (discountCents > grossCents)
          throw new Error(`Desconto maior que o valor de ${product.name}.`);
        return { product, quantityUnits, discountCents, totalCents: grossCents - discountCents };
      });
      const itemsTotal = normalizedItems.reduce((sum, item) => sum + item.totalCents, 0);
      if (saleDiscountCents > itemsTotal) throw new Error('Desconto maior que o total da venda.');
      const suspendedId = randomUUID();
      database
        .prepare(
          `INSERT INTO suspended_sales
          (id, organization_id, cash_session_id, customer_id, label, sale_discount_cents,
           operator_name, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          suspendedId,
          activeOrganizationId,
          session.id,
          customer?.id ?? null,
          label,
          saleDiscountCents,
          String(input.operatorName ?? '').trim(),
          nowIso(),
        );
      const insertItem = database.prepare(
        `INSERT INTO suspended_sale_items
        (id, organization_id, suspended_sale_id, product_id, quantity_units, discount_cents)
        VALUES (?, ?, ?, ?, ?, ?)`,
      );
      for (const item of normalizedItems)
        insertItem.run(
          randomUUID(),
          activeOrganizationId,
          suspendedId,
          item.product.id,
          item.quantityUnits,
          item.discountCents,
        );
      return getSnapshot();
    });
  }

  function resumeSuspendedSale(input) {
    const session = getOpenCash.get();
    if (!session) throw new Error('Abra o caixa antes de recuperar uma venda.');
    return withTransaction(database, () => {
      const suspended = database
        .prepare('SELECT * FROM suspended_sales WHERE id = ? AND cash_session_id = ?')
        .get(input.suspendedSaleId, session.id);
      if (!suspended) throw new Error('Venda suspensa não encontrada neste caixa.');
      const items = database
        .prepare(
          `SELECT ssi.*, p.active, p.name, p.stock_units, p.tracks_inventory
          FROM suspended_sale_items ssi JOIN products p ON p.id = ssi.product_id
          WHERE ssi.suspended_sale_id = ? ORDER BY ssi.rowid`,
        )
        .all(suspended.id);
      for (const item of items) {
        if (!item.active) throw new Error(`${item.name} está inativo e impede a recuperação.`);
        if (item.tracks_inventory && item.stock_units < item.quantity_units)
          throw new Error(`Estoque insuficiente para recuperar ${item.name}.`);
      }
      database.prepare('DELETE FROM suspended_sales WHERE id = ?').run(suspended.id);
      return {
        snapshot: getSnapshot(),
        suspendedSale: {
          id: suspended.id,
          label: suspended.label,
          customerId: suspended.customer_id ?? '',
          saleDiscount: formatMoney(suspended.sale_discount_cents),
          items: items.map((item) => ({
            productId: item.product_id,
            quantity: formatQuantity(item.quantity_units),
            discount: formatMoney(item.discount_cents),
          })),
        },
      };
    });
  }

  function discardSuspendedSale(input) {
    const session = getOpenCash.get();
    if (!session) throw new Error('Não existe caixa aberto.');
    const result = database
      .prepare('DELETE FROM suspended_sales WHERE id = ? AND cash_session_id = ?')
      .run(input.suspendedSaleId, session.id);
    if (!result.changes) throw new Error('Venda suspensa não encontrada neste caixa.');
    return getSnapshot();
  }

  function productFiscal(input, required) {
    const ncm = String(input.ncm ?? '').replace(/\D/g, '');
    const cest = String(input.cest ?? '').replace(/\D/g, '');
    const cfop = String(input.cfop ?? '').replace(/\D/g, '');
    const taxCode = String(input.taxCode ?? '').replace(/\D/g, '');
    if (required && (!ncm || !cfop || !taxCode))
      throw new Error('Informe NCM, CFOP e CST/CSOSN para cadastrar uma mercadoria.');
    if (ncm && ncm.length !== 8) throw new Error('NCM deve possuir 8 dígitos.');
    if (cest && cest.length !== 7) throw new Error('CEST deve possuir 7 dígitos.');
    if (cfop && cfop.length !== 4) throw new Error('CFOP deve possuir 4 dígitos.');
    if (taxCode && ![2, 3].includes(taxCode.length))
      throw new Error('CST/CSOSN deve possuir 2 ou 3 dígitos.');
    return {
      ncm: ncm || null,
      cest: cest || null,
      cfop: cfop || null,
      taxCode: taxCode || null,
    };
  }

  function rateToBasis(value, label) {
    const basis = moneyToCents(value ?? '0', label);
    if (basis < 0 || basis > 10_000) throw new Error(`${label} deve estar entre 0,00% e 100,00%.`);
    return basis;
  }

  function fiscalProfileForProduct(profileId, itemType) {
    const id = String(profileId ?? '').trim();
    if (itemType === 'SERVICE' || !id) return null;
    const profile = database
      .prepare('SELECT * FROM fiscal_profiles WHERE id = ? AND organization_id = ? AND active = 1')
      .get(id, activeOrganizationId);
    if (!profile) throw new Error('Perfil tributário ativo não encontrado nesta empresa.');
    return profile;
  }

  function createFiscalProfile(input, actor) {
    const organization = organizationForActor(actor);
    const name = String(input.name ?? '').trim();
    const description = String(input.description ?? '').trim();
    const taxRegime = String(input.taxRegime ?? '').toUpperCase();
    const merchandiseOrigin = String(input.merchandiseOrigin ?? '').replace(/\D/g, '');
    const cest = String(input.cest ?? '').replace(/\D/g, '');
    const cfopInternal = String(input.cfopInternal ?? '').replace(/\D/g, '');
    const cfopInterstate = String(input.cfopInterstate ?? '').replace(/\D/g, '');
    const icmsCode = String(input.icmsCode ?? '').replace(/\D/g, '');
    const pisCode = String(input.pisCode ?? '').replace(/\D/g, '');
    const cofinsCode = String(input.cofinsCode ?? '').replace(/\D/g, '');
    const ipiCode = String(input.ipiCode ?? '').replace(/\D/g, '');
    const reformEnabled = Boolean(input.reformEnabled);
    const rtcCst = String(input.rtcCst ?? '').replace(/\D/g, '');
    const taxClassification = String(input.taxClassification ?? '').replace(/\D/g, '');
    if (name.length < 2) throw new Error('Informe um nome para o perfil tributário.');
    if (!new Set(['SIMPLES_NACIONAL', 'NORMAL']).has(taxRegime))
      throw new Error('Regime tributário inválido.');
    const companyRegime = String(database.prepare('SELECT tax_regime FROM company_settings WHERE id = 1').get()?.tax_regime ?? '');
    if (companyRegime && taxRegime !== (companyRegime === '3' ? 'NORMAL' : 'SIMPLES_NACIONAL'))
      throw new Error('O regime do perfil deve corresponder ao regime tributário da empresa.');
    if (!/^[0-8]$/.test(merchandiseOrigin))
      throw new Error('Origem da mercadoria deve ser um código entre 0 e 8.');
    if (cest && cest.length !== 7) throw new Error('CEST padrão deve possuir 7 dígitos.');
    if (cfopInternal.length !== 4 || cfopInterstate.length !== 4)
      throw new Error('Os CFOPs interno e interestadual devem possuir 4 dígitos.');
    if (icmsCode.length !== (taxRegime === 'SIMPLES_NACIONAL' ? 3 : 2))
      throw new Error(
        taxRegime === 'SIMPLES_NACIONAL'
          ? 'CSOSN deve possuir 3 dígitos.'
          : 'CST de ICMS deve possuir 2 dígitos.',
      );
    for (const [code, label] of [
      [pisCode, 'CST de PIS'],
      [cofinsCode, 'CST de COFINS'],
      [ipiCode, 'CST de IPI'],
    ]) {
      if (code.length !== 2) throw new Error(`${label} deve possuir 2 dígitos.`);
    }
    if (reformEnabled && rtcCst.length !== 3)
      throw new Error('CST de IBS/CBS deve possuir 3 dígitos quando a Reforma estiver ativa.');
    if (reformEnabled && taxClassification.length !== 6)
      throw new Error('Classificação tributária de IBS/CBS deve possuir 6 dígitos.');
    const id = randomUUID();
    const createdAt = nowIso();
    try {
      database
        .prepare(
          `INSERT INTO fiscal_profiles
          (id, organization_id, name, description, tax_regime, merchandise_origin, cest,
           cfop_internal, cfop_interstate, icms_code, icms_rate_basis, pis_code,
           pis_rate_basis, cofins_code, cofins_rate_basis, ipi_code, ipi_rate_basis,
           icms_base_reduction_basis, icms_st_rate_basis, fcp_rate_basis, difal_rate_basis,
           reform_enabled, rtc_cst, tax_classification, ibs_state_rate_basis,
           ibs_municipal_rate_basis, cbs_rate_basis, selective_tax_rate_basis,
           active, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, 1, ?, ?)`,
        )
        .run(
          id,
          organization.id,
          name,
          description || null,
          taxRegime,
          merchandiseOrigin,
          cest || null,
          cfopInternal,
          cfopInterstate,
          icmsCode,
          rateToBasis(input.icmsRate, 'Alíquota de ICMS'),
          pisCode,
          rateToBasis(input.pisRate, 'Alíquota de PIS'),
          cofinsCode,
          rateToBasis(input.cofinsRate, 'Alíquota de COFINS'),
          ipiCode,
          rateToBasis(input.ipiRate, 'Alíquota de IPI'),
          rateToBasis(input.icmsBaseReduction, 'Redução da base de ICMS'),
          rateToBasis(input.icmsStRate, 'Alíquota de ICMS-ST'),
          rateToBasis(input.fcpRate, 'Alíquota de FCP'),
          rateToBasis(input.difalRate, 'Alíquota de DIFAL'),
          reformEnabled ? 1 : 0,
          reformEnabled ? rtcCst : null,
          reformEnabled ? taxClassification : null,
          rateToBasis(input.ibsStateRate, 'Alíquota IBS estadual'),
          rateToBasis(input.ibsMunicipalRate, 'Alíquota IBS municipal'),
          rateToBasis(input.cbsRate, 'Alíquota CBS'),
          rateToBasis(input.selectiveTaxRate, 'Alíquota do Imposto Seletivo'),
          createdAt,
          createdAt,
        );
    } catch (error) {
      if (String(error.message).includes('UNIQUE'))
        throw new Error('Já existe um perfil tributário com este nome.');
      throw error;
    }
    recordAudit(actor, 'FISCAL_PROFILE_CREATED', 'FISCAL_PROFILE', id, { name, taxRegime });
    return getSnapshot();
  }

  function setFiscalProfileActive(input, actor) {
    organizationForActor(actor);
    const profile = database
      .prepare('SELECT name FROM fiscal_profiles WHERE id = ? AND organization_id = ?')
      .get(input.profileId, actor.organizationId);
    if (!profile) throw new Error('Perfil tributário não encontrado nesta empresa.');
    database
      .prepare('UPDATE fiscal_profiles SET active = ?, updated_at = ? WHERE id = ?')
      .run(input.active ? 1 : 0, nowIso(), input.profileId);
    recordAudit(
      actor,
      input.active ? 'FISCAL_PROFILE_ACTIVATED' : 'FISCAL_PROFILE_DEACTIVATED',
      'FISCAL_PROFILE',
      input.profileId,
      { name: profile.name },
    );
    return getSnapshot();
  }

  function requiredProductBarcode(value) {
    const barcode = String(value ?? '').trim();
    if (!barcode) throw new Error('Informe o código de barras do produto.');
    if (barcode.length < 3 || barcode.length > 64 || /\s/.test(barcode))
      throw new Error('Código de barras deve possuir de 3 a 64 caracteres, sem espaços.');
    return barcode;
  }

  function createProduct(input, actor) {
    const itemTypes = new Set(['RESALE', 'RAW_MATERIAL', 'FINISHED_GOOD', 'CONSUMABLE', 'SERVICE']);
    const sku = String(input.sku ?? '').trim();
    const barcode = requiredProductBarcode(input.barcode);
    const name = String(input.name ?? '').trim();
    const unit = String(input.unit ?? 'UN')
      .trim()
      .toUpperCase();
    if (!sku) throw new Error('Informe o código interno do produto.');
    if (name.length < 2) throw new Error('Informe o nome do produto.');
    if (!/^[A-Z0-9]{1,6}$/.test(unit)) throw new Error('Unidade de medida inválida.');
    const itemType = String(input.itemType ?? 'RESALE').toUpperCase();
    if (!itemTypes.has(itemType)) throw new Error('Tipo do item inválido.');
    const tracksInventory =
      itemType !== 'SERVICE' &&
      (input.tracksInventory === undefined ||
        input.tracksInventory === true ||
        input.tracksInventory === 'on' ||
        input.tracksInventory === 'true');
    const priceCents = moneyToCents(input.price, 'Preço');
    const costCents = moneyToCents(input.cost ?? '0', 'Custo');
    const stockUnits = tracksInventory
      ? nonNegativeQuantityToUnits(input.stock ?? '0', 'Estoque inicial')
      : 0;
    const minimumStockUnits = tracksInventory
      ? nonNegativeQuantityToUnits(input.minimumStock ?? '0', 'Estoque mínimo')
      : 0;
    const fiscal = productFiscal(input, itemType !== 'SERVICE');
    const fiscalProfile = fiscalProfileForProduct(input.fiscalProfileId, itemType);
    const id = randomUUID();
    const createdAt = nowIso();
    try {
      withTransaction(database, () => {
        database
          .prepare(
            `INSERT INTO products
          (id, organization_id, sku, barcode, name, unit, price_cents, cost_cents, stock_units,
           min_stock_units, item_type, tracks_inventory, category, brand, location,
           ncm, cest, cfop, tax_code, fiscal_profile_id, active, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          )
          .run(
            id,
            activeOrganizationId,
            sku,
            barcode,
            name,
            unit,
            priceCents,
            costCents,
            stockUnits,
            minimumStockUnits,
            itemType,
            tracksInventory ? 1 : 0,
            String(input.category ?? '').trim() || null,
            String(input.brand ?? '').trim() || null,
            String(input.location ?? '').trim() || null,
            fiscal.ncm,
            fiscal.cest,
            fiscal.cfop,
            fiscal.taxCode,
            fiscalProfile?.id ?? null,
            createdAt,
            createdAt,
          );
        if (stockUnits > 0) {
          database
            .prepare(
              `INSERT INTO inventory_movements
            (id, organization_id, product_id, type, quantity_units, balance_after_units, reason,
             created_at)
            VALUES (?, ?, ?, 'OPENING', ?, ?, 'Estoque inicial', ?)`,
            )
            .run(randomUUID(), activeOrganizationId, id, stockUnits, stockUnits, createdAt);
        }
      });
    } catch (error) {
      if (String(error.message).includes('UNIQUE'))
        throw new Error('SKU ou código de barras já cadastrado.');
      throw error;
    }
    recordAudit(actor, 'PRODUCT_CREATED', 'PRODUCT', id, { sku, name });
    return getSnapshot();
  }

  function updateProduct(input, actor) {
    const product = database
      .prepare('SELECT * FROM products WHERE id = ? AND organization_id = ?')
      .get(input.productId, activeOrganizationId);
    if (!product) throw new Error('Produto não encontrado.');
    const itemTypes = new Set(['RESALE', 'RAW_MATERIAL', 'FINISHED_GOOD', 'CONSUMABLE', 'SERVICE']);
    const sku = String(input.sku ?? '').trim();
    const barcode = requiredProductBarcode(input.barcode);
    const name = String(input.name ?? '').trim();
    const unit = String(input.unit ?? 'UN')
      .trim()
      .toUpperCase();
    const itemType = String(input.itemType ?? 'RESALE').toUpperCase();
    if (!sku) throw new Error('Informe o código interno do produto.');
    if (name.length < 2) throw new Error('Informe o nome do produto.');
    if (!/^[A-Z0-9]{1,6}$/.test(unit)) throw new Error('Unidade de medida inválida.');
    if (!itemTypes.has(itemType)) throw new Error('Tipo do item inválido.');
    const tracksInventory =
      itemType !== 'SERVICE' &&
      (input.tracksInventory === true ||
        input.tracksInventory === 'on' ||
        input.tracksInventory === 'true');
    const priceCents = moneyToCents(input.price, 'Preço');
    const costCents = moneyToCents(input.cost ?? '0', 'Custo');
    const minimumStockUnits = tracksInventory
      ? nonNegativeQuantityToUnits(input.minimumStock ?? '0', 'Estoque mínimo')
      : 0;
    const fiscal = productFiscal(input, itemType !== 'SERVICE');
    const fiscalProfile = fiscalProfileForProduct(input.fiscalProfileId, itemType);
    try {
      database
        .prepare(
          `UPDATE products SET sku = ?, barcode = ?, name = ?, unit = ?, price_cents = ?,
           cost_cents = ?, min_stock_units = ?, item_type = ?, tracks_inventory = ?,
           category = ?, brand = ?, location = ?, ncm = ?, cest = ?, cfop = ?, tax_code = ?,
           fiscal_profile_id = ?,
           updated_at = ? WHERE id = ? AND organization_id = ?`,
        )
        .run(
          sku,
          barcode,
          name,
          unit,
          priceCents,
          costCents,
          minimumStockUnits,
          itemType,
          tracksInventory ? 1 : 0,
          String(input.category ?? '').trim() || null,
          String(input.brand ?? '').trim() || null,
          String(input.location ?? '').trim() || null,
          fiscal.ncm,
          fiscal.cest,
          fiscal.cfop,
          fiscal.taxCode,
          fiscalProfile?.id ?? null,
          nowIso(),
          product.id,
          activeOrganizationId,
        );
    } catch (error) {
      if (String(error.message).includes('UNIQUE'))
        throw new Error('SKU ou código de barras já cadastrado.');
      throw error;
    }
    recordAudit(actor, 'PRODUCT_UPDATED', 'PRODUCT', product.id, { sku, name });
    return getSnapshot();
  }

  function setProductActive(input, actor) {
    const product = database
      .prepare('SELECT name, sku FROM products WHERE id = ? AND organization_id = ?')
      .get(input.productId, activeOrganizationId);
    const result = database
      .prepare(
        'UPDATE products SET active = ?, updated_at = ? WHERE id = ? AND organization_id = ?',
      )
      .run(input.active ? 1 : 0, nowIso(), input.productId, activeOrganizationId);
    if (!result.changes) throw new Error('Produto não encontrado.');
    recordAudit(
      actor,
      input.active ? 'PRODUCT_ACTIVATED' : 'PRODUCT_DEACTIVATED',
      'PRODUCT',
      input.productId,
      {
        name: product?.name ?? '',
        sku: product?.sku ?? '',
      },
    );
    return getSnapshot();
  }

  function adjustStock(input, actor) {
    const delta = quantityToUnits(String(input.quantity ?? '').replace(/^-/, ''), 'Quantidade');
    const signedDelta = input.direction === 'REMOVE' ? -delta : delta;
    const product = database
      .prepare('SELECT * FROM products WHERE id = ? AND organization_id = ? AND active = 1')
      .get(input.productId, activeOrganizationId);
    if (!product) throw new Error('Produto não encontrado.');
    if (!product.tracks_inventory)
      throw new Error('Este item não possui controle de estoque habilitado.');
    const balance = product.stock_units + signedDelta;
    if (balance < 0) throw new Error('A saída informada é maior que o estoque disponível.');
    withTransaction(database, () => {
      database
        .prepare('UPDATE products SET stock_units = ?, updated_at = ? WHERE id = ?')
        .run(balance, nowIso(), product.id);
      database
        .prepare(
          `INSERT INTO inventory_movements
        (id, organization_id, product_id, type, quantity_units, balance_after_units, reason,
         created_at)
        VALUES (?, ?, ?, 'ADJUSTMENT', ?, ?, ?, ?)`,
        )
        .run(
          randomUUID(),
          activeOrganizationId,
          product.id,
          signedDelta,
          balance,
          String(input.reason ?? '').trim(),
          nowIso(),
        );
    });
    recordAudit(actor, 'STOCK_ADJUSTED', 'PRODUCT', product.id, {
      name: product.name,
      sku: product.sku,
      direction: signedDelta < 0 ? 'REMOVE' : 'ADD',
      quantity: formatQuantity(delta),
      balanceAfter: formatQuantity(balance),
      reason: String(input.reason ?? '').trim(),
    });
    return getSnapshot();
  }

  function applyInventoryCountBatch(input, actor) {
    const entries = input?.entries;
    if (!Array.isArray(entries) || !entries.length || entries.length > 1000)
      throw new Error('Informe de 1 a 1000 produtos na contagem.');
    const seen = new Set();
    const getProduct = database.prepare('SELECT * FROM products WHERE id = ? AND organization_id = ? AND active = 1');
    const changes = entries.map((entry) => {
      if (seen.has(entry.productId)) throw new Error('Produto duplicado na contagem.');
      seen.add(entry.productId);
      const product = getProduct.get(entry.productId, activeOrganizationId);
      if (!product || !product.tracks_inventory) throw new Error('Produto inválido para contagem.');
      const counted = nonNegativeQuantityToUnits(entry.counted, 'Quantidade contada');
      const expected = nonNegativeQuantityToUnits(entry.expected, 'Saldo esperado');
      if (product.stock_units !== expected) throw new Error(`Saldo de ${product.name} mudou. Refaça a contagem.`);
      return { product, counted, delta: counted - expected };
    });
    const batchId = randomUUID();
    withTransaction(database, () => {
      const update = database.prepare('UPDATE products SET stock_units = ?, updated_at = ? WHERE id = ?');
      const movement = database.prepare(`INSERT INTO inventory_movements
        (id, organization_id, product_id, type, quantity_units, balance_after_units, reason, created_at)
        VALUES (?, ?, ?, 'ADJUSTMENT', ?, ?, ?, ?)`);
      for (const { product, counted, delta } of changes) {
        if (!delta) continue;
        update.run(counted, nowIso(), product.id);
        movement.run(randomUUID(), activeOrganizationId, product.id, delta, counted, `Contagem de inventário ${batchId}`, nowIso());
      }
    });
    recordAudit(actor, 'INVENTORY_COUNT_APPLIED', 'INVENTORY', batchId, { products: changes.length, discrepancies: changes.filter((change) => change.delta).length });
    return getSnapshot();
  }

  function getCustomerHistory(input) {
    const customer = database.prepare('SELECT id FROM customers WHERE id = ? AND organization_id = ?').get(input?.customerId, activeOrganizationId);
    if (!customer) throw new Error('Cliente não encontrado.');
    return database.prepare(`SELECT s.id, s.sale_number, s.completed_at, s.total_cents, s.status,
      COALESCE((SELECT SUM(total_cents) FROM sale_returns WHERE sale_id = s.id), 0) AS returned_cents
      FROM sales s WHERE s.organization_id = ? AND s.customer_id = ?
      ORDER BY s.completed_at DESC, s.sale_number DESC`).all(activeOrganizationId, customer.id).map((sale) => ({
        number: sale.sale_number, completedAt: sale.completed_at, total: formatMoney(sale.total_cents),
        status: sale.status, returnedTotal: formatMoney(sale.returned_cents),
        items: database.prepare(`SELECT si.id, si.product_name, si.quantity_units,
          COALESCE((SELECT SUM(quantity_units) FROM sale_return_items WHERE sale_item_id = si.id), 0) AS returned_units
          FROM sale_items si WHERE si.sale_id = ?`).all(sale.id).map((item) => ({
            id: item.id, name: item.product_name,
            returnableQuantity: formatQuantity(item.quantity_units - item.returned_units),
          })),
      }));
  }

  function createCustomer(input) {
    const name = String(input.name ?? '').trim();
    const document = String(input.document ?? '').replace(/\D/g, '') || null;
    const state = String(input.state ?? '')
      .trim()
      .toUpperCase();
    const taxpayerIndicator = new Set(['TAXPAYER', 'EXEMPT', 'NON_TAXPAYER']).has(
      String(input.taxpayerIndicator ?? '').toUpperCase(),
    )
      ? String(input.taxpayerIndicator).toUpperCase()
      : 'NON_TAXPAYER';
    if (name.length < 2) throw new Error('Informe o nome do cliente.');
    if (document && ![11, 14].includes(document.length))
      throw new Error('CPF/CNPJ deve possuir 11 ou 14 dígitos.');
    if (state && !/^[A-Z]{2}$/.test(state)) throw new Error('UF deve possuir duas letras.');
    try {
      database
        .prepare(
          `INSERT INTO customers
          (id, organization_id, name, document, phone, email, state, taxpayer_indicator, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          randomUUID(),
          activeOrganizationId,
          name,
          document,
          String(input.phone ?? '').trim(),
          String(input.email ?? '').trim(),
          state || null,
          taxpayerIndicator,
          nowIso(),
        );
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) throw new Error('CPF/CNPJ já cadastrado.');
      throw error;
    }
    return getSnapshot();
  }

  function createSupplier(input, actor) {
    const organization = organizationForActor(actor);
    const legalName = String(input.legalName ?? '').trim();
    const cnpj = String(input.cnpj ?? '').replace(/\D/g, '');
    const state = String(input.state ?? '')
      .trim()
      .toUpperCase();
    if (legalName.length < 2) throw new Error('Informe a razão social do fornecedor.');
    if (cnpj.length !== 14) throw new Error('CNPJ do fornecedor deve possuir 14 dígitos.');
    if (state && !/^[A-Z]{2}$/.test(state)) throw new Error('UF deve possuir duas letras.');
    const id = randomUUID();
    const timestamp = nowIso();
    try {
      database
        .prepare(
          `INSERT INTO suppliers
          (id, organization_id, legal_name, trade_name, cnpj, state_registration,
           phone, email, street, number, district, city, state, zip_code, active,
           created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        )
        .run(
          id,
          organization.id,
          legalName,
          String(input.tradeName ?? '').trim() || null,
          cnpj,
          String(input.stateRegistration ?? '').trim() || null,
          String(input.phone ?? '').trim() || null,
          String(input.email ?? '').trim() || null,
          String(input.street ?? '').trim() || null,
          String(input.number ?? '').trim() || null,
          String(input.district ?? '').trim() || null,
          String(input.city ?? '').trim() || null,
          state || null,
          String(input.zipCode ?? '').replace(/\D/g, '') || null,
          timestamp,
          timestamp,
        );
    } catch (error) {
      if (String(error.message).includes('UNIQUE'))
        throw new Error('Este fornecedor já está cadastrado para a empresa.');
      throw error;
    }
    recordAudit(actor, 'SUPPLIER_CREATED', 'SUPPLIER', id, { legalName, cnpj });
    return getSnapshot();
  }

  function setSupplierActive(input, actor) {
    organizationForActor(actor);
    const supplier = database
      .prepare('SELECT * FROM suppliers WHERE id = ? AND organization_id = ?')
      .get(input.supplierId, activeOrganizationId);
    if (!supplier) throw new Error('Fornecedor não encontrado.');
    database
      .prepare('UPDATE suppliers SET active = ?, updated_at = ? WHERE id = ?')
      .run(input.active ? 1 : 0, nowIso(), supplier.id);
    recordAudit(
      actor,
      input.active ? 'SUPPLIER_ACTIVATED' : 'SUPPLIER_DEACTIVATED',
      'SUPPLIER',
      supplier.id,
      { legalName: supplier.legal_name, cnpj: supplier.cnpj },
    );
    return getSnapshot();
  }

  function registerPurchaseInvoice(input, actor) {
    const organization = organizationForActor(actor);
    const supplier = database
      .prepare('SELECT * FROM suppliers WHERE id = ? AND organization_id = ? AND active = 1')
      .get(input.supplierId, organization.id);
    if (!supplier) throw new Error('Selecione um fornecedor ativo desta empresa.');
    const invoiceNumber = String(input.number ?? '').trim();
    const series = String(input.series ?? '').trim();
    const accessKey = String(input.accessKey ?? '').replace(/\D/g, '') || null;
    const issueDate = String(input.issueDate ?? '').slice(0, 10);
    const entryDate = String(input.entryDate ?? '').slice(0, 10);
    const source = input.source === 'XML' ? 'XML' : 'MANUAL';
    if (!invoiceNumber) throw new Error('Informe o número da nota fiscal.');
    if (!series) throw new Error('Informe a série da nota fiscal.');
    if (accessKey && accessKey.length !== 44)
      throw new Error('A chave de acesso deve possuir 44 dígitos.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate))
      throw new Error('Informe uma data de emissão válida.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate))
      throw new Error('Informe uma data de entrada válida.');
    if (!Array.isArray(input.items) || input.items.length === 0)
      throw new Error('Adicione ao menos um item à nota fiscal.');
    const seenProducts = new Set();
    const items = input.items.map((item, index) => {
      const product = database
        .prepare('SELECT * FROM products WHERE id = ? AND organization_id = ? AND active = 1')
        .get(item.productId, organization.id);
      if (!product) throw new Error(`Associe um produto válido ao item ${index + 1}.`);
      if (!product.tracks_inventory)
        throw new Error(`${product.name} não possui controle de estoque habilitado.`);
      if (seenProducts.has(product.id))
        throw new Error(`${product.name} foi associado mais de uma vez na mesma nota.`);
      seenProducts.add(product.id);
      const quantityUnits = quantityToUnits(item.quantity, `Quantidade do item ${index + 1}`);
      const unitCostCents = moneyToCents(item.unitCost, `Custo do item ${index + 1}`);
      const totalCents = Math.round((quantityUnits * unitCostCents) / QUANTITY_SCALE);
      return {
        product,
        quantityUnits,
        unitCostCents,
        totalCents,
        supplierCode: String(item.supplierCode ?? '').trim(),
        description: String(item.description ?? product.name).trim() || product.name,
        ncm: String(item.ncm ?? '').replace(/\D/g, ''),
        cfop: String(item.cfop ?? '').replace(/\D/g, ''),
        unit: String(item.unit ?? product.unit)
          .trim()
          .toUpperCase(),
      };
    });
    const calculatedTotalCents = items.reduce((sum, item) => sum + item.totalCents, 0);
    const totalCents = String(input.total ?? '').trim()
      ? moneyToCents(input.total, 'Total da nota')
      : calculatedTotalCents;
    const invoiceId = randomUUID();
    const timestamp = nowIso();
    try {
      withTransaction(database, () => {
        database
          .prepare(
            `INSERT INTO purchase_invoices
            (id, organization_id, supplier_id, access_key, invoice_number, series,
             issue_date, entry_date, total_cents, source, xml_file_name, notes,
             created_by_user_id, created_at, posted_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            invoiceId,
            organization.id,
            supplier.id,
            accessKey,
            invoiceNumber,
            series,
            issueDate,
            entryDate,
            totalCents,
            source,
            String(input.xmlFileName ?? '').trim() || null,
            String(input.notes ?? '').trim() || null,
            actor.id,
            timestamp,
            timestamp,
          );
        for (const item of items) {
          const balance = item.product.stock_units + item.quantityUnits;
          const weightedCost =
            balance > 0
              ? Math.round(
                  (item.product.stock_units * item.product.cost_cents +
                    item.quantityUnits * item.unitCostCents) /
                    balance,
                )
              : item.unitCostCents;
          database
            .prepare(
              `INSERT INTO purchase_invoice_items
              (id, organization_id, purchase_invoice_id, product_id, supplier_code, description,
               ncm, cfop, unit, quantity_units, unit_cost_cents, total_cents)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              randomUUID(),
              organization.id,
              invoiceId,
              item.product.id,
              item.supplierCode || null,
              item.description,
              item.ncm || null,
              item.cfop || null,
              item.unit,
              item.quantityUnits,
              item.unitCostCents,
              item.totalCents,
            );
          database
            .prepare(
              'UPDATE products SET stock_units = ?, cost_cents = ?, updated_at = ? WHERE id = ?',
            )
            .run(balance, weightedCost, timestamp, item.product.id);
          database
            .prepare(
              `INSERT INTO inventory_movements
              (id, organization_id, product_id, purchase_invoice_id, type, quantity_units,
               balance_after_units, reason, created_at)
              VALUES (?, ?, ?, ?, 'ADJUSTMENT', ?, ?, ?, ?)`,
            )
            .run(
              randomUUID(),
              organization.id,
              item.product.id,
              invoiceId,
              item.quantityUnits,
              balance,
              `Entrada NF-e ${invoiceNumber}/${series}`,
              timestamp,
            );
        }
      });
    } catch (error) {
      if (String(error.message).includes('UNIQUE'))
        throw new Error(
          accessKey
            ? 'Esta chave de acesso já foi lançada para a empresa.'
            : 'Esta nota e série já foram lançadas para o fornecedor.',
        );
      throw error;
    }
    recordAudit(actor, 'PURCHASE_INVOICE_POSTED', 'PURCHASE_INVOICE', invoiceId, {
      number: invoiceNumber,
      series,
      supplier: supplier.legal_name,
      total: formatMoney(totalCents),
      itemCount: items.length,
      source,
    });
    return getSnapshot();
  }

  function registerCashMovement(input) {
    const session = getOpenCash.get();
    if (!session) throw new Error('Abra o caixa antes de registrar movimentos.');
    if (!['SUPPLY', 'WITHDRAWAL'].includes(input.type))
      throw new Error('Tipo de movimento inválido.');
    const amountCents = moneyToCents(input.amount, 'Valor');
    const reason = String(input.reason ?? '').trim();
    if (amountCents <= 0) throw new Error('O valor deve ser maior que zero.');
    if (reason.length < 3) throw new Error('Informe o motivo do movimento.');
    database
      .prepare(
        `INSERT INTO cash_movements
      (id, organization_id, cash_session_id, type, amount_cents, reason, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        randomUUID(),
        activeOrganizationId,
        session.id,
        input.type,
        amountCents,
        reason,
        nowIso(),
      );
    return getSnapshot();
  }

  function createPayable(input, actor) {
    organizationForActor(actor);
    const description = String(input.description ?? '').trim();
    const category = String(input.category ?? '')
      .trim()
      .toUpperCase();
    const dueDate = String(input.dueDate ?? '').slice(0, 10);
    const amountCents = moneyToCents(input.amount, 'Valor da conta');
    if (description.length < 3) throw new Error('Descreva a conta a pagar.');
    if (!category) throw new Error('Informe a categoria financeira.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) throw new Error('Informe um vencimento válido.');
    const supplier = input.supplierId
      ? database
          .prepare('SELECT id FROM suppliers WHERE id = ? AND organization_id = ? AND active = 1')
          .get(input.supplierId, activeOrganizationId)
      : null;
    if (input.supplierId && !supplier) throw new Error('Fornecedor não encontrado ou inativo.');
    const id = randomUUID();
    const timestamp = nowIso();
    database
      .prepare(
        `INSERT INTO payables
        (id, organization_id, supplier_id, description, category, document_number, due_date,
         amount_cents, paid_cents, status, notes, created_by_user_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'OPEN', ?, ?, ?, ?)`,
      )
      .run(
        id,
        activeOrganizationId,
        supplier?.id ?? null,
        description,
        category,
        String(input.documentNumber ?? '').trim() || null,
        dueDate,
        amountCents,
        String(input.notes ?? '').trim() || null,
        actor.id,
        timestamp,
        timestamp,
      );
    recordAudit(actor, 'PAYABLE_CREATED', 'PAYABLE', id, {
      description,
      category,
      amount: formatMoney(amountCents),
      dueDate,
    });
    return getSnapshot();
  }

  function settlePayable(input, actor) {
    organizationForActor(actor);
    const method = String(input.method ?? '').toUpperCase();
    if (!new Set(['CASH', 'PIX', 'DEBIT', 'CREDIT', 'BANK_TRANSFER']).has(method))
      throw new Error('Forma de pagamento inválida.');
    const amountCents = moneyToCents(input.amount, 'Valor pago');
    return withTransaction(database, () => {
      const payable = database
        .prepare(
          `SELECT * FROM payables WHERE id = ? AND organization_id = ?
          AND status IN ('OPEN', 'PARTIAL')`,
        )
        .get(input.payableId, activeOrganizationId);
      if (!payable) throw new Error('Conta não encontrada ou já encerrada.');
      const outstanding = payable.amount_cents - payable.paid_cents;
      if (amountCents > outstanding) throw new Error('O pagamento supera o saldo da conta.');
      const session = method === 'CASH' ? getOpenCash.get() : null;
      if (method === 'CASH' && !session)
        throw new Error('Abra o caixa antes de pagar uma conta em dinheiro.');
      const paidAt = nowIso();
      const paidCents = payable.paid_cents + amountCents;
      const status = paidCents === payable.amount_cents ? 'PAID' : 'PARTIAL';
      database
        .prepare(
          `INSERT INTO payable_payments
          (id, organization_id, payable_id, cash_session_id, method, amount_cents,
           operator_name, notes, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          randomUUID(),
          activeOrganizationId,
          payable.id,
          session?.id ?? null,
          method,
          amountCents,
          actor.name,
          String(input.notes ?? '').trim() || null,
          paidAt,
        );
      database
        .prepare('UPDATE payables SET paid_cents = ?, status = ?, updated_at = ? WHERE id = ?')
        .run(paidCents, status, paidAt, payable.id);
      if (method === 'CASH')
        database
          .prepare(
            `INSERT INTO cash_movements
            (id, organization_id, cash_session_id, type, amount_cents, reason, payable_id, created_at)
            VALUES (?, ?, ?, 'WITHDRAWAL', ?, ?, ?, ?)`,
          )
          .run(
            randomUUID(),
            activeOrganizationId,
            session.id,
            amountCents,
            `Pagamento: ${payable.description}`,
            payable.id,
            paidAt,
          );
      recordAudit(actor, 'PAYABLE_SETTLED', 'PAYABLE', payable.id, {
        amount: formatMoney(amountCents),
        method,
        status,
      });
      return getSnapshot();
    });
  }

  function cancelPayable(input, actor) {
    organizationForActor(actor);
    const reason = String(input.reason ?? '').trim();
    if (reason.length < 5) throw new Error('Informe o motivo do cancelamento.');
    const payable = database
      .prepare(`SELECT * FROM payables WHERE id = ? AND organization_id = ? AND status = 'OPEN'`)
      .get(input.payableId, activeOrganizationId);
    if (!payable) throw new Error('Somente contas abertas e sem pagamentos podem ser canceladas.');
    database
      .prepare("UPDATE payables SET status = 'CANCELLED', notes = ?, updated_at = ? WHERE id = ?")
      .run(`Cancelada: ${reason}`, nowIso(), payable.id);
    recordAudit(actor, 'PAYABLE_CANCELLED', 'PAYABLE', payable.id, { reason });
    return getSnapshot();
  }

  function getCustomerPrivacyData(customerId, actor) {
    organizationForActor(actor);
    const customer = database
      .prepare('SELECT * FROM customers WHERE id = ? AND organization_id = ?')
      .get(customerId, activeOrganizationId);
    if (!customer) throw new Error('Cliente não encontrado.');
    const sales = database
      .prepare(
        `SELECT sale_number, total_cents, status, completed_at FROM sales
        WHERE customer_id = ? AND organization_id = ? ORDER BY completed_at`,
      )
      .all(customerId, activeOrganizationId)
      .map((sale) => ({
        number: sale.sale_number,
        total: formatMoney(sale.total_cents),
        status: sale.status,
        completedAt: sale.completed_at,
      }));
    return {
      generatedAt: nowIso(),
      customer: {
        name: customer.name,
        document: customer.document ?? '',
        phone: customer.phone ?? '',
        email: customer.email ?? '',
        state: customer.state ?? '',
        taxpayerIndicator: customer.taxpayer_indicator,
        createdAt: customer.created_at,
        anonymizedAt: customer.anonymized_at ?? '',
      },
      sales,
    };
  }

  function anonymizeCustomer(input, actor) {
    organizationForActor(actor);
    const reason = String(input.reason ?? '').trim();
    if (reason.length < 5) throw new Error('Informe a justificativa da anonimização.');
    const customer = database
      .prepare('SELECT * FROM customers WHERE id = ? AND organization_id = ?')
      .get(input.customerId, activeOrganizationId);
    if (!customer || customer.anonymized_at)
      throw new Error('Cliente não encontrado ou já anonimizado.');
    const openReceivables = database
      .prepare(
        `SELECT COUNT(*) AS total FROM receivables WHERE customer_id = ?
        AND status IN ('OPEN', 'PARTIAL')`,
      )
      .get(customer.id).total;
    if (openReceivables)
      throw new Error('Quite ou cancele as contas a receber antes de anonimizar o cliente.');
    const timestamp = nowIso();
    database
      .prepare(
        `UPDATE customers SET name = ?, document = NULL, phone = NULL, email = NULL,
        state = NULL, anonymized_at = ? WHERE id = ?`,
      )
      .run(`Cliente anonimizado ${customer.id.slice(-6)}`, timestamp, customer.id);
    recordAudit(actor, 'CUSTOMER_ANONYMIZED', 'CUSTOMER', customer.id, { reason });
    return getSnapshot();
  }

  function updateProductFiscal(input, actor) {
    const product = database
      .prepare('SELECT item_type, name, sku FROM products WHERE id = ? AND organization_id = ?')
      .get(input.productId, activeOrganizationId);
    if (!product) throw new Error('Produto não encontrado.');
    const fiscal = productFiscal(input, product.item_type !== 'SERVICE');
    const fiscalProfile = fiscalProfileForProduct(input.fiscalProfileId, product.item_type);
    const result = database
      .prepare(
        `UPDATE products SET ncm = ?, cest = ?, cfop = ?, tax_code = ?, fiscal_profile_id = ?,
        updated_at = ? WHERE id = ? AND organization_id = ?`,
      )
      .run(
        fiscal.ncm,
        fiscal.cest,
        fiscal.cfop,
        fiscal.taxCode,
        fiscalProfile?.id ?? null,
        nowIso(),
        input.productId,
        activeOrganizationId,
      );
    if (!result.changes) throw new Error('Produto não encontrado.');
    recordAudit(actor, 'PRODUCT_FISCAL_UPDATED', 'PRODUCT', input.productId, {
      name: product.name,
      sku: product.sku,
      ncm: fiscal.ncm ?? '',
      cest: fiscal.cest ?? '',
      cfop: fiscal.cfop ?? '',
      taxCode: fiscal.taxCode ?? '',
      fiscalProfileId: fiscalProfile?.id ?? '',
    });
    return getSnapshot();
  }

  function registerSaleReturn(input) {
    const session = getOpenCash.get();
    if (!session) throw new Error('Abra o caixa antes de registrar uma devolução.');
    const reason = String(input.reason ?? '').trim();
    if (reason.length < 5) throw new Error('O motivo deve possuir ao menos 5 caracteres.');
    const refundMethod = String(input.refundMethod ?? '').toUpperCase();
    if (!new Set(['CASH', 'PIX', 'DEBIT', 'CREDIT']).has(refundMethod))
      throw new Error('Forma de restituição inválida.');
    const refundReference = String(input.refundReference ?? '').trim();
    if (refundMethod !== 'CASH' && refundReference.length < 5)
      throw new Error('Informe a referência do estorno realizado fora do PDV.');
    if (refundReference.length > 100) throw new Error('Referência do estorno muito longa.');
    if (!Array.isArray(input.items) || input.items.length === 0)
      throw new Error('Selecione ao menos um item para devolver.');
    return withTransaction(database, () => {
      const sale = database
        .prepare(
          "SELECT * FROM sales WHERE sale_number = ? AND organization_id = ? AND status = 'COMPLETED'",
        )
        .get(input.saleNumber, activeOrganizationId);
      if (!sale) throw new Error('Venda não encontrada ou cancelada.');
      const storeCreditCount = database
        .prepare(
          "SELECT COUNT(*) AS total FROM payments WHERE sale_id = ? AND method = 'STORE_CREDIT'",
        )
        .get(sale.id).total;
      if (storeCreditCount > 0)
        throw new Error(
          'Devoluções de venda em crediário exigem conciliação manual do financeiro.',
        );
      const saleItems = database
        .prepare('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY rowid')
        .all(sale.id);
      const itemsTotalCents = saleItems.reduce((sum, item) => sum + item.total_cents, 0);
      let allocatedCents = 0;
      const saleItemMap = new Map(
        saleItems.map((item, index) => {
          const effectiveTotalCents =
            index === saleItems.length - 1
              ? sale.total_cents - allocatedCents
              : itemsTotalCents > 0
                ? Math.floor((sale.total_cents * item.total_cents) / itemsTotalCents)
                : 0;
          allocatedCents += effectiveTotalCents;
          const returned = database
            .prepare(
              `SELECT COALESCE(SUM(quantity_units), 0) AS quantity_units,
                COALESCE(SUM(refund_cents), 0) AS refund_cents
              FROM sale_return_items WHERE sale_item_id = ?`,
            )
            .get(item.id);
          return [item.id, { ...item, effectiveTotalCents, returned }];
        }),
      );
      const selectedIds = new Set();
      const returnedItems = input.items.map((requested) => {
        if (selectedIds.has(requested.saleItemId)) throw new Error('Item de devolução duplicado.');
        selectedIds.add(requested.saleItemId);
        const item = saleItemMap.get(requested.saleItemId);
        if (!item) throw new Error('Item não pertence à venda informada.');
        const quantityUnits = quantityToUnits(requested.quantity, 'Quantidade devolvida');
        const remainingUnits = item.quantity_units - item.returned.quantity_units;
        if (quantityUnits > remainingUnits)
          throw new Error(`Quantidade devolvida maior que o saldo de ${item.product_name}.`);
        const remainingRefundCents = item.effectiveTotalCents - item.returned.refund_cents;
        const refundCents =
          quantityUnits === remainingUnits
            ? remainingRefundCents
            : Math.min(
                remainingRefundCents,
                Math.round((item.effectiveTotalCents * quantityUnits) / item.quantity_units),
              );
        return { item, quantityUnits, refundCents };
      });
      const totalCents = returnedItems.reduce((sum, item) => sum + item.refundCents, 0);
      const returnNumber = database
        .prepare(
          'SELECT COALESCE(MAX(return_number), 0) + 1 AS next FROM sale_returns WHERE organization_id = ?',
        )
        .get(activeOrganizationId).next;
      const returnId = randomUUID();
      const createdAt = nowIso();
      database
        .prepare(
          `INSERT INTO sale_returns
          (id, organization_id, return_number, sale_id, cash_session_id, refund_method,
           total_cents, reason, operator_name, created_at, refund_reference)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          returnId,
          activeOrganizationId,
          returnNumber,
          sale.id,
          session.id,
          refundMethod,
          totalCents,
          reason,
          String(input.operatorName ?? '').trim(),
          createdAt,
          refundReference,
        );
      const insertReturnItem = database.prepare(
        `INSERT INTO sale_return_items
        (id, organization_id, return_id, sale_item_id, product_id, quantity_units, refund_cents)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const returned of returnedItems) {
        insertReturnItem.run(
          randomUUID(),
          activeOrganizationId,
          returnId,
          returned.item.id,
          returned.item.product_id,
          returned.quantityUnits,
          returned.refundCents,
        );
        if (returned.item.tracks_inventory) {
          const product = database
            .prepare('SELECT stock_units FROM products WHERE id = ? AND organization_id = ?')
            .get(returned.item.product_id, activeOrganizationId);
          const balance = product.stock_units + returned.quantityUnits;
          database
            .prepare('UPDATE products SET stock_units = ?, updated_at = ? WHERE id = ?')
            .run(balance, createdAt, returned.item.product_id);
          database
            .prepare(
              `INSERT INTO inventory_movements
              (id, organization_id, product_id, sale_id, type, quantity_units,
               balance_after_units, reason, created_at)
              VALUES (?, ?, ?, ?, 'ADJUSTMENT', ?, ?, ?, ?)`,
            )
            .run(
              randomUUID(),
              activeOrganizationId,
              returned.item.product_id,
              sale.id,
              returned.quantityUnits,
              balance,
              `Devolução da venda #${sale.sale_number}`,
              createdAt,
            );
        }
      }
      if (sale.customer_id) {
        const ledger = database.prepare(`SELECT kind, COALESCE(SUM(amount_cents),0) AS cents
          FROM loyalty_ledger WHERE sale_id = ? GROUP BY kind`).all(sale.id);
        const earned = ledger.find((row) => row.kind === 'EARN')?.cents ?? 0;
        const redeemed = -(ledger.find((row) => row.kind === 'REDEEM')?.cents ?? 0);
        const previouslyRefunded = database.prepare(`SELECT COALESCE(SUM(total_cents),0) AS cents
          FROM sale_returns WHERE sale_id = ? AND id <> ?`).get(sale.id, returnId).cents;
        const priorEarnReversal = database.prepare(`SELECT COALESCE(SUM(amount_cents),0) AS cents FROM loyalty_ledger
          WHERE sale_id = ? AND kind = 'RETURN_EARN'`).get(sale.id).cents;
        const priorRedeemRestore = database.prepare(`SELECT COALESCE(SUM(amount_cents),0) AS cents FROM loyalty_ledger
          WHERE sale_id = ? AND kind = 'RETURN_REDEEM'`).get(sale.id).cents;
        const returnedShare = sale.total_cents > 0
          ? Math.min(sale.total_cents, previouslyRefunded + totalCents) / sale.total_cents : 0;
        const targetEarnReversal = Math.round(earned * returnedShare);
        const targetRedeemRestore = Math.round(redeemed * returnedShare);
        for (const [kind, amount] of [
          ['RETURN_EARN', -targetEarnReversal - priorEarnReversal],
          ['RETURN_REDEEM', targetRedeemRestore - priorRedeemRestore],
        ]) if (amount) database.prepare(`INSERT INTO loyalty_ledger
          (id,organization_id,customer_id,sale_id,return_id,amount_cents,kind,created_at)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), activeOrganizationId, sale.customer_id,
            sale.id, returnId, amount, kind, createdAt);
      }
      database.prepare(`INSERT INTO sync_outbox
        (id, organization_id, operation_id, event_type, payload_json, created_at)
        VALUES (?, ?, ?, 'SALE_RETURNED', ?, ?)`)
        .run(randomUUID(), activeOrganizationId, returnId,
          JSON.stringify({ returnId, saleId: sale.id, saleNumber: sale.sale_number,
            returnNumber, totalCents, refundMethod, items: returnedItems.map((item) => ({
              saleItemId: item.item.id, productId: item.item.product_id,
              quantityUnits: item.quantityUnits, refundCents: item.refundCents,
            })) }), createdAt);
      return {
        snapshot: getSnapshot(),
        saleReturn: { number: returnNumber, total: formatMoney(totalCents) },
      };
    });
  }

  function cancelSale(input) {
    const session = getOpenCash.get();
    if (!session) throw new Error('Abra o caixa antes de cancelar uma venda.');
    const reason = String(input.reason ?? '').trim();
    if (reason.length < 5) throw new Error('O motivo deve possuir ao menos 5 caracteres.');
    const refundMethod = String(input.refundMethod ?? 'CASH').toUpperCase();
    if (!new Set(['CASH', 'PIX', 'DEBIT', 'CREDIT']).has(refundMethod))
      throw new Error('Forma de restituição inválida.');
    const refundReference = String(input.refundReference ?? '').trim();
    if (refundReference.length > 100) throw new Error('Referência do estorno muito longa.');
    return withTransaction(database, () => {
      const sale = database
        .prepare(
          "SELECT * FROM sales WHERE sale_number = ? AND organization_id = ? AND status = 'COMPLETED'",
        )
        .get(input.saleNumber, activeOrganizationId);
      if (!sale) throw new Error('Venda não encontrada ou já cancelada.');
      const returnCount = database
        .prepare('SELECT COUNT(*) AS total FROM sale_returns WHERE sale_id = ?')
        .get(sale.id).total;
      if (returnCount > 0)
        throw new Error('Venda com devolução registrada não pode ser cancelada integralmente.');
      const receiptCount = database
        .prepare(
          `SELECT COUNT(*) AS total FROM receivable_receipts rr
          JOIN receivables r ON r.id = rr.receivable_id WHERE r.sale_id = ?`,
        )
        .get(sale.id).total;
      if (receiptCount > 0)
        throw new Error('Venda com parcela já recebida não pode ser cancelada sem conciliação.');
      const paidNow = database.prepare(`SELECT COALESCE(SUM(CASE WHEN method <> 'STORE_CREDIT'
        THEN amount_cents ELSE 0 END), 0) AS cents FROM payments WHERE sale_id = ?`)
        .get(sale.id).cents;
      const refundCents = Math.max(0, paidNow - sale.change_cents);
      if (refundCents > 0 && refundMethod !== 'CASH' && refundReference.length < 5)
        throw new Error('Informe a referência do estorno realizado fora do PDV.');
      const cancelledAt = nowIso();
      database.prepare(`INSERT INTO sale_cancellations
        (sale_id, organization_id, cash_session_id, refund_method, refund_cents,
         refund_reference, operator_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(sale.id, activeOrganizationId, session.id, refundMethod, refundCents,
          refundReference, String(input.operatorName ?? '').trim(), cancelledAt);
      const items = database
        .prepare(
          'SELECT product_id, quantity_units, tracks_inventory FROM sale_items WHERE sale_id = ?',
        )
        .all(sale.id);
      for (const item of items) {
        if (!item.tracks_inventory) continue;
        const product = database
          .prepare('SELECT stock_units FROM products WHERE id = ? AND organization_id = ?')
          .get(item.product_id, activeOrganizationId);
        const balance = product.stock_units + item.quantity_units;
        database
          .prepare('UPDATE products SET stock_units = ?, updated_at = ? WHERE id = ?')
          .run(balance, nowIso(), item.product_id);
        database
          .prepare(
            `INSERT INTO inventory_movements
          (id, organization_id, product_id, sale_id, type, quantity_units,
           balance_after_units, reason, created_at)
          VALUES (?, ?, ?, ?, 'ADJUSTMENT', ?, ?, 'Estorno da venda', ?)`,
          )
          .run(
            randomUUID(),
            activeOrganizationId,
            item.product_id,
            sale.id,
            item.quantity_units,
            balance,
            nowIso(),
          );
      }
      database
        .prepare(
          "UPDATE sales SET status = 'CANCELLED', cancelled_at = ?, cancellation_reason = ? WHERE id = ?",
        )
        .run(cancelledAt, reason, sale.id);
      database
        .prepare("UPDATE receivables SET status = 'CANCELLED', updated_at = ? WHERE sale_id = ?")
        .run(nowIso(), sale.id);
      database
        .prepare(
          `UPDATE fiscal_documents SET status = 'CANCELLED_LOCAL', updated_at = ?
          WHERE sale_id = ? AND status IN ('PENDING_CONFIGURATION', 'READY_FOR_INTEGRATION')`,
        )
        .run(nowIso(), sale.id);
      if (sale.customer_id) {
        const ledgerTotal = database.prepare(`SELECT COALESCE(SUM(amount_cents),0) AS cents
          FROM loyalty_ledger WHERE sale_id = ?`).get(sale.id).cents;
        if (ledgerTotal) database.prepare(`INSERT INTO loyalty_ledger
          (id,organization_id,customer_id,sale_id,return_id,amount_cents,kind,created_at)
          VALUES (?,?,?,?,?,?,?,?)`).run(randomUUID(), activeOrganizationId, sale.customer_id,
            sale.id, null, -ledgerTotal, 'CANCEL', nowIso());
      }
      database.prepare(`INSERT INTO sync_outbox
        (id, organization_id, operation_id, event_type, payload_json, created_at)
        VALUES (?, ?, ?, 'SALE_CANCELLED', ?, ?)`)
        .run(randomUUID(), activeOrganizationId, sale.id,
          JSON.stringify({ saleId: sale.id, saleNumber: sale.sale_number,
            refundCents, refundMethod, cancelledAt }), cancelledAt);
      return getSnapshot();
    });
  }

  function createFiscalDraft({ saleId, saleNumber, totalCents, items, payments, createdAt }) {
    const company = database.prepare('SELECT * FROM company_settings WHERE id = 1').get();
    const validation = [];
    const requiredCompanyFields = [
      ['legal_name', 'Razão social da empresa'],
      ['cnpj', 'CNPJ da empresa'],
      ['state_registration', 'Inscrição estadual'],
      ['state', 'UF da empresa'],
      ['tax_regime', 'Regime tributário da empresa'],
    ];
    for (const [field, label] of requiredCompanyFields)
      if (!String(company[field] ?? '').trim()) validation.push(`${label} não informado.`);
    if (String(company.cnpj ?? '').replace(/\D/g, '').length !== 14)
      validation.push('CNPJ da empresa deve possuir 14 dígitos.');
    if (items.some((item) => !item.fiscalComplete))
      validation.push('Existem produtos com cadastro fiscal incompleto.');
    const documentNumber = Number(company.next_nfce_number || 1);
    const series = Number(company.nfce_series || 1);
    const status = validation.length ? 'PENDING_CONFIGURATION' : 'READY_FOR_INTEGRATION';
    const itemXml = items
      .map(
        (item, index) => `<item n="${index + 1}">
  <sku>${xmlEscape(item.product.sku)}</sku><barcode>${xmlEscape(item.product.barcode)}</barcode>
  <description>${xmlEscape(item.product.name)}</description><ncm>${xmlEscape(item.product.ncm)}</ncm>
  <cfop>${xmlEscape(item.product.cfop || item.product.cfop_internal)}</cfop>
  <quantity>${formatQuantity(item.quantityUnits)}</quantity><unit>${xmlEscape(item.product.unit)}</unit>
  <unitValue>${formatMoney(item.product.price_cents)}</unitValue><total>${formatMoney(item.totalCents)}</total>
  <legacyTax><icms code="${xmlEscape(item.product.icms_code)}" rate="${formatRate(item.product.icms_rate_basis || 0)}">${formatMoney(item.icmsAmountCents)}</icms><pis code="${xmlEscape(item.product.pis_code)}">${formatMoney(item.pisAmountCents)}</pis><cofins code="${xmlEscape(item.product.cofins_code)}">${formatMoney(item.cofinsAmountCents)}</cofins><ipi code="${xmlEscape(item.product.ipi_code)}">${formatMoney(item.ipiAmountCents)}</ipi></legacyTax>
  <taxReform enabled="${item.product.reform_enabled ? 'true' : 'false'}" cst="${xmlEscape(item.product.rtc_cst)}" classification="${xmlEscape(item.product.tax_classification)}"><ibsState>${formatMoney(item.ibsStateAmountCents)}</ibsState><ibsMunicipal>${formatMoney(item.ibsMunicipalAmountCents)}</ibsMunicipal><cbs>${formatMoney(item.cbsAmountCents)}</cbs><selectiveTax>${formatMoney(item.selectiveTaxAmountCents)}</selectiveTax></taxReform>
</item>`,
      )
      .join('');
    const paymentXml = payments
      .map(
        (payment) =>
          `<payment method="${xmlEscape(payment.method)}">${formatMoney(payment.amountCents)}</payment>`,
      )
      .join('');
    const payloadXml = `<?xml version="1.0" encoding="UTF-8"?>
<fiscalDraft xmlns="urn:pdv-platform:fiscal-draft:v1" schemaVersion="LOCAL-1.0">
<notice>Rascunho local não assinado e não autorizado pela SEFAZ</notice>
<document model="65" series="${series}" number="${documentNumber}" environment="${xmlEscape(company.environment)}" />
<issuer><cnpj>${xmlEscape(String(company.cnpj ?? '').replace(/\D/g, ''))}</cnpj><legalName>${xmlEscape(company.legal_name)}</legalName><state>${xmlEscape(company.state)}</state></issuer>
<sale internalNumber="${saleNumber}" createdAt="${xmlEscape(createdAt)}">${itemXml}<payments>${paymentXml}</payments><total>${formatMoney(totalCents)}</total></sale>
</fiscalDraft>`;
    database
      .prepare(
        `INSERT INTO fiscal_documents
        (id, organization_id, sale_id, model, series, document_number, environment,
         status, schema_version, validation_json, payload_xml, created_at, updated_at)
        VALUES (?, ?, ?, '65', ?, ?, ?, ?, 'LOCAL-1.0', ?, ?, ?, ?)`,
      )
      .run(
        randomUUID(),
        activeOrganizationId,
        saleId,
        series,
        documentNumber,
        company.environment || 'HOMOLOGATION',
        status,
        JSON.stringify(validation),
        payloadXml,
        createdAt,
        createdAt,
      );
    database
      .prepare('UPDATE company_settings SET next_nfce_number = ?, updated_at = ? WHERE id = 1')
      .run(documentNumber + 1, createdAt);
  }

  function fiscalCompanyValidation(company) {
    const validation = [];
    const requiredCompanyFields = [
      ['legal_name', 'Razão social da empresa'],
      ['cnpj', 'CNPJ da empresa'],
      ['state_registration', 'Inscrição estadual'],
      ['state', 'UF da empresa'],
      ['tax_regime', 'Regime tributário da empresa'],
    ];
    for (const [field, label] of requiredCompanyFields)
      if (!String(company[field] ?? '').trim()) validation.push(`${label} não informado.`);
    if (String(company.cnpj ?? '').replace(/\D/g, '').length !== 14)
      validation.push('CNPJ da empresa deve possuir 14 dígitos.');
    return validation;
  }

  function revalidateFiscalQueue(actor) {
    return withTransaction(database, () => {
      const company = database.prepare('SELECT * FROM company_settings WHERE id = 1').get();
      const documents = database
        .prepare(
          `SELECT fd.*, s.sale_number
          FROM fiscal_documents fd JOIN sales s ON s.id = fd.sale_id
          WHERE fd.organization_id = ?
            AND fd.status IN ('PENDING_CONFIGURATION', 'READY_FOR_INTEGRATION')`,
        )
        .all(activeOrganizationId);
      let ready = 0;
      let pending = 0;
      const updatedAt = nowIso();
      for (const document of documents) {
        const validation = fiscalCompanyValidation(company);
        const incompleteItems = database
          .prepare(
            'SELECT COUNT(*) AS total FROM sale_items WHERE sale_id = ? AND fiscal_complete = 0',
          )
          .get(document.sale_id).total;
        if (incompleteItems)
          validation.push(
            `${incompleteItems} item(ns) da venda possuem snapshot fiscal incompleto.`,
          );
        const status = validation.length ? 'PENDING_CONFIGURATION' : 'READY_FOR_INTEGRATION';
        if (status === 'READY_FOR_INTEGRATION') ready += 1;
        else pending += 1;
        const issuerXml = `<issuer><cnpj>${xmlEscape(String(company.cnpj ?? '').replace(/\D/g, ''))}</cnpj><legalName>${xmlEscape(company.legal_name)}</legalName><state>${xmlEscape(company.state)}</state></issuer>`;
        const payloadXml = String(document.payload_xml ?? '')
          .replace(/environment="[^"]*"/, `environment="${xmlEscape(company.environment)}"`)
          .replace(/<issuer>[\s\S]*?<\/issuer>/, issuerXml);
        database
          .prepare(
            `UPDATE fiscal_documents
            SET environment = ?, status = ?, validation_json = ?, payload_xml = ?, updated_at = ?
            WHERE id = ? AND organization_id = ?`,
          )
          .run(
            company.environment || 'HOMOLOGATION',
            status,
            JSON.stringify(validation),
            payloadXml,
            updatedAt,
            document.id,
            activeOrganizationId,
          );
      }
      recordAudit(actor, 'FISCAL_QUEUE_REVALIDATED', 'FISCAL_QUEUE', activeOrganizationId, {
        total: documents.length,
        ready,
        pending,
      });
      return { snapshot: getSnapshot(), summary: { total: documents.length, ready, pending } };
    });
  }

  function finalizeSale(input) {
    const operationId = String(input.operationId ?? '').trim();
    if (operationId && !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(operationId))
      throw new Error('Identificador da operação inválido.');
    const operationHash = operationId
      ? createHash('sha256').update(JSON.stringify({ ...input, operationId: undefined })).digest('hex')
      : null;
    if (operationId) {
      const previous = database.prepare(`SELECT sale_number, total_cents, change_cents, operation_hash
        FROM sales WHERE organization_id = ? AND operation_id = ?`).get(activeOrganizationId, operationId);
      if (previous) {
        if (previous.operation_hash !== operationHash)
          throw new Error('Identificador de venda já utilizado com dados diferentes.');
        return { snapshot: getSnapshot(), receipt: {
          number: previous.sale_number, total: formatMoney(previous.total_cents),
          change: formatMoney(previous.change_cents),
        } };
      }
    }
    const session = getOpenCash.get();
    if (!session) throw new Error('Abra o caixa antes de finalizar uma venda.');
    if (!Array.isArray(input.items) || input.items.length === 0)
      throw new Error('Adicione ao menos um item.');
    if (!Array.isArray(input.payments) || input.payments.length === 0)
      throw new Error('Informe o pagamento.');

    return withTransaction(database, () => {
      const quotationId = String(input.quotationId ?? '').trim();
      if (quotationId) {
        const quotation = database.prepare(`SELECT status, valid_until, customer_id,
          discount_cents, total_cents FROM quotations
          WHERE id = ? AND organization_id = ?`).get(quotationId, activeOrganizationId);
        if (!quotation || quotation.status !== 'PENDING')
          throw new Error('Orçamento não está mais pendente.');
        if (quotation.valid_until < nowIso().slice(0, 10))
          throw new Error('Orçamento vencido. Crie um novo antes de vender.');
        if ((quotation.customer_id ?? '') !== (input.customerId ?? '') ||
            quotation.discount_cents !== moneyToCents(input.saleDiscount ?? '0') ||
            moneyToCents(input.redeemCashback ?? '0') !== 0)
          throw new Error('Os dados do orçamento mudaram. Crie um novo orçamento.');
        const quoteItems = database.prepare(`SELECT product_id, quantity_units, discount_cents
          FROM quotation_items WHERE quotation_id = ? ORDER BY rowid`).all(quotationId);
        if (quoteItems.length !== input.items.length || quoteItems.some((item, index) =>
          item.product_id !== input.items[index].productId ||
          item.quantity_units !== quantityToUnits(input.items[index].quantity) ||
          item.discount_cents !== moneyToCents(input.items[index].discount ?? '0')))
          throw new Error('Os itens do orçamento mudaram. Crie um novo orçamento.');
      }
      const customer = input.customerId
        ? database
            .prepare('SELECT * FROM customers WHERE id = ? AND organization_id = ?')
            .get(input.customerId, activeOrganizationId)
        : null;
      const issuerState = String(
        database.prepare('SELECT state FROM company_settings WHERE id = 1').get()?.state ?? '',
      ).toUpperCase();
      const destinationState = String(customer?.state ?? '').toUpperCase();
      const interstate = Boolean(
        issuerState && destinationState && issuerState !== destinationState,
      );
      const promotions = activePromotions();
      const normalizedItems = input.items.map((item) => {
        const storedProduct = database
          .prepare(
            `SELECT p.*, fp.name AS fiscal_profile_name, fp.tax_regime,
              fp.merchandise_origin, fp.cfop_internal, fp.cfop_interstate,
              fp.icms_code, fp.icms_rate_basis, fp.pis_code, fp.pis_rate_basis,
              fp.cofins_code, fp.cofins_rate_basis, fp.ipi_code, fp.ipi_rate_basis,
              fp.icms_base_reduction_basis, fp.icms_st_rate_basis, fp.fcp_rate_basis,
              fp.difal_rate_basis, fp.reform_enabled, fp.rtc_cst,
              fp.tax_classification, fp.ibs_state_rate_basis,
              fp.ibs_municipal_rate_basis, fp.cbs_rate_basis,
              fp.selective_tax_rate_basis,
              fp.active AS fiscal_profile_active
            FROM products p LEFT JOIN fiscal_profiles fp ON fp.id = p.fiscal_profile_id
            WHERE p.id = ? AND p.organization_id = ? AND p.active = 1`,
          )
          .get(item.productId, activeOrganizationId);
        const product = storedProduct
          ? {
              ...storedProduct,
              cfop:
                (interstate ? storedProduct.cfop_interstate : storedProduct.cfop_internal) ||
                storedProduct.cfop,
            }
          : null;
        if (!product) throw new Error('Um produto da venda não está mais disponível.');
        const quantityUnits = quantityToUnits(item.quantity);
        if (product.tracks_inventory && product.stock_units < quantityUnits)
          throw new Error(`Estoque insuficiente para ${product.name}.`);
        const grossCents = Math.round((product.price_cents * quantityUnits) / QUANTITY_SCALE);
        const manualDiscountCents = moneyToCents(item.discount ?? '0', 'Desconto do item');
        const promotion = promotionFor(product, promotions);
        const promotionDiscountCents = promotion ? Math.round(grossCents * promotion.rate_basis / 10_000) : 0;
        const discountCents = manualDiscountCents + promotionDiscountCents;
        if (discountCents > grossCents)
          throw new Error(`Os descontos superam o valor de ${product.name}.`);
        return {
          product,
          quantityUnits,
          grossCents,
          discountCents,
          promotionId: promotion?.id ?? null,
          promotionDiscountCents,
          totalCents: grossCents - discountCents,
        };
      });
      const itemsTotal = normalizedItems.reduce((sum, item) => sum + item.totalCents, 0);
      const saleDiscountCents = moneyToCents(input.saleDiscount ?? '0', 'Desconto da venda');
      if (saleDiscountCents > itemsTotal) throw new Error('Desconto maior que o total da venda.');
      const redeemedCents = moneyToCents(input.redeemCashback ?? '0', 'Resgate de cashback');
      if (redeemedCents > 0 && !customer) throw new Error('Selecione um cliente para resgatar cashback.');
      if (redeemedCents > itemsTotal - saleDiscountCents ||
          (customer && redeemedCents > Math.max(0, loyaltyBalance(customer.id))))
        throw new Error('Resgate de cashback excede o saldo disponível ou o valor da venda.');
      const totalCents = itemsTotal - saleDiscountCents - redeemedCents;
      if (quotationId) {
        const quotedTotal = database.prepare('SELECT total_cents FROM quotations WHERE id = ?')
          .get(quotationId).total_cents;
        if (totalCents !== quotedTotal)
          throw new Error('O valor do orçamento mudou. Crie um novo orçamento.');
      }
      let allocatedSaleDiscount = 0;
      const persistedItems = normalizedItems.map((item, index) => {
        const saleDiscountShare =
          index === normalizedItems.length - 1
            ? saleDiscountCents + redeemedCents - allocatedSaleDiscount
            : itemsTotal > 0
              ? Math.floor(((saleDiscountCents + redeemedCents) * item.totalCents) / itemsTotal)
              : 0;
        allocatedSaleDiscount += saleDiscountShare;
        const fiscalBaseCents = Math.max(0, item.totalCents - saleDiscountShare);
        const fiscalComplete = Boolean(
          item.product.item_type === 'SERVICE' ||
          (item.product.ncm &&
            item.product.cfop &&
            item.product.tax_code &&
            item.product.fiscal_profile_id &&
            item.product.fiscal_profile_active),
        );
        const icmsBaseCents = reducedTaxBase(
          fiscalBaseCents,
          item.product.icms_base_reduction_basis,
        );
        const icmsAmountCents = fiscalComplete
          ? taxAmount(icmsBaseCents, item.product.icms_rate_basis ?? 0)
          : 0;
        const icmsStAmountCents = fiscalComplete
          ? taxAmount(fiscalBaseCents, item.product.icms_st_rate_basis ?? 0)
          : 0;
        const fcpAmountCents = fiscalComplete
          ? taxAmount(fiscalBaseCents, item.product.fcp_rate_basis ?? 0)
          : 0;
        const difalAmountCents = fiscalComplete
          ? taxAmount(fiscalBaseCents, item.product.difal_rate_basis ?? 0)
          : 0;
        const pisAmountCents = fiscalComplete
          ? taxAmount(fiscalBaseCents, item.product.pis_rate_basis ?? 0)
          : 0;
        const cofinsAmountCents = fiscalComplete
          ? taxAmount(fiscalBaseCents, item.product.cofins_rate_basis ?? 0)
          : 0;
        const ipiAmountCents = fiscalComplete
          ? taxAmount(fiscalBaseCents, item.product.ipi_rate_basis ?? 0)
          : 0;
        const reformEnabled = fiscalComplete && Boolean(item.product.reform_enabled);
        const ibsStateAmountCents = reformEnabled
          ? taxAmount(fiscalBaseCents, item.product.ibs_state_rate_basis ?? 0)
          : 0;
        const ibsMunicipalAmountCents = reformEnabled
          ? taxAmount(fiscalBaseCents, item.product.ibs_municipal_rate_basis ?? 0)
          : 0;
        const cbsAmountCents = reformEnabled
          ? taxAmount(fiscalBaseCents, item.product.cbs_rate_basis ?? 0)
          : 0;
        const selectiveTaxAmountCents = reformEnabled
          ? taxAmount(fiscalBaseCents, item.product.selective_tax_rate_basis ?? 0)
          : 0;
        return {
          ...item,
          fiscalBaseCents,
          fiscalComplete,
          icmsAmountCents,
          icmsStAmountCents,
          fcpAmountCents,
          difalAmountCents,
          pisAmountCents,
          cofinsAmountCents,
          ipiAmountCents,
          ibsStateAmountCents,
          ibsMunicipalAmountCents,
          cbsAmountCents,
          selectiveTaxAmountCents,
          totalTaxCents:
            icmsAmountCents +
            icmsStAmountCents +
            fcpAmountCents +
            difalAmountCents +
            pisAmountCents +
            cofinsAmountCents +
            ipiAmountCents +
            ibsStateAmountCents +
            ibsMunicipalAmountCents +
            cbsAmountCents +
            selectiveTaxAmountCents,
        };
      });
      const discountsCents =
        normalizedItems.reduce((sum, item) => sum + item.discountCents, 0) + saleDiscountCents + redeemedCents;
      const paymentSettings = database.prepare('SELECT * FROM payment_settings WHERE id = 1').get();
      const payments = input.payments.map((payment) => {
        const method = String(payment.method ?? '').toUpperCase();
        const isCard = method === 'DEBIT' || method === 'CREDIT';
        const captureMode = isCard
          ? String(payment.captureMode ?? 'EXTERNAL').toUpperCase()
          : 'EXTERNAL';
        const installments = ['CREDIT', 'STORE_CREDIT'].includes(method)
          ? Number(payment.installments ?? 1)
          : 1;
        const cardBrand = isCard
          ? String(payment.cardBrand ?? '')
              .trim()
              .toUpperCase()
          : '';
        const authorizationCode = isCard
          ? String(payment.authorizationCode ?? '')
              .trim()
              .toUpperCase()
          : '';
        if (isCard && !new Set(['EXTERNAL', 'TEF']).has(captureMode))
          throw new Error('Modo de captura do cartão inválido.');
        if (isCard && captureMode === 'EXTERNAL' && !paymentSettings.external_enabled)
          throw new Error('A captura por maquininha avulsa está desabilitada.');
        if (isCard && captureMode === 'TEF' && !paymentSettings.tef_enabled)
          throw new Error('A captura TEF está desabilitada.');
        if (!Number.isInteger(installments) || installments < 1 || installments > 24)
          throw new Error('Quantidade de parcelas inválida.');
        const amountCents = moneyToCents(payment.amount, 'Valor do pagamento');
        let tefTransaction = null;
        if (isCard && captureMode === 'TEF') {
          tefTransaction = database
            .prepare(
              `SELECT * FROM tef_transactions
              WHERE id = ? AND organization_id = ? AND status = 'APPROVED'
                AND consumed_sale_id IS NULL`,
            )
            .get(String(payment.transactionId ?? ''), activeOrganizationId);
          if (!tefTransaction) throw new Error('Autorize este cartão no TEF antes de concluir.');
          if (
            tefTransaction.method !== method ||
            tefTransaction.amount_cents !== amountCents ||
            tefTransaction.installments !== installments
          )
            throw new Error('Os dados do cartão foram alterados após a autorização TEF.');
        }
        return {
          method,
          amountCents,
          installments,
          cardBrand: tefTransaction?.card_brand ?? cardBrand,
          authorizationCode: tefTransaction?.authorization_code ?? authorizationCode,
          captureMode,
          provider: tefTransaction?.provider ?? '',
          transactionId: tefTransaction?.id ?? '',
          nsu: tefTransaction?.nsu ?? '',
          firstDueDate: String(payment.firstDueDate ?? '').trim(),
        };
      });
      const allowedMethods = new Set(['CASH', 'PIX', 'DEBIT', 'CREDIT', 'STORE_CREDIT']);
      if (
        payments.some((payment) => !allowedMethods.has(payment.method) || payment.amountCents <= 0)
      ) {
        throw new Error('Forma de pagamento inválida.');
      }
      const storeCreditPayments = payments.filter((payment) => payment.method === 'STORE_CREDIT');
      if (storeCreditPayments.length > 1)
        throw new Error('Use apenas uma linha de crediário por venda.');
      if (storeCreditPayments.length && !customer)
        throw new Error('Selecione um cliente cadastrado para vender no crediário.');
      for (const payment of storeCreditPayments) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(payment.firstDueDate))
          throw new Error('Informe a data do primeiro vencimento do crediário.');
      }
      const paidCents = payments.reduce((sum, payment) => sum + payment.amountCents, 0);
      if (paidCents < totalCents) throw new Error('O pagamento não cobre o total da venda.');
      const changeCents = paidCents - totalCents;
      const cashPaidCents = payments
        .filter((payment) => payment.method === 'CASH')
        .reduce((sum, payment) => sum + payment.amountCents, 0);
      if (changeCents > cashPaidCents) {
        throw new Error('Troco só pode ser concedido em pagamento com dinheiro.');
      }

      const sequence = database
        .prepare(
          'SELECT COALESCE(MAX(sale_number), 0) + 1 AS next FROM sales WHERE organization_id = ?',
        )
        .get(activeOrganizationId).next;
      const saleId = randomUUID();
      const completedAt = nowIso();
      database
        .prepare(
          `INSERT INTO sales
        (id, organization_id, operation_id, operation_hash, sale_number, cash_session_id, customer_id, customer_name, customer_document,
         subtotal_cents, discount_cents, total_cents, paid_cents, change_cents, status, created_at, completed_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?)`,
        )
        .run(
          saleId,
          activeOrganizationId,
          operationId || null,
          operationHash,
          sequence,
          session.id,
          customer?.id ?? null,
          customer?.name ?? null,
          customer?.document ?? null,
          totalCents + discountsCents,
          discountsCents,
          totalCents,
          paidCents,
          changeCents,
          completedAt,
          completedAt,
        );

      for (const item of persistedItems) {
        const saleItemId = randomUUID();
        database
          .prepare(
            `INSERT INTO sale_items
          (id, organization_id, sale_id, product_id, sku, barcode, product_name, unit,
           quantity_units, unit_price_cents, gross_cents, discount_cents, total_cents,
           tracks_inventory, ncm, cest, cfop, tax_code, fiscal_profile_id,
           fiscal_profile_name, tax_regime, merchandise_origin, cfop_internal,
           cfop_interstate, icms_code, icms_rate_basis, icms_amount_cents, pis_code,
           pis_rate_basis, pis_amount_cents, cofins_code, cofins_rate_basis,
           cofins_amount_cents, ipi_code, ipi_rate_basis, ipi_amount_cents,
           fiscal_base_cents, total_tax_cents, fiscal_complete)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            saleItemId,
            activeOrganizationId,
            saleId,
            item.product.id,
            item.product.sku,
            item.product.barcode,
            item.product.name,
            item.product.unit,
            item.quantityUnits,
            item.product.price_cents,
            item.grossCents,
            item.discountCents,
            item.totalCents,
            item.product.tracks_inventory ? 1 : 0,
            item.product.ncm ?? null,
            item.product.cest ?? null,
            item.product.cfop ?? null,
            item.product.tax_code ?? null,
            item.product.fiscal_profile_id ?? null,
            item.product.fiscal_profile_name ?? null,
            item.product.tax_regime ?? null,
            item.product.merchandise_origin ?? null,
            item.product.cfop_internal ?? null,
            item.product.cfop_interstate ?? null,
            item.product.icms_code ?? null,
            item.product.icms_rate_basis ?? 0,
            item.icmsAmountCents,
            item.product.pis_code ?? null,
            item.product.pis_rate_basis ?? 0,
            item.pisAmountCents,
            item.product.cofins_code ?? null,
            item.product.cofins_rate_basis ?? 0,
            item.cofinsAmountCents,
            item.product.ipi_code ?? null,
            item.product.ipi_rate_basis ?? 0,
            item.ipiAmountCents,
            item.fiscalBaseCents,
            item.totalTaxCents,
            item.fiscalComplete ? 1 : 0,
          );
        database
          .prepare(
            `UPDATE sale_items SET icms_base_reduction_basis = ?, icms_st_rate_basis = ?,
              icms_st_amount_cents = ?, fcp_rate_basis = ?, fcp_amount_cents = ?,
              difal_rate_basis = ?, difal_amount_cents = ?, reform_enabled = ?, rtc_cst = ?,
              tax_classification = ?, ibs_state_rate_basis = ?, ibs_state_amount_cents = ?,
              ibs_municipal_rate_basis = ?, ibs_municipal_amount_cents = ?,
              cbs_rate_basis = ?, cbs_amount_cents = ?, selective_tax_rate_basis = ?,
              selective_tax_amount_cents = ? WHERE id = ?`,
          )
          .run(
            item.product.icms_base_reduction_basis ?? 0,
            item.product.icms_st_rate_basis ?? 0,
            item.icmsStAmountCents,
            item.product.fcp_rate_basis ?? 0,
            item.fcpAmountCents,
            item.product.difal_rate_basis ?? 0,
            item.difalAmountCents,
            item.product.reform_enabled ? 1 : 0,
            item.product.rtc_cst ?? null,
            item.product.tax_classification ?? null,
            item.product.ibs_state_rate_basis ?? 0,
            item.ibsStateAmountCents,
            item.product.ibs_municipal_rate_basis ?? 0,
            item.ibsMunicipalAmountCents,
            item.product.cbs_rate_basis ?? 0,
            item.cbsAmountCents,
            item.product.selective_tax_rate_basis ?? 0,
            item.selectiveTaxAmountCents,
            saleItemId,
          );
        if (item.promotionId) database.prepare(`INSERT INTO sale_promotions
          (sale_item_id,promotion_id,discount_cents) VALUES (?,?,?)`)
          .run(saleItemId, item.promotionId, item.promotionDiscountCents);
        if (item.product.tracks_inventory) {
          const balance = item.product.stock_units - item.quantityUnits;
          database
            .prepare('UPDATE products SET stock_units = ?, updated_at = ? WHERE id = ?')
            .run(balance, completedAt, item.product.id);
          database
            .prepare(
              `INSERT INTO inventory_movements
          (id, organization_id, product_id, sale_id, type, quantity_units,
           balance_after_units, reason, created_at)
          VALUES (?, ?, ?, ?, 'SALE', ?, ?, 'Venda concluída', ?)`,
            )
            .run(
              randomUUID(),
              activeOrganizationId,
              item.product.id,
              saleId,
              -item.quantityUnits,
              balance,
              completedAt,
            );
        }
      }
      for (const payment of payments) {
        database
          .prepare(
            `INSERT INTO payments
            (id, organization_id, sale_id, method, amount_cents, installments, card_brand, authorization_code,
             capture_mode, provider, transaction_id, nsu, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            randomUUID(),
            activeOrganizationId,
            saleId,
            payment.method,
            payment.amountCents,
            payment.installments,
            payment.cardBrand || null,
            payment.authorizationCode || null,
            payment.captureMode,
            payment.provider || null,
            payment.transactionId || null,
            payment.nsu || null,
            completedAt,
          );
        if (payment.transactionId)
          database
            .prepare('UPDATE tef_transactions SET consumed_sale_id = ? WHERE id = ?')
            .run(saleId, payment.transactionId);
        if (payment.method === 'STORE_CREDIT') {
          const baseAmount = Math.floor(payment.amountCents / payment.installments);
          const [year, month, day] = payment.firstDueDate.split('-').map(Number);
          for (let installment = 1; installment <= payment.installments; installment += 1) {
            const due = new Date(Date.UTC(year, month - 1 + installment - 1, 1));
            const lastDay = new Date(
              Date.UTC(due.getUTCFullYear(), due.getUTCMonth() + 1, 0),
            ).getUTCDate();
            due.setUTCDate(Math.min(day, lastDay));
            const amount =
              installment === payment.installments
                ? payment.amountCents - baseAmount * (payment.installments - 1)
                : baseAmount;
            database
              .prepare(
                `INSERT INTO receivables
                (id, organization_id, sale_id, customer_id, installment_number, due_date,
                 amount_cents, paid_cents, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'OPEN', ?, ?)`,
              )
              .run(
                randomUUID(),
                activeOrganizationId,
                saleId,
                customer.id,
                installment,
                due.toISOString().slice(0, 10),
                amount,
                completedAt,
                completedAt,
              );
          }
        }
      }
      createFiscalDraft({
        saleId,
        saleNumber: sequence,
        totalCents,
        items: persistedItems,
        payments,
        createdAt: completedAt,
      });
      if (customer) {
        const earnBasis = database.prepare(`SELECT earn_basis FROM loyalty_settings WHERE organization_id = ?`)
          .get(activeOrganizationId)?.earn_basis ?? 500;
        const earnedCents = Math.round(totalCents * earnBasis / 10_000);
        const insertLedger = database.prepare(`INSERT INTO loyalty_ledger
          (id,organization_id,customer_id,sale_id,return_id,amount_cents,kind,created_at)
          VALUES (?,?,?,?,?,?,?,?)`);
        if (redeemedCents) insertLedger.run(randomUUID(), activeOrganizationId, customer.id,
          saleId, null, -redeemedCents, 'REDEEM', completedAt);
        if (earnedCents) insertLedger.run(randomUUID(), activeOrganizationId, customer.id,
          saleId, null, earnedCents, 'EARN', completedAt);
      }
      database.prepare(`INSERT INTO sync_outbox
        (id, organization_id, operation_id, event_type, payload_json, created_at)
        VALUES (?, ?, ?, 'SALE_COMPLETED', ?, ?)`).run(
        randomUUID(), activeOrganizationId, operationId || saleId,
        JSON.stringify({ saleId, saleNumber: sequence, customerId: customer?.id ?? null,
          totalCents, completedAt, items: persistedItems.map((item) => ({
            productId: item.product.id, quantityUnits: item.quantityUnits,
            totalCents: item.totalCents,
          })), payments: payments.map((payment) => ({ method: payment.method,
            amountCents: payment.amountCents, transactionId: payment.transactionId || null })) }),
        completedAt,
      );
      if (quotationId) database.prepare(`UPDATE quotations SET status = 'SOLD',
        sold_at = ?, sold_sale_id = ? WHERE id = ? AND organization_id = ?`)
        .run(completedAt, saleId, quotationId, activeOrganizationId);
      return {
        snapshot: getSnapshot(),
        receipt: {
          number: sequence,
          total: formatMoney(totalCents),
          change: formatMoney(changeCents),
        },
      };
    });
  }

  function listPendingSyncEvents(limit = 100) {
    const count = Math.min(500, Math.max(1, Number(limit) || 100));
    return database.prepare(`SELECT id, operation_id AS operationId, event_type AS eventType,
      payload_json AS payloadJson, created_at AS createdAt,
      attempt_count AS attemptCount
      FROM sync_outbox AS event WHERE organization_id = ? AND acknowledged_at IS NULL
      AND (next_attempt_at IS NULL OR next_attempt_at <= ?)
      AND NOT EXISTS (SELECT 1 FROM sync_outbox AS earlier
        WHERE earlier.organization_id = event.organization_id
          AND earlier.acknowledged_at IS NULL
          AND earlier.rowid < event.rowid
          AND earlier.next_attempt_at > ?)
      ORDER BY event.rowid LIMIT ?`).all(activeOrganizationId, nowIso(), nowIso(), count);
  }

  function getSyncStatus() {
    return database.prepare(`SELECT COUNT(*) AS pendingCount,
      MIN(created_at) AS oldestPendingAt,
      COALESCE(SUM(CASE WHEN next_attempt_at > ? THEN 1 ELSE 0 END), 0) AS deferredCount,
      MAX(last_attempt_at) AS lastAttemptAt
      FROM sync_outbox WHERE organization_id = ? AND acknowledged_at IS NULL`)
      .get(nowIso(), activeOrganizationId);
  }

  function recordSyncFailure(id, errorMessage) {
    const message = String(errorMessage ?? '').trim().slice(0, 500);
    if (!message) throw new Error('Motivo da falha de sincronização inválido.');
    return withTransaction(database, () => {
      const event = database.prepare(`SELECT attempt_count AS attemptCount FROM sync_outbox
        WHERE id = ? AND organization_id = ? AND acknowledged_at IS NULL`)
        .get(id, activeOrganizationId);
      if (!event) return false;
      const attempts = event.attemptCount + 1;
      const delayMs = Math.min(60 * 60 * 1000, 5000 * 2 ** Math.min(attempts - 1, 10));
      const attemptedAt = nowIso();
      database.prepare(`UPDATE sync_outbox SET attempt_count = ?, last_attempt_at = ?,
        next_attempt_at = ?, last_error = ? WHERE id = ? AND organization_id = ?`)
        .run(attempts, attemptedAt, new Date(Date.parse(attemptedAt) + delayMs).toISOString(),
          message, id, activeOrganizationId);
      return true;
    });
  }

  function acknowledgeSyncEvent(id, remoteReceipt) {
    if (!String(remoteReceipt ?? '').trim()) throw new Error('Confirmação remota inválida.');
    return database.prepare(`UPDATE sync_outbox SET acknowledged_at = ?, remote_receipt = ?,
      last_error = NULL, next_attempt_at = NULL
      WHERE id = ? AND organization_id = ? AND acknowledged_at IS NULL`)
      .run(nowIso(), String(remoteReceipt), id, activeOrganizationId).changes === 1;
  }

  return {
    getAuthState,
    bootstrapAdmin,
    authenticate,
    getLicenseIdentity,
    applyCommercialLicense,
    createUser,
    updateUserPermissions,
    setUserActive,
    resetUserPassword,
    beginTwoFactor,
    confirmTwoFactor,
    disableOwnTwoFactor,
    resetUserTwoFactor,
    saveCompany,
    savePrintSettings,
    savePaymentSettings,
    getTefStatus,
    authorizeTefPayment,
    getSaleReceipt,
    getFiscalDraft,
    revalidateFiscalQueue,
    getReports,
    getExportRows,
    getSnapshot,
    savePromotion,
    saveLoyaltySettings,
    quoteSale,
    openCash,
    closeCash,
    createProduct,
    updateProduct,
    setProductActive,
    adjustStock,
    applyInventoryCountBatch,
    getCustomerHistory,
    createCustomer,
    createSupplier,
    setSupplierActive,
    registerPurchaseInvoice,
    registerCashMovement,
    createPayable,
    settlePayable,
    cancelPayable,
    getCustomerPrivacyData,
    anonymizeCustomer,
    settleReceivable,
    updateProductFiscal,
    createFiscalProfile,
    setFiscalProfileActive,
    suspendSale,
    resumeSuspendedSale,
    discardSuspendedSale,
    registerSaleReturn,
    cancelSale,
    finalizeSale,
    listPendingSyncEvents,
    listQuotations,
    createQuotation,
    getQuotation,
    declineQuotation,
    getSyncStatus,
    recordSyncFailure,
    acknowledgeSyncEvent,
    close: () => database.close(),
  };
}

module.exports = { createPdvDatabase, moneyToCents, quantityToUnits };
