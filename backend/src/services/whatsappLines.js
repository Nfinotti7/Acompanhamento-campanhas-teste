// Dois números de WhatsApp no mesmo cliente (só Baileys). A linha 1 é o número de sempre;
// a linha 2 é um segundo aparelho conectado, com sessão própria. Criado em 08/12/2026 pro
// Malibu: os anúncios passaram pro número da casa e o número antigo seguiu conectado pra
// terminar as conversas que já estavam abertas nele.
//
// Cada sessão Baileys tem uma "chave": a linha 1 usa o próprio client_id ("9"), como
// sempre (sessão, status e pedidos entre processos não mudam); a linha 2 usa "9-2".
import db from '../config/db.js';

export function lineKey(clientId, line = 1) {
  return Number(line) === 2 ? `${clientId}-2` : clientId;
}

// Linha 1 devolve o clientId como veio (número ou texto), igual antes das linhas existirem.
export function parseLineKey(key) {
  const match = /^(.+)-2$/.exec(String(key));
  if (!match) return { clientId: key, line: 1 };
  return { clientId: Number(match[1]), line: 2 };
}

// Linha pedida na requisição (query ou corpo). Qualquer coisa diferente de 2 é a linha 1.
export function requestedLine(req) {
  return String(req.query?.line ?? req.body?.line ?? '1') === '2' ? 2 : 1;
}

export function lineLabels(settings) {
  if (!settings?.line2_enabled) return null;
  return {
    1: settings.line1_label || 'Linha 1',
    2: settings.line2_label || 'Linha 2'
  };
}

// { lines: [{ line, label }] } -- uma linha só quando o cliente não usa a segunda.
export async function loadLines(clientId, dbImpl = db) {
  const { rows } = await dbImpl.query(
    `SELECT connection_type, line2_enabled, line1_label, line2_label FROM whatsapp_settings WHERE client_id = ?`,
    [clientId]
  );
  const s = rows[0];
  const labels = lineLabels(s);
  if (!s || s.connection_type !== 'baileys' || !labels) return [{ line: 1, label: null }];
  return [{ line: 1, label: labels[1] }, { line: 2, label: labels[2] }];
}
