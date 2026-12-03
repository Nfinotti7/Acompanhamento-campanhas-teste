import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pushToApp, buildInboundPayload, buildJoinedPayload } from './pushNotify.js';

test('aviso de mensagem nova: nome do contato, texto e o total de não lidas pra bolinha', () => {
  const payload = buildInboundPayload({ contactId: 7, profileName: 'Maria', waId: '5511999998888', body: 'Tem mesa?', unread: 3 });
  assert.deepEqual(payload, { title: 'Maria', body: 'Tem mesa?', tag: 'msg-7', badge: 3 });
  assert.equal(buildInboundPayload({ contactId: 7, waId: '5511999998888', body: 'oi', unread: 1 }).title, '+5511999998888');
});

test('aviso de entrada na fila: quem entrou e quantos grupos esperam (número da bolinha)', () => {
  assert.deepEqual(buildJoinedPayload({ name: 'João', partySize: 4, waitingCount: 3 }), {
    title: 'Entrou na fila', body: 'João, 4 pessoas. 3 grupos esperando.', tag: 'fila', badge: 3
  });
  assert.equal(buildJoinedPayload({ name: 'Ana', partySize: 1, waitingCount: 1 }).body, 'Ana, 1 pessoa. 1 grupo esperando.');
});

test('pushToApp manda pra todos os aparelhos do restaurante e apaga inscrição que não existe mais', async () => {
  const queries = [];
  const db = {
    query: async (sql, params) => {
      queries.push({ sql, params });
      if (sql.includes('SELECT id, endpoint')) {
        return { rows: [
          { id: 1, endpoint: 'https://push/a', keys: { p256dh: 'x', auth: 'y' } },
          { id: 2, endpoint: 'https://push/b', keys: {} }
        ] };
      }
      return { rows: [] };
    }
  };
  const sent = [];
  const send = async (sub, body) => {
    sent.push({ endpoint: sub.endpoint, body: JSON.parse(body) });
    if (sub.endpoint === 'https://push/b') { const e = new Error('gone'); e.statusCode = 410; throw e; }
  };

  const delivered = await pushToApp(9, 'caixa', { title: 'Maria', badge: 2 }, { db, send });

  assert.equal(delivered, 1);
  assert.deepEqual(sent[0].body, { url: '/balcao', title: 'Maria', badge: 2 });
  const deleted = queries.find((q) => q.sql.startsWith('DELETE'));
  assert.deepEqual(deleted.params, [2]);
});

function failingDb(rows) {
  const queries = [];
  return {
    queries,
    query: async (sql, params) => {
      queries.push({ sql, params });
      if (sql.includes('SELECT id, endpoint')) return { rows };
      if (sql.includes('RETURNING fail_count')) return { rows: [{ fail_count: failingDb.nextCount }] };
      return { rows: [] };
    }
  };
}

test('inscrição que falha com 401/403 repetidas vezes (chave não confere) é apagada', async () => {
  const db = failingDb([{ id: 5, endpoint: 'https://push/x', keys: {} }]);
  const send = async () => { const e = new Error('unauthorized'); e.statusCode = 403; throw e; };

  failingDb.nextCount = 2; // ainda abaixo do limite: só conta
  await pushToApp(9, 'caixa', { title: 'a' }, { db, send });
  assert.equal(db.queries.some((q) => q.sql.startsWith('DELETE')), false);

  failingDb.nextCount = 3; // chegou no limite: apaga
  await pushToApp(9, 'caixa', { title: 'a' }, { db, send });
  const deleted = db.queries.find((q) => q.sql.startsWith('DELETE'));
  assert.deepEqual(deleted.params, [5]);
});

test('401 também conta, e um envio que dá certo zera a contagem', async () => {
  const db = failingDb([{ id: 6, endpoint: 'https://push/y', keys: {}, fail_count: 1 }]);
  const e401 = async () => { const e = new Error('x'); e.statusCode = 401; throw e; };
  failingDb.nextCount = 1;
  await pushToApp(9, 'caixa', {}, { db, send: e401 });
  assert.ok(db.queries.some((q) => q.sql.includes('fail_count = fail_count + 1')));

  db.queries.length = 0;
  await pushToApp(9, 'caixa', {}, { db, send: async () => {} });
  const reset = db.queries.find((q) => q.sql.includes('fail_count = 0'));
  assert.deepEqual(reset.params, [6]);
});

test('erro de rede/5xx não conta como inscrição inválida', async () => {
  const db = failingDb([{ id: 7, endpoint: 'https://push/z', keys: {} }]);
  const send = async () => { const e = new Error('boom'); e.statusCode = 503; throw e; };
  await pushToApp(9, 'caixa', {}, { db, send });
  assert.equal(db.queries.some((q) => q.sql.includes('fail_count = fail_count + 1')), false);
  assert.equal(db.queries.some((q) => q.sql.startsWith('DELETE')), false);
});
