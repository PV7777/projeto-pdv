import Decimal from 'decimal.js';

import { SalesDomainError } from '../errors/sales-domain.error';

const QUANTITY_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d{1,4})?$/;

export class Quantity {
  private constructor(private readonly amount: Decimal) {}

  static from(value: string): Quantity {
    if (typeof value !== 'string' || !QUANTITY_PATTERN.test(value)) {
      throw new SalesDomainError(
        'SALES.INVALID_QUANTITY',
        'Quantidade deve ser uma string decimal positiva com no maximo quatro casas.',
        { value },
      );
    }

    const amount = new Decimal(value);
    if (amount.lessThanOrEqualTo(0)) {
      throw new SalesDomainError('SALES.INVALID_QUANTITY', 'Quantidade deve ser maior que zero.', {
        value,
      });
    }

    return new Quantity(amount);
  }

  toDecimal(): Decimal {
    return this.amount;
  }

  toString(): string {
    return this.amount.toFixed(this.amount.decimalPlaces());
  }
}
