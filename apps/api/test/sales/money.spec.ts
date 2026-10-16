import { describe, expect, it } from 'vitest';

import { Money } from '../../src/modules/sales/domain/value-objects/money';
import { Quantity } from '../../src/modules/sales/domain/value-objects/quantity';
import { UnitPrice } from '../../src/modules/sales/domain/value-objects/unit-price';

describe('objetos de valor comerciais', () => {
  it('calcula sem erro de ponto flutuante binario', () => {
    const total = UnitPrice.from('0.10').totalFor(Quantity.from('3'));
    expect(total.toString()).toBe('0.30');
  });

  it('arredonda o total comercial em duas casas usando half-up', () => {
    const total = UnitPrice.from('12.3456').totalFor(Quantity.from('1.2500'));
    expect(total.toString()).toBe('15.43');
  });

  it('rejeita dinheiro com mais de duas casas', () => {
    expect(() => Money.from('10.001')).toThrowError(
      expect.objectContaining({ code: 'SALES.INVALID_MONEY' }),
    );
  });

  it('rejeita quantidade zero e escalas maiores que quatro', () => {
    expect(() => Quantity.from('0')).toThrowError(
      expect.objectContaining({ code: 'SALES.INVALID_QUANTITY' }),
    );
    expect(() => Quantity.from('1.00001')).toThrowError(
      expect.objectContaining({ code: 'SALES.INVALID_QUANTITY' }),
    );
  });
});
