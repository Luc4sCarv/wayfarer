// Ícones (glifos) e cores das condições do T20 nos marcadores dos tokens. As 35 condições do Livro Básico (data/livro-basico/condicoes.json).
// O desenho é um círculo com o glifo; o nome completo aparece na lista de condições do token.
export interface IconeCondicao {
  glifo: string;
  cor: string;
}
const MEDO = '#e0b86a';
const CONTROLE = '#b36bd6';
const DANO = '#e05a4f';
const FISICO = '#4f8fe0';
const SENTIDO = '#8fd09b';

export const ICONES_CONDICAO: Record<string, IconeCondicao> = {
  abalado: { glifo: '😟', cor: MEDO },
  agarrado: { glifo: '✊', cor: FISICO },
  alquebrado: { glifo: '💔', cor: MEDO },
  apavorado: { glifo: '😱', cor: MEDO },
  atordoado: { glifo: '💫', cor: CONTROLE },
  caido: { glifo: '⬇', cor: FISICO },
  cego: { glifo: '🕶', cor: SENTIDO },
  confuso: { glifo: '❓', cor: CONTROLE },
  debilitado: { glifo: '🥀', cor: DANO },
  desprevenido: { glifo: '❗', cor: FISICO },
  doente: { glifo: '🤢', cor: DANO },
  'em-chamas': { glifo: '🔥', cor: DANO },
  enfeiticado: { glifo: '💞', cor: CONTROLE },
  enjoado: { glifo: '🤮', cor: DANO },
  enredado: { glifo: '🕸', cor: FISICO },
  envenenado: { glifo: '☠', cor: DANO },
  esmorecido: { glifo: '😞', cor: MEDO },
  exausto: { glifo: '😩', cor: DANO },
  fascinado: { glifo: '🌀', cor: CONTROLE },
  fatigado: { glifo: '😓', cor: DANO },
  fraco: { glifo: '🔻', cor: DANO },
  frustrado: { glifo: '😤', cor: MEDO },
  imovel: { glifo: '⛓', cor: FISICO },
  inconsciente: { glifo: '💤', cor: CONTROLE },
  indefeso: { glifo: '🛡', cor: FISICO },
  lento: { glifo: '🐌', cor: FISICO },
  ofuscado: { glifo: '✨', cor: SENTIDO },
  paralisado: { glifo: '⛔', cor: CONTROLE },
  pasmo: { glifo: '😶', cor: CONTROLE },
  petrificado: { glifo: '🗿', cor: CONTROLE },
  sangrando: { glifo: '🩸', cor: DANO },
  sobrecarregado: { glifo: '🎒', cor: FISICO },
  surdo: { glifo: '🔇', cor: SENTIDO },
  surpreendido: { glifo: '⚡', cor: FISICO },
  vulneravel: { glifo: '🎯', cor: DANO },
};
const PADRAO: IconeCondicao = { glifo: '●', cor: '#999999' };
export const iconeDaCondicao = (id: string): IconeCondicao => ICONES_CONDICAO[id] ?? PADRAO;
