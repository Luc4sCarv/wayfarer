// O Canvas do Obsidian guarda só o NOME das imagens e notas; os arquivos ficam na pasta dele. Aqui: achar num mural os cartões
// que são só um nome de arquivo, e trocá-los pelo arquivo de verdade quando a pessoa mostra a pasta. TS puro.
import type { NoDiario } from '../diario/modelo';

const IMAGEM = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;
const NOTA = /\.md$/i;
export interface Pendente { id: string; caminho: string; tipo: 'imagem' | 'nota' }

/** Cartões cujo texto inteiro é um nome de arquivo. */
export function pendentesDoCanvas(nos: NoDiario[]): Pendente[] {
  return nos.flatMap((n): Pendente[] => {
    const t = n.texto.trim();
    if (n.tipo !== 'texto' || n.img || n.entrada || n.ref || n.coisa || !t || t.length > 400 || /[\n<>|"*?]|:\/\//.test(t)) return [];
    return IMAGEM.test(t) ? [{ id: n.id, caminho: t, tipo: 'imagem' }] : NOTA.test(t) ? [{ id: n.id, caminho: t, tipo: 'nota' }] : [];
  });
}

const chave = (s: string) => s.normalize('NFC').replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
/** O arquivo certo: o mesmo caminho a partir da pasta do Obsidian ou, sem isso, o mesmo nome. */
export function acharArquivo<T>(caminho: string, arquivos: { rel: string; arquivo: T }[]): T | null {
  const c = chave(caminho), nome = c.split('/').pop()!;
  let pelo: T | null = null;
  for (const { rel, arquivo } of arquivos) {
    const r = chave(rel);
    if (r === c || r.endsWith(`/${c}`)) return arquivo;
    if (!pelo && r.split('/').pop() === nome) pelo = arquivo;
  }
  return pelo;
}

/** O texto de uma nota sem o cabeçalho de propriedades (`---`). */
export const textoDaNota = (md: string) => md.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
  // o cartão mostra o texto como está: as marcas do Obsidian saem
  .replace(/!\[\[[^\]]*\]\]/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]/g, '$1').replace(/(\*\*|__|==|~~)(?=\S)([^\n]*?\S)\1/g, '$2').replace(/^#{1,6} +/gm, '')
  .trim();

/** Troca cada cartão pelo que foi achado. */
export function comArquivos(nos: NoDiario[], achados: Map<string, { img: string } | { texto: string }>): NoDiario[] {
  return nos.map((n) => {
    const a = achados.get(n.id);
    if (!a) return n;
    return 'img' in a ? { ...n, tipo: 'imagem', img: a.img, texto: '' } : { ...n, texto: a.texto };
  });
}

/** "3 imagens e 1 nota" */
export function contar(l: Pick<Pendente, 'tipo'>[]): string {
  const i = l.filter((x) => x.tipo === 'imagem').length, n = l.length - i;
  return [i && `${i} ${i === 1 ? 'imagem' : 'imagens'}`, n && `${n} ${n === 1 ? 'nota' : 'notas'}`].filter(Boolean).join(' e ');
}
