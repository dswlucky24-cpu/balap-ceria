/* ============================================================
   storage.js — Penyimpanan Lokal (LocalStorage)
   Menyimpan: progres level yang terbuka per Kelas/Mapel/Mode,
   album stiker hadiah, dan preferensi UI (mute, pilihan terakhir).
   ============================================================ */

const Storage = (() => {
  const KEYS = CONFIG.STORAGE_KEYS;

  function safeParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch (e) {
      console.warn("Storage: gagal membaca data, memakai default.", e);
      return fallback;
    }
  }

  function read(key, fallback) {
    try {
      return safeParse(localStorage.getItem(key), fallback);
    } catch (e) {
      // localStorage tidak tersedia (mode privat dsb) — pakai memori sementara
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn("Storage: gagal menyimpan data.", e);
    }
  }

  function progressKey(kelas, mapel, mode) {
    return `${kelas}__${mapel}__${mode}`;
  }

  // ---------- PROGRES LEVEL ----------
  function getAllProgress() {
    return read(KEYS.PROGRESS, {});
  }

  function getUnlockedLevel(kelas, mapel, mode) {
    const all = getAllProgress();
    const key = progressKey(kelas, mapel, mode);
    return all[key] ? all[key].unlockedLevel : 1; // Level 1 selalu terbuka
  }

  function getBestScore(kelas, mapel, mode, level) {
    const all = getAllProgress();
    const key = progressKey(kelas, mapel, mode);
    const entry = all[key];
    if (!entry || !entry.scores) return 0;
    return entry.scores[level] || 0;
  }

  function completeLevel(kelas, mapel, mode, level, scoreCorrect) {
    const all = getAllProgress();
    const key = progressKey(kelas, mapel, mode);
    if (!all[key]) {
      all[key] = { unlockedLevel: 1, scores: {} };
    }
    if (!all[key].scores) all[key].scores = {};

    // Buka level berikutnya (maksimal MAX_LEVEL)
    const nextLevel = Math.min(level + 1, CONFIG.MAX_LEVEL);
    all[key].unlockedLevel = Math.max(all[key].unlockedLevel, nextLevel);

    // Simpan skor terbaik
    const prevBest = all[key].scores[level] || 0;
    all[key].scores[level] = Math.max(prevBest, scoreCorrect);

    write(KEYS.PROGRESS, all);
  }

  function isLevelUnlocked(kelas, mapel, mode, level) {
    return level <= getUnlockedLevel(kelas, mapel, mode);
  }

  // ---------- ALBUM STIKER ----------
  function getStickerAlbum() {
    // { stickerId: { count, firstEarnedAt } }
    return read(KEYS.STICKERS, {});
  }

  function addSticker(stickerId) {
    const album = getStickerAlbum();
    if (!album[stickerId]) {
      album[stickerId] = { count: 1, firstEarnedAt: Date.now() };
    } else {
      album[stickerId].count += 1;
    }
    write(KEYS.STICKERS, album);
    return album[stickerId];
  }

  function getStickerCount() {
    const album = getStickerAlbum();
    return Object.keys(album).length;
  }

  // ---------- PREFERENSI ----------
  function getPrefs() {
    return { ...CONFIG.DEFAULT_PREFS, ...read(KEYS.PREFS, {}) };
  }

  function setPrefs(partial) {
    const current = getPrefs();
    const updated = { ...current, ...partial };
    write(KEYS.PREFS, updated);
    return updated;
  }

  function setLastSelection(kelas, mapel, mode) {
    setPrefs({ lastKelas: kelas, lastMapel: mapel, lastMode: mode });
  }

  function isMuted() {
    return !!getPrefs().muted;
  }

  function setMuted(muted) {
    setPrefs({ muted: !!muted });
  }

  return {
    getUnlockedLevel,
    getBestScore,
    completeLevel,
    isLevelUnlocked,
    getStickerAlbum,
    addSticker,
    getStickerCount,
    getPrefs,
    setPrefs,
    setLastSelection,
    isMuted,
    setMuted
  };
})();
