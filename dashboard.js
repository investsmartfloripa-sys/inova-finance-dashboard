/* ===========================================================
   BASE + HELPERS
   Tudo é calculado de window.DATA — nenhum número hardcoded no HTML.
=========================================================== */
const D = window.DATA;
const M = D.meta.months;
const TODAY_IDX = D.meta.today_month_idx;
const TODAY = D.meta.today;
const ymStr = i => `${M[i].y}-${String(M[i].m).padStart(2,'0')}`;
const monthIdx = (date) => {
  const [y,m] = date.split('-').map(Number);
  return M.findIndex(mm => mm.y === y && mm.m === m);
};
const sum = a => a.reduce((s,v) => s+v, 0);
const mean = a => a.length ? sum(a)/a.length : 0;
const clamp = (v,a,b) => Math.min(b, Math.max(a, v));

/* Séries macro dummy — produção: API SGS/Banco Central (IPCA série 433) */
const IPCA_M = [0.26,0.38,0.24,0.44,0.56,0.39,0.52,0.42,0.16,0.43,0.31,0.35]; // % a.m., jun/25..mai/26
const CDI_AA = 13.15; // % a.a.

/* Totais mensais por grupo */
const recM = new Array(M.length).fill(0);
const despM = new Array(M.length).fill(0);
const doaM = new Array(M.length).fill(0);
const invM = new Array(M.length).fill(0);
const compM = new Array(M.length).fill(0);
const amortM = new Array(M.length).fill(0);
D.transactions.forEach(t => {
  const i = monthIdx(t.date); if (i < 0) return;
  if (t.group === 'Receita') recM[i] += t.amount;
  else if (t.group === 'Despesa') despM[i] += -t.amount;
  else if (t.group === 'Doação') doaM[i] += -t.amount;
  else if (t.group === 'Investimento') {
    invM[i] += -t.amount;
    if (t.category === 'Imóveis' || t.category === 'Amortizações') amortM[i] += -t.amount;
  }
  else if (t.group === 'Compensação') compM[i] += t.amount;
});

/* Custo de vida mensal (compartilhado por Gastos, Runway e Receita) */
const OBRIG_CATEGS = ['Gastos com Moradia','Gastos com Saúde','Gastos com Educação','Gastos com Veículo'];
const RECORR_TYPES = ['Aluguel','Condomínio','Energia','Água','Internet','Plano de Saúde','Cursos online','Diarista','Auto','Vida','Residencial','Netflix','Spotify','ChatGPT','iCloud','Disney+','Tarifas'];
const RECORR_CATEGS = ['Juros de financiamento','Juros de empréstimo'];
function custoVidaMensal(txs, nMeses) {
  const cv = txs.filter(t => t.group === 'Despesa' && !t.installments &&
    (RECORR_TYPES.includes(t.type) || RECORR_CATEGS.includes(t.category) || OBRIG_CATEGS.includes(t.category)))
    .reduce((s,t) => s + (-t.amount), 0);
  return nMeses > 0 ? cv / nMeses : 0;
}

/* Estados vazios */
const EMPTY = msg => `<div class="empty-state"><svg class="ic" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg><p>${msg}</p></div>`;

/* Ícones SVG (sem emoji) */
const IC = {
  in:   '<svg class="ic" viewBox="0 0 24 24"><path d="M17 7L7 17M7 17h9M7 17V8"/></svg>',
  out:  '<svg class="ic" viewBox="0 0 24 24"><path d="M7 17L17 7M17 7H8M17 7v9"/></svg>',
  inv:  '<svg class="ic" viewBox="0 0 24 24"><path d="M22 7l-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/></svg>',
  comp: '<svg class="ic" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 2.6-6.3"/><path d="M3 4v5h5"/></svg>',
  doa:  '<svg class="ic" viewBox="0 0 24 24"><path d="M19 14c1.5-1.46 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.04 3 5.5l7 7z"/></svg>',
  up:   '<svg class="ic sm" viewBox="0 0 24 24"><path d="M22 7l-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/></svg>',
  down: '<svg class="ic sm" viewBox="0 0 24 24"><path d="M22 17l-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/></svg>',
  bulb: '<svg class="ic sm" viewBox="0 0 24 24"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z"/></svg>'
};

/* ===========================================================
   TEMA (light/dark) + restyle dos gráficos
=========================================================== */
const CHARTS = [];
function reg(c) { CHARTS.push(c); return c; }
function cvar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
function chartTheme() {
  return { tick: cvar('--chart-tick'), grid: cvar('--chart-grid'), axis: cvar('--axis-border'),
    tooltip: cvar('--tooltip-bg'), surface: cvar('--surface'), text: cvar('--text') };
}
function restyleCharts() {
  const th = chartTheme();
  CHARTS.forEach(c => {
    for (const id in (c.options.scales || {})) {
      const s = c.options.scales[id];
      if (s.ticks) s.ticks.color = th.tick;
      if (s.grid && s.grid.color !== undefined) s.grid.color = th.grid;
      if (s.border && s.border.color !== undefined) s.border.color = th.axis;
    }
    if (c.options.plugins && c.options.plugins.tooltip) c.options.plugins.tooltip.backgroundColor = th.tooltip;
    c.data.datasets.forEach(ds => { if (ds._surfaceBorder) ds.borderColor = th.surface; });
    c.update('none');
  });
}
function updateThemeIcon() {
  const dark = document.documentElement.dataset.theme === 'dark';
  document.getElementById('theme-toggle').innerHTML = dark
    ? '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>'
    : '<svg class="ic" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
}
document.getElementById('theme-toggle').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('azd-theme', next); } catch(e) {}
  updateThemeIcon();
  restyleCharts();
});
updateThemeIcon();

/* ===========================================================
   TABS
=========================================================== */
document.querySelectorAll('.tab-btn').forEach(btn => {
  if (btn.classList.contains('disabled')) return;
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('pane-' + btn.dataset.tab).classList.add('active');
    setTimeout(() => {
      ['cashflow','networth','composition','gastos-main','income-evo','income-stab','debt-chart'].forEach(id => {
        const c = Chart.getChart && Chart.getChart(id);
        if (c) { try { c.resize(); c.update(); } catch(e){ console.warn('chart resize', id, e); } }
      });
    }, 80);
  });
});

/* ===========================================================
   FILTRO DE PERÍODO GLOBAL (header) — comanda todas as abas
=========================================================== */
const filterState = { active: 'month', windowMonths: 0 };
function windowInfo() {
  const start = filterState.active === 'month' ? TODAY_IDX : Math.max(0, TODAY_IDX - filterState.windowMonths);
  const n = TODAY_IDX - start + 1;
  const label = n === 1 ? 'maio/2026' : 'últimos ' + n + ' meses';
  const cut = ymStr(start) + '-01';
  return { start, n, label, txs: D.transactions.filter(t => t.date >= cut && t.date <= TODAY) };
}

/* ===========================================================
   PANORAMA — HERO: taxa de poupança
=========================================================== */
const savingsM = M.map((_, i) => recM[i] - despM[i] - doaM[i]);
const rateM = M.map((_, i) => recM[i] > 0 ? (savingsM[i] / recM[i]) * 100 : 0);
const media12 = mean(rateM.slice(0, TODAY_IDX + 1));
const bestIdx = rateM.slice(0, TODAY_IDX + 1).reduce((bi, v, i, a) => v > a[bi] ? i : bi, 0);

/* Compromissos próximos 30 dias (despesas futuras contratadas) */
const cut30 = (() => { const d = new Date(TODAY); d.setDate(d.getDate() + 30); return d.toISOString().slice(0,10); })();
const fut30 = D.transactions.filter(t => t.group === 'Despesa' && t.date > TODAY && t.date <= cut30);
const fut30Total = fut30.reduce((s,t) => s + (-t.amount), 0);

function refreshPanorama() {
  const w = windowInfo();
  const rec  = w.txs.filter(t => t.group === 'Receita').reduce((s,t) => s + t.amount, 0);
  const desp = w.txs.filter(t => t.group === 'Despesa').reduce((s,t) => s + (-t.amount), 0);
  const doa  = w.txs.filter(t => t.group === 'Doação').reduce((s,t) => s + (-t.amount), 0);
  const inv  = w.txs.filter(t => t.group === 'Investimento').reduce((s,t) => s + (-t.amount), 0);
  const sobra = rec - desp - doa;
  const rate = rec > 0 ? (sobra / rec) * 100 : 0;
  const cls = rate < 0 ? 'neg' : rate < 15 ? 'warn' : 'ok';

  document.getElementById('hero-label').textContent = 'Taxa de poupança — ' + w.label;
  const hv = document.getElementById('hero-rate');
  hv.textContent = rate.toFixed(0) + '%';
  hv.className = 'hero-value ' + cls;
  document.getElementById('hero-sub').textContent = sobra >= 0
    ? `Sobraram ${fmt(sobra)} de ${fmt(rec)} de receita`
    : `Faltaram ${fmt(-sobra)} — despesas acima da receita`;
  document.getElementById('hero-compare').textContent =
    `média 12m: ${media12.toFixed(0)}% · melhor mês: ${rateM[bestIdx].toFixed(0)}% (${M[bestIdx].short})`;
  const gf = document.getElementById('gauge-fill');
  gf.style.width = clamp(rate / 50 * 100, 0, 100) + '%';
  gf.className = 'gauge-fill ' + cls;

  // KPIs de suporte
  const nIn = w.txs.filter(t => t.group === 'Receita').length;
  const nOut = w.txs.filter(t => t.group === 'Despesa').length;
  document.getElementById('pv-receita').textContent = fmt(rec);
  document.getElementById('pv-receita-sub').textContent = nIn + ' entradas · ' + w.label;
  document.getElementById('pv-despesa').textContent = fmt(desp);
  const despMensal = w.n > 0 ? desp / w.n : 0;
  const m6 = mean(despM.slice(Math.max(0, TODAY_IDX - 6), TODAY_IDX));
  const dv = m6 > 0 ? ((despMensal - m6) / m6) * 100 : 0;
  document.getElementById('pv-despesa-sub').textContent = `${nOut} lançamentos · ${dv >= 0 ? '+' : ''}${dv.toFixed(0)}% vs média 6m`;
  document.getElementById('pv-invest').textContent = fmt(inv);
  document.getElementById('pv-comprom').textContent = fmt(fut30Total);
  document.getElementById('pv-comprom-sub').textContent = fut30.length + ' pagamentos contratados';

  // Composição das saídas
  compChart.data.datasets[0].data = [desp, inv, doa];
  compChart.update();
  document.getElementById('composition-hint').textContent = 'saídas · ' + w.label;
  const compItems = [
    { label: 'Despesa', value: desp, color: '#c0392b' },
    { label: 'Investimento', value: inv, color: '#1e40af' },
    { label: 'Doação', value: doa, color: '#b45309' }
  ];
  const totalOut = sum(compItems.map(c => c.value)) || 1;
  document.getElementById('composition-legend').innerHTML = compItems.map(c => `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <span style="display:flex;align-items:center;gap:8px;"><span class="dot" style="background:${c.color}"></span>${c.label}</span>
      <span><strong>${fmt(c.value)}</strong> <span style="color:var(--muted)">(${Math.round(c.value/totalOut*100)}%)</span></span>
    </div>`).join('');
}

/* Donut de composição (criado uma vez, atualizado pelo filtro) */
const compChart = reg(new Chart(document.getElementById('composition'), {
  type: 'doughnut',
  data: { labels: ['Despesa','Investimento','Doação'], datasets: [{ data: [0,0,0],
    backgroundColor: ['#c0392b','#1e40af','#b45309'], borderWidth: 2, borderColor: chartTheme().surface, _surfaceBorder: true }] },
  options: { responsive: true, maintainAspectRatio: false, cutout: '68%',
    plugins: { legend: { display: false }, tooltip: { backgroundColor: chartTheme().tooltip, padding: 10, cornerRadius: 8,
      callbacks: { label: c => ' ' + fmt(c.parsed) } } } }
}));

/* ===========================================================
   PANORAMA — Patrimônio líquido (12 meses)
=========================================================== */
const PROPERTY_VALUE = 380000;   // Apartamento Trindade (gera o aluguel recebido)
const FA_START = 30000;          // ativos financeiros no início da série (jun/25)
const AMORT_TOTAL = sum(D.debts.map(d => d.amortization_monthly));
const debtToday = sum(D.debts.map(d => d.current_balance));
const nwData = [];
{
  let fa = FA_START;
  for (let i = 0; i <= TODAY_IDX; i++) {
    fa += savingsM[i] - amortM[i];
    const debt = debtToday + (TODAY_IDX - i) * AMORT_TOTAL;
    nwData.push(Math.round(fa + PROPERTY_VALUE - debt));
  }
}
{
  const ctx = document.getElementById('networth').getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 280);
  grad.addColorStop(0, 'rgba(31,122,90,.16)'); grad.addColorStop(1, 'rgba(31,122,90,0)');
  const th = chartTheme();
  reg(new Chart(ctx, {
    type: 'line',
    data: { labels: M.slice(0, TODAY_IDX + 1).map(m => m.short), datasets: [{
      label: 'Patrimônio líquido', data: nwData, borderColor: '#1f7a5a', backgroundColor: grad,
      fill: true, tension: .3, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2.5 }] },
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { backgroundColor: th.tooltip, padding: 10, cornerRadius: 8,
        callbacks: { label: c => ' ' + fmt(c.parsed.y) } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: th.tick, font: { size: 10 } }, border: { color: th.axis } },
        y: { grid: { color: th.grid }, ticks: { color: th.tick, font: { size: 10 }, callback: v => 'R$ ' + (v/1000).toFixed(0) + 'k' }, border: { display: false } }
      } }
  }));
}

/* ===========================================================
   PANORAMA — Runway (reserva de emergência)
=========================================================== */
{
  let reserva = D.accounts.find(a => a.id === 'acc_reserva').initial_balance;
  D.transactions.forEach(t => {
    if (t.date > TODAY) return;
    if (t.account === 'acc_reserva' && t.group === 'Investimento') reserva += -t.amount;
    if (t.type === 'Resgate de Reserva') reserva -= t.amount;
  });
  const cut6 = ymStr(Math.max(0, TODAY_IDX - 5)) + '-01';
  const txs6 = D.transactions.filter(t => t.date >= cut6 && t.date <= TODAY);
  const cv = custoVidaMensal(txs6, 6);
  const meses = cv > 0 ? reserva / cv : 0;
  const cls = meses < 3 ? 'neg' : meses < 6 ? 'warn' : 'ok';
  document.getElementById('runway-months').innerHTML = meses.toFixed(1) + ' <small>meses de custo de vida</small>';
  const rf = document.getElementById('runway-fill');
  rf.style.width = clamp(meses / 12 * 100, 2, 100) + '%';
  rf.className = 'runway-fill ' + cls;
  document.getElementById('runway-sub').innerHTML =
    `Reserva de <strong>${fmt(reserva)}</strong> (CDB Inter) ÷ custo de vida de <strong>${fmt(cv)}/mês</strong>. Meta recomendada: 6 meses.`;
}

/* ===========================================================
   PANORAMA — Insights automáticos
=========================================================== */
function macroMonthTotal(macro, i) {
  const ym = ymStr(i);
  return D.transactions.filter(t => t.group === 'Despesa' && t.macro === macro && t.date.startsWith(ym))
    .reduce((s,t) => s + (-t.amount), 0);
}
{
  const cards = [];
  // 1. Assinaturas vs média 3m
  const assinCur = macroMonthTotal('Assinaturas Digitais', TODAY_IDX);
  const assinAvg = mean([1,2,3].map(k => macroMonthTotal('Assinaturas Digitais', TODAY_IDX - k)));
  const assinPct = assinAvg > 0 ? ((assinCur - assinAvg) / assinAvg) * 100 : 0;
  const assinTxt = Math.abs(assinPct) < 1 ? 'estável vs média dos 3 meses anteriores'
    : `${assinPct >= 0 ? '+' : ''}${assinPct.toFixed(0)}% vs média dos 3 meses anteriores`;
  cards.push({ dir: assinPct > 3 ? 'up' : 'down',
    html: `Assinaturas digitais: <strong>${fmtCents(assinCur)}</strong> em maio — ${assinTxt}.` });
  // 2. Projeção de poupança até dez/26
  const save6 = mean(savingsM.slice(TODAY_IDX - 5, TODAY_IDX + 1));
  cards.push({ dir: 'info',
    html: `Mantendo o ritmo atual, você poupa mais <strong>${fmt(save6 * 7)}</strong> até dez/2026 (${fmt(save6)}/mês).` });
  // 3. Macro que mais variou vs média 6m
  let top = null;
  Object.keys({ 'Despesas Domésticas':1,'Estilo de Vida':1,'Transporte':1,'Seguros':1,'Assinaturas Digitais':1,'Juros e Encargos':1 }).forEach(mc => {
    const cur = macroMonthTotal(mc, TODAY_IDX);
    const avg = mean([1,2,3,4,5,6].map(k => macroMonthTotal(mc, TODAY_IDX - k)));
    if (avg > 150 && cur > 150) {
      const pct = ((cur - avg) / avg) * 100;
      if (!top || Math.abs(pct) > Math.abs(top.pct)) top = { mc, pct, cur };
    }
  });
  if (top) cards.push({ dir: top.pct >= 0 ? 'up' : 'down',
    html: `<strong>${top.mc}</strong> ${top.pct >= 0 ? 'subiu' : 'caiu'} ${Math.abs(top.pct).toFixed(0)}% vs média 6m — ${fmt(top.cur)} no mês.` });
  document.getElementById('insights-row').innerHTML = cards.map(c => `
    <div class="insight">
      <div class="ins-ic ${c.dir}">${c.dir === 'up' ? IC.up : c.dir === 'down' ? IC.down : IC.bulb}</div>
      <div class="ins-body">${c.html}</div>
    </div>`).join('');
}

/* ===========================================================
   PANORAMA — Fluxo de caixa diário (maio/2026)
=========================================================== */
{
  const ymNow = ymStr(TODAY_IDX);
  const nDays = 31;
  const incomes = new Array(nDays).fill(0), expenses = new Array(nDays).fill(0), comps = new Array(nDays).fill(0), net = new Array(nDays).fill(0);
  D.transactions.filter(t => t.date.startsWith(ymNow)).forEach(t => {
    const d = parseInt(t.date.slice(8,10), 10) - 1;
    if (t.group === 'Receita') incomes[d] += t.amount;
    else if (t.group === 'Despesa') expenses[d] += -t.amount;
    else if (t.group === 'Compensação') comps[d] += t.amount;
    net[d] += t.amount;
  });
  let acc = 0;
  const accSeries = net.map(v => { acc += v; return Math.round(acc); });
  const labels = Array.from({length: nDays}, (_, i) => String(i+1).padStart(2,'0') + '/05');
  const ctx = document.getElementById('cashflow').getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 280);
  grad.addColorStop(0, 'rgba(31,122,90,.12)'); grad.addColorStop(1, 'rgba(31,122,90,0)');
  const th = chartTheme();
  reg(new Chart(ctx, {
    data: { labels, datasets: [
      { type: 'bar', label: 'Receita', data: incomes, backgroundColor: 'rgba(31,122,90,.55)', borderRadius: 3, yAxisID: 'y2', stack: 'flow', barThickness: 6 },
      { type: 'bar', label: 'Despesa', data: expenses.map(v => -v), backgroundColor: 'rgba(192,57,43,.55)', borderRadius: 3, yAxisID: 'y2', stack: 'flow', barThickness: 6 },
      { type: 'bar', label: 'Compensação', data: comps, backgroundColor: 'rgba(126,34,206,.55)', borderRadius: 3, yAxisID: 'y2', stack: 'flow', barThickness: 6 },
      { type: 'line', label: 'Líquido acumulado', data: accSeries, borderColor: '#1f7a5a', backgroundColor: grad, tension: .35, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2, fill: true, yAxisID: 'y' }
    ] },
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { backgroundColor: th.tooltip, padding: 10, cornerRadius: 8 } },
      scales: {
        x: { grid: { display: false }, ticks: { color: th.tick, font: { size: 10 }, maxTicksLimit: 8 }, border: { color: th.axis } },
        y: { position: 'left', grid: { color: th.grid }, ticks: { color: th.tick, font: { size: 10 }, callback: v => 'R$ ' + (v/1000).toFixed(0) + 'k' }, border: { display: false } },
        y2: { position: 'right', grid: { display: false }, ticks: { display: false }, border: { display: false } }
      } }
  }));
}

/* ===========================================================
   PANORAMA — Últimas transações + Despesas futuras
=========================================================== */
{
  const GROUP_META = {
    'Receita': { cls: 'in', tag: 'receita', sign: '+' },
    'Despesa': { cls: 'out', tag: 'despesa', sign: '' },
    'Investimento': { cls: 'inv', tag: 'investimento', sign: '' },
    'Compensação': { cls: 'comp', tag: 'compensação', sign: '+' },
    'Doação': { cls: 'doa', tag: 'doação', sign: '' }
  };
  const PAY_LABEL = { credit_card: 'Cartão crédito', debit: 'Débito automático', pix: 'Pix', transfer: 'Transferência', corretora: 'Corretora' };
  const last = D.transactions.filter(t => t.date <= TODAY)
    .sort((a,b) => b.date.localeCompare(a.date) || Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 6);
  const txList = document.getElementById('tx-list');
  txList.innerHTML = last.length ? '' : EMPTY('Nenhuma transação no período.');
  last.forEach(t => {
    const g = GROUP_META[t.group] || GROUP_META['Despesa'];
    const el = document.createElement('div'); el.className = 'tx-row';
    const dt = t.date === TODAY ? 'Hoje' : t.date.slice(8,10) + '/' + t.date.slice(5,7);
    el.innerHTML = `
      <div class="tx-icon ${g.cls}">${IC[g.cls]}</div>
      <div>
        <div class="tx-name">${t.description}</div>
        <div class="tx-meta"><span>${dt}</span> • <span>${PAY_LABEL[t.payment_method] || t.payment_method}</span> <span class="tx-tag ${g.cls}">${g.tag}</span></div>
      </div>
      <div class="tx-amount ${t.amount > 0 ? 'in' : ''}">${t.amount > 0 ? '+' : ''}${fmtCents(t.amount)}</div>`;
    txList.appendChild(el);
  });

  // Timeline: próximos 3 meses de despesa contratada, agregada por tipo
  const tlEl = document.getElementById('timeline');
  let total90 = 0;
  const monthsHtml = [1,2,3].map(k => {
    const i = TODAY_IDX + k;
    const ym = ymStr(i);
    const txs = D.transactions.filter(t => t.group === 'Despesa' && t.date.startsWith(ym));
    const total = txs.reduce((s,t) => s + (-t.amount), 0);
    total90 += total;
    const byType = {};
    const hasParc = {};
    txs.forEach(t => { byType[t.type] = (byType[t.type] || 0) + (-t.amount); if (t.installments) hasParc[t.type] = true; });
    const entries = Object.entries(byType).sort((a,b) => b[1] - a[1]);
    const top = entries.slice(0, 4);
    const restVal = sum(entries.slice(4).map(e => e[1]));
    const items = top.map(([ty, v]) => ({ name: ty, tag: hasParc[ty] ? 'parcela' : (RECORR_TYPES.includes(ty) ? 'recorrente' : 'fixo'), amt: v }));
    if (restVal > 0) items.push({ name: `Outros (${entries.length - 4})`, tag: 'variado', amt: restVal });
    const mName = ['','Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'][M[i].m] + ' ' + M[i].y;
    return `<div class="timeline-month">
      <div class="tm-head"><span class="tm-name">${mName}</span><span class="tm-total">${fmt(total)}</span></div>
      <div class="tm-items">${items.map(it => `<div class="tm-item">
        <span class="name">${it.name}<span class="pill">${it.tag}</span></span>
        <span class="amt">${fmt(it.amt)}</span></div>`).join('')}</div>
    </div>`;
  }).join('');
  tlEl.innerHTML = monthsHtml;
  document.getElementById('future-alert').innerHTML =
    `<strong>${fmt(total90)}</strong> já comprometidos pros próximos 3 meses — parcelas, financiamentos e assinaturas.`;
}

/* ===========================================================
   GASTOS — intocado conceitualmente; só ganhou o filtro global,
   correção de acentos nos KPIs e cores theme-aware.
=========================================================== */
const macroColors = {
  'Despesas Domésticas':  '#1f7a5a',
  'Estilo de Vida':        '#b45309',
  'Transporte':            '#1e40af',
  'Seguros':               '#7e22ce',
  'Assinaturas Digitais':  '#0891b2',
  'Juros e Encargos':      '#c0392b'
};
const expenseMacros = Object.keys(macroColors);
function aggExpensesByMonthMacro() {
  const out = {}; expenseMacros.forEach(m => { out[m] = new Array(M.length).fill(0); });
  D.transactions.forEach(t => {
    if (t.group !== 'Despesa') return;
    const idx = monthIdx(t.date);
    if (idx < 0) return;
    if (!out[t.macro]) out[t.macro] = new Array(M.length).fill(0);
    out[t.macro][idx] += -t.amount;
  });
  return out;
}
function buildTreeFromTxs(txs) {
  const tree = {};
  txs.forEach(t => {
    if (t.group !== 'Despesa') return;
    const m = (tree[t.macro] = tree[t.macro] || { total:0, children:{} });
    m.total += -t.amount;
    const c = (m.children[t.category] = m.children[t.category] || { total:0, children:{} });
    c.total += -t.amount;
    const ty = (c.children[t.type] = c.children[t.type] || { total:0, children:{} });
    ty.total += -t.amount;
    const e = (ty.children[t.merchant] = ty.children[t.merchant] || { total:0, txs:[] });
    e.total += -t.amount;
    e.txs.push({ date: t.date.slice(8,10)+'/'+t.date.slice(5,7), value: -t.amount, description: t.description });
  });
  return tree;
}
const expenseTree = buildTreeFromTxs(
  D.transactions.filter(t => t.date >= '2026-05-01' && t.date < '2026-06-01')
);

const macros = expenseMacros;
const monthLabels = M.map(mm => mm.short);
const monthlyData = aggExpensesByMonthMacro();

let selectedMonthIdx = null;
let drillPath = [];

const todayLinePlugin = {
  id: 'todayLine',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea, scales } = chart;
    const th = chartTheme();
    const pos = TODAY_IDX - visibleStart();
    if (pos < 0 || pos >= chart.data.labels.length) return;
    const x = scales.x.getPixelForValue(pos);
    ctx.save();
    ctx.strokeStyle = th.text;
    ctx.globalAlpha = .55;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = th.text;
    ctx.font = '600 10px -apple-system, "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('hoje', x, chartArea.top + 12);
    ctx.restore();
  }
};

const chartToggles = {
  forecastRecor: true,
  forecastMetas: false,
  lineReceita: false,
  horizonteMeses: 12
};

function visibleStart() {
  return Math.max(0, TODAY_IDX - filterState.windowMonths);
}
function visibleEnd() {
  return Math.min(monthLabels.length, TODAY_IDX + 1 + chartToggles.horizonteMeses);
}
function visibleLabels() {
  return monthLabels.slice(visibleStart(), visibleEnd());
}

const receitaPorMes = recM;

function rebuildDatasets() {
  const ds = [];
  const start = visibleStart();
  const end = visibleEnd();
  const todayInWindow = TODAY_IDX - start;

  macros.forEach(m => {
    const series = monthlyData[m].slice(start, end);
    const data = series.map((v, i) => {
      if (i <= todayInWindow) return v;
      return chartToggles.forecastRecor ? v : 0;
    });
    ds.push({
      type: 'bar', label: m, data,
      backgroundColor: series.map((_, i) => i > todayInWindow ? macroColors[m] + 'cc' : macroColors[m]),
      borderColor: series.map((_, i) => i > todayInWindow ? macroColors[m] : 'transparent'),
      borderWidth: series.map((_, i) => i > todayInWindow ? 1 : 0),
      borderSkipped: false,
      stack: 'gastos'
    });
  });

  if (chartToggles.forecastMetas) {
    const len = end - start;
    macros.forEach(m => {
      const last6 = monthlyData[m].slice(Math.max(0, TODAY_IDX - 5), TODAY_IDX + 1);
      const avg6m = sum(last6) / Math.max(1, last6.length);
      const data = new Array(len).fill(0);
      for (let i = todayInWindow + 1; i < len; i++) data[i] = avg6m;
      ds.push({
        type: 'bar', label: m + ' (previsão)', data,
        backgroundColor: macroColors[m] + '40',
        borderColor: macroColors[m] + '88',
        borderWidth: 1, borderDash: [4, 3], borderSkipped: false,
        stack: 'previsao'
      });
    });
  }

  if (chartToggles.lineReceita) {
    const last6 = receitaPorMes.slice(Math.max(0, TODAY_IDX - 5), TODAY_IDX + 1);
    const mediaReceita = sum(last6) / Math.max(1, last6.length);
    const len = end - start;
    ds.push({
      type: 'line', label: 'Receita média mensal (' + fmt(mediaReceita) + ')',
      data: new Array(len).fill(mediaReceita),
      borderColor: '#1e40af', borderWidth: 2, borderDash: [6, 4],
      pointRadius: 0, pointHoverRadius: 0, fill: false, tension: 0,
      stack: 'line-receita'
    });
  }

  return ds;
}

const gastosMain = reg(new Chart(document.getElementById('gastos-main'), {
  type: 'bar',
  data: { labels: visibleLabels(), datasets: rebuildDatasets() },
  options: {
    responsive: true, maintainAspectRatio: false,
    onClick: (evt, elements) => {
      if (elements.length) {
        const idx = elements[0].index;
        selectedMonthIdx = (selectedMonthIdx === idx) ? null : idx;
        renderHbar();
      }
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: chartTheme().tooltip, padding: 10, cornerRadius: 8,
        callbacks: {
          title: ctx => {
            const abs = visibleStart() + ctx[0].dataIndex;
            return monthLabels[abs] + (abs > TODAY_IDX ? ' (futuro contratado)' : '');
          },
          label: c => ' ' + c.dataset.label + ': ' + fmt(c.parsed.y)
        }
      }
    },
    scales: {
      x: { stacked: true, grid: { display: false }, ticks: { color: chartTheme().tick, font: { size: 10 } }, border: { color: chartTheme().axis } },
      y: { stacked: true, grid: { color: chartTheme().grid }, ticks: { color: chartTheme().tick, font: { size: 10 }, callback: v => 'R$ ' + (v/1000).toFixed(0) + 'k' }, border: { display: false } }
    }
  },
  plugins: [todayLinePlugin]
}));

const legendEl = document.getElementById('gastos-main-legend');
const legendState = Object.fromEntries(macros.map(m => [m, true]));
function renderLegend() {
  legendEl.innerHTML = macros.map(m => `
    <div class="li ${legendState[m] ? '' : 'muted'}" data-macro="${m}">
      <span class="sw" style="background:${macroColors[m]}"></span>${m}
    </div>`).join('');
  legendEl.querySelectorAll('.li').forEach(el => {
    el.addEventListener('click', () => {
      const m = el.dataset.macro;
      legendState[m] = !legendState[m];
      const idx = macros.indexOf(m);
      gastosMain.setDatasetVisibility(idx, legendState[m]);
      gastosMain.update();
      renderLegend();
      renderHbar();
    });
  });
}
renderLegend();

function refreshMainChart() {
  gastosMain.data.labels = visibleLabels();
  gastosMain.data.datasets = rebuildDatasets();
  macros.forEach((m, i) => {
    if (!legendState[m]) gastosMain.setDatasetVisibility(i, false);
  });
  gastosMain.update();
}

document.querySelectorAll('.toggle-btn').forEach(btn => {
  if (btn.dataset.toggle === 'forecast-recor' && chartToggles.forecastRecor) btn.classList.add('active');
  btn.addEventListener('click', () => {
    btn.classList.toggle('active');
    const isOn = btn.classList.contains('active');
    if (btn.dataset.toggle === 'forecast-recor') chartToggles.forecastRecor = isOn;
    if (btn.dataset.toggle === 'forecast-metas') chartToggles.forecastMetas = isOn;
    if (btn.dataset.toggle === 'line-receita')   chartToggles.lineReceita   = isOn;
    refreshMainChart();
  });
});

document.querySelectorAll('.horizon-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.horizon-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    chartToggles.horizonteMeses = parseInt(btn.dataset.horizon, 10);
    refreshMainChart();
  });
});

/* ====== Horizontal bar list (sincronizada) ====== */
const hbarEl = document.getElementById('gastos-hbar');
const hbarBreadcrumb = document.getElementById('hbar-breadcrumb');

const expenseTreeMedia6m = (function() {
  const startIdx = Math.max(0, TODAY_IDX - 6);
  const cut = ymStr(startIdx) + '-01';
  const past = D.transactions.filter(t => t.group === 'Despesa' && t.date >= cut && t.date < '2026-05-01');
  const tree = buildTreeFromTxs(past);
  function div6(node) {
    if (typeof node.total === 'number') node.total /= 6;
    if (node.children) for (const k in node.children) div6(node.children[k]);
  }
  for (const k in tree) div6(tree[k]);
  return tree;
})();

function getHbarData() {
  let nodeAtual = { children: expenseTree };
  let nodeMedia = { children: expenseTreeMedia6m };
  for (const k of drillPath) {
    nodeAtual = (nodeAtual.children && nodeAtual.children[k]) || { children: {} };
    nodeMedia = (nodeMedia.children && nodeMedia.children[k]) || { children: {} };
  }
  const childA = nodeAtual.children || {};
  const childM = nodeMedia.children || {};
  const keys = new Set([...Object.keys(childA), ...Object.keys(childM)]);
  const corMacro = drillPath.length === 0 ? null : (macroColors[drillPath[0]] || '#1f7a5a');
  return Array.from(keys).map(k => ({
    name: k,
    atual: (childA[k] && childA[k].total) || 0,
    media: (childM[k] && childM[k].total) || 0,
    color: drillPath.length === 0 ? (macroColors[k] || '#1f7a5a') : corMacro,
    hasChildren: !!(childA[k] && childA[k].children) || !!(childM[k] && childM[k].children)
  })).filter(d => d.atual > 0 || d.media > 0).sort((a,b) => b.media - a.media || b.atual - a.atual);
}

function renderHbarBreadcrumb() {
  hbarBreadcrumb.innerHTML = '';
  const root = document.createElement('span');
  root.className = 'crumb' + (drillPath.length === 0 ? ' current' : '');
  root.textContent = selectedMonthIdx !== null ? `Despesa · ${monthLabels[visibleStart() + selectedMonthIdx]}` : 'Despesa · 6 meses passados';
  root.addEventListener('click', () => { drillPath = []; renderHbar(); });
  hbarBreadcrumb.appendChild(root);
  drillPath.forEach((k, i) => {
    const sep = document.createElement('span'); sep.className = 'sep'; sep.textContent = '›';
    hbarBreadcrumb.appendChild(sep);
    const c = document.createElement('span');
    c.className = 'crumb' + (i === drillPath.length-1 ? ' current' : '');
    c.textContent = k;
    c.addEventListener('click', () => { drillPath = drillPath.slice(0, i+1); renderHbar(); });
    hbarBreadcrumb.appendChild(c);
  });
}

function renderHbar() {
  renderHbarBreadcrumb();
  const data = getHbarData();
  if (!data.length) { hbarEl.innerHTML = EMPTY('Sem despesas nesse nível.'); return; }
  const maxRef = Math.max(...data.map(d => Math.max(d.media, d.atual)), 1);
  hbarEl.innerHTML = data.map(d => {
    const barEnd = Math.max(d.atual, d.media);
    const trackPct = barEnd > 0 ? Math.max(8, (barEnd / maxRef) * 100) : 8;
    const fillPct  = barEnd > 0 ? (d.atual / barEnd) * 100 : 0;
    const markPct  = barEnd > 0 ? (d.media / barEnd) * 100 : 0;
    const isOver = d.atual > d.media;
    const cls = isOver ? 'over' : 'ok';
    const isLeaf = !d.hasChildren;
    let deltaPct = '';
    if (d.media > 0) {
      const v = ((d.atual - d.media) / d.media) * 100;
      const sign = v >= 0 ? '+' : '';
      const cls2 = v >= 0 ? 'up' : 'down';
      deltaPct = `<span class="delta-pill ${cls2}">${sign}${v.toFixed(0)}%</span>`;
    }
    return `<div class="hbar-row ${isLeaf ? 'leaf' : ''}" data-key="${d.name}">
      <div class="hbar-label"><span class="dot" style="background:${d.color}"></span>${d.name}</div>
      <div class="hbar-thermo-wrap">
        <div class="hbar-thermo" style="width:${trackPct}%">
          <div class="fill ${cls}" style="width:${fillPct}%"></div>
          ${d.media > 0 ? `<div class="mark" style="left:calc(${markPct}% - 1px)"></div>` : ''}
        </div>
      </div>
      <div class="hbar-amount"><span>${fmtCents(d.atual)}</span><span class="media">méd ${fmtCents(d.media)}</span>${deltaPct}</div>
    </div>`;
  }).join('');
  hbarEl.querySelectorAll('.hbar-row:not(.leaf)').forEach(row => {
    row.addEventListener('click', () => {
      drillPath.push(row.dataset.key);
      renderHbar();
      renderPie();
    });
  });
}
renderHbar();

/* ====== Pizza sincronizada ====== */
const pieEl = document.getElementById('gastos-pie');
const pieLegEl = document.getElementById('gastos-pie-legend');
let gastosPie;
const totalDespesaMes = D.transactions.filter(t => t.group === 'Despesa' && t.date >= '2026-05-01' && t.date < '2026-06-01').reduce((s,t) => s + (-t.amount), 0);
const PIE_PALETTE = ['#1f7a5a','#b45309','#1e40af','#7e22ce','#0891b2','#c0392b','#d97706','#15803d','#be185d','#4338ca','#0d9488','#9a3412','#0369a1','#6d28d9','#0e7490'];

function renderPie() {
  const data = getHbarData();
  const items = data.filter(d => d.atual > 0);
  const labels = items.map(d => d.name);
  const values = items.map(d => d.atual);
  const colors = items.map((d, i) => drillPath.length === 0 ? d.color : PIE_PALETTE[i % PIE_PALETTE.length]);
  const totalSubgrupo = sum(values) || 1;
  const th = chartTheme();

  if (gastosPie) { const gi = CHARTS.indexOf(gastosPie); if (gi >= 0) CHARTS.splice(gi, 1); gastosPie.destroy(); }
  gastosPie = reg(new Chart(pieEl, {
    type: 'doughnut',
    data: { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: th.surface, _surfaceBorder: true }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '62%',
      onClick: (evt, els) => {
        if (els.length) {
          const item = items[els[0].index];
          if (item && item.hasChildren) {
            drillPath.push(item.name);
            renderHbar(); renderPie();
          }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: { backgroundColor: th.tooltip, padding: 10, cornerRadius: 8,
          callbacks: { label: c => {
            const pctTotal = (c.parsed / totalDespesaMes * 100).toFixed(1);
            const pctSub   = (c.parsed / totalSubgrupo * 100).toFixed(1);
            return ' ' + c.label + ': ' + fmtCents(c.parsed) + ' · ' + pctTotal + '% total · ' + pctSub + '% subgrupo';
          } }
        }
      }
    }
  }));

  pieLegEl.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 56px 56px;gap:6px;font-size:9px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;padding:0 4px 6px;border-bottom:1px solid var(--border);font-weight:600;">
      <span></span><span style="text-align:right">% total</span><span style="text-align:right">% grupo</span>
    </div>
    ${items.map((d, i) => {
      const pctTotal = (d.atual / totalDespesaMes * 100).toFixed(1);
      const pctSub   = (d.atual / totalSubgrupo   * 100).toFixed(1);
      return `<div style="display:grid;grid-template-columns:1fr 56px 56px;gap:6px;font-size:11px;padding:5px 4px;align-items:center;">
        <span style="display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><span style="width:8px;height:8px;border-radius:2px;background:${colors[i]};display:inline-block;flex-shrink:0"></span>${d.name}</span>
        <span style="text-align:right;font-weight:600;">${pctTotal}%</span>
        <span style="text-align:right;color:var(--muted);">${pctSub}%</span>
      </div>`;
    }).join('')}`;
}
renderPie();

/* ====== Metas ====== */
function spentForGoal(g) {
  const txsMes = D.transactions.filter(t => t.group === 'Despesa' && t.date >= '2026-05-01' && t.date < '2026-06-01');
  let match;
  if (g.level === 'Empresa') match = t => t.merchant === g.name;
  else if (g.level === 'Tipo') match = t => t.type === g.name;
  else if (g.level === 'Categoria') match = t => t.category === g.name;
  else if (g.level === 'Macro') match = t => t.macro === g.name;
  else match = () => false;
  return txsMes.filter(match).reduce((s,t) => s + (-t.amount), 0);
}
const goals = D.goals.map(g => ({ name: g.name, level: g.level, limit: g.limit, spent: spentForGoal(g) }));
const goalsList = document.getElementById('goals-list');
function renderGoals() {
  goalsList.innerHTML = goals.map((g, i) => {
    const pct = (g.spent / g.limit) * 100;
    const tone = pct > 100 ? 'over' : pct > 85 ? 'warn' : 'ok';
    return '<div class="goal-row">' +
      '<div class="goal-name">' + g.name + ' <span class="pill">' + g.level + '</span></div>' +
      '<div class="goal-track"><div class="goal-fill ' + tone + '" style="width:' + Math.min(100,pct) + '%"></div></div>' +
      '<div class="goal-amount"><strong>' + fmtCents(g.spent) + '</strong> <span style="color:var(--muted)">/ ' + fmtCents(g.limit) + '</span></div>' +
      '<div class="goal-pct ' + tone + '">' + Math.round(pct) + '%</div>' +
      '<div class="goal-del" data-i="' + i + '" title="Remover">x</div>' +
    '</div>';
  }).join('');
  goalsList.querySelectorAll('.goal-del').forEach(el => {
    el.addEventListener('click', () => { goals.splice(parseInt(el.dataset.i), 1); renderGoals(); });
  });
}
renderGoals();

/* ====== KPIs Gastos ====== */
function recalcKPIs(){
  let txWindow, windowLabel, nMeses;
  const W = filterState.windowMonths;
  if (filterState.active === 'month') {
    txWindow = D.transactions.filter(t => t.date >= '2026-05-01' && t.date < '2026-06-01');
    windowLabel = 'maio/26'; nMeses = 1;
  } else {
    const startIdx = Math.max(0, TODAY_IDX - W);
    const cutStr = ymStr(startIdx) + '-01';
    txWindow = D.transactions.filter(t => t.date >= cutStr && t.date < '2026-06-01');
    nMeses = W + 1;
    windowLabel = nMeses + ' meses';
  }
  const desp = txWindow.filter(t => t.group === 'Despesa').reduce((s,t) => s + (-t.amount), 0);
  const rec  = txWindow.filter(t => t.group === 'Receita').reduce((s,t) => s + t.amount, 0);
  const obrig = txWindow.filter(t => t.group === 'Despesa' && OBRIG_CATEGS.includes(t.category)).reduce((s,t) => s + (-t.amount), 0);
  const recorrente = txWindow.filter(t => t.group === 'Despesa' && (RECORR_TYPES.includes(t.type) || RECORR_CATEGS.includes(t.category))).reduce((s,t) => s + (-t.amount), 0);
  const custoVidaMes = custoVidaMensal(txWindow, nMeses);
  const past = [];
  for (let i = Math.max(0, TODAY_IDX - 6); i < TODAY_IDX; i++) past.push(despM[i]);
  const media6 = mean(past);
  const despMensalJanela = nMeses > 0 ? desp / nMeses : 0;
  const variacao = media6 > 0 ? ((despMensalJanela - media6) / media6) * 100 : 0;
  const byMacro = {};
  txWindow.filter(t => t.group === 'Despesa').forEach(t => { byMacro[t.macro] = (byMacro[t.macro] || 0) + (-t.amount); });
  const top3 = Object.values(byMacro).sort((a,b) => b-a).slice(0,3).reduce((s,v) => s+v, 0);
  const concentr = desp > 0 ? (top3 / desp) * 100 : 0;
  document.getElementById('kpi-comprom').textContent  = rec > 0 ? (desp/rec*100).toFixed(1) + '%' : '—';
  document.getElementById('kpi-obrig').textContent    = desp > 0 ? Math.round(obrig/desp*100) + '%' : '—';
  document.getElementById('kpi-recorr').textContent   = desp > 0 ? Math.round(recorrente/desp*100) + '%' : '—';
  document.getElementById('kpi-custovida').textContent = fmt(custoVidaMes) + '/mês';
  document.getElementById('kpi-variacao').textContent = (variacao >= 0 ? '+' : '') + variacao.toFixed(1) + '%';
  document.getElementById('kpi-variacao-sub').textContent = (variacao >= 0 ? 'acima' : 'abaixo') + ' da média mensal de 6m — janela: ' + windowLabel;
  document.getElementById('kpi-conc').textContent     = Math.round(concentr) + '%';
  document.getElementById('kpi-conc-sub').textContent = 'top 3 macros — janela: ' + windowLabel;
}

/* ===========================================================
   RECEITA — hero (crescimento real vs IPCA) + KPIs + gráficos
=========================================================== */
const REC_MACRO_COLORS = {
  'Receitas do Trabalho': '#1f7a5a',
  'Receitas com Investimentos': '#1e40af',
  'Receitas com Imóveis': '#7e22ce',
  'Outras Receitas': '#b45309'
};
const recMacros = Object.keys(REC_MACRO_COLORS);
const recByMacroM = {};
recMacros.forEach(m => recByMacroM[m] = new Array(M.length).fill(0));
D.transactions.forEach(t => {
  if (t.group !== 'Receita') return;
  const i = monthIdx(t.date); if (i < 0) return;
  if (recByMacroM[t.macro]) recByMacroM[t.macro][i] += t.amount;
});
const REC_RECORR_TYPES = ['Salário','Aluguéis Recebidos','Dividendos de Ações','Rendimentos de FIIs'];

/* Hero: últimos 6m vs 6m anteriores, deflacionado */
{
  const last6 = sum(recM.slice(TODAY_IDX - 5, TODAY_IDX + 1));
  const prev6 = sum(recM.slice(0, TODAY_IDX - 5));
  const nom = prev6 > 0 ? last6 / prev6 - 1 : 0;
  const infl6 = IPCA_M.slice(6, 12).reduce((p,v) => p * (1 + v/100), 1) - 1;
  const realG = (1 + nom) / (1 + infl6) - 1;
  const hv = document.getElementById('rev-hero-value');
  hv.textContent = (realG >= 0 ? '+' : '') + (realG * 100).toFixed(1) + '%';
  hv.className = 'hero-value ' + (realG >= 0 ? 'ok' : 'neg');
  document.getElementById('rev-hero-sub').textContent =
    `Nominal: ${nom >= 0 ? '+' : ''}${(nom*100).toFixed(1)}% · IPCA no período: ${(infl6*100).toFixed(1)}%`;
  document.getElementById('rev-hero-note').textContent = realG >= 0
    ? 'Sua renda cresceu acima da inflação — ganho real de poder de compra.'
    : 'Sua renda cresceu abaixo da inflação — perda real de poder de compra.';
}

function refreshReceita() {
  const w = windowInfo();
  const recTx = w.txs.filter(t => t.group === 'Receita');
  const rec = recTx.reduce((s,t) => s + t.amount, 0);
  const recMensal = w.n > 0 ? rec / w.n : 0;
  const media12m = mean(recM.slice(0, TODAY_IDX + 1));
  document.getElementById('rv-mes').textContent = fmt(rec);
  document.getElementById('rv-mes-sub').textContent = `${w.label} · média 12m: ${fmt(media12m)}/mês`;

  const passiva = recTx.filter(t => t.macro === 'Receitas com Investimentos' || t.macro === 'Receitas com Imóveis')
    .reduce((s,t) => s + t.amount, 0);
  document.getElementById('rv-passiva').textContent = rec > 0 ? Math.round(passiva / rec * 100) + '%' : '—';

  const passivaMensal = w.n > 0 ? passiva / w.n : 0;
  const cv = custoVidaMensal(w.txs, w.n);
  document.getElementById('rv-indep').textContent = cv > 0 ? Math.round(passivaMensal / cv * 100) + '%' : '—';

  const byType = {};
  recTx.forEach(t => { byType[t.type] = (byType[t.type] || 0) + t.amount; });
  const topType = Object.entries(byType).sort((a,b) => b[1] - a[1])[0];
  document.getElementById('rv-conc').textContent = topType && rec > 0 ? Math.round(topType[1] / rec * 100) + '%' : '—';
  document.getElementById('rv-conc-sub').textContent = topType ? topType[0] : 'maior fonte da renda';

  // Origem detalhada
  const incEl = document.getElementById('income-list');
  document.getElementById('income-list-hint').textContent = w.label;
  const entries = Object.entries(byType).sort((a,b) => b[1] - a[1]);
  if (!entries.length) { incEl.innerHTML = EMPTY('Nenhuma receita no período.'); return; }
  const typeMacro = {};
  recTx.forEach(t => typeMacro[t.type] = t.macro);
  incEl.innerHTML = entries.map(([ty, v]) => {
    const pct = Math.round(v / rec * 100);
    const color = REC_MACRO_COLORS[typeMacro[ty]] || '#1f7a5a';
    return `<div class="drill-item leaf">
      <div class="drill-name"><div class="drill-label">${ty}</div><div class="drill-bar"><span style="width:${pct}%;background:${color}"></span></div></div>
      <div><div class="drill-amount">${fmtCents(v)}</div><div class="drill-pct">${pct}%</div></div>
      <div class="drill-arrow"></div>
    </div>`;
  }).join('');
}

/* Evolução 12m com linha IPCA */
{
  const labels = M.slice(0, TODAY_IDX + 1).map(m => m.short);
  const ipcaLine = [];
  let base = recM[0];
  for (let i = 0; i <= TODAY_IDX; i++) {
    if (i > 0) base *= 1 + IPCA_M[i] / 100;
    ipcaLine.push(Math.round(base));
  }
  const th = chartTheme();
  reg(new Chart(document.getElementById('income-evo'), {
    data: { labels, datasets: [
      ...recMacros.map(m => ({
        type: 'bar', label: m.replace('Receitas ', '').replace('do ','').replace('com ',''),
        data: recByMacroM[m].slice(0, TODAY_IDX + 1),
        backgroundColor: REC_MACRO_COLORS[m], borderRadius: 3, stack: 'r'
      })),
      { type: 'line', label: 'Renda de jun/25 corrigida (IPCA)', data: ipcaLine,
        borderColor: th.text, borderWidth: 2, borderDash: [6,4], pointRadius: 0, tension: 0, fill: false }
    ]},
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { font: { size: 11 }, boxWidth: 10, color: th.tick } },
        tooltip: { backgroundColor: th.tooltip, padding: 10, cornerRadius: 8 } },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { color: th.tick, font: { size: 10 } }, border: { color: th.axis } },
        y: { stacked: true, grid: { color: th.grid }, ticks: { color: th.tick, font: { size: 10 }, callback: v => 'R$ ' + (v/1000).toFixed(0) + 'k' }, border: { display: false } }
      }
    }
  }));
}

/* Recorrente vs pontual + estabilidade */
{
  const recorrSerie = new Array(TODAY_IDX + 1).fill(0);
  const pontSerie = new Array(TODAY_IDX + 1).fill(0);
  D.transactions.forEach(t => {
    if (t.group !== 'Receita') return;
    const i = monthIdx(t.date); if (i < 0 || i > TODAY_IDX) return;
    if (REC_RECORR_TYPES.includes(t.type)) recorrSerie[i] += t.amount;
    else pontSerie[i] += t.amount;
  });
  const th = chartTheme();
  reg(new Chart(document.getElementById('income-stab'), {
    type: 'bar',
    data: { labels: M.slice(0, TODAY_IDX + 1).map(m => m.short), datasets: [
      { label: 'Recorrente', data: recorrSerie, backgroundColor: '#1f7a5a', borderRadius: 3, stack: 's' },
      { label: 'Pontual', data: pontSerie, backgroundColor: '#b45309', borderRadius: 3, stack: 's' }
    ]},
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { font: { size: 11 }, boxWidth: 10, color: th.tick } },
        tooltip: { backgroundColor: th.tooltip, padding: 10, cornerRadius: 8 } },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { color: th.tick, font: { size: 10 } }, border: { color: th.axis } },
        y: { stacked: true, grid: { color: th.grid }, ticks: { color: th.tick, font: { size: 10 }, callback: v => 'R$ ' + (v/1000).toFixed(0) + 'k' }, border: { display: false } }
      }
    }
  }));
  const previsivel = mean(recorrSerie.slice(TODAY_IDX - 5, TODAY_IDX + 1));
  document.getElementById('rv-previsivel').textContent = fmt(previsivel) + '/mês';
  const tot12 = recM.slice(0, TODAY_IDX + 1);
  const m12 = mean(tot12);
  const sd = Math.sqrt(mean(tot12.map(v => (v - m12) ** 2)));
  document.getElementById('rv-volat').textContent = m12 > 0 ? Math.round(sd / m12 * 100) + '%' : '—';
}

/* ===========================================================
   DÍVIDAS — custo ponderado, trajetória, simulador
=========================================================== */
const debts = D.debts;
const debtRate = d => parseFloat(d.interest_rate_aa.replace(',', '.'));
const debtTotal = sum(debts.map(d => d.current_balance));
{
  const custoPond = sum(debts.map(d => d.current_balance * debtRate(d))) / debtTotal;
  document.getElementById('dv-custo').textContent = custoPond.toFixed(1).replace('.', ',') + '%';
  document.getElementById('dv-hero-sub').textContent =
    `a.a. ponderado · CDI hoje: ${CDI_AA.toFixed(2).replace('.', ',')}% a.a.`;
  const inter = debts.find(d => debtRate(d) > CDI_AA);
  document.getElementById('dv-hero-note').textContent = inter
    ? `Na média sua dívida custa menos que o CDI — mas o ${inter.name} (${inter.interest_rate_aa}) vale amortizar.`
    : 'Sua dívida custa menos que o CDI: investir tende a superar a amortização.';

  const parcelaTotal = sum(debts.map(d => d.monthly_installment));
  const jurosTotal = sum(debts.map(d => d.interest_monthly));
  const rendaMedia = mean(recM.slice(0, TODAY_IDX + 1));
  document.getElementById('dv-saldo').textContent = fmt(debtTotal);
  document.getElementById('dv-saldo-sub').textContent = `−${fmt(AMORT_TOTAL)}/mês em amortização`;
  document.getElementById('dv-parcela').textContent = fmt(parcelaTotal);
  document.getElementById('dv-parcela-sub').textContent = (parcelaTotal / rendaMedia * 100).toFixed(1) + '% da renda média mensal';
  document.getElementById('dv-juros').textContent = fmt(jurosTotal);
  // Quitação: contrato mais longo
  const addM = (mIdx, n) => {
    const total = M[mIdx].m - 1 + n;
    const y = M[mIdx].y + Math.floor(total / 12);
    const m = (total % 12) + 1;
    return ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][m-1] + '/' + y;
  };
  const longest = debts.reduce((a,b) => a.installments_remaining > b.installments_remaining ? a : b);
  const shortest = debts.reduce((a,b) => a.installments_remaining < b.installments_remaining ? a : b);
  document.getElementById('dv-quit').textContent = addM(TODAY_IDX, longest.installments_remaining);
  document.getElementById('dv-quit-sub').textContent = `${shortest.creditor} quita em ${addM(TODAY_IDX, shortest.installments_remaining)}`;
}

/* Trajetória: saldo devedor + juros restantes contratados */
{
  const horizon = Math.min(24, M.length - 1 - TODAY_IDX);
  const labels = [], saldoSerie = [], jurosSerie = [];
  const state = debts.map(d => ({ bal: d.current_balance, rem: d.installments_remaining, am: d.amortization_monthly, jm: d.interest_monthly }));
  for (let k = 0; k <= horizon; k++) {
    labels.push(M[TODAY_IDX + k].short);
    saldoSerie.push(Math.round(sum(state.map(s => s.bal))));
    jurosSerie.push(Math.round(sum(state.map(s => s.jm * s.rem))));
    state.forEach(s => { if (s.rem > 0) { s.bal = Math.max(0, s.bal - s.am); s.rem--; } });
  }
  const ctx = document.getElementById('debt-chart').getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 280);
  grad.addColorStop(0, 'rgba(192,57,43,.15)'); grad.addColorStop(1, 'rgba(192,57,43,0)');
  const th = chartTheme();
  reg(new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: [
      { label: 'Saldo devedor', data: saldoSerie, borderColor: '#c0392b', backgroundColor: grad,
        fill: true, tension: .3, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2 },
      { label: 'Juros restantes contratados', data: jurosSerie, borderColor: '#b45309', borderDash: [6,4],
        fill: false, tension: .3, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2 }
    ]},
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { font: { size: 11 }, boxWidth: 10, color: th.tick } },
        tooltip: { backgroundColor: th.tooltip, padding: 10, cornerRadius: 8,
        callbacks: { label: c => ' ' + c.dataset.label + ': ' + fmt(c.parsed.y) } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: th.tick, font: { size: 10 } }, border: { color: th.axis } },
        y: { grid: { color: th.grid }, ticks: { color: th.tick, font: { size: 10 }, callback: v => 'R$ ' + (v/1000).toFixed(0) + 'k' }, border: { display: false } }
      }
    }
  }));
}

/* Simulador de amortização */
{
  const range = document.getElementById('sim-range');
  const inter = debts.find(d => debtRate(d) > CDI_AA) || debts[1];
  const imob = debts.find(d => d !== inter);
  function simulate() {
    const amount = parseInt(range.value, 10);
    document.getElementById('sim-valor').textContent = fmt(amount);
    if (amount <= 0) {
      document.getElementById('sim-juros').textContent = '—';
      document.getElementById('sim-meses').textContent = '—';
      document.getElementById('sim-verdict').textContent = 'Arraste o slider pra simular uma antecipação.';
      return;
    }
    let a = amount;
    const toInter = Math.min(a, inter.current_balance); a -= toInter;
    const mInter = Math.min(inter.installments_remaining, toInter / inter.amortization_monthly);
    const jInter = inter.interest_monthly * mInter;
    const toImob = Math.min(a, imob.current_balance);
    const mImob = Math.min(imob.installments_remaining, toImob / imob.amortization_monthly);
    const jImob = imob.interest_monthly * mImob;
    document.getElementById('sim-juros').textContent = fmt(jInter + jImob);
    const parts = [];
    if (mInter > 0) parts.push(Math.round(mInter) + 'm ' + inter.creditor);
    if (mImob > 0) parts.push(Math.round(mImob) + 'm ' + imob.creditor.split(' ')[0]);
    document.getElementById('sim-meses').textContent = parts.join(' · ') || '—';
    let verdict;
    if (toImob > 0 && toInter > 0) {
      verdict = `<strong>Antecipar o ${inter.name} (${inter.interest_rate_aa}) vence o CDI com folga.</strong> Já o imobiliário (${imob.interest_rate_aa}) custa menos que o CDI (${CDI_AA.toFixed(2).replace('.', ',')}%): os ${fmt(toImob)} excedentes rendem mais investidos (~${fmt(toImob * CDI_AA / 100)}/ano) do que economizam em juros.`;
    } else if (toInter > 0) {
      verdict = `<strong>Vale a pena.</strong> O ${inter.name} custa ${inter.interest_rate_aa} — quase o dobro do CDI. Cada real antecipado aqui é retorno garantido acima de qualquer renda fixa.`;
    } else {
      verdict = `O imobiliário custa ${imob.interest_rate_aa}, abaixo do CDI (${CDI_AA.toFixed(2).replace('.', ',')}%): matematicamente, investir esse valor rende mais do que amortizar.`;
    }
    document.getElementById('sim-verdict').innerHTML = verdict;
  }
  range.addEventListener('input', simulate);
  simulate();
}

/* Cards de contratos */
{
  const debtListEl = document.getElementById('debt-list');
  debts.forEach((d, idx) => {
    const pago = d.contracted_total - d.current_balance;
    const pct = Math.round(pago / d.contracted_total * 100);
    const wrap = document.createElement('div');
    wrap.style.padding = '14px 0';
    wrap.style.borderTop = idx === 0 ? 'none' : '1px solid var(--border)';
    if (idx === 0) wrap.style.paddingTop = '4px';
    wrap.innerHTML = '<div class="debt-name">' + d.name + ' <span class="pill">' + d.creditor + '</span> <span class="pill rate">' + d.interest_rate_aa + '</span></div>' +
      '<div class="debt-card">' +
      '<div><div class="label">Saldo devedor</div><div class="value">' + fmt(d.current_balance) + '</div></div>' +
      '<div><div class="label">Parcela mensal</div><div class="value">' + fmt(d.monthly_installment) + '</div></div>' +
      '<div><div class="label">Juros</div><div class="value">' + fmt(d.interest_monthly) + '</div></div>' +
      '<div class="debt-progress"><div class="debt-bar"><span style="width:' + pct + '%"></span></div>' +
      '<div class="debt-meta"><span>Pago: ' + fmt(pago) + ' (' + pct + '%)</span><span>' + d.installments_remaining + ' parcelas restantes</span></div></div></div>';
    debtListEl.appendChild(wrap);
  });
}

/* ===========================================================
   FILTRO GLOBAL — wiring e primeira renderização
=========================================================== */
function applyFilter(filterId, monthsBack) {
  filterState.active = filterId;
  filterState.windowMonths = monthsBack;
  document.querySelectorAll('.filter-chip').forEach(c => {
    if (c.dataset.filter) c.classList.toggle('active', c.dataset.filter === filterId);
  });
  refreshMainChart();
  recalcKPIs();
  renderHbar();
  renderPie();
  refreshPanorama();
  refreshReceita();
}
document.querySelectorAll('.filter-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    if (chip.dataset.filter) applyFilter(chip.dataset.filter, parseInt(chip.dataset.months || '0', 10));
  });
});

applyFilter('month', 0);

/* Deep-link: index.html#gastos / #receita / #dividas abre direto na aba */
if (location.hash) {
  const btn = document.querySelector(`.tab-btn[data-tab="${location.hash.slice(1)}"]`);
  if (btn && !btn.classList.contains('disabled')) btn.click();
}
