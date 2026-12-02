// Versão do WhatsApp Web que o Baileys informa ao conectar. O WhatsApp recusa versão antiga
// com "Connection Failure" 405, e a que vem embutida no Baileys 7.0.0-rc14
// ([2,3000,1043857760]) foi recusada em 02/12/2026: os 6 WhatsApps ficaram em loop de
// reconexão, sem receber mensagem. Por isso a versão é buscada ao conectar (e guardada).

// Última versão conferida como aceita (02/12/2026). Só serve se a busca falhar.
export const FALLBACK_WA_VERSION = [2, 3000, 1056978504];

const SIX_HOURS = 6 * 60 * 60 * 1000;

// fetchLatest: () => Promise<{ version: number[], isLatest: boolean }> (fetchLatestWaWebVersion do Baileys).
export function createWaVersionProvider({ fetchLatest, now = Date.now, ttlMs = SIX_HOURS, timeoutMs = 8000 }) {
  let cached = null;
  let fetchedAt = 0;

  return {
    async get() {
      if (cached && now() - fetchedAt < ttlMs) return cached;
      let timer;
      try {
        const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('tempo esgotado')), timeoutMs); });
        const result = await Promise.race([fetchLatest(), timeout]);
        if (result?.isLatest && Array.isArray(result.version)) {
          cached = result.version;
          fetchedAt = now();
          return cached;
        }
        throw new Error('o WhatsApp Web não informou a versão atual');
      } catch (err) {
        console.error(`WhatsApp: não consegui buscar a versão atual (${err.message}); usando ${cached ? 'a guardada' : 'a de reserva'}.`);
        return cached || FALLBACK_WA_VERSION;
      } finally {
        clearTimeout(timer);
      }
    },
    // O WhatsApp recusou a versão guardada: a próxima conexão busca de novo.
    invalidate() {
      cached = null;
      fetchedAt = 0;
    }
  };
}
