// Reconhece quando o dinheiro virou investimento (aporte) ou voltou dele (resgate).
// Analogia: comprar um título do Tesouro é trocar dinheiro por outra coisa que vale o mesmo.
// Sai da conta, mas não sai do seu patrimônio. Por isso não é gasto.

import { normalize } from './format';

export type MoveInput = { description: string; pluggy_category: string | null; type: 'DEBIT' | 'CREDIT' };

// Custos de investir (esses SÃO gasto de verdade)
const COSTS = /\b(taxa|tarifa|custodia|emolumentos|imposto|irrf|iof|come cotas|corretagem de)\b/;
// Dinheiro que o investimento rendeu: é entrada, não resgate
const INCOME = /\b(rendimentos?|juros|cupom|dividendos?|jcp|proventos?|amortizacao)\b/;

const PRODUCTS: [RegExp, string][] = [
  // "Tesouro Nacional" fica de fora de propósito: é quem recebe taxas do governo (GRU)
  [/\btesouro (direto|selic|ipca|prefixado|pre|renda|educa|reserva|igpm)/, 'Tesouro Direto'],
  [/\b(compra|venda|aplicacao|resgate|vencimento|liquidacao|investimento) (de |do |no |em )?(titulos? )?(de |do |no )?tesouro\b(?! nacional)/, 'Tesouro Direto'],
  [/\b(compra|venda|aplicacao|resgate|vencimento) (de |em )?(titulos? publicos?|ltn|lft|ntn ?[bf]?)\b/, 'Tesouro Direto'],
  [/\b(caixinhas?|cofrinhos?|porquinhos?|dinheiro guardado|guardar dinheiro|valor guardado)\b/, 'Dinheiro guardado'],
  [/\b(cdb|rdb)\b/, 'CDB'],
  [/\b(lci|lca)\b/, 'LCI ou LCA'],
  [/\b(debentures?|(compra|aplicacao|resgate|vencimento) (de |em )?(cri|cra))\b/, 'Renda fixa'],
  [/\b(aplicacao|resgate|aporte|investimento) (de |do |em |no )?(fundos?|fdo|fic|fia)\b/, 'Fundos'],
  [/\b(nota de corretagem|(compra|venda) (de |em )?(acoes|fiis?|etfs?)|liquidacao (de )?(bolsa|bovespa|b3)|operacoes em bolsa)\b/, 'Bolsa'],
  [/\b(aplicacao|resgate|investimento automatico)\b/, 'Aplicação'],
];

const PLUGGY: Record<string, string> = {
  investments: 'Aplicação',
  'automatic investment': 'Aplicação',
  'fixed income': 'Renda fixa',
  'mutual funds': 'Fundos',
  'variable income': 'Bolsa',
  pension: 'Previdência',
};

/** De onde saiu e para onde foi, como numa transferência: "XP → Tesouro Direto". No resgate, o contrário. */
export function moveRoute(type: 'DEBIT' | 'CREDIT', bank: string | null | undefined, detail: string | null | undefined): [string, string] {
  const account = bank || 'Conta';
  const target = detail || 'Investimentos';
  return type === 'CREDIT' ? [target, account] : [account, target];
}

/** Pela descrição do extrato. Devolve o tipo ("Tesouro Direto", "CDB"...) ou null se não for investimento. */
export function investmentByText(t: MoveInput): string | null {
  // Este é o nome de um título, não um pagamento de juros
  const d = normalize(t.description).replace('com juros semestrais', ' ');
  if (COSTS.test(d) || (t.type === 'CREDIT' && INCOME.test(d))) return null;
  for (const [re, label] of PRODUCTS) if (re.test(d)) return label;
  return null;
}

/** Pela categoria que a Pluggy sugeriu. Menos certa, então só vale quando não é transferência sua. */
export function investmentByBank(t: MoveInput): string | null {
  const d = normalize(t.description);
  if (COSTS.test(d) || (t.type === 'CREDIT' && INCOME.test(d))) return null;
  return PLUGGY[normalize(t.pluggy_category ?? '')] ?? null;
}
