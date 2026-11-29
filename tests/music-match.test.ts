import { test } from "node:test";
import assert from "node:assert/strict";
import { durationDiff, fileTitle, isSureMatch, titleKey, videoTitleKey } from "../lib/music-match";

test("o nome do arquivo bate com o título do banco apesar da pontuação trocada", () => {
  assert.equal(titleKey(fileTitle("01 Ground Theme - Super Mario Bros_.flac")), titleKey("Ground Theme - Super Mario Bros."));
});

test("tira o número da faixa (e o do disco) e a extensão", () => {
  assert.equal(fileTitle("100 Stadium Theme.flac"), "Stadium Theme");
  assert.equal(fileTitle("2-05 Fever.m4a"), "Fever");
});

test("não corta número que faz parte do nome", () => {
  assert.equal(fileTitle("07 3D Hot Rally.mp3"), "3D Hot Rally");
});

test("ignora acentos e maiúsculas, e trata & como and", () => {
  assert.equal(titleKey("Pokémon Red & Blue"), titleKey("POKEMON red and blue"));
});

test("títulos em japonês não viram chave vazia", () => {
  assert.notEqual(titleKey("命の灯火"), "");
});

test("versões diferentes continuam diferentes", () => {
  assert.notEqual(titleKey("Brinstar Depths"), titleKey("Brinstar Depths (Melee)"));
});

test("remove os rótulos comuns do título do vídeo", () => {
  const want = titleKey("Brinstar Depths");
  for (const video of [
    "Brinstar Depths - Super Smash Bros. Ultimate Music",
    "Brinstar Depths - Super Smash Bros Ultimate Soundtrack",
    "Brinstar Depths [HQ] - Super Smash Bros. Ultimate OST",
    "Brinstar Depths - SSBU OST",
  ]) assert.equal(videoTitleKey(video), want, video);
});

test("entende apóstrofo codificado pela API do YouTube", () => {
  assert.equal(videoTitleKey("Ashley&#39;s Song - Super Smash Bros. Ultimate"), titleKey("Ashley's Song"));
});

test("a diferença de duração usa o arquivo mais próximo", () => {
  assert.equal(durationDiff(100, [160, 102]), 2);
  assert.equal(durationDiff(100, []), null);
});

test("só é certo com mesmo título E duração dentro de 3 segundos", () => {
  assert.equal(isSureMatch(true, 3), true);
  assert.equal(isSureMatch(true, 3.1), false);
  assert.equal(isSureMatch(false, 0), false);
  assert.equal(isSureMatch(true, null), false, "sem arquivo para conferir não grava sozinho");
});
