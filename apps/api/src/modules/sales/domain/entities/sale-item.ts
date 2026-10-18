import { normalizeUuid } from '../../../../shared/domain/uuid';
import { SalesDomainError } from '../errors/sales-domain.error';
import { Money } from '../value-objects/money';
import { Quantity } from '../value-objects/quantity';
import { UnitPrice } from '../value-objects/unit-price';

export interface CreateSaleItemProps {
  itemId: string;
  productId: string;
  sku: string;
  description: string;
  unit: string;
  quantity: Quantity;
  unitPrice: UnitPrice;
  discount?: Money;
}

export interface SaleItemSnapshot {
  readonly itemId: string;
  readonly productId: string;
  readonly sku: string;
  readonly description: string;
  readonly unit: string;
  readonly quantity: string;
  readonly unitPrice: string;
  readonly grossTotal: string;
  readonly discount: string;
  readonly netTotal: string;
}

export class SaleItem {
  readonly itemId: string;
  readonly productId: string;
  readonly sku: string;
  readonly description: string;
  readonly unit: string;
  private quantityValue: Quantity;
  private readonly unitPriceValue: UnitPrice;
  private discountValue: Money;

  private constructor(props: CreateSaleItemProps) {
    this.itemId = normalizeUuid(props.itemId, 'itemId');
    this.productId = normalizeUuid(props.productId, 'productId');
    this.sku = requiredText(props.sku, 'sku', 60);
    this.description = requiredText(props.description, 'description', 120);
    this.unit = normalizedUnit(props.unit);
    this.quantityValue = props.quantity;
    this.unitPriceValue = props.unitPrice;
    this.discountValue = props.discount ?? Money.zero();
    this.assertDiscount(this.discountValue, this.grossTotal);
  }

  static create(props: CreateSaleItemProps): SaleItem {
    return new SaleItem(props);
  }

  get grossTotal(): Money {
    return this.unitPriceValue.totalFor(this.quantityValue);
  }

  get discount(): Money {
    return this.discountValue;
  }

  get netTotal(): Money {
    return this.grossTotal.subtract(this.discountValue);
  }

  changeQuantity(quantity: Quantity): void {
    const newGrossTotal = this.unitPriceValue.totalFor(quantity);
    this.assertDiscount(this.discountValue, newGrossTotal);
    this.quantityValue = quantity;
  }

  setDiscount(discount: Money): void {
    this.assertDiscount(discount, this.grossTotal);
    this.discountValue = discount;
  }

  toSnapshot(): SaleItemSnapshot {
    return Object.freeze({
      itemId: this.itemId,
      productId: this.productId,
      sku: this.sku,
      description: this.description,
      unit: this.unit,
      quantity: this.quantityValue.toString(),
      unitPrice: this.unitPriceValue.toString(),
      grossTotal: this.grossTotal.toString(),
      discount: this.discountValue.toString(),
      netTotal: this.netTotal.toString(),
    });
  }

  private assertDiscount(discount: Money, grossTotal: Money): void {
    if (discount.isNegative() || discount.isGreaterThan(grossTotal)) {
      throw new SalesDomainError(
        'SALES.INVALID_ITEM_DISCOUNT',
        'Desconto do item deve estar entre zero e o total bruto do item.',
        {
          itemId: this.itemId,
          discount: discount.toString(),
          grossTotal: grossTotal.toString(),
        },
      );
    }
  }
}

function requiredText(value: string, field: string, maxLength: number): string {
  const normalized = value.trim();
  if (normalized.length === 0 || normalized.length > maxLength) {
    throw new SalesDomainError(
      'SALES.INVALID_ITEM_TEXT',
      `${field} deve possuir entre 1 e ${maxLength} caracteres.`,
      { field },
    );
  }
  return normalized;
}

function normalizedUnit(value: string): string {
  const normalized = value.trim().toUpperCase();
  if (!/^[A-Z0-9]{1,6}$/.test(normalized)) {
    throw new SalesDomainError(
      'SALES.INVALID_COMMERCIAL_UNIT',
      'Unidade comercial deve possuir de 1 a 6 letras ou numeros.',
      { value },
    );
  }
  return normalized;
}
