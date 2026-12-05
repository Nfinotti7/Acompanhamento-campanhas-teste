// Gravação das reservas e da configuração de mesas/horários. A checagem de vaga e o
// INSERT rodam na mesma transação, com trava por cliente: duas pessoas confirmando a
// última mesa ao mesmo tempo não levam as duas.
import { broadcast } from './sseHub.js';
import { moveToAutoStage } from './crmStages.js';
import { DEFAULT_RESERVATION_SETTINGS, pickTableSize, tablesForDay, dayOf } from './reservationSlots.js';
import { DEFAULT_INFO_SETTINGS } from './infoText.js';
import { DEFAULT_AI_SETTINGS, validateAiSettings } from './aiConfig.js';
import { fireSaleEvent, inBackground } from './conversionEvents.js';
import { DEFAULT_FOLLOWUP_SETTINGS, FOLLOWUP_MESSAGE_KEYS } from './followupText.js';

// Chave do pg_advisory_xact_lock: LOCK_BASE + client_id (longe de qualquer outra trava).
export const LOCK_BASE = 900000;

// Configuração inválida (mensagem pronta pra mostrar na tela).
export class ReservationSettingsError extends Error {}

// Chamado quando uma mesa é liberada (cancelamento ou mudança): a lista de espera de vaga
// (vacancyWaitlist.js) oferece ao primeiro da fila. Ligado em server.js; vazio em teste.
let releaseHook = null;
export function setReleaseHook(fn) {
  releaseHook = fn;
}

// Chamado quando a reserva vira "Chegou" (fidelidade soma o ponto). Ligado em server.js.
let arrivedHook = null;
export function setArrivedHook(fn) {
  arrivedHook = fn;
}

export class SlotTakenError extends Error {
  constructor() {
    super('Esse horário não tem mais mesa livre.');
  }
}


function resolveDeps(deps) {
  return {
    broadcast: deps.broadcast || broadcast,
    moveToAutoStage: deps.moveToAutoStage || moveToAutoStage
  };
}

export async function loadReservationSettings(dbImpl, clientId) {
  const { rows } = await dbImpl.query(`SELECT config FROM reservation_settings WHERE client_id = ?`, [clientId]);
  const config = rows[0]?.config || {};
  return {
    ...DEFAULT_RESERVATION_SETTINGS,
    ...config,
    hours: { ...DEFAULT_RESERVATION_SETTINGS.hours, ...(config.hours || {}) },
    // Respostas automáticas do Balcão (infoBot.js) moram aqui, junto dos textos do robô.
    info: { ...DEFAULT_INFO_SETTINGS, ...(config.info || {}) },
    // Lembrete, avaliação pós-visita e relatório do dono (followupBot.js, ownerReport.js).
    followup: { ...DEFAULT_FOLLOWUP_SETTINGS, ...(config.followup || {}) },
    // Atendente com IA (aiConcierge.js).
    ai: { ...DEFAULT_AI_SETTINGS, ...(config.ai || {}) }
  };
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function validTables(tables) {
  return Array.isArray(tables) && tables.every((t) =>
    Number.isInteger(t.seats) && t.seats >= 1 && t.seats <= 30 && Number.isInteger(t.count) && t.count >= 0 && t.count <= 50);
}

function validateSettings(s) {
  if (!validTables(s.tables)) throw new ReservationSettingsError('Mesa inválida: use de 1 a 30 lugares e até 50 mesas por tamanho.');
  for (const shifts of Object.values(s.hours)) {
    for (const shift of shifts || []) {
      if (!HHMM.test(shift.start) || !HHMM.test(shift.lastBooking) || shift.start > shift.lastBooking) {
        throw new ReservationSettingsError('Horário inválido: o último horário de reserva precisa ser depois do início.');
      }
    }
  }
  for (const e of s.exceptions) {
    if (!DAY.test(e.date || '')) throw new ReservationSettingsError('Exceção sem data válida.');
    if (e.tables && !validTables(e.tables)) throw new ReservationSettingsError('Mesa inválida na exceção de ' + e.date + '.');
  }
  const ints = ['duration_minutes', 'slot_minutes', 'hold_minutes', 'min_advance_minutes', 'max_advance_days'];
  for (const key of ints) {
    if (!Number.isInteger(s[key]) || s[key] < 0) throw new ReservationSettingsError(`Valor inválido em ${key}.`);
  }
  if (s.slot_minutes < 5 || s.duration_minutes < 15) throw new ReservationSettingsError('Duração ou intervalo muito curtos.');
  if (s.max_party !== null && (!Number.isInteger(s.max_party) || s.max_party < 1)) throw new ReservationSettingsError('Limite de grupo inválido.');
  if (typeof s.info.enabled !== 'boolean') throw new ReservationSettingsError('Respostas automáticas: valor inválido.');
  validateFaq(s.info.faq);
  for (const key of Object.keys(DEFAULT_INFO_SETTINGS).filter((k) => k !== 'enabled' && k !== 'faq')) {
    if (typeof s.info[key] !== 'string' || s.info[key].length > 2000) {
      throw new ReservationSettingsError('Respostas automáticas: cada texto pode ter até 2000 caracteres.');
    }
  }
  validateBotHours(s);
  validateFollowup(s.followup);
  const aiError = validateAiSettings(s.ai);
  if (aiError) throw new ReservationSettingsError(aiError);
}

// Perguntas frequentes do restaurante (infoBot.js): palavras-chave + resposta.
function validateFaq(faq) {
  if (!Array.isArray(faq) || faq.length > 20) throw new ReservationSettingsError('Perguntas frequentes: no máximo 20.');
  for (const item of faq) {
    if (typeof item?.keywords !== 'string' || typeof item?.answer !== 'string'
        || item.keywords.length > 200 || item.answer.length > 1500) {
      throw new ReservationSettingsError('Perguntas frequentes: palavras-chave até 200 e resposta até 1500 caracteres.');
    }
  }
}

// Robôs e IA só com a casa aberta / só anúncio (aiConfig.js: isOpenNow, isBotAllowedFor).
function validateBotHours(s) {
  if (typeof s.bot_only_ad_leads !== 'boolean') throw new ReservationSettingsError('Robôs: valor inválido em "só anúncio".');
  const hours = s.bot_open_hours;
  if (!hours || typeof hours !== 'object' || Array.isArray(hours)) throw new ReservationSettingsError('Horário dos robôs inválido.');
  for (const [day, windows] of Object.entries(hours)) {
    if (!/^[0-6]$/.test(day) || !Array.isArray(windows) || windows.length > 6) throw new ReservationSettingsError('Horário dos robôs inválido.');
    for (const w of windows) {
      if (!HHMM.test(w?.from || '') || !HHMM.test(w?.to || '') || w.from >= w.to) {
        throw new ReservationSettingsError('Horário dos robôs: a casa precisa abrir antes de fechar (ex.: 17:00 até 23:30).');
      }
    }
  }
}

function validateFollowup(f) {
  for (const key of ['reminder_enabled', 'review_enabled', 'report_enabled', 'vacancy_enabled', 'alerts_enabled', 'after_hours_enabled', 'loyalty_enabled']) {
    if (typeof f[key] !== 'boolean') throw new ReservationSettingsError('Lembrete e avaliação: valor inválido.');
  }
  if (!Number.isInteger(f.reminder_hours_before) || f.reminder_hours_before < 1 || f.reminder_hours_before > 24) {
    throw new ReservationSettingsError('O lembrete pode sair de 1 a 24 horas antes da reserva.');
  }
  if (typeof f.google_review_url !== 'string' || f.google_review_url.length > 500
      || (f.google_review_url && !/^https?:\/\//i.test(f.google_review_url.trim()))) {
    throw new ReservationSettingsError('O link de avaliação do Google precisa começar com http:// ou https://.');
  }
  for (const key of ['owner_phones', 'alert_phones']) {
    if (typeof f[key] !== 'string' || f[key].length > 300) {
      throw new ReservationSettingsError('Telefones: use até 300 caracteres.');
    }
  }
  for (const key of ['after_hours_from', 'after_hours_to']) {
    if (!HHMM.test(f[key] || '')) throw new ReservationSettingsError('Fora do horário: use horas no formato 23:00.');
  }
  if (!Number.isInteger(f.loyalty_goal) || f.loyalty_goal < 2 || f.loyalty_goal > 100) {
    throw new ReservationSettingsError('Clube de fidelidade: a meta vai de 2 a 100 pontos.');
  }
  if (typeof f.loyalty_reward !== 'string' || !f.loyalty_reward.trim() || f.loyalty_reward.length > 150) {
    throw new ReservationSettingsError('Clube de fidelidade: descreva o prêmio (até 150 caracteres).');
  }
  for (const [key, value] of Object.entries(f.messages || {})) {
    if (!FOLLOWUP_MESSAGE_KEYS.includes(key) || typeof value !== 'string' || value.length > 1500) {
      throw new ReservationSettingsError('Mensagem de lembrete/avaliação inválida (até 1500 caracteres).');
    }
  }
}

export async function saveReservationSettings(dbImpl, clientId, patch) {
  const current = await loadReservationSettings(dbImpl, clientId);
  const next = {
    ...current, ...patch,
    hours: { ...current.hours, ...(patch.hours || {}) },
    info: { ...current.info, ...(patch.info || {}) },
    followup: { ...current.followup, ...(patch.followup || {}) },
    ai: { ...current.ai, ...(patch.ai || {}) }
  };
  validateSettings(next);
  await dbImpl.query(
    `INSERT INTO reservation_settings (client_id, config, updated_at) VALUES (?, ?::jsonb, now())
     ON CONFLICT (client_id) DO UPDATE SET config = excluded.config, updated_at = now()`,
    [clientId, JSON.stringify(next)]
  );
  return next;
}

async function overlapping(q, { clientId, startsAt, endsAt, exceptId = null }) {
  const { rows } = await q.query(
    `SELECT id, table_seats, starts_at, ends_at FROM reservations
     WHERE client_id = ? AND status IN ('confirmed', 'arrived') AND starts_at < ? AND ends_at > ?
       AND (?::int IS NULL OR id <> ?::int)`,
    [clientId, endsAt, startsAt, exceptId, exceptId]
  );
  return rows;
}

// Mesa pro horário; com force (reserva manual acima do limite), a menor que comporta.
async function chooseSeats(q, { clientId, partySize, startsAt, force, exceptId }) {
  const settings = await loadReservationSettings(q, clientId);
  const endsAt = new Date(startsAt.getTime() + settings.duration_minutes * 60e3);
  const tables = tablesForDay(settings, dayOf(startsAt));
  const reservations = await overlapping(q, { clientId, startsAt, endsAt, exceptId });
  const seats = pickTableSize({ tables, reservations, startsAt, durationMinutes: settings.duration_minutes, partySize });
  if (seats !== null) return { seats, endsAt, overLimit: false };
  if (!force) throw new SlotTakenError();
  const fits = tables.map((t) => t.seats).filter((s) => s >= partySize).sort((a, b) => a - b);
  return { seats: fits[0] ?? partySize, endsAt, overLimit: true };
}

function lock(q, clientId) {
  return q.query(`SELECT pg_advisory_xact_lock(?)`, [LOCK_BASE + Number(clientId)]);
}

// appointment_at do contato = próxima reserva confirmada (a Agenda e o Funil leem dali).
export async function syncContactAppointment(dbImpl, contactId) {
  await dbImpl.query(
    `UPDATE whatsapp_contacts SET appointment_at = (
       SELECT MIN(starts_at) FROM reservations
       WHERE contact_id = ? AND status = 'confirmed' AND starts_at > now() - interval '2 hours'
     ) WHERE id = ?`,
    [contactId, contactId]
  );
}

export async function createReservation(dbImpl, { clientId, contactId = null, name, phone, partySize, startsAt, source, force = false }, deps = {}) {
  const d = resolveDeps(deps);
  const reservation = await dbImpl.withTransaction(async (q) => {
    await lock(q, clientId);
    const { seats, endsAt, overLimit } = await chooseSeats(q, { clientId, partySize, startsAt, force });
    const { rows } = await q.query(
      `INSERT INTO reservations (client_id, contact_id, name, phone, party_size, table_seats, starts_at, ends_at, source, over_limit, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed') RETURNING *`,
      [clientId, contactId, name || null, phone || null, partySize, seats, startsAt, endsAt, source, overLimit]
    );
    return rows[0];
  });
  // A reserva já está gravada: erro na agenda/funil daqui pra frente só vai pro log.
  // Se subisse, o robô não confirmaria e um novo "SIM" gravaria a reserva de novo.
  if (contactId) {
    try {
      await syncContactAppointment(dbImpl, contactId);
      await d.moveToAutoStage(dbImpl, { clientId, contactId, event: 'agendado' });
    } catch (error) {
      console.error(`Reservas: reserva ${reservation.id} gravada, mas falhou agenda/funil:`, error.message);
    }
  }
  d.broadcast(clientId, 'reservation', { id: reservation.id, contactId });
  return reservation;
}

export async function updateReservation(dbImpl, { clientId, id, partySize, startsAt, name, force = false }, deps = {}) {
  const d = resolveDeps(deps);
  const reservation = await dbImpl.withTransaction(async (q) => {
    await lock(q, clientId);
    const { rows } = await q.query(`SELECT * FROM reservations WHERE id = ? AND client_id = ?`, [id, clientId]);
    const current = rows[0];
    if (!current) return null;
    const size = partySize ?? current.party_size;
    const start = startsAt ?? new Date(current.starts_at);
    const { seats, endsAt, overLimit } = await chooseSeats(q, { clientId, partySize: size, startsAt: start, force, exceptId: id });
    const { rows: updated } = await q.query(
      `UPDATE reservations SET party_size = ?, table_seats = ?, starts_at = ?, ends_at = ?, name = ?, over_limit = ?, updated_at = now()
       WHERE id = ? RETURNING *`,
      [size, seats, start, endsAt, name ?? current.name, overLimit, id]
    );
    return updated[0];
  });
  if (!reservation) return null;
  if (reservation.contact_id) await syncContactAppointment(dbImpl, reservation.contact_id);
  d.broadcast(clientId, 'reservation', { id, contactId: reservation.contact_id });
  notifyRelease(clientId); // o horário antigo ficou livre
  return reservation;
}

// De onde cada status pode vir. Chegou/não veio podem ser desfeitos (volta a confirmed).
const FROM = {
  cancelled: ['confirmed'],
  arrived: ['confirmed', 'no_show'],
  no_show: ['confirmed', 'arrived'],
  confirmed: ['arrived', 'no_show']
};

export async function setReservationStatus(dbImpl, { clientId, id, status, cancelledBy = null }, deps = {}) {
  const d = resolveDeps(deps);
  const from = FROM[status];
  if (!from) throw new Error(`Status inválido: ${status}`);
  const { rows } = await dbImpl.query(
    `UPDATE reservations SET status = ?, cancelled_by = ?, updated_at = now()
     WHERE id = ? AND client_id = ? AND status = ANY(?) RETURNING *`,
    [status, status === 'cancelled' ? cancelledBy : null, id, clientId, from]
  );
  const reservation = rows[0];
  if (!reservation) return null;
  if (reservation.contact_id) await syncContactAppointment(dbImpl, reservation.contact_id);
  d.broadcast(clientId, 'reservation', { id, contactId: reservation.contact_id });
  if (status === 'cancelled') notifyRelease(clientId);
  if (status === 'arrived' && arrivedHook) {
    Promise.resolve().then(() => arrivedHook(reservation))
      .catch((error) => console.error('Fidelidade: erro ao somar o ponto:', error.message));
  }
  return reservation;
}

// Mesa liberada (cancelamento): a lista de espera de vaga oferece ao primeiro da fila.
function notifyRelease(clientId) {
  if (!releaseHook) return;
  Promise.resolve().then(() => releaseHook(clientId))
    .catch((error) => console.error('Lista de espera: erro ao oferecer a vaga:', error.message));
}

// Valor da comanda de uma reserva. Vira uma venda em real_conversions (a mesma que a equipe
// lança à mão), então entra sozinha no ROAS por campanha, no funil e no evento Purchase da
// Meta. Mexer no valor depois só atualiza a mesma venda -- nunca conta duas vezes.
export async function recordReservationSpend(dbImpl, { clientId, id, amount }, deps = {}) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0 || value > 1000000) throw new ReservationSettingsError('Valor da comanda inválido.');
  const fireSale = deps.fireSale || fireSaleEvent;
  const background = deps.inBackground || inBackground;
  const moveStage = deps.moveToAutoStage || moveToAutoStage;
  const { rows } = await dbImpl.query(`SELECT * FROM reservations WHERE id = ? AND client_id = ?`, [id, clientId]);
  const r = rows[0];
  if (!r) return null;
  let conversionId = r.conversion_id;
  let created = false;
  if (conversionId) {
    await dbImpl.query(`UPDATE real_conversions SET amount_spent = ? WHERE id = ? AND client_id = ?`, [value, conversionId, clientId]);
  } else if (value > 0) {
    const { rows: ins } = await dbImpl.query(
      `INSERT INTO real_conversions (client_id, contact_id, customer_name, phone, amount_spent, matched_by)
       VALUES (?, ?, ?, ?, ?, 'phone') RETURNING id`,
      [clientId, r.contact_id, r.name || 'Cliente', r.phone || null, value]
    );
    conversionId = ins[0].id;
    created = true;
  }
  await dbImpl.query(`UPDATE reservations SET amount_spent = ?, conversion_id = ?, updated_at = now() WHERE id = ?`, [value, conversionId || null, id]);
  if (created && r.contact_id) {
    try {
      await moveStage(dbImpl, { clientId, contactId: r.contact_id, event: 'venda' });
    } catch (error) {
      console.error(`Reservas: valor da reserva ${id} gravado, mas falhou o funil:`, error.message);
    }
    background(fireSale({ clientId, contactId: r.contact_id, conversionId, value }));
  }
  (deps.broadcast || broadcast)(clientId, 'reservation', { id, contactId: r.contact_id });
  return { ...r, amount_spent: value, conversion_id: conversionId || null };
}

// Reservas que ocupam algum pedaço de [from, to), com a origem do contato (anúncio).
export async function listReservations(dbImpl, { clientId, from, to }) {
  const { rows } = await dbImpl.query(
    `SELECT r.*, wc.profile_name, wc.wa_id, wc.source AS contact_source, wc.tracking_method,
            c.campaign_name, c.ad_name,
            (SELECT COALESCE(SUM(lp.points), 0) FROM loyalty_points lp WHERE lp.contact_id = r.contact_id) AS loyalty_balance
     FROM reservations r
     LEFT JOIN whatsapp_contacts wc ON wc.id = r.contact_id
     LEFT JOIN meta_ad_cache c ON c.ad_id = wc.ad_id
     WHERE r.client_id = ? AND r.starts_at < ? AND r.ends_at > ?
     ORDER BY r.starts_at ASC, r.id ASC`,
    [clientId, to, from]
  );
  return rows;
}

export async function upcomingReservationsForContact(dbImpl, { clientId, contactId, now = new Date() }) {
  const { rows } = await dbImpl.query(
    `SELECT * FROM reservations
     WHERE client_id = ? AND contact_id = ? AND status = 'confirmed' AND starts_at > ?
     ORDER BY starts_at ASC`,
    [clientId, contactId, now]
  );
  return rows;
}
