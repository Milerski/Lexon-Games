/**
 * Katalog her pro portál Lexon Games.
 * Zatím je prázdný – jakmile přidáš hru (např. z GitHubu), stačí vložit objekt do pole PORTAL_GAMES.
 *
 * Příklad položky:
 * {
 *   id: "moje-hra",
 *   slug: "moje-hra",
 *   title: "Název hry",
 *   category: "arcade",
 *   description: "Krátký popis hry.",
 *   controls: "Šipky nebo WASD pro pohyb, Mezerník pro skok.",
 *   thumbnail: "games/moje-hra/thumb.png", // volitelné
 *   url: "games/moje-hra/index.html",       // lokální cesta nebo URL hry
 *   githubUrl: "https://github.com/uzivatel/repo", // volitelné
 *   tags: ["arkáda", "pixel"],
 *   isNew: true,
 *   plays: 0,
 *   addedAt: "2026-12-10"
 * }
 */

window.PORTAL_CATEGORIES = [
  { id: "all", label: "Všechny hry", icon: "🎮" },
  { id: "cards", label: "Karetní", icon: "🃏" },
  { id: "casino", label: "Kasino", icon: "🎰" },
  { id: "action", label: "Akční", icon: "💥" },
  { id: "arcade", label: "Arkády", icon: "🕹️" },
  { id: "puzzle", label: "Logické", icon: "🧩" },
  { id: "racing", label: "Závodní", icon: "🏎️" },
  { id: "adventure", label: "Dobrodružné", icon: "🗺️" },
  { id: "strategy", label: "Strategie", icon: "♟️" },
  { id: "sports", label: "Sportovní", icon: "⚽" },
  { id: "multiplayer", label: "Pro 2 hráče", icon: "👥" }
];

window.PORTAL_GAMES = [
  {
    id: "blackjack",
    slug: "blackjack",
    title: "Blackjack",
    categories: ["cards", "casino"],
    description:
      "Kasinový Blackjack přímo v prohlížeči se 4 balíčky karet, žetony, podporou Double 2×, Splitu i výplaty 3:2 za přirozený Blackjack.",
    controls:
      "Myší klikni na žetony a akční tlačítka. Klávesové zkratky: H / Mezerník = Další karta, S = Stát, D = Double 2×, P = Split, Enter = Rozdat / Další kolo.",
    thumbnail: "games/blackjack/thumb.svg",
    url: "games/blackjack/index.html",
    githubUrl: "https://github.com/Milerski/blackjack",
    tags: ["karetní", "kasino", "blackjack", "21"],
    isNew: true,
    plays: 0,
    addedAt: "2026-12-10"
  },
  {
    id: "ruleta",
    slug: "ruleta",
    title: "Evropská ruleta",
    category: "casino",
    description:
      "Animovaná Evropská ruleta s 37 čísly (0–36), kuličkou, 3D stojanem žetonů (10–500 Kč), zvýrazněním pokrytých čísel při najetí myší a historií posledních kol.",
    controls:
      "Vyber žeton ve stojanu a levým kliknutím na plátno vsaď (35:1 číslo, 2:1 řada/tucet, 1:1 rovné sázky). Pravým kliknutím odebereš celé pole. K dispozici Zpět, Vymazat, Zopakovat, 2× Zdvojnásobit a +1 000 Kč.",
    thumbnail: "games/ruleta/thumb.svg",
    url: "games/ruleta/index.html",
    githubUrl: "https://github.com/Milerski/ruleta-LexonGames",
    tags: ["ruleta", "kasino", "evropská ruleta", "žetony"],
    isNew: true,
    plays: 0,
    addedAt: "2026-12-11"
  }
];
