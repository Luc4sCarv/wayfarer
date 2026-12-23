// Perfis registrados na campanha do mestre: quem já entrou (id do perfil, nome, avatar, personagem, última vez visto).
// TS puro; o armazenamento é injetável. Os dados ficam só no PC do mestre, por campanha.
import type { JogadorOnline } from '../rede/protocolo';

export interface PerfilRegistrado {
  /** id do perfil do jogador (é o dono dos tokens) */
  id: string;
  nome: string;
  /** miniatura (data URL) */
  avatar?: string;
  /** nome do personagem (ficha usada) */
  personagem?: string;
  /** ISO da última vez visto na mesa */
  ultimaVez: string;
}

type Armazem = Pick<Storage, 'getItem' | 'setItem'>;
const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export const chavePerfisMesa = (campanhaId: string) => `wayfarer-perfis-mesa-v1-${campanhaId}`;
const MAX_PERFIS = 100;

export function perfisDeJson(txt: string | null | undefined): PerfilRegistrado[] {
  try {
    const v = JSON.parse(txt ?? '[]');
    if (!Array.isArray(v)) return [];
    return v
      .filter((x) => x && typeof x.id === 'string' && x.id && typeof x.nome === 'string')
      .slice(0, MAX_PERFIS)
      .map((x) => ({
        id: x.id,
        nome: x.nome,
        ultimaVez: typeof x.ultimaVez === 'string' ? x.ultimaVez : '',
        ...(typeof x.avatar === 'string' && x.avatar.startsWith('data:image/') ? { avatar: x.avatar } : {}),
        ...(typeof x.personagem === 'string' && x.personagem ? { personagem: x.personagem } : {}),
      }));
  } catch {
    return [];
  }
}

export const carregarPerfisMesa = (campanhaId: string, a: Armazem | null = padrao()): PerfilRegistrado[] => {
  try {
    return perfisDeJson(a?.getItem(chavePerfisMesa(campanhaId)));
  } catch {
    return [];
  }
};

export function salvarPerfisMesa(campanhaId: string, l: readonly PerfilRegistrado[], a: Armazem | null = padrao()): boolean {
  try {
    a?.setItem(chavePerfisMesa(campanhaId), JSON.stringify(l));
    return !!a;
  } catch {
    return false;
  }
}

/**
 * Registra (ou atualiza) os jogadores online. Devolve a MESMA lista se nada mudou (para não gravar à toa);
 * `ultimaVez` só avança quando alguma outra coisa muda ou o perfil é novo (não a cada presença).
 */
export function registrarPerfis(lista: readonly PerfilRegistrado[], online: readonly JogadorOnline[], agora: Date = new Date()): PerfilRegistrado[] {
  let mudou = false;
  let saida = [...lista];
  for (const j of online) {
    if (j.papel !== 'jogador') continue;
    const novo: PerfilRegistrado = {
      id: j.id,
      nome: j.nome,
      ultimaVez: agora.toISOString(),
      ...(j.avatar ? { avatar: j.avatar } : {}),
      ...(j.resumo?.personagem ? { personagem: j.resumo.personagem } : {}),
    };
    const i = saida.findIndex((p) => p.id === j.id);
    if (i < 0) {
      saida = [novo, ...saida];
      mudou = true;
    } else {
      const a = saida[i];
      const igual = a.nome === novo.nome && a.avatar === novo.avatar && a.personagem === (novo.personagem ?? a.personagem);
      if (!igual) {
        saida[i] = { ...novo, ...(novo.avatar || !a.avatar ? {} : { avatar: a.avatar }), ...(novo.personagem || !a.personagem ? {} : { personagem: a.personagem }) };
        mudou = true;
      }
    }
  }
  return mudou ? saida.slice(0, MAX_PERFIS) : (lista as PerfilRegistrado[]);
}

/** Atualiza só o "visto por último" de quem estava online e saiu (chamado ao sair da lista de online). */
export function marcarVisto(lista: readonly PerfilRegistrado[], ids: readonly string[], agora: Date = new Date()): PerfilRegistrado[] {
  if (!ids.length) return lista as PerfilRegistrado[];
  return lista.map((p) => (ids.includes(p.id) ? { ...p, ultimaVez: agora.toISOString() } : p));
}

export const removerPerfilRegistrado = (lista: readonly PerfilRegistrado[], id: string): PerfilRegistrado[] => lista.filter((p) => p.id !== id);
