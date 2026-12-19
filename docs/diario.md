# Diário do projeto — Acompanhamento de Campanhas (Further Ads)

> **Para a próxima sessão do Claude:** leia este arquivo inteiro antes de começar qualquer trabalho novo neste repositório. Ele existe porque o contexto de uma conversa se esgota, mas o trabalho continua — isso aqui é a continuidade entre uma sessão e outra.

## Como manter este diário

- Sempre que uma sessão estiver perto do limite de contexto, ou ao fechar um pedaço de trabalho significativo (uma feature, uma correção, uma decisão importante), adicione uma entrada nova no final da seção **Registro**, com data e: o que foi feito, o que ficou pendente, e qualquer decisão/trade-off que a próxima sessão precise saber pra não repetir perguntas já respondidas.
- Atualize a seção **Estado atual** pra refletir a realidade de agora — ela deve sempre responder rápido "o que está rodando em produção, o que falta, o que está bloqueado".
- Não apague nem reescreva entradas antigas do Registro — é um log cronológico, não um resumo vivo. Quem muda é o "Estado atual".
- Depois de atualizar o diário, faça commit (mensagem tipo `docs(diario): atualiza registro de progresso`). Não precisa perguntar antes de commitar só o diário.

## Convenções do projeto (pra não redescobrir toda vez)

- Backend Express (ESM) em `backend/src`, frontend React (Vite) em `frontend/src`. Monorepo servido junto pelo backend em produção.
- Banco: Postgres (Supabase), acesso via `backend/src/config/db.js` — placeholders `?` convertidos pra `$1,$2...` automaticamente. Schema evolui por `ALTER TABLE ADD COLUMN IF NOT EXISTS` no bloco aditivo de `initDb()`, nunca migração separada.
- Deploy: push pra `main` no GitHub (`Nfinotti7/Acompanhamento-campanhas-teste`) dispara auto-deploy no Hostinger pra `https://furtherads.online`. O pipeline roda `npm install`/build só na raiz usando o `package.json` da raiz (não o de `backend/`) — qualquer dependência nova do backend precisa ser adicionada também lá.
- 3 papéis de auth: `admin` (painel completo), `client` (painel só do próprio cliente), `staff` (PIN, usado só em `/caixa`). Padrão repetido em quase todo controller: `resolveClientId(req)` — admin pode passar `clientId` via query/body, client/staff ficam travados no próprio.
- `/caixa` é o app separado (`frontend/src/CaixaApp.jsx`, roteado por `window.location.pathname.startsWith('/caixa')` em `main.jsx`) usado pela equipe do restaurante/cliente via PIN — virou um mini-CRM estilo WhatsApp Web nesta sessão (ver Registro).
- Testes: `node --test` pra lógica pura/serviços (com fake-db por injeção de dependência quando toca banco mas é mockável). Não tem framework de teste de frontend — verificação manual via curl + queries diretas no Postgres de produção, e via Playwright contra os dois dev servers (`npm run dev:backend` na porta 5000, `npx vite` na porta 3000) apontando pro `.env` de produção.
- Convenção de commit: mensagens em português, 1 commit por pedaço logicamente coeso de trabalho, sempre terminando com `Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>`. Nunca faz push sem o usuário pedir explicitamente ("sobe", "da o deploy", etc.) — mas depois de pedir uma vez num pedaço de trabalho, costuma ser ok perguntar de novo a cada commit novo em vez de assumir autorização permanente.
- Specs/planos de features maiores ficam em `docs/superpowers/specs/YYYY-MM-DD-topico-design.md` e `docs/superpowers/plans/YYYY-MM-DD-topico.md` (convenção do skill `superpowers`).

## Estado atual

**07/12, "Servidor iniciando" reproduzido:** `www.furtherads.online` deu 503 por ~27 s enquanto `furtherads.online` respondia 200. A correção (`readyGate`) segue sem commit e sem deploy. Ver o último Registro.

**02/12, WHATSAPPS VOLTARAM (deploy 18:36, push `a3472f0..bee070c`).** Eram 6 de 6 fora do ar por 405; agora 5 reais `connected` e a Demonstração em `qr`. Causa provada: o WhatsApp recusa a versão embutida no Baileys 7.0.0-rc14 com 405 "Connection Failure" e os 6 ficam em loop de reconexão. Última mensagem gravada: madrugada de 01/12. A correção busca a versão atual do WhatsApp Web ao conectar (`services/waVersion.js`). Reiniciar o app NÃO resolve. Ver o último Registro.

**02/12, "Servidor iniciando" frequente: correção pronta, NÃO enviada.** O servidor passa a segurar o pedido até o banco ficar pronto (até 45 s) e as respostas trazem `X-Process`/`X-Process-Uptime`. Causa provável: processo que reinicia ou acorda do zero e leva ~35 s pra iniciar; ainda sem prova (faltam os logs do hPanel). Ver o último Registro. **Também sem commit:** script `backend/scripts/reset-admin-password.mjs` (senha do admin, 30/11).

**No ar desde 30/11 ~14:26 (push `c1e50e7..a3472f0`):** Balcão e Na Mesa tentam carregar a lista de restaurantes de novo por cerca de um minuto e depois mostram "Tentar novamente". **Falta conferir se os WhatsApps seguem conectados depois desse deploy.** Ver o último Registro.

**No ar desde 26/11 18:18 (push `146bae2`):** contatos de eventos no Balcão (ligado só na Giulí, histórico de 90 dias marcado), anúncio antigo e filtros de origem e de chegada no funil. Falta conferir as telas com login. Ver o último Registro.

**26/11, análise externa de "enxugamento" conferida no código: NÃO aprovada como pacote.** Há uma falha de segurança confirmada e ainda aberta (PIN sem limite de tentativas + `GET /api/credentials` sem `requireAdmin`). Ver o último Registro. **Decisão do usuário (26/11): deixar como está por enquanto e fazer as melhorias depois.** Não mexer sem ele pedir.

**No ar desde 26/11 14:44 (push `4568071..e05f925`): nomes estranhos e funil automático.** Nome de perfil com emoji ou caractere estranho não é usado por robô nem IA. O funil passa pra "Em atendimento" na 2ª resposta da casa e pra "Remarketing" depois de 5 dias parado. Ver Registro 2026-11-26. **Banco atual:** o que vale é o do `backend/.env.novo` (us-west-2); o `backend/.env` aponta pro banco antigo, que não autentica mais. **Redefinição de senha pelo admin: no ar desde 26/11 14:53** (push `74ddfd6`, tela Clientes → "Acessos dos clientes"); falta gerar a senha nova do `grupojf`. **Sem commit na árvore de trabalho:** 3 índices no `db.js` (já existem no banco atual) e `scripts/migrate-db.mjs`.

**Em produção (main, já deployado e confirmado no ar):**
- Tracking de campanhas Google Ads + Meta Ads, multi-cliente (Recreio, Alma Boutique Bar, Giulí Osteria, Malibu Sushibar), com suporte a cliente com múltiplas contas de anúncio / múltiplas Páginas do Facebook.
- WhatsApp: recebimento de mensagens via API oficial (Cloud API, webhook) **ou** via Baileys (WhatsApp Web não-oficial, conexão por QR code) — escolhido por cliente em `whatsapp_settings.connection_type`.
- CRM de WhatsApp completo: Funil estilo Kommo (etapas personalizadas por cliente, arrastar card, valor do negócio, tags, responsável; ver Fase 3) + Agenda + Conversas, anotações por contato, histórico unificado (mensagens + vendas + agendamento), editar/apagar venda lançada, apagar contato/lead.
- `/caixa`: shell estilo WhatsApp Web (rail de ícones à esquerda: Conversas/Funil/Agenda), login persistente (localStorage, não desloga no F5), atualização em tempo real via Server-Sent Events (mensagem nova aparece sozinha, sem precisar recarregar).
- Toda mensagem real (texto, foto, áudio, figurinha, documento, localização) cria/atualiza o contato — só reação (emoji a outra mensagem) é ignorada.

**Em produção desde 2026-10-16 (push `c40a53d`; confirmado no ar: `/namesa`, manifestos, `sw.js`, `/api/staff/restaurants?product=waitlist`):**
- **Na Mesa**: fila de espera de restaurante pelo WhatsApp, produto separado da dashboard (tela `/namesa` pra recepcionista, robô no WhatsApp). Primeiro cliente: **Mercearia** (cliente novo, só fila). Ver Registro 2026-10-15.
- **Os 3 apps (Further Ads `/`, Caixa `/caixa`, Na Mesa `/namesa`)**:
  - Layout próprio pra celular, tablet e PC.
  - Tema claro/escuro nas cores da Further (marinho `#000D30` + turquesa `#0097B2`), com as logos da Further.
  - Cada app é instalável como PWA, com ícone próprio. Ver Registro 2026-10-16. O Further mora em `/painel` (a raiz redireciona) desde 2026-10-17, pra o escopo dele não engolir o Caixa e o Na Mesa.
- Falta: cadastrar a Mercearia de verdade, testar a fila com celular real e instalar os PWAs num Android e num iPhone de verdade.
- **Relatório do dia do Na Mesa** (desde 2026-10-18, commit `f9d3507`): aba Relatório no `/namesa`, últimos 7 dias, planilha e impressão. Entradas com mais de 7 dias são apagadas sozinhas. Ver Registro 2026-10-18.

**Data de início dos dados (19/10, commit `761919f`, não enviado):** Alma, Giulí e Malibu só a partir de 05/10/2026. Falta o deploy e salvar a data nos 3 clientes. O Google do Alma está bloqueado: o refresh token do Google venceu (o sync do Recreio também para) e falta o customer ID do Alma. Ver Registro 2026-10-19.

**Reservas pelo WhatsApp: no ar desde 21/10 15:36** (push `7c5f1a4`, que levou junto os commits pendentes de 19/10: data de início e login de grupo). Malibu ligado (`reservations_enabled`, mesas 2×2/2×4/2×6, turnos do spec, robô ligado, plano B desligado). Falta do usuário: conectar o número novo dos anúncios no Caixa do Malibu (WhatsApp → trocar número), deixar sem saudação/ausência automática, e o teste real. Ver Registro 2026-10-21.

**No ar desde 22/10 19:40 (push `e27a6af`):** ponte entre processos pelo banco (qualquer processo envia; provável causa do antigo "standby depois de deploy"), tipos de mensagem do WhatsApp, bolinha + notificações push, sincronização de campanhas em segundo plano, lista do Balcão no celular e **Caixa → Balcão (`/balcao`)**. O deploy reconectou sozinho, sem restart. Ver Registro 2026-10-22. Já aconteceu 3 vezes (14/10, 16/10, 18/10): o processo antigo continua dono da sessão e o novo fica em `standby` até alguém reiniciar o app no hPanel. Ver Registro 2026-10-18 (continuação).

**Branch `feat/reservas-mudar` (23/10, não enviada):** o robô muda dia e horário de uma reserva marcada (MUDAR) e corrige o nome completo mandado na hora do resumo. Também tem a chave "WhatsApp só roda em anúncio" no cadastro do cliente e guarda o cartão de anúncio não reconhecido. Falta o deploy e ligar a chave no Malibu. Ver Registro 2026-10-23. Desde 26/10 a branch também tem as **respostas automáticas do Balcão** (cardápio, preços, horário, localização). Falta gravar os textos do Malibu e mudar a sexta pra jantar às 17h (`save-malibu-info.mjs`, foi bloqueado pelo modo auto). Ver Registro 2026-10-26.

**Anexos no Balcão: no ar desde 31/10 14:03** (push `b14d84a`): anexar arquivos (cardápio, fotos, PDF) na conversa. Falta o teste real, incluindo um arquivo de ~5 MB pra ver o limite do proxy do Hostinger. Ver Registro 2026-10-31.

**Lembrete, avaliação pós-visita e resumo do dono (03/11, commit local, não enviado):** tudo pelo Baileys, desligado por padrão (liga em Balcão → Reservas → Configurar). Falta o deploy, ligar no Malibu e cadastrar o link do Google e o WhatsApp do dono. Ver Registro 2026-11-03.

**Segunda leva (03/11, não enviada):** ranking de criativos e no-show por campanha, tempo de resposta e alertas de campanha no Dashboard WhatsApp; alertas no WhatsApp da agência; lista de espera de vaga (AVISAR); arquivos salvos do Balcão. Tudo desligado por padrão onde é automático. Ver Registro 2026-11-03 (continuação).

**No ar desde 03/11 14:11 (push `59c7211`):** lembrete, avaliação pós-visita, resumo do dono, ranking de criativos, tempo de resposta, alertas de campanha, lista de espera de vaga e arquivos salvos do Balcão. Tudo desligado por padrão onde é automático; o usuário liga em Balcão → Reservas → Configurar.

**Terceira leva (03/11, no ar, push `d414af8`; SQL verificado no Postgres real em transação desfeita; guia de onde achar cada coisa em `docs/novidades-2026-11-03.md`):** painel do dono (+ relatório mensal imprimível), valor da comanda → venda → ROAS, conversão offline do Google, fora do horário, perguntas frequentes, implantação, unidades, sazonalidade e o clube de fidelidade (**desligado**, a combinar com o cliente). Ver Registro 2026-11-03 (terceira leva).

**Mercearia trocando de número (18/10):** sessão resetada, status `qr`. Falta o usuário escanear com o número novo, trocar o "WhatsApp do restaurante" no Configurar e reimprimir o QR da porta. **Baixa prioridade** (usuário, 19/10): a Mercearia ainda está testando com números diferentes (primeiro o do gerente, depois o da atendente) e pode trocar de novo. Trocar de número é rotina, não um problema a resolver.

**Contatos de eventos + CTR no gráfico (10/11, não enviado):** card e coluna de contatos de eventos (cliques no WhatsApp 4052) e CTR no lugar de Conversões no padrão do gráfico, só nesta semana. Ver Registro 2026-11-10 (noite).

**ATUALIZAÇÃO 18/11 — Atendente com IA (Maria) no Malibu:** em produção desde 17–18/11 (modo teste, 3 números, pausa geral **ligada** até alguém clicar "Retomar" no Balcão). Piloto de uma semana pronto na branch `feat/ia-piloto` (não enviada): a IA só atende leads de anúncio, o Gemini nunca vê telefone/CPF/CNPJ/e-mail, e há relatório. Ver Registro 2026-11-18 (piloto). O parágrafo abaixo é o histórico da primeira versão.

**Transcrição de áudio (19/11, branch `feat/transcricao-audio`, commit `78fc673`, não enviada):** botão "Transcrever" no Balcão e leitura de áudio pela IA (só quando ela está atendendo). Falta conferir o SQL no Postgres real e testar com áudio de verdade. Ver Registro 2026-11-19 (tarde).

**Atendente com IA (Gemini) no Balcão (17/11, branch `feat/atendente-ia`, não enviada, desligada por padrão):** código pronto e testado (606 testes), com Gemini real só em simulação. Falta: push, `GEMINI_API_KEY` (e opcional `GEMINI_MODEL`) nas variáveis do Hostinger, ligar em Balcão → Reservas → Configurar com o número de teste do usuário e conversar pelo celular. Spec `docs/superpowers/specs/2026-11-17-atendente-ia-malibu-design.md`, plano `docs/superpowers/plans/2026-11-17-atendente-ia-malibu.md`. Ver Registro 2026-11-17 (IA).

**Google (10/11):** refresh token renovado nos clientes 5 e 7; provável app OAuth em "Testing" (vence a cada ~7 dias), publicar em Production. Ver Registro 2026-11-10 (tarde).

**Scripts de token** (`backend/scripts/`: `get-meta-long-lived-token.js`, `update-google-token-db.js`, `update-meta-token-db.js`, `validate-google-token.js`, opção `OUTPUT_FILE` no `get-google-refresh-token.js`) e o `AGENTS.md` (cópia do CLAUDE.md pro Codex) foram commitados em 21/10 a pedido do usuário. Nenhum tem segredo: leem tudo de variável de ambiente ou arquivo local.

**Pendente / bloqueado (não é trabalho meu, é ação do usuário):**
- Vincular Google Ads de Alma, Giulí e Malibu à MCC da agência — precisa ser feito manualmente pelo usuário na interface do Google Ads.
- **Google Ads do Malibu e da Giulí (27/10):** a conta pediu verificação e o usuário não conseguiu vincular nem dar acesso de admin; o Google pede esperar 7 dias pra tentar de novo (até ~03/11). Enquanto isso os números entram por **importação de CSV** (Chaves e APIs → aba Google → "Importar CSV do Google Ads", só admin). Ver Registro 2026-10-27. Meta dos dois funciona normal.
- WhatsApp oficial (Cloud API) do Malibu está bloqueado por verificação de negócio + cartão de pagamento recusado na Meta. Baileys é o caminho interino enquanto isso não resolve — usuário pretendia migrar pra oficial "essa semana" (dito em 2026-10-12).

**Em aberto / observar:** (RESOLVIDO: a sessão agora fica em `~/.further_baileys_sessions` e sobreviveu ao deploy d214a9e sem pedir QR.) Histórico: a conexão Baileys do Malibu já caiu uma vez (precisou escanear QR de novo) durante os testes em 2026-10-13. Adicionado reconexão automática na subida do servidor (ver Registro), mas ainda não está confirmado se a causa era só "processo reiniciou" (resolvido agora) ou "sessão em disco se perde a cada deploy" (não resolvido, precisaria investigar se `.baileys_sessions/` sobrevive aos deploys do Hostinger). Se a conexão cair de novo logo após um deploy, é esse segundo caso.

Também corrigido nesse mesmo dia: `wa_id` gravado errado quando o WhatsApp usa LID (ver Registro) — se o usuário relatar mais contatos com número "estranho"/muito longo que não recebem resposta, é esse bug (já corrigido, mas contatos criados *antes* da correção continuam quebrados até serem apagados e recriados).

**Em teste agora:** usuário está testando o `/caixa` do Malibu em uso real.

**Roadmap combinado com o usuário (2026-10-13), em ordem — referência: prints do Tintim + `BLUEPRINT_atribuicao_furtherads.md` que o usuário mandou:**
1. ✅ **Conversa de verdade** — som de mensagem nova, foto do lead, abrir imagem, ouvir áudio, vídeo/documento (ver Registro).
2. ✅ **Atribuição estilo Tintim** (ver Registro 2026-10-13, Fase 2) — validar assinatura do webhook (`X-Hub-Signature-256`, hoje qualquer um consegue mandar mensagem falsa), resolver `ad_id` → conta/campanha/conjunto/anúncio via Marketing API (credenciais Meta por cliente já existem), painel "Informações da conversa" com método de rastreamento, origens Meta/Google/Outras/Não rastreada, dashboard de conversas (total, % rastreadas, gráfico por dia por origem, funil, vendas/faturamento).
3. ✅ **CRM estilo Kommo** (ver Registro 2026-10-13, Fase 3) — o usuário escolheu: etapas personalizadas por cliente + arrastar cards; valor do negócio no card (soma por coluna); tags e responsável. (Tarefas/lembretes ficaram de fora por enquanto.) Substitui as 6 etapas fixas calculadas; cada etapa já preparada pra mapear um evento de conversão (Contact/Schedule/Purchase).
4. ✅ **Link Rastreável + CAPI** (ver Registro 2026-10-13, Fase 4; falta validar com pixel real) — link próprio que captura UTM/fbclid e redireciona pro `wa.me` com token; disparo dos eventos por etapa pra Meta/Google com log.
- O blueprint propunha criar tabelas novas (`contatos`, `mensagens`...) — **não fazer isso**: as equivalentes já existem (`whatsapp_contacts`, `whatsapp_messages`, `real_conversions`). Estender, não duplicar.
- ~~Baileys nunca recebe `referral`~~ **ERRADO, corrigido em 2026-10-13**: pelo QR code a primeira mensagem de quem clicou em anúncio CTWA traz `contextInfo.externalAdReply` (`sourceId` = ad id, `ctwaClid`), e agora é lido (ver Registro). O que o Baileys não pega é origem fora de anúncio Meta (Google, orgânico); isso é o Link Rastreável (Fase 4).

## Registro

### 2026-10-13 — Sessão longa: CRM de WhatsApp completo, redesign do /caixa, tempo real

Resumo do que essa sessão cobriu, do início ao fim (sessão muito longa, compactada uma vez no meio):

1. **Renovação de credenciais Google/Meta** (Recreio) — tokens regerados e guardados corretamente, incluindo setup da Meta Ads CLI via WSL/Ubuntu.
2. **Funil WhatsApp + Agenda** (feature original, antes do CRM) — 6 etapas calculadas automaticamente (`computeStage` em `backend/src/services/whatsappStage.js`), view de agenda, integração com `/caixa` pra lançar venda/agendamento.
3. **Correção de credenciais multi-cliente** — Alma, Giulí e Malibu não apareciam ("sem credenciais"); corrigido bug de `page_id` placeholder causando classificação errada de campanha em conta de anúncio compartilhada, e implementado suporte a múltiplas contas de anúncio / múltiplas Páginas por cliente (valores separados por vírgula).
4. **Setup do WhatsApp do Malibu** — guiado passo a passo pela Cloud API oficial, bloqueado em "WABA inelegível pra mensagens pagas" (precisa verificação de negócio + cartão, que foi recusado repetidamente). Usuário pediu alternativa não-oficial.
5. **Baileys como alternativa** — implementado `connection_type` por cliente (`cloud_api` | `baileys`), com QR code, testado ponta a ponta com conexão real.
6. **Correções de deploy** — 503 causado pelo pipeline só rodando `npm install` na raiz (faltavam `baileys`/`qrcode` lá); 3 vulnerabilidades de `npm audit` corrigidas.
7. **Bug real de PIN** — `INSERT ... ON CONFLICT DO UPDATE` com `access_token = null` na lista de VALUES violava NOT NULL mesmo o COALESCE nunca usando esse null; corrigido separando INSERT-se-novo de UPDATE-se-existente.
8. **CRM de verdade** — o usuário pediu pra `/caixa` deixar de ser só um funil read-only e virar um CRM real (referência: Kommo/amoCRM). Spec e plano escritos (`docs/superpowers/specs/2026-10-12-whatsapp-crm-design.md`, `docs/superpowers/plans/2026-10-12-whatsapp-crm.md`), implementados em 7 tarefas:
   - 3 colunas novas em `whatsapp_contacts`: `notes`, `manual_stage`, `manual_stage_set_at`.
   - Etapa manual com override: `PATCH /api/whatsapp/contacts/:id/stage`, limpo automaticamente em 4 pontos de gravação (mensagem nova via Baileys/webhook, resposta enviada, agendamento marcado, venda lançada) — regra "evento real sempre vence".
   - Anotações: `PATCH /api/whatsapp/contacts/:id/notes`.
   - Histórico unificado: `GET /api/whatsapp/contacts/:id/timeline` (mensagens + vendas + agendamento, ordenado por data).
   - `ContactDetailPanel.jsx` — componente reaproveitável (conversa + histórico + anotações + mover etapa + lançar venda/agendamento), usado tanto no `/caixa` quanto em modal nas páginas admin de Funil/Agenda.
   - **Bug real pego na implementação**: `ContactDetailPanel` não passava `clientId` nas chamadas — funcionava no `/caixa` (token de staff já tem clientId fixo) mas quebrava no admin (token não tem clientId fixo, precisa vir explícito). Corrigido threading `clientId` como prop opcional.
9. **Redesign do `/caixa`** — usuário mostrou prints do WhatsApp Web pedindo que o layout parecesse de verdade com ele: rail de ícones fixo à esquerda (Conversas/Funil/Agenda) em vez de 3 botões em cima, e o Funil virou kanban horizontal de verdade (colunas lado a lado, como o admin já fazia) em vez de lista empilhada.
10. **Pedidos de produção real** (usuário testando no Malibu):
    - Mensagem nova não aparecia sozinha na tela → implementado **Server-Sent Events**: `backend/src/services/sseHub.js` (pub/sub em memória, puro/testável), rota `GET /api/whatsapp/events` (autenticada via query param `token`, já que `EventSource` não manda headers customizados), broadcast disparado em `ingestWhatsAppEvent` (cobre Baileys + webhook oficial) e em `replyToConversation`. Frontend abre uma conexão só em `CaixaApp.jsx` e repassa pros componentes via prop `lastEvent`.
      - **Bug real pego aqui**: `clientId` chegava como `string` da query string (SSE) mas como `number` do banco (ingest) — como `sseHub` usava `Map` puro, "5" e 5 eram chaves diferentes e o broadcast nunca chegava. Corrigido normalizando a chave pra `String(clientId)` dentro do `sseHub`.
    - F5 derrubava a sessão do `/caixa` → login agora persiste em `localStorage` (`caixa_token`, `caixa_restaurant`), com botão "Sair" explícito no rail e interceptor que desloga sozinho se o token expirar (401/403).
    - Nem toda mensagem virava contato → `isUsableMessage` (Baileys) e `parseWhatsAppWebhook` (Cloud API) descartavam mensagens sem texto reconhecido (foto sem legenda, áudio, figurinha, documento, localização). Corrigido: qualquer mensagem de conteúdo real cria/atualiza o contato, com rótulo legível quando não há texto (`📷 Imagem`, `🎤 Mensagem de voz`, etc.) — só reação (emoji) continua sendo ignorada.
11. **Editar/apagar venda, apagar contato** — não existia nada disso. Adicionado `PATCH`/`DELETE /api/whatsapp/conversions/:id` (editar valor inline na aba Histórico, com ícone de lápis/lixeira) e `DELETE /api/whatsapp/contacts/:id` (apaga contato inteiro, com confirmação — mensagens cascateiam via FK, vendas já lançadas ficam preservadas pro histórico financeiro só perdendo o vínculo com o contato, que é o comportamento que o schema já tinha via `ON DELETE SET NULL`).

**Todos os commits dessa sessão (do mais antigo pro mais recente, todos já no `main` e deployados):**
`9957668` (spec CRM) → `3de4033` (plano CRM) → 7 commits de implementação do CRM → `9b85284` (redesign /caixa) → `52a6864` (SSE + persistência + cobertura de tipo de mensagem) → `2bed533` (editar/apagar venda e contato).

**O que eu não cheguei a fazer / vale considerar depois:**
- Não existe lista de vendas por cliente no painel admin (só total agregado em "WhatsApp & Conversões") — se o usuário pedir, cada venda hoje só aparece no Histórico por contato.
- `CaixaFunilView` (usado no `/caixa`) e `WhatsAppKanbanPage`/`WhatsAppAgendaPage` (admin) são componentes separados que duplicam estrutura parecida — nenhum problema por enquanto, mas se crescerem mais pode valer unificar.

### 2026-10-13 (continuação) — Diário criado + bug real: conexão Baileys caindo

- Usuário pediu esse diário (este arquivo) e um `CLAUDE.md` na raiz apontando pra ele, pra qualquer sessão futura carregar automaticamente.
- **Durante o teste real no Malibu, surgiu um bug ao vivo**: mensagens chegavam, mas responder pelo `/caixa` não funcionava. Diagnosticado direto em produção via `GET /api/whatsapp/baileys/status?clientId=9` → retornou `status: "qr"`, ou seja, a conexão Baileys do Malibu tinha caído e estava esperando escanear o QR de novo (`sendViaBaileys` recusa enviar quando `status !== 'connected'`).
  - **Causa raiz**: `connectClient(clientId)` só era chamado a partir de `getBaileysStatus` (disparado quando alguém abre a página "Chaves e APIs" com aquele cliente selecionado). Depois de qualquer restart do processo (deploy, crash), a conexão Baileys simplesmente não existia em memória até alguém abrir aquela página manualmente — enquanto isso, nenhuma mensagem nova entrava e nenhuma resposta saía, sem nenhum aviso na tela.
  - **Correção**: nova função `reconnectAllBaileysClients()` em `backend/src/services/baileysClient.js` (testada com `node --test`, injeção de `db`/`connect` fake) — consulta todo `client_id` com `connection_type = 'baileys'` em `whatsapp_settings` e chama `connectClient` pra cada um. Chamada automaticamente na subida do servidor (`server.js`, depois do `app.listen`), sem bloquear o boot nem derrubar o servidor se algum cliente falhar ao reconectar.
  - Isso resolve o caso "processo reiniciou mas a sessão salva em disco ainda era válida" (reconecta sozinho, sem precisar de QR). **Não resolve** o caso em que a sessão foi de fato invalidada pelo WhatsApp (ex: pasta `.baileys_sessions/<id>` apagada pelo deploy, ou desvinculado pelo celular) — nesse caso ainda precisa escanear o QR manualmente de novo na página "Chaves e APIs".
  - Ainda não confirmado: se a pasta `.baileys_sessions` sobrevive aos deploys do Hostinger ou não. Se o problema voltar a acontecer logo depois de um deploy (não só depois de um tempo parado), isso aponta pra pasta sendo apagada — nesse caso a solução seria outra (persistir a sessão em outro lugar que não seja o disco local do app, ou confirmar com o suporte do Hostinger se dá pra marcar esse diretório como persistente entre deploys).
- **Segundo bug ao vivo, mesmo incidente**: depois de reconectar o Baileys, o usuário ainda via "Erro ao enviar mensagem" ao tentar responder um contato específico. Causa: o `wa_id` desse contato era um **LID** do WhatsApp (`145517938012378`, 15 dígitos — não é um número de telefone real). O WhatsApp às vezes expõe a identidade de quem manda mensagem como um LID (id interno opaco, usado por privacidade/nos testes mais recentes do protocolo) em vez do número, e o Baileys separadamente expõe o número real em `key.remoteJidAlt` quando isso acontece — nosso código só lia `key.remoteJid`, então gravava o LID como se fosse o número, e enviar resposta pra um LID falha.
  - **Correção**: `extractWaId` em `backend/src/services/baileysMapper.js` agora prefere `remoteJidAlt` quando `remoteJid` termina em `@lid` (testado: `baileysMapper.test.js`, 15 testes). Vale pra mensagem recebida nova daqui pra frente — **não corrige contatos já gravados errados antes dessa correção**.
  - 2 contatos de teste do próprio usuário ("Nicolas Finotti", "Ana Carolina Finotti", client_id 9/Malibu) já tinham sido gravados com LID — apagados em produção (confirmado com o usuário antes, incluía 2 vendas de teste vinculadas ao "Nicolas Finotti"). Se aparecer de novo um contato com número esquisito/muito longo (bem mais que os ~13 dígitos normais de um wa_id) que não recebe resposta, é o mesmo bug numa mensagem que chegou antes dessa correção — a solução é apagar o contato (botão já existe no Histórico) e deixar a próxima mensagem dele recriar certo.
- **Terceiro bug ao vivo, mesmo incidente**: depois do fix de reconexão automática, o usuário mandou mensagens de teste que simplesmente não apareciam em lugar nenhum — nem contato novo, nem mensagem, nada no banco. Status da conexão ficou preso em `"connecting"` por mais de 20s.
  - **Causa raiz — eu mesmo introduzi**: `connectClient` tinha um guard `if (state.sock) return state` ANTES de dois `await` (import dinâmico da lib + leitura da sessão em disco) que só depois seta `state.sock`. Isso deixa uma janela onde duas chamadas concorrentes pro mesmo `clientId` passam as duas pelo guard e cada uma abre o PRÓPRIO socket Baileys, autenticando duas vezes com a MESMA sessão ao mesmo tempo — exatamente o cenário que o comentário original do arquivo já alertava que quebra a conexão (só que entre duas *instâncias* do backend; aqui foi entre duas *chamadas* dentro do mesmo processo). A reconexão automática na subida do servidor (chamada recém-adicionada) colidiu com minhas próprias chamadas de diagnóstico (`getBaileysStatus` via curl) rodando quase ao mesmo tempo.
  - **Correção**: `connectClient` agora guarda uma `connectPromise` em andamento no estado do cliente — uma segunda chamada concorrente espera a MESMA tentativa em vez de abrir outra. Teste de regressão em `baileysClient.test.js` (`Promise.all` com duas chamadas simultâneas, confirma que `makeWASocket` só é chamado uma vez).
  - Pra desempacar o estado já travado em produção, bastou o próprio deploy dessa correção reiniciar o processo (zera o Map em memória). Se isso acontecer de novo (status preso em "connecting" por muito tempo), o jeito mais rápido de destravar é reiniciar o processo pelo hPanel do Hostinger (botão "Restart" do Node.js App) — não tem endpoint pra forçar reset de uma conexão travada ainda.
- **Quarto bug ao vivo, mesmo incidente**: depois do fix da corrida, o status ficou preso em `"connecting"` de novo (não era só a corrida — a corrida explicava uma ocorrência, essa foi outra, numa reconexão limpa sem concorrência nenhuma). Ficou mais de 40s parado, nunca virando `'open'` nem `'qr'` nem `'close'` — provavelmente o handshake com o WhatsApp travou silenciosamente (possível throttling do lado do WhatsApp por causa dos vários reconnects seguidos de hoje — ainda sem certeza).
  - **Correção**: `connectClient` agora detecta quando o socket atual está preso em `'connecting'` há mais de 30s (`STALE_CONNECTING_MS`) e descarta sozinho (`sock.end(...)`) pra tentar de novo do zero, em vez de ficar preso pra sempre — antes disso o guard `if (state.sock) return state` fazia qualquer chamada nova só devolver o mesmo estado travado. Testado com relógio fake injetado via `deps.now` (`baileysClient.test.js`).
  - Isso é autocura de verdade: não precisa mais de restart manual pelo hPanel quando a conexão emperra no meio do handshake (só continua precisando de restart manual se o processo inteiro travar/cair, o que é outra coisa).
- **Quinto bug ao vivo, mesmo incidente — a causa raiz de verdade**: usando o debug temporário (revertido logo abaixo), o erro real era `"Conexão WhatsApp (Baileys) não está ativa para este cliente."`, mesmo com `GET /api/whatsapp/baileys/status` reportando `"connected"` segundos antes. Causa: **o mesmo bug de tipo já corrigido no `sseHub.js` (SSE) existia também no `connections` Map de `baileysClient.js`**, e eu não tinha generalizado a correção pra lá. `client_id` chega como `number` quando vem do Postgres (reconexão automática na subida, lê direto de `whatsapp_settings`) e como `string` quando vem de query string/corpo de requisição (`getBaileysStatus`, `replyToConversation`) — `"9"` e `9` viravam DUAS entradas diferentes no Map. A reconexão automática abria um socket "fantasma" numa chave numérica (nunca escaneado, por isso nunca conectado de verdade), enquanto o QR que o usuário escaneava ficava registrado na chave string — e enviar mensagem, que lia pelo tipo numérico (vindo do corpo JSON), batia na conexão fantasma errada.
  - **Correção**: `normalizeClientId` (`String(clientId)`) aplicado em todo acesso ao Map (`getOrInitState`, `getConnectionState`, `sendViaBaileys`) — igual já tinha sido feito em `sseHub.js`. Teste de regressão novo confirma que abrir a conexão com `clientId` number e consultar/enviar com `clientId` string batem na mesma entrada.
  - **Licão pra próxima sessão**: sempre que alguém usar `client_id` como chave de `Map`/objeto em memória neste projeto, normalizar o tipo (`String(...)`) de cara — esse bug já apareceu duas vezes (SSE e Baileys) por causa da mesma causa estrutural (`client_id` do Postgres é number, mas de query string/JSON pode chegar como string dependendo de onde foi lido).
  - Debug temporário (`detail`/`stack` do erro na resposta de `POST /api/whatsapp/conversations/:id/reply`) **já revertido** no mesmo commit — não ficou exposto em produção além do necessário pra diagnosticar.
- **Sexto bug ao vivo, mesmo incidente — depois do fix do bug de tipo**: mesmo sem nenhum deploy novo, a conexão passou a abrir e cair sozinha repetidamente (~5s conectado, volta pra "connecting", de novo e de novo). Causa, confirmada via log temporário (`lastDisconnectReason` exposto em `getConnectionState`): `statusCode: 440, message: "Stream Errored (conflict)"` — o WhatsApp detectando duas tentativas de conexão usando a mesma sessão quase ao mesmo tempo. O código reconectava **imediatamente** depois de qualquer queda (`if (!loggedOut) connectClient(...)`, sem atraso nenhum) — rápido demais pro servidor do WhatsApp processar que a conexão anterior já caiu, criando um ciclo: cai → reconecta na hora → WhatsApp ainda vê a sessão "em uso" → conflito 440 → cai → reconecta na hora de novo → ...
  - **Correção**: reconexão automática depois de queda (não-logout) agora espera `RECONNECT_DELAY_MS` (5s) antes de tentar de novo, em vez de imediatamente. Testado com `setTimeout` fake injetado via `deps.setTimeout` (`baileysClient.test.js`) — confirma que não reconecta na hora, só quando o atraso "passa".
  - O log de diagnóstico (`lastDisconnectReason` no `getConnectionState`, mais um `console.error` no log do servidor a cada queda) **ficou no código** (não é debug temporário de verdade, é visibilidade operacional útil) — se a conexão cair nesse ou em outro `statusCode` de novo, dá pra ver o motivo direto pela rota de status sem precisar de outro deploy.
  - **Resumo de todo o incidente de hoje** (pra quem ler depois): 1 causa real de queda (processo reiniciava e ninguém reconectava — resolvido com reconexão automática), que ao ser corrigida expôs 2 bugs novos que eu mesmo introduzi nela (corrida entre chamadas concorrentes; `clientId` number vs string como chave de Map — a mesma classe de bug 2 vezes, SSE e Baileys), mais 1 bug pré-existente nunca visto antes (LID do WhatsApp sendo gravado como wa_id), mais 1 comportamento do próprio WhatsApp (conflito 440 por reconectar rápido demais) que só apareceu por causa de tantos reconnects seguidos tentando corrigir os outros bugs. Lição maior: cada correção de um bug de conexão ao vivo força um restart, e cada restart é uma nova chance de expor o próximo bug — vale testar mais synthetically (unit test) antes de depender só de reproduzir em produção quando der pra evitar.

### 2026-10-13 (continuação) — Fase 1 do roadmap: mídia, foto do lead e som

- Depois das correções do Baileys, o Malibu ficou estável (só quedas normais que reconectam sozinhas, sem QR).
- **Mídia**: tabela nova `whatsapp_media` (BYTEA no Postgres, **não** no disco do Hostinger, que pode sumir em deploy; toda mídia pertence a um contato e cai junto em cascata se ele for apagado). `whatsapp_messages` ganhou `media_id`, `media_type` (`image|video|audio|document|sticker`) e `media_filename`. O download acontece em `ingestWhatsAppEvent` só quando a mensagem é **nova** (reenvio do webhook não baixa de novo), com limite de 15 MB (`MAX_MEDIA_BYTES`). Se o download falhar, a mensagem é gravada mesmo assim e a tela mostra "Mídia indisponível".
  - Baileys: `downloadMediaMessage` no handler `messages.upsert`. Cloud API: `downloadCloudMedia` (Graph `/{media_id}` → URL temporária → arquivo, as duas chamadas com o token), ligado no webhook controller.
  - Servida em `GET /api/whatsapp/media/:id`, autenticada por `?token=` (o `<img>`/`<audio>` não mandam header) e escopada por `client_id`.
- **Foto de perfil**: `profilePicture.js` verifica no máximo 1x por dia por contato (`profile_pic_checked_at`), troca a antiga e apaga a anterior. **Só funciona no Baileys**: a Cloud API oficial não expõe foto de contato, e aí o avatar fica com as iniciais.
- **Frontend**: `components/whatsappMedia.jsx` (`mediaUrl`, `Avatar`, `MessageMedia`, `ImageLightbox`). Avatar na lista do `/caixa` e no cabeçalho do painel. Imagem abre ampliada, áudio/vídeo com player, documento com link de download. A conversa rola sozinha pra mensagem mais nova.
- **Som**: `components/notificationSound.js` (Web Audio, sem arquivo). Toca em todo evento SSE `inbound` no `/caixa`. Navegador só libera áudio depois do 1º clique na página: se a sessão voltou sozinha do localStorage, o som só toca depois de um clique.
- **2 bugs do login persistente (feito antes) achados testando**: (1) token salvo já expirado deixava a tela vazia em vez de voltar pro PIN, porque o interceptor de 401/403 era registrado num `useEffect` do pai, e os filhos fazem a 1ª requisição antes; (2) PIN errado (o backend responde 401) era tratado como sessão expirada e jogava de volta pra lista de restaurantes. Corrigido: interceptor no nível do módulo e só age se já existe sessão (header `Authorization` setado).
- **Convenção nova pra testar local**: `BAILEYS_AUTOCONNECT=false node src/server.js` desliga a reconexão automática do Baileys, pra rodar o backend local contra o banco de produção sem abrir uma sessão de WhatsApp paralela à do servidor.
- Não testado com mídia real do WhatsApp (só com mídia inserida direto no banco, já que local não tem sessão): confirmar com o usuário mandando foto/áudio de verdade pro Malibu depois do deploy.
- **Causa de verdade do "QR a cada deploy" (resolvida)**: o Hostinger sobe cada deploy numa pasta nova (`/home/u927520009/domains/furtherads.online/hbuilds/versions/<id>/nodejs/`, visível no stack trace de um erro). A sessão do Baileys ficava em `process.cwd()/.baileys_sessions`, ou seja, dentro dessa pasta versionada, e sumia a cada deploy. Agora fica em `~/.further_baileys_sessions` (home da conta, persiste entre deploys; dá pra sobrescrever com `BAILEYS_SESSIONS_DIR`). Depois desse deploy ainda precisa de 1 QR (a sessão atual estava na pasta antiga); daí em diante deploy não deve mais pedir QR. Se voltar a pedir depois de um deploy, a home não está persistindo e o próximo passo é guardar a sessão no Postgres.

### 2026-10-13 (continuação) — Fase 2 do roadmap: atribuição e Dashboard WhatsApp

- **Assinatura do webhook**: `utils/metaSignature.js` confere `X-Hub-Signature-256` (HMAC-SHA256 do corpo cru com `META_APP_SECRET`). O `express.json` guarda o corpo cru em `req.rawBody`. Sem a variável configurada, o webhook recusa tudo (503, fail closed). **Depende do usuário configurar `META_APP_SECRET` no ambiente do Hostinger** (App Secret do app do WhatsApp em developers.facebook.com → app → Configurações → Básico) antes de qualquer cliente usar a API oficial. Hoje nenhum cliente usa (Malibu é Baileys e o Recreio só tem dados de teste com `PHONE_123`).
- **Anúncio → campanha**: `services/metaAdResolver.js` resolve `ad_id` (vindo do `referral`) em conta/campanha/conjunto/anúncio pela Marketing API, com o token Meta do próprio cliente (`credentials`). Cache em `meta_ad_cache` (7 dias). Roda em segundo plano depois do webhook, na subida do servidor (`resolveMissingAds`) e na hora de abrir a aba Origem, se ainda faltar. Testado com um anúncio real da conta do Recreio.
- `whatsapp_contacts` ganhou `ad_source_url`, `ad_referral_json` (JSONB, payload cru) e `tracking_method` (`ctwa`; `link` vem na fase 4). Tudo primeiro toque (COALESCE).
- Origem centralizada em `services/whatsappOrigin.js` (`classifyOrigin` + `ORIGIN_SQL`): `meta_ads` / `google_ads` / `outras` / `nao_rastreada`. Hoje `source='ad'` vira meta_ads e o resto vira não rastreada. Google/Outras dependem do Link Rastreável.
- **Aba "Origem"** no `ContactDetailPanel` (`components/AttributionView.jsx`).
- **Dashboard WhatsApp** (nova página no admin, `GET /api/whatsapp/dashboard`): conversas novas, % rastreadas, origem por dia, funil (contato → respondido → agendou → comprou), vendas/faturamento por dia, e **resultado por campanha** (conversas, vendas e faturamento dos leads daquela campanha × investimento de `daily_metrics`, com custo/conversa e ROAS). Dias agrupados em horário de Brasília (o banco grava UTC sem fuso).
  - Definição de "Conversão": % das conversas novas do período que têm pelo menos uma venda. "Vendas lançadas" conta toda venda do período, incluindo as sem contato (lançadas pelo "não achei"), então podem aparecer vendas com conversão 0%.
  - Investimento só aparece pra campanha que já foi sincronizada (`campaigns`/`daily_metrics`). Campanha nova fica com R$ 0 até a próxima sincronização.
- **Modal** agora usa portal (`createPortal` no body). Antes ficava atrás da barra lateral do admin.
- **Pendência de segurança pro usuário verificar**: o código tem `JWT_SECRET` com valor padrão fixo (`authMiddleware.js`), e o `.env` local não define nenhum. Se o Hostinger também não tiver `JWT_SECRET` configurado, qualquer um que leia o código consegue forjar login de admin. Não consegui confirmar em produção (o teste com token forjado foi bloqueado pela política da sessão). Pedi pro usuário conferir no hPanel.

### 2026-10-13 (continuação) — Chat estilo WhatsApp: não lidas, horário e tiques

Pedido do usuário depois da Fase 2 (ele disse que ainda falta muita coisa pra ficar como imagina, e que vamos organizando aos poucos):
- **Não lidas**: `whatsapp_contacts.last_read_at`. Não lidas = mensagens recebidas com `created_at` depois disso. Zerado por `POST /api/whatsapp/conversations/:id/read`, que o `ContactDetailPanel` chama sempre que carrega as mensagens (abriu a conversa, ou chegou mensagem com ela aberta). Responder pelo painel e responder pelo celular (outbound via Baileys) também marcam como lida. É **caixa compartilhada**: a leitura vale pra equipe toda, não por atendente.
- **Lista do `/caixa`**: bolinha verde com a contagem, nome em negrito e horário em verde quando há não lidas, prévia da última mensagem (com tique se foi nossa) e horário no formato do WhatsApp (hora / "Ontem" / data). Total de não lidas no título da aba. Responder sobe a conversa pro topo (`last_message_at`).
- **Mensagens**: horário em cada balão, separador de dia (Hoje/Ontem/data). Balão enviado ficou mais escuro (`#3730a3`) pra dar contraste com o tique azul.
- **Tiques** (`whatsapp_messages.status`: pending/sent/delivered/read/failed): `services/messageStatus.js`. O status só avança, nunca volta (aviso atrasado é ignorado). "failed" só substitui quem ainda não foi entregue.
  - Baileys: evento `messages.update` (códigos 0-5 → nome). `sendViaBaileys` agora devolve o id da mensagem enviada, sem o qual o aviso não teria como ser ligado à nossa mensagem. O INSERT da resposta usa `ON CONFLICT (wa_message_id)`, porque o próprio Baileys pode registrar a mensagem enviada antes.
  - Cloud API: `parseWhatsAppStatuses` lê `value.statuses` do webhook.
  - Atualização ao vivo via SSE (evento com `kind: 'status'`, sem `direction`, então não toca o som).
- Testado localmente com webhook assinado (mensagens chegando, entregue → lida, aviso atrasado ignorado). Não testado com Baileys real (não há sessão local); confirmar com o usuário depois do deploy.
- Limitação de qualquer WhatsApp: se o cliente desliga a confirmação de leitura na privacidade, fica em ✓✓ cinza pra sempre.
- Depois do deploy (d214a9e), o Malibu reconectou sozinho, **sem pedir QR**. Isso confirma que mover a sessão Baileys pra `~/.further_baileys_sessions` resolveu a perda de sessão a cada deploy.

### 2026-10-13 (continuação) — Conversa não rolava

O usuário relatou que a janela da conversa no `/caixa` não tinha rolagem nem descia sozinha. A causa era a falta de `min-height: 0` na cadeia grid/flex: a lista de mensagens crescia do tamanho do conteúdo, e o `overflow: hidden` do pai cortava as mensagens mais novas. A correção:
- `CaixaChatView`: `gridTemplateRows: 'minmax(0, 1fr)'` e `minHeight: 0` nas colunas.
- `ContactDetailPanel`: `minHeight: 0` na raiz e nas áreas com rolagem.
- A rolagem automática agora usa `scrollTop = scrollHeight` no próprio container, em vez de `scrollIntoView`, que rolava a página inteira. Ela é "grudenta": só puxa pro fim se a pessoa já estava perto do fim (menos de 80px). Quem subiu pra ler o histórico não é puxado de volta. Trocar de contato, voltar pra aba Conversa e enviar resposta forçam a ida pro fim. Imagem ou vídeo que termina de carregar (`onLoad` no `MessageMedia`) também re-rola, porque muda a altura da lista.
- Testado localmente com 40 mensagens: abre no fim e rola manualmente.

### 2026-10-13 (continuação) — Atribuição de anúncio também pelo Baileys (QR code)

O usuário viu que o Tintim rastreia anúncio mesmo conectado por QR code e sugeriu montar um fluxo n8n/VPS que lesse o webhook do Baileys, extraísse o id do anúncio e consultasse a Graph API. Expliquei que não precisa de nada disso, porque o nosso servidor já roda o Baileys e já tem o `resolveAd`. Vercel nem serviria, já que o Baileys precisa de conexão aberta 24h. Faltava só ler o campo certo:
- `baileysMapper.js`: `extractAdReferral` procura `contextInfo.externalAdReply` em qualquer tipo de mensagem. Só conta se `sourceType === 'ad'` ou se tem `ctwaClid`, porque preview de link comum também usa `externalAdReply`. Só vale pra mensagem recebida. Monta o objeto no **mesmo formato do `referral` da Cloud API** (`source_id`, `source_url`, `headline`, `body`, `ctwa_clid`...) e não guarda os bytes da miniatura.
- `whatsappIngest.js`: "veio de anúncio" agora é `ctwaClid || adId`, porque o cartão pelo Baileys pode vir sem `ctwaClid`.
- `baileysClient.js`: quando há `adId`, chama `resolveAd` em segundo plano e loga `Baileys [client X]: conversa de anúncio (ad ..., clid sim/não)`. Isso serve pra conferir nos logs do Hostinger.
- **Ainda não validado com mensagem real.** Falta alguém clicar num anúncio ativo do Malibu e mandar mensagem, e conferir a aba Origem e o log. Se o lead apagar a prévia do anúncio antes de enviar, o cartão não vem e a conversa fica "não rastreada" (limitação do WhatsApp).
- Risco de banimento discutido com o usuário: só receber e responder quem chamou, no ritmo de um atendente, é o uso de menor risco. Disparo em massa e remarketing só pela API oficial. O usuário concorda.

### 2026-10-13 (continuação) — Fase 3: CRM estilo Kommo

Decisões do usuário (AskUserQuestion):
- **Arrastar:** o card fica onde foi colocado. Só três eventos movem sozinho: lead novo entra na etapa marcada "Lead novo entra aqui", agendamento e venda movem pra etapa ligada a cada um. Mensagem comum não move mais. Isso **substitui** a regra antiga "evento real sempre vence" (`manual_stage`).
- **Responsável:** lista de nomes por cliente (`crm_team_members`). Não mexe no login; o PIN do /caixa continua um só.
- **Valor:** campo manual (`deal_value`). Quando existe venda lançada, o card mostra o total das vendas (`cardValue`).
- **Quem edita etapas e tags:** todos, inclusive o /caixa.

Implementação:
- Tabelas novas: `crm_stages` (nome, cor, posição, `auto_event` ∈ novo_lead/agendado/venda, no máximo uma etapa por evento), `crm_team_members`, `crm_tags`, `whatsapp_contact_tags`. Colunas novas em `whatsapp_contacts`: `stage_id`, `deal_value`, `responsible_id`. `clients.crm_seeded_at` marca o cliente já migrado.
- `services/crmStages.js` (testado):
  - `ensureStages` cria as 6 etapas antigas como padrão, uma vez por cliente, e posiciona os contatos existentes pela etapa calculada antiga (`computeStage`/`manual_stage`).
  - Usa claim atômico no `UPDATE clients ... WHERE crm_seeded_at IS NULL`.
  - Se o cliente apagar todas as etapas depois, não recria.
- `moveToAutoStage` é chamado em `ingestWhatsAppEvent` (só se `stage_id IS NULL`), em `setAppointment` (só se marcou data) e em `createConversion`. `replyToConversation` não move mais.
- Rotas:
  - `GET /api/crm/config`.
  - CRUD `/api/crm/stages`, mais `PUT /api/crm/stages/order`. Apagar uma etapa move os cards pra primeira que sobrar. Não deixa apagar a última etapa.
  - CRUD `/api/crm/tags` e `/api/crm/team`.
  - `GET` e `PATCH /api/whatsapp/contacts/:id/crm` (stageId, dealValue, responsibleId, tagIds).
  - **Removido** `PATCH /contacts/:id/stage`. `whatsappStage.js`/`computeStage` só servem agora pra migração inicial. `manual_stage` e `remarketing_days` ficaram sem uso, mas não foram apagados (schema aditivo).
- `GET /api/whatsapp/kanban` agora devolve `{ stages, contacts }`. Cada contato traz `stage_id` efetivo, `value`, `tag_ids` e `responsible_name`.
- Frontend:
  - `components/crm/CrmBoard.jsx`: o mesmo quadro no admin (`WhatsAppKanbanPage`) e no /caixa (`CaixaFunilView`). Arrastar usa drag-and-drop nativo do HTML5 (não funciona no touch; no celular, troca a etapa pelo painel do contato). Tem filtros por busca, tag e responsável, e soma em R$ por coluna.
  - `crm/CrmSettings.jsx`: modal "Configurar funil".
  - `crm/DealBar.jsx`: etapa, valor, responsável e tags no topo do `ContactDetailPanel`, inclusive na aba Conversas.
- **Perdido de propósito:** as etapas por tempo ("Não compareceu" quando o agendamento passa, "Remarketing" depois de N dias) não andam mais sozinhas, porque o usuário escolheu que só venda e agendamento movem. Se ele sentir falta, dá pra adicionar `auto_event` por tempo.
- Testado localmente contra o banco de produção com o Recreio: arrastar, abrir card, criar tag e responsável, valor estimado vs. venda real. **Atenção:** isso já migrou o Recreio (etapas criadas no banco de produção); os outros clientes migram na primeira abertura do funil.
- Próximo: Fase 4 (Link Rastreável + CAPI). As etapas já têm `auto_event`; o disparo de conversão por etapa vai precisar de um campo novo (ex: `conversion_event` em `crm_stages`).

### 2026-10-13 (continuação) — Fase 4: Link Rastreável + Meta Conversions API

Decisões do usuário:
- O código vai **visível** na mensagem pronta, no formato `(cód. XXXXX)`.
- **Só Meta** por enquanto. O Google (upload de conversão offline) fica pra uma etapa seguinte, porque exige criar uma ação de conversão em cada conta Google Ads.
- Evento de etapa é enviado **uma vez por contato**. Purchase é enviada a cada venda lançada, com o valor.

**Link Rastreável:**
- `services/trackingLink.js` (testado): gera o código (5 caracteres sem 0/O/1/I/L), monta a mensagem, extrai o código (aceita "cod", "cód." etc.), classifica a origem (`gclid`/utm google → `google_ads`; `fbclid`/utm facebook/instagram → `ad` = Meta; senão `outras`) e detecta robôs de prévia.
- Rota pública `GET /r/:slug` (`trackingController.redirectTrackingLink`), registrada antes do `/api` e do fallback da SPA. Grava o clique com as UTMs (as da URL têm prioridade sobre os padrões do link), mais `fbclid`/`gclid`, e redireciona pro `wa.me`. Robô de prévia (WhatsApp/Facebook montando o cartão) é redirecionado sem gravar clique.
- `ingestWhatsAppEvent` → `matchTrackingClick`: mensagem recebida com código liga o clique ao contato. Se o contato não tem `tracking_method` (primeiro toque), grava `source`, `tracking_method='link'` e `tracking_click_id`. Isso roda **antes** de entrar no funil, então o evento Lead já sai com o `fbclid`.
- Tabelas `tracking_links` (o slug é global) e `tracking_clicks` (o código é UNIQUE). A aba Origem mostra o nome do link, as UTMs e os IDs de clique.

**Meta Conversions API:**
- `services/metaCapi.js` (testado): `buildCapiEvent`.
  - Com `ctwa_clid` **e** WABA real (não 'baileys'): `action_source=business_messaging`, `messaging_channel=whatsapp`, `user_data.ctwa_clid` e `whatsapp_business_account_id`.
  - Senão: `action_source=chat`, com telefone em hash (`ph`), mais `fbc` montado do `fbclid` do Link Rastreável.
  - Sempre vão `country` e `external_id`. O valor vai em BRL.
- `services/conversionEvents.js` (testado):
  - Só envia se `capi_settings.enabled`, pixel preenchido e token Meta em `credentials`.
  - Reserva o `event_id` em `conversion_events` (UNIQUE) antes de enviar. Stage = `c<contato>-<evento>`, venda = `sale-<id>`.
  - Evento que **falhou** é retentado no próximo gatilho.
- Gatilhos:
  - `moveToAutoStage` (agora devolve se mudou e dispara quando muda).
  - `PATCH /contacts/:id/crm` com `stageId`.
  - `createConversion` (Purchase).
  - Tudo em segundo plano (`inBackground`).
- `crm_stages.meta_event`: Lead/Contact/Schedule/CompleteRegistration/SubmitApplication, escolhido em "Configurar funil". **Purchase não pode ser ligada a etapa**, pra não contar a venda duas vezes.
- Rotas `/api/tracking/*` (links, capi, capi/test, events) bloqueadas pro token de staff (`denyStaff`).
- Nova aba no admin, **"Links e Conversões"** (`pages/TrackingLinksPage.jsx`): criar e copiar links com contagem de cliques e conversas, Pixel + código de teste + ativo, botão "Enviar evento de teste" e tabela de disparos.

**Testado** localmente contra o banco de produção, com o Recreio:
- link → clique com `gclid` → webhook assinado com o código → contato `google_ads`/`link`, aba Origem certa;
- staff recebe 403 em `/api/tracking`;
- Lead enviado uma vez, e mover o card de volta não reenvia;
- Purchase da venda com valor;
- com pixel falso, a Meta recusou e o erro ficou registrado.

Dados de teste apagados.

**Não testado:**
- A tela "Links e Conversões" no navegador (sem senha de admin na sessão de teste). O build passa.
- Envio com pixel real. O formato `business_messaging` precisa ser confirmado pelo usuário com código de teste no Gerenciador de Eventos.
- O código passando pelo Baileys real. O texto chega igual, mas confirmar.

### 2026-10-14 — Baileys "conectando/conectado" a cada poucos segundos

O usuário relatou que o sistema funcionava, mas o status ficava alternando entre conectando e conectado a cada uns 3 segundos. A página de credenciais consulta o status a cada 4s. Não havia nenhum backend meu rodando localmente.

**Hipótese principal (não confirmada):** dois processos no Hostinger com a mesma sessão. O processo de um deploy anterior continuaria vivo junto com o novo. Desde que a sessão foi pra home (`~/.further_baileys_sessions`), os dois leem a mesma sessão e se derrubam (conflito 440). Antes, cada deploy tinha a própria pasta. Houve 3 deploys seguidos no dia 13.

**Correção:**
- `baileysClient.js` ganhou um dono único da sessão, `owner.json` na pasta de sessões.
- O processo que sobe por último (`reconnectAllBaileysClients`) vira o dono e dá heartbeat a cada 10s.
- Um processo que vê outro dono vivo fecha as conexões e não reconecta. `connectClient` nele devolve o status `standby`.
- Se o heartbeat do dono passar de 60s, outro processo assume. A regra pura `decideOwnership` está testada.
- **Limitação:** um processo antigo que ainda roda código anterior a essa correção não sabe ceder. Depois do deploy pode precisar de um Restart no hPanel.
- A página "Chaves e APIs" agora mostra a **última queda**, com horário, código e mensagem (e explica o 440), e os status `standby` e `disconnected`. Assim fica possível confirmar a causa.
- Se o código mostrado não for 440, a hipótese estava errada e é preciso olhar a mensagem.

### 2026-10-15 — Na Mesa: fila de espera pelo WhatsApp (branch `feat/namesa`)

O usuário recebeu uma demanda de um restaurante que **não é cliente de tráfego** (a **Mercearia**) e quer só um sistema de fila de espera. A decisão foi construir isso dentro deste mesmo app, reaproveitando o Baileys, como um produto separado chamado **Na Mesa**.

Decisões do usuário:
- V1 é **só fila de espera presencial**. Reserva com data e hora fica pra depois, se o cliente pedir. Também ficam fora a fila "de casa", a página pública da fila e a integração com PDV ou mapa de mesas.
- Qualquer mensagem de quem está na fila recebe a posição e a espera na hora. Não tem menu numérico, e o Baileys não suporta botões.
- O robô avisa **só nos marcos** (entrou, "quase lá" uma vez, mesa chamada, não veio) e **não a cada baixa**, pra não queimar o número no Baileys. Isso foi uma proposta minha, aceita pelo usuário.
- Referência de produto: Yelp Waitlist (espera estimada com dado real).

Spec: `docs/superpowers/specs/2026-10-15-namesa-fila-design.md`. Plano: `docs/superpowers/plans/2026-10-15-namesa-fila.md`.

Como ficou:
- **Cliente com dois "produtos":** `clients.dashboard_enabled` e `clients.waitlist_enabled`. A Mercearia vai ter `false`/`true`.
  - Cliente sem dashboard não passa pelo CRM (`ingestWhatsAppEvent` pula `matchTrackingClick`/`moveToAutoStage`) e não aparece no `/caixa`.
  - Ele **continua no seletor do admin** (marcado "· Na Mesa"), porque é por ali que se abre "Chaves e APIs" pra conectar o QR do Baileys e definir o PIN.
- **Tabelas:** `waitlist_settings` (número do WhatsApp, minutos por grupo, tolerância, quando avisar "quase lá", textos editáveis em JSONB) e `waitlist_entries` (status `awaiting_size|waiting|called|seated|no_show|left|removed`).
- **Serviços:**
  - `waitlistText.js`: lê "FILA", "sair", "somos 4", "eu e mais 3" e "duas", e monta os textos.
  - `waitlistQueue.js`: posição, espera estimada, transições e marcos.
  - `waitlistBot.js`: a conversa.
  - `whatsappSender.js`: `sendToContact`, extraído do `replyToConversation`, que agora usa ele também. As mensagens do robô entram no histórico normal.
- **Robô:** só acorda com `FILA` sozinho ou com `(cód. FILA)` (o texto que o QR da porta põe), ou com quem já está na fila. "tem fila hoje?" é ignorado. O robô roda só em mensagem recebida **e nova**, então reenvio do WhatsApp não duplica resposta.
- **Espera estimada:** é a média dos intervalos entre as últimas baixas "sentou" das últimas 2h (pelo menos 3 baixas, cada intervalo limitado a 30 min), vezes a posição, arredondada pra múltiplos de 5. Antes disso usa o padrão de 8 min por grupo.
- **Fila ativa = últimas 12h.** Não precisa de rotina de limpeza.
- **Tela `/namesa`** (`NaMesaApp.jsx` + `components/namesa/`):
  - Login com restaurante + PIN (mesmo token de staff do `/caixa`; `GET /api/staff/restaurants?product=waitlist`).
  - Fila com Chamar/Sentou/Não veio/Editar/Remover, "+ Adicionar" manual, resumo do dia e aviso de WhatsApp desconectado.
  - Atualiza ao vivo pelo SSE (evento nomeado `waitlist`) e toca som quando alguém entra.
  - Aba Configurar com textos editáveis e "Imprimir QR da porta".
- **Rotas:** `/api/waitlist*` (admin e staff).
- Link "Acessar o Na Mesa" na tela de login. Chaves "Dashboard e CRM" / "Na Mesa" no cadastro de cliente.

**Bug achado no teste ponta a ponta (já corrigido):** quando o envio falhava (WhatsApp caído), a resposta direta do robô ("Pra quantas pessoas?") lançava exceção e pulava o aviso SSE. A entrada ficava gravada, mas a tela só via no refresh de 30s. Agora a falha de envio só vai pro log.

Testado:
- `node --test` com 225 testes passando.
- Local contra o banco de produção, com cliente de teste "Mercearia (teste)" em `cloud_api` falso e webhook assinado (`META_APP_SECRET=namesa_local_test` só no processo local). O fluxo inteiro passou: QR → nº de pessoas → posições, "Chamar" duplo (409, uma mensagem só), sentou/não veio, "quase lá" uma vez, sair, entrada manual, telefone inválido, tela atualizando ao vivo, salvar número e gerar o QR.
- Os envios falharam (token falso) e só foram pro log, como desenhado. Dados de teste apagados.

**Não testado:** envio real pelo Baileys (não há sessão local). O texto chega igual ao do webhook, mas falta confirmar com celular de verdade.

**Atenção:** o `initDb()` local já criou as colunas e tabelas novas **no banco de produção** (aditivo, inofensivo pro código atual em produção).

Pra colocar a Mercearia no ar (depois do merge/deploy):
1. Admin → Clientes → novo cliente "Mercearia", marcar só "Na Mesa".
2. Selecionar a Mercearia no seletor → Chaves e APIs → tipo Baileys, PIN, escanear o QR com o WhatsApp do restaurante.
3. `/namesa` → Mercearia → PIN → Configurar → número do WhatsApp → Imprimir QR da porta.
4. Teste real: ler o QR com outro celular.

Dica de teste: o botão "Imprimir QR" abre a janela de impressão do navegador. No Playwright isso trava a automação (ninguém fecha o diálogo), então teste o QR pela API (`GET /api/waitlist/qr`).

**Revisão final (revisor novo, depois do teste ponta a ponta).** Não houve nada crítico. Os 4 importantes já estão corrigidos (commit `5cbdde5`):
1. **Duas mensagens "FILA" quase juntas criavam duas entradas.** Agora há um índice único parcial `uq_waitlist_active_phone` (um registro ativo por telefone). Entrada ativa de mais de 12h é marcada `removed` antes de criar a nova. Telefone repetido na entrada manual devolve 400 "Esse telefone já está na fila."
2. **Mensagem de grupo podia acordar o robô.** Agora o robô só roda quando o `wa_id` é telefone (8 a 15 dígitos).
3. **9º dígito.** `phoneVariants` faz a busca da entrada achar o número com e sem o 9. **O envio** pra uma entrada manual ainda vai pro número como foi digitado: confirmar com celular real se chega pra contas sem o 9.
4. **"Imprimir QR" no tablet.** A janela agora é aberta dentro do clique, e o tablet não bloqueia mais.

Pendências pequenas (anotadas, não feitas):
- O pedido de "quantas pessoas" que fica sem resposta segura a conversa por 12h. Vale expirar em 30 a 60 min.
- As rotas `/api/waitlist` não conferem `waitlist_enabled`.
- Texto personalizado com nome vazio pode sair como "Olá , tudo bem?".
- O som toca também na entrada manual.
- A tela Configurar fica presa em "Carregando..." se a busca falhar.
- "Entraram hoje" conta quem desistiu antes de responder.
- Corrida rara: o "quase lá" pode chegar antes do "entrou".

**Atenção pra quem usar a Cloud API (não é o caso da Mercearia, que é Baileys):** entrada manual de quem nunca escreveu fica fora da janela de 24h. Texto livre é recusado pela Meta, e a falha só aparece no log.

### 2026-10-16 — Responsivo, tema claro/escuro e PWA nos 3 apps

Pedido do usuário antes do deploy: telas boas em qualquer aparelho, instalável no celular, e tema claro/escuro.

Decisões:
- **Escopo:** os 3 apps.
- **Deploy:** único no fim.
- **Instalação:** 3 apps instaláveis separados.
- **Cores:** as da Further em tudo.
- **Logos:** as claras no tema escuro e as escuras no claro.
- O usuário delegou os detalhes técnicos.

Spec: `docs/superpowers/specs/2026-10-15-responsivo-tema-pwa-design.md`. Plano: `docs/superpowers/plans/2026-10-15-responsivo-tema-pwa.md`.

**Tema:**
- Variáveis em `frontend/src/index.css`, com um bloco por `[data-theme="dark"|"light"]`. Os nomes antigos (`--bg-card`, `--text-primary`...) foram mantidos, e entraram novos (`--on-accent`, `--accent-link`, `--surface-subtle`, `--border-strong`, `--overlay`, `--bg-input`, `--bg-elevated`, `--chart-1..6`).
- O seletor é de atributo, então dá pra forçar uma parte da tela no claro.
- Um script inline no `index.html` aplica o tema antes do React (sem piscar).
- Botão sol/lua: `theme/ThemeToggle`. Escolha salva em `localStorage.theme`; sem escolha, segue o aparelho.
- **Testes do frontend:** o frontend agora tem `npm test` (`node --test`), com 51 testes.
  - Contraste WCAG AA nos dois temas (`theme/contrast.test.js`).
  - **Trava de cor fixa:** `theme/noHardcodedColors.test.js` falha se aparecer `#hex`/`rgba(` em qualquer `.jsx`. A exceção é marcar a linha com `cor-fixa-ok` (ex.: cor de etapa/tag que vai pro banco, que o backend exige em hex).
- **Armadilhas encontradas** (pra não repetir):
  - `var()` em atributo de SVG (`stroke=`, `fill=` do recharts) não é confiável no Safari. Os gráficos recebem cor resolvida (`resolveCssColor` / `resolveCssColorFor(valor, tema)` em `theme/useTheme.js`).
  - O **html2canvas 1.4** (PDF do relatório e da apresentação) quebra com `color(srgb ...)`, que é como o navegador entrega um `color-mix()` calculado. `theme/legacyColors.js` converte pra `rgba` na cópia (`onclone`).
  - **Relatório impresso/PDF sai sempre claro:** a área recebe `data-theme="light"` ao exportar. Conferido gerando o PDF de verdade.

**Tamanhos de tela:**
- Faixas: celular ≤640, tablet ≤1024 (`responsive/useBreakpoint`).
- Componentes novos: `components/ui/Sheet` (folha que sobe de baixo), `ResponsiveTable` (cartões no celular) e `Modal` em tela cheia no celular.
- **Na Mesa:** cartões com botões grandes, "+ Adicionar" flutuante e menu ⋯.
- **Caixa:** no celular funciona como o WhatsApp (abas embaixo, lista → conversa, o voltar do aparelho volta pra lista).
- **Dashboard:**
  - Logo da Further na barra lateral e no login.
  - No celular, os filtros ficam no botão "Filtros".
  - As tabelas viram cartões **só no celular** (no tablet/PC fica a tabela com ordenação).

**PWA:**
- `public/further|caixa|namesa.webmanifest` + `public/sw.js`, um único service worker.
- **Cache:** a navegação é rede-primeiro com fallback pro shell, os arquivos com hash vão pelo cache, e `/api` e `/r/` nunca passam por ele.
- **Manifesto e ícones:** `pwa/apps.js` escolhe o app pelo endereço.
- **Ícones:** em `public/icons/`, gerados por `frontend/scripts/generate_icons.py` (Pillow) a partir das logos em `public/brand/`.
- **Avisos na tela:**
  - Android: botão "Instalar".
  - iPhone: dica "Compartilhar → Adicionar à Tela de Início".
  - Sem internet: faixa "Sem conexão".
- **Conferido no build de produção servido pelo backend:** manifesto e ícone por app, service worker ativo, `/api` fora do cache.

**Conferência visual (Playwright):** os 3 apps em 375, 768 e 1280px nos dois temas. Achou e corrigiu:
- rótulos do topo vazando pro lado no celular;
- ícone do Na Mesa sumindo no fundo escuro;
- balão de mensagem invisível no claro;
- tiques de lida sumindo no balão;
- abas e botões cortados.

**Não testado:** instalação em Android/iPhone reais, nem o Safari de verdade (o Playwright usa Chromium).

**Ferramentas úteis que ficaram no scratchpad da sessão** (não commitadas): `colormod.cjs` (converte cor fixa pela tabela do plano) e o roteiro de screenshots via `browser_run_code_unsafe`.

**Revisão final (2026-10-16, revisor novo):** "pronto com correções". Os 9 itens abaixo foram corrigidos (commit `b45e0c2`), mais um teste que garante que `public/sw.js` e `src/pwa/swStrategy.js` têm a mesma regra (`swParity.test.js`). O service worker passou pra `further-shell-v2`:
1. ✅ Inbox do Further (WhatsApp & Conversões): mensagem recebida branca no branco no tema claro.
2. ✅ Caixa no celular: "Configurar funil" abre modal tela cheia sem botão fechar.
3. ✅ Caixa no celular: fechar a conversa por outros caminhos deixa entradas sobrando no histórico (voltar do Android "não faz nada").
4. ✅ Caixa no celular: formulário de venda manual sem voltar.
5. ✅ iPhone instalado no tema claro: relógio/bateria da barra de status invisíveis; `theme-color` não acompanha o tema ao abrir.
6. ✅ Inbox do Further rola pro lado no celular.
7. ✅ Link de documento / "Mídia indisponível" ilegíveis no balão enviado.
8. ✅ Chaves e APIs: abas selecionadas com texto marinho sobre cor (tema claro).
9. ✅ Service worker: não guardar resposta com erro como shell; não guardar index.html no lugar de JS que sumiu num deploy.
Menores anotados (não feitos): ícones lucide com var() no atributo podem sumir no Safari (testar no iPhone), tema não acompanha o sistema no Caixa celular sem toggle montado, safe-area duplicada embaixo no app iOS, 16px nos campos só até 640px, 44px mínimo em todos os botões até 1024px, rotação no Caixa perde a conversa aberta, sobras de cor na apresentação, Ctrl+P imprime no tema da tela, aviso de instalar aparece no PC e cobre a barra de abas, gráficos apertados no Dashboard WhatsApp no celular, chartColors recalculado a cada render.

O 5 virou `apple-mobile-web-app-status-bar-style: black` (barra preta com texto branco, legível nos dois temas). **Atenção:** o iOS só lê esse valor na hora de "Adicionar à Tela de Início".

**Deploy (2026-10-16):** o branch `feat/namesa` (Na Mesa + responsivo/tema/PWA) foi juntado na `main` e enviado ao GitHub a pedido do usuário ("depois disso pode subir tudo"), o que dispara o auto-deploy no Hostinger. Depois do deploy:
- conferir `https://furtherads.online/namesa`, `/caixa` e `/` no ar;
- seguir os passos de "Pra colocar a Mercearia no ar" (Registro 2026-10-15);
- instalar os PWAs num Android e num iPhone de verdade.

**Confirmado no ar (2026-10-16):** depois do push `c40a53d`, `https://furtherads.online/namesa.webmanifest` respondeu `application/manifest+json`, e `/namesa`, `/sw.js` e `GET /api/staff/restaurants?product=waitlist` responderam (lista vazia, porque a Mercearia ainda não foi cadastrada). Próximo passo é do usuário: cadastrar a Mercearia e testar com celular real.

### 2026-10-16 — Restaurante reconecta o WhatsApp sozinho (branch `feat/whatsapp-autoatendimento`)

**Contexto:** o usuário testou no Android e funcionou. No Na Mesa aparecia "nenhum restaurante". A causa: a Mercearia (`clients.id = 13`, "Mercearia Original") foi cadastrada, mas sem WhatsApp/PIN em Chaves e APIs (nenhuma linha em `whatsapp_settings`). A lista do `/namesa` exige isso, porque o PIN é o login da recepcionista.

**Pedido:** a equipe do restaurante, no Caixa e no Na Mesa, precisa poder escanear o QR sozinha, sem depender da agência.

**Feito:**
- Componente `components/WhatsAppConnect.jsx`: mostra o status, o QR grande com passo a passo e atualiza a cada 4s.
- **Caixa:** ícone "WhatsApp" no rail (PC/tablet) e "Conexão do WhatsApp" no menu "Mais" (celular). Faixa "WhatsApp desconectado: toque aqui pra reconectar", que consulta o status a cada 30s.
- **Na Mesa:** bloco no topo da aba Configurar e botão "Reconectar o WhatsApp" no aviso da fila. A mensagem da lista vazia agora explica o que falta.
- **Backend:** nada novo. `GET /api/whatsapp/baileys/status` já aceitava o token de staff, escopado no restaurante dele. Teste novo confirma que staff não enxerga outro restaurante.
- Conferido com um QR real gerado localmente, no celular e no PC, nos dois temas.

**Decisões:**
- Criar o cliente e definir o PIN (Baileys) continua com a agência, uma vez por restaurante.
- O restaurante **não** pode desconectar nem trocar o número, pra ninguém derrubar o atendimento sem querer.

**Pendente pro usuário:** em Chaves e APIs da Mercearia Original, escolher Baileys + PIN e salvar. Depois disso a recepcionista entra no `/namesa` e escaneia o QR ela mesma.

**No ar (2026-10-16):** push `c0bf49c`; confirmado que o bundle de produção já tem a tela de reconexão.

### 2026-10-16 — "Conectando" sem fim depois de desconectar pelo celular (branch `feat/whatsapp-reset`)

**Relato do usuário:** desconectou o aparelho pelo próprio celular (Aparelhos conectados → sair). No Na Mesa, a tela ficou em "Conectando ao WhatsApp..." pra sempre, sem gerar QR novo.

**Causa:** no logout (`statusCode 401`), o `baileysClient` parava de reconectar, mas deixava a sessão salva (`~/.further_baileys_sessions/<id>`) com credenciais inválidas. A próxima tentativa reusava essas credenciais, e o Baileys só gera QR quando não há sessão. Resultado: nunca saía QR.

**Correção:**
- **Logout:** agora apaga a pasta da sessão e recomeça depois de 5s, o que gera um QR novo. O teste antigo "logout não agenda reconexão" foi trocado por "logout apaga a sessão e recomeça".
- **`resetClient(clientId)`:** faz `sock.logout()` (o aparelho some do celular; se falhar, cai no `end`), apaga a sessão e abre uma conexão nova. Exposto em `POST /api/whatsapp/baileys/reset`, liberado pra staff e admin, sempre no próprio restaurante.
- **Socket descartado:** eventos de um socket que já foi descartado (`state.sock !== sock`) são ignorados, pra o fechamento do socket velho não brigar com o reset.
- **Tela `WhatsAppConnect` (Caixa e Na Mesa):**
  - depois de 45s sem conectar nem mostrar QR, aparece "Não conectou" com o botão **Gerar novo QR**;
  - com QR ou conectado, aparece **Desconectar / trocar número**, com confirmação.
- **Decisão do usuário:** a equipe do restaurante também pode desconectar e trocar o número (antes era só a agência).

**Testado:**
- Backend: 233 testes. Frontend: 52.
- Local: QR gerado → reset → QR novo e diferente, sem erro.
- **Não testado:** o logout feito pelo celular de verdade (precisa de aparelho); o caminho é coberto pelo teste com socket falso.

**No ar (2026-10-16):** push `305ba37`; o bundle de produção já tem "Desconectar / trocar número". Falta o usuário repetir o teste real: tirar o aparelho pelo celular e ver o QR novo aparecer sozinho.

### 2026-10-16 — "Em espera" depois do deploy + conectar com código (branch `feat/whatsapp-codigo`)

**"Gerar novo QR" voltava pra "Conectando..." em produção.** Causa confirmada pelo usuário: o status era **standby**. Depois do deploy `305ba37`, o processo antigo do Node continuou vivo no Hostinger e seguiu como dono da sessão (`owner.json`). O processo novo, que atende as requisições, ficou em espera. O usuário resolveu reiniciando o app Node.js no hPanel.
- **É a segunda vez que acontece** depois de um deploy (a primeira foi em 14/10). **Se aparecer "standby" depois de um deploy, reiniciar o app no hPanel.**
- Vale investigar à parte se dá pra o processo novo assumir sozinho no deploy (ex.: o antigo ceder ao receber SIGTERM, ou o novo forçar a posse na subida).

**Conectar com código:** pra quando o QR aparece no mesmo celular que tem o WhatsApp.
- `requestPairingCode(clientId, telefone)` em `baileysClient.js`. Espera o socket estar pronto (status `qr`, até 15s) e chama `sock.requestPairingCode(numero com DDI)` do Baileys. Devolve o código formatado `ABCD-1234`.
- Recusa: número inválido, WhatsApp já conectado e standby.
- Rota: `POST /api/whatsapp/baileys/pairing-code` (staff e admin, no próprio restaurante).
- Tela `WhatsAppConnect`: botão "Está no mesmo celular? Conectar com código" embaixo do QR, campo do número (o Na Mesa preenche com o número salvo no Configurar), código grande e passo a passo (Aparelhos conectados → Conectar um aparelho → Conectar com número de telefone).
- O status `standby` agora aparece com texto próprio ("o servidor está reiniciando a conexão... avise a agência") em vez de "Conectando...".

**Testado:**
- Backend: 235 testes (2 novos, com socket falso). Frontend: 52.
- Tela no celular. Número inválido recusado.
- **Não testado:** gerar um código de verdade, porque precisa do número do restaurante (o WhatsApp manda notificação pro número informado). Confirmar com o usuário no celular dele.

**No ar (2026-10-16):** push `b50224c`; o bundle de produção já tem "Conectar com código". Falta o usuário testar um código de verdade no celular do restaurante.

### 2026-10-16 — Na Mesa: voltar pra fila e desfazer saída (branch `feat/namesa-voltar-fila`)

Pedido do usuário (escolheu a opção C):
- quem foi **chamado** pode voltar pra fila **no mesmo lugar** ou **no fim**;
- dá pra **desfazer "Sentou" / "Não veio" / "Remover"** marcados por engano.

**Como ficou:**
- **Transições novas em `waitlistQueue.js`:**
  - `requeue`: chamado → esperando, mantém o `joined_at` (mesmo lugar). Mensagem `requeued`: "Sua mesa ainda não ficou pronta, mas você continua na fila. Posição: X."
  - `requeueEnd`: chamado → esperando com `joined_at = agora` (fim da fila) e `notified_near = false`. Mensagem `requeuedEnd` com posição e espera.
  - `restore`: sentou/não veio/saiu/removido → esperando no mesmo lugar, **sem mensagem**.
- As duas mensagens novas aparecem no Configurar e podem ser editadas.
- Depois de `requeue`/`requeueEnd`, se a pessoa já cai perto da vez, o "quase lá" fica marcado como enviado (não manda logo em seguida).
- **Pessoa que já entrou de novo pelo WhatsApp:** o `restore` esbarra no índice único (um registro ativo por telefone) e devolve 409 "Essa pessoa já está na fila de novo".
- **API:** `GET /api/waitlist` devolve `recent` (quem saiu nas últimas 2h). Rotas novas: `POST /api/waitlist/:id/requeue|requeue-end|restore`.
- **Tela:**
  - card chamado com "Voltar pra fila" e "Fim da fila" (no celular, dentro do ⋯);
  - seção "Saíram há pouco" com "Voltar pra fila".

**Testado:**
- Backend: 240 testes (5 novos). Frontend: 52.
- Ponta a ponta local por webhook:
  - chamar → voltar pro mesmo lugar: posição 1;
  - chamar → fim da fila: posição 3;
  - sentou → desfazer: voltou pra posição 1;
  - desfazer de novo: 409, sem duplicar.
- Tela conferida no celular e no PC.

**No ar (2026-10-16):** push `b30ebaa`; o bundle de produção já tem "Saíram há pouco" e "Voltar pra fila".

### 2026-10-17 — Caixa abria dentro do app do Further (escopo do PWA)

**Relato do usuário (Android):** instalou o Further e depois tentou instalar o Caixa. O Chrome disse que o app "já está instalado", e a partir daí abrir o app do Further levava direto pro Caixa.

**Causa:** o manifesto do Further tinha `scope: "/"`, que **engloba** `/caixa` e `/namesa`. No Android, o app instalado registra todo endereço dentro do escopo como dele. Então `/caixa` virou "parte do Further": o Chrome não oferece instalar de novo, abre o Caixa dentro da janela do Further, e o app do Further reabre na última página aberta (o Caixa). Os `id` dos manifestos já eram diferentes; o problema era só o escopo sobreposto.

**Correção (commit `040296e`):**
- `further.webmanifest`: `start_url` e `scope` passam a ser `/painel`. O `id` continua `/`, pra o Chrome tratar como o mesmo app e poder atualizar o já instalado.
- `main.jsx`: a raiz `/` troca o endereço pra `/painel` (`history.replaceState`, mantém query e hash) antes de escolher o app. Regra em `canonicalPath` (`pwa/apps.js`). O dashboard não usa rotas por caminho, então nada mais muda.
- Teste novo em `manifests.test.js`: falha se o escopo de um app englobar o `start_url` de outro, ou se dois `id` se repetirem.
- Testes do frontend: 54 passando. Build ok. Conferido no `vite preview`: `/` vai pra `/painel` com o manifesto do Further, e `/caixa` fica com o dele.

**Pro usuário, depois do deploy:** no Android, desinstalar o app do Further (e o do Caixa, se tiver), abrir `furtherads.online` no Chrome e instalar de novo; depois abrir `/caixa` e instalar o Caixa. O Chrome até atualiza o app antigo sozinho, mas pode demorar dias.

**No ar (2026-10-17):** push `3b49faf`; em produção o `further.webmanifest` já tem escopo `/painel`, `/painel` responde 200 e o bundle tem o redirecionamento. Falta o usuário reinstalar os apps no Android.

### 2026-10-17 — Na Mesa mudo: conexão Baileys zumbi (sábado, em pleno serviço)

**Relato do usuário (~18h):** o Na Mesa parou. Quem lia o QR e mandava mensagem não recebia resposta, e a tela mostrava "tentando conexão". O usuário achou que era o deploy do escopo do PWA, mas não era: os deploys foram às 12:47 e 13:50, e a fila funcionou a tarde toda depois disso.

**Diagnóstico (pelo banco de produção):**
- A última mensagem recebida da Mercearia foi às **17:48:38**. Esse número recebe algo quase todo minuto (status, grupos, clientes), então o silêncio era anormal.
- As mensagens pro Fabiano às 17:59 (entrada manual) saíram com id, mas **nunca** foram confirmadas (ficaram `sent`). Antes disso, tudo virava `read`/`delivered`.
- Ou seja, uma **conexão zumbi**: `connected` no servidor, sem chegar nada nos dois sentidos, e sem nunca disparar `close`.
- O keepalive do Baileys 7.0.0-rc14 derruba o socket se não chegar **nenhum frame** em ~35s. Então o servidor do WhatsApp seguia respondendo o ping, mas parou de entregar mensagens e recibos (ou o buffer de eventos do Baileys travou; não dá pra saber sem log). Um ping a mais não pegaria isso.

**Resolvido na hora:** o usuário reiniciou o app Node.js no hPanel. Às 18:05:12 a mensagem voltou a entrar, e às 18:05:14 o robô respondeu "FILA" (mensagem lida).

**Correção (commit `7356aa8`, ainda não enviada):** vigia em `baileysClient.js`, que roda a cada 60s só no processo dono. A conexão aberta é descartada e reaberta com a sessão salva (sem QR, mesmo padrão do reset: `state.sock = null`, `end`, `connectClient` depois de 5s) quando:
- uma mensagem enviada por `sendViaBaileys` passa **90s sem `messages.update`** e **nenhum outro evento chegou desde o envio**;
- **nenhum evento** (`messages.upsert`, `messages.update`) chega por **20 min**.

Detalhes:
- **Por que não só "sem confirmação":** no histórico, 23 de ~250 mensagens da fila nunca foram confirmadas, mesmo com a conexão boa (número digitado errado, sem WhatsApp). Isso daria reconexão falsa toda noite.
- **O Baileys não emite `messages.update` no ack do servidor**, só nos recibos (`sender`/entrega/leitura).
- A regra pura `connectionHealth` está exportada e testada, assim como `checkConnections(deps)`. `applyMessageStatus` é injetável no teste.
- O motivo aparece como última queda em Chaves e APIs, com código `vigia`.
- Backend: 248 testes passando.

**Observar depois do deploy:**
- Se o Malibu (número mais quieto) ficar reconectando a cada 20 min, aparece nos logs como `vigia -- nenhum evento...`. Se isso incomodar, aumentar `SILENT_RECYCLE_MS`.
- **Malibu sem nenhuma mensagem recebida desde 12:35 de 17/10**, nem depois do restart. Pedi pro usuário conferir em Chaves e APIs se está conectado.

**Deploy:** não subir durante o serviço do restaurante. O deploy reinicia o servidor e já deixou a conexão em `standby` duas vezes (ver 2026-10-14 e 2026-10-16).

**Continuação (17/10, ~19h):** o usuário relatou que "desconectou de novo e não está respondendo", e pediu deploy urgente sem perder a fila. A fila fica no Postgres, então deploy não apaga.
- O vigia (`7356aa8`) foi enviado, junto com o diário (push `877c515`).
- **Achado o problema que ele estava vendo:** toda entrada **manual** com celular de Goiás (55 62/64 + 9 + 8 dígitos) **nunca recebeu nada**, nem em 16/10 nem em 17/10 (status `sent` pra sempre).
  - Essas contas estão no WhatsApp **sem o 9**: os `wa_id` que chegam pelo QR têm 12 dígitos, ex. `556296952514`.
  - Números de SP (11) com o 9 chegavam normalmente.
  - Era o risco 3 da revisão de 15/10 ("o envio pra entrada manual vai pro número como foi digitado").
- **Correção `c68b043`:** `sendViaBaileys` → `resolveJid`. Pra número com variante (`phoneVariants`), chama `sock.onWhatsApp(com e sem o 9)` com timeout de 8s, usa o `jid` que existe e guarda em cache (`clientId:waId`, em memória). Se falhar, manda como está. Backend: 250 testes passando.
- Deploy `c68b043`: o servidor ficou fora das 19:21:46 às 19:27:01 e voltou recebendo **sem standby e sem QR**. Fila conferida, 8 ativos.
- **Falta confirmar:** a primeira mensagem pra uma entrada manual de Goiás chegando `delivered` depois do deploy.
- Pra recepcionista nada muda: ela continua digitando com o 9.

### 2026-10-18 — Na Mesa: relatório do dia (commit `f9d3507`)

**Pedido do usuário:** a tela só mostrava as contagens do topo e não quem passou pela fila. Ele quer gerar um relatório do fim do dia com as pessoas e quantas foram, de pelo menos os 5 dias anteriores. Depois disso o sistema pode apagar ("precisa ter essa rotatividade"). Pediu pra fazer e subir; estava saindo e não podia responder perguntas, então as decisões abaixo foram minhas.

**Decisões (minhas, dá pra mudar):**
- **Retenção de 7 dias de serviço** (hoje + 6 anteriores), acima dos 5 pedidos. `RETENTION_DAYS` em `services/waitlistReport.js`.
- **O dia de serviço vai das 05:00 às 05:00 de Brasília**, pra o jantar que passa da meia-noite não ser cortado em dois relatórios. Brasília tratado como UTC-3 fixo.
- **A limpeza apaga só `waitlist_entries`.** O contato e as mensagens do WhatsApp (`whatsapp_contacts`/`whatsapp_messages`) continuam.
- Quem nunca respondeu quantas pessoas eram aparece como "Não respondeu" e não conta nos grupos.

**Como ficou:**
- `services/waitlistReport.js` (testado, 6 testes): `serviceDayOf`, `serviceDayRange`, `recentServiceDays`, `buildReport` (grupos, pessoas, sentaram, pessoas sentadas, não vieram, saíram, removidos, não responderam, espera média e máxima) e `loadReport`. A espera é `finished_at - joined_at` de quem sentou; o `joined_at` é renovado no `requeueEnd`. `purgeOldEntries` apaga o que é anterior ao dia mais antigo da retenção, pra todos os restaurantes.
- Rota `GET /api/waitlist/report?day=YYYY-MM-DD` (staff e admin). Dia fora da janela cai pra hoje.
- `server.js`: a limpeza roda na subida e a cada 6h.
- **Frontend:** aba **Relatório** no `/namesa` (`components/namesa/WaitlistReport.jsx`):
  - botões com os 7 dias e o número de grupos de cada um;
  - cartões com o resumo e a lista (tabela no PC, cartões no celular);
  - **Baixar planilha** gera um CSV com `;` e BOM, que abre direto no Excel em português;
  - **Imprimir / PDF** abre uma janela de papel sempre clara.
  - A formatação e a exportação ficam em `reportExport.js`, que é testado.

**Conferido:**
- Backend 256 testes, frontend 57, build ok.
- `loadReport` rodado contra o banco de produção (só leitura) pra Mercearia: 17/10 deu 41 grupos, 164 pessoas, 26 sentaram (113 pessoas), 13 não vieram e espera média de 29 min.
- A entrada mais antiga no banco era de 16/10, então a primeira limpeza não apaga nada.

**Não conferido:** a tela no navegador (não tenho o PIN da Mercearia) e o download do CSV no app instalado do iPhone. Se o iPhone não baixar, o "Imprimir / PDF" serve de alternativa.

**Deploy:** subido no domingo 18/10 por volta de 12h, com a fila vazia (0 ativos).


**Depois do deploy (18/10, ~12h):**
- Bundle novo confirmado no ar (`Relatório da fila` presente).
- **Observar:** a Mercearia não recebia nenhuma mensagem desde 02:45 BRT (e o Malibu desde 15:35 de 17/10). Nos 15 min depois do deploy também não chegou nada.
- Pode ser só domingo de manhã parado, mas também pode ser desconexão ou standby. Não consegui ver o status, porque a rota precisa de login e eu não tinha token.
- Pedi pro usuário abrir Na Mesa → Configurar e, se não estiver "Conectado", reiniciar o app no hPanel ou gerar QR novo.
- Este registro **não foi enviado** ao GitHub, pra não disparar outro deploy à toa.

**Continuação (18/10, ~13:40) — Mercearia trocando de número:**
- O usuário relatou que o Na Mesa ficava "tentando reconectar" e pediu pra desconectar a Mercearia, porque ela vai usar outro número.
- O status era **`standby`**: o processo antigo continuou dono da sessão depois do deploy. **É a terceira vez** (14/10, 16/10 e 18/10). Isso explica também o silêncio desde cedo.
- O usuário reiniciou o app no hPanel. Às 13:43 saiu do standby, e eu chamei `POST /api/whatsapp/baileys/reset` com o token de staff da Mercearia (PIN passado pelo usuário). O status virou `qr`, esperando o número novo ser escaneado.
- **Pendente pro usuário:**
  - escanear com o número novo;
  - trocar o "WhatsApp do restaurante" no Configurar;
  - reimprimir o QR da porta (o atual aponta pro número antigo).
- **Prioridade:** resolver o standby depois de deploy. O processo novo precisa assumir sozinho a sessão (ex.: o antigo ceder no SIGTERM, ou o novo forçar a posse na subida). Hoje todo deploy pode exigir restart manual.

### 2026-10-19 — Data de início dos dados por cliente + Google do Alma (commit `761919f`, não enviado)

**Pedido do usuário:** Alma, Giulí e Malibu só contam a partir de **05/10/2026**. O que vem antes era de outro gestor e não deve aparecer. Incorporar o Google do Alma. O Google da Giulí e do Malibu ainda não está vinculado à MCC da Further: o usuário vai vincular e avisar, e aí é só colocar pra sincronizar.

**Feito:**
- Coluna `clients.data_start_date` (DATE, aditiva). Campo "Mostrar dados de anúncio a partir de" no cadastro do cliente, e a data aparece no cartão.
- `syncService.js`: `dropRowsBeforeStart` filtra antes de gravar, no Google (`syncPlatformForClient`) e no Meta (`syncMetaAccountGroup`, por `resolvedClientId`; `getMetaAccountMembers` agora traz `dataStartDate`).
- `purgeMetricsBeforeStart`: apaga `daily_metrics` anteriores à data e as campanhas que ficaram sem métrica. Roda no `updateClient` quando a data é definida ou muda. Os dados podem voltar com um sync se a data for removida, mas só dentro da janela de 30 dias.
- Testes: backend 258, frontend 57, build ok.

**Medido no banco (só leitura):** antes de 05/10 há 69 linhas do Alma (R$ 2.504,29, 5 campanhas) e 87 da Giulí (R$ 1.412,78, 6 campanhas). O Malibu não tem nada antes de 06/10.

**Bloqueado:**
- **O refresh token do Google está vencido** (`invalid_grant: Token has been expired or revoked`, conferido com `scripts/validate-google-token.js 5`). O Recreio sincronizou o Google pela última vez em 19/10. O usuário precisa gerar um novo (`get-google-refresh-token.js`) e gravar com `update-google-token-db.js`.
- **Alma não tem credencial Google no banco** e eu não sei o customer ID. Com o token novo dá pra listar as contas da MCC (`customer_client`) e achar o do Alma. A credencial é a mesma do Recreio (client_id/secret/refresh/developer token, `login_customer_id` = MCC 6729846360), mudando só o `customer_id`.

**Pendente:** o usuário confirmar o deploy e o apagamento. Depois do deploy, editar Alma, Giulí e Malibu, colocar 05/10/2026 e salvar (isso apaga o que vem antes).

**Continuação (19/10):** o refresh token Google do Recreio foi renovado com o perfil Trabalho do Chrome e gravado no banco, e foi validado: lista as campanhas. A MCC da Further (6729846360) hoje só enxerga o Recreio (9270706247). **O Alma ainda não está vinculado à MCC**, então ainda não dá pra cadastrar o Google dele. O push dos commits `761919f`/`490eff4` foi bloqueado pela permissão do Claude Code; o usuário vai fazer o push ou liberar.

### 2026-10-19 (continuação) — Login de grupo "grupojf" (commit `d91a5d9`)

**Pedido do usuário:** Recreio, Alma, Giulí e Malibu são do mesmo dono, que precisa de um único login com a visão de cliente e um seletor pra trocar de restaurante. O usuário (`grupojf`) e a senha foram passados por ele. A senha não fica registrada aqui.

**Como ficou:**
- Tabela `user_clients(user_id, client_id)`. O usuário continua `role = 'client'`, com `client_id` = Recreio (5) como padrão.
- O token traz `clientIds`. `scopeGroupClient` (`authMiddleware.js`, testado) troca `req.user.clientId` pelo `clientId` da query, do corpo ou do cabeçalho `X-Client-Id`, mas **só se estiver na lista**. O resto do backend não mudou, porque continua lendo `req.user.clientId`.
- `/api/auth/login` e `/me` devolvem `user.clients`. `GET /api/clients` devolve os restaurantes do grupo.
- Frontend: o `AuthContext` manda o `X-Client-Id` em toda requisição. A Navbar mostra o seletor sem "Todos". O campo do login virou "E-mail ou usuário" (`type="text"`).
- **Usuário criado no banco de produção:** id 10, "Grupo JF", ligado aos clientes 5, 7, 8 e 9.
- **Testado local contra produção:** o login devolve os 4 restaurantes, `clientId=7` traz o Alma, e `clientId=13` (Mercearia, fora do grupo) cai no Recreio.
- Não dá pra dar acesso de grupo pela tela ainda. Hoje é só pelo banco (`INSERT INTO user_clients`).

### 2026-10-19 (continuação) — Google do Alma na dash (sem MCC)

- O login Google da agência (o mesmo OAuth do Recreio) **já tem acesso direto** à conta do Alma: **Alma Boutique Bar, 117-570-8507**. `customers:listAccessibleCustomers` também mostra Dr. Diego Rosado, Egen, Garage Kustom, Dr Alexandre Peleja e a 9574463331 (sem permissão).
- Cadastrada a credencial `google` do Alma (client 7): é a cópia da do Recreio com `customer_id` 117-570-8507 e **sem** `login_customer_id`, porque o acesso é direto e não pela MCC. O sync deu ok: 1 campanha ("ALMA - PMax GMN - Restaurante - Goiania"), 7 dias.
- **Atenção:** o refresh token agora está copiado em 2 linhas de `credentials` (clientes 5 e 7). Ao renovar o token, atualizar as duas.
- **Convite da MCC pela API** (`customerClientLinks:mutate` + aceite em `customerManagerLinks`): bloqueado pelo modo auto ("Permission Grant"). Script pronto no scratchpad da sessão (`link-mcc.mjs <customerId>`). O usuário manda o convite pela interface da MCC.
- **Data de início 05/10:** o apagamento pelo script foi bloqueado pelo modo auto. O usuário vai salvar a data pela tela de Clientes em Alma, Giulí e Malibu.

### 2026-10-21 — Reservas pelo WhatsApp (branch `feat/reservas`, não enviado)

**Pedido do usuário:** o Malibu vai rodar anúncios de engajamento que abrem o WhatsApp, com perguntas prontas. Uma delas é "Quero fazer uma reserva (cód. RESERVA)". Ele quer um robô que faça a reserva sozinho: pessoas, dia, horário e nome, conferindo vaga pelas mesas de cada restaurante e caindo na agenda. Depois vale pros outros clientes.

**Decisões do usuário:**
- A reserva mora no **Caixa**, não no Na Mesa, porque é onde estão o funil e a origem do anúncio.
- **Mesas por tamanho**, editáveis, com exceção por data. O sistema desconta o que já está reservado. O Malibu começa com 2 de 2, 2 de 4 e 2 de 6.
- **Horários do Malibu:**
  - seg a qui das 17:00 às 23:30;
  - sex a dom das 12:00 às 15:30 e das 18:00 às 23:30.
- **O cliente não precisa saber que fala com um robô.** Nenhum texto diz "robô", e aparece "digitando..." antes de cada resposta.
- **Quando o atendente responde, o robô pausa.**
- A origem do lead continua vindo do cartão do anúncio (`externalAdReply`), não do código. O `RESERVA` só diz o que a pessoa quer. Em Link Rastreável, o código do link já basta.
- Valores padrão aceitos:
  - confirma na hora;
  - mesa ocupada por 2h;
  - tolerância de 15 min;
  - reserva de 2h a 30 dias de antecedência;
  - grupo acima da maior mesa vai pra equipe;
  - plano B "toda conversa de anúncio pergunta se quer reservar" **desligado**.

**Decisões minhas:**
- Último horário de reserva = fechamento − 1h, de 30 em 30 min.
- Com reservas ligadas, "Agendar" vira "Nova reserva" (a reserva é dona do `appointment_at`).
- Cancelar, "não veio" e "chegou" não mexem no card.

Spec: `docs/superpowers/specs/2026-10-21-reservas-design.md`. Plano: `docs/superpowers/plans/2026-10-21-reservas.md`.

**Como ficou:**
- **Serviços puros (testados):**
  - `reservationSlots.js`: horários, vaga por tamanho e ocupação. Uma reserva das 22:30 ocupa até 00:30.
  - `reservationText.js`: "sábado", "dia 5", "25/10", "19h30", número da lista, SIM, CANCELAR estrito. "12"/"13" valem como hora quando estão na lista.
- **`reservationStore.js`:** gravação em transação com `pg_advisory_xact_lock(900000 + client_id)`. Sincroniza `appointment_at` e chama `moveToAutoStage('agendado')`, que dispara o evento Meta da etapa.
- **`reservationBot.js`:** a conversa (estado em `reservation_conversations`, que expira em 60 min).
  - Trata uma mensagem por vez por contato, com uma fila em memória.
  - Se não entende 2 vezes, ou o grupo é grande demais, manda "Só um instante, já te respondo 🙂", pausa e avisa o Caixa ("Precisa de atendimento", com som).
- **Pausa (`botPause.js`, `whatsapp_contacts.bot_paused_until`, 12h):**
  - As mensagens do robô são gravadas **antes** de enviar, com id próprio (`sendMessage(..., { messageId })` do Baileys). Assim o eco cai no `ON CONFLICT`.
  - Qualquer outra mensagem de saída nova pausa o robô, inclusive a resposta pelo celular. O robô da fila também passou a marcar `sent_by = 'bot_fila'`.
  - Saída até 10s depois da última recebida **não** pausa: é resposta automática do WhatsApp Business.
- **Banco** (`initDb`, aditivo): `clients.reservations_enabled`, `whatsapp_contacts.bot_paused_until`, `whatsapp_messages.sent_by`, `reservation_settings` (JSONB), `reservations` e `reservation_conversations`.
- **Rotas:** `/api/reservations*` (staff e admin) e `/api/whatsapp/contacts/:id/bot[/pause|/resume]`. Chave "Reservas pelo WhatsApp" no cadastro do cliente.
- **Caixa:**
  - item **Reservas**, só pra restaurante com a chave ligada: dia, ocupação por horário, Chegou / Não veio / Cancelar (com aviso pelo WhatsApp) / Editar, e "+ Reserva" manual com "acima do limite";
  - **Configurar:** mesas, datas especiais, turnos, números e textos;
  - no painel do contato, "Robô atendendo / Pausar robô / Retomar".

**Testado:**
- `node --test`: backend 354, frontend 64. Build ok.
- **Ponta a ponta 27/27**, com backend local na porta 5055 contra o **banco de produção**. Usou o cliente de teste "Reservas (teste)", webhook assinado e Cloud API falsa, e o cliente foi apagado depois. Cobriu:
  - anúncio → reserva → card "Agendado";
  - corrida pela última mesa;
  - pausa e retomada;
  - cancelamento pelo cliente e pela equipe;
  - reserva manual com 409 e com `force`;
  - frase comum ignorada;
  - chave no cadastro.
- Telas no Playwright: PC no tema escuro e celular no claro.
- **Atenção:** o `initDb` local já criou as colunas e tabelas novas **no banco de produção** (aditivo, inofensivo).
- Revisão final por revisor novo: "com correções". Os 4 importantes foram corrigidos, mais 2 menores reclassificados (commit `2ec6051`).

**Não testado:** Baileys real, ou seja, o eco com `messageId` próprio, o "digitando..." e a janela de 10s da saudação. Conferir no teste real.

**Menores anotados (não feitos):**
- O aviso de cancelamento da equipe pode pausar o robô (eco antes da gravação).
- "cancelar" aciona fila e reserva juntos.
- Configuração com tipo errado dá 500.
- A antecedência mínima não é revalidada no SIM.
- "Agendar" aparece por um instante antes de virar "Nova reserva".

**Fase 2 (combinada no spec):** lembrete 3h antes, "não veio" automático, reservas e custo por reserva por campanha no Dashboard WhatsApp, relatório por dia.

**Pra colocar o Malibu no ar (depois do usuário mandar subir):**
1. Juntar `feat/reservas` na `main` e enviar **fora do horário de serviço do Malibu**. Se o WhatsApp ficar em `standby`, reiniciar o app no hPanel.
2. Admin → Clientes → Malibu → marcar "Reservas pelo WhatsApp".
3. Caixa do Malibu → Reservas → Configurar:
   - mesas 2×2, 2×4, 2×6;
   - turnos seg–qui 17:00–22:30 e sex–dom 12:00–14:30 + 18:00–22:30;
   - salvar.
4. **No celular do Malibu, desligar a saudação e a mensagem de ausência automáticas do WhatsApp Business**, se existirem. A janela de 10s cobre o caso comum, mas é melhor não depender dela.
5. Anúncio: mensagem pronta "Quero fazer uma reserva (cód. RESERVA)".
6. Teste real: clicar no anúncio com outro celular, fazer a reserva e conferir a aba Origem e a tela Reservas.

**Incidente meu:** o commit `dbbd3f8` (spec, na `main`, sem push) usou `git commit -a` e levou junto a alteração do usuário em `backend/scripts/get-google-refresh-token.js` (opção `OUTPUT_FILE`, sem segredo). O histórico não foi reescrito. O usuário decide se mantém. Daqui pra frente, nunca usar `commit -a` neste repo, porque há arquivos de propósito fora dos commits.

**Deploy (21/10, ~15:30):** o usuário mandou subir tudo e manter no commit a alteração do script do token. O push `1fbe709..7c5f1a4` foi feito daqui, e o bundle novo confirmou às 15:36. O Malibu foi configurado direto no banco pelo `saveReservationSettings`. O Malibu vai usar um **número novo**, só pros anúncios, ainda sem mensagens e sem saudação. O WhatsApp atual do Malibu não recebia nada desde 17/10. Como a data de início (19/10) foi junto, falta salvar 05/10/2026 em Alma, Giulí e Malibu pela tela de Clientes.

### 2026-10-22 — Caixa sem conseguir enviar: dois processos do Node ao mesmo tempo (diagnóstico)

**Relato do usuário:** à tarde o cliente não conseguia enviar mensagem no Caixa ("desconectado"). O usuário reiniciou o app no hPanel por fora de casa. Mandou o log do Hostinger.

**O que o log mostra:**
- 16:13: o vigia renovou Mercearia (13) e Malibu (9) normalmente.
- **16:29:16.716 e 16:29:16.764: duas linhas "rodando na porta 5000", com 48 ms de diferença**, e três avisos "App did not call listen() within 3 seconds". O Hostinger subiu **dois processos novos ao mesmo tempo** (não é processo velho de deploy: não houve deploy hoje, e os dois são novos).
- 16:30 a 16:43: 10 erros "Conexão WhatsApp (Baileys) não está ativa" no `replyToConversation`.
- 16:40:48: queda normal do Malibu (503), que reconecta sozinha.
- 16:51:56: o restart do usuário subiu **um** processo só, e os erros pararam.

**Causa (hipótese forte, explica tudo):** o Hostinger reparte as requisições entre os processos. Os dois gravam `owner.json` na subida; só um fica dono e conecta o WhatsApp, o outro fica em `standby`. Toda requisição que cai no processo em standby falha no envio (e o status que a tela mostra depende de qual processo respondeu). O SSE também é em memória, então o Caixa ligado ao processo errado não recebe mensagem nova ao vivo. O desenho atual (`baileysClient.js`) supõe um processo só atendendo. Os "standby depois de deploy" de 14/10, 16/10 e 18/10 provavelmente eram isso, e não o processo antigo vivo.

**Achado à parte (segurança):** a libsignal do Baileys imprime "Closing session" no log com as chaves da sessão do WhatsApp (`privKey`, `rootKey`). Silenciar.

**Pendente:** o usuário escolher a correção (processos sem dono repassam o envio pro dono pelo Postgres, e o status e os eventos SSE também passam pelo banco).

**Correção feita (22/10, branch `fix/baileys-multiprocesso`, commit `9413d7c`, não enviada).** O usuário escolheu a ponte pelo banco (discutiu PM2, nodemon, VPS e Evolution API antes; ver abaixo).
- `services/processRelay.js` + tabelas `baileys_relay`, `baileys_status`, `sse_relay` (aditivas, já criadas no banco de produção pelo teste local):
  - **Pedidos ao dono:** `sendViaBaileys`, `resetClient` e `requestPairingCode` num processo que não é dono gravam o pedido; o dono (`startRelayWorker`, a cada 500 ms) executa e grava o resultado. Quem pediu espera até 25 s. Pedido que ninguém pegou em 20 s é cancelado, pra não sair repetido depois.
  - **Status:** o dono publica a cada mudança e no heartbeat de 10 s; `getSharedConnectionState` lê dali (publicação com mais de 60 s não vale). `getBaileysStatus` usa `ensureConnection`.
  - **SSE:** `sseHub.broadcast` entrega local e grava em `sse_relay`; cada processo lê a cada 1 s os eventos dos outros (`deliverLocal`). Limpeza: relay 1 h, eventos 10 min.
  - Não dá LISTEN/NOTIFY: o `DATABASE_URL` é o pooler de transação (6543).
- **Envio durante queda:** o dono espera até 10 s a reconexão (só em `connecting`/`disconnected`; QR e standby falham na hora).
- **`server.js`:** `listen()` antes do `initDb()`; a API responde 503 até o banco ficar pronto. A subida loga o id do processo, e o Baileys loga qual processo assumiu.
- **Log:** `utils/quietLibsignal.js` tira o objeto da sessão das linhas da libsignal.
- `BAILEYS_AUTOCONNECT=false` (backend local) desliga também a troca de eventos entre processos.
- **Testado:** backend 369 testes. Dois processos locais (portas 5101/5102) com a mesma pasta de sessões contra o banco de produção: o não dono mostrou o QR publicado pelo dono, o envio dele voltou com a resposta do dono, e um Caixa ligado nele recebeu os eventos gerados no outro. Linhas de teste apagadas; nenhuma mensagem saiu.
- **Não testado:** envio de verdade pela ponte (os processos locais não têm sessão do WhatsApp). Conferir depois do deploy: no log do Hostinger, se aparecerem dois "rodando na porta 5000", as respostas pelo Caixa devem sair mesmo assim.
- **Deploy:** fora do horário de serviço (Malibu fecha 23:30).

**Discussão com o usuário (pra não repetir):** PM2 e nodemon não resolvem na hospedagem gerenciada (quem sobe os processos é o Hostinger). Uma VPS com 1 processo (PM2) resolveria esse problema, mas não as quedas do lado do WhatsApp; a Evolution API usa o Baileys por baixo e exigiria refazer a integração. Decisão: ponte pelo banco agora; VPS fica pra pensar se o produto crescer.

**"📩 Mensagem" (22/10, commit `e08dc79`, mesma branch, não enviado).** O usuário perguntou o que era o envelope no Caixa do Malibu. É o rótulo genérico de tipo não reconhecido: no banco havia 97 (1 no Malibu, chegou 1 s depois da resposta do Caixa; 96 na Mercearia). O tipo cru não era guardado. `baileysMapper.js` agora:
- abre os embrulhos (conversa temporária, visualização única, documento com legenda, mensagem editada, entre outros);
- dá rótulo a recado de vídeo (baixa como vídeo), enquete, evento, convite de grupo e respostas de botão/lista;
- não deixa virar mensagem os avisos sem conteúdo (álbum, fixar, "manter na conversa", só `messageContextInfo`).

Visualização única não é baixada: o WhatsApp não manda pra aparelho conectado. O que ainda cair em "📩 Mensagem" loga `tipo de mensagem não reconhecido (...)`; olhar o log depois do deploy. As 97 antigas continuam como estão. Backend: 378 testes.

**Bolinha no ícone + notificações push (22/10, commit `9ac43ea`, mesma branch, não enviado).** Pedido do usuário: número no ícone dos apps instalados, como o WhatsApp. Aceitou a recomendação de fazer as duas etapas (bolinha com o app aberto e push com ele fechado). O número do Na Mesa é a quantidade de **grupos esperando**; o do Caixa é a de **mensagens não lidas**, a mesma soma do título da aba.
- **Backend:** `services/pushNotify.js` + `controllers/pushController.js`, rotas `/api/push/public-key|subscribe|unsubscribe` (staff e admin).
  - **Chaves VAPID:** geradas sozinhas e gravadas em `push_config` (já criada no banco de produção pelo teste local). Não precisa de variável no Hostinger. Trocar as chaves invalida as inscrições.
  - **Inscrições:** em `push_subscriptions`, com `UNIQUE (endpoint, app)`. O mesmo aparelho pode ter Caixa e Na Mesa, porque é um único service worker.
  - **Gatilhos:** mensagem recebida nova de telefone em cliente com dashboard (`whatsappIngest.js`, não avisa grupo) e entrada pela conversa do WhatsApp na fila (`enterQueue`; a entrada manual não avisa).
  - Com o db falso dos testes não manda push (`dbImpl === db`).
- **Frontend:**
  - `public/sw.js` com `push` (notificação + `setAppBadge`) e `notificationclick`;
  - `pwa/push.js` e a faixa `pwa/PushPrompt.jsx` ("Ativar", ou X pra dispensar, guardado em localStorage);
  - `setBadge` no `CaixaChatView` (não lidas) e no `QueueBoard` (esperando);
  - "Sair" remove a inscrição do aparelho.
- **Onde a bolinha funciona:**
  - PC (Chrome/Edge instalado) e Mac, direto;
  - iPhone com iOS 16.4 ou mais novo, com o app na Tela de Início e notificação permitida;
  - Android pela notificação (o número depende do celular).
- **iPhone no push:** só pede a permissão dentro do app instalado.
- **Testado:** backend 381 testes, frontend 68, build ok. Chaves e assinatura conferidas contra o banco real (`generateRequestDetails`). A faixa foi conferida no PC e no celular (Playwright).
- **Não testado:** entrega num aparelho real (precisa de HTTPS de produção). Depois do deploy, ativar num celular e mandar mensagem pro Malibu.
- **Achado (anterior a esta mudança, não corrigido):** no Caixa no celular, a lista de conversas é cortada à direita (horário e bolinha de não lidas somem).

**Deploy marcado pelo usuário pra 22/10 às 20:30** (branch inteira: dois processos, tipos de mensagem, push).

**Sincronização de campanhas e lista do Caixa (22/10, commit seguinte ao `8a734a1`, mesma branch).**
- **"Erro ao sincronizar campanhas" na dashboard:** rodando a mesma sincronização localmente, todos os clientes deram ok, mas ela levou **92 s** (só o Recreio ~50 s). O Hostinger corta a requisição antes disso, e a tela mostrava o erro genérico, mesmo com o servidor terminando a sincronização.
  - Agora `POST /api/campaigns/sync` cria uma linha em `sync_jobs` (já criada no banco de produção), responde 202 com `jobId` e sincroniza em segundo plano. `GET /api/campaigns/sync/:jobId` devolve o andamento, e a tela consulta a cada 3 s, até 10 min.
  - O andamento fica no banco por causa dos dois processos.
  - Clique duplo devolve a mesma sincronização.
  - Uma sincronização "rodando" há mais de 15 min (processo caiu) aparece como interrompida.
  - Testado local: resposta em 0,5 s, resultado em ~50 s.
- **Lista do Caixa no celular:** a coluna era `1fr`, que alarga até a prévia mais longa (`nowrap`). Agora é `minmax(0, 1fr)`, também no tablet e no PC. Conferido no Playwright em 375px.

**Caixa → Balcão (22/10, commit `2abdf85`, mesma branch).** Pedido do usuário: o app passa a se chamar **Balcão**, com o endereço `furtherads.online/balcao`. O ícone não muda. Ele aceitou manter os dois endereços.
- `/balcao` usa o manifesto `balcao.webmanifest` (id `/balcao`).
- `/balcão` (com til) e `/caixa` **no navegador** vão pro `/balcao` (`canonicalPath`, `main.jsx`).
- **O app do Caixa já instalado** (display-mode standalone) fica no `/caixa`, porque é o endereço que ele guardou, e sair do escopo abriria a barra do navegador.
  - O `caixa.webmanifest` manteve o id `/caixa` e passou a se chamar Balcão. Android e PC atualizam o nome sozinhos; o iPhone continua "Caixa" até reinstalar pelo `/balcao`.
- **A chave interna continua `caixa`:** `caixa_token` (ninguém é deslogado), ícones `caixa-*`, `push_subscriptions.app = 'caixa'`, `CaixaApp.jsx`. Notificações abrem `/balcao`; o service worker também reaproveita uma janela no `/caixa`.
- Textos trocados: login, título da aba, menu do celular e "PIN do Balcão e do Na Mesa" em Chaves e APIs.
- **Testado:** frontend 73 testes, backend 381, build. No Playwright, `/caixa` e `/balcão` caíram no `/balcao` com o manifesto novo, e o login salvo continuou valendo. O caso do app instalado está coberto por teste (não dá pra emular standalone no Playwright).
- **Daqui pra frente, falar "Balcão" com o usuário.** No código o nome continua caixa.

**Deploy (22/10, 19:40 BRT, push `c5a28d3..e27a6af`):** o usuário mandou subir no meio do serviço. O site novo entrou no ar às 19:40:42. Às 19:41:03 um processo novo (`320864-…`) publicou Malibu e Mercearia como `connected`, **sem QR, sem standby e sem restart no hPanel**. Na hora não havia pedido repassado nem evento de outro processo, ou seja, um processo só.
- A linha `9=qr` que aparecia antes vinha do meu backend local de teste: abrir o Balcão local chama `getBaileysStatus`, que conecta mesmo com `BAILEYS_AUTOCONNECT=false`. Ela foi sobrescrita pelo servidor novo.
- **Cuidado:** testar a tela do Balcão local contra o banco de produção publica um status falso em `baileys_status` até o dono de produção sobrescrever (≤10 s com o código novo no ar).
- **Pendente pro usuário:**
  - ativar as notificações num celular e testar;
  - reinstalar o Balcão no iPhone pelo `/balcao`, se quiser o nome novo;
  - abrir um app do Caixa já instalado, pra ver que continua no `/caixa`;
  - conferir no log do Hostinger linhas `tipo de mensagem não reconhecido`.

**Mercearia, 22/10 à noite: clientes caindo no WhatsApp do usuário.** Os clientes que liam o QR da porta escreviam pro número pessoal do usuário. Conferido pelo banco:
- a conexão da Mercearia não mudou desde a renovação do vigia às 20:01;
- desde 18/10 não chega nenhuma mensagem de cliente;
- o "WhatsApp do restaurante" (`waitlist_settings.whatsapp_number`) foi trocado às 20:55 pra **556281021536 ((62) 8102-1536)**;
- as entradas de hoje foram todas manuais.

**Causa provável:** QR da porta impresso com o número antigo. O usuário confirmou que a conversa do robô não estava no celular dele e que "agora está tudo certo".

**Ideia oferecida (não feita):** mostrar na tela qual número está conectado (`sock.user.id`) e avisar quando ele for diferente do número da porta. O sistema hoje não guarda o número conectado.

### 2026-10-23 — Reserva do Malibu sem origem (final 6553, diagnóstico)

**Relato do usuário:** uma reserva pelo Balcão do Malibu, do telefone final 6553, ficou como "não rastreada". O número novo só roda em anúncio, e a frase "Quero fazer uma reserva (cód. RESERVA)" só existe no anúncio.

**O que o banco mostra:**
- Contato 962, Ana Luiza, `556291896553`, criado em 23/10 às 12:28 BRT, com `source = organic` e sem `ad_id`, `ctwa_clid` ou `ad_referral_json`.
- A primeira mensagem foi "Quero fazer uma reserva (cód. RESERVA)", enviada de iPhone (id `3AC2…`). O robô fez a reserva (hoje 12h, 5 pessoas), e a equipe mudou pra 12:30 às 12:57.
- Os outros 10 contatos novos do Malibu desde 22/10 vieram com o cartão (`ctwa`, com clid). Entre eles está o 977, que mandou a mesma frase da reserva, também de iPhone, às 15:26.

**Conclusão:** a mensagem chegou **sem o cartão do anúncio** (`contextInfo.externalAdReply`). O código não perdeu nada, porque a origem é gravada a cada mensagem com o cartão. As causas prováveis, todas do lado do WhatsApp:
- o lead fechou a prévia do anúncio antes de enviar;
- ou a frase chegou por outro caminho (compartilhada, ou por um link `wa.me` com o mesmo texto).

Não dá pra provar qual foi: a mensagem crua não é guardada, e um cartão recusado pelo filtro (`sourceType` diferente de `ad` e sem `ctwaClid`) não gera log.

**Ideias oferecidas (não feitas):**
- logar e guardar o `externalAdReply` recusado pelo filtro;
- uma chave "número exclusivo de anúncios" que marque como Meta Ads (sem campanha) o contato novo sem cartão.

**Achados à parte:**
- "Posso mudar horário?" e "12:30", depois da reserva confirmada, ficaram 27 min sem resposta.
- O nome completo que ela mandou junto com o SIM foi ignorado: a confirmação repetiu "Ana Luiza".

### 2026-10-23 (continuação) — Mudar reserva pelo WhatsApp + número só de anúncios (branch `feat/reservas-mudar`, não enviada)

O usuário pediu as duas melhorias oferecidas no diagnóstico da Ana, mais uma ideia dele: o robô também atender quem quer mudar o horário ou a data. Pediu pra fazer direto, sem perguntas, então as decisões abaixo foram minhas.

**Robô de reserva (`reservationBot.js`, `reservationText.js`, commits `2eecf86` e `eea8665`):**
- **Quando age:** quem tem reserva confirmada futura e manda "MUDAR", "posso mudar o horário?", "trocar a data", "remarcar" ou "mudar pra sábado 20h" (`isChangeCommand`). Sem reserva marcada, a mensagem é ignorada.
- **Etapas novas:** `change_pick` (escolhe qual, quando há mais de uma), `change`, `change_time` e `change_confirm`.
  - Dia e horário na mesma frase vão direto pro resumo.
  - Só o horário usa o mesmo dia. "mudar o horário" mostra a lista do mesmo dia, e "mudar a data" pergunta o dia.
  - O horário escrito na frase é lido por `extractTime`, que exige "h" ou ":" ou "às": número sozinho pode ser item de lista.
  - A própria reserva não ocupa a mesa ao calcular as vagas (`slotsFor(..., exceptId)`). Grava com `updateReservation`, que já existia (trava por cliente e checa vaga).
- **Casos de borda:**
  - Duas respostas não entendidas passam pra equipe (antes, no caso da Ana, ficou 27 min sem resposta).
  - CANCELAR no meio da mudança vai pro cancelamento, que pede SIM.
  - Se a reserva foi cancelada pela equipe no meio, passa pra equipe e não muda nada.
  - "não" no resumo pergunta de novo pra quando.
- O número de pessoas **não** muda pelo robô. Fica com a equipe.
- **Nome no resumo:** um nome completo mandado na etapa do resumo corrige o nome da reserva (`correctedName`). Ele precisa ter só letras, de 2 a 6 palavras, e alguma palavra do nome atual: sem essa última regra, "tudo certo" viraria o nome.
- O texto `confirmed` agora termina com "Pra mudar o dia ou o horário, responda MUDAR." O Malibu usa os textos padrão, então já recebe. São 6 textos novos, editáveis no Configurar.

**Origem (commit `53b6425`):**
- Chave **"O WhatsApp deste cliente só roda em anúncio"** no cadastro do cliente (`clients.whatsapp_ads_only`).
  - Contato **novo**, recebido, de telefone, sem cartão e sem Link Rastreável passa a `source='ad'` com `tracking_method='ads_number'` (Meta Ads sem campanha), antes de entrar no funil.
  - Se depois chegar o cartão de verdade, vira `ctwa`.
  - A aba Origem explica que foi presumido. O contato fica fora da tabela por campanha do Dashboard WhatsApp, mas conta como Meta Ads.
- **Cartão não reconhecido:** `baileysMapper` devolve `unmatchedAdReply` quando vem `externalAdReply` sem `sourceType='ad'` e sem `ctwaClid`. Ele fica em `whatsapp_contacts.ad_reply_unmatched_json` (primeiro toque) e aparece na aba Origem.
- **Log:** todo contato novo sem cartão gera a linha `WhatsApp [client X]: contato novo N sem cartão de anúncio (...)`, com os dados do cartão não reconhecido quando houver.

**Testado:**
- Backend 406 testes, frontend 73, build ok.
- Ingest rodado contra o Postgres de produção dentro de transação com ROLLBACK, com um cliente temporário sem CAPI. O contato sem cartão foi presumido, virou `ctwa` quando chegou o cartão, e o cartão não reconhecido ficou guardado. Nada ficou gravado (só os ids das sequências foram consumidos).

**Não testado:** conversa real de mudança pelo WhatsApp e a tela do cadastro no navegador.

**Pendente pro usuário:**
- deploy, fora do horário de serviço do Malibu;
- depois do deploy, ligar a chave no Malibu (Clientes → editar);
- decidir se marca a Ana (contato 962) como Meta Ads presumido. A chave não age em contato antigo.

### 2026-10-26 — Respostas automáticas do Balcão (branch `feat/reservas-mudar`, commit `9f7cecf`, não enviada)

**Pedido do usuário:** antes de subir, o robô também deve responder localização e cardápio, de um jeito mais humano que a atendente. Ele mandou prints de duas respostas.

**O que as conversas do Malibu mostravam (21 a 26/10):**
- quem perguntava "Onde vocês ficam?" esperou até 14h;
- o cardápio ia como "cardapio rodizio" + link, de 15 min a 2h depois;
- quem perguntou o horário recebeu o bloco de preços;
- o `**negrito**` aparecia com os asteriscos, porque no WhatsApp o negrito é um asterisco só;
- uma promoção vencida em 30/09 foi mandada em 23/10;
- a localização foi um link enorme do Maps.

**Decisões do usuário (AskUserQuestion):**
- reservas continuam até 22h30, e o "reservas até 19h30" da equipe não vale;
- sexta tem almoço e jantar a partir das 17h;
- o almoço vai das 12h às 15h30;
- os preços da equipe valem, sem promoção.

**Como ficou:**
- **`infoText.js`:** `detectInfoTopics` reconhece cardápio, preços, horário e localização, e só em mensagem de até 15 palavras (pergunta longa fica com a equipe). `isOtherQuestion` reconhece "Tenho outra dúvida". Os textos padrão ficam em `DEFAULT_INFO_SETTINGS`.
- **`infoBot.js`:**
  - Usa os textos de `reservation_settings.config.info` e manda uma resposta por assunto, com `sentBy='bot_info'` e "digitando".
  - O convite pra reservar (`reserveHint`) vai no fim, só pra quem não tem reserva nem está no meio de uma.
  - Não repete o mesmo assunto pro mesmo contato em 12h (tabela `info_replies`, gravada antes do envio) e trata uma mensagem por vez por contato.
  - Para quando a equipe responde (`isBotPaused`).
  - "Tenho outra dúvida" responde "Claro, pode mandar sua dúvida 🙂" e o resto fica com a equipe.
- **Ingest:** o infoBot roda depois do robô de reserva, só quando ele devolve `ignored`. Por enquanto só existe pra cliente com reservas ligadas, porque a configuração mora lá.
- **Robô de reserva:** pergunta de cardápio, preço etc. no meio da reserva não conta como "não entendi". Ele devolve `ignored`, a resposta automática responde e a reserva continua no mesmo passo (era o caso do contato 951).
- **Balcão → Reservas → Configurar:** seção "Respostas automáticas", com chave e um texto por assunto. Assunto em branco não é respondido.

**Testado:**
- Backend 423 testes, frontend 73, build ok.
- infoBot rodado contra o Postgres de produção numa transação com ROLLBACK: respondeu, não repetiu, e respondeu só o assunto que tinha texto.

**Bloqueado:** gravar os textos do Malibu e mudar a sexta (hours[5] = 12:00–14:30 + 17:00–22:30). O modo auto barrou a escrita no banco de produção. O script está pronto no scratchpad desta sessão (`save-malibu-info.mjs`, tem `--dry`). A alternativa é colar os textos no Configurar depois do deploy e trocar a sexta lá mesmo (a tela de horários já está no ar).

**Não testado:** envio real pelo WhatsApp. O link do Maps (`/maps/place/MALIBU+SUSHIBAR/@-16.7118064,-49.2735557,17z`) não pôde ser conferido daqui.

### 2026-10-26 (continuação) — No ar: mudar reserva, número só de anúncios, respostas automáticas e variações

- **Deploy 1:** o usuário fez o push de `4f222e3` (o meu foi bloqueado pelo modo auto). O bundle novo confirmou, e Malibu e Mercearia ficaram `connected` sem QR. A tabela `info_replies` foi criada.
- **Variações** (commit `b38138b`, push meu, liberado pelo usuário):
  - `infoText.js` expande as abreviações (vcs, qto, qnt, hr, loc...) e reconhece muitas formas de perguntar ("onde?", "fica onde?", "manda a loc", "que horas abre?", "tá aberto?", "quanto?", "tem promoção?", "quais os pratos?"). A lista fica nos testes.
  - "quanto tempo" não conta como preço.
  - Rodado nas 54 mensagens distintas já recebidas pelo Malibu: 19 responderiam, nenhuma por engano.
- **Malibu configurado** pelo `save-malibu-info.mjs`, com o usuário liberando: respostas automáticas ligadas com os textos de cardápio, preços, horário e localização, e a sexta com jantar a partir das 17h (hours[5] = 12:00–14:30 + 17:00–22:30).
- **Ainda desligado:** a chave "só roda em anúncio" do Malibu.
- **Lacuna oferecida (não feita):** "gostaria de fazer uma reserva" e "Quero reserva para 12h" não disparam o robô de reserva, que só começa com RESERVA ou com o código.

### 2026-10-26 (continuação) — Pedido de reserva escrito (commit `23dac71`, enviado)

- **`isReservationIntent`** (`reservationText.js`) reconhece pedidos como "gostaria de fazer uma reserva", "Quero reserva para 12h", "aceitam reserva?", "fazem reserva?", "dá pra reservar pra sábado?" e "como faço pra reservar?".
  - Fica de fora quem fala de reserva que já existe ("já fiz a reserva", "tenho uma reserva", "minha reserva de sábado está..."), quem quer cancelar ou mudar, e mensagem de mais de 30 palavras.
  - **Muda a decisão de 21/10**, que mandava "aceitam reserva?" pra equipe: agora essa frase inicia o robô, a pedido do usuário.
- **`extractPartySize`** lê "mesa para dois", "4 pessoas", "somos 3", "pra 6" e "casal". Não vale número solto, hora ("para 12h", "pra 19:30") nem data ("pra 25/10"). Grupo com criança fica pra pergunta.
- **Robô:** `startFromIntent` aproveita pessoas, dia e horário da frase e pergunta só o que falta.
  - Quando pula a pergunta de pessoas, abre com o texto novo `greeting` ("Olá, {nome}! Vamos fazer sua reserva no {restaurante} 🙂").
  - O dia e o horário ditos antes de saber as pessoas ficam em `wantedDay`/`wantedTime` até ser hora de usar.
  - Na etapa do dia, "sábado às 20h" já escolhe o horário.
  - Um segundo pedido escrito logo no começo não conta como "não entendi".
  - Refatoração: `stepDay` e `chooseTime` saíram do switch.
- **Testado:** backend 440 testes, frontend 73, build ok.
  - Nas mensagens reais com "reserv": "Queremos uma reserva para 10 pessoas" vai pra equipe (maior que a maior mesa).
  - "Gostaria de reservar tmb uma mesa para dois as 12:30" lê 2 pessoas e 12:30.
  - Nenhum disparo indevido.
- **Chave "só roda em anúncio" do Malibu:** a gravação no banco foi bloqueada pelo modo auto. O usuário liga pela tela (Clientes → editar Malibu).

### 2026-10-26 (continuação) — Ajustes do fluxo pelas conversas reais (commit `6978a86`, não enviado)

O usuário relatou o final 4326, e eu revisei as outras conversas do robô do dia.

- **4326:** a pessoa respondeu "Para 3 pessoas hoje" e o robô perguntou o dia de novo. A etapa de pessoas agora aproveita o dia e o horário da mesma frase. Também passou a preferir `extractPartySize` ("dia 25, 2 pessoas" é 2, não 25).
- **Perfil "📵":** saía "Olá, 📵!". `displayName` (`waitlistText.js`) tira do nome tudo o que não é letra, e `firstName` usa ele. O robô de reserva limpa o `profileName` na entrada. Sem nome, o robô diz "Olá!" e pergunta o nome.
- **Ausência do WhatsApp Business:** "Agradecemos sua mensagem. Não estamos disponíveis..." saiu 1min46s depois e pausou o robô, como se fosse atendente. `isAutomaticReply` (`whatsappIngest.js`) reconhece esses textos e não pausa. Essa mensagem tem um link do **Agenda de Mesa** (agendademesa.com.br/malibu), que concorre com o robô. Sugeri ao usuário desligar a ausência no celular do Malibu.
- **Gilmar ("Vou ver aqui e assim que definir, aviso"):** o robô insistia e passava pra equipe. `isDeferral` agora encerra com o texto novo `later` ("Combinado! Quando decidir...") e não pausa o robô.
- Testado: backend 446 testes, frontend 73, build ok.
- **Deploy:** esperando o ok do usuário, porque às 17h17 o Malibu já estava aberto.
- **Correção (usuário, 26/10):** a mensagem "Não estamos disponíveis..." com o link do Agenda de Mesa foi mandada **por uma pessoa**, porque só a Further tem o número. Então o certo é pausar o robô, e `isAutomaticReply` foi retirado antes do deploy (commit seguinte). O usuário vai treinar a equipe do Malibu nesta semana. Até lá, erros de uso da equipe ficam de lado, e melhoramos o que der pelo sistema.

### 2026-10-27 — Importador de CSV do Google Ads (Malibu e Giulí)

Contexto: o Google Ads do Malibu e da Giulí está travado por verificação da conta (o usuário não conseguiu conectar nem se dar admin; tentar de novo só depois de 7 dias). O Meta dos dois funciona. O usuário pediu o importador e o deploy direto, sem perguntar.

- **Tela:** em Chaves e APIs, aba Google Ads, abaixo do formulário (só admin), cartão "Importar CSV do Google Ads" para o cliente selecionado no topo. Escolhe o arquivo, mostra uma prévia (campanhas, dias, período, gasto, cliques, impressões, conversões) pra conferir com o Google Ads, e só grava ao confirmar. O usuário exporta sozinho: Campanhas → período → segmentar por Tempo → Dia → baixar CSV.
- **Backend:** `POST /api/campaigns/import-google?clientId=..[&dryRun=1]` (`campaignImportController.js`), corpo `text/plain` com `express.text` de 5 MB na própria rota (o parser JSON global limita em 100 kb). Parser em `services/googleCsvImport.js` (testado): aceita export em português ou inglês, delimitador `;`, `,` ou tab, título e linha de total no topo/rodapé, números `1.234,56` ou `1,234.56`, datas ISO / dd/mm/aaaa / mês por extenso. O frontend decodifica UTF-16 (o Google às vezes baixa assim).
- **Regras:** respeita `data_start_date` do cliente (dias antes são descartados e a prévia avisa). Reimportar o mesmo período só atualiza (mesmo upsert do sync). Linhas repetidas do mesmo dia são somadas. O CSV não traz o ID da campanha, então a campanha entra com `campaign_id = "csv:<nome normalizado>"`. `conversions` é INTEGER no banco, então o importador arredonda.
- **Quando a API do Google for ligada:** depois de cada sync do Google com sucesso, `adoptCsvCampaigns` (`syncService.js`) junta a campanha `csv:` com a campanha real de mesmo nome do mesmo cliente: os dias que só existem no CSV passam pra campanha real, os dias que a API também trouxe ficam com o valor da API, e a campanha `csv:` é apagada. Não duplica. Se o nome da campanha mudar entre o CSV e a API, não junta (ficam duas); apagar a `csv:` na mão resolve.
- **Testado:** 6 testes novos (parser, datas, números, junção) e os do sync passam; build do frontend ok. A junção foi testada no Postgres de produção dentro de uma transação desfeita (dia só do CSV foi movido, dia dos dois ficou com o da API). O endpoint foi chamado em `dryRun` com o Malibu (descartou o dia anterior a 05/10). **Não testado:** a tela no navegador logado como admin e uma importação de verdade com CSV baixado do Google Ads.
- **Observação:** o sync do Google normal (`googleAdsSync`) passa `conversions` fracionário e a coluna é INTEGER; pode dar erro no Postgres se uma campanha tiver conversão quebrada (0,5). Não aconteceu até agora (Alma e Recreio). Se acontecer, arredondar em `fetchGoogleAdsData`.
- **Pendente (usuário):** exportar e importar o CSV do Malibu e da Giulí; depois de ~03/11, tentar de novo o vínculo com a MCC e cadastrar o customer ID (sem `login_customer_id` se for acesso direto, como no Alma).

### 2026-10-31 — Anexos no Balcão (branch `feat/balcao-anexos`, commit `0a8093f`, não enviada)

**Pedido do usuário:** os atendentes precisam mandar arquivos pelo Balcão (imagens do cardápio e outras coisas).

**Como ficou:**
- **Tela (`ContactDetailPanel`, vale pro Balcão e pro modal do admin):** clipe à esquerda do campo de resposta. Aceita vários arquivos de uma vez, mostra a prévia (miniatura pra imagem, nome pro resto, X pra tirar) e também pega imagem colada com Ctrl+V. O texto digitado vira a legenda do **primeiro** arquivo. Se um falhar no meio, os que faltam ficam na prévia.
- **Rota:** `POST /api/whatsapp/conversations/:id/attachment` com `express.raw` (16 MB) só nela. O corpo é o arquivo (`application/octet-stream`), e nome, tipo e legenda vão em `X-File-Name`, `X-File-Type` e `X-Caption` (com `encodeURIComponent`). Staff e admin. Pausa o robô de reserva igual à resposta de texto.
- **`sendMediaToContact` (`whatsappSender.js`):** grava o arquivo em `whatsapp_media` (limite 15 MB, igual à mídia recebida) e a mensagem com `media_id`/`media_type`/`media_filename`. O corpo é a legenda ou o mesmo rótulo da mídia recebida (`📷 Imagem`, `📎 nome.pdf`), que a tela esconde.
  - **Tipo:** só JPEG/PNG vão como foto e só MP4/3GP como vídeo. O resto (PDF, WEBP, HEIC...) vai como documento. Áudio não tem legenda no WhatsApp, então a legenda sai numa mensagem de texto depois.
  - **Baileys:** a linha é gravada **antes** com id próprio (como o robô), pro eco cair no `ON CONFLICT` e não baixar o arquivo de novo. `sendViaBaileys(..., { media })` lê os bytes do banco, então pela ponte entre processos só viaja o `mediaId`.
  - **Cloud API:** `uploadCloudMedia` (`/{phone}/media`) + `sendWhatsAppMedia` por id (`metaWhatsAppApi.js`).
- **Testado:** backend 460 testes, frontend 73, build ok. O caminho HTTP (JSON global + `express.raw`, cabeçalhos com acento e emoji, 3 MB) foi conferido num Express local.
- **Não testado:** envio real pelo Baileys e a tela no navegador. Não rodei o Balcão local contra o banco de produção, porque o envio iria pela ponte pro WhatsApp de verdade. **Também não sei o limite de corpo do proxy do Hostinger.** Se arquivo grande der erro (413/502) e pequeno passar, é o proxy, e aí a saída é reduzir a imagem no navegador antes de enviar.
- **Ideia oferecida (não feita):** guardar os arquivos fixos (cardápio, mapa) num lugar do Balcão pra mandar com um clique, sem procurar no computador toda vez.
- **Deploy (31/10, 14:02, sábado):** a pedido do usuário, `feat/balcao-anexos` foi juntada na `main` (fast-forward) e enviada (push `c80baf1..b14d84a`). O bundle novo confirmou às 14:03, e a rota nova responde 401 sem token. Não consegui ver o status do WhatsApp depois do deploy: a leitura do banco de produção foi barrada pelo modo auto. Pedi pro usuário conferir se está "Conectado" (se aparecer `standby`, reiniciar o app no hPanel).

### 2026-11-03 — Lembrete de reserva, avaliação pós-visita e resumo semanal do dono (não enviado)

**Pedido do usuário:** depois de uma lista de ideias inspirada nos concorrentes (Tintim, Kommo, Anota AI, Goomer...), mandou implementar o que der **só com o Baileys** (API oficial só depois de reunião com os donos; Evolution API + n8n + VPS só depois do dia 15). Total autorização.

**Decisões minhas:**
- Só o que **responde a quem já falou com o restaurante** (lembrete e avaliação vão pra quem fez reserva, uma vez por reserva, em horário comercial). **Reativação em massa e disparo frio ficaram de fora de propósito:** é o uso que derruba número de Baileys; fica pra API oficial.
- Tudo **desligado por padrão** e por cliente, no mesmo `reservation_settings.config` (chave `followup`).
- Só clientes com `reservations_enabled` e `connection_type = 'baileys'`.

**Como ficou:**
- `followupText.js` (puro, testado): textos padrão, `isReminderDue` (N horas antes, nunca antes das 8h nem nos últimos 45 min; reserva feita depois do ponto de envio não recebe), `isReviewDue` (depois do fim da reserva, 9h–22h, até 20h depois), `isConfirmReply` (SIM/confirmo...), `parseRating` (1 a 5, "nota 4", estrelas), `parseOwnerPhones`.
- `followupBot.js`: `runReminders` e `runReviewRequests` reservam a linha (`reminder_sent_at`, `review_requested_at`) **antes** de enviar, então dois processos não mandam em dobro; falha no envio libera a reserva. `handleInboundForFollowup` trata o SIM (grava `client_confirmed_at` e agradece) e a nota (grava `rating`; 4–5 manda o link do Google, 1–3 pede desculpa, **pausa o robô e chama a equipe** com o aviso "Precisa de atendimento").
  - Avaliação vai pra quem a equipe marcou **Chegou**, ou pra quem confirmou presença no lembrete. Quem está pausado (equipe conversando) não recebe.
  - No ingest, a ordem é: robô de reserva → (se `ignored`) acompanhamento → (se `ignored`) respostas automáticas.
- `ownerReport.js`: resumo da semana anterior (segunda a domingo), toda **segunda depois das 9h**, uma vez por cliente (`owner_reports`, PK cliente+tipo+semana, reservada antes de enviar). Conversas novas (e quantas de anúncio), reservas e pessoas, compareceram / não vieram / sem marcação / canceladas, % de comparecimento, confirmaram pelo lembrete, investimento e custo por reserva, nota média, campanha que mais trouxe reservas. Envia direto pelo Baileys pro(s) telefone(s) do dono (`sendViaBaileys`), sem criar contato no Balcão.
- `followupScheduler.js`: tick de 5 min (1º tick 60 s após subir), ligado em `server.js` junto com `BAILEYS_AUTOCONNECT` (o backend local com `BAILEYS_AUTOCONNECT=false` **não envia nada**).
- Banco (aditivo): `reservations.reminder_sent_at`, `client_confirmed_at`, `review_requested_at`, `rating`, `rated_at` e tabela `owner_reports`.
- Rota `POST /api/reservations/followup/report` (botão "Enviar o resumo agora" no Configurar; usa os telefones **já salvos**).
- Balcão: seção nova no Configurar (liga/desliga, horas antes, link do Google, telefones, textos) e selos na lista de reservas ("Lembrete enviado", "Confirmou presença", "Nota N").

**Testado:** backend 485 testes (25 novos), frontend 73, build ok. O SQL (listas de lembrete/avaliação e as estatísticas do resumo) foi rodado contra o **Postgres de produção dentro de uma transação desfeita** (colunas criadas e revertidas, envio falso, nada gravado). Resumo de exemplo do Malibu (26/10 a 01/11): 37 conversas, 35 de anúncio, 2 reservas, R$ 637 investidos.

**Não testado:** envio real pelo Baileys e a tela do Configurar no navegador.

**Observação importante:** na semana de 26/10 as 2 reservas ficaram "sem marcação" no Balcão: a equipe quase não clica em **Chegou / Não veio**. Isso enfraquece o comparecimento no resumo e a avaliação (que depende de "Chegou" ou do SIM no lembrete). Vale combinar com o Malibu de marcar.

**Pra colocar no ar:** deploy fora do horário de serviço do Malibu (se aparecer `standby`, reiniciar o app no hPanel) → Balcão do Malibu → Reservas → Configurar → ligar lembrete (3 h antes) e avaliação (link do Google do restaurante), cadastrar o WhatsApp do dono e ligar o resumo; usar "Enviar o resumo agora" pra conferir.

**Ideias ainda não feitas (todas viáveis no Baileys):** alertas proativos de campanha (CPL subindo, anúncio sem entrega), ranking de criativos por reserva, no-show por campanha no Dashboard WhatsApp, lista de espera que oferece a vaga de cancelamento, tempo médio de resposta (SLA) no Balcão, arquivos fixos (cardápio, mapa) com um clique. **Só com API oficial:** reativação de clientes inativos, aniversário, campanhas de disparo.

### 2026-11-03 (continuação) — Ideias restantes do Baileys (não enviado)

O usuário mandou fazer as ideias que ainda cabiam no Baileys. Seis entregas:

1. **Ranking de criativos + no-show por campanha** (`campaignInsights.js`, `GET /api/whatsapp/insights`, `components/InsightsPanel.jsx` no topo do Dashboard WhatsApp). Por anúncio: conversas, reservas, conversão, % que não veio. Por campanha: investimento, custo por conversa/reserva, % que não veio. Veredito só com volume: **Escalar** (≥8 conversas, ≥2 reservas, conversão ≥1,5× a média) e **Pausar?** (≥10 conversas e 0 reservas). No-show só aparece com ≥3 reservas marcadas (Chegou/Não veio). Só Meta (a atribuição por anúncio vem do `meta_ad_cache`); gasto é por campanha, não por anúncio.
2. **Tempo de resposta (SLA)**: mediana da 1ª resposta, % em até 5 min e conversas sem resposta há mais de 15 min (mediana porque conversa da madrugada estica a média). Aparece no painel e no resumo semanal do dono.
3. **Alertas de campanha** (`computeAlerts`): comparam os 3 dias anteriores a hoje com os 7 antes disso. Três regras: ativa que parou de gastar (**sem entrega**), gastou ≥R$30 e **nenhuma conversa** (e antes trazia), **custo por conversa ≥1,5×** o anterior (base ≥5 conversas). Banner no Dashboard e, se ligado, mensagem diária (depois das 9h, uma por dia por cliente, reservada em `owner_reports`) para o WhatsApp da **agência** (`followup.alert_phones`), não pro dono.
4. **Lista de espera de vaga** (`vacancyWaitlist.js`): dia lotado → o robô sugere outro dia e oferece "responda AVISAR" (`followup.vacancy_enabled`). Quem aceita entra em `reservation_waiters`. Quando uma reserva é **cancelada ou mudada** (`setReleaseHook`, ligado em `server.js`) e a cada 5 min no agendador, o 1º da fila recebe os horários que abriram e a conversa de reserva continua no passo "escolher horário" (reaproveita o fluxo normal: nome → confirmar). A vaga fica com ele 30 min; depois passa pro próximo. Só 8h–22h, respeita pausa do robô, não atravessa conversa de reserva em andamento. Textos novos editáveis: `waitOffer`, `waitAdded`, `waitOpened`.
5. **Arquivos salvos do Balcão** (`quickFilesController.js`, `components/QuickFilesMenu.jsx`, tabela `quick_files`, até 30 por restaurante, 15 MB cada): ícone de pasta ao lado do clipe; clique no arquivo manda pra conversa (mesmo caminho dos anexos), "Salvar um arquivo novo" guarda cardápio/mapa.
6. **Configurar**: novos campos (lista de espera, alertas, telefone da agência) e os 3 textos novos.

**Testado:** backend 503 testes (18 novos: ranking, SLA, alertas, envio de alertas, lista de espera completa, fluxo AVISAR no robô), frontend 73, build ok.

**Não testado / pendente:**
- **SQL novo verificado no Postgres real** (com autorização do usuário, transação desfeita, envio falso, nada gravado): ranking, tempo de resposta, dados dos alertas, `reservation_waiters` (inclusive a oferta de vaga e o upsert), `quick_files` e o resumo semanal com tempo de resposta, tudo sem erro. Resultados com o Malibu: 68 conversas nos últimos 30 dias, mediana da 1ª resposta menos de 1 min (o robô responde na hora), 64% em até 5 min, 4 sem resposta; o alerta de "sem entrega" disparou em 1 campanha.
- Envio real pelo Baileys, telas no navegador.
- Os alertas e a lista de espera ficam em Reservas → Configurar, então só aparecem pra cliente com reservas ligadas (hoje, o Malibu). Alertas pros outros clientes pediriam uma tela própria.
- Reativação de cliente inativo, aniversário e disparos continuam só com a API oficial.

### 2026-11-03 (terceira leva) — Painel do dono, comanda→ROAS, Google offline e mais (não enviada)

Pedido do usuário: fazer o resto da lista (menos Google Meu Negócio e delivery, que ficam pra depois, e a API oficial, que só daqui a algum tempo). A **fidelidade deve ficar pronta e inativa**, pra ligar no painel depois de falar com o cliente.

**Entregas:**
1. **Painel do dono** (`pages/OwnerSummaryPage.jsx`, `GET /api/owner/summary?period=week|month|last_month`, `ownerSummary.js`): números grandes (conversas, reservas, comparecimento, investimento, custo por reserva, vendas lançadas) com variação contra o período anterior de mesmo tamanho, frases em linguagem simples ("Em resumo") e botão **Imprimir / PDF** (usa o `@media print` que já existia). Serve também de **relatório mensal** (Este mês / Mês passado). Item de menu "Resumo do dono" pra todos os papéis.
2. **Valor da comanda → venda → ROAS**: no cartão da reserva "Chegou" aparece o campo "Comanda R$". Salvar cria uma venda em `real_conversions` (`reservations.conversion_id`), move o card pra etapa de venda e dispara o Purchase da Meta; editar o valor só atualiza a mesma venda (não conta duas vezes, não reenvia). Por isso entra sozinho no ROAS por campanha do Dashboard WhatsApp. Rota `POST /api/reservations/:id/spend`. O resumo semanal do dono ganhou a linha de faturamento e retorno.
3. **Conversão offline do Google** (`googleOfflineConversions.js`): a mesma venda vai pro Google (`uploadClickConversions`) quando o contato veio de Link Rastreável com `gclid`, o cliente tem credenciais do Google, o ID da ação de conversão (tipo "Importação de cliques", criada no Google Ads) e a chave ligada em **Links e Conversões**. Cada envio entra em `conversion_events` com `platform='google'`. **Não validado contra o Google de verdade** (só com fetch falso nos testes): o Google do Malibu e da Giulí ainda está travado, e no Alma/Recreio ninguém criou a ação. Primeiro teste real: criar a ação, ligar e lançar uma venda de contato com gclid, e olhar o status em "Disparos".
4. **Fora do horário** (`afterHoursBot.js`): última etapa da cadeia dos robôs. Janela configurável (padrão 23:00–10:00, pode atravessar a meia-noite); responde 1 vez a cada 12h por pessoa e marca `whatsapp_contacts.after_hours_at`, que vira o selo "Fora do horário" na lista do Balcão até a equipe responder.
5. **Perguntas frequentes** (`info.faq`, `matchFaq`): lista de "palavras-chave → resposta" editável (vegano, estacionamento, criança...), até 20. Casa gênero/plural ("vegano" pega "vegana"). Só roda se nenhum assunto fixo (cardápio, preço, horário, local) respondeu a mesma mensagem.
6. **Cadeia dos robôs no ingest** reescrita como lista: reserva → lembrete/avaliação → fidelidade → respostas automáticas → fora do horário. O primeiro que trata encerra; erro num não derruba os outros.
7. **Implantação** (`OnboardingPage`, `GET /api/owner/onboarding`, admin): checklist por cliente com o que está pronto (Meta, Google, campanhas, WhatsApp, link rastreável, Pixel, reservas com mesas e horários, respostas automáticas, link do Google, WhatsApp do dono) e onde fazer o que falta; "Abrir" leva à aba certa.
8. **Unidades** (`UnitsPage`, `GET /api/owner/units`, admin): compara os restaurantes lado a lado, agrupados por **"Grupo / rede"** (`clients.group_name`, campo novo no cadastro do cliente). 🏆 no que mais reservou.
9. **Sazonalidade** (`seasonality.js`): Namorados, Mães, Pais, Páscoa, Carnaval, Black Friday, Natal, Réveillon, confraternizações etc., com a antecedência pra começar a campanha e uma dica. Aparece no painel de indicadores do Dashboard WhatsApp ("Datas para planejar campanha"). Datas móveis calculadas por regra (testadas).
10. **Clube de fidelidade — INATIVO** (`loyalty.js`): +1 ponto por visita ("Chegou"), meta e prêmio configuráveis, o cliente é avisado a cada ponto, "pontos" devolve o saldo, ao completar a meta ganha o prêmio e o saldo desconta (`loyalty_points`). **Chave `followup.loyalty_enabled` desligada** em Reservas → Configurar → Clube de fidelidade; ligar só depois de combinar com o restaurante. Cartão da reserva mostra "★ n pts" quando há saldo.

**Fica pra depois (combinado):** Google Meu Negócio, pedido de delivery pelo WhatsApp, reativação/aniversário/disparos (API oficial).

**Testado:** backend 527 testes (20 novos em `batch3.test.js` + sazonalidade), frontend 73, build ok.
**Não testado / pendente:**
- **SQL novo não rodado no Postgres real** (resumo com vendas, unidades, implantação, `loyalty_points`, comanda, `after_hours_at`, listagem de reservas com saldo de pontos). Rodar a verificação (transação desfeita) com autorização do usuário antes do deploy.
- Envio real pelo WhatsApp, telas no navegador, impressão em PDF, conversão do Google.
- Tabelas/colunas novas são criadas na subida do servidor (`initDb`).

**Deploy da terceira leva (03/11):** push `59c7211..d414af8`, bundle novo confirmado e APIs novas respondendo 401 (as tabelas novas foram criadas na subida). SQL verificado antes no Postgres real (resumo, unidades, implantação, comanda→venda, fidelidade, fora do horário, Google desligado): tudo ok. Não consegui ver o status do WhatsApp do Malibu/Mercearia depois do deploy (precisa de login): conferir se está "Conectado".

### 2026-11-03 (ajustes do dia) — Resumo não é só de reserva, ROAS sai, alerta "sem entrega" falso (commitado, não enviado)

Feedback do usuário depois de ver o painel no ar: (1) o alerta "Atenção nas campanhas / sem entrega" era de uma campanha que **ele mesmo pausou**; (2) o Resumo do dono estava centrado em reserva, mas o anúncio também serve pra cardápio, localização e passar no restaurante: mais interessantes são conversas, visualizações, impressões e cliques; (3) o ROAS aparecia zerado porque a equipe não lança valor, então **sai por enquanto**.

- **Causa do alerta falso:** `campaigns.status` só era gravado pelo sync para campanhas com dados no período (`fetchMetaAdsData` devolve só linhas de insights). Campanha pausada deixa de ter dados, o status nunca atualizava e ficava `ACTIVE`. **Correção:** `fetchCampaignStatuses` (`metaAdsSync.js`) lê o status de TODAS as campanhas da conta e dos conjuntos de anúncio; campanha ACTIVE com todos os conjuntos parados vira `PAUSED` (`resolveCampaignStatus`); `updateCampaignStatuses` (`syncService.js`) grava depois de cada sync por conta (erro aí nunca derruba o sync). O alerta some depois da próxima sincronização.
- **Resumo do dono / resumo semanal (WhatsApp) / Unidades:** `collectStats` agora traz `impressions`, `clicks`, `topics` (assuntos pedidos, de `info_replies`, pessoas distintas por assunto) e `topCampaignConversations`; saíram `revenue`, `sales` e `roas`. `derive` tem custo por conversa, por clique e CTR. Reserva e comparecimento só aparecem quando há reserva; sumiu o aviso de "sem marcação no Balcão" do resumo do dono.
- **ROAS removido de:** KPI do Dashboard (e o "Receita" do cartão de Conversões), relatório executivo (`ReportModal`), `PresentationView`, tabela de campanhas, tabela do Dashboard WhatsApp, Resumo do dono, Unidades, resumo semanal. Ficou na tela "WhatsApp & Conversões" (lançamento manual de vendas) e como opção de gráfico em `ChartsSection` (não é mais padrão; o 4º gráfico padrão virou Cliques). Os dados de venda continuam sendo gravados; quando a equipe passar a lançar valor, é só recolocar.
- **Testado:** backend 530 testes, frontend 73, build ok. **Não rodei** o SQL novo no Postgres real (topics, impressões/cliques, campanha por conversas, `UPDATE campaigns ... IS DISTINCT FROM`) nem o sync contra a Meta de verdade (a chamada `/adsets` e o efeito no alerta).

### 2026-11-08 — Vetor (outro projeto, `Agência Further/CRM teste`): checagem geral e teste visual descartado

Registrado aqui a pedido do usuário; nada deste repositório mudou. O Vetor está no branch `vetor-fase3` (36 commits fora do master), e nenhum código foi alterado nesta sessão.

- **Funcionando:** 669 testes e TypeScript sem erros, todas as telas, relatório, PDFs de relatório (cliente e agência) e de carta, busca de empresa no Google Places.
- **Não testado:** diagnóstico novo de ponta a ponta. O 3×3 ficou na tela de confirmação de débito (~US$ 0,29) e não foi executado. O último completo é o nº 10, de 06/11, com tudo certo menos o volume de busca.
- **Bug 1, posição média:** `summarizeRanking` (`src/lib/ranking.ts`) faz a média só dos pontos onde a empresa apareceu; o laudo (`RankingReport`, `resumoDoAlvo`) conta os outros como 21. No nº 10 dá 8,5 contra 15,5, e a nota de Maps dá 63 na carta/nota geral contra 28 no laudo.
- **Bug 2, carta:** `campos.cidade` não vem preenchido a partir do diagnóstico, e o texto sai com "em ." e "negócios de em parte das buscas". Sem frase de mercado, o Consultivo mostra "[preencher: dado de mercado]".
- **Menor:** o relatório tem rolagem lateral em 1024 px.
- **Pendências do usuário:** ativar a PageSpeed Insights API (a chave leva 403, confirmado no nº 10), `GOOGLE_ADS_DEVELOPER_TOKEN`, criar o login e pôr `VETOR_DB_PATH` no `.env.local`.
- **Decisão:** testado nas capturas um visual F1 + Red Bull Racing + Further (CSS injetado só para a imagem). O usuário preferiu **manter o visual original**; não retomar sem ele pedir.
- **Acesso de fora de casa:** o Vetor só roda no PC de casa. Túnel público só depois de ativar o login, porque hoje quem tivesse o link veria os dados e poderia rodar scans cobrados. O usuário preferiu acessar em casa.
- **Próximo:** corrigir os dois bugs e rodar o scan de teste, com autorização do débito.


### 2026-11-10 — Balcão sem conversas desde 08/11 (diagnóstico, nada alterado)

O usuário notou que o Balcão não registra conversa de WhatsApp desde 08/11. Leitura no Postgres de produção (transação só leitura):
- **Malibu (cliente 9):** última mensagem em 08/11 às 16:02 (pedido de cardápio respondido pelo robô). `baileys_status` diz `connected`, mas o vigia recicla a conexão a cada 20 min com "nenhum evento do WhatsApp há 20 min", e nada chega. A sessão abre sem pedir QR, mas o WhatsApp não entrega nada a ela. Enquanto isso, a Meta mostra 84 cliques em 09/11 no [TRF] Rodízio, que leva ao WhatsApp da Página do Malibu. Conclusão: conexão zumbi do lado do WhatsApp, que o vigia não resolve.
- **Mercearia (cliente 13):** caiu em 08/11 às 02:50 e está pedindo QR (`QR refs attempts ended`), ou seja, o aparelho foi desconectado no celular.
- Não houve deploy desde 03/11 (`origin/main` = `b8c83b3`), então não foi mudança no sistema.
- A Confraternização do Malibu vai para o 62 9241-4052, que não está no Balcão. Esses cliques nunca aparecem lá.

**Correção (ação do usuário, com o celular de cada casa):** no celular, abrir WhatsApp → Aparelhos conectados, remover o aparelho antigo do sistema, e escanear o QR novo no Balcão → WhatsApp. Se o QR do Malibu não aparecer porque a sessão ainda "conecta", é preciso resetar a sessão (apaga a pasta de sessão e pede QR novo), feito junto com quem está com o celular.
**Ideia:** o vigia só renova. Ele deveria avisar (alerta no WhatsApp da agência) quando a conexão passa, por exemplo, 6 h no horário de funcionamento sem nenhuma mensagem recebida, para isso não passar dois dias sem ninguém ver.

### 2026-11-10 (noite) — Correção: o Balcão do Malibu não estava quebrado

O diagnóstico de "conexão zumbi" acima estava **errado**. O usuário testou o número (+55 62 8281-3491) e ele funciona, e às 19h03 e 19h04 duas mensagens de anúncio entraram no Balcão normalmente. O vigia renova a conexão a cada 20 min sem mensagem, e isso é o comportamento normal num período parado, não um sinal de defeito. A própria Meta contou 0 conversas em 09-10/11: ninguém mandou mensagem. O problema é a conversão da campanha [TRF] Rodízio (otimizada para clique, 84 cliques e 0 conversas, 2/3 dos cliques em Stories do Facebook), não o sistema. A Mercearia, essa sim, continua pedindo QR.
**Lição:** antes de culpar a conexão, comparar com as conversas que a Meta conta (`messaging_conversation_started_7d`); se lá também é zero, ninguém escreveu.

### 2026-11-10 (tarde) — "Token inválido ou expirado" na dashboard: refresh token do Google renovado

- Testei todas as credenciais do banco (sem imprimir segredos). **Meta:** os 4 clientes válidos, sem expiração. **Google:** o refresh token do Recreio (5) e do Alma (7, mesma cópia) estava vencido (`invalid_grant`).
- Gerado token novo com `get-google-refresh-token.js` (autorização no Chrome Trabalho) e gravado nos clientes 5 e 7 com `update-google-token-db.js`. Validado com `validate-google-token.js`: Recreio lista 4 campanhas, Alma 2.
- `get-google-refresh-token.js` ganhou `NO_OPEN_BROWSER=1` (não abre o navegador sozinho, pra abrir a URL no Chrome Trabalho em vez do Edge). O client_id/secret vêm da credencial do banco por um wrapper temporário, sem aparecer na tela.
- **Segunda vez** que o token vence (a primeira foi 19/10, ~3 semanas antes). Hipótese: o app OAuth no Google Cloud está em modo "Testing" (refresh token vale 7 dias). **Ação do usuário:** publicar o app em "Production" (Google Cloud → APIs e serviços → Tela de consentimento OAuth). Sem isso vai vencer de novo. Ainda não confirmado.
- Giulí e Malibu não têm credencial Google (CSV). Ao renovar de novo, atualizar as duas linhas (5 e 7).

### 2026-11-10 (noite) — Contatos de eventos na dashboard + CTR no lugar de Conversões no gráfico (não enviado)

Contexto: nas 4 casas as conversões de novembro caíram muito (gasto menor e campanhas de tráfego que não viram conversa; as de tráfego foram trocadas por engajamento na Meta nesta data). As campanhas de **eventos** levam ao WhatsApp 62 9241-4052 por link (`api.whatsapp.com`), número que não está ligado à Página, então a Meta nunca conta conversa nelas e a dashboard mostrava 0.

- **Contatos de eventos:** campanha de eventos = nome com `4052` ou `[EVT]` (`isEventCampaign` em `metaAdsSync.js`; mesma regra em SQL, `EVENT_CAMPAIGN_SQL` em `campaignController.js`). O sync da Meta busca `inline_link_clicks` e grava em `daily_metrics.event_contacts` (coluna nova, criada no `initDb`) só para essas campanhas. **Não soma em conversões.** Resumo e gráfico diário trazem `event_contacts`, `event_spend` e `cost_per_event_contact`; a lista de campanhas traz `total_event_contacts` e `is_event`.
- **Tela:** card "Contatos de eventos" (só aparece se houver contatos no período), coluna Conversões mostra "N contatos de eventos" nas campanhas de eventos, e a métrica "Contatos de eventos" entrou no seletor do gráfico.
- **Gráfico, só nesta semana (pedido do usuário para a reunião dos clientes de 11/11):** padrão passou de Investimento/Conversões/CPA/Cliques para **Investimento/CPA/Cliques/CTR**. A chave do localStorage virou `further_ads_chart_metrics_v2` para a escolha antiga salva no navegador não trazer Conversões de volta. **Para desfazer:** voltar `conversions` no `DEFAULT_METRICS` e trocar a chave para `_v3`. O card "Conversões" e o modo apresentação continuam mostrando conversões (não foi pedido mexer).
- **Testado:** backend 533 testes (1 novo), frontend 73, build ok. SQL do resumo verificado no Postgres real numa transação desfeita (ALTER + consulta): reconhece as 3 campanhas 4052 (Giulí 999, Recreio 979, Malibu 1016). **Não testado:** sync real com `inline_link_clicks` e a tela no navegador. Depois do deploy, o primeiro sync (janela de 30 dias) preenche os contatos; até lá o card não aparece.
- **Deploy (10/11, 19:32):** a pedido do usuário, push `4002293..3ff623d`. O bundle novo (`index-MSDCmTYl.js`) confirmou com a chave `_v2` e o texto "Contatos de eventos". Subiu em horário de serviço do Malibu: conferir se o WhatsApp do Balcão segue "Conectado" (se aparecer `standby`, reiniciar o app no hPanel).
- **Visto de passagem:** no banco, o gasto de novembro do Giulí (cliente 8) soma R$ 239,80, contra ~R$ 450 na Meta. Conferir se o sync do Giulí está atrasado.


### 2026-11-11 — Eventos do Giulí e do Recreio viram formulário de cadastro
- Pedido do usuário: tirar eventos do tráfego (conversas ruins). O 4052 está no ezchat e não liga às Páginas; a Meta não aceita link de WhatsApp no formulário.
- **Novas páginas no ar** (push `6b45d87..0fca4ff`, 16:00): `/privacidade.html` (política dos formulários) e `/eventos-giuli.html`, `/eventos-recreio.html` (botão para o WhatsApp 4052). Ficam em `frontend/public`.
- Campanhas de cadastro criadas no Gerenciador e ajustadas pela API (IDs na memória `campanhas-eventos-numero-4052`). O nome delas não leva "4052" de propósito: `isEventCampaign` trataria como evento por link e esconderia os cadastros. Os cadastros entram como conversão (`lead`/`onsite_conversion.lead_grouped`).

### 2026-11-12 — Rastreio de conversões do Recreio ligado no Balcão (só banco, sem código)

A pedido do usuário (o Recreio foi conectado no Balcão por Baileys hoje, número 5562981479128), ligada a Meta Conversions API do Recreio (client 5), direto no Postgres de produção:
- `capi_settings`: pixel `1632524085197382` ("Recreio Bar - Pixel", compartilhado com o Malibu na conta de anúncios), `enabled = true`, sem código de teste.
- `crm_stages` id 1 ("Novo lead"): `meta_event = 'Lead'`, igual ao Malibu.
- `whatsapp_settings` do Recreio tinha `waba_id = 'WABA_TEST'` e `phone_number_id = 'PHONE_123'` (sobra de teste de 28/09). Trocados para o placeholder `'baileys'`, como no Malibu: com `WABA_TEST`, o `conversionEvents.js` mandaria o evento como `business_messaging` com uma WABA falsa.
- Antes de gravar: o token Meta do Recreio lê o pixel e um evento com `test_event_code` foi aceito (`events_received: 1`).
- `whatsapp_ads_only` do Recreio **não** foi ligado: o 8147-9128 é o número principal da Página, recebe gente que não veio de anúncio.

Achado: o Malibu tem "Novo lead" → Lead, mas **não tem linha em `capi_settings`**, então nenhum evento do Malibu vai para a Meta (`conversion_events` estava vazia). Falta confirmar com o usuário se liga também. Ainda não houve contato novo do Recreio depois da mudança para ver um evento real no registro.

**Continuação (12/11/2026), a pedido:** Malibu (client 9) também ligado: `capi_settings` com o mesmo pixel `1632524085197382`, `enabled = true`. O token Meta do Malibu lê o pixel e o evento de teste foi aceito. A etapa "Novo lead" → Lead e o `waba_id = 'baileys'` já estavam certos. Recreio e Malibu agora mandam conversões para o mesmo pixel; para separar as casas no Gerenciador de Eventos, só pela campanha/anúncio de origem.

### 2026-11-12 (noite) — Nome do contato virando o nome da casa ("Recreio Bar") no Balcão

Sintoma (usuário): no Balcão do Recreio, contatos aparecem como "Recreio Bar". Causa: no Baileys, mensagem enviada pelo próprio celular do restaurante (`fromMe`) chega no `messages.upsert` com o `pushName` **da empresa**; o `baileysMapper` mandava isso como `profileName` e o upsert (`COALESCE(excluded.profile_name, ...)`) sobrescrevia o nome do cliente. No Malibu quase não aparece porque o número é só de anúncio e a equipe responde pelo Balcão; no Recreio o número é o principal e a equipe responde pelo celular. A Mercearia tem o mesmo problema (14 contatos "Mercearia Original").

Correção (não commitada, aguardando OK de deploy): `baileysMapper.js` só usa `pushName` em mensagem recebida; teste novo em `baileysMapper.test.js`. Suíte do backend: 533/533.

Pendente: limpar os nomes já gravados (`UPDATE whatsapp_contacts SET profile_name = NULL WHERE (client_id=5 AND profile_name='Recreio Bar') OR (client_id=13 AND profile_name='Mercearia Original')`, 3 + 14 contatos); o nome real volta na próxima mensagem do cliente. O classificador bloqueou esse UPDATE sem liberação explícita.

**Deploy (12/11, ~18:10), a pedido ("sobe e limpa"):** push `6e7bfb2..0550dda` (correção + 4 commits do diário). Às 18:12 o processo novo assumiu (`baileys_status.instance_id` mudou para `1996650-…`), e Recreio, Malibu e Mercearia ficaram `connected` (o Recreio passou ~1 min como `disconnected` na troca). Limpeza feita: 3 contatos do Recreio e 14 da Mercearia com `profile_name = NULL`; em 6 min de observação nenhum nome da casa voltou.

### 2026-11-13 — Robô de reserva do Malibu atropelou "E o executivo?"

Conversa da Karla (contato 2453, ~10h06): no passo de pessoas ela perguntou "Qual o valor?" (respondido pelas respostas automáticas) e depois "E o executivo?". Nada respondia "executivo" (nem assunto fixo nem pergunta frequente), então o robô tratou como resposta não entendida e mandou "Me manda só o número de pessoas". Ela fechou a reserva (sáb 14/11, 13h, 2 pessoas) sem resposta sobre o executivo.

- **Banco (feito, a pedido):** pergunta frequente do executivo no Malibu (`reservation_settings.config.info.faq`, client 9): palavras `executivo, executivos, prato executivo, 3 tempos, tres tempos`; texto "sexta a domingo, 12h às 15h30, 3 tempos (entrada, prato principal e sobremesa), a partir de R$ 49,90", tirado dos criativos e do horário dado pelo usuário. Os pratos de cada dia não estão no texto (o usuário não sabe além dos criativos).
- **Código (não commitado, aguardando OK de deploy):**
  - `reservationBot.js`: no `retry`, pergunta frequente também conta como info (antes só os 4 assuntos fixos), então a reserva espera e o `infoBot` responde. Pergunta que o robô não sabe responder (`isQuestion`: tem "?" ou começa com qual/quanto/como/onde/quando/"e o"...) não gasta tentativa: avisa no Balcão (`needsAttention`) e responde "Anotei sua pergunta e te respondo por aqui 🙂 Enquanto isso, vamos seguindo com a reserva:" + a pergunta do passo (chave nova `questionToStaff`, sem a palavra "equipe" por regra). No passo do nome, texto com "?" não vira nome.
  - `infoBot.js`: se uma pergunta frequente bate, o assunto fixo `prices` sai ("qual o valor do executivo?" responde o executivo, não a tabela do rodízio).
  - Testes: 5 novos; backend 538/538.
- **Visto de passagem:** os criativos do rodízio do almoço dizem "das 12h às 16h"; o texto de preços/horário no Balcão diz 15h30.

**Deploy (13/11, 10h44), a pedido:** push `0550dda..f1490ce`. Às 10h45 o processo novo assumiu (`baileys_status.instance_id` `1060342-…`) e Recreio, Malibu e Mercearia seguiram `connected`.

### 2026-11-13 (noite) — Evento de etapa (Lead) só para contato que veio de anúncio

O usuário notou que o Recreio "não registra as conversões do tráfego" e perguntou por conversas que começam com "Olá, tenho uma dúvida sobre o Recreio Bar!". Leitura no Postgres de produção (transação só leitura, a pedido):
- Essa frase é a do botão Reservas do **Linktree**, não está em nenhum dos 83 anúncios da conta `act_1641105394012172`. Esses contatos entram como `organic` (certo).
- Recreio desde a ligação (12/11): 33 contatos novos, 11 `ad`. Um veio da Cartela ("Link: … Olá! Posso ter mais informações sobre isso?") **sem** o cartão do anúncio e ficou orgânico.
- `conversion_events` do Recreio: 28 Lead, todos `sent`, `action_source = 'chat'`; **18 de contatos orgânicos** (Linktree, fornecedor, pedido de vaga). Como é Baileys (sem WABA), nenhum vai como `business_messaging` com `ctwa_clid`: a Meta só casa pelo telefone, então quase nada aparece atribuído às campanhas. Isso só muda com o número na API oficial.
- Meta 12–13/11: 39 conversas; a diferença para o Balcão vem de Confraternização (vai para o 4052) e de HH Semana/HH Sexta/Cartela com destino Direct/Messenger também.

**Mudança (a pedido):** `fireStageEvent` só envia o evento da etapa se `whatsapp_contacts.source = 'ad'` (cartão do anúncio, número só de anúncio ou Link Rastreável da Meta); senão devolve `not_from_ad` e não grava em `conversion_events`. Purchase (venda lançada) continua indo para qualquer contato. Vale para todos os clientes com CAPI ligada (Recreio e Malibu hoje). Teste novo; backend 539/539. Os 18 Lead orgânicos já enviados não têm como ser desfeitos na Meta.

### 2026-11-16 — Balcão só com conversas de anúncio (Recreio)

Pedido do usuário: tirar as orgânicas do Balcão do Recreio. A chave `whatsapp_ads_only` **não** serve: ela marca todo contato novo sem cartão como Meta Ads (`ads_number`), o que transformaria Linktree, fornecedor e pedido de vaga em "anúncio" e voltaria a mandar Lead para o pixel (desfaz o ajuste de 13/11). Não foi ligada.

- **Chave nova** `clients.balcao_ads_only` (criada no `initDb`), no cadastro do cliente: "Balcão mostra só conversas de anúncio". Só filtra a tela, não muda a origem de ninguém.
- `balcaoOriginFilter` em `services/whatsappOrigin.js`: com a chave ligada, `GET /api/whatsapp/conversations` e `GET /api/whatsapp/kanban` trazem só `source IN ('ad', 'google_ads')`; com `origin=all` trazem tudo. As duas respostas levam `adsOnly`.
- Tela: botão "Só anúncios · mostrar orgânicas" embaixo da busca do Balcão e "Mostrar orgânicas" no funil; só aparecem com a chave ligada. A busca por nome/telefone continua achando todos.
- Efeito colateral aceito: com as orgânicas escondidas, as não lidas delas não entram no contador da aba/ícone, e o destaque "Precisa de atendimento" de uma conversa orgânica só aparece com o botão ligado.
- Google: o usuário vai trocar o botão do site e do card do GMN. Recomendado usar o Link Rastreável (`/r/<slug>` com `utm_source=google`), que grava o contato como `google_ads` pelo código "(cód. XXXXX)". Frase fixa no texto não é reconhecida pelo código.
- **Testado:** backend 542/542 (3 novos), frontend 73/73, build ok. **Não testado:** tela no navegador e consulta no Postgres real.
- **Pendente:** commit e deploy (a pedido); depois, ligar a chave no Recreio (Clientes → editar).

**Deploy (16/11, 17:27), a pedido ("sobe agora"):** push `8e4ae48..92f37b3`, bundle `index-BTUDuN6A.js` no ar. Chave ligada no Recreio (client 5) direto no banco: `balcao_ads_only = true`. Hoje o Balcão do Recreio mostra 18 dos 66 contatos (o resto fica no botão). Recreio, Malibu e Mercearia `connected` no processo novo; o cliente demo (27) ficou `connecting`. Tela não conferida no navegador.

### 2026-11-16 — Links Rastreáveis do Google para o Recreio

A pedido, criados direto no banco (não existia nenhum link no sistema), número 5562981479128:
- id 3 `furtherads.online/r/recreio-google`: "Google · Card do Google (GMN)", `utm_source=google`, `utm_medium=gmn`, mensagem "Olá! Vi o Recreio no Google e queria mais informações."
- id 4 `furtherads.online/r/recreio-site`: "Google · Site", `utm_source=google`, `utm_medium=site`, mensagem "Olá! Vim pelo site do Recreio e queria mais informações."
- `classifyClickSource` grava quem chega por eles como `google_ads`, então aparecem no Balcão só com anúncio. Testados com curl: 302 para o wa.me com "(cód. XXXXX)"; os 2 cliques de teste foram apagados.
- Pendente (usuário): colocar os links no botão de WhatsApp do site e no card do Google Meu Negócio.

### 2026-11-17 — Refresh token do Google renovado de novo

- Gerado token novo (`get-google-refresh-token.js`, autorização no Chrome Trabalho) e gravado nos clientes 5 (Recreio) e 7 (Alma) com `update-google-token-db.js`. Validado com `validate-google-token.js`: Recreio lista 4 campanhas, Alma 2. Arquivo temporário do token apagado.
- Terceira renovação (19/10, 10/11, 17/11): venceu em 7 dias, o que confirma a hipótese do app OAuth em "Testing". **Ação do usuário ainda pendente:** publicar o app em "Production" (Google Cloud → APIs e serviços → Tela de consentimento OAuth), senão vence de novo ~24/11.

### 2026-11-17 (IA) — Atendente com IA (Gemini) no Balcão do Malibu (branch `feat/atendente-ia`, não enviada)

Pedido: o robô de reserva atropelava a conversa (caso Wender Vieira, contato 3561: "aniversário da minha esposa" → "Me manda só o número de pessoas"). O usuário quer uma atendente natural, tom de casa, que converta mais, usando o que já está cadastrado para os robôs. Decisões do usuário: abordagem A (Gemini conversa em tudo), grupo acima do limite → "só um momento, vou verificar a disponibilidade de mesa" + aviso à equipe, testar na camada **gratuita** (só paga se o cliente contratar). Nada pode ser **enviado** a clientes durante o desenvolvimento (o sistema está no ar): o roteiro de teste só lê o banco.

- **Como funciona:** com `reservation_settings.config.ai.enabled`, a IA assume o lugar de Reservas, Respostas automáticas e Fora do horário (lembrete/avaliação e fidelidade continuam antes). Espera 6 s sem novas mensagens e responde uma vez; um turno por vez por contato; para quando a equipe responde. Ferramentas validadas pelo código (`aiTools.js`): checar vaga, reservar (`source: 'ai'`, idempotente), listar/cancelar as reservas do próprio contato, repasse à equipe. Grupo acima de `maxParty` (6 no Malibu) nunca grava. Se o Gemini falhar antes de qualquer efeito, a cadeia antiga responde; depois de reserva/cancelamento/repasse a equipe só é avisada.
- **Arquivos:** `aiConfig.js`, `geminiClient.js` (fetch, sem SDK), `aiTools.js`, `aiPrompt.js`, `aiConcierge.js`, ligação em `whatsappIngest.js`, tabela `ai_replies` (tokens, tempo, ferramentas, repasse; no `initDb`), cartão "Atendente com IA" em `ReservationSettings.jsx`, roteiro `backend/scripts/ai-concierge-try.mjs`.
- **Liga/desliga:** desligada por padrão. Com números em "Só responder pra estes números", só eles falam com a IA; os demais seguem com os robôs de hoje. Sem lista, responde todo mundo.
- **Gemini real (simulação):** a chave do usuário está só em `backend/.env` (ignorado pelo git). `gemini-flash-latest`, `gemini-3.5-flash` e `gemini-3.8-flash` deram 503 "alta demanda" e os 2.5-* deram 404 (indisponíveis para contas novas); `gemini-flash-lite-latest` e `gemini-3.5-flash-lite` respondem em ~1–3 s. Padrão ficou `gemini-flash-lite-latest` (troca por `GEMINI_MODEL`). A camada gratuita deu 429 em rajadas (cai nos robôs antigos).
- **Achados no teste real, já corrigidos:** (1) a IA chamava `create_reservation` de novo no "sim, pode confirmar" → agora devolve `already_booked`; (2) o modelo prometia "só um momento" sem chamar o repasse → prompt reforçado + proteção que avisa a equipe no Balcão (sem pausar a IA); (3) dois turnos simultâneos no mesmo contato → fila por contato.
- **Privacidade/custo:** na camada gratuita o Google pode usar as conversas (nome, telefone) para melhorar produtos; antes de abrir para clientes reais, trocar para a chave paga (só a variável). Estimativa: ~US$ 9–18/mês com 10–15 conversas/dia (US$ 18–36 a partir de 01/01/2027, quando o preço do Flash dobra); medir pela tabela `ai_replies` na primeira semana.
- **Observações:** a IA não vê áudio/imagem (só o rótulo); mudar o horário de uma reserva vai para a equipe; mensagens pendentes na espera de 6 s se perdem num restart (ficam não lidas no Balcão). Revisão final feita pelo próprio executor, sem revisor independente.
- **Pendente (precisa do OK do usuário):** push da branch/merge, chave no Hostinger, ligar com número de teste, conversa de teste real, depois esvaziar a lista para abrir ao Malibu.

**Teste real da IA (17/11, ~21:30 BRT): a IA não entrou.** O contato de teste foi respondido pelos robôs antigos (`bot_reserva`/`bot_info`). Causa: a lista `test_phones` tinha o celular com o 9 (11 dígitos) e o WhatsApp guarda 145 dos 149 contatos do Malibu sem o 9 (12 dígitos, `55 62 8147-9128`), então `isAiActiveFor` não casava. Correção `fix/ia-nono-digito`: a comparação ignora o país e o 9 extra dos dois lados (teste novo). Lição: ao testar com um número, a chave de comparação de telefone brasileiro tem que ignorar o 9. Não apagar a conversa de teste antes de eu olhar (o contato apagado leva junto as linhas de `ai_replies`).

**Primeiro teste real da IA (17/11, 18:58 BRT, número de teste do usuário, Malibu): funcionou.** A Maria se apresentou, respondeu uma mensagem por vez, usou `check_availability`, e `ai_replies` gravou 3 linhas (~2,1 mil tokens de entrada e ~20–50 de saída por resposta; 4,3 mil com ferramenta; 1,4–4,7 s no Gemini, ~16 s da mensagem até a resposta com a espera de 6 s). Falhas achadas: (1) assumiu "hoje" sem o cliente dizer o dia; (2) disse "a gente trabalha com ordem de chegada, é só vir", que **não está em nenhum texto cadastrado** (inventou política). Correção no prompt (`fix/ia-prompt`): nunca assumir o dia e, para política da casa não cadastrada, não confirmar nem negar e chamar o repasse; reconfirmado com o Gemini real em simulação. **Pendente do usuário:** cadastrar no Malibu o que vale para chegar sem reserva (ordem de chegada, sujeito à disponibilidade, mesa guardada até 19h30), como pergunta frequente. Modelo lite alucina mais que um Flash maior; reavaliar com a chave paga.

**Bug da reserva automática (17/11, achado no teste real):** a Maria confirmou dia e horário (amanhã 19:15, 4 pessoas) e disse que "avisou a equipe", mas **nenhuma reserva foi gravada**. Causa: eu gravava `source: 'ai'` e a tabela `reservations` só aceita `'whatsapp'` ou `'manual'` (`reservations_source_check`, erro 23514). A ferramenta deu `tool_error` e a IA caiu no repasse (`ai_replies` id 7: `create_reservation`, `handoff_to_staff`, motivo "Erro ao criar reserva automaticamente"). Meus testes usavam um `createReservation` falso e não pegaram. Correção (`fix/ia-prompt`): a IA grava `source: 'whatsapp'`; teste novo lê o CHECK do `db.js` e confere a origem; a auditoria agora marca a ferramenta que deu erro (`create_reservation!tool_error`). Confirmado no Postgres real em transação desfeita (`'ai'` falha, `'whatsapp'` grava; nenhuma linha sobrou). **Lição:** código que grava no banco precisa de pelo menos uma verificação contra o Postgres real, porque o fake não aplica CHECK/FK. A reserva da conversa de teste (Nicolas, amanhã 19:15) **não existe**; se for conferir, o teste precisa ser repetido depois do deploy.

**Segundo teste real da IA (17/11, ~19:10 BRT): falhou por causa do modelo, não do banco.** O contato de teste (apagado a pedido antes de repetir) foi ao ar com o `source: 'whatsapp'` já corrigido, mas o `gemini-flash-lite-latest` errou a conta ("eu e mais 4" = 5 pessoas) e chamou o repasse com o motivo "Grupo com mais de 6 pessoas (... 5 pessoas está dentro do limite de 6)"; o repasse pausa a IA por 12 h na conversa, então nem respondeu a ordem de chegada. No replay com o Gemini real também apareceram: comentário interno vazando para o cliente ("*(Handoff acionado ...)*"), número de pessoas inventado ("Para 2 pessoas, certo?") e a frase de grupo grande copiada para um grupo de 5. Correções (`fix/ia-grupo`): (1) quem decide o grupo grande é `check_availability` (`handoff: true` + `say`); a frase "só um momento, vou verificar a disponibilidade de mesa" saiu do prompt e vem só no resultado da ferramenta (`HANDOFF_SAY`); (2) `cleanReply` remove comentários internos e nomes de ferramenta antes de enviar; resposta que sobra vazia vira falha; (3) regras: contar o total de pessoas ("eu e mais 4" = 5), não assumir o número de pessoas, confirmar horário ambíguo ("6:15" → "18:15, certo?"), motivo do repasse em uma frase curta. Replay com o Gemini real: 5 pessoas reserva sem chamar a equipe; 10 pessoas chama a equipe. A camada gratuita deu 429 e tempo limite em rajadas. O modelo lite continua mais frágil que um Flash maior: reavaliar com a chave paga antes de abrir para clientes.

**Terceiro teste real da IA (17/11, ~19:20 BRT): passou, com uma ressalva.** Fluxo completo pelo número de teste: se apresentou como Maria, entendeu "amanhã 6 e meia / eu e mais 4 pessoas" (18:30, 5 pessoas), perguntou "posso confirmar?" e **gravou a reserva** (id 30, `source: 'whatsapp'`, ligada ao contato), respondeu o "ok, obrigado" e, na ordem de chegada, disse que ia confirmar com a equipe sem afirmar nada (~2,2–5,2 mil tokens de entrada por resposta). Ressalva: o app **reiniciou às 22:20:00 UTC (19:20 BRT), sem push novo**, ~9 s depois de duas mensagens do cliente, e a espera de 6 s (só em memória) se perdeu: o cliente ficou sem resposta até escrever de novo. Causa do reinício não confirmada (a Hostinger pode reiniciar por conta própria; perguntar ao usuário se mexeu em algo). Correção (`fix/ia-recupera`): `recoverPendingAiReplies` na subida do app (45 s depois, só com `BAILEYS_AUTOCONNECT` ligado) responde conversas em que a última mensagem é do cliente, tem menos de 10 min e a IA está ligada pra ele (respeita a lista de teste e ignora grupos); consulta conferida no Postgres real, só leitura, com o envio trocado por print. **Sobras do teste em produção:** contato 3626 (Nicolas, número do usuário) e reserva id 30 (Malibu, 18/11 18:30, 5 pessoas) ocupam a Agenda; apagar/cancelar antes de abrir para clientes (o lembrete automático também mandaria mensagem ao número de teste).

**Selo e pausa da IA no Balcão (17/11, `feat/ia-selo-balcao`):** no teste real não aparecia nada dizendo que a Maria estava atendendo. O selo "Robô atendendo / pausado" + botões Pausar/Retomar já existiam (`BotStatusBar.jsx`, `GET/POST /api/whatsapp/contacts/:id/bot`, pausa de 12 h), mas só apareciam com conversa ativa do robô antigo (`reservation_conversations`) ou com o robô pausado, e a IA não cria essa linha. Correção: `contactBot` agora devolve `ai` e `aiName` (IA ligada para o contato, respeitando a lista de teste e ignorando grupo) e `active` fica verdadeiro com a IA; o selo mostra "Maria (IA) atendendo esta conversa" / "Maria (IA) pausada até HH:MM" e os botões viram "Pausar IA" / "Retomar IA". O repasse da própria IA e a resposta da equipe também pausam por 12 h. **Não feito:** marcador de IA na lista de conversas (só dentro do painel da conversa) e chave para desligar a IA de todo o Malibu fora do Configurar.

**Etiqueta na lista e pausa geral da IA (17/11, `feat/ia-selo-balcao`):** (1) `GET /api/whatsapp/conversations` devolve `ai` ('on' | 'paused' | null, via `aiStateFor`) por conversa e `aiName`; a lista do Balcão mostra "IA" (atendendo) ou "IA pausada" (pausa da conversa: equipe respondeu ou ela chamou a equipe). Conferido contra o Postgres real, só leitura: no Malibu 1 conversa 'on' (a de teste), 99 sem etiqueta. (2) **Pausa geral:** `reservation_settings.config.ai.paused` (padrão false); com `paused` a IA não responde ninguém (`isAiActiveFor` devolve false), e os robôs de antes voltam a responder; `AiPauseSwitch.jsx` no topo da lista do Balcão ("Maria (IA) atendendo · [Pausar tudo]" / "pausada · [Retomar]", com confirmação ao pausar), só aparece com a IA ligada no Configurar, e usa o mesmo `PUT /api/reservations/settings` que a equipe (PIN) já usa. A recuperação após reinício também respeita a pausa geral. Não testado no navegador (exige login em produção).

### 2026-11-18 — Google do Alma e do Recreio fora da dashboard desde 10/11 (token) + diagnóstico do Alma

- O usuário achou a dashboard do Alma "horrível" antes de uma reunião com o cliente. Causa principal: o sync do Google falhava com `Token has been expired or revoked` (sync_jobs de 17/11 já mostrava). O último dia do Google no banco era 10/11, então a dashboard perdeu ~350 conversões/semana do Google (rotas e ligações da PMax) e ficou só com a Meta (~20-25 conversas/semana).
- Token novo gerado com `get-google-refresh-token.js` (client_id/secret lidos da credencial do cliente 5 por um wrapper no scratchpad, `NO_OPEN_BROWSER=1`, autorização no navegador do app) e gravado nos clientes 5 e 7 com `update-google-token-db.js`; arquivo apagado. `validate-google-token.js` ok nos dois. Sync rodado localmente (`syncClients([7, 5])`): Alma Google 30 linhas, Recreio 53; os dois com dados até 18/11.
- Quarta renovação (19/10, 10/11, 17/11, 18/11). O app OAuth segue em "Testing". **Ação do usuário ainda pendente:** publicar em "Production".
- Fora do repositório (Meta/Google Ads, registrado na memória do Claude): no Alma, 30 dias de Meta deram 123 conversas iniciadas e só 25 com 2ª mensagem; Facebook e mulheres 65+ geram conversa que morre no primeiro "olá". Executivo, Pratos e a nova Seleção de Drinks passaram para só Instagram 25-54. Na PMax do Alma, 96% das conversões são "como chegar"; visitas à loja passaram a contar como meta de lance.
- Ideia não feita: mostrar no Alma a 2ª mensagem (`messaging_user_depth_2_message_send`) ao lado da conversa iniciada, e as visitas à loja estimadas do Google.

### 2026-11-18 (tarde) — Visitas ao restaurante (Google) na dashboard (no ar)

- Pedido do usuário, para a reunião do Alma: mostrar as visitas à loja estimadas pelo Google.
- `googleAdsSync.js`: segunda consulta (`segments.conversion_action_category = 'STORE_VISIT'`, `metrics.all_conversions`; a categoria precisa estar no SELECT) e `mergeStoreVisits` junta por campanha+dia em `storeVisits`. Se a consulta falhar, só avisa no log e grava 0, sem derrubar o sync. Testes em `googleAdsStoreVisits.test.js`.
- Banco: `daily_metrics.store_visits NUMERIC DEFAULT 0` (`initDb`). `upsertDailyMetric` grava; o importador de CSV grava 0 (sobrescreve o dia se reimportar).
- Resumo (`getMetricsSummary`): `store_visits`, `google_spend` e `cost_per_store_visit` (gasto do Google / visitas); diário com `store_visits`. Tela: card "Visitas ao restaurante" (só aparece com visitas no período), 4º quadro no slide de capa do modo apresentação e métrica no seletor do gráfico.
- Testado: backend 631/631, frontend 73/73, build ok; busca real no Google do Alma (31 linhas, 256 visitas em 30 dias) e SQL no Postgres real em transação desfeita.
- **Deploy (18/11, ~14h50):** push `c6de397..da225cf`, bundle `index-B6KfYZvd.js` com o texto novo; a coluna foi criada pelo deploy. Sync rodado em seguida: últimos 30 dias, Alma 249 visitas (R$ 1.335 no Google, ~R$ 5,36 por visita) e Recreio 124 (R$ 1.101). As visitas chegam com ~4 dias de atraso. **Não conferido na tela** (precisa de login).

**Quarto teste real da IA (18/11, número final 6053): passou.** Reserva completa (id 31, gravada com `source: 'whatsapp'`), pedido de mudar horário → repasse, cardápio por link, "tem oniguiri?" → "vou confirmar com a equipe". O usuário usou "Retomar IA" (pausa do repasse) e funcionou. Conversa e reserva de teste apagadas (contato do final 6053 no Malibu; o contato de mesmo número da Mercearia, cliente 13, não foi tocado). O número 6053 foi **acrescentado à lista de teste** (`ai.test_phones`); a lista agora tem 3 entradas (duas terminadas em 7496 e uma em 6053).

**Três mudanças (`feat/ia-cardapio-alteracao`):** (1) **Aniversário é reserva comum:** o repasse fica para bolo, decoração, promoção de aniversário não cadastrada, desconto, sala, pagamento e reclamação. (2) **A IA altera a reserva sozinha:** ferramenta `update_reservation` (dia, horário e/ou pessoas) da própria reserva do contato, pelas mesmas regras de vaga da reserva nova (a própria reserva não conta como ocupando a mesa), grupo acima do limite vai para a equipe, falha do Gemini depois dela só avisa a equipe. (3) **Cardápio detalhado:** `ai.menu_details` (até 8000 caracteres, campo no cartão "Atendente com IA") entra no prompt; item que não está no texto nem nas perguntas frequentes não é confirmado nem negado ("não temos" proibido): ela confirma com a equipe. Conferido com o Gemini real em simulação (aniversário, alterar para 19h30, onigiri, pizza). **O Cardápio do Malibu no Clipfood não dá para ler por programa:** a página só mostra os pratos depois de o cliente cadastrar nome e telefone (e o Goomer do executivo carrega por JavaScript); não foi preenchido nenhum cadastro. O texto precisa ser colado pelo Malibu no Configurar. Custo: cada 1000 caracteres de cardápio somam ~300 tokens de entrada em toda resposta.

**Cardápio do Malibu organizado (18/11):** o usuário colou o à la carte (≈110 itens com preço) e as listas do Rodízio Especial, Bebidas do Rodízio e Rodízio Premium (Clipfood, atrás do cadastro de nome e telefone). Texto compacto de 5.849 caracteres (~1,8 mil tokens por resposta, uns US$ 1–2 a mais por mês no modelo lite), com a lista do Rodízio Especial marcada como completa e o Premium só como "itens do cardápio Premium". Regra nova no prompt (`fix/ia-lista-completa`): nunca negar item que não está no texto, **exceto** quando o cardápio diz que a lista é completa (ex.: "oniguiri no rodízio?" → "não faz parte do rodízio, mas temos à la carte por R$ 22"). Conferido com o Gemini real em simulação: oniguiri (só à la carte), niguiri de polvo (R$ 44, 2un), wagyu (só Premium), pizza (equipe). **Pendente:** gravar o texto em `ai.menu_details` do Malibu (a pedido do usuário) e confirmar com a casa se o Premium inclui também os itens do Especial e se as bebidas listadas são as inclusas no rodízio.

### 2026-11-18 (noite) — Piloto da atendente com IA: só anúncio, dados escondidos e relatório (branch `feat/ia-piloto`, não enviada)

Spec `docs/superpowers/specs/2026-11-18-piloto-ia-malibu-design.md`, plano `docs/superpowers/plans/2026-11-18-piloto-ia-malibu.md`. Decisão do usuário: a IA **sempre** atende só lead de anúncio; enquanto estiver ativa os robôs antigos ficam em segundo plano e voltam sozinhos quando ela estiver desligada/pausada ou falhar (erro, cota, resposta vazia; exceto depois de reserva/alteração/cancelamento/repasse, em que só a equipe é avisada). Continua no plano **grátis** do Gemini (só paga se o Malibu contratar). Resposta ao usuário: o crédito pré-pago de R$ 200 do Google fica na conta de faturamento (vale para qualquer projeto ligado a ela, só para a API do Gemini), não reembolsável, validade de 12 meses; zerou, todas as chaves da conta param (HTTP 402).

- **Só anúncio:** `ai.only_ad_leads` (padrão **true**, vale também para configs antigas, que são mescladas com o padrão). `isAiActiveFor(settings, waId, source)`: com a regra ligada, só `source === 'ad'` (origem ausente = desligada). A origem vem de `whatsapp_contacts.source` lida em `whatsappIngest.js` (depois do bloco que marca como anúncio os números `whatsapp_ads_only`) e também vale na recuperação após reinício, no selo do painel (`contactBot`) e na etiqueta da lista (`aiStateFor`, que já recebia `wc.source`). Erro ao ler a origem cai nos robôs de hoje. Caixa "Só leads de anúncio" em `ReservationSettings.jsx` (marcada por padrão).
- **Dados escondidos:** `aiRedact.js` (`redactPii`, `redactContents`) troca telefone, CPF, CNPJ e e-mail por `[telefone]`, `[CPF]`, `[CNPJ]`, `[e-mail]` só na cópia enviada ao Gemini (`runAiTurn`); o banco e o Balcão continuam com o texto original. Datas, horários, "somos 12" e preços não são alterados (telefone = 10 a 13 dígitos; 11 dígitos colados sem 9 depois do DDD viram CPF). O primeiro nome do cliente ainda vai ao Gemini (a Maria precisa dele); o telefone da reserva vem do contato, no código. Conferido: nenhuma ferramenta devolve telefone/CPF/e-mail ao modelo.
- **Relatório:** `node scripts/ai-pilot-report.mjs --client 9 --from 2026-11-18 [--to AAAA-MM-DD]` (só leitura de `ai_replies`): conversas atendidas, respostas, reservas criadas/alteradas/canceladas, repasses e motivos, falhas, limite por hora, tokens e tempo médio. `ai_replies` hoje está **vazia** (apagar uma conversa de teste apaga as linhas dela em cascata); não apagar conversas durante o piloto se o relatório importar.
- **Testes:** backend 669/669 (+ relatório, 7 novos), frontend 73/73, build ok. Sem teste de componente para o checkbox (o `ReservationSettings.jsx` não tem teste); conferido só por build.
- **Do usuário antes de ligar:** avisar o Malibu do piloto e de que as conversas de anúncio vão ao Google (sem os dados pessoais); merge/push da branch; em Balcão → Reservas → Configurar, conferir "Só leads de anúncio" marcada, **tirar a lista de números de teste** (senão só eles falam com a IA), clicar "Retomar" no topo do Balcão; confirmar com a equipe se o Premium inclui o Especial e quais bebidas entram (valores do rodízio: almoço R$ 129 com bebida não alcoólica; jantar tem preço com e sem bebida; happy hour e Premium não dizem); publicar o app OAuth do Google em Produção (o token expira toda semana).
- **Desligar rápido:** "Pausar tudo" no topo do Balcão.

**Revisão final do piloto (18/11, revisor independente):** nada crítico; falha segura da origem confirmada. Corrigido em `feat/ia-piloto`, cada um com teste que falhou antes: (1) data com ano + hora ("25.11.2026 20h", "2026-11-25 19:30:00") e sequências de números curtos ("mesas 12 14 16 18 20") não viram mais `[telefone]`; (2) celular sem DDD ("98147-9128", "981479128") também é escondido; (3) **com números em `test_phones`, só eles falam com a IA e o filtro de anúncio não vale pra eles** (senão o número de teste do usuário, que não é lead de anúncio, deixaria de receber a IA depois do merge); (4) a redação só vale para falas do cliente (`role: user`), não para as da casa (o modelo repetiria "[telefone]"). Ficam **deferidos (menores):** reserva reconfirmada (`already_booked`) e alteração sem mudança (`unchanged`) contam nos números do relatório; tempo médio inclui linhas `throttled`/`paused` (latência 0); a data do "Período" do relatório sai em UTC; o script não recusa `--to` antes de `--from`; e-mail com acento deixa parte do nome ("joão@..." → "joã[e-mail]"); origem `google_ads` (Link Rastreável) não conta como anúncio, conforme a spec; falta teste do contato promovido a `'ad'` por `whatsapp_ads_only` (a ordem no código está correta). Testes finais: backend 680/680, frontend 73/73, build ok.

**Caso do final 3066 (18/11, José Carlos, lead de anúncio, atendido pelos robôs de hoje porque a IA ainda não está no ar):** "Quero ver o cardápio" → `bot_info` mandou o link; a pergunta "o acompanhante pode ser uma criança? No dia de meu aniversário" ficou sem resposta do robô e a equipe respondeu 9 min depois ("sim, porém ela não poderá ter desconto lançado no rodízio para que você obtenha o desconto"); "E criança paga?" → `bot_info` despejou a tabela de preços inteira; "Ela tem 7 anos" e "Obrigado" ficaram sem resposta. Simulação com o Gemini real (cenário 8 de `ai-concierge-try.mjs`): a Maria responde a pergunta do aniversário com "vou confirmar com a equipe" (aviso no Balcão), responde a da criança pela tabela (até 5 não paga, 6 a 10 meia com documento) e repetia o convite pra reservar (o usuário disse pra manter o jeito de falar como estava, então **isso não foi alterado**). **Regra do aniversário com criança** (dita pelo usuário e gravada em `ai.extra` do Malibu, só a Maria lê; não mexe nas respostas dos robôs de hoje): o aniversariante só deixa de pagar com pelo menos um adulto acompanhante pagando o rodízio inteiro; criança não conta como acompanhante pagante; até 5 anos não pagam, de 6 a 10 meia com documento. Conferido com o Gemini real (cenário 9 de `ai-concierge-try.mjs`). **Atenção:** em 18/11 ~20:25 BRT a configuração de produção do Malibu estava com a IA ligada, **sem pausa e sem números de teste** (o usuário deve ter retomado e limpado a lista), rodando o código antigo da `main` (sem o filtro de anúncio); `ai_replies` ainda vazia, ou seja, ela ainda não respondeu ninguém. O deploy desta branch coloca o filtro de anúncio.

### 2026-11-19 — Redefinição de senha pelo admin (código na árvore de trabalho, não commitado nem enviado)

- **Pedido:** o `grupojf` (usuário 10, e-mail/usuário `grupojf`) perdeu a senha. As senhas são hash bcrypt, então não há como "puxar" a senha antiga. O usuário escolheu **redefinição pelo admin** (não link por e-mail; o projeto não tem envio de e-mail e o `grupojf` não tem e-mail).
- **Como ficou:** `backend/src/controllers/userController.js` — `GET /api/users` (só `role='client'`, sem hash) e `POST /api/users/:id/reset-password` (admin; gera senha aleatória de 10 caracteres legíveis, grava só o hash e devolve a senha **uma única vez**). Frontend: seção "Acessos dos clientes" na tela Clientes, com botão "Redefinir senha" e modal que mostra/copia a senha. Senha de admin não se redefine por aqui.
- Testes: 682 passando; build do Vite ok. Não testado no navegador contra produção.
- **Pendente:** commit + deploy; depois usar o botão pra gerar a senha nova do `grupojf` e passar ao cliente. Ainda não existe "trocar a própria senha" pelo cliente.

### 2026-11-19 (tarde) — Transcrição de áudio no Balcão (branch `feat/transcricao-audio`, commit `78fc673`, não enviada)

- **Pedido:** a IA precisa entender áudio, e o atendente humano precisa de um "Transcrever" como o do WhatsApp. Decisão do usuário: **transcrição automática só para a IA**; com humano atendendo, só quando alguém clica.
- **Como ficou:** sem biblioteca nova, o Gemini aceita o áudio direto (`inlineData`), com a mesma `GEMINI_API_KEY`. `services/audioTranscriber.js`: `transcribeMessage` (confere o cliente, só áudio, limite de 5 MB, grava em `whatsapp_messages.transcript`, segunda chamada devolve o texto gravado sem chamar o Gemini) e `ensureTranscripts` (os até 5 áudios recebidos mais recentes sem texto). Coluna nova `transcript` no bloco aditivo do `initDb`.
  - **IA:** `runAiTurn` chama `ensureTranscripts` só depois de passar pela pausa e pelo limite por hora, ou seja, só com a IA atendendo. Falha da transcrição não derruba o turno (o áudio fica com o rótulo). O histórico usa `[Mensagem de voz transcrita] texto`, e a redação de telefone/CPF/e-mail vale também para esse texto.
  - **Balcão:** `POST /api/whatsapp/messages/:messageId/transcribe` (`whatsappTranscribeController.js`, vale para admin, cliente e staff/PIN; erros viram 404/400/413/502). `whatsappMedia.jsx` ganhou o botão "Transcrever" embaixo do player; o texto fica salvo e aparece sozinho depois, inclusive o que a IA transcreveu.
- **Testes:** backend 700/700 (+18), frontend 73/73, build ok. Sem teste de componente para o botão (o front não tem esse tipo de teste); conferido só por build.
- **Não conferido:** o SQL no Postgres real em transação desfeita (script `verify-transcript-sql` bloqueado pelo modo automático por acessar produção) e o Gemini real com áudio. Fazer antes do deploy ou logo depois: mandar um áudio de verdade pelo número de teste.
- **Privacidade:** o áudio em si vai ao Google quando a IA atende ou alguém clica. Na camada gratuita o Google pode usar o conteúdo para melhorar produtos (decidir isso antes de abrir a IA a todos os leads).
- **Fora desta branch:** a redefinição de senha pelo admin (`userController`, `ClientsPage.jsx`, 2 rotas no `server.js`) continua na árvore de trabalho, sem commit.

## 25/11/2026 · Eventos especiais na atendente com IA

A pedido: campo **Eventos especiais** no Configurar do Balcão (seção Atendente com IA). Cada evento tem nome, início, fim e detalhes (`reservation_settings.config.ai.events`). Só entra no prompt da Maria enquanto vale e nos 14 dias antes; depois do fim sai sozinho. Dentro do período, as condições do evento valem no lugar das normais; fora dele, a IA não oferece. Testado com o Gemini real e as configurações do Malibu: "tem promoção essa semana?" → Black na sexta; "e no sábado?" → só sexta, preço normal.
Para o Malibu (client 9): **Black Malibu**, sexta 27/11/2026, almoço R$ 99 e jantar R$ 129 (arte da campanha `120254099425450652`).
- **Deploy (25/11), a pedido ("sobe e preenche"):** push `1a07f00..e2efdcc`, bundle `index-DG-gfzuG.js` no ar. Evento gravado direto no banco novo: `reservation_settings.config.ai.events` do client 9 (IA ligada). Tela não conferida com login.

- **Números liberados da IA (25/11), a pedido:** o 62 8184-7190 (gente do Malibu que quer ver a Maria funcionando) tinha sido posto em `test_phones`, o que tirava a IA de todos os leads de anúncio. Criado `ai.extra_phones` ("Responder também estes números" no Configurar): soma aos leads de anúncio, não restringe. Deploy `a501179` (bundle `index-BkWHIkZG.js`); no client 9 `test_phones` foi esvaziado e o número foi para `extra_phones`. Não testado com mensagem real.
- **Texto da Black ajustado (25/11), a pedido:** é rodízio, por pessoa, sem bebidas (almoço R$ 99, jantar R$ 129). Só o `details` do evento mudou no banco.

### 2026-11-26 — Nomes estranhos e funil automático (no ar)

**Pedido do usuário:** robô e IA não devem usar nome com emoji ou cheio de caracteres. No funil, resposta da casa leva pra "Em atendimento", agendamento pra "Agendado", e lead parado vai pro Remarketing. Ajustes dele: só vai pra "Em atendimento" **na segunda resposta da casa** (muita gente clica no anúncio, manda a primeira mensagem e some; esses ficam em "Novo lead"); prazo de **5 dias**. Aprovou a rotina no servidor (em vez de etapa calculada na tela) e mandou subir ao terminar. **Muda a decisão de 13/10** ("mensagem comum não move card").

- **Nome (`displayName`, `waitlistText.js`):** o nome **inteiro** é descartado se tiver algo além de letras latinas (com acento), espaço, ponto, hífen e apóstrofo, ou se a primeira palavra tiver menos de 2 letras. Vale pra tudo que usa `firstName`/`displayName`, inclusive Na Mesa. O Balcão continua mostrando o nome original. Frase sem símbolo ("Jesus é fiel") ainda passa.
- **2ª resposta (`crmStages.js`):** mensagens seguidas da casa contam como uma; a 2ª só existe depois de o cliente escrever de novo. Vale atendente, celular, robô, IA e a saudação automática do WhatsApp Business. Só sai de "Novo lead".
- **Remarketing:** rotina de hora em hora (1ª passada 90 s após subir; desligada com `BAILEYS_AUTOCONNECT=false`). Conta da última mensagem ou da última mudança de etapa (`stage_changed_at`, inclusive arrastar à mão). Não mexe em quem tem agendamento futuro nem em "Agendado"/"Compareceu". Quem está no remarketing e escreve volta pra "Novo lead". Não envia mensagem pra ninguém. Prazo por cliente (`clients.crm_remarketing_days`) em Funil → Configurar funil.
- **Eventos novos** `atendimento` e `remarketing` em `crm_stages.auto_event`, ligados uma vez por cliente às etapas com nome "Em atendimento" e "Remarketing" (`clients.crm_automation_at`).
- **Achados na verificação no Postgres real (cópias temporárias, ROLLBACK), que os testes com banco falso não pegavam:** (1) contatos importados do histórico não têm etapa (6.863 na Giulí) e a rotina os ignoraria → `positionUnstagedContacts` roda antes; (2) a conta de dias usava `first_seen_at`, que neles é a data da importação, e ninguém ia pro Remarketing → corrigido, com teste.
- **Resultado em produção (14:47):** Giulí 6.766 e Malibu 186 no Remarketing. Recreio e Alma ainda com 0 (as conversas deles no banco novo começam em 24/11). Os 5 WhatsApps seguiram `connected`, sem QR, num processo só.
- **Testes:** backend 743/743, frontend 73/73, build ok. **Não conferido:** a tela Configurar funil no navegador e uma conversa real andando no funil.
- **Observar:** card em "Agendado" com data passada continua lá (não há regra pra isso).

**Deploy da redefinição de senha (26/11, 14:53), a pedido:** push `e05f925..74ddfd6` (código de 19/11), bundle `index-jJX2-Hsx.js` com a seção "Acessos dos clientes"; `/api/users` sem login responde 401; os 5 WhatsApps seguiram `connected`. Backend 745/745, frontend 73/73. **Não conferido:** o botão com login de admin. Segue sem confirmação se o Hostinger define `JWT_SECRET` (pendência de 13/10: o código tem um valor padrão).

### 2026-11-26 — Análise externa do sistema conferida no código (nada alterado no sistema)

O usuário pediu opinião sobre um relatório externo de melhorias, antes de mandar o autor executar. Veredito: boa parte procede, mas não executar o pacote inteiro.

- **Urgente, confirmado no código (não testado em produção):** `/api/staff/restaurants` é público, `/api/staff/login` não tem limite de tentativas e `GET /api/credentials` não tem `requireAdmin`. Um token de PIN lê as credenciais do restaurante, inclusive o refresh token Google da agência. `POST /api/campaigns/sync` também aceita qualquer token.
- **Armadilhas ao corrigir:** (1) exigir `JWT_SECRET` sem antes conferir o hPanel derruba o app (o `.env` local não define); (2) `verifyPin` assíncrono sem `await` no `staffAuthController` aceita qualquer PIN; (3) `denyStaff` não pode pegar a exclusão de contato, que o Balcão usa; (4) `React.lazy` precisa tratar chunk que sumiu depois de um deploy.
- **Recusado:** `SILENT_RECYCLE_MS` em 2–3h (volta o risco da conexão zumbi de 17/10); aposentar os robôs antigos (são o fallback da IA e atendem os leads sem anúncio); desligar a ponte entre processos por heartbeat agora; apagar tabelas `leads`/`attribution_events` (o `deleteClient` e o `initDb` usam; `/api/v1/capture` e `/api/v1/track` podem ter uso externo, não conferido).
- **Erros do relatório:** `whatsappStage.js` não é código morto (`crmStages.js` importa `computeStage`); o boot lento já não segura o `listen()` desde 22/10; a sincronização já roda em segundo plano; o `followupScheduler` não checa dono de propósito (reserva no banco antes de enviar).
- **Procede e vale fazer:** XSS do `challenge`, `sw.js`, índices, `quick_files` no Storage, `cp.client_id` faltando no gasto do dashboard WhatsApp, paginação do Kanban/mensagens, refetch em cascata do SSE, `check_creds.js`, `ALTER COLUMN appointment_at TYPE` rodando a cada boot.
- **Atenção:** os 3 índices em `db.js` e o `scripts/migrate-db.mjs` seguem sem commit. Testes: backend 745/745, frontend 73/73.


### 2026-11-26 — Contatos de eventos no Balcão (branch `feat/eventos-balcao`, não enviado)

**Pedido:** separar na Giulí quem vem de evento, ver isso no Balcão e saber se está melhorando. Ao ditar, "Jury" = Giulí. O usuário escolheu: contam empresa e aniversário/comemoração, **separados**.

**Diagnóstico (só leitura):**
- O WhatsApp da Giulí entrou no Balcão em 25/11 ~19h25. O histórico importado mantém a data original em `sent_at` (agosto a novembro completos); `created_at` e `first_seen_at` são a data da importação.
- "GIULI - [ENG] Eventos WhatsApp 4052 - NOV26" (11 a 24/11): R$ 174, 26 conversas na Meta (~R$ 6,70). Como o nome tem "4052", a dashboard também mostra 47 "contatos de eventos", que são **cliques**.
- Os 2 leads de evento de 26/11 receberam a saudação geral da "central de reservas", com horários de mesa. Falta uma resposta própria pra eventos (ajuste no WhatsApp da casa, não feito).
- A página `eventos-giuli.html` manda pro 4052, fora do Balcão.

**Feito:**
- `services/eventLeads.js`: classifica pelo texto recebido e pelo nome da campanha/anúncio (sem IA). Empresa > aniversário > a definir. "Confraternização" conta como empresa. Escolha da equipe trava (`event_locked`).
- Chave `clients.events_tracking`, desligada por padrão (no Malibu, aniversário costuma ser reserva comum).
- Colunas `event_type`, `event_at`, `event_status` (orçamento/fechado, marcado à mão) e `event_locked`.
- Balcão: etiqueta, filtro (Todas / Eventos / Empresa / Aniversário), quadro de 30 dias contra os 30 anteriores e selects "Evento" e "Andamento" no painel do contato.
- `scripts/backfill-event-leads.mjs --client 8` (sem `--apply` só conta).

**Testado:** backend 764/764, frontend 75/75, build ok. Simulação numa cópia temporária da Giulí no Postgres real (ROLLBACK): 189 marcados em 90 dias (19 empresa, 153 aniversário, 17 a definir). Últimos 30 dias: 69 (11/52/6), 54 continuaram; 30 anteriores: 79 (5/68/6), 62 continuaram. "Continuaram" = escreveu de novo depois de uma mensagem da casa, **inclusive a saudação automática**. Orçamento e fechado começam zerados. A amostra das regras foi conferida por leitura, não há medida de acerto.

**Não testado:** tela no navegador e mensagem real passando pela marcação.

**Pra colocar no ar:** commit (o `db.js` também tem os 3 índices antigos sem commit: decidir se vão junto) → deploy → Clientes → Giulí → "Separar contatos de eventos no Balcão" → `DOTENV_CONFIG_PATH=.env.novo node scripts/backfill-event-leads.mjs --client 8 --apply`.

### 2026-11-26 (continuação) — Anúncio antigo e filtros de origem no funil (mesma branch, não enviado)

**Retorno do usuário:** a sugestão de resposta pra eventos **não é necessária** (a atendente repassa o contato pra equipe de eventos). Pediu pra corrigir o contato rastreado como "Dia dos namorados" e ter filtro orgânico x anúncio no funil.

**Causa:** o WhatsApp mandou de verdade o cartão do anúncio de junho ("AD dia dos namorados", ARCHIVED, gasto só em junho). Os 2 casos de 26/11 vieram do mesmo post do Instagram (`/p/DY-6jQwAdl_/`), com códigos de clique diferentes. Os outros 10 contatos de anúncio ao vivo (todas as casas) eram de anúncio ativo. Não dá pra provar onde a pessoa tocou; o provável é o post antigo, que a casa pode arquivar. **Não reatribuir** pra campanha atual.

**Feito:**
- `originCategory` (`whatsappOrigin.js`): anúncio antigo = não está ACTIVE e sem gasto nos 7 dias antes da 1ª mensagem. Sem dado da Meta, conta como anúncio.
- `meta_ad_cache.ad_status` e `last_spend_date`; o cache antigo é reconsultado na subida (`resolveMissingAds`, alguns minutos em segundo plano).
- Funil: filtro de origem com contagem (Anúncios / Orgânico / Anúncio antigo), filtro de data de chegada (pela 1ª mensagem do cliente) e selo no card. O filtro de tags só aparece se houver tag (a Giulí não tem).
- Aba Origem avisa "Anúncio antigo" com a data do último gasto.
- Não mudou: Dashboard WhatsApp e resumo do dono ainda contam anúncio antigo como Meta Ads.

**Testado:** backend 771/771, frontend 78/78, build ok. Funil e aba Origem reais rodados nos dados da Giulí (cache em tabela temporária, ROLLBACK): 121 anúncios consultados sem erro; funil com 6.905 contatos em 2–3 s. Chegaram hoje (até a consulta): 35 = 4 anúncio, 2 anúncio antigo, 29 orgânico/sem rastreio. 30 dias: 773 = 136 / 9 / 628. "Chegou" = 1ª mensagem no histórico disponível (começa em julho). Tela não conferida no navegador.

**Deploy (26/11, 18:18), a pedido ("pode subir tudo"):** push `74ddfd6..146bae2`, bundle `index-DkCnGN-X.js` no ar (inclui os 3 índices; `migrate-db.mjs` ficou de fora). A API respondeu 503 "Servidor iniciando" por cerca de 30 s e depois voltou. `events_tracking` ligado na Giulí; histórico de 90 dias marcado: 188 (19 empresa, 152 aniversário, 17 a definir). Anúncios reconsultados na Meta: nenhum ficou sem situação; o do print está ARCHIVED, último gasto 12/06. WhatsApps 5, 7, 8, 9 e 13 `connected` (o 27, demonstração, em `qr`). Depois do deploy só o Alma tinha recebido mensagem até a conferência. **Falta conferir:** telas no navegador com login e a primeira mensagem nova de evento sendo marcada na Giulí. Os commits do diário depois de `146bae2` ficam sem push (pra não disparar outro deploy).

### 2026-11-30 — "Não foi possível carregar a lista de restaurantes" (corrigido na árvore de trabalho, não enviado)

**Relato:** print do Balcão com o erro (sem endereço nem hora).

**Diagnóstico (só leitura em produção):** `furtherads.online` respondeu 200 em todas as chamadas. `www.furtherads.online` respondeu 503 "Servidor iniciando" por pelo menos 30 s (~13:59–14:00, horário de Brasília) e depois 200. O HTML abria durante o 503, e o Balcão pedia a lista uma vez só. É a causa provável do print, não confirmada. **Não se sabe por que o processo estava iniciando** (precisa dos logs do hPanel).

**Feito (usuário aprovou a correção):** `frontend/src/staff/` (`loadWithRetry.js` com teste, `useRestaurants.js`, `RestaurantListStatus.jsx`), usado por `CaixaApp.jsx` e `NaMesaApp.jsx`. Repete em falha de rede, tempo esgotado (15 s) e 5xx; esperas somam 60 s; 4xx não repete. Depois aparece o botão "Tentar novamente".

**Testado:** frontend 83/83, build ok. No navegador, com Vite e API falsa: Balcão se recuperou sozinho depois de três 503; Na Mesa desistiu, mostrou o botão, e o botão recarregou a lista.

**Falta:** commit e deploy, quando o usuário pedir.

**Deploy (30/11), a pedido ("pode subir"):** push `c1e50e7..a3472f0`, commit do código `a3472f0`. Bundle `index-CZq1-C85.js` no ar às 14:25 (~5 min depois do push), com o texto novo. A API principal deu 503 em três consultas seguidas (~25 s) e voltou às 14:25:57. O `www` voltou a dar 503 depois disso e respondeu 200 às 14:26:31. **Não conferido:** status dos WhatsApps (a leitura de `baileys_status` no banco de produção foi bloqueada pelo modo auto), telas com login e celular. O commit desta anotação fica sem push, pra não disparar outro deploy.

### 2026-12-02 — "Servidor iniciando" no PIN do Balcão, com frequência (código pronto, não commitado nem enviado)

**Relato:** print do Balcão (PIN da Giulí) com "Servidor iniciando. Tente de novo em alguns segundos." — "acontecendo com muita frequência". A correção de 30/11 só cobriu a **lista** de restaurantes; o `POST /api/staff/login` recebia o 503 direto.

**O que se sabe (sondagem só de leitura, GET público a cada 15 s):**
- No mesmo segundo, `furtherads.online` respondia 200 e `www.furtherads.online` respondia 503. São **processos diferentes**, e um deles estava iniciando.
- O `www` deu 503 na 1ª chamada depois de horas parado em 30/11 (~16:59 UTC) e em 02/12 (18:18), por cerca de 30–40 s, e depois ficou 200. Também deu 503 após o deploy de 30/11. O principal só deu 503 durante o deploy.
- `initDb()` faz **106 consultas em sequência** a cada início (mais um `ALTER COLUMN ... TYPE` em `whatsapp_contacts` que reescreve a tabela). Só isso já explica boa parte dos ~35 s, mas **não foi medido**.
- `server.js` não tem `unhandledRejection`/`uncaughtException`: no Node atual, uma promessa rejeitada sem tratamento derruba o processo (suspeita, sem prova).

**Não se sabe:** por que o processo reinicia ou acorda (queda por erro, memória, ou o Hostinger suspendendo por ficar parado). **Precisa dos logs do hPanel** da hora de uma falha, e de saber qual endereço o usuário abre.

**Feito (TDD, backend 781/781):**
- `services/readyGate.js`: pedido de API ou `/r/` espera o banco ficar pronto por até 45 s e só então recebe 503; página e arquivos não esperam; quem desiste não é atendido depois. Verificado num servidor local com "banco" travado: página abre na hora e a API fica esperando.
- Cabeçalhos `X-Process` (resumo do id, sem pid) e `X-Process-Uptime` em toda resposta, pra provar de fora quando um processo reinicia. Log "Banco pronto em Ns" na subida.

**Não feito (opções):** pular o `initDb` quando o schema já está atual (corta o início de ~35 s pra poucos segundos, mas mexe no `db.js`); `unhandledRejection` só com log; pinger externo (UptimeRobot) pra o app não dormir, se a causa for ociosidade.

**Também desta sessão (30/11):** `backend/scripts/reset-admin-password.mjs` + `services/adminPasswordReset.js` (3 testes). O usuário rodaria no terminal dele; o resultado não foi informado.

### 2026-12-02 (noite) — WhatsApps fora do ar: erro 405 "Connection Failure" (correção commitada, não enviada)

**Relato:** o Balcão mostra "Não conectou." com "Gerar novo QR" e fica carregando; sem conversas novas. O usuário autorizou a consulta de leitura ao banco.

**O que a consulta mostrou (`baileys_status`, só leitura):** os 6 clientes (5, 7, 8, 9, 13, 27) em `disconnected`/`connecting`, todos no mesmo processo, todos com a última queda **`statusCode 405 "Connection Failure"`**, renovada a cada poucos segundos (loop de reconexão). Última mensagem gravada por cliente: madrugada de 01/12 (os horários da consulta podem estar deslocados em 3 h porque `created_at` é UTC sem fuso).

**Palpite anterior ERRADO:** em 02/12 eu suspeitei do deploy de 30/11 (standby). Não foi: as mensagens continuaram entrando depois do deploy, e o status não é `standby`.

**Causa (provada):** `makeWASocket` não recebia `version`, então o Baileys usa a embutida, `[2,3000,1043857760]`. Teste sem conta (credenciais novas em memória, nenhuma sessão tocada): a embutida é **recusada com 405**; a atual `[2,3000,1056978504]` (de `fetchLatestWaWebVersion()`) é **aceita e devolve o QR**. O 405 não é problema de sessão: os arquivos da sessão não foram apagados (só logout apaga), então a reconexão com a versão certa **não deve pedir QR** (não verificado em produção). Reiniciar o app não resolve.

**Correção (TDD, backend 790 testes):**
- `services/waVersion.js`: busca a versão atual ao conectar, guarda por 6 h, tempo limite de 8 s, e cai numa versão de reserva (`FALLBACK_WA_VERSION`, a aceita em 02/12) se a busca falhar. Nunca volta à embutida.
- `baileysClient.js`: passa `version` ao `makeWASocket`; num 405 invalida a versão guardada, e a próxima reconexão busca de novo.
- Teste de ligação: o `connectClient` entrega a versão ao socket.

**Não verificado:** conexão real com as sessões de produção (só testei o aceite da versão com uma conexão sem conta). O Baileys 7.0.0 estável saiu (`npm view`: latest 7.0.0), e o projeto está no rc14. **Não atualizei**: é mudança maior, a avaliar depois.

**Pra colocar no ar:** push dispara o deploy; sem restart manual. Depois conferir Balcão → WhatsApp de cada casa, mandar mensagem de teste, e ver se chega o acúmulo de mensagens desde 01/12 (se vier, o robô de reservas do Malibu pode responder conversas antigas: avaliar pausar antes).

**Fora do commit (ainda na árvore):** `readyGate` (espera do banco no início) em `server.js` e o script de senha do admin.

**Deploy (02/12 18:36), a pedido ("sobe, faz o que for necessário"):** push `a3472f0..bee070c`. O servidor reiniciou às 18:36:32 e voltou às 18:36:58 (~26 s). Às 18:38 (`baileys_status`, leitura): clientes 5, 7, 8, 9 e 13 `connected`, 27 (Demonstração, nunca pareada) `qr`; sem 405. O `515` no Malibu é o aviso normal de reinício depois de conectar. **Sem QR.** O usuário também mandou o log do hPanel: só 405, `loggedOut=false`, "Última implantação 30/11 14:25", o que confirma a causa.

**IA só no Malibu (dito pelo usuário e conferido no banco, leitura):** só o cliente 9 tem `ai.enabled=true`, sem pausa, `only_ad_leads=true`, 0 números de teste e 1 liberado. Os demais não têm configuração de IA (a Demonstração tem reservas ligadas, mas IA nula). `recoverPendingAiReplies` só olha as últimas 10 min e só clientes com IA ativa.

**Pedido do usuário: a IA responder quem chegou ontem e hoje.** Em andamento: a conferência mostrou que logo após reconectar ainda não tinha entrado nenhuma mensagem acumulada. Ver o resultado no próximo Registro.

### 2026-12-02 (noite, continuação) — IA respondeu as conversas pendentes do Malibu (no ar)

**Backlog:** depois de reconectar, o WhatsApp sincronizou o **histórico** do Malibu (40 mensagens recebidas gravadas, com datas desde 26/11), mas como histórico (`messaging-history.set`), então a IA não respondeu nada sozinha. A recuperação da subida só olha 10 min.

**Pendentes (leitura):** 18 conversas do Malibu com a última mensagem do cliente desde 01/12 00:00 (BRT): **11 de anúncio** e **7 não de anúncio**. A IA do Malibu tem `only_ad_leads=true`, então as 7 ficam **fora do escopo da IA e com a equipe** (não mudei a regra). Nenhuma estava com o robô pausado na conversa.

**Feito (TDD, backend 795/795; deploy 18:45, push `bee070c..4e55ebc`):**
- `recoverPendingAiReplies` aceita `clientId` e `windowMs` (sem argumentos faz o de sempre: 10 min, todos os clientes).
- `aiRecoverRelayHandler` + pedido **`ai_recover`** na tabela `baileys_relay`: atendido pelo processo dono do WhatsApp, 1 cliente, 1 a 96 horas, mesma regra de sempre. Registro em `services/relayRegistry.js` (um primeiro `registerRelayHandler` dentro do `baileysClient` quebrou 13 arquivos de teste por import circular e foi trocado por esse módulo sem imports).
- **Como acionar de novo (sem endpoint, sem env):** inserir `INSERT INTO baileys_relay (client_id, kind, payload) VALUES ('9','ai_recover','{"hours":N}')`.

**Executado a pedido ("pode fazer a IA responder as pendentes"):** pedido `138` (cliente 9, 42 h), às 18:46. Resultado `{"count":11}`. **11 mensagens enviadas a 11 contatos, 0 falhas, 11 `ai_replies` com status `answered`, 0 leads de anúncio ainda sem resposta.** O conteúdo das respostas não foi lido (dado pessoal); o usuário confere no Balcão.

**Pra equipe:** as **7 conversas não de anúncio** do Malibu continuam sem resposta e precisam de atendimento humano.

**Ainda fora do commit/deploy:** `readyGate` (espera do banco no início, `server.js`), script de senha do admin, `migrate-db.mjs`. O diário tem 2 commits locais sem push.

### 2026-12-03 — Log do hPanel analisado; dois ajustes commitados (`6d704cd`, NÃO enviados)
- **Demonstração (cliente 27)**: log cheio de `408 QR refs attempts ended` a cada ~5 s. É um QR que ninguém escaneou, reconectando em laço. Agora, nesse caso específico, não reconecta sozinho; abrir a tela de conexão (`ensureConnection`) ou "Gerar novo QR" reconecta. 408 de outro tipo (rede) continua reconectando.
- **Push 401/403**: inscrições recusadas pelo serviço de push (WNS no PC da Giulí, FCM num aparelho do Malibu) ficavam eternamente no banco. Nova coluna `push_subscriptions.fail_count` (aditiva, criada no `initDb`); 3 recusas 401/403 seguidas apagam a inscrição, um envio bem-sucedido zera. 5xx/rede não contam. Depois de apagada, o aparelho precisa reativar as notificações no app. Causa raiz das recusas não provada (suspeita: inscrição criada com chave VAPID anterior).
- hPanel está com o armazenamento de logs cheio ("limite máximo de logs"): clicar em "Limpar logs".
- Pendente: deploy (precisa de "pode subir"); `readyGate` (Servidor iniciando) segue não commitado; Malibu: pedido de "disconnect" NÃO executado (ver conversa).

### 2026-12-04 — Malibu: robôs e IA só para lead de anúncio (commit local, NÃO enviado)
- **Pedido:** a atendente do Malibu cuida dos orgânicos; robô e IA só devem falar com quem veio de anúncio.
- **Achado:** a IA já filtrava (`ai.only_ad_leads`, ligado), mas os robôs antigos (reservas, respostas automáticas, fora do horário, fidelidade, lembrete/avaliação) respondiam todo mundo. Em 14 dias: 91 mensagens de robô para 42 contatos orgânicos (e 110 para 56 de anúncio).
- **Feito:** chave nova `bot_only_ad_leads` na config de reservas (padrão `false`, então outros clientes não mudam). `isBotAllowedFor` em `aiConfig.js`; em `whatsappIngest.js`, com a chave ligada, contato que não é `source = 'ad'` não passa por nenhum robô. Números em `ai.extra_phones` / `ai.test_phones` continuam atendidos. Erro ao ler a origem cai no comportamento antigo. Testes: backend 805/805.
- **Banco:** `bot_only_ad_leads = true` gravado direto em `reservation_settings` do Malibu (client 9). Só passa a valer depois do deploy. Sem tela: se precisar desligar, é pelo banco (salvar a tela de Configurar preserva a chave).
- **Limite:** a mensagem orgânica continua gravada e aparecendo no Balcão; só não recebe resposta automática. Contato "sem cartão" que vem de anúncio mas perdeu a prévia conta como orgânico e também fica sem robô (o número do Malibu não é `whatsapp_ads_only`).

### 2026-12-04 (noite) — Malibu: robôs e IA só com a casa aberta (commit local, NÃO enviado)
- **Pedido:** a atendente demora a responder e houve reclamação no Google; o bot (robô e IA) só responde enquanto a casa está aberta. Fora do horário, ninguém automático responde. (A equipe chegou a pedir pra desativar o bot do Malibu; o usuário preferiu limitar ao horário.)
- **Feito:** chave `bot_open_hours` (`{0..6: [{from,to}]}`, 0 = domingo, Brasília) na config de reservas, `isOpenNow`/`isBotAllowedFor` em `aiConfig.js`, checado em `whatsappIngest.js` antes de qualquer robô. Dia fechado em `exceptions` conta como fechado. `extra_phones`/`test_phones` passam sempre. Vazio = sem limite (outros clientes não mudam). Backend 809/809.
- **Banco (Malibu):** gravado conforme o horário do texto "Nosso horário": almoço sex/sáb/dom 12h–15h30; jantar seg–sex 17h–23h30, sáb/dom 18h–23h30. Só vale após o deploy. Junto com `bot_only_ad_leads` (orgânico fica só com a equipe).
- **Atenção:** a mensagem do cliente fora do horário fica sem resposta automática até a equipe abrir; o robô de "fora do horário" também não roda (já estava desligado).

### 2026-12-05 — Malibu: robô/IA só anúncio, só com a casa aberta, e resposta na abertura (commit local, NÃO enviado)
- **Decisão do usuário (final):** robôs e IA respondem **só lead de anúncio** e **só com a casa aberta**; quem chamou por anúncio com a casa fechada é respondido quando abrir. Orgânico fica com a atendente (o usuário confirmou, mesmo sabendo que ela demora; a reclamação do Google da Alyssa Ferreira não foi achada no banco, então origem não confirmada).
- **Tela:** Balcão → Reservas → Configurar → card "Quando o robô e a IA respondem" (caixa "Só quem chegou por anúncio" = `bot_only_ad_leads`; caixa "Só responder com a casa aberta" + horários por dia = `bot_open_hours`, sem virar a meia-noite). Validação em `reservationStore.js`.
- **Resposta na abertura:** `services/closedBacklog.js` (`runClosedBacklog`, no `followupScheduler`, a cada 5 min): para cada cliente com `bot_open_hours`, se está aberto, pega o contato cuja última mensagem recebida chegou com a casa **fechada**, sem resposta da casa depois (equipe que assumiu fica fora), nas últimas 24 h, que passa no filtro de anúncio, marca em `info_replies` (topic `backlog`, uma vez por mensagem) e roda a cadeia de robôs/IA (`runBotChain`, extraída de `whatsappIngest.js`) com a última mensagem. Atraso máximo ~5 min depois de abrir. SQL conferido no Postgres real (SELECT).
- **Banco (Malibu):** `bot_only_ad_leads = true` e `bot_open_hours` (almoço sex/sáb/dom 12–15h30; jantar seg–sex 17–23h30, sáb/dom 18–23h30) já gravados. Vale após o deploy.
- Testes: backend 814/814, build do frontend ok. Tela não conferida no navegador.

### 2026-12-07 — "Servidor iniciando" ao abrir o sistema (só diagnóstico)

- **Sondagem (leitura, GET público):** `www` deu 503 de 14:45:06 a ~14:45:30 e depois 200; o endereço sem `www`, 200 em todas. A resposta não tem `X-Process`: o `readyGate` não está no ar.
- **Leitura:** são processos separados; o do `www` inicia quando é chamado e a API recusa pedidos enquanto o `initDb()` roda. Por que o processo para continua sem prova (houve um commit às 14:37, que pode ter gerado deploy).
- **Falta saber:** qual endereço o usuário abre.
- **Opções:** usar sem `www`; subir o `readyGate`; fazer o `initDb` pular quando o schema já está atual.

### 2026-12-08 — Malibu: Balcão só observa (IA e robôs desligados)
- **Pedido:** os anúncios de WhatsApp do Malibu passaram do 8281-3491 (nosso número, Baileys) para o número da casa, **62 3300-1800**, que vai ser conectado ao Balcão via Baileys. Lá quem responde é a atendente; o Balcão só acompanha (origem anúncio/orgânico, funil, CAPI) para comparar com o período em que a IA e o robô atendiam.
- **Banco (`reservation_settings` do client 9), direto, sem deploy:** `bot_enabled` false (robô de reserva), `info.enabled` false (respostas automáticas), `ai.enabled` false (a Maria já estava `paused`), `followup.reminder_enabled` false (lembrete). Os outros follow-ups já estavam desligados. `clients.reservations_enabled` continua true (tela de Reservas e funil). `loadReservationSettings` não tem cache: vale na hora.
- **Backup** da config anterior: `Vibe Claude/malibu_balcao_config_backup_2026-12-08.json`.
- **Para voltar:** religar as 4 chaves (ou restaurar o backup).

### 2026-12-08 (noite) — Segundo número no mesmo cliente (linha 2), com selo. Deploy `d0a5743`
- **Pedido:** o Malibu passou os anúncios pro número da casa (62 3300-1800, pareado como número principal do client 9); o 8281-3491 (número antigo, do sistema) precisa seguir no Balcão pra terminar as conversas abertas, com um selo dizendo de qual número é cada conversa.
- **Como funciona:** `whatsapp_settings.line2_enabled` (+ `line1_label`, `line2_label`) liga a linha 2. Ela é uma segunda sessão Baileys com chave `"<id>-2"` (pasta de sessão, `baileys_status` e `baileys_relay` usam essa chave; a linha 1 segue com o id puro, nada mudou nela). `services/whatsappLines.js` tem `lineKey`/`parseLineKey`. `whatsapp_contacts.wa_line` e `whatsapp_messages.wa_line` (NULL = linha 1): o ingest grava a linha e o contato fica com a linha da última mensagem; `whatsappSender` responde pela linha do contato (só se o cliente tem `line2_enabled`). Histórico da linha 2 marca mensagens e contatos novos.
- **Telas:** `WhatsAppConnections` (Balcão → WhatsApp) mostra um quadro por número; no admin (Credenciais) aparece o quadro da linha 2 abaixo do status. O pareamento por código virou `div` (não `form`) porque no admin fica dentro do formulário. Selo `LineBadge` na lista do Balcão e na caixa de entrada do admin. Rota nova `GET /api/whatsapp/baileys/lines`; status/reset/pairing aceitam `line=2`.
- **Banco (Malibu), feito direto:** colunas criadas; `line2_enabled=true`, rótulos "3300-1800" / "8281 antigo". Backfill: mensagens do client 9 com `id <= 271111` = linha 2 (271111 foi a última que entrou pelo 8281; a partir de 271112 é o histórico do 3300-1800, importado no pareamento); contato = linha da última mensagem; contatos antigos sem mensagem (id ≤ 21884) = linha 2. Resultado: 441 contatos na linha 2, 386 na 1.
- **Limites:** "digitando..." dos robôs sai sempre pela linha 1 (IA e robôs do Malibu estão desligados). Relatório do dono e insights saem pela linha 1. Testes: backend 821/821, frontend 83/83, build ok. `readyGate` segue fora do commit.
- **No ar (08/12):** o bundle novo já estava publicado quando fui conferir. `baileys_status`: 5, 7, 8, 9, 28 `connected`; **`9-2` (8281 antigo) `connected`**, pareado pelo usuário, com 11 mensagens da linha 2 gravadas nos primeiros minutos. A Mercearia (13) está `disconnected` com 408 "QR refs attempts ended", e a última mensagem dela é de 06/12: o problema já existia antes deste deploy e ela precisa de QR novo. A Demonstração (27) segue sem pareamento. Telas não conferidas no navegador.
- **Medição:** a tarefa agendada local `malibu-comparacao-ia-x-atendente` roda em 15/12/2026 às 18h (antes 01–08/12, depois 08–15/12).

### 2026-12-12 — Na Mesa: robô da fila só fala com quem já escreveu (sem commit)
- **Problema:** o número da Mercearia (13) tomou restrição de 24h do WhatsApp em 11/12 ("não é possível iniciar novas conversas"). Contagem de 07–11/12 (conversa = 1ª mensagem após 24h de silêncio): 60 iniciadas pelo cliente, 100 pela casa. Destas, 78 vieram do `bot_fila`, e 73 foram para números que nunca tinham falado com a casa. Só na sexta foram 56. A fila teve 80 entradas digitadas pela recepção e só 1 via "FILA" no WhatsApp.
- **Mudança:** `waitlistQueue.js` ganhou `contactsThatWrote` (contatos com ao menos 1 mensagem `inbound`). `notifyEntry` só envia se o contato já escreveu (injetável por `deps.canMessage`). Erro na conferência = não envia. Vale para joined, near, called, noShow, left e requeued. `loadQueueState` devolve `can_message` em cada entrada ativa, e o `QueueBoard.jsx` mostra o selo "sem WhatsApp, chamar pelo nome". O fluxo por "FILA" segue igual: o ingest grava a mensagem recebida antes de chamar o robô.
- **Efeito esperado:** nas 59 entradas de sexta, só 2 receberiam aviso. A recepção precisa mandar o cliente ler o QR da fila para ele receber os avisos.
- **Não mexido:** aviso de cancelamento de reserva pela equipe (`reservationController.cancel`, 1 mensagem por ação), `followupBot` e `loyalty` (não conferi para quem enviam). Testes: backend 796/796, build do frontend ok. Tela não conferida no navegador.

### 2026-12-12 (tarde) — Na Mesa: a regra "só quem já escreveu" virou opção, desligada por padrão
- Clientes reclamaram de não receber o aviso. O usuário decidiu: o robô volta a mandar a primeira mensagem, e o risco de restrição fica com a casa.
- Coluna nova `waitlist_settings.only_known_contacts` (BOOLEAN, padrão false), salva pelo `PUT` de configurações e com interruptor na tela de Configurações do Na Mesa ("Só mandar mensagem pra quem já escreveu pro restaurante"). Desligada: comportamento de antes de 12/12, sem consulta extra. Ligada: a regra do commit `569f258` e o selo "sem WhatsApp".
- Testes: backend 798/798, build do frontend ok.

### 2026-12-12 (noite) — Alma sem receber (Bad MAC) e queda causada por SET no pooler
- **Alma (7):** enviava, mas não recebia desde 11/12 à tarde. Os logs mostram `Bad MAC` / "Failed to decrypt message with any known session": a sessão Signal corrompeu, e o vigia de 20 min só reconecta, sem resolver. A sessão foi resetada pelo `baileys_relay` (kind `reset`) e precisa de QR novo. Malibu (9) e Mercearia (13) também estão `disconnected` pedindo QR; o Malibu não grava mensagem desde 09/12.
- **Incidente meu:** consultas de diagnóstico com `SET default_transaction_read_only = on` no pooler 6543 vazaram para uma conexão do servidor. Por volta das 17:44–17:53, o app reiniciou em loop com "cannot execute CREATE TABLE in a read-only transaction", e o `/api/staff/...` deu 503. Resolvido com `pg_terminate_backend` no pid preso. Regra: nesse banco, nunca usar `SET` de sessão; para ler com segurança, usar `BEGIN READ ONLY`.
- Os 5xx desde ~11h são anteriores a isso: é o "Servidor iniciando" de sempre (`lsnode: no request in 300 seconds, exit` e partida a frio). A correção (`readyGate`) segue sem commit.

### 18/12/2026 noite — sessão do Baileys corrompendo (Alma de novo)

- **Sintoma:** Alma "conectado", envia, mas quase não recebe desde 13/12 (198 inbound em 12/12, depois 4/4/3/12/0 por dia); mensagens de clientes chegando com até 2 dias de atraso (FILA de 16/12 23h24 só entrou em 18/12 18h44). Mesma cara do Bad MAC de 12/12.
- **Causa provável (sem logs para provar):** a sessão fica em arquivos na home (`~/.further_baileys_sessions/<cliente>`), gravados pelo `useMultiFileAuthState` da lib com `writeFile` por cima. (1) Na subida, o processo novo conectava na hora e o antigo levava até 10 s (heartbeat do owner.json) para ceder: dois processos na mesma sessão (conflito 440, visto em 5/8/13 às 23:51 UTC de 18/12) gravando as mesmas chaves. (2) O Hostinger mata o processo várias vezes por dia; gravação pela metade = chave perdida = mensagem que não abre.
- **Correção:** `services/sessionAuthState.js` (`useSafeAuthState`): grava em arquivo temporário + `rename` (atômico) e só grava se o processo ainda é o dono (`canWrite: isOwner`). `reconnectAllBaileysClients` espera `startupWaitMs` (heartbeat + 5 s = 15 s) quando o owner.json anterior é de outro processo vivo, antes de conectar. Testes em `sessionAuthState.test.js` e `baileysClient.test.js`.
- **Não feito:** `getMessage` para reenvio — o Baileys 7.0.0-rc14 já guarda as mensagens recentes (`enableRecentMessageCache` padrão true).
- **Pendente:** a sessão do Alma já está estragada; precisa "Desconectar / trocar número" no painel + QR novo. Malibu (9) e Demo (27) seguem pedindo QR.
