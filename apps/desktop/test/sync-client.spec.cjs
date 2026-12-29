const assert = require('node:assert/strict');
const test = require('node:test');
const { drainSyncOutbox } = require('../sync-client.cjs');

function fixture() {
  const events = [{ id: 'one', operationId: 'op-one', eventType: 'SALE_COMPLETED',
    payloadJson: '{"saleId":"sale-one"}' }];
  const failures = [];
  return { events, failures,
    listPendingSyncEvents: () => events,
    acknowledgeSyncEvent: (id, receipt) => {
      assert.equal(id, 'one'); assert.equal(receipt, 'receipt-one'); events.shift(); return true;
    },
    recordSyncFailure: (id, reason) => { failures.push({ id, reason }); events.shift(); },
    getSyncStatus: () => ({ pendingCount: events.length }),
  };
}

test('envia e confirma somente após recibo correspondente', async () => {
  const database = fixture();
  const result = await drainSyncOutbox(database, { endpoint: 'https://example.test/sync', token: 'secret',
    fetchImpl: async (_url, request) => {
      assert.equal(request.headers['Idempotency-Key'], 'op-one');
      assert.equal(JSON.parse(request.body).schemaVersion, 1);
      return { ok: true, json: async () => ({ operationId: 'op-one', receipt: 'receipt-one' }) };
    } });
  assert.equal(result.sent, 1);
  assert.equal(result.pendingCount, 0);
});

test('recibo inválido mantém evento para reenvio e interrompe o lote', async () => {
  const database = fixture();
  const result = await drainSyncOutbox(database, { endpoint: 'https://example.test/sync', token: 'secret',
    fetchImpl: async () => ({ ok: true, json: async () => ({ operationId: 'other', receipt: 'receipt-one' }) }) });
  assert.equal(result.sent, 0);
  assert.match(database.failures[0].reason, /Recibo/);
});

test('recusa transporte sem HTTPS remoto', async () => {
  await assert.rejects(drainSyncOutbox(fixture(), { endpoint: 'http://example.test/sync', token: 'secret' }), /HTTPS/);
});
