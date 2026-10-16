import { describe, expect, it } from 'vitest';

import { Sale, SaleStatus } from '../../src/modules/sales/domain/aggregates/sale';
import { Money } from '../../src/modules/sales/domain/value-objects/money';
import { Quantity } from '../../src/modules/sales/domain/value-objects/quantity';
import { UnitPrice } from '../../src/modules/sales/domain/value-objects/unit-price';

const ids = {
  sale: '00000000-0000-4000-8000-000000000001',
  tenant: '00000000-0000-4000-8000-000000000002',
  store: '00000000-0000-4000-8000-000000000003',
  terminal: '00000000-0000-4000-8000-000000000004',
  item: '00000000-0000-4000-8000-000000000005',
  product: '00000000-0000-4000-8000-000000000006',
};

const now = new Date('2026-10-14T12:00:00.000-03:00');

function openSale(): Sale {
  return Sale.open(
    {
      saleId: ids.sale,
      tenantId: ids.tenant,
      storeId: ids.store,
      terminalId: ids.terminal,
    },
    now,
  );
}

function addItem(sale: Sale): void {
  sale.addItem(
    {
      itemId: ids.item,
      productId: ids.product,
      sku: 'CAFE-001',
      description: 'Cafe torrado 500g',
      unit: 'un',
      quantity: Quantity.from('2'),
      unitPrice: UnitPrice.from('12.345'),
    },
    now,
  );
}

describe('Sale', () => {
  it('abre uma venda vinculada ao tenant, estabelecimento e terminal', () => {
    const sale = openSale();

    expect(sale.status).toBe(SaleStatus.DRAFT);
    expect(sale.items).toEqual([]);
    expect(sale.totals).toEqual({ subtotal: '0.00', discount: '0.00', total: '0.00' });
    expect(sale.pullDomainEvents().map((event) => event.eventName)).toEqual(['sales.sale.opened']);
  });

  it('adiciona item e calcula totais comerciais', () => {
    const sale = openSale();
    addItem(sale);

    expect(sale.items[0]).toMatchObject({
      sku: 'CAFE-001',
      unit: 'UN',
      quantity: '2',
      unitPrice: '12.345',
      grossTotal: '24.69',
      discount: '0.00',
      netTotal: '24.69',
    });
    expect(sale.totals).toEqual({ subtotal: '24.69', discount: '0.00', total: '24.69' });
  });

  it('aplica desconto por item sem permitir valor maior que o bruto', () => {
    const sale = openSale();
    addItem(sale);

    sale.setItemDiscount(ids.item, Money.from('4.69'), now);
    expect(sale.totals).toEqual({ subtotal: '24.69', discount: '4.69', total: '20.00' });

    expect(() => sale.setItemDiscount(ids.item, Money.from('24.70'), now)).toThrowError(
      expect.objectContaining({ code: 'SALES.INVALID_ITEM_DISCOUNT' }),
    );
  });

  it('impede reduzir quantidade quando o desconto ficaria maior que o item', () => {
    const sale = openSale();
    addItem(sale);
    sale.setItemDiscount(ids.item, Money.from('20.00'), now);

    expect(() => sale.changeItemQuantity(ids.item, Quantity.from('1'), now)).toThrowError(
      expect.objectContaining({ code: 'SALES.INVALID_ITEM_DISCOUNT' }),
    );
  });

  it('nao confirma venda vazia ou com total zero', () => {
    const emptySale = openSale();
    expect(() => emptySale.confirm(now)).toThrowError(
      expect.objectContaining({ code: 'SALES.EMPTY_SALE' }),
    );

    const zeroSale = openSale();
    addItem(zeroSale);
    zeroSale.setItemDiscount(ids.item, Money.from('24.69'), now);
    expect(() => zeroSale.confirm(now)).toThrowError(
      expect.objectContaining({ code: 'SALES.ZERO_TOTAL' }),
    );
  });

  it('confirma, congela alteracoes comerciais e registra o evento', () => {
    const sale = openSale();
    addItem(sale);
    sale.pullDomainEvents();

    sale.confirm(now);

    expect(sale.status).toBe(SaleStatus.CONFIRMED);
    expect(sale.confirmedAt).toBe('2026-10-14T15:00:00.000Z');
    expect(() => sale.removeItem(ids.item, now)).toThrowError(
      expect.objectContaining({ code: 'SALES.SALE_NOT_EDITABLE' }),
    );
    expect(sale.pullDomainEvents().map((event) => event.eventName)).toEqual([
      'sales.sale.confirmed',
    ]);
  });

  it('cancela somente venda confirmada e exige motivo auditavel', () => {
    const sale = openSale();
    expect(() => sale.cancel('Erro do operador', now)).toThrowError(
      expect.objectContaining({ code: 'SALES.INVALID_STATUS_TRANSITION' }),
    );

    addItem(sale);
    sale.confirm(now);
    expect(() => sale.cancel('x', now)).toThrowError(
      expect.objectContaining({ code: 'SALES.INVALID_CANCELLATION_REASON' }),
    );

    sale.cancel('Cliente desistiu da compra', now);
    expect(sale.status).toBe(SaleStatus.CANCELLED);
    expect(sale.cancellationReason).toBe('Cliente desistiu da compra');
  });

  it('rejeita item duplicado e item inexistente', () => {
    const sale = openSale();
    addItem(sale);
    expect(() => addItem(sale)).toThrowError(
      expect.objectContaining({ code: 'SALES.ITEM_ALREADY_EXISTS' }),
    );
    expect(() => sale.removeItem('00000000-0000-4000-8000-000000000099', now)).toThrowError(
      expect.objectContaining({ code: 'SALES.ITEM_NOT_FOUND' }),
    );
  });
});
