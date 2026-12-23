// Diálogo de confirmação/aviso do app (no lugar de confirm()/alert() do navegador, que mostram "tauri.localhost diz...").
// `confirmar()` e `avisar()` devolvem uma promessa; o componente DialogoApp (montado em main.ts) mostra o diálogo.
export interface PedidoDialogo {
  titulo: string;
  texto: string;
  /** rótulo do botão principal */
  confirmar: string;
  /** rótulo do botão de cancelar; vazio = diálogo só de aviso (um botão) */
  cancelar: string;
  /** ação destrutiva: o foco inicial fica em Cancelar e o botão principal ganha o tom de alerta */
  perigo: boolean;
}
export type OpcoesDialogo = Partial<PedidoDialogo> & { texto: string };

type Ouvinte = (p: { pedido: PedidoDialogo; resolver: (ok: boolean) => void } | null) => void;
let ouvinte: Ouvinte | null = null;
const fila: Array<() => void> = [];
let aberto = false;

export function registrarDialogo(o: Ouvinte | null) {
  ouvinte = o;
}

function proximo() {
  aberto = false;
  fila.shift()?.();
}

function abrir(op: OpcoesDialogo, aviso: boolean): Promise<boolean> {
  const pedido: PedidoDialogo = {
    titulo: op.titulo ?? (aviso ? 'Aviso' : 'Confirmar'),
    texto: op.texto,
    confirmar: op.confirmar ?? (aviso ? 'Ok' : 'Confirmar'),
    cancelar: aviso ? '' : (op.cancelar ?? 'Cancelar'),
    perigo: !!op.perigo,
  };
  return new Promise<boolean>((fim) => {
    const mostrar = () => {
      aberto = true;
      if (!ouvinte) {
        // sem a tela montada (testes de unidade): não bloqueia nada, nega
        fim(false);
        proximo();
        return;
      }
      ouvinte({
        pedido,
        resolver: (ok) => {
          ouvinte?.(null);
          fim(ok);
          proximo();
        },
      });
    };
    if (aberto) fila.push(mostrar);
    else mostrar();
  });
}

/** Pergunta sim/não. Resolve `true` se a pessoa confirmou. */
export const confirmar = (op: OpcoesDialogo): Promise<boolean> => abrir(op, false);
/** Mostra uma mensagem com um botão. */
export const avisar = (op: OpcoesDialogo): Promise<void> => abrir(op, true).then(() => undefined);
