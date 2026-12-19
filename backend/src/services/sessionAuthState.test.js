import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { useSafeAuthState, writeFileAtomic } from './sessionAuthState.js';

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sessao-'));

test('grava e lê de volta creds e chaves, com Buffer', async () => {
  const dir = tmpDir();
  const a = await useSafeAuthState(dir);
  a.state.creds.me = { id: '5562@s.whatsapp.net' };
  await a.saveCreds();
  await a.state.keys.set({ session: { 'x:1': { chave: Buffer.from('abc') } } });
  const b = await useSafeAuthState(dir);
  assert.equal(b.state.creds.me.id, '5562@s.whatsapp.net');
  const got = await b.state.keys.get('session', ['x:1', 'nao-existe']);
  assert.deepEqual(Buffer.from(got['x:1'].chave), Buffer.from('abc'));
  assert.equal(got['nao-existe'], null);
});

test('valor nulo apaga a chave', async () => {
  const dir = tmpDir();
  const a = await useSafeAuthState(dir);
  await a.state.keys.set({ 'pre-key': { 1: { k: 1 } } });
  await a.state.keys.set({ 'pre-key': { 1: null } });
  assert.equal((await a.state.keys.get('pre-key', ['1']))['1'], null);
});

test('processo que não é mais o dono não grava nada', async () => {
  const dir = tmpDir();
  let dono = true;
  let avisos = 0;
  const a = await useSafeAuthState(dir, { canWrite: () => dono, onSkip: () => { avisos++; } });
  await a.state.keys.set({ session: { s: { v: 'novo' } } });
  dono = false;
  await a.state.keys.set({ session: { s: { v: 'velho' } } });
  a.state.creds.registered = true;
  await a.saveCreds();
  assert.equal((await a.state.keys.get('session', ['s'])).s.v, 'novo');
  assert.equal(fs.existsSync(path.join(dir, 'creds.json')), false);
  assert.equal(avisos, 2);
});

test('gravações simultâneas na mesma chave: conteúdo inteiro e nenhum arquivo temporário sobrando', async () => {
  const dir = tmpDir();
  const a = await useSafeAuthState(dir);
  await Promise.all(Array.from({ length: 20 }, (_, i) => a.state.keys.set({ session: { z: { i, pad: 'x'.repeat(5000) } } })));
  assert.equal(typeof (await a.state.keys.get('session', ['z'])).z.i, 'number');
  assert.deepEqual(fs.readdirSync(dir), ['session-z.json']);
});

test('writeFileAtomic substitui o arquivo existente', async () => {
  const dir = tmpDir();
  const file = path.join(dir, 'a.json');
  await writeFileAtomic(file, '{"v":1}');
  await writeFileAtomic(file, '{"v":2}');
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).v, 2);
  assert.deepEqual(fs.readdirSync(dir), ['a.json']);
});

test('arquivo corrompido (gravação antiga pela metade) é lido como ausente, sem derrubar', async () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'session-y.json'), '{"meio');
  const a = await useSafeAuthState(dir);
  assert.equal((await a.state.keys.get('session', ['y'])).y, null);
});
