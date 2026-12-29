/* =====================================================================
 * ENGINE GAME: MỘT BỊCH NHA! — Tiệm bánh tráng trộn nhỏ
 * ===================================================================== */

(function () {
  "use strict";

  const D = window.GAME_DATA;
  const SAVE_KEY = "mot_bich_nha_save_v1";

  /* ---------------- Audio (Web Audio API cozy SFX) ---------------- */
  const SFX = {
    ctx: null,
    init() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
    },
    tone(freq, dur = 0.08, type = "sine", vol = 0.08, slideTo = null) {
      if (!state.soundOn) return;
      try {
        this.init();
        if (this.ctx.state === "suspended") this.ctx.resume();
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, this.ctx.currentTime);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + dur);
        g.gain.setValueAtTime(vol, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
        o.connect(g);
        g.connect(this.ctx.destination);
        o.start();
        o.stop(this.ctx.currentTime + dur);
      } catch (_) {}
    },
    tap() { this.tone(540, 0.06, "triangle", 0.07, 680); },
    add() { this.tone(420, 0.09, "sine", 0.08, 620); },
    mix() {
      [340, 480, 400, 560, 440, 620].forEach((f, i) => {
        setTimeout(() => this.tone(f, 0.06, "triangle", 0.07), i * 55);
      });
    },
    cash() {
      this.tone(660, 0.09, "sine", 0.09);
      setTimeout(() => this.tone(880, 0.14, "sine", 0.09), 80);
      setTimeout(() => this.tone(1175, 0.18, "triangle", 0.08), 160);
    },
    bad() { this.tone(240, 0.18, "sawtooth", 0.06, 150); },
    close() {
      this.tone(523, 0.15, "sine", 0.08);
      setTimeout(() => this.tone(659, 0.15, "sine", 0.08), 120);
      setTimeout(() => this.tone(784, 0.25, "sine", 0.08), 240);
    },
  };

  /* ---------------- Cozy Background Music (Procedural Kalimba / Café Loop) ---------------- */
  const BGM = {
    timer: null,
    step: 0,
    playing: false,
    // Gentle F-major / C-major cozy café progression (Hz)
    melody: [
      523.25, 0, 659.25, 587.33, 523.25, 0, 440.0, 0,
      392.0, 0, 440.0, 523.25, 493.88, 0, 392.0, 0,
      440.0, 0, 523.25, 659.25, 587.33, 0, 523.25, 0,
      349.23, 0, 440.0, 523.25, 392.0, 0, 0, 0,
    ],
    bass: [
      261.63, 0, 0, 0, 261.63, 0, 0, 0,
      196.0, 0, 0, 0, 196.0, 0, 0, 0,
      220.0, 0, 0, 0, 220.0, 0, 0, 0,
      174.61, 0, 0, 0, 196.0, 0, 0, 0,
    ],
    start() {
      if (this.playing || !state.bgmOn) return;
      try {
        SFX.init();
        if (!SFX.ctx) return;
        if (SFX.ctx.state === "suspended") SFX.ctx.resume();
        this.playing = true;
        this.timer = setInterval(() => this.tick(), 340);
      } catch (_) {}
    },
    stop() {
      this.playing = false;
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    },
    pluck(freq, dur, vol, type = "sine") {
      if (!SFX.ctx || !freq || !state.bgmOn) return;
      try {
        const now = SFX.ctx.currentTime;
        const o = SFX.ctx.createOscillator();
        const g = SFX.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(vol, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        o.connect(g);
        g.connect(SFX.ctx.destination);
        o.start(now);
        o.stop(now + dur + 0.02);
      } catch (_) {}
    },
    tick() {
      if (!state.bgmOn) {
        this.stop();
        return;
      }
      const m = this.melody[this.step % this.melody.length];
      const b = this.bass[this.step % this.bass.length];
      if (m) this.pluck(m, 0.55, 0.032, "triangle");
      if (b) this.pluck(b, 0.9, 0.026, "sine");
      this.step++;
    },
  };

  /* ---------------- Default State & Save/Load ---------------- */
  function createDefaultState() {
    const stock = {};
    const unlockedIngs = {};
    D.INGREDIENTS.forEach((i) => {
      stock[i.id] = i.initStock;
      unlockedIngs[i.id] = !!i.unlocked;
    });

    const unlockedSauces = {};
    D.SAUCES.forEach((s) => { unlockedSauces[s.id] = !!s.unlocked; });

    const unlockedTeas = {};
    D.TEAS.forEach((t) => { unlockedTeas[t.id] = !!t.unlocked; });

    const unlockedDrinkToppings = {};
    D.DRINK_TOPPINGS.forEach((t) => { unlockedDrinkToppings[t.id] = !!t.unlocked; });

    return {
      day: 1,
      money: 100,
      exp: 0,
      loginStreak: 1,
      lastLoginDate: new Date().toISOString().slice(0, 10),
      soundOn: true,
      bgmOn: true,
      sawTutorial: false,
      totalOrders: 0,
      ratingStreak: 0,
      reviews: [], // { name, stars, orderName, day }
      stock,
      unlockedIngs,
      unlockedSauces,
      unlockedTeas,
      unlockedDrinkToppings,
      upgrades: { promo: 0, seats: 0, fan: 0 },
      staffLv: 0,
      daysSinceEvent: 0,
      lastIp: null,
      ownedDecor: ["scene_sky", "bowl_steel"],
      equippedDecor: { scenery: "scene_sky", bowl: "bowl_steel" },
      achievementsClaimed: [],
      dailyMission: {
        day: 1,
        targetRecipe: "xoaitrung",
        goal: 3,
        progress: 0,
        reward: 30,
        claimed: false,
      },
      // Stats for current day
      today: freshToday(),
    };
  }

  function freshToday() {
    return {
      sales: 0,
      tips: 0,
      orders: 0,
      restockSpend: 0,
      starsSum: 0,
      starsCount: 0,
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const def = createDefaultState();
        return {
          ...def,
          ...parsed,
          stock: { ...def.stock, ...(parsed.stock || {}) },
          unlockedIngs: { ...def.unlockedIngs, ...(parsed.unlockedIngs || {}) },
          unlockedSauces: { ...def.unlockedSauces, ...(parsed.unlockedSauces || {}) },
          unlockedTeas: { ...def.unlockedTeas, ...(parsed.unlockedTeas || {}) },
          unlockedDrinkToppings: { ...def.unlockedDrinkToppings, ...(parsed.unlockedDrinkToppings || {}), tctrang: true },
          upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
          equippedDecor: { ...def.equippedDecor, ...(parsed.equippedDecor || {}) },
          today: { ...freshToday(), ...(parsed.today || {}) },
        };
      }
    } catch (_) {}
    return createDefaultState();
  }

  function saveState() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  /* ---------------- Runtime Session Vars ---------------- */
  let phase = "prep"; // 'prep' | 'service'
  let isPaused = false;
  let activeStation = "food"; // 'food' | 'drink'
  let todayWeather = D.WEATHERS[0];
  let expectedCustomers = 4;

  let customersQueue = []; // all orders spawned today
  let activeOrderIdx = -1;
  let nextSpawnTimer = 0;
  let spawnedCount = 0;
  let tickInterval = null;
  let dayClosing = false;

  let currentBowl = { items: [], sauces: [], mixed: false };
  let currentDrink = { hasCup: false, hasIce: false, tea: null, sugar: "normal", topping: null, sealed: false };
  let staffBrewProgress = 0;
  let staffBrewOrderId = null;
  let staffBrewDoneOrderId = null;
  let dayEventTriggered = false;
  let activeUpgradeTab = "shop";
  let replyingReviewId = null;
  let dayMinutes = 9 * 60; // 09:00 -> 19:00
  let rushToastShown = false;

  let holdTimer = null;
  let holdFrame = null;
  let holdActiveBtn = null;
  let holdStartTs = 0;

  let tutIndex = 0;
  let activeRecipeTab = "food";
  let activeManageTab = "finance";

  /* ---------------- Helpers ---------------- */
  const $ = (id) => document.getElementById(id);

  function fmtMoney(n) {
    return `${n}k`;
  }

  function getLevelInfo(exp) {
    let lv = 1;
    let need = 220;
    let rem = exp;
    while (rem >= need) {
      rem -= need;
      lv++;
      need = Math.round(220 + (lv - 1) * 90);
    }
    let title = D.LEVEL_TITLES[0].title;
    for (const t of D.LEVEL_TITLES) {
      if (lv >= t.minLv) title = t.title;
    }
    return { lv, cur: rem, need, title, pct: Math.min(100, Math.round((rem / need) * 100)) };
  }

  function getAvgRating() {
    if (!state.reviews.length) return null;
    const sum = state.reviews.reduce((a, r) => a + r.stars, 0);
    return (sum / state.reviews.length).toFixed(1);
  }

  function getOverhead() {
    return 15 + state.upgrades.seats * 3 + state.upgrades.fan * 4;
  }

  function getStaffInfo() {
    if (!state.staffLv) return null;
    return D.STAFF_TIERS.find((s) => s.lv === state.staffLv) || null;
  }

  function getStaffWage() {
    const st = getStaffInfo();
    return st ? st.wage : 0;
  }

  function pickReviewComment(stars) {
    const list = D.REVIEW_COMMENTS[stars] || D.REVIEW_COMMENTS[4];
    return list[Math.floor(Math.random() * list.length)];
  }

  function banhTrangSVG() {
    return `<svg class="svg-icon-inline" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="6" width="24" height="20" rx="6" fill="#FFF3CF" stroke="#C79850" stroke-width="2"/>
      <path d="M8 11 Q16 8 24 12" stroke="#E0B46A" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M7 16 Q16 19 25 15" stroke="#D19D4C" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M9 21 Q16 19 23 22" stroke="#E0B46A" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <circle cx="12" cy="14" r="1.4" fill="#E05A3B"/>
      <circle cx="20" cy="18" r="1.4" fill="#E05A3B"/>
      <circle cx="17" cy="12" r="1.2" fill="#529E48"/>
    </svg>`;
  }

  function decorBowlSVG(rim, inner) {
    return `<svg class="svg-bowl-thumb" viewBox="0 0 36 30" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 12 C4 25, 11 27, 18 27 C25 27, 32 25, 32 12 Z" fill="${rim}" stroke="#5F4332" stroke-width="2"/>
      <ellipse cx="18" cy="12" rx="14" ry="5.5" fill="${inner}" stroke="#5F4332" stroke-width="2"/>
      <ellipse cx="18" cy="12" rx="9" ry="2.6" fill="${rim}" opacity="0.35"/>
    </svg>`;
  }

  function teaCupSVG(teaId, color) {
    let layer = "";
    let garnish = "";
    if (teaId === "tratac") {
      garnish = `<circle cx="21" cy="11" r="4" fill="#A6DC42" stroke="#5E8F24" stroke-width="1.2"/>`;
    } else if (teaId === "trachanh") {
      garnish = `<circle cx="21" cy="11" r="4" fill="#F9E866" stroke="#C9AE1F" stroke-width="1.2"/>`;
    } else if (teaId === "samdua") {
      garnish = `<ellipse cx="21" cy="10" rx="4.5" ry="2.5" transform="rotate(-25 21 10)" fill="#3F9E59"/>`;
    } else if (teaId === "thaitra") {
      layer = `<rect x="9.3" y="19" width="13.4" height="8" rx="1.5" fill="#FFE6C2" opacity="0.55"/>`;
      garnish = `<circle cx="13" cy="24.5" r="1.8" fill="#3B2316"/><circle cx="18.5" cy="24.5" r="1.8" fill="#3B2316"/>`;
    } else if (teaId === "matcha") {
      layer = `<rect x="9.3" y="19" width="13.4" height="8.5" rx="1.5" fill="#FFFDF4" opacity="0.9"/>`;
      garnish = `<ellipse cx="16" cy="11" rx="5.5" ry="2" fill="#4E7E3A" opacity="0.8"/>`;
    } else {
      garnish = `<circle cx="13" cy="24" r="2" fill="#3B2316"/><circle cx="18" cy="25" r="2" fill="#3B2316"/><circle cx="22" cy="24" r="2" fill="#3B2316"/>`;
    }
    return `<svg width="26" height="26" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
      <line x1="18" y1="3" x2="15" y2="11" stroke="#E85A77" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M8 10 L10 27 C10 28.5 11.2 29 12.5 29 L19.5 29 C20.8 29 22 28.5 22 27 L24 10 Z" fill="${color}" stroke="#5A3C28" stroke-width="1.8"/>
      ${layer}
      <rect x="6.5" y="8.5" width="19" height="3.2" rx="1.6" fill="#FFFFFF" stroke="#5A3C28" stroke-width="1.5"/>
      <rect x="12" y="14" width="4.5" height="4.5" rx="1" fill="#FFFFFF" opacity="0.5" transform="rotate(12 14 16)"/>
      ${garnish}
    </svg>`;
  }

  function ingIconHTML(ing) {
    if (ing.useSvgIcon && ing.id === "banhtrang") return banhTrangSVG();
    return ing.emoji;
  }

  function showScreen(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    $(id).classList.add("active");
  }

  function openModal(id) {
    $(id).classList.remove("hidden");
  }
  function closeModal(id) {
    $(id).classList.add("hidden");
  }

  function toast(msg, type = "") {
    const container = $("toast-container");
    while (container.children.length >= 2) {
      container.firstChild.remove();
    }
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  function cutePopup({ emoji = "📦", title, desc, buttons }) {
    $("popup-emoji").textContent = emoji;
    $("popup-title").textContent = title;
    $("popup-desc").textContent = desc;
    const act = $("popup-actions");
    act.className = "popup-actions";
    act.innerHTML = "";
    buttons.forEach((b) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = b.className || "btn-ghost";
      btn.textContent = b.label;
      btn.onclick = () => {
        closeModal("cute-popup-overlay");
        if (b.onClick) b.onClick();
      };
      act.appendChild(btn);
    });
    openModal("cute-popup-overlay");
  }

  /* ---------------- SVG Illustrations ---------------- */
  function renderHeroBowlSVG() {
    return `
    <svg viewBox="0 0 220 180" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <!-- shadow -->
      <ellipse cx="110" cy="154" rx="76" ry="14" fill="rgba(120,75,30,0.16)"/>
      <!-- chopsticks -->
      <line x1="130" y1="68" x2="188" y2="20" stroke="#9C5B2B" stroke-width="7" stroke-linecap="round"/>
      <line x1="142" y1="74" x2="198" y2="32" stroke="#B66F38" stroke-width="6.5" stroke-linecap="round"/>
      <!-- bowl body -->
      <path d="M30 88 C30 144, 72 154, 110 154 C148 154, 190 144, 190 88 Z" fill="#E8EEF2" stroke="#6E8290" stroke-width="4"/>
      <path d="M40 94 C42 132, 74 142, 110 142" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
      <!-- rim -->
      <ellipse cx="110" cy="88" rx="80" ry="30" fill="#D2DCE4" stroke="#6E8290" stroke-width="4"/>
      <!-- rice paper mix mound -->
      <ellipse cx="110" cy="86" rx="68" ry="23" fill="#F5A852"/>
      <!-- shreds -->
      <path d="M62 82 Q78 68 96 82 T132 80 T160 88" stroke="#FFF2C2" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M58 92 Q86 78 112 94 T156 84" stroke="#FFDA8A" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <path d="M74 74 Q102 64 128 76 T146 92" stroke="#FFF5D6" stroke-width="4" fill="none" stroke-linecap="round"/>
      <!-- green mango -->
      <path d="M84 74 L98 92" stroke="#C5EA56" stroke-width="5" stroke-linecap="round"/>
      <path d="M126 70 L118 90" stroke="#A6DC42" stroke-width="5" stroke-linecap="round"/>
      <path d="M140 86 L154 78" stroke="#C5EA56" stroke-width="4.5" stroke-linecap="round"/>
      <!-- beef jerky strips -->
      <path d="M72 90 L88 84" stroke="#9C3121" stroke-width="6" stroke-linecap="round"/>
      <path d="M108 78 L128 84" stroke="#B03A28" stroke-width="5.5" stroke-linecap="round"/>
      <!-- quail eggs -->
      <ellipse cx="86" cy="70" rx="11" ry="8" fill="#FFFDF6" stroke="#C9B496" stroke-width="2"/>
      <circle cx="88" cy="70" r="3.5" fill="#F9B83C"/>
      <ellipse cx="132" cy="76" rx="10" ry="7.5" fill="#FFFDF6" stroke="#C9B496" stroke-width="2"/>
      <circle cx="130" cy="76" r="3.2" fill="#F9B83C"/>
      <!-- herbs -->
      <ellipse cx="106" cy="68" rx="6" ry="3.5" transform="rotate(-20 106 68)" fill="#4D9E4A"/>
      <ellipse cx="114" cy="92" rx="6" ry="3.5" transform="rotate(25 114 92)" fill="#3E8A3B"/>
      <ellipse cx="68" cy="82" rx="5" ry="3" transform="rotate(15 68 82)" fill="#4D9E4A"/>
      <!-- peanuts & chili dots -->
      <circle cx="96" cy="88" r="3" fill="#B67E44"/>
      <circle cx="144" cy="92" r="3" fill="#B67E44"/>
      <circle cx="102" cy="82" r="2.2" fill="#D92E26"/>
      <circle cx="122" cy="94" r="2.2" fill="#D92E26"/>
      <!-- cute kawaii face on bowl -->
      <circle cx="92" cy="122" r="4" fill="#4A2E1B"/>
      <circle cx="128" cy="122" r="4" fill="#4A2E1B"/>
      <path d="M102 126 Q110 134 118 126" fill="none" stroke="#4A2E1B" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="80" cy="127" rx="6" ry="3.5" fill="#F59DB0" opacity="0.8"/>
      <ellipse cx="140" cy="127" rx="6" ry="3.5" fill="#F59DB0" opacity="0.8"/>
    </svg>`;
  }

  function renderCustomerSVG(c, mood = "happy") {
    const eyes =
      mood === "angry"
        ? `<path d="M21 33 L28 36" stroke="#3B2316" stroke-width="2" stroke-linecap="round"/>
           <path d="M43 33 L36 36" stroke="#3B2316" stroke-width="2" stroke-linecap="round"/>
           <circle cx="25" cy="38" r="2.2" fill="#3B2316"/>
           <circle cx="39" cy="38" r="2.2" fill="#3B2316"/>`
        : `<circle cx="25" cy="36.5" r="2.8" fill="#3B2316"/>
           <circle cx="24" cy="35.5" r="1" fill="#FFFFFF"/>
           <circle cx="39" cy="36.5" r="2.8" fill="#3B2316"/>
           <circle cx="38" cy="35.5" r="1" fill="#FFFFFF"/>`;

    const mouth =
      mood === "angry"
        ? `<path d="M26 47 Q32 42 38 47" fill="none" stroke="#5A331C" stroke-width="2.2" stroke-linecap="round"/>`
        : mood === "wait"
        ? `<ellipse cx="32" cy="45.5" rx="3.2" ry="2.2" fill="#A04B3B"/>`
        : `<path d="M26 43.5 Q32 49.5 38 43.5" fill="none" stroke="#5A331C" stroke-width="2.2" stroke-linecap="round"/>`;

    const sweat =
      mood === "wait" || mood === "angry"
        ? `<path d="M48 25 C48 25, 52 31, 48 33 C44 31, 48 25, 48 25 Z" fill="#7CD4FF" stroke="#3A96CC" stroke-width="1"/>`
        : "";

    let hairExtra = "";
    let hairTop = `<path d="M14.5 33 C14.5 14.5, 49.5 14.5, 49.5 33 C44 23.5, 20 23.5, 14.5 33 Z" fill="${c.hair}"/>
                   <path d="M21 20 Q28 17 34 19" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2.2" stroke-linecap="round"/>`;

    if (c.style === "buns") {
      hairExtra = `<circle cx="15" cy="19" r="7.5" fill="${c.hair}" stroke="#3B2316" stroke-width="1.5"/><circle cx="49" cy="19" r="7.5" fill="${c.hair}" stroke="#3B2316" stroke-width="1.5"/>`;
    } else if (c.style === "bun") {
      hairExtra = `<circle cx="32" cy="13" r="7" fill="${c.hair}" stroke="#3B2316" stroke-width="1.5"/>`;
    } else if (c.style === "long") {
      hairExtra = `<rect x="12" y="24" width="40" height="31" rx="12" fill="${c.hair}" stroke="#3B2316" stroke-width="1.5"/>`;
    } else if (c.style === "bob") {
      hairExtra = `<rect x="13" y="25" width="38" height="22" rx="10" fill="${c.hair}" stroke="#3B2316" stroke-width="1.5"/>`;
    } else if (c.style === "pony") {
      hairExtra = `<ellipse cx="50" cy="24" rx="7" ry="12" fill="${c.hair}" stroke="#3B2316" stroke-width="1.5" transform="rotate(-18 50 24)"/>`;
    } else if (c.style === "cap") {
      hairTop = `<path d="M13 27 Q32 8 51 27 Z" fill="#F06080" stroke="#3B2316" stroke-width="1.6"/>
                 <rect x="10" y="24.5" width="35" height="5.5" rx="2.8" fill="#D44666" stroke="#3B2316" stroke-width="1.4"/>`;
    } else if (c.style === "helmet") {
      hairTop = `<path d="M11.5 31 C11.5 11, 52.5 11, 52.5 31 Z" fill="#2FA866" stroke="#1E6E42" stroke-width="1.8"/>
                 <rect x="11.5" y="27" width="41" height="5" rx="2.5" fill="#20824C"/>
                 <ellipse cx="25" cy="19" rx="6" ry="2.5" fill="rgba(255,255,255,0.35)" transform="rotate(-18 25 19)"/>`;
    }

    let accessory = "";
    if (c.accent === "bow") {
      accessory = `<g transform="translate(42,16) rotate(12)">
        <ellipse cx="-4" cy="0" rx="4.5" ry="3" fill="#FF6B93"/>
        <ellipse cx="4" cy="0" rx="4.5" ry="3" fill="#FF6B93"/>
        <circle cx="0" cy="0" r="2.2" fill="#FFD1DE"/>
      </g>`;
    } else if (c.accent === "redscarf") {
      accessory = `<path d="M22 53 L32 64 L42 53 Z" fill="#E53935" stroke="#9B1C1C" stroke-width="1.2"/>`;
    } else if (c.accent === "tie") {
      accessory = `<path d="M29 53 L35 53 L34 65 L32 68 L30 65 Z" fill="#283593"/>`;
    } else if (c.accent === "scarf") {
      accessory = `<rect x="21" y="51" width="22" height="5.5" rx="2.5" fill="#FF7043"/>`;
    } else if (c.accent === "necklace") {
      accessory = `<path d="M23 54 Q32 60 41 54" fill="none" stroke="#FFD54F" stroke-width="2" stroke-dasharray="2 2"/>`;
    } else if (c.accent === "strap") {
      accessory = `<line x1="20" y1="53" x2="22" y2="72" stroke="#1E4D31" stroke-width="3"/><line x1="44" y1="53" x2="42" y2="72" stroke="#1E4D31" stroke-width="3"/>`;
    }

    const glasses =
      c.style === "glasses" || c.accent === "glasses"
        ? `<circle cx="25" cy="36.5" r="5.6" fill="rgba(255,255,255,0.2)" stroke="#4A2E1B" stroke-width="1.7"/>
           <circle cx="39" cy="36.5" r="5.6" fill="rgba(255,255,255,0.2)" stroke="#4A2E1B" stroke-width="1.7"/>
           <line x1="30.6" y1="36.5" x2="33.4" y2="36.5" stroke="#4A2E1B" stroke-width="1.7"/>`
        : "";

    return `
    <svg viewBox="0 0 64 72" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <!-- body -->
      <path d="M10 72 C10 56, 20 51, 32 51 C44 51, 54 56, 54 72 Z" fill="${c.shirt}" stroke="#4A2E1B" stroke-width="2"/>
      ${accessory}
      ${hairExtra}
      <!-- ears -->
      <circle cx="15" cy="36" r="3.5" fill="${c.skin}" stroke="#4A2E1B" stroke-width="1.6"/>
      <circle cx="49" cy="36" r="3.5" fill="${c.skin}" stroke="#4A2E1B" stroke-width="1.6"/>
      <!-- head -->
      <circle cx="32" cy="34.5" r="17.5" fill="${c.skin}" stroke="#4A2E1B" stroke-width="2"/>
      ${hairTop}
      ${eyes}
      ${glasses}
      <!-- rosy cheeks -->
      <ellipse cx="20" cy="41.5" rx="3.8" ry="2.2" fill="#FF85A6" opacity="0.72"/>
      <ellipse cx="44" cy="41.5" rx="3.8" ry="2.2" fill="#FF85A6" opacity="0.72"/>
      ${mouth}
      ${sweat}
    </svg>`;
  }

  /* ---------------- Clock & Lobby Render ---------------- */
  function updateClock() {
    const now = new Date();
    const t = now.toLocaleTimeString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour12: false,
    });
    const el = $("server-clock");
    if (el) el.textContent = `🕒 Giờ server: ${t} • GMT+7`;
  }

  function renderLobby() {
    $("lobby-money").textContent = fmtMoney(state.money);
    $("lobby-stat-money").textContent = fmtMoney(state.money);
    $("lobby-stat-day").textContent = state.day;
    $("lobby-stat-streak").textContent = `🔥 ${state.loginStreak} ngày`;
    $("lobby-day-status").textContent = `Ngày ${state.day} • Sẵn sàng mở quầy`;
    $("event-progress-tag").textContent = `${Math.min(15, state.day - 1)}/15`;

    const lv = getLevelInfo(state.exp);
    $("lobby-level-badge").textContent = `LV. ${lv.lv}`;
    $("lobby-level-title").textContent = lv.title;
    $("lobby-exp-text").textContent = `${lv.cur} / ${lv.need} EXP`;
    $("lobby-exp-bar").style.width = `${lv.pct}%`;
  }

  /* ---------------- Day Briefing ---------------- */
  function goBriefing() {
    SFX.tap();
    const wIdx = (state.day - 1) % D.WEATHERS.length;
    todayWeather = D.WEATHERS[wIdx];
    const baseCount = state.day === 1 ? 4 : Math.min(10, 4 + Math.floor(state.day / 2) + state.upgrades.promo);
    expectedCustomers = Math.max(3, baseCount + (state.day === 1 ? 0 : todayWeather.customerBonus));

    $("briefing-top-title").textContent = `Ngày ${state.day} · Chào ngày mới`;
    $("briefing-money").textContent = fmtMoney(state.money);
    $("briefing-greeting").textContent = `Chào ngày mới ${state.day}!`;
    $("briefing-customers").textContent = `👥 ${expectedCustomers} khách`;
    $("briefing-weather").textContent = `${todayWeather.icon} ${todayWeather.label}`;
    $("briefing-overhead").textContent = `-${getOverhead()}k`;
    $("briefing-tip").textContent = `💡 Mẹo: ${todayWeather.tip}`;

    showScreen("briefing-screen");
  }

  /* ---------------- Workstation Rendering ---------------- */
  function applyDecor() {
    const sc = D.DECOR_ITEMS.find((d) => d.id === state.equippedDecor.scenery) || D.DECOR_ITEMS[0];
    $("banner-scenery").style.background = sc.bg;

    const bw = D.DECOR_ITEMS.find((d) => d.id === state.equippedDecor.bowl) || D.DECOR_ITEMS[4];
    $("mixing-bowl").style.setProperty("--bowl-rim", bw.rim);
    $("mixing-bowl").style.setProperty("--bowl-inner", bw.inner);
  }

  function renderHeader() {
    $("game-money").textContent = fmtMoney(state.money);
    $("game-streak").textContent = `🔥 ${state.ratingStreak} liên tiếp`;
    const avg = getAvgRating();
    $("game-rating-val").textContent = avg ? `${avg}` : "--";

    if (phase === "prep") {
      $("game-status-line").textContent = `Ngày ${state.day} · 👥 ${expectedCustomers} khách hôm nay`;
    } else {
      const done = customersQueue.filter((o) => o.served || o.left).length;
      const remain = Math.max(0, expectedCustomers - done);
      const hh = String(Math.floor(dayMinutes / 60)).padStart(2, "0");
      const mm = String(Math.floor(dayMinutes % 60)).padStart(2, "0");
      const rush = isRushHour() ? ` <span class="rush-badge">🔥 CAO ĐIỂM</span>` : "";
      $("game-status-line").innerHTML = `Ngày ${state.day} · 🕒 ${hh}:${mm} · Còn ${remain} khách${rush}`;
    }

    const lv = getLevelInfo(state.exp);
    $("dock-lv-badge").textContent = `LV.${lv.lv}`;
    $("dock-exp-bar").style.width = `${lv.pct}%`;
    $("dock-exp-text").textContent = `${lv.cur}/${lv.need}`;

    const hasClaim = !state.dailyMission.claimed && state.dailyMission.progress >= state.dailyMission.goal;
    $("dot-missions").classList.toggle("hidden", !hasClaim);
  }

  function renderIngredients() {
    const grid = $("ingredients-grid");
    grid.innerHTML = "";
    D.INGREDIENTS.forEach((ing) => {
      const unlocked = !!state.unlockedIngs[ing.id];
      const stock = state.stock[ing.id] || 0;
      const inBowl = currentBowl.items.includes(ing.id);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ing-pan";
      if (ing.isBase) btn.classList.add("is-base");
      if (!unlocked) btn.classList.add("locked");
      else if (stock <= 0) btn.classList.add("low-stock");
      if (inBowl) btn.classList.add("selected-glow");
      btn.dataset.ing = ing.id;

      if (unlocked) {
        btn.innerHTML = `
          <span class="ing-stock ${stock === 0 ? "zero" : ""}">${stock}</span>
          <span class="ing-emoji">${ingIconHTML(ing)}</span>
          <span class="ing-name">${ing.name}</span>
        `;
      } else {
        btn.innerHTML = `
          <span class="ing-emoji">🔒</span>
          <span class="ing-name">${ing.name}</span>
          <span class="ing-lock">${ing.unlockCost}k</span>
        `;
      }

      btn.addEventListener("click", () => onIngredientClick(ing));
      grid.appendChild(btn);
    });
  }

  function renderSauces() {
    const bar = $("sauces-bar");
    bar.innerHTML = "";
    D.SAUCES.forEach((s) => {
      const unlocked = !!state.unlockedSauces[s.id];
      const added = currentBowl.sauces.includes(s.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sauce-btn";
      btn.style.setProperty("--sauce-bg", s.bottleBg);
      if (!unlocked) btn.classList.add("locked");
      if (added) btn.classList.add("done");
      btn.dataset.sauce = s.id;

      btn.innerHTML = `
        <div class="sauce-fill-bar"></div>
        <span class="sauce-emoji">${unlocked ? s.emoji : "🔒"}</span>
        <span class="sauce-name">${s.short}</span>
        <span class="sauce-hint">${unlocked ? (added ? "✓ Đã bóp" : "Nhấn giữ") : s.unlockCost + "k"}</span>
      `;

      if (!unlocked) {
        btn.addEventListener("click", () => promptUnlockSauce(s));
      } else {
        attachHold(btn, s.holdMs, () => {
          if (phase !== "service" || activeOrderIdx < 0) {
            toast("Hãy mở cửa đón khách trước nha!", "bad");
            return;
          }
          if (!currentBowl.items.includes("banhtrang")) {
            toast("Bấm Bánh tráng vào thau trước nha!", "bad");
            SFX.bad();
            return;
          }
          if (currentBowl.sauces.includes(s.id)) {
            toast(`Đã bóp ${s.name} rồi!`);
            return;
          }
          currentBowl.sauces.push(s.id);
          currentBowl.mixed = false;
          SFX.add();
          toast(`Đã bóp ${s.name}!`, "good");
          renderBowl();
          renderSauces();
          renderActiveOrderUI();
          updateGuide();
        });
      }
      bar.appendChild(btn);
    });
  }

  function renderDrinkStation() {
    const disp = $("dispensers-bar");
    disp.innerHTML = "";
    D.TEAS.forEach((t) => {
      const unlocked = !!state.unlockedTeas[t.id];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `dispenser-btn ${unlocked ? "" : "locked"}`;
      btn.innerHTML = `
        <div class="sauce-fill-bar"></div>
        <div class="disp-swatch" style="background:${unlocked ? "#FFFDF7" : "#DDD2C2"}">${unlocked ? teaCupSVG(t.id, t.color) : "🔒"}</div>
        <span class="sauce-name">${t.name}</span>
        <span class="sauce-hint">${unlocked ? `${t.price}k · Giữ` : `Mở ${t.unlockCost}k`}</span>
      `;

      if (!unlocked) {
        btn.addEventListener("click", () => promptUnlockTea(t));
      } else {
        attachHold(btn, t.holdMs, () => {
          if (!currentDrink.hasCup) {
            toast("Lấy Cốc trước nha!", "bad");
            SFX.bad();
            return;
          }
          if (!currentDrink.hasIce) {
            toast("Thêm Đá trước khi rót trà nha!", "bad");
            SFX.bad();
            return;
          }
          currentDrink.tea = t.id;
          currentDrink.sealed = false;
          SFX.add();
          toast(`Đã rót ${t.name}!`, "good");
          renderCupStage();
          renderActiveOrderUI();
        });
      }
      disp.appendChild(btn);
    });

    const tops = $("drink-toppings-grid");
    tops.innerHTML = "";
    D.DRINK_TOPPINGS.forEach((tp) => {
      const unlocked = !!state.unlockedDrinkToppings[tp.id];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `ing-pan ${unlocked ? "" : "locked"} ${currentDrink.topping === tp.id ? "selected-glow" : ""}`;
      btn.innerHTML = `
        <span class="ing-emoji">${unlocked ? tp.emoji : "🔒"}</span>
        <span class="ing-name">${tp.name}</span>
        <span class="ing-lock">${unlocked ? `+${tp.price}k` : tp.unlockCost + "k"}</span>
      `;
      btn.addEventListener("click", () => {
        if (!unlocked) {
          promptUnlockDrinkTopping(tp);
          return;
        }
        if (phase === "prep") {
          toast("Topping đồ uống không cần nhập kho!");
          return;
        }
        if (!currentDrink.tea) {
          toast("Rót trà trước khi thêm topping nha!", "bad");
          SFX.bad();
          return;
        }
        currentDrink.topping = tp.id;
        currentDrink.sealed = false;
        SFX.add();
        toast(`Đã thêm ${tp.name}!`, "good");
        renderDrinkStation();
        renderCupStage();
        renderActiveOrderUI();
      });
      tops.appendChild(btn);
    });

    renderSugarGroup();
    renderStaffBar();
    renderCupStage();
  }

  function renderSugarGroup() {
    const g = $("sugar-group");
    if (!g) return;
    g.innerHTML = "";
    D.DRINK_SUGARS.forEach((sg) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `sugar-btn ${currentDrink.sugar === sg.id ? "active" : ""}`;
      b.textContent = `${sg.icon} ${sg.label}`;
      b.onclick = () => {
        if (!currentDrink.hasCup) {
          toast("Lấy Cốc trước nha!", "bad");
          return;
        }
        currentDrink.sugar = sg.id;
        currentDrink.sealed = false;
        SFX.tap();
        renderSugarGroup();
        renderCupStage();
        renderActiveOrderUI();
      };
      g.appendChild(b);
    });
  }

  function renderStaffBar() {
    const bar = $("staff-status-bar");
    if (!bar) return;
    const st = getStaffInfo();
    if (!st) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    $("staff-status-icon").textContent = st.icon;
    const order = getActiveOrder();
    if (order && order.drink && isDrinkReadyForOrder(order.drink)) {
      $("staff-status-text").textContent = `${st.name}: Ly nước đã xong! ✨`;
      $("staff-progress-fill").style.width = "100%";
    } else if (order && order.drink && staffBrewDoneOrderId === order.id) {
      $("staff-status-text").textContent = `${st.name} đã rót trà xong! Kiểm tra & đậy nắp nha.`;
      $("staff-progress-fill").style.width = "100%";
    } else if (order && order.drink && !isDrinkReadyForOrder(order.drink)) {
      const pct = Math.min(100, Math.round((staffBrewProgress / st.brewSec) * 100));
      const teaObj = D.TEAS.find((t) => t.id === order.drink.tea);
      $("staff-status-text").textContent = `${st.name} đang pha ${teaObj.name}... (${pct}%)`;
      $("staff-progress-fill").style.width = `${pct}%`;
    } else {
      $("staff-status-text").textContent = `${st.name} sẵn sàng phụ quầy nước!`;
      $("staff-progress-fill").style.width = "0%";
    }
  }

  function isDrinkReadyForOrder(drink) {
    if (!drink) return true;
    return (
      currentDrink.hasCup &&
      currentDrink.hasIce &&
      currentDrink.tea === drink.tea &&
      currentDrink.sugar === (drink.sugar || "normal") &&
      currentDrink.topping === drink.topping &&
      currentDrink.sealed
    );
  }

  function renderCupStage() {
    const st = $("cup-stage");
    const sealBtn = $("btn-seal-drink");
    if (!currentDrink.hasCup) {
      st.innerHTML = `<span class="tray-empty">Bấm <strong>Cốc</strong> để bắt đầu</span>`;
      if (sealBtn) sealBtn.disabled = true;
      return;
    }
    const teaObj = D.TEAS.find((t) => t.id === currentDrink.tea);
    const sgObj = D.DRINK_SUGARS.find((s) => s.id === currentDrink.sugar) || D.DRINK_SUGARS[0];
    const topObj = D.DRINK_TOPPINGS.find((t) => t.id === currentDrink.topping);
    if (sealBtn) sealBtn.disabled = !currentDrink.tea || currentDrink.sealed;
    st.innerHTML = `
      <div style="font-size:1.9rem;line-height:1;">${currentDrink.sealed ? "🧋" : "🥤"}</div>
      <div style="font-size:0.65rem;font-weight:800;color:#FFF5F5;margin-top:2px;">
        ${teaObj ? teaObj.name : "Chưa rót trà"} ${currentDrink.hasIce ? "🧊" : ""}
      </div>
      <div style="font-size:0.6rem;font-weight:700;color:#FFE9B3;">
        ${sgObj.label}${topObj ? " · " + topObj.name : ""}${currentDrink.sealed ? " · ✓ Đậy nắp" : ""}
      </div>
    `;
  }

  function renderBowl() {
    const inner = $("bowl-contents");
    const mixBtn = $("btn-mix-bowl");
    const preview = $("food-tray-preview");

    inner.classList.toggle("mixed", currentBowl.mixed);
    if (!currentBowl.items.length && !currentBowl.sauces.length) {
      inner.innerHTML = `<span class="bowl-placeholder" id="bowl-placeholder">Bấm <strong>Bánh tráng</strong> trước nha!</span>`;
      mixBtn.disabled = true;
      mixBtn.classList.remove("ready-pulse");
      preview.innerHTML = `<span class="tray-empty">Trống</span>`;
      return;
    }

    let html = "";
    if (currentBowl.mixed) {
      html += `<span class="bowl-mixed-stamp">✨ Đã trộn đều</span>`;
    }
    currentBowl.items.forEach((id) => {
      const ing = D.INGREDIENTS.find((x) => x.id === id);
      if (ing) html += `<span class="bowl-item-emoji" title="${ing.name}">${ingIconHTML(ing)}</span>`;
    });
    if (currentBowl.sauces.length) {
      html += `<span class="bowl-sauce-badge">+${currentBowl.sauces.length} sốt</span>`;
    }
    inner.innerHTML = html;

    const canMix = currentBowl.items.length > 0 && !currentBowl.mixed;
    mixBtn.disabled = !canMix;
    const order = getActiveOrder();
    const looksComplete =
      order &&
      order.recipe.items.every((i) => currentBowl.items.includes(i)) &&
      order.recipe.sauces.every((s) => currentBowl.sauces.includes(s));
    mixBtn.classList.toggle("ready-pulse", Boolean(canMix && looksComplete));

    if (currentBowl.mixed) {
      preview.innerHTML = `<span style="font-size:1.8rem;">🥣</span><span>Sẵn sàng giao!</span>`;
    } else {
      preview.innerHTML = `<span style="font-size:1.4rem;">⏳</span><span>Chưa trộn</span>`;
    }
  }

  /* ---------------- Press & Hold Helper ---------------- */
  function attachHold(btn, holdMs, onComplete) {
    const fill = btn.querySelector(".sauce-fill-bar");
    const stop = () => {
      if (holdFrame) cancelAnimationFrame(holdFrame);
      holdFrame = null;
      holdActiveBtn = null;
      if (fill) fill.style.width = "0%";
    };

    const start = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (holdActiveBtn) stop();
      holdActiveBtn = btn;
      holdStartTs = performance.now();

      const step = (ts) => {
        if (holdActiveBtn !== btn) return;
        const pct = Math.min(1, (ts - holdStartTs) / holdMs);
        if (fill) fill.style.width = `${Math.round(pct * 100)}%`;
        if (pct >= 1) {
          stop();
          onComplete();
          return;
        }
        holdFrame = requestAnimationFrame(step);
      };
      holdFrame = requestAnimationFrame(step);
    };

    btn.addEventListener("pointerdown", start);
    btn.addEventListener("pointerup", stop);
    btn.addEventListener("pointerleave", stop);
    btn.addEventListener("pointercancel", stop);
  }

  /* ---------------- Ingredient / Unlock / Restock Actions ---------------- */
  function onIngredientClick(ing) {
    if (!state.unlockedIngs[ing.id]) {
      promptUnlockIng(ing);
      return;
    }

    if (phase === "prep") {
      promptRestock(ing);
      return;
    }

    // Service phase
    if (activeOrderIdx < 0) {
      toast("Đang chờ khách tới nha!");
      return;
    }
    if ((state.stock[ing.id] || 0) <= 0) {
      toast(`Hết ${ing.name} rồi!`, "bad");
      SFX.bad();
      promptRestock(ing);
      return;
    }
    if (!ing.isBase && !currentBowl.items.includes("banhtrang")) {
      toast("Bấm Bánh tráng vào thau trước nha!", "bad");
      SFX.bad();
      return;
    }
    if (currentBowl.items.includes(ing.id)) {
      toast(`Đã có ${ing.name} trong thau rồi!`);
      return;
    }

    currentBowl.items.push(ing.id);
    currentBowl.mixed = false;
    state.stock[ing.id] = Math.max(0, state.stock[ing.id] - 1);
    SFX.add();
    renderIngredients();
    renderBowl();
    renderActiveOrderUI();
    updateGuide();
  }

  function promptRestock(ing) {
    SFX.tap();
    cutePopup({
      emoji: ing.emoji,
      title: `Nhập thêm ${ing.name}?`,
      desc: `Hiện còn ${state.stock[ing.id] || 0}. Nhập thêm ${ing.restockQty} với giá ${ing.restockCost}k?`,
      buttons: [
        { label: "Để sau", className: "btn-ghost" },
        {
          label: `Nhập +${ing.restockQty}`,
          className: "btn-cta",
          onClick: () => {
            if (state.money < ing.restockCost) {
              toast("Không đủ tiền nhập hàng!", "bad");
              SFX.bad();
              return;
            }
            state.money -= ing.restockCost;
            state.today.restockSpend += ing.restockCost;
            state.stock[ing.id] = (state.stock[ing.id] || 0) + ing.restockQty;
            SFX.cash();
            toast(`Đã nhập +${ing.restockQty} ${ing.name}!`, "good");
            saveState();
            renderHeader();
            renderIngredients();
          },
        },
      ],
    });
  }

  function promptUnlockIng(ing) {
    cutePopup({
      emoji: "🔓",
      title: `Mở khóa ${ing.name}?`,
      desc: `Giá mở khóa ${ing.unlockCost}k (tặng sẵn ${ing.initStock} phần để bán ngay)!`,
      buttons: [
        { label: "Để sau", className: "btn-ghost" },
        {
          label: `Mở (${ing.unlockCost}k)`,
          className: "btn-cta",
          onClick: () => {
            if (state.money < ing.unlockCost) {
              toast("Chưa đủ tiền mở khóa!", "bad");
              SFX.bad();
              return;
            }
            state.money -= ing.unlockCost;
            state.unlockedIngs[ing.id] = true;
            state.stock[ing.id] = ing.initStock;
            SFX.cash();
            toast(`Đã mở khóa ${ing.name}!`, "good");
            saveState();
            renderHeader();
            renderIngredients();
          },
        },
      ],
    });
  }

  function promptUnlockSauce(s) {
    cutePopup({
      emoji: "🍯",
      title: `Mở khóa ${s.name}?`,
      desc: `Thêm hương vị mới để khách mê tít! Giá: ${s.unlockCost}k.`,
      buttons: [
        { label: "Để sau", className: "btn-ghost" },
        {
          label: `Mở (${s.unlockCost}k)`,
          className: "btn-cta",
          onClick: () => {
            if (state.money < s.unlockCost) {
              toast("Chưa đủ tiền mở khóa!", "bad");
              SFX.bad();
              return;
            }
            state.money -= s.unlockCost;
            state.unlockedSauces[s.id] = true;
            SFX.cash();
            toast(`Đã mở khóa ${s.name}!`, "good");
            saveState();
            renderHeader();
            renderSauces();
          },
        },
      ],
    });
  }

  function promptUnlockTea(t) {
    cutePopup({
      emoji: "🫖",
      title: `Mở khóa ${t.name}?`,
      desc: `Bán giá ${t.price}k/ly. Chi phí mở quầy: ${t.unlockCost}k.`,
      buttons: [
        { label: "Để sau", className: "btn-ghost" },
        {
          label: `Mở (${t.unlockCost}k)`,
          className: "btn-cta",
          onClick: () => {
            if (state.money < t.unlockCost) {
              toast("Chưa đủ tiền mở khóa!", "bad");
              SFX.bad();
              return;
            }
            state.money -= t.unlockCost;
            state.unlockedTeas[t.id] = true;
            SFX.cash();
            toast(`Đã mở khóa ${t.name}!`, "good");
            saveState();
            renderHeader();
            renderDrinkStation();
          },
        },
      ],
    });
  }

  function promptUnlockDrinkTopping(tp) {
    cutePopup({
      emoji: tp.emoji,
      title: `Mở khóa ${tp.name}?`,
      desc: `Khách gọi kèm cộng thêm +${tp.price}k/ly. Giá mở: ${tp.unlockCost}k.`,
      buttons: [
        { label: "Để sau", className: "btn-ghost" },
        {
          label: `Mở (${tp.unlockCost}k)`,
          className: "btn-cta",
          onClick: () => {
            if (state.money < tp.unlockCost) {
              toast("Chưa đủ tiền mở khóa!", "bad");
              SFX.bad();
              return;
            }
            state.money -= tp.unlockCost;
            state.unlockedDrinkToppings[tp.id] = true;
            SFX.cash();
            toast(`Đã mở khóa ${tp.name}!`, "good");
            saveState();
            renderHeader();
            renderDrinkStation();
          },
        },
      ],
    });
  }

  /* ---------------- Day / Service Loop ---------------- */
  function enterPrep() {
    phase = "prep";
    dayClosing = false;
    isPaused = false;
    activeOrderIdx = -1;
    customersQueue = [];
    spawnedCount = 0;
    currentBowl = { items: [], sauces: [], mixed: false };
    currentDrink = { hasCup: false, hasIce: false, tea: null, sugar: "normal", topping: null, sealed: false };
    staffBrewProgress = 0;
    staffBrewOrderId = null;
    staffBrewDoneOrderId = null;
    dayEventTriggered = false;
    setStation("food");
    applyDecor();
    $("queue-strip").classList.add("hidden");
    $("dialogue-tag").textContent = "Chuẩn bị quầy";
    $("dialogue-order-name").classList.add("hidden");
    $("order-hints").classList.add("hidden");
    $("patience-text").classList.add("hidden");
    $("patience-track").classList.add("hidden");
    $("dialogue-quote").textContent =
      "Bấm vào từng khay nguyên liệu để nhập thêm hoặc mở khóa topping mới nha!";
    $("active-portrait").innerHTML = renderCustomerSVG(D.CUSTOMERS[1], "happy");
    $("btn-primary-action").textContent = `Mở cửa ngày ${state.day} 🥣`;
    $("btn-primary-action").disabled = false;

    renderHeader();
    renderIngredients();
    renderSauces();
    renderDrinkStation();
    renderBowl();
    updateGuide();
    showScreen("game-screen");
  }

  function isRushHour() {
    const h = dayMinutes / 60;
    return h >= 16 && h < 18.2;
  }

  function startService() {
    SFX.cash();
    phase = "service";
    customersQueue = [];
    spawnedCount = 0;
    activeOrderIdx = -1;
    dayMinutes = 14 * 60 + 30; // start afternoon 14:30 -> rush hits nicely at 16:00!
    rushToastShown = false;
    nextSpawnTimer = 0.6;
    $("queue-strip").classList.remove("hidden");
    $("btn-primary-action").textContent = "Đang chờ khách...";
    $("btn-primary-action").disabled = true;

    renderHeader();
    if (tickInterval) clearInterval(tickInterval);
    tickInterval = setInterval(gameTick, 250);
  }

  function getUnlockedRecipes() {
    return D.RECIPES.filter((r) => {
      if (r.unlockedByDefault) return true;
      return (r.requires || []).every((id) => state.unlockedIngs[id] || state.unlockedSauces[id]);
    });
  }

  function spawnCustomer() {
    const unlocked = getUnlockedRecipes();
    let recipe;
    if (state.day === 1 && spawnedCount === 0) recipe = D.RECIPES[0];
    else if (state.day === 1 && spawnedCount === 1) recipe = D.RECIPES[1];
    else if (state.day === 1 && spawnedCount === 2) recipe = D.RECIPES[2];
    else recipe = unlocked[Math.floor(Math.random() * unlocked.length)];

    // Add drink combo (scales up with days to encourage hiring drink staff)
    let drink = null;
    const drinkChance = state.day === 1 ? 0 : state.day === 2 ? 0.55 : 0.78;
    const wantsDrink =
      (state.day === 1 && spawnedCount === 2) ||
      (state.day >= 2 && Math.random() < drinkChance);
    if (wantsDrink) {
      const teas = D.TEAS.filter((t) => state.unlockedTeas[t.id]);
      const tops = D.DRINK_TOPPINGS.filter((t) => state.unlockedDrinkToppings[t.id]);
      const tea = teas[Math.floor(Math.random() * teas.length)];
      const topping = Math.random() < 0.75 ? tops[Math.floor(Math.random() * tops.length)] : null;
      const sugarObj =
        state.day >= 2
          ? D.DRINK_SUGARS[Math.floor(Math.random() * D.DRINK_SUGARS.length)]
          : D.DRINK_SUGARS[0];
      drink = {
        tea: tea.id,
        sugar: sugarObj.id,
        topping: topping ? topping.id : null,
        price: tea.price + (topping ? topping.price : 0),
      };
    }

    const cust = D.CUSTOMERS[Math.floor(Math.random() * D.CUSTOMERS.length)];
    const rushNow = isRushHour();
    const basePatience = 75 + (recipe.items.length + recipe.sauces.length) * 6 + (drink ? 25 : 0);
    const maxPatience = Math.round(basePatience * (1 + state.upgrades.seats * 0.15) * (rushNow ? 0.85 : 1));

    let quote = recipe.quotes[Math.floor(Math.random() * recipe.quotes.length)];
    // Add fun flavor line (compliments, hot trend gossip, role chatter)
    if (Math.random() < 0.62) {
      const rolePool = D.CUSTOMER_FLAVOR_LINES[cust.role] || [];
      const commonPool = D.CUSTOMER_FLAVOR_LINES.common || [];
      const pickPool = rolePool.length && Math.random() < 0.5 ? rolePool : commonPool;
      if (pickPool.length) {
        quote = `${pickPool[Math.floor(Math.random() * pickPool.length)]} ${quote}`;
      }
    }

    const order = {
      id: Date.now() + Math.random(),
      customer: cust,
      recipe,
      drink,
      quote,
      patience: maxPatience,
      maxPatience,
      served: false,
      left: false,
    };
    if (drink) {
      const teaObj = D.TEAS.find((t) => t.id === drink.tea);
      const topObj = drink.topping ? D.DRINK_TOPPINGS.find((t) => t.id === drink.topping) : null;
      const sgObj = D.DRINK_SUGARS.find((s) => s.id === drink.sugar) || D.DRINK_SUGARS[0];
      order.quote += ` Kèm ly ${teaObj.name} (${sgObj.label})${topObj ? " với " + topObj.name : ""} nha!`;
    }

    customersQueue.push(order);
    spawnedCount++;
    SFX.tap();

    if (activeOrderIdx < 0 || customersQueue[activeOrderIdx]?.served || customersQueue[activeOrderIdx]?.left) {
      activeOrderIdx = customersQueue.length - 1;
    }
    renderHeader();
    renderQueue();
    renderActiveOrderUI();
    renderHeader();
    updateGuide();
  }

  function gameTick() {
    if (isPaused || phase !== "service" || dayClosing) return;

    // Advance in-game clock (~2.5 minutes per second -> 14:30 to 18:30 nicely paced)
    dayMinutes = Math.min(19 * 60, dayMinutes + 0.65);
    const rushNow = isRushHour();
    if (rushNow && !rushToastShown) {
      rushToastShown = true;
      toast("🔔 16:00 rồi! Giờ tan học & tan làm — khách kéo đông nha!", "good");
    }

    if (spawnedCount < expectedCustomers) {
      nextSpawnTimer -= 0.25;
      if (nextSpawnTimer <= 0) {
        spawnCustomer();
        nextSpawnTimer = rushNow ? 5.5 : spawnedCount === 1 ? 8.5 : 10.5;
      }
    }

    customersQueue.forEach((o) => {
      if (o.served || o.left) return;
      o.patience = Math.max(0, o.patience - (rushNow ? 0.32 : 0.25));

      if (
        !dayEventTriggered &&
        state.day >= 2 &&
        o === getActiveOrder() &&
        !o.changedMind &&
        o.patience <= o.maxPatience * 0.5 &&
        o.patience > o.maxPatience * 0.35 &&
        (state.daysSinceEvent >= 2 || Math.random() < 0.18)
      ) {
        triggerChangeMindEvent(o);
      }

      if (o.patience <= 0) {
        o.left = true;
        state.ratingStreak = 0;
        state.reviews.unshift({
          id: "rev_" + Date.now() + Math.random(),
          name: o.customer.name,
          stars: 1,
          orderName: o.recipe.name,
          day: state.day,
          comment: pickReviewComment(1),
          reply: null,
        });
        toast(`${o.customer.name} chờ lâu quá nên bỏ đi rồi 😢`, "bad");
        SFX.bad();
      }
    });

    const activeOrd = getActiveOrder();
    const stInfo = getStaffInfo();
    if (
      stInfo &&
      activeOrd &&
      activeOrd.drink &&
      staffBrewDoneOrderId !== activeOrd.id &&
      !isDrinkReadyForOrder(activeOrd.drink)
    ) {
      if (staffBrewOrderId !== activeOrd.id) {
        staffBrewOrderId = activeOrd.id;
        staffBrewProgress = 0;
      }
      staffBrewProgress += 0.25;
      if (staffBrewProgress >= stInfo.brewSec) {
        staffBrewDoneOrderId = activeOrd.id;
        currentDrink.hasCup = true;
        currentDrink.hasIce = true;
        currentDrink.tea = activeOrd.drink.tea;
        if (stInfo.lv >= 2) {
          currentDrink.sugar = activeOrd.drink.sugar || "normal";
          currentDrink.topping = activeOrd.drink.topping;
        }
        if (stInfo.lv >= 3) {
          currentDrink.sealed = true;
        }
        SFX.add();
        toast(
          stInfo.lv >= 3
            ? `${stInfo.name} đã pha xong ${D.TEAS.find((t) => t.id === activeOrd.drink.tea).name}! ✨`
            : `${stInfo.name} đã rót trà xong! Kiểm tra & đậy nắp nha.`,
          "good"
        );
        renderDrinkStation();
      } else {
        renderStaffBar();
      }
    } else {
      renderStaffBar();
    }

    // Switch to next waiting customer if current one finished
    if (activeOrderIdx < 0 || customersQueue[activeOrderIdx]?.served || customersQueue[activeOrderIdx]?.left) {
      const next = customersQueue.findIndex((o) => !o.served && !o.left);
      activeOrderIdx = next;
    }

    renderHeader();
    renderQueue();
    renderActiveOrderUI();

    const finished = customersQueue.filter((o) => o.served || o.left).length;
    if (finished >= expectedCustomers && spawnedCount >= expectedCustomers) {
      endDay();
    }
  }

  function getActiveOrder() {
    if (activeOrderIdx < 0) return null;
    const o = customersQueue[activeOrderIdx];
    return o && !o.served && !o.left ? o : null;
  }

  function renderQueue() {
    const strip = $("queue-strip");
    strip.innerHTML = "";
    customersQueue.forEach((o, i) => {
      if (o.served || o.left) return;
      const pct = Math.max(0, (o.patience / o.maxPatience) * 100);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `queue-chip ${i === activeOrderIdx ? "active" : ""}`;
      chip.innerHTML = `
        <div class="queue-avatar-sm">${renderCustomerSVG(o.customer, pct < 30 ? "angry" : pct < 60 ? "wait" : "happy")}</div>
        <span class="queue-name-sm">${o.customer.name}</span>
        <div class="queue-bar"><div class="queue-bar-fill" style="width:${pct}%;background:${pct < 30 ? "#E4535F" : pct < 60 ? "#F5B83D" : "#67B46F"}"></div></div>
      `;
      chip.onclick = () => {
        activeOrderIdx = i;
        renderQueue();
        renderActiveOrderUI();
      };
      strip.appendChild(chip);
    });
  }

  function renderActiveOrderUI() {
    const order = getActiveOrder();
    const cta = $("btn-primary-action");
    const drinkBadge = $("drink-order-badge");

    if (!order) {
      $("dialogue-tag").textContent = "Đang chờ khách";
      $("dialogue-order-name").classList.add("hidden");
      $("order-hints").classList.add("hidden");
      $("patience-text").classList.add("hidden");
      $("patience-track").classList.add("hidden");
      $("dialogue-quote").textContent = "Khách sắp ghé quầy rồi, chuẩn bị tinh thần nha!";
      cta.textContent = "Đang chờ khách...";
      cta.disabled = true;
      drinkBadge.classList.add("hidden");
      return;
    }

    const pct = Math.max(0, (order.patience / order.maxPatience) * 100);
    const mood = pct < 30 ? "angry" : pct < 60 ? "wait" : "happy";
    $("active-portrait").innerHTML = renderCustomerSVG(order.customer, mood);

    const idx = customersQueue.indexOf(order) + 1;
    $("dialogue-tag").innerHTML = `${order.customer.name}<span class="role-tag">${order.customer.role || "Khách"}</span> · ${idx}/${expectedCustomers}`;
    $("patience-text").classList.remove("hidden");
    $("patience-text").textContent = `${Math.ceil(order.patience)}s`;
    $("patience-track").classList.remove("hidden");
    $("patience-fill").style.width = `${pct}%`;
    $("patience-fill").style.backgroundColor = pct < 30 ? "#E4535F" : pct < 60 ? "#F5B83D" : "#67B46F";

    const teaObj = order.drink ? D.TEAS.find((t) => t.id === order.drink.tea) : null;
    $("dialogue-order-name").classList.remove("hidden");
    $("dialogue-order-name").textContent = `${order.recipe.emoji} ${order.recipe.name}${teaObj ? ` + ${teaObj.name}` : ""}`;
    $("dialogue-quote").textContent = `"${order.quote}"`;

    // Hint chips for current order
    const hints = $("order-hints");
    hints.classList.remove("hidden");
    let html = "";
    order.recipe.items.forEach((id) => {
      const ing = D.INGREDIENTS.find((x) => x.id === id);
      const done = currentBowl.items.includes(id);
      html += `<span class="hint-chip ${done ? "done" : ""}">${ingIconHTML(ing)} ${ing.name}</span>`;
    });
    order.recipe.sauces.forEach((id) => {
      const s = D.SAUCES.find((x) => x.id === id);
      const done = currentBowl.sauces.includes(id);
      html += `<span class="hint-chip ${done ? "done" : ""}">${s.emoji} ${s.short}</span>`;
    });
    html += `<span class="hint-chip ${currentBowl.mixed ? "done" : ""}">🥢 Trộn</span>`;
    if (order.drink) {
      const dDone = isDrinkReadyForOrder(order.drink);
      const sgObj = D.DRINK_SUGARS.find((s) => s.id === (order.drink.sugar || "normal"));
      html += `<span class="hint-chip ${dDone ? "done" : ""}">🥤 ${teaObj.name} (${sgObj.label})</span>`;
      drinkBadge.classList.toggle("hidden", dDone);
    } else {
      drinkBadge.classList.add("hidden");
    }
    hints.innerHTML = html;

    cta.disabled = false;
    cta.textContent = order.drink ? "Giao đơn 🥣🥤" : "Giao bịch 🥣";
  }

  function serveOrder() {
    const order = getActiveOrder();
    if (!order) return;

    if (!currentBowl.items.includes("banhtrang")) {
      toast("Bạn chưa bỏ bánh tráng vào thau kìa!", "bad");
      SFX.bad();
      return;
    }
    if (!currentBowl.mixed) {
      toast("Nhớ bấm nút 🥢 Trộn đều trước khi giao nha!", "bad");
      SFX.bad();
      return;
    }

    // Score accuracy
    const reqItems = order.recipe.items;
    const reqSauces = order.recipe.sauces;
    let mistakes = 0;
    reqItems.forEach((id) => { if (!currentBowl.items.includes(id)) mistakes++; });
    currentBowl.items.forEach((id) => { if (!reqItems.includes(id)) mistakes++; });
    reqSauces.forEach((id) => { if (!currentBowl.sauces.includes(id)) mistakes++; });
    currentBowl.sauces.forEach((id) => { if (!reqSauces.includes(id)) mistakes++; });

    let drinkOk = true;
    if (order.drink) {
      drinkOk = isDrinkReadyForOrder(order.drink);
      if (!drinkOk) mistakes += 2;
    }

    const patPct = order.patience / order.maxPatience;
    const fanBonus = state.upgrades.fan * 0.05;
    let stars = 5;
    if (mistakes > 0) stars -= Math.min(3, mistakes);
    if (patPct + fanBonus < 0.25) stars = Math.min(stars, 3);
    else if (patPct + fanBonus < 0.5) stars = Math.min(stars, 4);
    stars = Math.max(1, Math.min(5, stars));

    const totalPrice = order.recipe.price + (order.drink ? order.drink.price : 0) + (order.bonusTip || 0);
    const earned = mistakes === 0 ? totalPrice : Math.max(5, totalPrice - mistakes * 3);
    const expGain = stars === 5 ? 10 : stars === 4 ? 8 : 5;

    const shouldFireEvent =
      !dayEventTriggered &&
      state.day >= 2 &&
      state.today.orders >= 1 &&
      (state.daysSinceEvent >= 2 ? true : Math.random() < 0.38);

    const finalizeServe = (finalMoney, finalStars, noteMsg) => {
      // ~1/10 (10%) chance customer gives a generous tip: 10k, 20k, 30k, or 50k
      let tip = 0;
      if (finalMoney > 0 && finalStars >= 4 && Math.random() < 0.1) {
        tip = D.TIP_AMOUNTS[Math.floor(Math.random() * D.TIP_AMOUNTS.length)];
        finalMoney += tip;
        state.today.tips = (state.today.tips || 0) + tip;
      }

      state.money += finalMoney;
      state.exp += expGain;
      state.totalOrders++;
      if (finalMoney > 0) state.today.sales += finalMoney - tip;
      state.today.orders++;
      state.today.starsSum += finalStars;
      state.today.starsCount++;

      if (finalStars >= 4) state.ratingStreak++;
      else state.ratingStreak = 0;

      state.reviews.unshift({
        id: "rev_" + Date.now() + Math.random(),
        name: order.customer.name,
        stars: finalStars,
        orderName: order.recipe.name,
        day: state.day,
        comment: pickReviewComment(finalStars),
        reply: null,
      });
      if (state.reviews.length > 30) state.reviews.pop();

      if (!state.dailyMission.claimed && order.recipe.id === state.dailyMission.targetRecipe) {
        state.dailyMission.progress = Math.min(state.dailyMission.goal, state.dailyMission.progress + 1);
      }

      order.served = true;
      currentBowl = { items: [], sauces: [], mixed: false };
      currentDrink = { hasCup: false, hasIce: false, tea: null, sugar: "normal", topping: null, sealed: false };
      staffBrewProgress = 0;
      staffBrewOrderId = null;
      staffBrewDoneOrderId = null;
      dayEventTriggered = dayEventTriggered;
      setStation("food");

      SFX.cash();
      if (tip > 0) {
        toast(`🎉 ${order.customer.name} BO THÊM +${tip}k! "Quán ngon quá trời!"`, "good");
      } else {
        toast(
          noteMsg || (mistakes === 0 ? `Cảm ơn nha! +${finalMoney}k · ${finalStars}★ (+${expGain} EXP) ✨` : `Tạm được! +${finalMoney}k · ${finalStars}★`),
          finalStars >= 4 ? "good" : ""
        );
      }

      saveState();
      renderHeader();
      renderIngredients();
      renderSauces();
      renderDrinkStation();
      renderBowl();
      renderQueue();
      renderActiveOrderUI();
      updateGuide();
    };

    if (shouldFireEvent) {
      const roll = Math.random();
      if (roll < 0.34) {
        triggerDineAndDashEvent(order, earned, stars, finalizeServe);
        return;
      } else if (roll < 0.67) {
        triggerHecklerEvent(() => finalizeServe(earned, stars));
        return;
      } else {
        triggerHaggleEvent(order, earned, stars, finalizeServe);
        return;
      }
    }

    finalizeServe(earned, stars);
  }

  /* ---------------- Random Shop Events ---------------- */
  function showEventModal({ badge = "⚡ SỰ KIỆN ĐẶC BIỆT", emoji, title, desc, buttons }) {
    isPaused = true;
    dayEventTriggered = true;
    state.daysSinceEvent = 0;
    $("event-popup-badge").textContent = badge;
    $("event-popup-emoji").textContent = emoji;
    $("event-popup-title").textContent = title;
    $("event-popup-desc").textContent = desc;
    const act = $("event-popup-actions");
    act.innerHTML = "";
    buttons.forEach((b) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = b.className || "btn-cta full-width";
      btn.textContent = b.label;
      btn.onclick = () => {
        closeModal("event-modal");
        isPaused = false;
        if (b.onClick) b.onClick();
      };
      act.appendChild(btn);
    });
    openModal("event-modal");
  }

  function triggerDineAndDashEvent(order, earned, stars, finalizeServe) {
    SFX.bad();
    showEventModal({
      badge: "🏃 BỊ QUỴT TIỀN",
      emoji: "😱",
      title: `${order.customer.name} ôm bịch chạy mất!`,
      desc: `Khách chưa trả ${earned}k đã chạy tuốt ra đầu hẻm! Bạn muốn xử lý sao?`,
      buttons: [
        {
          label: "🏃 Chạy theo đòi tiền (mất thời gian chờ của khách khác)",
          className: "btn-cta full-width",
          onClick: () => {
            customersQueue.forEach((o) => {
              if (!o.served && !o.left && o !== order) o.patience = Math.max(8, o.patience - 22);
            });
            if (Math.random() < 0.65) {
              finalizeServe(earned + 5, 4, `Đòi lại được ${earned + 5}k! 💪`);
            } else {
              finalizeServe(0, 2, "Chạy không kịp, mất tiền đơn này 😢");
            }
          },
        },
        {
          label: "😮‍💨 Thôi bỏ qua để giữ khách đang chờ",
          className: "btn-ghost full-width",
          onClick: () => finalizeServe(0, 3, "Bỏ qua giữ khách trong quán!"),
        },
      ],
    });
  }

  function triggerHecklerEvent(onDone) {
    SFX.bad();
    showEventModal({
      badge: "😤 BỊ CHÊ TRƯỚC QUÁN",
      emoji: "🗣️",
      title: "Có người đứng nói xấu ngay trước quán!",
      desc: `"Bánh tráng chỗ này trộn mặn chát à, đừng có mua!" — Khách đang nhìn chằm chằm.`,
      buttons: [
        {
          label: "🚪 Đuổi thẳng tay khỏi quầy",
          className: "btn-cta full-width",
          onClick: () => {
            if (Math.random() < 0.3) {
              state.reviews.unshift({
                id: "rev_" + Date.now(),
                name: "Người qua đường",
                stars: 2,
                orderName: "Chưa mua",
                day: state.day,
                comment: "Chủ quán hơi nóng tính lúc nói chuyện trước quầy.",
                reply: null,
              });
              toast("Đã đuổi đi, nhưng hơi mất cảm tình một chút.", "bad");
            } else {
              toast("Mọi người ủng hộ bạn đuổi đi! Bán tiếp nào!", "good");
            }
            onDone();
          },
        },
        {
          label: "🎁 Mời ăn thử (-12k, biến anti thành fan +15 EXP)",
          className: "btn-ghost full-width",
          onClick: () => {
            state.money = Math.max(0, state.money - 12);
            state.exp += 15;
            customersQueue.forEach((o) => {
              if (!o.served && !o.left) o.patience = Math.min(o.maxPatience, o.patience + 15);
            });
            toast("Họ khen ngon rối rít! +15 EXP & khách vui hơn!", "good");
            onDone();
          },
        },
      ],
    });
  }

  function triggerHaggleEvent(order, earned, stars, finalizeServe) {
    const discount = Math.min(5, earned - 5);
    showEventModal({
      badge: "🤔 KHÁCH KHÓ TÍNH",
      emoji: "💸",
      title: `${order.customer.name} xin trả giá!`,
      desc: `"Bớt em ${discount}k đi chủ quán ơi, khách quen hay ăn mà!"`,
      buttons: [
        {
          label: `🥰 Đồng ý giảm -${discount}k (chắc chắn 5★)`,
          className: "btn-cta full-width",
          onClick: () => finalizeServe(earned - discount, 5, `Giảm giá vui vẻ! +${earned - discount}k · 5★`),
        },
        {
          label: "🙅 Giữ đúng giá (có thể bị cho 3★)",
          className: "btn-ghost full-width",
          onClick: () => {
            const s = Math.random() < 0.5 ? Math.min(stars, 3) : stars;
            finalizeServe(earned, s, `Giữ đúng giá! +${earned}k · ${s}★`);
          },
        },
      ],
    });
  }

  function triggerChangeMindEvent(order) {
    order.changedMind = true;
    const extras = D.INGREDIENTS.filter((i) => state.unlockedIngs[i.id] && !i.isBase && !order.recipe.items.includes(i.id));
    if (!extras.length) return;
    const addIng = extras[Math.floor(Math.random() * extras.length)];
    order.recipe = { ...order.recipe, items: [...order.recipe.items, addIng.id] };
    order.bonusTip = 8;
    order.patience = Math.min(order.maxPatience, order.patience + 20);
    showEventModal({
      badge: "🔄 KHÁCH ĐỔI Ý",
      emoji: "😅",
      title: `${order.customer.name} đổi ý giữa chừng!`,
      desc: `"Ơ chủ quán ơi, cho em thêm ${addIng.name} vào luôn nha! Em gửi thêm +8k tiền tip nè!"`,
      buttons: [
        {
          label: "👌 Ok luôn! (+20s chờ & +8k tip)",
          className: "btn-cta full-width",
          onClick: () => {
            renderActiveOrderUI();
            toast(`Đã thêm ${addIng.name} vào đơn (+8k tip)!`, "good");
          },
        },
      ],
    });
  }

  function endDay() {
    dayClosing = true;
    if (tickInterval) { clearInterval(tickInterval); tickInterval = null; }
    SFX.close();
    toast("Tiệm đóng cửa rồi! 🌙", "good");

    const overhead = getOverhead();
    const wage = getStaffWage();
    if (!dayEventTriggered && state.day >= 2) state.daysSinceEvent = (state.daysSinceEvent || 0) + 1;
    state.money = Math.max(0, state.money - overhead - wage);
    const net = state.today.sales + (state.today.tips || 0) - state.today.restockSpend - overhead - wage;
    const todayAvg = state.today.starsCount
      ? (state.today.starsSum / state.today.starsCount).toFixed(1)
      : "--";
    const totalAvg = getAvgRating() || "--";

    $("summary-top-title").textContent = `Ngày ${state.day} · Đã đóng cửa`;
    $("summary-money-top").textContent = fmtMoney(state.money);
    $("summary-heading").textContent = `Tổng kết ngày ${state.day}`;

    $("summary-lines").innerHTML = `
      <div class="receipt-line"><span>🥣 Đơn đã bán</span><strong>${state.today.orders}</strong></div>
      <div class="receipt-line"><span>💰 Tiền bán hàng</span><strong class="text-green">+${state.today.sales}k</strong></div>
      ${state.today.tips ? `<div class="receipt-line"><span>💝 Tiền bo khách tặng</span><strong class="text-green">+${state.today.tips}k</strong></div>` : ""}
      <div class="receipt-line"><span>📦 Tiền nhập nguyên liệu</span><strong class="text-red">-${state.today.restockSpend}k</strong></div>
      <div class="receipt-line"><span>💡 Điện nước &amp; vận hành</span><strong class="text-red">-${overhead}k</strong></div>
      ${wage > 0 ? `<div class="receipt-line"><span>🧑‍🍳 Lương nhân viên pha nước</span><strong class="text-red">-${wage}k</strong></div>` : ""}
      <div class="receipt-line"><span>⭐ Đánh giá hôm nay</span><strong>${todayAvg}/5 · ${state.today.starsCount} khách</strong></div>
      <div class="receipt-line"><span>⭐ Đánh giá tiệm</span><strong>${totalAvg}/5 · ${state.reviews.length} lượt</strong></div>
      <hr class="receipt-divider"/>
      <div class="receipt-line receipt-total">
        <span>✨ Lãi ròng hôm nay</span>
        <strong class="${net >= 0 ? "text-green" : "text-red"}">${net >= 0 ? "+" : ""}${net}k</strong>
      </div>
      <div class="receipt-line"><span>💵 Tiền đang có</span><strong>${fmtMoney(state.money)}</strong></div>
      <div class="receipt-line"><span>${banhTrangSVG()} Bánh tráng còn lại</span><strong>${state.stock.banhtrang || 0}</strong></div>
    `;

    renderSummaryReviews();
    saveState();
    setTimeout(() => showScreen("summary-screen"), 500);
  }

  function renderSummaryReviews() {
    const todayRevs = state.reviews.filter((r) => r.day === state.day);
    $("sr-count").textContent = `${todayRevs.length} lượt`;
    const list = $("sr-list");
    list.innerHTML = "";
    if (!todayRevs.length) {
      list.innerHTML = `<p class="review-comment" style="text-align:center;">Hôm nay chưa có đánh giá nào.</p>`;
      return;
    }
    todayRevs.forEach((r) => {
      list.appendChild(buildReviewCard(r, () => renderSummaryReviews()));
    });
  }

  function buildReviewCard(r, onUpdated) {
    const card = document.createElement("div");
    card.className = "review-card";
    const starsStr = "★".repeat(r.stars) + "☆".repeat(5 - r.stars);
    card.innerHTML = `
      <div class="review-top">
        <span>${r.name} · <small style="color:var(--text-soft)">${r.orderName}</small></span>
        <span class="review-stars">${starsStr}</span>
      </div>
      <p class="review-comment">"${r.comment || pickReviewComment(r.stars)}"</p>
      ${
        r.reply
          ? `<div class="review-reply-bubble">💬 Bạn: ${r.reply}</div>`
          : `<div class="review-actions"><button class="btn-mini btn-mix" type="button">Trả lời 💬</button></div>`
      }
    `;
    const btn = card.querySelector("button");
    if (btn) btn.onclick = () => openReplyModal(r, onUpdated);
    return card;
  }

  function openReplyModal(review, onUpdated) {
    replyingReviewId = review.id;
    const body = $("reply-modal-body");
    body.innerHTML = `
      <div class="review-card">
        <div class="review-top">
          <span>${review.name}</span>
          <span class="review-stars">${"★".repeat(review.stars)}${"☆".repeat(5 - review.stars)}</span>
        </div>
        <p class="review-comment">"${review.comment || pickReviewComment(review.stars)}"</p>
      </div>
      <div style="font-size:0.76rem;font-weight:800;color:var(--text-soft);">Chọn nhanh câu trả lời:</div>
    `;

    D.REPLY_OPTIONS.forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "reply-choice-btn";
      b.textContent = `${opt.label} (+${opt.exp} EXP${opt.upgradeStar && review.stars < 5 ? ", có thể tăng sao!" : ""})`;
      b.onclick = () => {
        if (opt.cost && state.money < opt.cost) {
          toast("Không đủ tiền gửi voucher!", "bad");
          return;
        }
        if (opt.cost) state.money -= opt.cost;
        review.reply = opt.label;
        state.exp += opt.exp;
        if (opt.upgradeStar && review.stars < 5) {
          review.stars = Math.min(5, review.stars + 1);
          toast("Khách vui quá, nâng đánh giá lên +1★! (+6 EXP)", "good");
        } else {
          toast(`Đã trả lời đánh giá! +${opt.exp} EXP`, "good");
        }
        SFX.cash();
        saveState();
        closeModal("reply-modal");
        renderHeader();
        if (onUpdated) onUpdated();
      };
      body.appendChild(b);
    });

    const row = document.createElement("div");
    row.className = "reply-input-row";
    row.innerHTML = `<input class="reply-input" id="custom-reply-input" placeholder="Hoặc tự viết lời nhắn..." maxlength="100"/><button class="btn-mini btn-mix" id="btn-send-custom-reply" type="button">Gửi</button>`;
    body.appendChild(row);
    row.querySelector("#btn-send-custom-reply").onclick = () => {
      const txt = row.querySelector("#custom-reply-input").value.trim();
      if (!txt) return;
      review.reply = txt;
      state.exp += 3;
      SFX.tap();
      toast("Đã gửi phản hồi! +3 EXP", "good");
      saveState();
      closeModal("reply-modal");
      renderHeader();
      if (onUpdated) onUpdated();
    };

    openModal("reply-modal");
  }

  function advanceNextDay() {
    SFX.tap();
    state.day++;
    state.today = freshToday();
    // Refresh daily mission
    const unlocked = getUnlockedRecipes();
    const pick = unlocked[Math.floor(Math.random() * unlocked.length)];
    state.dailyMission = {
      day: state.day,
      targetRecipe: pick.id,
      goal: Math.min(5, 2 + Math.floor(state.day / 2)),
      progress: 0,
      reward: 25 + state.day * 5,
      claimed: false,
    };
    saveState();
    goBriefing();
  }

  /* ---------------- Station Switch ---------------- */
  function setStation(which) {
    activeStation = which;
    $("station-track").classList.toggle("show-drink", which === "drink");
  }

  /* ---------------- Guided Day 1 Helper ---------------- */
  function updateGuide() {
    const banner = $("guide-banner");
    document.querySelectorAll(".guide-highlight").forEach((el) => el.classList.remove("guide-highlight"));

    if (state.day !== 1) {
      banner.classList.add("hidden");
      return;
    }

    if (phase === "prep") {
      banner.classList.remove("hidden");
      $("guide-text").textContent = "Nhấn 'Mở cửa ngày 1' ở dưới để đón khách đầu tiên nha!";
      $("btn-primary-action").classList.add("guide-highlight");
      return;
    }

    const order = getActiveOrder();
    if (!order || order.recipe.id !== "coban") {
      banner.classList.add("hidden");
      return;
    }

    banner.classList.remove("hidden");
    const nextItem = order.recipe.items.find((id) => !currentBowl.items.includes(id));
    if (nextItem) {
      const ing = D.INGREDIENTS.find((x) => x.id === nextItem);
      $("guide-text").textContent = `Bấm khay ${ing.name} để bỏ vào thau nha!`;
      const btn = document.querySelector(`[data-ing="${nextItem}"]`);
      if (btn) btn.classList.add("guide-highlight");
      return;
    }
    const nextSauce = order.recipe.sauces.find((id) => !currentBowl.sauces.includes(id));
    if (nextSauce) {
      const s = D.SAUCES.find((x) => x.id === nextSauce);
      $("guide-text").textContent = `Nhấn GIỮ chai ${s.name} đến khi thanh chạy đầy nha!`;
      const btn = document.querySelector(`[data-sauce="${nextSauce}"]`);
      if (btn) btn.classList.add("guide-highlight");
      return;
    }
    if (!currentBowl.mixed) {
      $("guide-text").textContent = "Bấm nút 🥢 Trộn đều để xóc thau nào!";
      $("btn-mix-bowl").classList.add("guide-highlight");
      return;
    }
    $("guide-text").textContent = "Tuyệt vời! Bấm Giao bịch 🥣 cho khách nhé!";
    $("btn-primary-action").classList.add("guide-highlight");
  }

  /* ---------------- Modals Content ---------------- */
  function renderRecipesModal() {
    const body = $("recipes-list");
    body.innerHTML = "";
    if (activeRecipeTab === "food") {
      D.RECIPES.forEach((r) => {
        const unlocked = r.unlockedByDefault || (r.requires || []).every((id) => state.unlockedIngs[id] || state.unlockedSauces[id]);
        const chips = [
          ...r.items.map((id) => D.INGREDIENTS.find((x) => x.id === id)?.name).filter(Boolean),
          ...r.sauces.map((id) => D.SAUCES.find((x) => x.id === id)?.short).filter(Boolean),
        ].map((n) => `<span class="mini-chip">${n}</span>`).join("");

        const card = document.createElement("div");
        card.className = `list-card ${unlocked ? "" : "locked-card"}`;
        card.innerHTML = `
          <div class="list-icon">${unlocked ? r.emoji : "🔒"}</div>
          <div class="list-main">
            <div class="list-title">${r.name} <span class="tag-pill">${r.price}k</span></div>
            <div class="list-chips">${chips}</div>
          </div>
        `;
        body.appendChild(card);
      });
    } else {
      const note = document.createElement("div");
      note.className = "briefing-tip";
      note.style.marginBottom = "4px";
      note.textContent = "Công thức: Cốc → Đá → Nhấn giữ bình trà → Topping (tối đa 1). Giá = Giá trà + Giá topping.";
      body.appendChild(note);

      D.TEAS.forEach((t) => {
        const unlocked = !!state.unlockedTeas[t.id];
        const card = document.createElement("div");
        card.className = `list-card ${unlocked ? "" : "locked-card"}`;
        card.innerHTML = `
          <div class="list-icon">${unlocked ? "🥤" : "🔒"}</div>
          <div class="list-main">
            <div class="list-title">${t.name} <span class="tag-pill">${t.price}k</span></div>
            <div class="list-desc">${unlocked ? "Đã mở bán" : `Mở khóa tại quầy Đồ uống (${t.unlockCost}k)`}</div>
          </div>
        `;
        body.appendChild(card);
      });
    }
  }

  function renderRatingsModal() {
    const avg = getAvgRating();
    const body = $("ratings-body");
    body.innerHTML = `
      <div class="list-card">
        <div class="list-icon">⭐</div>
        <div class="list-main">
          <div class="list-title">${avg ? `${avg} / 5.0` : "Chưa có đánh giá"} (${state.reviews.length} lượt)</div>
          <div class="list-desc">Chuỗi hài lòng hiện tại: 🔥 ${state.ratingStreak} liên tiếp</div>
        </div>
      </div>
    `;
    state.reviews.slice(0, 15).forEach((r) => {
      body.appendChild(buildReviewCard(r, () => renderRatingsModal()));
    });
  }

  function renderMissionsModal() {
    const m = state.dailyMission;
    const rec = D.RECIPES.find((r) => r.id === m.targetRecipe) || D.RECIPES[0];
    const done = m.progress >= m.goal;
    const body = $("missions-body");
    body.innerHTML = `
      <div class="list-card">
        <div class="list-icon">${rec.emoji}</div>
        <div class="list-main">
          <div class="list-title">📅 Bán ${m.goal} ${rec.name}</div>
          <div class="list-desc">Tiến độ: ${m.progress}/${m.goal} · Thưởng: +${m.reward}k</div>
        </div>
        ${
          m.claimed
            ? `<span class="tag-pill">Đã nhận</span>`
            : done
            ? `<button class="btn-mini btn-mix" id="btn-claim-mission" type="button">Nhận +${m.reward}k</button>`
            : `<span class="tag-pill">${m.progress}/${m.goal}</span>`
        }
      </div>
    `;
    const claimBtn = $("btn-claim-mission");
    if (claimBtn) {
      claimBtn.onclick = () => {
        state.money += m.reward;
        m.claimed = true;
        SFX.cash();
        toast(`Nhận thưởng nhiệm vụ +${m.reward}k!`, "good");
        saveState();
        renderHeader();
        renderMissionsModal();
      };
    }
  }

  function renderUpgradesModal() {
    const body = $("upgrades-body");
    body.innerHTML = "";
    if (activeUpgradeTab === "staff") {
      const info = document.createElement("div");
      info.className = "briefing-tip";
      info.style.marginBottom = "4px";
      info.textContent = "Khi lên ngày cao, khách gọi nước nhiều hơn & có mức đường riêng. Thuê nhân viên sẽ tự pha nước giúp bạn!";
      body.appendChild(info);

      D.STAFF_TIERS.forEach((st) => {
        const hired = state.staffLv >= st.lv;
        const canHire = state.staffLv === st.lv - 1;
        const card = document.createElement("div");
        card.className = `list-card ${!hired && !canHire ? "locked-card" : ""}`;
        card.innerHTML = `
          <div class="list-icon">${st.icon}</div>
          <div class="list-main">
            <div class="list-title">${st.name} <span class="tag-pill">Lv.${st.lv}</span></div>
            <div class="list-desc">${st.desc}<br/>Lương: <strong>${st.wage}k/ngày</strong> · Tốc độ: ${st.brewSec}s</div>
          </div>
          ${
            hired
              ? `<span class="tag-pill">Đã thuê</span>`
              : canHire
              ? `<button class="btn-mini btn-mix" type="button">Thuê ${st.cost}k</button>`
              : `<span class="tag-pill">Khóa</span>`
          }
        `;
        if (canHire) {
          card.querySelector("button").onclick = () => {
            if (state.money < st.cost) {
              toast("Chưa đủ tiền thuê nhân viên!", "bad");
              SFX.bad();
              return;
            }
            state.money -= st.cost;
            state.staffLv = st.lv;
            SFX.cash();
            toast(`Đã thuê ${st.name}! Quầy nước nhàn hơn hẳn!`, "good");
            saveState();
            renderHeader();
            renderStaffBar();
            renderUpgradesModal();
          };
        }
        body.appendChild(card);
      });
      return;
    }

    D.UPGRADES.forEach((u) => {
      const lv = state.upgrades[u.id] || 0;
      const isMax = lv >= u.maxLv;
      const cost = isMax ? 0 : u.costs[lv];
      const card = document.createElement("div");
      card.className = "list-card";
      card.innerHTML = `
        <div class="list-icon">${u.icon}</div>
        <div class="list-main">
          <div class="list-title">${u.name} <span class="tag-pill">Lv.${lv}/${u.maxLv}</span></div>
          <div class="list-desc">${u.desc}</div>
        </div>
        ${
          isMax
            ? `<span class="tag-pill">Tối đa</span>`
            : `<button class="btn-mini btn-mix" type="button">${cost}k</button>`
        }
      `;
      if (!isMax) {
        card.querySelector("button").onclick = () => {
          if (state.money < cost) {
            toast("Chưa đủ tiền nâng cấp!", "bad");
            SFX.bad();
            return;
          }
          state.money -= cost;
          state.upgrades[u.id] = lv + 1;
          SFX.cash();
          toast(`Đã nâng cấp ${u.name} lên Lv.${lv + 1}!`, "good");
          saveState();
          renderHeader();
          renderUpgradesModal();
        };
      }
      body.appendChild(card);
    });
  }

  function renderDecorModal() {
    const body = $("decor-body");
    body.innerHTML = "";
    D.DECOR_ITEMS.forEach((d) => {
      const owned = state.ownedDecor.includes(d.id);
      const equipped = state.equippedDecor[d.slot] === d.id;
      const iconHTML = d.slot === "bowl" ? decorBowlSVG(d.rim, d.inner) : d.icon;
      const card = document.createElement("div");
      card.className = "list-card";
      card.innerHTML = `
        <div class="list-icon" style="display:flex;align-items:center;">${iconHTML}</div>
        <div class="list-main">
          <div class="list-title">${d.name}</div>
          <div class="list-desc">${d.slot === "scenery" ? "Khung cảnh quầy" : "Kiểu thau trộn"}</div>
        </div>
        <button class="btn-mini ${equipped ? "" : "btn-mix"}" type="button">
          ${equipped ? "Đang dùng" : owned ? "Chọn" : `${d.cost}k`}
        </button>
      `;
      card.querySelector("button").onclick = () => {
        if (equipped) return;
        if (!owned) {
          if (state.money < d.cost) {
            toast("Chưa đủ tiền mua trang trí!", "bad");
            SFX.bad();
            return;
          }
          state.money -= d.cost;
          state.ownedDecor.push(d.id);
          SFX.cash();
          toast(`Đã mua ${d.name}!`, "good");
        } else {
          SFX.tap();
        }
        state.equippedDecor[d.slot] = d.id;
        applyDecor();
        saveState();
        renderHeader();
        renderDecorModal();
      };
      body.appendChild(card);
    });
  }

  function renderManageModal() {
    const body = $("manage-body");
    if (activeManageTab === "finance") {
      const oh = getOverhead();
      const net = state.today.sales - state.today.restockSpend - oh;
      body.innerHTML = `
        <div class="card" style="box-shadow:none;">
          <div class="receipt-lines" style="margin:0;">
            <div class="receipt-line"><span>💰 Doanh thu hôm nay</span><strong class="text-green">+${state.today.sales}k</strong></div>
            <div class="receipt-line"><span>🥣 Đơn hoàn thành</span><strong>${state.today.orders}</strong></div>
            <div class="receipt-line"><span>📦 Nhập nguyên liệu</span><strong class="text-red">-${state.today.restockSpend}k</strong></div>
            <div class="receipt-line"><span>💡 Điện nước &amp; vận hành</span><strong class="text-red">-${oh}k</strong></div>
            <hr class="receipt-divider"/>
            <div class="receipt-line receipt-total"><span>Lợi nhuận hiện tại</span><strong class="${net >= 0 ? "text-green" : "text-red"}">${net >= 0 ? "+" : ""}${net}k</strong></div>
          </div>
        </div>
      `;
      return;
    }

    // Achievements
    body.innerHTML = "";
    const unlockCount =
      Object.values(state.unlockedIngs).filter(Boolean).length - 7 +
      Object.values(state.unlockedSauces).filter(Boolean).length - 3 +
      Object.values(state.unlockedTeas).filter(Boolean).length - 1;

    D.ACHIEVEMENTS.forEach((a) => {
      const claimed = state.achievementsClaimed.includes(a.id);
      let ok = false;
      if (a.id === "first_sale") ok = state.totalOrders >= 1;
      if (a.id === "orders_10") ok = state.totalOrders >= 10;
      if (a.id === "streak_5") ok = state.ratingStreak >= 5;
      if (a.id === "rich_300") ok = state.money >= 300;
      if (a.id === "unlock_3") ok = unlockCount >= 3;
      if (a.id === "day_5") ok = state.day >= 5;

      const card = document.createElement("div");
      card.className = "list-card";
      card.innerHTML = `
        <div class="list-icon">${a.icon}</div>
        <div class="list-main">
          <div class="list-title">${a.name}</div>
          <div class="list-desc">${a.desc} · Thưởng +${a.reward}k</div>
        </div>
        ${
          claimed
            ? `<span class="tag-pill">Đã nhận</span>`
            : ok
            ? `<button class="btn-mini btn-mix" type="button">Nhận +${a.reward}k</button>`
            : `<span class="tag-pill">Chưa đạt</span>`
        }
      `;
      if (ok && !claimed) {
        card.querySelector("button").onclick = () => {
          state.money += a.reward;
          state.achievementsClaimed.push(a.id);
          SFX.cash();
          toast(`Thành tựu mới! +${a.reward}k 🎉`, "good");
          saveState();
          renderHeader();
          renderManageModal();
        };
      }
      body.appendChild(card);
    });
  }

  function renderLevelModal() {
    const lv = getLevelInfo(state.exp);
    $("level-body").innerHTML = `
      <div class="card" style="text-align:center;box-shadow:none;">
        <div style="font-size:2.4rem;">🏅</div>
        <h4 style="margin:4px 0;font-family:var(--font-display);font-size:1.4rem;">LV.${lv.lv} — ${lv.title}</h4>
        <p style="margin:0 0 10px;font-weight:700;color:var(--text-soft);">${lv.cur} / ${lv.need} EXP (Tổng: ${state.exp} EXP)</p>
        <div class="progress-track"><div class="progress-fill pink-fill" style="width:${lv.pct}%"></div></div>
        <p style="margin:12px 0 0;font-size:0.82rem;font-weight:700;color:var(--text-soft);">
          5★ = +10 EXP · 4★ = +8 EXP · 1–3★ = +5 EXP
        </p>
      </div>
    `;
  }

  /* ---------------- Tutorial ---------------- */
  function openTutorial() {
    tutIndex = 0;
    renderTutorialSlide();
    openModal("tutorial-modal");
  }

  function renderTutorialSlide() {
    const s = D.TUTORIAL_SLIDES[tutIndex];
    $("tut-step-title").textContent = `Hướng dẫn (${tutIndex + 1}/${D.TUTORIAL_SLIDES.length})`;
    $("tut-emoji").textContent = s.emoji;
    $("tut-heading").textContent = s.title;
    $("tut-desc").textContent = s.desc;
    $("tut-dots").innerHTML = D.TUTORIAL_SLIDES.map(
      (_, i) => `<span class="tut-dot ${i === tutIndex ? "active" : ""}"></span>`
    ).join("");
    $("btn-tut-prev").disabled = tutIndex === 0;
    $("btn-tut-next").textContent = tutIndex === D.TUTORIAL_SLIDES.length - 1 ? "Bắt đầu chơi!" : "Tiếp →";
  }

  /* ---------------- Event Wiring ---------------- */
  function wireEvents() {
    $("btn-enter-shop").onclick = () => {
      SFX.tap();
      BGM.start();
      renderLobby();
      showScreen("lobby-screen");
    };

    $("btn-start-day-flow").onclick = () => {
      if (!state.sawTutorial) {
        state.sawTutorial = true;
        saveState();
        openTutorial();
      } else {
        goBriefing();
      }
    };

    $("btn-briefing-back").onclick = () => { renderLobby(); showScreen("lobby-screen"); };
    $("btn-go-prep").onclick = enterPrep;

    $("btn-primary-action").onclick = () => {
      if (phase === "prep") startService();
      else serveOrder();
    };

    $("btn-mix-bowl").onclick = () => {
      if (!currentBowl.items.length) return;
      const bowl = $("mixing-bowl");
      bowl.classList.remove("shaking");
      void bowl.offsetWidth;
      bowl.classList.add("shaking");
      currentBowl.mixed = true;
      SFX.mix();
      toast("Xóc thau trộn đều thơm nức! ✨", "good");
      setTimeout(() => {
        renderBowl();
        renderActiveOrderUI();
        updateGuide();
      }, 260);
    };

    $("btn-clear-bowl").onclick = () => {
      if (!currentBowl.items.length && !currentBowl.sauces.length) return;
      currentBowl = { items: [], sauces: [], mixed: false };
      SFX.tap();
      renderBowl();
      renderIngredients();
      renderSauces();
      renderActiveOrderUI();
      updateGuide();
    };

    $("btn-to-drink").onclick = () => { SFX.tap(); setStation("drink"); };
    $("btn-to-food").onclick = () => { SFX.tap(); setStation("food"); };

    $("btn-add-cup").onclick = () => {
      currentDrink.hasCup = true;
      SFX.add();
      renderCupStage();
      renderActiveOrderUI();
    };
    $("btn-add-ice").onclick = () => {
      if (!currentDrink.hasCup) {
        toast("Lấy Cốc trước nha!", "bad");
        SFX.bad();
        return;
      }
      currentDrink.hasIce = true;
      SFX.add();
      renderCupStage();
      renderActiveOrderUI();
    };
    $("btn-clear-drink").onclick = () => {
      currentDrink = { hasCup: false, hasIce: false, tea: null, sugar: "normal", topping: null, sealed: false };
      SFX.tap();
      renderCupStage();
      renderSugarGroup();
      renderDrinkStation();
      renderActiveOrderUI();
    };

    $("btn-seal-drink").onclick = () => {
      if (!currentDrink.tea) return;
      currentDrink.sealed = true;
      SFX.mix();
      toast("Đã lắc đều & đậy nắp! 🧋", "good");
      renderCupStage();
      renderActiveOrderUI();
    };

    document.querySelectorAll("[data-upgrade-tab]").forEach((t) => {
      t.onclick = () => {
        activeUpgradeTab = t.dataset.upgradeTab;
        document.querySelectorAll("[data-upgrade-tab]").forEach((x) => x.classList.toggle("active", x === t));
        renderUpgradesModal();
      };
    });

    // Modals close buttons
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.onclick = () => closeModal(btn.dataset.close);
    });
    document.querySelectorAll(".modal-overlay").forEach((ov) => {
      ov.addEventListener("click", (e) => {
        if (e.target === ov && ov.id !== "pause-modal") ov.classList.add("hidden");
      });
    });

    // Bottom dock modals
    document.querySelectorAll(".dock-tab").forEach((tab) => {
      tab.onclick = () => {
        SFX.tap();
        const m = tab.dataset.modal;
        if (m === "missions-modal") renderMissionsModal();
        if (m === "upgrades-modal") renderUpgradesModal();
        if (m === "decor-modal") renderDecorModal();
        if (m === "manage-modal") renderManageModal();
        openModal(m);
      };
    });

    $("btn-open-recipes").onclick = () => { SFX.tap(); renderRecipesModal(); openModal("recipes-modal"); };
    $("btn-open-ratings").onclick = () => { SFX.tap(); renderRatingsModal(); openModal("ratings-modal"); };
    $("btn-open-level").onclick = () => { SFX.tap(); renderLevelModal(); openModal("level-modal"); };
    $("btn-open-settings").onclick = () => { SFX.tap(); updateSoundToggleUI(); openModal("settings-modal"); };
    $("btn-open-changelog").onclick = () => { SFX.tap(); openModal("changelog-modal"); };
    $("btn-open-tutorial-lobby").onclick = openTutorial;
    $("btn-open-tutorial-settings").onclick = () => { closeModal("settings-modal"); openTutorial(); };

    // Tabs inside Recipes & Manage modals
    document.querySelectorAll("[data-recipe-tab]").forEach((t) => {
      t.onclick = () => {
        activeRecipeTab = t.dataset.recipeTab;
        document.querySelectorAll("[data-recipe-tab]").forEach((x) => x.classList.toggle("active", x === t));
        renderRecipesModal();
      };
    });
    document.querySelectorAll("[data-manage-tab]").forEach((t) => {
      t.onclick = () => {
        activeManageTab = t.dataset.manageTab;
        document.querySelectorAll("[data-manage-tab]").forEach((x) => x.classList.toggle("active", x === t));
        renderManageModal();
      };
    });

    // Tutorial nav
    $("btn-tut-prev").onclick = () => {
      if (tutIndex > 0) { tutIndex--; renderTutorialSlide(); }
    };
    $("btn-tut-next").onclick = () => {
      if (tutIndex < D.TUTORIAL_SLIDES.length - 1) {
        tutIndex++;
        renderTutorialSlide();
      } else {
        closeModal("tutorial-modal");
        goBriefing();
      }
    };

    // Pause
    $("btn-pause").onclick = () => { isPaused = true; openModal("pause-modal"); };
    $("btn-resume-game").onclick = () => { isPaused = false; closeModal("pause-modal"); };
    $("btn-pause-to-lobby").onclick = () => {
      if (tickInterval) { clearInterval(tickInterval); tickInterval = null; }
      isPaused = false;
      closeModal("pause-modal");
      saveState();
      renderLobby();
      showScreen("lobby-screen");
    };

    // Summary
    $("btn-next-day").onclick = advanceNextDay;
    $("btn-summary-lobby").onclick = () => { renderLobby(); showScreen("lobby-screen"); };

    // Sound & BGM toggles
    $("btn-toggle-bgm").onclick = () => {
      state.bgmOn = !state.bgmOn;
      saveState();
      updateSoundToggleUI();
      if (state.bgmOn) BGM.start();
      else BGM.stop();
    };
    $("btn-toggle-sound").onclick = () => {
      state.soundOn = !state.soundOn;
      saveState();
      updateSoundToggleUI();
      if (state.soundOn) SFX.tap();
    };

    // Reset game
    $("btn-reset-game").onclick = () => {
      cutePopup({
        emoji: "🗑",
        title: "Chơi lại từ đầu?",
        desc: "Toàn bộ tiền, level và nguyên liệu sẽ đặt lại về Ngày 1.",
        buttons: [
          { label: "Hủy", className: "btn-ghost" },
          {
            label: "Xóa & Chơi lại",
            className: "btn-cta",
            onClick: () => {
              state = createDefaultState();
              saveState();
              renderLobby();
              toast("Đã làm mới tiệm bánh tráng!", "good");
            },
          },
        ],
      });
    };
  }

  function updateSoundToggleUI() {
    const b = $("btn-toggle-sound");
    b.textContent = state.soundOn ? "BẬT" : "TẮT";
    b.classList.toggle("off", !state.soundOn);

    const m = $("btn-toggle-bgm");
    if (m) {
      m.textContent = state.bgmOn ? "BẬT" : "TẮT";
      m.classList.toggle("off", !state.bgmOn);
    }
  }

  async function checkIpAndResetIfChanged() {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch("https://api.ipify.org?format=json", { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return;
      const data = await res.json();
      const ip = data && data.ip ? String(data.ip).trim() : "";
      if (!ip) return;

      if (state.lastIp && state.lastIp !== ip) {
        state = createDefaultState();
        state.lastIp = ip;
        saveState();
        renderLobby();
        applyDecor();
        toast("Phát hiện mạng IP mới — bắt đầu tiệm mới từ Ngày 1 nha! 🥣", "good");
      } else if (!state.lastIp) {
        state.lastIp = ip;
        saveState();
      }
    } catch (_) {
      // Offline or blocked IP lookup — keep existing save safely
    }
  }

  /* ---------------- Boot ---------------- */
  function init() {
    $("splash-art").innerHTML = renderHeroBowlSVG();
    $("lobby-art").innerHTML = renderHeroBowlSVG();
    updateClock();
    setInterval(updateClock, 1000);
    wireEvents();
    renderLobby();
    applyDecor();
    checkIpAndResetIfChanged();
    // Auto-start cozy BGM on first interaction anywhere on the page
    const unlockAudio = () => {
      if (state.bgmOn) BGM.start();
      window.removeEventListener("pointerdown", unlockAudio);
    };
    window.addEventListener("pointerdown", unlockAudio, { once: true });
  }

  init();
})();
