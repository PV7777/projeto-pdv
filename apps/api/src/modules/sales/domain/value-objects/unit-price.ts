import Decimal from 'decimal.js';

import { SalesDomainError } from '../errors/sales-domain.error';
import { Money } from './money';
import type { Quantity } from './quantity';

const UNIT_PRICE_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d{1,10})?$/;

export class UnitPrice {
  private constructor(private readonly amount: Decimal) {}

  static from(value: string): UnitPrice {
    if (typeof value !== 'string' || !UNIT_PRICE_PATTERN.test(value)) {
      throw new SalesDomainError(
        'SALES.INVALID_UNIT_PRICE',
        'Preco unitario deve ser uma string decimal nao negativa com no maximo dez casas.',
        { value },
      );
    }

    return new UnitPrice(new Decimal(value));
  }

  totalFor(quantity: Quantity): Money {
    return Money.fromDecimal(this.amount.mul(quantity.toDecimal()));
  }

  toString(): string {
    return this.amount.toFixed(this.amount.decimalPlaces());
  }
}
