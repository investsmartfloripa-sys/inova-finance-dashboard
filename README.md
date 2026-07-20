# Dashboard Financeiro Pessoal — código-fonte

Mockup interativo do dashboard financeiro (PF, fluxo de caixa).

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | Estrutura HTML das 4 abas (Panorama, Gastos, Receita, Dívidas) |
| `styles.css` | Todos os estilos (light minimalista, grid 7:3, termômetro, filtros, etc) |
| `data_generator.js` | Gerador determinístico de dados dummy (36 meses × ~2.400 transações) que popula `window.DATA` |
| `dashboard.js` | Toda a lógica: agregações, gráficos Chart.js, drill-down hbar↔pie sincronizado, filtros, KPIs, metas |
| `dummy_data.json` | Base gerada exportada em JSON (referência estática) |

## Como abrir

Simples: abrir `index.html` no navegador (Chrome/Firefox/Safari). Não precisa de servidor local — mas se o browser bloquear alguma coisa por CORS, rode um servidor simples:

```bash
python3 -m http.server 8000
# depois abre http://localhost:8000
```

## Dependência externa

Só usa **Chart.js v4** via CDN (já incluído no `<head>` do `index.html`). Nenhum framework, nenhum build step, JS/CSS vanilla.

## Estrutura da UI

- **Aba Panorama**: KPIs de saldo + fluxo de caixa + composição + drill-down + timeline futura + últimas transações + placeholder de chat IA
- **Aba Gastos**: gráfico principal stacked mensal com previsão futura + 6 KPIs em grid 2×3 + hbar termômetro (média vs atual) sincronizado com pizza + área de metas com busca
- **Aba Receita**: KPIs horizontais + evolução 12m stacked + origem da renda
- **Aba Dívidas**: KPIs + projeção do saldo devedor + cards dos contratos ativos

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

Grupos:
- **Receita**: entrada que aumenta patrimônio líquido (salário, dividendos, aluguel recebido)
- **Despesa**: saída que consome (consumo, juros, tarifas)
- **Investimento**: aporte / amortização (dinheiro que muda de forma, não some)
- **Compensação**: resgate ou crédito tomado (entrada não-receita)
- **Doação**: saída sem contrapartida

## Estados globais (dashboard.js)

- `drillPath`: caminho da boneca russa no drill-down (ex: `['Estilo de Vida', 'Gastos com Alimentação']`)
- `filterState`: filtro de período ativo (Hoje/7d/Esse mês/3m/6m/90d/Esse ano/12m)
- `chartToggles`: toggles da previsão futura (recorrentes/metas/receita) + horizonte (0/3/6/12/24 meses)
- `legendState`: quais macros estão visíveis no gráfico principal

## Integração Open Finance

Hoje o dashboard consome `window.DATA` gerado localmente. Pra plugar em dados reais (via Pluggy), substitua `data_generator.js` por um fetch que popula `window.DATA` com a mesma shape.

## Contato

Arthur Borba — investsmart.floripa@gmail.com
