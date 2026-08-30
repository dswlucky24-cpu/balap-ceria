/* ============================================================
   config.js — Pengaturan Global Game Balap Edukasi SD
   ============================================================ */

const CONFIG = {
  APP_NAME: "Balap Ceria — Game Edukasi SD",
  VERSION: "1.2.0",

  KELAS_LIST: [
    { id: "kelas1", label: "Kelas 1 SD", icon: "1️⃣" },
    { id: "kelas2", label: "Kelas 2 SD", icon: "2️⃣" }
  ],

  MAPEL_LIST: [
    {
      id: "matematika",
      label: "Matematika",
      icon: "🔢",
      color: "#4FC3F7",
      colorDark: "#0288D1",
      deskripsi: "Berhitung, penjumlahan & pengurangan"
    },
    {
      id: "bindo",
      label: "Bahasa Indonesia",
      icon: "📖",
      color: "#FFC93C",
      colorDark: "#E6A100",
      deskripsi: "Suku kata, kata benda & huruf"
    },
    {
      id: "pancasila",
      label: "Pancasila",
      icon: "🇮🇩",
      color: "#9D65C9",
      colorDark: "#6E3FA3",
      deskripsi: "Simbol & sikap terpuji"
    },
    {
      id: "seni",
      label: "Seni & Warna",
      icon: "🎨",
      color: "#FF8FB1",
      colorDark: "#E85C88",
      deskripsi: "Warna, bentuk & bunyi nada"
    },
    {
      id: "inggris",
      label: "Bahasa Inggris",
      icon: "🔤",
      color: "#6BCB77",
      colorDark: "#2F9E44",
      deskripsi: "Kosakata dasar Bahasa Inggris"
    }
  ],

  MODE_LIST: [
    {
      id: "santai",
      label: "Mode Santai",
      icon: "🌤️",
      deskripsi: "Jalan mulus, tanpa rintangan",
      obstacles: false
    },
    {
      id: "tantangan",
      label: "Mode Tantangan",
      icon: "⚡",
      deskripsi: "Ada jalan berlubang & es licin",
      obstacles: true
    }
  ],

  MAX_LEVEL: 10,
  QUESTIONS_PER_LEVEL: 15,
  QUESTION_BANK_SIZE: 45,

  MAX_LIVES: 3,
  CONTINUE_LIVES_BONUS: 2,
  MAX_CONTINUE_PER_SESSION: 2,

  BASE_SPEED: 120,
  SPEED_INCREASE_PER_LEVEL: 6,
  SPEED_INCREASE_TANTANGAN: 9,
  STREAK_SPEED_BONUS: 0.06,
  STREAK_LENGTH: 3,
  MAX_SPEED_MULTIPLIER: 2.2,

  BASE_SPAWN_DISTANCE: 620,
  SPAWN_DISTANCE_PER_LEVEL: 18,

  READING_SPEED_MULTIPLIER: 0.55,
  POST_ANSWER_BOOST_MULTIPLIER: 1.35,

  OBSTACLE_MIN_LEVEL: 4,
  POTHOLE_SLOW_DURATION: 2000,
  POTHOLE_SLOW_MULTIPLIER: 0.45,
  ICE_SLIP_DURATION: 1500,
  ICE_SLIP_CHANCE: 0.35,

  LANES: 4,

  BGM_NORMAL_VOLUME: 0.35,
  BGM_DUCK_VOLUME: 0.06,
  SFX_VOLUME: 0.5,
  TTS_LANG: "id-ID",
  TTS_RATE: 0.92,
  TTS_PITCH: 1.05,

  DEFAULT_PREFS: {
    muted: false,
    lastKelas: null,
    lastMapel: null,
    lastMode: null
  },

  STORAGE_KEYS: {
    PROGRESS: "balapEdukasi_progress_v1",
    STICKERS: "balapEdukasi_stickers_v1",
    PREFS: "balapEdukasi_prefs_v1"
  }
};

Object.freeze(CONFIG.KELAS_LIST);
Object.freeze(CONFIG.MAPEL_LIST);
Object.freeze(CONFIG.MODE_LIST);
