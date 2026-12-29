import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
  Boxes,
  Minus,
  PackagePlus,
  Plus,
  ReceiptText,
  Search,
  ShoppingBasket,
  Trash2,
  Users,
  Landmark,
  ShieldCheck,
  Building2,
  LogOut,
  Printer,
  RefreshCw,
  FileCheck2,
  ChartNoAxesColumn,
  DatabaseBackup,
  CreditCard,
  Pause,
  History,
  RotateCcw,
  ScrollText,
  Truck,
  FileInput,
  Settings2,
  Download,
  Upload,
  KeyRound,
  ScanBarcode,
  CalendarClock,
  HandCoins,
  FileLock2,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

type View =
  | 'pos'
  | 'products'
  | 'customers'
  | 'purchases'
  | 'sales'
  | 'receivables'
  | 'finance'
  | 'inventory'
  | 'cash'
  | 'fiscal'
  | 'audit'
  | 'operators'
  | 'company'
  | 'license'
  | 'printing'
  | 'payments'
  | 'reports'
  | 'deployment'
  | 'offers'
  | 'backup';
type Promotion = { id: string; name: string; scope: 'PRODUCT' | 'CATEGORY'; target: string; rate: string; startsOn: string; endsOn: string; active: boolean };
type Permission =
  | 'POS_SALE'
  | 'CASH_MANAGE'
  | 'CUSTOMER_MANAGE'
  | 'CUSTOMER_PRIVACY'
  | 'SALES_VIEW'
  | 'SALES_OVERRIDE'
  | 'RECEIVABLE_MANAGE'
  | 'PRODUCT_MANAGE'
  | 'INVENTORY_MANAGE'
  | 'PURCHASE_MANAGE'
  | 'FINANCE_MANAGE'
  | 'FISCAL_MANAGE'
  | 'REPORT_VIEW'
  | 'AUDIT_VIEW'
  | 'COMPANY_MANAGE'
  | 'SETTINGS_MANAGE'
  | 'DEPLOYMENT_MANAGE'
  | 'BACKUP_MANAGE';
export type SessionUser = {
  id: string;
  name: string;
  username: string;
  role: 'ADMIN' | 'CASHIER';
  permissions: string[];
  twoFactorEnabled: boolean;
  organizationId: string;
  organizationCode: string;
  organizationName: string;
  ownerAdminId: string;
  installationId: string;
  licenseStatus: string;
  licenseExpiresAt: string;
};
type SecurityStatus = {
  lastBackupAt: string | null;
  lastFileName: string | null;
  backupCount: number;
  encrypted: boolean;
  retention: number;
  loginAttemptLimit: number;
  loginLockMinutes: number;
  sessionTimeoutMinutes: number;
  isolation: 'ORGANIZATION';
};
type DeploymentStatus = {
  appVersion: string;
  osProtection: boolean;
  externalBackupDirectory: string;
  updateManifestUrl: string;
  updateChannel: 'STABLE' | 'BETA';
  automaticUpdateCheck: boolean;
  certificate: null | {
    fileName: string;
    fingerprintSha256: string;
    importedAt: string;
    protectedByOs: boolean;
    subject: string;
    issuer: string;
    serialNumber: string;
    validFrom: string;
    validUntil: string;
    thumbprint: string;
  };
  tef: { ready: boolean; provider: string; message: string };
  sync: { pendingCount: number; deferredCount: number; oldestPendingAt: string | null;
    lastAttemptAt: string | null };
};
type ItemType = 'RESALE' | 'RAW_MATERIAL' | 'FINISHED_GOOD' | 'CONSUMABLE' | 'SERVICE';
type FiscalProfile = {
  id: string;
  name: string;
  description: string;
  taxRegime: 'SIMPLES_NACIONAL' | 'NORMAL';
  merchandiseOrigin: string;
  cest: string;
  cfopInternal: string;
  cfopInterstate: string;
  icmsCode: string;
  icmsRate: string;
  icmsBaseReduction: string;
  icmsStRate: string;
  fcpRate: string;
  difalRate: string;
  pisCode: string;
  pisRate: string;
  cofinsCode: string;
  cofinsRate: string;
  ipiCode: string;
  ipiRate: string;
  reformEnabled: boolean;
  rtcCst: string;
  taxClassification: string;
  ibsStateRate: string;
  ibsMunicipalRate: string;
  cbsRate: string;
  selectiveTaxRate: string;
  active: boolean;
};
type Product = {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  unit: string;
  price: string;
  cost: string;
  margin: number;
  stock: string;
  minimumStock: string;
  itemType: ItemType;
  tracksInventory: boolean;
  category: string;
  brand: string;
  location: string;
  active: boolean;
  ncm: string;
  cest: string;
  cfop: string;
  taxCode: string;
  fiscalProfileId: string;
  fiscalProfileName: string;
  fiscalProfileActive: boolean;
  taxPreview: {
    configured: boolean;
    taxRegime: string;
    merchandiseOrigin: string;
    cfopInternal: string;
    cfopInterstate: string;
    icmsCode: string;
    icmsRate: string;
    icmsAmount: string;
    icmsBaseReduction: string;
    icmsStRate: string;
    icmsStAmount: string;
    fcpRate: string;
    fcpAmount: string;
    difalRate: string;
    difalAmount: string;
    pisCode: string;
    pisRate: string;
    pisAmount: string;
    cofinsCode: string;
    cofinsRate: string;
    cofinsAmount: string;
    ipiCode: string;
    ipiRate: string;
    ipiAmount: string;
    reformEnabled: boolean;
    rtcCst: string;
    taxClassification: string;
    ibsStateRate: string;
    ibsStateAmount: string;
    ibsMunicipalRate: string;
    ibsMunicipalAmount: string;
    cbsRate: string;
    cbsAmount: string;
    selectiveTaxRate: string;
    selectiveTaxAmount: string;
    totalAmount: string;
  };
};
type Supplier = {
  id: string;
  legalName: string;
  tradeName: string;
  cnpj: string;
  stateRegistration: string;
  phone: string;
  email: string;
  street: string;
  number: string;
  district: string;
  city: string;
  state: string;
  zipCode: string;
  active: boolean;
};
type PurchaseDraftItem = {
  id: string;
  productId: string;
  supplierCode: string;
  barcode: string;
  description: string;
  ncm: string;
  cfop: string;
  unit: string;
  quantity: string;
  unitCost: string;
};
type PurchaseInvoiceInput = {
  supplierId: string;
  accessKey: string;
  number: string;
  series: string;
  issueDate: string;
  entryDate: string;
  total: string;
  source: 'MANUAL' | 'XML';
  xmlFileName: string;
  notes: string;
  items: PurchaseDraftItem[];
};
type RecentSale = {
  number: number;
  total: string;
  paid: string;
  change: string;
  completedAt: string;
  operatorName: string;
  discount: string;
  status: 'COMPLETED' | 'CANCELLED';
  customerName: string;
  customerDocument: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  cancellationRefundMethod: '' | 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT';
  cancellationRefund: string;
  cancellationRefundReference: string;
  returnedTotal: string;
  returnStatus: 'NONE' | 'PARTIAL' | 'FULL';
  items: {
    id: string;
    productId: string;
    name: string;
    sku: string;
    barcode: string;
    unit: string;
    quantity: string;
    unitPrice: string;
    total: string;
    returnedQuantity: string;
    returnableQuantity: string;
  }[];
  payments: {
    method: PaymentMethod;
    amount: string;
    installments: number;
    cardBrand: string;
    authorizationCode: string;
    captureMode: 'EXTERNAL' | 'TEF';
    provider: string;
    transactionId: string;
    nsu: string;
  }[];
  returns: {
    number: number;
    method: PaymentMethod;
    total: string;
    reason: string;
    operatorName: string;
    createdAt: string;
  }[];
};
type SuspendedSale = {
  id: string;
  label: string;
  customerId: string;
  customerName: string;
  itemCount: number;
  total: string;
  operatorName: string;
  createdAt: string;
};
type Snapshot = {
  promotions: Promotion[];
  loyaltyEarnRate: string;
  pendingOperations: { suspendedSales: number; fiscalConfiguration: number; fiscalReady: number };
  cashSession: null | {
    id: string;
    operatorName: string;
    openingAmount: string;
    openedAt: string;
    status: 'OPEN';
  };
  cashSummary: null | {
    salesCount: number;
    salesTotal: string;
    cashSales: string;
    nonCashSales: string;
    receivableCash: string;
    cashReturns: string;
    change: string;
    supplies: string;
    withdrawals: string;
    expectedAmount: string | null;
    suspendedSales: number;
  };
  cashClosings: {
    id: string;
    operatorName: string;
    openingAmount: string;
    openedAt: string;
    closedAt: string;
    countedAmount: string;
    expectedAmount: string;
    differenceAmount: string;
    variationAmount: string;
    status: 'MATCH' | 'SURPLUS' | 'SHORTAGE';
  }[];
  products: Product[];
  recentSales: RecentSale[];
  suspendedSales: SuspendedSale[];
  customers: {
    id: string;
    name: string;
    document: string;
    phone: string;
    email: string;
    state: string;
    taxpayerIndicator: 'TAXPAYER' | 'EXEMPT' | 'NON_TAXPAYER';
    anonymizedAt: string;
    cashbackBalance: string;
  }[];
  cashMovements: {
    id: string;
    type: 'SUPPLY' | 'WITHDRAWAL';
    amount: string;
    reason: string;
    createdAt: string;
  }[];
  cashEvents: {
    id: string;
    type: 'SUPPLY' | 'WITHDRAWAL' | 'RETURN';
    amount: string;
    reason: string;
    createdAt: string;
  }[];
  receivables: {
    id: string;
    saleNumber: number;
    customerId: string;
    customerName: string;
    customerDocument: string;
    installmentNumber: number;
    dueDate: string;
    amount: string;
    paid: string;
    outstanding: string;
    status: 'OPEN' | 'PARTIAL' | 'PAID' | 'CANCELLED';
    overdue: boolean;
    createdAt: string;
  }[];
  users: {
    id: string;
    name: string;
    username: string;
    role: 'ADMIN' | 'CASHIER';
    active: boolean;
    organizationId: string;
    createdByUserId: string;
    createdByName: string;
    createdAt: string;
    lastLoginAt: string | null;
    passwordChangedAt: string | null;
    permissions: string[];
    twoFactorEnabled: boolean;
    twoFactorConfirmedAt: string | null;
  }[];
  inventoryMovements: {
    id: string;
    productId: string;
    productName: string;
    sku: string;
    unit: string;
    type: 'OPENING' | 'ADJUSTMENT' | 'SALE' | 'PURCHASE';
    quantity: string;
    balanceAfter: string;
    reason: string;
    saleNumber: number | null;
    purchaseInvoiceNumber: string;
    createdAt: string;
  }[];
  auditLog: {
    id: string;
    action: string;
    actorName: string;
    targetType: string;
    targetId: string;
    details: Record<string, string | number | boolean>;
    createdAt: string;
  }[];
  auditIntegrity: { valid: boolean; verifiedEntries: number; legacyEntries: number };
  payables: {
    id: string;
    supplierId: string;
    supplierName: string;
    description: string;
    category: string;
    documentNumber: string;
    dueDate: string;
    amount: string;
    paid: string;
    outstanding: string;
    status: 'OPEN' | 'PARTIAL' | 'PAID' | 'CANCELLED';
    overdue: boolean;
    notes: string;
    createdAt: string;
  }[];
  suppliers: Supplier[];
  purchaseInvoices: {
    id: string;
    supplierId: string;
    supplierName: string;
    supplierCnpj: string;
    accessKey: string;
    number: string;
    series: string;
    issueDate: string;
    entryDate: string;
    total: string;
    source: 'MANUAL' | 'XML';
    xmlFileName: string;
    notes: string;
    createdByName: string;
    createdAt: string;
    items: {
      id: string;
      productId: string;
      productName: string;
      sku: string;
      supplierCode: string;
      description: string;
      ncm: string;
      cfop: string;
      unit: string;
      quantity: string;
      unitCost: string;
      total: string;
    }[];
  }[];
  fiscalProfiles: FiscalProfile[];
  fiscalDocuments: {
    id: string;
    saleNumber: number;
    model: string;
    series: number;
    number: number;
    environment: string;
    status: string;
    schemaVersion: string;
    validation: string[];
    total: string;
    accessKey: string;
    protocol: string;
    createdAt: string;
    updatedAt: string;
  }[];
  fiscalAudit: {
    companyChecks: { label: string; ok: boolean }[];
    productPending: { id: string; sku: string; name: string; pending: string[] }[];
    summary: {
      companyPending: number;
      productPending: number;
      documentsPending: number;
      documentsReady: number;
    };
  };
  company: Record<string, string | number>;
  printSettings: { printerName: string; paperWidth: number; autoPrint: boolean };
  paymentSettings: {
    externalEnabled: boolean;
    tefEnabled: boolean;
    tefProvider: 'SIMULATOR' | 'PAYGO';
    tefEnvironment: 'HOMOLOGATION' | 'PRODUCTION';
  };
};
type CartItem = Product & { quantity: number; discount: number };
type ScannerFeedback = {
  kind: 'success' | 'error';
  code: string;
  productName: string;
  quantity: number;
  timestamp: number;
};
type Dialog =
  | null
  | 'open-cash'
  | 'close-cash'
  | 'product'
  | 'quick-product'
  | 'edit-product'
  | 'stock'
  | 'product-labels'
  | 'payment'
  | 'customer'
  | 'supplier'
  | 'purchase-invoice'
  | 'cash-movement'
  | 'fiscal'
  | 'tax-profile'
  | 'scanner-test'
  | 'cancel-sale'
  | 'suspend-sale'
  | 'suspended-sales'
  | 'create-quotation'
  | 'quotations'
  | 'return-sale'
  | 'discount'
  | 'item-discount'
  | 'user'
  | 'user-permissions'
  | 'reset-user-password'
  | 'enable-two-factor'
  | 'disable-two-factor'
  | 'settle-receivable'
  | 'payable'
  | 'settle-payable'
  | 'cancel-payable'
  | 'anonymize-customer';
type PaymentMethod = 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT' | 'STORE_CREDIT';
type PaymentDraft = {
  id: number;
  method: PaymentMethod;
  amount: string;
  installments: number;
  cardBrand: string;
  authorizationCode: string;
  captureMode: 'EXTERNAL' | 'TEF';
  transactionId: string;
  nsu: string;
  tefApproved: boolean;
  firstDueDate: string;
};
type PrinterInfo = {
  name: string;
  displayName: string;
  description: string;
  isDefault: boolean;
  status: number;
  statusLabel: string;
  statusKind: 'ready' | 'busy' | 'attention';
};
type Reports = {
  period: { from: string; to: string };
  summary: {
    sales: number;
    gross: string;
    discounts: string;
    averageTicket: string;
    estimatedMargin: string;
    cancelledSales: number;
    cancelledTotal: string;
  };
  payments: { method: PaymentMethod; total: string }[];
  products: { name: string; sku: string; quantity: string; total: string }[];
  daily: { date: string; count: number; total: string }[];
  lowStock: { name: string; sku: string; unit: string; stock: string; minimumStock: string }[];
  dormantProducts: { name: string; sku: string; stock: string; unit: string }[];
  abc: { name: string; sku: string; quantity: string; total: string; class: string }[];
};

const emptySnapshot: Snapshot = {
  promotions: [],
  loyaltyEarnRate: '5.00',
  pendingOperations: { suspendedSales: 0, fiscalConfiguration: 0, fiscalReady: 0 },
  cashSession: null,
  cashSummary: null,
  cashClosings: [],
  products: [],
  recentSales: [],
  suspendedSales: [],
  customers: [],
  cashMovements: [],
  cashEvents: [],
  receivables: [],
  users: [],
  inventoryMovements: [],
  auditLog: [],
  auditIntegrity: { valid: true, verifiedEntries: 0, legacyEntries: 0 },
  payables: [],
  suppliers: [],
  purchaseInvoices: [],
  fiscalProfiles: [],
  fiscalDocuments: [],
  fiscalAudit: {
    companyChecks: [],
    productPending: [],
    summary: { companyPending: 0, productPending: 0, documentsPending: 0, documentsReady: 0 },
  },
  company: {},
  printSettings: { printerName: '', paperWidth: 80, autoPrint: false },
  paymentSettings: {
    externalEnabled: true,
    tefEnabled: true,
    tefProvider: 'SIMULATOR',
    tefEnvironment: 'HOMOLOGATION',
  },
};
const money = (value: number | string) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value));
const numberValue = (value: string) => Number(value.replace(',', '.')) || 0;
const currencyNumber = (value: string) => {
  const clean = String(value ?? '').replace(/R\$|\s/g, '');
  const separator = Math.max(clean.lastIndexOf(','), clean.lastIndexOf('.'));
  const integerPart = separator >= 0 ? clean.slice(0, separator) : clean;
  const decimalPart = separator >= 0 ? clean.slice(separator + 1) : '';
  return (
    Number(`${integerPart.replace(/\D/g, '') || '0'}.${decimalPart.replace(/\D/g, '') || '0'}`) || 0
  );
};
const currencyText = (value: number | string) =>
  (typeof value === 'number' ? value : currencyNumber(value)).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const dateTime = (value: string) =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(value),
  );
const scannerTone = (kind: 'success' | 'error') => {
  try {
    const context = new AudioContext();
    const frequencies = kind === 'success' ? [880] : [260, 190];
    frequencies.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + index * 0.11;
      oscillator.type = 'square';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.045, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.08);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.09);
    });
    window.setTimeout(() => void context.close(), frequencies.length * 130 + 100);
  } catch {
    // Alguns dispositivos bloqueiam áudio até a primeira interação; o retorno visual permanece.
  }
};
const auditActionName = (action: string) =>
  ({
    USER_CREATED: 'Usuário criado',
    USER_ACTIVATED: 'Usuário ativado',
    USER_DEACTIVATED: 'Usuário desativado',
    USER_PASSWORD_RESET: 'Senha redefinida',
    USER_PERMISSIONS_UPDATED: 'Permissões atualizadas',
    USER_2FA_ENABLED: 'Segundo fator ativado',
    USER_2FA_DISABLED: 'Segundo fator desativado',
    USER_2FA_RESET: 'Segundo fator removido pelo administrador',
    PRODUCT_CREATED: 'Produto criado',
    PRODUCT_UPDATED: 'Produto atualizado',
    PRODUCT_ACTIVATED: 'Produto ativado',
    PRODUCT_DEACTIVATED: 'Produto desativado',
    PRODUCT_FISCAL_UPDATED: 'Fiscal do produto atualizado',
    FISCAL_PROFILE_CREATED: 'Perfil tributário criado',
    FISCAL_PROFILE_ACTIVATED: 'Perfil tributário ativado',
    FISCAL_PROFILE_DEACTIVATED: 'Perfil tributário desativado',
    STOCK_ADJUSTED: 'Estoque ajustado',
    SUPPLIER_CREATED: 'Fornecedor criado',
    SUPPLIER_ACTIVATED: 'Fornecedor ativado',
    SUPPLIER_DEACTIVATED: 'Fornecedor desativado',
    PURCHASE_INVOICE_POSTED: 'Entrada fiscal confirmada',
    COMPANY_UPDATED: 'Empresa atualizada',
    PRINT_SETTINGS_UPDATED: 'Impressão atualizada',
    PAYMENT_SETTINGS_UPDATED: 'Pagamentos atualizados',
    LICENSE_ACTIVATED: 'Licença ativada',
    COMMERCIAL_LICENSE_ACTIVATED: 'Licença comercial ativada',
    PAYABLE_CREATED: 'Conta criada',
    PAYABLE_SETTLED: 'Conta paga',
    PAYABLE_CANCELLED: 'Conta cancelada',
    CUSTOMER_ANONYMIZED: 'Cliente anonimizado',
  })[action] ?? action;
const auditTargetName = (targetType: string) =>
  ({
    USER: 'Usuário',
    PRODUCT: 'Produto',
    SUPPLIER: 'Fornecedor',
    PURCHASE_INVOICE: 'Nota de entrada',
    FISCAL_PROFILE: 'Perfil tributário',
    COMPANY: 'Empresa',
    SETTINGS: 'Configuração',
    PAYABLE: 'Conta a pagar',
    CUSTOMER: 'Cliente',
  })[targetType] ?? targetType;
const auditDetails = (entry: Snapshot['auditLog'][number]) => {
  const details = entry.details;
  if (entry.action === 'STOCK_ADJUSTED')
    return `${details.name || details.sku || 'Produto'} · ${details.direction === 'REMOVE' ? 'saída' : 'entrada'} de ${details.quantity} · saldo ${details.balanceAfter}${details.reason ? ` · ${details.reason}` : ''}`;
  if (details.name || details.username)
    return `${details.name || details.username}${details.sku ? ` · SKU ${details.sku}` : ''}`;
  if (entry.action === 'COMPANY_UPDATED')
    return String(details.tradeName || details.legalName || '');
  if (entry.action === 'PRINT_SETTINGS_UPDATED')
    return `${details.printerName || 'Impressora não selecionada'} · ${details.paperWidth} mm`;
  if (entry.action === 'PAYMENT_SETTINGS_UPDATED')
    return `Avulso ${details.externalEnabled ? 'ativo' : 'inativo'} · TEF ${details.tefEnabled ? 'ativo' : 'inativo'}`;
  if (entry.action.startsWith('SUPPLIER_'))
    return `${details.legalName || 'Fornecedor'}${details.cnpj ? ` · CNPJ ${details.cnpj}` : ''}`;
  if (entry.action === 'PURCHASE_INVOICE_POSTED')
    return `NF-e ${details.number}/${details.series} · ${details.supplier} · ${money(String(details.total || '0'))}`;
  if (entry.action.startsWith('PAYABLE_'))
    return `${details.description || ''}${details.amount ? ` · ${money(String(details.amount))}` : ''}${details.method ? ` · ${details.method}` : ''}`;
  if (entry.action === 'CUSTOMER_ANONYMIZED') return String(details.reason || 'Solicitação LGPD');
  return '';
};
const xmlElementText = (element: Element, localName: string) =>
  Array.from(element.getElementsByTagName('*'))
    .find((child) => child.localName === localName)
    ?.textContent?.trim() ?? '';
function parseNfeXml(content: string, fileName: string) {
  const document = new DOMParser().parseFromString(content, 'application/xml');
  if (document.querySelector('parsererror')) throw new Error('O arquivo XML está malformado.');
  const all = Array.from(document.getElementsByTagName('*'));
  const infNfe = all.find((element) => element.localName === 'infNFe');
  const ide = all.find((element) => element.localName === 'ide');
  const emit = all.find((element) => element.localName === 'emit');
  if (!infNfe || !ide || !emit) throw new Error('O arquivo não contém uma NF-e válida.');
  const accessKey =
    (infNfe.getAttribute('Id') || '').replace(/^NFe/, '').replace(/\D/g, '') ||
    xmlElementText(document.documentElement, 'chNFe').replace(/\D/g, '');
  const issueDateText = xmlElementText(ide, 'dhEmi') || xmlElementText(ide, 'dEmi');
  const totalNode = all.find((element) => element.localName === 'ICMSTot');
  const items: PurchaseDraftItem[] = all
    .filter((element) => element.localName === 'det')
    .map((det, index) => {
      const productNode = Array.from(det.getElementsByTagName('*')).find(
        (element) => element.localName === 'prod',
      );
      if (!productNode) throw new Error(`O item ${index + 1} da NF-e não possui dados de produto.`);
      return {
        id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${index}`,
        productId: '',
        supplierCode: xmlElementText(productNode, 'cProd'),
        barcode: xmlElementText(productNode, 'cEAN').replace(/SEM GTIN/i, ''),
        description: xmlElementText(productNode, 'xProd'),
        ncm: xmlElementText(productNode, 'NCM'),
        cfop: xmlElementText(productNode, 'CFOP'),
        unit: xmlElementText(productNode, 'uCom') || 'UN',
        quantity: xmlElementText(productNode, 'qCom') || '1',
        unitCost: currencyText(xmlElementText(productNode, 'vUnCom') || '0'),
      };
    });
  if (!items.length) throw new Error('A NF-e não possui itens para entrada.');
  return {
    fileName,
    accessKey,
    number: xmlElementText(ide, 'nNF'),
    series: xmlElementText(ide, 'serie') || '1',
    issueDate: issueDateText.slice(0, 10),
    total: currencyText(totalNode ? xmlElementText(totalNode, 'vNF') : '0'),
    supplierCnpj: xmlElementText(emit, 'CNPJ').replace(/\D/g, ''),
    supplierName: xmlElementText(emit, 'xNome'),
    items,
  };
}
const permissionGroups: { title: string; items: { id: Permission; label: string }[] }[] = [
  {
    title: 'Operação',
    items: [
      { id: 'POS_SALE', label: 'Realizar vendas' },
      { id: 'CASH_MANAGE', label: 'Abrir, fechar e movimentar caixa' },
      { id: 'CUSTOMER_MANAGE', label: 'Cadastrar clientes' },
      { id: 'SALES_VIEW', label: 'Consultar vendas' },
      { id: 'RECEIVABLE_MANAGE', label: 'Receber crediário' },
      { id: 'SALES_OVERRIDE', label: 'Cancelar e devolver vendas' },
    ],
  },
  {
    title: 'Cadastros e gestão',
    items: [
      { id: 'PRODUCT_MANAGE', label: 'Gerenciar produtos' },
      { id: 'INVENTORY_MANAGE', label: 'Movimentar estoque' },
      { id: 'PURCHASE_MANAGE', label: 'Fornecedores e entradas fiscais' },
      { id: 'FINANCE_MANAGE', label: 'Contas a pagar' },
      { id: 'FISCAL_MANAGE', label: 'Configuração fiscal' },
      { id: 'REPORT_VIEW', label: 'Relatórios e exportações' },
      { id: 'CUSTOMER_PRIVACY', label: 'Dados pessoais e LGPD' },
    ],
  },
  {
    title: 'Configuração',
    items: [
      { id: 'AUDIT_VIEW', label: 'Consultar auditoria' },
      { id: 'COMPANY_MANAGE', label: 'Dados da empresa' },
      { id: 'SETTINGS_MANAGE', label: 'Impressão e pagamentos' },
      { id: 'DEPLOYMENT_MANAGE', label: 'Implantação e atualizações' },
      { id: 'BACKUP_MANAGE', label: 'Backup e restauração' },
    ],
  },
];
const defaultCashierPermissions: Permission[] = [
  'POS_SALE',
  'CASH_MANAGE',
  'CUSTOMER_MANAGE',
  'SALES_VIEW',
  'RECEIVABLE_MANAGE',
];
const navigation = [
  {
    id: 'pos' as const,
    label: 'Frente de caixa',
    icon: ShoppingBasket,
    group: 'Operação',
    permission: 'POS_SALE' as Permission,
  },
  {
    id: 'cash' as const,
    label: 'Caixa',
    icon: Banknote,
    group: 'Operação',
    permission: 'CASH_MANAGE' as Permission,
  },
  {
    id: 'sales' as const,
    label: 'Vendas',
    icon: ReceiptText,
    group: 'Operação',
    permission: 'SALES_VIEW' as Permission,
  },
  {
    id: 'receivables' as const,
    label: 'Contas a receber',
    icon: CalendarClock,
    group: 'Operação',
    permission: 'RECEIVABLE_MANAGE' as Permission,
  },
  {
    id: 'products' as const,
    label: 'Produtos',
    icon: PackagePlus,
    group: 'Cadastros',
    permission: 'PRODUCT_MANAGE' as Permission,
  },
  {
    id: 'customers' as const,
    label: 'Clientes',
    icon: Users,
    group: 'Cadastros',
    permission: 'CUSTOMER_MANAGE' as Permission,
  },
  {
    id: 'purchases' as const,
    label: 'Entradas fiscais',
    icon: Truck,
    group: 'Cadastros',
    permission: 'PURCHASE_MANAGE' as Permission,
  },
  {
    id: 'inventory' as const,
    label: 'Estoque',
    icon: Boxes,
    group: 'Gestão',
    permission: 'INVENTORY_MANAGE' as Permission,
  },
  {
    id: 'finance' as const,
    label: 'Financeiro',
    icon: HandCoins,
    group: 'Gestão',
    permission: 'FINANCE_MANAGE' as Permission,
  },
  {
    id: 'fiscal' as const,
    label: 'Fiscal',
    icon: Landmark,
    group: 'Gestão',
    permission: 'FISCAL_MANAGE' as Permission,
  },
  {
    id: 'reports' as const,
    label: 'Relatórios',
    icon: ChartNoAxesColumn,
    group: 'Gestão',
    permission: 'REPORT_VIEW' as Permission,
  },
  { id: 'operators' as const, label: 'Usuários', icon: ShieldCheck, group: 'Sistema', admin: true },
  { id: 'offers' as const, label: 'Promoções e fidelidade', icon: HandCoins, group: 'Gestão', admin: true },
  {
    id: 'audit' as const,
    label: 'Auditoria',
    icon: ScrollText,
    group: 'Sistema',
    permission: 'AUDIT_VIEW' as Permission,
  },
  {
    id: 'company' as const,
    label: 'Empresa',
    icon: Building2,
    group: 'Sistema',
    permission: 'COMPANY_MANAGE' as Permission,
  },
  { id: 'license' as const, label: 'Licença', icon: KeyRound, group: 'Sistema' },
  {
    id: 'printing' as const,
    label: 'Impressão',
    icon: Printer,
    group: 'Sistema',
    permission: 'SETTINGS_MANAGE' as Permission,
  },
  {
    id: 'payments' as const,
    label: 'Pagamentos',
    icon: CreditCard,
    group: 'Sistema',
    permission: 'SETTINGS_MANAGE' as Permission,
  },
  {
    id: 'deployment' as const,
    label: 'Implantação',
    icon: Settings2,
    group: 'Sistema',
    permission: 'DEPLOYMENT_MANAGE' as Permission,
  },
  {
    id: 'backup' as const,
    label: 'Backup',
    icon: DatabaseBackup,
    group: 'Sistema',
    permission: 'BACKUP_MANAGE' as Permission,
  },
];
const navigationGroups = ['Operação', 'Cadastros', 'Gestão', 'Sistema'] as const;

export function App() {
  const [view, setView] = useState<View>('pos');
  const [snapshot, setSnapshot] = useState<Snapshot>(emptySnapshot);
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [query, setQuery] = useState('');
  const [productScan, setProductScan] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('TODAS');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('pdv-favorites') ?? '[]'); } catch { return []; }
  });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSale, setSelectedSale] = useState<number | null>(null);
  const [selectedUser, setSelectedUser] = useState<Snapshot['users'][number] | null>(null);
  const [selectedReceivable, setSelectedReceivable] = useState<
    Snapshot['receivables'][number] | null
  >(null);
  const [selectedPayable, setSelectedPayable] = useState<Snapshot['payables'][number] | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Snapshot['customers'][number] | null>(
    null,
  );
  const [customerHistory, setCustomerHistory] = useState<Record<string, Awaited<ReturnType<NonNullable<Window['pdvDesktop']>['getCustomerHistory']>>>>({});
  const [historySale, setHistorySale] = useState<Awaited<ReturnType<NonNullable<Window['pdvDesktop']>['getCustomerHistory']>>[number] | null>(null);
  const [customerId, setCustomerId] = useState('');
  const [saleDiscount, setSaleDiscount] = useState(0);
  const [redeemCashback, setRedeemCashback] = useState(0);
  const [selectedPromotion, setSelectedPromotion] = useState<Promotion | null>(null);
  const [promotionScope, setPromotionScope] = useState<'PRODUCT' | 'CATEGORY'>('PRODUCT');
  const [finalizingSale, setFinalizingSale] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [lastScan, setLastScan] = useState<ScannerFeedback | null>(null);
  const [pendingBarcode, setPendingBarcode] = useState('');
  const [productDraft, setProductDraft] = useState<{ dialog: 'product' | 'quick-product' | 'edit-product'; values: Record<string, string | boolean>; profileIds: string[] } | null>(null);
  const [scannerFocused, setScannerFocused] = useState(false);
  const [scannerTestResult, setScannerTestResult] = useState<{
    code: string;
    timestamp: number;
  } | null>(null);
  const [ready, setReady] = useState(false);
  const [authMode, setAuthMode] = useState<'loading' | 'setup' | 'login' | 'app'>('loading');
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [twoFactorSetup, setTwoFactorSetup] = useState<{
    secret: string;
    uri: string;
    recoveryCodes: string[];
  } | null>(null);
  const [printers, setPrinters] = useState<PrinterInfo[]>([]);
  const [printerName, setPrinterName] = useState('');
  const [paperWidth, setPaperWidth] = useState(80);
  const [autoPrint, setAutoPrint] = useState(false);
  const [loadingPrinters, setLoadingPrinters] = useState(false);
  const [testingPrinter, setTestingPrinter] = useState(false);
  const [reports, setReports] = useState<Reports | null>(null);
  const [topProducts, setTopProducts] = useState<Reports['products']>([]);
  const [securityStatus, setSecurityStatus] = useState<SecurityStatus | null>(null);
  const [deploymentStatus, setDeploymentStatus] = useState<DeploymentStatus | null>(null);
  const [sefazStatus, setSefazStatus] = useState<{
    status: string;
    reason: string;
    receivedAt: string;
    environment: 'PRODUCTION' | 'HOMOLOGATION';
  } | null>(null);
  const [publishedUpdate, setPublishedUpdate] = useState<{
    currentVersion: string;
    version: string;
    downloadUrl: string;
    sha256?: string;
  } | null>(null);
  const [inventoryProductFilter, setInventoryProductFilter] = useState('ALL');
  const [inventoryTypeFilter, setInventoryTypeFilter] = useState('ALL');
  const [countBatch, setCountBatch] = useState<Record<string, string>>({});
  const [countApplying, setCountApplying] = useState(false);
  const [fiscalFilter, setFiscalFilter] = useState<'ALL' | 'PENDING' | 'COMPLETE'>('ALL');
  const [auditFilter, setAuditFilter] = useState('ALL');
  const searchRef = useRef<HTMLInputElement>(null);
  const saleOperationRef = useRef<string | null>(null);
  const [quotations, setQuotations] = useState<Awaited<ReturnType<NonNullable<Window['pdvDesktop']>['listQuotations']>>>([]);
  const [activeQuotationId, setActiveQuotationId] = useState<string | null>(null);
  const promotionFor = useCallback((product: Product) => {
    const today = new Date().toISOString().slice(0, 10);
    return snapshot.promotions.filter((p) => p.active && p.startsOn <= today && p.endsOn >= today &&
      (p.scope === 'PRODUCT' ? p.target === product.id : p.target === product.category))
      .sort((a, b) => numberValue(b.rate) - numberValue(a.rate))[0];
  }, [snapshot.promotions]);
  const promoDiscount = useMemo(() => cart.reduce((sum, item) => {
    const rate = numberValue(promotionFor(item)?.rate ?? '0');
    return sum + Math.round(Math.round(numberValue(item.price) * 100 * item.quantity) * rate / 10000) / 100;
  }, 0), [cart, promotionFor]);
  const subtotalAfterDiscounts = Math.max(0, cart.reduce((sum, item) =>
    sum + numberValue(item.price) * item.quantity - item.discount, 0) - promoDiscount - saleDiscount);
  const total = Math.max(0, Math.round((subtotalAfterDiscounts - redeemCashback) * 100) / 100);
  const selectedCustomerBalance = numberValue(snapshot.customers.find((customer) => customer.id === customerId)?.cashbackBalance ?? '0');
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return snapshot.products
      .filter(
        (p) => !term || [p.name, p.sku, p.barcode].some((v) => v.toLowerCase().includes(term)),
      )
      .filter((p) => categoryFilter === 'TODAS' || p.category === categoryFilter)
      .filter((p) => p.active);
  }, [categoryFilter, query, snapshot.products]);
  const categories = useMemo(
    () => Array.from(new Set(snapshot.products.filter((p) => p.active && p.category).map((p) => p.category))).sort(),
    [snapshot.products],
  );
  function toggleFavorite(id: string) {
    setFavorites((current) => {
      const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
      localStorage.setItem('pdv-favorites', JSON.stringify(next));
      return next;
    });
  }
  const inventorySummary = useMemo(() => {
    const controlled = snapshot.products.filter((product) => product.tracksInventory);
    return {
      active: snapshot.products.filter((product) => product.active).length,
      controlled: controlled.length,
      lowStock: controlled.filter(
        (product) => numberValue(product.stock) <= numberValue(product.minimumStock),
      ).length,
      value: controlled.reduce(
        (totalValue, product) =>
          totalValue + numberValue(product.cost) * numberValue(product.stock),
        0,
      ),
    };
  }, [snapshot.products]);
  const lowStockSuggestions = snapshot.products.filter((product) => product.active && product.tracksInventory && numberValue(product.minimumStock) > 0 && numberValue(product.stock) <= numberValue(product.minimumStock));
  const countDifferences = snapshot.products.filter((product) => product.tracksInventory && countBatch[product.id] !== undefined && countBatch[product.id] !== '' && Number.isFinite(Number(countBatch[product.id])) && Number(countBatch[product.id]) >= 0 && Math.abs(Number(countBatch[product.id]) - numberValue(product.stock)) > 0.00001);
  async function applyCountBatch() {
    if (!countDifferences.length || countApplying || !confirm(`Aplicar ${countDifferences.length} divergência(s) de estoque?`)) return;
    setCountApplying(true);
    try {
      setSnapshot(await window.pdvDesktop!.applyInventoryCountBatch({ entries: countDifferences.map((product) => ({ productId: product.id, expected: product.stock, counted: countBatch[product.id]! })) }));
      setCountBatch({});
      setNotice({ kind: 'ok', text: `${countDifferences.length} divergência(s) de inventário aplicadas.` });
    } catch (error) {
      showError(error);
    } finally { setCountApplying(false); }
  }
  const filteredInventoryMovements = useMemo(
    () =>
      snapshot.inventoryMovements.filter((movement) => {
        const productMatches =
          inventoryProductFilter === 'ALL' || movement.productId === inventoryProductFilter;
        const typeMatches =
          inventoryTypeFilter === 'ALL' ||
          (inventoryTypeFilter === 'IN' && numberValue(movement.quantity) > 0) ||
          (inventoryTypeFilter === 'OUT' && numberValue(movement.quantity) < 0) ||
          movement.type === inventoryTypeFilter;
        return productMatches && typeMatches;
      }),
    [inventoryProductFilter, inventoryTypeFilter, snapshot.inventoryMovements],
  );
  const fiscalProducts = useMemo(() => {
    const products = snapshot.products.filter((product) => product.itemType !== 'SERVICE');
    return products.filter((product) => {
      const complete = Boolean(
        product.ncm &&
        product.cfop &&
        product.taxCode &&
        product.fiscalProfileId &&
        product.fiscalProfileActive,
      );
      return fiscalFilter === 'ALL' || (fiscalFilter === 'COMPLETE' ? complete : !complete);
    });
  }, [fiscalFilter, snapshot.products]);
  const fiscalSummary = useMemo(() => {
    const goods = snapshot.products.filter((product) => product.itemType !== 'SERVICE');
    const complete = goods.filter(
      (product) =>
        product.ncm &&
        product.cfop &&
        product.taxCode &&
        product.fiscalProfileId &&
        product.fiscalProfileActive,
    ).length;
    return {
      goods: goods.length,
      complete,
      pending: goods.length - complete,
      profiles: snapshot.fiscalProfiles.filter((profile) => profile.active).length,
    };
  }, [snapshot.fiscalProfiles, snapshot.products]);
  const filteredAuditLog = useMemo(
    () =>
      snapshot.auditLog.filter(
        (entry) => auditFilter === 'ALL' || entry.targetType === auditFilter,
      ),
    [auditFilter, snapshot.auditLog],
  );

  const load = useCallback(async () => {
    if (!window.pdvDesktop)
      return setNotice({ kind: 'error', text: 'Abra esta tela pelo aplicativo PDV instalado.' });
    try {
      setSnapshot(await window.pdvDesktop.getSnapshot());
      setReady(true);
    } catch (error) {
      showError(error);
    }
  }, []);
  function can(permission: Permission) {
    return currentUser?.role === 'ADMIN' || Boolean(currentUser?.permissions.includes(permission));
  }
  useEffect(() => {
    void (async () => {
      if (!window.pdvDesktop) return setAuthMode('login');
      try {
        const state = await window.pdvDesktop.getAuthState();
        if (!state.initialized) setAuthMode('setup');
        else if (!state.user) setAuthMode('login');
        else {
          setCurrentUser(state.user);
          setAuthMode('app');
          await load();
        }
      } catch (error) {
        showError(error);
        setAuthMode('login');
      }
    })();
  }, [load]);
  useEffect(() => {
    if (authMode !== 'app') return;
    let timeout = window.setTimeout(() => void logout(), 30 * 60 * 1000);
    const renew = () => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => void logout(), 30 * 60 * 1000);
    };
    window.addEventListener('keydown', renew);
    window.addEventListener('pointerdown', renew);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('keydown', renew);
      window.removeEventListener('pointerdown', renew);
    };
  }, [authMode]);
  useEffect(() => {
    if (authMode !== 'app' || !can('BACKUP_MANAGE')) return;
    if (view !== 'company' && view !== 'backup') return;
    void window.pdvDesktop?.getSecurityStatus().then(setSecurityStatus).catch(showError);
  }, [authMode, currentUser?.role, currentUser?.permissions, view]);
  useEffect(() => {
    if (authMode !== 'app' || !can('DEPLOYMENT_MANAGE') || view !== 'deployment') return;
    void window.pdvDesktop?.getDeploymentStatus().then(setDeploymentStatus).catch(showError);
  }, [authMode, currentUser?.role, currentUser?.permissions, view]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (dialog) return;
      if (event.key === 'F2' || event.key === 'F3') {
        event.preventDefault();
        setView('pos');
        setTimeout(() => searchRef.current?.focus(), 0);
      }
      if (event.key === 'F4' && cart.length) {
        event.preventDefault();
        void openPayment();
      }
      if (event.key === 'F8') {
        event.preventDefault();
        if (can('CASH_MANAGE')) {
          if (snapshot.cashSession) requestCloseCash();
          else setDialog('open-cash');
        }
      }
      if (event.key === 'Escape' && cart.length && confirm('Descartar a venda atual?'))
        resetCurrentSale();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cart, dialog, snapshot.cashSession, customerId, saleDiscount, redeemCashback, total, promoDiscount]);
  useEffect(() => {
    if (view === 'printing' && authMode === 'app') void refreshPrinters();
  }, [view, authMode]);
  useEffect(() => {
    setPrinterName(snapshot.printSettings.printerName);
    setPaperWidth(snapshot.printSettings.paperWidth);
    setAutoPrint(snapshot.printSettings.autoPrint);
  }, [snapshot.printSettings]);
  useEffect(() => {
    if (view === 'reports' && authMode === 'app' && !reports) {
      const today = new Date();
      const from = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
      const to = today.toISOString().slice(0, 10);
      void window.pdvDesktop?.getReports({ from, to }).then(setReports).catch(showError);
    }
  }, [view, authMode, reports]);
  useEffect(() => {
    if (view !== 'pos' || authMode !== 'app' || !can('REPORT_VIEW')) return;
    const to = new Date().toISOString().slice(0, 10);
    const from = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    let active = true;
    void window.pdvDesktop?.getReports({ from, to }).then((data) => {
      if (active) setTopProducts([...data.products].sort((a, b) => numberValue(b.quantity) - numberValue(a.quantity)).slice(0, 8));
    }).catch(showError);
    return () => { active = false; };
  }, [view, authMode, currentUser?.role, currentUser?.permissions, snapshot.recentSales]);

  function showError(error: unknown) {
    const raw = error instanceof Error ? error.message : String(error);
    setNotice({
      kind: 'error',
      text: raw.replace(/^Error invoking remote method '[^']+': Error: /, ''),
    });
  }
  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (authMode === 'setup' && data.password !== data.confirmation) {
      setNotice({ kind: 'error', text: 'A confirmação da senha não corresponde.' });
      return;
    }
    try {
      const user =
        authMode === 'setup'
          ? await window.pdvDesktop!.bootstrapAdmin(data as never)
          : await window.pdvDesktop!.login({
              username: String(data.username),
              password: String(data.password),
              twoFactorCode: String(data.twoFactorCode ?? ''),
              accessProfile: String(data.accessProfile ?? ''),
            });
      setCurrentUser(user);
      setAuthMode('app');
      await load();
    } catch (error) {
      showError(error);
    }
  }
  async function logout() {
    await window.pdvDesktop?.logout();
    setCurrentUser(null);
    setSnapshot(emptySnapshot);
    setAuthMode('login');
    resetCurrentSale();
  }
  function resetCurrentSale() {
    saleOperationRef.current = null;
    setActiveQuotationId(null);
    setCart([]);
    setCustomerId('');
    setSaleDiscount(0);
    setRedeemCashback(0);
    setSelectedProduct(null);
  }
  function discardCurrentSale() {
    if (cart.length && !confirm('Descartar a venda atual?')) return;
    resetCurrentSale();
  }
  function removeCartItem(productId: string) {
    if (cart.length === 1) {
      resetCurrentSale();
      return;
    }
    setCart((items) => items.filter((item) => item.id !== productId));
  }
  function requestCloseCash() {
    if (cart.length) {
      setNotice({
        kind: 'error',
        text: 'Há uma venda em andamento. Finalize, suspenda ou descarte a venda antes de fechar o caixa.',
      });
      return;
    }
    setDialog('close-cash');
  }
  function addProduct(product: Product, scannedCode = '') {
    if (!snapshot.cashSession) {
      setNotice({ kind: 'error', text: 'Abra o caixa antes de iniciar uma venda.' });
      return false;
    }
    if (!product.active) {
      setNotice({ kind: 'error', text: 'Este produto está inativo para venda.' });
      return false;
    }
    const currentQuantity = cart.find((item) => item.id === product.id)?.quantity ?? 0;
    if (product.tracksInventory && currentQuantity + 1 > numberValue(product.stock)) {
      setNotice({
        kind: 'error',
        text: `Estoque disponível: ${product.stock} ${product.unit}.`,
      });
      if (scannedCode) {
        setLastScan({
          kind: 'error',
          code: scannedCode,
          productName: `${product.name} · estoque insuficiente`,
          quantity: currentQuantity,
          timestamp: Date.now(),
        });
        scannerTone('error');
      }
      return false;
    }
    setCart((items) => {
      const found = items.find((item) => item.id === product.id);
      return found
        ? items.map((item) =>
            item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
          )
        : [...items, { ...product, quantity: 1, discount: 0 }];
    });
    setQuery('');
    searchRef.current?.focus();
    if (scannedCode) {
      setLastScan({
        kind: 'success',
        code: scannedCode,
        productName: product.name,
        quantity: currentQuantity + 1,
        timestamp: Date.now(),
      });
      scannerTone('success');
    }
    return true;
  }
  function changeItemQuantity(item: CartItem, delta: number) {
    const nextQuantity = item.quantity + delta;
    if (nextQuantity < 1) return;
    if (item.tracksInventory && nextQuantity > numberValue(item.stock)) {
      setNotice({ kind: 'error', text: `Estoque disponível: ${item.stock} ${item.unit}.` });
      return;
    }
    setCart((all) =>
      all.map((current) =>
        current.id === item.id
          ? {
              ...current,
              quantity: nextQuantity,
              discount: Math.min(current.discount, numberValue(current.price) * nextQuantity),
            }
          : current,
      ),
    );
  }
  function searchSubmit(event: FormEvent) {
    event.preventDefault();
    const submittedCode = query.trim();
    if (!submittedCode) return;
    const exact = snapshot.products.find(
      (p) =>
        p.active &&
        (p.barcode === submittedCode || p.sku.toLowerCase() === submittedCode.toLowerCase()),
    );
    if (exact) {
      addProduct(exact, submittedCode);
      return;
    }
    if (filtered.length === 1) {
      addProduct(filtered[0]!, submittedCode);
      return;
    }
    setPendingBarcode(submittedCode);
    setLastScan({
      kind: 'error',
      code: submittedCode,
      productName: 'Produto não encontrado',
      quantity: 0,
      timestamp: Date.now(),
    });
    setNotice({
      kind: 'error',
      text: `Código ${submittedCode} não encontrado. Confira a leitura ou cadastre o produto.`,
    });
    scannerTone('error');
    setQuery('');
    searchRef.current?.focus();
  }

  function submitScannerTest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const code = String(data.get('scannerCode') ?? '').trim();
    if (!code) return;
    setScannerTestResult({ code, timestamp: Date.now() });
    scannerTone('success');
    event.currentTarget.reset();
    const input = event.currentTarget.elements.namedItem('scannerCode') as HTMLInputElement | null;
    input?.focus();
  }
  async function submitOpenCash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.openCash({
          operatorName: String(data.get('operator')),
          openingAmount: String(data.get('amount')),
        }),
      );
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Caixa aberto. O PDV está pronto para vender.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitCloseCash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const result = await window.pdvDesktop!.closeCash({
        countedAmount: String(data.get('amount')),
      });
      setSnapshot(result.snapshot);
      setDialog(null);
      resetCurrentSale();
      setNotice({
        kind: 'ok',
        text: `Caixa fechado às ${dateTime(result.summary.closedAt)}. Abertura: ${money(result.summary.openingAmount)} · Esperado: ${money(result.summary.expectedAmount)} · Contado: ${money(result.summary.countedAmount)} · Reembolsos: ${money(result.summary.cashReturns)} · Diferença: ${money(result.summary.differenceAmount)}`,
      });
    } catch (error) {
      showError(error);
    }
  }
  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const barcode = String(data.barcode ?? '').trim();
    if (barcode && snapshot.products.some((product) => product.barcode === barcode)) {
      setNotice({ kind: 'error', text: `Código de barras ${barcode} já cadastrado.` });
      return;
    }
    try {
      setSnapshot(await window.pdvDesktop!.createProduct(data as never));
      setDialog(null);
      setProductDraft(null);
      setPendingBarcode('');
      setNotice({ kind: 'ok', text: 'Produto cadastrado e disponível para venda.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitProductUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const barcode = String(data.barcode ?? '').trim();
    if (barcode && snapshot.products.some((product) => product.id !== selectedProduct?.id && product.barcode === barcode)) {
      setNotice({ kind: 'error', text: `Código de barras ${barcode} já cadastrado.` });
      return;
    }
    try {
      setSnapshot(
        await window.pdvDesktop!.updateProduct({
          ...data,
          productId: selectedProduct!.id,
        } as never),
      );
      setDialog(null);
      setProductDraft(null);
      setSelectedProduct(null);
      setNotice({ kind: 'ok', text: 'Cadastro comercial do produto atualizado.' });
    } catch (error) {
      showError(error);
    }
  }
  async function toggleProductActive(product: Product) {
    try {
      setSnapshot(
        await window.pdvDesktop!.setProductActive({
          productId: product.id,
          active: !product.active,
        }),
      );
      setNotice({
        kind: 'ok',
        text: product.active
          ? `${product.name} foi removido da frente de caixa.`
          : `${product.name} foi ativado para venda.`,
      });
    } catch (error) {
      showError(error);
    }
  }
  async function exportProductLabels(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProduct) return;
    const quantity = Number(new FormData(event.currentTarget).get('quantity'));
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 96) {
      setNotice({ kind: 'error', text: 'Informe de 1 a 96 etiquetas.' });
      return;
    }
    try {
      const result = await window.pdvDesktop!.exportProductLabels({ productId: selectedProduct.id, quantity });
      if (!result.canceled) {
        setDialog(null);
        setNotice({ kind: 'ok', text: result.openError
          ? `Etiquetas salvas em ${result.path}. Abra o PDF para visualizar.`
          : `Etiquetas abertas e salvas em ${result.path}.` });
      }
    } catch (error) { showError(error); }
  }
  async function submitStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.adjustStock({
          productId: selectedProduct!.id,
          direction: String(data.get('direction')) as 'ADD' | 'REMOVE',
          quantity: String(data.get('quantity')),
          reason: String(data.get('reason')),
        }),
      );
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Estoque atualizado com histórico de movimentação.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const previousIds = new Set(snapshot.customers.map((customer) => customer.id));
      const updated = await window.pdvDesktop!.createCustomer(data as never);
      setSnapshot(updated);
      if (view === 'pos') {
        const created = updated.customers.find((customer) => !previousIds.has(customer.id));
        if (created) { setCustomerId(created.id); setRedeemCashback(0); }
      }
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Cliente cadastrado.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      setSnapshot(await window.pdvDesktop!.createSupplier(data as never));
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Fornecedor cadastrado e disponível para entradas.' });
    } catch (error) {
      showError(error);
    }
  }
  async function toggleSupplierActive(supplier: Supplier) {
    try {
      setSnapshot(
        await window.pdvDesktop!.setSupplierActive({
          supplierId: supplier.id,
          active: !supplier.active,
        }),
      );
      setNotice({
        kind: 'ok',
        text: supplier.active ? 'Fornecedor desativado.' : 'Fornecedor reativado.',
      });
    } catch (error) {
      showError(error);
    }
  }
  async function submitPurchaseInvoice(input: PurchaseInvoiceInput) {
    try {
      setSnapshot(await window.pdvDesktop!.registerPurchaseInvoice(input));
      setDialog(null);
      setNotice({
        kind: 'ok',
        text: `Entrada da NF-e ${input.number}/${input.series} confirmada no estoque.`,
      });
    } catch (error) {
      showError(error);
      throw error;
    }
  }
  async function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      setSnapshot(await window.pdvDesktop!.createUser(data as never));
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Usuário cadastrado.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitUserPermissions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedUser) return;
    const data = new FormData(event.currentTarget);
    const permissions = permissionGroups.flatMap((group) =>
      group.items.filter((item) => data.get(item.id) === 'on').map((item) => item.id),
    );
    try {
      setSnapshot(
        await window.pdvDesktop!.updateUserPermissions({ userId: selectedUser.id, permissions }),
      );
      setDialog(null);
      setSelectedUser(null);
      setNotice({
        kind: 'ok',
        text: 'Permissões atualizadas. Valem no próximo acesso do usuário.',
      });
    } catch (error) {
      showError(error);
    }
  }
  async function startTwoFactor() {
    try {
      setTwoFactorSetup(await window.pdvDesktop!.beginTwoFactor());
      setDialog('enable-two-factor');
    } catch (error) {
      showError(error);
    }
  }
  async function submitTwoFactorConfirmation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('code') ?? '');
    try {
      const result = await window.pdvDesktop!.confirmTwoFactor({ code });
      setCurrentUser(result.user);
      setSnapshot(result.snapshot);
      setTwoFactorSetup(null);
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Autenticação em dois fatores ativada.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitTwoFactorDisable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('code') ?? '');
    try {
      const result = await window.pdvDesktop!.disableOwnTwoFactor({ code });
      setCurrentUser(result.user);
      setSnapshot(result.snapshot);
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Autenticação em dois fatores desativada.' });
    } catch (error) {
      showError(error);
    }
  }
  async function resetUserTwoFactor(user: Snapshot['users'][number]) {
    if (!confirm(`Remover o segundo fator de ${user.name}?`)) return;
    try {
      setSnapshot(await window.pdvDesktop!.resetUserTwoFactor({ userId: user.id }));
      setNotice({ kind: 'ok', text: `Segundo fator de ${user.name} removido.` });
    } catch (error) {
      showError(error);
    }
  }
  async function toggleUserActive(user: Snapshot['users'][number]) {
    const action = user.active ? 'desativar' : 'ativar';
    if (!confirm(`Deseja ${action} o acesso de ${user.name}?`)) return;
    try {
      setSnapshot(
        await window.pdvDesktop!.setUserActive({ userId: user.id, active: !user.active }),
      );
      setNotice({
        kind: 'ok',
        text: user.active
          ? `Acesso de ${user.name} desativado.`
          : `Acesso de ${user.name} reativado.`,
      });
    } catch (error) {
      showError(error);
    }
  }
  async function submitPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password') ?? '');
    if (password !== String(data.get('confirmation') ?? '')) {
      setNotice({ kind: 'error', text: 'A confirmação da nova senha não corresponde.' });
      return;
    }
    try {
      setSnapshot(
        await window.pdvDesktop!.resetUserPassword({ userId: selectedUser!.id, password }),
      );
      setDialog(null);
      setSelectedUser(null);
      setNotice({ kind: 'ok', text: `Senha de ${selectedUser!.name} redefinida.` });
    } catch (error) {
      showError(error);
    }
  }
  async function submitCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      setSnapshot(await window.pdvDesktop!.saveCompany(data as never));
      setNotice({ kind: 'ok', text: 'Configuração da empresa salva.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitLicense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.activateLicense({ licenseKey: String(data.get('licenseKey')) }),
      );
      event.currentTarget.reset();
      setNotice({ kind: 'ok', text: 'Licença desta instalação ativada.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitPrintSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.savePrintSettings({
          printerName,
          paperWidth,
          autoPrint,
        }),
      );
      setNotice({ kind: 'ok', text: 'Configuração de impressão salva.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitPaymentSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.savePaymentSettings({
          externalEnabled: data.get('externalEnabled') === 'on',
          tefEnabled: data.get('tefEnabled') === 'on',
          tefProvider: String(data.get('tefProvider')) as 'SIMULATOR' | 'PAYGO',
          tefEnvironment: String(data.get('tefEnvironment')) as 'HOMOLOGATION' | 'PRODUCTION',
        }),
      );
      setNotice({ kind: 'ok', text: 'Configuração de pagamentos salva.' });
    } catch (error) {
      showError(error);
    }
  }
  async function refreshPrinters() {
    setLoadingPrinters(true);
    try {
      const result = await window.pdvDesktop!.listPrinters();
      setPrinters(result);
      if (printerName && !result.some((printer) => printer.name === printerName)) {
        setNotice({
          kind: 'error',
          text: 'A impressora configurada não foi encontrada pelo Windows.',
        });
      }
    } catch (error) {
      showError(error);
    } finally {
      setLoadingPrinters(false);
    }
  }
  async function testSelectedPrinter() {
    if (!printerName) {
      setNotice({ kind: 'error', text: 'Selecione uma impressora para realizar o teste.' });
      return;
    }
    setTestingPrinter(true);
    try {
      await window.pdvDesktop!.testPrinter({ printerName, paperWidth });
      setNotice({ kind: 'ok', text: 'Página de teste enviada para a impressora.' });
      await refreshPrinters();
    } catch (error) {
      showError(error);
    } finally {
      setTestingPrinter(false);
    }
  }
  async function submitReportPeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      setReports(
        await window.pdvDesktop!.getReports({
          from: String(data.get('from')),
          to: String(data.get('to')),
        }),
      );
    } catch (error) {
      showError(error);
    }
  }
  async function createBackup() {
    try {
      const result = await window.pdvDesktop!.createBackup();
      if (!result.canceled) setNotice({ kind: 'ok', text: `Backup salvo em ${result.path}` });
    } catch (error) {
      showError(error);
    }
  }
  async function exportCsv(kind: 'PRODUCTS' | 'CUSTOMERS' | 'SALES' | 'INVENTORY') {
    try {
      const result = await window.pdvDesktop!.exportCsv({ kind });
      if (!result.canceled)
        setNotice({
          kind: 'ok',
          text: `${result.count} registro(s) exportado(s) para ${result.path}`,
        });
    } catch (error) {
      showError(error);
    }
  }
  async function exportReport(format: 'CSV' | 'PDF') {
    if (!reports) return;
    try {
      const result = await window.pdvDesktop!.exportReport({ format, ...reports.period });
      if (!result.canceled) setNotice({ kind: 'ok', text: `Relatório exportado para ${result.path}` });
    } catch (error) { showError(error); }
  }
  async function exportIntegrationPackage() {
    try {
      const result = await window.pdvDesktop!.exportIntegrationPackage();
      if (!result.canceled)
        setNotice({
          kind: 'ok',
          text: `Pacote de integração ${result.schema ?? ''} exportado para ${result.path}`,
        });
    } catch (error) {
      showError(error);
    }
  }
  async function downloadProductTemplate() {
    try {
      const result = await window.pdvDesktop!.downloadProductTemplate();
      if (!result.canceled) setNotice({ kind: 'ok', text: `Modelo salvo em ${result.path}` });
    } catch (error) {
      showError(error);
    }
  }
  async function importProductsCsv() {
    try {
      const result = await window.pdvDesktop!.importProductsCsv();
      if (result.canceled) return;
      if (result.snapshot) setSnapshot(result.snapshot);
      const details = result.errors?.length ? ` Primeiro erro: ${result.errors[0]}` : '';
      setNotice({
        kind: result.rejected ? 'error' : 'ok',
        text: `${result.imported} produto(s) importado(s); ${result.rejected} rejeitado(s).${details}`,
      });
    } catch (error) {
      showError(error);
    }
  }
  async function selectExternalBackupDirectory() {
    try {
      const result = await window.pdvDesktop!.selectExternalBackupDirectory();
      if (!result.canceled) {
        setDeploymentStatus(await window.pdvDesktop!.getDeploymentStatus());
        setNotice({ kind: 'ok', text: `Destino externo configurado: ${result.directory}` });
      }
    } catch (error) {
      showError(error);
    }
  }
  async function syncExternalBackup() {
    try {
      const result = await window.pdvDesktop!.syncExternalBackup();
      setNotice({ kind: 'ok', text: `Cópia protegida enviada para ${result.path}` });
    } catch (error) {
      showError(error);
    }
  }
  async function saveUpdateSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      await window.pdvDesktop!.saveUpdateSettings({
        updateManifestUrl: String(data.get('updateManifestUrl')),
        updateChannel: String(data.get('updateChannel')) as 'STABLE' | 'BETA',
        automaticUpdateCheck: data.get('automaticUpdateCheck') === 'on',
      });
      setDeploymentStatus(await window.pdvDesktop!.getDeploymentStatus());
      setNotice({ kind: 'ok', text: 'Configuração de atualização salva.' });
    } catch (error) {
      showError(error);
    }
  }
  async function checkForUpdate() {
    try {
      const result = await window.pdvDesktop!.checkForUpdate();
      setPublishedUpdate(result);
      setNotice({
        kind: 'ok',
        text: `Versão instalada ${result.currentVersion}; versão publicada ${result.version}.`,
      });
    } catch (error) {
      showError(error);
    }
  }
  async function downloadVerifiedUpdate() {
    try {
      const result = await window.pdvDesktop!.downloadVerifiedUpdate();
      if (!result.canceled)
        setNotice({
          kind: 'ok',
          text: `Versão ${result.version} baixada e validada em ${result.path}`,
        });
    } catch (error) {
      showError(error);
    }
  }
  async function importA1Certificate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const result = await window.pdvDesktop!.importA1Certificate({
        password: String(data.get('certificatePassword')),
      });
      if (!result.canceled) {
        setDeploymentStatus(await window.pdvDesktop!.getDeploymentStatus());
        event.currentTarget.reset();
        setNotice({ kind: 'ok', text: 'Certificado A1 armazenado nesta instalação.' });
      }
    } catch (error) {
      showError(error);
    }
  }
  async function checkSefazStatus() {
    try {
      const result = await window.pdvDesktop!.checkSefazStatus();
      setSefazStatus(result);
      setNotice({
        kind: result.status === '107' ? 'ok' : 'error',
        text: `SEFAZ ${result.status}: ${result.reason}`,
      });
    } catch (error) {
      showError(error);
    }
  }
  async function restoreBackup() {
    if (
      !confirm(
        'Restaurar um backup substituirá todos os dados atuais e reiniciará o aplicativo. Deseja continuar?',
      )
    )
      return;
    try {
      await window.pdvDesktop!.restoreBackup();
    } catch (error) {
      showError(error);
    }
  }
  async function createProtectedBackup() {
    try {
      const result = await window.pdvDesktop!.createAutomaticBackup();
      setSecurityStatus((current) => ({
        ...(current ?? {
          loginAttemptLimit: 5,
          loginLockMinutes: 15,
          sessionTimeoutMinutes: 30,
          isolation: 'ORGANIZATION',
        }),
        ...result,
      }));
      setNotice({ kind: 'ok', text: 'Backup automático criptografado criado.' });
    } catch (error) {
      showError(error);
    }
  }
  async function restoreProtectedBackup() {
    if (
      !confirm(
        'Restaurar o último backup protegido substituirá os dados atuais e reiniciará o aplicativo. Deseja continuar?',
      )
    )
      return;
    try {
      await window.pdvDesktop!.restoreLatestAutomaticBackup();
    } catch (error) {
      showError(error);
    }
  }
  async function printReceipt(saleNumber: number, silent = false) {
    try {
      await window.pdvDesktop!.printReceipt({ saleNumber, silent });
      if (!silent)
        setNotice({
          kind: 'ok',
          text: `Comprovante da venda #${saleNumber} enviado para impressão.`,
        });
    } catch (error) {
      if (!String(error).toLowerCase().includes('cancel')) showError(error);
    }
  }
  async function submitCashMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.registerCashMovement({
          type: String(data.get('type')) as 'SUPPLY' | 'WITHDRAWAL',
          amount: String(data.get('amount')),
          reason: String(data.get('reason')),
        }),
      );
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Movimento de caixa registrado.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitReceivableSettlement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedReceivable) return;
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.settleReceivable({
          receivableId: selectedReceivable.id,
          amount: String(data.get('amount')),
          method: String(data.get('method')) as 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT',
          notes: String(data.get('notes')),
        }),
      );
      setDialog(null);
      setSelectedReceivable(null);
      setNotice({ kind: 'ok', text: 'Recebimento registrado e vinculado ao caixa atual.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitPayable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      setSnapshot(await window.pdvDesktop!.createPayable(data as never));
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Conta a pagar registrada.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitPayableSettlement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPayable) return;
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.settlePayable({
          payableId: selectedPayable.id,
          amount: String(data.get('amount')),
          method: String(data.get('method')) as
            'CASH' | 'PIX' | 'DEBIT' | 'CREDIT' | 'BANK_TRANSFER',
          notes: String(data.get('notes')),
        }),
      );
      setDialog(null);
      setSelectedPayable(null);
      setNotice({ kind: 'ok', text: 'Pagamento registrado no financeiro.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitPayableCancellation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPayable) return;
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.cancelPayable({
          payableId: selectedPayable.id,
          reason: String(data.get('reason')),
        }),
      );
      setDialog(null);
      setSelectedPayable(null);
      setNotice({ kind: 'ok', text: 'Conta cancelada.' });
    } catch (error) {
      showError(error);
    }
  }
  async function exportCustomerPrivacy(customer: Snapshot['customers'][number]) {
    try {
      const result = await window.pdvDesktop!.exportCustomerPrivacyData({
        customerId: customer.id,
      });
      if (!result.canceled)
        setNotice({ kind: 'ok', text: 'Dados pessoais exportados para atendimento à LGPD.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitCustomerAnonymization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCustomer) return;
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.anonymizeCustomer({
          customerId: selectedCustomer.id,
          reason: String(data.get('reason')),
        }),
      );
      setDialog(null);
      setSelectedCustomer(null);
      setNotice({ kind: 'ok', text: 'Cadastro do cliente anonimizado.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitFiscal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.updateProductFiscal({
          productId: selectedProduct!.id,
          ncm: String(data.get('ncm')),
          cest: String(data.get('cest')),
          cfop: String(data.get('cfop')),
          taxCode: String(data.get('taxCode')),
          fiscalProfileId: String(data.get('fiscalProfileId')),
        }),
      );
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Dados fiscais atualizados.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitFiscalProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const updated = await window.pdvDesktop!.createFiscalProfile(data as never);
      setSnapshot(updated);
      const created = updated.fiscalProfiles.find((profile) => !productDraft?.profileIds.includes(profile.id) && profile.name === String(data.name));
      if (productDraft) {
        setProductDraft({ ...productDraft, values: { ...productDraft.values, fiscalProfileId: created?.id ?? String(productDraft.values.fiscalProfileId ?? '') } });
        setDialog(productDraft.dialog);
      } else setDialog(null);
      setNotice({
        kind: 'ok',
        text: 'Perfil tributário criado e pronto para vincular aos produtos.',
      });
    } catch (error) {
      showError(error);
    }
  }
  function createProfileFromProduct(dialogType: 'product' | 'quick-product' | 'edit-product', form: HTMLFormElement) {
    const values: Record<string, string | boolean> = {};
    for (const control of Array.from(form.elements)) {
      if ((control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement) && control.name) {
        values[control.name] = control instanceof HTMLInputElement && control.type === 'checkbox' ? control.checked : control.value;
      }
    }
    setProductDraft({ dialog: dialogType, values, profileIds: snapshot.fiscalProfiles.map((profile) => profile.id) });
    setDialog('tax-profile');
  }
  async function toggleFiscalProfile(profile: FiscalProfile) {
    try {
      setSnapshot(
        await window.pdvDesktop!.setFiscalProfileActive({
          profileId: profile.id,
          active: !profile.active,
        }),
      );
      setNotice({
        kind: 'ok',
        text: profile.active
          ? 'Perfil desativado. Produtos vinculados agora aparecem como pendentes.'
          : 'Perfil tributário reativado.',
      });
    } catch (error) {
      showError(error);
    }
  }
  async function exportFiscalDraft(documentId: string) {
    try {
      const result = await window.pdvDesktop!.exportFiscalDraft({ documentId });
      if (!result.canceled)
        setNotice({ kind: 'ok', text: `Rascunho fiscal exportado para ${result.path}` });
    } catch (error) {
      showError(error);
    }
  }
  async function revalidateFiscalQueue() {
    try {
      const result = await window.pdvDesktop!.revalidateFiscalQueue();
      setSnapshot(result.snapshot);
      setNotice({
        kind: result.summary.pending ? 'error' : 'ok',
        text: `${result.summary.total} documento(s) revalidado(s): ${result.summary.ready} pronto(s) e ${result.summary.pending} com pendência(s).`,
      });
    } catch (error) {
      showError(error);
    }
  }
  async function submitCancellation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.cancelSale({
          saleNumber: selectedSale!,
          reason: String(data.get('reason')),
          refundMethod: String(data.get('refundMethod')) as 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT',
          refundReference: String(data.get('refundReference') ?? ''),
        }),
      );
      setDialog(null);
      setNotice({ kind: 'ok', text: `Venda #${selectedSale} cancelada e estoque recomposto.` });
    } catch (error) {
      showError(error);
    }
  }
  async function submitSuspendSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      setSnapshot(
        await window.pdvDesktop!.suspendSale({
          label: String(data.get('label')),
          customerId: customerId || undefined,
          saleDiscount: saleDiscount.toFixed(2),
          items: cart.map((item) => ({
            productId: item.id,
            quantity: String(item.quantity),
            discount: item.discount.toFixed(2),
          })),
        }),
      );
      setCart([]);
      setCustomerId('');
      setSaleDiscount(0);
      setDialog(null);
      setNotice({ kind: 'ok', text: 'Venda suspensa e salva neste caixa.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitQuotation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const saved = await window.pdvDesktop!.createQuotation({
        customerId: customerId || undefined,
        validUntil: String(data.get('validUntil')),
        notes: String(data.get('notes') ?? ''),
        saleDiscount: saleDiscount.toFixed(2),
        items: cart.map((item) => ({ productId: item.id, quantity: String(item.quantity),
          discount: item.discount.toFixed(2) })),
      });
      resetCurrentSale();
      setDialog(null);
      setNotice({ kind: 'ok', text: `Orçamento #${saved.number} salvo. Total: ${money(saved.total)}.` });
    } catch (error) { showError(error); }
  }
  async function showQuotations() {
    try {
      setQuotations(await window.pdvDesktop!.listQuotations());
      setDialog('quotations');
    } catch (error) { showError(error); }
  }
  async function loadQuotation(id: string) {
    if (cart.length && !confirm('Substituir os itens atuais pelo orçamento?')) return;
    try {
      const quote = await window.pdvDesktop!.getQuotation({ id });
      if (quote.status !== 'PENDING' || quote.validUntil < new Date().toISOString().slice(0, 10))
        throw new Error('Este orçamento não está mais válido.');
      const current = await window.pdvDesktop!.getSnapshot();
      const items = quote.items.map((item) => {
        const product = current.products.find((p) => p.id === item.productId && p.active);
        if (!product) throw new Error(`Produto do orçamento indisponível: ${item.productId}.`);
        if (product.price !== item.unitPrice)
          throw new Error(`O preço de ${product.name} mudou. Crie um novo orçamento.`);
        return { ...product, quantity: numberValue(item.quantity), discount: numberValue(item.discount) };
      });
      setSnapshot(current);
      setCart(items);
      setCustomerId(quote.customerId);
      setSaleDiscount(numberValue(quote.saleDiscount));
      setActiveQuotationId(id);
      setDialog(null);
      setNotice({ kind: 'ok', text: `Orçamento #${quote.number} carregado. Confira o total antes de receber.` });
    } catch (error) { showError(error); }
  }
  async function declineQuotation(id: string) {
    if (!confirm('Recusar este orçamento?')) return;
    try { await window.pdvDesktop!.declineQuotation({ id });
      setQuotations(await window.pdvDesktop!.listQuotations());
    } catch (error) { showError(error); }
  }
  async function resumeSuspendedSale(suspendedSaleId: string) {
    if (
      cart.length &&
      !confirm('A venda atual será descartada para recuperar a suspensa. Continuar?')
    )
      return;
    try {
      const result = await window.pdvDesktop!.resumeSuspendedSale({ suspendedSaleId });
      setSnapshot(result.snapshot);
      setCart(
        result.suspendedSale.items.flatMap((saved) => {
          const product = result.snapshot.products.find((item) => item.id === saved.productId);
          return product
            ? [
                {
                  ...product,
                  quantity: numberValue(saved.quantity),
                  discount: numberValue(saved.discount),
                },
              ]
            : [];
        }),
      );
      setCustomerId(result.suspendedSale.customerId);
      setSaleDiscount(numberValue(result.suspendedSale.saleDiscount));
      setDialog(null);
      setNotice({ kind: 'ok', text: `Venda “${result.suspendedSale.label}” recuperada.` });
    } catch (error) {
      showError(error);
    }
  }
  async function discardSuspendedSale(sale: SuspendedSale) {
    if (!confirm(`Excluir definitivamente a venda suspensa “${sale.label}”?`)) return;
    try {
      setSnapshot(await window.pdvDesktop!.discardSuspendedSale({ suspendedSaleId: sale.id }));
      setNotice({ kind: 'ok', text: 'Venda suspensa descartada.' });
    } catch (error) {
      showError(error);
    }
  }
  async function submitSaleReturn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const sale = historySale ?? snapshot.recentSales.find((item) => item.number === selectedSale);
    if (!sale) return;
    const data = new FormData(event.currentTarget);
    const items = sale.items
      .map((item) => ({
        saleItemId: item.id,
        quantity: String(data.get(`return-${item.id}`) ?? '0'),
      }))
      .filter((item) => numberValue(item.quantity) > 0);
    try {
      const result = await window.pdvDesktop!.returnSale({
        saleNumber: sale.number,
        refundMethod: String(data.get('refundMethod')) as 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT',
        refundReference: String(data.get('refundReference') ?? ''),
        reason: String(data.get('reason')),
        items,
      });
      setSnapshot(result.snapshot);
      setHistorySale(null);
      if (selectedCustomer) setCustomerHistory((current) => { const next = { ...current }; delete next[selectedCustomer.id]; return next; });
      setDialog(null);
      setNotice({
        kind: 'ok',
        text: `Devolução #${result.saleReturn.number} registrada: ${money(result.saleReturn.total)}. Estoque recomposto.`,
      });
    } catch (error) {
      showError(error);
    }
  }
  function submitDiscount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = numberValue(
      String(new FormData(event.currentTarget).get('amount')).replace('.', '').replace(',', '.'),
    );
    const gross = cart.reduce(
      (sum, item) => sum + numberValue(item.price) * item.quantity - item.discount,
      0,
    );
    if (value > gross - promoDiscount)
      return setNotice({ kind: 'error', text: 'Desconto maior que o valor da venda.' });
    setSaleDiscount(value);
    setDialog(null);
  }
  function submitItemDiscount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = numberValue(
      String(new FormData(event.currentTarget).get('amount')).replace('.', '').replace(',', '.'),
    );
    const item = cart.find((current) => current.id === selectedProduct?.id);
    if (!item) return;
    const promotionRate = numberValue(promotionFor(item)?.rate ?? '0');
    const promotionAmount = Math.round(Math.round(numberValue(item.price) * item.quantity * 100) * promotionRate / 10000) / 100;
    if (value > numberValue(item.price) * item.quantity - promotionAmount)
      return setNotice({ kind: 'error', text: 'Desconto maior que o valor do item.' });
    setCart((all) =>
      all.map((current) => (current.id === item.id ? { ...current, discount: value } : current)),
    );
    setDialog(null);
  }
  async function openPayment() {
    if (!cart.length || total <= 0) return;
    try {
      const quote = await window.pdvDesktop!.quoteSale({
        items: cart.map((item) => ({ productId: item.id, quantity: String(item.quantity), discount: item.discount.toFixed(2) })),
        customerId: customerId || undefined,
        saleDiscount: saleDiscount.toFixed(2),
        redeemCashback: redeemCashback.toFixed(2),
      });
      if (Math.round(numberValue(quote.total) * 100) !== Math.round(total * 100) ||
          Math.round(numberValue(quote.promotionDiscount) * 100) !== Math.round(promoDiscount * 100)) {
        setSnapshot(await window.pdvDesktop!.getSnapshot());
        setNotice({ kind: 'error', text: 'Valores da venda foram atualizados. Confira o total antes de receber.' });
        return;
      }
      setDialog('payment');
    } catch (error) { showError(error); }
  }

  async function submitPayment(payments: PaymentDraft[]) {
    if (finalizingSale) return;
    saleOperationRef.current ??= crypto.randomUUID();
    setFinalizingSale(true);
    try {
      const result = await window.pdvDesktop!.finalizeSale({
        operationId: saleOperationRef.current,
        quotationId: activeQuotationId || undefined,
        items: cart.map((i) => ({
          productId: i.id,
          quantity: String(i.quantity),
          discount: i.discount.toFixed(2),
        })),
        customerId: customerId || undefined,
        saleDiscount: saleDiscount.toFixed(2),
        redeemCashback: redeemCashback.toFixed(2),
        payments: payments.map(
          ({
            method,
            amount,
            installments,
            cardBrand,
            authorizationCode,
            captureMode,
            transactionId,
            firstDueDate,
          }) => ({
            method,
            amount,
            installments,
            cardBrand,
            authorizationCode,
            captureMode,
            transactionId,
            firstDueDate,
          }),
        ),
      });
      setSnapshot(result.snapshot);
      setReports(null);
      resetCurrentSale();
      setDialog(null);
      setNotice({
        kind: 'ok',
        text: `Venda #${result.receipt.number} concluída. Troco: ${money(result.receipt.change)}`,
      });
      if (result.snapshot.printSettings.autoPrint) void printReceipt(result.receipt.number, true);
    } catch (error) {
      showError(error);
    } finally {
      setFinalizingSale(false);
    }
  }
  async function submitPromotion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      setSnapshot(await window.pdvDesktop!.savePromotion({
        id: selectedPromotion?.id,
        name: String(data.get('name') ?? ''),
        scope: promotionScope,
        target: String(data.get('target') ?? ''),
        rate: String(data.get('rate') ?? ''),
        startsOn: String(data.get('startsOn') ?? ''),
        endsOn: String(data.get('endsOn') ?? ''),
        active: data.get('active') === 'on',
      }));
      setSelectedPromotion(null);
      form.reset();
      setNotice({ kind: 'ok', text: 'Promoção salva.' });
    } catch (error) { showError(error); }
  }
  async function submitLoyaltySettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const data = new FormData(event.currentTarget);
      setSnapshot(await window.pdvDesktop!.saveLoyaltySettings({ earnRate: String(data.get('earnRate') ?? '') }));
      setNotice({ kind: 'ok', text: 'Taxa de cashback salva.' });
    } catch (error) { showError(error); }
  }

  const title = navigation.find((item) => item.id === view)?.label ?? '';
  if (authMode !== 'app')
    return (
      <AuthScreen
        mode={authMode}
        onSubmit={submitAuth}
        notice={notice}
        clearNotice={() => setNotice(null)}
      />
    );
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">P</span>
          <span>PDV</span>
        </div>
        <nav>
          {navigationGroups.map((group) => {
            const items = navigation.filter(
              (item) =>
                item.group === group &&
                (!('admin' in item) || currentUser?.role === 'ADMIN') &&
                (!('permission' in item) || can(item.permission!) ||
                  (item.id === 'products' && can('POS_SALE'))),
            );
            if (!items.length) return null;
            return (
              <div className="nav-group" key={group}>
                <span className="nav-group-label">{group}</span>
                {items.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    className={view === id ? 'active' : ''}
                    onClick={() => setView(id)}
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="cash-mini">
          <span>{snapshot.cashSession ? 'CAIXA ABERTO' : 'CAIXA FECHADO'}</span>
          <strong>{currentUser?.name}</strong>
        </div>
      </aside>
      <main className="workspace">
        <header className="topbar">
          <div>
            <small>
              {currentUser?.organizationName || 'OPERAÇÃO LOCAL'} · {currentUser?.organizationCode}
            </small>
            <h1>{title}</h1>
          </div>
          <div className="user-session">
            <span className={`cash-state ${online ? 'open' : ''}`} title="Estado da conexão do computador; as vendas são gravadas localmente">
              {online ? 'Conexão disponível' : 'Sem conexão · operação local'}
            </span>
            <details className="pending-operations">
              <summary>Pendências locais: {snapshot.pendingOperations.suspendedSales + snapshot.pendingOperations.fiscalConfiguration + snapshot.pendingOperations.fiscalReady + (cart.length ? 1 : 0)}</summary>
              <div>
                <p>Vendas e cashback são gravados neste computador ao concluir.</p>
                <button type="button" onClick={() => setView('pos')}>Venda atual ainda não concluída: {cart.length ? `${cart.length} item(ns)` : 'nenhuma'}</button>
                <button type="button" onClick={() => setView('pos')}>Vendas suspensas: {snapshot.pendingOperations.suspendedSales}</button>
                {can('FISCAL_MANAGE') && <button type="button" onClick={() => setView('fiscal')}>Documentos fiscais com configuração pendente: {snapshot.pendingOperations.fiscalConfiguration}</button>}
                {can('FISCAL_MANAGE') && <button type="button" onClick={() => setView('fiscal')}>Documentos fiscais prontos localmente: {snapshot.pendingOperations.fiscalReady}</button>}
                <small>Documentos prontos ainda aguardam a etapa fiscal externa.</small>
              </div>
            </details>
            {can('CASH_MANAGE') ? (
              <button type="button" className={`cash-state cash-shortcut ${snapshot.cashSession ? 'open' : ''}`}
                onClick={() => snapshot.cashSession ? requestCloseCash() : setDialog('open-cash')}
                title={snapshot.cashSession ? 'Conferir e fechar caixa (F8)' : 'Abrir caixa (F8)'}>
                {snapshot.cashSession ? 'Conferir caixa' : 'Abrir caixa'} <kbd>F8</kbd>
              </button>
            ) : <span className={`cash-state ${snapshot.cashSession ? 'open' : ''}`}>
              {snapshot.cashSession ? 'Caixa aberto' : 'Caixa fechado'}
            </span>}
            {view !== 'pos' && (
              <button className="back-to-pos" onClick={() => setView('pos')} title="Voltar ao PDV">
                <ShoppingBasket size={17} />
                <span>Ir ao caixa</span>
                <kbd>F2</kbd>
              </button>
            )}
            <span>
              <strong>{currentUser?.name}</strong>
              <small>{currentUser?.role === 'ADMIN' ? 'Administrador' : 'Operador de caixa'}</small>
            </span>
            <button onClick={() => void logout()} title="Sair">
              <LogOut size={17} />
            </button>
          </div>
        </header>
        {view === 'pos' && (
          <section className="pos-grid">
            <div className="catalog-panel">
              <form className="search" onSubmit={searchSubmit}>
                <Search size={21} />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => setScannerFocused(true)}
                  onBlur={() => setScannerFocused(false)}
                  placeholder="Código de barras, SKU ou nome"
                  disabled={!snapshot.cashSession}
                />
                <kbd>F3</kbd>
                <button
                  className="scanner-test-trigger"
                  type="button"
                  onClick={() => {
                    setScannerTestResult(null);
                    setDialog('scanner-test');
                  }}
                >
                  <ScanBarcode size={17} />
                  Testar leitor
                </button>
              </form>
              <div className={`scanner-strip ${lastScan?.kind ?? ''}`} aria-live="polite">
                <div className="scanner-state">
                  <ScanBarcode size={19} />
                  <span>
                    <strong>
                      {!snapshot.cashSession
                        ? 'Leitor aguardando abertura do caixa'
                        : scannerFocused
                          ? 'Leitor pronto'
                          : 'Pressione F3 para receber leituras'}
                    </strong>
                    <small>
                      {lastScan
                        ? `${lastScan.code} · ${new Date(lastScan.timestamp).toLocaleTimeString('pt-BR')}`
                        : 'Conexão USB em modo teclado · finalização com Enter'}
                    </small>
                  </span>
                </div>
                {lastScan && (
                  <div className="scanner-result">
                    <span>
                      <strong>{lastScan.productName}</strong>
                      <small>
                        {lastScan.kind === 'success'
                          ? `Incluído na venda · quantidade ${lastScan.quantity}`
                          : 'Nenhum item foi incluído'}
                      </small>
                    </span>
                    {lastScan.kind === 'error' && can('PRODUCT_MANAGE') && (
                      <button
                        className="secondary small"
                        type="button"
                        onClick={() => setDialog('quick-product')}
                      >
                        Cadastrar este código
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="pos-quick-metrics" aria-label="Resumo operacional">
                <div><small>Vendas hoje</small><strong>{snapshot.cashSummary?.salesCount ?? 0}</strong></div>
                <div><small>Faturamento</small><strong>{money(snapshot.cashSummary?.salesTotal ?? '0')}</strong></div>
                <div className={(inventorySummary.lowStock > 0 ? 'attention' : '')}><small>Estoque baixo</small><strong>{inventorySummary.lowStock}</strong></div>
                <div><small>Suspensas</small><strong>{snapshot.suspendedSales.length}</strong></div>
              </div>
              <div className="section-title">
                <div>
                  <small>CATÁLOGO</small>
                  <h2>Produtos disponíveis</h2>
                </div>
                <span>{filtered.length} item(ns)</span>
              </div>
              {categories.length > 0 && (
                <div className="category-filters" aria-label="Filtrar por categoria">
                  {['TODAS', ...categories].map((category) => (
                    <button
                      key={category}
                      type="button"
                      className={categoryFilter === category ? 'active' : ''}
                      onClick={() => setCategoryFilter(category)}
                    >
                      {category === 'TODAS' ? 'Todas' : category}
                    </button>
                  ))}
                </div>
              )}
              {favorites.length > 0 && snapshot.cashSession && (
                <div className="favorite-products" aria-label="Produtos favoritos">
                  {snapshot.products.filter((p) => p.active && favorites.includes(p.id)).map((p) => (
                    <button key={p.id} type="button" onClick={() => addProduct(p)}>{p.name}</button>
                  ))}
                </div>
              )}
              {snapshot.cashSession && topProducts.length > 0 && (
                <div className="favorite-products" aria-label="Mais vendidos nos últimos 30 dias">
                  <strong>Mais vendidos · 30 dias</strong>
                  {topProducts.map((item) => {
                    const product = snapshot.products.find((candidate) => candidate.sku === item.sku && candidate.active);
                    return product ? <button key={product.id} type="button" disabled={product.tracksInventory && numberValue(product.stock) <= 0} onClick={() => addProduct(product)}>{product.name}</button> : null;
                  })}
                </div>
              )}
              {!snapshot.cashSession ? (
                <Empty
                  icon={Banknote}
                  title="Abra o caixa para começar"
                  text="A abertura identifica o operador e registra o valor inicial disponível."
                  action="Abrir caixa"
                  onAction={() => setDialog('open-cash')}
                />
              ) : snapshot.products.length === 0 ? (
                <Empty
                  icon={PackagePlus}
                  title="Cadastre o primeiro produto"
                  text="Informe preço e estoque para disponibilizá-lo imediatamente no caixa."
                  action={can('PRODUCT_MANAGE') ? 'Cadastrar produto' : undefined}
                  onAction={can('PRODUCT_MANAGE') ? () => setDialog('product') : undefined}
                />
              ) : (
                <div className="product-list">
                  {filtered.map((p) => (
                    <div className="catalog-product" key={p.id}>
                      <button onClick={() => addProduct(p)} disabled={p.tracksInventory && numberValue(p.stock) <= 0}>
                        <span><strong>{p.name}</strong><small>{p.sku} · {p.tracksInventory ? `Estoque ${p.stock} ${p.unit}` : 'Sem controle de estoque'}</small></span>
                        <b>{money(p.price)}</b>
                      </button>
                      {p.barcode && <button className="catalog-label-button" type="button"
                        aria-label={`Gerar etiquetas de ${p.name}`}
                        onClick={() => { setSelectedProduct(p); setDialog('product-labels'); }}>
                        Etiquetas
                      </button>}
                      <button className="favorite-toggle" type="button" aria-label={`${favorites.includes(p.id) ? 'Remover' : 'Adicionar'} ${p.name} dos favoritos`} onClick={() => toggleFavorite(p.id)}>{favorites.includes(p.id) ? '★' : '☆'}</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <aside className="sale-panel">
              <div className="folio">
                {String(
                  snapshot.recentSales[0]?.number ? snapshot.recentSales[0].number + 1 : 1,
                ).padStart(2, '0')}
              </div>
              <div className="section-title">
                <div>
                  <small>VENDA ATUAL</small>
                  <h2>{cart.length ? `${cart.length} item(ns)` : 'Aguardando itens'}</h2>
                </div>
                {cart.length > 0 && (
                  <button className="icon" onClick={discardCurrentSale} title="Descartar venda">
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
              <div className="sale-context">
                <select
                  value={customerId}
                  onChange={(e) => { setCustomerId(e.target.value); setRedeemCashback(0); }}
                  aria-label="Cliente da venda"
                >
                  <option value="">Consumidor não identificado</option>
                  {snapshot.customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                      {customer.document ? ` · ${formatBrazilianDocument(customer.document)}` : ''}
                    </option>
                  ))}
                </select>
                {can('CUSTOMER_MANAGE') && <button type="button" onClick={() => setDialog('customer')}>+ Cliente</button>}
                <button type="button" onClick={() => setDialog('discount')} disabled={!cart.length}>
                  Desconto {saleDiscount > 0 ? money(saleDiscount) : ''}
                </button>
              </div>
              <div className="sale-queue-actions">
                <button
                  type="button"
                  disabled={!cart.length}
                  onClick={() => setDialog('suspend-sale')}
                >
                  <Pause size={15} /> Suspender venda
                </button>
                <button type="button" onClick={() => setDialog('suspended-sales')}>
                  <History size={15} /> Suspensas ({snapshot.suspendedSales.length})
                </button>
                <button type="button" disabled={!cart.length} onClick={() => setDialog('create-quotation')}>
                  Salvar orçamento
                </button>
                <button type="button" onClick={() => void showQuotations()}>
                  Orçamentos
                </button>
              </div>
              <div className="cart">
                {cart.length === 0 ? (
                  <div className="cart-empty">
                    <ShoppingBasket size={32} />
                    <span>Leia um código ou selecione um produto</span>
                  </div>
                ) : (
                  cart.map((item) => (
                    <div className="cart-row" key={item.id}>
                      <div>
                        <strong>{item.name}</strong>
                        <small>
                          {item.quantity} × {money(item.price)}
                        </small>
                        <button
                          className="item-discount"
                          type="button"
                          onClick={() => {
                            setSelectedProduct(item);
                            setDialog('item-discount');
                          }}
                        >
                          Desconto{item.discount > 0 ? ` ${money(item.discount)}` : ''}
                        </button>
                      </div>
                      <div className="quantity">
                        <button
                          type="button"
                          aria-label={`Diminuir quantidade de ${item.name}`}
                          title="Diminuir quantidade"
                          disabled={item.quantity <= 1}
                          onClick={() => changeItemQuantity(item, -1)}
                        >
                          <Minus size={14} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Aumentar quantidade de ${item.name}`}
                          title="Aumentar quantidade"
                          disabled={
                            item.tracksInventory && item.quantity >= numberValue(item.stock)
                          }
                          onClick={() => changeItemQuantity(item, 1)}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <b>{money(numberValue(item.price) * item.quantity - item.discount)}</b>
                      <button
                        className="remove"
                        onClick={() => removeCartItem(item.id)}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))
                )}
              </div>
              {promoDiscount > 0 && <p className="hint">Promoções aplicadas: {money(promoDiscount)}. O melhor desconto ativo por item é aplicado automaticamente.</p>}
              {customerId && <div className="loyalty-redeem">
                <label htmlFor="redeem-cashback">Cashback disponível: {money(selectedCustomerBalance)}</label>
                <input id="redeem-cashback" type="number" min="0" max={Math.max(0, Math.min(selectedCustomerBalance, subtotalAfterDiscounts)).toFixed(2)} step="0.01"
                  value={redeemCashback} onChange={(event) => setRedeemCashback(Number(event.target.value) || 0)} />
                <small>Resgate nesta venda · ganho: {snapshot.loyaltyEarnRate}% sobre o valor pago.</small>
              </div>}
              <div className="total">
                <span>Total</span>
                <strong>{money(total)}</strong>
              </div>
              <button
                className="primary"
                disabled={!cart.length || total <= 0 || redeemCashback < 0 || redeemCashback > selectedCustomerBalance || redeemCashback > subtotalAfterDiscounts}
                onClick={() => void openPayment()}
              >
                Receber pagamento <kbd>F4</kbd>
              </button>
            </aside>
          </section>
        )}
        {view === 'products' && (can('PRODUCT_MANAGE') || can('POS_SALE')) && (
          <Page
            title={can('PRODUCT_MANAGE') ? 'Cadastro de produtos' : 'Produtos e etiquetas'}
            description={can('PRODUCT_MANAGE')
              ? 'Produtos ficam disponíveis no PDV assim que são cadastrados.'
              : 'Consulte os produtos e gere etiquetas para impressão.'}
            action={can('PRODUCT_MANAGE') ? 'Novo produto' : undefined}
            onAction={can('PRODUCT_MANAGE') ? () => setDialog('product') : undefined}
          >
            {can('PRODUCT_MANAGE') && (<>
            <form className="product-scan-form" onSubmit={(event) => {
              event.preventDefault();
              const code = productScan.trim();
              if (!code) return;
              const existing = snapshot.products.find((product) => product.barcode === code);
              if (existing) {
                setSelectedProduct(existing);
                setDialog('edit-product');
                setNotice({ kind: 'ok', text: `Código já cadastrado para ${existing.name}.` });
              } else {
                setPendingBarcode(code);
                setDialog('quick-product');
              }
              setProductScan('');
            }}>
              <ScanBarcode size={20} aria-hidden="true" />
              <input aria-label="Ler ou digitar código de barras para cadastrar produto" placeholder="Leia ou digite o código e pressione Enter" value={productScan} onChange={(event) => setProductScan(event.target.value)} />
              <button className="secondary" type="submit">Localizar ou cadastrar</button>
            </form>
            <div className="metric-grid stock-metrics">
              <Metric label="Produtos ativos" value={String(inventorySummary.active)} />
              <Metric label="Com controle de saldo" value={String(inventorySummary.controlled)} />
              <Metric label="Abaixo do mínimo" value={String(inventorySummary.lowStock)} />
              <Metric label="Valor em estoque" value={money(inventorySummary.value)} />
            </div>
            </>)}
            <ProductTable
              products={snapshot.products}
              showCost={can('PRODUCT_MANAGE')}
              editAction={can('PRODUCT_MANAGE') ? (product) => {
                setSelectedProduct(product);
                setDialog('edit-product');
              } : undefined}
              activeAction={can('PRODUCT_MANAGE') ? (product) => void toggleProductActive(product) : undefined}
              labelAction={(product) => { setSelectedProduct(product); setDialog('product-labels'); }}
            />
          </Page>
        )}
        {view === 'customers' && can('CUSTOMER_MANAGE') && (
          <Page
            title="Clientes"
            description="Cadastre clientes e identifique-os na venda."
            action="Novo cliente"
            onAction={() => setDialog('customer')}
          >
            {snapshot.customers.length ? (
              <div className="data-table">
                {snapshot.customers.map((customer) => (
                  <div className="data-row customer-row" key={customer.id}>
                    <strong>{customer.name}</strong>
                    <span>{customer.document ? formatBrazilianDocument(customer.document) : 'Sem CPF/CNPJ'}</span>
                    <span>{customer.phone}</span>
                    <span>{customer.email}</span>
                    <div className="customer-actions">
                      <details onToggle={(event) => { if (event.currentTarget.open && !customerHistory[customer.id]) void window.pdvDesktop!.getCustomerHistory({ customerId: customer.id }).then((history) => setCustomerHistory((current) => ({ ...current, [customer.id]: history }))).catch(showError); }}>
                        <summary>Compras</summary>
                        {(customerHistory[customer.id] ?? []).map((sale) => (
                          <div key={sale.number}>
                            Venda #{sale.number} · {dateTime(sale.completedAt)} · {money(sale.total)}
                            {can('SALES_OVERRIDE') && sale.status === 'COMPLETED' && sale.items.some((item) => numberValue(item.returnableQuantity) > 0) && (
                              <button className="secondary small" onClick={() => { setSelectedCustomer(customer); setHistorySale(sale); setSelectedSale(sale.number); setDialog('return-sale'); }}>Devolver</button>
                            )}
                          </div>
                        ))}
                        {customerHistory[customer.id]?.length === 0 && <small>Nenhuma compra vinculada.</small>}
                      </details>
                      {can('CUSTOMER_PRIVACY') && !customer.anonymizedAt && (
                        <>
                          <button
                            className="secondary small"
                            onClick={() => void exportCustomerPrivacy(customer)}
                            title="Exportar dados pessoais"
                          >
                            <FileLock2 size={14} /> LGPD
                          </button>
                          <button
                            className="danger-outline small"
                            onClick={() => {
                              setSelectedCustomer(customer);
                              setDialog('anonymize-customer');
                            }}
                          >
                            Anonimizar
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                icon={Users}
                title="Nenhum cliente cadastrado"
                text="Cadastre o primeiro cliente para vinculá-lo às vendas."
              />
            )}
          </Page>
        )}
        {view === 'purchases' && can('PURCHASE_MANAGE') && (
          <Page
            title="Entradas fiscais"
            description="Cadastre fornecedores e confirme entradas de mercadorias por lançamento manual ou XML da NF-e."
            action="Nova entrada"
            onAction={() => setDialog('purchase-invoice')}
          >
            <div className="purchase-overview">
              <Metric
                label="Fornecedores ativos"
                value={String(snapshot.suppliers.filter((supplier) => supplier.active).length)}
              />
              <Metric label="Notas lançadas" value={String(snapshot.purchaseInvoices.length)} />
              <Metric
                label="Total das entradas"
                value={money(
                  snapshot.purchaseInvoices.reduce(
                    (sum, invoice) => sum + numberValue(invoice.total),
                    0,
                  ),
                )}
              />
            </div>
            <div className="purchase-toolbar">
              <div>
                <strong>Fornecedores</strong>
                <span>O CNPJ é usado para reconhecer automaticamente o emitente do XML.</span>
              </div>
              <button className="secondary" type="button" onClick={() => setDialog('supplier')}>
                <Plus size={16} /> Cadastrar fornecedor
              </button>
            </div>
            <div className="supplier-strip">
              {snapshot.suppliers.length ? (
                snapshot.suppliers.map((supplier) => (
                  <article className={supplier.active ? '' : 'inactive'} key={supplier.id}>
                    <div>
                      <strong>{supplier.tradeName || supplier.legalName}</strong>
                      <span>{supplier.legalName}</span>
                      <small>CNPJ {supplier.cnpj}</small>
                    </div>
                    <button
                      className={supplier.active ? 'danger-outline small' : 'secondary small'}
                      type="button"
                      onClick={() => void toggleSupplierActive(supplier)}
                    >
                      {supplier.active ? 'Desativar' : 'Ativar'}
                    </button>
                  </article>
                ))
              ) : (
                <p>Nenhum fornecedor cadastrado.</p>
              )}
            </div>
            <section className="purchase-ledger">
              <div className="purchase-ledger-head">
                <div>
                  <small>HISTÓRICO DE ENTRADAS</small>
                  <h3>Notas confirmadas</h3>
                </div>
                <span>
                  As notas confirmadas não podem ser lançadas novamente com a mesma chave.
                </span>
              </div>
              {snapshot.purchaseInvoices.length ? (
                <div className="purchase-invoice-list">
                  {snapshot.purchaseInvoices.map((invoice) => (
                    <details key={invoice.id}>
                      <summary>
                        <span>
                          <strong>NF-e {invoice.number}</strong>
                          <small>
                            Série {invoice.series} · Entrada{' '}
                            {new Date(`${invoice.entryDate}T12:00:00`).toLocaleDateString('pt-BR')}
                          </small>
                        </span>
                        <span>
                          <strong>{invoice.supplierName}</strong>
                          <small>CNPJ {invoice.supplierCnpj}</small>
                        </span>
                        <span className="invoice-source">
                          {invoice.source === 'XML' ? 'XML importado' : 'Lançamento manual'}
                        </span>
                        <b>{money(invoice.total)}</b>
                      </summary>
                      <div className="invoice-items">
                        <div className="invoice-item head">
                          <span>Produto associado</span>
                          <span>Item do fornecedor</span>
                          <span>Quantidade</span>
                          <span>Custo unitário</span>
                          <span>Total</span>
                        </div>
                        {invoice.items.map((item) => (
                          <div className="invoice-item" key={item.id}>
                            <span>
                              <strong>{item.productName}</strong>
                              <small>SKU {item.sku}</small>
                            </span>
                            <span>{item.description}</span>
                            <span>
                              {item.quantity} {item.unit}
                            </span>
                            <span>{money(item.unitCost)}</span>
                            <b>{money(item.total)}</b>
                          </div>
                        ))}
                        <footer>
                          Registrada por {invoice.createdByName || 'Administrador'} em{' '}
                          {dateTime(invoice.createdAt)}
                          {invoice.accessKey ? ` · Chave ${invoice.accessKey}` : ''}
                        </footer>
                      </div>
                    </details>
                  ))}
                </div>
              ) : (
                <Empty
                  icon={FileInput}
                  title="Nenhuma entrada fiscal"
                  text="Cadastre um fornecedor e registre a primeira nota de compra."
                />
              )}
            </section>
          </Page>
        )}
        {view === 'inventory' && can('INVENTORY_MANAGE') && (
          <Page
            title="Controle de estoque"
            description="Entradas e saídas manuais ficam registradas no histórico local."
          >
            <div className="metric-grid stock-metrics">
              <Metric label="Itens controlados" value={String(inventorySummary.controlled)} />
              <Metric label="Abaixo do mínimo" value={String(inventorySummary.lowStock)} />
              <Metric label="Valor pelo custo" value={money(inventorySummary.value)} />
            </div>
            <section className="ledger-panel">
              <h3>Alertas e sugestão de compra</h3>
              <p>Reposição sugerida para atingir o estoque mínimo. Revise a quantidade antes de comprar.</p>
              {lowStockSuggestions.length ? lowStockSuggestions.map((product) => (
                <div className="data-row" key={product.id}>
                  <strong>{product.name}</strong> · saldo {product.stock} {product.unit} · mínimo {product.minimumStock} · sugerido {Math.max(0, numberValue(product.minimumStock) - numberValue(product.stock)).toFixed(4)} {product.unit}
                </div>
              )) : <p>Nenhum produto abaixo do mínimo.</p>}
            </section>
            <section className="ledger-panel">
              <h3>Contagem por lote</h3>
              <p>Preencha somente os itens contados. Confira as divergências antes de aplicar.</p>
              {snapshot.products.filter((product) => product.active && product.tracksInventory).map((product) => (
                <label className="data-row" key={product.id}>
                  <strong>{product.sku} · {product.name}</strong> · sistema {product.stock} {product.unit}
                  <input type="number" min="0" step="0.0001" placeholder="Contagem" value={countBatch[product.id] ?? ''} onChange={(event) => setCountBatch((current) => ({ ...current, [product.id]: event.target.value }))} />
                  {countBatch[product.id] !== undefined && countBatch[product.id] !== '' && <span>Diferença: {(Number(countBatch[product.id]) - numberValue(product.stock)).toFixed(4)}</span>}
                </label>
              ))}
              <button className="primary" type="button" disabled={!countDifferences.length || countApplying} onClick={() => void applyCountBatch()}>Aplicar {countDifferences.length} divergência(s)</button>
            </section>
            <ProductTable
              products={snapshot.products}
              stockAction={(p) => {
                setSelectedProduct(p);
                setDialog('stock');
              }}
              editAction={(product) => {
                setSelectedProduct(product);
                setDialog('edit-product');
              }}
            />
            <section className="ledger-panel">
              <div className="ledger-head">
                <div>
                  <small>RASTREABILIDADE</small>
                  <h3>Histórico de movimentações</h3>
                  <p>Entradas, vendas, devoluções e ajustes, com o saldo após cada operação.</p>
                </div>
                <div className="ledger-filters">
                  <label>
                    Produto
                    <select
                      value={inventoryProductFilter}
                      onChange={(event) => setInventoryProductFilter(event.target.value)}
                    >
                      <option value="ALL">Todos</option>
                      {snapshot.products
                        .filter((product) => product.tracksInventory)
                        .map((product) => (
                          <option value={product.id} key={product.id}>
                            {product.sku} · {product.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Movimento
                    <select
                      value={inventoryTypeFilter}
                      onChange={(event) => setInventoryTypeFilter(event.target.value)}
                    >
                      <option value="ALL">Todos</option>
                      <option value="IN">Entradas</option>
                      <option value="OUT">Saídas</option>
                      <option value="OPENING">Estoque inicial</option>
                      <option value="PURCHASE">Entradas por NF-e</option>
                      <option value="SALE">Vendas</option>
                      <option value="ADJUSTMENT">Ajustes</option>
                    </select>
                  </label>
                </div>
              </div>
              {filteredInventoryMovements.length ? (
                <div className="data-table ledger-table">
                  <div className="data-header inventory-ledger-row">
                    <span>Data</span>
                    <span>Produto</span>
                    <span>Origem</span>
                    <span>Movimento</span>
                    <span>Saldo</span>
                  </div>
                  {filteredInventoryMovements.map((movement) => {
                    const incoming = numberValue(movement.quantity) > 0;
                    return (
                      <div className="data-row inventory-ledger-row" key={movement.id}>
                        <span>{dateTime(movement.createdAt)}</span>
                        <span>
                          <strong>{movement.productName}</strong>
                          <small>SKU {movement.sku}</small>
                        </span>
                        <span>
                          {movement.saleNumber
                            ? `Venda #${movement.saleNumber}`
                            : movement.purchaseInvoiceNumber
                              ? `NF-e ${movement.purchaseInvoiceNumber}`
                              : movement.reason}
                        </span>
                        <strong className={incoming ? 'movement-in' : 'movement-out'}>
                          {incoming ? '+' : '−'} {movement.quantity.replace('-', '')}{' '}
                          {movement.unit}
                        </strong>
                        <b>
                          {movement.balanceAfter} {movement.unit}
                        </b>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="ledger-empty">Nenhuma movimentação corresponde aos filtros.</p>
              )}
            </section>
          </Page>
        )}
        {view === 'receivables' && can('RECEIVABLE_MANAGE') && (
          <Page
            title="Contas a receber"
            description="Parcelas do crediário, vencimentos e baixas financeiras por cliente."
          >
            <div className="metrics">
              <Metric
                label="Saldo em aberto"
                value={money(
                  snapshot.receivables
                    .filter((item) => ['OPEN', 'PARTIAL'].includes(item.status))
                    .reduce((sum, item) => sum + numberValue(item.outstanding), 0),
                )}
              />
              <Metric
                label="Parcelas vencidas"
                value={String(snapshot.receivables.filter((item) => item.overdue).length)}
              />
              <Metric
                label="Parcelas quitadas"
                value={String(snapshot.receivables.filter((item) => item.status === 'PAID').length)}
              />
            </div>
            {snapshot.receivables.length ? (
              <div className="sales-list">
                {snapshot.receivables.map((item) => (
                  <article className="sale-record" key={item.id}>
                    <header>
                      <div>
                        <strong>{item.customerName}</strong>
                        <span>
                          Venda #{item.saleNumber} · Parcela {item.installmentNumber} · Vencimento{' '}
                          {new Date(`${item.dueDate}T12:00:00`).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                      <b>{money(item.outstanding)}</b>
                    </header>
                    <footer className="sale-payment">
                      <span>
                        Original: {money(item.amount)} · Recebido: {money(item.paid)}
                      </span>
                      <strong>
                        {item.status === 'PAID'
                          ? 'QUITADA'
                          : item.status === 'CANCELLED'
                            ? 'CANCELADA'
                            : item.overdue
                              ? 'VENCIDA'
                              : item.status === 'PARTIAL'
                                ? 'PARCIAL'
                                : 'EM ABERTO'}
                      </strong>
                    </footer>
                    {['OPEN', 'PARTIAL'].includes(item.status) && (
                      <button
                        className="reprint-sale"
                        disabled={!snapshot.cashSession}
                        title={!snapshot.cashSession ? 'Abra o caixa para receber' : ''}
                        onClick={() => {
                          setSelectedReceivable(item);
                          setDialog('settle-receivable');
                        }}
                      >
                        <Banknote size={15} /> Receber parcela
                      </button>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <Empty
                icon={CalendarClock}
                title="Nenhuma conta a receber"
                text="Vendas no crediário aparecerão aqui."
              />
            )}
          </Page>
        )}
        {view === 'sales' && can('SALES_VIEW') && (
          <Page
            title="Vendas concluídas"
            description="Últimas vendas registradas neste computador."
          >
            {snapshot.recentSales.length ? (
              <div className="sales-list">
                {snapshot.recentSales.map((s) => (
                  <article className="sale-record" key={s.number}>
                    <header>
                      <div>
                        <strong>
                          Venda #{s.number} {s.status === 'CANCELLED' && '· CANCELADA'}
                        </strong>
                        <span>
                          {dateTime(s.completedAt)} · {s.operatorName}
                          {s.customerName ? ` · ${s.customerName}` : ''}
                        </span>
                      </div>
                      <b>{money(s.total)}</b>
                    </header>
                    <div className="sale-items-header">
                      <span>Produto</span>
                      <span>Código</span>
                      <span>Qtd.</span>
                      <span>Unitário</span>
                      <span>Total</span>
                    </div>
                    {s.items.map((item, index) => (
                      <div className="sale-item-detail" key={`${item.sku}-${index}`}>
                        <strong>{item.name}</strong>
                        <span>
                          <b>SKU {item.sku}</b>
                          {item.barcode ? ` · EAN ${item.barcode}` : ' · Sem código de barras'}
                        </span>
                        <span>
                          {item.quantity} {item.unit}
                          {numberValue(item.returnedQuantity) > 0 && (
                            <small className="returned-quantity">
                              Devolvido: {item.returnedQuantity} {item.unit}
                            </small>
                          )}
                        </span>
                        <span>{money(item.unitPrice)}</span>
                        <b>{money(item.total)}</b>
                      </div>
                    ))}
                    <footer className="sale-payment">
                      <span>
                        Pagamento:{' '}
                        {s.payments.map((payment) => paymentDescription(payment)).join(' + ')}
                      </span>
                      <span>
                        Desconto: {money(s.discount)} · Pago: {money(s.paid)} · Troco:{' '}
                        {money(s.change)}
                      </span>
                    </footer>
                    {s.returnStatus !== 'NONE' && (
                      <div className={`return-status ${s.returnStatus.toLowerCase()}`}>
                        <strong>
                          {s.returnStatus === 'FULL' ? 'DEVOLUÇÃO TOTAL' : 'DEVOLUÇÃO PARCIAL'} ·{' '}
                          {money(s.returnedTotal)}
                        </strong>
                        {s.returns.map((saleReturn) => (
                          <span key={saleReturn.number}>
                            #{saleReturn.number} · {dateTime(saleReturn.createdAt)} ·{' '}
                            {paymentName(saleReturn.method)} · {money(saleReturn.total)} ·{' '}
                            {saleReturn.reason}
                          </span>
                        ))}
                      </div>
                    )}
                    <button className="reprint-sale" onClick={() => void printReceipt(s.number)}>
                      <Printer size={15} /> Imprimir comprovante
                    </button>
                    {s.status === 'COMPLETED' &&
                      s.items.some((item) => numberValue(item.returnableQuantity) > 0) &&
                      can('SALES_OVERRIDE') && (
                        <button
                          className="return-sale"
                          onClick={() => {
                            setSelectedSale(s.number);
                            setDialog('return-sale');
                          }}
                        >
                          <RotateCcw size={15} /> Troca / devolução
                        </button>
                      )}
                    {s.status === 'COMPLETED' &&
                    s.returnStatus === 'NONE' &&
                    can('SALES_OVERRIDE') ? (
                      <button
                        className="cancel-sale"
                        onClick={() => {
                          setSelectedSale(s.number);
                          setDialog('cancel-sale');
                        }}
                      >
                        Cancelar venda
                      </button>
                    ) : s.status === 'CANCELLED' ? (
                      <p className="cancel-reason">Motivo: {s.cancellationReason}
                        {s.cancellationRefundMethod && <> · Restituição: {paymentName(s.cancellationRefundMethod)}
                          {' '}{money(s.cancellationRefund)}
                          {s.cancellationRefundReference && ` · Ref. ${s.cancellationRefundReference}`}</>}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : (
              <Empty
                icon={ReceiptText}
                title="Nenhuma venda concluída"
                text="As vendas finalizadas aparecerão aqui."
              />
            )}
          </Page>
        )}
        {view === 'cash' && can('CASH_MANAGE') && (
          <Page
            title="Controle de caixa"
            description="Abertura e fechamento com conferência do saldo em dinheiro."
          >
            {snapshot.cashSession ? (
              <div className="cash-dashboard">
                <div className="cash-card">
                  <span>CAIXA ABERTO</span>
                  <h2>{snapshot.cashSession.operatorName}</h2>
                  <p>
                    Aberto em {dateTime(snapshot.cashSession.openedAt)} · Fundo inicial:{' '}
                    <strong>{money(snapshot.cashSession.openingAmount)}</strong>
                  </p>
                  {snapshot.cashSummary?.expectedAmount && <div className="cash-highlight">
                    <small>Saldo esperado agora</small>
                    <strong>{money(snapshot.cashSummary?.expectedAmount ?? snapshot.cashSession.openingAmount)}</strong>
                    <span>Valor de referência para a conferência no fechamento. Vendas digitais não entram neste saldo físico.</span>
                  </div>}
                  <div className="cash-actions">
                    <button className="primary compact" onClick={requestCloseCash}>
                      Fechar e conferir caixa
                    </button>
                    <button
                      className="secondary cash-action"
                      onClick={() => setDialog('cash-movement')}
                    >
                      Sangria ou suprimento
                    </button>
                  </div>
                </div>
                {snapshot.cashSummary?.expectedAmount && <div className="cash-metrics">
                  <Metric label="Vendas no turno" value={String(snapshot.cashSummary?.salesCount ?? 0)} />
                  <Metric label="Total vendido" value={money(snapshot.cashSummary?.salesTotal ?? '0')} />
                  <Metric label="Recebido em dinheiro" value={money(snapshot.cashSummary?.cashSales ?? '0')} />
                  <Metric label="Recebido digital" value={money(snapshot.cashSummary?.nonCashSales ?? '0')} />
                  <Metric label="Recebimentos" value={money(snapshot.cashSummary?.receivableCash ?? '0')} />
                  <Metric label="Suprimentos" value={money(snapshot.cashSummary?.supplies ?? '0')} />
                  <Metric label="Sangrias" value={money(snapshot.cashSummary?.withdrawals ?? '0')} />
                </div>}
                {snapshot.cashSummary?.expectedAmount && <div className="cash-breakdown">
                  <header>
                    <div>
                      <small>COMPOSIÇÃO DO SALDO</small>
                      <h3>Conferência projetada</h3>
                    </div>
                    <span>{snapshot.cashSummary?.suspendedSales ?? 0} venda(s) suspensa(s)</span>
                  </header>
                  <div className="cash-breakdown-grid">
                    <span>Fundo inicial <b>{money(snapshot.cashSession.openingAmount)}</b></span>
                    <span>+ Vendas em dinheiro <b>{money(snapshot.cashSummary?.cashSales ?? '0')}</b></span>
                    <span>Vendas digitais (fora da gaveta) <b>{money(snapshot.cashSummary?.nonCashSales ?? '0')}</b></span>
                    <span>+ Recebimentos <b>{money(snapshot.cashSummary?.receivableCash ?? '0')}</b></span>
                    <span>+ Suprimentos <b>{money(snapshot.cashSummary?.supplies ?? '0')}</b></span>
                    <span>− Troco concedido <b>{money(snapshot.cashSummary?.change ?? '0')}</b></span>
                    <span>− Sangrias <b>{money(snapshot.cashSummary?.withdrawals ?? '0')}</b></span>
                    <span>− Restituições em dinheiro <b>{money(snapshot.cashSummary?.cashReturns ?? '0')}</b></span>
                  </div>
                </div>}
                <div className="cash-movements">
                  <header><strong>Últimas movimentações</strong><small>Mais recentes primeiro</small></header>
                  {snapshot.cashEvents.length ? snapshot.cashEvents.map((movement) => (
                    <div key={movement.id}>
                      <span>
                        <strong>{movement.type === 'SUPPLY' ? 'Suprimento' : movement.type === 'WITHDRAWAL' ? 'Sangria' : 'Devolução em dinheiro'}</strong> · {movement.reason}
                        <small>{dateTime(movement.createdAt)}</small>
                      </span>
                      <b className={movement.type === 'SUPPLY' ? 'cash-in' : 'cash-out'}>
                        {movement.type === 'SUPPLY' ? '+' : '−'} {money(movement.amount)}
                      </b>
                    </div>
                  )) : <p className="cash-empty">Nenhuma movimentação adicional neste turno.</p>}
                </div>
              </div>
            ) : (
              <Empty
                icon={Banknote}
                title="Caixa fechado"
                text="Abra um novo turno para começar a operar."
                action="Abrir caixa"
                onAction={() => setDialog('open-cash')}
              />
            )}
            {snapshot.cashClosings.length > 0 && (
              <section className="cash-history">
                <header>
                  <div>
                    <small>HISTÓRICO OPERACIONAL</small>
                    <h2>Fechamentos anteriores</h2>
                  </div>
                  <span>{snapshot.cashClosings.length} registro(s)</span>
                </header>
                <div className="cash-history-list">
                  {snapshot.cashClosings.map((closing) => (
                    <article key={closing.id}>
                      <div className="cash-history-main">
                        <strong>{closing.operatorName}</strong>
                        <span>
                          {dateTime(closing.closedAt)} · aberto {dateTime(closing.openedAt)}
                        </span>
                      </div>
                      <div>
                        <small>Abertura</small>
                        <b>{money(closing.openingAmount)}</b>
                      </div>
                      <div>
                        <small>Esperado</small>
                        <b>{money(closing.expectedAmount)}</b>
                      </div>
                      <div>
                        <small>Contado</small>
                        <b>{money(closing.countedAmount)}</b>
                      </div>
                      <div>
                        <small>Variação da abertura</small>
                        <b>{Number(closing.variationAmount) >= 0 ? '+' : ''}{money(closing.variationAmount)}</b>
                      </div>
                      <div className={`cash-difference ${closing.status.toLowerCase()}`}>
                        <small>{closing.status === 'MATCH' ? 'Conferência' : closing.status === 'SURPLUS' ? 'Sobra' : 'Falta'}</small>
                        <b>{closing.status === 'SURPLUS' ? '+' : ''}{money(closing.differenceAmount)}</b>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </Page>
        )}
        {view === 'finance' && can('FINANCE_MANAGE') && (
          <Page
            title="Financeiro"
            description="Controle vencimentos, despesas e pagamentos da empresa."
            action="Nova conta"
            onAction={() => setDialog('payable')}
          >
            <div className="metrics">
              <Metric
                label="Saldo a pagar"
                value={money(
                  snapshot.payables
                    .filter((item) => ['OPEN', 'PARTIAL'].includes(item.status))
                    .reduce((sum, item) => sum + numberValue(item.outstanding), 0),
                )}
              />
              <Metric
                label="Contas vencidas"
                value={String(snapshot.payables.filter((item) => item.overdue).length)}
              />
              <Metric
                label="Total pago"
                value={money(
                  snapshot.payables.reduce((sum, item) => sum + numberValue(item.paid), 0),
                )}
              />
            </div>
            {snapshot.payables.length ? (
              <div className="data-table payable-table">
                <div className="data-header payable-row">
                  <span>Conta</span>
                  <span>Categoria</span>
                  <span>Vencimento</span>
                  <span>Saldo</span>
                  <span>Status</span>
                  <span>Ação</span>
                </div>
                {snapshot.payables.map((item) => (
                  <div className="data-row payable-row" key={item.id}>
                    <span>
                      <strong>{item.description}</strong>
                      <small>{item.supplierName || item.documentNumber || 'Sem fornecedor'}</small>
                    </span>
                    <span>{item.category}</span>
                    <span>{new Date(`${item.dueDate}T12:00:00`).toLocaleDateString('pt-BR')}</span>
                    <strong>{money(item.outstanding)}</strong>
                    <span className={`status ${item.status === 'PAID' ? 'on' : ''}`}>
                      {item.status === 'PAID'
                        ? 'Paga'
                        : item.status === 'CANCELLED'
                          ? 'Cancelada'
                          : item.overdue
                            ? 'Vencida'
                            : item.status === 'PARTIAL'
                              ? 'Parcial'
                              : 'Aberta'}
                    </span>
                    {['OPEN', 'PARTIAL'].includes(item.status) ? (
                      <div className="customer-actions">
                        <button
                          className="secondary small"
                          onClick={() => {
                            setSelectedPayable(item);
                            setDialog('settle-payable');
                          }}
                        >
                          Pagar
                        </button>
                        {item.status === 'OPEN' && (
                          <button
                            className="danger-outline small"
                            onClick={() => {
                              setSelectedPayable(item);
                              setDialog('cancel-payable');
                            }}
                          >
                            Cancelar
                          </button>
                        )}
                      </div>
                    ) : (
                      <small>Encerrada</small>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                icon={HandCoins}
                title="Nenhuma conta cadastrada"
                text="Registre despesas e vencimentos para acompanhar o compromisso financeiro."
              />
            )}
          </Page>
        )}
        {view === 'fiscal' && can('FISCAL_MANAGE') && (
          <Page
            title="Configuração fiscal"
            description="Perfis reutilizáveis, diagnóstico cadastral e estimativa transparente dos tributos."
            action="Novo perfil fiscal"
            onAction={() => setDialog('tax-profile')}
          >
            <section className="fiscal-audit-panel">
              <h3>Regime tributário da empresa</h3>
              <p>Atual: {snapshot.company.taxRegime === '1' ? 'Simples Nacional' : snapshot.company.taxRegime === '2' ? 'Simples — excesso de sublimite' : snapshot.company.taxRegime === '3' ? 'Regime Normal' : 'Não selecionado'}. Os códigos e alíquotas são definidos nos perfis vinculados aos produtos.</p>
              {can('COMPANY_MANAGE') && <button type="button" className="secondary small" onClick={() => setView('company')}>Selecionar regime da empresa</button>}
            </section>
            <section className="fiscal-pipeline" aria-label="Etapas da emissão fiscal">
              <div className="pipeline-step complete">
                <b>01</b>
                <span>
                  <strong>Cálculo local</strong>
                  <small>ICMS, PIS, COFINS, IPI, FCP, DIFAL, IBS e CBS</small>
                </span>
              </div>
              <div className="pipeline-step complete">
                <b>02</b>
                <span>
                  <strong>Snapshot da venda</strong>
                  <small>Valores tributários preservados no histórico</small>
                </span>
              </div>
              <div className="pipeline-step complete">
                <b>03</b>
                <span>
                  <strong>Rascunho XML</strong>
                  <small>Numeração e diagnóstico preparados localmente</small>
                </span>
              </div>
              <div className="pipeline-step pending">
                <b>04</b>
                <span>
                  <strong>SEFAZ</strong>
                  <small>Exige certificado, schemas oficiais e webservices</small>
                </span>
              </div>
            </section>
            <div className="metric-grid stock-metrics">
              <Metric label="Perfis ativos" value={String(fiscalSummary.profiles)} />
              <Metric label="Mercadorias" value={String(fiscalSummary.goods)} />
              <Metric label="Cadastros completos" value={String(fiscalSummary.complete)} />
              <Metric label="Pendências fiscais" value={String(fiscalSummary.pending)} />
            </div>
            <section className="fiscal-audit-panel">
              <div className="section-title">
                <span>PRÉ-AUDITORIA</span>
                <h3>Prontidão fiscal antes da integração</h3>
                <p>Diagnóstico local da empresa, produtos e documentos, sem consultar a SEFAZ.</p>
              </div>
              <div className="fiscal-audit-grid">
                <article>
                  <strong>Empresa</strong>
                  {snapshot.fiscalAudit.companyChecks.map((check) => (
                    <span className={check.ok ? 'audit-ok' : 'audit-pending'} key={check.label}>
                      {check.ok ? '✓' : '!'} {check.label}
                    </span>
                  ))}
                </article>
                <article>
                  <strong>Produtos</strong>
                  <b>{snapshot.fiscalAudit.summary.productPending} pendente(s)</b>
                  {snapshot.fiscalAudit.productPending.slice(0, 4).map((product) => (
                    <span className="audit-pending" key={product.id}>
                      {product.sku} · {product.name}: {product.pending.join(', ')}
                    </span>
                  ))}
                  {!snapshot.fiscalAudit.productPending.length && (
                    <span className="audit-ok">✓ Cadastros ativos verificados</span>
                  )}
                </article>
                <article>
                  <strong>Fila local</strong>
                  <span className="audit-ok">
                    ✓ {snapshot.fiscalAudit.summary.documentsReady} pronto(s)
                  </span>
                  <span
                    className={
                      snapshot.fiscalAudit.summary.documentsPending ? 'audit-pending' : 'audit-ok'
                    }
                  >
                    {snapshot.fiscalAudit.summary.documentsPending} com pendência(s)
                  </span>
                  <button
                    className="primary small"
                    type="button"
                    onClick={() => void revalidateFiscalQueue()}
                  >
                    Revalidar fila fiscal
                  </button>
                </article>
              </div>
            </section>
            <section className="fiscal-profile-section">
              <div className="section-title">
                <span>REGRAS LOCAIS</span>
                <h3>Perfis tributários da empresa</h3>
                <p>
                  Vincule uma regra ao produto para aplicar CFOP por destino e simular ICMS, PIS,
                  COFINS e IPI sobre o preço de venda.
                </p>
              </div>
              {snapshot.fiscalProfiles.length ? (
                <div className="fiscal-profile-grid">
                  {snapshot.fiscalProfiles.map((profile) => {
                    const linkedProducts = snapshot.products.filter(
                      (product) => product.fiscalProfileId === profile.id,
                    ).length;
                    return (
                      <article
                        className={`fiscal-profile-card ${profile.active ? '' : 'inactive'}`}
                        key={profile.id}
                      >
                        <header>
                          <div>
                            <strong>{profile.name}</strong>
                            <span>
                              {profile.taxRegime === 'SIMPLES_NACIONAL'
                                ? 'Simples Nacional'
                                : 'Regime normal'}
                            </span>
                          </div>
                          <span className={`status ${profile.active ? 'on' : ''}`}>
                            {profile.active ? 'Ativo' : 'Inativo'}
                          </span>
                        </header>
                        {profile.description && <p>{profile.description}</p>}
                        <dl>
                          <div>
                            <dt>Origem</dt>
                            <dd>{profile.merchandiseOrigin}</dd>
                          </div>
                          <div>
                            <dt>CFOP interno</dt>
                            <dd>{profile.cfopInternal}</dd>
                          </div>
                          <div>
                            <dt>Interestadual</dt>
                            <dd>{profile.cfopInterstate}</dd>
                          </div>
                          <div>
                            <dt>Produtos</dt>
                            <dd>{linkedProducts}</dd>
                          </div>
                        </dl>
                        <div className="fiscal-rate-strip">
                          <span>
                            ICMS {profile.icmsCode} · {profile.icmsRate}%
                          </span>
                          <span>
                            PIS {profile.pisCode} · {profile.pisRate}%
                          </span>
                          <span>
                            COFINS {profile.cofinsCode} · {profile.cofinsRate}%
                          </span>
                          <span>
                            IPI {profile.ipiCode} · {profile.ipiRate}%
                          </span>
                          {(numberValue(profile.icmsStRate) > 0 ||
                            numberValue(profile.fcpRate) > 0 ||
                            numberValue(profile.difalRate) > 0) && (
                            <span>
                              ST {profile.icmsStRate}% · FCP {profile.fcpRate}% · DIFAL{' '}
                              {profile.difalRate}%
                            </span>
                          )}
                          {profile.reformEnabled && (
                            <span>
                              IBS {profile.ibsStateRate}% + {profile.ibsMunicipalRate}% · CBS{' '}
                              {profile.cbsRate}% · CST {profile.rtcCst}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="secondary small"
                          onClick={() => void toggleFiscalProfile(profile)}
                        >
                          {profile.active ? 'Desativar perfil' : 'Reativar perfil'}
                        </button>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="fiscal-empty-profile">
                  Nenhum perfil criado. Cadastre a primeira regra e depois vincule-a aos produtos.
                </div>
              )}
            </section>
            <section className="fiscal-document-section">
              <div className="section-title">
                <span>DOCUMENTOS LOCAIS</span>
                <h3>Fila preparada para integração</h3>
                <p>
                  Os arquivos abaixo são rascunhos técnicos. Eles ainda não possuem assinatura,
                  chave de acesso, protocolo ou autorização da SEFAZ.
                </p>
              </div>
              {snapshot.fiscalDocuments.length ? (
                <div className="data-table">
                  <div className="data-header fiscal-document-row">
                    <span>Documento</span>
                    <span>Venda</span>
                    <span>Total</span>
                    <span>Diagnóstico</span>
                    <span>Data</span>
                    <span></span>
                  </div>
                  {snapshot.fiscalDocuments.map((document) => (
                    <div className="data-row fiscal-document-row" key={document.id}>
                      <span>
                        <strong>
                          Modelo {document.model} · {document.series}/{document.number}
                        </strong>
                        <small>{document.schemaVersion}</small>
                      </span>
                      <strong>#{document.saleNumber}</strong>
                      <strong>{money(document.total)}</strong>
                      <span>
                        <span
                          className={`status ${document.status === 'READY_FOR_INTEGRATION' ? 'on' : ''}`}
                        >
                          {document.status === 'READY_FOR_INTEGRATION'
                            ? 'Pronto para integrar'
                            : document.status === 'CANCELLED_LOCAL'
                              ? 'Cancelado localmente'
                              : `${document.validation.length} pendência(s)`}
                        </span>
                        <small>{document.validation[0] || 'Validação local concluída'}</small>
                      </span>
                      <span>{dateTime(document.createdAt)}</span>
                      <button
                        className="secondary small"
                        type="button"
                        onClick={() => void exportFiscalDraft(document.id)}
                      >
                        Exportar XML
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="fiscal-empty-profile">
                  Os rascunhos serão criados automaticamente nas próximas vendas concluídas.
                </div>
              )}
            </section>
            <div className="fiscal-toolbar">
              <div>
                <strong>Cobertura fiscal dos produtos</strong>
                <span>
                  Completo exige NCM, CFOP, CST/CSOSN e um perfil tributário ativo. Serviços não
                  entram neste diagnóstico.
                </span>
              </div>
              <label>
                Situação
                <select
                  value={fiscalFilter}
                  onChange={(event) =>
                    setFiscalFilter(event.target.value as 'ALL' | 'PENDING' | 'COMPLETE')
                  }
                >
                  <option value="ALL">Todos</option>
                  <option value="PENDING">Com pendência</option>
                  <option value="COMPLETE">Completos</option>
                </select>
              </label>
            </div>
            <div className="data-table">
              <div className="data-header fiscal-row">
                <span>Produto</span>
                <span>NCM / CEST</span>
                <span>Perfil</span>
                <span>CFOP</span>
                <span>Tributos estimados</span>
                <span>Situação</span>
                <span></span>
              </div>
              {fiscalProducts.map((product) => {
                const complete = Boolean(
                  product.ncm &&
                  product.cfop &&
                  product.taxCode &&
                  product.fiscalProfileId &&
                  product.fiscalProfileActive,
                );
                return (
                  <div className="data-row fiscal-row" key={product.id}>
                    <span>
                      <strong>{product.name}</strong>
                      <small>SKU {product.sku}</small>
                    </span>
                    <span>
                      {product.ncm || 'NCM pendente'}
                      <small>
                        {product.cest ? `CEST ${product.cest}` : 'CEST não aplicável/informado'}
                      </small>
                    </span>
                    <span>
                      {product.fiscalProfileName || 'Sem perfil'}
                      <small>
                        {product.taxCode ? `CST/CSOSN ${product.taxCode}` : 'Código pendente'}
                      </small>
                    </span>
                    <span>
                      {product.cfop || 'Pendente'}
                      <small>
                        {product.taxPreview.configured
                          ? `Interno ${product.taxPreview.cfopInternal} · Fora ${product.taxPreview.cfopInterstate}`
                          : 'Sem regra por destino'}
                      </small>
                    </span>
                    <span>
                      {product.taxPreview.configured
                        ? money(product.taxPreview.totalAmount)
                        : 'Indisponível'}
                      <small>
                        Por 1 {product.unit} a {money(product.price)}
                      </small>
                    </span>
                    <span className={`fiscal-status ${complete ? 'complete' : 'pending'}`}>
                      {complete ? 'Completo' : 'Pendente'}
                    </span>
                    <button
                      className="secondary small"
                      onClick={() => {
                        setSelectedProduct(product);
                        setDialog('fiscal');
                      }}
                    >
                      Configurar
                    </button>
                  </div>
                );
              })}
              {!fiscalProducts.length && (
                <p className="ledger-empty">Nenhum produto encontrado para este filtro.</p>
              )}
            </div>
            <p className="fiscal-disclaimer">
              A simulação usa as alíquotas configuradas sobre o preço unitário. Não substitui a
              apuração contábil e ainda não transmite NFC-e/NF-e à SEFAZ.
            </p>
          </Page>
        )}
        {view === 'offers' && currentUser?.role === 'ADMIN' && <Page title="Promoções e fidelidade" description="Regras locais aplicadas automaticamente ao finalizar a venda.">
          <div className="commercial-grid">
            <section className="commercial-card">
              <h2>{selectedPromotion ? 'Editar promoção' : 'Nova promoção'}</h2>
              <form key={selectedPromotion?.id ?? 'new'} onSubmit={submitPromotion}>
                <label>Nome<input name="name" required minLength={3} maxLength={80} defaultValue={selectedPromotion?.name ?? ''} /></label>
                <label>Aplicar a<select name="scope" value={promotionScope} onChange={(event) => setPromotionScope(event.target.value as 'PRODUCT' | 'CATEGORY')}>
                  <option value="PRODUCT">Produto</option><option value="CATEGORY">Categoria</option>
                </select></label>
                <label>{promotionScope === 'PRODUCT' ? 'Produto' : 'Categoria'}<select name="target" required defaultValue={selectedPromotion?.target ?? ''} key={`${selectedPromotion?.id ?? 'new'}-${promotionScope}`}>
                  <option value="">Selecione</option>
                  {promotionScope === 'PRODUCT' ? snapshot.products.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>) :
                    categories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select></label>
                <label>Desconto (%)<input name="rate" type="number" min="0.01" max="99.99" step="0.01" required defaultValue={selectedPromotion?.rate ?? '5.00'} /></label>
                <label>Início<input name="startsOn" type="date" required defaultValue={selectedPromotion?.startsOn ?? new Date().toISOString().slice(0, 10)} /></label>
                <label>Fim<input name="endsOn" type="date" required defaultValue={selectedPromotion?.endsOn ?? new Date().toISOString().slice(0, 10)} /></label>
                <label className="commercial-check"><input name="active" type="checkbox" defaultChecked={selectedPromotion?.active ?? true} /> Ativa</label>
                <div className="commercial-actions"><button className="primary" type="submit">Salvar promoção</button>{selectedPromotion && <button type="button" onClick={() => { setSelectedPromotion(null); setPromotionScope('PRODUCT'); }}>Cancelar edição</button>}</div>
              </form>
            </section>
            <section className="commercial-card">
              <h2>Cashback local</h2>
              <p>O cliente acumula crédito após a venda e pode usá-lo em uma compra futura. Devoluções e cancelamentos ajustam o saldo.</p>
              <form key={snapshot.loyaltyEarnRate} onSubmit={submitLoyaltySettings}>
                <label>Crédito sobre o valor pago (%)<input name="earnRate" type="number" min="0" max="100" step="0.01" required defaultValue={snapshot.loyaltyEarnRate} /></label>
                <button className="primary" type="submit">Salvar taxa</button>
              </form>
              <h3>Promoções cadastradas</h3>
              <div className="commercial-list">{snapshot.promotions.length ? snapshot.promotions.map((promo) => <article key={promo.id}>
                <strong>{promo.name} · {promo.rate}%</strong>
                <span>{promo.scope === 'PRODUCT' ? snapshot.products.find((p) => p.id === promo.target)?.name ?? 'Produto removido' : promo.target} · {promo.startsOn} a {promo.endsOn} · {promo.active ? 'Ativa' : 'Inativa'}</span>
                <button type="button" onClick={() => { setSelectedPromotion(promo); setPromotionScope(promo.scope); }}>Editar</button>
              </article>) : <p>Nenhuma promoção cadastrada.</p>}</div>
            </section>
          </div>
        </Page>}
        {view === 'operators' && currentUser?.role === 'ADMIN' && (
          <Page
            title="Usuários e permissões"
            description="Administradores configuram o sistema; operadores executam vendas e rotinas de caixa."
            action="Novo usuário"
            onAction={() => setDialog('user')}
          >
            <div className="data-table">
              <div className="data-header operator-row">
                <span>Nome</span>
                <span>Usuário</span>
                <span>Perfil</span>
                <span>Vínculo</span>
                <span>Segurança</span>
                <span>Ações</span>
              </div>
              {snapshot.users.map((user) => {
                const isOwner = user.id === currentUser.ownerAdminId;
                const canManage =
                  user.id !== currentUser.id &&
                  !isOwner &&
                  (currentUser.id === currentUser.ownerAdminId || user.role === 'CASHIER');
                return (
                  <div
                    className={`data-row operator-row ${user.active ? '' : 'inactive'}`}
                    key={user.id}
                  >
                    <strong>{user.name}</strong>
                    <span>{user.username}</span>
                    <span>{user.role === 'ADMIN' ? 'Administrador' : 'Operador de caixa'}</span>
                    <span>{isOwner ? 'Proprietário' : user.createdByName || 'Migrado'}</span>
                    <span>
                      <b className={`status ${user.active ? 'on' : ''}`}>
                        {user.active ? 'Ativo' : 'Inativo'}
                      </b>
                      <small className="security-detail">
                        {user.twoFactorEnabled ? '2FA ativo' : '2FA não configurado'}
                      </small>
                    </span>
                    <div className="operator-actions">
                      {user.id === currentUser.id ? (
                        <button
                          className="secondary small"
                          type="button"
                          onClick={() =>
                            user.twoFactorEnabled
                              ? setDialog('disable-two-factor')
                              : void startTwoFactor()
                          }
                        >
                          <KeyRound size={14} />
                          {user.twoFactorEnabled ? 'Desativar 2FA' : 'Ativar 2FA'}
                        </button>
                      ) : canManage ? (
                        <>
                          {user.role === 'CASHIER' && (
                            <button
                              className="secondary small"
                              type="button"
                              onClick={() => {
                                setSelectedUser(user);
                                setDialog('user-permissions');
                              }}
                            >
                              Permissões
                            </button>
                          )}
                          <button
                            className="secondary small"
                            type="button"
                            onClick={() => {
                              setSelectedUser(user);
                              setDialog('reset-user-password');
                            }}
                          >
                            Redefinir senha
                          </button>
                          {user.twoFactorEnabled && (
                            <button
                              className="secondary small"
                              type="button"
                              onClick={() => void resetUserTwoFactor(user)}
                            >
                              Remover 2FA
                            </button>
                          )}
                          <button
                            className={user.active ? 'danger-outline small' : 'secondary small'}
                            type="button"
                            onClick={() => void toggleUserActive(user)}
                          >
                            {user.active ? 'Desativar' : 'Ativar'}
                          </button>
                        </>
                      ) : (
                        <small>{isOwner ? 'Conta protegida' : 'Sem permissão'}</small>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Page>
        )}
        {view === 'audit' && can('AUDIT_VIEW') && (
          <Page
            title="Auditoria administrativa"
            description="Registro local das alterações sensíveis realizadas pelos administradores desta empresa."
          >
            <div
              className={`audit-integrity ${snapshot.auditIntegrity.valid ? 'valid' : 'invalid'}`}
            >
              <ShieldCheck size={22} />
              <span>
                <strong>
                  {snapshot.auditIntegrity.valid
                    ? 'Cadeia de auditoria íntegra'
                    : 'Inconsistência detectada na auditoria'}
                </strong>
                <small>
                  {snapshot.auditIntegrity.verifiedEntries} evento(s) com verificação criptográfica
                  {snapshot.auditIntegrity.legacyEntries
                    ? ` · ${snapshot.auditIntegrity.legacyEntries} anterior(es) à proteção`
                    : ''}
                </small>
              </span>
            </div>
            <div className="audit-toolbar">
              <div>
                <small>TRILHA DE CONTROLE</small>
                <strong>{snapshot.auditLog.length} eventos recentes</strong>
              </div>
              <label>
                Área
                <select
                  value={auditFilter}
                  onChange={(event) => setAuditFilter(event.target.value)}
                >
                  <option value="ALL">Todas</option>
                  <option value="USER">Usuários</option>
                  <option value="PRODUCT">Produtos e estoque</option>
                  <option value="SUPPLIER">Fornecedores</option>
                  <option value="PURCHASE_INVOICE">Entradas fiscais</option>
                  <option value="PAYABLE">Financeiro</option>
                  <option value="CUSTOMER">Clientes e LGPD</option>
                  <option value="COMPANY">Empresa</option>
                  <option value="SETTINGS">Configurações</option>
                </select>
              </label>
            </div>
            {filteredAuditLog.length ? (
              <div className="data-table audit-table">
                <div className="data-header audit-row">
                  <span>Data</span>
                  <span>Ação</span>
                  <span>Detalhes</span>
                  <span>Responsável</span>
                </div>
                {filteredAuditLog.map((entry) => (
                  <div className="data-row audit-row" key={entry.id}>
                    <span>{dateTime(entry.createdAt)}</span>
                    <span>
                      <strong>{auditActionName(entry.action)}</strong>
                      <small>{auditTargetName(entry.targetType)}</small>
                    </span>
                    <span>{auditDetails(entry) || 'Alteração registrada'}</span>
                    <strong>{entry.actorName}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                icon={ScrollText}
                title="Nenhum evento neste filtro"
                text="As próximas alterações administrativas aparecerão aqui."
              />
            )}
          </Page>
        )}
        {view === 'license' && (
          <Page title="Licença" description="Consulte a ativação desta instalação ou aplique um código de renovação.">
            <section className="protection-panel" aria-label="Licença da instalação">
              <div className="protection-heading"><ShieldCheck size={26} /><h3>Licença da instalação</h3></div>
              <div className="protection-grid">
                <div><small>EMPRESA</small><strong>{currentUser?.organizationCode}</strong></div>
                <div><small>ESTADO</small><strong>{String(snapshot.company.licenseStatus || 'NÃO ATIVADA')}</strong>
                  <span>{String(snapshot.company.licenseReason || '')}</span></div>
                <div><small>VALIDADE</small><strong>{snapshot.company.licenseExpiresAt
                  ? dateTime(String(snapshot.company.licenseExpiresAt)) : '—'}</strong></div>
                <div><small>INSTALAÇÃO</small><strong className="technical-id">{currentUser?.installationId}</strong></div>
              </div>
              <form className="license-form" onSubmit={submitLicense}>
                <label>Chave de licença<input name="licenseKey" required autoComplete="off"
                  placeholder="XXXXX-XXXXX-XXXXX-XXXXX" /></label>
                <button className="primary compact" type="submit">Ativar ou renovar</button>
              </form>
            </section>
          </Page>
        )}
        {view === 'company' && can('COMPANY_MANAGE') && (
          <Page
            title="Configuração da empresa"
            description="Dados cadastrais e parâmetros iniciais da NFC-e."
          >
            <section className="protection-panel" aria-label="Estado de proteção da instalação">
              <div className="protection-heading">
                <ShieldCheck size={26} />
                <div>
                  <small>ESTADO DE PROTEÇÃO</small>
                  <h3>Empresa e instalação isoladas</h3>
                </div>
              </div>
              <div className="protection-grid">
                <div>
                  <small>EMPRESA</small>
                  <strong>{currentUser?.organizationCode}</strong>
                  <span>Dados vinculados somente a esta organização</span>
                </div>
                <div>
                  <small>LICENÇA</small>
                  <strong>{String(snapshot.company.licenseStatus || 'NÃO ATIVADA')}</strong>
                  <span>
                    {snapshot.company.licenseExpiresAt
                      ? `Validade ${dateTime(String(snapshot.company.licenseExpiresAt))}`
                      : 'Licença vinculada à instalação'}
                  </span>
                  {snapshot.company.licenseReason && (
                    <span>{String(snapshot.company.licenseReason)}</span>
                  )}
                </div>
                <div>
                  <small>INSTALAÇÃO</small>
                  <strong className="technical-id">
                    {String(snapshot.company.installationId || 'Não identificada')}
                  </strong>
                  <span>Identificador exclusivo deste computador</span>
                </div>
                <div>
                  <small>HISTÓRICO FISCAL</small>
                  <strong>Imutável</strong>
                  <span>Tributos congelados no momento da venda</span>
                </div>
              </div>
              <form className="license-form" onSubmit={submitLicense}>
                  <label>
                    Chave de licença
                    <input
                      name="licenseKey"
                      required
                      autoComplete="off"
                      placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
                    />
                  </label>
                  <button className="primary compact" type="submit">
                    Ativar ou renovar
                  </button>
              </form>
            </section>
            <CompanyForm company={snapshot.company} onSubmit={submitCompany} />
          </Page>
        )}
        {view === 'printing' && can('SETTINGS_MANAGE') && (
          <Page
            title="Impressão e comprovantes"
            description="Configure uma impressora térmica e a emissão automática após cada venda."
          >
            <form className="print-form" onSubmit={submitPrintSettings}>
              <div className="printer-diagnostic">
                <div>
                  <small>IMPRESSORAS DO WINDOWS</small>
                  <strong>
                    {loadingPrinters
                      ? 'Consultando…'
                      : `${printers.length} ${printers.length === 1 ? 'encontrada' : 'encontradas'}`}
                  </strong>
                </div>
                <button
                  className="secondary small"
                  type="button"
                  disabled={loadingPrinters}
                  onClick={() => void refreshPrinters()}
                >
                  <RefreshCw size={15} className={loadingPrinters ? 'spin' : ''} />
                  Atualizar lista
                </button>
              </div>
              <label>
                Impressora
                <select
                  name="printerName"
                  value={printerName}
                  onChange={(event) => setPrinterName(event.target.value)}
                >
                  <option value="">Selecionar ao imprimir</option>
                  {printers.map((printer) => (
                    <option key={printer.name} value={printer.name}>
                      {printer.displayName || printer.name}
                      {printer.isDefault ? ' (padrão)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              {printerName && (
                <div className="printer-state">
                  {(() => {
                    const selected = printers.find((printer) => printer.name === printerName);
                    return selected ? (
                      <>
                        <span className={`printer-state-dot ${selected.statusKind}`} />
                        <div>
                          <strong>{selected.statusLabel}</strong>
                          <small>
                            {selected.description || selected.displayName || selected.name}
                          </small>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="printer-state-dot attention" />
                        <div>
                          <strong>Não encontrada</strong>
                          <small>Verifique a conexão e o driver no Windows.</small>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
              <label>
                Largura do papel
                <select
                  name="paperWidth"
                  value={String(paperWidth)}
                  onChange={(event) => setPaperWidth(Number(event.target.value))}
                >
                  <option value="58">58 mm</option>
                  <option value="80">80 mm</option>
                </select>
              </label>
              <label className="check-field">
                <input
                  name="autoPrint"
                  type="checkbox"
                  checked={autoPrint}
                  onChange={(event) => setAutoPrint(event.target.checked)}
                />
                <span>Imprimir automaticamente ao concluir a venda</span>
              </label>
              <p className="hint">
                A impressão automática exige uma impressora selecionada. Enquanto a NFC-e não
                estiver integrada, o documento será identificado como comprovante não fiscal.
              </p>
              <div className="print-actions">
                <button className="primary compact" type="submit">
                  Salvar impressão
                </button>
                <button
                  className="secondary compact"
                  type="button"
                  disabled={!printerName || testingPrinter}
                  onClick={() => void testSelectedPrinter()}
                >
                  <FileCheck2 size={17} />
                  {testingPrinter ? 'Imprimindo…' : 'Imprimir teste'}
                </button>
              </div>
            </form>
          </Page>
        )}
        {view === 'payments' && can('SETTINGS_MANAGE') && (
          <Page
            title="Cartões e TEF"
            description="Defina como o caixa recebe pagamentos em cartão. Os dois modos podem operar juntos."
          >
            <form
              className="payment-settings-form"
              key={JSON.stringify(snapshot.paymentSettings)}
              onSubmit={submitPaymentSettings}
            >
              <section className="capture-mode-card">
                <label className="check-field">
                  <input
                    name="externalEnabled"
                    type="checkbox"
                    defaultChecked={snapshot.paymentSettings.externalEnabled}
                  />
                  <span>
                    <strong>Maquininha avulsa</strong>
                    <small>
                      A cobrança é feita fora do computador e o operador confirma o resultado no
                      PDV.
                    </small>
                  </span>
                </label>
                <span className="mode-status ready">DISPONÍVEL</span>
              </section>
              <section className="capture-mode-card">
                <label className="check-field">
                  <input
                    name="tefEnabled"
                    type="checkbox"
                    defaultChecked={snapshot.paymentSettings.tefEnabled}
                  />
                  <span>
                    <strong>TEF integrado</strong>
                    <small>
                      O PDV envia o valor, aguarda a autorização e registra NSU e identificador da
                      transação.
                    </small>
                  </span>
                </label>
                <span
                  className={`mode-status ${
                    snapshot.paymentSettings.tefProvider === 'SIMULATOR' ? 'test' : 'pending'
                  }`}
                >
                  {snapshot.paymentSettings.tefProvider === 'SIMULATOR'
                    ? 'HOMOLOGAÇÃO'
                    : 'REQUER CONECTOR'}
                </span>
                <div className="payment-settings-grid">
                  <label>
                    Provedor
                    <select name="tefProvider" defaultValue={snapshot.paymentSettings.tefProvider}>
                      <option value="SIMULATOR">Simulador local</option>
                      <option value="PAYGO">PayGo Windows</option>
                    </select>
                  </label>
                  <label>
                    Ambiente
                    <select
                      name="tefEnvironment"
                      defaultValue={snapshot.paymentSettings.tefEnvironment}
                    >
                      <option value="HOMOLOGATION">Homologação</option>
                      <option value="PRODUCTION">Produção</option>
                    </select>
                  </label>
                </div>
                <p className="hint">
                  O simulador nunca movimenta dinheiro e é bloqueado em produção. O PayGo precisa
                  ser instalado, credenciado e homologado neste computador antes da ativação real.
                </p>
              </section>
              <button className="primary compact" type="submit">
                Salvar pagamentos
              </button>
            </form>
          </Page>
        )}
        {view === 'reports' && can('REPORT_VIEW') && (
          <Page
            title="Relatórios gerenciais"
            description="Indicadores consolidados das operações registradas neste computador."
          >
            <form className="report-filter" onSubmit={submitReportPeriod}>
              <Field
                name="from"
                label="Data inicial"
                type="date"
                defaultValue={reports?.period.from}
              />
              <Field name="to" label="Data final" type="date" defaultValue={reports?.period.to} />
              <button className="primary compact" type="submit">
                Atualizar período
              </button>
            </form>
            {reports && (
              <>
                <div className="report-filter">
                  <button className="secondary small" onClick={() => void exportReport('CSV')}>Exportar CSV</button>
                  <button className="secondary small" onClick={() => void exportReport('PDF')}>Exportar PDF</button>
                </div>
                <p className="field-help">Margem bruta estimada com o custo atual dos produtos. A curva ABC considera o faturamento dos produtos no período.</p>
                <div className="metric-grid">
                  <Metric label="Vendas concluídas" value={String(reports.summary.sales)} />
                  <Metric label="Faturamento" value={money(reports.summary.gross)} />
                  <Metric label="Ticket médio" value={money(reports.summary.averageTicket)} />
                  <Metric label="Margem bruta estimada" value={money(reports.summary.estimatedMargin)} />
                  <Metric label="Descontos" value={money(reports.summary.discounts)} />
                  <Metric label="Cancelamentos" value={String(reports.summary.cancelledSales)} />
                  <Metric label="Valor cancelado" value={money(reports.summary.cancelledTotal)} />
                </div>
                <div className="report-grid">
                  <ReportTable
                    title="Formas de pagamento"
                    headers={['Forma', 'Total']}
                    rows={reports.payments.map((row) => [
                      paymentName(row.method),
                      money(row.total),
                    ])}
                  />
                  <ReportTable
                    title="Produtos mais vendidos"
                    headers={['Produto', 'Quantidade', 'Total']}
                    rows={reports.products.map((row) => [
                      `${row.name} · ${row.sku}`,
                      row.quantity,
                      money(row.total),
                    ])}
                  />
                  <ReportTable
                    title="Vendas por dia"
                    headers={['Data', 'Vendas', 'Total']}
                    rows={reports.daily.map((row) => [
                      new Date(`${row.date}T12:00:00`).toLocaleDateString('pt-BR'),
                      String(row.count),
                      money(row.total),
                    ])}
                  />
                  <ReportTable
                    title="Estoque abaixo do mínimo"
                    headers={['Produto', 'Saldo / mínimo']}
                    rows={reports.lowStock.map((row) => [
                      `${row.name} · ${row.sku}`,
                      `${row.stock} / ${row.minimumStock} ${row.unit}`,
                    ])}
                  />
                  <ReportTable title="Curva ABC" headers={['Produto', 'Classe', 'Total']}
                    rows={reports.abc.map((row) => [`${row.name} · ${row.sku}`, row.class, money(row.total)])} />
                  <ReportTable title="Produtos sem venda no período" headers={['Produto', 'Saldo']}
                    rows={reports.dormantProducts.map((row) => [`${row.name} · ${row.sku}`, `${row.stock} ${row.unit}`])} />
                </div>
              </>
            )}
          </Page>
        )}
        {view === 'backup' && can('BACKUP_MANAGE') && (
          <Page
            title="Backup e restauração"
            description="Proteja os dados locais e restaure uma cópia validada quando necessário."
          >
            <section className="automatic-backup">
              <div>
                <small>BACKUP AUTOMÁTICO PROTEGIDO</small>
                <h3>AES-256 · retenção de {securityStatus?.retention ?? 10} cópias</h3>
                <p>
                  {securityStatus?.lastBackupAt
                    ? `Última cópia: ${dateTime(securityStatus.lastBackupAt)} · ${securityStatus.backupCount} armazenada(s)`
                    : 'A primeira cópia será criada automaticamente nesta instalação.'}
                </p>
              </div>
              <div className="automatic-backup-actions">
                <button className="primary compact" onClick={() => void createProtectedBackup()}>
                  Criar cópia protegida agora
                </button>
                <button
                  className="secondary"
                  disabled={!securityStatus?.backupCount}
                  onClick={() => void restoreProtectedBackup()}
                >
                  Restaurar última cópia
                </button>
              </div>
            </section>
            <div className="backup-grid">
              <section>
                <DatabaseBackup size={30} />
                <h3>Criar backup</h3>
                <p>
                  Salva produtos, vendas, estoque, usuários e configurações em um arquivo SQLite
                  consistente.
                </p>
                <button className="primary compact" onClick={() => void createBackup()}>
                  Escolher destino
                </button>
              </section>
              <section className="danger-card">
                <DatabaseBackup size={30} />
                <h3>Restaurar backup</h3>
                <p>
                  Substitui os dados atuais após validar a integridade do arquivo. Uma cópia de
                  segurança do banco atual é criada automaticamente.
                </p>
                <button className="secondary" onClick={() => void restoreBackup()}>
                  Selecionar arquivo e restaurar
                </button>
              </section>
            </div>
          </Page>
        )}
        {view === 'deployment' && can('DEPLOYMENT_MANAGE') && (
          <Page
            title="Centro de implantação"
            description="Migração de dados, proteção operacional e preparação das integrações externas."
          >
            <section className="deployment-strip">
              <div>
                <b>01</b>
                <span>
                  <strong>Dados</strong>
                  <small>CSV compatível com planilhas</small>
                </span>
              </div>
              <div>
                <b>02</b>
                <span>
                  <strong>Continuidade</strong>
                  <small>Backup local, externo ou em pasta sincronizada</small>
                </span>
              </div>
              <div>
                <b>03</b>
                <span>
                  <strong>Fiscal e TEF</strong>
                  <small>Credenciais locais prontas para conectores</small>
                </span>
              </div>
            </section>

            <section className="deployment-section">
              <div className="section-title">
                <span>SINCRONIZAÇÃO</span>
                <h3>Fila local de operações</h3>
                <p>As vendas continuam salvas neste caixa enquanto o serviço central não está conectado.</p>
              </div>
              <div className="deployment-grid four">
                <article><strong>{deploymentStatus?.sync.pendingCount ?? 0} pendente(s)</strong>
                  <small>Operações aguardando confirmação central</small></article>
                <article><strong>{deploymentStatus?.sync.deferredCount ?? 0} adiada(s)</strong>
                  <small>Nova tentativa após uma falha</small></article>
                <article><strong>Mais antiga</strong>
                  <small>{deploymentStatus?.sync.oldestPendingAt
                    ? dateTime(deploymentStatus.sync.oldestPendingAt) : 'Fila vazia'}</small></article>
                <article><strong>Última tentativa</strong>
                  <small>{deploymentStatus?.sync.lastAttemptAt
                    ? dateTime(deploymentStatus.sync.lastAttemptAt) : 'Nenhuma'}</small></article>
              </div>
              <button className="secondary small" onClick={() =>
                void window.pdvDesktop!.getDeploymentStatus().then(setDeploymentStatus).catch(showError)}>
                Atualizar estado
              </button>
            </section>

            <section className="deployment-section">
              <div className="section-title">
                <span>IMPORTAÇÃO E EXPORTAÇÃO</span>
                <h3>Portabilidade dos dados da empresa</h3>
                <p>Arquivos CSV em UTF-8, separados por ponto e vírgula e compatíveis com Excel.</p>
              </div>
              <div className="deployment-grid four">
                {(
                  [
                    ['PRODUCTS', 'Produtos'],
                    ['CUSTOMERS', 'Clientes'],
                    ['SALES', 'Vendas'],
                    ['INVENTORY', 'Movimentações de estoque'],
                  ] as const
                ).map(([kind, label]) => (
                  <article key={kind}>
                    <Download size={24} />
                    <strong>{label}</strong>
                    <button className="secondary small" onClick={() => void exportCsv(kind)}>
                      Exportar CSV
                    </button>
                  </article>
                ))}
              </div>
              <div className="deployment-actions">
                <button className="primary compact" onClick={() => void importProductsCsv()}>
                  <Upload size={16} /> Importar produtos
                </button>
                <button className="secondary" onClick={() => void downloadProductTemplate()}>
                  Baixar modelo CSV
                </button>
                <button className="secondary" onClick={() => void exportIntegrationPackage()}>
                  <Download size={16} /> Exportar pacote de integração
                </button>
              </div>
              <p className="field-help">
                Gera um JSON versionado com empresa, produtos, clientes, vendas, estoque, caixa,
                financeiro e documentos fiscais para consumo por sistemas externos.
              </p>
            </section>

            <section className="deployment-section">
              <div className="section-title">
                <span>CONTINUIDADE COMERCIAL</span>
                <h3>Backup externo e distribuição de versões</h3>
              </div>
              <div className="deployment-grid">
                <article>
                  <DatabaseBackup size={26} />
                  <strong>Pasta externa ou sincronizada</strong>
                  <small>
                    {deploymentStatus?.externalBackupDirectory || 'Destino ainda não configurado'}
                  </small>
                  <button
                    className="secondary small"
                    onClick={() => void selectExternalBackupDirectory()}
                  >
                    Selecionar pasta
                  </button>
                  <button
                    className="primary small"
                    disabled={!deploymentStatus?.externalBackupDirectory}
                    onClick={() => void syncExternalBackup()}
                  >
                    Criar e copiar backup
                  </button>
                </article>
                <form
                  className="deployment-form"
                  key={`${deploymentStatus?.updateManifestUrl}-${deploymentStatus?.updateChannel}`}
                  onSubmit={saveUpdateSettings}
                >
                  <strong>Servidor de atualização</strong>
                  <label>
                    URL HTTPS do manifesto
                    <input
                      name="updateManifestUrl"
                      type="url"
                      defaultValue={deploymentStatus?.updateManifestUrl}
                      placeholder="https://servidor.exemplo/versao.json"
                    />
                  </label>
                  <label>
                    Canal
                    <select
                      name="updateChannel"
                      defaultValue={deploymentStatus?.updateChannel || 'STABLE'}
                    >
                      <option value="STABLE">Estável</option>
                      <option value="BETA">Beta</option>
                    </select>
                  </label>
                  <label className="check">
                    <input
                      name="automaticUpdateCheck"
                      type="checkbox"
                      defaultChecked={deploymentStatus?.automaticUpdateCheck}
                    />{' '}
                    Verificar automaticamente ao iniciar
                  </label>
                  <div className="deployment-actions">
                    <button className="primary small" type="submit">
                      Salvar
                    </button>
                    <button
                      className="secondary small"
                      type="button"
                      disabled={!deploymentStatus?.updateManifestUrl}
                      onClick={() => void checkForUpdate()}
                    >
                      Verificar agora
                    </button>
                  </div>
                  {publishedUpdate && (
                    <div className="update-result">
                      <small>
                        Instalada: {publishedUpdate.currentVersion} · publicada:{' '}
                        {publishedUpdate.version}
                      </small>
                      <button
                        className="secondary small"
                        type="button"
                        disabled={!publishedUpdate.sha256}
                        onClick={() => void downloadVerifiedUpdate()}
                      >
                        Baixar e validar SHA-256
                      </button>
                    </div>
                  )}
                </form>
              </div>
            </section>

            <section className="deployment-section">
              <div className="section-title">
                <span>INTEGRAÇÕES</span>
                <h3>Prontidão fiscal e pagamentos</h3>
                <p>
                  A importação local não transmite documentos; homologação, bibliotecas e
                  credenciamento continuam obrigatórios.
                </p>
              </div>
              <div className="deployment-grid">
                <form className="deployment-form" onSubmit={importA1Certificate}>
                  <KeyRound size={26} />
                  <strong>Certificado digital A1</strong>
                  <small>
                    {deploymentStatus?.certificate
                      ? `${deploymentStatus.certificate.fileName} · importado em ${dateTime(deploymentStatus.certificate.importedAt)}`
                      : 'Nenhum certificado armazenado'}
                  </small>
                  <label>
                    Senha do certificado
                    <input name="certificatePassword" type="password" autoComplete="new-password" />
                  </label>
                  <button className="primary small" type="submit">
                    Selecionar PFX/P12
                  </button>
                  {deploymentStatus?.certificate && (
                    <>
                      <small>
                        Válido até {dateTime(deploymentStatus.certificate.validUntil)} · senha
                        validada
                      </small>
                      <code>{deploymentStatus.certificate.fingerprintSha256}</code>
                    </>
                  )}
                </form>
                <article>
                  <CreditCard size={26} />
                  <strong>TEF</strong>
                  <span className={`status ${deploymentStatus?.tef.ready ? 'on' : ''}`}>
                    {deploymentStatus?.tef.ready ? 'Conector pronto' : 'Conector pendente'}
                  </span>
                  <small>{deploymentStatus?.tef.message || 'Carregando diagnóstico'}</small>
                  <strong>NFC-e / NF-e</strong>
                  <span className={`status ${deploymentStatus?.certificate ? 'on' : ''}`}>
                    {deploymentStatus?.certificate
                      ? 'Certificado armazenado'
                      : 'Certificado pendente'}
                  </span>
                  <small>
                    Comunicação direta e sem provedor pago. Exige certificado, credenciamento e
                    homologação da empresa.
                  </small>
                  <button
                    className="primary small"
                    type="button"
                    disabled={!deploymentStatus?.certificate}
                    onClick={() => void checkSefazStatus()}
                  >
                    Consultar status da SEFAZ
                  </button>
                  {sefazStatus && (
                    <small className={sefazStatus.status === '107' ? 'audit-ok' : 'audit-pending'}>
                      {sefazStatus.status} · {sefazStatus.reason} ·{' '}
                      {sefazStatus.environment === 'PRODUCTION' ? 'Produção' : 'Homologação'}
                    </small>
                  )}
                </article>
              </div>
            </section>
          </Page>
        )}
        <footer>
          <span>
            {snapshot.cashSession
              ? `Caixa aberto · ${snapshot.cashSession.operatorName}`
              : 'Caixa fechado'}
          </span>
          <span>
            <kbd>F2</kbd> PDV &nbsp; <kbd>F3</kbd> Busca &nbsp; <kbd>F4</kbd> Pagamento
          </span>
        </footer>
      </main>
      {notice && (
        <div className={`notice ${notice.kind}`} role="status">
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)}>
            <X size={17} />
          </button>
        </div>
      )}
      {dialog && (
        <Modal title={dialogTitle(dialog)} onClose={() => { setDialog(null); setProductDraft(null); }}>
          {dialog === 'open-cash' && (
            <Form onSubmit={submitOpenCash} submit="Abrir caixa">
              <p className="selected">
                <strong>{currentUser?.name}</strong>
                <br />
                Este usuário ficará registrado como operador do caixa.
              </p>
              <CurrencyField name="amount" label="Fundo de troco" defaultValue="0,00" autoFocus />
              <p className="hint">Informe o valor físico disponível na abertura. Limite operacional: R$ 1.000.000,00.</p>
            </Form>
          )}
          {dialog === 'close-cash' && (
            <Form onSubmit={submitCloseCash} submit="Conferir e fechar">
              <CurrencyField name="amount" label="Total contado em dinheiro" autoFocus />
              <p className="hint">
                Conte todo o dinheiro físico da gaveta, incluindo o fundo de troco.
              </p>
            </Form>
          )}
          {dialog === 'product' && (
            <ProductForm
              products={snapshot.products}
              profiles={snapshot.fiscalProfiles.filter((profile) => profile.active)}
              draft={productDraft?.dialog === 'product' ? productDraft.values : undefined}
              onCreateProfile={(form) => createProfileFromProduct('product', form)}
              onSubmit={submitProduct}
            />
          )}
          {dialog === 'quick-product' && (
            <ProductForm
              products={snapshot.products}
              initialBarcode={pendingBarcode}
              profiles={snapshot.fiscalProfiles.filter((profile) => profile.active)}
              draft={productDraft?.dialog === 'quick-product' ? productDraft.values : undefined}
              onCreateProfile={(form) => createProfileFromProduct('quick-product', form)}
              onSubmit={submitProduct}
            />
          )}
          {dialog === 'edit-product' && selectedProduct && (
            <ProductForm
              products={snapshot.products}
              product={selectedProduct}
              profiles={snapshot.fiscalProfiles.filter(
                (profile) => profile.active || profile.id === selectedProduct.fiscalProfileId,
              )}
              draft={productDraft?.dialog === 'edit-product' ? productDraft.values : undefined}
              onCreateProfile={(form) => createProfileFromProduct('edit-product', form)}
              onSubmit={submitProductUpdate}
            />
          )}
          {dialog === 'stock' && (
            <Form onSubmit={submitStock} submit="Registrar movimento">
              <p className="selected">
                <strong>{selectedProduct?.name}</strong>
                <br />
                Saldo atual: {selectedProduct?.stock} {selectedProduct?.unit}
              </p>
              <label>
                Movimento
                <select name="direction">
                  <option value="ADD">Entrada</option>
                  <option value="REMOVE">Saída</option>
                </select>
              </label>
              <Field
                name="quantity"
                label="Quantidade"
                type="number"
                min="0.0001"
                step="0.0001"
                autoFocus
              />
              <Field name="reason" label="Motivo do ajuste" />
            </Form>
          )}
          {dialog === 'product-labels' && (
            <Form onSubmit={exportProductLabels} submit="Gerar e abrir PDF">
              <p className="selected"><strong>{selectedProduct?.name}</strong></p>
              <Field name="quantity" label="Quantidade de etiquetas" type="number"
                min={1} max={96} step={1} defaultValue={24} autoFocus />
              <p className="hint">As etiquetas serão salvas em PDF e abertas para visualização.</p>
            </Form>
          )}
          {dialog === 'payment' && (
            <PaymentForm
              total={total}
              settings={snapshot.paymentSettings}
              hasCustomer={Boolean(customerId)}
              submitting={finalizingSale}
              onSubmit={submitPayment}
              onError={(text) => setNotice({ kind: 'error', text })}
            />
          )}
          {dialog === 'customer' && (
            <Form onSubmit={submitCustomer} submit="Cadastrar cliente">
              <Field name="name" label="Nome ou razão social" autoFocus />
              <DocumentField />
              <Field name="phone" label="Telefone (opcional)" required={false} />
              <details className="optional-fields"><summary>Dados adicionais e tributação</summary>
              <Field name="email" label="E-mail" type="email" required={false} />
              <Field
                name="state"
                label="UF de destino (opcional)"
                maxLength={2}
                required={false}
                hint="Permite selecionar automaticamente o CFOP interestadual."
              />
              <label>
                Indicador de IE
                <select name="taxpayerIndicator" defaultValue="NON_TAXPAYER">
                  <option value="NON_TAXPAYER">Não contribuinte</option>
                  <option value="TAXPAYER">Contribuinte de ICMS</option>
                  <option value="EXEMPT">Contribuinte isento</option>
                </select>
              </label>
              </details>
            </Form>
          )}
          {dialog === 'settle-receivable' && selectedReceivable && (
            <Form onSubmit={submitReceivableSettlement} submit="Confirmar recebimento">
              <p className="selected">
                <strong>{selectedReceivable.customerName}</strong>
                <br />
                Venda #{selectedReceivable.saleNumber} · Parcela{' '}
                {selectedReceivable.installmentNumber} · Saldo{' '}
                {money(selectedReceivable.outstanding)}
              </p>
              <CurrencyField
                name="amount"
                label="Valor recebido"
                defaultValue={selectedReceivable.outstanding}
                autoFocus
              />
              <label>
                Forma de recebimento
                <select name="method" defaultValue="CASH">
                  <option value="CASH">Dinheiro</option>
                  <option value="PIX">PIX</option>
                  <option value="DEBIT">Cartão de débito</option>
                  <option value="CREDIT">Cartão de crédito</option>
                </select>
              </label>
              <Field name="notes" label="Observação (opcional)" required={false} />
            </Form>
          )}
          {dialog === 'payable' && (
            <Form onSubmit={submitPayable} submit="Cadastrar conta">
              <Field name="description" label="Descrição da despesa" autoFocus />
              <label>
                Categoria
                <select name="category" defaultValue="OPERACIONAL">
                  <option value="OPERACIONAL">Operacional</option>
                  <option value="FORNECEDOR">Fornecedor</option>
                  <option value="IMPOSTOS">Impostos</option>
                  <option value="PESSOAL">Pessoal</option>
                  <option value="ALUGUEL">Aluguel</option>
                  <option value="SERVICOS">Serviços</option>
                  <option value="OUTROS">Outros</option>
                </select>
              </label>
              <label>
                Fornecedor (opcional)
                <select name="supplierId" defaultValue="">
                  <option value="">Sem fornecedor vinculado</option>
                  {snapshot.suppliers
                    .filter((supplier) => supplier.active)
                    .map((supplier) => (
                      <option value={supplier.id} key={supplier.id}>
                        {supplier.tradeName || supplier.legalName}
                      </option>
                    ))}
                </select>
              </label>
              <Field name="documentNumber" label="Documento (opcional)" required={false} />
              <Field name="dueDate" label="Vencimento" type="date" />
              <CurrencyField name="amount" label="Valor" />
              <Field name="notes" label="Observações (opcional)" required={false} />
            </Form>
          )}
          {dialog === 'settle-payable' && selectedPayable && (
            <Form onSubmit={submitPayableSettlement} submit="Confirmar pagamento">
              <p className="selected">
                <strong>{selectedPayable.description}</strong>
                <br />
                Saldo atual: {money(selectedPayable.outstanding)}
              </p>
              <CurrencyField
                name="amount"
                label="Valor pago"
                defaultValue={selectedPayable.outstanding}
                autoFocus
              />
              <label>
                Forma de pagamento
                <select name="method" defaultValue="PIX">
                  <option value="CASH">Dinheiro do caixa</option>
                  <option value="PIX">PIX</option>
                  <option value="BANK_TRANSFER">Transferência bancária</option>
                  <option value="DEBIT">Cartão de débito</option>
                  <option value="CREDIT">Cartão de crédito</option>
                </select>
              </label>
              <Field name="notes" label="Comprovante ou observação" required={false} />
            </Form>
          )}
          {dialog === 'cancel-payable' && selectedPayable && (
            <Form onSubmit={submitPayableCancellation} submit="Confirmar cancelamento">
              <p className="selected">
                <strong>{selectedPayable.description}</strong>
                <br />
                Valor: {money(selectedPayable.amount)}
              </p>
              <Field name="reason" label="Motivo do cancelamento" minLength={5} autoFocus />
            </Form>
          )}
          {dialog === 'anonymize-customer' && selectedCustomer && (
            <Form onSubmit={submitCustomerAnonymization} submit="Anonimizar cadastro">
              <p className="selected">
                <strong>{selectedCustomer.name}</strong>
                <br />
                Os dados cadastrais serão removidos. Documentos fiscais históricos serão preservados
                pelo prazo legal.
              </p>
              <Field name="reason" label="Justificativa" minLength={5} autoFocus />
            </Form>
          )}
          {dialog === 'supplier' && (
            <Form onSubmit={submitSupplier} submit="Cadastrar fornecedor">
              <div className="form-grid supplier-form-grid">
                <Field name="legalName" label="Razão social" autoFocus wide />
                <Field name="tradeName" label="Nome fantasia (opcional)" required={false} />
                <Field name="cnpj" label="CNPJ" maxLength={18} />
                <Field
                  name="stateRegistration"
                  label="Inscrição estadual (opcional)"
                  required={false}
                />
                <Field name="phone" label="Telefone (opcional)" required={false} />
                <Field name="email" label="E-mail (opcional)" type="email" required={false} />
                <Field name="zipCode" label="CEP (opcional)" required={false} />
                <Field name="street" label="Logradouro (opcional)" required={false} wide />
                <Field name="number" label="Número (opcional)" required={false} />
                <Field name="district" label="Bairro (opcional)" required={false} />
                <Field name="city" label="Cidade (opcional)" required={false} />
                <Field name="state" label="UF" maxLength={2} required={false} />
              </div>
            </Form>
          )}
          {dialog === 'purchase-invoice' && (
            <PurchaseInvoiceForm
              suppliers={snapshot.suppliers.filter((supplier) => supplier.active)}
              products={snapshot.products.filter(
                (product) => product.active && product.tracksInventory,
              )}
              onSubmit={submitPurchaseInvoice}
              onError={showError}
              onOpenSupplier={() => setDialog('supplier')}
            />
          )}
          {dialog === 'cash-movement' && (
            <Form onSubmit={submitCashMovement} submit="Registrar movimento">
              <label>
                Tipo
                <select name="type">
                  <option value="WITHDRAWAL">Sangria — retirada</option>
                  <option value="SUPPLY">Suprimento — entrada</option>
                </select>
              </label>
              <CurrencyField name="amount" label="Valor" autoFocus />
              <Field name="reason" label="Motivo" />
            </Form>
          )}
          {dialog === 'fiscal' && (
            <Form onSubmit={submitFiscal} submit="Salvar dados fiscais">
              <p className="selected">
                <strong>{selectedProduct?.name}</strong>
                <br />
                SKU {selectedProduct?.sku}
              </p>
              <Field
                name="ncm"
                label="NCM (8 dígitos)"
                defaultValue={selectedProduct?.ncm}
                maxLength={8}
                autoFocus
              />
              <Field
                name="cest"
                label="CEST (7 dígitos, quando aplicável)"
                defaultValue={selectedProduct?.cest}
                maxLength={7}
                required={false}
              />
              <Field
                name="cfop"
                label="CFOP padrão (4 dígitos)"
                defaultValue={selectedProduct?.cfop}
                maxLength={4}
              />
              <label>
                Perfil tributário
                <select
                  name="fiscalProfileId"
                  defaultValue={selectedProduct?.fiscalProfileId}
                  required
                >
                  <option value="">Selecione uma regra</option>
                  {snapshot.fiscalProfiles
                    .filter(
                      (profile) =>
                        profile.active || profile.id === selectedProduct?.fiscalProfileId,
                    )
                    .map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.name}
                        {profile.active ? '' : ' (inativo)'}
                      </option>
                    ))}
                </select>
              </label>
              <Field
                name="taxCode"
                label="CST ou CSOSN"
                defaultValue={selectedProduct?.taxCode}
                maxLength={3}
              />
              <p className="hint">
                Confirme estes códigos com a contabilidade responsável pela empresa.
              </p>
            </Form>
          )}
          {dialog === 'tax-profile' && <FiscalProfileForm onSubmit={submitFiscalProfile} companyTaxRegime={String(snapshot.company.taxRegime || '')} />}
          {dialog === 'scanner-test' && (
            <form className="modal-form scanner-test-form" onSubmit={submitScannerTest}>
              <div className="scanner-instructions">
                <ScanBarcode size={28} />
                <span>
                  <strong>Passe qualquer código no leitor</strong>
                  <small>
                    O leitor deve funcionar em modo teclado e enviar Enter após o último dígito.
                  </small>
                </span>
              </div>
              <Field
                name="scannerCode"
                label="Leitura recebida"
                placeholder="Aguardando código..."
                autoComplete="off"
                autoFocus
              />
              {scannerTestResult && (
                <div className="scanner-test-success" role="status">
                  <strong>Leitura concluída</strong>
                  <span>Código recebido: {scannerTestResult.code}</span>
                  <small>
                    Enter detectado às{' '}
                    {new Date(scannerTestResult.timestamp).toLocaleTimeString('pt-BR')}.
                  </small>
                </div>
              )}
              <p className="hint">
                Se o código aparecer mas o teste não concluir, configure o sufixo do leitor como
                Enter/CR. Nenhum dado deste teste é salvo.
              </p>
              <button className="primary" type="submit">
                Confirmar leitura manualmente
              </button>
            </form>
          )}
          {dialog === 'suspend-sale' && (
            <Form onSubmit={submitSuspendSale} submit="Suspender e liberar caixa">
              <p className="selected">
                <strong>
                  {cart.length} item(ns) · {money(total)}
                </strong>
                <br />A venda ficará disponível somente enquanto este caixa estiver aberto.
              </p>
              <Field
                name="label"
                label="Identificação (mesa, comanda ou nome)"
                placeholder="Ex.: Mesa 04"
                minLength={2}
                maxLength={60}
                autoFocus
              />
            </Form>
          )}
          {dialog === 'create-quotation' && (
            <Form onSubmit={submitQuotation} submit="Salvar orçamento">
              <p className="selected">Preços e descontos serão registrados. O orçamento não reserva estoque.</p>
              <Field name="validUntil" label="Válido até" type="date"
                min={new Date().toISOString().slice(0, 10)} required />
              <Field name="notes" label="Observações" required={false} maxLength={500} />
            </Form>
          )}
          {dialog === 'quotations' && (
            <div className="suspended-list">
              {quotations.length ? quotations.map((quote) => (
                <article key={quote.id} className="suspended-card">
                  <div><strong>Orçamento #{quote.number} · {quote.status === 'PENDING'
                    ? quote.expired ? 'Vencido' : 'Pendente'
                    : quote.status === 'SOLD' ? 'Vendido' : 'Recusado'}</strong>
                    <span>{quote.customerName || 'Consumidor não identificado'} · validade {quote.validUntil}</span>
                  </div>
                  <b>{money(quote.total)}</b>
                  {quote.status === 'PENDING' && !quote.expired && <div className="suspended-card-actions">
                    <button className="secondary" onClick={() => void loadQuotation(quote.id)}>Carregar no caixa</button>
                    <button className="danger-outline" onClick={() => void declineQuotation(quote.id)}>Recusar</button>
                  </div>}
                </article>
              )) : <Empty icon={History} title="Nenhum orçamento" text="Orçamentos salvos aparecerão aqui." />}
            </div>
          )}
          {dialog === 'suspended-sales' && (
            <div className="suspended-list">
              {snapshot.suspendedSales.length ? (
                snapshot.suspendedSales.map((sale) => (
                  <article key={sale.id} className="suspended-card">
                    <div>
                      <strong>{sale.label}</strong>
                      <span>
                        {dateTime(sale.createdAt)} · {sale.operatorName}
                      </span>
                      <span>
                        {sale.itemCount} item(ns) ·{' '}
                        {sale.customerName || 'Consumidor não identificado'}
                      </span>
                    </div>
                    <b>{money(sale.total)}</b>
                    <div className="suspended-card-actions">
                      <button
                        className="secondary"
                        onClick={() => void resumeSuspendedSale(sale.id)}
                      >
                        Recuperar
                      </button>
                      <button
                        className="danger-outline"
                        onClick={() => void discardSuspendedSale(sale)}
                      >
                        Descartar
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <Empty
                  icon={History}
                  title="Nenhuma venda suspensa"
                  text="As vendas pausadas deste caixa aparecerão aqui."
                />
              )}
            </div>
          )}
          {dialog === 'return-sale' &&
            (() => {
              const sale = historySale ?? snapshot.recentSales.find((item) => item.number === selectedSale);
              if (!sale) return null;
              return (
                <Form onSubmit={submitSaleReturn} submit="Registrar devolução">
                  <p className="selected">
                    <strong>
                      Venda #{sale.number} · {money(sale.total)}
                    </strong>
                    <br />
                    Informe somente as quantidades que o cliente está devolvendo.
                  </p>
                  <div className="return-items">
                    {sale.items
                      .filter((item) => numberValue(item.returnableQuantity) > 0)
                      .map((item) => (
                        <label key={item.id}>
                          <span>
                            <strong>{item.name}</strong>
                            <small>
                              Disponível para devolver: {item.returnableQuantity}
                            </small>
                          </span>
                          <input
                            name={`return-${item.id}`}
                            type="number"
                            min="0"
                            max={item.returnableQuantity}
                            step="0.0001"
                            defaultValue="0"
                          />
                        </label>
                      ))}
                  </div>
                  <label>
                    Forma do reembolso
                    <select name="refundMethod">
                      <option value="CASH">Dinheiro</option>
                      <option value="PIX">PIX</option>
                      <option value="DEBIT">Cartão de débito</option>
                      <option value="CREDIT">Cartão de crédito</option>
                    </select>
                  </label>
                  <Field name="reason" label="Motivo da devolução" minLength={5} />
                  <Field name="refundReference" label="Referência do estorno externo (PIX/cartão)"
                    required={false} />
                  <p className="hint">
                    Para PIX ou cartão, faça o estorno fora do PDV antes de registrar e informe a referência.
                    Em uma troca, registre a devolução e lance o substituto como nova venda.
                  </p>
                </Form>
              );
            })()}
          {dialog === 'cancel-sale' && (
            <Form onSubmit={submitCancellation} submit="Confirmar cancelamento">
              <p className="selected">
                <strong>Venda #{selectedSale}</strong>
                <br />
                Os itens retornarão automaticamente ao estoque.
              </p>
              <Field name="reason" label="Motivo do cancelamento" minLength={5} autoFocus />
              <label>Forma da restituição
                <select name="refundMethod" defaultValue="CASH">
                  <option value="CASH">Dinheiro</option><option value="PIX">PIX</option>
                  <option value="DEBIT">Cartão de débito</option>
                  <option value="CREDIT">Cartão de crédito</option>
                </select>
              </label>
              <Field name="refundReference" label="Referência do estorno externo (PIX/cartão)"
                required={false} />
              <p className="hint">Para PIX ou cartão, faça o estorno fora do PDV antes de cancelar
                e informe a referência. O cancelamento exige caixa aberto.</p>
            </Form>
          )}
          {dialog === 'discount' && (
            <Form onSubmit={submitDiscount} submit="Aplicar desconto">
              <CurrencyField
                name="amount"
                label="Desconto total da venda"
                defaultValue={saleDiscount.toFixed(2).replace('.', ',')}
                autoFocus
              />
              <p className="hint">
                O desconto será registrado separadamente no histórico da venda.
              </p>
            </Form>
          )}
          {dialog === 'item-discount' && (
            <Form onSubmit={submitItemDiscount} submit="Aplicar ao item">
              <p className="selected">
                <strong>{selectedProduct?.name}</strong>
              </p>
              <CurrencyField
                name="amount"
                label="Desconto do item"
                defaultValue={(cart.find((item) => item.id === selectedProduct?.id)?.discount ?? 0)
                  .toFixed(2)
                  .replace('.', ',')}
                autoFocus
              />
            </Form>
          )}
          {dialog === 'user' && (
            <Form onSubmit={submitUser} submit="Cadastrar usuário">
              <Field name="name" label="Nome completo" autoFocus />
              <Field name="username" label="Usuário de acesso" minLength={3} />
              <Field name="password" label="Senha" type="password" minLength={8} />
              <label>
                Perfil
                <select name="role">
                  <option value="CASHIER">Operador de caixa</option>
                  {currentUser?.id === currentUser?.ownerAdminId && (
                    <option value="ADMIN">Administrador</option>
                  )}
                </select>
              </label>
            </Form>
          )}
          {dialog === 'user-permissions' && selectedUser && (
            <Form onSubmit={submitUserPermissions} submit="Salvar permissões">
              <p className="selected">
                <strong>{selectedUser.name}</strong>
                <br />
                Defina somente os acessos necessários para o trabalho deste operador.
              </p>
              <div className="permission-matrix">
                {permissionGroups.map((group) => (
                  <section key={group.title}>
                    <h3>{group.title}</h3>
                    {group.items.map((permission) => (
                      <label key={permission.id}>
                        <input
                          type="checkbox"
                          name={permission.id}
                          defaultChecked={selectedUser.permissions.includes(permission.id)}
                        />
                        <span>{permission.label}</span>
                      </label>
                    ))}
                  </section>
                ))}
              </div>
            </Form>
          )}
          {dialog === 'enable-two-factor' && twoFactorSetup && (
            <Form onSubmit={submitTwoFactorConfirmation} submit="Confirmar e ativar">
              <p className="hint">
                No Microsoft Authenticator, Google Authenticator ou aplicativo compatível, escolha
                adicionar uma chave manual e informe o código abaixo.
              </p>
              <div className="two-factor-secret">
                <small>CHAVE DE CONFIGURAÇÃO</small>
                <strong>{twoFactorSetup.secret}</strong>
              </div>
              <div className="recovery-codes">
                <small>CÓDIGOS DE RECUPERAÇÃO — GUARDE EM LOCAL SEGURO</small>
                <div>
                  {twoFactorSetup.recoveryCodes.map((code) => (
                    <strong key={code}>{code}</strong>
                  ))}
                </div>
              </div>
              <Field
                name="code"
                label="Código de 6 dígitos"
                inputMode="numeric"
                minLength={6}
                maxLength={6}
                autoFocus
              />
              <p className="hint">A ativação somente será concluída após validar este código.</p>
            </Form>
          )}
          {dialog === 'disable-two-factor' && (
            <Form onSubmit={submitTwoFactorDisable} submit="Desativar 2FA">
              <Field
                name="code"
                label="Código atual ou código de recuperação"
                minLength={6}
                autoFocus
              />
              <p className="hint">Esta confirmação evita a remoção acidental da proteção.</p>
            </Form>
          )}
          {dialog === 'reset-user-password' && selectedUser && (
            <Form onSubmit={submitPasswordReset} submit="Salvar nova senha">
              <p className="selected">
                <strong>{selectedUser.name}</strong>
                <br />
                Usuário: {selectedUser.username}
              </p>
              <Field name="password" label="Nova senha" type="password" minLength={8} autoFocus />
              <Field
                name="confirmation"
                label="Confirme a nova senha"
                type="password"
                minLength={8}
              />
              <p className="hint">A senha anterior deixará de funcionar imediatamente.</p>
            </Form>
          )}
        </Modal>
      )}
    </div>
  );
}

function dialogTitle(dialog: Exclude<Dialog, null>) {
  return {
    'open-cash': 'Abertura de caixa',
    'close-cash': 'Fechamento de caixa',
    product: 'Novo produto',
    'quick-product': 'Cadastrar código não encontrado',
    'edit-product': 'Editar produto',
    stock: 'Movimentar estoque',
    'product-labels': 'Etiquetas do produto',
    payment: 'Receber pagamento',
    customer: 'Novo cliente',
    supplier: 'Novo fornecedor',
    'purchase-invoice': 'Entrada de mercadorias por NF-e',
    'cash-movement': 'Sangria ou suprimento',
    fiscal: 'Dados fiscais do produto',
    'tax-profile': 'Novo perfil tributário',
    'scanner-test': 'Teste do leitor de código de barras',
    'cancel-sale': 'Cancelar venda',
    'suspend-sale': 'Suspender venda',
    'suspended-sales': 'Vendas suspensas',
    'create-quotation': 'Novo orçamento',
    quotations: 'Orçamentos',
    'return-sale': 'Troca ou devolução',
    discount: 'Desconto da venda',
    'item-discount': 'Desconto do item',
    user: 'Novo usuário',
    'user-permissions': 'Permissões do operador',
    'reset-user-password': 'Redefinir senha',
    'enable-two-factor': 'Ativar autenticação em dois fatores',
    'disable-two-factor': 'Desativar autenticação em dois fatores',
    'settle-receivable': 'Receber parcela',
    payable: 'Nova conta a pagar',
    'settle-payable': 'Pagar conta',
    'cancel-payable': 'Cancelar conta',
    'anonymize-customer': 'Anonimizar cliente',
  }[dialog];
}
function paymentName(method: PaymentMethod) {
  return {
    CASH: 'Dinheiro',
    PIX: 'PIX',
    DEBIT: 'Débito',
    CREDIT: 'Crédito',
    STORE_CREDIT: 'Crediário',
  }[method];
}
function paymentDescription(payment: RecentSale['payments'][number]) {
  const card = payment.cardBrand ? ` · ${payment.cardBrand}` : '';
  const installments = ['CREDIT', 'STORE_CREDIT'].includes(payment.method)
    ? ` · ${payment.installments}x`
    : '';
  const authorization = payment.authorizationCode ? ` · Aut. ${payment.authorizationCode}` : '';
  const capture = ['DEBIT', 'CREDIT'].includes(payment.method)
    ? payment.captureMode === 'TEF'
      ? ' · TEF'
      : ' · Avulsa'
    : '';
  const nsu = payment.nsu ? ` · NSU ${payment.nsu}` : '';
  return `${paymentName(payment.method)}${installments}${capture}${card}${authorization}${nsu} ${money(payment.amount)}`;
}
function itemTypeName(type: ItemType) {
  return {
    RESALE: 'Revenda',
    RAW_MATERIAL: 'Matéria-prima',
    FINISHED_GOOD: 'Produto acabado',
    CONSUMABLE: 'Uso e consumo',
    SERVICE: 'Serviço',
  }[type];
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
function ReportTable({
  title,
  headers,
  rows,
}: {
  title: string;
  headers: string[];
  rows: string[][];
}) {
  return (
    <section className="report-card">
      <h3>{title}</h3>
      <div className="report-table">
        <div className="report-row head">
          {headers.map((header) => (
            <span key={header}>{header}</span>
          ))}
        </div>
        {rows.length ? (
          rows.map((row, index) => (
            <div className="report-row" key={`${title}-${index}`}>
              {row.map((cell, cellIndex) => (
                <span key={cellIndex}>{cell}</span>
              ))}
            </div>
          ))
        ) : (
          <p>Nenhum registro no período.</p>
        )}
      </div>
    </section>
  );
}
function Page({
  title,
  description,
  action,
  onAction,
  children,
}: {
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="page">
      <div className="page-head">
        <div>
          <small>MÓDULO</small>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        {action && (
          <button className="primary compact" onClick={onAction}>
            {action}
            <Plus size={18} />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
function Empty({
  icon: Icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: typeof Boxes;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="empty">
      <Icon size={38} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button className="secondary" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}
function ProductTable({
  products,
  showCost = true,
  stockAction,
  editAction,
  activeAction,
  labelAction,
}: {
  products: Product[];
  showCost?: boolean;
  stockAction?: (p: Product) => void;
  editAction?: (p: Product) => void;
  activeAction?: (p: Product) => void;
  labelAction?: (p: Product) => void;
}) {
  return products.length ? (
    <div className="data-table">
      <div className="data-header">
        <span>Produto</span>
        <span>Tipo / código</span>
        <span>{showCost ? 'Preço / margem' : 'Preço'}</span>
        <span>Estoque</span>
        <span>Ações</span>
      </div>
      {products.map((p) => (
        <div className={`data-row product-row ${p.active ? '' : 'inactive'}`} key={p.id}>
          <span className="product-identity">
            <strong>{p.name}</strong>
            <small>
              {[p.category, p.brand].filter(Boolean).join(' · ') || 'Sem classificação'}
            </small>
          </span>
          <span>
            <strong>{itemTypeName(p.itemType)}</strong>
            <small>
              {p.sku}
              {p.barcode && ` · ${p.barcode}`}
            </small>
          </span>
          <span>
            <b>{money(p.price)}</b>
            {showCost && <small>
              Custo {money(p.cost)} · Margem {p.margin.toLocaleString('pt-BR')}%
            </small>}
          </span>
          <span>
            {p.tracksInventory ? (
              <>
                <strong>
                  {p.stock} {p.unit}
                </strong>
                <small>
                  Mín. {p.minimumStock}
                  {p.location ? ` · ${p.location}` : ''}
                </small>
              </>
            ) : (
              <strong>Sem controle</strong>
            )}
          </span>
          <div className="product-actions">
            {labelAction && p.barcode && <button className="secondary small"
              onClick={() => labelAction(p)}>Etiquetas</button>}
            {stockAction && p.tracksInventory && p.active && (
              <button className="secondary small" onClick={() => stockAction(p)}>
                <ArrowDownToLine size={14} />
                <ArrowUpFromLine size={14} /> Ajustar
              </button>
            )}
            {editAction && (
              <button className="secondary small" onClick={() => editAction(p)}>
                Editar
              </button>
            )}
            {activeAction && (
              <button className="secondary small" onClick={() => activeAction(p)}>
                {p.active ? 'Desativar' : 'Ativar'}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  ) : (
    <Empty
      icon={Boxes}
      title="Nenhum produto cadastrado"
      text="Use “Novo produto” para montar seu catálogo."
    />
  );
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button className="icon" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
function PaymentForm({
  total,
  settings,
  hasCustomer,
  submitting,
  onSubmit,
  onError,
}: {
  total: number;
  settings: Snapshot['paymentSettings'];
  hasCustomer: boolean;
  submitting: boolean;
  onSubmit: (payments: PaymentDraft[]) => void;
  onError: (text: string) => void;
}) {
  const [nextId, setNextId] = useState(2);
  const [authorizingId, setAuthorizingId] = useState<number | null>(null);
  const [payments, setPayments] = useState<PaymentDraft[]>([
    {
      id: 1,
      method: 'CASH',
      amount: currencyText(total),
      installments: 1,
      cardBrand: '',
      authorizationCode: '',
      captureMode: settings.externalEnabled ? 'EXTERNAL' : 'TEF',
      transactionId: '',
      nsu: '',
      tefApproved: false,
      firstDueDate: '',
    },
  ]);
  const [error, setError] = useState('');
  const paid = payments.reduce((sum, payment) => sum + currencyNumber(payment.amount), 0);
  const cashPaid = payments
    .filter((payment) => payment.method === 'CASH')
    .reduce((sum, payment) => sum + currencyNumber(payment.amount), 0);
  const remaining = Math.max(0, total - paid);
  const change = Math.max(0, paid - total);

  function updatePayment(id: number, update: Partial<PaymentDraft>) {
    const invalidatesTef =
      update.tefApproved !== true &&
      ['amount', 'method', 'installments', 'captureMode'].some((key) => key in update);
    setPayments((current) =>
      current.map((payment) =>
        payment.id === id
          ? {
              ...payment,
              ...update,
              ...(invalidatesTef
                ? {
                    tefApproved: false,
                    transactionId: '',
                    nsu: '',
                    authorizationCode: '',
                    cardBrand: '',
                  }
                : {}),
            }
          : payment,
      ),
    );
    setError('');
  }
  function addPayment() {
    setPayments((current) => [
      ...current,
      {
        id: nextId,
        method: 'PIX',
        amount: currencyText(remaining),
        installments: 1,
        cardBrand: '',
        authorizationCode: '',
        captureMode: settings.externalEnabled ? 'EXTERNAL' : 'TEF',
        transactionId: '',
        nsu: '',
        tefApproved: false,
        firstDueDate: '',
      },
    ]);
    setNextId((current) => current + 1);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (payments.some((payment) => currencyNumber(payment.amount) <= 0)) {
      setError('Todos os pagamentos devem possuir um valor maior que zero.');
      return;
    }
    if (payments.some((payment) => payment.method === 'STORE_CREDIT') && !hasCustomer) {
      setError('Selecione um cliente cadastrado para usar o crediário.');
      return;
    }
    if (payments.some((payment) => payment.method === 'STORE_CREDIT' && !payment.firstDueDate)) {
      setError('Informe o primeiro vencimento do crediário.');
      return;
    }
    if (remaining > 0.005) {
      setError(`Ainda faltam ${money(remaining)} para concluir a venda.`);
      return;
    }
    if (change - cashPaid > 0.005) {
      setError('O valor excedente precisa estar coberto pelo pagamento em dinheiro.');
      return;
    }
    if (
      payments.some(
        (payment) =>
          ['DEBIT', 'CREDIT'].includes(payment.method) &&
          payment.captureMode === 'TEF' &&
          !payment.tefApproved,
      )
    ) {
      setError('Autorize todos os cartões TEF antes de concluir a venda.');
      return;
    }
    void onSubmit(
      payments.map((payment) => ({ ...payment, amount: String(currencyNumber(payment.amount)) })),
    );
  }
  async function authorizeTef(payment: PaymentDraft) {
    setAuthorizingId(payment.id);
    setError('');
    try {
      const status = await window.pdvDesktop!.getTefStatus();
      if (!status.ready) throw new Error(status.message);
      const result = await window.pdvDesktop!.authorizeTefPayment({
        method: payment.method as 'DEBIT' | 'CREDIT',
        amount: String(currencyNumber(payment.amount)),
        installments: payment.installments,
      });
      updatePayment(payment.id, {
        tefApproved: result.approved,
        transactionId: result.transactionId,
        cardBrand: result.cardBrand,
        authorizationCode: result.authorizationCode,
        nsu: result.nsu,
      });
    } catch (caught) {
      const text = caught instanceof Error ? caught.message : String(caught);
      const clean = text.replace(/^Error invoking remote method '[^']+': Error: /, '');
      setError(clean);
      onError(clean);
    } finally {
      setAuthorizingId(null);
    }
  }

  return (
    <form className="modal-form split-payment-form" onSubmit={submit}>
      <div className="payment-settlement" aria-label="Resumo do pagamento">
        <span>
          <small>Total</small>
          <strong>{money(total)}</strong>
        </span>
        <span>
          <small>Informado</small>
          <strong>{money(paid)}</strong>
        </span>
        <span className={remaining > 0.005 ? 'pending' : 'settled'}>
          <small>{remaining > 0.005 ? 'Restante' : 'Troco'}</small>
          <strong>{money(remaining > 0.005 ? remaining : change)}</strong>
        </span>
      </div>
      <div className="payment-lines">
        {payments.map((payment, index) => {
          const isCard = payment.method === 'DEBIT' || payment.method === 'CREDIT';
          const isStoreCredit = payment.method === 'STORE_CREDIT';
          return (
            <section className="payment-line" key={payment.id}>
              <header>
                <strong>Pagamento {index + 1}</strong>
                {payments.length > 1 && (
                  <button
                    type="button"
                    className="remove-payment"
                    aria-label={`Remover pagamento ${index + 1}`}
                    onClick={() =>
                      setPayments((current) => current.filter((item) => item.id !== payment.id))
                    }
                  >
                    <Trash2 size={16} /> Remover
                  </button>
                )}
              </header>
              <div className="payment-line-main">
                <label>
                  Forma
                  <select
                    value={payment.method}
                    onChange={(event) => {
                      const method = event.target.value as PaymentMethod;
                      updatePayment(payment.id, {
                        method,
                        installments: 1,
                      });
                    }}
                  >
                    <option value="CASH">Dinheiro</option>
                    <option value="PIX">PIX</option>
                    <option value="DEBIT">Cartão de débito</option>
                    <option value="CREDIT">Cartão de crédito</option>
                    <option value="STORE_CREDIT" disabled={!hasCustomer}>
                      Crediário do cliente
                    </option>
                  </select>
                </label>
                <label>
                  Valor
                  <span className="currency-field">
                    <span aria-hidden="true">R$</span>
                    <input
                      value={payment.amount}
                      inputMode="decimal"
                      autoComplete="off"
                      autoFocus={index === 0}
                      onChange={(event) =>
                        updatePayment(payment.id, {
                          amount: event.target.value.replace(/[^\d,.]/g, ''),
                        })
                      }
                      onBlur={() =>
                        updatePayment(payment.id, { amount: currencyText(payment.amount) })
                      }
                      onFocus={(event) => event.currentTarget.select()}
                      aria-label={`Valor do pagamento ${index + 1} em reais`}
                    />
                  </span>
                </label>
              </div>
              {isCard && (
                <div className="card-capture">
                  <div className="capture-selector" aria-label="Modo de captura do cartão">
                    {settings.externalEnabled && (
                      <button
                        type="button"
                        className={payment.captureMode === 'EXTERNAL' ? 'active' : ''}
                        onClick={() => updatePayment(payment.id, { captureMode: 'EXTERNAL' })}
                      >
                        Maquininha avulsa
                      </button>
                    )}
                    {settings.tefEnabled && (
                      <button
                        type="button"
                        className={payment.captureMode === 'TEF' ? 'active' : ''}
                        onClick={() => updatePayment(payment.id, { captureMode: 'TEF' })}
                      >
                        TEF integrado
                      </button>
                    )}
                  </div>
                  <div className="card-payment-details">
                    {payment.method === 'CREDIT' && (
                      <label>
                        Parcelas
                        <select
                          value={payment.installments}
                          onChange={(event) =>
                            updatePayment(payment.id, { installments: Number(event.target.value) })
                          }
                        >
                          {Array.from({ length: 24 }, (_, installment) => installment + 1).map(
                            (installment) => (
                              <option value={installment} key={installment}>
                                {installment}x de{' '}
                                {money(currencyNumber(payment.amount) / installment)}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                    )}
                    {payment.captureMode === 'EXTERNAL' && (
                      <>
                        <label>
                          Bandeira (opcional)
                          <select
                            value={payment.cardBrand}
                            onChange={(event) =>
                              updatePayment(payment.id, { cardBrand: event.target.value })
                            }
                          >
                            <option value="">Não informar</option>
                            <option value="VISA">Visa</option>
                            <option value="MASTERCARD">Mastercard</option>
                            <option value="ELO">Elo</option>
                            <option value="AMEX">American Express</option>
                            <option value="HIPERCARD">Hipercard</option>
                            <option value="OUTRA">Outra</option>
                          </select>
                        </label>
                        <label>
                          Autorização (opcional)
                          <input
                            value={payment.authorizationCode}
                            maxLength={30}
                            onChange={(event) =>
                              updatePayment(payment.id, {
                                authorizationCode: event.target.value,
                              })
                            }
                          />
                        </label>
                      </>
                    )}
                  </div>
                  {payment.captureMode === 'EXTERNAL' ? (
                    <p className="capture-guidance">
                      Faça a cobrança na maquininha e confirme a venda somente após a aprovação.
                    </p>
                  ) : payment.tefApproved ? (
                    <div className="tef-result approved">
                      <strong>TEF aprovado em homologação</strong>
                      <span>
                        {payment.cardBrand} · Aut. {payment.authorizationCode} · NSU {payment.nsu}
                      </span>
                    </div>
                  ) : (
                    <div className="tef-action">
                      <div>
                        <strong>
                          {settings.tefProvider === 'SIMULATOR' ? 'Simulador TEF' : 'PayGo Windows'}
                        </strong>
                        <span>
                          {settings.tefEnvironment === 'HOMOLOGATION'
                            ? 'Ambiente de homologação — não movimenta dinheiro.'
                            : 'Ambiente de produção.'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="secondary"
                        disabled={authorizingId === payment.id}
                        onClick={() => void authorizeTef(payment)}
                      >
                        {authorizingId === payment.id ? 'Aguardando TEF…' : 'Enviar ao TEF'}
                      </button>
                    </div>
                  )}
                </div>
              )}
              {isStoreCredit && (
                <div className="card-payment-details">
                  <label>
                    Parcelas
                    <select
                      value={payment.installments}
                      onChange={(event) =>
                        updatePayment(payment.id, { installments: Number(event.target.value) })
                      }
                    >
                      {Array.from({ length: 24 }, (_, index) => index + 1).map((installment) => (
                        <option value={installment} key={installment}>
                          {installment}x de {money(currencyNumber(payment.amount) / installment)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Primeiro vencimento
                    <input
                      type="date"
                      required
                      value={payment.firstDueDate}
                      onChange={(event) =>
                        updatePayment(payment.id, { firstDueDate: event.target.value })
                      }
                    />
                  </label>
                </div>
              )}
            </section>
          );
        })}
      </div>
      <button className="add-payment" type="button" onClick={addPayment} disabled={submitting}>
        <Plus size={16} /> Adicionar forma de pagamento
      </button>
      {error && <p className="payment-error">{error}</p>}
      <p className="hint">Troco é permitido somente sobre a parcela paga em dinheiro.</p>
      <button className="primary" type="submit" disabled={submitting}>
        {submitting ? 'Concluindo venda…' : 'Concluir venda'}
      </button>
    </form>
  );
}
function PurchaseInvoiceForm({
  suppliers,
  products,
  onSubmit,
  onError,
  onOpenSupplier,
}: {
  suppliers: Supplier[];
  products: Product[];
  onSubmit: (input: PurchaseInvoiceInput) => Promise<void>;
  onError: (error: unknown) => void;
  onOpenSupplier: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const newItem = (): PurchaseDraftItem => ({
    id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    productId: '',
    supplierCode: '',
    barcode: '',
    description: '',
    ncm: '',
    cfop: '',
    unit: 'UN',
    quantity: '1',
    unitCost: '0,00',
  });
  const [draft, setDraft] = useState<PurchaseInvoiceInput>({
    supplierId: suppliers[0]?.id ?? '',
    accessKey: '',
    number: '',
    series: '1',
    issueDate: today,
    entryDate: today,
    total: '',
    source: 'MANUAL',
    xmlFileName: '',
    notes: '',
    items: [newItem()],
  });
  const [xmlIssuer, setXmlIssuer] = useState<{ name: string; cnpj: string } | null>(null);
  const [loadingXml, setLoadingXml] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const calculatedTotal = draft.items.reduce(
    (sum, item) => sum + numberValue(item.quantity) * currencyNumber(item.unitCost),
    0,
  );
  const updateItem = (id: string, changes: Partial<PurchaseDraftItem>) =>
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    }));
  async function importXml() {
    setLoadingXml(true);
    try {
      const selected = await window.pdvDesktop!.selectNfeXml();
      if (selected.canceled) return;
      const parsed = parseNfeXml(selected.content, selected.fileName);
      const supplier = suppliers.find((item) => item.cnpj === parsed.supplierCnpj);
      const mappedItems = parsed.items.map((item) => {
        const normalizedDescription = item.description.trim().toLowerCase();
        const product = products.find(
          (candidate) =>
            (item.barcode && candidate.barcode === item.barcode) ||
            candidate.sku.toLowerCase() === item.supplierCode.toLowerCase() ||
            candidate.name.trim().toLowerCase() === normalizedDescription,
        );
        return { ...item, productId: product?.id ?? '' };
      });
      setXmlIssuer({ name: parsed.supplierName, cnpj: parsed.supplierCnpj });
      setDraft((current) => ({
        ...current,
        supplierId: supplier?.id ?? '',
        accessKey: parsed.accessKey,
        number: parsed.number,
        series: parsed.series,
        issueDate: parsed.issueDate || today,
        total: parsed.total,
        source: 'XML',
        xmlFileName: parsed.fileName,
        items: mappedItems,
      }));
      if (!supplier)
        onError(
          new Error(
            `Fornecedor do XML não cadastrado: ${parsed.supplierName} · CNPJ ${parsed.supplierCnpj}. Cadastre-o antes de confirmar.`,
          ),
        );
    } catch (error) {
      onError(error);
    } finally {
      setLoadingXml(false);
    }
  }
  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.supplierId) return onError(new Error('Selecione o fornecedor da nota.'));
    if (draft.items.some((item) => !item.productId))
      return onError(new Error('Associe todos os itens da nota aos produtos cadastrados.'));
    setSubmitting(true);
    try {
      await onSubmit({
        ...draft,
        total: draft.total || currencyText(calculatedTotal),
        items: draft.items.map((item) => ({
          ...item,
          unitCost: currencyText(item.unitCost),
        })),
      });
    } catch {
      // A tela principal já apresenta a mensagem de validação retornada pelo banco local.
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <form className="purchase-form" onSubmit={confirm}>
      <div className="purchase-import-bar">
        <div>
          <FileInput size={22} />
          <span>
            <strong>Importar XML da NF-e</strong>
            <small>
              Preenche emitente, chave, valores e itens sem consultar serviços externos.
            </small>
          </span>
        </div>
        <button className="secondary" type="button" disabled={loadingXml} onClick={importXml}>
          {loadingXml ? 'Lendo XML…' : 'Selecionar XML'}
        </button>
      </div>
      {!suppliers.length && (
        <div className="purchase-blocker">
          <strong>Cadastre um fornecedor antes da entrada.</strong>
          <button className="secondary small" type="button" onClick={onOpenSupplier}>
            Cadastrar fornecedor
          </button>
        </div>
      )}
      {xmlIssuer && (
        <p className="xml-issuer">
          Arquivo: <strong>{draft.xmlFileName}</strong> · Emitente:{' '}
          <strong>{xmlIssuer.name}</strong> · CNPJ {xmlIssuer.cnpj}
        </p>
      )}
      <section className="purchase-step">
        <header>
          <b>01</b>
          <span>
            <strong>Identificação da nota</strong>
            <small>Confira fornecedor, número, série e datas antes de lançar.</small>
          </span>
        </header>
        <div className="purchase-fields">
          <label className="wide">
            Fornecedor
            <select
              value={draft.supplierId}
              required
              onChange={(event) =>
                setDraft((current) => ({ ...current, supplierId: event.target.value }))
              }
            >
              <option value="">Selecione o fornecedor</option>
              {suppliers.map((supplier) => (
                <option value={supplier.id} key={supplier.id}>
                  {supplier.legalName} · {supplier.cnpj}
                </option>
              ))}
            </select>
          </label>
          <label>
            Número da NF-e
            <input
              value={draft.number}
              required
              onChange={(event) =>
                setDraft((current) => ({ ...current, number: event.target.value }))
              }
            />
          </label>
          <label>
            Série
            <input
              value={draft.series}
              required
              onChange={(event) =>
                setDraft((current) => ({ ...current, series: event.target.value }))
              }
            />
          </label>
          <label>
            Data de emissão
            <input
              type="date"
              value={draft.issueDate}
              required
              onChange={(event) =>
                setDraft((current) => ({ ...current, issueDate: event.target.value }))
              }
            />
          </label>
          <label>
            Data de entrada
            <input
              type="date"
              value={draft.entryDate}
              required
              onChange={(event) =>
                setDraft((current) => ({ ...current, entryDate: event.target.value }))
              }
            />
          </label>
          <label className="wide">
            Chave de acesso (opcional no lançamento manual)
            <input
              value={draft.accessKey}
              maxLength={44}
              inputMode="numeric"
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  accessKey: event.target.value.replace(/\D/g, ''),
                }))
              }
            />
          </label>
        </div>
      </section>
      <section className="purchase-step">
        <header>
          <b>02</b>
          <span>
            <strong>Associação dos itens</strong>
            <small>Cada item da nota precisa apontar para um produto controlado no estoque.</small>
          </span>
        </header>
        <div className="purchase-item-list">
          {draft.items.map((item, index) => (
            <article className={item.productId ? 'mapped' : 'pending'} key={item.id}>
              <div className="purchase-item-title">
                <b>{String(index + 1).padStart(2, '0')}</b>
                <span>
                  <strong>{item.description || 'Novo item manual'}</strong>
                  <small>
                    {item.supplierCode ? `Código ${item.supplierCode}` : 'Sem código do fornecedor'}
                    {item.ncm ? ` · NCM ${item.ncm}` : ''}
                    {item.cfop ? ` · CFOP ${item.cfop}` : ''}
                  </small>
                </span>
                <em>{item.productId ? 'Associado' : 'Pendente'}</em>
                {draft.items.length > 1 && (
                  <button
                    type="button"
                    className="icon"
                    title="Remover item"
                    onClick={() =>
                      setDraft((current) => ({
                        ...current,
                        items: current.items.filter((currentItem) => currentItem.id !== item.id),
                      }))
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
              <div className="purchase-item-fields">
                <label className="product-link">
                  Produto no sistema
                  <select
                    value={item.productId}
                    required
                    onChange={(event) => {
                      const product = products.find(
                        (candidate) => candidate.id === event.target.value,
                      );
                      updateItem(item.id, {
                        productId: event.target.value,
                        unit: product?.unit ?? item.unit,
                        description: item.description || product?.name || '',
                      });
                    }}
                  >
                    <option value="">Selecione o produto correspondente</option>
                    {products.map((product) => (
                      <option value={product.id} key={product.id}>
                        {product.sku} · {product.name} · saldo {product.stock} {product.unit}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Descrição na nota
                  <input
                    value={item.description}
                    required
                    onChange={(event) => updateItem(item.id, { description: event.target.value })}
                  />
                </label>
                <label>
                  Quantidade
                  <input
                    type="number"
                    min="0.0001"
                    step="0.0001"
                    value={item.quantity}
                    required
                    onChange={(event) => updateItem(item.id, { quantity: event.target.value })}
                  />
                </label>
                <label>
                  Custo unitário
                  <input
                    inputMode="decimal"
                    value={item.unitCost}
                    required
                    onChange={(event) => updateItem(item.id, { unitCost: event.target.value })}
                    onBlur={(event) =>
                      updateItem(item.id, { unitCost: currencyText(event.target.value) })
                    }
                  />
                </label>
                <strong className="purchase-line-total">
                  {money(numberValue(item.quantity) * currencyNumber(item.unitCost))}
                </strong>
              </div>
            </article>
          ))}
        </div>
        <button
          className="secondary add-invoice-item"
          type="button"
          onClick={() =>
            setDraft((current) => ({ ...current, items: [...current.items, newItem()] }))
          }
        >
          <Plus size={16} /> Adicionar item manual
        </button>
      </section>
      <section className="purchase-step purchase-confirmation">
        <header>
          <b>03</b>
          <span>
            <strong>Conferência e lançamento</strong>
            <small>
              Ao confirmar, os saldos e custos médios serão atualizados em uma transação.
            </small>
          </span>
        </header>
        <div className="purchase-total-grid">
          <label>
            Total informado na nota
            <input
              inputMode="decimal"
              placeholder={currencyText(calculatedTotal)}
              value={draft.total}
              onChange={(event) =>
                setDraft((current) => ({ ...current, total: event.target.value }))
              }
              onBlur={(event) =>
                setDraft((current) => ({
                  ...current,
                  total: event.target.value ? currencyText(event.target.value) : '',
                }))
              }
            />
          </label>
          <div>
            <span>Total calculado dos itens</span>
            <strong>{money(calculatedTotal)}</strong>
          </div>
        </div>
        <label>
          Observações (opcional)
          <textarea
            value={draft.notes}
            onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
          />
        </label>
      </section>
      <button className="primary" type="submit" disabled={submitting || !suppliers.length}>
        {submitting ? 'Confirmando entrada…' : 'Confirmar entrada no estoque'}
      </button>
    </form>
  );
}
function Form({
  onSubmit,
  submit,
  children,
  formRef,
}: {
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  submit: string;
  children: React.ReactNode;
  formRef?: React.Ref<HTMLFormElement>;
}) {
  return (
    <form className="modal-form" ref={formRef} onSubmit={onSubmit}>
      {children}
      <button className="primary" type="submit">
        {submit}
      </button>
    </form>
  );
}

function FiscalProfileForm({
  onSubmit,
  companyTaxRegime,
}: {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  companyTaxRegime: string;
}) {
  const regime = companyTaxRegime === '3' ? 'NORMAL' : 'SIMPLES_NACIONAL';
  const [reformEnabled, setReformEnabled] = useState(false);
  return (
    <Form onSubmit={onSubmit} submit="Criar perfil tributário">
      <p className="hint">
        Crie regras reutilizáveis por grupo de produtos. As alíquotas abaixo são configuráveis e
        devem ser validadas pela contabilidade da empresa.
      </p>
      <div className="form-grid fiscal-profile-form">
        <Field name="name" label="Nome do perfil" placeholder="Ex.: Revenda tributada" autoFocus />
        <label>
          Regime tributário
          <select name="taxRegime" value={regime} disabled>
            <option value="SIMPLES_NACIONAL">Simples Nacional</option>
            <option value="NORMAL">Regime normal</option>
          </select>
          <input type="hidden" name="taxRegime" value={regime} />
        </label>
        <Field
          name="description"
          label="Descrição (opcional)"
          placeholder="Quando utilizar esta regra"
          required={false}
          wide
        />
        <label>
          Origem da mercadoria
          <select name="merchandiseOrigin" defaultValue="0">
            <option value="0">0 · Nacional</option>
            <option value="1">1 · Estrangeira, importação direta</option>
            <option value="2">2 · Estrangeira, mercado interno</option>
            <option value="3">3 · Nacional, conteúdo importado &gt; 40%</option>
            <option value="4">4 · Nacional, processo produtivo básico</option>
            <option value="5">5 · Nacional, conteúdo importado ≤ 40%</option>
            <option value="6">6 · Estrangeira sem similar nacional</option>
            <option value="7">7 · Estrangeira mercado interno sem similar</option>
            <option value="8">8 · Nacional, conteúdo importado &gt; 70%</option>
          </select>
        </label>
        <Field
          name="cest"
          label="CEST padrão (opcional)"
          inputMode="numeric"
          pattern="[0-9]{7}"
          maxLength={7}
          required={false}
        />
        <Field
          name="cfopInternal"
          label="CFOP venda dentro do estado"
          defaultValue="5102"
          inputMode="numeric"
          pattern="[0-9]{4}"
          maxLength={4}
        />
        <Field
          name="cfopInterstate"
          label="CFOP venda para outro estado"
          defaultValue="6102"
          inputMode="numeric"
          pattern="[0-9]{4}"
          maxLength={4}
        />
        <div className="tax-block wide">
          <strong>ICMS</strong>
          <Field
            name="icmsCode"
            label={regime === 'SIMPLES_NACIONAL' ? 'CSOSN' : 'CST ICMS'}
            defaultValue={regime === 'SIMPLES_NACIONAL' ? '102' : '00'}
            inputMode="numeric"
            pattern={regime === 'SIMPLES_NACIONAL' ? '[0-9]{3}' : '[0-9]{2}'}
            maxLength={regime === 'SIMPLES_NACIONAL' ? 3 : 2}
          />
          <PercentField name="icmsRate" label="Alíquota ICMS" defaultValue="0,00" />
          <PercentField name="icmsBaseReduction" label="Redução da base" defaultValue="0,00" />
          <PercentField name="icmsStRate" label="Alíquota ICMS-ST" defaultValue="0,00" />
          <PercentField name="fcpRate" label="Alíquota FCP" defaultValue="0,00" />
          <PercentField name="difalRate" label="Alíquota DIFAL" defaultValue="0,00" />
        </div>
        <div className="tax-block wide">
          <strong>Contribuições e IPI</strong>
          <Field name="pisCode" label="CST PIS" defaultValue="49" maxLength={2} />
          <PercentField name="pisRate" label="Alíquota PIS" defaultValue="0,00" />
          <Field name="cofinsCode" label="CST COFINS" defaultValue="49" maxLength={2} />
          <PercentField name="cofinsRate" label="Alíquota COFINS" defaultValue="0,00" />
          <Field name="ipiCode" label="CST IPI" defaultValue="53" maxLength={2} />
          <PercentField name="ipiRate" label="Alíquota IPI" defaultValue="0,00" />
        </div>
        <div className="tax-block wide tax-reform-block">
          <label className="check wide">
            <input
              type="checkbox"
              name="reformEnabled"
              checked={reformEnabled}
              onChange={(event) => setReformEnabled(event.target.checked)}
            />
            Calcular campos da Reforma Tributária neste perfil
          </label>
          <p className="hint wide">
            CST e classificação devem seguir as tabelas oficiais vigentes. Confirme os códigos com a
            contabilidade antes de utilizar em produção.
          </p>
          <Field
            name="rtcCst"
            label="CST IBS/CBS"
            defaultValue="000"
            pattern="[0-9]{3}"
            maxLength={3}
            disabled={!reformEnabled}
          />
          <Field
            name="taxClassification"
            label="Classificação tributária"
            placeholder="6 dígitos"
            pattern="[0-9]{6}"
            maxLength={6}
            disabled={!reformEnabled}
          />
          <PercentField name="ibsStateRate" label="IBS estadual" defaultValue="0,00" />
          <PercentField name="ibsMunicipalRate" label="IBS municipal" defaultValue="0,00" />
          <PercentField name="cbsRate" label="CBS" defaultValue="0,00" />
          <PercentField name="selectiveTaxRate" label="Imposto Seletivo" defaultValue="0,00" />
        </div>
      </div>
    </Form>
  );
}

function ProductForm({
  product,
  initialBarcode,
  profiles,
  products,
  draft,
  onCreateProfile,
  onSubmit,
}: {
  product?: Product;
  initialBarcode?: string;
  profiles: FiscalProfile[];
  products: Product[];
  draft?: Record<string, string | boolean>;
  onCreateProfile: (form: HTMLFormElement) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [itemType, setItemType] = useState<ItemType>(String(draft?.itemType ?? product?.itemType ?? 'RESALE') as ItemType);
  const [tracksInventory, setTracksInventory] = useState(Boolean(draft?.tracksInventory ?? product?.tracksInventory ?? true));
  const [barcode, setBarcode] = useState(String(draft?.barcode ?? product?.barcode ?? initialBarcode ?? ''));
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!draft || !formRef.current) return;
    for (const control of Array.from(formRef.current.elements)) {
      if ((control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement) && control.name && draft[control.name] !== undefined) {
        if (control instanceof HTMLInputElement && control.type === 'checkbox') control.checked = Boolean(draft[control.name]);
        else control.value = String(draft[control.name]);
      }
    }
    setBarcode(String(draft.barcode ?? ''));
    setItemType(String(draft.itemType ?? 'RESALE') as ItemType);
    setTracksInventory(Boolean(draft.tracksInventory));
  }, []);
  const barcodeOwner = barcode.trim() ? products.find((item) => item.id !== product?.id && item.barcode === barcode.trim()) : undefined;
  const controlsStock = itemType !== 'SERVICE' && tracksInventory;
  return (
    <Form formRef={formRef} onSubmit={onSubmit} submit={product ? 'Salvar alterações' : 'Cadastrar produto'}>
      <div className="form-grid product-form-grid">
        <div className="product-form-heading wide">
          <b>01</b>
          <span>
            <strong>Identificação</strong>
            <small>Códigos e classificação comercial do item.</small>
          </span>
        </div>
        <Field name="sku" label="Código interno (SKU)" defaultValue={product?.sku} autoFocus />
        <Field
          name="barcode"
          label="Código de barras"
          value={barcode}
          onChange={(event) => setBarcode(event.target.value)}
          required={false}
          minLength={3}
          maxLength={64}
          hint={barcodeOwner ? `Já cadastrado para ${barcodeOwner.name}. Use outro código.` : 'Opcional. Clique aqui, leia com o scanner ou digite o código.'}
        />
        <Field name="name" label="Nome do produto" defaultValue={product?.name} wide />
        <Field
          name="category"
          label="Categoria (opcional)"
          defaultValue={product?.category}
          required={false}
        />
        <Field
          name="brand"
          label="Marca (opcional)"
          defaultValue={product?.brand}
          required={false}
        />
        <label>
          Tipo do item
          <select
            name="itemType"
            value={itemType}
            onChange={(event) => {
              const next = event.target.value as ItemType;
              setItemType(next);
              if (next === 'SERVICE') setTracksInventory(false);
            }}
          >
            <option value="RESALE">Mercadoria para revenda</option>
            <option value="RAW_MATERIAL">Matéria-prima</option>
            <option value="FINISHED_GOOD">Produto acabado</option>
            <option value="CONSUMABLE">Uso e consumo</option>
            <option value="SERVICE">Serviço</option>
          </select>
        </label>
        <label>
          Unidade de estoque
          <select name="unit" defaultValue={product?.unit ?? 'UN'}>
            <option value="UN">Unidade (UN)</option>
            <option value="KG">Quilograma (KG)</option>
            <option value="G">Grama (G)</option>
            <option value="LT">Litro (LT)</option>
            <option value="ML">Mililitro (ML)</option>
            <option value="MT">Metro (MT)</option>
            <option value="M2">Metro quadrado (M2)</option>
            <option value="M3">Metro cúbico (M3)</option>
            <option value="CX">Caixa (CX)</option>
            <option value="PCT">Pacote (PCT)</option>
          </select>
        </label>
        <div className="product-form-heading wide">
          <b>02</b>
          <span>
            <strong>Valores e estoque</strong>
            <small>Preço, saldo inicial e controle físico.</small>
          </span>
        </div>
        <CurrencyField name="cost" label="Preço de custo" defaultValue={product?.cost ?? '0,00'} />
        <CurrencyField name="price" label="Preço de venda" defaultValue={product?.price} />
        {!product && (
          <Field
            name="stock"
            label="Estoque inicial"
            type="number"
            min="0"
            step="0.0001"
            defaultValue="0"
            disabled={!controlsStock}
          />
        )}
        <Field
          name="minimumStock"
          label="Estoque mínimo"
          type="number"
          min="0"
          step="0.0001"
          defaultValue={product?.minimumStock ?? '0'}
          disabled={!controlsStock}
        />
        <Field
          name="location"
          label="Localização (opcional)"
          placeholder="Ex.: Corredor A · Prateleira 2"
          defaultValue={product?.location}
          required={false}
        />
        <label className="inventory-toggle wide">
          <input
            name="tracksInventory"
            type="checkbox"
            checked={controlsStock}
            disabled={itemType === 'SERVICE'}
            onChange={(event) => setTracksInventory(event.target.checked)}
          />
          <span>
            <strong>Controlar saldo de estoque</strong>
            <small>
              Desmarque para serviços ou itens vendidos sem baixa automática de quantidade.
            </small>
          </span>
        </label>
        <div className="product-form-heading wide">
          <b>03</b>
          <span>
            <strong>Tributação</strong>
            <small>Dados utilizados na preparação da emissão fiscal.</small>
          </span>
        </div>
        <label className="wide">
          Perfil tributário {itemType === 'SERVICE' ? '(não aplicável a serviço)' : ''}
          <select
            name="fiscalProfileId"
            defaultValue={product?.fiscalProfileId ?? ''}
            required={itemType !== 'SERVICE'}
            disabled={itemType === 'SERVICE'}
          >
            <option value="">Selecione uma regra fiscal</option>
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name} · {profile.taxRegime === 'SIMPLES_NACIONAL' ? 'Simples' : 'Normal'}
              </option>
            ))}
          </select>
          <small className="field-help">
            O perfil define CFOP por destino e alíquotas para a simulação tributária.
          </small>
          <button type="button" className="secondary small" onClick={() => formRef.current && onCreateProfile(formRef.current)}>Criar perfil tributário</button>
        </label>
        <Field
          name="ncm"
          label="NCM"
          defaultValue={product?.ncm}
          inputMode="numeric"
          pattern="[0-9]{8}"
          maxLength={8}
          required={itemType !== 'SERVICE'}
          hint="Classificação fiscal da mercadoria, com 8 dígitos."
        />
        <Field
          name="cest"
          label="CEST (quando aplicável)"
          defaultValue={product?.cest}
          inputMode="numeric"
          pattern="[0-9]{7}"
          maxLength={7}
          required={false}
          hint="Código de 7 dígitos para mercadorias sujeitas à substituição tributária."
        />
        <Field
          name="cfop"
          label="CFOP padrão"
          defaultValue={product?.cfop}
          inputMode="numeric"
          pattern="[0-9]{4}"
          maxLength={4}
          required={itemType !== 'SERVICE'}
          hint="Código de 4 dígitos para a operação mais comum deste item."
        />
        <Field
          name="taxCode"
          label="CST ou CSOSN"
          defaultValue={product?.taxCode}
          inputMode="numeric"
          pattern="[0-9]{2,3}"
          maxLength={3}
          required={itemType !== 'SERVICE'}
          hint="Use CST ou CSOSN conforme o regime tributário da empresa."
        />
        <p className="fiscal-guidance wide">
          Confirme os códigos e as alíquotas com a contabilidade. Para mercadorias, NCM, CFOP,
          CST/CSOSN e perfil tributário são obrigatórios; serviços terão configuração própria.
        </p>
      </div>
    </Form>
  );
}

function PercentField({
  name,
  label,
  defaultValue,
}: {
  name: string;
  label: string;
  defaultValue: string;
}) {
  return (
    <label>
      {label}
      <span className="percent-field">
        <input
          name={name}
          defaultValue={defaultValue}
          inputMode="decimal"
          pattern="[0-9]+([,.][0-9]{1,2})?"
          required
        />
        <span aria-hidden="true">%</span>
      </span>
    </label>
  );
}

function formatBrazilianDocument(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 14);
  if (digits.length > 11) {
    return digits.replace(/^(\d{0,2})(\d{0,3})(\d{0,3})(\d{0,4})(\d{0,2}).*$/, (_match, a, b, c, d, e) =>
      [a, b && `.${b}`, c && `.${c}`, d && `/${d}`, e && `-${e}`].join(''));
  }
  return digits.replace(/^(\d{0,3})(\d{0,3})(\d{0,3})(\d{0,2}).*$/, (_match, a, b, c, d) =>
    [a, b && `.${b}`, c && `.${c}`, d && `-${d}`].join(''));
}

function DocumentField() {
  const [value, setValue] = useState('');
  return (
    <label>
      CPF ou CNPJ (opcional)
      <input
        name="document"
        value={value}
        inputMode="numeric"
        autoComplete="off"
        maxLength={18}
        placeholder="000.000.000-00"
        onChange={(event) => setValue(formatBrazilianDocument(event.target.value))}
      />
    </label>
  );
}

function Field(
  props: React.InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    wide?: boolean;
    hint?: string;
  },
) {
  const { label, wide, hint, ...input } = props;
  return (
    <label className={wide ? 'wide' : ''}>
      {label}
      <input required={input.required ?? true} {...input} />
      {hint && <small className="field-help">{hint}</small>}
    </label>
  );
}

function CurrencyField({
  name,
  label,
  defaultValue = '',
  autoFocus,
}: {
  name: string;
  label: string;
  defaultValue?: string | number;
  autoFocus?: boolean;
}) {
  const [value, setValue] = useState(() => String(defaultValue));

  function normalize(rawValue: string) {
    const clean = rawValue.replace(/[^\d,.]/g, '');
    const separator = Math.max(clean.lastIndexOf(','), clean.lastIndexOf('.'));
    const integerPart = separator >= 0 ? clean.slice(0, separator) : clean;
    const decimalPart = separator >= 0 ? clean.slice(separator + 1) : '';
    const normalized = `${integerPart.replace(/\D/g, '') || '0'}.${decimalPart
      .replace(/\D/g, '')
      .padEnd(2, '0')
      .slice(0, 2)}`;
    const amount = Number(normalized);
    return Number.isFinite(amount)
      ? amount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '0,00';
  }

  return (
    <label>
      {label}
      <span className="currency-field">
        <span aria-hidden="true">R$</span>
        <input
          name={name}
          value={value}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          required
          onChange={(event) => setValue(event.target.value.replace(/[^\d,.]/g, ''))}
          onBlur={() => setValue(normalize(value))}
          onFocus={(event) => event.currentTarget.select()}
          aria-label={`${label} em reais`}
        />
      </span>
    </label>
  );
}

function AuthScreen({
  mode,
  onSubmit,
  notice,
  clearNotice,
}: {
  mode: 'loading' | 'setup' | 'login';
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  notice: { kind: 'ok' | 'error'; text: string } | null;
  clearNotice: () => void;
}) {
  if (mode === 'loading')
    return (
      <div className="auth-shell">
        <p>Inicializando o PDV…</p>
      </div>
    );
  const setup = mode === 'setup';
  return (
    <div className="auth-shell">
      <section className="auth-panel">
        <div className="brand">
          <span className="brand-mark">P</span>
          <span>PDV</span>
        </div>
        <div className="auth-copy">
          <small>{setup ? 'PRIMEIRO ACESSO' : 'ACESSO AO SISTEMA'}</small>
          <h1>{setup ? 'Crie o administrador' : 'Entre para operar'}</h1>
          <p>
            {setup
              ? 'Este usuário terá permissão para configurar a empresa e cadastrar operadores.'
              : 'Use as credenciais fornecidas pelo administrador.'}
          </p>
        </div>
        <form onSubmit={onSubmit}>
          {setup && <Field name="name" label="Nome completo" autoFocus />}
          {setup && <Field name="inviteCode" label="Convite de primeiro acesso" autoComplete="off" />}
          {setup && <Field name="serverUrl" label="Endereço do servidor de licenças (se fornecido)" type="url" required={false} placeholder="https://licencas.exemplo.com/api/v1" />}
          {!setup && <label>Área de acesso
            <select name="accessProfile" defaultValue="CASHIER" required>
              <option value="CASHIER">Caixa</option>
              <option value="ADMIN">Gerência e administração</option>
            </select>
          </label>}
          <Field name="username" label="Usuário" autoFocus={!setup} minLength={3} />
          <Field name="password" label="Senha" type="password" minLength={8} />
          {!setup && (
            <Field
              name="twoFactorCode"
              label="Código de segurança ou recuperação (se estiver ativo)"
              autoComplete="one-time-code"
              minLength={6}
              required={false}
            />
          )}
          {setup && (
            <Field name="confirmation" label="Confirme a senha" type="password" minLength={8} />
          )}
          <button className="primary" type="submit">
            {setup ? 'Criar administrador' : 'Entrar'}
          </button>
        </form>
      </section>
      {notice && (
        <div className={`notice ${notice.kind}`}>
          <span>{notice.text}</span>
          <button onClick={clearNotice}>
            <X size={17} />
          </button>
        </div>
      )}
    </div>
  );
}

function CompanyForm({
  company,
  onSubmit,
}: {
  company: Record<string, string | number>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const value = (key: string) => String(company[key] ?? '');
  const formRef = useRef<HTMLFormElement>(null);
  const [lookingUpCep, setLookingUpCep] = useState(false);
  const [cepMessage, setCepMessage] = useState('');
  async function lookupCompanyCep() {
    const form = formRef.current;
    const cepInput = form?.elements.namedItem('zipCode') as HTMLInputElement | null;
    if (!form || !cepInput) return;
    setLookingUpCep(true);
    setCepMessage('');
    try {
      const address = await window.pdvDesktop!.lookupCep({ cep: cepInput.value });
      for (const [name, value] of Object.entries(address)) {
        const input = form.elements.namedItem(name) as HTMLInputElement | null;
        if (input && name !== 'ibgeCode') input.value = value;
      }
      setCepMessage('Endereço preenchido. Confira o número antes de salvar.');
      (form.elements.namedItem('number') as HTMLInputElement | null)?.focus();
    } catch (error) {
      setCepMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setLookingUpCep(false);
    }
  }
  return (
    <form className="company-form" ref={formRef} onSubmit={onSubmit}>
      <h3>Identificação</h3>
      <div className="form-grid">
        <Field name="legalName" label="Razão social" defaultValue={value('legalName')} wide />
        <Field name="tradeName" label="Nome fantasia" defaultValue={value('tradeName')} wide />
        <Field name="cnpj" label="CNPJ" defaultValue={value('cnpj')} maxLength={18} />
        <Field
          name="stateRegistration"
          label="Inscrição estadual"
          defaultValue={value('stateRegistration')}
        />
        <Field name="phone" label="Telefone" defaultValue={value('phone')} />
        <Field name="email" label="E-mail" type="email" defaultValue={value('email')} />
      </div>
      <h3>Endereço</h3>
      <div className="form-grid">
        <Field name="street" label="Logradouro" defaultValue={value('street')} wide />
        <Field name="number" label="Número" defaultValue={value('number')} />
        <Field name="district" label="Bairro" defaultValue={value('district')} />
        <Field name="city" label="Município" defaultValue={value('city')} />
        <Field name="state" label="UF" defaultValue={value('state')} maxLength={2} />
        <Field name="zipCode" label="CEP" defaultValue={value('zipCode')} />
      </div>
      <div className="company-cep-actions">
        <button className="secondary small" type="button" onClick={() => void lookupCompanyCep()}>
          {lookingUpCep ? 'Consultando…' : 'Preencher endereço pelo CEP'}
        </button>
        {cepMessage && <small>{cepMessage}</small>}
      </div>
      <h3>Parâmetros fiscais</h3>
      <div className="form-grid">
        <label>
          Regime tributário
          <select name="taxRegime" defaultValue={value('taxRegime')}>
            <option value="">Selecione</option>
            <option value="1">Simples Nacional</option>
            <option value="2">Simples — excesso de sublimite</option>
            <option value="3">Regime Normal</option>
          </select>
        </label>
        <label>
          Ambiente
          <select name="environment" defaultValue={value('environment') || 'HOMOLOGATION'}>
            <option value="HOMOLOGATION">Homologação</option>
            <option value="PRODUCTION">Produção</option>
          </select>
        </label>
        <Field
          name="nfceSeries"
          label="Série NFC-e"
          type="number"
          min="1"
          defaultValue={value('nfceSeries') || '1'}
        />
        <Field
          name="nextNfceNumber"
          label="Próximo número NFC-e"
          type="number"
          min="1"
          defaultValue={value('nextNfceNumber') || '1'}
        />
        <Field name="cscId" label="Identificador CSC" defaultValue={value('cscId')} />
        <Field name="cscToken" label="Token CSC" type="password" defaultValue={value('cscToken')} />
      </div>
      <p className="hint">
        Mantenha o ambiente em homologação até concluirmos os testes de emissão com a contabilidade.
      </p>
      <button className="primary compact" type="submit">
        Salvar configuração
      </button>
    </form>
  );
}
