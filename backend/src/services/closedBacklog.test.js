import test from 'node:test';
import assert from 'node:assert/strict';
import { runClosedBacklog } from './closedBacklog.js';

const OPEN = { 1: [{ from: '17:00', to: '23:30' }] }; // só segunda
const at = (iso) => () => new Date(iso);

function fake({ rows, settings }) {
  const inserts = [];
  return {
    inserts,
    db: {
      query: async (sql, params) => {
        if (/FROM clients/.test(sql)) return { rows: [{ id: 9, name: 'Malibu' }] };
        if (/INSERT INTO info_replies/.test(sql)) { inserts.push(params); return { rows: [] }; }
        return { rows };
      }
    },
    loadSettings: async () => settings
  };
}
const lead = (over = {}) => ({ id: 7, wa_id: '5562981479128', profile_name: 'Ana', source: 'ad', body: 'Oi', sent_at: '2026-12-07T14:00:00Z', ...over }); // 11h BRT segunda: fechada

test('abriu: responde lead de anúncio que escreveu com a casa fechada, uma vez', async () => {
  const f = fake({ rows: [lead()], settings: { bot_open_hours: OPEN, bot_only_ad_leads: true, ai: {} } });
  const ran = [];
  const n = await runClosedBacklog({ ...f, now: at('2026-12-07T20:30:00Z'), runBotChain: async (_d, _c, a) => ran.push(a) });
  assert.equal(n, 1);
  assert.equal(ran[0].contactId, 7);
  assert.equal(ran[0].body, 'Oi');
  assert.equal(f.inserts.length, 1);
});

test('casa ainda fechada: não faz nada', async () => {
  const f = fake({ rows: [lead()], settings: { bot_open_hours: OPEN, ai: {} } });
  const n = await runClosedBacklog({ ...f, now: at('2026-12-07T14:30:00Z'), runBotChain: async () => assert.fail('não devia rodar') });
  assert.equal(n, 0);
});

test('orgânico (com a chave de só anúncio) não é respondido na abertura', async () => {
  const f = fake({ rows: [lead({ source: 'organic' })], settings: { bot_open_hours: OPEN, bot_only_ad_leads: true, ai: {} } });
  const n = await runClosedBacklog({ ...f, now: at('2026-12-07T20:30:00Z'), runBotChain: async () => assert.fail('não devia rodar') });
  assert.equal(n, 0);
});

test('mensagem que chegou com a casa aberta não é reprocessada', async () => {
  const f = fake({ rows: [lead({ sent_at: '2026-12-07T20:10:00Z' })], settings: { bot_open_hours: OPEN, ai: {} } });
  const n = await runClosedBacklog({ ...f, now: at('2026-12-07T20:30:00Z'), runBotChain: async () => assert.fail('não devia rodar') });
  assert.equal(n, 0);
});

test('cliente sem bot_open_hours é ignorado; grupo também', async () => {
  const f1 = fake({ rows: [lead()], settings: { bot_open_hours: {}, ai: {} } });
  assert.equal(await runClosedBacklog({ ...f1, now: at('2026-12-07T20:30:00Z'), runBotChain: async () => assert.fail('x') }), 0);
  const f2 = fake({ rows: [lead({ wa_id: '1203630@g.us' })], settings: { bot_open_hours: OPEN, ai: {} } });
  assert.equal(await runClosedBacklog({ ...f2, now: at('2026-12-07T20:30:00Z'), runBotChain: async () => assert.fail('x') }), 0);
});
