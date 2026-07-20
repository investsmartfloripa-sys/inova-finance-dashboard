# Dashboard Financeiro Pessoal — código-fonte

Mockup interativo do dashboard financeiro (PF, construção de patrimônio).
Conceito-espinha: **receita − despesa = capacidade de poupança → investimento → renda passiva → independência**.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | Estrutura das 4 abas (Panorama, Gastos, Receita, Dívidas) + filtro de período global no header |
| `styles.css` | Estilos (tokens light/dark, hero metrics, mobile-first, estados vazios) |
| `data_generator.js` | Gerador determinístico de dados dummy (36 meses × ~2.400 transações) que popula `window.DATA` |
| `dashboard.js` | Toda a lógica: agregações, gráficos Chart.js, KPIs, insights, simulador, tema |
| `dummy_data.json` | Base gerada exportada em JSON (referência estática) |

## Como abrir

Abrir `index.html` no navegador. Deep-links: `#gastos`, `#receita`, `#dividas` abrem direto na aba.
Tema segue o sistema (ou toggle no header, persistido em localStorage).

## Estrutura da UI

- **Panorama**: HERO taxa de poupança (com gauge por faixa) + KPIs de suporte + insights automáticos + patrimônio líquido 12m + runway da reserva de emergência + fluxo de caixa diário + composição de saídas + últimas transações + despesas futuras contratadas + chat IA
- **Gastos**: gráfico temporal com previsão futura (recorrentes/metas/linha de receita, horizonte 0-24m) + 6 KPIs + drill-down hbar↔pizza sincronizado + metas de gasto
- **Receita**: HERO crescimento real vs IPCA (6m vs 6m) + % renda passiva + índice de independência (renda passiva ÷ custo de vida) + evolução 12m com linha de inflação + recorrente vs pontual + volatilidade
- **Dívidas**: HERO custo médio ponderado da dívida vs CDI + trajetória do saldo + juros restantes contratados + simulador de amortização (amortizar vs investir) + cards de contratos

## Filtro global

O seletor de período no header (Mês / 3m / 6m / 12m) comanda Panorama, Gastos e Receita.
Dívidas é visão de estoque (não filtra).

## Dependência externa

Só **Chart.js v4** via CDN. Nenhum framework, nenhum build step, JS/CSS vanilla.

## Modelo de dados

Cada transação em `window.DATA.transactions` tem:

```js
{
  id: 'tx_00123',
  date: '2026-05-03',
  amount: -87.40,           // negativo = saída, positivo = entrada
  description: 'ANGELONI 1234',
  merchant: 'Angeloni',
  type: 'Mercado',
  category: 'Gastos com Alimentação',
  macro: 'Estilo de Vida',
  group: 'Despesa',         // Receita / Despesa / Investimento / Compensação / Doação
  account: 'acc_cred_itau',
  payment_method: 'credit_card',
  installments: { current: 5, total: 12 } // opcional
}
```

Grupos (o coração do modelo — permite calcular poupança de verdade):
- **Receita**: entrada que aumenta patrimônio líquido (salário, dividendos, aluguel recebido)
- **Despesa**: saída que consome (consumo, juros, tarifas)
- **Investimento**: aporte / amortização (dinheiro que muda de forma, não some)
- **Compensação**: resgate ou crédito tomado (entrada não-receita)
- **Doação**: saída sem contrapartida

Taxa de poupança = (Receita − Despesa − Doação) ÷ Receita. Investimento **não** é gasto.

## Séries macro

IPCA mensal e CDI são séries dummy embutidas no `dashboard.js`.
Produção: API SGS/Banco Central (IPCA série 433) — mesma infra da pista 1 do site AZ.

## Integração Open Finance

Hoje o dashboard consome `window.DATA` gerado localmente. Pra plugar em dados reais (via Pluggy),
substitua `data_generator.js` por um fetch que popula `window.DATA` com a mesma shape.

## Contato

Arthur Borba — investsmart.floripa@gmail.com
