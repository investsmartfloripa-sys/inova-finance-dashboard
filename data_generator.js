const fmt = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const fmtCents = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/* ===========================================================
   BASE DE DADOS DUMMY — gerador determinístico embutido
   18 meses (dez/25 → mai/27), seed fixa, sempre gera o mesmo resultado.
   Espelho do arquivo "dummy_data.json" no projeto.
=========================================================== */
window.DATA = (function buildDummyData() {
  function mkrand(seed) {
    return function() {
      seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rand = mkrand(20260505);
  const between = (mn, mx) => mn + rand() * (mx - mn);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const r2 = v => Math.round(v * 100) / 100;
  const pad = n => String(n).padStart(2, '0');
  const iso = (y,m,d) => `${y}-${pad(m)}-${pad(d)}`;

  const months = [];
  // 36 meses: 12 passado + 24 futuro (cobre filtro de 12 meses + seletor de horizonte de 0 a 24)
  // Inicia em jun/2025 (12 meses antes de mai/26 = "hoje")
  const START_M = 6, START_Y = 2025;
  for (let i = 0; i < 36; i++) {
    const m = ((START_M - 1 + i) % 12) + 1;
    const y = START_Y + Math.floor((START_M - 1 + i) / 12);
    months.push({ y, m, label: `${pad(m)}/${y}`, short: ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][m-1] + '/' + String(y).slice(-2) });
  }
  const TODAY_IDX = 11; const TODAY = '2026-05-28';

  const tax = {
    'Despesas Domésticas': {
      'Gastos com Moradia': { 'Aluguel': [['Imobiliária Petrópolis',1]], 'Condomínio':[['Síndico Pro',1]], 'Energia':[['Celesc',1]], 'Água':[['Casan',1]], 'Internet':[['Vivo Fibra',1]], 'Manutenção':[['Eletricista José',.5],['Encanador Carlos',.3],['Leroy Merlin',.2]] },
      'Gastos com Saúde': { 'Plano de Saúde':[['Unimed',1]], 'Farmácia':[['Drogaria SP',.5],['Pague Menos',.3],['Drogasil',.2]], 'Consultas':[['Clínica Sim',.4],['Dr. Marcos Cardiologista',.3],['Dra. Ana Dermato',.3]] },
      'Gastos com Educação': { 'Cursos online':[['Alura',.5],['Udemy',.3],['Coursera',.2]] },
      'Gastos com Serviços Domésticos': { 'Diarista':[['Maria (diarista)',1]] }
    },
    'Estilo de Vida': {
      'Gastos com Alimentação': {
        'Mercado': [['Angeloni',.35],['Pão de Açúcar',.25],['Carrefour',.2],['Hortifruti do Bairro',.2]],
        'Restaurante': [['Outback',.25],['Tatu Bola',.2],['Cantina Italiana',.2],['Sushi Yamato',.2],['Casa do Borracheiro',.15]],
        'Delivery': [['iFood',.8],['Rappi',.2]],
        'Padaria': [['Padaria do Bairro',.7],['Padaria Santa Marta',.3]],
        'Bar': [['Boteco do Português',.4],['Cervejaria Backer',.35],['Lupulus',.25]]
      },
      'Gastos com Lazer': { 'Cinema/Teatro':[['Cinemark',.6],['Multiplex',.25],['Teatro Álvaro de Carvalho',.15]], 'Eventos':[['Sympla',.6],['Ingresso.com',.4]] },
      'Gastos com Vestuário': { 'Roupas':[['Renner',.35],['Riachuelo',.25],['C&A',.2],['Zara',.2]], 'Calçados':[['Nike',.5],['Adidas',.3],['Mr. Cat',.2]], 'Beleza':[['Barbearia do Léo',.6],['Sephora',.4]] },
      'Gastos com Viagens': { 'Passagens':[['LATAM',.5],['Gol',.35],['Azul',.15]], 'Hospedagem':[['Booking',.6],['Airbnb',.4]] },
      'Gastos com Lar e Mobiliário': { 'Eletrônicos':[['Mercado Livre',1]], 'Eletrodomésticos':[['Magazine Luiza',1]] }
    },
    'Transporte': {
      'Gastos com Veículo': { 'Combustível':[['Posto Shell',.5],['Posto Ipiranga',.3],['Posto Petrobras',.2]], 'Manutenção':[['Oficina do Pedro',.6],['Concessionária Toyota',.4]], 'IPVA':[['DETRAN-SC',1]] },
      'Apps de transporte': { 'Uber':[['Uber',1]], '99':[['99',1]] }
    },
    'Seguros': { 'Seguro Auto':{'Auto':[['Porto Seguro',1]]}, 'Seguro de Vida':{'Vida':[['Bradesco Vida',1]]}, 'Seguro Residencial':{'Residencial':[['Itaú Seguros',1]]} },
    'Assinaturas Digitais': { 'Streaming de vídeo':{'Netflix':[['Netflix',1]],'Disney+':[['Disney Plus',1]]}, 'Streaming de música':{'Spotify':[['Spotify Family',1]]}, 'Produtividade / IA':{'ChatGPT':[['OpenAI',1]],'iCloud':[['Apple iCloud',1]]} },
    'Juros e Encargos': { 'Juros de financiamento':{'Financiamento Imobiliário':[['Itaú Habitação',1]]}, 'Juros de empréstimo':{'Empréstimo Pessoal':[['Banco Inter',1]]}, 'Tarifas bancárias':{'Tarifas':[['Banco Itaú',1]]} }
  };
  function pickW(arr) { const t = arr.reduce((s,[,w])=>s+w,0); let r = rand()*t; for (const [n,w] of arr) { r-=w; if (r<=0) return n; } return arr[arr.length-1][0]; }
  function pickM(macro,cat,type) { return pickW(tax[macro][cat][type]); }

  const accounts = [
    { id:'acc_cc_itau',  name:'Conta corrente Itaú',  type:'checking', initial_balance: 8200 },
    { id:'acc_cc_inter', name:'Conta Inter',          type:'checking', initial_balance: 1200 },
    { id:'acc_cred_itau',name:'Cartão de crédito Itaú',type:'credit_card', limit: 18000 },
    { id:'acc_cred_nu',  name:'Cartão Nubank',        type:'credit_card', limit: 8000 },
    { id:'acc_reserva',  name:'Reserva CDB Inter',    type:'investment',   initial_balance: 17000 },
    { id:'acc_invest',   name:'Conta investimento XP',type:'investment',   initial_balance: 9200 }
  ];

  const txs = []; let nid = 1;
  function emit(date, amount, description, merchant, type, category, macro, group, account, payment, extra) {
    txs.push(Object.assign({ id:'tx_'+(nid++).toString().padStart(5,'0'), date, amount:r2(amount), description, merchant, type, category, macro, group, account, payment_method:payment }, extra||{}));
  }

  months.forEach((mo, idx) => {
    const { y, m } = mo;
    const cap = (idx === TODAY_IDX) ? 28 : 31;
    const ok = d => d <= cap;

    // RECEITAS
    if (ok(5)) emit(iso(y,m,5), 8500, 'Salário InvestSmart', 'InvestSmart', 'Salário', 'Receitas do Trabalho', 'Receitas do Trabalho', 'Receita', 'acc_cc_itau','transfer');
    if (rand()<.45 && ok(15)) emit(iso(y,m,15), r2(between(800,2200)), 'Honorários consultoria', 'Cliente PJ', 'Honorários', 'Receitas do Trabalho', 'Receitas do Trabalho', 'Receita', 'acc_cc_itau','pix');
    if (m===2 && y===2026) emit(iso(y,m,28), 6500, 'Bônus PLR 2025', 'InvestSmart', 'Bônus / PLR', 'Receitas do Trabalho', 'Receitas do Trabalho', 'Receita', 'acc_cc_itau','transfer');
    if (m===12) emit(iso(y,m,20), 2500, '13º salário (1ª parcela)', 'InvestSmart', '13º Salário', 'Receitas do Trabalho', 'Receitas do Trabalho', 'Receita', 'acc_cc_itau','transfer');
    if (ok(8))  emit(iso(y,m,8), r2(between(80,220)), 'Dividendos ITSA4', 'B3', 'Dividendos de Ações', 'Receitas com Investimentos', 'Receitas com Investimentos', 'Receita', 'acc_invest','corretora');
    if (ok(12)) emit(iso(y,m,12), r2(between(40,90)), 'Dividendos BBSE3', 'B3', 'Dividendos de Ações', 'Receitas com Investimentos', 'Receitas com Investimentos', 'Receita', 'acc_invest','corretora');
    if (ok(15)) emit(iso(y,m,15), r2(between(120,280)), 'Rendimento HGLG11', 'B3', 'Rendimentos de FIIs', 'Receitas com Investimentos', 'Receitas com Investimentos', 'Receita', 'acc_invest','corretora');
    if ((m===1||m===7) && ok(20)) emit(iso(y,m,20), r2(between(380,520)), 'Cupom Tesouro IPCA+ 2030', 'Tesouro Direto', 'Cupons de Renda Fixa', 'Receitas com Investimentos', 'Receitas com Investimentos', 'Receita', 'acc_invest','corretora');
    if (ok(10)) emit(iso(y,m,10), 1850, 'Aluguel apt. Trindade', 'Inquilino João', 'Aluguéis Recebidos', 'Receitas com Imóveis', 'Receitas com Imóveis', 'Receita', 'acc_cc_itau','transfer');
    if (m===4 && y===2026 && ok(30)) emit(iso(y,m,30), 1280, 'Restituição IR 2025', 'Receita Federal', 'Restituições', 'Outras Receitas', 'Outras Receitas', 'Receita', 'acc_cc_itau','transfer');

    // DESPESAS DOMÉSTICAS
    if (ok(3))  emit(iso(y,m,3),  -2150, 'Aluguel apt.', 'Imobiliária Petrópolis', 'Aluguel', 'Gastos com Moradia', 'Despesas Domésticas', 'Despesa', 'acc_cc_itau','debit');
    if (ok(7))  emit(iso(y,m,7),  -180, 'Condomínio', 'Síndico Pro', 'Condomínio', 'Gastos com Moradia', 'Despesas Domésticas', 'Despesa', 'acc_cc_itau','debit');
    if (ok(15)) emit(iso(y,m,15), -r2(between(180,320)), 'Conta de luz', 'Celesc', 'Energia', 'Gastos com Moradia', 'Despesas Domésticas', 'Despesa', 'acc_cc_itau','debit');
    if (ok(15)) emit(iso(y,m,15), -r2(between(85,145)), 'Conta de água', 'Casan', 'Água', 'Gastos com Moradia', 'Despesas Domésticas', 'Despesa', 'acc_cc_itau','debit');
    if (ok(20)) emit(iso(y,m,20), -129.90, 'Internet 600 megas', 'Vivo Fibra', 'Internet', 'Gastos com Moradia', 'Despesas Domésticas', 'Despesa', 'acc_cc_itau','debit');
    if (ok(10)) emit(iso(y,m,10), -480, 'Plano de saúde', 'Unimed', 'Plano de Saúde', 'Gastos com Saúde', 'Despesas Domésticas', 'Despesa', 'acc_cc_itau','debit');
    if (ok(2))  emit(iso(y,m,2), -430, 'Mensalidade Alura', 'Alura', 'Cursos online', 'Gastos com Educação', 'Despesas Domésticas', 'Despesa', 'acc_cred_itau','credit_card');
    [4,11,18,25].forEach(d => { if (ok(d)) emit(iso(y,m,d), -180, 'Diarista', 'Maria (diarista)', 'Diarista', 'Gastos com Serviços Domésticos', 'Despesas Domésticas', 'Despesa', 'acc_cc_itau','pix'); });
    for (let i=0;i<Math.floor(between(1,4));i++){const d=Math.floor(between(2,27));if(ok(d)){const me=pickM('Despesas Domésticas','Gastos com Saúde','Farmácia');emit(iso(y,m,d),-r2(between(35,180)),me,me,'Farmácia','Gastos com Saúde','Despesas Domésticas','Despesa','acc_cred_itau','credit_card');}}

    // ESTILO DE VIDA
    for (let i=0;i<Math.floor(between(4,8));i++){const d=Math.floor(between(2,28));if(ok(d)){const me=pickM('Estilo de Vida','Gastos com Alimentação','Mercado');emit(iso(y,m,d),-r2(between(60,280)),me,me,'Mercado','Gastos com Alimentação','Estilo de Vida','Despesa','acc_cred_itau','credit_card');}}
    for (let i=0;i<Math.floor(between(2,6));i++){const d=Math.floor(between(2,28));if(ok(d)){const me=pickM('Estilo de Vida','Gastos com Alimentação','Restaurante');emit(iso(y,m,d),-r2(between(60,240)),me,me,'Restaurante','Gastos com Alimentação','Estilo de Vida','Despesa','acc_cred_itau','credit_card');}}
    for (let i=0;i<Math.floor(between(3,9));i++){const d=Math.floor(between(1,28));if(ok(d)){const me=pickM('Estilo de Vida','Gastos com Alimentação','Delivery');emit(iso(y,m,d),-r2(between(35,110)),me,me,'Delivery','Gastos com Alimentação','Estilo de Vida','Despesa','acc_cred_itau','credit_card');}}
    for (let i=0;i<Math.floor(between(4,11));i++){const d=Math.floor(between(1,28));if(ok(d)){const me=pickM('Estilo de Vida','Gastos com Alimentação','Padaria');emit(iso(y,m,d),-r2(between(8,38)),me,me,'Padaria','Gastos com Alimentação','Estilo de Vida','Despesa','acc_cred_nu','credit_card');}}
    for (let i=0;i<Math.floor(between(1,4));i++){const d=Math.floor(between(5,28));if(ok(d)){const me=pickM('Estilo de Vida','Gastos com Alimentação','Bar');emit(iso(y,m,d),-r2(between(80,320)),me,me,'Bar','Gastos com Alimentação','Estilo de Vida','Despesa','acc_cred_itau','credit_card');}}
    for (let i=0;i<Math.floor(between(0,4));i++){const d=Math.floor(between(5,28));if(ok(d)){const t=pick(['Cinema/Teatro','Eventos']);const me=pickM('Estilo de Vida','Gastos com Lazer',t);emit(iso(y,m,d),-r2(between(45,220)),me,me,t,'Gastos com Lazer','Estilo de Vida','Despesa','acc_cred_itau','credit_card');}}
    if (rand()<.55){const d=Math.floor(between(5,28));if(ok(d)){const t=pick(['Roupas','Calçados','Beleza']);const me=pickM('Estilo de Vida','Gastos com Vestuário',t);emit(iso(y,m,d),-r2(between(85,480)),me,me,t,'Gastos com Vestuário','Estilo de Vida','Despesa','acc_cred_itau','credit_card');}}
    if ((m===1||m===7||m===12) && rand()<.7) {
      if (ok(15)) emit(iso(y,m,15), -r2(between(800,1800)), 'Passagens aéreas', pick(['LATAM','Gol','Azul']), 'Passagens', 'Gastos com Viagens', 'Estilo de Vida', 'Despesa', 'acc_cred_itau','credit_card');
      if (ok(15)) emit(iso(y,m,15), -r2(between(450,1500)), 'Hospedagem', pick(['Booking','Airbnb']), 'Hospedagem', 'Gastos com Viagens', 'Estilo de Vida', 'Despesa', 'acc_cred_itau','credit_card');
    }

    // TRANSPORTE
    for (let i=0;i<Math.floor(between(2,4));i++){const d=Math.floor(between(2,28));if(ok(d)){const me=pickM('Transporte','Gastos com Veículo','Combustível');emit(iso(y,m,d),-r2(between(150,280)),me,me,'Combustível','Gastos com Veículo','Transporte','Despesa','acc_cred_itau','credit_card');}}
    for (let i=0;i<Math.floor(between(4,13));i++){const d=Math.floor(between(1,28));if(ok(d)){const app=pick(['Uber','99']);emit(iso(y,m,d),-r2(between(12,78)),app,app,app,'Apps de transporte','Transporte','Despesa','acc_cred_nu','credit_card');}}
    if (rand()<.15){const d=Math.floor(between(5,28));if(ok(d))emit(iso(y,m,d),-r2(between(280,1200)),'Revisão veicular','Oficina do Pedro','Manutenção','Gastos com Veículo','Transporte','Despesa','acc_cc_itau','pix');}
    if (m===1 && ok(20)) emit(iso(y,m,20), -1450, 'IPVA 2026', 'DETRAN-SC', 'IPVA', 'Gastos com Veículo', 'Transporte', 'Despesa', 'acc_cc_itau','debit');

    // SEGUROS
    if (ok(15)) emit(iso(y,m,15), -280, 'Seguro Auto', 'Porto Seguro', 'Auto', 'Seguro Auto', 'Seguros', 'Despesa', 'acc_cc_itau','debit');
    if (ok(15)) emit(iso(y,m,15), -200, 'Seguro de Vida', 'Bradesco Vida', 'Vida', 'Seguro de Vida', 'Seguros', 'Despesa', 'acc_cc_itau','debit');
    [3,4,5,6].forEach(mm => { if (m===mm && ok(10)) emit(iso(y,m,10), -178, `Seguro Residencial (${mm-2}/4)`, 'Itaú Seguros', 'Residencial', 'Seguro Residencial', 'Seguros', 'Despesa', 'acc_cred_itau','credit_card'); });

    // ASSINATURAS
    if (ok(2))  emit(iso(y,m,2),  -55, 'Netflix', 'Netflix', 'Netflix', 'Streaming de vídeo', 'Assinaturas Digitais', 'Despesa', 'acc_cred_itau','credit_card');
    if (ok(2))  emit(iso(y,m,2), -34.90, 'Spotify Family', 'Spotify Family', 'Spotify', 'Streaming de música', 'Assinaturas Digitais', 'Despesa', 'acc_cred_itau','credit_card');
    if (ok(12)) emit(iso(y,m,12), -109, 'ChatGPT Plus', 'OpenAI', 'ChatGPT', 'Produtividade / IA', 'Assinaturas Digitais', 'Despesa', 'acc_cred_itau','credit_card');
    if (ok(20)) emit(iso(y,m,20), -34.90, 'iCloud 200GB', 'Apple iCloud', 'iCloud', 'Produtividade / IA', 'Assinaturas Digitais', 'Despesa', 'acc_cred_itau','credit_card');
    if ((m===6||m===7||m===8||m===12) && ok(15)) emit(iso(y,m,15), -27.90, 'Disney+', 'Disney Plus', 'Disney+', 'Streaming de vídeo', 'Assinaturas Digitais', 'Despesa', 'acc_cred_itau','credit_card');

    // JUROS
    if (ok(10)) emit(iso(y,m,10), -540, 'Juros Financ. Imobiliário', 'Itaú Habitação', 'Financiamento Imobiliário', 'Juros de financiamento', 'Juros e Encargos', 'Despesa', 'acc_cc_itau','debit');
    if (ok(20)) emit(iso(y,m,20), -72,  'Juros Empréstimo Pessoal', 'Banco Inter', 'Empréstimo Pessoal', 'Juros de empréstimo', 'Juros e Encargos', 'Despesa', 'acc_cc_inter','debit');
    if (ok(1))  emit(iso(y,m,1),  -32, 'Tarifa pacote serviços', 'Banco Itaú', 'Tarifas', 'Tarifas bancárias', 'Juros e Encargos', 'Despesa', 'acc_cc_itau','debit');
    if (rand()<.2 && ok(15)) emit(iso(y,m,15), -r2(between(15,80)), 'IOF/TED', 'Banco Itaú', 'Tarifas', 'Tarifas bancárias', 'Juros e Encargos', 'Despesa', 'acc_cc_itau','debit');

    // INVESTIMENTOS (saída)
    if (ok(25)) emit(iso(y,m,25), -1500, 'Aporte CDB Inter', 'Banco Inter', 'CDB', 'Ativos Financeiros', 'Investimentos', 'Investimento', 'acc_reserva','transfer');
    if (ok(25)) emit(iso(y,m,25), -1000, 'Aporte ações XP', 'XP Investimentos', 'Ações', 'Ativos Financeiros', 'Investimentos', 'Investimento', 'acc_invest','transfer');
    if (ok(10)) emit(iso(y,m,10), -1280, 'Amortização Financ. Imobiliário', 'Itaú Habitação', 'Imóveis', 'Imóveis', 'Investimentos', 'Investimento', 'acc_cc_itau','debit');
    if (ok(20)) emit(iso(y,m,20), -288, 'Amortização Empréstimo Inter', 'Banco Inter', 'Amortização', 'Amortizações', 'Investimentos', 'Investimento', 'acc_cc_inter','debit');

    // COMPENSAÇÕES
    if ((idx===10||idx===TODAY_IDX) && ok(28)) emit(iso(y,m,28), 800, 'Resgate Reserva Emergência', 'Banco Inter', 'Resgate de Reserva', 'Compensações de Caixa', 'Compensações', 'Compensação', 'acc_cc_itau','transfer');
    if (idx===6 && ok(20)) emit(iso(y,m,20), 3500, 'Crédito pessoal pré-aprovado', 'Banco Itaú', 'Crédito Tomado', 'Compensações de Caixa', 'Compensações', 'Compensação', 'acc_cc_itau','transfer');

    // DOAÇÕES
    if (ok(10)) emit(iso(y,m,10), -100, 'Doação mensal', 'Médicos Sem Fronteiras', 'ONG', 'Doações e Filantropia', 'Doações', 'Doação', 'acc_cc_itau','debit');
    if (rand()<.25) emit(iso(y,m,Math.floor(between(5,25))), -r2(between(50,250)), 'Ajuda família', 'Familiar', 'Pessoa física', 'Doações e Filantropia', 'Doações', 'Doação', 'acc_cc_itau','pix');

    // PARCELAMENTOS GRANDES
    if (y===2026 && m>=1 && m<=12 && ok(10)) emit(iso(y,m,10), -500, `Notebook Lenovo (${m}/12)`, 'Mercado Livre', 'Eletrônicos', 'Gastos com Lar e Mobiliário', 'Estilo de Vida', 'Despesa', 'acc_cred_itau','credit_card', { installments: { current: m, total: 12 }});
    if (y===2026 && m>=3 && m<=8 && ok(15)) emit(iso(y,m,15), -380, `Geladeira Brastemp (${m-2}/6)`, 'Magazine Luiza', 'Eletrodomésticos', 'Gastos com Lar e Mobiliário', 'Estilo de Vida', 'Despesa', 'acc_cred_itau','credit_card', { installments: { current: m-2, total: 6 }});
  });

  const debts = [
    { id:'fin_imob', name:'Financiamento Imobiliário', creditor:'Itaú Habitação', contracted_total:240000, contracted_date:'2024-01-10', current_balance:198400, monthly_installment:1820, interest_monthly:540, amortization_monthly:1280, installments_remaining:168, interest_rate_aa:'9,8% a.a.', asset_lien:'Apartamento Trindade' },
    { id:'emp_inter', name:'Empréstimo Pessoal', creditor:'Banco Inter', contracted_total:12000, contracted_date:'2025-08-15', current_balance:5020, monthly_installment:360, interest_monthly:72, amortization_monthly:288, installments_remaining:14, interest_rate_aa:'24% a.a.', asset_lien:null }
  ];
  const goals = [
    { id:'g1', name:'iFood',                level:'Empresa', limit:250, period:'monthly' },
    { id:'g2', name:'Uber',                 level:'Empresa', limit:300, period:'monthly' },
    { id:'g3', name:'Restaurante',          level:'Tipo',    limit:350, period:'monthly' },
    { id:'g4', name:'Bar',                  level:'Tipo',    limit:400, period:'monthly' },
    { id:'g5', name:'Mercado',              level:'Tipo',    limit:800, period:'monthly' },
    { id:'g6', name:'Assinaturas Digitais', level:'Macro',   limit:220, period:'monthly' }
  ];

  return { meta:{ today: TODAY, today_month_idx: TODAY_IDX, months }, accounts, transactions: txs, debts, goals, taxonomy: tax };
})();

console.log(`[DATA] ${window.DATA.transactions.length} transações em ${window.DATA.meta.months.length} meses`);
