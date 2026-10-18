import Decimal from 'decimal.js';

import { SalesDomainError } from '../errors/sales-domain.error';

const MONEY_PATTERN = /^-?(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

export class Money {
  private constructor(private readonly amount: Decimal) {}

  static zero(): Money {
    return new Money(new Decimal(0));
  }

  static from(value: string): Money {
    if (typeof value !== 'string' || !MONEY_PATTERN.test(value)) {
      throw new SalesDomainError(
        'SALES.INVALID_MONEY',
        'Valor monetario deve ser uma string decimal com no maximo duas casas.',
        { value },
      );
    }

    return new Money(new Decimal(value));
  }

  static fromDecimal(value: Decimal): Money {
    return new Money(value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP));
  }

  add(other: Money): Money {
    return Money.fromDecimal(this.amount.add(other.amount));
  }

  subtract(other: Money): Money {
    return Money.fromDecimal(this.amount.sub(other.amount));
  }

  isNegative(): boolean {
    return this.amount.isNegative() && !this.amount.isZero();
  }

  isZero(): boolean {
    return this.amount.isZero();
  }

  isGreaterThan(other: Money): boolean {
    return this.amount.greaterThan(other.amount);
  }

  equals(other: Money): boolean {
    return this.amount.equals(other.amount);
  }

  toString(): string {
    return this.amount.toFixed(2);
  }
}
