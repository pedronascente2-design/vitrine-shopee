const fs = require('fs');
const path = require('path');

const p = path.join(__dirname, 'catalogo.json');
const raw = JSON.parse(fs.readFileSync(p, 'utf8'));

const PRECO_MIN = 20;
const PRECO_MAX = 650;

// Limite máximo por subtipo repetido dentro de cada loja
const LIMITES_SUBTIPO = {
  broca_extratora: 1,
  caixa_som: 1,
  fone_bt: 1,
  caminha_pet: 1,
  cortina_led: 1,
};

// Para bloquear também cortinas/cascatas de LED, acrescente: |cortina\s*(?:de\s*)?led|cortina\s+cascata|fio\s+de\s+fada
const BLOQUEIO = /camiseta|vestido|calça|calca|moletom|chinelo|short|blusa|top\s|macaquinho|fitness|carrinhos|esmalte|creatina|^(?:amarelo|preto|branco|cinza|grafite|azul|vermelho|verde|rosa)(?:\s*(?:e|\||\/)\s*(?:amarelo|preto|branco|cinza|grafite|azul|vermelho|verde|rosa))+$|escova de cabelo|niacinamida|hidratante|principia|whey|maquiagem|batom|geladeira|carrinho de beb|regata|cropped|\bnatal\b|natalin[oa]|papai\s+noel|guirlanda|pisca[\s-]*pisca|enfeite\s+de\s+natal/i;

function pilar(t) {
  if (/\bpets?\b|cachorro|gato|c[ãa]es|comedouro|bebedouro|coleira|arranhador|ra[çc][ãa]o|\bcaminha\b/i.test(t)) {
    return 'Pets';
  }
  if (/cortina\s*(?:de\s*)?led|cortina\s+cascata|cascata\s+\d*\s*leds?|fio\s+de\s+fada|l[âa]mpada\s+led|caneca|garrafa|copo\s+t[ée]rmic|sacos?\s+para\s+lavar|cabides?|caixas?\s+organizadoras?|frigideira|panela/i.test(t)) {
    return 'Casa & Cozinha';
  }
  if (/parafusadeira|furadeira|esmerilhadeira|soquete|catraca|chave\s+de\s+impacto|\bchaves?\b|ferramenta|automotiv|vonixx|carro|pneu|bomba de ar|aspirador|lavadora|(?<!anti[-\s])impacto/i.test(t)) {
    return 'Ferramentas & Auto';
  }
  if (/fone|caixa de som|bluetooth|carregador|cabo|suporte|led|lampada|lâmpada|relogio|relógio|smartwatch|smart\s*tv|\btv\b|tv\s*box|notebook|gamer|mochila|camera|câmera|intelbras|projetor|fechadura/i.test(t)) {
    return 'Tech & Setup';
  }
  return 'Casa & Cozinha';
}

function subtipoProduto(t) {
  if (/brocas?\b.*extrator|extrator.*brocas?/i.test(t)) return 'broca_extratora';
  if (/caixa\s+de\s+som|caixinha\b.*bluetooth|soundbar|boombox/i.test(t)) return 'caixa_som';
  if (/\bfone\b.*(?:bluetooth|tws|sem\s+fio)|airpods|earbuds/i.test(t)) return 'fone_bt';
  if (/\bcaminha\b.*(?:\bpets?\b|cachorro|gato|c[ãa]es)|\bcama\b.*(?:cachorro|gato|\bpets?\b)/i.test(t)) return 'caminha_pet';
  if (/cortina\s*(?:de\s*)?led|cortina\s+cascata|cascata\s+\d*\s*leds?|fio\s+de\s+fada/i.test(t)) return 'cortina_led';
  return null;
}

function limparTitulo(titulo) {
  let t = String(titulo || '').replace(/\s+/g, ' ').trim();
  const semCompat = t.replace(/\s+compat[íi]vel\s+com\b.*$/i, '').trim();
  if (semCompat.length >= 18) t = semCompat;
  t = t
    .replace(/\s+tipo\s+de\s+controle\b.*$/i, '')
    .replace(/\s*[-–|]\s*homologad[oa]\b/i, '')
    .replace(/\s+e?\s*cores\s+sortidas\s*$/i, '')
    .replace(/\s+cor\s+(?:preto|preta|branco|branca|cinza|grafite|bege|azul|vermelho|vermelha|verde|rosa|prata|dourado|dourada)(?:\s*[,e/]\s*(?:preto|preta|branco|branca|cinza|grafite|bege|azul|vermelho|vermelha|verde|rosa|prata|dourado|dourada))*\s*$/i, '')
    .replace(/[\s\-–|,]+$/, '')
    .trim();

  if (t.length > 95) {
    t = t.slice(0, 95).replace(/\s+\S*$/, '');
    t = t.replace(/\s+(?:com|de|da|do|das|dos|e|em|para|por|a|o|-|–)$/i, '').trim();
    t = t.replace(/\s+(?:com|de|da|do|das|dos|e|em|para|por|a|o|-|–)$/i, '').trim();
  }
  return t || String(titulo || '').trim();
}

function deduplicarPorSubtipo(itens, preferirMaisRecentes = false) {
  const origem = preferirMaisRecentes ? [...itens].reverse() : itens;
  const contagem = {};
  const escolhidos = [];
  for (const item of origem) {
    const sub = subtipoProduto(item.titulo_original || item.titulo);
    if (sub && LIMITES_SUBTIPO[sub] !== undefined) {
      const atual = contagem[sub] || 0;
      if (atual >= LIMITES_SUBTIPO[sub]) continue;
      contagem[sub] = atual + 1;
    }
    escolhidos.push(item);
  }
  return preferirMaisRecentes ? escolhidos.reverse() : escolhidos;
}

const limpos = raw
  .map((i) => {
    const tituloBase = i.titulo_original || i.titulo || '';
    return {
      ...i,
      loja: i.loja || 'shopee',
      titulo_original: tituloBase,
      titulo: limparTitulo(tituloBase),
      categoria: pilar(tituloBase),
    };
  })
  .filter((i) => {
    const preco = Number(i.preco);
    return preco >= PRECO_MIN && preco <= PRECO_MAX && !BLOQUEIO.test(i.titulo_original);
  });

const shopee = deduplicarPorSubtipo(
  limpos.filter((i) => i.loja !== 'mercadolivre'),
  false
).slice(0, 24);

const ml = deduplicarPorSubtipo(
  limpos.filter((i) => i.loja === 'mercadolivre'),
  true
).slice(-Math.max(10, Math.round(shopee.length * 0.5)));

const final = [...shopee, ...ml];

fs.writeFileSync(p, JSON.stringify(final, null, 2));
console.log(`[Curadoria] ${final.length} itens ativos (${shopee.length} Shopee / ${ml.length} ML).`);
