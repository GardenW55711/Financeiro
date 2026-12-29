// Cores do app: fundo roxo escuro em degradê (assets/fundo.jpg) e painéis de vidro escuro por cima.
// Roxos inspirados no site da Cemiar; formas dos painéis e etiquetas, no Copy Haste.
export const C = {
  bg: '#0C0742', // igual ao topo da imagem de fundo, para o cabeçalho emendar sem linha
  solid: '#1A1160', // onde não pode ser transparente: barra de baixo, janelas
  card: 'rgba(15,9,70,0.52)', // tinta por cima do vidro fosco (ver Backdrop.tsx)
  control: 'rgba(255,255,255,0.07)', // campos, botões pequenos
  inset: 'rgba(255,255,255,0.05)', // blocos dentro de painéis
  line: 'rgba(190,182,255,0.20)',
  lineSoft: 'rgba(190,182,255,0.12)',
  track: 'rgba(255,255,255,0.10)',
  segBg: 'rgba(6,3,40,0.45)',
  segOn: 'rgba(255,255,255,0.16)',
  ink: '#FFFFFF',
  ink2: '#DDD9F7',
  muted: '#B7B1DF',
  faint: '#958FC4',
  // Roxo: "primary" é fundo de botão; "link" é o mesmo papel em texto e ícone
  primary: '#6158FF',
  link: '#B4ACFF',
  primaryInk: '#CFCAFF',
  primarySoft: 'rgba(125,112,255,0.20)',
  primaryLine: 'rgba(165,155,255,0.40)',
  // Verde: só para dinheiro que entra e o que está certo
  green: '#5CE0A8',
  greenDark: '#8CEFC4',
  greenSoft: 'rgba(92,224,168,0.14)',
  greenLine: 'rgba(92,224,168,0.35)',
  warn: '#FFB26B',
  warnDark: '#FFC790',
  warnSoft: 'rgba(255,170,90,0.14)',
  warnLine: 'rgba(255,170,90,0.35)',
  danger: '#FF9489',
  dangerSoft: 'rgba(255,120,110,0.15)',
  dangerLine: 'rgba(255,120,110,0.38)',
  dashed: 'rgba(190,182,255,0.38)',
  onDark: '#E6E3FF', // texto de apoio nos cartões de destaque
};

/** Cartões de destaque: mais claros que o fundo, para saltarem. */
export const HERO = ['#3323B0', '#5043E6', '#6A5CF2'] as const;

/** Cantos arredondados: painel grande, controle e peça pequena. */
export const R = { panel: 24, control: 12, tile: 9 };
