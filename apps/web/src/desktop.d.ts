export {};
type Snapshot = {
  promotions: { id: string; name: string; scope: 'PRODUCT' | 'CATEGORY'; target: string; rate: string; startsOn: string; endsOn: string; active: boolean }[];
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
    expectedAmount: string;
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
  products: {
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
    itemType: 'RESALE' | 'RAW_MATERIAL' | 'FINISHED_GOOD' | 'CONSUMABLE' | 'SERVICE';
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
      icmsBaseReduction: string;
      icmsRate: string;
      icmsAmount: string;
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
  }[];
  recentSales: {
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
    fiscalTotal: string;
    fiscalComplete: boolean;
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
      fiscal: {
        complete: boolean;
        ncm: string;
        cest: string;
        cfop: string;
        taxCode: string;
        profileName: string;
        taxRegime: string;
        merchandiseOrigin: string;
        fiscalBase: string;
        icmsCode: string;
        icmsRate: string;
        icmsAmount: string;
        pisCode: string;
        pisRate: string;
        pisAmount: string;
        cofinsCode: string;
        cofinsRate: string;
        cofinsAmount: string;
        ipiCode: string;
        ipiRate: string;
        ipiAmount: string;
        totalTax: string;
      };
    }[];
    payments: {
      method: 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT' | 'STORE_CREDIT';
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
      method: 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT';
      total: string;
      reason: string;
      operatorName: string;
      createdAt: string;
    }[];
  }[];
  suspendedSales: {
    id: string;
    label: string;
    customerId: string;
    customerName: string;
    itemCount: number;
    total: string;
    operatorName: string;
    createdAt: string;
  }[];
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
    permissions: string[];
    twoFactorEnabled: boolean;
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
  suppliers: {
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
  }[];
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
  fiscalProfiles: {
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
  }[];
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
declare global {
  interface Window {
    pdvDesktop?: {
      getRuntimeStatus(): Promise<{
        mode: 'desktop';
        ready: boolean;
        version: string;
        platform: string;
      }>;
      getAuthState(): Promise<{
        initialized: boolean;
        user: null | {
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
      }>;
      bootstrapAdmin(input: {
        name: string;
        inviteCode: string;
        serverUrl?: string;
        username: string;
        password: string;
      }): Promise<{
        id: string;
        name: string;
        username: string;
        role: 'ADMIN';
        permissions: string[];
        twoFactorEnabled: boolean;
        organizationId: string;
        organizationCode: string;
        organizationName: string;
        ownerAdminId: string;
        installationId: string;
        licenseStatus: string;
        licenseExpiresAt: string;
      }>;
      login(input: { username: string; password: string; twoFactorCode?: string; accessProfile?: 'CASHIER' | 'ADMIN' | string }): Promise<{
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
      }>;
      logout(): Promise<boolean>;
      getSnapshot(): Promise<Snapshot>;
      savePromotion(input: { id?: string; name: string; scope: 'PRODUCT' | 'CATEGORY'; target: string; rate: string; startsOn: string; endsOn: string; active?: boolean }): Promise<Snapshot>;
      saveLoyaltySettings(input: { earnRate: string }): Promise<Snapshot>;
      quoteSale(input: { items: { productId: string; quantity: string; discount: string }[]; customerId?: string; saleDiscount: string; redeemCashback: string }): Promise<{ total: string; promotionDiscount: string; cashbackBalance: string }>;
      listQuotations(): Promise<{ id: string; number: number; status: 'PENDING' | 'DECLINED' | 'SOLD';
        validUntil: string; customerName: string | null; total: string; expired: boolean }[]>;
      getQuotation(input: { id: string }): Promise<{ id: string; number: number; status: string;
        validUntil: string; customerId: string; saleDiscount: string; total: string;
        items: { productId: string; quantity: string; discount: string; unitPrice: string }[] }>;
      createQuotation(input: { customerId?: string; validUntil: string; notes: string;
        saleDiscount: string; items: { productId: string; quantity: string; discount: string }[] }): Promise<{
        id: string; number: number; total: string }>;
      declineQuotation(input: { id: string }): Promise<unknown>;
      exportProductLabels(input: { productId: string; quantity: number }): Promise<
        { canceled: true } | { canceled: false; path: string; openError: string }>;
      openCash(input: { operatorName: string; openingAmount: string }): Promise<Snapshot>;
      closeCash(input: { countedAmount: string }): Promise<{
        snapshot: Snapshot;
        summary: {
          operatorName: string;
          openedAt: string;
          closedAt: string;
          openingAmount: string;
          expectedAmount: string;
          countedAmount: string;
          differenceAmount: string;
          cashReturns: string;
        };
      }>;
      createProduct(input: {
        sku: string;
        barcode: string;
        name: string;
        unit: string;
        price: string;
        cost: string;
        stock: string;
        minimumStock: string;
        itemType: string;
        tracksInventory?: string;
        category: string;
        brand: string;
        location: string;
        ncm: string;
        cest: string;
        cfop: string;
        taxCode: string;
        fiscalProfileId: string;
      }): Promise<Snapshot>;
      updateProduct(input: {
        productId: string;
        sku: string;
        barcode: string;
        name: string;
        unit: string;
        price: string;
        cost: string;
        minimumStock: string;
        itemType: string;
        tracksInventory?: string;
        category: string;
        brand: string;
        location: string;
        ncm: string;
        cest: string;
        cfop: string;
        taxCode: string;
        fiscalProfileId: string;
      }): Promise<Snapshot>;
      setProductActive(input: { productId: string; active: boolean }): Promise<Snapshot>;
      adjustStock(input: {
        productId: string;
        direction: 'ADD' | 'REMOVE';
        quantity: string;
        reason: string;
      }): Promise<Snapshot>;
      applyInventoryCountBatch(input: { entries: { productId: string; expected: string; counted: string }[] }): Promise<Snapshot>;
      getCustomerHistory(input: { customerId: string }): Promise<{ number: number; completedAt: string; total: string; status: 'COMPLETED' | 'CANCELLED'; returnedTotal: string; items: { id: string; name: string; returnableQuantity: string }[] }[]>;
      finalizeSale(input: {
          operationId?: string;
          quotationId?: string;
        items: { productId: string; quantity: string; discount: string }[];
        customerId?: string;
        saleDiscount: string;
        redeemCashback?: string;
        payments: {
          method: 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT' | 'STORE_CREDIT';
          amount: string;
          installments?: number;
          cardBrand?: string;
          authorizationCode?: string;
          captureMode?: 'EXTERNAL' | 'TEF';
          transactionId?: string;
          firstDueDate?: string;
        }[];
      }): Promise<{
        snapshot: Snapshot;
        receipt: { number: number; total: string; change: string };
      }>;
      suspendSale(input: {
        label: string;
        customerId?: string;
        saleDiscount: string;
        items: { productId: string; quantity: string; discount: string }[];
      }): Promise<Snapshot>;
      resumeSuspendedSale(input: { suspendedSaleId: string }): Promise<{
        snapshot: Snapshot;
        suspendedSale: {
          id: string;
          label: string;
          customerId: string;
          saleDiscount: string;
          items: { productId: string; quantity: string; discount: string }[];
        };
      }>;
      discardSuspendedSale(input: { suspendedSaleId: string }): Promise<Snapshot>;
      returnSale(input: {
        saleNumber: number;
        refundMethod: 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT';
        refundReference?: string;
        reason: string;
        items: { saleItemId: string; quantity: string }[];
      }): Promise<{
        snapshot: Snapshot;
        saleReturn: { number: number; total: string };
      }>;
      createCustomer(input: {
        name: string;
        document: string;
        phone: string;
        email: string;
        state?: string;
        taxpayerIndicator?: 'TAXPAYER' | 'EXEMPT' | 'NON_TAXPAYER';
      }): Promise<Snapshot>;
      createSupplier(input: {
        legalName: string;
        tradeName?: string;
        cnpj: string;
        stateRegistration?: string;
        phone?: string;
        email?: string;
        street?: string;
        number?: string;
        district?: string;
        city?: string;
        state?: string;
        zipCode?: string;
      }): Promise<Snapshot>;
      setSupplierActive(input: { supplierId: string; active: boolean }): Promise<Snapshot>;
      registerPurchaseInvoice(input: {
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
        items: {
          productId: string;
          supplierCode: string;
          description: string;
          ncm: string;
          cfop: string;
          unit: string;
          quantity: string;
          unitCost: string;
        }[];
      }): Promise<Snapshot>;
      selectNfeXml(): Promise<
        { canceled: true } | { canceled: false; fileName: string; content: string }
      >;
      registerCashMovement(input: {
        type: 'SUPPLY' | 'WITHDRAWAL';
        amount: string;
        reason: string;
      }): Promise<Snapshot>;
      settleReceivable(input: {
        receivableId: string;
        amount: string;
        method: 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT';
        notes?: string;
      }): Promise<Snapshot>;
      createPayable(input: {
        description: string;
        category: string;
        supplierId?: string;
        documentNumber?: string;
        dueDate: string;
        amount: string;
        notes?: string;
      }): Promise<Snapshot>;
      settlePayable(input: {
        payableId: string;
        amount: string;
        method: 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT' | 'BANK_TRANSFER';
        notes?: string;
      }): Promise<Snapshot>;
      cancelPayable(input: { payableId: string; reason: string }): Promise<Snapshot>;
      exportCustomerPrivacyData(input: {
        customerId: string;
      }): Promise<{ canceled: boolean; path?: string }>;
      anonymizeCustomer(input: { customerId: string; reason: string }): Promise<Snapshot>;
      updateProductFiscal(input: {
        productId: string;
        ncm: string;
        cest: string;
        cfop: string;
        taxCode: string;
        fiscalProfileId: string;
      }): Promise<Snapshot>;
      createFiscalProfile(input: {
        name: string;
        description: string;
        taxRegime: 'SIMPLES_NACIONAL' | 'NORMAL';
        merchandiseOrigin: string;
        cest: string;
        cfopInternal: string;
        cfopInterstate: string;
        icmsCode: string;
        icmsRate: string;
        pisCode: string;
        pisRate: string;
        cofinsCode: string;
        cofinsRate: string;
        ipiCode: string;
        ipiRate: string;
        icmsBaseReduction: string;
        icmsStRate: string;
        fcpRate: string;
        difalRate: string;
        reformEnabled?: string;
        rtcCst: string;
        taxClassification: string;
        ibsStateRate: string;
        ibsMunicipalRate: string;
        cbsRate: string;
        selectiveTaxRate: string;
      }): Promise<Snapshot>;
      setFiscalProfileActive(input: { profileId: string; active: boolean }): Promise<Snapshot>;
      exportFiscalDraft(input: {
        documentId: string;
      }): Promise<{ canceled: boolean; path?: string }>;
      revalidateFiscalQueue(): Promise<{
        snapshot: Snapshot;
        summary: { total: number; ready: number; pending: number };
      }>;
      cancelSale(input: { saleNumber: number; reason: string;
        refundMethod: 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT'; refundReference?: string }): Promise<Snapshot>;
      createUser(input: {
        name: string;
        username: string;
        password: string;
        role: 'ADMIN' | 'CASHIER';
        permissions?: string[];
      }): Promise<Snapshot>;
      updateUserPermissions(input: { userId: string; permissions: string[] }): Promise<Snapshot>;
      setUserActive(input: { userId: string; active: boolean }): Promise<Snapshot>;
      resetUserPassword(input: { userId: string; password: string }): Promise<Snapshot>;
      beginTwoFactor(): Promise<{ secret: string; uri: string; recoveryCodes: string[] }>;
      confirmTwoFactor(input: { code: string }): Promise<{
        user: import('./App').SessionUser;
        snapshot: Snapshot;
      }>;
      disableOwnTwoFactor(input: { code: string }): Promise<{
        user: import('./App').SessionUser;
        snapshot: Snapshot;
      }>;
      resetUserTwoFactor(input: { userId: string }): Promise<Snapshot>;
      activateLicense(input: { licenseKey: string }): Promise<Snapshot>;
      saveCompany(input: Record<string, FormDataEntryValue>): Promise<Snapshot>;
      savePrintSettings(input: {
        printerName: string;
        paperWidth: number;
        autoPrint: boolean;
      }): Promise<Snapshot>;
      savePaymentSettings(input: {
        externalEnabled: boolean;
        tefEnabled: boolean;
        tefProvider: 'SIMULATOR' | 'PAYGO';
        tefEnvironment: 'HOMOLOGATION' | 'PRODUCTION';
      }): Promise<Snapshot>;
      getTefStatus(): Promise<{ ready: boolean; provider: string; message: string }>;
      authorizeTefPayment(input: {
        method: 'DEBIT' | 'CREDIT';
        amount: string;
        installments: number;
      }): Promise<{
        approved: boolean;
        transactionId: string;
        provider: string;
        cardBrand: string;
        authorizationCode: string;
        nsu: string;
        message: string;
      }>;
      listPrinters(): Promise<
        {
          name: string;
          displayName: string;
          description: string;
          isDefault: boolean;
          status: number;
          statusLabel: string;
          statusKind: 'ready' | 'busy' | 'attention';
        }[]
      >;
      testPrinter(input: {
        printerName: string;
        paperWidth: number;
      }): Promise<{ printed: boolean }>;
      printReceipt(input: { saleNumber: number; silent: boolean }): Promise<{ printed: boolean }>;
      getReports(input: { from: string; to: string }): Promise<{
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
        payments: { method: 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT'; total: string }[];
        products: { name: string; sku: string; quantity: string; total: string }[];
        daily: { date: string; count: number; total: string }[];
        lowStock: {
          name: string;
          sku: string;
          unit: string;
          stock: string;
          minimumStock: string;
        }[];
        dormantProducts: { name: string; sku: string; stock: string; unit: string }[];
        abc: { name: string; sku: string; quantity: string; total: string; class: string }[];
      }>;
      exportCsv(input: {
        kind: 'PRODUCTS' | 'CUSTOMERS' | 'SALES' | 'INVENTORY';
      }): Promise<{ canceled: boolean; path?: string; count: number }>;
      exportReport(input: { format: 'CSV' | 'PDF'; from: string; to: string }): Promise<{ canceled: boolean; path?: string }>;
      exportIntegrationPackage(): Promise<{
        canceled: boolean;
        path?: string;
        schema?: string;
        exportedAt?: string;
      }>;
      downloadProductTemplate(): Promise<{ canceled: boolean; path?: string }>;
      importProductsCsv(): Promise<{
        canceled: boolean;
        snapshot?: Snapshot;
        imported?: number;
        rejected?: number;
        errors?: string[];
      }>;
      getDeploymentStatus(): Promise<{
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
      }>;
      selectExternalBackupDirectory(): Promise<{ canceled: boolean; directory?: string }>;
      syncExternalBackup(): Promise<{ path: string; createdAt: string }>;
      saveUpdateSettings(input: {
        updateManifestUrl: string;
        updateChannel: 'STABLE' | 'BETA';
        automaticUpdateCheck: boolean;
      }): Promise<unknown>;
      checkForUpdate(): Promise<{
        currentVersion: string;
        version: string;
        downloadUrl: string;
        notes?: string;
        sha256?: string;
      }>;
      downloadVerifiedUpdate(): Promise<{
        canceled: boolean;
        path?: string;
        version?: string;
        sha256?: string;
      }>;
      importA1Certificate(input: { password: string }): Promise<{
        canceled: boolean;
        certificate?: {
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
      }>;
      lookupCep(input: { cep: string }): Promise<{
        zipCode: string;
        street: string;
        district: string;
        city: string;
        state: string;
        ibgeCode: string;
      }>;
      checkSefazStatus(): Promise<{
        status: string;
        reason: string;
        receivedAt: string;
        environment: 'PRODUCTION' | 'HOMOLOGATION';
        endpoint: string;
      }>;
      createBackup(): Promise<{ canceled: boolean; path?: string }>;
      restoreBackup(): Promise<{ canceled: boolean; safetyPath?: string }>;
      getSecurityStatus(): Promise<{
        lastBackupAt: string | null;
        lastFileName: string | null;
        backupCount: number;
        encrypted: boolean;
        retention: number;
        loginAttemptLimit: number;
        loginLockMinutes: number;
        sessionTimeoutMinutes: number;
        isolation: 'ORGANIZATION';
      }>;
      createAutomaticBackup(): Promise<{
        lastBackupAt: string;
        lastFileName: string;
        backupCount: number;
        encrypted: boolean;
        retention: number;
        path: string;
      }>;
      restoreLatestAutomaticBackup(): Promise<{ restored: boolean; safetyPath: string }>;
    };
  }
}
