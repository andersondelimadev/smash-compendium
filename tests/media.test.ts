import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { boxArtLocalUrl, cdnUrl, clipPoster, localImageUrl, urlKey, wikiImageKey } from "../lib/media-config";
import { SERIES_ORDER, seriesIcon, seriesInitials, seriesRank } from "../app/music/series";
import previewIds from "../lib/music-previews.json";

const wiki = (name: string) => `https://ssb.wiki.gallery/images/a/ab/${name}.png`;

test("sem CDN configurada o caminho não muda", () => {
  assert.equal(cdnUrl("/videos/a.webm"), "/videos/a.webm");
  assert.equal(cdnUrl("https://exemplo.com/a.webm"), "https://exemplo.com/a.webm");
});

test("colecionável local ganha miniatura; spirit aberto usa o tamanho médio", () => {
  assert.equal(localImageUrl("/assets/collectibles/TROPHY-X.png", "thumb"), "/assets/collectibles/thumbs/TROPHY-X.webp");
  assert.equal(localImageUrl("/assets/collectibles/SPIRIT-X.png", "full"), "/assets/collectibles/md/SPIRIT-X.webp");
  assert.equal(localImageUrl("/assets/collectibles/TROPHY-X.png", "full"), "/assets/collectibles/TROPHY-X.png");
});

test("imagens da wiki apontam para a cópia local", () => {
  assert.equal(localImageUrl(wiki("Mario_Trophy_Melee"), "thumb"), "/assets/trophies/thumbs/Mario_Trophy_Melee.webp");
  assert.equal(localImageUrl(wiki("Ness_SSBU"), "md"), "/assets/renders/md/Ness_SSBU.webp");
  assert.equal(localImageUrl(wiki("Ness_SSBU"), "full"), "/assets/renders/Ness_SSBU.webp");
  assert.equal(wikiImageKey("https://outro.site/x.png"), null);
});

test("vazio e animações externas ficam como estão", () => {
  assert.equal(localImageUrl(null, "thumb"), "");
  assert.equal(localImageUrl("https://exemplo.com/a.gif", "thumb"), "https://exemplo.com/a.gif");
});

// Os arquivos das capas no disco têm este nome: se o cálculo mudar, todas as capas somem.
test("o nome local das capas não pode mudar", () => {
  const url = "https://exemplo.com/capa.jpg";
  assert.equal(urlKey(url), "c3df957088bf2828");
  assert.equal(boxArtLocalUrl(url, "sm"), `/assets/boxarts/sm/${urlKey(url)}.webp`);
});

test("a capa de um clipe só existe para clipes locais", () => {
  assert.equal(clipPoster("/assets/media/SSBM/a.webm"), "/assets/media/SSBM/a.poster.webp");
  assert.equal(clipPoster("/videos/a.webm"), undefined);
});

test("todo ícone de série citado no código existe no disco", () => {
  for (const name of SERIES_ORDER) {
    const icon = seriesIcon(name);
    if (icon) assert.ok(existsSync(`public${icon}`), `falta ${icon} (${name})`);
    else assert.ok(seriesInitials(name).length > 0, name);
  }
});

test("série desconhecida vai para o fim", () => {
  assert.ok(seriesRank("Série Nova") > seriesRank("Tracks only used in trailers"));
});

test("a lista de prévias não tem repetidos", () => {
  assert.equal(new Set(previewIds).size, previewIds.length);
  assert.ok(readFileSync("lib/music-previews.json", "utf8").startsWith("["));
});
