import { test } from "node:test";
import assert from "node:assert/strict";
import { isExclusiveEntry, parseReleaseDate, sortChronicle, type ReleaseEntry } from "../lib/chronicle-order";

const game = (id: string, titleNtsc: string, extra: Partial<ReleaseEntry> = {}): ReleaseEntry =>
  ({ id, titleNtsc, titleJpEn: null, releaseDateNtsc: null, releaseDateJp: null, releaseDatePal: null, ...extra });
const ids = (l: ReleaseEntry[]) => l.map(g => g.id);

test("entende os formatos de data que existem no banco", () => {
  for (const d of ["1982", "1989/07/27", "09/29/1996", "08/1992", "10/1995Not released"]) {
    assert.ok(Number.isFinite(parseReleaseDate(d)), d);
  }
});

test("sem data vai para o fim", () => {
  for (const d of [null, "", "—", "TBA"]) assert.equal(parseReleaseDate(d), Infinity, String(d));
});

test("reconhece as entradas exclusivas", () => {
  assert.equal(isExclusiveEntry({ titleNtsc: "JP EXCLUSIVE" }), true);
  assert.equal(isExclusiveEntry({ titleNtsc: "PAL EXCLUSIVE" }), true);
  assert.equal(isExclusiveEntry({ titleNtsc: "Super Mario 64" }), false);
});

test("ordena pela data mais antiga entre as regiões", () => {
  const list = [
    game("b", "B", { releaseDateNtsc: "01/01/1995" }),
    game("sem", "Sem data"),
    game("a", "A", { releaseDateNtsc: "01/01/1999", releaseDateJp: "1990/01/01" }),
  ];
  assert.deepEqual(ids(sortChronicle(list)), ["a", "b", "sem"]);
});

test("mantém lado a lado a versão japonesa e a internacional, a mais antiga primeiro", () => {
  const list = [
    game("us", "Wave Race 64", { releaseDateNtsc: "11/04/1996" }),
    game("meio", "Outro Jogo", { releaseDateNtsc: "10/01/1996" }),
    game("jp", "JP EXCLUSIVE", { titleJpEn: "Wave Race 64", releaseDateJp: "1996/09/27" }),
  ];
  assert.deepEqual(ids(sortChronicle(list)), ["jp", "us", "meio"]);
});

test("não perde nem duplica jogos", () => {
  const list = [
    game("1", "Tennis"), game("2", "JP EXCLUSIVE", { titleJpEn: "Tennis" }), game("3", "JP EXCLUSIVE", { titleJpEn: "Tennis" }),
    game("4", "JP EXCLUSIVE"),
  ];
  assert.deepEqual(ids(sortChronicle(list)).sort(), ["1", "2", "3", "4"]);
});
