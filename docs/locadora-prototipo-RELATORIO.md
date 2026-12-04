# Relatório do Protótipo — Locadora 3D (`/chronicles/locadora`)

Data: 2026-12-04  
Branch: `feature/locadora-3d` (worktree `D:\smash-locadora`)  
Three.js: `0.187.0` (`@types/three@0.187.0`)

---

## 1. O que foi feito (V1–V5)

- **Camada de dados isolada (`lib/locadora/consoles.ts` e `lib/locadora/games.ts`)**:
  - Leitura dos **21 consoles** (**1.013 jogos**) de `docs/antigravity/dados-locadora.json` preservando a ordem cronológica oficial (`sortChronicle`).
  - `calcularMedianaRazaoCapas` calcula a razão padrão de cada console pela mediana das capas válidas dentro de `[0,5, 1,8]`, com espessura (`boxDepth`) documentada por família e agrupamento em 3 conjuntos (`Nintendo Mesa`, `Portáteis`, `PlayStation & Xbox`).
  - Normalização de `wikiUrl` / `wikiUrlJp` relativos para `https://www.ssbwiki.com`, validação de `?demo=<id>` via `sanitizeYoutubeId` e geração de links de busca de longplay no YouTube (`buildYoutubeLongplayUrl`).
- **Lógica pura testável (`lib/locadora/estado.ts`, `lib/locadora/layout.ts` e `lib/locadora/qualidade.ts`)**:
  - Máquina de estados (`transicionarEstado`) cobrindo `entrada → prateleira → caixa_na_mao → inserindo → tv_ligada → devolvendo → prateleira` e `descreverEstadoAria`.
  - Cálculo de proporção real por capa (`calcularDimensoesCaixa`), grade com larguras variáveis alinhadas pela base sem sobreposição (`calcularLayoutPrateleira`), janela visível (`calcularIndicesVisiveis`), busca por título (`buscarIndicePorTitulo`), pulo por década (`extrairDecadasDisponiveis` / `encontrarIndicePorDecada`), cobertura da TV 16:9 (`calcularFracaoLarguraTv`) e poses de câmera (`calcularPoseCamera`).
  - `qualidade.ts`: define os 3 níveis (**Alta**, **Média**, **Econômica**), resolução procedural de madeira (`resolucaoTexturaMadeira`: `1024 px` em Alta, `512 px` nos demais), seleção inicial automática (`detectarQualidadeInicial`, abrindo `< 768 px` direto em 3D Econômica), rebaixamento automático por FPS (`avaliarRebaixamentoFps`), parâmetros de caixa (`BOX_MATERIAL_LIMITS`) e parâmetro de tom de madeira (`parseTomMadeira`: `"escuro" | "mel"`).
- **Rota, Lista Alternativa e HUD (`app/chronicles/locadora/page.tsx`, `components/locadora/`, `components/ui/CollectiblesMusicBar.tsx`)**:
  - `page.tsx`: suporta `?demo=<id>` (apenas dev) e `?madeira=mel|escuro` (padrão `escuro`).
  - `LocadoraCliente.tsx`: detecta WebGL, `prefers-reduced-motion: reduce` e viewport `< 768 px` (abrindo direto em 3D Econômica no celular); mantém fallback automático para a lista caso falte WebGL, haja redução de movimento ou ocorra `webglcontextlost`; alterna **Ver como lista** / **Ver a locadora**.
  - `ListaAlternativa.tsx`: grade com altura fixa (`220 px`), `object-contain` centralizado, filtro pelos 21 consoles, busca, datas EUA/JP, `WIKI EUA`/`WIKI JP` e botão **"Buscar longplay no YouTube"** no modal quando não há `gameplayYoutubeId`.
  - `HUD.tsx`: seletor de qualidade (`Auto / Alta / Média / Econômica`), alternador ao vivo do tom da madeira (`Escuro / Mel`), seletor agrupado dos 21 consoles com contagem, busca por título + pulo por década nas prateleiras, estática animada na TV antes de exibir o vídeo/ficha 16:9 e correção do contraste das abas no rodapé (`<div role="region">` no lugar de `<footer>` para evitar sobrescrita global).
  - `CollectiblesMusicBar.tsx`: oculta a barra global "Soundtrack" em `/chronicles/locadora` (exceção autorizada em `AJUSTE-SALA-V2.md`).
- **Cena 3D procedural modularizada (`components/locadora/LocadoraCena.tsx` + `components/locadora/cena/`)**:
  - `texturas/geradores.ts`: geração procedural fBm em `<canvas>` para o conjunto compartilhado PBR de madeira (`map`, `normalMap` via filtro de Sobel 3×3 e `roughnessMap` com poros; somente `map` na Econômica), ripas sombreadas para Econômica, painel de palha trançada (cana), trama e relevo do tapete creme, fibras do papel dos *kakejiku*, sombras de contato radiais e utilitários UV/AO.
  - `sala.ts`: `RoomEnvironment` + `PMREMGenerator` para reflexo ambiente suave, `PCFSoftShadowMap`, parede com **96 ripas chanfradas (`RoundedBoxGeometry`) em `InstancedMesh` único** nos níveis Alta/Média (variação de tom e orientação sem repetição visível + AO por vértice), tábuas chanfradas de piso reutilizando o mesmo conjunto PBR, rolos *kakejiku* dinâmicos por grupo ativo e partículas de poeira no ar.
  - `moveis.ts`: móvel baixo com `RoundedBoxGeometry` e veio longitudinal nas tábuas horizontais, painel de **palha trançada** no nicho inferior esquerdo, gaveta com frestas e puxadores, tapete creme com trama/relevo e sombras de contato em todos os apoios.
  - `aparelhos/`: `snes.ts`, `n64.ts`, `generico.ts` (aparelho de mesa parametrizado por console com LED pulsante) e `portatil.ts` (portátil sobre o pedestal com tela azulada e placa do console; ao inserir o cartucho, a gameplay continua na TV 16:9 grande).
  - `caixas.ts`: material fosco fiel à caixa original (`roughness: 0,72`, `clearcoat: 0,04`, `envMapIntensity: 0,16`, zero `emissive`, `anisotropy` até `16` na Alta), filtro CORS seguro para fallbacks remotos, cache/descarte de texturas apenas da janela visível e sombras de contato em `InstancedMesh` único.
  - `tv.ts` e `renderizador.ts`: TV de vidro escuro reflexivo com emissão HDR apenas na tela ativa/LED, `WebGLRenderTarget` em `HalfFloatType` + MSAA 4× (WebGL2), `UnrealBloomPass` seletivo (`threshold: 1,45`) sem halo nas caixas, vinheta sutil e `OutputPass` ao final da cadeia (`ACESFilmicToneMapping`, exposição `0,93`).
- **Testes automatizados (`tests/locadora.test.ts`)**:
  - **12 testes específicos** da locadora (total **52/52** na suíte do projeto) cobrindo os 21 consoles (1.013 jogos), medianas por console, dimensões e limites `[0,5, 1,8]`, layout sem sobreposição alinhado pela base, busca/décadas/janela visível no DS (129 jogos), máquina de estados, cobertura da TV 16:9, seleção/rebaixamento de qualidade e resolução/limites/tom de madeira da V5.

---

## 2. O que ficou de fora

- Modelos 3D dedicados dos outros 19 consoles além de SNES e N64 (cobertos nesta versão por `generico.ts` e `portatil.ts`).
- Integração com Prisma / PostgreSQL para popular `gameplayYoutubeId` em todos os 1.013 jogos.
- Áudio procedural e qualquer textura/modelo baixado da internet.

---

## 3. Como rodar e testar

Em `D:\smash-locadora` (PowerShell):

```powershell
npm run dev -- -p 3910
```

- Rota principal (padrão madeira escura): `http://localhost:3910/chronicles/locadora`
- Variação madeira mel: `http://localhost:3910/chronicles/locadora?madeira=mel`
- Teste do vídeo na TV 16:9 (apenas em desenvolvimento): `http://localhost:3910/chronicles/locadora?demo=dQw4w9WgXcQ`

```powershell
npx tsc --noEmit
npm test
```

> Não execute `npm run build` sem `.env.local`, pois outras páginas consultam o Prisma durante o build.

---

## 4. Decisões técnicas e arquiteturais (com prós e contras)

### Protótipo base (V1)
1. **`Group` por caixa (`bodyMesh` + `coverMesh` + `spineMesh`) em vez de `BoxGeometry` com 6 materiais**
   - **Prós:** reduziu drasticamente as draw calls por caixa visível (de até 6 para 3) e manteve animações por objeto simples.
   - **Contras:** ainda emite 3 draw calls por caixa visível em vez de 1 único `InstancedMesh` para os corpos plásticos.
2. **Alinhamento do `<iframe>` do YouTube por projeção 2D (`Vector3.project`) em vez de `CSS3DRenderer`**
   - **Prós:** evita conflitos de z-index/escala de dois renderizadores, garante dimensões mínimas exigidas pelo YouTube (`>= 200×200 px`) e permite alternar de forma limpa entre `<iframe>` e ficha HTML.
   - **Contras:** o overlay HTML só aparece após a câmera estabilizar em `tv_ligada`.
3. **Preenchimento das prateleiras coluna por coluna + texturas e renderização sob demanda**
   - **Prós:** a ordem cronológica (`sortChronicle`) cresce naturalmente da esquerda para a direita; consumo de GPU cai a zero parado e a memória permanece estável durante trocas de console.
   - **Contras:** exige acionar `requestRender()` em cada interação e usar fila horizontal em colunas em vez de leitura em linhas.

### Ajuste V2 — Direção de arte da sala japonesa e TV 16:9 grande
4. **Nicho central com `boxesSlidingGroup` + `localClippingEnabled` + culling por visibilidade**
   - **Prós:** mantém as 64 caixas dentro do nicho central do móvel embutido sem invadir os nichos laterais nem a TV, e o culling (`entry.group.visible`) derrubou as draw calls da entrada de **222** para **114**.
   - **Contras:** depende de `renderer.localClippingEnabled = true` e atualização explícita de visibilidade ao rolar a prateleira.
5. **TV de tubo grande 16:9 (`3.20 × 1.80`) com recuo dinâmico de câmera por `aspect`**
   - **Prós:** elimina faixas pretas nos vídeos do YouTube e garante cobertura real de **71,7%** da largura em `1280×800` (meta ≥ 60%) e **94,1%** em `390×844` (meta ≥ 90%), mantendo altura ≥ 200 px nos dois formatos.
   - **Contras:** em telas verticais (`390×844`), a ficha da TV dispõe de ~206 px de altura para respeitar o 16:9, exigindo espaçamento compacto para exibir capa, datas e botão de wiki sem rolagem.
6. **Iluminação quente uniforme e paralaxe suave desligada em `prefers-reduced-motion` e `tv_ligada`**
   - **Prós:** deixa parede de ripas, rolos *kakejiku*, móveis e tapete creme totalmente legíveis em monitor comum sem perder o clima acolhedor da referência; desativar paralaxe em `tv_ligada` mantém o player do YouTube exatamente alinhado à moldura.
   - **Contras:** menos contraste dramático de sombras fortes (intencional pelo pedido do dono).
7. **Ocultação de `CollectiblesMusicBar` em `/chronicles/locadora` e HUD compacto no rodapé**
   - **Prós:** remove o erro `"Áudio não encontrado"` quando os MP3/WebM locais não estão presentes e libera o rodapé para o seletor de entrada sem cobrir a TV ou a mesa.
   - **Contras:** altera um componente compartilhado fora de `locadora/` (única exceção explicitamente autorizada).

### Ajuste V3 — Capas inteiras e proporção real das caixas
8. **Geometrias unitárias compartilhadas (`1×1×1` e `1×1`) escaladas por `slot` (`coverWidth / coverHeight`)**
   - **Prós:** mantém apenas **3 geometrias** compartilhadas na GPU para todas as 64 caixas com larguras diferentes, preservando exactamente a proporção real de cada capa sem esticar nem recortar UV, e mantendo `CONSOLE_BOX_SPEC` centralizado em `lib/locadora/layout.ts` (espessura `0.11`, ~1/5 da altura).
   - **Contras:** usa escala por objeto em vez de geometrias distintas; manter borda/lombada finas depende de proporção equilibrada dentro de `[0,5, 1,8]`.
9. **Tratamento `contain` em `CanvasTexture` apenas para razões fora de `[0,5, 1,8]`**
   - **Prós:** logotipos e imagens atípicas não criam caixas desproporcionalmente largas nem são cortados; são desenhados centralizados e inteiros sobre a cor da caixa na razão padrão do console (`1,37` SNES / `1,43` N64).
   - **Contras:** gera uma `CanvasTexture` intermediária descartando a original logo após o desenho (mitigado com `tex.dispose()` imediato).
10. **Modo lista com altura fixa (`220 px`), `object-contain` e título abaixo da capa**
    - **Prós:** capas horizontais (SNES/N64) e verticais convivem na mesma linha da grade sem cortar a faixa `"SUPER NINTENDO"` nem cobrir parte da arte com texto sobreposto.
    - **Contras:** deixa faixas escuras sutis acima/abaixo nas capas horizontais (e nas laterais nas verticais) dentro do quadro alinhado da grade.

### Versão 4 — Todos os 21 consoles (1.013 jogos), visual realista suave e 3D no celular
11. **Modularização prévia em `components/locadora/cena/` (Etapa 0 sem mudança visual)**
    - **Prós:** separou texturas, renderizador, sala, móveis, TV, caixas, câmera, interação e aparelhos mantendo exatamente `114 / 65 / 58` *draw calls* na paridade inicial e isolando recursos para os 3 níveis de qualidade.
    - **Contras:** exige coordenação explícita de `dispose()` entre submódulos no ciclo de desmontagem.
12. **Razão padrão pela mediana das capas (`lib/locadora/consoles.ts`) e janela visível nas prateleiras grandes (DS 129 jogos)**
    - **Prós:** evita distorção em consoles novos sem calibragem manual e mantém apenas as caixas visíveis/vizinhas na GPU (dentro do orçamento de `<= 64 MB`), com busca por título e pulo por década preservando `sortChronicle`.
    - **Contras:** ao rolar rapidamente por prateleiras muito longas em conexão lenta, algumas capas aparecem brevemente com o placeholder escuro antes do carregamento WebP.
13. **Seletor híbrido para os 21 consoles (*kakejiku* dinâmicos + HUD agrupado em 3 famílias)**
    - **Prós:** mantém exatamente os 2 rolos japoneses na parede atualizados conforme o grupo ativo e torna os 21 consoles acessíveis por mouse, toque e teclado com contagem exata de jogos.
    - **Contras:** exige 2 cliques (família → console) no painel quando o console desejado não pertence ao grupo já aberto.
14. **Aparelhos `generico.ts` e `portatil.ts` + TV com busca de longplay no YouTube e estática inicial**
    - **Prós:** todos os 21 consoles funcionam do clique na prateleira à inserção e TV 16:9; portáteis inserem o cartucho no aparelho sobre o pedestal e mostram a gameplay na TV grande; títulos sem `gameplayYoutubeId` oferecem ficha completa e link seguro `"Buscar longplay no YouTube"`.
    - **Contras:** consoles sem modelo próprio compartilham duas silhuetas-base até a modelagem dedicada.
15. **Três níveis de qualidade (`Alta`, `Média`, `Econômica`) e abertura direta em 3D Econômica no celular (`< 768 px`)**
    - **Prós:** celular abre diretamente na experiência 3D fluida (`~79` *draw calls*), mantendo **Ver como lista** visível e rebaixamento automático por FPS + fallback para lista se faltar WebGL, houver `prefers-reduced-motion` ou `webglcontextlost`.
    - **Contras:** celulares com tela pequena abrem com sombras dinâmicas e pós-processamento desligados por padrão (o usuário pode subir manualmente no seletor `Qualidade`).

### Versão 5 — Madeira realista, capas sem halo e sombras de contato (Etapa 6b)
16. **Conjunto PBR procedural compartilhado em `<canvas>` (cor + normalMap Sobel + roughnessMap) e parâmetro `TomMadeira` (`escuro` | `mel`)**
    - **Prós:** gera `1024 px` em `Alta` e `512 px` em `Média` / `Econômica` (somente cor na Econômica), com veio longitudinal nas tábuas horizontais via transformação direta de UV (`transformGeometryUvs`), reaproveitando o mesmo trio de texturas em parede, móvel, suporte e piso sem multiplicar alocações de GPU. O parâmetro `?madeira=mel|escuro` + seletor no HUD permite comparação instantânea ao vivo.
    - **Contras:** geração procedural síncrona em `1024×1024` adiciona ~40–60 ms no carregamento inicial em `Alta` ou ao alternar o tom ao vivo.
17. **Ripas chanfradas em `InstancedMesh` único (`RoundedBoxGeometry` com 1 segmento) e exclusão do `GTAOPass`**
    - **Prós:** todas as 96 ripas verticais da parede (e 12 tábuas do piso) usam `InstancedMesh` com rotação alternada e variação sutil de cor por instância (1 *draw call* por conjunto), eliminando repetição visível com bordas arredondadas e frestas sombreadas. Ao testar `GTAOPass` no `Alta`, o custo dobrou os passes de cena (`436` *draw calls*, `138.671` triângulos e `1 FPS` em SwiftShader, violando o teto de `<= 250`). Remover `GTAOPass` e usar **1 segmento de chanfro** + **AO vertical por vértice** + **sombras de contato em `InstancedMesh`** reduziu para **`207` *draw calls*** e **`27.577` triângulos**.
    - **Contras:** sem oclusão ambiente em tela (`GTAOPass`), cantos pequenos entre móveis dependem apenas da `DirectionalLight` (`PCFSoftShadowMap`), AO por vértice e sombras de contato.
18. **Sombras de contato em `InstancedMesh` único na prateleira (`caixas.ts`) + planos compartilhados nos móveis**
    - **Prós:** agrupa todas as sombras de contato das caixas da prateleira em **1 único *draw call*** (reduziu `Econômica` de `151` para **`134`** *draw calls* na entrada e **`79`** no celular), garantindo que caixas, console, TV, vaso, pedras e banquinho nunca pareçam flutuar em nenhum dos 3 níveis.
    - **Contras:** usa gradiente radial 2D estático sob cada apoio em vez de projeção dinâmica de contorno.
19. **Caixas foscas dentro dos limites físicos + cadeia `HalfFloatType` encerrada por `OutputPass` + bloom seletivo na TV**
    - **Prós:** reduzir as caixas para `roughness: 0,72`, `clearcoat: 0,04`, `metalness: 0`, `envMapIntensity: 0,16` (zero `emissive`), somado a `renderTarget` `HalfFloatType`, `UnrealBloomPass` em `threshold: 1,45`, emissão HDR (`1,75`) apenas na tela ativa da TV/LED, `tvGlow = 0` quando parada e `toneMappingExposure = 0,93` com `OutputPass` ao final da cadeia, eliminou 100% o halo das caixas (`Super Mario 64`, `Mario Party`, `1080°`, `Pokémon Stadium`, `Pokémon Snap`), manteve cores fiéis (`+8,23%` vs original, 0% branco estourado) e corrigiu o contraste da aba ativa no HUD ao trocar `<footer>` por `<div role="region">`.
    - **Contras:** exige suporte a `HalfFloatType` + WebGL2 para combinar MSAA e bloom seletivo em `Alta`.

### Versão 6 — Madeira orgânica de tábua serrada (`mel` padrão, sem cópia e cola)
20. **Tom padrão alterado para `mel` (`#c8934f`, entre `#b9803f` e `#d9a967`, veio `#8f5b2a`) com semente fixa documentada (`SEMENTE_MADEIRA_PADRAO = 20260604`)**
    - **Prós:** entrega o aconchego luminoso pedido pelo dono já na abertura e garante que todas as ripas, tábuas do piso, nós raros e cortes do móvel sejam 100% reproduzíveis a cada carregamento (mudando apenas ao alterar `SEMENTE_MADEIRA_PADRAO`), mantendo o alternador ao vivo `Escuro / Mel` e `?madeira=escuro|mel`.
    - **Contras:** exige manter os mesmos geradores e semente sincronizados se novas peças de mobília forem acrescentadas.
21. **Textura mestra de tábua serrada sem moiré (`2048×1024` cor + normalMap e `1024×512` roughnessMap na Alta; `1024×512` nos demais)**
    - **Prós:** substituiu os fios de 1 pixel da V5 por anéis concêntricos largos em arcos ("chamas") ao redor de troncos virtuais fora das peças, deformados por ruído de baixa frequência (`fbmLowWood`), fibras longitudinais suaves, poros curtos, riscos finos de mineral e 3 nós raros contornados. Reduzir apenas o `roughnessMap` da `Alta` para `1024×512` manteve o trio completo da madeira em **24,00 MB** (incluindo mipmaps) e a cena total em **39,54 MB** (bem abaixo do teto de **64 MB**), com mipmaps e `anisotropy` 16×/8× eliminando serrilhado e moiré.
    - **Contras:** em telas que observam muito de perto o `roughnessMap`, a resolução é metade do mapa de cor (imperceptível na prática graças ao filtro bilinear + mipmaps).
22. **Janelas UV distintas por peça + geometrias mescladas em 1 *draw call* (`mergeGeometries` na parede e no piso)**
    - **Prós:** `sortearJanelasMadeira` em `lib/locadora/madeira.ts` sorteia recortes grandes sem sobreposição entre peças vizinhas (`MIN_NEIGHBOR_UV_DIST = 0,18`), com espelhamento, giro de 180°, variação limitada de cor por vértice (`±5%` lum / `±3%` matiz), clareamento sutil de desgaste nas quinas arredondadas do móvel e nós raros (~1 a cada 15–20 peças). A parede usa **40–55 ripas caneladas visíveis** (proporcionais a 6–9 cm, folgas ±15%, profundidade ±2 mm e prumo ±0,2°), e o piso usa tábuas em **paginação de tijolinho** com juntas alternadas — cada conjunto mesclado em **1 único `Mesh`** (`1 draw call`), preservando o teto de ≤ 250 *draw calls*.
    - **Contras:** após `mergeGeometries`, as ripas individuais ou tábuas não são animáveis separadamente em tempo real (não necessário para estrutura estática).

### Versão 7 — Prateleira Superior com 21 Consoles, Madeira Sem Repetição em Blocos e Ambient Occlusion
23. **Prateleira superior de consoles em `CONSOLE_SHELF_Y = 2,86` (`createConsoleShelf` + 21 modelos procedurais em `aparelhos/`)**
    - **Prós:** modela todos os 21 aparelhos em 3D procedural (`1 Mesh` mesclado por aparelho com cores por vértice + material compartilhado, `min.y` normalizado em `0` sobre a prateleira), exibindo um grupo por vez (`8` Nintendo Mesa, `8` Portáteis, `5` PlayStation & Xbox) já visível no primeiro quadro em `1280×800` e `390×844` sem ser coberto pelo HUD. Cada aparelho tem plaquinha legível abaixo da borda (`makeConsolePlaqueTexture`), sombra de contato em `InstancedMesh` único e realce ao passar o mouse/selecionar (elevação + luz pontual discreta sem bloom). Clicar, tocar ou teclar `1–8` / setas troca o console na prateleira, atualiza os jogos embaixo com transição curta (`0,22 s`) e coloca o **mesmo aparelho 3D real no pedestal da TV** para receber o cartucho.
    - **Contras:** para caber todos os 8 consoles confortavelmente no quadro inicial sem sobreposição em telas de `390 px`, os nomes nas plaquinhas usam as siglas/abreviações curtas (`SNES`, `FDS`, `GCN`, `G&W`, `X360`).
24. **Rolos *kakejiku* decorativos vivos acima da prateleira (`formatarTextoRolos` + `setLivingScrollInfo`)**
    - **Prós:** sobem para `y = 4,22` liberando o espaço da nova prateleira de consoles e deixam de funcionar como seletores — o rolo esquerdo exibe o console ativo e sua família, e o direito mostra a quantidade de jogos e o período em anos (`1990–2000` para SNES, etc.).
    - **Contras:** ficam parcialmente fora do enquadramento lateral quando a câmera dá zoom em `prateleira` ou em telas verticais estreitas (`390×844`).
25. **Madeira vertical contínua sem `RepeatWrapping` (`ClampToEdgeWrapping` + textura mestra `1024×2048` / `roughness 512×1024`)**
    - **Prós:** inverteu o eixo longo da textura mestra para acompanhar o comprimento das ripas (`1024×2048` em `Alta`, `512×1024` em `Média`/`Econômica`), eliminou completamente `RepeatWrapping` na parede e no piso (inclusive no nível `Econômica`) e distribuiu o tronco em 8 faixas verticais não periódicas + 5 nós raros. Medição por blocos de `128×128 px` deu **NCC máximo de `0,6385` na parede** e **`0,6146` no piso** (bem abaixo do teto `0,85`).
    - **Contras:** no nível `Econômica`, sem tábuas mescladas em 3D, a faixa contínua do piso usa um único recorte `[0, 1]` suavizado ao longo de todo o plano para evitar qualquer emenda de repetição.
26. **Ambient Occlusion (comparação `GTAOPass` vs. AO cozido de fresta + mesclagem do móvel)**
    - **Prós:** mesclou todas as peças estáticas do móvel e das prateleiras de jogos em `moveis.ts` em `1 único Mesh` (`-13 draw calls`), adicionou faixas de AO de fresta (`makeLinearAoGradientTexture`) no encontro prateleira-parede, nichos das caixas e rodapé, além de implementar `GTAOPass` em meia resolução (`0,5×`) no `renderizador.ts` para comparação direta. Também corrigiu a liberação explícita de contexto WebGL no `dispose()` (`renderer.forceContextLoss()`) e em `detectWebGL()` para suportar 20+ remontagens sem esgotar o limite de contextos do Chromium.
    - **Contras / Decisão de orçamento:** com `GTAOPass` ativo em `Alta` (`screenSpaceAO: true`), o custo subiu para **`422` *draw calls*** (`92.471` triângulos e `0,8 FPS` em SwiftShader), ultrapassando o teto de `<= 247` (`V5 + 40`). Desativar `screenSpaceAO` em `Alta` e manter **AO cozido de fresta + AO por vértice + sombras de contato** manteve a profundidade nos cantos com apenas **`217` *draw calls*** e **`46.241` triângulos**.

---

## 5. Medições de desempenho, memória de GPU, NCC e brilho das capas

### 5.1 Resumo comparativo da V7 (`Chrome headless + SwiftShader`, `1280×800` e `390×844`)

| Cenário / Nível | Resolução | `calls` | Triângulos | Texturas | Madeira (GPU c/ mipmaps) | Total GPU (estimado) | FPS (`SwiftShader` CPU) |
|---|---|---:|---:|---:|---:|---:|---:|
| Entrada **Alta** (`mel`, c/ `GTAOPass` teste) | `1280×800` | 422 *(acima do teto)* | 92.471 | 85 | 24,00 MB | 40,39 MB | 0,8 * |
| Entrada **Alta** (`mel`, padrão V7 final s/ `GTAOPass`) | `1280×800` | **217** (≤ 247) | 46.241 | 79 | **24,00 MB** | **40,39 MB** (≤ 64 MB) | 0,7 * |
| Entrada **Média** (`mel`) | `1280×800` | **204** | 46.228 | 55 | **8,00 MB** | **17,26 MB** (≤ 64 MB) | 0,5 * |
| Entrada **Econômica** (`mel`) | `1280×800` | **142** (≤ 154) | 2.834 | 58 | **2,67 MB** | **20,38 MB** (≤ 64 MB) | **76,9 FPS** |
| Entrada mobile (**Econômica**, `mel`) | `390×844` | **103** (≤ 154) | 1.860 | 55 | **2,67 MB** | **20,38 MB** (≤ 64 MB) | — |

> \* **Nota sobre FPS no ambiente headless:** no Playwright em `--use-angle=swiftshader`, a renderização contínua por CPU com sombra PCF + PMREM limita `Alta`/`Média` a ~0,5–0,8 FPS enquanto `Econômica` alcança **76,9 FPS**. Em GPU real de desktop, `217` *draw calls* e `46.241` triângulos executam com folga a 60 FPS (protegidos pelo modo `Auto`).

### 5.2 Medição de repetição de madeira por Correlação Cruzada Normalizada (NCC — blocos `128×128 px`)

| Superfície (capturas limpas 1:1) | Pares comparados (`128×128 px` distintos) | Maior NCC medido | Meta V7 |
|---|---|---:|---:|
| Parede de ripas (`1280×800`) | 5 blocos / 10 pares | **0,6385** | `<= 0,85` |
| Piso em tábuas (`1600×900`) | 4 blocos / 6 pares | **0,6146** | `<= 0,85` |

### 5.3 Medição de brilho médio das capas (V5, mantida)

Comparação de luminância sRGB entre o WebP original (`public/assets/boxarts/`) e a região da capa capturada na mesa em `Alta` (`Mario Party`):

| Medição | Luminância média | Pixels estourados (`>= 252`) | Variação vs. original |
|---|---:|---:|---:|
| Imagem original (`Mario Party`) | **150,77** | 2,40% | referência |
| Captura renderizada (`Alta`) | **163,18** | **0,00%** | **`+8,23%`** (meta: `<= +10%`) |

### 5.4 Interação, estabilidade, memória e testes automatizados (V7)

- **Cliques 3D na prateleira superior:** projeção direta sobre a tela em `entrada` atualizou `consoleAtivo` em sequência (`Nintendo 64` em `(355, 305)` e `Nintendo GameCube` em `(697, 305)`), trocando o console no pedestal da TV, os rolos decorativos e as caixas da prateleira inferior.
- **Visibilidade sem sobreposição do HUD:** barra superior até `y = 54 px` (`desktop`) / `87 px` (`mobile`), barra inferior iniciando em `y = 700 px` (`desktop`) / `717 px` (`mobile`), deixando os 8 consoles e suas plaquinhas 100% livres já no primeiro quadro.
- **Estresse — 30 trocas de console + 20 ciclos `Ver como lista` ↔ `Ver a locadora`:** concluído sem esgotamento de contexto WebGL após `renderer.forceContextLoss()`, com `appErrors: []` e `pageErrors: []`.
- **Verificações após edição final:** `npx tsc --noEmit` (0 erros) e `npm test` (**54/54 testes passando**, incluindo o novo teste da V7 validando grupos `8/8/5`, `TROCAR_CONSOLE_PRATELEIRA`, `formatarTextoRolos` e textura vertical `1024×2048` + `roughness 512×1024`).

---

## 6. Próximos passos opcionais de acabamento dos consoles (pós-V7)

1. Todos os **21 aparelhos** já contam com modelos procedurais reconhecíveis em `components/locadora/cena/aparelhos/` (`1 Mesh` mesclado por console) na prateleira superior e no pedestal da TV.
2. Caso o dono queira refinar algum modelo específico depois (como detalhes extras no controle, logotipos dedicados ou variação de cores especiais por console), cada arquivo em `aparelhos/*.ts` é independente e fácil de ajustar.

---

## 7. Observações e problemas conhecidos

1. **Quatro capas do Nintendo DS sem WebP local com bloqueio CORS externo:** 3 jogos do Nintendo DS em `dados-locadora.json` apontam `coverLocalUrl: null` e `coverUrl` no domínio `gamefaqs.gamespot.com`, que bloqueia CORS no WebGL. O carregador restringe o fallback remoto a domínios abertos (`ssb.wiki.gallery` e `upload.wikimedia.org`) e gera a caixa genérica nesses 3 títulos para manter o console 100% sem erros.
2. **Nitidez das capas WebP em close-up (`<= 360 px`):** continua limitada pela resolução dos arquivos locais em `public/assets/boxarts/` (sem baixar imagens maiores).
3. **Requisição `/api/visit` em dev sem banco:** a página retorna HTTP `503` em `/api/visit` quando executada na worktree sem `.env.local` (sem impacto na locadora).

---

## 8. Perguntas para o dono

1. Sobre a **prateleira superior de consoles** e os **rolos informativos acima dela**: o tamanho das plaquinhas e a altura da prateleira ficaram confortáveis em desktop e celular, ou prefere algum ajuste de escala/posição?
2. Sobre o **Ambient Occlusion**: optamos por manter o **AO cozido de fresta + AO por vértice + sombras de contato** (`217` *draw calls*) em vez de `GTAOPass` em tempo real (`422` *draw calls*, acima do limite de orçamento). Esse equilíbrio visual está bom para você ou gostaria de testar o `GTAOPass` como uma opção separada "Ultra"?
3. Sobre a **madeira vertical contínua (`NCC 0,6385 / 0,6146`)** no tom **`mel`** padrão: os veios sem repetição em bloco ficaram naturais tanto na parede quanto no piso?
