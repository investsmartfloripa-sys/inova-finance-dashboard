/* ===========================================================
   HELPERS DE AGREGAÇÃO
=========================================================== */
const D = window.DATA;
const macroColors = {
  'Despesas Domésticas':  '#1f7a5a',
  'Estilo de Vida':        '#b45309',
  'Transporte':            '#1e40af',
  'Seguros':               '#7e22ce',
  'Assinaturas Digitais':  '#0891b2',
  'Juros e Encargos':      '#c0392b'
};
const expenseMacros = Object.keys(macroColors);
const monthIdx = (date) => {
  const [y,m] = date.split('-').map(Number);
  return D.meta.months.findIndex(mm => mm.y === y && mm.m === m);
};
function aggExpensesByMonthMacro() {
  // returns { macro: [v0..v17] }
  const out = {}; expenseMacros.forEach(m => { out[m] = new Array(D.meta.months.length).fill(0); });
  D.transactions.forEach(t => {
    if (t.group !== 'Despesa') return;
    const idx = monthIdx(t.date);
    if (idx < 0) return;
    if (!out[t.macro]) out[t.macro] = new Array(D.meta.months.length).fill(0);
    out[t.macro][idx] += -t.amount;
  });
  return out;
}
function buildTreeFromTxs(txs) {
  // Macro → Categoria → Tipo → Empresa → Transação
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
    // Força re-render dos Chart.js (canvas em display:none renderiza 0x0)
    setTimeout(() => {
      ['cashflow','composition','gastos-main','income-evo','debt-chart'].forEach(id => {
        const c = Chart.getChart && Chart.getChart(id);
        if (c) { try { c.resize(); c.update(); } catch(e){ console.warn('chart resize', id, e); } }
      });
    }, 80);
  });
});

/* ===========================================================
   CASH FLOW CHART (Panorama)
=========================================================== */
const days = Array.from({length: 30}, (_, i) => `${String(i+1).padStart(2,'0')}/05`);
const incomes = [0,0,0,0,5500,0,0,0,0,0,0,0,0,0,3200,0,0,0,0,0,0,0,0,0,3650,0,0,0,0,0];
const expenses = [120,82,310,55,180,420,75,140,98,210,95,640,180,72,310,140,95,180,1100,210,180,95,75,82,210,180,290,140,82,180];
const compensations = [0,0,0,0,0,0,0,0,0,0,0,0,800,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
let bal = 33800;
const balanceSeries = days.map((_,i) => { bal += incomes[i] - expenses[i] + compensations[i]; return Math.round(bal); });

const cfCtx = document.getElementById('cashflow').getContext('2d');
const cfGrad = cfCtx.createLinearGradient(0, 0, 0, 280);
cfGrad.addColorStop(0, 'rgba(31,122,90,.12)'); cfGrad.addColorStop(1, 'rgba(31,122,90,0)');

new Chart(cfCtx, {
  data: {
    labels: days,
    datasets: [
      { type: 'bar', label: 'Receita', data: incomes, backgroundColor: 'rgba(31,122,90,.55)', borderRadius: 3, yAxisID: 'y2', stack: 'flow', barThickness: 6 },
      { type: 'bar', label: 'Despesa', data: expenses.map(v => -v), backgroundColor: 'rgba(192,57,43,.55)', borderRadius: 3, yAxisID: 'y2', stack: 'flow', barThickness: 6 },
      { type: 'bar', label: 'Compensação', data: compensations, backgroundColor: 'rgba(126,34,206,.55)', borderRadius: 3, yAxisID: 'y2', stack: 'flow', barThickness: 6 },
      { type: 'line', label: 'Saldo', data: balanceSeries, borderColor: '#1f7a5a', backgroundColor: cfGrad, tension: .35, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2, fill: true, yAxisID: 'y' }
    ]
  },
  options: {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { backgroundColor: '#14161a', padding: 10, cornerRadius: 8 } },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#9ca3af', font: { size: 10 }, maxTicksLimit: 8 }, border: { color: '#ececf0' } },
      y: { position: 'left', grid: { color: '#f1f2f5' }, ticks: { color: '#9ca3af', font: { size: 10 }, callback: v => 'R$ ' + (v/1000).toFixed(0) + 'k' }, border: { display: false } },
      y2: { position: 'right', grid: { display: false }, ticks: { display: false }, border: { display: false } }
    }
  }
});

/* ===========================================================
   COMPOSITION DONUT (Panorama)
=========================================================== */
const compData = [
  { label: 'Despesa', value: 7842, color: '#c0392b' },
  { label: 'Investimento (aporte)', value: 1500, color: '#1e40af' },
  { label: 'Compensação', value: 800, color: '#7e22ce' },
  { label: 'Doação', value: 200, color: '#b45309' },
];
new Chart(document.getElementById('composition'), {
  type: 'doughnut',
  data: { labels: compData.map(c => c.label), datasets: [{ data: compData.map(c => c.value),
    backgroundColor: compData.map(c => c.color), borderWidth: 2, borderColor: '#ffffff' }] },
  options: { responsive: true, maintainAspectRatio: false, cutout: '68%',
    plugins: { legend: { display: false }, tooltip: { backgroundColor: '#14161a', padding: 10, cornerRadius: 8,
      callbacks: { label: c => ' ' + fmt(c.parsed) } } } }
});
const totalComp = compData.reduce((s,c) => s+c.value, 0);
document.getElementById('composition-legend').innerHTML = compData.map(c => `
  <div style="display:flex;justify-content:space-between;align-items:center;">
    <span style="display:flex;align-items:center;gap:8px;"><span class="dot" style="background:${c.color}"></span>${c.label}</span>
    <span><strong>${fmt(c.value)}</strong> <span style="color:var(--soft)">(${Math.round(c.value/totalComp*100)}%)</span></span>
  </div>`).join('');

/* ===========================================================
   DRILL-DOWN — agora construído dinamicamente da base DATA
   (mês de referência: maio/2026 — "hoje")
=========================================================== */
const expenseTree = buildTreeFromTxs(
  D.transactions.filter(t => t.date >= '2026-05-01' && t.date < '2026-06-01')
);

// Bloco antigo hardcoded mantido como NO-OP pra preservar estrutura — descartado.
const _expenseTreeLegacy_unused = {
  "Despesas Domésticas": {
    total: 3450,
    children: {
      "Gastos com Moradia": { total: 2380, children: {
        "Aluguel": { total: 2150, children: { "Imobiliária Petrópolis": { total: 2150, txs: [{ date: '03/05', value: 2150 }] } } },
        "Condomínio": { total: 180, children: { "Síndico Pro": { total: 180, txs: [{ date: '07/05', value: 180 }] } } },
        "Energia": { total: 50, children: { "Celesc": { total: 50, txs: [{ date: '15/05', value: 50 }] } } },
      }},
      "Gastos com Saúde": { total: 640, children: {
        "Plano de Saúde": { total: 480, children: { "Unimed": { total: 480, txs: [{ date: '10/05', value: 480 }] } } },
        "Farmácia": { total: 160, children: { "Drogaria SP": { total: 160, txs: [{ date: '12/05', value: 78 }, { date: '24/05', value: 82 }] } } },
      }},
      "Gastos com Educação": { total: 430, children: {
        "Cursos online": { total: 430, children: { "Alura": { total: 430, txs: [{ date: '02/05', value: 430 }] } } },
      }},
    }
  },
  "Estilo de Vida": {
    total: 2500,
    children: {
      "Gastos com Alimentação": { total: 1480, children: {
        "Mercado": { total: 740, children: {
          "Angeloni": { total: 420, txs: [{ date: '03/05', value: 87.40 }, { date: '11/05', value: 132.80 }, { date: '22/05', value: 199.80 }] },
          "Pão de Açúcar": { total: 320, txs: [{ date: '08/05', value: 178.20 }, { date: '20/05', value: 141.80 }] }
        }},
        "Restaurante": { total: 280, children: {
          "Outback": { total: 180, txs: [{ date: '10/05', value: 180 }] },
          "Tatu Bola": { total: 100, txs: [{ date: '17/05', value: 100 }] }
        }},
        "Delivery": { total: 320, children: {
          "iFood": { total: 320, txs: [{ date: '04/05', value: 65 }, { date: '13/05', value: 78 }, { date: '26/05', value: 95 }, { date: '29/05', value: 82 }] }
        }},
        "Padaria": { total: 140, children: {
          "Padaria do Bairro": { total: 140, txs: [{ date: '05/05', value: 18 }, { date: '12/05', value: 22 }, { date: '19/05', value: 24 }, { date: '27/05', value: 28 }, { date: '28/05', value: 24 }, { date: '30/05', value: 24 }] }
        }}
      }},
      "Gastos com Lazer": { total: 760, children: {
        "Cinema/Eventos": { total: 280, children: { "Cinemark": { total: 280, txs: [{ date: '14/05', value: 140 }, { date: '28/05', value: 140 }] } } },
        "Bar": { total: 480, children: { "Boteco do Português": { total: 480, txs: [{ date: '09/05', value: 220 }, { date: '23/05', value: 260 }] } } }
      }},
      "Gastos com Vestuário": { total: 260, children: {
        "Roupas": { total: 260, children: { "Renner": { total: 260, txs: [{ date: '16/05', value: 260 }] } } }
      }},
    }
  },
  "Transporte": {
    total: 580,
    children: {
      "Gastos com Veículo": { total: 380, children: {
        "Combustível": { total: 380, children: { "Posto Shell": { total: 380, txs: [{ date: '06/05', value: 200 }, { date: '21/05', value: 180 }] } } }
      }},
      "Apps de transporte": { total: 200, children: {
        "Uber": { total: 200, children: { "Uber": { total: 200, txs: [{ date: '03/05', value: 28.40 }, { date: '11/05', value: 42 }, { date: '18/05', value: 62 }, { date: '25/05', value: 67.60 }] } } }
      }}
    }
  },
  "Seguros": {
    total: 480,
    children: {
      "Seguro Auto": { total: 280, children: { "Auto": { total: 280, children: { "Porto Seguro": { total: 280, txs: [{ date: '15/05', value: 280 }] } } } } },
      "Seguro de Vida": { total: 200, children: { "Vida": { total: 200, children: { "Bradesco Vida": { total: 200, txs: [{ date: '15/05', value: 200 }] } } } } },
    }
  },
  "Assinaturas Digitais": {
    total: 232,
    children: {
      "Streaming": { total: 89, children: {
        "Vídeo": { total: 55, children: { "Netflix": { total: 55, txs: [{ date: '02/05', value: 55 }] } } },
        "Música": { total: 34, children: { "Spotify": { total: 34, txs: [{ date: '02/05', value: 34 }] } } }
      }},
      "Produtividade": { total: 143, children: {
        "IA / Cloud": { total: 143, children: {
          "ChatGPT": { total: 109, txs: [{ date: '12/05', value: 109 }] },
          "iCloud": { total: 34, txs: [{ date: '20/05', value: 34 }] }
        }}
      }}
    }
  },
  "Juros e Encargos": {
    total: 612,
    children: {
      "Juros de financiamento": { total: 540, children: { "Imobiliário": { total: 540, children: { "Itaú Habitação": { total: 540, txs: [{ date: '10/05', value: 540 }] } } } } },
      "Tarifas bancárias": { total: 72, children: { "Tarifas": { total: 72, children: { "Banco Itaú": { total: 72, txs: [{ date: '01/05', value: 72 }] } } } } },
    }
  }
};

/* Drill-down renderer (genérico) */
function buildDrill(rootData, listEl, breadcrumbEl) {
  let path = []; // array de strings (chaves)

  function nodeAtPath(p) {
    let node = { children: rootData };
    for (const key of p) node = node.children[key];
    return node;
  }
  function getChildren(node) {
    if (node.children) return node.children;
    if (node.txs) {
      // Folha: empresa com transações
      const obj = {};
      node.txs.forEach((t, i) => { obj[`Transação ${i+1} • ${t.date}`] = { total: t.value, leaf: true }; });
      return obj;
    }
    return {};
  }

  function render() {
    // breadcrumb
    breadcrumbEl.innerHTML = '';
    const root = document.createElement('span');
    root.className = 'crumb' + (path.length === 0 ? ' current' : '');
    root.textContent = 'Despesa';
    root.addEventListener('click', () => { path = []; render(); });
    breadcrumbEl.appendChild(root);
    path.forEach((k, i) => {
      const sep = document.createElement('span'); sep.className = 'sep'; sep.textContent = '›'; breadcrumbEl.appendChild(sep);
      const c = document.createElement('span');
      c.className = 'crumb' + (i === path.length-1 ? ' current' : '');
      c.textContent = k;
      c.addEventListener('click', () => { path = path.slice(0, i+1); render(); });
      breadcrumbEl.appendChild(c);
    });

    // children
    listEl.innerHTML = '';
    const node = nodeAtPath(path);
    const children = getChildren(node);
    const entries = Object.entries(children).sort((a,b) => (b[1].total||0) - (a[1].total||0));
    const total = entries.reduce((s,[,v]) => s + (v.total || 0), 0) || 1;
    entries.forEach(([key, val]) => {
      const isLeaf = val.leaf || (!val.children && !val.txs);
      const item = document.createElement('div');
      item.className = 'drill-item' + (isLeaf ? ' leaf' : '');
      const pct = Math.round((val.total / total) * 100);
      item.innerHTML = `
        <div class="drill-name">
          <div class="drill-label">${key}</div>
          <div class="drill-bar"><span style="width:${pct}%"></span></div>
        </div>
        <div>
          <div class="drill-amount">${fmtCents(val.total)}</div>
          <div class="drill-pct">${pct}%</div>
        </div>
        <div class="drill-arrow">›</div>`;
      if (!isLeaf) item.addEventListener('click', () => { path.push(key); render(); });
      listEl.appendChild(item);
    });
  }

  render();
}

buildDrill(expenseTree, document.getElementById('drill-list'), document.getElementById('drill-breadcrumb'));
// drill2 removido — a aba Gastos agora usa a hbar sincronizada (renderHbar)

/* ===========================================================
   TIMELINE — despesas futuras contratadas
=========================================================== */
const future = [
  { month: 'Junho 2026', total: 6450, items: [
    { name: 'Aluguel', tag: 'fixo', amt: 2150 },
    { name: 'Notebook (parcela 5/12)', tag: 'parcela', amt: 500 },
    { name: 'Financiamento Itaú Hab.', tag: 'financ.', amt: 1820 },
    { name: 'Plano de saúde Unimed', tag: 'fixo', amt: 480 },
    { name: 'Mensalidade Alura', tag: 'recorrente', amt: 430 },
    { name: 'Seguros + assinaturas', tag: 'recorrente', amt: 712 },
    { name: 'Outras parcelas (3)', tag: 'parcela', amt: 358 },
  ]},
  { month: 'Julho 2026', total: 6120, items: [
    { name: 'Aluguel', tag: 'fixo', amt: 2150 },
    { name: 'Notebook (parcela 6/12)', tag: 'parcela', amt: 500 },
    { name: 'Financiamento Itaú Hab.', tag: 'financ.', amt: 1820 },
    { name: 'Recorrentes (saúde, edu, seguros, assin.)', tag: 'recorrente', amt: 1650 },
  ]},
  { month: 'Agosto 2026', total: 6070, items: [
    { name: 'Aluguel + financiamento + recorrentes', tag: 'fixo', amt: 5570 },
    { name: 'Notebook (parcela 7/12)', tag: 'parcela', amt: 500 },
  ]},
];
const tlEl = document.getElementById('timeline');
future.forEach(m => {
  const wrap = document.createElement('div'); wrap.className = 'timeline-month';
  wrap.innerHTML = `
    <div class="tm-head"><span class="tm-name">${m.month}</span><span class="tm-total">${fmt(m.total)}</span></div>
    <div class="tm-items">
      ${m.items.map(i => `<div class="tm-item">
        <span class="name">${i.name}<span class="pill">${i.tag}</span></span>
        <span class="amt">${fmt(i.amt)}</span>
      </div>`).join('')}
    </div>`;
  tlEl.appendChild(wrap);
});

/* ===========================================================
   TRANSAÇÕES (Panorama)
=========================================================== */
const txs = [
  { name: 'Salário InvestSmart',     meta: ['Hoje', 'Conta corrente'],    amount: 8500,    icon: '💼', tag: 'in', dir: 'in' },
  { name: 'Mercado Angeloni',        meta: ['Ontem', 'Cartão crédito'],   amount: -199.80, icon: '🛒', tag: 'out', dir: 'out' },
  { name: 'Aluguel apt.',            meta: ['03/05', 'Débito automático'], amount: -2150,  icon: '🏠', tag: 'out', dir: 'out' },
  { name: 'Resgate reserva emergência', meta: ['28/05', 'Compensação'],    amount: 800,    icon: '🪙', tag: 'comp', dir: 'in' },
  { name: 'Aporte CDB Inter',         meta: ['25/05', 'Investimento'],     amount: -1500,  icon: '📈', tag: 'inv', dir: 'out' },
  { name: 'Spotify Family',          meta: ['02/05', 'Cartão'],           amount: -34, icon: '🎵', tag: 'out', dir: 'out' },
  { name: 'Restituição IR',          meta: ['30/04', 'Conta corrente'],   amount: 1280,   icon: '🏛️', tag: 'in', dir: 'in' },
];
const txList = document.getElementById('tx-list');
txs.forEach(t => {
  const el = document.createElement('div'); el.className = 'tx-row';
  el.innerHTML = `
    <div class="tx-icon">${t.icon}</div>
    <div>
      <div class="tx-name">${t.name}</div>
      <div class="tx-meta">${t.meta.map(m => `<span>${m}</span>`).join(' • ')} <span class="tx-tag ${t.tag}">${t.tag === 'in' ? 'receita' : t.tag === 'out' ? 'despesa' : t.tag === 'comp' ? 'compensação' : 'investimento'}</span></div>
    </div>
    <div class="tx-amount ${t.dir === 'in' ? 'in' : ''}">${t.dir === 'in' ? '+' : ''}${fmtCents(t.amount)}</div>`;
  txList.appendChild(el);
});

/* ===========================================================
   GASTOS — Gráfico principal (stacked bar mensal) + Hbar sincronizada
   Agora consumindo a base de dados DATA gerada acima.
=========================================================== */
// macroColors e expenseMacros já vieram do bloco de helpers no topo
const macros = expenseMacros;
const monthLabels = D.meta.months.map(mm => mm.short);
const TODAY_IDX = D.meta.today_month_idx;
const monthlyData = aggExpensesByMonthMacro();

// Estado da seleção (sincronização entre os dois gráficos)
let selectedMonthIdx = null; // null = todos
let drillPath = []; // ['Estilo de Vida'] etc.

// Plugin pra desenhar a "barra de hoje"
const todayLinePlugin = {
  id: 'todayLine',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea, scales } = chart;
    const x = scales.x.getPixelForValue(TODAY_IDX);
    ctx.save();
    ctx.strokeStyle = 'rgba(20,22,26,0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    // Label
    ctx.fillStyle = '#14161a';
    ctx.font = '600 10px -apple-system, "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('hoje', x, chartArea.top + 12);
    ctx.restore();
  }
};

// Estado dos toggles do gráfico principal
const chartToggles = {
  forecastRecor: true,    // mostra futuro contratado (ligado por padrão)
  forecastMetas: false,   // adiciona previsão por metas/média
  lineReceita: false,     // linha horizontal da receita média
  horizonteMeses: 12      // quantos meses futuros mostrar (0/3/6/12/24)
};

// Estado do filtro de período (passado)
// windowMonths = quantos meses passados mostrar (0 = só mês corrente)
const filterState = {
  active: '6m',
  windowMonths: 6  // default = 6 meses passados
};

// Helpers: janela visível do gráfico (passado + futuro)
function visibleStart() {
  return Math.max(0, TODAY_IDX - filterState.windowMonths);
}
function visibleEnd() {
  return Math.min(monthLabels.length, TODAY_IDX + 1 + chartToggles.horizonteMeses);
}
function visibleLabels() {
  return monthLabels.slice(visibleStart(), visibleEnd());
}
function visibleData(arr) {
  return arr.slice(visibleStart(), visibleEnd());
}

// Calcula receita por mês (helper pro botão 3)
const receitaPorMes = D.meta.months.map(mo => {
  const ym = `${mo.y}-${String(mo.m).padStart(2,'0')}`;
  return D.transactions.filter(t => t.group === 'Receita' && t.date.startsWith(ym))
    .reduce((s,t) => s + t.amount, 0);
});

function rebuildDatasets() {
  const ds = [];
  const start = visibleStart();
  const end = visibleEnd();
  const todayInWindow = TODAY_IDX - start; // posição do "hoje" dentro da janela visível

  // ===== Datasets BASE (real + futuro contratado, stack 'gastos') =====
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

  // ===== Botão 2: PREVISÃO POR METAS + MÉDIA 6M =====
  // Lógica: pra cada macro, no futuro, somar:
  //  - metas dos itens dessa macro (que têm meta)
  //  - + média 6m dos demais itens da macro (que NÃO têm meta)
  // Pra simplificar: usar média 6m da macro como base, e SUBSTITUIR pelos valores das metas
  // pros itens que têm meta cadastrada, dentro daquela macro.
  if (chartToggles.forecastMetas) {
    const len = end - start;
    macros.forEach(m => {
      // média dos últimos 6 meses (passado real)
      const last6 = monthlyData[m].slice(Math.max(0, TODAY_IDX - 5), TODAY_IDX + 1);
      const avg6m = last6.reduce((s,v) => s+v, 0) / Math.max(1, last6.length);
      const data = new Array(len).fill(0);
      for (let i = todayInWindow + 1; i < len; i++) data[i] = avg6m;
      ds.push({
        type: 'bar',
        label: m + ' (previsão)',
        data,
        backgroundColor: macroColors[m] + '40',
        borderColor: macroColors[m] + '88',
        borderWidth: 1,
        borderDash: [4, 3],
        borderSkipped: false,
        stack: 'previsao'
      });
    });
  }

  // ===== Botão 3: LINHA de receita média =====
  if (chartToggles.lineReceita) {
    const last6 = receitaPorMes.slice(Math.max(0, TODAY_IDX - 5), TODAY_IDX + 1);
    const mediaReceita = last6.reduce((s,v) => s+v, 0) / Math.max(1, last6.length);
    const len = end - start;
    ds.push({
      type: 'line',
      label: 'Receita média mensal (' + fmt(mediaReceita) + ')',
      data: new Array(len).fill(mediaReceita),
      borderColor: '#1e40af',
      borderWidth: 2,
      borderDash: [6, 4],
      pointRadius: 0,
      pointHoverRadius: 0,
      fill: false,
      tension: 0,
      stack: 'line-receita'
    });
  }

  return ds;
}

let datasets = rebuildDatasets();

const gastosMain = new Chart(document.getElementById('gastos-main'), {
  type: 'bar',
  data: { labels: visibleLabels(), datasets },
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
        backgroundColor: '#14161a', padding: 10, cornerRadius: 8,
        callbacks: {
          title: ctx => monthLabels[ctx[0].dataIndex] + (ctx[0].dataIndex > TODAY_IDX ? ' (futuro contratado)' : ''),
          label: c => ' ' + c.dataset.label + ': ' + fmt(c.parsed.y)
        }
      }
    },
    scales: {
      x: { stacked: true, grid: { display: false }, ticks: { color: '#9ca3af', font: { size: 10 } }, border: { color: '#ececf0' } },
      y: { stacked: true, grid: { color: '#f1f2f5' }, ticks: { color: '#9ca3af', font: { size: 10 }, callback: v => 'R$ ' + (v/1000).toFixed(0) + 'k' }, border: { display: false } }
    }
  },
  plugins: [todayLinePlugin]
});

// Legenda interativa (controla visibilidade por macro nos datasets BASE)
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
      // Esconde apenas o dataset base correspondente (índice = posição do macro)
      const idx = macros.indexOf(m);
      gastosMain.setDatasetVisibility(idx, legendState[m]);
      gastosMain.update();
      renderLegend();
      renderHbar();
    });
  });
}
renderLegend();

/* ===== TOGGLE BUTTONS do gráfico principal ===== */
function refreshMainChart() {
  gastosMain.data.labels = visibleLabels();
  gastosMain.data.datasets = rebuildDatasets();
  // Re-aplicar visibilidade salva da legenda nos datasets BASE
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

/* Seletor de horizonte futuro */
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

// Árvore com média mensal dos últimos 6 meses (passado, sem o mês corrente)
const expenseTreeMedia6m = (function() {
  const startIdx = Math.max(0, TODAY_IDX - 6);
  const startMo = D.meta.months[startIdx];
  const cut = `${startMo.y}-${String(startMo.m).padStart(2,'0')}-01`;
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
  // Navega ambas as árvores (atual + média) pelo drillPath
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
  root.textContent = selectedMonthIdx !== null ? `Despesa · ${monthLabels[selectedMonthIdx]}` : 'Despesa · 6 meses passados';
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
  // Largura da barra = MAIOR entre atual e média, proporcional ao max global do nível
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

/* ====== Pizza sincronizado com hbar (drillPath compartilhado) ====== */
const pieEl = document.getElementById('gastos-pie');
const pieLegEl = document.getElementById('gastos-pie-legend');
let gastosPie;
// Total geral de despesa do mês corrente (denominador pra "% sobre o todo")
const totalDespesaMes = D.transactions.filter(t => t.group === 'Despesa' && t.date >= '2026-05-01' && t.date < '2026-06-01').reduce((s,t) => s + (-t.amount), 0);

// Palette categórica usada no pie (independente da macro pra garantir cores diferentes em todos os níveis)
const PIE_PALETTE = ['#1f7a5a','#b45309','#1e40af','#7e22ce','#0891b2','#c0392b','#d97706','#15803d','#be185d','#4338ca','#0d9488','#9a3412','#0369a1','#6d28d9','#0e7490'];

function renderPie() {
  const data = getHbarData();
  const items = data.filter(d => d.atual > 0);
  const labels = items.map(d => d.name);
  const values = items.map(d => d.atual);
  // No nível raiz (macros) usa cor do macro; nos drill-downs usa palette categórica
  const colors = items.map((d, i) => drillPath.length === 0 ? d.color : PIE_PALETTE[i % PIE_PALETTE.length]);
  const totalSubgrupo = values.reduce((s,v) => s+v, 0) || 1;

  if (gastosPie) gastosPie.destroy();
  gastosPie = new Chart(pieEl, {
    type: 'doughnut',
    data: { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: '#ffffff' }] },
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
        tooltip: { backgroundColor: '#14161a', padding: 10, cornerRadius: 8,
          callbacks: { label: c => {
            const pctTotal = (c.parsed / totalDespesaMes * 100).toFixed(1);
            const pctSub   = (c.parsed / totalSubgrupo * 100).toFixed(1);
            return ' ' + c.label + ': ' + fmtCents(c.parsed) + ' · ' + pctTotal + '% total · ' + pctSub + '% subgrupo';
          } }
        }
      }
    }
  });

  // Legenda com 2 colunas de %
  pieLegEl.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 56px 56px;gap:6px;font-size:9px;color:var(--soft);text-transform:uppercase;letter-spacing:.04em;padding:0 4px 6px;border-bottom:1px solid var(--border);font-weight:600;">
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
  if (filterState.active === 'today') {
    txWindow = D.transactions.filter(t => t.date === D.meta.today);
    windowLabel = 'hoje'; nMeses = 1/30;
  } else if (filterState.active === '7d') {
    const cut = new Date(D.meta.today); cut.setDate(cut.getDate() - 7);
    const cutStr = cut.toISOString().slice(0,10);
    txWindow = D.transactions.filter(t => t.date >= cutStr && t.date <= D.meta.today);
    windowLabel = '7 dias'; nMeses = 7/30;
  } else if (filterState.active === '90d') {
    const cut = new Date(D.meta.today); cut.setDate(cut.getDate() - 90);
    const cutStr = cut.toISOString().slice(0,10);
    txWindow = D.transactions.filter(t => t.date >= cutStr && t.date <= D.meta.today);
    windowLabel = '90 dias'; nMeses = 3;
  } else if (filterState.active === 'month') {
    txWindow = D.transactions.filter(t => t.date >= '2026-05-01' && t.date < '2026-06-01');
    windowLabel = 'maio/26'; nMeses = 1;
  } else if (filterState.active === 'year') {
    txWindow = D.transactions.filter(t => t.date >= '2026-01-01' && t.date <= D.meta.today);
    windowLabel = '2026 ytd'; nMeses = 5;
  } else {
    const startIdx = Math.max(0, TODAY_IDX - W);
    const startMo = D.meta.months[startIdx];
    const cutStr = startMo.y + '-' + String(startMo.m).padStart(2,'0') + '-01';
    txWindow = D.transactions.filter(t => t.date >= cutStr && t.date < '2026-06-01');
    nMeses = W + 1;
    windowLabel = nMeses + ' meses';
  }
  const desp = txWindow.filter(t => t.group === 'Despesa').reduce((s,t) => s + (-t.amount), 0);
  const rec  = txWindow.filter(t => t.group === 'Receita').reduce((s,t) => s + t.amount, 0);
  const obrigatorios_categs = ['Gastos com Moradia','Gastos com Saude','Gastos com Educacao','Gastos com Veiculo'];
  const obrig = txWindow.filter(t => t.group === 'Despesa' && obrigatorios_categs.includes(t.category)).reduce((s,t) => s + (-t.amount), 0);
  const recorr_types = ['Aluguel','Condominio','Energia','Agua','Internet','Plano de Saude','Cursos online','Diarista','Auto','Vida','Residencial','Netflix','Spotify','ChatGPT','iCloud','Disney+','Tarifas'];
  const recorr_categ = ['Juros de financiamento','Juros de emprestimo'];
  const recorrente = txWindow.filter(t => t.group === 'Despesa' && (recorr_types.includes(t.type) || recorr_categ.includes(t.category))).reduce((s,t) => s + (-t.amount), 0);
  const cvSet = txWindow.filter(t => t.group === 'Despesa' && !t.installments && (recorr_types.includes(t.type) || recorr_categ.includes(t.category) || obrigatorios_categs.includes(t.category)));
  const custoVida = cvSet.reduce((s,t) => s + (-t.amount), 0);
  const past = [];
  for (let i = Math.max(0, TODAY_IDX - 6); i < TODAY_IDX; i++) {
    const mo = D.meta.months[i];
    const ym = mo.y + '-' + String(mo.m).padStart(2,'0');
    past.push(D.transactions.filter(t => t.group === 'Despesa' && t.date.startsWith(ym)).reduce((s,t) => s + (-t.amount), 0));
  }
  const media6 = past.reduce((s,v) => s+v, 0) / Math.max(1, past.length);
  const despMensalJanela = nMeses > 0 ? desp / nMeses : 0;
  const variacao = media6 > 0 ? ((despMensalJanela - media6) / media6) * 100 : 0;
  const custoVidaMensal = nMeses > 0 ? custoVida / nMeses : 0;
  const byMacro = {};
  txWindow.filter(t => t.group === 'Despesa').forEach(t => { byMacro[t.macro] = (byMacro[t.macro] || 0) + (-t.amount); });
  const top3 = Object.values(byMacro).sort((a,b) => b-a).slice(0,3).reduce((s,v) => s+v, 0);
  const concentr = desp > 0 ? (top3 / desp) * 100 : 0;
  document.getElementById('kpi-comprom').textContent  = rec > 0 ? (desp/rec*100).toFixed(1) + '%' : '-';
  document.getElementById('kpi-obrig').textContent    = desp > 0 ? Math.round(obrig/desp*100) + '%' : '-';
  document.getElementById('kpi-recorr').textContent   = desp > 0 ? Math.round(recorrente/desp*100) + '%' : '-';
  document.getElementById('kpi-custovida').textContent = fmt(custoVidaMensal) + '/mes';
  document.getElementById('kpi-variacao').textContent = (variacao >= 0 ? '+' : '') + variacao.toFixed(1) + '%';
  document.getElementById('kpi-variacao-sub').textContent = (variacao >= 0 ? 'acima' : 'abaixo') + ' da media mensal de 6m - janela: ' + windowLabel;
  document.getElementById('kpi-conc').textContent     = Math.round(concentr) + '%';
  document.getElementById('kpi-conc-sub').textContent = 'top 3 macros - janela: ' + windowLabel;
}
recalcKPIs();

/* ===== Filter chips ===== */
function applyFilter(filterId, monthsBack) {
  filterState.active = filterId;
  filterState.windowMonths = monthsBack;
  document.querySelectorAll('.filter-chip').forEach(c => {
    if (c.dataset.filter) c.classList.toggle('active', c.dataset.filter === filterId);
  });
  refreshMainChart();
  if (typeof recalcKPIs === 'function') recalcKPIs();
  if (typeof renderHbar === 'function') renderHbar();
  if (typeof renderPie === 'function') renderPie();
}
document.querySelectorAll('.filter-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    if (chip.dataset.filter) {
      applyFilter(chip.dataset.filter, parseInt(chip.dataset.months || '6', 10));
    } else {
      const bar = chip.closest('.filter-bar');
      if (bar) bar.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
    }
  });
});

/* ====== RECEITA - Evolucao 12m ====== */
const months12 = ['jun','jul','ago','set','out','nov','dez','jan','fev','mar','abr','mai'];
const trabalho = [9000,9000,9000,9500,9000,9000,11500,9500,9500,9500,9500,9500];
const inv = [800,1100,1300,950,1200,1400,1100,1350,1500,1450,1300,1570];
const outras = [0,0,0,0,200,0,0,0,0,0,1100,1280];
new Chart(document.getElementById('income-evo'), {
  type: 'bar',
  data: { labels: months12, datasets: [
    { label: 'Trabalho', data: trabalho, backgroundColor: '#1f7a5a', borderRadius: 4, stack: 'r' },
    { label: 'Investimentos', data: inv, backgroundColor: '#1e40af', borderRadius: 4, stack: 'r' },
    { label: 'Outras', data: outras, backgroundColor: '#b45309', borderRadius: 4, stack: 'r' }
  ]},
  options: { responsive: true, maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { font: { size: 11 }, boxWidth: 10, color: '#6b7280' } },
      tooltip: { backgroundColor: '#14161a', padding: 10, cornerRadius: 8 } },
    scales: {
      x: { stacked: true, grid: { display: false }, ticks: { color: '#9ca3af', font: { size: 10 } }, border: { color: '#ececf0' } },
      y: { stacked: true, grid: { color: '#f1f2f5' }, ticks: { color: '#9ca3af', font: { size: 10 }, callback: v => 'R$ ' + (v/1000).toFixed(0) + 'k' }, border: { display: false } }
    }
  }
});

const incomeBreakdown = [
  { name: 'Salario InvestSmart', amount: 8500, color: '#1f7a5a' },
  { name: 'Honorarios consultoria', amount: 1000, color: '#1f7a5a' },
  { name: 'Dividendos de Acoes', amount: 720, color: '#1e40af' },
  { name: 'Cupons RF', amount: 450, color: '#1e40af' },
  { name: 'Aluguel recebido', amount: 1850, color: '#1e40af' },
  { name: 'Restituicao IR', amount: 1280, color: '#b45309' }
];
const incTotal = incomeBreakdown.reduce((s,i) => s+i.amount, 0);
const incEl = document.getElementById('income-list');
if (incEl) incomeBreakdown.forEach(i => {
  const pct = Math.round(i.amount / incTotal * 100);
  const item = document.createElement('div'); item.className = 'drill-item leaf';
  item.innerHTML = '<div class="drill-name"><div class="drill-label">' + i.name + '</div><div class="drill-bar"><span style="width:' + pct + '%;background:' + i.color + '"></span></div></div><div><div class="drill-amount">' + fmtCents(i.amount) + '</div><div class="drill-pct">' + pct + '%</div></div><div class="drill-arrow"></div>';
  incEl.appendChild(item);
});

/* ====== DIVIDAS ====== */
const debtMonths = ['mai/26','jun','jul','ago','set','out','nov','dez','jan/27','fev','mar','abr'];
const debtBalance = [203420, 199400, 195340, 191240, 187100, 182920, 178700, 174440, 170140, 165800, 161420, 157000];
const debtCtx = document.getElementById('debt-chart').getContext('2d');
const debtGrad = debtCtx.createLinearGradient(0, 0, 0, 280);
debtGrad.addColorStop(0, 'rgba(192,57,43,.15)'); debtGrad.addColorStop(1, 'rgba(192,57,43,0)');
new Chart(debtCtx, {
  type: 'line',
  data: { labels: debtMonths, datasets: [{
    label: 'Saldo devedor', data: debtBalance,
    borderColor: '#c0392b', backgroundColor: debtGrad, fill: true, tension: .3, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2 }]},
  options: { responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { backgroundColor: '#14161a', padding: 10, cornerRadius: 8,
      callbacks: { label: c => ' ' + fmt(c.parsed.y) } } },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#9ca3af', font: { size: 10 } }, border: { color: '#ececf0' } },
      y: { grid: { color: '#f1f2f5' }, ticks: { color: '#9ca3af', font: { size: 10 }, callback: v => 'R$ ' + (v/1000).toFixed(0) + 'k' }, border: { display: false } }
    }
  }
});

const debtListEl = document.getElementById('debt-list');
D.debts.forEach((d, idx) => {
  const pago = d.contracted_total - d.current_balance;
  const pct = Math.round(pago / d.contracted_total * 100);
  const wrap = document.createElement('div');
  wrap.style.padding = '14px 0';
  wrap.style.borderTop = idx === 0 ? 'none' : '1px solid var(--border)';
  if (idx === 0) wrap.style.paddingTop = '4px';
  wrap.innerHTML = '<div class="debt-name">' + d.name + ' <span class="pill">' + d.creditor + '</span> <span class="pill">' + d.interest_rate_aa + '</span></div><div class="debt-card"><div><div class="label">Saldo devedor</div><div class="value">' + fmt(d.current_balance) + '</div></div><div><div class="label">Parcela mensal</div><div class="value">' + fmt(d.monthly_installment) + '</div></div><div><div class="label">Juros</div><div class="value">' + fmt(d.interest_monthly) + '</div></div><div class="debt-progress"><div class="debt-bar"><span style="width:' + pct + '%"></span></div><div class="debt-meta"><span>Pago: ' + fmt(pago) + ' (' + pct + '%)</span><span>' + d.installments_remaining + ' parcelas restantes</span></div></div></div>';
  debtListEl.appendChild(wrap);
});
