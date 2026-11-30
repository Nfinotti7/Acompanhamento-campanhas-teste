// Logo depois de um (re)início o servidor entrega a página, mas a API responde 503
// "Servidor iniciando" até o banco ficar pronto. As esperas somam 60 s.
export const RETRY_DELAYS_MS = [2000, 3000, 5000, 5000, 5000, 10000, 10000, 10000, 10000];

// Sem resposta (rede, tempo esgotado) ou 5xx pode passar sozinho; 4xx não.
const isTemporary = (err) => !err?.response || err.response.status >= 500;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function loadWithRetry(request, { wait = sleep, onRetry, isActive = () => true } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await request();
    } catch (err) {
      if (attempt >= RETRY_DELAYS_MS.length || !isTemporary(err)) throw err;
      onRetry?.();
      await wait(RETRY_DELAYS_MS[attempt]);
      if (!isActive()) throw err;
    }
  }
}
