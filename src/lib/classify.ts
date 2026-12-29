// Descobre sozinho a categoria de um gasto, usando várias pistas, da mais confiável para a menos:
//   1. CNPJ da loja -> ramo de atividade (CNAE) no cadastro da Receita
//   2. MCC -> o "tipo de loja" que a maquininha informa para a operadora do cartão
//   3. a categoria que a Pluggy sugeriu
//   4. palavras na descrição do extrato ("AUTO CENTER", "FARMACIA"...)
// Analogia: é como identificar uma pessoa. O CNPJ é a carteira de identidade, o MCC é o crachá,
// e a descrição é só o apelido.

import { guessCategory } from './categories';
import { normalize } from './format';

export type CatSource = 'cnpj' | 'mcc' | 'banco' | 'texto';

export const SOURCE_TEXT: Record<CatSource, string> = {
  cnpj: 'pelo ramo de atividade do CNPJ',
  mcc: 'pelo tipo de loja informado na maquininha',
  banco: 'pela categoria informada na conexão com o banco',
  texto: 'pelas palavras da descrição',
};

export type Classified = { category: string; source: CatSource; detail: string | null };

export type Clues = {
  description: string;
  pluggyCategory?: string | null;
  cnae?: string | null;
  mcc?: string | null;
};

type Entry = [string, string, string]; // [começo do código, categoria, nome do tipo]

// ---------- CNAE (ramo de atividade da empresa) ----------
// Vale o começo mais comprido que bater: '4771704' ganha de '4771'.
const CNAE: Entry[] = [
  ['4520005', 'veiculo', 'Lavagem de veículo'],
  ['4520', 'veiculo', 'Oficina e manutenção'],
  ['4530', 'veiculo', 'Peças e acessórios'],
  ['4541', 'veiculo', 'Motos e peças'],
  ['4543', 'veiculo', 'Oficina de moto'],
  ['4511', 'veiculo', 'Loja de veículos'],
  ['2212', 'veiculo', 'Pneus'],
  ['4731', 'transporte', 'Combustível'],
  ['5223', 'transporte', 'Estacionamento'],
  ['5221', 'transporte', 'Pedágio'],
  ['4912', 'transporte', 'Trem e metrô'],
  ['4921', 'transporte', 'Ônibus'],
  ['4922', 'transporte', 'Ônibus'],
  ['4923', 'transporte', 'Táxi'],
  ['7711', 'transporte', 'Aluguel de carro'],
  ['4711', 'alimentacao', 'Supermercado'],
  ['4712', 'alimentacao', 'Mercearia'],
  ['4691', 'alimentacao', 'Atacado de alimentos'],
  ['1091', 'alimentacao', 'Padaria'],
  ['4721', 'alimentacao', 'Padaria e frios'],
  ['4722', 'alimentacao', 'Açougue'],
  ['4723', 'alimentacao', 'Bebidas'],
  ['4724', 'alimentacao', 'Hortifruti'],
  ['4729', 'alimentacao', 'Loja de alimentos'],
  ['5611', 'alimentacao', 'Restaurante ou lanchonete'],
  ['5612', 'alimentacao', 'Comida de rua'],
  ['5620', 'alimentacao', 'Refeições prontas'],
  ['351', 'contas', 'Energia elétrica'],
  ['352', 'contas', 'Gás'],
  ['3600', 'contas', 'Água'],
  ['3701', 'contas', 'Esgoto'],
  ['61', 'contas', 'Telefone e internet'],
  ['6810', 'moradia', 'Aluguel de imóvel'],
  ['6821', 'moradia', 'Imobiliária'],
  ['6822', 'moradia', 'Imobiliária'],
  ['8112', 'moradia', 'Condomínio'],
  ['4741', 'moradia', 'Tintas'],
  ['4742', 'moradia', 'Material elétrico'],
  ['4743', 'moradia', 'Vidros'],
  ['4744', 'moradia', 'Material de construção'],
  ['4771704', 'compras', 'Pet e veterinário'],
  ['4771', 'saude', 'Farmácia'],
  ['4773', 'saude', 'Artigos médicos'],
  ['4774', 'saude', 'Ótica'],
  ['6550', 'saude', 'Plano de saúde'],
  ['86', 'saude', 'Médico, dentista ou exame'],
  ['9313', 'saude', 'Academia'],
  ['8591', 'saude', 'Aula de esporte'],
  ['7500', 'compras', 'Pet e veterinário'],
  ['9602', 'cuidados', 'Salão ou barbearia'],
  ['4772', 'cuidados', 'Perfumaria e cosméticos'],
  ['85', 'estudos', 'Curso ou escola'],
  ['4761001', 'estudos', 'Livraria'],
  ['4761', 'compras', 'Papelaria'],
  ['5914', 'lazer', 'Cinema'],
  ['5911', 'lazer', 'Filmes e séries'],
  ['90', 'lazer', 'Shows e teatro'],
  ['91', 'lazer', 'Museus e parques'],
  ['931', 'lazer', 'Esporte'],
  ['932', 'lazer', 'Diversão'],
  ['5510', 'lazer', 'Hotel'],
  ['5590', 'lazer', 'Hospedagem'],
  ['5111', 'lazer', 'Passagem aérea'],
  ['7911', 'lazer', 'Agência de viagem'],
  ['7912', 'lazer', 'Agência de viagem'],
  ['4713', 'compras', 'Loja de departamentos'],
  ['4751', 'compras', 'Informática'],
  ['4752', 'compras', 'Celular e telefonia'],
  ['4753', 'compras', 'Eletrodomésticos'],
  ['4754', 'compras', 'Móveis e decoração'],
  ['4755', 'compras', 'Cama, mesa e banho'],
  ['4756', 'compras', 'Instrumentos musicais'],
  ['4759', 'compras', 'Artigos para casa'],
  ['4763', 'compras', 'Esporte e brinquedos'],
  ['4781', 'compras', 'Roupas'],
  ['4782', 'compras', 'Calçados e bolsas'],
  ['4783', 'compras', 'Joias e relógios'],
  ['4785', 'compras', 'Usados'],
  ['4789004', 'compras', 'Pet e veterinário'],
  ['4789', 'compras', 'Outras lojas'],
  ['8411', 'taxas', 'Órgão público'],
];

// ---------- MCC (tipo de loja no cartão) ----------
const MCC: Record<string, [string, string]> = {};
const mcc = (codes: number[], category: string, detail: string) => codes.forEach((c) => { MCC[String(c).padStart(4, '0')] = [category, detail]; });
mcc([7531, 7534, 7535, 7538, 7549], 'veiculo', 'Oficina e manutenção');
mcc([5013, 5531, 5532, 5533], 'veiculo', 'Peças e acessórios');
mcc([7542], 'veiculo', 'Lavagem de veículo');
mcc([5511, 5521, 5571], 'veiculo', 'Loja de veículos');
mcc([5541, 5542, 5552], 'transporte', 'Combustível');
mcc([7523], 'transporte', 'Estacionamento');
mcc([4784], 'transporte', 'Pedágio');
mcc([4121], 'transporte', 'Táxi ou aplicativo');
mcc([4111, 4112, 4131], 'transporte', 'Ônibus, trem ou metrô');
mcc([7512, 7513, 7519], 'transporte', 'Aluguel de carro');
mcc([5411], 'alimentacao', 'Supermercado');
mcc([5422], 'alimentacao', 'Açougue');
mcc([5462], 'alimentacao', 'Padaria');
mcc([5441, 5451, 5499, 5921], 'alimentacao', 'Loja de alimentos');
mcc([5811, 5812, 5813, 5814], 'alimentacao', 'Restaurante ou lanchonete');
mcc([4814], 'contas', 'Telefone e internet');
mcc([4900], 'contas', 'Luz, água ou gás');
mcc([6513], 'moradia', 'Aluguel de imóvel');
mcc([5200, 5211, 5231, 5251], 'moradia', 'Material de construção');
mcc([5122, 5912], 'saude', 'Farmácia');
mcc([5976, 5047], 'saude', 'Artigos médicos');
mcc([8011, 8021, 8031, 8041, 8042, 8043, 8049, 8050, 8062, 8071, 8099], 'saude', 'Médico, dentista ou exame');
mcc([7997], 'saude', 'Academia ou clube');
mcc([7230, 7298], 'cuidados', 'Salão ou barbearia');
mcc([5977], 'cuidados', 'Perfumaria e cosméticos');
mcc([8211, 8220, 8241, 8244, 8249, 8299, 8351], 'estudos', 'Curso ou escola');
mcc([5942], 'estudos', 'Livraria');
mcc([5815, 5816, 5817, 5818], 'lazer', 'Aplicativos e assinaturas');
mcc([7832, 7841], 'lazer', 'Cinema e filmes');
mcc([7911, 7922, 7929, 7932, 7933, 7941, 7991, 7992, 7994, 7996, 7998, 7999], 'lazer', 'Diversão');
mcc([7995], 'lazer', 'Apostas');
mcc([7011], 'lazer', 'Hotel');
mcc([4511], 'lazer', 'Passagem aérea');
mcc([4722], 'lazer', 'Agência de viagem');
mcc([742, 5995], 'compras', 'Pet e veterinário');
mcc([5300, 5309, 5310, 5311, 5331, 5399], 'compras', 'Loja de departamentos');
mcc([5262, 5964], 'compras', 'Loja online');
mcc([5611, 5621, 5631, 5641, 5651, 5655, 5691, 5699], 'compras', 'Roupas');
mcc([5661], 'compras', 'Calçados e bolsas');
mcc([5712, 5713, 5714, 5719], 'compras', 'Móveis e decoração');
mcc([5722], 'compras', 'Eletrodomésticos');
mcc([5732, 5734, 5045, 4812], 'compras', 'Eletrônicos');
mcc([5941, 5945], 'compras', 'Esporte e brinquedos');
mcc([5943], 'compras', 'Papelaria');
mcc([5944, 5947, 5992], 'compras', 'Presentes');
mcc([9211, 9222, 9311, 9399], 'taxas', 'Órgão público');

// ---------- Categoria da Pluggy (vem em inglês) ----------
const PLUGGY: Record<string, [string, string | null]> = {
  'vehicle maintenance': ['veiculo', 'Oficina e manutenção'],
  'vehicle ownership taxes and fees': ['veiculo', 'IPVA e licenciamento'],
  'traffic tickets': ['veiculo', 'Multa'],
  'vehicle insurance': ['veiculo', 'Seguro do veículo'],
  'vehicle financing': ['veiculo', 'Financiamento do veículo'],
  'gas stations': ['transporte', 'Combustível'],
  transportation: ['transporte', null],
  automotive: ['transporte', null],
  housing: ['moradia', null],
  parking: ['transporte', 'Estacionamento'],
  'tolls and in vehicle payment': ['transporte', 'Pedágio'],
  'taxi and ride hailing': ['transporte', 'Táxi ou aplicativo'],
  'public transportation': ['transporte', 'Ônibus, trem ou metrô'],
  'car rental': ['transporte', 'Aluguel de carro'],
  groceries: ['alimentacao', 'Supermercado'],
  'food and drinks': ['alimentacao', null],
  'eating out': ['alimentacao', 'Restaurante ou lanchonete'],
  'food delivery': ['alimentacao', 'Entrega de comida'],
  rent: ['moradia', 'Aluguel de imóvel'],
  'urban land and building tax': ['moradia', 'IPTU'],
  houseware: ['compras', 'Artigos para casa'],
  utilities: ['contas', null],
  water: ['contas', 'Água'],
  electricity: ['contas', 'Energia elétrica'],
  gas: ['contas', 'Gás'],
  telecommunications: ['contas', 'Telefone e internet'],
  internet: ['contas', 'Telefone e internet'],
  mobile: ['contas', 'Telefone e internet'],
  tv: ['contas', 'TV'],
  pharmacy: ['saude', 'Farmácia'],
  dentist: ['saude', 'Dentista'],
  optometry: ['saude', 'Ótica'],
  healthcare: ['saude', null],
  'hospital clinics and labs': ['saude', 'Médico, dentista ou exame'],
  'gyms and fitness centers': ['saude', 'Academia'],
  'sports practice': ['saude', 'Aula de esporte'],
  wellness: ['cuidados', null],
  'wellness and fitness': ['saude', null],
  education: ['estudos', 'Curso ou escola'],
  'online courses': ['estudos', 'Curso ou escola'],
  university: ['estudos', 'Faculdade'],
  school: ['estudos', 'Curso ou escola'],
  bookstore: ['estudos', 'Livraria'],
  'digital services': ['lazer', 'Aplicativos e assinaturas'],
  'video streaming': ['lazer', 'Filmes e séries'],
  'music streaming': ['lazer', 'Música'],
  gaming: ['lazer', 'Jogos'],
  tickets: ['lazer', 'Ingressos'],
  leisure: ['lazer', null],
  travel: ['lazer', 'Viagem'],
  accommodation: ['lazer', 'Hotel'],
  'airport and airlines': ['lazer', 'Passagem aérea'],
  'bus tickets': ['lazer', 'Passagem de ônibus'],
  gambling: ['lazer', 'Apostas'],
  lottery: ['lazer', 'Loteria'],
  'online bet': ['lazer', 'Apostas'],
  shopping: ['compras', null],
  'online shopping': ['compras', 'Loja online'],
  electronics: ['compras', 'Eletrônicos'],
  clothing: ['compras', 'Roupas'],
  'pet supplies and vet': ['compras', 'Pet e veterinário'],
  'kids and toys': ['compras', 'Esporte e brinquedos'],
  'sports goods': ['compras', 'Esporte e brinquedos'],
  'office supplies': ['compras', 'Papelaria'],
  taxes: ['taxas', 'Imposto'],
  'income taxes': ['taxas', 'Imposto'],
  'tax on financial operations': ['taxas', 'IOF'],
  'bank fees': ['taxas', 'Tarifa do banco'],
  'account fees': ['taxas', 'Tarifa do banco'],
  'credit card fees': ['taxas', 'Tarifa do cartão'],
  'late payment and overdraft costs': ['taxas', 'Juros e multa'],
  'interests charged': ['taxas', 'Juros e multa'],
};

// ---------- Palavras da descrição que a lista antiga não conhecia ----------
// Sem exigir o fim da palavra nas mais longas, porque o cartão costuma grudar tudo ("OFICINADOZE").
const WORDS: [RegExp, string, string][] = [
  [/\b(auto ?pecas|moto ?pecas|acessorios automotivos)/, 'veiculo', 'Peças e acessórios'],
  [/\b(oficina|mecanica|auto ?center|auto ?eletric[ao]|auto ?mecanica|funilaria|martelinho|alinhamento|balanceamento|troca de oleo|retifica)/, 'veiculo', 'Oficina e manutenção'],
  [/\b(borracharia|borracheiro|pneus?\b)/, 'veiculo', 'Pneus'],
  [/\b(lava ?jato|lava ?rapido|estetica automotiva)/, 'veiculo', 'Lavagem de veículo'],
  [/\b(ipva|licenciamento|detran)\b/, 'veiculo', 'IPVA e licenciamento'],
  [/\b(barbearia|barbeiro|cabeleireir[oa]|manicure|salao de beleza|estetica)/, 'cuidados', 'Salão ou barbearia'],
  [/\b(taxa (de )?custodia|custodia b3|taxa b3|emolumentos|come cotas|irrf)\b/, 'taxas', 'Custo de investimento'],
  [/\b(iof|anuidade|tarifa|juros)\b/, 'taxas', 'Tarifa ou juros'],
];

// Empresas que só "passam" o pagamento. O nome delas não diz o que foi comprado.
const MARKETPLACE = /\bmercado ?livre\b|\bmercadolivre\b/;
const PAYMENT_BRANDS = /\b(mercado ?livre|mercado ?pago|pag ?seguro|pagbank)\b/g;

function byCnae(code: string | null | undefined): [string, string] | null {
  const c = cnaeDigits(code);
  if (!c) return null;
  let best: Entry | null = null;
  for (const e of CNAE) if (c.startsWith(e[0]) && (!best || e[0].length > best[0].length)) best = e;
  return best ? [best[1], best[2]] : null;
}

/** CNAE sempre com 7 números. Alguns serviços mandam como número e perdem o zero da frente. */
export function cnaeDigits(code: string | number | null | undefined): string | null {
  const d = String(code ?? '').replace(/\D/g, '');
  return d && Number(d) > 0 ? d.padStart(7, '0') : null;
}

function byMcc(code: string | null | undefined): [string, string] | null {
  const d = String(code ?? '').replace(/\D/g, '');
  if (!d) return null;
  const n = Number(d);
  if (n >= 3000 && n <= 3350) return ['lazer', 'Passagem aérea'];
  if (n >= 3351 && n <= 3500) return ['transporte', 'Aluguel de carro'];
  if (n >= 3501 && n <= 3999) return ['lazer', 'Hotel'];
  return MCC[d.padStart(4, '0')] ?? null;
}

/** Junta as pistas e devolve a categoria, de onde ela veio e o tipo de loja. null = não deu para saber. */
export function classify(c: Clues): Classified | null {
  // Fatura e transferência vêm primeiro: não são gasto novo, seja qual for a empresa.
  const basic = guessCategory(c.pluggyCategory ?? null, c.description);
  if (basic === 'fatura' || basic === 'transferencia') return { category: basic, source: 'texto', detail: null };

  const cnae = byCnae(c.cnae);
  if (cnae) return { category: cnae[0], source: 'cnpj', detail: cnae[1] };
  const m = byMcc(c.mcc);
  if (m) return { category: m[0], source: 'mcc', detail: m[1] };

  const text = normalize(c.description);
  const clean = text.replace(PAYMENT_BRANDS, ' ').replace(/\s+/g, ' ').trim();
  for (const [re, category, detail] of WORDS) if (re.test(clean)) return { category, source: 'texto', detail };

  const p = PLUGGY[normalize(c.pluggyCategory ?? '')];
  if (p) return { category: p[0], source: 'banco', detail: p[1] };

  const byText = guessCategory(null, clean);
  if (byText) return { category: byText, source: 'texto', detail: null };
  if (MARKETPLACE.test(text)) return { category: 'compras', source: 'texto', detail: 'Loja online' };
  return null;
}

// ---------- CNPJ ----------

/** Confere os dois dígitos verificadores. Aceita também o CNPJ novo, com letras. */
export function isCnpj(v: string): boolean {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(v) || /^(.)\1{13}$/.test(v)) return false;
  const val = (ch: string) => ch.charCodeAt(0) - 48;
  const dv = (s: string) => {
    let w = 2;
    let t = 0;
    for (let i = s.length - 1; i >= 0; i--) {
      t += val(s[i]) * w;
      w = w === 9 ? 2 : w + 1;
    }
    const r = t % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(v.slice(0, 12));
  return v.slice(12) === `${d1}${dv(v.slice(0, 12) + d1)}`;
}

export function cleanCnpj(v: string | null | undefined): string | null {
  const s = (v ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  return isCnpj(s) ? s : null;
}

/** Procura um CNPJ: primeiro nos campos próprios, depois escrito no meio da descrição. CPF nunca passa. */
export function findCnpj(fields: (string | null | undefined)[], description: string): string | null {
  for (const f of fields) {
    const c = cleanCnpj(f);
    if (c) return c;
  }
  const found = description.match(/\b[0-9A-Z]{2}\.?[0-9A-Z]{3}\.?[0-9A-Z]{3}\/?[0-9A-Z]{4}-?\d{2}\b/gi) ?? [];
  for (const f of found) {
    const c = cleanCnpj(f);
    if (c) return c;
  }
  return null;
}

export function formatCnpj(c: string): string {
  return `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}`;
}
