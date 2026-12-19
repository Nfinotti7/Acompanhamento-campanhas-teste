// Sessão do WhatsApp (Baileys) em arquivos, no lugar do useMultiFileAuthState da lib.
//
// Por que não usar o da lib: ele regrava cada arquivo por cima (writeFile direto). Se o
// Hostinger mata o processo no meio da gravação -- e mata, várias vezes por dia -- o
// arquivo fica pela metade, a chave daquele contato some e o WhatsApp passa a entregar
// mensagens que não dá pra abrir ("Bad MAC"): o número envia mas não recebe. Foi o que
// travou o Alma em 12/12 e de novo de 13/12 a 18/12/2026.
//
// Aqui cada gravação vai pra um arquivo temporário e só então troca de nome com o
// definitivo (rename é atômico): ou fica o arquivo antigo inteiro, ou o novo inteiro.
//
// canWrite: quem não é mais o dono da sessão (ver owner.json em baileysClient.js) não
// grava nada. Sem isso, o processo antigo, nos segundos até perceber que perdeu a vez,
// sobrescrevia as chaves que o processo novo acabou de gravar.
import { mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Fila por arquivo dentro do processo: leitura e gravação do mesmo arquivo nunca se cruzam.
const fileQueues = new Map();
function lockFor(filePath) {
  return {
    acquire: () => {
      const previous = fileQueues.get(filePath) || Promise.resolve();
      let release;
      const current = new Promise((resolve) => { release = resolve; });
      const chained = previous.then(() => current);
      fileQueues.set(filePath, chained);
      chained.then(() => { if (fileQueues.get(filePath) === chained) fileQueues.delete(filePath); });
      return previous.then(() => release);
    }
  };
}

const fixFileName = (file) => file?.replace(/\//g, '__')?.replace(/:/g, '-');

let tmpCounter = 0;
export async function writeFileAtomic(filePath, text) {
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}-${tmpCounter++}`;
  try {
    await writeFile(tmp, text);
    await rename(tmp, filePath);
  } catch (error) {
    await unlink(tmp).catch(() => {});
    throw error;
  }
}

export async function useSafeAuthState(folder, { canWrite = () => true, onSkip = () => {}, lib } = {}) {
  const { initAuthCreds, BufferJSON, proto } = lib || await import('@whiskeysockets/baileys');

  const folderInfo = await stat(folder).catch(() => null);
  if (folderInfo && !folderInfo.isDirectory()) {
    throw new Error(`${folder} existe e não é uma pasta`);
  }
  if (!folderInfo) await mkdir(folder, { recursive: true });

  const allowed = () => {
    if (canWrite()) return true;
    onSkip();
    return false;
  };

  const writeData = async (data, file) => {
    const filePath = join(folder, fixFileName(file));
    const release = await lockFor(filePath).acquire();
    try {
      await writeFileAtomic(filePath, JSON.stringify(data, BufferJSON.replacer));
    } finally {
      release();
    }
  };

  const readData = async (file) => {
    const filePath = join(folder, fixFileName(file));
    const release = await lockFor(filePath).acquire();
    try {
      return JSON.parse(await readFile(filePath, { encoding: 'utf-8' }), BufferJSON.reviver);
    } catch {
      return null;
    } finally {
      release();
    }
  };

  const removeData = async (file) => {
    const filePath = join(folder, fixFileName(file));
    const release = await lockFor(filePath).acquire();
    try {
      await unlink(filePath);
    } catch {
      // já não existia
    } finally {
      release();
    }
  };

  const creds = (await readData('creds.json')) || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          await Promise.all(ids.map(async (id) => {
            let value = await readData(`${type}-${id}.json`);
            if (type === 'app-state-sync-key' && value) {
              value = proto.Message.AppStateSyncKeyData.fromObject(value);
            }
            data[id] = value;
          }));
          return data;
        },
        set: async (data) => {
          if (!allowed()) return;
          const tasks = [];
          for (const category in data) {
            for (const id in data[category]) {
              const value = data[category][id];
              const file = `${category}-${id}.json`;
              tasks.push(value ? writeData(value, file) : removeData(file));
            }
          }
          await Promise.all(tasks);
        }
      }
    },
    saveCreds: async () => {
      if (!allowed()) return;
      await writeData(creds, 'creds.json');
    }
  };
}
