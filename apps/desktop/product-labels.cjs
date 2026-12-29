const fs = require('node:fs');
const path = require('node:path');
const bundledBarcode = process.resourcesPath
  ? path.join(process.resourcesPath, 'bwip-js-node.cjs') : '';
const bwipjs = bundledBarcode && fs.existsSync(bundledBarcode)
  ? require(bundledBarcode) : require('bwip-js');

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function labelSheetHtml(product, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 96)
    throw new Error('Informe de 1 a 96 etiquetas.');
  const barcode = String(product.barcode ?? '').trim();
  if (!barcode || barcode.length > 64 || /[^\x20-\x7E]/.test(barcode))
    throw new Error('Produto sem código de barras imprimível.');
  const svg = bwipjs.toSVG({ bcid: 'code128', text: barcode,
    scale: 2, height: 8, includetext: false, padding: 0 });
  const label = `<article><strong>${escapeHtml(product.name)}</strong>
    <b>R$ ${escapeHtml(product.price)}</b><div class="barcode">${svg}</div>
    <small>${escapeHtml(barcode)} · SKU ${escapeHtml(product.sku)}</small></article>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
    @page{size:A4;margin:8mm}*{box-sizing:border-box}body{margin:0;font:9px Arial,sans-serif;color:#111}
    main{display:grid;grid-template-columns:repeat(3,64mm);grid-auto-rows:32mm;gap:2mm}
    article{border:1px dashed #aaa;padding:2mm;overflow:hidden;break-inside:avoid;display:flex;
      flex-direction:column;align-items:center;text-align:center;justify-content:space-between}
    strong{font-size:10px;max-height:7mm;overflow:hidden}b{font-size:14px}
    .barcode{width:100%;height:9mm}.barcode svg{width:100%;height:100%}small{font-size:8px}
  </style></head><body><main>${label.repeat(quantity)}</main></body></html>`;
}

module.exports = { labelSheetHtml };
