/**
 * Regras puras para reconhecer a mesma música em lugares diferentes (arquivo local, banco, vídeo do YouTube).
 * Usadas pelos scripts de música; testadas em tests/music-match.test.ts.
 */

/** Diferença máxima de duração, em segundos, para considerar a mesma gravação. */
export const DURATION_TOLERANCE = 3;

/**
 * Chave de comparação de título: sem acentos, maiúsculas nem pontuação (os nomes de arquivo trocam
 * . : ? / por "_"). Mantém letras latinas, números, kana e kanji.
 */
export const titleKey = (s: string) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9぀-ヿ一-鿿]/g, "");

/** Título de um arquivo: sem a extensão e sem o número da faixa no começo. */
export const fileTitle = (fileName: string) => fileName.replace(/\.[^.]+$/, "").replace(/^\d+(-\d+)?[ .\-]+/, "");

export const decodeEntities = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

/** Chave do título de um vídeo, sem o que é só rótulo ("Super Smash Bros. Ultimate OST", "[HQ]"...). */
export const videoTitleKey = (title: string) => titleKey(decodeEntities(title)
  .replace(/(super\s+)?smash\s+(bros\.?|brothers)(\s+ultimate)?(\s+(music|ost|soundtrack))*(\s+extended)?/gi, " ")
  .replace(/\b(ssbu|smash ultimate)(\s+(music|ost|soundtrack))*/gi, " ")
  .replace(/[\[【(](hq|hd|ost|extended|official|high quality)[\]】)]/gi, " ")
  .replace(/\b(ost|soundtrack)\s*$/i, " "));

/** Menor diferença entre a duração do vídeo e as dos arquivos locais; null se não há arquivo. */
export const durationDiff = (videoSeconds: number, localSeconds: number[]) =>
  localSeconds.length ? Math.min(...localSeconds.map(x => Math.abs(x - videoSeconds))) : null;

/** "Certo" = mesmo título E duração conferida dentro da tolerância. */
export const isSureMatch = (sameTitle: boolean, diff: number | null) => sameTitle && diff !== null && diff <= DURATION_TOLERANCE;
