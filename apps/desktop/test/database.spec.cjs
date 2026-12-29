const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { createHmac, randomUUID } = require('node:crypto');
const { tmpdir } = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { DatabaseSync } = require('node:sqlite');
const { createPdvDatabase } = require('../database.cjs');

test('operador de caixa pode consultar a licença da própria empresa ao entrar', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-cashier-license-'));
  const database = createPdvDatabase(path.join(directory, 'pdv.sqlite'));
  try {
    const admin = database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste', username: 'admin', password: 'Teste@123' });
    database.createUser({ name: 'Caixa', username: 'caixa', password: 'Caixa@123', role: 'CASHIER' }, admin);
    const cashier = database.authenticate({ username: 'caixa', password: 'Caixa@123' });
    assert.equal(cashier.role, 'CASHIER');
    assert.ok(cashier.permissions.includes('POS_SALE'));
    assert.ok(cashier.permissions.includes('CUSTOMER_MANAGE'));
    assert.ok(!cashier.permissions.includes('PRODUCT_MANAGE'));
    assert.equal(database.getLicenseIdentity(cashier).organizationCode, admin.organizationCode);
    const expiresAt = new Date(Date.now() + 86_400_000).toISOString();
    const snapshot = database.applyCommercialLicense({
      organizationCode: admin.organizationCode,
      installationId: admin.installationId,
      licenseId: 'cashier-test-license',
      plan: 'STARTER',
      expiresAt,
    }, cashier);
    assert.equal(snapshot.company.licenseStatus, 'ACTIVE');
    assert.equal(snapshot.company.licenseExpiresAt, expiresAt);
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('falha ao criar administrador não deixa empresa parcialmente cadastrada', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-bootstrap-atomic-'));
  const database = createPdvDatabase(path.join(directory, 'pdv.sqlite'));
  try {
    assert.throws(() => database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste',
      username: 'admin', password: 'curta' }), /8 caracteres/);
    assert.equal(database.getAuthState().initialized, false);
    const admin = database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste',
      username: 'admin', password: 'Teste@123', organizationCode: 'EMP-ABCDEF12',
      installationId: '12345678-1234-1234-1234-123456789012' });
    assert.equal(admin.organizationCode, 'EMP-ABCDEF12');
    assert.equal(admin.installationId, '12345678-1234-1234-1234-123456789012');
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('reenvio da mesma venda não duplica estoque, pagamento nem numeração', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-idempotency-'));
  const database = createPdvDatabase(path.join(directory, 'pdv.sqlite'));
  try {
    const admin = database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste', username: 'admin', password: 'Teste@123' });
    const product = database.createProduct({ sku: 'IDEM-1', barcode: '789000000777', name: 'Produto teste', unit: 'UN', price: '10', stock: '2', itemType: 'RESALE', tracksInventory: 'on', ncm: '19053100', cfop: '5102', taxCode: '102' }, admin).products[0];
    database.openCash({ operatorName: admin.name, openingAmount: '0' });
    const request = { operationId: randomUUID(), items: [{ productId: product.id, quantity: '1', discount: '0' }], saleDiscount: '0', payments: [{ method: 'CASH', amount: '10' }] };
    const first = database.finalizeSale(request);
    const second = database.finalizeSale(request);
    assert.equal(first.receipt.number, second.receipt.number);
    assert.equal(second.snapshot.recentSales.length, 1);
    assert.equal(second.snapshot.products[0].stock, '1');
    const pending = database.listPendingSyncEvents();
    assert.equal(pending.length, 1);
    assert.equal(pending[0].operationId, request.operationId);
    assert.equal(JSON.parse(pending[0].payloadJson).saleNumber, first.receipt.number);
    assert.equal(database.getSyncStatus().pendingCount, 1);
    assert.equal(database.recordSyncFailure(pending[0].id, 'timeout após envio'), true);
    assert.equal(database.listPendingSyncEvents().length, 0);
    assert.equal(database.getSyncStatus().deferredCount, 1);
    const sql = new DatabaseSync(path.join(directory, 'pdv.sqlite'));
    try {
      const attempt = sql.prepare('SELECT attempt_count, last_error FROM sync_outbox WHERE id = ?')
        .get(pending[0].id);
      assert.equal(attempt.attempt_count, 1);
      assert.equal(attempt.last_error, 'timeout após envio');
    } finally { sql.close(); }
    assert.equal(database.acknowledgeSyncEvent(pending[0].id, 'server-receipt-1'), true);
    assert.equal(database.getSyncStatus().pendingCount, 0);
    assert.equal(database.listPendingSyncEvents().length, 0);
    assert.throws(() => database.finalizeSale({ ...request, saleDiscount: '1' }), /dados diferentes/);
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('orçamento persiste, exige validade e vira venda uma única vez', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-quotation-'));
  const filename = path.join(directory, 'pdv.sqlite');
  let database = createPdvDatabase(filename);
  try {
    const admin = database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste',
      username: 'admin', password: 'Teste@123' });
    const product = database.createProduct({ sku: 'QUOTE-1', barcode: '789000000778',
      name: 'Produto teste', unit: 'UN', price: '10', stock: '2', itemType: 'RESALE',
      tracksInventory: 'on', ncm: '19053100', cfop: '5102', taxCode: '102' }, admin).products[0];
    const items = [{ productId: product.id, quantity: '1', discount: '0' }];
    assert.throws(() => database.createQuotation({ items, validUntil: '2000-01-01' }, admin), /validade/);
    const quote = database.createQuotation({ items, validUntil: '2099-12-31', notes: 'Cliente',
      saleDiscount: '0' }, admin);
    assert.equal(quote.total, '10.00');
    assert.equal(database.getQuotation(quote.id).items[0].unitPrice, '10.00');
    database.close();
    database = createPdvDatabase(filename);
    database.authenticate({ username: 'admin', password: 'Teste@123' });
    assert.equal(database.listQuotations()[0].status, 'PENDING');
    database.openCash({ operatorName: admin.name, openingAmount: '0' });
    assert.throws(() => database.finalizeSale({ quotationId: quote.id,
      items: [{ ...items[0], quantity: '2' }], saleDiscount: '0',
      payments: [{ method: 'CASH', amount: '20' }] }), /itens do orçamento/);
    database.finalizeSale({ quotationId: quote.id, items, saleDiscount: '0',
      payments: [{ method: 'CASH', amount: '10' }] });
    assert.equal(database.listQuotations()[0].status, 'SOLD');
    assert.throws(() => database.finalizeSale({ quotationId: quote.id, items,
      saleDiscount: '0', payments: [{ method: 'CASH', amount: '10' }] }), /não está mais pendente/);
  } finally { database.close(); rmSync(directory, { recursive: true, force: true }); }
});

test('cancelamento em outro turno registra restituição e ajusta o caixa atual', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-cancellation-cash-'));
  const database = createPdvDatabase(path.join(directory, 'pdv.sqlite'));
  try {
    const admin = database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste',
      username: 'admin', password: 'Teste@123' });
    const product = database.createProduct({ sku: 'CANCEL-1', barcode: '789000000779',
      name: 'Produto teste', unit: 'UN', price: '10', stock: '2', itemType: 'RESALE',
      tracksInventory: 'on', ncm: '19053100', cfop: '5102', taxCode: '102' }, admin).products[0];
    database.openCash({ operatorName: 'Admin', openingAmount: '0' });
    database.finalizeSale({ items: [{ productId: product.id, quantity: '1', discount: '0' }],
      saleDiscount: '0', payments: [{ method: 'CASH', amount: '10' }] });
    assert.equal(database.closeCash({ countedAmount: '10' }).summary.expectedAmount, '10.00');
    database.openCash({ operatorName: 'Admin', openingAmount: '20' });
    const snapshot = database.cancelSale({ saleNumber: 1, reason: 'Cliente desistiu',
      refundMethod: 'CASH', operatorName: 'Admin' });
    assert.equal(snapshot.cashSummary.expectedAmount, '10.00');
    assert.equal(snapshot.cashSummary.cashReturns, '10.00');
    assert.equal(snapshot.recentSales[0].cancellationRefund, '10.00');
    assert.equal(snapshot.products.find((item) => item.id === product.id).stock, '2');
    assert.equal(database.closeCash({ countedAmount: '10' }).summary.expectedAmount, '10.00');
    assert.deepEqual(database.listPendingSyncEvents().map((event) => event.eventType),
      ['SALE_COMPLETED', 'SALE_CANCELLED']);
  } finally { database.close(); rmSync(directory, { recursive: true, force: true }); }
});

test('promoções locais e cashback conciliam venda, resgate, devolução e cancelamento', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-commercial-'));
  const filename = path.join(directory, 'pdv.sqlite');
  const database = createPdvDatabase(filename);
  try {
    const admin = database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste', username: 'admin', password: 'Teste@123' });
    let snapshot = database.createProduct({ sku: 'PROMO-1', barcode: '789000000091', name: 'Produto promoção', unit: 'UN', price: '100', stock: '5', category: 'Ofertas', itemType: 'RESALE', tracksInventory: 'on', ncm: '19053100', cfop: '5102', taxCode: '102' }, admin);
    const product = snapshot.products.find((item) => item.sku === 'PROMO-1');
    snapshot = database.createCustomer({ name: 'Cliente promoção', document: '12345678901' });
    const customer = snapshot.customers.find((item) => item.name === 'Cliente promoção');
    const today = new Date().toISOString().slice(0, 10);
    assert.throws(() => database.savePromotion({ name: 'Inválida', scope: 'PRODUCT', target: product.id, rate: '101', startsOn: today, endsOn: today }, admin), /entre/);
    snapshot = database.savePromotion({ name: 'Dez por cento', scope: 'PRODUCT', target: product.id, rate: '10', startsOn: today, endsOn: today }, admin);
    assert.equal(snapshot.promotions[0].rate, '10.00');
    assert.deepEqual(database.quoteSale({ items: [{ productId: product.id, quantity: '1', discount: '0' }], customerId: customer.id, saleDiscount: '0', redeemCashback: '0' }),
      { total: '90.00', promotionDiscount: '10.00', cashbackBalance: '0.00' });
    database.openCash({ operatorName: admin.name, openingAmount: '0' });
    const sell = (amount, redeemCashback = '0') => database.finalizeSale({
      items: [{ productId: product.id, quantity: '1', discount: '0' }],
      customerId: customer.id, saleDiscount: '0', redeemCashback,
      payments: [{ method: 'CASH', amount }],
    });
    let result = sell('90');
    assert.equal(result.receipt.total, '90.00');
    assert.equal(result.snapshot.customers.find((item) => item.id === customer.id).cashbackBalance, '4.50');
    snapshot = database.savePromotion({ name: 'Vinte por cento', scope: 'CATEGORY', target: 'Ofertas', rate: '20', startsOn: today, endsOn: today }, admin);
    assert.equal(snapshot.promotions.length, 2);
    assert.deepEqual(database.quoteSale({ items: [{ productId: product.id, quantity: '1', discount: '0' }], customerId: customer.id, saleDiscount: '0', redeemCashback: '4.50' }),
      { total: '75.50', promotionDiscount: '20.00', cashbackBalance: '4.50' });
    assert.throws(() => sell('75.50', '5'), /Resgate de cashback excede/);
    result = sell('75.50', '4.50');
    assert.equal(result.receipt.total, '75.50');
    assert.equal(result.snapshot.customers.find((item) => item.id === customer.id).cashbackBalance, '3.78');
    const sql = new DatabaseSync(filename);
    try {
      const applied = sql.prepare(`SELECT sp.discount_cents FROM sale_promotions sp JOIN sale_items si ON si.id = sp.sale_item_id JOIN sales s ON s.id = si.sale_id WHERE s.sale_number = 2`).get();
      assert.equal(applied.discount_cents, 2000);
    } finally { sql.close(); }
    const firstItem = result.snapshot.recentSales.find((sale) => sale.number === 1).items[0];
    snapshot = database.registerSaleReturn({ saleNumber: 1, operatorName: admin.name, refundMethod: 'CASH', reason: 'Devolução completa', items: [{ saleItemId: firstItem.id, quantity: '1' }] }).snapshot;
    assert.equal(snapshot.customers.find((item) => item.id === customer.id).cashbackBalance, '-0.72');
    snapshot = database.cancelSale({ saleNumber: 2, reason: 'Cancelamento solicitado' });
    assert.equal(snapshot.customers.find((item) => item.id === customer.id).cashbackBalance, '0.00');
    const categoryPromotion = snapshot.promotions.find((item) => item.name === 'Vinte por cento');
    snapshot = database.savePromotion({ ...categoryPromotion, rate: '20', active: false }, admin);
    assert.equal(snapshot.promotions.find((item) => item.id === categoryPromotion.id).active, false);
    assert.equal(database.quoteSale({ items: [{ productId: product.id, quantity: '1', discount: '0' }], saleDiscount: '0', redeemCashback: '0' }).total, '90.00');
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('promoção e fidelidade persistem e devolução parcial ajusta cashback proporcionalmente', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-commercial-persist-'));
  const filename = path.join(directory, 'pdv.sqlite');
  let database = createPdvDatabase(filename);
  try {
    const admin = database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste', username: 'admin', password: 'Teste@123' });
    let snapshot = database.createProduct({ sku: 'PROMO-2', barcode: '789000000092', name: 'Produto parcial', unit: 'UN', price: '100', stock: '4', category: 'Ofertas', itemType: 'RESALE', tracksInventory: 'on', ncm: '19053100', cfop: '5102', taxCode: '102' }, admin);
    const product = snapshot.products.find((item) => item.sku === 'PROMO-2');
    snapshot = database.createCustomer({ name: 'Cliente parcial', document: '10987654321' });
    const customer = snapshot.customers.find((item) => item.name === 'Cliente parcial');
    const today = new Date().toISOString().slice(0, 10);
    database.savePromotion({ name: 'Desconto de dez', scope: 'CATEGORY', target: 'Ofertas', rate: '10', startsOn: today, endsOn: today }, admin);
    database.saveLoyaltySettings({ earnRate: '10' }, admin);
    database.openCash({ operatorName: admin.name, openingAmount: '0' });
    let sale = database.finalizeSale({ items: [{ productId: product.id, quantity: '2', discount: '0' }], customerId: customer.id, saleDiscount: '0', payments: [{ method: 'CASH', amount: '180' }] });
    assert.equal(sale.snapshot.customers.find((item) => item.id === customer.id).cashbackBalance, '18.00');
    const itemId = sale.snapshot.recentSales[0].items[0].id;
    snapshot = database.registerSaleReturn({ saleNumber: sale.receipt.number, operatorName: admin.name, refundMethod: 'CASH', reason: 'Devolução parcial', items: [{ saleItemId: itemId, quantity: '1' }] }).snapshot;
    assert.equal(snapshot.customers.find((item) => item.id === customer.id).cashbackBalance, '9.00');
    database.close();
    database = createPdvDatabase(filename);
    const user = database.authenticate({ username: 'admin', password: 'Teste@123' });
    assert.equal(user.role, 'ADMIN');
    snapshot = database.getSnapshot();
    assert.equal(snapshot.promotions.length, 1);
    assert.equal(snapshot.loyaltyEarnRate, '10.00');
    assert.equal(snapshot.customers.find((item) => item.id === customer.id).cashbackBalance, '9.00');
    assert.equal(database.quoteSale({ items: [{ productId: product.id, quantity: '1', discount: '0' }], customerId: customer.id, saleDiscount: '0', redeemCashback: '9' }).total, '81.00');
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('contagem em lote reverte todos os ajustes se uma gravação falhar', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-count-atomic-'));
  const filename = path.join(directory, 'pdv.sqlite');
  const database = createPdvDatabase(filename);
  const sql = new DatabaseSync(filename);
  try {
    const admin = database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste', username: 'admin', password: 'Teste@123' });
    const products = ['COUNT-A', 'COUNT-B'].map((sku) => {
      const snapshot = database.createProduct({ sku, barcode: sku === 'COUNT-A' ? '789000000071' : '789000000072', name: sku, unit: 'UN', price: '10', stock: '5', itemType: 'RESALE', tracksInventory: 'on', ncm: '19053100', cfop: '5102', taxCode: '102' }, admin);
      return snapshot.products.find((item) => item.sku === sku);
    });
    const entries = products.map((product) => ({ productId: product.id, expected: '5', counted: '7' }));
    sql.exec(`CREATE TRIGGER reject_second_count BEFORE UPDATE OF stock_units ON products
      WHEN NEW.id = '${products[1].id}' BEGIN SELECT RAISE(ABORT, 'falha simulada'); END`);
    assert.throws(() => database.applyInventoryCountBatch({ entries }, admin), /falha simulada/);
    assert.deepEqual(products.map((product) => database.getSnapshot().products.find((item) => item.id === product.id).stock), ['5', '5']);
    assert.equal(database.getSnapshot().inventoryMovements.filter((item) => products.some((product) => product.id === item.productId) && item.reason?.includes('Contagem de inventário')).length, 0);
    sql.exec('DROP TRIGGER reject_second_count');
    const snapshot = database.applyInventoryCountBatch({ entries }, admin);
    assert.deepEqual(products.map((product) => snapshot.products.find((item) => item.id === product.id).stock), ['7', '7']);
    assert.equal(snapshot.inventoryMovements.filter((item) => products.some((product) => product.id === item.productId) && item.reason?.includes('Contagem de inventário')).length, 2);
    assert.throws(() => database.applyInventoryCountBatch({ entries }, admin), /mudou/);
  } finally {
    sql.close();
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('histórico do cliente inclui mais de vinte vendas e seus saldos devolvíveis', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdv-customer-history-'));
  const filename = path.join(directory, 'pdv.sqlite');
  const database = createPdvDatabase(filename);
  try {
    const admin = database.bootstrapAdmin({ name: 'Admin', companyName: 'Empresa teste', username: 'admin', password: 'Teste@123' });
    let snapshot = database.createProduct({ sku: 'HIST-1', barcode: '789000000073', name: 'Produto histórico', unit: 'UN', price: '10', stock: '30', itemType: 'RESALE', tracksInventory: 'on', ncm: '19053100', cfop: '5102', taxCode: '102' }, admin);
    const product = snapshot.products.find((item) => item.sku === 'HIST-1');
    snapshot = database.createCustomer({ name: 'Cliente histórico', document: '12345678901' });
    const customer = snapshot.customers.find((item) => item.name === 'Cliente histórico');
    database.openCash({ operatorName: admin.name, openingAmount: '0' });
    const sql = new DatabaseSync(filename);
    try {
      const organizationId = sql.prepare('SELECT organization_id FROM customers WHERE id = ?').get(customer.id).organization_id;
      const cashId = sql.prepare("SELECT id FROM cash_sessions WHERE organization_id = ? AND status = 'OPEN'").get(organizationId).id;
      const insertSale = sql.prepare(`INSERT INTO sales (id, organization_id, sale_number, cash_session_id, customer_id, customer_name, customer_document, subtotal_cents, discount_cents, total_cents, paid_cents, change_cents, status, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1000, 0, 1000, 1000, 0, 'COMPLETED', ?, ?)`);
      const insertItem = sql.prepare(`INSERT INTO sale_items (id, organization_id, sale_id, product_id, sku, product_name, unit, quantity_units, unit_price_cents, gross_cents, discount_cents, total_cents) VALUES (?, ?, ?, ?, ?, ?, 'UN', 10000, 1000, 1000, 0, 1000)`);
      for (let index = 1; index <= 22; index++) {
        const saleId = randomUUID();
        const timestamp = new Date(Date.UTC(2026, 0, index)).toISOString();
        insertSale.run(saleId, organizationId, index, cashId, customer.id, customer.name, customer.document, timestamp, timestamp);
        insertItem.run(randomUUID(), organizationId, saleId, product.id, product.sku, product.name);
      }
    } finally { sql.close(); }
    assert.equal(database.getSnapshot().recentSales.length, 20);
    let history = database.getCustomerHistory({ customerId: customer.id });
    assert.equal(history.length, 22);
    assert.equal(history.at(-1).number, 1);
    assert.equal(history.at(-1).items[0].returnableQuantity, '1');
    const firstItemId = history.at(-1).items[0].id;
    database.registerSaleReturn({ saleNumber: 1, operatorName: admin.name, refundMethod: 'CASH', reason: 'Produto devolvido', items: [{ saleItemId: firstItemId, quantity: '1' }] });
    history = database.getCustomerHistory({ customerId: customer.id });
    assert.equal(history.at(-1).returnedTotal, '10.00');
    assert.equal(history.at(-1).items[0].returnableQuantity, '0');
    assert.throws(() => database.getCustomerHistory({ customerId: 'inexistente' }), /Cliente não encontrado/);
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

function currentTotp(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = secret
    .split('')
    .map((character) => alphabet.indexOf(character).toString(2).padStart(5, '0'))
    .join('');
  const bytes = [];
  for (let index = 0; index + 8 <= bits.length; index += 8)
    bytes.push(Number.parseInt(bits.slice(index, index + 8), 2));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const number =
    (((digest[offset] & 0x7f) << 24) |
      (digest[offset + 1] << 16) |
      (digest[offset + 2] << 8) |
      digest[offset + 3]) %
    1_000_000;
  return String(number).padStart(6, '0');
}

test('aplica permissões por operador e autenticação TOTP cifrada', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-access-control-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'), {
    securityKey: Buffer.alloc(32, 7),
  });
  try {
    const admin = database.bootstrapAdmin({
      name: 'Administrador seguro',
      companyName: 'Empresa segura',
      username: 'seguranca.admin',
      password: 'Teste@123',
    });
    let snapshot = database.createUser(
      {
        name: 'Operador de estoque',
        username: 'estoque.operador',
        password: 'Estoque@123',
        role: 'CASHIER',
        permissions: ['POS_SALE', 'INVENTORY_MANAGE', 'INVALID_PERMISSION'],
      },
      admin,
    );
    const operator = snapshot.users.find((user) => user.username === 'estoque.operador');
    assert.deepEqual(operator.permissions, ['POS_SALE', 'INVENTORY_MANAGE']);
    snapshot = database.updateUserPermissions(
      { userId: operator.id, permissions: ['REPORT_VIEW'] },
      admin,
    );
    assert.deepEqual(snapshot.users.find((user) => user.id === operator.id).permissions, [
      'REPORT_VIEW',
    ]);

    const setup = database.beginTwoFactor(admin);
    assert.match(setup.uri, /^otpauth:\/\/totp\//);
    assert.equal(setup.recoveryCodes.length, 8);
    const code = currentTotp(setup.secret);
    const activated = database.confirmTwoFactor({ code }, admin);
    assert.equal(activated.user.twoFactorEnabled, true);
    assert.throws(
      () => database.authenticate({ username: admin.username, password: 'Teste@123' }),
      /código do autenticador/,
    );
    const recovered = database.authenticate({
      username: admin.username,
      password: 'Teste@123',
      twoFactorCode: setup.recoveryCodes[0],
    });
    assert.equal(recovered.twoFactorEnabled, true);
    assert.throws(
      () =>
        database.authenticate({
          username: admin.username,
          password: 'Teste@123',
          twoFactorCode: setup.recoveryCodes[0],
        }),
      /código do autenticador/,
    );
    const signedIn = database.authenticate({
      username: admin.username,
      password: 'Teste@123',
      twoFactorCode: code,
    });
    assert.equal(signedIn.twoFactorEnabled, true);
    const disabled = database.disableOwnTwoFactor({ code }, signedIn);
    assert.equal(disabled.user.twoFactorEnabled, false);
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('permite recuperar o 2FA após restaurar o banco em outra instalação', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-2fa-recovery-test-'));
  const filename = path.join(temporaryDirectory, 'pdv.sqlite');
  let database = createPdvDatabase(filename, { securityKey: Buffer.alloc(32, 1) });
  try {
    const admin = database.bootstrapAdmin({
      name: 'Administrador recuperável',
      companyName: 'Empresa restaurada',
      username: 'recuperacao.admin',
      password: 'Teste@123',
    });
    const setup = database.beginTwoFactor(admin);
    database.confirmTwoFactor({ code: currentTotp(setup.secret) }, admin);
    database.close();
    database = createPdvDatabase(filename, { securityKey: Buffer.alloc(32, 2) });
    const recovered = database.authenticate({
      username: admin.username,
      password: 'Teste@123',
      twoFactorCode: setup.recoveryCodes[0],
    });
    const disabled = database.disableOwnTwoFactor({ code: setup.recoveryCodes[1] }, recovered);
    assert.equal(disabled.user.twoFactorEnabled, false);
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('controla contas a pagar, caixa, privacidade e integridade da auditoria', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-management-security-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    const admin = database.bootstrapAdmin({
      name: 'Administrador',
      companyName: 'Empresa gerencial',
      username: 'gestao.admin',
      password: 'Teste@123',
    });
    let snapshot = database.createCustomer({
      name: 'Titular dos dados',
      document: '12345678901',
      phone: '85999999999',
      email: 'titular@example.com',
    });
    const customer = snapshot.customers.find((item) => item.name === 'Titular dos dados');
    const privacy = database.getCustomerPrivacyData(customer.id, admin);
    assert.equal(privacy.customer.document, '12345678901');
    snapshot = database.anonymizeCustomer(
      { customerId: customer.id, reason: 'Solicitação formal do titular' },
      admin,
    );
    const anonymized = snapshot.customers.find((item) => item.id === customer.id);
    assert.equal(anonymized.document, '');
    assert.ok(anonymized.anonymizedAt);

    snapshot = database.createPayable(
      {
        description: 'Manutenção preventiva',
        category: 'SERVICOS',
        dueDate: '2026-11-10',
        amount: '100,00',
      },
      admin,
    );
    const payable = snapshot.payables[0];
    assert.equal(payable.outstanding, '100.00');
    database.openCash({ operatorName: admin.name, openingAmount: '50,00' });
    snapshot = database.settlePayable(
      { payableId: payable.id, amount: '30', method: 'CASH' },
      admin,
    );
    assert.equal(snapshot.payables[0].status, 'PARTIAL');
    assert.equal(snapshot.payables[0].outstanding, '70.00');
    snapshot = database.settlePayable(
      { payableId: payable.id, amount: '70', method: 'PIX' },
      admin,
    );
    assert.equal(snapshot.payables[0].status, 'PAID');
    assert.equal(snapshot.auditIntegrity.valid, true);
    assert.ok(snapshot.auditIntegrity.verifiedEntries >= 4);
    const closing = database.closeCash({ countedAmount: '20' });
    assert.equal(closing.summary.differenceAmount, '0.00');
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('gera e recebe parcelas do crediário com reflexo no fechamento do caixa', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-receivables-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    const admin = database.bootstrapAdmin({
      name: 'Administrador financeiro',
      companyName: 'Empresa de teste',
      username: 'financeiro.admin',
      password: 'Teste@123',
    });
    let snapshot = database.createProduct(
      {
        sku: 'SERV-001',
        barcode: '789000000099',
        name: 'Serviço técnico',
        unit: 'UN',
        price: '120,00',
        stock: '0',
        itemType: 'SERVICE',
        tracksInventory: '',
      },
      admin,
    );
    const product = snapshot.products.find((item) => item.sku === 'SERV-001');
    snapshot = database.createCustomer({ name: 'Cliente crediário', document: '12345678901' });
    const customer = snapshot.customers.find((item) => item.name === 'Cliente crediário');
    database.openCash({ operatorName: admin.name, openingAmount: '50,00' });
    assert.throws(
      () =>
        database.finalizeSale({
          items: [{ productId: product.id, quantity: '1', discount: '0' }],
          saleDiscount: '0',
          payments: [
            { method: 'STORE_CREDIT', amount: '120', installments: 2, firstDueDate: '2026-11-10' },
          ],
        }),
      /Selecione um cliente/,
    );
    snapshot = database.finalizeSale({
      items: [{ productId: product.id, quantity: '1', discount: '0' }],
      customerId: customer.id,
      saleDiscount: '0',
      payments: [
        { method: 'STORE_CREDIT', amount: '120', installments: 2, firstDueDate: '2026-11-10' },
      ],
    }).snapshot;
    assert.equal(snapshot.receivables.length, 2);
    assert.equal(snapshot.receivables[0].amount, '60.00');
    snapshot = database.settleReceivable(
      { receivableId: snapshot.receivables[0].id, amount: '25', method: 'CASH' },
      admin,
    );
    assert.equal(snapshot.receivables[0].status, 'PARTIAL');
    assert.equal(snapshot.receivables[0].outstanding, '35.00');
    assert.throws(
      () => database.cancelSale({ saleNumber: 1, reason: 'Cancelamento financeiro' }),
      /parcela já recebida/,
    );
    const closing = database.closeCash({ countedAmount: '75' });
    assert.equal(closing.summary.receivableCash, '25.00');
    assert.equal(closing.summary.differenceAmount, '0.00');
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('vincula administradores e funcionários à empresa proprietária', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-organization-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    const admin = database.bootstrapAdmin({
      name: 'Administrador proprietário',
      companyName: 'Comercial Fortaleza',
      username: 'fortaleza.admin',
      password: 'Teste@123',
    });
    assert.match(admin.organizationCode, /^EMP-[A-F0-9]{8}$/);
    assert.equal(admin.organizationName, 'Comercial Fortaleza');
    assert.equal(admin.ownerAdminId, admin.id);

    const snapshot = database.createUser(
      {
        name: 'Operador do caixa',
        username: 'fortaleza.caixa01',
        password: 'Caixa@123',
        role: 'CASHIER',
      },
      admin,
    );
    const employee = snapshot.users.find((user) => user.username === 'fortaleza.caixa01');
    assert.equal(employee.organizationId, admin.organizationId);
    assert.equal(employee.createdByUserId, admin.id);
    assert.equal(employee.createdByName, admin.name);
    assert.equal(snapshot.company.organizationCode, admin.organizationCode);

    const authenticated = database.authenticate({
      username: 'fortaleza.caixa01',
      password: 'Caixa@123',
    });
    assert.equal(authenticated.organizationId, admin.organizationId);
    assert.equal(authenticated.ownerAdminId, admin.id);
    assert.throws(
      () =>
        database.createUser(
          {
            name: 'Usuário indevido',
            username: 'indevido',
            password: 'Indevido@123',
            role: 'CASHIER',
          },
          authenticated,
        ),
      /Somente um administrador autenticado da empresa/,
    );

    const owner = database.authenticate({
      username: 'fortaleza.admin',
      password: 'Teste@123',
    });
    assert.throws(
      () => database.setUserActive({ userId: owner.id, active: false }, owner),
      /própria conta/,
    );
    database.setUserActive({ userId: employee.id, active: false }, owner);
    assert.throws(
      () => database.authenticate({ username: 'fortaleza.caixa01', password: 'Caixa@123' }),
      /Usuário ou senha inválidos/,
    );
    database.setUserActive({ userId: employee.id, active: true }, owner);
    database.resetUserPassword({ userId: employee.id, password: 'NovaSenha@123' }, owner);
    assert.throws(
      () => database.authenticate({ username: 'fortaleza.caixa01', password: 'Caixa@123' }),
      /Usuário ou senha inválidos/,
    );
    const employeeWithNewPassword = database.authenticate({
      username: 'fortaleza.caixa01',
      password: 'NovaSenha@123',
    });
    assert.equal(employeeWithNewPassword.id, employee.id);
    const auditActions = database.getSnapshot().auditLog.map((entry) => entry.action);
    assert.ok(auditActions.includes('USER_CREATED'));
    assert.ok(auditActions.includes('USER_DEACTIVATED'));
    assert.ok(auditActions.includes('USER_ACTIVATED'));
    assert.ok(auditActions.includes('USER_PASSWORD_RESET'));
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('migra produtos existentes para o cadastro comercial sem perder dados', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-migration-test-'));
  const filename = path.join(temporaryDirectory, 'pdv.sqlite');
  const legacyDatabase = new DatabaseSync(filename);
  legacyDatabase.exec(`
    CREATE TABLE products (
      id TEXT PRIMARY KEY,
      sku TEXT NOT NULL COLLATE NOCASE UNIQUE,
      barcode TEXT COLLATE NOCASE UNIQUE,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      price_cents INTEGER NOT NULL,
      stock_units INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    INSERT INTO products VALUES (
      'legacy-product', 'LEG-1', '789000000099', 'Produto anterior', 'UN',
      2500, 70000, 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'
    );
  `);
  legacyDatabase.close();

  const database = createPdvDatabase(filename);
  try {
    const product = database.getSnapshot().products.find((item) => item.id === 'legacy-product');
    assert.equal(product.name, 'Produto anterior');
    assert.equal(product.stock, '7');
    assert.equal(product.itemType, 'RESALE');
    assert.equal(product.tracksInventory, true);
    assert.equal(product.cost, '0.00');
    assert.equal(product.minimumStock, '0');
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('protege tentativas de login e identifica a instalação da empresa', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-security-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    const admin = database.bootstrapAdmin({
      name: 'Administrador',
      companyName: 'Empresa protegida',
      username: 'protegido.admin',
      password: 'Teste@123',
    });
    assert.equal(admin.licenseStatus, 'TRIAL');
    assert.ok(admin.installationId);
    for (let attempt = 0; attempt < 5; attempt += 1)
      assert.throws(
        () => database.authenticate({ username: 'protegido.admin', password: 'incorreta' }),
        /Usuário ou senha inválidos/,
      );
    assert.throws(
      () => database.authenticate({ username: 'protegido.admin', password: 'Teste@123' }),
      /temporariamente bloqueado/,
    );
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('controla estoque por tipo de item e preserva o saldo em cancelamentos', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-stock-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    database.bootstrapAdmin({
      name: 'Administrador de teste',
      companyName: 'Empresa de teste',
      username: 'teste.admin',
      password: 'Teste@123',
    });
    assert.throws(
      () =>
        database.createProduct({
          sku: 'SEM-BARRAS',
          name: 'Mercadoria sem código',
          unit: 'UN',
          price: '10',
          stock: '1',
          itemType: 'RESALE',
          tracksInventory: 'on',
          ncm: '19053100',
          cfop: '5102',
          taxCode: '102',
        }),
      /Informe o código de barras/,
    );
    assert.throws(
      () =>
        database.createProduct({
          sku: 'SEM-FISCAL',
          barcode: '789000000002',
          name: 'Mercadoria incompleta',
          unit: 'UN',
          price: '10',
          stock: '1',
          itemType: 'RESALE',
          tracksInventory: 'on',
        }),
      /Informe NCM, CFOP e CST\/CSOSN/,
    );
    let snapshot = database.createProduct({
      sku: 'PROD-1',
      barcode: '789000000001',
      name: 'Produto controlado',
      unit: 'UN',
      price: '10,00',
      cost: '6,00',
      stock: '2',
      minimumStock: '3',
      itemType: 'RESALE',
      tracksInventory: 'on',
      category: 'Mercearia',
      brand: 'Marca de teste',
      location: 'A1',
      ncm: '19053100',
      cfop: '5102',
      taxCode: '102',
    });
    let product = snapshot.products.find((item) => item.sku === 'PROD-1');
    assert.equal(product.stock, '2');
    assert.equal(product.margin, 40);
    assert.equal(product.tracksInventory, true);
    assert.equal(product.ncm, '19053100');
    assert.equal(product.cfop, '5102');
    assert.equal(product.taxCode, '102');

    snapshot = database.createProduct({
      sku: 'SERV-1',
      barcode: '789000000003',
      name: 'Serviço de teste',
      unit: 'UN',
      price: '20,00',
      cost: '0',
      stock: '99',
      minimumStock: '10',
      itemType: 'SERVICE',
      category: 'Serviços',
    });
    const service = snapshot.products.find((item) => item.sku === 'SERV-1');
    assert.equal(service.tracksInventory, false);
    assert.equal(service.stock, '0');

    database.openCash({ operatorName: 'Administrador de teste', openingAmount: '0' });
    database.finalizeSale({
      items: [{ productId: service.id, quantity: '2', discount: '0' }],
      saleDiscount: '0',
      payments: [{ method: 'PIX', amount: '40' }],
    });
    snapshot = database.finalizeSale({
      items: [{ productId: product.id, quantity: '1', discount: '0' }],
      saleDiscount: '0',
      payments: [{ method: 'CASH', amount: '10' }],
    }).snapshot;
    assert.equal(snapshot.products.find((item) => item.id === product.id).stock, '1');

    assert.throws(() => database.cancelSale({ saleNumber: 1,
      reason: 'Cancelamento de PIX', refundMethod: 'PIX' }), /referência do estorno/);

    snapshot = database.cancelSale({ saleNumber: 2, reason: 'Teste de cancelamento' });
    assert.equal(snapshot.cashSummary.expectedAmount, '0.00');
    assert.equal(snapshot.products.find((item) => item.id === product.id).stock, '2');
    const productMovements = snapshot.inventoryMovements.filter(
      (movement) => movement.productId === product.id,
    );
    assert.equal(productMovements.length, 3);
    assert.ok(
      productMovements.some((movement) => movement.type === 'SALE' && movement.saleNumber === 2),
    );
    assert.ok(productMovements.some((movement) => movement.reason === 'Estorno da venda'));
    snapshot = database.cancelSale({ saleNumber: 1, reason: 'Cancelamento de PIX',
      refundMethod: 'PIX', refundReference: 'ESTORNO-PIX-001' });
    assert.equal(snapshot.cashSummary.expectedAmount, '0.00');
    assert.equal(snapshot.recentSales.find((sale) => sale.number === 1).cancellationRefundReference,
      'ESTORNO-PIX-001');
    const reports = database.getReports({ from: '2000-01-01', to: '2100-01-01' });
    assert.ok(reports.lowStock.some((item) => item.sku === 'PROD-1' && item.minimumStock === '3'));

    snapshot = database.updateProduct({
      productId: product.id,
      sku: 'PROD-1',
      barcode: '789000000001',
      name: 'Produto atualizado',
      unit: 'CX',
      price: '12',
      cost: '6',
      minimumStock: '4',
      itemType: 'FINISHED_GOOD',
      tracksInventory: 'on',
      category: 'Acabados',
      brand: 'Marca de teste',
      location: 'B2',
      ncm: '19053100',
      cfop: '5102',
      taxCode: '102',
    });
    product = snapshot.products.find((item) => item.id === product.id);
    assert.equal(product.name, 'Produto atualizado');
    assert.equal(product.margin, 50);

    snapshot = database.setProductActive({ productId: product.id, active: false });
    assert.equal(snapshot.products.find((item) => item.id === product.id).active, false);
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('lança NF-e de entrada, atualiza custo médio e impede chave duplicada', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-purchase-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    const admin = database.bootstrapAdmin({
      name: 'Administrador de compras',
      companyName: 'Empresa de teste',
      username: 'compras.admin',
      password: 'Teste@123',
    });
    let snapshot = database.createProduct(
      {
        sku: 'COMPRA-1',
        barcode: '789000000055',
        name: 'Produto de compra',
        unit: 'UN',
        price: '12,00',
        cost: '5,00',
        stock: '10',
        itemType: 'RESALE',
        tracksInventory: 'on',
        ncm: '19053100',
        cfop: '5102',
        taxCode: '102',
      },
      admin,
    );
    const product = snapshot.products.find((item) => item.sku === 'COMPRA-1');
    snapshot = database.createSupplier(
      {
        legalName: 'Fornecedor Industrial Ltda.',
        tradeName: 'Fornecedor Industrial',
        cnpj: '12345678000195',
        state: 'CE',
      },
      admin,
    );
    const supplier = snapshot.suppliers[0];
    const accessKey = '23261012345678000195550010000001231000001234';
    snapshot = database.registerPurchaseInvoice(
      {
        supplierId: supplier.id,
        accessKey,
        number: '123',
        series: '1',
        issueDate: '2026-10-15',
        entryDate: '2026-10-15',
        total: '28,00',
        source: 'XML',
        xmlFileName: 'nfe-123.xml',
        items: [
          {
            productId: product.id,
            supplierCode: 'ABC-10',
            description: 'Produto de compra',
            ncm: '19053100',
            cfop: '1102',
            unit: 'UN',
            quantity: '4',
            unitCost: '7,00',
          },
        ],
      },
      admin,
    );
    const updatedProduct = snapshot.products.find((item) => item.id === product.id);
    assert.equal(updatedProduct.stock, '14');
    assert.equal(updatedProduct.cost, '5.57');
    assert.equal(snapshot.purchaseInvoices[0].number, '123');
    assert.equal(snapshot.purchaseInvoices[0].items[0].quantity, '4');
    assert.ok(
      snapshot.inventoryMovements.some(
        (movement) => movement.type === 'PURCHASE' && movement.purchaseInvoiceNumber === '123',
      ),
    );
    assert.ok(snapshot.auditLog.some((entry) => entry.action === 'PURCHASE_INVOICE_POSTED'));
    assert.throws(
      () =>
        database.registerPurchaseInvoice(
          {
            supplierId: supplier.id,
            accessKey,
            number: '124',
            series: '1',
            issueDate: '2026-10-15',
            entryDate: '2026-10-15',
            total: '7,00',
            source: 'MANUAL',
            items: [
              {
                productId: product.id,
                description: 'Produto de compra',
                unit: 'UN',
                quantity: '1',
                unitCost: '7,00',
              },
            ],
          },
          admin,
        ),
      /chave de acesso já foi lançada/,
    );
    assert.equal(
      database.getSnapshot().products.find((item) => item.id === product.id).stock,
      '14',
    );
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('suspende, recupera e exige limpar a fila antes de fechar o caixa', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-suspended-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    database.bootstrapAdmin({
      name: 'Admin',
      companyName: 'Empresa de teste',
      username: 'admin',
      password: 'Teste@123',
    });
    let snapshot = database.createProduct({
      sku: 'FILA-1',
      barcode: '789000000004',
      name: 'Produto da fila',
      unit: 'UN',
      price: '15',
      stock: '10',
      itemType: 'RESALE',
      tracksInventory: 'on',
      ncm: '19053100',
      cfop: '5102',
      taxCode: '102',
    });
    const product = snapshot.products.find((item) => item.sku === 'FILA-1');
    database.openCash({ operatorName: 'Admin', openingAmount: '50' });
    snapshot = database.suspendSale({
      label: 'Mesa 04',
      operatorName: 'Admin',
      saleDiscount: '2',
      items: [{ productId: product.id, quantity: '2', discount: '1' }],
    });
    assert.equal(snapshot.suspendedSales.length, 1);
    assert.equal(snapshot.suspendedSales[0].total, '27.00');
    assert.throws(
      () => database.closeCash({ countedAmount: '50' }),
      /vendas suspensas antes de fechar/,
    );
    const recovered = database.resumeSuspendedSale({
      suspendedSaleId: snapshot.suspendedSales[0].id,
    });
    assert.equal(recovered.snapshot.suspendedSales.length, 0);
    assert.equal(recovered.suspendedSale.label, 'Mesa 04');
    assert.equal(recovered.suspendedSale.items[0].quantity, '2');
    assert.equal(recovered.suspendedSale.saleDiscount, '2.00');
    const closed = database.closeCash({ countedAmount: '50' });
    assert.equal(closed.summary.differenceAmount, '0.00');
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('registra devoluções parciais, recompõe estoque e desconta reembolso do caixa', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-return-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    database.bootstrapAdmin({
      name: 'Admin',
      companyName: 'Empresa de teste',
      username: 'admin',
      password: 'Teste@123',
    });
    let snapshot = database.createProduct({
      sku: 'DEV-1',
      barcode: '789000000005',
      name: 'Produto devolvível',
      unit: 'UN',
      price: '10',
      stock: '5',
      itemType: 'RESALE',
      tracksInventory: 'on',
      ncm: '19053100',
      cfop: '5102',
      taxCode: '102',
    });
    const product = snapshot.products.find((item) => item.sku === 'DEV-1');
    database.openCash({ operatorName: 'Admin', openingAmount: '100' });
    snapshot = database.finalizeSale({
      items: [{ productId: product.id, quantity: '3', discount: '0' }],
      saleDiscount: '3',
      payments: [{ method: 'CASH', amount: '27' }],
    }).snapshot;
    assert.equal(snapshot.products.find((item) => item.id === product.id).stock, '2');
    const saleItem = snapshot.recentSales[0].items[0];
    let result = database.registerSaleReturn({
      saleNumber: 1,
      operatorName: 'Admin',
      refundMethod: 'CASH',
      reason: 'Produto sem uso',
      items: [{ saleItemId: saleItem.id, quantity: '1' }],
    });
    assert.equal(result.saleReturn.total, '9.00');
    assert.equal(result.snapshot.products.find((item) => item.id === product.id).stock, '3');
    assert.equal(result.snapshot.recentSales[0].returnStatus, 'PARTIAL');
    result = database.registerSaleReturn({
      saleNumber: 1,
      operatorName: 'Admin',
      refundMethod: 'PIX',
      refundReference: 'PIX-ESTORNO-TESTE',
      reason: 'Restante devolvido',
      items: [{ saleItemId: saleItem.id, quantity: '2' }],
    });
    assert.equal(result.saleReturn.total, '18.00');
    assert.equal(result.snapshot.products.find((item) => item.id === product.id).stock, '5');
    assert.equal(result.snapshot.recentSales[0].returnStatus, 'FULL');
    assert.equal(result.snapshot.recentSales[0].returnedTotal, '27.00');
    assert.equal(database.listPendingSyncEvents().filter((event) =>
      event.eventType === 'SALE_RETURNED').length, 2);
    assert.throws(
      () =>
        database.registerSaleReturn({
          saleNumber: 1,
          operatorName: 'Admin',
          refundMethod: 'CASH',
          reason: 'Tentativa indevida',
          items: [{ saleItemId: saleItem.id, quantity: '1' }],
        }),
      /maior que o saldo/,
    );
    assert.throws(
      () => database.cancelSale({ saleNumber: 1, reason: 'Cancelamento indevido' }),
      /devolução registrada/,
    );
    const closed = database.closeCash({ countedAmount: '118' });
    assert.equal(closed.summary.expectedAmount, '118.00');
    assert.equal(closed.summary.cashReturns, '9.00');
    assert.equal(closed.summary.differenceAmount, '0.00');
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('divide pagamentos, registra cartão e limita o troco ao valor em dinheiro', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-split-payment-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    database.bootstrapAdmin({
      name: 'Admin',
      companyName: 'Empresa de teste',
      username: 'admin',
      password: 'Teste@123',
    });
    const snapshot = database.createProduct({
      sku: 'PAG-1',
      barcode: '789000000006',
      name: 'Produto pagamento misto',
      unit: 'UN',
      price: '100',
      stock: '3',
      itemType: 'RESALE',
      tracksInventory: 'on',
      ncm: '19053100',
      cfop: '5102',
      taxCode: '102',
    });
    const product = snapshot.products.find((item) => item.sku === 'PAG-1');
    database.openCash({ operatorName: 'Admin', openingAmount: '0' });
    const result = database.finalizeSale({
      items: [{ productId: product.id, quantity: '1', discount: '0' }],
      saleDiscount: '0',
      payments: [
        { method: 'PIX', amount: '30' },
        {
          method: 'CREDIT',
          amount: '50',
          installments: 2,
          cardBrand: 'Visa',
          authorizationCode: 'AUT123',
        },
        { method: 'CASH', amount: '30' },
      ],
    });
    assert.equal(result.receipt.total, '100.00');
    assert.equal(result.receipt.change, '10.00');
    const sale = result.snapshot.recentSales[0];
    assert.equal(sale.payments.length, 3);
    assert.deepEqual(
      sale.payments.find((payment) => payment.method === 'CREDIT'),
      {
        method: 'CREDIT',
        amount: '50.00',
        installments: 2,
        cardBrand: 'VISA',
        authorizationCode: 'AUT123',
        captureMode: 'EXTERNAL',
        provider: '',
        transactionId: '',
        nsu: '',
      },
    );
    const receipt = database.getSaleReceipt(1);
    assert.equal(receipt.payments[1].installments, 2);
    assert.equal(receipt.payments[1].cardBrand, 'VISA');
    assert.throws(
      () =>
        database.finalizeSale({
          items: [{ productId: product.id, quantity: '1', discount: '0' }],
          saleDiscount: '0',
          payments: [{ method: 'PIX', amount: '110' }],
        }),
      /Troco só pode ser concedido/,
    );
    const external = database.finalizeSale({
      items: [{ productId: product.id, quantity: '1', discount: '0' }],
      saleDiscount: '0',
      payments: [{ method: 'CREDIT', amount: '100', installments: 2, captureMode: 'EXTERNAL' }],
    });
    assert.equal(external.snapshot.recentSales[0].payments[0].captureMode, 'EXTERNAL');
    assert.equal(external.snapshot.recentSales[0].payments[0].cardBrand, '');
    const closed = database.closeCash({ countedAmount: '20' });
    assert.equal(closed.summary.expectedAmount, '20.00');
    assert.equal(closed.summary.differenceAmount, '0.00');
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('autoriza TEF em homologação e impede reutilização da transação', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-tef-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    database.bootstrapAdmin({
      name: 'Admin',
      companyName: 'Empresa de teste',
      username: 'admin',
      password: 'Teste@123',
    });
    const snapshot = database.createProduct({
      sku: 'TEF-1',
      barcode: '789000000007',
      name: 'Produto TEF',
      unit: 'UN',
      price: '60',
      stock: '2',
      itemType: 'RESALE',
      tracksInventory: 'on',
      ncm: '19053100',
      cfop: '5102',
      taxCode: '102',
    });
    const product = snapshot.products.find((item) => item.sku === 'TEF-1');
    database.openCash({ operatorName: 'Admin', openingAmount: '0' });
    assert.equal(database.getTefStatus().ready, true);
    const authorization = database.authorizeTefPayment({
      method: 'CREDIT',
      amount: '60',
      installments: 3,
    });
    assert.equal(authorization.approved, true);
    const sale = database.finalizeSale({
      items: [{ productId: product.id, quantity: '1', discount: '0' }],
      saleDiscount: '0',
      payments: [
        {
          method: 'CREDIT',
          amount: '60',
          installments: 3,
          captureMode: 'TEF',
          transactionId: authorization.transactionId,
        },
      ],
    });
    const payment = sale.snapshot.recentSales[0].payments[0];
    assert.equal(payment.captureMode, 'TEF');
    assert.equal(payment.provider, 'SIMULATOR');
    assert.equal(payment.cardBrand, 'SIMULADA');
    assert.equal(payment.nsu, authorization.nsu);
    assert.throws(
      () =>
        database.finalizeSale({
          items: [{ productId: product.id, quantity: '1', discount: '0' }],
          saleDiscount: '0',
          payments: [
            {
              method: 'CREDIT',
              amount: '60',
              installments: 3,
              captureMode: 'TEF',
              transactionId: authorization.transactionId,
            },
          ],
        }),
      /Autorize este cartão no TEF/,
    );
    const configured = database.savePaymentSettings({
      externalEnabled: true,
      tefEnabled: true,
      tefProvider: 'PAYGO',
      tefEnvironment: 'PRODUCTION',
    });
    assert.equal(configured.paymentSettings.tefProvider, 'PAYGO');
    assert.equal(database.getTefStatus().ready, false);
    assert.throws(
      () => database.authorizeTefPayment({ method: 'DEBIT', amount: '10' }),
      /conector PayGo precisa ser instalado/,
    );
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('aplica perfil tributário por empresa e calcula a simulação local do produto', () => {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'pdv-fiscal-profile-test-'));
  const database = createPdvDatabase(path.join(temporaryDirectory, 'pdv.sqlite'));
  try {
    const admin = database.bootstrapAdmin({
      name: 'Administrador fiscal',
      companyName: 'Empresa fiscal',
      username: 'fiscal.admin',
      password: 'Teste@123',
    });
    let snapshot = database.createFiscalProfile(
      {
        name: 'Revenda Simples',
        description: 'Mercadorias tributadas para revenda',
        taxRegime: 'SIMPLES_NACIONAL',
        merchandiseOrigin: '0',
        cest: '',
        cfopInternal: '5102',
        cfopInterstate: '6102',
        icmsCode: '102',
        icmsRate: '12,00',
        pisCode: '49',
        pisRate: '1,65',
        cofinsCode: '49',
        cofinsRate: '7,60',
        ipiCode: '53',
        ipiRate: '0,00',
        reformEnabled: true,
        rtcCst: '000',
        taxClassification: '000001',
        ibsStateRate: '0,10',
        ibsMunicipalRate: '0,05',
        cbsRate: '0,90',
        selectiveTaxRate: '0,00',
      },
      admin,
    );
    const profile = snapshot.fiscalProfiles[0];
    assert.equal(profile.name, 'Revenda Simples');
    assert.equal(profile.icmsRate, '12.00');

    snapshot = database.createProduct(
      {
        sku: 'FISCAL-1',
        barcode: '789000000088',
        name: 'Produto com regra fiscal',
        unit: 'UN',
        price: '100,00',
        stock: '1',
        itemType: 'RESALE',
        tracksInventory: 'on',
        ncm: '19053100',
        cest: '1704900',
        cfop: '5102',
        taxCode: '102',
        fiscalProfileId: profile.id,
      },
      admin,
    );
    const product = snapshot.products.find((item) => item.sku === 'FISCAL-1');
    assert.equal(product.fiscalProfileName, 'Revenda Simples');
    assert.equal(product.cest, '1704900');
    assert.equal(product.taxPreview.icmsAmount, '12.00');
    assert.equal(product.taxPreview.pisAmount, '1.65');
    assert.equal(product.taxPreview.cofinsAmount, '7.60');
    assert.equal(product.taxPreview.reformEnabled, true);
    assert.equal(product.taxPreview.rtcCst, '000');
    assert.equal(product.taxPreview.cbsAmount, '0.90');
    assert.equal(product.taxPreview.totalAmount, '22.30');

    database.saveCompany(
      {
        legalName: 'Empresa fiscal LTDA',
        tradeName: 'Empresa fiscal',
        cnpj: '12345678000199',
        stateRegistration: '123456789',
        state: 'CE',
        taxRegime: 'SIMPLES_NACIONAL',
        nfceSeries: 1,
        nextNfceNumber: 1,
        environment: 'HOMOLOGATION',
      },
      admin,
    );
    snapshot = database.createCustomer({
      name: 'Cliente interestadual',
      document: '12345678901',
      state: 'SP',
      taxpayerIndicator: 'NON_TAXPAYER',
    });
    const customer = snapshot.customers.find((item) => item.name === 'Cliente interestadual');
    database.openCash({ operatorName: admin.name, openingAmount: '0' });
    snapshot = database.finalizeSale({
      items: [{ productId: product.id, quantity: '1', discount: '0' }],
      customerId: customer.id,
      saleDiscount: '0',
      payments: [{ method: 'PIX', amount: '100' }],
    }).snapshot;
    const fiscalSnapshot = snapshot.recentSales[0].items[0].fiscal;
    assert.equal(fiscalSnapshot.complete, true);
    assert.equal(fiscalSnapshot.cfop, '6102');
    assert.equal(fiscalSnapshot.profileName, 'Revenda Simples');
    assert.equal(fiscalSnapshot.icmsAmount, '12.00');
    assert.equal(fiscalSnapshot.cbsAmount, '0.90');
    assert.equal(fiscalSnapshot.totalTax, '22.30');
    assert.equal(snapshot.fiscalDocuments.length, 1);
    assert.equal(snapshot.fiscalDocuments[0].status, 'READY_FOR_INTEGRATION');
    const draft = database.getFiscalDraft(snapshot.fiscalDocuments[0].id);
    assert.match(draft.xml, /Rascunho local não assinado/);
    assert.match(draft.xml, /<cbs>0\.90<\/cbs>/);

    database.saveCompany(
      {
        legalName: 'Empresa fiscal LTDA',
        tradeName: 'Empresa fiscal',
        cnpj: '12345678000199',
        stateRegistration: '',
        state: 'CE',
        taxRegime: 'SIMPLES_NACIONAL',
        nfceSeries: 1,
        nextNfceNumber: 2,
        environment: 'HOMOLOGATION',
      },
      admin,
    );
    let revalidation = database.revalidateFiscalQueue(admin);
    assert.equal(revalidation.summary.pending, 1);
    assert.equal(revalidation.snapshot.fiscalDocuments[0].number, 1);
    assert.equal(revalidation.snapshot.recentSales[0].items[0].fiscal.totalTax, '22.30');
    database.saveCompany(
      {
        legalName: 'Empresa fiscal LTDA',
        tradeName: 'Empresa fiscal',
        cnpj: '12345678000199',
        stateRegistration: '123456789',
        state: 'CE',
        taxRegime: 'SIMPLES_NACIONAL',
        nfceSeries: 1,
        nextNfceNumber: 2,
        environment: 'HOMOLOGATION',
      },
      admin,
    );
    revalidation = database.revalidateFiscalQueue(admin);
    assert.equal(revalidation.summary.ready, 1);
    assert.equal(revalidation.snapshot.fiscalDocuments[0].number, 1);
    assert.equal(revalidation.snapshot.fiscalAudit.summary.documentsReady, 1);
    const exportedProducts = database.getExportRows('PRODUCTS');
    const exportedSales = database.getExportRows('SALES');
    assert.equal(exportedProducts[0].codigo_barras, '789000000088');
    assert.equal(exportedProducts[0].preco, '100.00');
    assert.equal(exportedSales[0].venda, 1);
    assert.equal(exportedSales[0].total, '100.00');
    assert.throws(() => database.getExportRows('UNKNOWN'), /exportação inválido/);

    snapshot = database.setFiscalProfileActive({ profileId: profile.id, active: false }, admin);
    const pending = snapshot.products.find((item) => item.sku === 'FISCAL-1');
    assert.equal(pending.fiscalProfileActive, false);
    assert.equal(pending.taxPreview.configured, false);
    assert.equal(snapshot.recentSales[0].items[0].fiscal.totalTax, '22.30');
    assert.throws(
      () =>
        database.createFiscalProfile(
          {
            name: 'Inválido',
            taxRegime: 'SIMPLES_NACIONAL',
            merchandiseOrigin: '0',
            cfopInternal: '5102',
            cfopInterstate: '6102',
            icmsCode: '10',
            pisCode: '49',
            cofinsCode: '49',
            ipiCode: '53',
          },
          admin,
        ),
      /CSOSN deve possuir 3 dígitos/,
    );
  } finally {
    database.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});
