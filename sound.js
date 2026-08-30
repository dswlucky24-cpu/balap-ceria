/* ============================================================
   sound.js — Modul Audio
   - Text-to-Speech Bahasa Indonesia (Web Speech API) untuk
     membacakan soal + tombol putar ulang.
   - Background Music (BGM) ceria yang di-loop dengan Web Audio API.
   - Audio Ducking: volume BGM turun ke ~15% saat TTS berbicara,
     lalu kembali normal setelah selesai.
   - Sound Effects (SFX) sintetis: jawaban benar, salah, belok,
     menabrak rintangan, dan fanfare finish.
   ============================================================ */

const SoundManager = (() => {
  let audioCtx = null;
  let masterGain = null;
  let bgmGain = null;
  let sfxGain = null;
  let bgmTimer = null;
  let bgmStep = 0;
  let bgmPlaying = false;
  let muted = false;
  let duckDepth = 0; // 0 = normal, 1 = full duck

  // Pola melodi ceria (arpeggio sederhana) untuk BGM — nada dalam Hz
  const BGM_PATTERN = [
    523.25, 659.25, 783.99, 659.25, // C5 E5 G5 E5
    587.33, 739.99, 880.00, 739.99, // D5 F#5 A5 F#5
    523.25, 659.25, 783.99, 987.77, // C5 E5 G5 B5
    587.33, 739.99, 880.00, 659.25  // D5 F#5 A5 E5
  ];
  const BGM_STEP_MS = 260;

  function ensureContext() {
    if (audioCtx) return audioCtx;
    const AC = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 1;
    masterGain.connect(audioCtx.destination);

    bgmGain = audioCtx.createGain();
    bgmGain.gain.value = CONFIG.BGM_NORMAL_VOLUME;
    bgmGain.connect(masterGain);

    sfxGain = audioCtx.createGain();
    sfxGain.gain.value = CONFIG.SFX_VOLUME;
    sfxGain.connect(masterGain);

    return audioCtx;
  }

  function resumeIfNeeded() {
    ensureContext();
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  // ---------------- BGM (Web Audio, di-synthesis & di-loop) ----------------

  function playBgmNote(freq, time, duration) {
    const osc = audioCtx.createOscillator();
    const noteGain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;

    noteGain.gain.setValueAtTime(0, time);
    noteGain.gain.linearRampToValueAtTime(0.5, time + 0.03);
    noteGain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(noteGain);
    noteGain.connect(bgmGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  function startBgm() {
    if (bgmPlaying || muted) return;
    resumeIfNeeded();
    bgmPlaying = true;
    bgmStep = 0;

    const scheduleNext = () => {
      if (!bgmPlaying) return;
      const freq = BGM_PATTERN[bgmStep % BGM_PATTERN.length];
      playBgmNote(freq, audioCtx.currentTime, BGM_STEP_MS / 1000);
      bgmStep++;
      bgmTimer = setTimeout(scheduleNext, BGM_STEP_MS);
    };
    scheduleNext();
  }

  function stopBgm() {
    bgmPlaying = false;
    if (bgmTimer) {
      clearTimeout(bgmTimer);
      bgmTimer = null;
    }
  }

  // ---------------- Audio Ducking ----------------
  // Dipanggil saat TTS mulai/selesai berbicara. Volume BGM turun ke
  // sekitar 15% dari normal, lalu naik kembali secara halus.
  function duckBgm(shouldDuck) {
    if (!audioCtx) return;
    const target = shouldDuck ? CONFIG.BGM_DUCK_VOLUME : CONFIG.BGM_NORMAL_VOLUME;
    const now = audioCtx.currentTime;
    bgmGain.gain.cancelScheduledValues(now);
    bgmGain.gain.setValueAtTime(bgmGain.gain.value, now);
    bgmGain.gain.linearRampToValueAtTime(target, now + 0.35);
  }

  // ---------------- SFX sintetis (Web Audio API) ----------------

  function beep({ freq = 440, type = "sine", duration = 0.15, delay = 0, gainStart = 0.6, slideTo = null }) {
    resumeIfNeeded();
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) {
      osc.frequency.linearRampToValueAtTime(slideTo, t0 + duration);
    }
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gainStart, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  function sfxCorrect() {
    if (muted) return;
    // Denting bel gembira + koin (arpeggio naik)
    beep({ freq: 784, type: "sine", duration: 0.12, delay: 0 });
    beep({ freq: 988, type: "sine", duration: 0.12, delay: 0.1 });
    beep({ freq: 1319, type: "triangle", duration: 0.2, delay: 0.2 });
  }

  function sfxWrong() {
    if (muted) return;
    // Buzzer lembut, tidak kasar
    beep({ freq: 220, type: "sawtooth", duration: 0.22, delay: 0, gainStart: 0.35, slideTo: 160 });
  }

  function sfxTurn() {
    if (muted) return;
    beep({ freq: 500, type: "square", duration: 0.06, delay: 0, gainStart: 0.25, slideTo: 620 });
  }

  function sfxEngine() {
    if (muted) return;
    beep({ freq: 90, type: "sawtooth", duration: 0.12, delay: 0, gainStart: 0.15, slideTo: 140 });
  }

  function sfxObstaclePothole() {
    if (muted) return;
    beep({ freq: 140, type: "square", duration: 0.25, delay: 0, gainStart: 0.4, slideTo: 60 });
  }

  function sfxObstacleIce() {
    if (muted) return;
    beep({ freq: 900, type: "sine", duration: 0.3, delay: 0, gainStart: 0.2, slideTo: 1200 });
  }

  function sfxFinish() {
    if (muted) return;
    // Terompet kemenangan (triad naik)
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      beep({ freq: f, type: "triangle", duration: 0.35, delay: i * 0.14, gainStart: 0.5 });
    });
  }

  function sfxLifeLost() {
    if (muted) return;
    beep({ freq: 300, type: "triangle", duration: 0.3, delay: 0, gainStart: 0.35, slideTo: 120 });
  }

  function sfxClick() {
    if (muted) return;
    beep({ freq: 700, type: "sine", duration: 0.05, delay: 0, gainStart: 0.3 });
  }

  // ---------------- Text-to-Speech (Web Speech API) ----------------

  let currentUtterance = null;
  let idVoice = null;

  function pickIndonesianVoice() {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("id")) ||
      null
    );
  }

  if ("speechSynthesis" in window) {
    // Beberapa browser memuat daftar suara secara asinkron
    window.speechSynthesis.onvoiceschanged = () => {
      idVoice = pickIndonesianVoice();
    };
    idVoice = pickIndonesianVoice();
  }

  function speak(text, { onEnd } = {}) {
    if (!("speechSynthesis" in window)) {
      if (onEnd) onEnd();
      return;
    }
    if (muted) {
      if (onEnd) onEnd();
      return;
    }

    window.speechSynthesis.cancel(); // hentikan ucapan sebelumnya

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = CONFIG.TTS_LANG;
    utter.rate = CONFIG.TTS_RATE;
    utter.pitch = CONFIG.TTS_PITCH;
    if (idVoice) utter.voice = idVoice;

    utter.onstart = () => duckBgm(true);
    utter.onend = () => {
      duckBgm(false);
      if (onEnd) onEnd();
    };
    utter.onerror = () => {
      duckBgm(false);
      if (onEnd) onEnd();
    };

    currentUtterance = utter;
    window.speechSynthesis.speak(utter);
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    duckBgm(false);
  }

  function replayLast(text) {
    speak(text);
  }

  // ---------------- Mute ----------------
  function setMuted(value) {
    muted = !!value;
    if (muted) {
      stopBgm();
      stopSpeaking();
    } else {
      startBgm();
    }
  }

  function isMuted() {
    return muted;
  }

  function init(initialMuted) {
    muted = !!initialMuted;
  }

  return {
    init,
    startBgm,
    stopBgm,
    duckBgm,
    speak,
    stopSpeaking,
    replayLast,
    setMuted,
    isMuted,
    sfxCorrect,
    sfxWrong,
    sfxTurn,
    sfxEngine,
    sfxObstaclePothole,
    sfxObstacleIce,
    sfxFinish,
    sfxLifeLost,
    sfxClick,
    resumeIfNeeded
  };
})();
