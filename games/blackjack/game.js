(() => {
  const SUITS = ["♠", "♥", "♦", "♣"];
  const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const RANK_VALUES = {
    "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10,
    J: 10, Q: 10, K: 10, A: 11
  };

  const STARTING_BANKROLL = 1000;
  const MIN_BET = 10;

  const COLORS = {
    woodDark: "#2d1509",
    woodBorder: "#4a2410",
    woodHighlight: "#6b381b",
    feltOuter: "#073b23",
    feltMid: "#0c5433",
    feltSpotlight: "#116941",
    gold: "#f5c542",
    goldDark: "#a87e1b",
    textLight: "#f8fafc",
    textMuted: "#94a3b8"
  };

  const CHIP_SPECS = [
    { value: 10, fill: "#2563eb", accent: "#93c5fd" },
    { value: 25, fill: "#dc2626", accent: "#fca5a5" },
    { value: 50, fill: "#16a34a", accent: "#86efac" },
    { value: 100, fill: "#1f2937", accent: "#cbd5e1" },
    { value: 500, fill: "#7c3aed", accent: "#ddd6fe" }
  ];

  // -------------------------------------------------------------------
  // Herní logika (věrný port blackjack.py)
  // -------------------------------------------------------------------
  class Card {
    constructor(rank, suit) {
      this.rank = rank;
      this.suit = suit;
    }

    get value() {
      return RANK_VALUES[this.rank];
    }

    toString() {
      return `${this.rank}${this.suit}`;
    }
  }

  class Deck {
    constructor(numDecks = 4) {
      this.numDecks = numDecks;
      this.cards = [];
      this.reset();
    }

    reset() {
      this.cards = [];
      for (let d = 0; d < this.numDecks; d++) {
        for (const suit of SUITS) {
          for (const rank of RANKS) {
            this.cards.push(new Card(rank, suit));
          }
        }
      }
      for (let i = this.cards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
      }
    }

    draw() {
      if (this.cards.length === 0) {
        this.reset();
      }
      return this.cards.pop();
    }
  }

  class Hand {
    constructor(cards = [], bet = 0, isSplitHand = false) {
      this.cards = [...cards];
      this.bet = bet;
      this.isSplitHand = isSplitHand;
      this.doubled = false;
    }

    addCard(card) {
      this.cards.push(card);
    }

    get value() {
      let total = this.cards.reduce((sum, c) => sum + c.value, 0);
      let aces = this.cards.filter((c) => c.rank === "A").length;
      while (total > 21 && aces > 0) {
        total -= 10;
        aces -= 1;
      }
      return total;
    }

    get isBust() {
      return this.value > 21;
    }

    get isBlackjack() {
      return this.cards.length === 2 && this.value === 21 && !this.isSplitHand;
    }

    get canSplit() {
      return (
        this.cards.length === 2 &&
        !this.isSplitHand &&
        this.cards[0].value === this.cards[1].value
      );
    }
  }

  function resolveHand(playerHand, dealerHand) {
    const bet = playerHand.bet;
    if (playerHand.isBust) {
      return ["Trop (přesáhl jsi 21) – prohra", 0];
    }
    if (playerHand.isBlackjack && !dealerHand.isBlackjack) {
      return ["BLACKJACK! Výhra 3:2", bet + Math.floor((bet * 3) / 2)];
    }
    if (dealerHand.isBlackjack && !playerHand.isBlackjack) {
      return ["Krupiér má Blackjack – prohra", 0];
    }
    if (playerHand.isBlackjack && dealerHand.isBlackjack) {
      return ["Oba máte Blackjack – remíza (Push)", bet];
    }
    if (dealerHand.isBust) {
      return ["Krupiér je trop – výhra!", bet * 2];
    }
    if (playerHand.value > dealerHand.value) {
      return ["Vyhrál jsi!", bet * 2];
    }
    if (playerHand.value < dealerHand.value) {
      return ["Krupiér vyhrál – prohra", 0];
    }
    return ["Remíza (Push) – sázka se vrací", bet];
  }

  function formatCurrency(amount) {
    const sign = amount < 0 ? "-" : "";
    const abs = Math.abs(Math.trunc(amount));
    return `${sign}${abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} Kč`;
  }

  function breakdownChips(amount) {
    const chips = [];
    let remaining = amount;
    for (let i = CHIP_SPECS.length - 1; i >= 0; i--) {
      const spec = CHIP_SPECS[i];
      while (remaining >= spec.value && chips.length < 10) {
        chips.push(spec);
        remaining -= spec.value;
      }
    }
    return chips;
  }

  // -------------------------------------------------------------------
  // Pomocné funkce pro kreslení na HTML5 Canvas
  // -------------------------------------------------------------------
  function roundedRectPath(ctx, x1, y1, x2, y2, radius) {
    const w = x2 - x1;
    const h = y2 - y1;
    const r = Math.min(radius, Math.max(0, w / 2), Math.max(0, h / 2));
    ctx.beginPath();
    ctx.moveTo(x1 + r, y1);
    ctx.lineTo(x2 - r, y1);
    ctx.quadraticCurveTo(x2, y1, x2, y1 + r);
    ctx.lineTo(x2, y2 - r);
    ctx.quadraticCurveTo(x2, y2, x2 - r, y2);
    ctx.lineTo(x1 + r, y2);
    ctx.quadraticCurveTo(x1, y2, x1, y2 - r);
    ctx.lineTo(x1, y1 + r);
    ctx.quadraticCurveTo(x1, y1, x1 + r, y1);
    ctx.closePath();
  }

  function fillRoundedRect(ctx, x1, y1, x2, y2, radius, fill, stroke = "", lineWidth = 1) {
    roundedRectPath(ctx, x1, y1, x2, y2, radius);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function drawShadowRoundedRect(
    ctx,
    x1,
    y1,
    x2,
    y2,
    radius = 12,
    shadowColors = ["#042114", "#062c1b", "#083822"],
    offsetX = 2,
    offsetY = 3
  ) {
    const layers = shadowColors.length;
    for (let idx = 0; idx < layers; idx++) {
      const spread = (layers - idx) * 1.4;
      const dx = offsetX + (layers - idx) * 1.1;
      const dy = offsetY + (layers - idx) * 1.4;
      fillRoundedRect(
        ctx,
        x1 + dx - spread * 0.4,
        y1 + dy - spread * 0.4,
        x2 + dx + spread * 0.6,
        y2 + dy + spread * 0.6,
        radius + spread * 0.4,
        shadowColors[idx]
      );
    }
  }

  function drawCasinoChip(
    ctx,
    cx,
    cy,
    radius,
    value,
    fill,
    accent,
    enabled = true,
    shadowColor = "#060b16",
    thickness = 4
  ) {
    const chipFill = enabled ? fill : "#334155";
    const chipAccent = enabled ? accent : "#64748b";
    const textColor = enabled ? "#ffffff" : "#94a3b8";

    // Vržený stín
    ctx.beginPath();
    ctx.arc(cx + 2, cy + thickness + 3, radius, 0, Math.PI * 2);
    ctx.fillStyle = shadowColor;
    ctx.fill();

    // 3D spodní hrana
    ctx.beginPath();
    ctx.arc(cx, cy + thickness, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = chipAccent;
    ctx.stroke();

    // Hlavní líc žetonu
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = chipFill;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = chipAccent;
    ctx.stroke();

    // Vnitřní přerušovaný okruh
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([4, 3]);
    ctx.arc(cx, cy, radius * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = enabled ? "#ffffff" : "#94a3b8";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Středový medailon
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.54, 0, Math.PI * 2);
    ctx.fillStyle = enabled ? "#0f172a" : "#1e293b";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = chipAccent;
    ctx.stroke();

    // Hodnota
    ctx.fillStyle = textColor;
    ctx.font = `bold ${radius >= 24 ? 11 : 9}px "DejaVu Sans", "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(value), cx, cy + 0.5);
  }

  // -------------------------------------------------------------------
  // Hlavní herní třída
  // -------------------------------------------------------------------
  class BlackjackBrowserApp {
    constructor() {
      this.deck = new Deck(4);
      this.bankroll = STARTING_BANKROLL;
      this.currentBet = 0;
      this.lastBet = 50;
      this.phase = "BETTING"; // BETTING | DEALING | PLAYER_TURN | DEALER_TURN | ROUND_OVER

      this.dealerHand = new Hand();
      this.playerHands = [];
      this.activeHandIdx = 0;
      this.hideDealerHole = true;
      this.roundResults = [];
      this.stats = { wins: 0, losses: 0, pushes: 0, blackjacks: 0 };
      this.timers = [];

      this.els = {
        canvas: document.getElementById("tableCanvas"),
        hudBankroll: document.getElementById("hudBankroll"),
        hudBet: document.getElementById("hudBet"),
        hudStats: document.getElementById("hudStats"),
        betControls: document.getElementById("betControls"),
        playControls: document.getElementById("playControls"),
        overControls: document.getElementById("overControls"),
        chipsContainer: document.getElementById("chipsContainer"),
        btnResetGame: document.getElementById("btnResetGame"),
        btnShowRules: document.getElementById("btnShowRules"),
        btnRepeat: document.getElementById("btnRepeat"),
        btnClear: document.getElementById("btnClear"),
        btnAllIn: document.getElementById("btnAllIn"),
        btnDeal: document.getElementById("btnDeal"),
        btnHit: document.getElementById("btnHit"),
        btnStand: document.getElementById("btnStand"),
        btnDouble: document.getElementById("btnDouble"),
        btnSplit: document.getElementById("btnSplit"),
        btnNewRound: document.getElementById("btnNewRound"),
        btnSameBet: document.getElementById("btnSameBet"),
        rulesModal: document.getElementById("rulesModal"),
        btnCloseRules: document.getElementById("btnCloseRules"),
        refillModal: document.getElementById("refillModal"),
        refillText: document.getElementById("refillText"),
        btnCancelRefill: document.getElementById("btnCancelRefill"),
        btnConfirmRefill: document.getElementById("btnConfirmRefill")
      };

      this.ctx = this.els.canvas.getContext("2d");
      this.chipButtons = [];

      this._buildChipButtons();
      this._bindEvents();
      this._resizeCanvas();
      this._renderAll();
    }

    _buildChipButtons() {
      this.els.chipsContainer.innerHTML = "";
      this.chipButtons = CHIP_SPECS.map((spec) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip-btn";
        btn.title = `Přidat žeton ${spec.value} Kč`;
        btn.setAttribute("aria-label", `Žeton ${spec.value} Kč`);

        const canvas = document.createElement("canvas");
        canvas.width = 66;
        canvas.height = 68;
        btn.appendChild(canvas);

        btn.addEventListener("click", () => this._addChip(spec.value));
        this.els.chipsContainer.appendChild(btn);
        return { spec, btn, canvas };
      });
    }

    _drawChipButtons() {
      for (const item of this.chipButtons) {
        const enabled = this.bankroll >= item.spec.value;
        item.btn.disabled = !enabled;
        const c = item.canvas;
        const ctx = c.getContext("2d");
        ctx.clearRect(0, 0, c.width, c.height);
        drawCasinoChip(
          ctx,
          33,
          31,
          25,
          item.spec.value,
          item.spec.fill,
          item.spec.accent,
          enabled,
          "#050811",
          4
        );
      }
    }

    _bindEvents() {
      window.addEventListener("resize", () => {
        this._resizeCanvas();
        this._renderTable();
      });

      this.els.canvas.addEventListener("pointerdown", () => {
        window.focus();
      });

      this.els.btnResetGame.addEventListener("click", () => this._resetGame());
      this.els.btnShowRules.addEventListener("click", () => {
        this.els.rulesModal.classList.remove("hidden");
      });
      this.els.btnCloseRules.addEventListener("click", () => {
        this.els.rulesModal.classList.add("hidden");
      });
      this.els.rulesModal.addEventListener("click", (e) => {
        if (e.target === this.els.rulesModal) {
          this.els.rulesModal.classList.add("hidden");
        }
      });

      this.els.btnCancelRefill.addEventListener("click", () => {
        this.els.refillModal.classList.add("hidden");
      });
      this.els.btnConfirmRefill.addEventListener("click", () => {
        this.bankroll = STARTING_BANKROLL;
        this.els.refillModal.classList.add("hidden");
        this._resetRoundState();
      });

      this.els.btnRepeat.addEventListener("click", () => this._repeatBet());
      this.els.btnClear.addEventListener("click", () => this._clearBet());
      this.els.btnAllIn.addEventListener("click", () => this._allInBet());
      this.els.btnDeal.addEventListener("click", () => this._startDeal());

      this.els.btnHit.addEventListener("click", () => this._playerHit());
      this.els.btnStand.addEventListener("click", () => this._playerStand());
      this.els.btnDouble.addEventListener("click", () => this._playerDouble());
      this.els.btnSplit.addEventListener("click", () => this._playerSplit());

      this.els.btnNewRound.addEventListener("click", () => this._prepareNextRound());
      this.els.btnSameBet.addEventListener("click", () => this._rebetAndDeal());

      window.addEventListener("keydown", (e) => {
        if (!this.els.rulesModal.classList.contains("hidden")) {
          if (e.key === "Escape" || e.key === "Enter") {
            this.els.rulesModal.classList.add("hidden");
          }
          return;
        }
        if (!this.els.refillModal.classList.contains("hidden")) {
          if (e.key === "Escape") {
            this.els.refillModal.classList.add("hidden");
          } else if (e.key === "Enter") {
            this.els.btnConfirmRefill.click();
          }
          return;
        }

        const key = e.key.toLowerCase();
        if (this.phase === "BETTING") {
          if (e.key === "Enter" && this.currentBet >= MIN_BET) {
            e.preventDefault();
            this._startDeal();
          }
        } else if (this.phase === "PLAYER_TURN") {
          if (key === "h" || e.code === "Space") {
            e.preventDefault();
            this._playerHit();
          } else if (key === "s") {
            this._playerStand();
          } else if (key === "d") {
            this._playerDouble();
          } else if (key === "p") {
            this._playerSplit();
          }
        } else if (this.phase === "ROUND_OVER") {
          if (e.key === "Enter") {
            e.preventDefault();
            this._prepareNextRound();
          }
        }
      });
    }

    _resizeCanvas() {
      const wrap = this.els.canvas.parentElement;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(wrap.clientWidth, 320);
      const cssH = Math.max(wrap.clientHeight, 260);
      this.els.canvas.width = Math.round(cssW * dpr);
      this.els.canvas.height = Math.round(cssH * dpr);
      this.viewW = cssW;
      this.viewH = cssH;
      this.dpr = dpr;
    }

    _schedule(delayMs, fn) {
      const id = setTimeout(fn, delayMs);
      this.timers.push(id);
    }

    _cancelScheduled() {
      for (const id of this.timers) {
        clearTimeout(id);
      }
      this.timers = [];
    }

    // -----------------------------------------------------------------
    // Sázení a tahy
    // -----------------------------------------------------------------
    _addChip(value) {
      if (this.phase !== "BETTING" || this.bankroll < value) return;
      this.bankroll -= value;
      this.currentBet += value;
      this._renderAll();
    }

    _clearBet() {
      if (this.phase !== "BETTING" || this.currentBet === 0) return;
      this.bankroll += this.currentBet;
      this.currentBet = 0;
      this._renderAll();
    }

    _repeatBet() {
      if (this.phase !== "BETTING") return;
      this._clearBet();
      const target = Math.min(this.lastBet, this.bankroll);
      if (target >= MIN_BET) {
        this.bankroll -= target;
        this.currentBet = target;
      }
      this._renderAll();
    }

    _allInBet() {
      if (this.phase !== "BETTING" || this.bankroll === 0) return;
      this.currentBet += this.bankroll;
      this.bankroll = 0;
      this._renderAll();
    }

    _startDeal() {
      if (this.phase !== "BETTING" || this.currentBet < MIN_BET) return;

      this.lastBet = this.currentBet;
      if (this.deck.cards.length < 52) {
        this.deck.reset();
      }

      this.phase = "DEALING";
      this.dealerHand = new Hand();
      this.playerHands = [new Hand([], this.currentBet)];
      this.currentBet = 0;
      this.activeHandIdx = 0;
      this.hideDealerHole = true;
      this.roundResults = [];
      this._renderAll();

      const steps = [
        () => this.playerHands[0].addCard(this.deck.draw()),
        () => this.dealerHand.addCard(this.deck.draw()),
        () => this.playerHands[0].addCard(this.deck.draw()),
        () => this.dealerHand.addCard(this.deck.draw())
      ];

      steps.forEach((step, i) => {
        this._schedule(170 * (i + 1), () => {
          step();
          this._renderTable();
        });
      });

      this._schedule(170 * 5, () => this._afterInitialDeal());
    }

    _afterInitialDeal() {
      const playerHand = this.playerHands[0];
      if (playerHand.isBlackjack || this.dealerHand.isBlackjack) {
        this.hideDealerHole = false;
        this._finishRound();
        return;
      }
      this.phase = "PLAYER_TURN";
      this._renderAll();
    }

    _playerHit() {
      if (this.phase !== "PLAYER_TURN") return;
      const hand = this.playerHands[this.activeHandIdx];
      hand.addCard(this.deck.draw());
      this._renderAll();
      if (hand.isBust || hand.value === 21) {
        this._advanceHandOrDealer();
      }
    }

    _playerStand() {
      if (this.phase !== "PLAYER_TURN") return;
      this._advanceHandOrDealer();
    }

    _playerDouble() {
      if (this.phase !== "PLAYER_TURN") return;
      const hand = this.playerHands[this.activeHandIdx];
      if (hand.cards.length !== 2 || this.bankroll < hand.bet) return;
      this.bankroll -= hand.bet;
      hand.bet *= 2;
      hand.doubled = true;
      hand.addCard(this.deck.draw());
      this._renderAll();
      this._advanceHandOrDealer();
    }

    _playerSplit() {
      if (this.phase !== "PLAYER_TURN") return;
      const hand = this.playerHands[this.activeHandIdx];
      if (!(hand.canSplit && this.playerHands.length === 1 && this.bankroll >= hand.bet)) return;

      this.bankroll -= hand.bet;
      const second = hand.cards.pop();
      hand.isSplitHand = true;
      const newHand = new Hand([second], hand.bet, true);
      hand.addCard(this.deck.draw());
      newHand.addCard(this.deck.draw());
      this.playerHands.push(newHand);

      if (hand.value === 21) {
        this._advanceHandOrDealer();
      } else {
        this._renderAll();
      }
    }

    _advanceHandOrDealer() {
      while (this.activeHandIdx + 1 < this.playerHands.length) {
        this.activeHandIdx += 1;
        if (this.playerHands[this.activeHandIdx].value < 21) {
          this._renderAll();
          return;
        }
      }

      this.phase = "DEALER_TURN";
      this.hideDealerHole = false;
      this._renderAll();

      if (this.playerHands.some((h) => !h.isBust)) {
        this._schedule(420, () => this._dealerDrawStep());
      } else {
        this._schedule(320, () => this._finishRound());
      }
    }

    _dealerDrawStep() {
      if (this.dealerHand.value < 17) {
        this.dealerHand.addCard(this.deck.draw());
        this._renderTable();
        this._schedule(420, () => this._dealerDrawStep());
      } else {
        this._finishRound();
      }
    }

    _finishRound() {
      this.phase = "ROUND_OVER";
      this.hideDealerHole = false;
      this.roundResults = [];

      for (const hand of this.playerHands) {
        const [message, payout] = resolveHand(hand, this.dealerHand);
        this.bankroll += payout;
        const net = payout - hand.bet;
        this.roundResults.push({ message, payout, net });

        if (hand.isBlackjack && net > 0) {
          this.stats.blackjacks += 1;
          this.stats.wins += 1;
        } else if (net > 0) {
          this.stats.wins += 1;
        } else if (net < 0) {
          this.stats.losses += 1;
        } else {
          this.stats.pushes += 1;
        }
      }

      this._renderAll();
    }

    _resetRoundState() {
      this.phase = "BETTING";
      this.dealerHand = new Hand();
      this.playerHands = [];
      this.roundResults = [];
      this._renderAll();
    }

    _prepareNextRound() {
      if (this.bankroll < MIN_BET) {
        this.els.refillText.textContent = `Máš jen ${formatCurrency(this.bankroll)}. Chceš doplnit žetony na ${formatCurrency(STARTING_BANKROLL)}?`;
        this.els.refillModal.classList.remove("hidden");
        return;
      }
      this._resetRoundState();
    }

    _rebetAndDeal() {
      if (this.bankroll < MIN_BET) {
        this._prepareNextRound();
        return;
      }
      let bet = Math.min(this.lastBet, this.bankroll);
      if (bet < MIN_BET) {
        bet = Math.min(MIN_BET, this.bankroll);
      }
      this.bankroll -= bet;
      this.currentBet = bet;
      this.phase = "BETTING";
      this._startDeal();
    }

    _resetGame() {
      this._cancelScheduled();
      this.deck.reset();
      this.bankroll = STARTING_BANKROLL;
      this.currentBet = 0;
      this.lastBet = 50;
      this.stats = { wins: 0, losses: 0, pushes: 0, blackjacks: 0 };
      this._resetRoundState();
    }

    // -----------------------------------------------------------------
    // Vykreslování UI a stolu
    // -----------------------------------------------------------------
    _renderAll() {
      const activeBet =
        this.phase === "BETTING"
          ? this.currentBet
          : this.playerHands.reduce((sum, h) => sum + h.bet, 0);

      this.els.hudBankroll.textContent = `Zůstatek: ${formatCurrency(this.bankroll)}`;
      this.els.hudBet.textContent = `Sázka: ${formatCurrency(activeBet)}`;
      this.els.hudStats.textContent = `V: ${this.stats.wins}  •  P: ${this.stats.losses}  •  R: ${this.stats.pushes}`;

      this._updateControlPanels();
      this._renderTable();
    }

    _updateControlPanels() {
      this.els.betControls.classList.toggle("hidden", this.phase !== "BETTING");
      this.els.playControls.classList.toggle("hidden", this.phase !== "PLAYER_TURN");
      this.els.overControls.classList.toggle("hidden", this.phase !== "ROUND_OVER");

      if (this.phase === "BETTING") {
        this._drawChipButtons();
        this.els.btnClear.disabled = this.currentBet === 0;
        this.els.btnAllIn.disabled = this.bankroll === 0;
        this.els.btnRepeat.disabled = !(this.bankroll >= MIN_BET && this.lastBet >= MIN_BET);
        this.els.btnDeal.disabled = this.currentBet < MIN_BET;
      } else if (this.phase === "PLAYER_TURN") {
        const hand = this.playerHands[this.activeHandIdx];
        const canDouble = hand.cards.length === 2 && this.bankroll >= hand.bet;
        const canSplit = hand.canSplit && this.playerHands.length === 1 && this.bankroll >= hand.bet;
        this.els.btnHit.disabled = false;
        this.els.btnStand.disabled = false;
        this.els.btnDouble.disabled = !canDouble;
        this.els.btnSplit.disabled = !canSplit;
      } else if (this.phase === "ROUND_OVER") {
        this.els.btnSameBet.disabled = this.bankroll < MIN_BET;
      }
    }

    _renderTable() {
      const ctx = this.ctx;
      const rawW = this.viewW;
      const rawH = this.viewH;

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = COLORS.woodDark;
      ctx.fillRect(0, 0, rawW, rawH);

      // Původní návrhová velikost plátna je ~980 x 510; přizpůsobíme měřítko do libovolného okna
      const designW = 980;
      const designH = 510;
      const scale = Math.min(rawW / designW, rawH / designH);
      const w = rawW / scale;
      const h = rawH / scale;
      ctx.scale(scale, scale);

      const m = 14;
      fillRoundedRect(ctx, m - 2, m - 2, w - m + 2, h - m + 2, 128, COLORS.woodHighlight);
      fillRoundedRect(ctx, m, m, w - m, h - m, 126, COLORS.woodBorder, COLORS.woodDark, 3);

      // Vnitřní stín a zlatá linka
      fillRoundedRect(ctx, m + 12, m + 12, w - m - 12, h - m - 12, 114, "#042214", COLORS.goldDark, 3);
      fillRoundedRect(ctx, m + 18, m + 18, w - m - 14, h - m - 14, 110, COLORS.feltOuter);
      fillRoundedRect(ctx, m + 34, m + 28, w - m - 34, h - m - 28, 96, COLORS.feltMid, "#167a4c", 1.5);

      // Světelný ovál uprostřed plátna
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w * 0.34, h * 0.36, 0, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.feltSpotlight;
      ctx.fill();
      ctx.restore();

      // Dekorativní kasinový oblouk
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.11, w * 0.38, h * 0.44, 0, 0.25, Math.PI - 0.25);
      ctx.strokeStyle = "#1b8b56";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Nápis na plátně
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = 'bold 19px "DejaVu Sans", "Segoe UI", sans-serif';
      ctx.fillStyle = "#073d24";
      ctx.fillText("BLACKJACK VYPLÁCÍ 3 : 2", w / 2 + 1, h * 0.435 + 1);
      ctx.fillStyle = "#249b62";
      ctx.fillText("BLACKJACK VYPLÁCÍ 3 : 2", w / 2, h * 0.435);

      ctx.font = 'bold 11.5px "DejaVu Sans", "Segoe UI", sans-serif';
      ctx.fillStyle = "#1d8553";
      ctx.fillText("KRUPIÉR TÁHNE DO 17  •  STŮJ NA 17", w / 2, h * 0.488);

      // Zásobník karet (Shoe)
      this._drawShoe(ctx, w - 116, 44);

      if (this.phase === "BETTING") {
        this._drawBettingView(ctx, w, h);
        ctx.restore();
        return;
      }

      this._drawDealerArea(ctx, w / 2, h * 0.235);
      this._drawPlayerArea(ctx, w, h);

      if (this.phase === "ROUND_OVER" && this.roundResults.length > 0) {
        this._drawResultBanner(ctx, w / 2, h * 0.465);
      }

      ctx.restore();
    }

    _drawBettingView(ctx, w, h) {
      const cx = w / 2;
      const cy = h * 0.65;

      const prompt =
        this.currentBet === 0
          ? "Klikni na žetony dole pro navýšení sázky"
          : "Stiskni ROZDAT (Enter) nebo přidej další žetony";

      drawShadowRoundedRect(ctx, w / 2 - 235, h * 0.25 - 20, w / 2 + 235, h * 0.25 + 20, 14);
      fillRoundedRect(
        ctx,
        w / 2 - 235,
        h * 0.25 - 20,
        w / 2 + 235,
        h * 0.25 + 20,
        14,
        "#0b3e26",
        COLORS.goldDark,
        1.5
      );
      ctx.fillStyle = COLORS.gold;
      ctx.font = 'bold 14.5px "DejaVu Sans", "Segoe UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(prompt, w / 2, h * 0.25);

      // Sázkový kruh
      const r = 52;
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 3, r, 0, Math.PI * 2);
      ctx.fillStyle = "#052a19";
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = "#0a4a2c";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = COLORS.gold;
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, r - 8, 0, Math.PI * 2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#1e8c57";
      ctx.stroke();

      const chips = breakdownChips(this.currentBet);
      if (chips.length === 0) {
        ctx.fillStyle = COLORS.goldDark;
        ctx.font = 'bold 13.5px "DejaVu Sans", "Segoe UI", sans-serif';
        ctx.fillText("SÁZKA", cx, cy);
        return;
      }

      chips.forEach((chip, idx) => {
        const dy = cy - idx * 6;
        drawCasinoChip(
          ctx,
          cx,
          dy,
          24,
          chip.value,
          chip.fill,
          chip.accent,
          true,
          "#052415",
          3
        );
      });

      this._drawBadge(
        ctx,
        cx,
        cy + r + 24,
        `Vsazeno: ${formatCurrency(this.currentBet)}`,
        "#0f172a",
        COLORS.gold
      );
    }

    _drawShoe(ctx, x, y) {
      drawShadowRoundedRect(ctx, x - 6, y - 6, x + 56, y + 78, 8);
      for (let i = 0; i < 4; i++) {
        const offset = i * 2.5;
        fillRoundedRect(
          ctx,
          x - offset,
          y - offset,
          x + 54 - offset,
          y + 76 - offset,
          7,
          "#1e3a8a",
          "#cbd5e1",
          1.5
        );
      }
      ctx.fillStyle = "#93c5fd";
      ctx.font = 'bold 13px "DejaVu Sans", "Segoe UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("♠ ♥", x + 21, y + 32);

      fillRoundedRect(ctx, x - 12, y + 84, x + 58, y + 104, 8, "#0a3922", "#1d8553", 1);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = 'bold 10.5px "DejaVu Sans", "Segoe UI", sans-serif';
      ctx.fillText(`Balíček: ${this.deck.cards.length}`, x + 23, y + 94);
    }

    _drawDealerArea(ctx, cx, cy) {
      const cards = this.dealerHand.cards;
      let scoreText;
      let bg = "#0f172a";
      let fg = COLORS.textLight;

      if (this.hideDealerHole && cards.length > 0) {
        scoreText = `KRUPIÉR  •  ${cards[0].value} + ?`;
      } else {
        scoreText = `KRUPIÉR  •  ${this.dealerHand.value}`;
        if (this.dealerHand.isBust) {
          scoreText += "  (TROP)";
          bg = "#991b1b";
        } else if (this.dealerHand.isBlackjack) {
          scoreText += "  (BLACKJACK)";
          bg = "#b45309";
          fg = COLORS.gold;
        }
      }

      this._drawBadge(ctx, cx, cy - 72, scoreText, bg, fg);
      this._drawHandCards(ctx, cx, cy, cards, this.hideDealerHole);
    }

    _drawPlayerArea(ctx, w, h) {
      const count = this.playerHands.length;
      if (count === 0) return;

      const centers = count === 1 ? [w / 2] : [w * 0.30, w * 0.70];
      const cy = h * 0.72;

      this.playerHands.forEach((hand, idx) => {
        const cx = centers[idx];
        const isActive = this.phase === "PLAYER_TURN" && idx === this.activeHandIdx;
        const boxW = Math.max(145, (78 + Math.max(0, hand.cards.length - 1) * 34) / 2 + 28);

        if (isActive) {
          drawShadowRoundedRect(ctx, cx - boxW, cy - 88, cx + boxW, cy + 92, 18);
          fillRoundedRect(
            ctx,
            cx - boxW,
            cy - 88,
            cx + boxW,
            cy + 92,
            18,
            "#0d5c38",
            COLORS.gold,
            2.5
          );
        } else if (count > 1) {
          fillRoundedRect(
            ctx,
            cx - boxW,
            cy - 88,
            cx + boxW,
            cy + 92,
            18,
            "#094529",
            "#1a784a",
            1.5
          );
        }

        const labelPrefix = count > 1 ? `RUKA ${idx + 1}  •  ` : "HRÁČ  •  ";
        let status = "";
        let badgeBg = "#0f172a";
        let badgeFg = isActive ? COLORS.gold : COLORS.textLight;

        if (hand.isBust) {
          status = "  (TROP)";
          badgeBg = "#991b1b";
          badgeFg = "#ffffff";
        } else if (hand.isBlackjack) {
          status = "  (BLACKJACK)";
          badgeBg = "#b45309";
          badgeFg = COLORS.gold;
        } else if (isActive && count > 1) {
          status = "  ◀ NA TAHU";
        }

        this._drawBadge(ctx, cx, cy - 70, `${labelPrefix}${hand.value}${status}`, badgeBg, badgeFg);
        this._drawHandCards(ctx, cx, cy + 4, hand.cards, false);

        const betTxt = `Sázka: ${formatCurrency(hand.bet)}${hand.doubled ? "  (2×)" : ""}`;
        this._drawBadge(ctx, cx, cy + 74, betTxt, "#0a3922", COLORS.gold, true);
      });
    }

    _drawBadge(ctx, cx, cy, text, bg, fg, small = false) {
      ctx.font = `bold ${small ? 11.5 : 13}px "DejaVu Sans", "Segoe UI", sans-serif`;
      const textW = ctx.measureText(text).width;
      const padX = Math.max(small ? 68 : 86, textW / 2 + 20);
      const padY = small ? 11 : 14;

      drawShadowRoundedRect(ctx, cx - padX, cy - padY, cx + padX, cy + padY, 11, ["#042114", "#062c1b", "#083822"], 1, 2);
      fillRoundedRect(ctx, cx - padX, cy - padY, cx + padX, cy + padY, 11, bg, COLORS.goldDark, 1.5);

      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, cx, cy + 0.5);
    }

    _drawHandCards(ctx, cx, cy, cards, hideSecond = false) {
      if (!cards.length) return;
      const cardW = 78;
      const cardH = 112;
      const overlap = 34;
      const totalW = cardW + (cards.length - 1) * overlap;
      const startX = cx - totalW / 2;

      cards.forEach((card, idx) => {
        const x = startX + idx * overlap;
        const y = cy - cardH / 2;
        this._drawCard(ctx, x, y, cardW, cardH, card, hideSecond && idx === 1);
      });
    }

    _drawCard(ctx, x, y, w, h, card, hidden = false) {
      drawShadowRoundedRect(ctx, x, y, x + w, y + h, 9, ["#042114", "#062c1b", "#083822"], 2, 3);

      if (hidden) {
        fillRoundedRect(ctx, x, y, x + w, y + h, 9, "#f8fafc", "#cbd5e1", 1.5);
        fillRoundedRect(ctx, x + 5, y + 5, x + w - 5, y + h - 5, 6, "#1e3a8a", "#93c5fd", 1.5);
        fillRoundedRect(ctx, x + 10, y + 10, x + w - 10, y + h - 10, 4, "#1d4ed8", "#60a5fa", 1);

        ctx.fillStyle = "#dbeafe";
        ctx.font = 'bold 28px "DejaVu Sans", "Segoe UI", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✦", x + w / 2, y + h / 2);
        return;
      }

      fillRoundedRect(ctx, x, y, x + w, y + h, 9, "#ffffff", "#cbd5e1", 1.5);
      fillRoundedRect(ctx, x + 3, y + 3, x + w - 3, y + h - 3, 7, "#fdfdfd", "#f1f5f9", 1);

      const color = card.suit === "♥" || card.suit === "♦" ? "#dc2626" : "#111827";
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Horní levý roh
      ctx.font = 'bold 14px "DejaVu Sans", "Segoe UI", sans-serif';
      ctx.fillText(card.rank, x + 13, y + 15);
      ctx.font = '14px "DejaVu Sans", "Segoe UI", sans-serif';
      ctx.fillText(card.suit, x + 13, y + 30);

      // Dolní pravý roh (otočený o 180°)
      ctx.save();
      ctx.translate(x + w - 13, y + h - 15);
      ctx.rotate(Math.PI);
      ctx.font = 'bold 14px "DejaVu Sans", "Segoe UI", sans-serif';
      ctx.fillText(card.rank, 0, 0);
      ctx.font = '14px "DejaVu Sans", "Segoe UI", sans-serif';
      ctx.fillText(card.suit, 0, -15);
      ctx.restore();

      // Středový motiv
      if (["J", "Q", "K", "A"].includes(card.rank)) {
        fillRoundedRect(ctx, x + 20, y + 26, x + w - 20, y + h - 26, 6, "#f8fafc", "#e2e8f0", 1);
        const centerText = card.rank === "A" ? card.suit : card.rank;
        const centerSize = card.rank === "A" ? 34 : 28;
        ctx.fillStyle = color;
        ctx.font = `bold ${centerSize}px "DejaVu Sans", "Segoe UI", sans-serif`;
        ctx.fillText(centerText, x + w / 2, y + h / 2);
      } else {
        ctx.fillStyle = color;
        ctx.font = '32px "DejaVu Sans", "Segoe UI", sans-serif';
        ctx.fillText(card.suit, x + w / 2, y + h / 2);
      }
    }

    _drawResultBanner(ctx, cx, cy) {
      const totalNet = this.roundResults.reduce((acc, r) => acc + r.net, 0);
      const lines =
        this.roundResults.length === 1
          ? [
              `${this.roundResults[0].message}  (${
                this.roundResults[0].net > 0
                  ? `+${formatCurrency(this.roundResults[0].net)}`
                  : formatCurrency(this.roundResults[0].net)
              })`
            ]
          : this.roundResults.map(
              (r, i) =>
                `Ruka ${i + 1}: ${r.message} (${
                  r.net > 0 ? `+${formatCurrency(r.net)}` : formatCurrency(r.net)
                })`
            );

      let bg = "#1e3a8a";
      let outline = "#93c5fd";
      if (totalNet > 0) {
        bg = "#14532d";
        outline = "#4ade80";
      } else if (totalNet < 0) {
        bg = "#7f1d1d";
        outline = "#f87171";
      }

      ctx.font = 'bold 14.5px "DejaVu Sans", "Segoe UI", sans-serif';
      const maxWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
      const halfW = Math.max(230, Math.min(460, maxWidth / 2 + 28));
      const halfH = lines.length === 1 ? 24 : 36;

      drawShadowRoundedRect(ctx, cx - halfW, cy - halfH, cx + halfW, cy + halfH, 14, ["#042114", "#062c1b", "#083822"], 3, 5);
      fillRoundedRect(ctx, cx - halfW, cy - halfH, cx + halfW, cy + halfH, 14, bg, outline, 2.5);

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (lines.length === 1) {
        ctx.fillText(lines[0], cx, cy);
      } else {
        ctx.fillText(lines[0], cx, cy - 12);
        ctx.fillText(lines[1], cx, cy + 12);
      }
    }
  }

  // Export pro případné testování v Node nebo spuštění v prohlížeči
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    window.addEventListener("DOMContentLoaded", () => {
      new BlackjackBrowserApp();
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { Card, Deck, Hand, resolveHand, formatCurrency, breakdownChips };
  }
})();
