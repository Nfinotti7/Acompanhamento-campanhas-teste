import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, ArrowLeft } from 'lucide-react';
import { validateSettingsForm } from './reservationFormat';

// Ordem de exibição (segunda primeiro); a chave é o dia da semana do backend (0 = domingo).
const WEEKDAYS = [[1, 'Segunda'], [2, 'Terça'], [3, 'Quarta'], [4, 'Quinta'], [5, 'Sexta'], [6, 'Sábado'], [0, 'Domingo']];

const MESSAGE_LABELS = {
  askSize: 'Primeira resposta (pergunta quantas pessoas)',
  greeting: 'Cumprimento quando o pedido já diz quantas pessoas',
  askSizeAgain: 'Não entendeu o número de pessoas',
  askDay: 'Pergunta o dia',
  askDayAgain: 'Não entendeu o dia',
  dayUnavailable: 'Dia sem reserva',
  askTime: 'Lista de horários',
  askTimeAgain: 'Não entendeu o horário',
  noSlotsSuggest: 'Dia lotado, sugere outro',
  noSlots: 'Sem vaga nos próximos dias',
  askName: 'Confirma o nome',
  askNameEmpty: 'Pede o nome',
  confirm: 'Resumo pra confirmar',
  slotTaken: 'Horário tomado na hora de confirmar',
  confirmed: 'Reserva confirmada',
  aborted: 'Desistiu no meio',
  cancelPick: 'Qual reserva cancelar',
  cancelConfirm: 'Confirma o cancelamento',
  cancelled: 'Cancelada pelo cliente',
  cancelledByStaff: 'Cancelada pela equipe',
  handoff: 'Passa pra equipe',
  later: 'Cliente ainda vai decidir ("vou ver e te aviso")',
  adFallbackAsk: 'Pergunta pra quem veio do anúncio sem código',
  changeAsk: 'Mudar reserva: pergunta pra quando',
  changePick: 'Mudar reserva: qual delas',
  changeTimeUnavailable: 'Mudar reserva: horário sem mesa',
  changeNoSlots: 'Mudar reserva: dia lotado',
  changeConfirm: 'Mudar reserva: resumo pra confirmar',
  changed: 'Reserva alterada',
  waitOffer: 'Dia lotado: oferece avisar se abrir mesa',
  waitAdded: 'Entrou na lista de espera',
  waitOpened: 'Avisa que abriu mesa'
};

// Respostas automáticas (backend: services/infoBot.js). Assunto em branco não é respondido.
const INFO_FIELDS = [
  ['menu', 'Cardápio', '"Quero ver o cardápio", "tem menu?"'],
  ['prices', 'Preços', '"Qual o valor do rodízio?", "Trabalham com rodízio?"'],
  ['hours', 'Horário de funcionamento', '"Qual o horário?", "Vocês abrem hoje?"'],
  ['location', 'Localização', '"Onde vocês ficam?", "Qual o endereço?"'],
  ['other', '"Tenho outra dúvida"', 'Resposta na hora; o resto fica com a equipe'],
  ['reserveHint', 'Convite pra reservar (vai no fim da resposta)', 'Só pra quem ainda não tem reserva']
];
// Lembrete, avaliação pós-visita e resumo do dono (backend: followupBot.js, ownerReport.js).
const FOLLOWUP_LABELS = {
  reminder: 'Lembrete da reserva (pede SIM pra confirmar)',
  reminderThanks: 'Agradece a confirmação de presença',
  reviewAsk: 'Pergunta a nota depois da visita',
  reviewHigh: 'Nota 4 ou 5 (com o link do Google)',
  reviewHighNoLink: 'Nota 4 ou 5 (sem link do Google)',
  reviewLow: 'Nota 1 a 3 (chama a equipe)',
  afterHours: 'Resposta fora do horário de atendimento',
  loyaltyBalance: 'Clube: saldo de pontos',
  loyaltyEarned: 'Clube: ponto da visita',
  loyaltyReward: 'Clube: prêmio conquistado'
};
const EMPTY_FOLLOWUP = {
  reminder_enabled: false, reminder_hours_before: '3', review_enabled: false, google_review_url: '',
  report_enabled: false, owner_phones: '', vacancy_enabled: false, alerts_enabled: false, alert_phones: '',
  after_hours_enabled: false, after_hours_from: '23:00', after_hours_to: '10:00',
  loyalty_enabled: false, loyalty_goal: '10', loyalty_reward: 'uma sobremesa por conta da casa', messages: {}
};
const EMPTY_INFO = { enabled: false, menu: '', prices: '', hours: '', location: '', other: '', reserveHint: '', faq: [] };

function toForm(s) {
  return {
    tables: s.tables.map((t) => ({ seats: String(t.seats), count: String(t.count) })),
    hours: Object.fromEntries(WEEKDAYS.map(([k]) => [k, (s.hours[k] || []).map((x) => ({ ...x }))])),
    exceptions: (s.exceptions || []).map((e) => ({
      date: e.date, closed: Boolean(e.closed),
      tables: (e.tables || []).map((t) => ({ seats: String(t.seats), count: String(t.count) }))
    })),
    duration_minutes: String(s.duration_minutes),
    slot_minutes: String(s.slot_minutes),
    hold_minutes: String(s.hold_minutes),
    min_advance_hours: String(s.min_advance_minutes / 60),
    max_advance_days: String(s.max_advance_days),
    max_party: s.max_party ? String(s.max_party) : '',
    bot_enabled: s.bot_enabled !== false,
    ad_fallback: Boolean(s.ad_fallback),
    bot_only_ad_leads: s.bot_only_ad_leads === true,
    bot_limit_hours: Object.keys(s.bot_open_hours || {}).length > 0,
    bot_open_hours: Object.fromEntries(WEEKDAYS.map(([k]) => [k, ((s.bot_open_hours || {})[k] || []).map((x) => ({ ...x }))])),
    messages: { ...(s.messages || {}) },
    info: { ...EMPTY_INFO, ...(s.info || {}), faq: (s.info?.faq || []).map((x) => ({ ...x })) },
    ai: {
      enabled: Boolean(s.ai?.enabled),
      only_ad_leads: s.ai?.only_ad_leads !== false,
      name: s.ai?.name ?? 'Maria',
      phones: (s.ai?.test_phones || []).join('\n'),
      extra_phones: (s.ai?.extra_phones || []).join('\n'),
      tone: s.ai?.tone || '',
      extra: s.ai?.extra || '',
      menu_details: s.ai?.menu_details || '',
      events: (s.ai?.events || []).map((e) => ({ ...e }))
    },
    followup: {
      ...EMPTY_FOLLOWUP, ...(s.followup || {}),
      reminder_hours_before: String(s.followup?.reminder_hours_before ?? 3),
      loyalty_goal: String(s.followup?.loyalty_goal ?? 10),
      messages: { ...(s.followup?.messages || {}) }
    }
  };
}

function numTables(rows) {
  return rows.map((t) => ({ seats: Number(t.seats), count: Number(t.count) }));
}

function fromForm(f) {
  const messages = Object.fromEntries(Object.entries(f.messages).filter(([, v]) => v && v.trim()));
  return {
    tables: numTables(f.tables),
    hours: f.hours,
    exceptions: f.exceptions.map((e) => (e.closed ? { date: e.date, closed: true } : { date: e.date, tables: numTables(e.tables) })),
    duration_minutes: Number(f.duration_minutes),
    slot_minutes: Number(f.slot_minutes),
    hold_minutes: Number(f.hold_minutes),
    min_advance_minutes: Math.round(Number(f.min_advance_hours) * 60),
    max_advance_days: Number(f.max_advance_days),
    max_party: f.max_party ? Number(f.max_party) : null,
    bot_enabled: f.bot_enabled,
    ad_fallback: f.ad_fallback,
    bot_only_ad_leads: f.bot_only_ad_leads,
    bot_open_hours: f.bot_limit_hours ? f.bot_open_hours : {},
    messages,
    info: { ...f.info, faq: f.info.faq.filter((x) => x.keywords.trim() && x.answer.trim()) },
    ai: {
      enabled: f.ai.enabled,
      only_ad_leads: f.ai.only_ad_leads,
      name: f.ai.name.trim(),
      test_phones: f.ai.phones.split(/[\n,;]+/).map((p) => p.replace(/\D/g, '')).filter(Boolean),
      extra_phones: f.ai.extra_phones.split(/[\n,;]+/).map((p) => p.replace(/\D/g, '')).filter(Boolean),
      tone: f.ai.tone.trim(),
      extra: f.ai.extra.trim(),
      menu_details: f.ai.menu_details.trim(),
      events: f.ai.events
        .filter((e) => e.title.trim() || e.details.trim())
        .map((e) => ({ title: e.title.trim(), starts_on: e.starts_on, ends_on: e.ends_on || e.starts_on, details: e.details.trim() }))
    },
    followup: {
      ...f.followup,
      reminder_hours_before: Number(f.followup.reminder_hours_before),
      loyalty_goal: Number(f.followup.loyalty_goal),
      loyalty_reward: f.followup.loyalty_reward.trim(),
      google_review_url: f.followup.google_review_url.trim(),
      messages: Object.fromEntries(Object.entries(f.followup.messages).filter(([, v]) => v && v.trim()))
    }
  };
}

function TablesEditor({ rows, onChange }) {
  const update = (i, key, value) => onChange(rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  const total = rows.reduce((sum, r) => sum + (Number(r.count) || 0), 0);
  return (
    <div style={{ display: 'grid', gap: '6px' }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <input className="nm-input" type="number" min="1" max="50" value={r.count} onChange={(e) => update(i, 'count', e.target.value)} style={{ width: '80px' }} aria-label="Quantidade de mesas" />
          <span>mesas de</span>
          <input className="nm-input" type="number" min="1" max="30" value={r.seats} onChange={(e) => update(i, 'seats', e.target.value)} style={{ width: '80px' }} aria-label="Lugares" />
          <span>lugares</span>
          <button type="button" className="nm-btn nm-btn-ghost" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label="Remover"><Trash2 size={16} /></button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <button type="button" className="nm-btn nm-btn-muted" onClick={() => onChange([...rows, { seats: '', count: '1' }])}><Plus size={16} /> Tamanho de mesa</button>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Total: {total} {total === 1 ? 'mesa' : 'mesas'}</span>
      </div>
    </div>
  );
}

const section = { padding: '14px', display: 'grid', gap: '10px' };

export default function ReservationSettings({ api, onBack }) {
  const [form, setForm] = useState(null);
  const [defaults, setDefaults] = useState({});
  const [followupDefaults, setFollowupDefaults] = useState({});
  const [reportState, setReportState] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoadError('');
    api.get('/api/reservations/settings')
      .then((res) => { setForm(toForm(res.data.settings)); setDefaults(res.data.defaultMessages || {}); setFollowupDefaults(res.data.followupDefaultMessages || {}); })
      .catch((err) => setLoadError(err.response?.data?.error || 'Não foi possível carregar a configuração.'));
  }, [api]);

  useEffect(() => { load(); }, [load]);

  if (loadError) {
    return (
      <div style={{ display: 'grid', gap: '10px', justifyItems: 'start' }}>
        <p style={{ color: 'var(--accent-danger)', margin: 0 }}>{loadError}</p>
        <button type="button" className="nm-btn nm-btn-muted" onClick={load}>Tentar de novo</button>
      </div>
    );
  }
  if (!form) return <p style={{ color: 'var(--text-secondary)' }}>Carregando...</p>;

  const set = (patch) => { setForm({ ...form, ...patch }); setSaved(false); };
  const setShifts = (day, shifts) => set({ hours: { ...form.hours, [day]: shifts } });
  const setException = (i, patch) => set({ exceptions: form.exceptions.map((e, j) => (j === i ? { ...e, ...patch } : e)) });

  const save = async () => {
    const payload = fromForm(form);
    const problem = validateSettingsForm(payload);
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError('');
    try {
      const res = await api.put('/api/reservations/settings', payload);
      setForm(toForm(res.data.settings));
      setSaved(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  const setFaq = (faq) => set({ info: { ...form.info, faq } });
  const setFollowup = (patch) => set({ followup: { ...form.followup, ...patch } });

  const sendReportNow = async () => {
    setReportState('Enviando...');
    try {
      const res = await api.post('/api/reservations/followup/report');
      setReportState(`Resumo enviado pra ${res.data.delivered} ${res.data.delivered === 1 ? 'telefone' : 'telefones'}.`);
    } catch (err) {
      setReportState(err.response?.data?.error || 'Não foi possível enviar o resumo.');
    }
  };

  const number = (key, label, suffix) => (
    <label style={{ display: 'grid', gap: '4px' }}>
      <span style={{ fontSize: '0.9rem' }}>{label}</span>
      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
        <input className="nm-input" type="number" min="0" value={form[key]} onChange={(e) => set({ [key]: e.target.value })} style={{ width: '100px' }} />
        {suffix && <span style={{ color: 'var(--text-secondary)' }}>{suffix}</span>}
      </div>
    </label>
  );

  return (
    <div style={{ display: 'grid', gap: '12px', maxWidth: '720px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button type="button" className="nm-btn nm-btn-ghost" onClick={onBack} aria-label="Voltar"><ArrowLeft size={18} /></button>
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Configurar reservas</h2>
      </div>

      <div className="nm-card" style={section}>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 600 }}>
          <input type="checkbox" checked={form.bot_enabled} onChange={(e) => set({ bot_enabled: e.target.checked })} />
          Robô de reserva ligado (responde quem manda o código RESERVA)
        </label>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input type="checkbox" checked={form.ad_fallback} onChange={(e) => set({ ad_fallback: e.target.checked })} />
          Toda conversa nova vinda de anúncio pergunta se quer reservar (mesmo sem o código)
        </label>
      </div>

      <div className="nm-card" style={section}>
        <strong>Mesas liberadas pra reserva</strong>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Só as mesas que podem ser reservadas. O sistema desconta sozinho o que já está reservado em cada horário.</span>
        <TablesEditor rows={form.tables} onChange={(tables) => set({ tables })} />
      </div>

      <div className="nm-card" style={section}>
        <strong>Datas diferentes do normal</strong>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Feriado, evento, salão fechado: nessa data vale o que estiver aqui.</span>
        {form.exceptions.map((e, i) => (
          <div key={i} style={{ display: 'grid', gap: '8px', padding: '10px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input className="nm-input" type="date" value={e.date} onChange={(ev) => setException(i, { date: ev.target.value })} style={{ width: 'auto' }} aria-label="Data" />
              <label style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <input type="checkbox" checked={e.closed} onChange={(ev) => setException(i, { closed: ev.target.checked })} /> Sem reserva nesse dia
              </label>
              <button type="button" className="nm-btn nm-btn-ghost" onClick={() => set({ exceptions: form.exceptions.filter((_, j) => j !== i) })} aria-label="Remover data"><Trash2 size={16} /></button>
            </div>
            {!e.closed && <TablesEditor rows={e.tables} onChange={(tables) => setException(i, { tables })} />}
          </div>
        ))}
        <button type="button" className="nm-btn nm-btn-muted" style={{ justifySelf: 'start' }}
          onClick={() => set({ exceptions: [...form.exceptions, { date: '', closed: false, tables: form.tables.map((t) => ({ ...t })) }] })}>
          <Plus size={16} /> Data
        </button>
      </div>

      <div className="nm-card" style={section}>
        <strong>Horários de reserva</strong>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Do primeiro ao último horário em que dá pra marcar (não o horário de fechar).</span>
        {WEEKDAYS.map(([k, label]) => (
          <div key={k} style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: '8px', alignItems: 'start' }}>
            <span style={{ fontWeight: 600, paddingTop: '12px' }}>{label}</span>
            <div style={{ display: 'grid', gap: '6px' }}>
              {form.hours[k].length === 0 && <span style={{ color: 'var(--text-muted)', paddingTop: '12px' }}>Sem reserva</span>}
              {form.hours[k].map((s, i) => (
                <div key={i} style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input className="nm-input" type="time" value={s.start} onChange={(e) => setShifts(k, form.hours[k].map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))} style={{ width: 'auto' }} aria-label="Início" />
                  <span>até</span>
                  <input className="nm-input" type="time" value={s.lastBooking} onChange={(e) => setShifts(k, form.hours[k].map((x, j) => (j === i ? { ...x, lastBooking: e.target.value } : x)))} style={{ width: 'auto' }} aria-label="Último horário" />
                  <button type="button" className="nm-btn nm-btn-ghost" onClick={() => setShifts(k, form.hours[k].filter((_, j) => j !== i))} aria-label="Remover turno"><Trash2 size={16} /></button>
                </div>
              ))}
              <button type="button" className="nm-btn nm-btn-ghost" style={{ justifySelf: 'start', color: 'var(--accent-link)' }}
                onClick={() => setShifts(k, [...form.hours[k], { start: '18:00', lastBooking: '22:00' }])}>
                <Plus size={14} /> Turno
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="nm-card" style={{ ...section, gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
        {number('duration_minutes', 'Mesa fica ocupada por', 'min')}
        {number('slot_minutes', 'Horários de quanto em quanto', 'min')}
        {number('hold_minutes', 'Tolerância de atraso', 'min')}
        {number('min_advance_hours', 'Antecedência mínima', 'horas')}
        {number('max_advance_days', 'Reserva até quantos dias pra frente', 'dias')}
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.9rem' }}>Grupo maior que isso vai pra equipe</span>
          <input className="nm-input" type="number" min="1" value={form.max_party} placeholder="maior mesa" onChange={(e) => set({ max_party: e.target.value })} style={{ width: '120px' }} />
        </label>
      </div>

      <div className="nm-card" style={section}>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 600 }}>
          <input type="checkbox" checked={form.info.enabled} onChange={(e) => set({ info: { ...form.info, enabled: e.target.checked } })} />
          Respostas automáticas (cardápio, preços, horário, localização)
        </label>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Responde na hora quem pergunta um desses assuntos. Para quando a equipe responde a conversa, e não repete o mesmo assunto pra mesma pessoa em 12h. No WhatsApp, *texto* sai em negrito.
        </span>
        {INFO_FIELDS.map(([key, label, hint]) => (
          <label key={key} style={{ display: 'grid', gap: '4px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{label}</span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{hint}</span>
            <textarea className="nm-input" rows={key === 'prices' || key === 'hours' ? 6 : 3} value={form.info[key]}
              onChange={(e) => set({ info: { ...form.info, [key]: e.target.value } })} />
          </label>
        ))}
      </div>

      <div className="nm-card" style={section}>
        <strong>Quando o robô e a IA respondem</strong>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input type="checkbox" checked={form.bot_only_ad_leads} onChange={(e) => set({ bot_only_ad_leads: e.target.checked })} />
          Só quem chegou por anúncio
        </label>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Ligado: robôs e IA não respondem contato orgânico (esses ficam com a equipe). Números liberados e de teste da IA continuam sendo atendidos.
        </span>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input type="checkbox" checked={form.bot_limit_hours} onChange={(e) => set({ bot_limit_hours: e.target.checked })} />
          Só responder com a casa aberta
        </label>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Fora desses horários o robô e a IA ficam calados. Quem chamou por anúncio com a casa fechada é respondido assim que ela abre (a conferência roda a cada 5 minutos). Dia fechado nas exceções de reserva conta como fechado.
        </span>
        {form.bot_limit_hours && WEEKDAYS.map(([k, label]) => {
          const setWindows = (windows) => set({ bot_open_hours: { ...form.bot_open_hours, [k]: windows } });
          const windows = form.bot_open_hours[k] || [];
          return (
            <div key={k} style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: '8px', alignItems: 'start' }}>
              <span style={{ fontWeight: 600, paddingTop: '12px' }}>{label}</span>
              <div style={{ display: 'grid', gap: '6px' }}>
                {windows.length === 0 && <span style={{ color: 'var(--text-muted)', paddingTop: '12px' }}>Fechado (sem robô)</span>}
                {windows.map((w, i) => (
                  <div key={i} style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input className="nm-input" type="time" value={w.from} onChange={(e) => setWindows(windows.map((x, j) => (j === i ? { ...x, from: e.target.value } : x)))} style={{ width: 'auto' }} aria-label="Abre" />
                    <span>até</span>
                    <input className="nm-input" type="time" value={w.to} onChange={(e) => setWindows(windows.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)))} style={{ width: 'auto' }} aria-label="Fecha" />
                    <button type="button" className="nm-btn nm-btn-ghost" onClick={() => setWindows(windows.filter((_, j) => j !== i))} aria-label="Remover horário"><Trash2 size={16} /></button>
                  </div>
                ))}
                <button type="button" className="nm-btn nm-btn-ghost" style={{ justifySelf: 'start', color: 'var(--accent-link)' }}
                  onClick={() => setWindows([...windows, { from: '17:00', to: '23:30' }])}>
                  <Plus size={14} /> Horário
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="nm-card" style={section}>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 600 }}>
          <input type="checkbox" checked={form.ai.enabled} onChange={(e) => set({ ai: { ...form.ai, enabled: e.target.checked } })} />
          Atendente com IA
        </label>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Conversa com o cliente de forma natural e responde com os textos cadastrados acima, no lugar do robô de reserva, das respostas automáticas e do aviso de fora do horário. Fecha reservas pelas regras de mesa e horário daqui; grupo maior, pedido especial e dúvidas que ela não sabe vão pra equipe. Para quando a equipe responde. Se a IA falhar, os robôs de hoje respondem.
        </span>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input type="checkbox" checked={form.ai.only_ad_leads} onChange={(e) => set({ ai: { ...form.ai, only_ad_leads: e.target.checked } })} />
          Só leads de anúncio
        </label>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          A atendente só responde quem chegou por anúncio. Os demais contatos seguem nos robôs de sempre. Se houver números em "Só responder pra estes números", só eles falam com a atendente (anúncio ou não). Telefone, CPF, CNPJ e e-mail que o cliente escrever são escondidos antes de a conversa ir pro Google.
        </span>
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Nome da atendente</span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Ela se apresenta por esse nome na primeira resposta de cada conversa. Deixe vazio para não usar nome.</span>
          <input className="nm-input" maxLength={40} value={form.ai.name} onChange={(e) => set({ ai: { ...form.ai, name: e.target.value } })} style={{ maxWidth: '240px' }} />
        </label>
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Só responder pra estes números (modo teste)</span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Um por linha, com DDD (ex.: 62 98147-9128). Sem nenhum número na lista, a IA responde todo mundo.</span>
          <textarea className="nm-input" rows={3} value={form.ai.phones} onChange={(e) => set({ ai: { ...form.ai, phones: e.target.value } })} />
        </label>
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Responder também estes números</span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Um por linha, com DDD. A atendente responde esses números mesmo sem terem vindo de anúncio (ex.: o dono quer ver ela funcionando), e continua respondendo os leads de anúncio normalmente.</span>
          <textarea className="nm-input" rows={2} value={form.ai.extra_phones} onChange={(e) => set({ ai: { ...form.ai, extra_phones: e.target.value } })} />
        </label>
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Tom de voz</span>
          <textarea className="nm-input" rows={4} value={form.ai.tone} onChange={(e) => set({ ai: { ...form.ai, tone: e.target.value } })} />
        </label>
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Cardápio detalhado (itens e preços)</span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Cole aqui os pratos, o que o rodízio inclui e os preços (ex.: "Rodízio Premium: R$ 159 · Onigiri de salmão: incluso"). A atendente responde "tem tal prato?" só com o que estiver aqui e nas perguntas frequentes; o que não estiver, ela confirma com a equipe. Quanto maior o texto, maior o custo de cada resposta. Até 8000 caracteres ({form.ai.menu_details.length} usados).
          </span>
          <textarea className="nm-input" rows={8} maxLength={8000} value={form.ai.menu_details} onChange={(e) => set({ ai: { ...form.ai, menu_details: e.target.value } })} />
        </label>
        <div style={{ display: 'grid', gap: '8px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Eventos especiais</span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Promoção, Black Friday, feriado, show: o que muda e quando. A atendente só fala do evento durante o período (e nos 14 dias antes, pra quem pergunta com antecedência); depois do fim ele sai sozinho do que ela sabe.
          </span>
          {form.ai.events.map((ev, i) => {
            const setEvent = (patch) => set({ ai: { ...form.ai, events: form.ai.events.map((x, j) => (j === i ? { ...x, ...patch } : x)) } });
            return (
              <div key={i} style={{ display: 'grid', gap: '8px', padding: '10px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input className="nm-input" maxLength={80} placeholder="Nome do evento" value={ev.title} onChange={(e) => setEvent({ title: e.target.value })} style={{ flex: '1 1 180px' }} aria-label="Nome do evento" />
                  <label style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    De <input className="nm-input" type="date" value={ev.starts_on} onChange={(e) => setEvent({ starts_on: e.target.value, ends_on: !ev.ends_on || ev.ends_on < e.target.value ? e.target.value : ev.ends_on })} style={{ width: 'auto' }} />
                  </label>
                  <label style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    até <input className="nm-input" type="date" min={ev.starts_on || undefined} value={ev.ends_on} onChange={(e) => setEvent({ ends_on: e.target.value })} style={{ width: 'auto' }} />
                  </label>
                  <button type="button" className="nm-btn nm-btn-ghost" onClick={() => set({ ai: { ...form.ai, events: form.ai.events.filter((_, j) => j !== i) } })} aria-label="Remover evento"><Trash2 size={16} /></button>
                </div>
                <textarea className="nm-input" rows={4} maxLength={1500} placeholder="O que muda nesse período: preços, horários, o que está incluso, regras." value={ev.details} onChange={(e) => setEvent({ details: e.target.value })} aria-label="Detalhes do evento" />
              </div>
            );
          })}
          <button type="button" className="nm-btn nm-btn-muted" style={{ justifySelf: 'start' }}
            onClick={() => set({ ai: { ...form.ai, events: [...form.ai.events, { title: '', starts_on: '', ends_on: '', details: '' }] } })}>
            <Plus size={16} /> Evento
          </button>
        </div>
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Instruções extras</span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Regras da casa que a IA deve seguir (ex.: o que dizer sobre aniversário).</span>
          <textarea className="nm-input" rows={3} value={form.ai.extra} onChange={(e) => set({ ai: { ...form.ai, extra: e.target.value } })} />
        </label>
      </div>

      <div className="nm-card" style={section}>
        <strong>Lembrete, avaliação e resumo do dono</strong>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Só escreve pra quem já fez reserva com o restaurante, uma vez por reserva, e só em horário comercial. Funciona com o WhatsApp conectado por QR code.
        </span>

        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 600 }}>
          <input type="checkbox" checked={form.followup.reminder_enabled} onChange={(e) => setFollowup({ reminder_enabled: e.target.checked })} />
          Lembrete antes da reserva (a pessoa responde SIM pra confirmar)
        </label>
        <label style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <span>Mandar o lembrete</span>
          <input className="nm-input" type="number" min="1" max="24" value={form.followup.reminder_hours_before}
            onChange={(e) => setFollowup({ reminder_hours_before: e.target.value })} style={{ width: '80px' }} />
          <span>horas antes (nunca antes das 8h)</span>
        </label>

        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 600 }}>
          <input type="checkbox" checked={form.followup.review_enabled} onChange={(e) => setFollowup({ review_enabled: e.target.checked })} />
          Pedir nota depois da visita (de 1 a 5)
        </label>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Vai pra quem a equipe marcou "Chegou" (ou confirmou presença no lembrete). Nota 4 ou 5 recebe o link do Google; nota baixa chama a equipe antes de virar avaliação ruim.
        </span>
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Link pra avaliar no Google</span>
          <input className="nm-input" type="url" placeholder="https://g.page/r/..." value={form.followup.google_review_url}
            onChange={(e) => setFollowup({ google_review_url: e.target.value })} />
        </label>

        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 600 }}>
          <input type="checkbox" checked={form.followup.report_enabled} onChange={(e) => setFollowup({ report_enabled: e.target.checked })} />
          Resumo da semana no WhatsApp do dono (toda segunda, 9h)
        </label>
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>WhatsApp de quem recebe (separe vários por vírgula)</span>
          <input className="nm-input" placeholder="(62) 99999-0000" value={form.followup.owner_phones}
            onChange={(e) => setFollowup({ owner_phones: e.target.value })} />
        </label>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 600 }}>
          <input type="checkbox" checked={form.followup.vacancy_enabled} onChange={(e) => setFollowup({ vacancy_enabled: e.target.checked })} />
          Lista de espera de vaga (dia lotado: "responda AVISAR" e o cliente é chamado se abrir mesa)
        </label>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 600 }}>
          <input type="checkbox" checked={form.followup.alerts_enabled} onChange={(e) => setFollowup({ alerts_enabled: e.target.checked })} />
          Alertas de campanha no WhatsApp da agência (anúncio sem entrega, sem conversa, custo subindo)
        </label>
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>WhatsApp da agência que recebe os alertas</span>
          <input className="nm-input" placeholder="(62) 99999-0000" value={form.followup.alert_phones}
            onChange={(e) => setFollowup({ alert_phones: e.target.value })} />
        </label>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="nm-btn nm-btn-muted" onClick={sendReportNow}>Enviar o resumo agora (salve antes)</button>
          {reportState && <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{reportState}</span>}
        </div>

        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Textos do lembrete e da avaliação</summary>
          <div style={{ display: 'grid', gap: '8px', marginTop: '8px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Em branco usa o texto padrão. Variáveis: {'{nome}'}, {'{restaurante}'}, {'{dia}'}, {'{hora}'}, {'{pessoas}'}, {'{link}'}.</span>
            {Object.keys(FOLLOWUP_LABELS).map((key) => (
              <label key={key} style={{ display: 'grid', gap: '4px' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{FOLLOWUP_LABELS[key]}</span>
                <textarea className="nm-input" rows={3} value={form.followup.messages[key] || ''} placeholder={followupDefaults[key] || ''}
                  onChange={(e) => setFollowup({ messages: { ...form.followup.messages, [key]: e.target.value } })} />
              </label>
            ))}
          </div>
        </details>
      </div>

      <div className="nm-card" style={section}>
        <strong>Perguntas frequentes do restaurante</strong>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Para o que o cliente costuma perguntar fora cardápio, preço, horário e localização (ex: opção vegana, estacionamento, aceita criança, eventos). Separe as palavras-chave por vírgula; quando a mensagem tiver uma delas, o robô manda a resposta. Só vale com as respostas automáticas ligadas.
        </span>
        {form.info.faq.map((item, i) => (
          <div key={i} style={{ display: 'grid', gap: '6px', padding: '10px', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
            <input className="nm-input" placeholder="Palavras-chave: vegano, vegetariano, sem carne" value={item.keywords}
              onChange={(e) => setFaq(form.info.faq.map((x, j) => (j === i ? { ...x, keywords: e.target.value } : x)))} />
            <textarea className="nm-input" rows={3} placeholder="Resposta que o robô manda" value={item.answer}
              onChange={(e) => setFaq(form.info.faq.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))} />
            <button type="button" className="nm-btn nm-btn-ghost" style={{ justifySelf: 'start' }} onClick={() => setFaq(form.info.faq.filter((_, j) => j !== i))}><Trash2 size={14} /> Remover</button>
          </div>
        ))}
        <button type="button" className="nm-btn nm-btn-muted" style={{ justifySelf: 'start' }} disabled={form.info.faq.length >= 20}
          onClick={() => setFaq([...form.info.faq, { keywords: '', answer: '' }])}><Plus size={16} /> Pergunta frequente</button>
      </div>

      <div className="nm-card" style={section}>
        <strong>Fora do horário de atendimento</strong>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 600 }}>
          <input type="checkbox" checked={form.followup.after_hours_enabled} onChange={(e) => setFollowup({ after_hours_enabled: e.target.checked })} />
          Responder quem chama fora do horário e deixar a conversa marcada pra equipe
        </label>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Uma resposta a cada 12h por pessoa, só pro que o robô de reserva e as respostas automáticas não trataram. A conversa fica com o selo "Fora do horário" no Balcão até alguém responder.
        </span>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <span>Fora do horário de</span>
          <input className="nm-input" type="time" value={form.followup.after_hours_from} onChange={(e) => setFollowup({ after_hours_from: e.target.value })} style={{ width: 'auto' }} />
          <span>até</span>
          <input className="nm-input" type="time" value={form.followup.after_hours_to} onChange={(e) => setFollowup({ after_hours_to: e.target.value })} style={{ width: 'auto' }} />
        </div>
      </div>

      <div className="nm-card" style={section}>
        <strong>Clube de fidelidade</strong>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 600 }}>
          <input type="checkbox" checked={form.followup.loyalty_enabled} onChange={(e) => setFollowup({ loyalty_enabled: e.target.checked })} />
          Clube de pontos ligado
        </label>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          Deixe desligado até combinar com o restaurante. Ligado, cada visita marcada como "Chegou" soma 1 ponto e o cliente é avisado; quem manda "pontos" recebe o saldo. Ao completar a meta ganha o prêmio e o saldo reinicia.
        </span>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <span>Meta:</span>
          <input className="nm-input" type="number" min="2" max="100" value={form.followup.loyalty_goal} onChange={(e) => setFollowup({ loyalty_goal: e.target.value })} style={{ width: '80px' }} />
          <span>visitas</span>
        </div>
        <label style={{ display: 'grid', gap: '4px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Prêmio</span>
          <input className="nm-input" value={form.followup.loyalty_reward} onChange={(e) => setFollowup({ loyalty_reward: e.target.value })} />
        </label>
      </div>

      <details className="nm-card" style={section}>
        <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Textos do robô</summary>
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Em branco usa o texto padrão. Variáveis: {'{nome}'}, {'{restaurante}'}, {'{dia}'}, {'{hora}'}, {'{pessoas}'}, {'{opcoes}'}, {'{nomeReserva}'}, {'{tolerancia}'}, {'{proximoDia}'}.</span>
        {Object.keys(MESSAGE_LABELS).map((key) => (
          <label key={key} style={{ display: 'grid', gap: '4px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{MESSAGE_LABELS[key]}</span>
            <textarea className="nm-input" rows={2} value={form.messages[key] || ''} placeholder={defaults[key] || ''}
              onChange={(e) => set({ messages: { ...form.messages, [key]: e.target.value } })} />
          </label>
        ))}
      </details>

      {error && <p style={{ color: 'var(--accent-danger)', margin: 0 }}>{error}</p>}
      {saved && <p style={{ color: 'var(--accent-success)', margin: 0 }}>Configuração salva.</p>}
      <button type="button" className="nm-btn nm-btn-primary" onClick={save} disabled={saving} style={{ justifySelf: 'start' }}>
        {saving ? 'Salvando...' : 'Salvar configuração'}
      </button>
    </div>
  );
}
