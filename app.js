(() => {
  const STORAGE_KEYS = {
    theme: "lexongames_theme",
    favorites: "lexongames_favorites",
    recent: "lexongames_recent",
    plays: "lexongames_plays"
  };

  const categories = Array.isArray(window.PORTAL_CATEGORIES) ? window.PORTAL_CATEGORIES : [];
  const games = Array.isArray(window.PORTAL_GAMES) ? window.PORTAL_GAMES : [];

  const state = {
    category: "all",
    sort: "all",
    search: "",
    onlyFavorites: false,
    activeGameSlug: null,
    theaterMode: false,
    favorites: loadJson(STORAGE_KEYS.favorites, []),
    recent: loadJson(STORAGE_KEYS.recent, []),
    plays: loadJson(STORAGE_KEYS.plays, {})
  };

  const els = {
    shell: document.querySelector(".shell"),
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    menuToggleBtn: document.getElementById("menuToggleBtn"),
    closeSidebarBtn: document.getElementById("closeSidebarBtn"),
    brandHomeLink: document.getElementById("brandHomeLink"),
    searchForm: document.getElementById("searchForm"),
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    favoritesFilterBtn: document.getElementById("favoritesFilterBtn"),
    favoritesCount: document.getElementById("favoritesCount"),
    randomGameBtn: document.getElementById("randomGameBtn"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    categoryNav: document.getElementById("categoryNav"),
    totalGamesStat: document.getElementById("totalGamesStat"),
    recentCountStat: document.getElementById("recentCountStat"),
    sortTabs: document.getElementById("sortTabs"),
    catalogSummary: document.getElementById("catalogSummary"),
    catalogView: document.getElementById("catalogView"),
    gamesGrid: document.getElementById("gamesGrid"),
    emptyState: document.getElementById("emptyState"),
    emptyStateTitle: document.getElementById("emptyStateTitle"),
    emptyStateDesc: document.getElementById("emptyStateDesc"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    playerView: document.getElementById("playerView"),
    backToCatalogBtn: document.getElementById("backToCatalogBtn"),
    playerCategoryLabel: document.getElementById("playerCategoryLabel"),
    playerFrameContainer: document.getElementById("playerFrameContainer"),
    gameIframe: document.getElementById("gameIframe"),
    playerGameTitle: document.getElementById("playerGameTitle"),
    playerGamePlays: document.getElementById("playerGamePlays"),
    likeGameBtn: document.getElementById("likeGameBtn"),
    restartGameBtn: document.getElementById("restartGameBtn"),
    theaterModeBtn: document.getElementById("theaterModeBtn"),
    fullscreenBtn: document.getElementById("fullscreenBtn"),
    playerGameDesc: document.getElementById("playerGameDesc"),
    playerTags: document.getElementById("playerTags"),
    playerGameControls: document.getElementById("playerGameControls"),
    playerGithubLink: document.getElementById("playerGithubLink"),
    relatedSection: document.getElementById("relatedSection"),
    relatedGamesGrid: document.getElementById("relatedGamesGrid"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 2600);
  }

  function initTheme() {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    const theme = saved === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", theme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch {
      // Ignore storage errors
    }
  }

  function getCategoryLabel(categoryId) {
    const found = categories.find((cat) => cat.id === categoryId);
    return found ? found.label : "Ostatní";
  }

  function getCategoryIcon(categoryId) {
    const found = categories.find((cat) => cat.id === categoryId);
    return found ? found.icon : "🎮";
  }

  function getGameCategories(game) {
    if (Array.isArray(game.categories) && game.categories.length > 0) {
      return game.categories;
    }
    if (Array.isArray(game.category)) {
      return game.category;
    }
    return game.category ? [game.category] : [];
  }

  function formatGameCategories(game) {
    const cats = getGameCategories(game);
    return cats.length > 0 ? cats.map(getCategoryLabel).join(" • ") : "Ostatní";
  }

  function getGamePlays(game) {
    return (game.plays || 0) + (state.plays[game.slug] || 0);
  }

  function formatGameCount(count) {
    if (count === 1) return "1 hra";
    if (count >= 2 && count <= 4) return `${count} hry`;
    return `${count} her`;
  }

  function getFilteredGames() {
    const query = state.search.trim().toLowerCase();

    let list = games.filter((game) => {
      const gameCats = getGameCategories(game);
      if (state.category !== "all" && !gameCats.includes(state.category)) {
        return false;
      }
      if (state.onlyFavorites && !state.favorites.includes(game.slug)) {
        return false;
      }
      if (state.sort === "recent" && !state.recent.includes(game.slug)) {
        return false;
      }
      if (query) {
        const haystack = [
          game.title || "",
          game.description || "",
          ...gameCats.map(getCategoryLabel),
          ...(Array.isArray(game.tags) ? game.tags : [])
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });

    if (state.sort === "new") {
      list = [...list].sort((a, b) => new Date(b.addedAt || 0) - new Date(a.addedAt || 0));
    } else if (state.sort === "popular") {
      list = [...list].sort((a, b) => getGamePlays(b) - getGamePlays(a));
    } else if (state.sort === "recent") {
      list = [...list].sort((a, b) => state.recent.indexOf(a.slug) - state.recent.indexOf(b.slug));
    }

    return list;
  }

  function renderCategories() {
    els.categoryNav.innerHTML = "";
    categories.forEach((cat) => {
      const count =
        cat.id === "all"
          ? games.length
          : games.filter((game) => getGameCategories(game).includes(cat.id)).length;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cat-btn${state.category === cat.id ? " is-active" : ""}`;
      btn.innerHTML = `
        <span class="cat-left">
          <span class="cat-icon" aria-hidden="true">${cat.icon}</span>
          <span>${cat.label}</span>
        </span>
        <span class="cat-count">${count}</span>
      `;
      btn.addEventListener("click", () => {
        state.category = cat.id;
        closeSidebar();
        if (state.activeGameSlug) {
          navigateHome();
        } else {
          renderAll();
        }
      });
      els.categoryNav.appendChild(btn);
    });
  }

  function createGameCard(game) {
    const isFav = state.favorites.includes(game.slug);
    const card = document.createElement("article");
    card.className = "game-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Spustit hru ${game.title}`);

    const thumb = document.createElement("div");
    thumb.className = "game-thumb";

    if (game.thumbnail) {
      const img = document.createElement("img");
      img.src = game.thumbnail;
      img.alt = game.title;
      img.loading = "lazy";
      thumb.appendChild(img);
    } else {
      const fallback = document.createElement("div");
      fallback.className = "game-thumb-fallback";
      fallback.textContent = getCategoryIcon(getGameCategories(game)[0]);
      thumb.appendChild(fallback);
    }

    if (game.isNew) {
      const badge = document.createElement("span");
      badge.className = "game-badge";
      badge.textContent = "Nové";
      thumb.appendChild(badge);
    }

    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = `fav-card-btn${isFav ? " is-fav" : ""}`;
    favBtn.title = isFav ? "Odebrat z oblíbených" : "Přidat do oblíbených";
    favBtn.setAttribute("aria-label", favBtn.title);
    favBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="${isFav ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    `;
    favBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavorite(game.slug);
    });
    thumb.appendChild(favBtn);

    const overlay = document.createElement("div");
    overlay.className = "play-overlay";
    overlay.innerHTML = `
      <span class="play-circle">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <polygon points="6,4 20,12 6,20" />
        </svg>
      </span>
    `;
    thumb.appendChild(overlay);

    const body = document.createElement("div");
    body.className = "game-card-body";
    body.innerHTML = `
      <h3 class="game-card-title"></h3>
      <div class="game-card-meta">
        <span>${formatGameCategories(game)}</span>
        <span>${getGamePlays(game)}×</span>
      </div>
    `;
    body.querySelector(".game-card-title").textContent = game.title;

    const open = () => {
      window.location.hash = `#/hra/${encodeURIComponent(game.slug)}`;
    };

    card.addEventListener("click", open);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });

    card.appendChild(thumb);
    card.appendChild(body);
    return card;
  }

  function renderCatalog() {
    const filtered = getFilteredGames();
    els.catalogSummary.textContent = formatGameCount(filtered.length);
    els.totalGamesStat.textContent = String(games.length);
    els.recentCountStat.textContent = String(state.recent.length);
    els.favoritesCount.textContent = String(state.favorites.length);
    els.favoritesFilterBtn.classList.toggle("is-active", state.onlyFavorites);

    els.gamesGrid.innerHTML = "";

    if (filtered.length === 0) {
      els.emptyState.classList.remove("hidden");
      const hasFilters =
        games.length > 0 &&
        (state.category !== "all" || state.search.trim() !== "" || state.onlyFavorites || state.sort === "recent");

      if (games.length === 0) {
        els.emptyStateTitle.textContent = "Zatím tu nejsou žádné hry";
        els.emptyStateDesc.textContent =
          "Herní katalog je zatím prázdný a připravený na tvou první hru z GitHubu. Jakmile ji přidáme do games.js, objeví se v mřížce i kategoriích.";
        els.resetFiltersBtn.classList.add("hidden");
      } else if (hasFilters) {
        els.emptyStateTitle.textContent = "Žádná hra neodpovídá filtru";
        els.emptyStateDesc.textContent =
          "Zkus upravit hledaný výraz nebo přepnout kategorii zpět na Všechny hry.";
        els.resetFiltersBtn.classList.remove("hidden");
      }
      return;
    }

    els.emptyState.classList.add("hidden");
    filtered.forEach((game) => {
      els.gamesGrid.appendChild(createGameCard(game));
    });
  }

  function renderPlayer(game) {
    els.playerCategoryLabel.textContent = formatGameCategories(game);
    els.playerGameTitle.textContent = game.title;
    els.playerGamePlays.textContent = `${getGamePlays(game)} spuštění`;
    els.playerGameDesc.textContent = game.description || "Bez popisu.";
    els.playerGameControls.textContent = game.controls || "Ovládání podle instrukcí přímo ve hře.";

    els.playerTags.innerHTML = "";
    (Array.isArray(game.tags) ? game.tags : []).forEach((tag) => {
      const pill = document.createElement("span");
      pill.className = "tag-pill";
      pill.textContent = `#${tag}`;
      els.playerTags.appendChild(pill);
    });

    if (game.githubUrl) {
      els.playerGithubLink.href = game.githubUrl;
      els.playerGithubLink.classList.remove("hidden");
    } else {
      els.playerGithubLink.classList.add("hidden");
    }

    const isFav = state.favorites.includes(game.slug);
    els.likeGameBtn.classList.toggle("is-active", isFav);

    if (els.gameIframe.dataset.loadedSlug !== game.slug) {
      els.gameIframe.src = game.url || "about:blank";
      els.gameIframe.dataset.loadedSlug = game.slug;
    }

    const related = games.filter((item) => item.slug !== game.slug).slice(0, 6);
    els.relatedGamesGrid.innerHTML = "";
    if (related.length > 0) {
      els.relatedSection.classList.remove("hidden");
      related.forEach((item) => els.relatedGamesGrid.appendChild(createGameCard(item)));
    } else {
      els.relatedSection.classList.add("hidden");
    }
  }

  function openGame(slug) {
    const game = games.find((item) => item.slug === slug);
    if (!game) {
      showToast("Hra nebyla nalezena.");
      navigateHome();
      return;
    }

    state.activeGameSlug = slug;
    state.plays[slug] = (state.plays[slug] || 0) + 1;
    saveJson(STORAGE_KEYS.plays, state.plays);

    state.recent = [slug, ...state.recent.filter((item) => item !== slug)].slice(0, 12);
    saveJson(STORAGE_KEYS.recent, state.recent);

    els.catalogView.classList.add("hidden");
    els.playerView.classList.remove("hidden");
    renderPlayer(game);
    renderCategories();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closePlayer() {
    state.activeGameSlug = null;
    state.theaterMode = false;
    els.shell.classList.remove("is-theater");
    els.theaterModeBtn.classList.remove("is-active");
    els.gameIframe.src = "about:blank";
    delete els.gameIframe.dataset.loadedSlug;
    els.playerView.classList.add("hidden");
    els.catalogView.classList.remove("hidden");
  }

  function navigateHome() {
    if (window.location.hash && window.location.hash !== "#/") {
      window.location.hash = "#/";
    } else {
      closePlayer();
      renderAll();
    }
  }

  function handleRoute() {
    const hash = window.location.hash || "#/";
    const match = hash.match(/^#\/hra\/(.+)$/);
    if (match) {
      const slug = decodeURIComponent(match[1]);
      openGame(slug);
    } else {
      closePlayer();
      renderAll();
    }
  }

  function toggleFavorite(slug) {
    if (state.favorites.includes(slug)) {
      state.favorites = state.favorites.filter((item) => item !== slug);
      showToast("Odebráno z oblíbených");
    } else {
      state.favorites = [slug, ...state.favorites];
      showToast("Přidáno do oblíbených");
    }
    saveJson(STORAGE_KEYS.favorites, state.favorites);
    renderAll();

    if (state.activeGameSlug === slug) {
      const activeGame = games.find((g) => g.slug === slug);
      if (activeGame) renderPlayer(activeGame);
    }
  }

  function resetFilters() {
    state.category = "all";
    state.sort = "all";
    state.search = "";
    state.onlyFavorites = false;
    els.searchInput.value = "";
    els.clearSearchBtn.classList.add("hidden");
    updateSortTabUI();
    renderAll();
  }

  function updateSortTabUI() {
    els.sortTabs.querySelectorAll(".quick-tab").forEach((tab) => {
      const active = tab.dataset.sort === state.sort;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function openSidebar() {
    els.sidebar.classList.add("is-open");
    els.sidebarBackdrop.classList.add("is-open");
  }

  function closeSidebar() {
    els.sidebar.classList.remove("is-open");
    els.sidebarBackdrop.classList.remove("is-open");
  }

  function renderAll() {
    renderCategories();
    renderCatalog();
  }

  function bindEvents() {
    els.themeToggleBtn.addEventListener("click", toggleTheme);

    els.menuToggleBtn.addEventListener("click", openSidebar);
    els.closeSidebarBtn.addEventListener("click", closeSidebar);
    els.sidebarBackdrop.addEventListener("click", closeSidebar);

    els.brandHomeLink.addEventListener("click", (e) => {
      e.preventDefault();
      resetFilters();
      navigateHome();
    });

    els.searchForm.addEventListener("submit", (e) => e.preventDefault());
    els.searchInput.addEventListener("input", () => {
      state.search = els.searchInput.value;
      els.clearSearchBtn.classList.toggle("hidden", state.search.length === 0);
      if (state.activeGameSlug) {
        navigateHome();
      } else {
        renderCatalog();
      }
    });

    els.clearSearchBtn.addEventListener("click", () => {
      state.search = "";
      els.searchInput.value = "";
      els.clearSearchBtn.classList.add("hidden");
      renderCatalog();
    });

    els.favoritesFilterBtn.addEventListener("click", () => {
      state.onlyFavorites = !state.onlyFavorites;
      if (state.activeGameSlug) {
        navigateHome();
      } else {
        renderCatalog();
      }
    });

    els.randomGameBtn.addEventListener("click", () => {
      if (games.length === 0) {
        showToast("Zatím tu nejsou žádné hry ke spuštění.");
        return;
      }
      const pick = games[Math.floor(Math.random() * games.length)];
      window.location.hash = `#/hra/${encodeURIComponent(pick.slug)}`;
    });

    els.sortTabs.addEventListener("click", (e) => {
      const tab = e.target.closest(".quick-tab");
      if (!tab) return;
      state.sort = tab.dataset.sort;
      updateSortTabUI();
      renderCatalog();
    });

    els.resetFiltersBtn.addEventListener("click", resetFilters);
    els.backToCatalogBtn.addEventListener("click", navigateHome);

    els.likeGameBtn.addEventListener("click", () => {
      if (state.activeGameSlug) {
        toggleFavorite(state.activeGameSlug);
      }
    });

    els.restartGameBtn.addEventListener("click", () => {
      if (!state.activeGameSlug) return;
      const game = games.find((g) => g.slug === state.activeGameSlug);
      if (!game) return;
      els.gameIframe.src = "about:blank";
      requestAnimationFrame(() => {
        els.gameIframe.src = game.url || "about:blank";
      });
      showToast("Hra restartována");
    });

    els.theaterModeBtn.addEventListener("click", () => {
      state.theaterMode = !state.theaterMode;
      els.shell.classList.toggle("is-theater", state.theaterMode);
      els.theaterModeBtn.classList.toggle("is-active", state.theaterMode);
    });

    els.fullscreenBtn.addEventListener("click", async () => {
      try {
        if (!document.fullscreenElement) {
          await els.playerFrameContainer.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch {
        showToast("Celou obrazovku prohlížeč nepovolil.");
      }
    });

    window.addEventListener("hashchange", handleRoute);
  }

  initTheme();
  bindEvents();
  handleRoute();
})();
