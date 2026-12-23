// Menu "Camadas e conteúdo": o que há em cada camada da página (tokens, imagens, objetos) e as músicas/sons dela. TS puro.
// Só descreve (a UI chama as ações do mesmo jeito que o resto da mesa). Os jogadores não têm este menu, mas
// `conteudoDaPagina(p, false)` já esconde o que é do mestre, para o caso de ser reaproveitado.
import { CAMADAS, ehCamadaUsavel, type CamadaId, type ItemAudio, type ObjetoMapa, type Pagina } from './paginas';
import { ehToken, type CamadaToken } from './tokens';
import { ehRecorte, gruposDaPagina, type InfoGrupo } from './recortes';

export type TipoItem = 'token' | 'recorte' | 'objeto' | 'fundo';

export interface ItemConteudo {
  /** id do objeto na camada ('fundo' para a imagem de fundo) */
  id: string;
  nome: string;
  tipo: TipoItem;
  camada: CamadaId;
  /** os jogadores não veem (camada do Mestre ou camada escondida) */
  oculto: boolean;
  /** travado, no próprio item ou pela camada */
  travado: boolean;
  /** só o próprio item (não a camada) está travado */
  travadoProprio: boolean;
  /** token ligado a um jogador (a ficha dele) */
  ligadoAJogador: boolean;
  /** posição na pilha da camada: 0 = embaixo */
  ordem: number;
  /** recorte: nome do grupo ("" = sem grupo) */
  grupo: string;
  /** recorte escondido pelo mestre (a peça ou o grupo dela) */
  ocultoProprio: boolean;
}

export interface GrupoConteudo {
  camada: CamadaId;
  nome: string;
  dica: string;
  /** os jogadores veem a camada */
  visivel: boolean;
  /** nunca vai aos jogadores */
  secreta: boolean;
  travada: boolean;
  /** itens do que está mais por cima para o que está mais embaixo */
  itens: ItemConteudo[];
  /** a camada guarda tokens/objetos que se reordenam (a do Mapa só tem o fundo) */
  reordenavel: boolean;
}

export interface Conteudo {
  /** grupos de recortes da página (mostrar/ocultar de uma vez) */
  grupos: InfoGrupo[];
  /** de cima para baixo, na ordem em que as camadas se sobrepõem no mapa */
  camadas: GrupoConteudo[];
  audio: ItemAudio[];
}

/** Camadas de cima para baixo no mapa: Frente, Tokens, Mestre, Mapa. */
export const ORDEM_CAMADAS_NA_LISTA: CamadaId[] = ['frente', 'tokens', 'mestre', 'mapa'];

const nomeDoObjeto = (o: ObjetoMapa): string => {
  if (ehToken(o)) return o.nome.trim() || 'Token sem nome';
  if (ehRecorte(o)) return o.nome.trim() || 'Recorte';
  if (typeof o.nome === 'string' && o.nome.trim()) return o.nome.trim();
  return typeof o.tipo === 'string' && o.tipo ? `Objeto (${o.tipo})` : 'Objeto';
};

export function conteudoDaPagina(p: Pagina, ehMestre: boolean): Conteudo {
  const grupos: GrupoConteudo[] = [];
  for (const id of ORDEM_CAMADAS_NA_LISTA) {
    const info = CAMADAS.find((c) => c.id === id)!;
    if (!ehCamadaUsavel(id)) continue;
    const cfg = p.camadas[id as keyof Pagina['camadas']];
    const secreta = info.secreta === true;
    if (!ehMestre && (secreta || !cfg.visivel)) continue;
    const oculto = secreta || !cfg.visivel;
    const travada = cfg.travada === true;
    let itens: ItemConteudo[];
    if (id === 'mapa') {
      itens = p.fundo
        ? [{ id: 'fundo', nome: 'Imagem de fundo', tipo: 'fundo', camada: id, oculto, travado: travada, travadoProprio: false, ligadoAJogador: false, ordem: 0, grupo: '', ocultoProprio: false }]
        : [];
    } else {
      const lista = p.objetos[id as CamadaToken];
      itens = lista
        .map((o, i): ItemConteudo => ({
          id: o.id,
          nome: nomeDoObjeto(o),
          tipo: ehToken(o) ? 'token' : ehRecorte(o) ? 'recorte' : 'objeto',
          camada: id,
          oculto: oculto || (ehRecorte(o) && o.oculto === true),
          travado: travada || ((ehToken(o) || ehRecorte(o)) && o.travado === true),
          travadoProprio: (ehToken(o) || ehRecorte(o)) && o.travado === true,
          ligadoAJogador: ehToken(o) && o.ligacao?.tipo === 'jogador',
          ordem: i,
          grupo: ehRecorte(o) ? o.grupo : '',
          ocultoProprio: ehRecorte(o) && o.oculto === true,
        }))
        .reverse();
    }
    grupos.push({ camada: id, nome: info.nome, dica: info.dica, visivel: cfg.visivel, secreta, travada, itens, reordenavel: id !== 'mapa' });
  }
  return { camadas: grupos, audio: ehMestre ? p.audio : [], grupos: ehMestre ? gruposDaPagina(p) : [] };
}

/** Total de itens (sem contar o áudio). */
export const totalDeItens = (c: Conteudo) => c.camadas.reduce((n, g) => n + g.itens.length, 0);

/**
 * Quais itens da lista (camada) podem subir/descer um passo. Dentro da pilha da camada sobe/desce um lugar; no topo da
 * camada Tokens, "subir" leva à camada Frente, e no fundo da Frente, "descer" leva à camada Tokens (ver passoNaPilha).
 */
export function podeSubirDescer(g: GrupoConteudo, id: string): { sobe: boolean; desce: boolean } {
  const i = g.itens.findIndex((x) => x.id === id);
  if (i < 0 || !g.reordenavel) return { sobe: false, desce: false };
  // a lista vai do topo para baixo: o primeiro não sobe (a não ser que haja camada acima), o último não desce
  return { sobe: i > 0 || g.camada === 'tokens', desce: i < g.itens.length - 1 || g.camada === 'frente' };
}
