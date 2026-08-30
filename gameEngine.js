/* ============================================================
   gameEngine.js — Mesin Permainan (HTML5 Canvas)
   4 Jalur, 4 Pilihan, Rintangan Static, Audio Stop
   ============================================================ */

function shuffleArray(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor((rng || Math.random)() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickColor(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx, text, maxWidth, baseSize) {
  let size = baseSize;
  ctx.font = `700 ${size}px 'Baloo 2', sans-serif`;
  while (ctx.measureText(text).width > maxWidth && size > 10) {
    size -= 1;
    ctx.font = `700 ${size}px 'Baloo 2', sans-serif`;
  }
}

class GameEngine {
  constructor(canvas, opts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.kelas = opts.kelas;
    this.mapel = opts.mapel;
    this.mode = opts.mode;
    this.level = opts.level;
    this.questions = opts.questions;
    this.cb = opts.callbacks || {};

    this.obstaclesEnabled = this.mode === "tantangan";

    this.running = false;
    this.paused = false;
    this.lives = CONFIG.MAX_LIVES;
    this.score = 0;
    this.streak = 0;
    this.questionIndex = -1;
    this.currentQuestion = null;
    this.gates = [];
    this.obstacles = [];
    this.particles = [];
    this.lane = 1;
    this.targetLaneX = 0;
    this.carX = 0;
    this.slowUntil = 0;
    this.slipUntil = 0;
    this.speedMultiplier = 1;
    this.awaitingAnswer = false;
    this.answeredCount = 0;
    this.continuesUsed = 0;
    this.gameOverFlag = false;
    this.finished = false;

    this._lastTs = 0;
    this._rafId = null;
    this._roadOffset = 0;
    this._boostUntil = 0;

    this._resize = this._resize.bind(this);
    this._loop = this._loop.bind(this);
    window.addEventListener("resize", this._resize);
    this._resize();

    if (this.obstaclesEnabled) {
      this._generateStaticObstacles();
    }
  }

  _resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;

    this.roadWidth = Math.min(w * 0.92, 640);
    this.roadLeft = (w - this.roadWidth) / 2;
    this.laneWidth = this.roadWidth / 4;
    this.laneXs = [
      this.roadLeft + this.laneWidth * 0.5,
      this.roadLeft + this.laneWidth * 1.5,
      this.roadLeft + this.laneWidth * 2.5,
      this.roadLeft + this.laneWidth * 3.5
    ];
    this.carScreenY = h - Math.max(110, h * 0.16);

    this.carX = this.laneXs[this.lane];
    this.targetLaneX = this.carX;
  }

  _generateStaticObstacles() {
    this.obstacles = [];
    if (!this.obstaclesEnabled || this.level < CONFIG.OBSTACLE_MIN_LEVEL) return;

    const spawnDist = this._spawnDistanceForLevel();
    const totalTrack = spawnDist * (this.questions.length + 2);
    let pos = spawnDist * 0.6;
    const gapMin = spawnDist * 0.55;
    const gapMax = spawnDist * 0.95;

    while (pos < totalTrack) {
      const iceUnlocked = this.level >= CONFIG.OBSTACLE_MIN_LEVEL + 2;
      const type = (iceUnlocked && Math.random() < 0.35) ? "ice" : "pothole";
      const lane = Math.floor(Math.random() * 4);
      this.obstacles.push({
        lane,
        type,
        remaining: pos,
        spawnDistance: pos,
        hit: false
      });
      pos += gapMin + Math.random() * (gapMax - gapMin);
    }
  }

  start() {
    this.running = true;
    this.paused = false;
    this._lastTs = performance.now();
    this._roadOffset = 0;
    this._spawnNextQuestion();
    this._rafId = requestAnimationFrame(this._loop);
    SoundManager.startBgm();
  }

  pause() {
    this.paused = true;
  }

  resume() {
    if (!this.running) return;
    this.paused = false;
    this._lastTs = performance.now();
    this._rafId = requestAnimationFrame(this._loop);
  }

  destroy() {
    this.running = false;
    if (this._rafId) cancelAnimationFrame(this._rafId);
    window.removeEventListener("resize", this._resize);
    SoundManager.stopBgm();
    SoundManager.stopSpeaking();
  }

  setLane(lane) {
    if (!this.running || this.gameOverFlag || this.finished) return;
    if (lane < 0 || lane >= 4) return;
    if (this.lane === lane) return;

    if (Date.now() < this.slipUntil && Math.random() < CONFIG.ICE_SLIP_CHANCE) {
      this._spawnSlipParticle();
      return;
    }

    this.lane = lane;
    this.targetLaneX = this.laneXs[lane];
    SoundManager.sfxTurn();
  }

  changeLane(delta) {
    const newLane = Math.max(0, Math.min(3, this.lane + delta));
    this.setLane(newLane);
  }

  _currentSpeedBase() {
    const incPct = this.mode === "tantangan"
      ? CONFIG.SPEED_INCREASE_TANTANGAN
      : CONFIG.SPEED_INCREASE_PER_LEVEL;
    const levelFactor = 1 + ((this.level - 1) * incPct) / 100;
    const streakFactor = 1 + Math.floor(this.streak / CONFIG.STREAK_LENGTH) * CONFIG.STREAK_SPEED_BONUS;
    const total = Math.min(levelFactor * streakFactor, CONFIG.MAX_SPEED_MULTIPLIER);
    return CONFIG.BASE_SPEED * total;
  }

  _spawnDistanceForLevel() {
    return CONFIG.BASE_SPAWN_DISTANCE + this.level * CONFIG.SPAWN_DISTANCE_PER_LEVEL;
  }

  _spawnNextQuestion() {
    this.questionIndex++;
    if (this.questionIndex >= this.questions.length) {
      this._handleFinish();
      return;
    }

    const q = this.questions[this.questionIndex];
    this.currentQuestion = q;
    this.awaitingAnswer = true;

    const spawnDist = this._spawnDistanceForLevel();
    const answers = q.answers;
    const lanesShuffled = shuffleArray([0, 1, 2, 3], Math.random);

    this.gates = answers.map((ans, i) => ({
      lane: lanesShuffled[i],
      label: ans.label,
      correct: ans.correct,
      remaining: spawnDist,
      spawnDistance: spawnDist,
      resolved: false
    }));

    if (this.cb.onQuestionShown) {
      this.cb.onQuestionShown(q, this.questionIndex, this.questions.length);
    }

    SoundManager.speak(q.audioText);
  }

  _resolveGate(gate) {
    this.awaitingAnswer = false;
    this.answeredCount++;
    gate.resolved = true;

    if (gate.correct) {
      this.score++;
      this.streak++;
      SoundManager.sfxCorrect();
      this._spawnCelebrationParticles(gate.lane);
      if (this.cb.onAnswered) this.cb.onAnswered({ correct: true, score: this.score, streak: this.streak });
    } else {
      this.streak = 0;
      this.lives = Math.max(0, this.lives - 1);
      SoundManager.sfxWrong();
      this._spawnMissParticles(gate.lane);
      if (this.cb.onAnswered) this.cb.onAnswered({ correct: false, score: this.score, streak: this.streak });
      if (this.cb.onLifeLost) this.cb.onLifeLost(this.lives);
      if (this.lives <= 0) {
        SoundManager.sfxLifeLost();
        this._handleGameOver();
        return;
      }
    }

    if (this.cb.onHudUpdate) {
      this.cb.onHudUpdate({
        score: this.score,
        lives: this.lives,
        streak: this.streak,
        progress: this.answeredCount / this.questions.length
      });
    }

    this._boostUntil = Date.now() + 900;
    this.gates = [];

    setTimeout(() => {
      if (this.running && !this.gameOverFlag && !this.finished) {
        this._spawnNextQuestion();
      }
    }, 900);
  }

  _handleGameOver() {
    this.gameOverFlag = true;
    this.paused = true;
    SoundManager.stopBgm();
    SoundManager.stopSpeaking();
    if (this.cb.onGameOver) {
      this.cb.onGameOver({
        score: this.score,
        canContinue: this.continuesUsed < CONFIG.MAX_CONTINUE_PER_SESSION
      });
    }
  }

  continueGame() {
    if (this.continuesUsed >= CONFIG.MAX_CONTINUE_PER_SESSION) return false;
    this.continuesUsed++;
    this.lives = CONFIG.CONTINUE_LIVES_BONUS;
    this.gameOverFlag = false;
    this.paused = false;
    this._lastTs = performance.now();
    SoundManager.startBgm();
    if (this.cb.onHudUpdate) {
      this.cb.onHudUpdate({
        score: this.score,
        lives: this.lives,
        streak: this.streak,
        progress: this.answeredCount / this.questions.length
      });
    }
    this._spawnNextQuestion();
    if (!this._rafId) this._rafId = requestAnimationFrame(this._loop);
    return true;
  }

  _handleFinish() {
    this.finished = true;
    this.running = false;
    SoundManager.sfxFinish();
    SoundManager.stopBgm();
    SoundManager.stopSpeaking();
    if (this.cb.onFinish) {
      this.cb.onFinish({ score: this.score, total: this.questions.length });
    }
  }

  _resolveObstacle(ob) {
    ob.hit = true;
    if (ob.type === "pothole") {
      SoundManager.sfxObstaclePothole();
      this.slowUntil = Date.now() + CONFIG.POTHOLE_SLOW_DURATION;
      if (this.cb.onObstacle) this.cb.onObstacle("pothole");
    } else {
      SoundManager.sfxObstacleIce();
      this.slipUntil = Date.now() + CONFIG.ICE_SLIP_DURATION;
      if (this.cb.onObstacle) this.cb.onObstacle("ice");
    }
  }

  _spawnCelebrationParticles(lane) {
    const x = this.laneXs[lane];
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 40,
        y: this.carScreenY - 40,
        vx: (Math.random() - 0.5) * 120,
        vy: -80 - Math.random() * 120,
        life: 1,
        color: pickColor(["#FFC93C", "#6BCB77", "#4FC3F7", "#FF8FB1"])
      });
    }
  }

  _spawnMissParticles(lane) {
    const x = this.laneXs[lane];
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 30,
        y: this.carScreenY - 30,
        vx: (Math.random() - 0.5) * 60,
        vy: -40 - Math.random() * 60,
        life: 1,
        color: "#FF6B6B"
      });
    }
  }

  _spawnSlipParticle() {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: this.carX + (Math.random() - 0.5) * 20,
        y: this.carScreenY,
        vx: (Math.random() - 0.5) * 80,
        vy: -30 - Math.random() * 40,
        life: 1,
        color: "#B3E5FC"
      });
    }
  }

  _loop(ts) {
    if (!this.running) return;
    const dt = Math.min((ts - this._lastTs) / 1000, 0.05);
    this._lastTs = ts;

    if (!this.paused) {
      this._update(dt);
    }
    this._render();

    if (this.running) {
      this._rafId = requestAnimationFrame(this._loop);
    }
  }

  _update(dt) {
    let speed = this._currentSpeedBase();

    if (this.awaitingAnswer) {
      speed *= CONFIG.READING_SPEED_MULTIPLIER;
    }
    if (this._boostUntil && Date.now() < this._boostUntil) {
      speed *= CONFIG.POST_ANSWER_BOOST_MULTIPLIER;
    }
    if (Date.now() < this.slowUntil) {
      speed *= CONFIG.POTHOLE_SLOW_MULTIPLIER;
    }
    this.currentSpeed = speed;

    const dPix = speed * dt;
    this._roadOffset = (this._roadOffset + dPix) % 80;

    const dx = this.targetLaneX - this.carX;
    this.carX += dx * Math.min(1, dt * 8);

    for (const gate of this.gates) {
      if (gate.resolved) continue;
      gate.remaining -= dPix;
      if (gate.remaining <= 0) {
        if (gate.lane === this.lane) {
          this._resolveGate(gate);
          break;
        } else {
          gate.remaining = 0;
        }
      }
    }

    if (this.gates.length === 4 && this.gates.every((g) => g.remaining <= 0 && !g.resolved)) {
      const chosen = this.gates.find((g) => g.lane === this.lane) || this.gates[0];
      this._resolveGate(chosen);
    }

    for (const ob of this.obstacles) {
      if (ob.hit) continue;
      ob.remaining -= dPix;
      if (ob.remaining <= 0) {
        if (ob.lane === this.lane) {
          this._resolveObstacle(ob);
        } else {
          ob.hit = true;
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.remaining > -60);

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 220 * dt;
      p.life -= dt * 1.2;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  _render() {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;

    const grass = ctx.createLinearGradient(0, 0, 0, h);
    grass.addColorStop(0, "#8DE29A");
    grass.addColorStop(1, "#6BCB77");
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#4A5568";
    ctx.fillRect(this.roadLeft, 0, this.roadWidth, h);

    ctx.fillStyle = "#FFC93C";
    ctx.fillRect(this.roadLeft - 8, 0, 8, h);
    ctx.fillRect(this.roadLeft + this.roadWidth, 0, 8, h);

    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 4;
    ctx.setLineDash([20, 18]);
    ctx.lineDashOffset = -this._roadOffset;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(this.roadLeft + this.laneWidth * i, 0);
      ctx.lineTo(this.roadLeft + this.laneWidth * i, h);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (const ob of this.obstacles) {
      if (ob.hit && ob.remaining < -10) continue;
      const y = this.carScreenY - ob.remaining;
      if (y < -40 || y > h + 40) continue;
      const x = this.laneXs[ob.lane];
      this._drawObstacle(x, y, ob.type);
    }

    for (const gate of this.gates) {
      const y = this.carScreenY - gate.remaining;
      if (y < -60 || y > h + 60) continue;
      const x = this.laneXs[gate.lane];
      this._drawGate(x, y, gate.label);
    }

    this._drawCar(this.carX, this.carScreenY);

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (Date.now() < this.slipUntil) {
      ctx.fillStyle = "rgba(179,229,252,0.18)";
      ctx.fillRect(this.roadLeft, 0, this.roadWidth, h);
    }
  }

  _drawGate(x, y, label) {
    const ctx = this.ctx;
    const gw = this.laneWidth - 14;
    const gh = 52;

    ctx.save();
    ctx.translate(x, y);

    ctx.strokeStyle = "#2D3142";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-gw / 2, gh);
    ctx.lineTo(-gw / 2, -gh / 2);
    ctx.quadraticCurveTo(0, -gh, gw / 2, -gh / 2);
    ctx.lineTo(gw / 2, gh);
    ctx.stroke();

    const boxW = gw + 4;
    const boxH = 40;
    roundRect(ctx, -boxW / 2, -gh / 2 - boxH / 2, boxW, boxH, 10);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#2D3142";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#2D3142";
    ctx.font = "700 18px 'Baloo 2', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fitText(ctx, label, boxW - 12, 18);
    ctx.fillText(label, 0, -gh / 2 - 2);

    ctx.restore();
  }

  _drawObstacle(x, y, type) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    if (type === "pothole") {
      ctx.fillStyle = "#2D3142";
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#111319";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(179,229,252,0.85)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 28, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("❄️", 0, 4);
    }
    ctx.restore();
  }

  _drawCar(x, y) {
    const ctx = this.ctx;
    const tilt = Math.max(-0.18, Math.min(0.18, (this.targetLaneX - this.carX) * -0.01));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 34, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    roundRect(ctx, -22, -34, 44, 68, 14);
    const bodyGrad = ctx.createLinearGradient(-22, -34, 22, 34);
    bodyGrad.addColorStop(0, "#FF6B6B");
    bodyGrad.addColorStop(1, "#E85555");
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = "#B33A3A";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#BEE7F5";
    roundRect(ctx, -14, -26, 28, 18, 6);
    ctx.fill();
    roundRect(ctx, -14, 10, 28, 16, 6);
    ctx.fill();

    ctx.fillStyle = "#2D3142";
    roundRect(ctx, -28, -22, 8, 18, 3); ctx.fill();
    roundRect(ctx, 20, -22, 8, 18, 3); ctx.fill();
    roundRect(ctx, -28, 6, 8, 18, 3); ctx.fill();
    roundRect(ctx, 20, 6, 8, 18, 3); ctx.fill();

    ctx.fillStyle = "#2D3142";
    ctx.beginPath();
    ctx.arc(-7, -6, 2.6, 0, Math.PI * 2);
    ctx.arc(7, -6, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI, false);
    ctx.strokeStyle = "#2D3142";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }
}
