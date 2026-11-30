import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadWithRetry, RETRY_DELAYS_MS } from './loadWithRetry.js';

const httpError = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });

// Pedido falso: devolve/lança cada item da lista, na ordem (o último se repete).
function fakeRequest(...outcomes) {
  const request = async () => {
    const outcome = outcomes[Math.min(request.calls++, outcomes.length - 1)];
    if (outcome instanceof Error) throw outcome;
    return outcome;
  };
  request.calls = 0;
  return request;
}

function fakeWait() {
  const wait = async (ms) => { wait.waited.push(ms); };
  wait.waited = [];
  return wait;
}

test('tenta de novo enquanto o servidor está iniciando (503) e devolve a resposta', async () => {
  const request = fakeRequest(httpError(503), httpError(503), 'lista');
  const wait = fakeWait();
  let retries = 0;

  const result = await loadWithRetry(request, { wait, onRetry: () => { retries += 1; } });

  assert.equal(result, 'lista');
  assert.equal(request.calls, 3);
  assert.equal(retries, 2);
  assert.deepEqual(wait.waited, RETRY_DELAYS_MS.slice(0, 2));
});

test('tenta de novo quando não vem resposta (falha de rede ou tempo esgotado)', async () => {
  const request = fakeRequest(new Error('Network Error'), 'lista');

  assert.equal(await loadWithRetry(request, { wait: fakeWait() }), 'lista');
  assert.equal(request.calls, 2);
});

test('não insiste em erro 4xx', async () => {
  const request = fakeRequest(httpError(404));

  await assert.rejects(loadWithRetry(request, { wait: fakeWait() }), /HTTP 404/);
  assert.equal(request.calls, 1);
});

test('desiste depois de cerca de um minuto de espera e lança o último erro', async () => {
  const request = fakeRequest(httpError(503));
  const wait = fakeWait();

  await assert.rejects(loadWithRetry(request, { wait }), /HTTP 503/);
  assert.equal(request.calls, RETRY_DELAYS_MS.length + 1);
  assert.equal(wait.waited.reduce((a, b) => a + b, 0), 60000);
});

test('para de pedir quando a tela é fechada durante a espera', async () => {
  const request = fakeRequest(httpError(503));
  let open = true;

  await assert.rejects(
    loadWithRetry(request, { wait: async () => { open = false; }, isActive: () => open }),
    /HTTP 503/
  );
  assert.equal(request.calls, 1);
});
