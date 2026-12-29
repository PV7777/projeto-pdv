const assert = require('node:assert/strict');
const test = require('node:test');
const { labelSheetHtml } = require('../product-labels.cjs');

test('gera etiquetas com código de barras sem injetar HTML do produto', () => {
  const html = labelSheetHtml({ name: '<script>alert(1)</script>',
    price: '12.90', sku: 'SKU-1', barcode: '7890000001234' }, 2);
  assert.equal((html.match(/<article>/g) ?? []).length, 2);
  assert.match(html, /<svg/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test('recusa quantidade e código de barras inválidos', () => {
  const product = { name: 'Produto', price: '1.00', sku: 'A', barcode: 'ABC' };
  assert.throws(() => labelSheetHtml(product, 0), /etiquetas/);
  assert.throws(() => labelSheetHtml({ ...product, barcode: 'ç' }, 1), /imprimível/);
});
