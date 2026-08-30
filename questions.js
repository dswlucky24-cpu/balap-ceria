/* ============================================================
   questions.js — Bank Soal Balap Edukasi (Kelas 1 & 2 SD)
   4 pilihan jawaban per soal, bank 45 soal per level.
   ============================================================ */

const Questions = (() => {
  function hashStr(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return () => {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return h >>> 0;
    };
  }

  function mulberry32(seed) {
    let a = seed;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeRng(seedString) {
    const seedFn = hashStr(seedString);
    return mulberry32(seedFn());
  }

  function randInt(rng, min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
  }

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  function pickN(rng, arr, n) {
    const shuffled = shuffle(arr.slice(), rng);
    return shuffled.slice(0, n);
  }

  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function shuffleAnswers(rng, answers) {
    return shuffle(answers, rng);
  }

  function questionKey(q) {
    return q.text + "|" + q.answers.map((a) => `${a.label}:${a.correct}`).sort().join(",");
  }

  function dedupePad(list, target, fallbackFactory, rng) {
    const seen = new Set();
    const out = [];
    for (const q of list) {
      const key = questionKey(q);
      if (!seen.has(key)) {
        seen.add(key);
        out.push(q);
      }
    }
    let guard = 0;
    while (out.length < target && guard < target * 30) {
      const extra = fallbackFactory(rng, out.length);
      const key = questionKey(extra);
      if (!seen.has(key)) {
        seen.add(key);
        out.push(extra);
      }
      guard++;
    }
    let i = 0;
    while (out.length < target && out.length > 0) {
      out.push({ ...out[i % out.length] });
      i++;
    }
    return out.slice(0, target);
  }

  // ================================================================
  // MATEMATIKA
  // ================================================================
  function buildMathBank(kelas, level, rng) {
    const size = CONFIG.QUESTION_BANK_SIZE;
    const list = [];
    let maxNum, allowSub, allowMulti;
    if (kelas === "kelas1") {
      maxNum = 5 + level * 1.5;
      allowSub = level >= 3;
      allowMulti = false;
    } else {
      maxNum = 10 + level * 4;
      allowSub = true;
      allowMulti = level >= 8;
    }
    maxNum = Math.min(Math.round(maxNum), kelas === "kelas1" ? 20 : 60);

    for (let i = 0; i < size; i++) {
      const opRoll = rng();
      let a, b, op, correct, question, audioQ;

      if (allowMulti && opRoll < 0.25) {
        op = "×";
        a = pick(rng, [2, 5, 10]);
        b = randInt(rng, 1, 5);
        correct = a * b;
        question = `${a} × ${b} = ...`;
        audioQ = `Berapakah hasil dari ${a} kali ${b}?`;
      } else if (allowSub && opRoll < 0.6) {
        op = "-";
        a = randInt(rng, 2, maxNum);
        b = randInt(rng, 1, a);
        correct = a - b;
        question = `${a} - ${b} = ...`;
        audioQ = `Berapakah hasil dari ${a} kurang ${b}?`;
      } else {
        op = "+";
        a = randInt(rng, 1, Math.max(2, maxNum - 1));
        b = randInt(rng, 1, Math.max(1, maxNum - a));
        correct = a + b;
        question = `${a} + ${b} = ...`;
        audioQ = `Berapakah hasil dari ${a} tambah ${b}?`;
      }

      const wrongs = new Set();
      let guard = 0;
      const dists = [-5,-4,-3,-2,-1,1,2,3,4,5];
      while (wrongs.size < 3 && guard < 50) {
        let w = correct + pick(rng, dists);
        if (w !== correct && w >= 0) wrongs.add(w);
        guard++;
      }
      while (wrongs.size < 3) {
        let w = correct + wrongs.size + 1;
        if (w === correct) w += 1;
        wrongs.add(w);
      }
      const answers = [
        { label: String(correct), correct: true },
        ...Array.from(wrongs).slice(0,3).map(w => ({ label: String(w), correct: false }))
      ];

      list.push({
        text: question,
        audioText: audioQ,
        answers: shuffleAnswers(rng, answers)
      });
    }

    return dedupePad(list, size, (r) => {
      const a = randInt(r, 1, maxNum);
      const b = randInt(r, 1, maxNum);
      const correct = a + b;
      const wrongs = new Set();
      while (wrongs.size < 3) {
        let w = correct + randInt(r, -3, 3);
        if (w !== correct && w >= 0) wrongs.add(w);
      }
      const answers = [
        { label: String(correct), correct: true },
        ...Array.from(wrongs).map(w => ({ label: String(w), correct: false }))
      ];
      return {
        text: `${a} + ${b} = ...`,
        audioText: `Berapakah hasil dari ${a} tambah ${b}?`,
        answers: shuffleAnswers(r, answers)
      };
    }, rng);
  }

  // ================================================================
  // BAHASA INDONESIA
  // ================================================================
  const KATA_BENDA = ["Meja", "Kursi", "Buku", "Tas", "Sepatu", "Pensil", "Piring", "Bola", "Topi", "Payung", "Jendela", "Pintu", "Lemari", "Sapu", "Gelas"];
  const KATA_KERJA = ["Makan", "Minum", "Lari", "Tidur", "Baca", "Tulis", "Lompat", "Menyanyi", "Bermain", "Menari"];
  const HURUF_VOKAL = ["A", "I", "U", "E", "O"];
  const HURUF_KONSONAN = ["B", "C", "D", "G", "K", "L", "M", "N", "P", "R", "S", "T"];
  const KATA_SUKU = [
    { kata: "Bola", suku: 2 }, { kata: "Meja", suku: 2 }, { kata: "Buku", suku: 2 },
    { kata: "Sapi", suku: 2 }, { kata: "Kuda", suku: 2 }, { kata: "Topi", suku: 2 },
    { kata: "Sekolah", suku: 3 }, { kata: "Kelinci", suku: 3 }, { kata: "Balon", suku: 2 },
    { kata: "Pisang", suku: 2 }, { kata: "Matahari", suku: 4 }, { kata: "Kupu-kupu", suku: 4 },
    { kata: "Rumah", suku: 2 }, { kata: "Ayam", suku: 2 }, { kata: "Ikan", suku: 2 },
    { kata: "Payung", suku: 2 }, { kata: "Gajah", suku: 2 }, { kata: "Bintang", suku: 2 }
  ];

  function buildBindoBank(kelas, level, rng) {
    const size = CONFIG.QUESTION_BANK_SIZE;
    const list = [];
    const advanced = kelas === "kelas2" || level >= 6;

    for (let i = 0; i < size; i++) {
      const roll = rng();

      if (!advanced && roll < 0.35) {
        const isVokal = rng() < 0.5;
        const huruf = isVokal ? pick(rng, HURUF_VOKAL) : pick(rng, HURUF_KONSONAN);
        const pool = ["Vokal", "Konsonan", ...HURUF_VOKAL.slice(0,3), ...HURUF_KONSONAN.slice(0,3)];
        const opts = shuffleAnswers(rng, [
          { label: isVokal ? "Vokal" : "Konsonan", correct: true },
          { label: isVokal ? "Konsonan" : "Vokal", correct: false },
          { label: pick(rng, pool.filter(p => p !== "Vokal" && p !== "Konsonan")), correct: false },
          { label: pick(rng, pool.filter(p => p !== "Vokal" && p !== "Konsonan")), correct: false }
        ]);
        list.push({
          text: `Huruf "${huruf}" termasuk huruf...`,
          audioText: `Huruf ${huruf}, termasuk huruf apa?`,
          answers: opts
        });
      } else if (roll < 0.55) {
        const item = pick(rng, KATA_SUKU);
        const wrongOpts = [1,2,3,4,5].filter(n => n !== item.suku);
        const wrongs = pickN(rng, wrongOpts, 3);
        list.push({
          text: `Kata "${item.kata}" punya berapa suku kata?`,
          audioText: `Kata ${item.kata}, punya berapa suku kata?`,
          answers: shuffleAnswers(rng, [
            { label: `${item.suku} suku kata`, correct: true },
            ...wrongs.map(w => ({ label: `${w} suku kata`, correct: false }))
          ])
        });
      } else if (advanced && roll < 0.75) {
        const isBenda = rng() < 0.5;
        const kata = isBenda ? pick(rng, KATA_BENDA) : pick(rng, KATA_KERJA);
        const pool = isBenda ? KATA_KERJA : KATA_BENDA;
        const wrongs = pickN(rng, pool, 3);
        list.push({
          text: `Kata "${kata}" termasuk...`,
          audioText: `Kata ${kata}, termasuk kata apa?`,
          answers: shuffleAnswers(rng, [
            { label: isBenda ? "Kata benda" : "Kata kerja", correct: true },
            { label: isBenda ? "Kata kerja" : "Kata benda", correct: false },
            ...wrongs.slice(0,2).map(w => ({ label: w, correct: false }))
          ])
        });
      } else if (roll < 0.9) {
        const benda = pick(rng, KATA_BENDA);
        const kerja = pick(rng, KATA_KERJA);
        const lain = pick(rng, KATA_BENDA.filter(k => k !== benda));
        const lain2 = pick(rng, KATA_KERJA.filter(k => k !== kerja));
        list.push({
          text: `Mana yang termasuk KATA BENDA?`,
          audioText: `Mana yang termasuk kata benda?`,
          answers: shuffleAnswers(rng, [
            { label: benda, correct: true },
            { label: kerja, correct: false },
            { label: lain, correct: false },
            { label: lain2, correct: false }
          ])
        });
      } else {
        const item = pick(rng, KATA_SUKU);
        const hurufAwal = item.kata[0].toUpperCase();
        const pool = HURUF_KONSONAN.filter(h => h !== hurufAwal);
        const wrongs = pickN(rng, pool, 3);
        list.push({
          text: `Kata "${item.kata}" diawali huruf...`,
          audioText: `Kata ${item.kata}, diawali huruf apa?`,
          answers: shuffleAnswers(rng, [
            { label: hurufAwal, correct: true },
            ...wrongs.map(w => ({ label: w, correct: false }))
          ])
        });
      }
    }

    return dedupePad(list, size, (r) => {
      const item = pick(r, KATA_SUKU);
      const wrongs = pickN(r, [1,2,3,4,5].filter(n => n !== item.suku), 3);
      return {
        text: `Kata "${item.kata}" punya berapa suku kata?`,
        audioText: `Kata ${item.kata}, punya berapa suku kata?`,
        answers: shuffleAnswers(r, [
          { label: `${item.suku} suku kata`, correct: true },
          ...wrongs.map(w => ({ label: `${w} suku kata`, correct: false }))
        ])
      };
    }, rng);
  }

  // ================================================================
  // PANCASILA
  // ================================================================
  const SILA = [
    { no: 1, simbol: "⭐ Bintang", nama: "Ketuhanan Yang Maha Esa", sikap: "Rajin beribadah sesuai agamanya" },
    { no: 2, simbol: "⛓️ Rantai", nama: "Kemanusiaan yang Adil dan Beradab", sikap: "Saling menolong sesama teman" },
    { no: 3, simbol: "🌳 Pohon Beringin", nama: "Persatuan Indonesia", sikap: "Bermain bersama tanpa membeda-bedakan" },
    { no: 4, simbol: "🐂 Kepala Banteng", nama: "Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan", sikap: "Bermusyawarah saat memilih ketua kelas" },
    { no: 5, simbol: "🌾 Padi dan Kapas", nama: "Keadilan Sosial bagi Seluruh Rakyat Indonesia", sikap: "Berbagi bekal dengan teman" }
  ];

  function buildPancasilaBank(kelas, level, rng) {
    const size = CONFIG.QUESTION_BANK_SIZE;
    const list = [];
    const advanced = kelas === "kelas2" || level >= 6;

    for (let i = 0; i < size; i++) {
      const roll = rng();
      const item = pick(rng, SILA);
      const others = SILA.filter((s) => s.no !== item.no);

      if (roll < 0.4) {
        const wrongs = pickN(rng, others.map(s => `Sila ke-${s.no}`), 3);
        list.push({
          text: `Lambang "${item.simbol}" adalah simbol sila ke...`,
          audioText: `Lambang ${item.simbol.replace(/[^\w\s]/gi, "")}, adalah simbol sila keberapa?`,
          answers: shuffleAnswers(rng, [
            { label: `Sila ke-${item.no}`, correct: true },
            ...wrongs.map(w => ({ label: w, correct: false }))
          ])
        });
      } else if (roll < 0.7 && advanced) {
        const wrongs = pickN(rng, others.map(s => `Sila ke-${s.no}`), 3);
        list.push({
          text: `"${item.sikap}" adalah contoh sikap sila ke...`,
          audioText: `${item.sikap}, adalah contoh sikap dari sila keberapa?`,
          answers: shuffleAnswers(rng, [
            { label: `Sila ke-${item.no}`, correct: true },
            ...wrongs.map(w => ({ label: w, correct: false }))
          ])
        });
      } else {
        const wrongs = pickN(rng, others.map(s => s.simbol), 3);
        list.push({
          text: `Simbol sila ke-${item.no} adalah...`,
          audioText: `Simbol dari sila ke ${item.no}, adalah apa?`,
          answers: shuffleAnswers(rng, [
            { label: item.simbol, correct: true },
            ...wrongs.map(w => ({ label: w, correct: false }))
          ])
        });
      }
    }

    return dedupePad(list, size, (r) => {
      const item = pick(r, SILA);
      const others = SILA.filter((s) => s.no !== item.no);
      const wrongs = pickN(r, others.map(s => s.simbol), 3);
      return {
        text: `Simbol sila ke-${item.no} adalah...`,
        audioText: `Simbol dari sila ke ${item.no}, adalah apa?`,
        answers: shuffleAnswers(r, [
          { label: item.simbol, correct: true },
          ...wrongs.map(w => ({ label: w, correct: false }))
        ])
      };
    }, rng);
  }

  // ================================================================
  // SENI & WARNA
  // ================================================================
  const WARNA = ["Merah", "Kuning", "Biru", "Hijau", "Ungu", "Oranye", "Merah Muda", "Cokelat", "Hitam", "Putih"];
  const BENTUK = ["Lingkaran", "Segitiga", "Persegi", "Persegi Panjang", "Bintang", "Hati"];
  const CAMPURAN = [
    { a: "Merah", b: "Kuning", hasil: "Oranye" },
    { a: "Biru", b: "Kuning", hasil: "Hijau" },
    { a: "Merah", b: "Biru", hasil: "Ungu" }
  ];

  function buildSeniBank(kelas, level, rng) {
    const size = CONFIG.QUESTION_BANK_SIZE;
    const list = [];
    const advanced = kelas === "kelas2" || level >= 6;

    for (let i = 0; i < size; i++) {
      const roll = rng();

      if (roll < 0.35) {
        const pool = WARNA.filter(w => w !== "Merah");
        const wrongs = pickN(rng, pool, 3);
        list.push({
          text: `Warna apel matang biasanya...`,
          audioText: `Warna apel matang biasanya warna apa?`,
          answers: shuffleAnswers(rng, [
            { label: "Merah", correct: true },
            ...wrongs.map(w => ({ label: w, correct: false }))
          ])
        });
      } else if (roll < 0.6) {
        const pool = BENTUK.filter(w => w !== "Lingkaran");
        const wrongs = pickN(rng, pool, 3);
        list.push({
          text: `Bentuk roda mobil adalah...`,
          audioText: `Bentuk roda mobil itu bentuk apa?`,
          answers: shuffleAnswers(rng, [
            { label: "Lingkaran", correct: true },
            ...wrongs.map(w => ({ label: w, correct: false }))
          ])
        });
      } else if (advanced && roll < 0.8) {
        const c = pick(rng, CAMPURAN);
        const pool = WARNA.filter(w => w !== c.hasil);
        const wrongs = pickN(rng, pool, 3);
        list.push({
          text: `Warna ${c.a} dicampur ${c.b} menjadi warna...`,
          audioText: `Warna ${c.a}, dicampur warna ${c.b}, menjadi warna apa?`,
          answers: shuffleAnswers(rng, [
            { label: c.hasil, correct: true },
            ...wrongs.map(w => ({ label: w, correct: false }))
          ])
        });
      } else {
        const b = pick(rng, BENTUK);
        const pool = ["Sisi lurus", "Sisi melengkung", "Sisi tajam", "Sisi runcing"];
        const correct = b === "Lingkaran" ? "Sisi melengkung" : "Sisi lurus";
        const wrongs = pool.filter(p => p !== correct);
        list.push({
          text: `Bentuk "${b}" biasanya punya...`,
          audioText: `Bentuk ${b}, biasanya punya sisi apa?`,
          answers: shuffleAnswers(rng, [
            { label: correct, correct: true },
            ...pickN(rng, wrongs, 3).map(w => ({ label: w, correct: false }))
          ])
        });
      }
    }

    return dedupePad(list, size, (r) => {
      const pool = WARNA.filter(w => w !== "Biru");
      const wrongs = pickN(r, pool, 3);
      return {
        text: `Langit cerah di siang hari berwarna...`,
        audioText: `Langit cerah di siang hari berwarna apa?`,
        answers: shuffleAnswers(r, [
          { label: "Biru", correct: true },
          ...wrongs.map(w => ({ label: w, correct: false }))
        ])
      };
    }, rng);
  }

  // ================================================================
  // BAHASA INGGRIS
  // ================================================================
  const KOSAKATA = {
    angka: [["Satu", "One"], ["Dua", "Two"], ["Tiga", "Three"], ["Empat", "Four"], ["Lima", "Five"], ["Enam", "Six"], ["Tujuh", "Seven"], ["Delapan", "Eight"], ["Sembilan", "Nine"], ["Sepuluh", "Ten"]],
    warna: [["Merah", "Red"], ["Kuning", "Yellow"], ["Biru", "Blue"], ["Hijau", "Green"], ["Hitam", "Black"], ["Putih", "White"], ["Ungu", "Purple"], ["Cokelat", "Brown"]],
    hewan: [["Kucing", "Cat"], ["Anjing", "Dog"], ["Ayam", "Chicken"], ["Sapi", "Cow"], ["Ikan", "Fish"], ["Burung", "Bird"], ["Gajah", "Elephant"], ["Kelinci", "Rabbit"]],
    tubuh: [["Mata", "Eye"], ["Hidung", "Nose"], ["Tangan", "Hand"], ["Kaki", "Foot"], ["Kepala", "Head"], ["Telinga", "Ear"], ["Mulut", "Mouth"]]
  };

  function buildInggrisBank(kelas, level, rng) {
    const size = CONFIG.QUESTION_BANK_SIZE;
    const list = [];
    const categories = kelas === "kelas1"
      ? ["angka", "warna"]
      : ["angka", "warna", "hewan", "tubuh"];
    const activeCats = level <= 3 ? categories.slice(0, Math.max(1, categories.length - 1)) : categories;

    for (let i = 0; i < size; i++) {
      const cat = pick(rng, activeCats);
      const pool = KOSAKATA[cat];
      const [idWord, enWord] = pick(rng, pool);
      const otherPool = pool.filter(([id]) => id !== idWord);
      const wrongs = pickN(rng, otherPool, 3);
      const flip = rng() < 0.5;

      if (flip) {
        list.push({
          text: `Bahasa Inggris dari "${idWord}" adalah...`,
          audioText: `Bahasa Inggris dari kata ${idWord}, adalah apa?`,
          answers: shuffleAnswers(rng, [
            { label: enWord, correct: true },
            ...wrongs.map(([,w]) => ({ label: w, correct: false }))
          ])
        });
      } else {
        list.push({
          text: `Kata "${enWord}" dalam Bahasa Indonesia artinya...`,
          audioText: `Kata ${enWord}, dalam Bahasa Indonesia artinya apa?`,
          answers: shuffleAnswers(rng, [
            { label: idWord, correct: true },
            ...wrongs.map(([w]) => ({ label: w, correct: false }))
          ])
        });
      }
    }

    return dedupePad(list, size, (r) => {
      const pool = KOSAKATA.angka;
      const [idWord, enWord] = pick(r, pool);
      const wrongs = pickN(r, pool.filter(([id]) => id !== idWord), 3);
      return {
        text: `Bahasa Inggris dari "${idWord}" adalah...`,
        audioText: `Bahasa Inggris dari kata ${idWord}, adalah apa?`,
        answers: shuffleAnswers(r, [
          { label: enWord, correct: true },
          ...wrongs.map(([,w]) => ({ label: w, correct: false }))
        ])
      };
    }, rng);
  }

  // ---------------- Registry & cache ----------------
  const BUILDERS = {
    matematika: buildMathBank,
    bindo: buildBindoBank,
    pancasila: buildPancasilaBank,
    seni: buildSeniBank,
    inggris: buildInggrisBank
  };

  const bankCache = {};

  function getBank(kelas, mapel, level) {
    const key = `${kelas}__${mapel}__L${level}`;
    if (bankCache[key]) return bankCache[key];

    const rng = makeRng(key);
    const builder = BUILDERS[mapel] || buildMathBank;
    let bank = builder(kelas, level, rng);

    bank = bank.map((q, idx) => ({
      id: `${key}__q${idx}`,
      text: q.text,
      audioText: q.audioText || q.text,
      answers: q.answers
    }));

    bankCache[key] = bank;
    return bank;
  }

  function getRandom15Questions(kelas, mapel, level) {
    const bank = getBank(kelas, mapel, level);
    const shuffled = shuffle(bank, Math.random);
    return shuffled.slice(0, CONFIG.QUESTIONS_PER_LEVEL);
  }

  return {
    getBank,
    getRandom15Questions
  };
})();
