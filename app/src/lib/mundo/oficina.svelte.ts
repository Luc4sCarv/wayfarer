// O mundo aberto na tela: o que mudou é gravado sozinho, e as ações têm desfazer e refazer.
import { gravador } from './disco';
import { ajustarMurais, aplicar, registrar, vazia, type Estado, type Mudanca, type Passo } from './historico';
import { LIMITES_RELACOES, agoraIso, novoId, paraJson, type Entrada, type Mundo, type LugaresGrafo, type RelacaoSalva } from './modelo';
import type { Mapa } from './mapa';
import type { Lingua } from '../lingua/modelo';
import type { Livro, TextoCapitulo } from './livro';
import { caminhos, type MundoCarregado, type NaoAbriu } from './mundos';
import { montarReconhecedor, type Reconhecedor } from './nomes';
import { indexarRelacoes } from './relacoes';
import type { Calendario } from './tempo';

// um comparador só: o localeCompare com opções cria um a cada chamada
const ordem = new Intl.Collator('pt', { numeric: true });

export class Oficina {
  estado = $state.raw<Estado>(null!);
  passado = $state.raw<Passo[]>([]);
  futuro = $state.raw<Passo[]>([]);
  readonly id: string;
  readonly naoAbriram: NaoAbriu[];
  /** onde ficam os pontos arrastados no grafo; `null` = o arquivo não abriu e não é regravado */
  private grafo: LugaresGrafo | null;
  fixos = $state.raw<ReadonlyMap<string, readonly [number, number]>>(new Map());
  /** onde o desenho pôs quem ninguém arrastou, para o grafo abrir sempre igual */
  soltos: ReadonlyMap<string, readonly [number, number]> = new Map();
  /** como o grafo foi deixado (lugares, câmera, filtros): volta igual ao trocar de aba */
  naMemoria: unknown = null;
  /** onde se estava olhando em cada mapa */
  vistas = new Map<string, { x: number; y: number; z: number }>();

  meta = $derived(this.estado.meta);
  calendario = $derived(this.estado.calendario);
  /** onde a linha do tempo e o calendário estavam (volta igual ao trocar de aba) */
  vistaTempo: unknown = null;
  /** como a árvore genealógica foi deixada */
  vistaArvore: unknown = null;
  vistaRelacoes: unknown = null;
  qualArvore: 'familia' | 'relacoes' = 'familia';
  entradas = $derived(this.estado.entradas);
  /** fora da lixeira */
  vivas = $derived([...this.estado.entradas.values()].filter((e) => !e.apagadaEm).sort((a, b) => ordem.compare(a.nome, b.nome)));
  murais = $derived([...this.estado.murais.values()].filter((m) => !m.apagadoEm).sort((a, b) => b.editadoEm.localeCompare(a.editadoEm)));
  apagadas = $derived([...this.estado.entradas.values()].filter((e) => e.apagadaEm).sort((a, b) => b.apagadaEm!.localeCompare(a.apagadaEm!)));
  muraisApagados = $derived([...this.estado.murais.values()].filter((m) => m.apagadoEm));
  mapas = $derived([...this.estado.mapas.values()].filter((m) => !m.apagadoEm).sort((a, b) => ordem.compare(a.nome, b.nome)));
  mapasApagados = $derived([...this.estado.mapas.values()].filter((m) => m.apagadoEm));
  linguas = $derived([...this.estado.linguas.values()].filter((l) => !l.apagadaEm).sort((a, b) => ordem.compare(a.nome, b.nome)));
  linguasApagadas = $derived([...this.estado.linguas.values()].filter((l) => l.apagadaEm));
  livros = $derived([...this.estado.livros.values()].filter((l) => !l.apagadoEm).sort((a, b) => ordem.compare(a.titulo, b.titulo)));
  livrosApagados = $derived([...this.estado.livros.values()].filter((l) => l.apagadoEm));
  /** capítulos na lixeira de livros que continuam vivos */
  capitulosApagados = $derived(this.livros.flatMap((livro) => livro.capitulos.filter((c) => c.apagadoEm).map((capitulo) => ({ livro, capitulo }))));
  /** o texto de cada capítulo: fora do histórico (o desfazer dele é o do editor) */
  textos = $state.raw<ReadonlyMap<string, TextoCapitulo>>(new Map());
  relacoes = $derived(indexarRelacoes(this.estado.entradas));
  /** só é remontado de verdade (para os caches) quando algum nome muda: a chave dele diz */
  reconhecedor: Reconhecedor = $derived(montarReconhecedor(this.estado.entradas.values()));

  constructor(c: MundoCarregado) {
    this.id = c.meta.id;
    this.naoAbriram = c.naoAbriram;
    this.estado = { meta: c.meta, entradas: c.entradas, murais: c.murais, mapas: c.mapas, linguas: c.linguas, livros: c.livros, calendario: c.calendario };
    this.textos = c.textos;
    this.grafo = c.grafo;
    this.fixos = new Map(Object.entries(c.grafo?.lugares ?? {}));
    this.soltos = new Map(Object.entries(c.grafo?.soltos ?? {}));
  }

  carregado(): MundoCarregado {
    return { meta: this.meta, entradas: new Map(this.estado.entradas), murais: new Map(this.estado.murais), mapas: new Map(this.estado.mapas), linguas: new Map(this.estado.linguas), livros: new Map(this.estado.livros), textos: new Map(this.textos), calendario: this.calendario, naoAbriram: this.naoAbriram, grafo: this.grafo && { ...this.grafo, lugares: Object.fromEntries(this.fixos) as LugaresGrafo['lugares'], soltos: Object.fromEntries(this.soltos) as LugaresGrafo['lugares'] } };
  }

  /** Guarda onde pontos do grafo foram deixados (`null` solta). Fora do desfazer. */
  fixar(mudancas: Iterable<[string, readonly [number, number] | null]>) {
    const f = new Map(this.fixos);
    for (const [id, p] of mudancas) {
      if (p) f.set(id, [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
      else f.delete(id);
    }
    this.fixos = f;
    this.gravarGrafo();
  }
  private gravarGrafo() {
    if (this.grafo) gravador.gravar(caminhos.grafo(this.id), paraJson({ ...this.grafo, lugares: Object.fromEntries(this.fixos), soltos: Object.fromEntries(this.soltos) }));
  }
  /** `null` esquece todos (o "Reorganizar"). Só grava quando algum lugar mudou de verdade. */
  /** há alguma coisa com este id (entrada, mapa, mural, texto, língua), mesmo na lixeira */
  private existe(id: string) {
    const e = this.estado;
    return e.entradas.has(id) || e.mapas.has(id) || e.murais.has(id) || e.livros.has(id) || e.linguas.has(id);
  }
  guardarSoltos(lugares: Iterable<readonly [string, readonly [number, number]]> | null) {
    if (!lugares) {
      this.soltos = new Map();
      return;
    }
    const s = new Map([...this.soltos].filter(([id]) => this.existe(id) && !this.fixos.has(id)));
    let mudou = s.size !== this.soltos.size;
    for (const [id, [x, y]] of lugares) {
      if (this.fixos.has(id)) continue;
      const p = s.get(id);
      const n = [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as const;
      if (p && p[0] === n[0] && p[1] === n[1]) continue;
      s.set(id, n);
      mudou = true;
    }
    if (!mudou) return;
    this.soltos = s;
    this.gravarGrafo();
  }

  private gravar(m: Mudanca) {
    if (m.meta) gravador.gravar(caminhos.mundo(this.id), paraJson(m.meta));
    for (const e of m.entradas ?? []) gravador.gravar(caminhos.entrada(this.id, e.id), paraJson(e));
    for (const x of m.murais ?? []) gravador.gravar(caminhos.mural(this.id, x.id), paraJson(x));
    // sem indentação: um mapa pode ter milhares de pontos
    for (const x of m.mapas ?? []) gravador.gravar(caminhos.mapa(this.id, x.id), JSON.stringify(x));
    for (const x of m.linguas ?? []) gravador.gravar(caminhos.lingua(this.id, x.id), JSON.stringify(x));
    for (const x of m.livros ?? []) gravador.gravar(caminhos.livro(this.id, x.id), paraJson(x));
    // um calendário que não abriu não é regravado
    if (m.calendario && !this.naoAbriu(caminhos.calendario(this.id))) gravador.gravar(caminhos.calendario(this.id), paraJson(m.calendario));
  }

  /** O texto de um capítulo, enquanto é escrito. Um arquivo que não abriu não é regravado. */
  guardarTexto(id: string, texto: string) {
    if ((this.textos.get(id)?.texto ?? '') === texto || this.naoAbriu(caminhos.texto(this.id, id))) return;
    const novo: TextoCapitulo = { ...this.textos.get(id), versao: 1, id, texto, editadoEm: agoraIso() };
    this.textos = new Map(this.textos).set(id, novo);
    gravador.gravar(caminhos.texto(this.id, id), JSON.stringify(novo));
  }
  naoAbriu(arquivo: string) {
    return this.naoAbriram.some((x) => x.arquivo === arquivo);
  }

  /** Muda e grava, sem passo de desfazer (quadro do mural, "continuar de onde parei"). */
  anotar(m: Mudanca) {
    if (vazia(m)) return;
    this.estado = aplicar(this.estado, m).estado;
    this.gravar(m);
  }

  fazer(m: Mudanca, chave?: string) {
    if (vazia(m)) return;
    const depois = m.meta ? { ...m, meta: { ...m.meta, editadoEm: agoraIso() } } : m;
    const r = aplicar(this.estado, depois);
    this.estado = r.estado;
    this.passado = registrar(this.passado, r.inversa, depois, chave);
    this.futuro = [];
    this.gravar(depois);
  }

  private voltar(m: Mudanca) {
    const x = ajustarMurais(this.estado, m);
    this.estado = aplicar(this.estado, x).estado;
    this.gravar(x);
  }
  desfazer() {
    const p = this.passado.at(-1);
    if (!p) return;
    this.passado = this.passado.slice(0, -1);
    this.futuro = [...this.futuro, p];
    this.voltar(p.antes);
  }
  refazer() {
    const p = this.futuro.at(-1);
    if (!p) return;
    this.futuro = this.futuro.slice(0, -1);
    this.passado = [...this.passado, p];
    this.voltar(p.depois);
  }

  mudarEntrada(id: string, parte: Partial<Entrada>, chave?: string) {
    const e = this.estado.entradas.get(id);
    if (!e) return;
    const nova = { ...e, ...parte, editadaEm: agoraIso() };
    if ('imagem' in parte && !parte.imagem) delete nova.imagem;
    this.fazer({ entradas: [nova] }, chave ? `${chave}:${id}` : undefined);
  }
  /** Um passo de desfazer por chamada (um traço, um arrasto); `chave` junta o que é digitado. */
  mudarMapa(mapa: Mapa, chave?: string) {
    if (mapa !== this.estado.mapas.get(mapa.id)) this.fazer({ mapas: [{ ...mapa, editadoEm: agoraIso() }] }, chave ? `${chave}:${mapa.id}` : undefined);
  }
  mudarLingua(lingua: Lingua, chave?: string) {
    if (lingua !== this.estado.linguas.get(lingua.id)) this.fazer({ linguas: [{ ...lingua, editadaEm: agoraIso() }] }, chave ? `${chave}:${lingua.id}` : undefined);
  }
  mudarMeta(parte: Partial<Mundo>, chave?: string) {
    this.fazer({ meta: { ...this.meta, ...parte } }, chave);
  }

  /** Guarda uma relação da pessoa para usar de novo (a que já existe igual é reaproveitada). */
  guardarRelacao(r: Omit<RelacaoSalva, 'id'>): RelacaoSalva {
    const todas = this.meta.relacoes ?? [];
    const [de, inverso] = [r.de.trim(), r.inverso.trim() || r.de.trim()];
    const ja = todas.find((x) => x.de === de && x.inverso === inverso);
    if (ja) return ja;
    const nova: RelacaoSalva = { ...r, id: `r-${novoId()}`, de, inverso };
    if (todas.length < LIMITES_RELACOES.salvas) this.mudarMeta({ relacoes: [...todas, nova] });
    return nova;
  }

  /** Some de vez (não tem desfazer: o histórico é esquecido). Ligações para o que sumiu são limpas. */
  apagarDeVez(entradas: string[], murais: string[], mapas: string[] = [], linguas: string[] = [], livros: string[] = [], capitulos: { livro: string; id: string }[] = []) {
    const e = new Map(this.estado.entradas);
    const m = new Map(this.estado.murais);
    for (const id of entradas) {
      e.delete(id);
      gravador.apagar(caminhos.entrada(this.id, id));
    }
    for (const id of murais) {
      m.delete(id);
      gravador.apagar(caminhos.mural(this.id, id));
    }
    const mp = new Map(this.estado.mapas);
    for (const id of mapas) {
      mp.delete(id);
      gravador.apagar(caminhos.mapa(this.id, id));
    }
    const limpas = [...e.values()].filter((x) => x.relacoes.some((r) => entradas.includes(r.para))).map((x) => ({ ...x, relacoes: x.relacoes.filter((r) => !entradas.includes(r.para)) }));
    for (const x of limpas) e.set(x.id, x);
    const lg = new Map(this.estado.linguas);
    for (const id of linguas) {
      lg.delete(id);
      gravador.apagar(caminhos.lingua(this.id, id));
    }
    const lv = new Map(this.estado.livros);
    const tx = new Map(this.textos);
    const apagarTexto = (id: string) => {
      tx.delete(id);
      gravador.apagar(caminhos.texto(this.id, id));
    };
    for (const id of livros) {
      for (const c of lv.get(id)?.capitulos ?? []) apagarTexto(c.id);
      lv.delete(id);
      gravador.apagar(caminhos.livro(this.id, id));
    }
    const mexidos: Livro[] = [];
    for (const { livro, id } of capitulos) {
      const l = lv.get(livro);
      if (!l) continue;
      const novo = { ...l, capitulos: l.capitulos.filter((c) => c.id !== id) };
      lv.set(livro, novo);
      mexidos.push(novo);
      apagarTexto(id);
    }
    this.textos = tx;
    this.estado = { meta: this.meta, entradas: e, murais: m, mapas: mp, linguas: lg, livros: lv, calendario: this.calendario };
    this.gravar({ entradas: limpas, livros: mexidos });
    const soltos = entradas.filter((id) => this.fixos.has(id));
    if (soltos.length) this.fixar(soltos.map((id) => [id, null]));
    this.passado = [];
    this.futuro = [];
  }
}
