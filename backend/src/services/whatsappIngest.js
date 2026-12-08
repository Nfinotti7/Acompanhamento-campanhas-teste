import db from '../config/db.js';
import { broadcast } from './sseHub.js';
import { moveToAutoStage, advanceOnHouseReply, reviveFromRemarketing } from './crmStages.js';
import { extractTrackingCode, classifyClickSource } from './trackingLink.js';
import { handleInboundForWaitlist } from './waitlistBot.js';
import { pauseBot } from './botPause.js';
import { handleInboundForReservation } from './reservationBot.js';
import { handleInboundForInfo } from './infoBot.js';
import { handleInboundForFollowup } from './followupBot.js';
import { handleInboundForLoyalty } from './loyalty.js';
import { handleInboundForAfterHours } from './afterHoursBot.js';
import { handleInboundForAi } from './aiConcierge.js';
import { isAiActiveFor, isBotAllowedFor } from './aiConfig.js';
import { loadReservationSettings } from './reservationStore.js';
import { notifyInboundMessage } from './pushNotify.js';
import { saveMedia } from './mediaStore.js';
import { markEventLead } from './eventLeads.js';

// Acima disso não guarda o arquivo (fica só o rótulo na conversa) -- a mídia vai pro
// Postgres, e vídeos grandes encheriam o banco rápido.
export const MAX_MEDIA_BYTES = 15 * 1024 * 1024;

// Mensagem de saída até esse tempo depois da última recebida é resposta automática
// (saudação/ausência do WhatsApp Business), não atendente: não pausa o robô de reserva.
export const AUTO_REPLY_WINDOW_MS = 10 * 1000;
async function storeMedia(dbImpl, clientId, contactId, messageId, media) {
  // Vídeo não vai pro banco (nem é baixado): os vídeos encheram o disco do Supabase em
  // 20/11 e em 24/11. A conversa mostra só o rótulo. O resto da mídia some em 24h
  // (ver mediaRetention.js).
  if (String(media.mimeType || '').startsWith('video/')) return;
  let data;
  try {
    data = await media.download();
  } catch (error) {
    console.error(`Falha ao baixar mídia da mensagem ${messageId}:`, error.message);
    return;
  }
  if (!data || data.length === 0 || data.length > MAX_MEDIA_BYTES) return;

  const mediaId = await saveMedia(dbImpl, { clientId, contactId, mimeType: media.mimeType, data });
  await dbImpl.query(
    `UPDATE whatsapp_messages SET media_id = ? WHERE id = ?`,
    [mediaId, messageId]
  );
}

// Mensagem com "(cód. XXXXX)" do Link Rastreável: liga o clique ao contato e, se o
// contato ainda não tem origem rastreada (primeiro toque), usa a do clique.
export async function matchTrackingClick(dbImpl, { clientId, contactId, body }) {
  const code = extractTrackingCode(body);
  if (!code) return null;
  const { rows } = await dbImpl.query(
    `UPDATE tracking_clicks SET contact_id = ?, matched_at = CURRENT_TIMESTAMP
     WHERE client_id = ? AND code = ? AND contact_id IS NULL
     RETURNING id, utm_source, fbclid, gclid`,
    [contactId, clientId, code]
  );
  const click = rows[0];
  if (!click) return null;
  await dbImpl.query(
    `UPDATE whatsapp_contacts SET source = ?, tracking_method = 'link', tracking_click_id = ?
     WHERE id = ? AND tracking_method IS NULL`,
    [classifyClickSource(click), click.id, contactId]
  );
  return click.id;
}

// Grava contato + mensagem pro client_id já resolvido. Compartilhado pelo webhook
// oficial da Cloud API (whatsappWebhookController.js) e pela conexão Baileys
// (baileysClient.js) -- os dois so precisam descobrir o client_id de jeitos
// diferentes antes de chamar isso.
// Cadeia de robôs de uma mensagem recebida: cada robô só segue pro próximo quando devolve
// 'ignored'; o primeiro que trata a mensagem encerra a cadeia. Erro num deles nunca derruba
// os outros. Também usada na abertura da casa (closedBacklog.js) pra mensagem que chegou fechada.
export async function runBotChain(dbImpl, deps, args) {
  const { clientId, contactId } = args;
  const reservas = ['Reservas', deps.onReservation || handleInboundForReservation];
  const followup = ['Lembrete/avaliação', deps.onFollowup || handleInboundForFollowup];
  const loyalty = ['Fidelidade', deps.onLoyalty || handleInboundForLoyalty];
  const info = ['Respostas automáticas', deps.onInfo || handleInboundForInfo];
  const afterHours = ['Fora do horário', deps.onAfterHours || handleInboundForAfterHours];
  const botDeps = deps.db ? { db: dbImpl } : {};
  const runChain = async (chain, chainArgs) => {
    for (const [label, handler] of chain) {
      let result;
      try {
        result = await handler(chainArgs, botDeps);
      } catch (error) {
        console.error(`${label}: erro no robô:`, error.message);
        result = label === 'Reservas' ? 'error' : 'ignored';
      }
      if (result !== 'ignored') return;
    }
  };
  // Atendente com IA (aiConcierge.js): quando ligada pra esse contato, assume o lugar de
  // Reservas, Respostas automáticas e Fora do horário. Se ela falhar, esses três rodam.
  let aiOn = false;
  try {
    const settings = await (deps.loadSettings || loadReservationSettings)(dbImpl, clientId);
    // Só atende lead de anúncio (padrão): a origem vem do contato já gravado, que o bloco
    // de whatsappIngest atualiza pra 'ad' nos números só de anúncio.
    let source = null;
    if (settings.ai?.only_ad_leads || settings.bot_only_ad_leads) {
      const { rows } = await dbImpl.query('SELECT source FROM whatsapp_contacts WHERE id = ?', [contactId]);
      source = rows[0]?.source ?? null;
    }
    // Cliente que deixa orgânico e/ou fora do horário só com a equipe: nenhum robô nem a IA responde.
    if (!isBotAllowedFor(settings, args.waId, source, deps.now ? deps.now() : new Date())) return;
    aiOn = isAiActiveFor(settings, args.waId, source);
  } catch (error) {
    console.error('Atendente IA: erro ao ler a configuração:', error.message);
  }
  if (!aiOn) return runChain([reservas, followup, loyalty, info, afterHours], args);
  const ai = ['Atendente IA', deps.onAi || handleInboundForAi];
  const onFailure = (failedArgs) => runChain([reservas, info, afterHours], failedArgs);
  return runChain([followup, loyalty, ai], { ...args, onFailure });
}

export async function ingestWhatsAppEvent(clientId, event, deps = {}) {
  const dbImpl = deps.db || db;
  const broadcastFn = deps.broadcast || broadcast;
  // Pela Cloud API o ctwa_clid sempre vem; pelo Baileys o cartão do anúncio às vezes
  // traz só o id do anúncio. Qualquer um dos dois prova que veio de anúncio.
  const fromAd = Boolean(event.ctwaClid || event.adId);

  const { rows: contactRows } = await dbImpl.query(
    `INSERT INTO whatsapp_contacts (client_id, wa_id, profile_name, ctwa_clid, ad_id, ad_headline, ad_body, source, last_message_at, ad_source_url, ad_referral_json, tracking_method, ad_reply_unmatched_json, wa_line)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (client_id, wa_id) DO UPDATE SET
       profile_name = COALESCE(excluded.profile_name, whatsapp_contacts.profile_name),
       ctwa_clid = COALESCE(whatsapp_contacts.ctwa_clid, excluded.ctwa_clid),
       ad_id = COALESCE(whatsapp_contacts.ad_id, excluded.ad_id),
       ad_headline = COALESCE(whatsapp_contacts.ad_headline, excluded.ad_headline),
       ad_body = COALESCE(whatsapp_contacts.ad_body, excluded.ad_body),
       ad_source_url = COALESCE(whatsapp_contacts.ad_source_url, excluded.ad_source_url),
       ad_referral_json = COALESCE(whatsapp_contacts.ad_referral_json, excluded.ad_referral_json),
       -- Presumido pelo número de anúncios e depois chega o cartão de verdade: vale o cartão.
       tracking_method = CASE WHEN whatsapp_contacts.tracking_method = 'ads_number' AND excluded.tracking_method = 'ctwa'
         THEN 'ctwa' ELSE COALESCE(whatsapp_contacts.tracking_method, excluded.tracking_method) END,
       ad_reply_unmatched_json = COALESCE(whatsapp_contacts.ad_reply_unmatched_json, excluded.ad_reply_unmatched_json),
       source = CASE WHEN whatsapp_contacts.source = 'ad' THEN 'ad' ELSE excluded.source END,
       last_message_at = excluded.last_message_at,
       -- Segundo número (whatsappLines.js): a conversa fica no número por onde passou por último.
       wa_line = excluded.wa_line
     RETURNING id, (xmax = 0) AS inserted`,
    [
      clientId,
      event.waId,
      event.profileName,
      event.ctwaClid,
      event.adId,
      event.adHeadline,
      event.adBody,
      fromAd ? 'ad' : 'organic',
      event.sentAt,
      event.adSourceUrl || null,
      event.referral ? JSON.stringify(event.referral) : null,
      fromAd ? 'ctwa' : null,
      !fromAd && event.unmatchedAdReply ? JSON.stringify(event.unmatchedAdReply) : null,
      event.line === 2 ? 2 : null
    ]
  );
  const contactId = contactRows[0].id;
  const isNewContact = Boolean(contactRows[0].inserted);

  // Cliente só do Na Mesa (sem dashboard) não tem funil nem Link Rastreável.
  const { rows: flagRows } = await dbImpl.query(
    `SELECT name, dashboard_enabled, waitlist_enabled, reservations_enabled, whatsapp_ads_only FROM clients WHERE id = ?`,
    [clientId]
  );
  const flags = flagRows[0] || {};
  const usesCrm = flags.dashboard_enabled !== false;

  // Grupo/lista de transmissão não é cliente na porta: o id deles não é um telefone.
  const isPhone = /^\d{8,15}$/.test(String(event.waId || ''));

  // Antes de entrar no funil: se veio pelo Link Rastreável, a origem já fica certa pro
  // evento Lead que a entrada no funil pode disparar.
  let linkClickId = null;
  if (usesCrm && event.direction === 'inbound') {
    linkClickId = await matchTrackingClick(dbImpl, { clientId, contactId, body: event.body });
  }

  // Contato novo que escreveu sem o cartão do anúncio. Fica no log pra investigar
  // conversa "não rastreada" (o lead fechou a prévia do anúncio, link encaminhado...).
  let presumedAd = false;
  if (usesCrm && event.direction === 'inbound' && isPhone && isNewContact && !fromAd && !linkClickId) {
    const card = event.unmatchedAdReply;
    console.log(`WhatsApp [client ${clientId}]: contato novo ${contactId} sem cartão de anúncio`
      + (card ? ` (veio um cartão não reconhecido: tipo ${card.source_type || '-'}, id ${card.source_id || '-'}, url ${card.source_url || '-'})` : ''));
    // Número que só roda em anúncio: quem chega nele veio de anúncio, mesmo sem o cartão.
    if (flags.whatsapp_ads_only) {
      await dbImpl.query(
        `UPDATE whatsapp_contacts SET source = 'ad', tracking_method = 'ads_number' WHERE id = ? AND tracking_method IS NULL`,
        [contactId]
      );
      presumedAd = true;
    }
  }

  // Contato novo entra no funil (etapa de "novo lead"). Quem já está numa etapa fica lá:
  // mensagem comum não move card -- só agendamento e venda (ver crmStages.js).
  if (usesCrm) {
    await moveToAutoStage(dbImpl, { clientId, contactId, event: 'novo_lead' });
  }

  const { rows: messageRows } = await dbImpl.query(
    `INSERT INTO whatsapp_messages (client_id, contact_id, direction, body, wa_message_id, sent_at, media_type, media_filename, wa_line)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (wa_message_id) DO NOTHING
     RETURNING id`,
    [clientId, contactId, event.direction, event.body, event.waMessageId, event.sentAt, event.mediaType || null, event.filename || null, event.line === 2 ? 2 : null]
  );

  // Só baixa a mídia se a mensagem acabou de ser gravada -- se o WhatsApp reenviou a
  // mesma mensagem (ON CONFLICT DO NOTHING não devolve linha), já foi baixada antes.
  if (messageRows.length > 0 && event.media?.download) {
    await storeMedia(dbImpl, clientId, contactId, messageRows[0].id, event.media);
  }

  // Funil: quem estava no Remarketing e escreveu volta pra Novo lead; resposta da casa pelo
  // celular conta como a do Balcão. Vem antes dos robôs, pra resposta deles já achar o card
  // no lugar certo. Mensagem repetida não mexe.
  if (usesCrm && messageRows.length > 0) {
    try {
      const funnelStep = event.direction === 'inbound'
        ? (deps.reviveFromRemarketing || reviveFromRemarketing)
        : (deps.advanceOnReply || advanceOnHouseReply);
      await funnelStep(dbImpl, { clientId, contactId });
    } catch (error) {
      console.error('Funil: erro ao mover o card:', error.message);
    }
  }

  // Etiqueta de evento (Empresa / Aniversário). Antes do broadcast, pra lista já vir marcada.
  if (usesCrm && isPhone && event.direction === 'inbound' && messageRows.length > 0) {
    try {
      await (deps.markEventLead || markEventLead)(dbImpl, { clientId, contactId, body: event.body, at: event.sentAt });
    } catch (error) {
      console.error('Eventos: erro ao marcar o contato:', error.message);
    }
  }

  // Robô da fila (Na Mesa): só mensagem recebida e nova -- reenvio do WhatsApp
  // (ON CONFLICT não devolve linha) não pode gerar resposta duplicada. Em segundo
  // plano: um erro no robô não pode derrubar a gravação da mensagem.

  // Notificação no Caixa instalado (mensagem nova de cliente; grupo não avisa). Teste
  // (db falso) não manda.
  if (usesCrm && event.direction === 'inbound' && isPhone && messageRows.length > 0) {
    const notify = deps.notifyInbound || (dbImpl === db ? notifyInboundMessage : null);
    notify?.({ clientId, contactId, profileName: event.profileName, waId: event.waId, body: event.body });
  }
  if (event.direction === 'inbound' && isPhone && flags.waitlist_enabled && messageRows.length > 0) {
    const onInbound = deps.onInbound || handleInboundForWaitlist;
    Promise.resolve()
      .then(() => onInbound(
        { clientId, contactId, waId: event.waId, profileName: event.profileName, body: event.body },
        deps.db ? { db: dbImpl } : {}
      ))
      .catch((error) => console.error('Na Mesa: erro no robô da fila:', error.message));
  }

  // Robô de reserva: mesmas regras do robô da fila (recebida, nova, de telefone). O que
  // ele não tratar vai pras respostas automáticas (cardápio, localização...), que moram
  // na mesma configuração.
  if (event.direction === 'inbound' && isPhone && flags.reservations_enabled && messageRows.length > 0) {
    const args = {
      clientId, contactId, waId: event.waId, profileName: event.profileName, body: event.body,
      fromAd: fromAd || presumedAd, isNewContact, restaurantName: flags.name || ''
    };
    runBotChain(dbImpl, deps, args)
      .catch((error) => console.error('Robôs do WhatsApp: erro:', error.message));
  }

  // Alguém da equipe respondeu direto pelo celular (Baileys entrega essa mensagem
  // também): igual no WhatsApp, responder conta como ter lido a conversa.
  if (event.direction === 'outbound') {
    await dbImpl.query(`UPDATE whatsapp_contacts SET last_read_at = CURRENT_TIMESTAMP WHERE id = ?`, [contactId]);
  }

  // Mensagem de saída que ainda não estava gravada é de um atendente (pelo celular ou
  // pelo Caixa, cujo eco às vezes chega antes da gravação): pausa o robô de reserva.
  // As do robô já foram gravadas antes do envio e caem no ON CONFLICT (whatsappSender.js).
  if (event.direction === 'outbound' && messageRows.length > 0 && flags.reservations_enabled) {
    try {
      // Saudação/ausência automática do WhatsApp Business sai segundos depois da mensagem
      // do cliente; gente não responde tão rápido. Essa não é atendente assumindo.
      const { rows: lastIn } = await dbImpl.query(
        `SELECT sent_at FROM whatsapp_messages WHERE contact_id = ? AND direction = 'inbound'
         ORDER BY sent_at DESC LIMIT 1`,
        [contactId]
      );
      const sinceInbound = lastIn[0] ? new Date(event.sentAt).getTime() - new Date(lastIn[0].sent_at).getTime() : Infinity;
      if (sinceInbound >= AUTO_REPLY_WINDOW_MS) {
        await (deps.pauseBot || pauseBot)(dbImpl, { clientId, contactId });
        await dbImpl.query(`UPDATE whatsapp_contacts SET after_hours_at = NULL WHERE id = ?`, [contactId]);
      }
    } catch (error) {
      console.error('Reservas: erro ao pausar o robô:', error.message);
    }
  }

  broadcastFn(clientId, 'message', {
    contactId,
    direction: event.direction,
    body: event.body,
    sentAt: event.sentAt
  });

  return contactId;
}
