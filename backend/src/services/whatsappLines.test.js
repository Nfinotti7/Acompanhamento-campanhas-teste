import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineKey, parseLineKey, lineLabels, requestedLine } from './whatsappLines.js';

test('lineKey: linha 1 mantém o client_id, linha 2 vira "id-2"', () => {
  assert.equal(lineKey(9), 9);
  assert.equal(lineKey('9', 1), '9');
  assert.equal(lineKey(9, 2), '9-2');
});

test('parseLineKey volta o client_id e a linha', () => {
  assert.deepEqual(parseLineKey('9-2'), { clientId: 9, line: 2 });
  assert.deepEqual(parseLineKey('9'), { clientId: '9', line: 1 });
  assert.deepEqual(parseLineKey(9), { clientId: 9, line: 1 });
});

test('lineLabels só existe com o segundo número ligado', () => {
  assert.equal(lineLabels({ line2_enabled: false }), null);
  assert.equal(lineLabels(undefined), null);
  assert.deepEqual(lineLabels({ line2_enabled: true, line1_label: 'A', line2_label: null }), { 1: 'A', 2: 'Linha 2' });
});

test('requestedLine lê query ou corpo; o resto é linha 1', () => {
  assert.equal(requestedLine({ query: { line: '2' } }), 2);
  assert.equal(requestedLine({ query: {}, body: { line: 2 } }), 2);
  assert.equal(requestedLine({ query: { line: 'x' } }), 1);
  assert.equal(requestedLine({ query: {} }), 1);
});
