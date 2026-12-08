import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDb } from './config/db.js';

import { login, getMe } from './controllers/authController.js';
import { listClients, createClient, updateClient, deleteClient } from './controllers/clientController.js';
import { listClientUsers, resetUserPassword } from './controllers/userController.js';
import { getCredentials, saveCredentials } from './controllers/credentialsController.js';
import { getMetricsSummary, getCampaigns, getCampaignDaily, syncCampaigns, getSyncJob } from './controllers/campaignController.js';
import { importGoogleCsv } from './controllers/campaignImportController.js';
import { captureLead, listLeads, exportRemarketingCSV } from './controllers/leadsController.js';
import { trackEvent, getAttributionReport } from './controllers/attributionController.js';
import { getWhatsappSettings, saveWhatsappSettings } from './controllers/whatsappSettingsController.js';
import { listRestaurants, staffLogin } from './controllers/staffAuthController.js';
import { verifyWebhook, receiveWebhook } from './controllers/whatsappWebhookController.js';
import { listConversations, getEventSummary, getMessages, replyToConversation, sendAttachment, markConversationRead } from './controllers/whatsappConversationsController.js';
import { searchContacts, createConversion, updateConversion, deleteConversion, getRoi } from './controllers/realConversionsController.js';
import { getKanban, getAgenda, setAppointment } from './controllers/whatsappKanbanController.js';
import { getBaileysStatus, resetBaileys, pairingCodeBaileys, listBaileysLines } from './controllers/whatsappBaileysController.js';
import { reconnectAllBaileysClients } from './services/baileysClient.js';
import { startFollowupScheduler } from './services/followupScheduler.js';
import { positionUnstagedContacts, setupFunnelAutomation, moveIdleToRemarketing } from './services/crmStages.js';
import { recoverPendingAiReplies } from './services/aiConcierge.js';
import { offerVacancies } from './services/vacancyWaitlist.js';
import { setReleaseHook, setArrivedHook } from './services/reservationStore.js';
import { awardVisit } from './services/loyalty.js';
import { getInsights } from './controllers/insightsController.js';
import { getOwnerSummary, getUnits, getOnboarding } from './controllers/ownerController.js';
import { listQuickFiles, createQuickFile, deleteQuickFile, sendQuickFile } from './controllers/quickFilesController.js';
import { setContactNotes, getContactTimeline, deleteContact, getContactAttribution } from './controllers/whatsappContactController.js';
import { streamWhatsAppEvents } from './controllers/whatsappEventsController.js';
import { getMedia } from './controllers/whatsappMediaController.js';
import { transcribeMessageHandler } from './controllers/whatsappTranscribeController.js';
import { resolveMissingAds } from './services/metaAdResolver.js';
import { getWhatsappDashboard } from './controllers/whatsappDashboardController.js';
import { redirectTrackingLink, listLinks, createLink, updateLink, deleteLink, getCapiSettings, saveCapiSettings, saveGoogleConversionSettings, sendCapiTest, listConversionEvents } from './controllers/trackingController.js';
import { getCrmConfig, createStage, updateStage, reorderStages, deleteStage, tagsCrud, teamCrud, getContactCrm, updateContactCrm, updateCrmSettings } from './controllers/crmController.js';
import { getQueue, addEntry, editEntry, callEntry, seatEntry, noShowEntry, removeEntry, requeueEntry, requeueEndEntry, restoreEntry, getSettings as getWaitlistSettings, saveSettings as saveWaitlistSettings, getQr as getWaitlistQr, getReport as getWaitlistReport } from './controllers/waitlistController.js';
import { purgeOldEntries as purgeOldWaitlistEntries } from './services/waitlistReport.js';
import { purgeOldMedia, MEDIA_RETENTION_HOURS } from './services/mediaRetention.js';
import { offloadDbMedia } from './services/mediaStore.js';
import { checkDbHealth, lastDbHealth } from './services/dbHealth.js';
import { reservationHandlers } from './controllers/reservationController.js';
import { getPushPublicKey, subscribePush, unsubscribePush } from './controllers/pushController.js';
import db from './config/db.js';
import { authenticateToken, requireAdmin } from './middleware/authMiddleware.js';
import { quietLibsignal } from './utils/quietLibsignal.js';
import { INSTANCE_ID } from './services/instance.js';
import { setBroadcastRelay, deliverLocal } from './services/sseHub.js';
import { relayEvent, pollRelayedEvents } from './services/processRelay.js';

dotenv.config();
quietLibsignal();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());

// O servidor escuta a porta antes de preparar o banco (ver o final do arquivo). Até o
// banco ficar pronto, a API responde 503; as telas já tratam isso como "tente de novo".
let dbReady = false;
app.use((req, res, next) => {
  if (dbReady || !(req.path.startsWith('/api') || req.path.startsWith('/r/'))) return next();
  return res.status(503).json({ error: 'Servidor iniciando. Tente de novo em alguns segundos.' });
});
// Guarda o corpo cru: o webhook da Meta é assinado sobre os bytes exatos recebidos,
// não sobre o JSON re-serializado.
app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));

// Serve static tracker.js script
app.use(express.static(path.join(__dirname, 'public')));

// Serve the built React frontend (backend/frontend-dist)
const frontendDistPath = path.join(__dirname, '../frontend-dist');
app.use(express.static(frontendDistPath));

// Public Endpoints
app.post('/api/auth/login', login);
app.post('/api/v1/capture', captureLead);
app.post('/api/v1/track', trackEvent);
app.get('/api/staff/restaurants', listRestaurants);
app.post('/api/staff/login', staffLogin);
app.get('/api/v1/whatsapp/webhook', verifyWebhook);
app.post('/api/v1/whatsapp/webhook', receiveWebhook);

// Link Rastreável (público): grava o clique e redireciona pro WhatsApp.
app.get('/r/:slug', redirectTrackingLink);

// Protected Endpoints
app.use('/api', authenticateToken);

app.get('/api/auth/me', getMe);

// Tamanho do banco (aviso no painel do admin a partir de 70% do limite do plano grátis).
app.get('/api/admin/db-health', requireAdmin, async (_req, res) => {
  try {
    res.json(lastDbHealth() || await checkDbHealth(db));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Clients
app.get('/api/clients', listClients);
app.post('/api/clients', requireAdmin, createClient);
app.put('/api/clients/:id', requireAdmin, updateClient);
app.delete('/api/clients/:id', requireAdmin, deleteClient);

// Acessos de cliente (redefinição de senha pelo admin)
app.get('/api/users', requireAdmin, listClientUsers);
app.post('/api/users/:id/reset-password', requireAdmin, resetUserPassword);

// Credentials
app.get('/api/credentials', getCredentials);
app.get('/api/credentials/:clientId', requireAdmin, getCredentials);
app.post('/api/credentials', requireAdmin, saveCredentials);

// WhatsApp Settings
app.get('/api/whatsapp/settings', getWhatsappSettings);
app.get('/api/whatsapp/settings/:clientId', requireAdmin, getWhatsappSettings);
app.post('/api/whatsapp/settings', requireAdmin, saveWhatsappSettings);

// WhatsApp Conversations
app.get('/api/whatsapp/conversations', listConversations);
app.get('/api/whatsapp/event-leads/summary', getEventSummary);
app.get('/api/whatsapp/conversations/:contactId/messages', getMessages);
app.post('/api/whatsapp/conversations/:contactId/reply', replyToConversation);
// Corpo = o arquivo. 16 MB pra o limite de 15 MB do serviço dar a mensagem legível.
app.post('/api/whatsapp/conversations/:contactId/attachment', express.raw({ type: () => true, limit: '16mb' }), sendAttachment);
// Arquivos fixos do Balcão (cardápio, mapa...) e envio com um clique.
app.get('/api/quick-files', listQuickFiles);
app.post('/api/quick-files', express.raw({ type: () => true, limit: '16mb' }), createQuickFile);
app.delete('/api/quick-files/:id', deleteQuickFile);
app.post('/api/whatsapp/conversations/:contactId/quick-file/:fileId', sendQuickFile);
app.get('/api/whatsapp/insights', getInsights);
app.get('/api/owner/summary', getOwnerSummary);
app.get('/api/owner/units', getUnits);
app.get('/api/owner/onboarding', getOnboarding);
app.post('/api/whatsapp/conversations/:contactId/read', markConversationRead);

// Real Conversions & ROI
app.get('/api/whatsapp/contacts/search', searchContacts);
app.post('/api/whatsapp/conversions', createConversion);
app.patch('/api/whatsapp/conversions/:conversionId', updateConversion);
app.delete('/api/whatsapp/conversions/:conversionId', deleteConversion);
app.get('/api/whatsapp/roi', getRoi);

// WhatsApp Kanban & Agenda
app.get('/api/whatsapp/kanban', getKanban);
app.get('/api/whatsapp/agenda', getAgenda);
app.post('/api/whatsapp/contacts/:contactId/appointment', setAppointment);

// WhatsApp Baileys (nao-oficial, WhatsApp Web)
app.get('/api/whatsapp/baileys/status', getBaileysStatus);
app.post('/api/whatsapp/baileys/reset', resetBaileys);
app.post('/api/whatsapp/baileys/pairing-code', pairingCodeBaileys);
app.get('/api/whatsapp/baileys/lines', listBaileysLines);

// WhatsApp Contact (CRM: etapa manual, anotacoes, historico)
app.get('/api/whatsapp/contacts/:contactId/crm', getContactCrm);
app.patch('/api/whatsapp/contacts/:contactId/crm', updateContactCrm);

// CRM: etapas do funil, tags e equipe (por cliente)
app.get('/api/crm/config', getCrmConfig);
app.patch('/api/crm/settings', updateCrmSettings);
app.post('/api/crm/stages', createStage);
app.put('/api/crm/stages/order', reorderStages);
app.patch('/api/crm/stages/:stageId', updateStage);
app.delete('/api/crm/stages/:stageId', deleteStage);
app.post('/api/crm/tags', tagsCrud.create);
app.patch('/api/crm/tags/:id', tagsCrud.update);
app.delete('/api/crm/tags/:id', tagsCrud.remove);
app.post('/api/crm/team', teamCrud.create);
app.patch('/api/crm/team/:id', teamCrud.update);
app.delete('/api/crm/team/:id', teamCrud.remove);
app.patch('/api/whatsapp/contacts/:contactId/notes', setContactNotes);
app.get('/api/whatsapp/contacts/:contactId/timeline', getContactTimeline);
app.delete('/api/whatsapp/contacts/:contactId', deleteContact);
app.get('/api/whatsapp/contacts/:contactId/attribution', getContactAttribution);
app.get('/api/whatsapp/events', streamWhatsAppEvents);
app.get('/api/whatsapp/media/:mediaId', getMedia);
app.post('/api/whatsapp/messages/:messageId/transcribe', transcribeMessageHandler);
app.get('/api/whatsapp/dashboard', getWhatsappDashboard);

// Links rastreáveis e Meta Conversions API -- só painel (admin/cliente), não o /caixa.
const denyStaff = (req, res, next) => (req.user.role === 'staff' ? res.status(403).json({ error: 'Sem acesso.' }) : next());
app.get('/api/tracking/links', denyStaff, listLinks);
app.post('/api/tracking/links', denyStaff, createLink);
app.patch('/api/tracking/links/:id', denyStaff, updateLink);
app.delete('/api/tracking/links/:id', denyStaff, deleteLink);
app.get('/api/tracking/capi', denyStaff, getCapiSettings);
app.put('/api/tracking/capi', denyStaff, saveCapiSettings);
app.put('/api/tracking/google-conversion', denyStaff, saveGoogleConversionSettings);
app.post('/api/tracking/capi/test', denyStaff, sendCapiTest);
app.get('/api/tracking/events', denyStaff, listConversionEvents);

// Na Mesa (fila de espera) -- recepcionista (staff) e admin.
app.get('/api/waitlist', getQueue);
app.post('/api/waitlist', addEntry);
app.get('/api/waitlist/settings', getWaitlistSettings);
app.put('/api/waitlist/settings', saveWaitlistSettings);
app.get('/api/waitlist/qr', getWaitlistQr);
app.get('/api/waitlist/report', getWaitlistReport);
app.patch('/api/waitlist/:id', editEntry);
app.post('/api/waitlist/:id/call', callEntry);
app.post('/api/waitlist/:id/seat', seatEntry);
app.post('/api/waitlist/:id/no-show', noShowEntry);
app.post('/api/waitlist/:id/remove', removeEntry);
app.post('/api/waitlist/:id/requeue', requeueEntry);
app.post('/api/waitlist/:id/requeue-end', requeueEndEntry);
app.post('/api/waitlist/:id/restore', restoreEntry);

// Reservas pelo WhatsApp -- equipe do restaurante (staff, no Caixa) e admin.
app.get('/api/reservations/settings', reservationHandlers.getSettings);
app.put('/api/reservations/settings', reservationHandlers.saveSettings);
app.post('/api/reservations/followup/report', reservationHandlers.sendReport);
app.get('/api/reservations/availability', reservationHandlers.availability);
app.get('/api/reservations', reservationHandlers.getDay);
app.post('/api/reservations', reservationHandlers.create);
app.patch('/api/reservations/:id', reservationHandlers.update);
app.post('/api/reservations/:id/arrived', reservationHandlers.arrived);
app.post('/api/reservations/:id/spend', reservationHandlers.spend);
app.post('/api/reservations/:id/no-show', reservationHandlers.noShow);
app.post('/api/reservations/:id/confirm', reservationHandlers.confirm);
app.post('/api/reservations/:id/cancel', reservationHandlers.cancel);
app.get('/api/whatsapp/contacts/:id/bot', reservationHandlers.contactBot);
app.post('/api/whatsapp/contacts/:id/bot/pause', reservationHandlers.pauseContactBot);
app.post('/api/whatsapp/contacts/:id/bot/resume', reservationHandlers.resumeContactBot);

// Notificações push dos apps instalados (Caixa e Na Mesa).
app.get('/api/push/public-key', getPushPublicKey);
app.post('/api/push/subscribe', subscribePush);
app.post('/api/push/unsubscribe', unsubscribePush);

// Campaigns & Metrics
app.get('/api/metrics/summary', getMetricsSummary);
app.get('/api/campaigns', getCampaigns);
app.get('/api/campaigns/:id/daily', getCampaignDaily);
app.post('/api/campaigns/sync', syncCampaigns);
app.get('/api/campaigns/sync/:jobId', getSyncJob);
// CSV do Google Ads enviado como text/plain (o parser JSON global limita em 100kb).
app.post('/api/campaigns/import-google', requireAdmin, express.text({ type: '*/*', limit: '5mb' }), importGoogleCsv);

// Leads & Remarketing
app.get('/api/leads', listLeads);
app.get('/api/leads/export', exportRemarketingCSV);

// Attribution Tracking
app.get('/api/attribution', getAttributionReport);

// SPA fallback: any non-API route serves the React app
app.get(/^(?!\/api).*/, (_req, res) => {
  res.sendFile(path.join(frontendDistPath, 'index.html'));
});

// listen() primeiro: o Hostinger espera o app escutar em até 3s ("App did not call
// listen() within 3 seconds"), e o initDb() leva mais que isso. Em 22/10, logo depois
// desses avisos, subiram dois processos ao mesmo tempo.
app.listen(PORT, () => {
  console.log(`🚀 Backend Ad Campaign Tracker rodando na porta ${PORT} (processo ${INSTANCE_ID})`);
});

initDb()
  .then(() => {
    dbReady = true;

    // Eventos ao vivo entre processos (ver processRelay.js). Desligado junto com o
    // BAILEYS_AUTOCONNECT=false do backend local, pra ele não trocar eventos com a produção.
    if (process.env.BAILEYS_AUTOCONNECT !== 'false') {
      setBroadcastRelay((clientId, eventName, data) => {
        relayEvent(clientId, eventName, data).catch((err) => console.error('Erro ao repassar evento ao vivo:', err.message));
      });
      let lastEventId = null;
      let polling = false;
      setInterval(async () => {
        if (polling) return;
        polling = true;
        try {
          lastEventId = await pollRelayedEvents(lastEventId, deliverLocal);
        } catch (err) {
          console.error('Erro ao ler eventos de outro processo:', err.message);
        } finally {
          polling = false;
        }
      }, 1000).unref();
    }

    // Reconecta sozinho as sessoes Baileys existentes -- sem isso, depois de um
    // restart (deploy, crash) a conexao fica parada ate alguem abrir a pagina
    // de Credenciais e disparar getBaileysStatus manualmente.
    // BAILEYS_AUTOCONNECT=false desliga isso pra rodar o backend local contra o banco de
    // produção sem abrir uma sessão de WhatsApp paralela à do servidor.
    resolveMissingAds()
      .then((count) => { if (count > 0) console.log(`Anúncios resolvidos na subida: ${count}`); })
      .catch((err) => console.error('Erro ao resolver anúncios pendentes:', err));

    // Na Mesa: o relatório guarda 7 dias de serviço; o que for mais antigo é apagado.
    const purgeWaitlist = () => purgeOldWaitlistEntries(db)
      .then((count) => { if (count > 0) console.log(`Na Mesa: ${count} entradas antigas apagadas`); })
      .catch((err) => console.error('Erro ao apagar entradas antigas da fila:', err));
    purgeWaitlist();
    setInterval(purgeWaitlist, 6 * 60 * 60 * 1000).unref();

    // Mídia do WhatsApp só fica 24h no banco (ver mediaRetention.js). Roda de hora em hora.
    // Depois da limpeza, o que ainda está em bytes no banco sobe pro Storage (ver mediaStore.js).
    const purgeMedia = () => purgeOldMedia(db)
      .then((count) => { if (count > 0) console.log(`Mídia: ${count} arquivo(s) com mais de ${MEDIA_RETENTION_HOURS}h apagado(s)`); })
      .then(() => offloadDbMedia(db))
      .then((moved) => { if (moved > 0) console.log(`Mídia: ${moved} arquivo(s) movido(s) do banco pro Storage`); })
      .catch((err) => console.error('Erro ao apagar mídia antiga:', err.message));
    purgeMedia();
    setInterval(purgeMedia, 60 * 60 * 1000).unref();

    // Confere o tamanho do banco de hora em hora (ver dbHealth.js).
    const checkDb = () => checkDbHealth(db).catch((err) => console.error('Erro ao medir o banco:', err.message));
    checkDb();
    setInterval(checkDb, 60 * 60 * 1000).unref();

    // Lembrete de reserva, avaliação pós-visita e relatório do dono. Desligado junto com
    // o BAILEYS_AUTOCONNECT=false, pra o backend local não mandar mensagem de verdade.
    if (process.env.BAILEYS_AUTOCONNECT !== 'false') {
      // Funil: de hora em hora, quem está parado vai pro Remarketing. A primeira passada
      // liga os eventos novos às etapas de cada cliente. O backend local não mexe nos cards.
      const sweepFunnel = () => positionUnstagedContacts(db)
        .then(() => setupFunnelAutomation(db))
        .then((count) => { if (count > 0) console.log(`Funil: ${count} card(s) subiram pra Em atendimento`); })
        .then(() => moveIdleToRemarketing(db))
        .then((count) => { if (count > 0) console.log(`Funil: ${count} card(s) parados foram pro Remarketing`); })
        .catch((err) => console.error('Funil: erro na rotina automática:', err.message));
      setTimeout(sweepFunnel, 90000).unref();
      setInterval(sweepFunnel, 60 * 60 * 1000).unref();

      setReleaseHook((clientId) => offerVacancies(clientId));
      setArrivedHook((reservation) => awardVisit(reservation));
      startFollowupScheduler();
    }

    if (process.env.BAILEYS_AUTOCONNECT !== 'false') {
      reconnectAllBaileysClients().catch((err) => {
        console.error('Erro ao reconectar clientes Baileys na subida:', err);
      });
      // Atendente com IA: responde quem ficou sem resposta por causa deste reinício. Espera o
      // WhatsApp reconectar antes (sem conexão a resposta falharia).
      setTimeout(() => {
        recoverPendingAiReplies()
          .then((count) => { if (count > 0) console.log(`Atendente IA: ${count} conversa(s) retomada(s) depois do reinício`); })
          .catch((err) => console.error('Atendente IA: erro ao retomar conversas na subida:', err.message));
      }, 45000).unref();
    }
  })
  .catch((err) => {
    console.error('Falha ao inicializar o banco de dados:', err);
    process.exit(1);
  });
