/** Séries na ordem da tela "Sounds > Music" do Smash Ultimate. O que não estiver aqui vai para o fim. */
export const SERIES_ORDER = [
  "Super Smash Bros.", "Mario", "Donkey Kong", "The Legend of Zelda", "Metroid", "Yoshi", "Kirby", "Star Fox",
  "Pokémon", "F-Zero", "EarthBound", "Fire Emblem", "Game & Watch", "Kid Icarus", "Wario", "Pikmin",
  "Animal Crossing", "Wii Fit", "Punch-Out!!", "Xenoblade Chronicles", "Splatoon", "Metal Gear",
  "Sonic the Hedgehog", "Mega Man", "Pac-Man", "Street Fighter", "Final Fantasy", "Bayonetta", "Castlevania",
  "Persona", "Dragon Quest", "Banjo-Kazooie", "Fatal Fury", "ARMS", "Minecraft", "Tekken", "Kingdom Hearts",
  "Other", "Tracks not listed in Sounds", "Tracks only used in trailers",
];

/** Texto do quadradinho quando a série não tem ícone. */
export const SERIES_SHORT: Record<string, string> = {
  "Super Smash Bros.": "SSB", "Donkey Kong": "DK", "The Legend of Zelda": "ZLD", "Final Fantasy": "FF",
  "Game & Watch": "G&W", "Street Fighter": "SF", "Mega Man": "MM", "Fire Emblem": "FE", "Star Fox": "SF64",
  "Tracks not listed in Sounds": "EXTRA", "Tracks only used in trailers": "PV", "Other": "…",
};

export function seriesInitials(name: string): string {
  return SERIES_SHORT[name] ?? name.replace(/[^\p{L}\p{N} -]/gu, "").split(/[ -]+/).map(w => w[0]).join("").slice(0, 3).toUpperCase();
}

export const seriesRank = (name: string) => { const i = SERIES_ORDER.indexOf(name); return i < 0 ? SERIES_ORDER.length : i; };

/** Ícones do jogo (recortados por scripts/admin/crop-series-icons.ts). */
const ICON_FILES: Record<string, string> = {
  "Super Smash Bros.": "smash", "Mario": "mario", "Donkey Kong": "donkey-kong", "The Legend of Zelda": "zelda", "Metroid": "metroid",
  "Yoshi": "yoshi", "Kirby": "kirby", "Star Fox": "star-fox", "Pokémon": "pokemon", "F-Zero": "f-zero", "EarthBound": "earthbound",
  "Fire Emblem": "fire-emblem", "Game & Watch": "game-and-watch", "Kid Icarus": "kid-icarus", "Wario": "wario", "Pikmin": "pikmin",
  "Animal Crossing": "animal-crossing", "Wii Fit": "wii-fit", "Punch-Out!!": "punch-out", "Xenoblade Chronicles": "xenoblade",
  "Splatoon": "splatoon", "Metal Gear": "metal-gear", "Sonic the Hedgehog": "sonic", "Mega Man": "mega-man", "Pac-Man": "pac-man",
  "Street Fighter": "street-fighter", "Final Fantasy": "final-fantasy", "Bayonetta": "bayonetta", "Castlevania": "castlevania",
  "Persona": "persona", "Dragon Quest": "dragon-quest", "Banjo-Kazooie": "banjo-kazooie", "Fatal Fury": "fatal-fury", "ARMS": "arms",
  "Minecraft": "minecraft", "Tekken": "tekken", "Kingdom Hearts": "kingdom-hearts", "Other": "other",
};

export const seriesIcon = (name: string): string | null => (ICON_FILES[name] ? `/assets/series/${ICON_FILES[name]}.png` : null);
