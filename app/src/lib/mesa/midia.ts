// Y7 — mapas e peças animados (GIF, WebM, MP4). Regras puras (testáveis): tipos, limites de tamanho, qualidade e o tempo do GIF.
// A parte que mexe em <video>/ImageDecoder/canvas fica em `midiaNavegador.ts`.
import type { ConfigMesa, QualidadeAnimacao } from '../configMesa';

export type TipoMidia = 'imagem' | 'gif' | 'video';

const MIME_POR_EXT: Record<string, string> = { gif: 'image/gif', webm: 'video/webm', mp4: 'video/mp4' };

export const ehMimeVideo = (mime: string) => /^video\/(webm|mp4)$/i.test(mime);
export const ehMimeGif = (mime: string) => /^image\/gif$/i.test(mime);
/** Mime aceito como imagem, GIF ou vídeo curto (o que o servidor da mesa também aceita desde o protocolo v14). */
export const mimeDeMidiaValido = (mime: unknown): mime is string => typeof mime === 'string' && /^(image|video)\/[a-z0-9.+-]{1,30}$/i.test(mime);

export function tipoDaMidia(mime: string): TipoMidia {
  return ehMimeVideo(mime) ? 'video' : ehMimeGif(mime) ? 'gif' : 'imagem';
}
/** GIF ou vídeo: algo que se mexe e passa pelo caminho "animado" (sem recomprimir). */
export const ehAnimavel = (mime: string) => tipoDaMidia(mime) !== 'imagem';

/** Mime pelo nome do arquivo (só os animados; o resto devolve null). */
export function mimeAnimadoPorNome(nome: string): string | null {
  const i = nome.lastIndexOf('.');
  return i < 0 ? null : MIME_POR_EXT[nome.slice(i + 1).toLowerCase()] ?? null;
}
/** Tipo do arquivo: usa o `type` do Blob e, se vier vazio ou genérico, a extensão do nome. */
export function mimeDoArquivo(tipo: string, nome = ''): string {
  if (ehMimeVideo(tipo) || ehMimeGif(tipo)) return tipo.toLowerCase();
  return mimeAnimadoPorNome(nome) ?? tipo;
}

export const ehNomeDeVideo = (nome: string) => ehMimeVideo(mimeAnimadoPorNome(nome) ?? '');
export const ehNomeDeMidia = (nome: string) => /\.(png|jpe?g|webp|gif|webm|mp4)$/i.test(nome);

// ---------- limites de tamanho ----------
// O arquivo vai inteiro (base64) pelo WebSocket, em partes de 192 KiB: o servidor aceita até 70 MiB de base64 por imagem = cerca de 52 MiB
// de arquivo (Y14b; antes 26 MiB). Fica uma folga; vídeos maiores precisam ser reduzidos antes (ex.: 720p, sem áudio).
export const MAX_BYTES_ANIMADO_MAPA = 50 * 1024 * 1024;
/** Peça (token) animada: o arquivo não é recortado nem reduzido, então o limite é menor e o lado também. */
export const MAX_BYTES_ANIMADO_TOKEN = 6 * 1024 * 1024;
export const MAX_LADO_ANIMADO_TOKEN = 1024;
/** Tamanho em pixels acima do qual o vídeo de mapa é recusado (4K aguenta pouco em PC fraco). */
export const MAX_LADO_VIDEO_MAPA = 4096;

export function erroDeTamanhoAnimado(bytes: number, uso: 'mapa' | 'token'): string | null {
  const max = uso === 'mapa' ? MAX_BYTES_ANIMADO_MAPA : MAX_BYTES_ANIMADO_TOKEN;
  if (bytes <= max) return null;
  const mb = (n: number) => `${Math.round(n / (1024 * 1024))} MB`;
  return `Arquivo animado grande demais para ${uso === 'mapa' ? 'o mapa' : 'uma peça'} (${mb(bytes)}; máximo ${mb(max)}). Reduza a resolução ou a duração e tente de novo.`;
}
export function erroDeLadoAnimado(l: number, a: number, uso: 'mapa' | 'token'): string | null {
  const max = uso === 'mapa' ? MAX_LADO_VIDEO_MAPA : MAX_LADO_ANIMADO_TOKEN;
  return Math.max(l, a) > max ? `Mídia animada com ${l} × ${a} px: o máximo ${uso === 'mapa' ? 'do mapa' : 'da peça'} é ${max} px de lado.` : null;
}

// ---------- qualidade (Configurações > Gráficos e desempenho) ----------
export const PERFIL_ANIMACAO: Record<QualidadeAnimacao, { fps: number; lado: number | null }> = {
  alta: { fps: 60, lado: null },
  media: { fps: 30, lado: 1280 },
  baixa: { fps: 15, lado: 640 },
};

/** Intervalo mínimo entre quadros da animação, em ms: o menor entre a qualidade escolhida e o "limite de quadros" geral. */
export function intervaloAnimacao(c: Pick<ConfigMesa, 'qualidadeAnimacao' | 'fps'>): number {
  const fps = Math.min(PERFIL_ANIMACAO[c.qualidadeAnimacao].fps, c.fps > 0 ? c.fps : 60);
  return 1000 / fps;
}
/** Maior lado do desenho da mídia animada (o menor entre a qualidade e a "resolução das imagens"); null = sem reduzir. */
export function ladoMaxAnimacao(c: Pick<ConfigMesa, 'qualidadeAnimacao'>, limiteResolucao: number | null): number | null {
  const lim = [PERFIL_ANIMACAO[c.qualidadeAnimacao].lado, limiteResolucao].filter((v): v is number => typeof v === 'number');
  return lim.length ? Math.min(...lim) : null;
}
/** Anima agora? Liga/desliga da configuração e janela visível. */
export const deveAnimar = (c: Pick<ConfigMesa, 'animarMapas'>, visivel: boolean) => c.animarMapas && visivel;

// ---------- GIF ----------
/** Atraso padrão quando o GIF declara 0/1 centésimo (os navegadores usam 100 ms). */
export const ATRASO_GIF_PADRAO = 100;
export const atrasoGif = (ms: number | null | undefined) => (typeof ms === 'number' && ms >= 20 ? ms : ATRASO_GIF_PADRAO);

/** Recorte "cobrir" quadrado centrado de uma fonte l×a (peça animada: o arquivo não é recortado ao enviar). */
export function recorteQuadradoCentro(l: number, a: number): { sx: number; sy: number; lado: number } {
  const lado = Math.min(l, a);
  return { sx: (l - lado) / 2, sy: (a - lado) / 2, lado };
}

/** Tamanho (mantendo a proporção) do desenho reduzido; null = não reduz. */
export function tamanhoDoDesenho(l: number, a: number, lado: number | null): { w: number; h: number } | null {
  if (!lado || l <= 0 || a <= 0) return null;
  const m = Math.max(l, a);
  if (m <= lado) return null;
  const k = lado / m;
  return { w: Math.max(1, Math.round(l * k)), h: Math.max(1, Math.round(a * k)) };
}
