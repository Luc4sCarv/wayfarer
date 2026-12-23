// Iniciativa do mestre sem rede: mesmas regras do servidor (src-tauri/src/mesa.rs), só as ações do mestre.
import { iniciativaVazia, type AcaoIniciativa, type EntradaIniciativa, type EstadoIniciativa } from './protocolo';

export const MAX_ENTRADAS_LOCAL = 64;
export interface ExtraIniciativa { valor?: number; nome?: string; id?: string; token?: string; bonus?: number }

const valido = (n: number | undefined): n is number => n !== undefined && Number.isFinite(n) && n >= -1000 && n <= 1000;
const limparNome = (n: string | undefined) => (n ?? '').trim().slice(0, 40) || 'Ameaça';
/** Livro Básico: maior valor age primeiro; no empate, o maior bônus de Iniciativa. Empate que persiste mantém a ordem (estável). */
export const antes = (a: { valor: number; bonus: number }, b: { valor: number; bonus: number }) => b.valor - a.valor || b.bonus - a.bonus;
const ordenar = (l: EntradaIniciativa[]) => [...l].sort(antes);

function inserirOrdenado(l: EntradaIniciativa[], e: EntradaIniciativa): EntradaIniciativa[] {
  const p = l.findIndex((x) => antes(x, e) > 0);
  const r = [...l];
  r.splice(p < 0 ? r.length : p, 0, e);
  return r;
}

/** aplica uma mudança nas entradas mantendo o turno em quem já estava com a vez */
function mudar(s: EstadoIniciativa, f: (l: EntradaIniciativa[]) => EntradaIniciativa[]): EstadoIniciativa {
  const atual = s.entradas[s.turno]?.id;
  const entradas = f(s.entradas);
  let turno = s.turno;
  const p = atual ? entradas.findIndex((e) => e.id === atual) : -1;
  if (p >= 0) turno = p;
  else if (turno >= entradas.length) turno = 0;
  return { ...s, entradas, turno };
}

/** devolve o novo estado, ou `erro` quando a ação não vale (mesma ideia do servidor) */
export function aplicarIniciativaLocal(s: EstadoIniciativa, acao: AcaoIniciativa, x: ExtraIniciativa = {}, novoId: () => string): { estado: EstadoIniciativa; erro?: string } {
  switch (acao) {
    case 'definir':
      return { estado: s, erro: 'Sem rede, o mestre adiciona participantes pelo nome e valor.' };
    case 'adicionar': {
      if (!valido(x.valor)) return { estado: s, erro: 'Valor de iniciativa inválido.' };
      if (s.entradas.length >= MAX_ENTRADAS_LOCAL) return { estado: s, erro: 'Limite de participantes atingido.' };
      const nova: EntradaIniciativa = { id: novoId(), nome: limparNome(x.nome), valor: x.valor, bonus: valido(x.bonus) ? x.bonus : 0, npc: true, dono: null, token: x.token ?? null };
      return { estado: mudar(s, (l) => inserirOrdenado(l, nova)) };
    }
    case 'remover': {
      if (!x.id) return { estado: s };
      // saiu quem tinha a vez e era o último: volta ao primeiro, já na rodada seguinte (como no servidor)
      const fecha = s.ativa && s.turno > 0 && s.turno === s.entradas.length - 1 && s.entradas[s.turno].id === x.id;
      let r = mudar(s, (l) => l.filter((e) => e.id !== x.id));
      if (fecha) r = { ...r, rodada: r.rodada + 1 };
      if (r.entradas.length === 0) r = { ...r, ativa: false, rodada: 0, turno: 0 };
      return { estado: r };
    }
    case 'editar': {
      if (!x.id || (x.valor !== undefined && !valido(x.valor))) return { estado: s, erro: 'Valor de iniciativa inválido.' };
      return {
        estado: mudar(s, (l) => {
          const p = l.findIndex((e) => e.id === x.id);
          if (p < 0) return l;
          const r = [...l];
          const e = { ...r.splice(p, 1)[0] };
          if (x.valor !== undefined) e.valor = x.valor;
          if (x.nome !== undefined) e.nome = limparNome(x.nome);
          return inserirOrdenado(r, e);
        }),
      };
    }
    case 'ordenar':
      return { estado: mudar(s, ordenar) };
    case 'iniciar':
      if (!s.entradas.length) return { estado: s, erro: 'Ninguém na iniciativa ainda.' };
      return { estado: { ativa: true, turno: 0, rodada: 1, pedindo: false, entradas: ordenar(s.entradas) } };
    case 'proximo': {
      if (!s.ativa || !s.entradas.length) return { estado: s, erro: 'O combate não começou.' };
      let turno = s.turno + 1;
      let rodada = s.rodada;
      if (turno >= s.entradas.length) { turno = 0; rodada += 1; }
      return { estado: { ...s, turno, rodada } };
    }
    case 'pedir':
      return { estado: s, erro: 'Sem jogadores conectados: abra a mesa em rede para pedir a iniciativa.' };
    case 'restaurar':
      return { estado: s };
    case 'encerrar':
      return { estado: iniciativaVazia() };
  }
}
