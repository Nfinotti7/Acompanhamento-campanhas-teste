import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWaVersionProvider, FALLBACK_WA_VERSION } from './waVersion.js';

const NEW = [2, 3000, 2000000000];

function fakeFetch(...outcomes) {
  const fn = async () => {
    const o = outcomes[Math.min(fn.calls++, outcomes.length - 1)];
    if (o instanceof Error) throw o;
    return o;
  };
  fn.calls = 0;
  return fn;
}

test('busca a versão atual do WhatsApp Web e usa', async () => {
  const provider = createWaVersionProvider({ fetchLatest: fakeFetch({ version: NEW, isLatest: true }) });
  assert.deepEqual(await provider.get(), NEW);
});

test('guarda a versão: não busca de novo dentro do prazo, busca depois dele', async () => {
  let t = 0;
  const fetchLatest = fakeFetch({ version: NEW, isLatest: true });
  const provider = createWaVersionProvider({ fetchLatest, now: () => t, ttlMs: 1000 });

  await provider.get();
  t = 999;
  await provider.get();
  assert.equal(fetchLatest.calls, 1);
  t = 1001;
  await provider.get();
  assert.equal(fetchLatest.calls, 2);
});

test('invalidate força nova busca (versão recusada pelo WhatsApp)', async () => {
  const fetchLatest = fakeFetch({ version: NEW, isLatest: true });
  const provider = createWaVersionProvider({ fetchLatest });

  await provider.get();
  provider.invalidate();
  await provider.get();

  assert.equal(fetchLatest.calls, 2);
});

test('busca falhou e não há versão guardada: usa a versão de reserva (nunca a embutida velha)', async () => {
  const provider = createWaVersionProvider({ fetchLatest: fakeFetch(new Error('sem rede')) });
  assert.deepEqual(await provider.get(), FALLBACK_WA_VERSION);
});

test('busca devolveu isLatest=false (não achou a versão): trata como falha', async () => {
  const provider = createWaVersionProvider({ fetchLatest: fakeFetch({ version: [2, 3000, 1], isLatest: false }) });
  assert.deepEqual(await provider.get(), FALLBACK_WA_VERSION);
});

test('busca falhou mas havia versão boa guardada: mantém a guardada', async () => {
  let t = 0;
  const provider = createWaVersionProvider({
    fetchLatest: fakeFetch({ version: NEW, isLatest: true }, new Error('sem rede')),
    now: () => t, ttlMs: 1000
  });

  await provider.get();
  t = 5000;
  assert.deepEqual(await provider.get(), NEW);
});

test('busca que nunca responde não trava a conexão (tempo limite)', async () => {
  const provider = createWaVersionProvider({ fetchLatest: () => new Promise(() => {}), timeoutMs: 20 });
  assert.deepEqual(await provider.get(), FALLBACK_WA_VERSION);
});
