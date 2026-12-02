// Tipos de pedido extras que o processo dono do WhatsApp atende (ver processRelay.js e
// startRelayWorker em baileysClient.js). Fica num módulo sem imports pra qualquer serviço
// poder registrar o seu sem criar import circular com o baileysClient.
const extra = {};

export function registerRelayHandler(kind, handler) {
  extra[kind] = handler;
}

export function getExtraRelayHandlers() {
  return extra;
}
