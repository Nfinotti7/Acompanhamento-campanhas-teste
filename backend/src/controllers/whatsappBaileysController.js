import db from '../config/db.js';
import { ensureConnection, getSharedConnectionState, resetClient, requestPairingCode, PairingError } from '../services/baileysClient.js';
import { RelayError } from '../services/processRelay.js';
import { lineKey, requestedLine, loadLines } from '../services/whatsappLines.js';

export function resolveClientId(req) {
  return req.user.role === 'admin'
    ? (req.query.clientId || req.body.clientId || req.user.clientId)
    : req.user.clientId;
}

// Inicia (ou retoma) a conexão Baileys pro cliente e devolve o status atual —
// 'qr' com a imagem pra escanear, 'connected', 'connecting' ou 'disconnected'.
export async function getBaileysStatus(req, res) {
  try {
    const clientId = resolveClientId(req);
    if (!clientId) {
      return res.status(400).json({ error: 'ID do cliente é obrigatório.' });
    }

    const { rows } = await db.query(
      `SELECT connection_type, line2_enabled FROM whatsapp_settings WHERE client_id = ?`,
      [clientId]
    );
    if (rows[0]?.connection_type !== 'baileys') {
      return res.status(400).json({ error: 'Este cliente não está configurado pro modo não-oficial (Baileys).' });
    }
    // Segundo número (whatsappLines.js): a linha 2 tem sessão própria, chave "9-2".
    const line = requestedLine(req);
    if (line === 2 && !rows[0].line2_enabled) {
      return res.status(400).json({ error: 'Este cliente não tem um segundo número.' });
    }
    const key = lineKey(clientId, line);

    await ensureConnection(key);
    return res.json(await getSharedConnectionState(key));
  } catch (error) {
    console.error('Get Baileys status error:', error);
    return res.status(500).json({ error: 'Erro ao conectar via WhatsApp Web.' });
  }
}

// Desconectar / trocar número (e destravar "conectando" sem fim): desliga o aparelho,
// apaga a sessão e devolve o estado da conexão nova, que logo pede QR. Liberado pra
// equipe do restaurante (PIN), sempre no próprio restaurante.
export async function resetBaileys(req, res) {
  try {
    const clientId = resolveClientId(req);
    if (!clientId) {
      return res.status(400).json({ error: 'ID do cliente é obrigatório.' });
    }
    const { rows } = await db.query(
      `SELECT connection_type, line2_enabled FROM whatsapp_settings WHERE client_id = ?`,
      [clientId]
    );
    if (rows[0]?.connection_type !== 'baileys') {
      return res.status(400).json({ error: 'Este cliente não está configurado pro modo não-oficial (Baileys).' });
    }
    // Segundo número (whatsappLines.js): a linha 2 tem sessão própria, chave "9-2".
    const line = requestedLine(req);
    if (line === 2 && !rows[0].line2_enabled) {
      return res.status(400).json({ error: 'Este cliente não tem um segundo número.' });
    }
    const key = lineKey(clientId, line);
    await resetClient(key);
    return res.json(await getSharedConnectionState(key));
  } catch (error) {
    if (error instanceof RelayError) return res.status(503).json({ error: error.message });
    console.error('Reset Baileys error:', error);
    return res.status(500).json({ error: 'Erro ao reiniciar a conexão do WhatsApp.' });
  }
}

// Código de pareamento (conectar sem escanear QR, pelo número do telefone).
export async function pairingCodeBaileys(req, res) {
  try {
    const clientId = resolveClientId(req);
    if (!clientId) {
      return res.status(400).json({ error: 'ID do cliente é obrigatório.' });
    }
    const { rows } = await db.query(
      `SELECT connection_type, line2_enabled FROM whatsapp_settings WHERE client_id = ?`,
      [clientId]
    );
    if (rows[0]?.connection_type !== 'baileys') {
      return res.status(400).json({ error: 'Este cliente não está configurado pro modo não-oficial (Baileys).' });
    }
    // Segundo número (whatsappLines.js): a linha 2 tem sessão própria, chave "9-2".
    const line = requestedLine(req);
    if (line === 2 && !rows[0].line2_enabled) {
      return res.status(400).json({ error: 'Este cliente não tem um segundo número.' });
    }
    const key = lineKey(clientId, line);
    const code = await requestPairingCode(key, req.body?.phone);
    return res.json({ code });
  } catch (error) {
    if (error instanceof PairingError || (error instanceof RelayError && error.userFacing)) {
      return res.status(400).json({ error: error.message });
    }
    if (error instanceof RelayError) return res.status(503).json({ error: error.message });
    console.error('Pairing code error:', error);
    return res.status(500).json({ error: 'Não foi possível gerar o código. Tente de novo.' });
  }
}

// Números do cliente: [{ line: 1, label }] ou, com o segundo número ligado, as duas linhas.
export async function listBaileysLines(req, res) {
  try {
    const clientId = resolveClientId(req);
    if (!clientId) return res.status(400).json({ error: 'ID do cliente é obrigatório.' });
    return res.json({ lines: await loadLines(clientId) });
  } catch (error) {
    console.error('List Baileys lines error:', error);
    return res.status(500).json({ error: 'Erro ao ler os números do WhatsApp.' });
  }
}
