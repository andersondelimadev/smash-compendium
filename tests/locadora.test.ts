import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONSOLE_GRUPOS,
  CONSOLE_KEYS,
  CONSOLE_REGISTRY,
  buildYoutubeLongplayUrl,
  getAllLocadoraCatalog,
  getLocadoraGames,
  normalizeWikiUrl,
  sanitizeYoutubeId,
} from "../lib/locadora/games";
import {
  calcularMedianaRazaoCapas,
  formatarTextoRolos,
} from "../lib/locadora/consoles";
import {
  descreverEstadoAria,
  ESTADO_INICIAL,
  transicionarEstado,
  type LocadoraState,
} from "../lib/locadora/estado";
import {
  buscarIndicePorTitulo,
  calcularDimensoesCaixa,
  calcularFracaoLarguraTv,
  calcularIndicesVisiveis,
  calcularLayoutPrateleira,
  calcularPoseCamera,
  encontrarIndicePorDecada,
  extrairDecadasDisponiveis,
  SHELF_ROW_BASE_Y,
  TV_SCREEN_HEIGHT,
  TV_SCREEN_WIDTH,
} from "../lib/locadora/layout";
import {
  avaliarRebaixamentoFps,
  BOX_MATERIAL_LIMITS,
  detectarQualidadeInicial,
  dimensoesTexturaMadeira,
  parseTomMadeira,
  QUALIDADE_CONFIGS,
  resolucaoTexturaMadeira,
} from "../lib/locadora/qualidade";
import {
  distanciaCentroJanelas,
  gerarLayoutRipasParede,
  gerarLayoutTabuasPiso,
  janelasSobrepoem,
  KNOT_MAX_GAP,
  KNOT_MIN_GAP,
  MAX_HUE_SHIFT,
  MAX_LUM_SHIFT,
  MIN_NEIGHBOR_UV_DIST,
  SEMENTE_MADEIRA_PADRAO,
  sortearJanelasMadeira,
} from "../lib/locadora/madeira";
import { sortChronicle, type ReleaseEntry } from "../lib/chronicle-order";

test("dados da locadora: carrega os 21 consoles (1.013 jogos) na ordem de sortChronicle", () => {
  assert.equal(CONSOLE_KEYS.length, 21);

  const groupedTotal = CONSOLE_GRUPOS.reduce((acc, g) => acc + g.consoles.length, 0);
  assert.equal(groupedTotal, 21);

  const catalog = getAllLocadoraCatalog();
  let totalGames = 0;

  for (const key of CONSOLE_KEYS) {
    const list = catalog[key];
    totalGames += list.length;
    assert.ok(list.length > 0, `Console vazio: ${key}`);

    const asChronicle: ReleaseEntry[] = list.map((g) => ({
      id: g.id,
      titleNtsc: g.japaneseOnly ? "JP EXCLUSIVE" : g.title,
      titleJpEn: g.japaneseOnly ? g.title : null,
      releaseDateNtsc: g.releaseDateNtsc,
      releaseDateJp: g.releaseDateJp,
      releaseDatePal: g.releaseDatePal,
    }));
    const expectedIds = sortChronicle(asChronicle).map((g) => g.id);
    assert.deepEqual(
      list.map((g) => g.id),
      expectedIds,
      `Ordem divergente de sortChronicle em ${key}`,
    );
  }

  assert.equal(totalGames, 1013);
  assert.equal(catalog["Nintendo DS"].length, 129);
  assert.equal(catalog["Game Boy Advance"].length, 116);
  assert.equal(catalog["Nintendo Entertainment System"].length, 102);
});

test("consoles.ts: mediana das capas define a razão padrão de cada console", () => {
  assert.equal(CONSOLE_REGISTRY["Super Nintendo Entertainment System"].defaultAspect, 1.37);
  assert.equal(CONSOLE_REGISTRY["Nintendo 64"].defaultAspect, 1.43);
  assert.equal(CONSOLE_REGISTRY["Nintendo Entertainment System"].defaultAspect, 0.71);
  assert.equal(CONSOLE_REGISTRY["Nintendo DS"].tipo, "portatil");
  assert.equal(CONSOLE_REGISTRY["Nintendo DS"].modeloAparelho, "portatil");
  assert.equal(CONSOLE_REGISTRY["Nintendo GameCube"].modeloAparelho, "generico");

  assert.equal(
    calcularMedianaRazaoCapas([
      { coverWidth: 200, coverHeight: 280 }, // 0.71
      { coverWidth: 360, coverHeight: 250 }, // 1.44
      { coverWidth: 300, coverHeight: 300 }, // 1.00
      { coverWidth: 400, coverHeight: 100 }, // 4.00 (ignorado)
    ]),
    1,
  );
});

test("normaliza URLs relativas de wiki, valida ?demo= e gera link de longplay", () => {
  assert.equal(normalizeWikiUrl("/Super_Mario_World"), "https://www.ssbwiki.com/Super_Mario_World");
  assert.equal(normalizeWikiUrl("https://en.wikipedia.org/wiki/F-Zero"), "https://en.wikipedia.org/wiki/F-Zero");
  assert.equal(normalizeWikiUrl(null), null);

  assert.equal(sanitizeYoutubeId("dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(sanitizeYoutubeId("invalid"), null);
  assert.equal(sanitizeYoutubeId("<script>alert(1)</script>"), null);

  assert.equal(
    buildYoutubeLongplayUrl("Super Mario 64", "Nintendo 64"),
    "https://www.youtube.com/results?search_query=Super%20Mario%2064%20Nintendo%2064%20longplay",
  );
});

test("dimensões das caixas respeitam razão real, limites [0.5, 1.8] e espessura por console", () => {
  const horiz = calcularDimensoesCaixa(360, 251, "Super Nintendo Entertainment System");
  assert.equal(horiz.fitMode, "exact");
  assert.ok(Math.abs(horiz.aspect - 360 / 251) < 0.001);
  assert.equal(horiz.depth, CONSOLE_REGISTRY["Super Nintendo Entertainment System"].boxDepth);

  const vert = calcularDimensoesCaixa(269, 360, "Super Nintendo Entertainment System");
  assert.equal(vert.fitMode, "exact");
  assert.ok(vert.width < vert.height);

  const logoSnes = calcularDimensoesCaixa(360, 90, "Super Nintendo Entertainment System");
  assert.equal(logoSnes.fitMode, "contain");
  assert.equal(logoSnes.aspect, 1.37);

  const semCapa = calcularDimensoesCaixa(null, null, "Nintendo GameCube");
  assert.equal(semCapa.fitMode, "generic");
  assert.equal(semCapa.aspect, CONSOLE_REGISTRY["Nintendo GameCube"].defaultAspect);
  assert.equal(semCapa.depth, CONSOLE_REGISTRY["Nintendo GameCube"].boxDepth);
});

test("layout da prateleira: mistura de horizontais e verticais sem sobreposição e alinhadas pela base", () => {
  for (const consoleKey of [
    "Super Nintendo Entertainment System",
    "Nintendo 64",
    "Nintendo DS",
    "PlayStation 2",
  ] as const) {
    const games = getLocadoraGames(consoleKey);
    const layout = calcularLayoutPrateleira(games, consoleKey);
    assert.equal(layout.slots.length, games.length);

    for (let i = 0; i < layout.slots.length; i++) {
      const a = layout.slots[i]!;
      const expectedBaseY = SHELF_ROW_BASE_Y[a.row as 0 | 1 | 2];
      assert.ok(
        Math.abs(a.y - a.height / 2 - expectedBaseY) < 1e-6,
        `Caixa ${i} fora da base esperada da fileira ${a.row}`,
      );

      for (let j = i + 1; j < layout.slots.length; j++) {
        const b = layout.slots[j]!;
        const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2;
        const overlapY = Math.abs(a.y - b.y) < (a.height + b.height) / 2;
        assert.equal(
          overlapX && overlapY,
          false,
          `Sobreposição detectada entre slots ${i} e ${j} em ${consoleKey}`,
        );
      }
      if (i > 0) {
        const prev = layout.slots[i - 1]!;
        assert.ok(a.x >= prev.x, `Ordem X regressiva no índice ${i}`);
      }
    }
  }
});

test("busca por título e pulo por década funcionam em prateleiras grandes (DS 129 jogos)", () => {
  const ds = getLocadoraGames("Nintendo DS");
  const decadas = extrairDecadasDisponiveis(ds);
  assert.ok(decadas.includes(2000));
  assert.ok(decadas.includes(2010));

  const idx2010 = encontrarIndicePorDecada(ds, 2010);
  assert.ok(idx2010 > 0);

  const idxFound = buscarIndicePorTitulo(ds, "Mario");
  assert.ok(idxFound >= 0);
  assert.ok(ds[idxFound]!.title.toLowerCase().includes("mario"));
  assert.equal(buscarIndicePorTitulo(ds, "   "), -1);
});

test("janela visível retorna apenas caixas próximas ao scrollX", () => {
  const ds = getLocadoraGames("Nintendo DS");
  const layout = calcularLayoutPrateleira(ds, "Nintendo DS");
  const visible = calcularIndicesVisiveis(layout.slots, layout.minScrollX, 2.0);
  assert.ok(visible.length > 0 && visible.length < 30);
  assert.ok(visible.includes(0));
  assert.ok(!visible.includes(128));
});

test("máquina de estados: percorre fluxo completo e retorna à prateleira", () => {
  let state: LocadoraState = ESTADO_INICIAL;

  state = transicionarEstado(state, {
    type: "SELECIONAR_CONSOLE",
    console: "Nintendo DS",
  });
  assert.equal(state.fase, "prateleira");
  assert.equal(state.consoleAtivo, "Nintendo DS");

  state = transicionarEstado(state, { type: "FOCAR_JOGO", indice: 2, total: 129 });
  assert.equal(state.indiceFocado, 2);

  state = transicionarEstado(state, { type: "PEGAR_CAIXA", jogoId: "ds1", indice: 2 });
  assert.equal(state.fase, "caixa_na_mao");
  assert.equal(state.jogoSelecionadoId, "ds1");

  const voltou = transicionarEstado(state, { type: "SOLTAR_CAIXA" });
  assert.equal(voltou.fase, "prateleira");
  assert.equal(voltou.jogoSelecionadoId, null);

  state = transicionarEstado(state, { type: "INSERIR_CARTUCHO" });
  assert.equal(state.fase, "inserindo");

  state = transicionarEstado(state, { type: "ANIMACAO_INSERCAO_CONCLUIDA" });
  assert.equal(state.fase, "tv_ligada");

  state = transicionarEstado(state, { type: "DEVOLVER_CARTUCHO" });
  assert.equal(state.fase, "devolvendo");

  state = transicionarEstado(state, { type: "ANIMACAO_DEVOLUCAO_CONCLUIDA" });
  assert.equal(state.fase, "prateleira");
  assert.equal(state.jogoSelecionadoId, null);
  assert.equal(state.indiceFocado, 2);
});

test("máquina de estados: ignora transições inválidas", () => {
  assert.equal(
    transicionarEstado(ESTADO_INICIAL, { type: "INSERIR_CARTUCHO" }),
    ESTADO_INICIAL,
  );
  assert.equal(
    transicionarEstado(ESTADO_INICIAL, { type: "DEVOLVER_CARTUCHO" }),
    ESTADO_INICIAL,
  );
});

test("poses de câmera e cobertura da TV 16:9 (>= 60% desktop, >= 90% celular)", () => {
  const n64Games = getLocadoraGames("Nintendo 64");
  const layout = calcularLayoutPrateleira(n64Games, "Nintendo 64");
  const entrada = calcularPoseCamera("entrada", null, 0);
  const prateleira = calcularPoseCamera("prateleira", "Nintendo 64", layout.minScrollX);
  const tv = calcularPoseCamera("tv_ligada", "Nintendo 64", 0, layout.slots[0]);
  const tvMobile = calcularPoseCamera("tv_ligada", "Nintendo 64", 0, layout.slots[0], 390 / 844);

  for (const pose of [entrada, prateleira, tv, tvMobile]) {
    for (const v of [...pose.position, ...pose.target]) {
      assert.ok(Number.isFinite(v));
    }
  }
  assert.ok(tvMobile.position[2] > tv.position[2]);

  assert.ok(Math.abs(TV_SCREEN_WIDTH / TV_SCREEN_HEIGHT - 16 / 9) < 0.001);
  const desktop = calcularFracaoLarguraTv(1280 / 800);
  assert.ok(desktop.widthFraction >= 0.6);
  assert.ok(desktop.heightFraction * 800 >= 200);

  const mobile = calcularFracaoLarguraTv(390 / 844);
  assert.ok(mobile.widthFraction >= 0.9);
  assert.ok(mobile.heightFraction * 844 >= 200);
});

test("qualidade.ts: escolha inicial por dispositivo e rebaixamento por FPS", () => {
  assert.equal(detectarQualidadeInicial({ innerWidth: 390, isTouch: true }), "economica");
  assert.equal(
    detectarQualidadeInicial({ innerWidth: 1280, prefersReducedMotion: true }),
    "economica",
  );
  assert.equal(
    detectarQualidadeInicial({ innerWidth: 1280, deviceMemory: 4, hardwareConcurrency: 4 }),
    "media",
  );
  assert.equal(
    detectarQualidadeInicial({ innerWidth: 1280, deviceMemory: 16, hardwareConcurrency: 8 }),
    "alta",
  );

  assert.equal(avaliarRebaixamentoFps("alta", 35), "media");
  assert.equal(avaliarRebaixamentoFps("alta", 58), "alta");
  assert.equal(avaliarRebaixamentoFps("media", 20), "economica");
  assert.equal(avaliarRebaixamentoFps("economica", 15), "economica");

  assert.equal(QUALIDADE_CONFIGS.alta.postProcessing, "full");
  assert.equal(QUALIDADE_CONFIGS.media.postProcessing, "vignette");
  assert.equal(QUALIDADE_CONFIGS.economica.shadows, false);
});

test("V5 materiais: resolução de textura por nível, limites das caixas e parâmetro de madeira", () => {
  assert.equal(resolucaoTexturaMadeira("alta"), 1024);
  assert.equal(resolucaoTexturaMadeira("media"), 512);
  assert.equal(resolucaoTexturaMadeira("economica"), 512);

  const dimsAlta = dimensoesTexturaMadeira("alta");
  assert.equal(dimsAlta.width, 1024);
  assert.equal(dimsAlta.height, 2048);
  assert.equal(dimsAlta.roughnessWidth, 512);
  assert.equal(dimsAlta.roughnessHeight, 1024);

  assert.equal(QUALIDADE_CONFIGS.alta.woodTextureSize, 1024);
  assert.equal(QUALIDADE_CONFIGS.media.woodTextureSize, 512);
  assert.equal(QUALIDADE_CONFIGS.economica.woodMaps, "colorOnly");
  assert.equal(QUALIDADE_CONFIGS.alta.beveledSlats, true);
  assert.equal(QUALIDADE_CONFIGS.economica.beveledSlats, false);
  assert.equal(QUALIDADE_CONFIGS.economica.contactShadows, true);

  assert.equal(parseTomMadeira(undefined), "mel");
  assert.equal(parseTomMadeira("invalido"), "mel");
  assert.equal(parseTomMadeira("mel"), "mel");
  assert.equal(parseTomMadeira("escuro"), "escuro");
  assert.equal(parseTomMadeira(["ESCURO"]), "escuro");

  assert.ok(BOX_MATERIAL_LIMITS.roughness >= 0.6 && BOX_MATERIAL_LIMITS.roughness <= 0.8);
  assert.equal(BOX_MATERIAL_LIMITS.metalness, 0);
  assert.ok(BOX_MATERIAL_LIMITS.clearcoat <= 0.06);
  assert.ok(BOX_MATERIAL_LIMITS.envMapIntensity <= 0.2);
});

test("V6 madeira: janelas distintas, determinismo por semente, limites de tom, nós raros e layout orgânico", () => {
  const j1 = sortearJanelasMadeira(60, SEMENTE_MADEIRA_PADRAO);
  const j2 = sortearJanelasMadeira(60, SEMENTE_MADEIRA_PADRAO);
  assert.deepEqual(j1, j2, "Mesma semente deve gerar janelas idênticas");

  const jOutra = sortearJanelasMadeira(60, SEMENTE_MADEIRA_PADRAO + 1);
  assert.notDeepEqual(j1, jOutra, "Semente diferente deve gerar novo sorteio");

  for (let i = 0; i < j1.length; i++) {
    const cur = j1[i]!;
    assert.ok(cur.u0 >= 0 && cur.u0 + cur.uSpan <= 1.0001);
    assert.ok(cur.v0 >= 0 && cur.v0 + cur.vSpan <= 1.0001);
    assert.ok(Math.abs(cur.lumShift) <= MAX_LUM_SHIFT + 1e-9);
    assert.ok(Math.abs(cur.hueShift) <= MAX_HUE_SHIFT + 1e-9);

    if (i > 0) {
      const prev = j1[i - 1]!;
      assert.equal(
        janelasSobrepoem(prev, cur),
        false,
        `Peças vizinhas ${i - 1} e ${i} não podem sobrepor janelas`,
      );
      assert.ok(
        distanciaCentroJanelas(prev, cur) >= MIN_NEIGHBOR_UV_DIST,
        `Distância mínima entre vizinhas ${i - 1} e ${i} abaixo de ${MIN_NEIGHBOR_UV_DIST}`,
      );
      assert.equal(prev.hasKnot && cur.hasKnot, false, "Nós não podem cair em peças vizinhas");
    }
  }

  // Regra de nós raros (~1 a cada 15..20 peças)
  const sample100 = sortearJanelasMadeira(100, SEMENTE_MADEIRA_PADRAO);
  const knotsCount = sample100.filter((j) => j.hasKnot).length;
  assert.ok(knotsCount >= 4 && knotsCount <= 8, `Quantidade inesperada de nós: ${knotsCount}`);
  assert.ok(KNOT_MIN_GAP >= 15 && KNOT_MAX_GAP <= 20);

  // Ripas da parede (40–55 visíveis na largura ~12,88 un. da câmera de entrada, larguras/folgas variadas)
  const ripas = gerarLayoutRipasParede(18, SEMENTE_MADEIRA_PADRAO);
  const visiveis = ripas.filter((r) => Math.abs(r.x) <= 6.44);
  assert.ok(visiveis.length >= 40 && visiveis.length <= 55, `Visíveis: ${visiveis.length}`);
  const distinctWidths = new Set(ripas.map((r) => r.width.toFixed(3)));
  assert.ok(distinctWidths.size > 10, "Ripas devem variar em largura");

  // Piso em tijolinho: juntas de fileiras vizinhas não coincidem
  const tabuas = gerarLayoutTabuasPiso(24, 18, SEMENTE_MADEIRA_PADRAO + 101);
  assert.ok(tabuas.length > 90);
  const row0EndX = tabuas.find((t) => t.rowIndex === 0)!.x + tabuas.find((t) => t.rowIndex === 0)!.length / 2;
  const row1EndX = tabuas.find((t) => t.rowIndex === 1)!.x + tabuas.find((t) => t.rowIndex === 1)!.length / 2;
  assert.ok(Math.abs(row0EndX - row1EndX) > 0.2, "Juntas entre fileiras vizinhas devem ser alternadas");
});

test("descrição acessível aria-live reflete estado e jogo", () => {
  const smw = getLocadoraGames("Super Nintendo Entertainment System").find(
    (g) => g.title === "Super Mario World",
  )!;
  const naMao: LocadoraState = {
    fase: "caixa_na_mao",
    consoleAtivo: "Super Nintendo Entertainment System",
    jogoSelecionadoId: smw.id,
    indiceFocado: 2,
  };
  assert.equal(descreverEstadoAria(naMao, smw), "Caixa de Super Mario World na mão.");
});

test("V7 prateleira de consoles, grupos 8/8/5, estado TROCAR_CONSOLE_PRATELEIRA e rolos vivos", () => {
  assert.deepEqual(
    CONSOLE_GRUPOS.map((g) => g.consoles.length),
    [8, 8, 5],
  );
  const allGrouped = CONSOLE_GRUPOS.flatMap((g) => g.consoles);
  assert.equal(allGrouped.length, 21);
  assert.equal(new Set(allGrouped).size, 21);

  const trocado = transicionarEstado(
    { ...ESTADO_INICIAL, indiceFocado: 4 },
    { type: "TROCAR_CONSOLE_PRATELEIRA", console: "Nintendo 64" },
  );
  assert.equal(trocado.fase, "entrada");
  assert.equal(trocado.consoleAtivo, "Nintendo 64");
  assert.equal(trocado.indiceFocado, 0);

  const mantido = transicionarEstado(
    { ...trocado, fase: "prateleira", indiceFocado: 3 },
    { type: "TROCAR_CONSOLE_PRATELEIRA", console: "Nintendo 64" },
  );
  assert.equal(mantido.fase, "prateleira");
  assert.equal(mantido.indiceFocado, 3);

  const snesGames = getLocadoraGames("Super Nintendo Entertainment System");
  const textoSnes = formatarTextoRolos("Super Nintendo Entertainment System", snesGames);
  assert.equal(textoSnes.esquerdaTitulo, CONSOLE_REGISTRY["Super Nintendo Entertainment System"].label);
  assert.equal(textoSnes.esquerdaSubtitulo, "NINTENDO DE MESA");
  assert.equal(textoSnes.direitaTitulo, `${snesGames.length} JOGOS`);
  assert.match(textoSnes.direitaSubtitulo, /^199\d–200\d$/);

  const textoVazio = formatarTextoRolos("Wii U", []);
  assert.equal(textoVazio.direitaTitulo, "0 JOGOS");
  assert.equal(textoVazio.direitaSubtitulo, "PERÍODO N/D");
});
