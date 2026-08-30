/* ============================================================
   app.js — Controller Utama (4 Jalur, 15 Soal)
   ============================================================ */

(() => {
  "use strict";

  const STICKERS = [
    { id: "apel", emoji: "🍎", name: "Apel" },
    { id: "jeruk", emoji: "🍊", name: "Jeruk" },
    { id: "pisang", emoji: "🍌", name: "Pisang" },
    { id: "anggur", emoji: "🍇", name: "Anggur" },
    { id: "semangka", emoji: "🍉", name: "Semangka" },
    { id: "stroberi", emoji: "🍓", name: "Stroberi" },
    { id: "nanas", emoji: "🍍", name: "Nanas" },
    { id: "mangga", emoji: "🥭", name: "Mangga" },
    { id: "kelapa", emoji: "🥥", name: "Kelapa" },
    { id: "ceri", emoji: "🍒", name: "Ceri" },
    { id: "gajah", emoji: "🐘", name: "Gajah" },
    { id: "singa", emoji: "🦁", name: "Singa" },
    { id: "kucing", emoji: "🐱", name: "Kucing" },
    { id: "anjing", emoji: "🐶", name: "Anjing" },
    { id: "kelinci", emoji: "🐰", name: "Kelinci" },
    { id: "panda", emoji: "🐼", name: "Panda" },
    { id: "kupu", emoji: "🦋", name: "Kupu-kupu" },
    { id: "burung", emoji: "🐦", name: "Burung" },
    { id: "ikan", emoji: "🐠", name: "Ikan" },
    { id: "kura", emoji: "🐢", name: "Kura-kura" }
  ];

  function stickerForLevel(kelas, mapel, mode, level) {
    const key = `${kelas}_${mapel}_${mode}_${level}`;
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    return STICKERS[h % STICKERS.length];
  }

  const state = {
    kelas: null,
    mapel: null,
    mode: null,
    level: null,
    questions: null,
    engine: null,
    screenStack: ["screen-splash"],
    albumReturnScreen: "screen-main-menu"
  };

  const $ = (sel) => document.querySelector(sel);
  const $all = (sel) => Array.from(document.querySelectorAll(sel));

  function showScreen(id, { push = true } = {}) {
    $all(".screen").forEach((el) => el.classList.remove("active"));
    const target = document.getElementById(id);
    if (target) target.classList.add("active");

    if (push) {
      state.screenStack.push(id);
    }
    document.body.classList.toggle("can-go-back", state.screenStack.length > 1);

    const titles = {
      "screen-splash": "🏁 Balap Ceria",
      "screen-main-menu": "🏁 Balap Ceria",
      "screen-mapel-menu": "📚 Pilih Mapel",
      "screen-mode-level": "🏁 Mode & Level",
      "screen-game": "🚗 Balapan!",
      "screen-album": "🖼️ Album Stiker"
    };
    $("#topbar-title").textContent = titles[id] || "🏁 Balap Ceria";

    // Banner Ad: tampil di menu, sembunyikan saat gameplay
    if (id === "screen-game") {
      AdMobManager.hideBanner();
    } else {
      AdMobManager.showBanner();
    }
  }

  function goBack() {
    if (state.screenStack.length <= 1) return;
    const current = state.screenStack[state.screenStack.length - 1];
    if (current === "screen-game" && state.engine) {
      state.engine.destroy();
      state.engine = null;
    }
    state.screenStack.pop();
    const prev = state.screenStack[state.screenStack.length - 1];
    showScreen(prev, { push: false });
  }

  function renderKelasGrid() {
    const grid = $("#grid-kelas");
    grid.innerHTML = "";
    CONFIG.KELAS_LIST.forEach((k) => {
      const btn = document.createElement("button");
      btn.className = "choice-card";
      btn.innerHTML = `<div class="icon">${k.icon}</div><div class="label">${k.label}</div>`;
      btn.addEventListener("click", () => {
        SoundManager.resumeIfNeeded();
        SoundManager.sfxClick();
        state.kelas = k.id;
        renderMapelGrid();
        showScreen("screen-mapel-menu");
      });
      grid.appendChild(btn);
    });
  }

  function renderMapelGrid() {
    const grid = $("#grid-mapel");
    grid.innerHTML = "";
    CONFIG.MAPEL_LIST.forEach((m) => {
      const card = document.createElement("button");
      card.className = "mapel-card";
      card.style.setProperty("--c", m.color);
      card.style.setProperty("--cd", m.colorDark);
      card.innerHTML = `
        <div class="icon-circle" style="background:${m.color}">${m.icon}</div>
        <div class="label">${m.label}</div>
        <div class="deskripsi">${m.deskripsi}</div>
      `;
      card.addEventListener("click", () => {
        SoundManager.sfxClick();
        state.mapel = m.id;
        state.mode = state.mode || "santai";
        renderModeLevelScreen();
        showScreen("screen-mode-level");
      });
      grid.appendChild(card);
    });
  }

  function renderModeLevelScreen() {
    const mapelInfo = CONFIG.MAPEL_LIST.find((m) => m.id === state.mapel);
    $("#mode-level-title").textContent = `${mapelInfo.icon} ${mapelInfo.label} — Pilih Mode & Level`;

    const modeWrap = $("#mode-toggle");
    modeWrap.innerHTML = "";
    CONFIG.MODE_LIST.forEach((mode) => {
      const btn = document.createElement("button");
      btn.className = "mode-btn" + (state.mode === mode.id ? " active" : "");
      btn.innerHTML = `<span class="icon">${mode.icon}</span><span>${mode.label}</span><small>${mode.deskripsi}</small>`;
      btn.addEventListener("click", () => {
        SoundManager.sfxClick();
        state.mode = mode.id;
        renderModeLevelScreen();
      });
      modeWrap.appendChild(btn);
    });

    const levelGrid = $("#grid-level");
    levelGrid.innerHTML = "";
    const unlocked = Storage.getUnlockedLevel(state.kelas, state.mapel, state.mode);
    state.level = state.level && state.level <= unlocked ? state.level : 1;

    for (let lvl = 1; lvl <= CONFIG.MAX_LEVEL; lvl++) {
      const isLocked = lvl > unlocked;
      const isCompleted = lvl < unlocked;
      const btn = document.createElement("button");
      btn.className = "level-btn" +
        (isLocked ? " locked" : "") +
        (isCompleted ? " completed" : "") +
        (state.level === lvl ? " selected" : "");
      btn.innerHTML = isLocked
        ? `<span>${lvl}</span><span class="lock-icon">🔒</span>`
        : `<span>${lvl}</span>`;
      btn.disabled = isLocked;
      btn.addEventListener("click", () => {
        SoundManager.sfxClick();
        state.level = lvl;
        renderModeLevelScreen();
      });
      levelGrid.appendChild(btn);
    }

    $("#btn-play-level").disabled = !state.level;
  }

  $("#btn-play-level").addEventListener("click", () => {
    if (!state.level) return;
    Storage.setLastSelection(state.kelas, state.mapel, state.mode);
    startGameplay();
  });

  function startGameplay() {
    state.questions = Questions.getRandom15Questions(state.kelas, state.mapel, state.level);
    showScreen("screen-game");

    requestAnimationFrame(() => {
      const canvas = $("#game-canvas");
      if (state.engine) state.engine.destroy();

      state.engine = new GameEngine(canvas, {
        kelas: state.kelas,
        mapel: state.mapel,
        mode: state.mode,
        level: state.level,
        questions: state.questions,
        callbacks: {
          onQuestionShown: (q) => {
            $("#question-text").textContent = q.text;
          },
          onHudUpdate: (hud) => {
            $("#hud-score").textContent = hud.score;
            $("#hud-lives").textContent = "❤️".repeat(hud.lives) + "🤍".repeat(CONFIG.MAX_LIVES - hud.lives);
            $("#hud-progress-fill").style.width = `${Math.min(100, hud.progress * 100)}%`;
          },
          onAnswered: () => {},
          onLifeLost: () => {},
          onObstacle: () => {},
          onGameOver: (info) => showGameOverModal(info),
          onFinish: (info) => showFinishModal(info)
        }
      });

      $("#hud-score").textContent = "0";
      $("#hud-lives").textContent = "❤️".repeat(CONFIG.MAX_LIVES);
      $("#hud-progress-fill").style.width = "0%";
      $("#question-text").textContent = "Bersiap-siap...";

      state.engine.start();
    });
  }

  // Kontrol 4 jalur
  document.querySelectorAll('.lane-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lane = parseInt(btn.dataset.lane, 10);
      if (state.engine) state.engine.setLane(lane);
    });
  });

  window.addEventListener("keydown", (e) => {
    if (!state.engine) return;
    if (["ArrowLeft", "a", "A"].includes(e.key)) state.engine.changeLane(-1);
    if (["ArrowRight", "d", "D"].includes(e.key)) state.engine.changeLane(1);
    if (e.key === "1") state.engine.setLane(0);
    if (e.key === "2") state.engine.setLane(1);
    if (e.key === "3") state.engine.setLane(2);
    if (e.key === "4") state.engine.setLane(3);
  });

  $("#btn-replay-audio").addEventListener("click", () => {
    if (state.engine && state.engine.currentQuestion) {
      SoundManager.replayLast(state.engine.currentQuestion.audioText);
    }
  });

  function showFinishModal(info) {
    Storage.completeLevel(state.kelas, state.mapel, state.mode, state.level, info.score);
    const sticker = stickerForLevel(state.kelas, state.mapel, state.mode, state.level);
    Storage.addSticker(sticker.id);
    updateAlbumBadge();

    $("#finish-score-text").textContent = `Jawaban benar: ${info.score} / ${info.total}`;
    $("#sticker-emoji").textContent = sticker.emoji;
    $("#sticker-name").textContent = sticker.name;

    const nextBtn = $("#btn-finish-next");
    nextBtn.disabled = state.level >= CONFIG.MAX_LEVEL;
    nextBtn.textContent = state.level >= CONFIG.MAX_LEVEL ? "Level Maksimal 🎉" : "Level Berikutnya ▶️";

    $("#modal-finish").classList.add("active");
  }

  $("#btn-finish-menu").addEventListener("click", () => {
    $("#modal-finish").classList.remove("active");
    cleanupEngine();
    renderModeLevelScreen();
    backToScreenWithoutPush("screen-mode-level");
  });

  $("#btn-finish-next").addEventListener("click", () => {
    $("#modal-finish").classList.remove("active");
    cleanupEngine();
    state.level = Math.min(CONFIG.MAX_LEVEL, state.level + 1);
    startGameplay();
  });

  function showGameOverModal(info) {
    $("#btn-gameover-continue").style.display = info.canContinue ? "inline-flex" : "none";
    $("#modal-gameover").classList.add("active");
  }

  $("#btn-gameover-restart").addEventListener("click", () => {
    $("#modal-gameover").classList.remove("active");
    cleanupEngine();
    startGameplay();
  });

  $("#btn-gameover-continue").addEventListener("click", () => {
    $("#btn-gameover-continue").disabled = true;
    $("#btn-gameover-continue").textContent = "Memuat iklan... ⏳";

    AdMobManager.showRewardedAd({
      onReward: () => {
        $("#modal-gameover").classList.remove("active");
        $("#btn-gameover-continue").disabled = false;
        $("#btn-gameover-continue").textContent = "+2 Nyawa & Lanjut 🎬";
        // Tambah nyawa +1 (total +3 karena continueGame sudah +2)
        state.engine.lives += 1;
        state.engine.continueGame();
      },
      onCancel: () => {
        $("#btn-gameover-continue").disabled = false;
        $("#btn-gameover-continue").textContent = "+2 Nyawa & Lanjut 🎬";
        // User menutup iklan tanpa selesai — tetap di game over
      },
      onError: (msg) => {
        $("#btn-gameover-continue").disabled = false;
        $("#btn-gameover-continue").textContent = "+2 Nyawa & Lanjut 🎬";
        console.warn("[AdMob] Error:", msg);
        // Fallback: langsung lanjut tanpa iklan jika error
        $("#modal-gameover").classList.remove("active");
        state.engine.continueGame();
      }
    });
  });

  function showBonusQuestion() {
    // Fitur soal bonus diganti dengan Rewarded Video Ad
    // Lihat handler btn-gameover-continue di atas
    console.log("[App] Soal bonus diganti dengan Rewarded Ad.");
  }

  function cleanupEngine() {
    if (state.engine) {
      state.engine.destroy();
      state.engine = null;
    }
  }

  function backToScreenWithoutPush(id) {
    $all(".screen").forEach((el) => el.classList.remove("active"));
    document.getElementById(id).classList.add("active");
    state.screenStack = state.screenStack.filter((s) => s !== "screen-game");
    if (state.screenStack[state.screenStack.length - 1] !== id) {
      state.screenStack.push(id);
    }
  }

  function updateAlbumBadge() {
    $("#album-badge").textContent = Storage.getStickerCount();
  }

  function renderAlbum() {
    const owned = Storage.getStickerAlbum();
    const grid = $("#grid-album");
    grid.innerHTML = "";
    STICKERS.forEach((s) => {
      const has = !!owned[s.id];
      const card = document.createElement("div");
      card.className = "sticker-card" + (has ? "" : " locked");
      card.innerHTML = has
        ? `<div>${s.emoji}</div><div class="sticker-label">${s.name}</div>`
        : `<div>❔</div><div class="sticker-label">???</div>`;
      grid.appendChild(card);
    });
  }

  $("#btn-album").addEventListener("click", () => {
    const current = state.screenStack[state.screenStack.length - 1];
    if (current !== "screen-album") state.albumReturnScreen = current;
    renderAlbum();
    showScreen("screen-album");
  });

  $("#btn-back").addEventListener("click", goBack);

  $("#btn-mute").addEventListener("click", () => {
    const muted = !SoundManager.isMuted();
    SoundManager.setMuted(muted);
    Storage.setMuted(muted);
    $("#btn-mute").textContent = muted ? "🔇" : "🔊";
  });

  $("#btn-start-splash").addEventListener("click", () => {
    SoundManager.resumeIfNeeded();
    showScreen("screen-main-menu");
  });

  function init() {
    const prefs = Storage.getPrefs();
    SoundManager.init(prefs.muted);
    $("#btn-mute").textContent = prefs.muted ? "🔇" : "🔊";

    if (prefs.lastKelas) state.kelas = prefs.lastKelas;
    if (prefs.lastMapel) state.mapel = prefs.lastMapel;
    if (prefs.lastMode) state.mode = prefs.lastMode;

    // Inisialisasi AdMob
    AdMobManager.init().then(() => {
      AdMobManager.showBanner();
    });

    renderKelasGrid();
    updateAlbumBadge();
    showScreen("screen-splash", { push: false });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
