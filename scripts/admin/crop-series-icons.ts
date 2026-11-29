/**
 * Recorta os ícones de série da folha "Series Icons" (Spriters Resource) e grava um PNG branco com fundo
 * transparente por série em public/assets/series/. A folha (fora do git) fica em images/.
 *
 *   npx tsx scripts/admin/crop-series-icons.ts
 */
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const SHEET = "images/Nintendo Switch - Super Smash Bros. Ultimate - Miscellaneous - Series Icons.png";
const OUT = "public/assets/series";

// folha de 2571x6160: em cima, 10 colunas de 257 px (6 linhas); embaixo, 5 colunas de 513 px (9 linhas)
const big = (row: number, col: number) => ({ left: col * 513 + 3, top: 6 * 257 + row * 513 + 3, width: 508, height: 508 });
const small = (row: number, col: number) => ({ left: col * 257 + 3, top: row * 257 + 3, width: 252, height: 252 });

const ICONS: Record<string, ReturnType<typeof big>> = {
  "bayonetta": big(0, 0), "castlevania": big(0, 1), "donkey-kong": big(0, 2), "animal-crossing": big(0, 3),
  "final-fantasy": big(1, 1), "fire-emblem": big(1, 2), "f-zero": big(1, 3), "game-and-watch": big(1, 4),
  "kirby": big(2, 1), "mario": big(2, 2), "metal-gear": big(2, 3), "metroid": big(2, 4),
  "earthbound": big(3, 2), "pac-man": big(3, 3), "kid-icarus": big(3, 4),
  "pikmin": big(4, 0), "pokemon": big(4, 1), "punch-out": big(4, 2), "mega-man": big(4, 3), "smash": big(4, 4),
  "sonic": big(5, 0), "splatoon": big(5, 1), "star-fox": big(5, 2), "street-fighter": big(5, 3), "wario": big(5, 4),
  "wii-fit": big(6, 0), "xenoblade": big(6, 1), "yoshi": big(6, 2), "zelda": big(6, 3), "persona": big(6, 4),
  "dragon-quest": big(7, 0), "banjo-kazooie": big(7, 1), "fatal-fury": big(7, 2), "arms": big(7, 3), "minecraft": big(7, 4),
  "tekken": big(8, 0), "kingdom-hearts": big(8, 1),
  "other": small(0, 6), // as reticências só existem na parte de cima
};

async function main() {
  mkdirSync(OUT, { recursive: true });
  for (const [slug, area] of Object.entries(ICONS)) {
    // o desenho é branco sobre preto: o brilho vira a transparência
    const cell = await sharp(SHEET).extract(area).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
    const { width, height, channels } = cell.info;
    const rgba = Buffer.alloc(width * height * 4, 255);
    let x0 = width, y0 = height, x1 = 0, y1 = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const a = cell.data[(y * width + x) * channels]!;
      const alpha = a < 12 ? 0 : a;
      rgba[(y * width + x) * 4 + 3] = alpha;
      if (alpha > 40) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    }
    if (x1 <= x0) throw new Error(`célula vazia: ${slug}`);
    // recorta no desenho e centraliza num quadrado, para todos terem o mesmo tamanho visual
    const w = x1 - x0 + 1, h = y1 - y0 + 1, side = Math.max(w, h);
    const square = await sharp(rgba, { raw: { width, height, channels: 4 } })
      .extract({ left: x0, top: y0, width: w, height: h })
      .extend({ top: Math.floor((side - h) / 2), bottom: Math.ceil((side - h) / 2), left: Math.floor((side - w) / 2), right: Math.ceil((side - w) / 2), background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png().toBuffer();
    await sharp(square).resize(192, 192).png({ palette: true }).toFile(`${OUT}/${slug}.png`);
  }
  // folha de conferência (fora do git), na ordem acima
  const slugs = Object.keys(ICONS), cols = 8;
  await sharp({ create: { width: cols * 200, height: Math.ceil(slugs.length / cols) * 200, channels: 4, background: { r: 27, g: 37, b: 196, alpha: 1 } } })
    .composite(slugs.map((s, i) => ({ input: `${OUT}/${s}.png`, left: (i % cols) * 200 + 4, top: Math.floor(i / cols) * 200 + 4 })))
    .png().toFile("scratch/series-conferencia.png");
  console.log(`${slugs.length} ícones em ${OUT}`);
}
main();
