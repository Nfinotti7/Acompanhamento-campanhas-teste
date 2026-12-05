// Mensagem de lead que chegou com a casa fechada (bot_open_hours, aiConfig.js) fica sem
// resposta automática. Quando a casa abre, este job passa a última mensagem de cada um pelos
// robôs/IA, como se tivesse acabado de chegar. Roda no agendador de 5 em 5 minutos.
// Só pega conversa em que ninguém da casa respondeu depois (a equipe que assumiu fica fora) e
// só uma vez por mensagem (marca em info_replies com topic 'backlog' antes de rodar).
import db from '../config/db.js';
import { loadReservationSettings } from './reservationStore.js';
import { isBotAllowedFor, isOpenNow } from './aiConfig.js';
import { runBotChain } from './whatsappIngest.js';

export const MAX_AGE_MS = 24 * 3600e3;

export async function runClosedBacklog(deps = {}) {
  const dbImpl = deps.db || db;
  const now = deps.now ? deps.now() : new Date();
  const run = deps.runBotChain || runBotChain;
  const loadSettings = deps.loadSettings || loadReservationSettings;
  const { rows: clients } = await dbImpl.query(`SELECT id, name FROM clients WHERE reservations_enabled = true`);
  let count = 0;
  for (const client of clients) {
    const settings = await loadSettings(dbImpl, client.id);
    if (Object.keys(settings.bot_open_hours || {}).length === 0 || !isOpenNow(settings, now)) continue;
    const { rows } = await dbImpl.query(
      `SELECT c.id, c.wa_id, c.profile_name, c.source, m.body, m.sent_at
         FROM whatsapp_contacts c
         JOIN LATERAL (SELECT body, sent_at FROM whatsapp_messages
                        WHERE contact_id = c.id AND direction = 'inbound'
                        ORDER BY sent_at DESC LIMIT 1) m ON true
        WHERE c.client_id = ? AND m.sent_at > ?
          AND NOT EXISTS (SELECT 1 FROM whatsapp_messages o
                           WHERE o.contact_id = c.id AND o.direction = 'outbound' AND o.sent_at > m.sent_at)
          AND NOT EXISTS (SELECT 1 FROM info_replies r
                           WHERE r.contact_id = c.id AND r.topic = 'backlog' AND r.sent_at > m.sent_at)`,
      [client.id, new Date(now.getTime() - MAX_AGE_MS)]
    );
    for (const row of rows) {
      if (!/^\d{8,15}$/.test(String(row.wa_id))) continue; // grupo/lista não é cliente na porta
      const arrivedAt = new Date(row.sent_at);
      if (isOpenNow(settings, arrivedAt)) continue; // chegou aberta: o robô já teve a vez dele
      if (!isBotAllowedFor(settings, row.wa_id, row.source, now)) continue; // orgânico etc.
      await dbImpl.query(`INSERT INTO info_replies (client_id, contact_id, topic) VALUES (?, ?, 'backlog')`, [client.id, row.id]);
      await run(dbImpl, deps.chainDeps || {}, {
        clientId: client.id, contactId: row.id, waId: row.wa_id, profileName: row.profile_name,
        body: row.body, fromAd: row.source === 'ad', isNewContact: false, restaurantName: client.name || ''
      });
      count += 1;
    }
  }
  return count;
}
