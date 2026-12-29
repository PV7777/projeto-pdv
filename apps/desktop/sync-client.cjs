const { createHash } = require('node:crypto');

// Processa um evento por vez: o recibo só é persistido após a confirmação remota.
async function drainSyncOutbox(database, { endpoint, token, fetchImpl = fetch, limit = 100 }) {
  const parsed = new URL(endpoint);
  if (parsed.protocol !== 'https:' &&
      !(parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname)))
    throw new Error('A sincronização exige HTTPS fora do computador local.');
  if (!String(token ?? '').trim()) throw new Error('Token de sincronização ausente.');
  let sent = 0;
  for (let index = 0; index < Math.min(500, Math.max(1, limit)); index += 1) {
    const event = database.listPendingSyncEvents(1)[0];
    if (!event) break;
    try {
      const payload = JSON.parse(event.payloadJson);
      const body = JSON.stringify({ schemaVersion: 1, operationId: event.operationId,
        eventType: event.eventType, payload });
      const response = await fetchImpl(parsed.href, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`,
          'Idempotency-Key': event.operationId,
          'X-Content-SHA256': createHash('sha256').update(body).digest('hex') },
        body,
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error(`Servidor de sincronização respondeu HTTP ${response.status}.`);
      const result = await response.json();
      if (result.operationId !== event.operationId ||
          typeof result.receipt !== 'string' || !result.receipt.trim())
        throw new Error('Recibo de sincronização inválido.');
      if (!database.acknowledgeSyncEvent(event.id, result.receipt))
        throw new Error('O evento não pôde ser confirmado localmente.');
      sent += 1;
    } catch (error) {
      database.recordSyncFailure(event.id, error instanceof Error ? error.message : String(error));
      break;
    }
  }
  return { sent, ...database.getSyncStatus() };
}

module.exports = { drainSyncOutbox };
