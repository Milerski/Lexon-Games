(() => {
  const WHEEL_ORDER = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26
  ];

  const RED_NUMBERS = new Set([
    1, 3, 5, 7, 9, 12, 14, 16, 18, 19,
    21, 23, 25, 27, 30, 32, 34, 36
  ]);

  const CHIP_VALUES = [
    { value: 10, fill: "#2563eb", accent: "#eff6ff" },
    { value: 25, fill: "#15803d", accent: "#f0fdf4" },
    { value: 50, fill: "#dc2626", accent: "#fef2f2" },
    { value: 100, fill: "#1f2937", accent: "#f3f4f6" },
    { value: 500, fill: "#7c3aed", accent: "#f5f3ff" }
  ];

  const COLORS = {
    bgFelt: "#0b3b24",
    bgCard: "#0b2e1e",
    gold: "#d4af37",
    goldLight: "#f5d76e",
    textLight: "#f8fafc",
    textMuted: "#a7c4b5"
  };

  // -------------------------------------------------------------------
  // Pravidla a vyhodnocení sázek (věrný port ruleta.py)
  // -------------------------------------------------------------------
  function makeBetKey(kind, target) {
    return `${kind}:${target}`;
  }

  function parseBetKey(betKey) {
    const idx = betKey.indexOf(":");
    const kind = betKey.slice(0, idx);
    const rawTarget = betKey.slice(idx + 1);
    const target = kind === "outside" ? rawTarget : Number(rawTarget);
    return [kind, target];
  }

  function numberColor(num) {
    if (num === 0) return "green";
    return RED_NUMBERS.has(num) ? "red" : "black";
  }

  function numberColorHex(num) {
    const color = numberColor(num);
    if (color === "green") return "#19793b";
    if (color === "red") return "#b91c1c";
    return "#161920";
  }

  function isWinningBet(betKey, outcome) {
    const [kind, target] = typeof betKey === "string" ? parseBetKey(betKey) : betKey;
    if (kind === "straight") {
      return [outcome === target, outcome === target ? 36 : 0];
    }
    if (outcome === 0) {
      return [false, 0];
    }
    if (kind === "dozen") {
      if (target === 1 && outcome >= 1 && outcome <= 12) return [true, 3];
      if (target === 2 && outcome >= 13 && outcome <= 24) return [true, 3];
      if (target === 3 && outcome >= 25 && outcome <= 36) return [true, 3];
      return [false, 0];
    }
    if (kind === "column") {
      const remainder = outcome % 3;
      const col = remainder === 0 ? 3 : remainder;
      return [col === target, col === target ? 3 : 0];
    }
    if (kind === "outside") {
      if (target === "low") return [outcome >= 1 && outcome <= 18, outcome >= 1 && outcome <= 18 ? 2 : 0];
      if (target === "high") return [outcome >= 19 && outcome <= 36, outcome >= 19 && outcome <= 36 ? 2 : 0];
      if (target === "even") return [outcome % 2 === 0, outcome % 2 === 0 ? 2 : 0];
      if (target === "odd") return [outcome % 2 === 1, outcome % 2 === 1 ? 2 : 0];
      if (target === "red") return [RED_NUMBERS.has(outcome), RED_NUMBERS.has(outcome) ? 2 : 0];
      if (target === "black") {
        const isBlack = !RED_NUMBERS.has(outcome);
        return [isBlack, isBlack ? 2 : 0];
      }
    }
    throw new Error(`Neznámý typ sázky: ${betKey}`);
  }

  function coveredNumbers(betKey) {
    const set = new Set();
    for (let n = 0; n <= 36; n++) {
      if (isWinningBet(betKey, n)[0]) {
        set.add(n);
      }
    }
    return set;
  }

  function betPayoutRatioText(betKey) {
    const [kind] = typeof betKey === "string" ? parseBetKey(betKey) : betKey;
    if (kind === "straight") return "35:1";
    if (kind === "dozen" || kind === "column") return "2:1";
    return "1:1";
  }

  function formatBetLabel(betKey) {
    const [kind, target] = typeof betKey === "string" ? parseBetKey(betKey) : betKey;
    if (kind === "straight") return `Číslo ${target}`;
    if (kind === "dozen") return `${target}. dvanáctka`;
    if (kind === "column") return `${target}. řada (2:1)`;
    const names = {
      low: "1–18 (Nízká)",
      high: "19–36 (Vysoká)",
      even: "Sudá",
      odd: "Lichá",
      red: "Červená",
      black: "Černá"
    };
    return names[String(target)] || String(target);
  }

  function formatCurrency(amount) {
    const sign = amount < 0 ? "-" : "";
    const abs = Math.abs(Math.trunc(amount));
    return `${sign}${abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} Kč`;
  }

  function formatSignedCurrency(amount) {
    const prefix = amount > 0 ? "+" : "";
    return `${prefix}${formatCurrency(amount)}`;
  }

  class RouletteGame {
    constructor(balance = 1000) {
      this.balance = balance;
      this.bets = new Map();
      this.betHistory = [];
      this.lastBets = new Map();
      this.history = [];
    }

    get totalBet() {
      let sum = 0;
      for (const amount of this.bets.values()) {
        sum += amount;
      }
      return sum;
    }

    placeBet(betKey, amount) {
      if (amount <= 0 || amount > this.balance) return false;
      this.balance -= amount;
      this.bets.set(betKey, (this.bets.get(betKey) || 0) + amount);
      this.betHistory.push([betKey, amount]);
      return true;
    }

    removeBetSpot(betKey) {
      const amount = this.bets.get(betKey) || 0;
      if (amount > 0) {
        this.bets.delete(betKey);
        this.balance += amount;
        this.betHistory = this.betHistory.filter(([k]) => k !== betKey);
      }
      return amount;
    }

    undoLastBet() {
      if (this.betHistory.length === 0) return false;
      const [betKey, amount] = this.betHistory.pop();
      const current = this.bets.get(betKey) || 0;
      if (current <= amount) {
        this.bets.delete(betKey);
        this.balance += current;
      } else {
        this.bets.set(betKey, current - amount);
        this.balance += amount;
      }
      return true;
    }

    clearBets() {
      const refunded = this.totalBet;
      this.balance += refunded;
      this.bets.clear();
      this.betHistory = [];
      return refunded;
    }

    doubleBets() {
      const needed = this.totalBet;
      if (needed === 0 || needed > this.balance) return false;
      this.balance -= needed;
      for (const key of Array.from(this.bets.keys())) {
        const amt = this.bets.get(key);
        this.bets.set(key, amt * 2);
        this.betHistory.push([key, amt]);
      }
      return true;
    }

    repeatLastBets() {
      if (this.lastBets.size === 0) return false;
      this.clearBets();
      let needed = 0;
      for (const v of this.lastBets.values()) needed += v;
      if (needed > this.balance) return false;
      this.balance -= needed;
      this.bets = new Map(this.lastBets);
      this.betHistory = Array.from(this.lastBets.entries());
      return true;
    }

    drawOutcome() {
      return WHEEL_ORDER[Math.floor(Math.random() * WHEEL_ORDER.length)];
    }

    resolveSpin(outcome) {
      const staked = this.totalBet;
      let payout = 0;
      for (const [betKey, amount] of this.bets.entries()) {
        const [won, mult] = isWinningBet(betKey, outcome);
        if (won) {
          payout += amount * mult;
        }
      }
      this.balance += payout;
      this.lastBets = new Map(this.bets);
      this.bets.clear();
      this.betHistory = [];
      this.history.unshift(outcome);
      if (this.history.length > 14) {
        this.history.pop();
      }
      return [payout, payout - staked];
    }
  }

  // -------------------------------------------------------------------
  // Pomocné funkce pro Canvas kreslení
  // -------------------------------------------------------------------
  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function tkArc(ctx, cx, cy, rx, ry, startDeg, extentDeg, strokeStyle, lineWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      rx,
      ry,
      0,
      -degToRad(startDeg),
      -degToRad(startDeg + extentDeg),
      true
    );
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    ctx.restore();
  }

  function drawCircle(ctx, cx, cy, r, fill, stroke = "", lineWidth = 1) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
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

  function pocketShadowHex(num) {
    const color = numberColor(num);
    if (color === "green") return "#0e4722";
    if (color === "red") return "#741010";
    return "#0c0e13";
  }

  function spotHighlightHex(fillCol) {
    const mapping = {
      "#19793b": "#239d4e",
      "#b91c1c": "#dc2626",
      "#161920": "#282e3b",
      "#114d31": "#186b44"
    };
    return mapping[fillCol] || fillCol;
  }

  function spotCoveredGlowHex(fillCol) {
    const mapping = {
      "#19793b": "#218e47",
      "#b91c1c": "#cf2424",
      "#161920": "#232833",
      "#114d31": "#16623e"
    };
    return mapping[fillCol] || fillCol;
  }

  // -------------------------------------------------------------------
  // Hlavní prohlížečová aplikace
  // -------------------------------------------------------------------
  class RouletteBrowserApp {
    constructor() {
      this.game = new RouletteGame(1000);
      this.selectedChip = 25;
      this.spinning = false;

      // Animační stav
      this.wheelAngle = 0;
      this.ballAngle = null;
      this.ballRadiusRatio = 0.855;
      this.animStartTime = 0;
      this.animDurationMs = 3400;
      this.animStartWheel = 0;
      this.animWheelTravel = 0;
      this.animStartRel = 0;
      this.animOutcome = null;
      this.rafId = null;

      // Hitboxy v souřadnicích návrhu
      this.spotBoxes = new Map();
      this.hoveredSpot = null;
      this.chipRackBoxes = new Map();

      // Rozměry návrhu jednotlivých pláten
      this.WHEEL_DESIGN = 460;
      this.TABLE_W = 736;
      this.TABLE_H = 382;
      this.RACK_W = 720;
      this.RACK_H = 84;

      this.els = {
        lblBalance: document.getElementById("lblBalance"),
        lblBet: document.getElementById("lblBet"),
        lblLastWin: document.getElementById("lblLastWin"),
        lblResult: document.getElementById("lblResult"),
        lblResultSub: document.getElementById("lblResultSub"),
        lblStatus: document.getElementById("lblStatus"),
        historyCanvas: document.getElementById("historyCanvas"),
        wheelCanvas: document.getElementById("wheelCanvas"),
        resultOrbCanvas: document.getElementById("resultOrbCanvas"),
        tableCanvas: document.getElementById("tableCanvas"),
        rackCanvas: document.getElementById("rackCanvas"),
        btnUndo: document.getElementById("btnUndo"),
        btnClear: document.getElementById("btnClear"),
        btnRepeat: document.getElementById("btnRepeat"),
        btnDouble: document.getElementById("btnDouble"),
        btnTopUp: document.getElementById("btnTopUp"),
        btnSpin: document.getElementById("btnSpin"),
        btnRules: document.getElementById("btnRules"),
        rulesModal: document.getElementById("rulesModal"),
        btnCloseRules: document.getElementById("btnCloseRules"),
        noticeModal: document.getElementById("noticeModal"),
        btnCloseNotice: document.getElementById("btnCloseNotice")
      };

      this._bindEvents();
      this._renderAll();
      this._drawResultOrb(null);
      this._refreshStatus("Vyberte žeton dole a kliknutím na plátno umístěte sázku.");
    }

    _bindEvents() {
      window.addEventListener("resize", () => this._renderAll());

      const tc = this.els.tableCanvas;
      tc.addEventListener("mousemove", (e) => this._onTableMotion(e));
      tc.addEventListener("mouseleave", () => this._onTableLeave());
      tc.addEventListener("click", (e) => this._onTableLeftClick(e));
      tc.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        this._onTableRightClick(e);
      });

      this.els.rackCanvas.addEventListener("click", (e) => this._onRackClick(e));

      this.els.btnUndo.addEventListener("click", () => this._undoBet());
      this.els.btnClear.addEventListener("click", () => this._clearBets());
      this.els.btnRepeat.addEventListener("click", () => this._repeatBets());
      this.els.btnDouble.addEventListener("click", () => this._doubleBets());
      this.els.btnTopUp.addEventListener("click", () => this._topUp());
      this.els.btnSpin.addEventListener("click", () => this._startSpin());

      this.els.btnRules.addEventListener("click", () => {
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

      this.els.btnCloseNotice.addEventListener("click", () => {
        this.els.noticeModal.classList.add("hidden");
      });
      this.els.noticeModal.addEventListener("click", (e) => {
        if (e.target === this.els.noticeModal) {
          this.els.noticeModal.classList.add("hidden");
        }
      });

      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          this.els.rulesModal.classList.add("hidden");
          this.els.noticeModal.classList.add("hidden");
        }
      });
    }

    _setupHiDPICanvas(canvas, designW, designH) {
      const parent = canvas.parentElement;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(parent.clientWidth || designW, 120);
      const cssH = Math.max(parent.clientHeight || designH, 40);

      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const scale = Math.min(cssW / designW, cssH / designH);
      const offsetX = (cssW - designW * scale) / 2;
      const offsetY = (cssH - designH * scale) / 2;

      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      canvas._transform = { offsetX, offsetY, scale };
      return ctx;
    }

    _pointerToDesign(canvas, event) {
      const rect = canvas.getBoundingClientRect();
      const t = canvas._transform || { offsetX: 0, offsetY: 0, scale: 1 };
      const x = (event.clientX - rect.left - t.offsetX) / t.scale;
      const y = (event.clientY - rect.top - t.offsetY) / t.scale;
      return { x, y };
    }

    _renderAll() {
      this._drawWheel();
      this._drawTable();
      this._drawChipRack();
      this._drawHistory();
    }

    // -----------------------------------------------------------------
    // Kreslení kola rulety
    // -----------------------------------------------------------------
    _drawWheel() {
      const size = this.WHEEL_DESIGN;
      const ctx = this._setupHiDPICanvas(this.els.wheelCanvas, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const outerR = size * 0.43;

      this._drawWheelBowl(ctx, cx, cy, outerR);
      this._drawWheelRotor(ctx, cx, cy, outerR);
      this._drawWheelBall(ctx, cx, cy, outerR);
      this._drawWheelTurret(ctx, cx, cy, outerR);

      ctx.restore();
    }

    _drawWheelBowl(ctx, cx, cy, outerR) {
      const shadowLayers = [
        [15, 18, 6, "#09321e"],
        [12, 15, 4, "#072818"],
        [9, 11, 2, "#062013"],
        [7, 8, 1, "#04180e"],
        [4, 5, 0, "#03110a"],
        [2, 3, 0, "#020b06"]
      ];
      for (const [dx, dy, expand, col] of shadowLayers) {
        drawCircle(ctx, cx + dx, cy + dy, outerR + expand, col);
      }

      drawCircle(ctx, cx, cy, outerR, "#281106", "#9c7322", 3);
      const woodR = outerR * 0.968;
      drawCircle(ctx, cx, cy, woodR, "#562813", "#38180a", 2);
      tkArc(ctx, cx, cy, woodR - 3, woodR - 3, 70, 135, "#8f4e29", 5);
      tkArc(ctx, cx, cy, woodR - 5, woodR - 5, 85, 100, "#b2683a", 2);
      tkArc(ctx, cx, cy, woodR - 3, woodR - 3, 250, 135, "#220d04", 6);

      const rimR = outerR * 0.916;
      drawCircle(ctx, cx, cy, rimR, "#1a0b04", COLORS.gold, 2.2);

      const trackR = outerR * 0.896;
      drawCircle(ctx, cx, cy, trackR, "#34180b", "#150803", 2);
      tkArc(ctx, cx, cy, trackR - 3, trackR - 3, 65, 145, "#180903", 5);
      tkArc(ctx, cx, cy, trackR - 3, trackR - 3, 245, 145, "#5d2f18", 3);

      const wellR = outerR * 0.812;
      drawCircle(ctx, cx, cy, wellR, "#0d0502", "#7c561a", 1.6);

      // 8 diamantových mosazných deflektorů
      const deflR = outerR * 0.855;
      for (let i = 0; i < 8; i++) {
        const ang = degToRad(i * 45 + 22.5);
        const dx = cx + deflR * Math.sin(ang);
        const dy = cy - deflR * Math.cos(ang);
        const tang = ang + Math.PI / 2;
        const ux = Math.sin(ang);
        const uy = -Math.cos(ang);
        const tx = Math.sin(tang);
        const ty = -Math.cos(tang);

        for (const [sdx, sdy, scol] of [[2.8, 3.2, "#190b05"], [1.6, 2.0, "#0b0402"]]) {
          const sx = dx + sdx;
          const sy = dy + sdy;
          ctx.beginPath();
          ctx.moveTo(sx + 3.6 * ux, sy + 3.6 * uy);
          ctx.lineTo(sx + 6.4 * tx, sy + 6.4 * ty);
          ctx.lineTo(sx - 3.6 * ux, sy - 3.6 * uy);
          ctx.lineTo(sx - 6.4 * tx, sy - 6.4 * ty);
          ctx.closePath();
          ctx.fillStyle = scol;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.moveTo(dx + 3.6 * ux, dy + 3.6 * uy);
        ctx.lineTo(dx + 6.4 * tx, dy + 6.4 * ty);
        ctx.lineTo(dx - 3.6 * ux, dy - 3.6 * uy);
        ctx.lineTo(dx - 6.4 * tx, dy - 6.4 * ty);
        ctx.closePath();
        ctx.fillStyle = COLORS.gold;
        ctx.fill();
        ctx.strokeStyle = "#744210";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(dx - 4.2 * tx, dy - 4.2 * ty);
        ctx.lineTo(dx + 2.0 * ux, dy + 2.0 * uy);
        ctx.strokeStyle = COLORS.goldLight;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    _drawWheelRotor(ctx, cx, cy, outerR) {
      const wheelR = outerR * 0.786;
      const pocketOuterR = outerR * 0.622;
      const pocketInnerR = outerR * 0.472;
      const segDeg = 360.0 / WHEEL_ORDER.length;

      drawCircle(ctx, cx + 2.5, cy + 3.5, wheelR, "#070301");

      WHEEL_ORDER.forEach((num, idx) => {
        const centerDeg = this.wheelAngle + idx * segDeg;
        const a0 = degToRad(centerDeg - segDeg / 2 - 90);
        const a1 = degToRad(centerDeg + segDeg / 2 - 90);

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, wheelR, a0, a1);
        ctx.closePath();
        ctx.fillStyle = numberColorHex(num);
        ctx.fill();
        ctx.strokeStyle = "#8d6d21";
        ctx.lineWidth = 0.9;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, pocketOuterR, a0, a1);
        ctx.closePath();
        ctx.fillStyle = pocketShadowHex(num);
        ctx.fill();
        ctx.strokeStyle = "#5e4612";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      });

      if (!this.spinning && this.game.history.length > 0) {
        const winNum = this.game.history[0];
        const winIdx = WHEEL_ORDER.indexOf(winNum);
        const wCenter = this.wheelAngle + winIdx * segDeg;
        const a0 = degToRad(wCenter - segDeg / 2 - 90);
        const a1 = degToRad(wCenter + segDeg / 2 - 90);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, wheelR, a0, a1);
        ctx.closePath();
        ctx.strokeStyle = COLORS.goldLight;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }

      // Přepážky kapes a radiální čísla
      WHEEL_ORDER.forEach((num, idx) => {
        const edgeDeg = this.wheelAngle + (idx - 0.5) * segDeg;
        const erad = degToRad(edgeDeg);
        const xIn = cx + pocketInnerR * Math.sin(erad);
        const yIn = cy - pocketInnerR * Math.cos(erad);
        const xOut = cx + pocketOuterR * Math.sin(erad);
        const yOut = cy - pocketOuterR * Math.cos(erad);

        ctx.beginPath();
        ctx.moveTo(xIn + 1.3, yIn + 1.5);
        ctx.lineTo(xOut + 1.3, yOut + 1.5);
        ctx.strokeStyle = "#080503";
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(xIn, yIn);
        ctx.lineTo(xOut, yOut);
        ctx.strokeStyle = "#e6ca7a";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const centerDeg = this.wheelAngle + idx * segDeg;
        const textR = outerR * 0.706;
        const rad = degToRad(centerDeg);
        const tx = cx + textR * Math.sin(rad);
        const ty = cy - textR * Math.cos(rad);

        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(rad);
        ctx.font = 'bold 12px "Segoe UI", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#060709";
        ctx.fillText(String(num), 1, 1.1);
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(String(num), 0, 0);
        ctx.restore();
      });

      drawCircle(ctx, cx, cy, wheelR, "", COLORS.gold, 2.2);
      drawCircle(ctx, cx, cy, pocketOuterR, "", COLORS.gold, 2);
      drawCircle(ctx, cx, cy, pocketInnerR, "#140b06", COLORS.gold, 2.2);
    }

    _drawWheelBall(ctx, cx, cy, outerR) {
      if (this.ballAngle === null) return;
      const ballR = outerR * this.ballRadiusRatio;
      const brad = degToRad(this.ballAngle);
      const bx = cx + ballR * Math.sin(brad);
      const by = cy - ballR * Math.cos(brad);
      const br = 7.3;

      const heightFactor = Math.max(0, (this.ballRadiusRatio - 0.55) / 0.31);
      const shDx = 2.0 + 4.2 * heightFactor;
      const shDy = 2.5 + 4.8 * heightFactor;

      drawCircle(ctx, bx + shDx, by + shDy, br + 1, "#170d07");
      drawCircle(ctx, bx + shDx, by + shDy, br, "#070402");

      drawCircle(ctx, bx, by, br, "#94a3b8", "#475569", 1);
      drawCircle(ctx, bx - 0.3, by - 0.3, br - 1.1, "#e2e8f0");
      drawCircle(ctx, bx - 0.55, by - 0.8, br - 2.0, "#f8fafc");
      drawCircle(ctx, bx - br * 0.3, by - br * 0.37, br * 0.25, "#ffffff");
    }

    _drawWheelTurret(ctx, cx, cy, outerR) {
      const hubR = outerR * 0.36;
      for (const [dx, dy, col] of [[7, 9, "#110904"], [4, 6, "#090402"]]) {
        drawCircle(ctx, cx + dx, cy + dy, hubR, col);
      }

      drawCircle(ctx, cx, cy, hubR, "#3e1f0e", COLORS.gold, 2.5);
      drawCircle(ctx, cx, cy, hubR * 0.78, "#7a5718", "#b58927", 1.6);
      drawCircle(ctx, cx, cy, hubR * 0.54, "#be932a", COLORS.goldLight, 1.5);
      tkArc(ctx, cx, cy, hubR * 0.82, hubR * 0.82, 75, 125, "#fae8a4", 2.2);

      for (let i = 0; i < 4; i++) {
        const ang = degToRad(this.wheelAngle + i * 90);
        const ax = cx + hubR * 0.9 * Math.sin(ang);
        const ay = cy - hubR * 0.9 * Math.cos(ang);

        ctx.save();
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx + 2.5, cy + 3.5);
        ctx.lineTo(ax + 2.5, ay + 3.5);
        ctx.strokeStyle = "#160a04";
        ctx.lineWidth = 5;
        ctx.stroke();

        drawCircle(ctx, ax + 2.3, ay + 3.3, 4.8, "#160a04");

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ax, ay);
        ctx.strokeStyle = "#c49a2a";
        ctx.lineWidth = 3.8;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx - 0.6, cy - 0.6);
        ctx.lineTo(ax - 0.6, ay - 0.6);
        ctx.strokeStyle = COLORS.goldLight;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();

        drawCircle(ctx, ax, ay, 4.8, COLORS.gold, "#744210", 1);
        drawCircle(ctx, ax - 1.4, ay - 1.7, 1.1, "#fffbeb");
      }

      const capR = outerR * 0.115;
      drawCircle(ctx, cx + 2.5, cy + 3.0, capR, "#241306");
      drawCircle(ctx, cx, cy, capR, COLORS.gold, "#744210", 2);
      drawCircle(ctx, cx - capR * 0.22, cy - capR * 0.22, capR * 0.42, COLORS.goldLight);

      if (!this.spinning && this.game.history.length > 0) {
        const lastNum = this.game.history[0];
        const badgeR = outerR * 0.18;
        for (const [dx, dy, col] of [[4, 5, "#190c04"], [2, 3, "#0d0602"]]) {
          drawCircle(ctx, cx + dx, cy + dy, badgeR, col);
        }
        drawCircle(ctx, cx, cy, badgeR, numberColorHex(lastNum), COLORS.goldLight, 2.5);
        tkArc(ctx, cx, cy, badgeR - 3, badgeR - 3, 55, 130, "#ffffff", 1.3);

        ctx.font = 'bold 18px "Segoe UI", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#060709";
        ctx.fillText(String(lastNum), cx + 1, cy + 1.2);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(String(lastNum), cx, cy + 0.5);
      }
    }

    // -----------------------------------------------------------------
    // Kreslení sázecího plátna
    // -----------------------------------------------------------------
    _drawTable() {
      const ctx = this._setupHiDPICanvas(this.els.tableCanvas, this.TABLE_W, this.TABLE_H);
      this.spotBoxes.clear();

      const padX = 22;
      const padY = 20;
      const zeroW = 56;
      const cols = 12;
      const colW = 48;
      const rowH = 64;
      const colBetW = 54;
      const dozH = 52;
      const outH = 54;

      const totalW = zeroW + cols * colW + colBetW;
      const totalH = 3 * rowH + 8 + dozH + 8 + outH;

      // Vržené stíny pod rámem
      for (const [dx, dy, pad, col] of [
        [11, 13, 10, "#082e1c"],
        [8, 9, 9, "#062516"],
        [5, 6, 8, "#051d11"],
        [2, 3, 7, "#03120a"]
      ]) {
        ctx.fillStyle = col;
        ctx.fillRect(
          padX - pad + dx,
          padY - pad + dy,
          totalW + pad * 2,
          totalH + pad * 2
        );
      }

      // Mahagonový rám
      ctx.fillStyle = "#3a1c0c";
      ctx.fillRect(padX - 8, padY - 8, totalW + 16, totalH + 16);
      ctx.strokeStyle = "#8c6219";
      ctx.lineWidth = 2;
      ctx.strokeRect(padX - 8, padY - 8, totalW + 16, totalH + 16);

      ctx.strokeStyle = "#70381b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padX - 7, padY - 7);
      ctx.lineTo(padX + totalW + 7, padY - 7);
      ctx.moveTo(padX - 7, padY - 7);
      ctx.lineTo(padX - 7, padY + totalH + 7);
      ctx.stroke();

      ctx.fillStyle = "#072718";
      ctx.fillRect(padX - 3, padY - 3, totalW + 6, totalH + 6);
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(padX - 3, padY - 3, totalW + 6, totalH + 6);

      const hoveredCovered =
        this.hoveredSpot !== null && !this.spinning
          ? coveredNumbers(this.hoveredSpot)
          : new Set();

      // Nula (0)
      const x0 = padX;
      const y0 = padY;
      const x1 = x0 + zeroW;
      const y1 = y0 + 3 * rowH;
      this._registerSpot(ctx, makeBetKey("straight", 0), x0, y0, x1, y1, "#19793b", "0", 22, hoveredCovered.has(0));

      // Čísla 1–36
      const gridX0 = x1;
      for (let colIdx = 0; colIdx < cols; colIdx++) {
        for (let rowIdx = 0; rowIdx < 3; rowIdx++) {
          const num = colIdx * 3 + (3 - rowIdx);
          const rx0 = gridX0 + colIdx * colW;
          const ry0 = y0 + rowIdx * rowH;
          this._registerSpot(
            ctx,
            makeBetKey("straight", num),
            rx0,
            ry0,
            rx0 + colW,
            ry0 + rowH,
            numberColorHex(num),
            String(num),
            18,
            hoveredCovered.has(num)
          );
        }
      }

      // Řady 2:1
      const colX0 = gridX0 + cols * colW;
      for (let rowIdx = 0; rowIdx < 3; rowIdx++) {
        const targetCol = 3 - rowIdx;
        const ry0 = y0 + rowIdx * rowH;
        this._registerSpot(
          ctx,
          makeBetKey("column", targetCol),
          colX0,
          ry0,
          colX0 + colBetW,
          ry0 + rowH,
          "#114d31",
          "2:1",
          15
        );
      }

      // Tucty
      const dozY0 = y0 + 3 * rowH + 8;
      const dozW = 4 * colW;
      [
        [1, "1. 12"],
        [2, "2. 12"],
        [3, "3. 12"]
      ].forEach(([dzId, label], idx) => {
        const dx0 = gridX0 + idx * dozW;
        this._registerSpot(
          ctx,
          makeBetKey("dozen", dzId),
          dx0,
          dozY0,
          dx0 + dozW,
          dozY0 + dozH,
          "#114d31",
          label,
          17
        );
      });

      // Vnější sázky
      const outY0 = dozY0 + dozH + 8;
      const outW = 2 * colW;
      const outsideDefs = [
        ["low", "1–18", "#114d31"],
        ["even", "Sudá", "#114d31"],
        ["red", "Červená", "#b91c1c"],
        ["black", "Černá", "#161920"],
        ["odd", "Lichá", "#114d31"],
        ["high", "19–36", "#114d31"]
      ];
      outsideDefs.forEach(([keyName, label, fillCol], idx) => {
        const ox0 = gridX0 + idx * outW;
        this._registerSpot(
          ctx,
          makeBetKey("outside", keyName),
          ox0,
          outY0,
          ox0 + outW,
          outY0 + outH,
          fillCol,
          label,
          15
        );
      });

      // Zlatý rám výherního čísla
      if (this.game.history.length > 0 && !this.spinning) {
        const winNum = this.game.history[0];
        const box = this.spotBoxes.get(makeBetKey("straight", winNum));
        if (box) {
          const [bx0, by0, bx1, by1] = box;
          ctx.strokeStyle = "#b58918";
          ctx.lineWidth = 5;
          ctx.strokeRect(bx0 + 2, by0 + 2, bx1 - bx0 - 4, by1 - by0 - 4);
          ctx.strokeStyle = COLORS.goldLight;
          ctx.lineWidth = 2.4;
          ctx.strokeRect(bx0 + 3, by0 + 3, bx1 - bx0 - 6, by1 - by0 - 6);
        }
      }

      // Stohy žetonů
      for (const [betKey, amount] of this.game.bets.entries()) {
        const box = this.spotBoxes.get(betKey);
        if (!box || amount <= 0) continue;
        const [bx0, by0, bx1, by1] = box;
        const cx = (bx0 + bx1) / 2;
        const cy = (by0 + by1) / 2 + (betKey.startsWith("straight:") ? 12 : 10);
        this._drawChipStack(ctx, cx, cy, amount);
      }

      ctx.restore();
    }

    _registerSpot(ctx, betKey, x0, y0, x1, y1, fillCol, label, fontSize = 16, isCoveredGlow = false) {
      this.spotBoxes.set(betKey, [x0, y0, x1, y1]);
      const isHovered = !this.spinning && this.hoveredSpot === betKey;

      let actualFill = fillCol;
      if (isHovered) actualFill = spotHighlightHex(fillCol);
      else if (isCoveredGlow) actualFill = spotCoveredGlowHex(fillCol);

      ctx.fillStyle = actualFill;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeStyle = "#c7a332";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);

      // Plastický reliéf
      const bevelLight = spotHighlightHex(actualFill);
      ctx.beginPath();
      ctx.moveTo(x0 + 1.5, y0 + 1.5);
      ctx.lineTo(x1 - 1.5, y0 + 1.5);
      ctx.moveTo(x0 + 1.5, y0 + 1.5);
      ctx.lineTo(x0 + 1.5, y1 - 1.5);
      ctx.strokeStyle = bevelLight;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x0 + 1.5, y1 - 1.5);
      ctx.lineTo(x1 - 1.5, y1 - 1.5);
      ctx.moveTo(x1 - 1.5, y0 + 1.5);
      ctx.lineTo(x1 - 1.5, y1 - 1.5);
      ctx.strokeStyle = "#071a10";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (isHovered || isCoveredGlow) {
        ctx.strokeStyle = isHovered ? COLORS.goldLight : "#e9cf74";
        ctx.lineWidth = isHovered ? 2 : 1.4;
        ctx.strokeRect(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4);
      }

      const cx = (x0 + x1) / 2;
      let cy = (y0 + y1) / 2;
      const hasBet = (this.game.bets.get(betKey) || 0) > 0;

      if (betKey === "outside:red" || betKey === "outside:black") {
        const dCy = hasBet ? cy - 10 : cy;
        ctx.beginPath();
        ctx.moveTo(cx + 1, dCy - 17);
        ctx.lineTo(cx + 30, dCy + 1);
        ctx.lineTo(cx + 1, dCy + 19);
        ctx.lineTo(cx - 28, dCy + 1);
        ctx.closePath();
        ctx.fillStyle = "#07160e";
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx, dCy - 18);
        ctx.lineTo(cx + 29, dCy);
        ctx.lineTo(cx, dCy + 18);
        ctx.lineTo(cx - 29, dCy);
        ctx.closePath();
        ctx.fillStyle = actualFill;
        ctx.fill();
        ctx.strokeStyle = COLORS.goldLight;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      if (hasBet) cy -= 10;
      ctx.font = `bold ${fontSize}px "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#040b07";
      ctx.fillText(label, cx + 1.2, cy + 1.4);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, cx, cy);
    }

    _chipColorForAmount(amount) {
      let chosen = CHIP_VALUES[0].fill;
      for (const spec of CHIP_VALUES) {
        if (amount >= spec.value) chosen = spec.fill;
      }
      return chosen;
    }

    _drawChipStack(ctx, cx, cy, amount) {
      const chipCol = this._chipColorForAmount(amount);
      const r = 13.5;
      const layers = amount >= 200 ? 3 : amount >= 50 ? 2 : 1;

      for (const [dx, dy, ex, col] of [[3.5, 4.8, 1.5, "#062012"], [2.0, 3.0, 0.5, "#03120a"]]) {
        drawCircle(ctx, cx + dx, cy + dy, r + ex, col);
      }

      for (let layerIdx = layers - 1; layerIdx >= 1; layerIdx--) {
        const ly = cy + layerIdx * 2.6;
        drawCircle(ctx, cx, ly, r, "#111827", "#9ca3af", 1.2);
      }

      drawCircle(ctx, cx, cy, r, chipCol, COLORS.goldLight, 1.8);
      for (let i = 0; i < 6; i++) {
        const ang = degToRad(i * 60 + 15);
        ctx.beginPath();
        ctx.moveTo(cx + (r - 2.6) * Math.cos(ang), cy + (r - 2.6) * Math.sin(ang));
        ctx.lineTo(cx + (r - 0.5) * Math.cos(ang), cy + (r - 0.5) * Math.sin(ang));
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      drawCircle(ctx, cx, cy, r * 0.68, chipCol, COLORS.goldLight, 1);
      tkArc(ctx, cx, cy, r - 2, r - 2, 45, 115, "#ffffff", 1.1);

      const label = amount < 1000 ? String(amount) : `${Math.floor(amount / 1000)}k`;
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#09090b";
      ctx.fillText(label, cx + 0.8, cy + 0.9);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, cx, cy);
    }

    // -----------------------------------------------------------------
    // Stojan na žetony
    // -----------------------------------------------------------------
    _drawChipRack() {
      const w = this.RACK_W;
      const h = this.RACK_H;
      const ctx = this._setupHiDPICanvas(this.els.rackCanvas, w, h);
      this.chipRackBoxes.clear();

      for (const [dx, dy, col] of [[6, 7, "#072818"], [3, 4, "#04160d"]]) {
        ctx.fillStyle = col;
        ctx.fillRect(8 + dx, 6 + dy, w - 18, h - 14);
      }

      ctx.fillStyle = "#1f1108";
      ctx.fillRect(8, 6, w - 18, h - 14);
      ctx.strokeStyle = "#8c6219";
      ctx.lineWidth = 2;
      ctx.strokeRect(8, 6, w - 18, h - 14);

      ctx.fillStyle = "#0b2c1c";
      ctx.fillRect(12, 10, w - 26, h - 22);
      ctx.strokeStyle = "#1a5438";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(12, 10, w - 26, h - 22);

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.goldLight;
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.fillText("ŽETONY", 26, h / 2 - 9);
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '10.5px "Segoe UI", sans-serif';
      ctx.fillText("Vyberte hodnotu", 26, h / 2 + 9);

      const startX = 175;
      const spacing = 74;
      const baseCy = h / 2 - 1;

      CHIP_VALUES.forEach((spec, idx) => {
        const cx = startX + idx * spacing;
        const isSelected = spec.value === this.selectedChip;
        const r = 22;
        const cy = baseCy - (isSelected ? 4 : 0);
        this.chipRackBoxes.set(spec.value, [cx, baseCy, r + 5]);

        drawCircle(ctx, cx, baseCy, r + 3, "#061910", "#164a31", 1.2);

        const [shDx, shDy] = isSelected ? [4, 6] : [2, 3];
        drawCircle(ctx, cx + shDx, cy + shDy, r, "#030d08");

        if (isSelected) {
          drawCircle(ctx, cx, cy, r + 3.5, "", COLORS.goldLight, 2.4);
        }

        drawCircle(ctx, cx, cy, r, spec.fill, isSelected ? "#f8fafc" : COLORS.gold, 2);
        for (let s = 0; s < 8; s++) {
          const ang = degToRad(s * 45 + 22.5);
          ctx.beginPath();
          ctx.moveTo(cx + (r - 4.2) * Math.cos(ang), cy + (r - 4.2) * Math.sin(ang));
          ctx.lineTo(cx + (r - 0.8) * Math.cos(ang), cy + (r - 0.8) * Math.sin(ang));
          ctx.strokeStyle = "#f8fafc";
          ctx.lineWidth = 2.8;
          ctx.stroke();
        }

        drawCircle(ctx, cx, cy, r * 0.64, spec.fill, COLORS.goldLight, 1.4);
        tkArc(ctx, cx, cy, r - 3, r - 3, 50, 115, "#ffffff", 1.4);

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = 'bold 12.5px "Segoe UI", sans-serif';
        ctx.fillStyle = "#09090b";
        ctx.fillText(String(spec.value), cx + 1, cy + 1);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(String(spec.value), cx, cy);
      });

      ctx.textAlign = "right";
      ctx.fillStyle = COLORS.textLight;
      ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
      ctx.fillText("Levý klik: vsadit žeton", w - 26, h / 2 - 9);
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '10.5px "Segoe UI", sans-serif';
      ctx.fillText("Pravý klik: odebrat celé pole", w - 26, h / 2 + 9);

      ctx.restore();
    }

    // -----------------------------------------------------------------
    // Historie & výsledkový medailon
    // -----------------------------------------------------------------
    _drawResultOrb(outcome, spinning = false) {
      const c = this.els.resultOrbCanvas;
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, c.width, c.height);
      const cx = 19;
      const cy = 19;
      const r = 15;

      drawCircle(ctx, cx + 2, cy + 3, r, "#04120b");
      if (outcome === null || outcome === undefined) {
        drawCircle(ctx, cx, cy, r, "#123d29", spinning ? COLORS.gold : "#2c6b4b", 2);
        ctx.fillStyle = COLORS.goldLight;
        ctx.font = 'bold 15px "Segoe UI", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(spinning ? "•" : "?", cx, cy + 0.5);
        return;
      }

      drawCircle(ctx, cx, cy, r, numberColorHex(outcome), COLORS.goldLight, 2);
      tkArc(ctx, cx, cy, r - 2, r - 2, 50, 120, "#ffffff", 1.2);
      ctx.font = 'bold 13.5px "Segoe UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#09090b";
      ctx.fillText(String(outcome), cx + 0.8, cy + 1);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(outcome), cx, cy + 0.5);
    }

    _drawHistory() {
      const c = this.els.historyCanvas;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(c.clientWidth || 300, 100);
      const cssH = 34;
      c.width = Math.round(cssW * dpr);
      c.height = Math.round(cssH * dpr);

      const ctx = c.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      if (this.game.history.length === 0) {
        ctx.fillStyle = "#6c947f";
        ctx.font = 'italic 12px "Segoe UI", sans-serif';
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("Zatím neproběhlo žádné kolo", 4, cssH / 2);
        return;
      }

      let x = 4;
      const cy = cssH / 2;
      this.game.history.forEach((num, idx) => {
        const r = idx === 0 ? 12.5 : 11;
        const cx = x + r;
        if (cx + r > cssW) return;

        drawCircle(ctx, cx + 1.5, cy + 2.5, r, "#04120b");
        drawCircle(
          ctx,
          cx,
          cy,
          r,
          numberColorHex(num),
          idx === 0 ? COLORS.goldLight : "#4b6959",
          idx === 0 ? 2.2 : 1.2
        );
        tkArc(ctx, cx, cy, r - 2, r - 2, 50, 115, "#ffffff", 1);

        ctx.font = `bold ${idx === 0 ? 11.5 : 10.5}px "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#09090b";
        ctx.fillText(String(num), cx + 0.7, cy + 0.8);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(String(num), cx, cy + 0.4);

        x += idx === 0 ? 31 : 27;
      });
    }

    // -----------------------------------------------------------------
    // Interakce se sázkami a roztočení
    // -----------------------------------------------------------------
    _findSpotAt(x, y) {
      for (const [betKey, [x0, y0, x1, y1]] of this.spotBoxes.entries()) {
        if (x >= x0 && x <= x1 && y >= y0 && y <= y1) {
          return betKey;
        }
      }
      return null;
    }

    _onTableMotion(event) {
      if (this.spinning) {
        if (this.hoveredSpot !== null) {
          this.hoveredSpot = null;
          this._drawTable();
        }
        return;
      }
      const { x, y } = this._pointerToDesign(this.els.tableCanvas, event);
      const spot = this._findSpotAt(x, y);
      if (spot !== this.hoveredSpot) {
        this.hoveredSpot = spot;
        this._drawTable();
        if (spot !== null) {
          const ratio = betPayoutRatioText(spot);
          this._refreshStatus(`${formatBetLabel(spot)} • Výplata ${ratio} • Levý klik: +${this.selectedChip} Kč`);
        } else {
          this._refreshStatus("Vyberte pole na plátně a kliknutím vsaďte.");
        }
      }
    }

    _onTableLeave() {
      if (this.hoveredSpot !== null) {
        this.hoveredSpot = null;
        this._drawTable();
      }
    }

    _onTableLeftClick(event) {
      if (this.spinning) return;
      const { x, y } = this._pointerToDesign(this.els.tableCanvas, event);
      const betKey = this._findSpotAt(x, y);
      if (!betKey) return;

      if (this.game.placeBet(betKey, this.selectedChip)) {
        this._drawTable();
        this._refreshStatus(`Vsazeno ${this.selectedChip} Kč na: ${formatBetLabel(betKey)}.`);
      } else {
        this._refreshStatus(
          `Nedostatek žetonů pro sázku ${this.selectedChip} Kč! Vyberte menší žeton nebo dobijte.`
        );
      }
    }

    _onTableRightClick(event) {
      if (this.spinning) return;
      const { x, y } = this._pointerToDesign(this.els.tableCanvas, event);
      const betKey = this._findSpotAt(x, y);
      if (!betKey) return;

      const removed = this.game.removeBetSpot(betKey);
      if (removed > 0) {
        this._drawTable();
        this._refreshStatus(`Odebrána sázka ${removed} Kč z pole ${formatBetLabel(betKey)}.`);
      }
    }

    _onRackClick(event) {
      if (this.spinning) return;
      const { x, y } = this._pointerToDesign(this.els.rackCanvas, event);
      for (const [val, [cx, cy, hitR]] of this.chipRackBoxes.entries()) {
        if (Math.hypot(x - cx, y - cy) <= hitR) {
          this.selectedChip = val;
          this._drawChipRack();
          this._refreshStatus(`Vybrán žeton ${val} Kč.`);
          return;
        }
      }
    }

    _undoBet() {
      if (this.spinning) return;
      if (this.game.undoLastBet()) {
        this._drawTable();
        this._refreshStatus("Poslední žeton vrácen.");
      }
    }

    _clearBets() {
      if (this.spinning) return;
      const refunded = this.game.clearBets();
      this._drawTable();
      if (refunded > 0) {
        this._refreshStatus(`Všechny sázky vymazány (vráceno ${refunded} Kč).`);
      }
    }

    _doubleBets() {
      if (this.spinning) return;
      if (this.game.totalBet === 0) {
        this._refreshStatus("Nejprve položte alespoň jednu sázku.");
        return;
      }
      if (this.game.doubleBets()) {
        this._drawTable();
        this._refreshStatus("Všechny sázky zdvojnásobeny.");
      } else {
        this._refreshStatus("Nedostatečný zůstatek pro zdvojnásobení sázky.");
      }
    }

    _repeatBets() {
      if (this.spinning) return;
      if (this.game.lastBets.size === 0) {
        this._refreshStatus("Zatím není žádná předchozí sázka k zopakování.");
        return;
      }
      if (this.game.repeatLastBets()) {
        this._drawTable();
        this._refreshStatus("Předchozí sázky byly zopakovány.");
      } else {
        this._refreshStatus("Nedostatečný zůstatek pro zopakování minulých sázek.");
      }
    }

    _topUp() {
      if (this.spinning) return;
      this.game.balance += 1000;
      this._refreshStatus("Připsáno +1 000 Kč na váš účet.");
    }

    _startSpin() {
      if (this.spinning) return;
      if (this.game.totalBet === 0) {
        this.els.noticeModal.classList.remove("hidden");
        return;
      }

      this.spinning = true;
      this.hoveredSpot = null;
      this._setControlsEnabled(false);
      this._drawTable();

      this.animOutcome = this.game.drawOutcome();
      this.animStartTime = performance.now();
      this.animStartWheel = ((this.wheelAngle % 360) + 360) % 360;
      this.animWheelTravel = 3 * 360 + (40 + Math.random() * 280);
      this.animStartRel = 7 * 360 + Math.random() * 360;
      this.ballRadiusRatio = 0.855;

      this._drawResultOrb(null, true);
      this.els.lblResult.textContent = "Kolo se točí...";
      this.els.lblResult.style.color = COLORS.goldLight;
      this.els.lblResultSub.textContent = "Kulička je ve hře, hodně štěstí!";
      this._refreshStatus("Hodně štěstí! Kulička je ve hře...");

      const tick = (now) => this._animateStep(now);
      this.rafId = requestAnimationFrame(tick);
    }

    _animateStep(now) {
      if (!this.spinning || this.animOutcome === null) return;

      const t = Math.min(1, (now - this.animStartTime) / this.animDurationMs);
      const wheelEase = 1 - Math.pow(1 - t, 2.6);
      this.wheelAngle = this.animStartWheel + this.animWheelTravel * wheelEase;

      const targetIdx = WHEEL_ORDER.indexOf(this.animOutcome);
      const segDeg = 360 / WHEEL_ORDER.length;
      const pocketWorld = this.wheelAngle + targetIdx * segDeg;

      const relRemaining = Math.pow(1 - t, 2.9);
      const relAngle = this.animStartRel * relRemaining;
      this.ballAngle = pocketWorld + relAngle;

      if (t < 0.68) {
        this.ballRadiusRatio = 0.855;
      } else if (t < 0.84) {
        const dropT = (t - 0.68) / 0.16;
        this.ballRadiusRatio = 0.855 - 0.29 * Math.pow(dropT, 1.4);
      } else if (t < 0.94) {
        const bounceT = (t - 0.84) / 0.10;
        this.ballRadiusRatio = 0.565 + 0.042 * Math.sin(bounceT * Math.PI);
      } else {
        this.ballRadiusRatio = 0.565;
      }

      this._drawWheel();

      if (t < 1) {
        this.rafId = requestAnimationFrame((ts) => this._animateStep(ts));
      } else {
        this._finishSpin();
      }
    }

    _finishSpin() {
      const outcome = this.animOutcome;
      const staked = this.game.totalBet;
      const [payout, net] = this.game.resolveSpin(outcome);

      this.spinning = false;
      this._setControlsEnabled(true);
      this._drawWheel();
      this._drawTable();
      this._drawHistory();
      this._drawResultOrb(outcome);

      const colorCz = { green: "Zelená", red: "Červená", black: "Černá" }[numberColor(outcome)];
      const payoutFmt = formatCurrency(payout);
      this.els.lblLastWin.textContent = payoutFmt;

      let msg;
      if (payout > 0) {
        this.els.lblResult.textContent = `Výhra ${payoutFmt}!`;
        this.els.lblResult.style.color = "#86efac";
        this.els.lblResultSub.textContent = `Padlo číslo ${outcome} (${colorCz}) • Čistý zisk ${formatSignedCurrency(net)}`;
        msg = `Gratulujeme! Padlo ${outcome} (${colorCz}). Vyhráli jste ${payout} Kč (čistý zisk ${formatSignedCurrency(net)}).`;
      } else {
        this.els.lblResult.textContent = `Padlo ${outcome} (${colorCz})`;
        this.els.lblResult.style.color = "#fca5a5";
        this.els.lblResultSub.textContent = `Bez výhry • Vsazeno bylo ${staked} Kč`;
        msg = `Padlo ${outcome} (${colorCz}). Vsazeno bylo ${staked} Kč.`;
      }

      this._refreshStatus(msg);
    }

    _setControlsEnabled(enabled) {
      [
        this.els.btnSpin,
        this.els.btnRepeat,
        this.els.btnDouble,
        this.els.btnUndo,
        this.els.btnClear,
        this.els.btnTopUp
      ].forEach((btn) => {
        btn.disabled = !enabled;
      });
    }

    _refreshStatus(message) {
      this.els.lblBalance.textContent = formatCurrency(this.game.balance);
      this.els.lblBet.textContent = formatCurrency(this.game.totalBet);
      this.els.lblStatus.textContent = message;
    }
  }

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    window.addEventListener("DOMContentLoaded", () => {
      new RouletteBrowserApp();
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      WHEEL_ORDER,
      RED_NUMBERS,
      RouletteGame,
      makeBetKey,
      numberColor,
      isWinningBet,
      coveredNumbers,
      betPayoutRatioText
    };
  }
})();
