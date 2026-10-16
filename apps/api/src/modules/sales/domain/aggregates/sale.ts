import { AggregateRoot } from '../../../../shared/domain/aggregate-root';
import { normalizeUuid } from '../../../../shared/domain/uuid';
import { SaleItem, type CreateSaleItemProps, type SaleItemSnapshot } from '../entities/sale-item';
import { SalesDomainError } from '../errors/sales-domain.error';
import { Money } from '../value-objects/money';
import type { Quantity } from '../value-objects/quantity';

export const SaleStatus = {
  DRAFT: 'DRAFT',
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
} as const;

export type SaleStatus = (typeof SaleStatus)[keyof typeof SaleStatus];

export interface OpenSaleProps {
  saleId: string;
  tenantId: string;
  storeId: string;
  terminalId: string;
}

export interface SaleTotals {
  readonly subtotal: string;
  readonly discount: string;
  readonly total: string;
}

export class Sale extends AggregateRoot {
  readonly saleId: string;
  readonly tenantId: string;
  readonly storeId: string;
  readonly terminalId: string;
  readonly openedAt: string;
  private statusValue: SaleStatus = SaleStatus.DRAFT;
  private readonly itemMap = new Map<string, SaleItem>();
  private confirmedAtValue?: string;
  private cancelledAtValue?: string;
  private cancellationReasonValue?: string;

  private constructor(props: OpenSaleProps, openedAt: Date) {
    super();
    this.saleId = normalizeUuid(props.saleId, 'saleId');
    this.tenantId = normalizeUuid(props.tenantId, 'tenantId');
    this.storeId = normalizeUuid(props.storeId, 'storeId');
    this.terminalId = normalizeUuid(props.terminalId, 'terminalId');
    this.openedAt = openedAt.toISOString();
  }

  static open(props: OpenSaleProps, openedAt = new Date()): Sale {
    assertValidDate(openedAt);
    const sale = new Sale(props, openedAt);
    sale.recordDomainEvent('sales.sale.opened', sale.saleId, openedAt, {
      tenantId: sale.tenantId,
      storeId: sale.storeId,
      terminalId: sale.terminalId,
    });
    return sale;
  }

  get status(): SaleStatus {
    return this.statusValue;
  }

  get items(): readonly SaleItemSnapshot[] {
    return Object.freeze(Array.from(this.itemMap.values(), (item) => item.toSnapshot()));
  }

  get totals(): SaleTotals {
    let subtotal = Money.zero();
    let discount = Money.zero();
    for (const item of this.itemMap.values()) {
      subtotal = subtotal.add(item.grossTotal);
      discount = discount.add(item.discount);
    }
    return Object.freeze({
      subtotal: subtotal.toString(),
      discount: discount.toString(),
      total: subtotal.subtract(discount).toString(),
    });
  }

  get confirmedAt(): string | undefined {
    return this.confirmedAtValue;
  }

  get cancelledAt(): string | undefined {
    return this.cancelledAtValue;
  }

  get cancellationReason(): string | undefined {
    return this.cancellationReasonValue;
  }

  addItem(props: CreateSaleItemProps, occurredAt = new Date()): void {
    this.assertDraft();
    assertValidDate(occurredAt);
    const item = SaleItem.create(props);
    if (this.itemMap.has(item.itemId)) {
      throw new SalesDomainError('SALES.ITEM_ALREADY_EXISTS', 'Item ja pertence a venda.', {
        itemId: item.itemId,
      });
    }
    this.itemMap.set(item.itemId, item);
    this.recordDomainEvent('sales.sale.item-added', this.saleId, occurredAt, {
      ...item.toSnapshot(),
    });
  }

  changeItemQuantity(itemId: string, quantity: Quantity, occurredAt = new Date()): void {
    this.assertDraft();
    assertValidDate(occurredAt);
    const item = this.getItem(itemId);
    item.changeQuantity(quantity);
    this.recordDomainEvent('sales.sale.item-quantity-changed', this.saleId, occurredAt, {
      itemId: item.itemId,
      quantity: item.toSnapshot().quantity,
      totals: this.totals,
    });
  }

  setItemDiscount(itemId: string, discount: Money, occurredAt = new Date()): void {
    this.assertDraft();
    assertValidDate(occurredAt);
    const item = this.getItem(itemId);
    item.setDiscount(discount);
    this.recordDomainEvent('sales.sale.item-discount-changed', this.saleId, occurredAt, {
      itemId: item.itemId,
      discount: item.discount.toString(),
      totals: this.totals,
    });
  }

  removeItem(itemId: string, occurredAt = new Date()): void {
    this.assertDraft();
    assertValidDate(occurredAt);
    const normalizedItemId = normalizeUuid(itemId, 'itemId');
    if (!this.itemMap.delete(normalizedItemId)) {
      throw new SalesDomainError('SALES.ITEM_NOT_FOUND', 'Item nao encontrado na venda.', {
        itemId: normalizedItemId,
      });
    }
    this.recordDomainEvent('sales.sale.item-removed', this.saleId, occurredAt, {
      itemId: normalizedItemId,
      totals: this.totals,
    });
  }

  confirm(occurredAt = new Date()): void {
    this.assertDraft();
    assertValidDate(occurredAt);
    if (this.itemMap.size === 0) {
      throw new SalesDomainError('SALES.EMPTY_SALE', 'Venda sem itens nao pode ser confirmada.');
    }
    const total = Money.from(this.totals.total);
    if (total.isZero()) {
      throw new SalesDomainError(
        'SALES.ZERO_TOTAL',
        'Venda com total zero nao pode ser confirmada.',
      );
    }
    this.statusValue = SaleStatus.CONFIRMED;
    this.confirmedAtValue = occurredAt.toISOString();
    this.recordDomainEvent('sales.sale.confirmed', this.saleId, occurredAt, {
      itemCount: this.itemMap.size,
      totals: this.totals,
    });
  }

  cancel(reason: string, occurredAt = new Date()): void {
    if (this.statusValue !== SaleStatus.CONFIRMED) {
      throw new SalesDomainError(
        'SALES.INVALID_STATUS_TRANSITION',
        'Somente uma venda confirmada pode ser cancelada.',
        { currentStatus: this.statusValue, targetStatus: SaleStatus.CANCELLED },
      );
    }
    assertValidDate(occurredAt);
    const normalizedReason = reason.trim();
    if (normalizedReason.length < 5 || normalizedReason.length > 255) {
      throw new SalesDomainError(
        'SALES.INVALID_CANCELLATION_REASON',
        'Motivo do cancelamento deve possuir entre 5 e 255 caracteres.',
      );
    }
    this.statusValue = SaleStatus.CANCELLED;
    this.cancelledAtValue = occurredAt.toISOString();
    this.cancellationReasonValue = normalizedReason;
    this.recordDomainEvent('sales.sale.cancelled', this.saleId, occurredAt, {
      reason: normalizedReason,
    });
  }

  private getItem(itemId: string): SaleItem {
    const normalizedItemId = normalizeUuid(itemId, 'itemId');
    const item = this.itemMap.get(normalizedItemId);
    if (!item) {
      throw new SalesDomainError('SALES.ITEM_NOT_FOUND', 'Item nao encontrado na venda.', {
        itemId: normalizedItemId,
      });
    }
    return item;
  }

  private assertDraft(): void {
    if (this.statusValue !== SaleStatus.DRAFT) {
      throw new SalesDomainError(
        'SALES.SALE_NOT_EDITABLE',
        'Somente vendas em rascunho podem ter itens alterados.',
        { currentStatus: this.statusValue },
      );
    }
  }
}

function assertValidDate(value: Date): void {
  if (Number.isNaN(value.getTime())) {
    throw new SalesDomainError('SALES.INVALID_TIMESTAMP', 'Data da operacao e invalida.');
  }
}
