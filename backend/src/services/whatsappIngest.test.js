import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ingestWhatsAppEvent } from './whatsappIngest.js';

function makeFakeDb() {
  const calls = [];
  let nextId = 1;
  const db = {
    query: async (sql, params = []) => {
      calls.push({ sql, params });
      if (/RETURNING id/.test(sql)) {
        return { rows: [{ id: nextId++ }] };
      }
      return { rows: [] };
    }
  };
  return { db, calls };
}

const baseEvent = (overrides) => ({
  waId: '5511999998888',
  profileName: 'Maria Teste',
  waMessageId: 'wamid.ABC123',
  direction: 'inbound',
  body: 'Oi, quero reservar',
  sentAt: '2026-10-12T12:00:00.000Z',
  ctwaClid: null,
  adId: null,
  adHeadline: null,
  adBody: null,
  ...overrides
});

test('ingestWhatsAppEvent grava o contato e a mensagem pro client_id informado', async () => {
  const { db, calls } = makeFakeDb();

  const contactId = await ingestWhatsAppEvent(5, baseEvent(), { db });

  assert.equal(contactId, 1);
  const contactCall = calls.find((c) => /INSERT INTO whatsapp_contacts/.test(c.sql));
  assert.ok(contactCall);
  assert.equal(contactCall.params[0], 5); // client_id
  assert.equal(contactCall.params[1], '5511999998888'); // wa_id

  const messageCall = calls.find((c) => /INSERT INTO whatsapp_messages/.test(c.sql));
  assert.ok(messageCall);
  assert.deepEqual(messageCall.params, [5, 1, 'inbound', 'Oi, quero reservar', 'wamid.ABC123', '2026-10-12T12:00:00.000Z', null, null, null]);
});

test('ingestWhatsAppEvent baixa e guarda a midia quando a mensagem e nova', async () => {
  const { db, calls } = makeFakeDb();
  let downloads = 0;
  const event = baseEvent({
    body: '📷 Imagem',
    mediaType: 'image',
    media: { mimeType: 'image/jpeg', download: async () => { downloads++; return Buffer.from('fake-jpeg'); } }
  });

  await ingestWhatsAppEvent(5, event, { db, broadcast: () => {} });

  assert.equal(downloads, 1);
  const mediaInsert = calls.find((c) => /INSERT INTO whatsapp_media/.test(c.sql));
  assert.ok(mediaInsert);
  assert.equal(mediaInsert.params[2], 'image/jpeg');
  assert.ok(Buffer.isBuffer(mediaInsert.params[3]));
  const update = calls.find((c) => /UPDATE whatsapp_messages SET media_id/.test(c.sql));
  assert.ok(update);
});

test('ingestWhatsAppEvent nao baixa midia de mensagem repetida (webhook reenviado)', async () => {
  const calls = [];
  const db = {
    query: async (sql, params = []) => {
      calls.push({ sql, params });
      if (/INSERT INTO whatsapp_messages/.test(sql)) return { rows: [] }; // ON CONFLICT DO NOTHING
      if (/RETURNING id/.test(sql)) return { rows: [{ id: 1 }] };
      return { rows: [] };
    }
  };
  let downloads = 0;
  const event = baseEvent({ mediaType: 'image', media: { mimeType: 'image/jpeg', download: async () => { downloads++; return Buffer.from('x'); } } });

  await ingestWhatsAppEvent(5, event, { db, broadcast: () => {} });

  assert.equal(downloads, 0);
  assert.ok(!calls.some((c) => /INSERT INTO whatsapp_media/.test(c.sql)));
});

test('ingestWhatsAppEvent continua gravando a mensagem mesmo se o download da midia falhar', async () => {
  const { db, calls } = makeFakeDb();
  const event = baseEvent({ mediaType: 'audio', media: { mimeType: 'audio/ogg', download: async () => { throw new Error('expirou'); } } });

  const contactId = await ingestWhatsAppEvent(5, event, { db, broadcast: () => {} });

  assert.equal(contactId, 1);
  assert.ok(calls.some((c) => /INSERT INTO whatsapp_messages/.test(c.sql)));
  assert.ok(!calls.some((c) => /INSERT INTO whatsapp_media/.test(c.sql)));
});

test('ingestWhatsAppEvent nao guarda midia acima do limite de tamanho', async () => {
  const { db, calls } = makeFakeDb();
  const big = Buffer.alloc(16 * 1024 * 1024);
  const event = baseEvent({ mediaType: 'video', media: { mimeType: 'video/mp4', download: async () => big } });

  await ingestWhatsAppEvent(5, event, { db, broadcast: () => {} });

  assert.ok(!calls.some((c) => /INSERT INTO whatsapp_media/.test(c.sql)));
});

test('ingestWhatsAppEvent marca source como ad quando tem ctwa_clid', async () => {
  const { db, calls } = makeFakeDb();

  await ingestWhatsAppEvent(5, baseEvent({ ctwaClid: 'CLID_123', adId: 'AD_1' }), { db });

  const contactCall = calls.find((c) => /INSERT INTO whatsapp_contacts/.test(c.sql));
  assert.equal(contactCall.params[7], 'ad'); // source
});

test('ingestWhatsAppEvent guarda URL do anuncio, referral cru e metodo de rastreamento (primeiro toque)', async () => {
  const { db, calls } = makeFakeDb();
  const referral = { source_type: 'ad', source_id: 'AD_1', source_url: 'https://fb.me/x', ctwa_clid: 'CLID_1' };

  await ingestWhatsAppEvent(5, baseEvent({ ctwaClid: 'CLID_1', adId: 'AD_1', adSourceUrl: 'https://fb.me/x', referral }), { db, broadcast: () => {} });

  const contactCall = calls.find((c) => /INSERT INTO whatsapp_contacts/.test(c.sql));
  assert.equal(contactCall.params[9], 'https://fb.me/x');
  assert.deepEqual(JSON.parse(contactCall.params[10]), referral);
  assert.equal(contactCall.params[11], 'ctwa');
  assert.match(contactCall.sql, /ad_referral_json = COALESCE\(whatsapp_contacts\.ad_referral_json/);
});

test('ingestWhatsAppEvent sem anuncio nao grava referral nem metodo de rastreamento', async () => {
  const { db, calls } = makeFakeDb();

  await ingestWhatsAppEvent(5, baseEvent(), { db, broadcast: () => {} });

  const contactCall = calls.find((c) => /INSERT INTO whatsapp_contacts/.test(c.sql));
  assert.equal(contactCall.params[10], null);
  assert.equal(contactCall.params[11], null);
});

test('resposta enviada pelo proprio celular (outbound via Baileys) marca a conversa como lida', async () => {
  const { db, calls } = makeFakeDb();
  await ingestWhatsAppEvent(5, baseEvent({ direction: 'outbound' }), { db, broadcast: () => {} });
  assert.ok(calls.some((c) => /SET last_read_at = CURRENT_TIMESTAMP/.test(c.sql)));
});

test('mensagem recebida (inbound) nao marca a conversa como lida', async () => {
  const { db, calls } = makeFakeDb();
  await ingestWhatsAppEvent(5, baseEvent(), { db, broadcast: () => {} });
  assert.ok(!calls.some((c) => /last_read_at/.test(c.sql)));
});

test('ingestWhatsAppEvent marca source como organic quando nao tem ctwa_clid', async () => {
  const { db, calls } = makeFakeDb();

  await ingestWhatsAppEvent(5, baseEvent(), { db });

  const contactCall = calls.find((c) => /INSERT INTO whatsapp_contacts/.test(c.sql));
  assert.equal(contactCall.params[7], 'organic');
});

test('mensagem nova poe contato sem etapa no funil, sem mexer em quem ja tem etapa', async () => {
  const { db, calls } = makeFakeDb();

  await ingestWhatsAppEvent(5, baseEvent(), { db, broadcast: () => {} });

  const stageCall = calls.find((c) => /UPDATE whatsapp_contacts SET stage_id/.test(c.sql));
  assert.ok(stageCall);
  assert.match(stageCall.sql, /stage_id IS NULL/);
  const contactCall = calls.find((c) => /INSERT INTO whatsapp_contacts/.test(c.sql));
  assert.doesNotMatch(contactCall.sql, /stage/);
});

test('ingestWhatsAppEvent notifica via SSE quando a mensagem e gravada', async () => {
  const { db } = makeFakeDb();
  const broadcasts = [];
  const broadcast = (clientId, eventName, data) => broadcasts.push({ clientId, eventName, data });

  await ingestWhatsAppEvent(5, baseEvent(), { db, broadcast });

  assert.equal(broadcasts.length, 1);
  assert.equal(broadcasts[0].clientId, 5);
  assert.equal(broadcasts[0].eventName, 'message');
  assert.equal(broadcasts[0].data.contactId, 1);
  assert.equal(broadcasts[0].data.direction, 'inbound');
  assert.equal(broadcasts[0].data.body, 'Oi, quero reservar');
});

test('ingestWhatsAppEvent marca como anuncio quando so tem o id do anuncio (Baileys sem ctwa_clid)', async () => {
  const { db, calls } = makeFakeDb();
  await ingestWhatsAppEvent(5, baseEvent({ adId: 'AD_9' }), { db, broadcast: () => {} });
  const contactCall = calls.find((c) => /INSERT INTO whatsapp_contacts/.test(c.sql));
  assert.equal(contactCall.params[7], 'ad');
  assert.equal(contactCall.params[11], 'ctwa');
});

test('mensagem com codigo do Link Rastreavel liga o clique e define a origem (primeiro toque)', async () => {
  const calls = [];
  const db = {
    query: async (sql, params = []) => {
      calls.push({ sql, params });
      if (/UPDATE tracking_clicks/.test(sql)) return { rows: [{ id: 33, utm_source: 'google', fbclid: null, gclid: 'G1' }] };
      if (/RETURNING id/.test(sql)) return { rows: [{ id: 1 }] };
      return { rows: [] };
    }
  };
  await ingestWhatsAppEvent(5, baseEvent({ body: 'Olá! Quero reservar (cód. A7K2M)' }), { db, broadcast: () => {} });

  const clickCall = calls.find((c) => /UPDATE tracking_clicks/.test(c.sql));
  assert.deepEqual(clickCall.params, [1, 5, 'A7K2M']);
  const sourceCall = calls.find((c) => /tracking_method = 'link'/.test(c.sql));
  assert.deepEqual(sourceCall.params, ['google_ads', 33, 1]);
  assert.match(sourceCall.sql, /tracking_method IS NULL/);
  // origem resolvida antes de entrar no funil (o evento Lead já sai com ela)
  assert.ok(calls.indexOf(sourceCall) < calls.findIndex((c) => /SET stage_id/.test(c.sql)));
});

test('mensagem sem codigo nao consulta cliques', async () => {
  const { db, calls } = makeFakeDb();
  await ingestWhatsAppEvent(5, baseEvent(), { db, broadcast: () => {} });
  assert.ok(!calls.some((c) => /tracking_clicks/.test(c.sql)));
});

function flagsDb(flags) {
  const calls = [];
  let nextId = 1;
  return {
    calls,
    query: async (sql, params = []) => {
      calls.push({ sql, params });
      if (/FROM clients WHERE id/.test(sql)) return { rows: [flags] };
      if (/RETURNING id/.test(sql)) return { rows: [{ id: nextId++ }] };
      return { rows: [] };
    }
  };
}

const tick = () => new Promise((r) => setImmediate(r));

test('ingestWhatsAppEvent aciona o robô da fila só pra cliente com Na Mesa e mensagem nova', async () => {
  const db = flagsDb({ dashboard_enabled: false, waitlist_enabled: true });
  const seen = [];
  await ingestWhatsAppEvent(5, baseEvent({ body: 'FILA' }), { db, broadcast: () => {}, onInbound: async (args) => seen.push(args) });
  await tick();
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0], { clientId: 5, contactId: 1, waId: '5511999998888', profileName: 'Maria Teste', body: 'FILA' });
  // sem CRM: não entra no funil
  assert.ok(!db.calls.some((c) => /UPDATE whatsapp_contacts SET stage_id/.test(c.sql)));
});

test('ingestWhatsAppEvent não aciona o robô em mensagem repetida nem enviada por nós', async () => {
  const seen = [];
  const onInbound = async (args) => seen.push(args);
  const repeated = {
    query: async (sql) => {
      if (/FROM clients WHERE id/.test(sql)) return { rows: [{ dashboard_enabled: false, waitlist_enabled: true }] };
      if (/INSERT INTO whatsapp_messages/.test(sql)) return { rows: [] }; // ON CONFLICT DO NOTHING
      if (/RETURNING id/.test(sql)) return { rows: [{ id: 1 }] };
      return { rows: [] };
    }
  };
  await ingestWhatsAppEvent(5, baseEvent({ body: 'FILA' }), { db: repeated, broadcast: () => {}, onInbound });
  await ingestWhatsAppEvent(5, baseEvent({ body: 'FILA', direction: 'outbound', waMessageId: 'w2' }), { db: flagsDb({ waitlist_enabled: true }), broadcast: () => {}, onInbound });
  await tick();
  assert.equal(seen.length, 0);
});

test('ingestWhatsAppEvent sem Na Mesa não aciona o robô e continua no CRM', async () => {
  const db = flagsDb({ dashboard_enabled: true, waitlist_enabled: false });
  const seen = [];
  await ingestWhatsAppEvent(5, baseEvent({ body: 'FILA' }), { db, broadcast: () => {}, onInbound: async (a) => seen.push(a) });
  await tick();
  assert.equal(seen.length, 0);
  assert.ok(db.calls.some((c) => /UPDATE whatsapp_contacts SET stage_id/.test(c.sql)));
});

test('mensagem de grupo não aciona o robô da fila', async () => {
  const db = flagsDb({ dashboard_enabled: false, waitlist_enabled: true });
  const seen = [];
  await ingestWhatsAppEvent(5, baseEvent({ waId: '120363025246125486', body: 'fila?' }), { db, broadcast: () => {}, onInbound: async (a) => seen.push(a) });
  await tick();
  assert.equal(seen.length, 0);
});

test('mensagem do celular (outbound nova) pausa o robô de reserva', async () => {
  const db = flagsDb({ dashboard_enabled: true, reservations_enabled: true });
  const paused = [];
  await ingestWhatsAppEvent(9, baseEvent({ direction: 'outbound', waMessageId: 'w9' }), { db, broadcast: () => {}, pauseBot: async (_db, a) => paused.push(a) });
  assert.deepEqual(paused, [{ clientId: 9, contactId: 1 }]);
});

test('eco do Baileys de mensagem do robô (já gravada) não pausa', async () => {
  const paused = [];
  const echo = {
    query: async (sql) => {
      if (/FROM clients WHERE id/.test(sql)) return { rows: [{ dashboard_enabled: true, reservations_enabled: true }] };
      if (/INSERT INTO whatsapp_messages/.test(sql)) return { rows: [] };
      if (/RETURNING id/.test(sql)) return { rows: [{ id: 1 }] };
      return { rows: [] };
    }
  };
  await ingestWhatsAppEvent(9, baseEvent({ direction: 'outbound' }), { db: echo, broadcast: () => {}, pauseBot: async (_db, a) => paused.push(a) });
  assert.equal(paused.length, 0);
});

test('sem reservas ligadas, mensagem de saída não pausa nada', async () => {
  const db = flagsDb({ dashboard_enabled: true, reservations_enabled: false });
  const paused = [];
  await ingestWhatsAppEvent(9, baseEvent({ direction: 'outbound', waMessageId: 'w10' }), { db, broadcast: () => {}, pauseBot: async (_db, a) => paused.push(a) });
  assert.equal(paused.length, 0);
});

test('ingest aciona o robô de reserva com origem de anúncio, contato novo e nome do restaurante', async () => {
  const calls = [];
  let nextId = 1;
  const db = {
    query: async (sql) => {
      if (/FROM clients WHERE id/.test(sql)) return { rows: [{ dashboard_enabled: true, reservations_enabled: true, name: 'Malibu' }] };
      if (/INSERT INTO whatsapp_contacts/.test(sql)) return { rows: [{ id: 7, inserted: true }] };
      if (/RETURNING id/.test(sql)) return { rows: [{ id: nextId++ }] };
      calls.push(sql);
      return { rows: [] };
    }
  };
  const seen = [];
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero fazer uma reserva (cód. RESERVA)', adId: 'ad1' }), { db, broadcast: () => {}, onReservation: async (a) => seen.push(a) });
  await tick();
  assert.deepEqual(seen, [{ clientId: 9, contactId: 7, waId: '5511999998888', profileName: 'Maria Teste', body: 'Quero fazer uma reserva (cód. RESERVA)', fromAd: true, isNewContact: true, restaurantName: 'Malibu' }]);
});

test('ingest não aciona o robô de reserva sem a chave ligada nem em mensagem repetida', async () => {
  const seen = [];
  const onReservation = async (a) => seen.push(a);
  await ingestWhatsAppEvent(9, baseEvent({ body: 'RESERVA' }), { db: flagsDb({ dashboard_enabled: true, reservations_enabled: false }), broadcast: () => {}, onReservation });
  const repeated = {
    query: async (sql) => {
      if (/FROM clients WHERE id/.test(sql)) return { rows: [{ dashboard_enabled: true, reservations_enabled: true }] };
      if (/INSERT INTO whatsapp_messages/.test(sql)) return { rows: [] };
      if (/RETURNING id/.test(sql)) return { rows: [{ id: 1 }] };
      return { rows: [] };
    }
  };
  await ingestWhatsAppEvent(9, baseEvent({ body: 'RESERVA' }), { db: repeated, broadcast: () => {}, onReservation });
  await tick();
  assert.equal(seen.length, 0);
});

function autoReplyDb(lastInboundAt) {
  return {
    query: async (sql) => {
      if (/FROM clients WHERE id/.test(sql)) return { rows: [{ dashboard_enabled: true, reservations_enabled: true }] };
      if (/direction = 'inbound'\s+ORDER BY sent_at DESC/.test(sql)) return { rows: lastInboundAt ? [{ sent_at: lastInboundAt }] : [] };
      if (/RETURNING id/.test(sql)) return { rows: [{ id: 1 }] };
      return { rows: [] };
    }
  };
}

test('resposta automática do WhatsApp Business (segundos depois da mensagem do cliente) não pausa', async () => {
  const paused = [];
  await ingestWhatsAppEvent(9, baseEvent({ direction: 'outbound', waMessageId: 'auto1', sentAt: '2026-10-12T12:00:03.000Z' }),
    { db: autoReplyDb('2026-10-12T12:00:00.000Z'), broadcast: () => {}, pauseBot: async (_db, a) => paused.push(a) });
  assert.equal(paused.length, 0);
});

test('resposta do atendente depois de um tempo pausa', async () => {
  const paused = [];
  await ingestWhatsAppEvent(9, baseEvent({ direction: 'outbound', waMessageId: 'human1', sentAt: '2026-10-12T12:01:00.000Z' }),
    { db: autoReplyDb('2026-10-12T12:00:00.000Z'), broadcast: () => {}, pauseBot: async (_db, a) => paused.push(a) });
  assert.equal(paused.length, 1);
});

// Contato novo (inserted) num cliente com as chaves pedidas.
function makeAdsDb(flags) {
  const calls = [];
  const db = {
    query: async (sql, params = []) => {
      calls.push({ sql, params });
      if (/INSERT INTO whatsapp_contacts/.test(sql)) return { rows: [{ id: 7, inserted: true }] };
      if (/FROM clients WHERE id/.test(sql)) return { rows: [{ name: 'Malibu', dashboard_enabled: true, ...flags }] };
      if (/RETURNING id/.test(sql)) return { rows: [{ id: 1 }] };
      return { rows: [] };
    }
  };
  return { db, calls };
}
const presumeCall = (calls) => calls.find((c) => /^UPDATE whatsapp_contacts SET source = 'ad', tracking_method = 'ads_number'/.test(c.sql));

test('número só de anúncios: contato novo sem cartão vira Meta Ads presumido', async () => {
  const { db, calls } = makeAdsDb({ whatsapp_ads_only: true });
  await ingestWhatsAppEvent(9, baseEvent({ waId: '556291896553' }), { db, broadcast: () => {}, notifyInbound: () => {} });
  assert.ok(presumeCall(calls));
  assert.deepEqual(presumeCall(calls).params, [7]);
});

test('número só de anúncios: contato com cartão de anúncio não é presumido', async () => {
  const { db, calls } = makeAdsDb({ whatsapp_ads_only: true });
  await ingestWhatsAppEvent(9, baseEvent({ adId: 'AD_1', ctwaClid: 'clid' }), { db, broadcast: () => {}, notifyInbound: () => {} });
  assert.equal(presumeCall(calls), undefined);
});

test('sem a chave, contato novo sem cartão continua não rastreado', async () => {
  const { db, calls } = makeAdsDb({ whatsapp_ads_only: false });
  await ingestWhatsAppEvent(9, baseEvent(), { db, broadcast: () => {}, notifyInbound: () => {} });
  assert.equal(presumeCall(calls), undefined);
});

test('número só de anúncios: mensagem de saída e grupo não presumem', async () => {
  const out = makeAdsDb({ whatsapp_ads_only: true });
  await ingestWhatsAppEvent(9, baseEvent({ direction: 'outbound' }), { db: out.db, broadcast: () => {}, pauseBot: async () => {} });
  assert.equal(presumeCall(out.calls), undefined);
  const group = makeAdsDb({ whatsapp_ads_only: true });
  await ingestWhatsAppEvent(9, baseEvent({ waId: '120363000000000000' }), { db: group.db, broadcast: () => {} });
  assert.equal(presumeCall(group.calls), undefined);
});

test('cartão não reconhecido fica guardado no contato', async () => {
  const { db, calls } = makeAdsDb({});
  const card = { source_type: null, source_url: 'https://site.com', headline: 'Site' };
  await ingestWhatsAppEvent(9, baseEvent({ unmatchedAdReply: card }), { db, broadcast: () => {}, notifyInbound: () => {} });
  const insert = calls.find((c) => /INSERT INTO whatsapp_contacts/.test(c.sql));
  assert.deepEqual(JSON.parse(insert.params[12]), card);
});

test('respostas automáticas só rodam quando o robô de reserva não tratou a mensagem', async () => {
  for (const [reservationResult, expectInfo] of [['ignored', true], ['paused', false], ['asked_size', false]]) {
    const { db } = makeAdsDb({ reservations_enabled: true });
    const infoCalls = [];
    await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero ver o cardápio' }), {
      db, broadcast: () => {}, notifyInbound: () => {},
      onReservation: async () => reservationResult,
      onInfo: async (args) => { infoCalls.push(args); return 'answered'; }
    });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(infoCalls.length, expectInfo ? 1 : 0, reservationResult);
    if (expectInfo) assert.equal(infoCalls[0].body, 'Quero ver o cardápio');
  }
});

// --- Atendente com IA na cadeia de robôs ---
function aiChainDb(ai, source = 'ad', topConfig = {}) {
  return {
    query: async (sql) => {
      if (/SELECT source FROM whatsapp_contacts/.test(sql)) return { rows: [{ source }] };
      if (/FROM clients WHERE id/.test(sql)) return { rows: [{ name: 'Malibu', dashboard_enabled: true, reservations_enabled: true }] };
      if (/FROM reservation_settings/.test(sql)) return { rows: [{ config: { ...topConfig, ai } }] };
      if (/INSERT INTO whatsapp_contacts/.test(sql)) return { rows: [{ id: 7, inserted: false }] };
      if (/RETURNING id/.test(sql)) return { rows: [{ id: 1 }] };
      return { rows: [] };
    }
  };
}

function aiChain(ai, overrides = {}, source = 'ad', topConfig = {}) {
  const seen = { reservation: [], followup: [], loyalty: [], info: [], afterHours: [], ai: [] };
  const deps = {
    db: aiChainDb(ai, source, topConfig), broadcast: () => {}, notifyInbound: () => {},
    onReservation: async (a) => { seen.reservation.push(a); return 'ignored'; },
    onFollowup: async (a) => { seen.followup.push(a); return 'ignored'; },
    onLoyalty: async (a) => { seen.loyalty.push(a); return 'ignored'; },
    onInfo: async (a) => { seen.info.push(a); return 'answered'; },
    onAfterHours: async (a) => { seen.afterHours.push(a); return 'ignored'; },
    onAi: async (a) => { seen.ai.push(a); return 'queued'; },
    ...overrides
  };
  return { seen, deps };
}
const settle = () => new Promise((r) => setTimeout(r, 15));

test('IA desligada: a cadeia de robôs de hoje continua igual', async () => {
  const { seen, deps } = aiChain({ enabled: false });
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero ver o cardápio' }), deps);
  await settle();
  assert.equal(seen.reservation.length, 1);
  assert.equal(seen.info.length, 1);
  assert.equal(seen.ai.length, 0);
});

test('IA ligada sem lista de teste: a IA assume o lugar de reservas, respostas e fora do horário', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: [] });
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero reservar' }), deps);
  await settle();
  assert.equal(seen.ai.length, 1);
  assert.equal(typeof seen.ai[0].onFailure, 'function');
  assert.equal(seen.ai[0].body, 'Quero reservar');
  assert.equal(seen.reservation.length, 0);
  assert.equal(seen.info.length, 0);
  assert.equal(seen.afterHours.length, 0);
  assert.equal(seen.followup.length, 1);
  assert.equal(seen.loyalty.length, 1);
});

test('IA em modo de teste: número fora da lista segue com os robôs de hoje', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: ['62981479128'] });
  await ingestWhatsAppEvent(9, baseEvent({ waId: '5511999998888', body: 'Oi' }), deps);
  await settle();
  assert.equal(seen.ai.length, 0);
  assert.equal(seen.reservation.length, 1);
});

test('IA em modo de teste: número da lista fala com a IA', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: ['62981479128'] });
  await ingestWhatsAppEvent(9, baseEvent({ waId: '5562981479128', body: 'Oi' }), deps);
  await settle();
  assert.equal(seen.ai.length, 1);
  assert.equal(seen.reservation.length, 0);
});

test('resposta a lembrete/avaliação (followup) vem antes da IA', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: [] }, { onFollowup: async (a) => { seen.followup.push(a); return 'answered'; } });
  await ingestWhatsAppEvent(9, baseEvent({ body: 'SIM' }), deps);
  await settle();
  assert.equal(seen.followup.length, 1);
  assert.equal(seen.ai.length, 0);
});

test('se a IA falha, onFailure roda reservas, respostas automáticas e fora do horário', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: [] }, {
    onAi: async (a) => { seen.ai.push(a); await a.onFailure(a); return 'queued'; }
  });
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero ver o cardápio' }), deps);
  await settle();
  assert.equal(seen.ai.length, 1);
  assert.equal(seen.reservation.length, 1);
  assert.equal(seen.info.length, 1);
  assert.equal(seen.followup.length, 1); // não roda de novo
});

test('falha ao carregar a configuração da IA cai na cadeia de hoje', async () => {
  const { seen, deps } = aiChain({ enabled: true }, { loadSettings: async () => { throw new Error('banco fora'); } });
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Oi' }), deps);
  await settle();
  assert.equal(seen.ai.length, 0);
  assert.equal(seen.reservation.length, 1);
});

test('só anúncio (padrão): contato orgânico segue com os robôs de hoje', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: [] }, {}, 'organic');
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero reservar' }), deps);
  await settle();
  assert.equal(seen.ai.length, 0);
  assert.equal(seen.reservation.length, 1);
});

test('só anúncio (padrão): lead de anúncio fala com a IA', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: [] }, {}, 'ad');
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero reservar' }), deps);
  await settle();
  assert.equal(seen.ai.length, 1);
  assert.equal(seen.reservation.length, 0);
});

test('sem a regra de anúncio, contato orgânico também fala com a IA', async () => {
  const { seen, deps } = aiChain({ enabled: true, only_ad_leads: false, test_phones: [] }, {}, 'organic');
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero reservar' }), deps);
  await settle();
  assert.equal(seen.ai.length, 1);
});

test('só anúncio: erro ao ler a origem do contato cai nos robôs de hoje', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: [] });
  const original = deps.db.query;
  deps.db.query = async (sql, p) => {
    if (/SELECT source FROM whatsapp_contacts/.test(sql)) throw new Error('banco fora');
    return original(sql, p);
  };
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Oi' }), deps);
  await settle();
  assert.equal(seen.ai.length, 0);
  assert.equal(seen.reservation.length, 1);
});

// 26/11: o funil anda com a conversa.
async function funnelCalls(event, { db = makeFakeDb().db } = {}) {
  const calls = [];
  await ingestWhatsAppEvent(5, event, {
    db, broadcast: () => {}, pauseBot: async () => {},
    advanceOnReply: async (_db, a) => calls.push(['avanca', a]),
    reviveFromRemarketing: async (_db, a) => calls.push(['volta', a])
  });
  return calls;
}

test('mensagem recebida nova tira o contato do Remarketing', async () => {
  assert.deepEqual(await funnelCalls(baseEvent()), [['volta', { clientId: 5, contactId: 1 }]]);
});

test('resposta pelo celular da casa avisa o funil', async () => {
  assert.deepEqual(await funnelCalls(baseEvent({ direction: 'outbound' })), [['avanca', { clientId: 5, contactId: 1 }]]);
});

test('mensagem repetida (reenvio do WhatsApp) não mexe no funil', async () => {
  const db = {
    query: async (sql) => {
      if (/INSERT INTO whatsapp_messages/.test(sql)) return { rows: [] };
      if (/RETURNING id/.test(sql)) return { rows: [{ id: 1 }] };
      return { rows: [] };
    }
  };
  assert.deepEqual(await funnelCalls(baseEvent(), { db }), []);
});

test('erro no funil não derruba a gravação da mensagem', async () => {
  const { db } = makeFakeDb();
  const id = await ingestWhatsAppEvent(5, baseEvent(), {
    db, broadcast: () => {}, reviveFromRemarketing: async () => { throw new Error('banco caiu'); }
  });
  assert.equal(id, 1);
});

test('mensagem recebida nova passa pela marcação de evento; enviada pela casa não', async () => {
  const seen = [];
  const markEventLead = async (_db, args) => { seen.push(args); };
  const { db } = makeFakeDb();

  await ingestWhatsAppEvent(8, baseEvent({ body: 'evento da empresa' }), { db, markEventLead, notifyInbound: () => {} });
  await ingestWhatsAppEvent(8, baseEvent({ direction: 'outbound', waMessageId: 'wamid.OUT' }), { db, markEventLead });

  assert.equal(seen.length, 1);
  assert.equal(seen[0].clientId, 8);
  assert.equal(seen[0].body, 'evento da empresa');
  assert.equal(seen[0].at, '2026-10-12T12:00:00.000Z');
});

test('robôs só pra anúncio: contato orgânico não recebe resposta de nenhum robô', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: [] }, {}, 'organic', { bot_only_ad_leads: true });
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero reservar' }), deps);
  await settle();
  for (const key of Object.keys(seen)) assert.equal(seen[key].length, 0, key);
});

test('robôs só pra anúncio: IA desligada, orgânico também fica sem robô', async () => {
  const { seen, deps } = aiChain({ enabled: false }, {}, 'organic', { bot_only_ad_leads: true });
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero ver o cardápio' }), deps);
  await settle();
  assert.equal(seen.reservation.length, 0);
  assert.equal(seen.info.length, 0);
});

test('robôs só pra anúncio: lead de anúncio segue normal', async () => {
  const { seen, deps } = aiChain({ enabled: false }, {}, 'ad', { bot_only_ad_leads: true });
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero reservar' }), deps);
  await settle();
  assert.equal(seen.reservation.length, 1);
});

test('robôs só pra anúncio: número liberado (extra_phones) continua atendido mesmo orgânico', async () => {
  const { seen, deps } = aiChain({ enabled: true, extra_phones: ['5562981479128'] }, {}, 'organic', { bot_only_ad_leads: true });
  await ingestWhatsAppEvent(9, baseEvent({ waId: '5562981479128', body: 'Oi' }), deps);
  await settle();
  assert.equal(seen.ai.length, 1);
});

test('robôs só pra anúncio: erro ao ler a origem não derruba o atendimento (cai nos robôs)', async () => {
  const { seen, deps } = aiChain({ enabled: false }, {}, 'organic', { bot_only_ad_leads: true });
  const original = deps.db.query;
  deps.db.query = async (sql, p) => {
    if (/SELECT source FROM whatsapp_contacts/.test(sql)) throw new Error('banco fora');
    return original(sql, p);
  };
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Oi' }), deps);
  await settle();
  assert.equal(seen.reservation.length, 1);
});

const OPEN = { 1: [{ from: '17:00', to: '23:30' }] }; // só segunda
const mondayAt = (hhmmBrt) => () => new Date(`2026-12-07T${hhmmBrt}:00-03:00`); // 07/12/2026 é segunda

test('casa fechada: nem robô nem IA respondem', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: [] }, { now: mondayAt('10:00') }, 'ad', { bot_open_hours: OPEN });
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero reservar' }), deps);
  await settle();
  for (const key of Object.keys(seen)) assert.equal(seen[key].length, 0, key);
});

test('casa aberta: a IA responde', async () => {
  const { seen, deps } = aiChain({ enabled: true, test_phones: [] }, { now: mondayAt('18:00') }, 'ad', { bot_open_hours: OPEN });
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Quero reservar' }), deps);
  await settle();
  assert.equal(seen.ai.length, 1);
});

test('casa fechada: número liberado (extra_phones) ainda é atendido', async () => {
  const { seen, deps } = aiChain({ enabled: true, extra_phones: ['5562981479128'] }, { now: mondayAt('10:00') }, 'organic', { bot_open_hours: OPEN });
  await ingestWhatsAppEvent(9, baseEvent({ waId: '5562981479128', body: 'Oi' }), deps);
  await settle();
  assert.equal(seen.ai.length, 1);
});

test('sem bot_open_hours: responde a qualquer hora', async () => {
  const { seen, deps } = aiChain({ enabled: false }, { now: mondayAt('04:00') }, 'ad');
  await ingestWhatsAppEvent(9, baseEvent({ body: 'Oi' }), deps);
  await settle();
  assert.equal(seen.reservation.length, 1);
});

test('ingestWhatsAppEvent marca a linha 2 no contato e na mensagem', async () => {
  const { db, calls } = makeFakeDb();
  await ingestWhatsAppEvent(9, baseEvent({ line: 2, waMessageId: 'wamid.L2' }), { db });
  const contactCall = calls.find((c) => /INSERT INTO whatsapp_contacts/.test(c.sql));
  assert.equal(contactCall.params.at(-1), 2);
  const messageCall = calls.find((c) => /INSERT INTO whatsapp_messages/.test(c.sql));
  assert.equal(messageCall.params.at(-1), 2);
});
