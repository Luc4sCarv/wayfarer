// A ponte dos filtros: `filtrarImagem(caminho)` abre o editor e devolve o caminho da imagem filtrada (um arquivo novo na
// pasta "Filtros" da galeria), ou `null` se a pessoa desistiu. O original nunca muda.
import { extensaoDe } from '../arquivos';
import type { Pedido, Resposta } from './filtroWorker';

/** um GIF perderia a animação, e vídeo não é imagem */
export const daParaFiltrar = (caminho: string) => ['png', 'jpg', 'jpeg', 'webp'].includes(extensaoDe(caminho));

export interface PedidoFiltro {
  caminho: string;
  resolver: (caminho: string | null) => void;
}
let anfitriao: ((p: PedidoFiltro) => void) | null = null;
export const registrarFiltro = (a: typeof anfitriao) => void (anfitriao = a);
export function filtrarImagem(caminho: string): Promise<string | null> {
  return new Promise((ok) => (anfitriao && daParaFiltrar(caminho) ? anfitriao({ caminho, resolver: ok }) : ok(null)));
}

type SemNumero<T> = T extends unknown ? Omit<T, 'n'> : never;
export class Oficineiro {
  private w = new Worker(new URL('./filtroWorker.ts', import.meta.url), { type: 'module' });
  private n = 0;
  private esperando = new Map<number, { ok: (r: Resposta) => void; no: (e: Error) => void }>();
  constructor() {
    this.w.onmessage = (ev: MessageEvent<Resposta>) => {
      const p = this.esperando.get(ev.data.n);
      this.esperando.delete(ev.data.n);
      if (ev.data.erro) p?.no(new Error(ev.data.erro));
      else p?.ok(ev.data);
    };
    this.w.onerror = () => {
      for (const p of this.esperando.values()) p.no(new Error('o filtro parou'));
      this.esperando.clear();
    };
  }
  pedir(p: SemNumero<Pedido>): Promise<Resposta> {
    const n = ++this.n;
    return new Promise((ok, no) => {
      this.esperando.set(n, { ok, no });
      this.w.postMessage({ ...p, n });
    });
  }
  fechar() {
    this.w.terminate();
  }
}
