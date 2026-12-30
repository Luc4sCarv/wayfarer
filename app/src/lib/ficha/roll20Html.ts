// Lê o HTML salvo de uma ficha do Roll20. O arquivo é de terceiros: passa só pelo DOMParser (que não executa script nem
// carrega imagem, folha de estilo ou quadro) e daqui saem apenas textos, nunca HTML.
import { brutoVazio, type Roll20Bruto, type TextoRoll20 } from '../regras/importarRoll20';
import { ATRIBUTOS } from '../regras/tipos';

/** O Ribaldo tem 600 KB; 5 MB já é muito para uma ficha. */
export const MAX_BYTES_HTML = 5 * 1024 * 1024;
const MAX_ITENS = 200;

const limpar = (s: string | null | undefined, max = 200) => (s ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);
/** nomes de rolagem do Roll20 ("@{character_name}") não são valores */
const valorReal = (s: string) => (/^@\{.*\}$/.test(s) ? '' : s);

function campo(raiz: ParentNode, nome: string, max = 200): string {
  for (const el of raiz.querySelectorAll(`[name="${nome}"]`)) {
    const tag = el.tagName;
    const v =
      tag === 'INPUT' ? el.getAttribute('value') : tag === 'SELECT' ? (el.querySelector('option[selected]')?.getAttribute('value') ?? '') : el.textContent;
    const r = valorReal(limpar(v, max));
    if (r) return r;
  }
  return '';
}

/** Número do campo, ou null se o arquivo não traz (campo vazio não é zero). */
function numero(raiz: ParentNode, nome: string): number | null {
  const m = /^\s*\+?(-?\d{1,6})\b/.exec(campo(raiz, nome, 40));
  return m ? Number(m[1]) : null;
}

/** A linha de uma seção repetida: o primeiro ancestral do nome que já contém o outro campo. */
function linhaDe(el: Element, outro: string): Element | null {
  let p = el.parentElement;
  for (let i = 0; p && i < 4; i++, p = p.parentElement) if (p.querySelector(`[name="${outro}"]`)) return p;
  return null;
}

function textos(doc: Document, nomeCampo: string, descCampo: string): TextoRoll20[] {
  const saida: TextoRoll20[] = [];
  for (const el of doc.querySelectorAll(`[name="${nomeCampo}"]`)) {
    const nome = limpar(el.textContent || el.getAttribute('value'), 120);
    if (!nome || saida.length >= MAX_ITENS) continue;
    const linha = linhaDe(el, descCampo);
    saida.push({ nome, descricao: limpar(linha?.querySelector(`[name="${descCampo}"]`)?.textContent, 4000) });
  }
  return saida;
}

export class ErroRoll20 extends Error {}

export function lerHtmlRoll20(html: string): Roll20Bruto {
  if (html.length > MAX_BYTES_HTML) throw new ErroRoll20('Arquivo grande demais para uma ficha (mais de 5 MB).');
  const doc = new DOMParser().parseFromString(html, 'text/html');
  if (!doc.querySelector('[name^="attr_menace_"], [name="attr_character_name"]')) {
    throw new ErroRoll20('Este arquivo não parece uma ficha de Tormenta20 do Roll20. Salve a página da ficha como HTML e escolha esse arquivo.');
  }
  const b = brutoVazio();
  const titulo = limpar(doc.querySelector('title')?.textContent, 80);
  b.nome = campo(doc, 'attr_character_name', 80) || campo(doc, 'attr_menace_name', 80) || (/roll20/i.test(titulo) ? '' : titulo);
  b.nd = numero(doc, 'attr_menace_nd');
  b.tipoTamanho = campo(doc, 'attr_menace_type_size');
  b.iniciativa = numero(doc, 'attr_menace_init');
  b.percepcao = numero(doc, 'attr_menace_percep');
  b.defesa = numero(doc, 'attr_menace_defense');
  b.fort = numero(doc, 'attr_menace_fortitude');
  b.ref = numero(doc, 'attr_menace_reflex');
  b.von = numero(doc, 'attr_menace_will');
  b.pv = numero(doc, 'attr_menace_hp');
  b.pm = numero(doc, 'attr_menace_mp');
  b.deslocamento = campo(doc, 'attr_menace_desloc');
  b.resistencias = campo(doc, 'attr_menace_resist', 500);
  b.tesouro = campo(doc, 'attr_menace_treasure', 4000);
  b.tesouroExtra = campo(doc, 'attr_menace_treasures', 4000);
  for (const a of ATRIBUTOS) {
    const v = numero(doc, `attr_menace_${a}`);
    if (v !== null) b.atributos[a] = v;
  }
  for (const el of doc.querySelectorAll('[name^="attr_menace_"][name$="total"]')) {
    const id = /^attr_menace_([a-z]+)total$/.exec(el.getAttribute('name') ?? '')?.[1];
    const v = id ? numero(doc, `attr_menace_${id}total`) : null;
    if (id && v !== null) b.pericias[id] = v;
  }
  for (const [lista, desc, distancia] of [['attr_melee_list', 'attr_meleedescription', false], ['attr_distance_list', 'attr_distancedescription', true]] as const) {
    for (const el of doc.querySelectorAll(`[name="${lista}"]`)) {
      const nome = limpar(el.textContent, 120);
      if (!nome || b.ataques.length >= MAX_ITENS) continue;
      const linha = linhaDe(el, desc);
      const notas = limpar(linha?.querySelector('[name="attr_ataquedescricao"]')?.getAttribute('value'), 1000);
      const coluna = (campo: string) => limpar(linha?.querySelector(`[name="${campo}"]`)?.getAttribute('value'), 40);
      const [danoExtra, dadosExtra] = [coluna('attr_danoextraataque'), coluna('attr_dadoextraataque')];
      b.ataques.push({ nome, resumo: limpar(linha?.querySelector(`[name="${desc}"]`)?.textContent, 80), distancia, notas, ...(danoExtra && danoExtra !== '0' ? { danoExtra } : {}), ...(dadosExtra && dadosExtra !== '0' ? { dadosExtra } : {}) });
    }
  }
  b.habilidades = textos(doc, 'attr_menacenameability', 'attr_menaceabilitydescription');
  b.magias = textos(doc, 'attr_menacenamespells', 'attr_menaceaspellsdescription');
  b.personagem = {
    raca: campo(doc, 'attr_trace', 80),
    classe: campo(doc, 'attr_tlevel', 80),
    origem: campo(doc, 'attr_torigin', 80),
    divindade: campo(doc, 'attr_divindade', 80),
    nivel: numero(doc, 'attr_nivel'),
  };
  return b;
}
