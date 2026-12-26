'use strict';
// Kee-Catch: a casual top-down game. You are a cat looking down at your own paws.
// Press 1 to swat with the left paw and 0 to swat with the right paw.

(() => {
  const canvas = document.getElementById('game');
  const mainCtx = canvas.getContext('2d');
  let ctx = mainCtx; // swapped briefly to draw paw pictures on the menu cards

  // ---------- Look ----------
  const OUTLINE = '#0d0606';
  const FONT = '"Metal Mania", Impact, "Arial Narrow Bold", sans-serif';
  const UI_FONT = '"Barlow Condensed", "Arial Narrow", system-ui, sans-serif'; // small labels stay plain and readable

  // The cats you can play as. Each one changes how the paws look.
  //   arm/paw/outline: fur colors   pattern: swirl | tortie | tuxedo
  //   swirl: color of the tabby swirls   swirlStep: spacing (smaller = tighter swirls)
  //   fluffy: medium-hair tufts   mittens: white paws
  const CATS = [
    { name: 'Paxton',  desc: 'Black & white, medium hair', pattern: 'tuxedo', fluffy: true,
      arm: '#232024', paw: '#f7f4ef', outline: '#0b0a0b' },
    { name: 'Nora',    desc: 'Tortoiseshell', pattern: 'tortie',
      arm: '#2e231f', paw: '#3b2b24', outline: '#120c09', blotches: ['#d9822b', '#9a5526', '#e9a85a', '#6e3d1d'] },
    { name: 'Ruby',    desc: 'Orange swirly', pattern: 'swirl',
      arm: '#e39b52', swirl: '#b5652a', paw: '#f6c58f', outline: '#6b3a17', swirlStep: 44 },
    { name: 'Cosmo',   desc: 'Gray swirl', pattern: 'swirl',
      arm: '#878a91', swirl: '#4b4e55', paw: '#a7aab0', outline: '#2a2b30', swirlStep: 44 },
    { name: 'Frankie', desc: 'Light gray swirl', pattern: 'swirl',
      arm: '#c4c8ce', swirl: '#878c95', paw: '#d9dce1', outline: '#454850', swirlStep: 48 },
    { name: 'Viktor',  desc: 'Light gray swirly', pattern: 'swirl', mittens: true,
      arm: '#bfbab4', swirl: '#77716b', paw: '#f2efea', outline: '#45403b', swirlStep: 34 },
  ];
  let catIndex = 0; // Paxton. The New game screen always starts on Paxton.

  // Tortoiseshell patches: the same "random" spots every time, so the pattern doesn't flicker.
  const TORTIE_SPOTS = (() => {
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const spots = [];
    for (let i = 0; i < 46; i++) {
      spots.push({ d: rnd() * 640, x: rnd() * 1.2 - 0.6, rx: 9 + rnd() * 16, ry: 7 + rnd() * 12, rot: rnd() * 3, c: Math.floor(rnd() * 4) });
    }
    return spots;
  })();

  // ---------- Tuning ----------
  const MAX_LIVES = 9;
  const OUT_T = 0.08;   // seconds for a paw to swing out
  const HOLD_T = 0.09;  // seconds it stays out
  const BACK_T = 0.16;  // seconds to pull back in

  // What can cross the floor. pts = points, r = size, speed = pixels/second at normal size.
  const TYPES = {
    mouse:     { pts: 10, r: 30, speed: [150, 230] },
    yarn:      { pts: 5,  r: 27, speed: [110, 170], colors: ['#ff6a1f', '#ff3b1f', '#4fd1ff', '#8cff3a', '#c77dff'] }, // burning skulls: the fire color
    butterfly: { pts: 15, r: 24, speed: [90, 140],  colors: ['#7a2a3a', '#5e3a7a', '#3f4f7a', '#2f5a4a'] }, // bats: wing color (never orange, so they never look like bees)
    fly:       { pts: 25, r: 15, speed: [250, 340] },
    bee:       { pts: 0,  r: 24, speed: [130, 190], bad: true },
    // Medium-mode pickups: swat them to grab them.
    knuckles:  { pts: 0,  r: 28, speed: [120, 160], pickup: true },
    snack:     { pts: 0,  r: 26, speed: [110, 150], pickup: true },
  };

  // Difficulty levels.
  //   bees: bees show up   escapeHurts: losing a life when something gets away
  //   pickups: brass knuckles + snacks   timer: seconds in a round (easy has no way to lose lives)
  const IMMUNE_T = 5;
  const DIFFS = {
    easy: {
      name: 'Easy', color: '#8fe08a', bees: false, escapeHurts: false, pickups: false, timer: 120, speedCap: 1.5,
      lines: ['No bees, and nothing costs you a life.', 'Catch all you can in 2 minutes.'],
    },
    medium: {
      name: 'Medium', color: '#ffd166', bees: true, escapeHurts: false, pickups: true, timer: 0, speedCap: 1.9,
      lines: ['Things that get away are free, but hellfire bees burn!', 'Grab spiked knuckles to stop stings for 5s, and bones for a life.'],
    },
    hard: {
      name: 'Hard', color: '#ff8a7a', bees: true, escapeHurts: true, pickups: false, timer: 0, speedCap: 1.9,
      lines: ['Hellfire bees burn, and anything that gets away costs a life.', 'No immunity and no extra lives.'],
    },
  };
  // The first Kee-Catch lives at the same web address and used to share these saved settings and scores.
  // This game now has its own; the first time it opens, it starts from a copy of the shared ones.
  if (!localStorage.getItem('keecatch2-own')) {
    for (const k of ['diff', 'motion', 'music', 'best', 'best-easy', 'best-medium', 'best-hard']) {
      const shared = localStorage.getItem('keecatch-' + k);
      if (shared !== null) localStorage.setItem('keecatch2-' + k, shared);
    }
    localStorage.setItem('keecatch2-own', 'yes');
  }

  const DIFF_ORDER = ['easy', 'medium', 'hard'];
  let diff = DIFFS[localStorage.getItem('keecatch2-diff')] ? localStorage.getItem('keecatch2-diff') : 'medium';

  // Best scores are kept per difficulty. (Scores from before difficulties existed were Hard rules.)
  function loadBest(d) {
    const saved = localStorage.getItem('keecatch2-best-' + d);
    if (saved !== null) return Number(saved) || 0;
    return d === 'hard' ? Number(localStorage.getItem('keecatch2-best') || 0) : 0;
  }

  // ---------- State ----------
  let W = 0, H = 0, S = 1, DPR = 1;
  let laneTop = 0, laneBot = 0;
  let SY = 1; // vertical scale; bigger than S on tall phone screens
  let state = 'loading';         // loading | landing | play | over
  let paused = false;
  let menuOpen = false;
  let score = 0, lives = MAX_LIVES, combo = 0, bestCombo = 0;
  let best = loadBest(diff);
  let newBest = false;
  let timeLeft = 0, immuneT = 0;
  let gameTime = 0, clock = 0, spawnT = 0, overT = 0, shake = 0;
  let countdown = 0;                                 // seconds left in the 3-2-1 before a game starts
  let stats = { caught: 0, escaped: 0, stings: 0 }; // shown on the game-over screen
  let seenThisGame = new Set();                      // first bee / knuckles / snack of a game gets a label
  const COUNTDOWN_T = 2.4;

  // Reduce motion: no screen shake, flashing or bouncing. Defaults to the device's own setting.
  const prefersLessMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let reduceMotion = localStorage.getItem('keecatch2-motion') ? localStorage.getItem('keecatch2-motion') === 'reduce' : prefersLessMotion;
  function addShake(amount) { if (!reduceMotion) shake = Math.max(shake, amount); }
  let objs = [], particles = [], floaters = [];

  const paws = [
    { label: '1', side: -1, phase: 'idle', t: 0, ext: 0, from: 0, hit: false, flash: 0 },
    { label: '0', side: 1,  phase: 'idle', t: 0, ext: 0, from: 0, hit: false, flash: 0 },
  ];

  const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  // ---------- Helpers ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (x) => 1 - (1 - x) * (1 - x);

  function ell(x, y, rx, ry, fill, stroke, lw) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }

  function roundRectPath(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function text(str, x, y, size, color, align = 'center', alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = size >= 26 ? `${size}px ${FONT}` : `bold ${size}px ${UI_FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size * 0.16);
    ctx.strokeStyle = 'rgba(8, 2, 2, 0.92)';
    ctx.strokeText(str, x, y);
    // a faint hellfire glow behind big words
    if (size >= 26) { ctx.shadowColor = 'rgba(255, 70, 15, 0.7)'; ctx.shadowBlur = size * 0.35; }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  // ---------- Sound: background music (made on the fly, no audio files) ----------
  // Everything is synthesized: guitars are detuned sawtooth power chords pushed through a
  // distortion curve and a "speaker cabinet" filter; drums are shaped noise and sine thumps.
  let actx = null, musicBus = null;
  let musicAmp = null, noiseBuf = null;
  let musicOn = localStorage.getItem('keecatch2-music') !== 'off';
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // An "amp": drive -> soft clipping -> cabinet low-pass -> output level.
  function makeAmp(dest, drive, cutoff, level) {
    const pre = actx.createGain();
    pre.gain.value = drive;
    const shaper = actx.createWaveShaper();
    const n = 2048, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * 3.2) * 0.9; }
    shaper.curve = curve;
    shaper.oversample = '4x';
    const cab = actx.createBiquadFilter();
    cab.type = 'lowpass';
    cab.frequency.value = cutoff;
    cab.Q.value = 0.9;
    const mid = actx.createBiquadFilter(); // scoop the mids a little, for that metal tone
    mid.type = 'peaking';
    mid.frequency.value = 800;
    mid.gain.value = -5;
    const out = actx.createGain();
    out.gain.value = level;
    pre.connect(shaper).connect(cab).connect(mid).connect(out).connect(dest);
    return pre;
  }

  // Browsers only allow sound after the player clicks or presses a key, so this runs on every input.
  function wakeAudio() {
    if (!actx) {
      try {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        const master = actx.createDynamicsCompressor(); // keeps the stacked guitars from clipping
        master.threshold.value = -14;
        master.ratio.value = 4;
        master.connect(actx.destination);
        musicBus = actx.createGain();
        musicBus.gain.value = musicOn ? 0.8 : 0;
        musicBus.connect(master);
        musicAmp = makeAmp(musicBus, 9, 3400, 0.16);
        noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { actx = null; }
    }
    if (actx && actx.state === 'suspended') actx.resume();
    if (actx && musicOn) music.start();
  }

  // A distorted power chord (root, fifth, octave) into the given amp.
  //   bend: semitones to slide over the note (negative = dive)
  function powerChord(amp, m, t, dur, vol, bend = 0) {
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.setValueAtTime(vol, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(amp);
    for (const [iv, det] of [[0, -7], [0, 7], [7, 0], [12, 4]]) {
      const o = actx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(mtof(m + iv), t);
      if (bend) o.frequency.exponentialRampToValueAtTime(mtof(m + iv + bend), t + dur);
      o.detune.value = det;
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  // Shaped noise: drums, whooshes, sizzles.
  function noise(dest, t, dur, vol, type, f1, f2 = f1, q = 0.8) {
    const src = actx.createBufferSource();
    src.buffer = noiseBuf;
    const f = actx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    f.Q.value = q;
    const g = actx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  function kick(dest, t, vol) {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.25);
    noise(dest, t, 0.015, vol * 0.4, 'highpass', 2500); // beater click
  }

  function snare(dest, t, vol) {
    noise(dest, t, 0.18, vol, 'bandpass', 1900, 1200, 0.7);
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    g.gain.setValueAtTime(vol * 0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.12);
  }


  function setMusic(on) {
    musicOn = on;
    localStorage.setItem('keecatch2-music', on ? 'on' : 'off');
    if (!actx) { if (on) wakeAudio(); return; }
    musicBus.gain.setTargetAtTime(on ? 0.8 : 0, actx.currentTime, 0.08);
    if (on) music.start(); else setTimeout(() => { if (!musicOn) music.stop(); }, 400);
  }

  // A chugging riff in E Phrygian at 150 BPM, with double-kick drums and a lead on every other pass.
  const music = (() => {
    const BPM = 150;
    const STEP = 60 / BPM / 4; // sixteenth notes
    const E2 = 40, E4 = 64;
    // One line per bar, 16 sixteenths each.
    //   x = palm-muted chug on low E   0-9 / a-c = power chord, semitones above E   - = hold   . = rest
    const RIFF = [
      'x.xx.xx.1---0---',
      'x.xx.xx.3---1---',
      'x.xx.xx.6---5---',
      'x.x.x.x.3-1-0---',
    ];
    // Lead guitar, semitones above E4 (same symbols, no chugs).
    const LEAD = [
      '7---5---3---1---',
      '0-------3-5-7---',
      'a---8---7---5---',
      '6-------7-------',
    ];
    // Drums per bar: k = kick, s = snare, h = hi-hat, C = crash (plus kick)
    const DRUMS = [
      'C.k.s.kkk.k.s.k.',
      'k.k.s.kkk.k.s.k.',
      'k.k.s.kkk.k.s.k.',
      'kkkkskkkkkkkskkk',
    ];
    const parse = (line) => {
      const out = [];
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '.' || ch === '-') { out.push(null); continue; }
        let len = 1;
        while (line[i + len] === '-') len++;
        out.push(ch === 'x' ? { mute: true, n: 0, len: 1 } : { n: parseInt(ch, 36), len });
      }
      return out;
    };
    const riff = RIFF.map(parse), lead = LEAD.map(parse);
    let timer = null, step = 0, next = 0;

    function leadNote(m, t, dur) {
      const o = actx.createOscillator();
      const vib = actx.createOscillator();
      const vibAmt = actx.createGain();
      const g = actx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(mtof(m - 1), t);
      o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.05); // a little slide up into each note
      vib.frequency.value = 6;
      vibAmt.gain.setValueAtTime(0, t);
      vibAmt.gain.linearRampToValueAtTime(mtof(m) * 0.012, t + dur * 0.6); // vibrato blooms on long notes
      vib.connect(vibAmt).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
      g.gain.setValueAtTime(0.05, t + dur * 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(musicAmp);
      o.start(t); vib.start(t);
      o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
    }

    function tick() {
      if (!actx) return;
      if (next < actx.currentTime) next = actx.currentTime + 0.05; // catch up after the tab was hidden
      while (next < actx.currentTime + 0.25) {
        const bar = Math.floor(step / 16) % 4;
        const s = step % 16;
        const pass = Math.floor(step / 64);
        const r = riff[bar][s];
        if (r) {
          if (r.mute) powerChord(musicAmp, E2, next, STEP * 0.8, 0.09);
          else powerChord(musicAmp, E2 + r.n, next, STEP * r.len * 0.95, 0.11);
        }
        if (pass % 2 === 1) {
          const l = lead[bar][s];
          if (l) leadNote(E4 + l.n, next, STEP * l.len * 0.95);
        }
        const d = DRUMS[bar][s];
        if (d === 'k' || d === 'C') kick(musicBus, next, 0.5);
        if (d === 's') { snare(musicBus, next, 0.22); kick(musicBus, next, 0.3); }
        if (d === 'C') noise(musicBus, next, 1.4, 0.07, 'highpass', 5000);
        if (s % 2 === 0 && d !== 'C') noise(musicBus, next, 0.035, 0.035, 'highpass', 8000); // hi-hat
        next += STEP;
        step++;
      }
    }

    return {
      start() {
        if (timer || !actx) return;
        next = actx.currentTime + 0.1;
        step = 0;
        timer = setInterval(tick, 60);
        tick();
      },
      stop() { clearInterval(timer); timer = null; },
    };
  })();


  // ---------- Layout ----------
  const bg = document.createElement('canvas');

  // Space covered by the notch or status bar when the game fills the whole screen (0 in a normal browser).
  const safe = { t: 0, r: 0, l: 0 };
  function readSafeArea() {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;padding:var(--safe-t) var(--safe-r) 0 var(--safe-l)';
    document.body.appendChild(probe);
    const cs = getComputedStyle(probe);
    safe.t = parseFloat(cs.paddingTop) || 0;
    safe.r = parseFloat(cs.paddingRight) || 0;
    safe.l = parseFloat(cs.paddingLeft) || 0;
    probe.remove();
  }

  function resize() {
    readSafeArea();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    // Tall screens (phones held upright) get their own sizing: things are scaled to the width,
    // and the arms reach further up (SY) so the play area fills the screen instead of the bottom quarter.
    const tall = H > W * 1.15;
    if (tall) {
      S = Math.max(0.55, Math.min(W / 560, 1));
      SY = Math.max(S, Math.min((H * 0.5) / 400, S * 2));
    } else {
      // short screens (phones held sideways) use a little more of their height
      S = Math.max(0.5, Math.min(W / 900, H < 600 ? H / 600 : H / 720, 1.4));
      SY = S;
    }

    for (const p of paws) {
      p.baseX = W / 2 + p.side * 250 * S;  // shoulder, just below the screen
      p.baseY = H + 70 * S;
      p.tipX0 = W / 2 + p.side * 175 * S;  // paw tucked in
      p.tipY0 = H - 120 * SY;
      p.tipX1 = W / 2 + p.side * 135 * S;  // paw fully out
      p.tipY1 = H - 400 * SY;
      p.r = 46 * S;
    }
    // Things cross the floor in this band: out of reach of a tucked paw, in reach of a swat.
    laneTop = H - 455 * SY;
    laneBot = H - 345 * SY;
    buildBackground();
  }

  // A seeded random generator, so the floor's cracks are the same every time it's redrawn.
  function seeded(seed) {
    return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  }

  function buildBackground() {
    bg.width = canvas.width;
    bg.height = canvas.height;
    const b = bg.getContext('2d');
    b.setTransform(DPR, 0, 0, DPR, 0, 0);
    const rnd = seeded(666);

    // Base: near-black scorched rock
    b.fillStyle = '#120b0a';
    b.fillRect(0, 0, W, H);

    // Basalt flagstones in offset rows, split by glowing seams of lava
    const sw = 150 * S, sh = 105 * S, gap = 5 * S;
    const slabs = [];
    for (let row = 0, y = -sh * 0.3; y < H + sh; row++, y += sh) {
      const off = (row % 2) * sw * 0.5 - sw * 0.25;
      for (let x = off - sw; x < W + sw; x += sw) {
        const jx = (rnd() - 0.5) * 10 * S, jy = (rnd() - 0.5) * 8 * S;
        slabs.push({ x: x + jx, y: y + jy, w: sw - gap + (rnd() - 0.5) * 14 * S, h: sh - gap + (rnd() - 0.5) * 10 * S, shade: rnd() });
      }
    }
    // lava underneath shows through the gaps
    b.save();
    b.fillStyle = '#ff4a12';
    b.shadowColor = 'rgba(255, 80, 20, 0.9)';
    b.shadowBlur = 14 * S;
    for (const s of slabs) { roundRectPath(b, s.x - gap * 0.6, s.y - gap * 0.6, s.w + gap * 1.2, s.h + gap * 1.2, 6 * S); b.fill(); }
    b.restore();
    for (const s of slabs) {
      const l = 10 + Math.floor(s.shade * 9);
      const g = b.createLinearGradient(s.x, s.y, s.x + s.w * 0.4, s.y + s.h);
      g.addColorStop(0, `rgb(${l + 22}, ${l + 12}, ${l + 10})`);
      g.addColorStop(1, `rgb(${l + 6}, ${l}, ${l})`);
      roundRectPath(b, s.x, s.y, s.w, s.h, 7 * S);
      b.fillStyle = g;
      b.fill();
      b.strokeStyle = 'rgba(0,0,0,0.75)';
      b.lineWidth = 2 * S;
      b.stroke();
      // a lit top edge, as if the lava is glowing up onto it
      b.strokeStyle = 'rgba(255, 110, 40, 0.18)';
      b.lineWidth = 1.5 * S;
      b.beginPath(); b.moveTo(s.x + 6 * S, s.y + s.h - 1.5 * S); b.lineTo(s.x + s.w - 6 * S, s.y + s.h - 1.5 * S); b.stroke();
    }
    // grit: pits and specks on the stone
    for (let i = 0; i < (W * H) / (500 * S); i++) {
      b.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.35)' : 'rgba(255,220,200,0.04)';
      b.fillRect(rnd() * W, rnd() * H, (1 + rnd() * 2) * S, (1 + rnd() * 2) * S);
    }
    // glowing cracks splitting some slabs
    b.save();
    b.lineCap = 'round';
    b.lineJoin = 'round';
    for (const s of slabs) {
      if (rnd() > 0.45) continue;
      let x = s.x + rnd() * s.w, y = s.y + (rnd() < 0.5 ? 0 : s.h);
      const dir = y > s.y + 1 ? -1 : 1;
      b.beginPath();
      b.moveTo(x, y);
      const n = 3 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) {
        x += (rnd() - 0.5) * 34 * S;
        y += dir * (s.h / n) * (0.7 + rnd() * 0.5);
        b.lineTo(Math.min(s.x + s.w, Math.max(s.x, x)), y);
      }
      b.shadowColor = 'rgba(255, 90, 20, 0.9)';
      b.shadowBlur = 10 * S;
      b.strokeStyle = '#ff5a1a';
      b.lineWidth = 2.2 * S;
      b.stroke();
      b.shadowBlur = 0;
      b.strokeStyle = '#ffd27a';
      b.lineWidth = 0.8 * S;
      b.stroke();
    }
    b.restore();

    drawSummoningCircle(b);

    // Heavy vignette: black at the edges, a blood-red haze in between
    const g = b.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.25, W / 2, H * 0.55, Math.max(W, H) * 0.8);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.55, 'rgba(40,4,2,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0.85)');
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);
    // the glow of the pit rising from below, where the paws come from
    const lg = b.createLinearGradient(0, H, 0, H * 0.55);
    lg.addColorStop(0, 'rgba(255, 70, 15, 0.35)');
    lg.addColorStop(1, 'rgba(255, 70, 15, 0)');
    b.fillStyle = lg;
    b.fillRect(0, H * 0.55, W, H * 0.45);
  }

  // ---------- Summoning circle (where the rug used to be) ----------
  function drawSummoningCircle(b) {
    const cx = W / 2;
    const cy = (laneTop + laneBot) / 2 + 30 * SY;
    const rx = Math.min(W * 0.46, 450 * S);
    const ry = Math.min(H * 0.45, 280 * SY);
    const rnd = seeded(13);

    // scorched dark ground inside the circle
    b.save();
    b.beginPath(); b.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    const sg = b.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
    sg.addColorStop(0, 'rgba(40, 6, 4, 0.55)');
    sg.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
    b.fillStyle = sg;
    b.fill();
    b.restore();

    b.save();
    b.lineCap = 'round';
    b.lineJoin = 'round';
    b.shadowColor = 'rgba(255, 40, 10, 0.9)';
    b.shadowBlur = 12 * S;
    b.strokeStyle = 'rgba(210, 30, 12, 0.75)';

    // two rings, with a band of runes between them
    b.lineWidth = 3 * S;
    b.beginPath(); b.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); b.stroke();
    b.lineWidth = 2 * S;
    const ir = 0.86;
    b.beginPath(); b.ellipse(cx, cy, rx * ir, ry * ir, 0, 0, Math.PI * 2); b.stroke();

    const runes = Math.round(28 * Math.min(1, rx / (380 * S)) + 8);
    const rr = (1 + ir) / 2;
    b.lineWidth = 1.6 * S;
    for (let i = 0; i < runes; i++) {
      const a = (i / runes) * Math.PI * 2;
      const px = cx + Math.cos(a) * rx * rr, py = cy + Math.sin(a) * ry * rr;
      const h = Math.min(ry, rx) * (1 - ir) * 0.38;
      b.save();
      b.translate(px, py);
      b.rotate(a + Math.PI / 2);
      b.beginPath();
      // each rune: a stave with two or three random strokes off it
      b.moveTo(0, -h); b.lineTo(0, h);
      const strokes = 2 + Math.floor(rnd() * 2);
      for (let k = 0; k < strokes; k++) {
        const y0 = (rnd() - 0.5) * h * 1.6;
        const sd = rnd() < 0.5 ? -1 : 1;
        b.moveTo(0, y0);
        b.lineTo(sd * h * (0.5 + rnd() * 0.4), y0 + (rnd() - 0.5) * h);
      }
      b.stroke();
      b.restore();
    }

    // a five-pointed star inside the inner ring
    b.lineWidth = 2.4 * S;
    b.strokeStyle = 'rgba(230, 40, 14, 0.6)';
    b.beginPath();
    for (let k = 0; k <= 5; k++) {
      const a = -Math.PI / 2 + ((k * 2) % 5) * (Math.PI * 2 / 5);
      const px = cx + Math.cos(a) * rx * ir * 0.98, py = cy + Math.sin(a) * ry * ir * 0.98;
      if (k === 0) b.moveTo(px, py); else b.lineTo(px, py);
    }
    b.stroke();

    // candles at the five points: wax stubs with small flames
    b.shadowBlur = 0;
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + k * (Math.PI * 2 / 5);
      const px = cx + Math.cos(a) * rx * ir, py = cy + Math.sin(a) * ry * ir;
      b.fillStyle = 'rgba(0,0,0,0.5)';
      b.beginPath(); b.ellipse(px + 3 * S, py + 4 * S, 9 * S, 5 * S, 0, 0, Math.PI * 2); b.fill();
      b.fillStyle = '#d8ccb6';
      b.beginPath(); b.ellipse(px, py, 7 * S, 7 * S, 0, 0, Math.PI * 2); b.fill();
      b.strokeStyle = '#6b5a4a';
      b.lineWidth = 1.2 * S;
      b.stroke();
      const fg = b.createRadialGradient(px, py - 2 * S, 0, px, py - 2 * S, 24 * S);
      fg.addColorStop(0, 'rgba(255, 220, 140, 0.9)');
      fg.addColorStop(0.25, 'rgba(255, 120, 30, 0.45)');
      fg.addColorStop(1, 'rgba(255, 60, 10, 0)');
      b.fillStyle = fg;
      b.beginPath(); b.ellipse(px, py - 2 * S, 24 * S, 24 * S, 0, 0, Math.PI * 2); b.fill();
      b.fillStyle = '#fff1c0';
      b.beginPath(); b.ellipse(px, py - 1 * S, 2.5 * S, 3.5 * S, 0, 0, Math.PI * 2); b.fill();
    }
    b.restore();

    // a few dried blood spatters for grit
    for (let i = 0; i < 6; i++) {
      const a = rnd() * Math.PI * 2, d = 0.3 + rnd() * 0.9;
      const px = cx + Math.cos(a) * rx * d, py = cy + Math.sin(a) * ry * d;
      b.fillStyle = 'rgba(90, 6, 4, 0.45)';
      const big = (6 + rnd() * 10) * S;
      b.beginPath(); b.ellipse(px, py, big, big * 0.8, rnd() * 3, 0, Math.PI * 2); b.fill();
      for (let k = 0; k < 6; k++) {
        const sa = rnd() * Math.PI * 2, sd = big * (1.2 + rnd() * 1.6);
        b.beginPath(); b.ellipse(px + Math.cos(sa) * sd, py + Math.sin(sa) * sd, (1 + rnd() * 2.5) * S, (1 + rnd() * 2.5) * S, 0, 0, Math.PI * 2); b.fill();
      }
    }
  }

  // ---------- Paws ----------
  function pawTip(p) {
    const e = easeOut(p.ext);
    return { x: lerp(p.tipX0, p.tipX1, e), y: lerp(p.tipY0, p.tipY1, e) };
  }

  function pawActive(p) {
    return (p.phase === 'out' && p.ext > 0.4) || p.phase === 'hold';
  }

  function swat(p) {
    if (state === 'play' && p.phase !== 'idle' && !p.hit) whiff();
    p.from = p.ext;
    p.phase = 'out';
    p.t = 0;
    p.hit = false;
    p.flash = 0.25;
  }

  function updatePaw(p, dt) {
    p.t += dt;
    p.flash = Math.max(0, p.flash - dt);
    if (p.phase === 'out') {
      p.ext = p.from + (1 - p.from) * Math.min(1, p.t / OUT_T);
      if (p.t >= OUT_T) { p.phase = 'hold'; p.t = 0; p.ext = 1; }
    } else if (p.phase === 'hold') {
      if (p.t >= HOLD_T) { p.phase = 'back'; p.t = 0; }
    } else if (p.phase === 'back') {
      p.ext = 1 - Math.min(1, p.t / BACK_T);
      if (p.t >= BACK_T) {
        p.phase = 'idle';
        p.ext = 0;
        if (state === 'play' && !p.hit) whiff();
      }
    }
  }

  // A swat that hit nothing ends the combo, but costs nothing else.
  function whiff() {
    combo = 0;
  }

  // ---------- Game flow ----------
  function startGame() {
    state = 'play';
    paused = false;
    score = 0;
    lives = MAX_LIVES;
    combo = 0;
    bestCombo = 0;
    newBest = false;
    gameTime = 0;
    timeLeft = DIFFS[diff].timer;
    immuneT = 0;
    best = loadBest(diff);
    spawnT = 0.6;
    countdown = COUNTDOWN_T;
    stats = { caught: 0, escaped: 0, stings: 0 };
    seenThisGame = new Set();
    objs = [];
    particles = [];
    floaters = [];
    const d = DIFFS[diff];
    announce(`Get ready. Playing as ${CATS[catIndex].name} on ${d.name}. ${d.timer ? 'You have 2 minutes.' : 'You have 9 lives.'} Press 1 or left arrow for your left paw, 0 or right arrow for your right paw.`);
  }

  function endGame() {
    state = 'over';
    overT = 0;
    immuneT = 0;
    if (score > best) {
      best = score;
      newBest = true;
      localStorage.setItem('keecatch2-best-' + diff, String(best));
    }
    showGameOver();
    const timesUp = DIFFS[diff].timer && lives > 0;
    announce(`${timesUp ? "Time's up" : 'Game over'}. You scored ${score} points.${newBest ? ' New best score!' : ''}`, true);
  }

  // Gets harder over time: more things, faster, and more bees.
  function spawnInterval() { return Math.max(diff === 'easy' ? 0.65 : 0.5, 1.45 - gameTime * 0.012); }
  function speedMul() { return Math.min(DIFFS[diff].speedCap, 1 + gameTime / 80); }

  const onScreen = (type) => objs.some((o) => o.type === type);

  function pickType() {
    const t = gameTime;
    const d = DIFFS[diff];
    const weights = {
      mouse: 4,
      yarn: t < 30 ? 4 : 2.5,
      butterfly: t < 8 ? 0.6 : 2,
      fly: t < 20 ? 0 : 1.4,
      bee: !d.bees || t < 10 ? 0 : Math.min(3, 1 + t / 30),
      // rare helpers in Medium: brass knuckles (only when not already immune), snacks (only when a life is missing)
      knuckles: d.pickups && t > 12 && immuneT <= 0 && !onScreen('knuckles') ? 0.35 : 0,
      snack: d.pickups && t > 15 && lives < MAX_LIVES && !onScreen('snack') ? 0.2 : 0,
    };
    if (state !== 'play') { weights.bee = 0.8; weights.knuckles = 0; weights.snack = 0; } // landing-page parade
    let total = 0;
    for (const k in weights) total += weights[k];
    let roll = Math.random() * total;
    for (const k in weights) { roll -= weights[k]; if (roll <= 0) return k; }
    return 'mouse';
  }

  function spawn() {
    const type = pickType();
    const def = TYPES[type];
    const dir = Math.random() < 0.5 ? 1 : -1;
    const r = def.r * S;
    const y = rand(laneTop, laneBot);
    const mul = state === 'play' ? speedMul() : 0.8;
    const speed = rand(def.speed[0], def.speed[1]) * S * mul;
    objs.push({
      type, def, dir, r, y, baseY: y,
      x: dir > 0 ? -r * 3 : W + r * 3,
      vx: speed * dir,
      t: Math.random() * 10,
      color: def.colors ? pick(def.colors) : null,
      dead: false,
      label: null,
    });
    const o = objs[objs.length - 1];
    const LABELS = { bee: "Hellfire bee: don't swat!", knuckles: 'Swat to grab: bee-proof!', snack: 'Bone: swat for +1 life' };
    if (state === 'play' && LABELS[type] && !seenThisGame.has(type)) {
      seenThisGame.add(type);
      o.label = LABELS[type];
      announce(type === 'bee' ? "Here comes a hellfire bee. Don't swat it!" : type === 'knuckles' ? 'Spiked brass knuckles are coming. Swat them to be bee-proof.' : 'A bone is coming. Swat it for an extra life.');
    }
  }

  function burst(x, y, colors, n = 14, power = 260) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = rand(0.3, 1) * power * S;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rand(0.35, 0.7), color: pick(colors), size: rand(3, 7) * S });
    }
  }

  function floater(str, x, y, color, size = 30) {
    floaters.push({ str, x, y, color, size, life: 0, max: 0.9 });
  }

  function loseLife(reason) {
    lives -= 1;
    combo = 0;
    if (lives <= 0) { lives = 0; endGame(); return; }
    announce(`${reason}. ${lives} ${lives === 1 ? 'life' : 'lives'} left.`, true);
  }

  function caught(o) {
    if (o.type === 'knuckles') {
      immuneT = IMMUNE_T;
      burst(o.x, o.y, ['#f5d77a', '#d4a637', '#ff6a1f', '#ffffff'], 22, 320);
      floater('Brass knuckles!', o.x, o.y - 30 * S, '#ffd166', 34);
      floater('Bees can\'t hurt you', o.x, o.y + 6 * S, '#fff1c2', 20);
      announce('Bee-proof for 5 seconds!', true);
      return;
    }
    if (o.type === 'snack') {
      lives = Math.min(MAX_LIVES, lives + 1);
      burst(o.x, o.y, ['#efe4d2', '#a3170b', '#7a3a20'], 18, 280);
      floater('Feast! +1 life', o.x, o.y - 30 * S, '#ffb08a', 32);
      announce(`Feast! Extra life. ${lives} lives.`, true);
      return;
    }
    if (o.def.bad && immuneT > 0) {
      // with brass knuckles on, a bee is just more points
      combo += 1;
      bestCombo = Math.max(bestCombo, combo);
      const pts = 20 * comboMult();
      score += pts;
      addShake(0.15);
      stats.caught += 1;
      burst(o.x, o.y, ['#ff8a1a', '#111', '#ffd166'], 18, 300);
      floater('CRUSHED! +' + pts, o.x, o.y - 30 * S, '#ffd166', 36);
      return;
    }
    if (o.def.bad) {
      addShake(0.35);
      stats.stings += 1;
      burst(o.x, o.y, ['#ff8a1a', '#111', '#ff3b1f'], 18, 300);
      floater('BURNED!', o.x, o.y - 30 * S, '#ff6a4a', 40);
      loseLife('Burned by a hellfire bee');
      return;
    }
    combo += 1;
    stats.caught += 1;
    bestCombo = Math.max(bestCombo, combo);
    const mult = comboMult();
    if (combo > 0 && combo % 5 === 0) announce(`${combo} in a row! Points times ${mult}.`);
    const pts = o.def.pts * mult;
    score += pts;
    const colors = {
      mouse: ['#6b5a55', '#a3170b', '#ff3b1f', '#2a1a18'],
      yarn: [o.color, '#efe4d2', '#ffd27a'],
      butterfly: [o.color, '#1a0f12', '#ff4a3a'],
      fly: ['#222', '#9aa58a', '#ff3b1f'],
    }[o.type];
    burst(o.x, o.y, colors);
    floater('+' + pts, o.x, o.y - 30 * S, mult > 1 ? '#ffb347' : '#fff1dc', mult > 1 ? 36 : 30);
  }

  function comboMult() { return Math.min(5, 1 + Math.floor(combo / 5)); }

  // ---------- Update ----------
  function update(dt) {
    clock += dt;
    for (const p of paws) updatePaw(p, dt);
    if (paused || menuOpen) return;

    if (state === 'over') overT += dt;

    // Spawning: real game while playing, a gentle parade behind the landing page.
    if (state === 'play' && countdown > 0) {
      countdown = Math.max(0, countdown - dt);
      if (countdown === 0) announce('Go!');
    }
    spawnT -= dt;
    if (spawnT <= 0 && !(state === 'play' && countdown > 0) && state !== 'landing') {
      if (state === 'play') {
        spawn();
        if (gameTime > 25 && Math.random() < 0.25) spawn();
        spawnT = spawnInterval();
      } else if (state === 'landing') {
        spawn();
        spawnT = 1.6;
      } else {
        spawnT = 1;
      }
    }
    if (state === 'play' && countdown === 0) {
      gameTime += dt;
      const wasImmune = immuneT > 0;
      immuneT = Math.max(0, immuneT - dt);
      if (wasImmune && immuneT === 0) announce('Bee-proof is over. Watch out for bees!', true);
      if (DIFFS[diff].timer) {
        const secsBefore = Math.ceil(timeLeft);
        timeLeft -= dt;
        const secs = Math.ceil(timeLeft);
        if (secs !== secsBefore && (secs === 60 || secs === 30 || secs === 10)) announce(`${secs} seconds left.`);
        if (timeLeft <= 0) { timeLeft = 0; endGame(); }
      }
    }

    for (const o of objs) {
      o.t += dt;
      o.x += o.vx * dt;
      if (o.def.pickup) o.y = o.baseY + Math.sin(o.t * 2.2) * 10 * S;
      if (o.type === 'butterfly') o.y = o.baseY + Math.sin(o.t * 2.6) * 32 * S;
      else if (o.type === 'fly') o.y = o.baseY + Math.sin(o.t * 9) * 16 * S + Math.sin(o.t * 3.1) * 10 * S;
      else if (o.type === 'bee') o.y = o.baseY + Math.sin(o.t * 5) * 10 * S;
      else if (o.type === 'mouse') o.y = o.baseY + Math.sin(o.t * 1.7) * 8 * S;
    }

    if (state === 'play') {
      for (const p of paws) {
        if (!pawActive(p)) continue;
        const tip = pawTip(p);
        for (const o of objs) {
          if (o.dead) continue;
          if (Math.hypot(o.x - tip.x, o.y - tip.y) < 58 * S + o.r * 0.7) {
            o.dead = true;
            p.hit = true;
            caught(o);
            if (state !== 'play') break;
          }
        }
      }
    }

    for (const o of objs) {
      if (o.dead) continue;
      const gone = o.dir > 0 ? o.x > W + o.r * 3 : o.x < -o.r * 3;
      if (!gone) continue;
      o.dead = true;
      if (state === 'play' && !o.def.bad && !o.def.pickup) {
        stats.escaped += 1;
        const ex = o.dir > 0 ? W - 70 * S : 70 * S;
        if (DIFFS[diff].escapeHurts) {
          floater('escaped!', ex, o.y, '#ff8a6a', 26);
          addShake(0.15);
          loseLife(`A ${({ mouse: 'hell rat', yarn: 'burning skull', butterfly: 'bat', fly: 'fly' })[o.type] || o.type} got away`);
        } else {
          floater('missed', ex, o.y, 'rgba(230, 210, 195, 0.85)', 20); // no penalty, but you can tell
        }
      }
    }
    objs = objs.filter((o) => !o.dead);

    for (const pt of particles) {
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.9;
      pt.vy *= 0.9;
    }
    particles = particles.filter((pt) => pt.life < pt.max);

    for (const f of floaters) { f.life += dt; f.y -= 50 * S * dt; }
    floaters = floaters.filter((f) => f.life < f.max);

    shake = Math.max(0, shake - dt);
  }

  // ---------- Drawing: things that crawl out of the pit ----------
  // Glowing eyes: a soft halo plus a hot center, used by every creature.
  function glowEye(x, y, r, color) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = r * 4;
    ell(x, y, r, r, color);
    ctx.restore();
    ell(x + r * 0.2, y - r * 0.2, r * 0.4, r * 0.4, '#fff3d0');
  }

  // Hell rat (the "mouse"): mangy, scarred, red eyes, bony tail.
  function drawMouse(o) {
    const wig = Math.sin(o.t * 14) * 8;
    ctx.lineCap = 'round';
    // segmented, bony tail
    ctx.strokeStyle = '#2a1a18';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.bezierCurveTo(-45, wig, -58, -wig, -80, wig * 0.6);
    ctx.stroke();
    ctx.strokeStyle = '#b39a8c';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([5, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    // clawed feet
    const step = Math.sin(o.t * 22) * 4;
    for (const [fx, fy] of [[14, -15], [14, 15], [-14, -16], [-14, 16]]) {
      ell(fx + (fy > 0 ? step : -step), fy, 5.5, 3.5, '#8a6a64', '#1a0f0e', 1.2);
    }
    // body with ragged fur along the spine
    ell(0, 0, 31, 19, '#4e423f', '#0d0606', 2.5);
    ctx.fillStyle = '#2c2321';
    ctx.beginPath();
    ctx.moveTo(-24, -4);
    for (let i = 0; i <= 8; i++) ctx.lineTo(-24 + i * 6, (i % 2 ? -10 : -3));
    ctx.lineTo(24, 2);
    ctx.lineTo(-24, 4);
    ctx.closePath();
    ctx.fill();
    // a pink scar across the back
    ctx.strokeStyle = '#b3534a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(4, -6); ctx.stroke();
    for (const k of [-6, -1, 4]) { ctx.beginPath(); ctx.moveTo(k - 4, 1 - k * 0.6); ctx.lineTo(k + 2, 5 - k * 0.6); ctx.stroke(); }
    // head
    ell(26, 0, 16, 12, '#4e423f', '#0d0606', 2.5);
    for (const sy of [-1, 1]) {
      // ears: one torn
      ell(18, 13 * sy, 8.5, 8.5, '#4e423f', '#0d0606', 2);
      ell(18, 13 * sy, 4.5, 4.5, '#7a3a3a');
      glowEye(31, 5 * sy, 2.6, '#ff2a1a');
    }
    ctx.fillStyle = '#120b0a'; // the torn notch
    ctx.beginPath(); ctx.moveTo(14, -21); ctx.lineTo(19, -15); ctx.lineTo(23, -22); ctx.closePath(); ctx.fill();
    ell(42, 0, 3.2, 3.2, '#8a3a3a');
    // two yellow fangs
    ctx.fillStyle = '#e6d6a8';
    for (const sy of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(38, 1.5 * sy); ctx.lineTo(44, 2.5 * sy); ctx.lineTo(39, 4 * sy); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(200, 180, 170, 0.5)';
    ctx.lineWidth = 1;
    for (const sy of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(38, 2 * sy); ctx.lineTo(51, 9 * sy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(38, 3 * sy); ctx.lineTo(48, 15 * sy); ctx.stroke();
    }
  }

  // Burning skull (the "yarn ball"): flames stream out behind it, colored by o.color.
  function drawYarn(o) {
    const r = 24;
    // flames trailing behind
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const f = (o.t * 3 + i * 0.37) % 1;
      const fx = -r * 0.3 - f * 52;
      const fy = Math.sin(o.t * 9 + i * 1.7) * 7 * f - 4;
      const fr = (1 - f) * 16 + 5;
      ctx.globalAlpha = (1 - f) * 0.75;
      ell(fx, fy, fr * 1.3, fr, o.color);
      ctx.globalAlpha = (1 - f) * 0.6;
      ell(fx + 4, fy, fr * 0.6, fr * 0.45, '#ffe9a8');
    }
    ctx.restore();
    // halo
    ctx.save();
    ctx.shadowColor = o.color;
    ctx.shadowBlur = 22;
    // cranium and jaw
    ell(-2, -3, r, r * 0.92, '#e9dcc4', '#2a1d16', 2.5);
    ctx.restore();
    ell(-2, -3, r, r * 0.92, null, '#2a1d16', 2.5);
    roundRectPath(ctx, 4, 6, 20, 15, 5);
    ctx.fillStyle = '#d6c6aa';
    ctx.fill();
    ctx.strokeStyle = '#2a1d16';
    ctx.lineWidth = 2;
    ctx.stroke();
    // teeth
    ctx.strokeStyle = '#3a2a20';
    ctx.lineWidth = 1.3;
    for (const tx of [9, 13.5, 18]) { ctx.beginPath(); ctx.moveTo(tx, 10); ctx.lineTo(tx, 20); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(5, 14); ctx.lineTo(23, 14); ctx.stroke();
    // cracks
    ctx.beginPath(); ctx.moveTo(-14, -20); ctx.lineTo(-8, -12); ctx.lineTo(-12, -5); ctx.stroke();
    // seen in profile: one deep eye socket with fire inside, a heavy brow,
    // a cheekbone ridge and the nasal cavity at the front
    ctx.fillStyle = '#0d0606';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.quadraticCurveTo(2, -17, 9, -16);
    ctx.quadraticCurveTo(16, -15, 15, -7);
    ctx.quadraticCurveTo(14, 0, 7, 0);
    ctx.quadraticCurveTo(0, 0, 0, -9);
    ctx.closePath();
    ctx.fill();
    glowEye(8.5, -8, 3, o.color);
    ctx.strokeStyle = '#2a1d16';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-3, -17); ctx.quadraticCurveTo(8, -22, 18, -15); ctx.stroke(); // brow
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-6, 3); ctx.quadraticCurveTo(4, 6, 14, 3); ctx.stroke();      // cheekbone
    ctx.fillStyle = '#0d0606';
    ctx.beginPath(); ctx.moveTo(22, -1); ctx.lineTo(17, -6); ctx.lineTo(17, 3); ctx.closePath(); ctx.fill();
  }

  // Bat (the "butterfly"): leathery wings with scalloped edges.
  function drawButterfly(o) {
    ctx.save();
    ctx.scale(1.3, 1.3); // bats read best a bit bigger than the butterflies were
    const flap = 0.3 + 0.7 * Math.abs(Math.sin(o.t * 9));
    for (const sy of [-1, 1]) {
      ctx.save();
      ctx.scale(1, sy * flap);
      ctx.beginPath();
      ctx.moveTo(8, -3);
      ctx.quadraticCurveTo(14, -24, 4, -36);
      // scalloped trailing edge, from the wing tip back to the body
      ctx.quadraticCurveTo(-2, -24, -8, -28);
      ctx.quadraticCurveTo(-11, -17, -18, -20);
      ctx.quadraticCurveTo(-18, -9, -24, -8);
      ctx.lineTo(-8, -3);
      ctx.closePath();
      ctx.fillStyle = o.color;
      ctx.fill();
      ctx.strokeStyle = '#e07a6a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // finger bones
      ctx.strokeStyle = 'rgba(15, 5, 5, 0.75)';
      ctx.lineWidth = 1.4;
      for (const [ex, ey] of [[4, -36], [-8, -28], [-18, -20]]) {
        ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(ex, ey); ctx.stroke();
      }
      ctx.restore();
    }
    // body, ears, eyes, fangs
    ell(0, 0, 13, 7, '#1d1414', '#e07a6a', 1.2);
    ell(12, 0, 6.5, 6, '#1d1414');
    ctx.fillStyle = '#1d1414';
    for (const sy of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(12, 3 * sy); ctx.lineTo(10, 11 * sy); ctx.lineTo(15, 5 * sy); ctx.closePath(); ctx.fill();
      glowEye(15, 2.6 * sy, 1.5, '#ff2a1a');
    }
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath(); ctx.moveTo(17.5, -1.5); ctx.lineTo(21, -0.8); ctx.lineTo(17.5, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(17.5, 1.5); ctx.lineTo(21, 0.8); ctx.lineTo(17.5, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Fly: fat carrion fly with a green-black sheen and red eyes.
  function drawFly(o) {
    const flap = 0.4 + 0.6 * Math.abs(Math.sin(o.t * 40));
    for (const sy of [-1, 1]) ell(-3, 9 * sy * flap, 11, 5, 'rgba(190,200,170,0.45)', 'rgba(160,180,140,0.7)', 1);
    ell(0, 0, 10.5, 6.5, '#1f2a1a', '#8fa77a', 1.2);
    ell(-3, -2, 5, 2, 'rgba(160, 220, 120, 0.35)');
    ell(9, 0, 5.5, 5.5, '#1a1a14', '#8fa77a', 1);
    glowEye(11, -3.5, 2.6, '#ff2a1a');
    glowEye(11, 3.5, 2.6, '#ff2a1a');
  }

  // Hellfire bee: molten orange with black bands, little horns and a burning stinger.
  function drawBee(o) {
    const flap = 0.4 + 0.6 * Math.abs(Math.sin(o.t * 32));
    // fiery aura so it reads as danger
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(o.t * 10);
    ell(0, 0, 32, 23, '#ff3b1f');
    ctx.restore();
    for (const sy of [-1, 1]) ell(-2, 14 * sy * flap, 13, 8, 'rgba(255,170,90,0.55)', 'rgba(255,90,30,0.8)', 1.2);
    ctx.fillStyle = '#0d0606';
    ctx.beginPath(); ctx.moveTo(-19, -3.5); ctx.lineTo(-31, 0); ctx.lineTo(-19, 3.5); ctx.closePath(); ctx.fill();
    ell(-31, 0, 2.6, 2.6, '#ffd27a');
    ctx.save();
    ctx.shadowColor = '#ff6a1f';
    ctx.shadowBlur = 14;
    ell(0, 0, 21, 14, '#ff8a1a');
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, 21, 14, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#120808';
    ctx.fillRect(-14, -15, 6, 30);
    ctx.fillRect(-2, -15, 6, 30);
    ell(4, -6, 12, 3.5, 'rgba(255, 240, 170, 0.45)');
    ctx.restore();
    ell(0, 0, 21, 14, null, '#120808', 2);
    ell(20, 0, 9, 9, '#1a0d0d');
    // horns
    ctx.fillStyle = '#d8ccb6';
    for (const sy of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(19, 5 * sy); ctx.quadraticCurveTo(26, 14 * sy, 31, 13 * sy); ctx.lineTo(23, 7 * sy); ctx.closePath(); ctx.fill();
    }
    glowEye(25, -3.5, 2.2, '#ffd23a');
    glowEye(25, 3.5, 2.2, '#ffd23a');
  }

  // Pickups pulse with a glow so they stand out.
  function pickupGlow(o, color) {
    const pulse = 0.5 + 0.5 * Math.sin(o.t * 6);
    ell(0, 2, 42 + pulse * 6, 34 + pulse * 6, color);
    const a = 0.4 + 0.6 * pulse;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fff3d0';
    for (const [sx, sy, s] of [[30, -24, 6], [-32, 18, 4.5]]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy - s); ctx.lineTo(sx + s * 0.3, sy - s * 0.3); ctx.lineTo(sx + s, sy);
      ctx.lineTo(sx + s * 0.3, sy + s * 0.3); ctx.lineTo(sx, sy + s); ctx.lineTo(sx - s * 0.3, sy + s * 0.3);
      ctx.lineTo(sx - s, sy); ctx.lineTo(sx - s * 0.3, sy - s * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Spiked brass knuckles.
  function drawKnuckles(o) {
    pickupGlow(o, 'rgba(255, 190, 70, 0.3)');
    // grip
    ctx.beginPath();
    ctx.moveTo(-30, 6);
    ctx.quadraticCurveTo(0, 2, 30, 6);
    ctx.quadraticCurveTo(35, 15, 22, 23);
    ctx.quadraticCurveTo(0, 31, -22, 23);
    ctx.quadraticCurveTo(-35, 15, -30, 6);
    ctx.closePath();
    ctx.fillStyle = '#c99a2e';
    ctx.fill();
    ctx.strokeStyle = '#3a2a08';
    ctx.lineWidth = 2;
    ctx.stroke();
    ell(0, 16, 16, 3, 'rgba(255,240,180,0.45)');
    for (let i = 0; i < 4; i++) {
      const x = -21 + i * 14;
      // a spike on top of each ring
      ctx.beginPath();
      ctx.moveTo(x - 4.5, -14); ctx.lineTo(x, -27); ctx.lineTo(x + 4.5, -14); ctx.closePath();
      ctx.fillStyle = '#e8ecef';
      ctx.fill();
      ctx.strokeStyle = '#2a2a30';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, -7, 8.5, 0, Math.PI * 2);
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#3a2a08';
      ctx.stroke();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#e0b445';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, -7, 8.5, Math.PI * 1.1, Math.PI * 1.6);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,250,220,0.9)';
      ctx.stroke();
    }
  }

  // Bone with meat on it (the "snack").
  function drawSnack(o) {
    pickupGlow(o, 'rgba(255, 90, 60, 0.28)');
    // bone knobs at each end
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) ell(sx * 27, sy * 5, 6, 6, '#efe4d2', '#3a2a20', 2);
    }
    roundRectPath(ctx, -27, -4.5, 54, 9, 4);
    ctx.fillStyle = '#efe4d2';
    ctx.fill();
    ctx.strokeStyle = '#3a2a20';
    ctx.lineWidth = 2;
    ctx.stroke();
    // a hunk of raw meat in the middle
    ctx.beginPath();
    ctx.moveTo(-15, -6);
    ctx.bezierCurveTo(-12, -17, 10, -16, 15, -8);
    ctx.bezierCurveTo(19, 0, 14, 13, 2, 13);
    ctx.bezierCurveTo(-10, 14, -18, 4, -15, -6);
    ctx.closePath();
    ctx.fillStyle = '#9a1c14';
    ctx.fill();
    ctx.strokeStyle = '#3a0805';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 190, 170, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.quadraticCurveTo(0, -2, 8, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 4); ctx.quadraticCurveTo(2, 7, 9, 2); ctx.stroke();
    ell(-4, -9, 6, 2.5, 'rgba(255,255,255,0.25)');
  }

  const DRAWERS = { mouse: drawMouse, yarn: drawYarn, butterfly: drawButterfly, fly: drawFly, bee: drawBee, knuckles: drawKnuckles, snack: drawSnack };
  const FLIES = { butterfly: true, fly: true, bee: true };

  function drawObject(o) {
    // shadow: flying things cast it further away
    const lift = FLIES[o.type] ? 22 * S : 5 * S;
    ell(o.x + lift * 0.4, o.y + lift, o.r * 0.9, o.r * 0.4, 'rgba(0,0,0,0.5)');
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(S * o.dir, S);
    DRAWERS[o.type](o);
    ctx.restore();
    if (o.label) {
      const ls = Math.max(15, 18 * S);
      ctx.font = `bold ${ls}px ${UI_FONT}`;
      const half = ctx.measureText(o.label).width / 2 + 12;
      const lx = Math.min(W - half, Math.max(half, o.x)); // keep the label on screen while the thing walks in
      text(o.label, lx, o.y - o.r - 26 * S, ls, o.def.bad ? '#ff8a6a' : '#ffcf6a');
    }
  }

  // ---------- Drawing: the paws ----------
  // Fur markings on the arm, drawn while the arm shape is the clip. The paw tip is at (0, -len).
  function drawArmPattern(cat, aw, len, R) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (cat.pattern === 'swirl') {
      // classic tabby swirls: a curl with a curved band beneath it, alternating sides
      const step = cat.swirlStep;
      const big = step / 44;
      ctx.strokeStyle = cat.swirl;
      for (let i = 0, y = -len + R * 1.3; y < 90; y += step, i++) {
        const sx = (i % 2 ? 1 : -1) * aw * 0.17;
        ctx.lineWidth = 6.5 * Math.max(0.8, big);
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 3.1; a += 0.18) {
          const r = (2 + a * 2.9) * big;
          const px = sx + Math.cos(a + i * 1.3) * r;
          const py = y + Math.sin(a + i * 1.3) * r * 0.8;
          if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.lineWidth = 7 * Math.max(0.8, big);
        ctx.beginPath();
        ctx.moveTo(-aw / 2 - 4, y + step * 0.42);
        ctx.bezierCurveTo(-aw * 0.15, y + step * 0.62, aw * 0.15, y + step * 0.3, aw / 2 + 4, y + step * 0.5);
        ctx.stroke();
      }
    } else if (cat.pattern === 'tortie') {
      // tortoiseshell: black fur with orange and brown patches
      for (const s of TORTIE_SPOTS) {
        const y = -len + s.d;
        if (y > 90) continue;
        ctx.beginPath();
        ctx.ellipse(s.x * aw, y, s.rx, s.ry, s.rot, 0, Math.PI * 2);
        ctx.fillStyle = cat.blotches[s.c];
        ctx.fill();
      }
    } else if (cat.pattern === 'tuxedo') {
      // black arm with a white sock that ends in a soft, fluffy edge
      const sockEnd = -len + R * 1.05;
      ctx.fillStyle = cat.paw;
      ctx.beginPath();
      ctx.moveTo(-aw / 2 - 4, -len - R);
      ctx.lineTo(aw / 2 + 4, -len - R);
      ctx.lineTo(aw / 2 + 4, sockEnd);
      const teeth = 7;
      for (let k = teeth; k >= 0; k--) {
        const tx = -aw / 2 - 4 + ((aw + 8) * k) / teeth;
        ctx.lineTo(tx, sockEnd + (k % 2 ? 9 : 0));
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // Wispy tufts sticking out of the arm's sides, for medium-hair cats.
  function drawArmTufts(cat, aw, len, R) {
    for (const side of [-1, 1]) {
      for (let y = -len + R * 0.4, k = 0; y < 90; y += 13, k++) {
        const white = cat.pattern === 'tuxedo' && y < -len + R * 1.05;
        const out = 5 + (k % 3) * 2.5;
        ctx.beginPath();
        ctx.moveTo(side * (aw / 2 - 4), y - 2);
        ctx.quadraticCurveTo(side * (aw / 2 + out * 0.6), y + 2, side * (aw / 2 + out), y + 10);
        ctx.lineTo(side * (aw / 2 - 4), y + 12);
        ctx.closePath();
        ctx.fillStyle = white ? cat.paw : cat.arm;
        ctx.fill();
        ctx.strokeStyle = cat.outline;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  // A studded leather wristband with steel spikes, worn by every cat. Heavy metal.
  function drawSpikedCuff(aw, len, R) {
    const cy = -len + R * 1.75, ch = R * 0.62;
    const x0 = -aw / 2 - 3, w = aw + 6;
    // spikes poking out of both sides
    for (const side of [-1, 1]) {
      for (const k of [-0.28, 0.28]) {
        const y = cy + k * ch;
        ctx.beginPath();
        ctx.moveTo(side * (aw / 2 + 1), y - 6);
        ctx.lineTo(side * (aw / 2 + 17), y);
        ctx.lineTo(side * (aw / 2 + 1), y + 6);
        ctx.closePath();
        ctx.fillStyle = '#c9cfd4';
        ctx.fill();
        ctx.strokeStyle = '#101014';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(side * (aw / 2 + 2), y - 2); ctx.lineTo(side * (aw / 2 + 13), y); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    roundRectPath(ctx, x0, cy - ch / 2, w, ch, 5);
    const g = ctx.createLinearGradient(0, cy - ch / 2, 0, cy + ch / 2);
    g.addColorStop(0, '#2e2424');
    g.addColorStop(1, '#0d0909');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();
    // stitching and a row of pyramid studs
    ctx.strokeStyle = 'rgba(180, 160, 150, 0.45)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const k of [-0.36, 0.36]) { ctx.beginPath(); ctx.moveTo(x0 + 3, cy + k * ch); ctx.lineTo(x0 + w - 3, cy + k * ch); ctx.stroke(); }
    ctx.setLineDash([]);
    const studs = 4;
    for (let i = 0; i < studs; i++) {
      const sx = x0 + (w * (i + 0.5)) / studs, s = ch * 0.2;
      ctx.beginPath();
      ctx.moveTo(sx, cy - s); ctx.lineTo(sx + s, cy); ctx.lineTo(sx, cy + s); ctx.lineTo(sx - s, cy); ctx.closePath();
      ctx.fillStyle = '#b8bec4';
      ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx, cy - s); ctx.lineTo(sx - s, cy); ctx.lineTo(sx, cy); ctx.closePath();
      ctx.fillStyle = '#f2f5f7';
      ctx.fill();
    }
  }

  // One cat leg and paw, pointing up, in "paw units": the paw is centered at (0, -len), R is its size.
  // ext (0 to 1) is how far the paw is swung out; claws show when it's out.
  function drawLimb(cat, len, R, ext, withShadow) {
    const aw = R * 1.55;

    if (withShadow) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRectPath(ctx, -aw / 2 + 10, -len + 4, aw, len + 80, aw / 2);
      ctx.fill();
      ell(10, -len + 8, R * 1.1, R * 0.95, 'rgba(0,0,0,0.45)');
    }

    if (cat.fluffy) drawArmTufts(cat, aw, len, R);

    // arm
    roundRectPath(ctx, -aw / 2, -len, aw, len + 80, aw / 2);
    ctx.fillStyle = cat.arm;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawArmPattern(cat, aw, len, R);
    ctx.restore();
    roundRectPath(ctx, -aw / 2, -len, aw, len + 80, aw / 2);
    ctx.strokeStyle = cat.outline;
    ctx.lineWidth = 3;
    ctx.stroke();

    drawSpikedCuff(aw, len, R);

    // claws come out when the paw is swatting
    const toes = [[-0.62, -0.55], [-0.22, -0.8], [0.22, -0.8], [0.62, -0.55]];
    const claw = Math.max(0, (ext - 0.35) / 0.65);
    if (claw > 0) {
      ctx.fillStyle = '#d7dde2'; // steel claws
      ctx.strokeStyle = '#1a1a20';
      ctx.lineWidth = 1.2;
      for (const [tx, ty] of toes) {
        const cx = tx * R, cy = -len + ty * R - R * 0.22;
        const l = 17 * claw;
        ctx.beginPath();
        ctx.moveTo(cx - 3.5, cy);
        ctx.quadraticCurveTo(cx + 1, cy - l * 0.7, cx + tx * 4, cy - l);
        ctx.lineTo(cx + 3.5, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // fluffy cats get tufts of fur poking out around the paw
    if (cat.fluffy) {
      ctx.fillStyle = cat.paw;
      ctx.strokeStyle = cat.outline;
      ctx.lineWidth = 1.5;
      for (const a of [-0.15, 0.25, 0.65, Math.PI - 0.65, Math.PI - 0.25, Math.PI + 0.15]) {
        const ex = Math.cos(a) * R * 1.05, ey = -len + Math.sin(a) * R * 0.92;
        const ox = Math.cos(a) * 8, oy = Math.sin(a) * 8;
        ctx.beginPath();
        ctx.moveTo(ex - oy * 0.5, ey + ox * 0.5);
        ctx.lineTo(ex + ox, ey + oy);
        ctx.lineTo(ex + oy * 0.5, ey - ox * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // paw and toes
    const pawColor = cat.paw;
    ell(0, -len, R * 1.05, R * 0.92, pawColor, cat.outline, 3);
    for (const [tx, ty] of toes) ell(tx * R, -len + ty * R, R * 0.31, R * 0.28, pawColor, cat.outline, 2.5);
    ell(0, -len + R * 0.15, R * 0.75, R * 0.55, pawColor);
    if (cat.pattern === 'tortie') {
      // a couple of patches on the paw itself
      ell(-R * 0.35, -len + R * 0.2, R * 0.38, R * 0.26, cat.blotches[0]);
      ell(R * 0.45, -len - R * 0.15, R * 0.2, R * 0.16, cat.blotches[2]);
      ell(R * 0.22, -len - R * 0.72, R * 0.2, R * 0.16, cat.blotches[0]);
    }
    if (cat.pattern === 'swirl' && !cat.mittens) {
      // faint tabby ticking on the top of the paw
      ctx.strokeStyle = cat.swirl;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const dx of [-0.3, 0, 0.3]) {
        ctx.beginPath();
        ctx.moveTo(dx * R, -len + R * 0.45);
        ctx.lineTo(dx * R * 1.15, -len + R * 0.05);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawPaw(p) {
    const tip = pawTip(p);
    const dx = tip.x - p.baseX, dy = tip.y - p.baseY;
    ctx.save();
    ctx.translate(p.baseX, p.baseY);
    ctx.rotate(Math.atan2(dx, -dy));
    ctx.scale(S, S);
    drawLimb(CATS[catIndex], Math.hypot(dx, dy) / S, p.r / S, p.ext, true);
    ctx.restore();

    // golden glow around the paws while the brass knuckles are on
    if (immuneT > 0 && state === 'play') {
      const fade = immuneT < 1.5 && !reduceMotion ? 0.6 + 0.4 * Math.sin(clock * 7) : 1; // gently pulses when about to run out (about 1 a second)
      ctx.save();
      ctx.globalAlpha = 0.85 * fade;
      ctx.shadowColor = '#ff8a1a';
      ctx.shadowBlur = 20 * S;
      ell(tip.x, tip.y - 4 * S, p.r * 1.35, p.r * 1.2, null, '#ffb347', 5 * S);
      ctx.globalAlpha = 0.25 * fade;
      ell(tip.x, tip.y - 4 * S, p.r * 1.35, p.r * 1.2, '#ff8a1a');
      ctx.restore();
    }

    // key badge under each paw (keyboards only: on touch screens the countdown explains tapping)
    if (isTouch) return;
    const br = 22 * Math.max(0.8, S);
    const bx = Math.min(W - br - 8, Math.max(br + 8, p.tipX0 + p.side * 92 * S)); // stay on screen
    const by = H - 46 * S;
    const lit = p.flash > 0;
    ell(bx, by + 3, br, br, 'rgba(0,0,0,0.6)');
    ell(bx, by, br, br, lit ? '#b3160b' : '#231b1a', lit ? '#ffb347' : '#8a7a72', 3);
    ctx.save();
    ctx.font = `bold ${br * 1.2}px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255, 90, 20, 0.9)';
    ctx.shadowBlur = lit ? 12 : 4;
    ctx.fillStyle = '#fff1dc';
    ctx.fillText(p.label, bx, by + 1);
    ctx.restore();
  }

  // ---------- Drawing: HUD ----------
  function pawPrint(x, y, s, fill) {
    ell(x, y + 3 * s, 7 * s, 6 * s, fill);
    ell(x - 7 * s, y - 4 * s, 2.8 * s, 3.2 * s, fill);
    ell(x - 2.5 * s, y - 8 * s, 2.8 * s, 3.2 * s, fill);
    ell(x + 2.5 * s, y - 8 * s, 2.8 * s, 3.2 * s, fill);
    ell(x + 7 * s, y - 4 * s, 2.8 * s, 3.2 * s, fill);
  }

  function drawHUD() {
    ctx.save();
    ctx.translate(0, safe.t); // below the notch
    const right = W - 76 - safe.r; // leaves room for the gear
    const hs = Math.max(0.7, Math.min(1.25, W / 900));
    text(String(score), W / 2, 42 * hs, 50 * hs, '#fff1dc');
    if (combo >= 2) {
      const mult = comboMult();
      text(`${combo} in a row${mult > 1 ? '  ×' + mult : ''}`, W / 2, 84 * hs, 20 * hs, mult > 1 ? '#ffb347' : '#e6d6c4');
    }
    const d = DIFFS[diff];
    if (d.timer) {
      // Easy: a countdown instead of lives
      const secs = Math.ceil(timeLeft);
      const clockStr = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
      text(clockStr, safe.l + 18 * hs, 34 * hs, 30 * hs, secs <= 10 ? '#ff6a4a' : '#fff1dc', 'left');
      text('time left', safe.l + 18 * hs, 62 * hs, 15 * hs, '#e6d6c4', 'left');
    } else {
      const ps = 1.25 * hs;
      if (W >= 640) {
        // nine lives, shown as paw prints
        for (let i = 0; i < MAX_LIVES; i++) {
          const x = safe.l + 26 * hs + i * 24 * ps;
          pawPrint(x + 1.5, 32 * hs + 2, ps, 'rgba(0,0,0,0.35)');
          pawPrint(x, 32 * hs, ps, i < lives ? '#ff4a1f' : 'rgba(255,255,255,0.14)');
        }
      } else {
        // narrow screens: one paw print and a number, so it never runs into the score
        pawPrint(safe.l + 30 * hs + 1.5, 32 * hs + 2, ps * 1.3, 'rgba(0,0,0,0.35)');
        pawPrint(safe.l + 30 * hs, 32 * hs, ps * 1.3, '#ff4a1f');
        text(`×${lives}`, safe.l + 46 * hs, 34 * hs, 26 * hs, '#fff1dc', 'left');
      }
      text('lives', safe.l + 18 * hs, 62 * hs, 15 * hs, '#e6d6c4', 'left');
    }
    text(`best ${best}`, right, 32 * hs, 18 * hs, '#e6d6c4', 'right');
    text(`${CATS[catIndex].name} · ${d.name}`, right, 58 * hs, 15 * hs, d.color, 'right');

    // brass knuckles countdown
    if (immuneT > 0 && state === 'play') {
      const bw = 200 * hs, bh = 12 * hs, bx = W / 2 - bw / 2, by = 112 * hs;
      text(`Bee-proof! ${immuneT.toFixed(1)}s`, W / 2, by - 14 * hs, 18 * hs, '#ffb347');
      roundRectPath(ctx, bx, by, bw, bh, bh / 2);
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fill();
      roundRectPath(ctx, bx, by, Math.max(bh, bw * (immuneT / IMMUNE_T)), bh, bh / 2);
      ctx.fillStyle = '#ff8a1a';
      ctx.fill();
    }
    ctx.restore();
  }

  // Embers drifting up from the pit, plus a slow pulse of lava light. Still with Reduce motion.
  const embers = Array.from({ length: 34 }, (_, i) => ({ x: Math.random(), y: Math.random(), v: 0.03 + Math.random() * 0.06, s: 1 + Math.random() * 2.2, ph: i * 1.7 }));
  function drawEmbers() {
    const pulse = reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 1.3);
    const lg = ctx.createLinearGradient(0, H, 0, H * 0.6);
    lg.addColorStop(0, `rgba(255, 70, 15, ${0.08 + 0.1 * pulse})`);
    lg.addColorStop(1, 'rgba(255, 70, 15, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, H * 0.6, W, H * 0.4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of embers) {
      const y = reduceMotion ? e.y : (e.y - clock * e.v) % 1;
      const yy = (y < 0 ? y + 1 : y) * (H + 40) - 20;
      const x = e.x * W + (reduceMotion ? 0 : Math.sin(clock * 0.9 + e.ph) * 18);
      const a = 0.35 + 0.35 * Math.sin(clock * 3 + e.ph);
      ctx.globalAlpha = Math.max(0.1, a) * Math.min(1, yy / (H * 0.3));
      ell(x, yy, e.s * 2.6, e.s * 2.6, 'rgba(255, 70, 15, 0.35)');
      ell(x, yy, e.s, e.s, '#ffc46a');
    }
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.save();
    if (shake > 0) {
      const m = 10 * S * (shake / 0.35);
      ctx.translate(rand(-m, m), rand(-m, m));
    }
    ctx.drawImage(bg, 0, 0, W, H);
    drawEmbers();
    for (const o of objs) drawObject(o);
    for (const p of paws) drawPaw(p);
    for (const pt of particles) {
      ctx.globalAlpha = 1 - pt.life / pt.max;
      ell(pt.x, pt.y, pt.size, pt.size, pt.color);
    }
    ctx.globalAlpha = 1;
    for (const f of floaters) {
      text(f.str, f.x, f.y, f.size * Math.max(0.7, S), f.color, 'center', 1 - f.life / f.max);
    }
    ctx.restore();

    if (state === 'play' || state === 'over') drawHUD();
    if (state === 'play') drawCountdown();
  }

  // 3-2-1-Go before each game, with a reminder of the controls.
  function drawCountdown() {
    const hs = Math.max(0.7, Math.min(1.25, W / 900));
    const cy = (laneTop + laneBot) / 2;
    if (countdown > 0) {
      const n = Math.ceil(countdown / (COUNTDOWN_T / 3));
      const frac = (countdown / (COUNTDOWN_T / 3)) % 1;
      const size = (reduceMotion ? 110 : 90 + 40 * frac) * hs;
      text(String(Math.min(3, n)), W / 2, cy, size, '#ff6a1f');
      if (isTouch) text('Tap left or right to swat', W / 2, cy + 90 * hs, 22 * hs, '#ffffff');
      else if (W < 640) {
        text('1 or ←  left paw', W / 2, cy + 86 * hs, 22 * hs, '#ffffff');
        text('0 or →  right paw', W / 2, cy + 116 * hs, 22 * hs, '#ffffff');
      } else text('1 or ←  left paw     ·     0 or →  right paw', W / 2, cy + 90 * hs, 22 * hs, '#ffffff');
    } else if (gameTime < 0.7) {
      text('Shred!', W / 2, cy, 110 * hs, '#ffb347', 'center', 1 - gameTime / 0.7);
    }
  }

  // ---------- Screens and menus (HTML on top of the game picture) ----------
  const $ = (id) => document.getElementById(id);
  const screens = {
    loading: $('loading'), landing: $('landing'), newgame: $('newgame'), gear: $('gear'), menu: $('menu'), help: $('help'), install: $('install'),
    confirm: $('confirm'), paused: $('paused'), over: $('gameover'),
  };
  const MODALS = [screens.newgame, screens.menu, screens.help, screens.install, screens.confirm, screens.paused, screens.over];
  const show = (el, on) => el.classList.toggle('hidden', !on);

  // Screen-reader announcements. "urgent" ones interrupt (lives lost, game over).
  let announceTimer = null;
  function announce(msg, urgent) {
    const el = $(urgent ? 'announcer-urgent' : 'announcer');
    el.textContent = '';
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => { el.textContent = msg; }, 60);
  }

  // ----- dialogs: one stack, focus moves in, background goes inert, focus returns on close -----
  const modalStack = [];
  function syncModals() {
    const top = modalStack.length ? modalStack[modalStack.length - 1].el : null;
    // The game freezes while the menu, help or "are you sure?" is open.
    menuOpen = modalStack.some((m) => m.el === screens.menu || m.el === screens.help || m.el === screens.confirm);
    // The gear stays usable over the paused and game-over screens, so the menu is always reachable.
    const gearFree = !top || top === screens.paused || top === screens.over;
    screens.gear.inert = !gearFree;
    canvas.inert = !!top;
    screens.landing.inert = !!top;
    for (const m of MODALS) m.inert = !!top && m !== top;
    screens.gear.setAttribute('aria-expanded', String(modalStack.some((m) => m.el === screens.menu)));
  }
  function openModal(el, focusEl) {
    if (modalStack.some((m) => m.el === el)) return;
    modalStack.push({ el, returnTo: document.activeElement });
    show(el, true);
    syncModals();
    (focusEl || el.querySelector('button:not([disabled])')).focus();
  }
  function closeModal(el) {
    const i = modalStack.findIndex((m) => m.el === el);
    show(el, false);
    if (i < 0) return;
    const [m] = modalStack.splice(i, 1);
    syncModals();
    const back = m.returnTo;
    if (back && back !== document.body && document.contains(back) && !back.closest('.hidden') && !back.closest('[inert]')) back.focus();
    else if (modalStack.length) modalStack[modalStack.length - 1].el.querySelector('button:not([disabled])').focus();
    else if (state === 'play') canvas.focus();
  }
  function closeAllModals() {
    while (modalStack.length) { show(modalStack.pop().el, false); }
    for (const m of MODALS) show(m, false);
    syncModals();
  }
  const isOpen = (el) => modalStack.some((m) => m.el === el);
  const topModal = () => (modalStack.length ? modalStack[modalStack.length - 1].el : null);

  // ----- small pictures for the cat cards and the how-to-play legend -----
  function withCanvas(cv, drawFn) {
    const r = Math.min(window.devicePixelRatio || 1, 2);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    cv.width = Math.round(w * r);
    cv.height = Math.round(h * r);
    const c = cv.getContext('2d');
    const saved = ctx;
    ctx = c;
    c.setTransform(r, 0, 0, r, 0, 0);
    c.clearRect(0, 0, w, h);
    try { drawFn(c, w, h); } finally { ctx = saved; }
  }

  function renderPawPreview(cv, cat, ext) {
    withCanvas(cv, (c, w, h) => {
      const pr = h / 150;
      c.translate(w / 2, h);
      c.scale(pr, pr);
      drawLimb(cat, 84, 46, ext, false);
    });
  }

  function renderObjPreview(cv, type) {
    withCanvas(cv, (c, w, h) => {
      const def = TYPES[type];
      const k = Math.min(w / 100, h / 64);
      c.translate(w / 2 + (type === 'mouse' ? 6 * k : 0), h / 2);
      c.scale(k, k);
      DRAWERS[type]({ type, def, t: 1.1, x: 0, r: def.r, color: def.colors ? def.colors[0] : null });
    });
  }

  function renderAllPreviews() {
    document.querySelectorAll('[data-cat]').forEach((el) => {
      renderPawPreview(el.querySelector('canvas'), CATS[+el.dataset.cat], el.matches(':hover') ? 1 : 0);
    });
  }

  function buildCatPickers() {
    const grid = $('cat-grid');
    CATS.forEach((cat, i) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'cat-card';
      card.dataset.cat = i;
      card.setAttribute('aria-label', `${cat.name}: ${cat.desc}`);
      card.innerHTML = `<span class="cat-num" aria-hidden="true">${i + 1}</span><canvas aria-hidden="true"></canvas><span class="cat-name">${cat.name}</span><span class="cat-desc">${cat.desc}</span>`;
      grid.appendChild(card);

      for (const el of [card]) {
        const cv = el.querySelector('canvas');
        // claws come out on hover and on keyboard focus alike
        el.addEventListener('mouseenter', () => renderPawPreview(cv, cat, 1));
        el.addEventListener('mouseleave', () => renderPawPreview(cv, cat, 0));
        el.addEventListener('focus', () => renderPawPreview(cv, cat, 1));
        el.addEventListener('blur', () => renderPawPreview(cv, cat, 0));
        el.addEventListener('click', () => {
          wakeAudio();
          setCat(i);
          announce(`${cat.name} selected.`);
        });
      }
    });

    document.querySelectorAll('[data-diff]').forEach((el) => {
      el.addEventListener('click', () => {
        wakeAudio();
        requestDiff(el.dataset.diff);
      });
    });
  }

  function buildLegend() {
    const groups = {
      'legend-catch': [['mouse', 'Hell rat', '10 points'], ['yarn', 'Burning skull', '5 points'], ['butterfly', 'Bat', '15 points'], ['fly', 'Fly', '25 points, fast!']],
      'legend-avoid': [['bee', 'Hellfire bee', 'Costs a life (Medium, Hard)']],
      'legend-help': [['knuckles', 'Spiked knuckles', '5 seconds bee-proof'], ['snack', 'Bone', '+1 life']],
    };
    for (const id in groups) {
      for (const [type, name, note] of groups[id]) {
        const item = document.createElement('div');
        item.className = 'legend-item' + (type === 'bee' ? ' bad' : TYPES[type].pickup ? ' good' : '');
        item.innerHTML = `<canvas aria-hidden="true"></canvas><span>${name}<small>${note}</small></span>`;
        item.dataset.type = type;
        $(id).appendChild(item);
      }
    }
  }
  function renderLegend() {
    document.querySelectorAll('.legend-item').forEach((el) => renderObjPreview(el.querySelector('canvas'), el.dataset.type));
  }

  function setCat(i) {
    catIndex = i;
    refreshUI();
  }

  function applyDiff(key) {
    diff = key;
    localStorage.setItem('keecatch2-diff', diff);
    best = loadBest(diff);
    refreshUI();
  }

  function requestDiff(key) {
    if (key === diff) { refreshUI(); return; }
    applyDiff(key);
    announce(`${DIFFS[key].name} selected. ${DIFFS[key].lines.join(' ')}`);
  }

  let confirmAction = null;
  function askConfirm(title, message, okLabel, action) {
    $('confirm-title').textContent = title;
    $('confirm-text').textContent = message;
    $('confirm-ok').textContent = okLabel;
    confirmAction = action;
    openModal(screens.confirm, $('confirm-cancel')); // the safe choice has focus
  }

  function setReduceMotion(on) {
    reduceMotion = on;
    localStorage.setItem('keecatch2-motion', on ? 'reduce' : 'full');
    document.body.classList.toggle('reduce-motion', on);
    if (on) shake = 0;
  }

  function refreshUI() {
    document.querySelectorAll('[data-cat]').forEach((el) => {
      const on = +el.dataset.cat === catIndex;
      el.classList.toggle('selected', on);
      el.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('[data-diff]').forEach((el) => {
      const on = el.dataset.diff === diff;
      el.classList.toggle('selected', on);
      el.setAttribute('aria-pressed', String(on));
    });
    $('diff-desc').textContent = DIFFS[diff].lines.join(' ');
    $('landing-best').textContent = best > 0 ? `Your best on ${DIFFS[diff].name}: ${best}` : '';
    $('play-cat').textContent = CATS[catIndex].name;
    $('btn-music').setAttribute('aria-checked', String(musicOn));
    $('btn-motion').setAttribute('aria-checked', String(reduceMotion));
    // In a game the menu is just music and Exit game. The rest lives on the home page.
    const inGame = state === 'play' || state === 'over';
    show($('btn-home'), inGame);
    show($('menu-home-only'), !inGame);
  }

  // ----- moving between screens -----
  function goLanding(openPicker) {
    state = 'landing';
    paused = false;
    objs = [];
    floaters = [];
    spawnT = 0.3;
    closeAllModals();
    show(canvas, false); // the home page is its own page; the game area only shows during a game
    show(screens.landing, true);
    show(screens.gear, false); // the title screen has its own Settings button
    screens.landing.scrollTop = 0;
    refreshUI();
    if (openPicker === true) openNewGame();
    else $('btn-start').focus();
  }

  function openNewGame() {
    catIndex = 0; // always start on Paxton
    openModal(screens.newgame, $('btn-play'));
    screens.newgame.scrollTop = 0;
    refreshUI();
    requestAnimationFrame(renderAllPreviews);
  }

  function play() {
    wakeAudio();
    closeAllModals();
    show(screens.landing, false);
    show(screens.gear, true);
    show(canvas, true);
    resize(); // phones can settle their size and notch spacing late, so measure again
    startGame();
    refreshUI();
    canvas.focus();
  }

  function openMenu() {
    if (state === 'loading') return;
    openModal(screens.menu, $('menu-close'));
    refreshUI();
    requestAnimationFrame(renderAllPreviews);
  }
  function closeMenu() { closeModal(screens.menu); }

  function openHelp() {
    openModal(screens.help, $('help-close'));
    requestAnimationFrame(renderLegend);
  }

  function setPaused(on) {
    if (state !== 'play' || paused === on) return;
    paused = on;
    if (on) { openModal(screens.paused, $('btn-resume')); announce('Game paused.'); }
    else { closeModal(screens.paused); announce('Game resumed.'); }
    refreshUI();
  }

  function showGameOver() {
    const timesUp = DIFFS[diff].timer && lives > 0;
    const free = !DIFFS[diff].escapeHurts;
    $('over-title').textContent = timesUp ? "Time's up!" : 'You died';
    $('over-score').textContent = score;
    $('over-best').textContent = newBest ? `New best on ${DIFFS[diff].name}!` : `Best on ${DIFFS[diff].name}: ${best}`;
    $('over-best').classList.toggle('new-best', newBest);
    const items = [
      `Caught <strong>${stats.caught}</strong>`,
      `Got away <strong>${stats.escaped}</strong>${free ? ' (free)' : ''}`,
    ];
    if (DIFFS[diff].bees) items.push(`Burns <strong>${stats.stings}</strong>`);
    items.push(`Best streak <strong>${bestCombo}</strong>`);
    $('over-stats').innerHTML = items.map((t) => `<li>${t}</li>`).join('');
    // "Play again" waits a moment so a last swat doesn't skip this screen by accident
    const again = $('btn-again');
    again.disabled = true;
    closeModal(screens.paused);
    openModal(screens.over, $('btn-change'));
    refreshUI();
    setTimeout(() => {
      again.disabled = false;
      if (state === 'over' && topModal() === screens.over) again.focus();
    }, 800);
  }

  // ----- buttons -----
  screens.gear.addEventListener('click', () => { wakeAudio(); isOpen(screens.menu) ? closeMenu() : openMenu(); });
  $('menu-close').addEventListener('click', closeMenu);
  for (const m of [screens.menu, screens.help, screens.install, screens.newgame]) {
    m.addEventListener('click', (e) => { if (e.target === m) closeModal(m); }); // click outside the card closes it
  }
  $('btn-resume').addEventListener('click', () => setPaused(false));
  $('btn-music').addEventListener('click', () => { wakeAudio(); setMusic(!musicOn); refreshUI(); });
  $('btn-motion').addEventListener('click', () => { setReduceMotion(!reduceMotion); refreshUI(); });
  $('btn-home').addEventListener('click', () => {
    if (state === 'play') askConfirm('Exit this game?', "You'll go back to the home page. Your score so far won't be saved.", 'Exit game', goLanding);
    else goLanding();
  });
  $('confirm-cancel').addEventListener('click', () => closeModal(screens.confirm));
  $('confirm-ok').addEventListener('click', () => {
    const action = confirmAction;
    confirmAction = null;
    closeModal(screens.confirm);
    if (action) action();
  });
  document.querySelectorAll('[data-open-help]').forEach((b) => b.addEventListener('click', openHelp));
  $('help-close').addEventListener('click', () => closeModal(screens.help));
  $('help-done').addEventListener('click', () => closeModal(screens.help));
  $('btn-play').addEventListener('click', play);
  $('btn-again').addEventListener('click', play);
  $('btn-change').addEventListener('click', () => goLanding(true));
  $('btn-start').addEventListener('click', () => { wakeAudio(); openNewGame(); });
  $('btn-settings').addEventListener('click', () => { wakeAudio(); openMenu(); });
  $('newgame-close').addEventListener('click', () => closeModal(screens.newgame));
  screens.landing.addEventListener('pointerdown', wakeAudio);

  // ----- installing as an app -----
  const ua = navigator.userAgent;
  const isApple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPads say they are Macs
  const installed = navigator.standalone === true || window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  let installPrompt = null; // Android and desktop Chrome hand us a one-tap install; iPhones need the steps
  const offerInstall = (on) => show($('btn-install'), on && !installed);
  offerInstall(isTouch);
  show($('install-ios'), isApple);
  show($('install-other'), !isApple);
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    offerInstall(true);
  });
  window.addEventListener('appinstalled', () => { installPrompt = null; offerInstall(false); });
  $('btn-install').addEventListener('click', () => {
    if (!installPrompt) { openModal(screens.install, $('install-close')); return; }
    installPrompt.prompt();
    installPrompt = null; // each one works only once
  });
  $('install-close').addEventListener('click', () => closeModal(screens.install));
  $('install-done').addEventListener('click', () => closeModal(screens.install));
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {}); // the game still works without it
  }

  // ----- keyboard -----
  function digitOf(e) {
    const m = /^(Digit|Numpad)(\d)$/.exec(e.code || '');
    if (m) return Number(m[2]);
    return /^\d$/.test(e.key) ? Number(e.key) : -1;
  }
  const onButton = () => document.activeElement && document.activeElement.tagName === 'BUTTON';

  window.addEventListener('keydown', (e) => {
    if (state === 'loading') return;
    if (e.repeat) return;
    wakeAudio();

    // Esc closes the top dialog, or opens the menu
    if (e.key === 'Escape') {
      e.preventDefault();
      const top = topModal();
      if (top === screens.confirm || top === screens.help || top === screens.install || top === screens.menu || top === screens.newgame) closeModal(top);
      else if (state !== 'landing') openMenu();
      return;
    }
    if (menuOpen || isOpen(screens.install)) return;
    const n = digitOf(e);

    if (state === 'landing') {
      if ((e.key === 'Enter' || e.key === ' ') && !onButton()) {
        e.preventDefault();
        if (isOpen(screens.newgame)) play(); else openNewGame();
      }
      return;
    }
    if (state === 'over') {
      if ((n === 1 || n === 0 || (e.key === 'Enter' && !onButton())) && !$('btn-again').disabled) { e.preventDefault(); play(); }
      return;
    }
    if (state === 'play') {
      if (paused) return;
      if (n === 1 || e.key === 'ArrowLeft') { swat(paws[0]); e.preventDefault(); }
      else if (n === 0 || e.key === 'ArrowRight') { swat(paws[1]); e.preventDefault(); }
    }
  });

  // ----- touch / mouse on the game itself: left half = left paw, right half = right paw -----
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    wakeAudio();
    if (state === 'play' && !paused && !menuOpen) swat(paws[e.clientX < W / 2 ? 0 : 1]);
  });

  // Pause automatically when the player switches away.
  window.addEventListener('blur', () => { if (state === 'play' && !menuOpen) setPaused(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play' && !menuOpen) setPaused(true); });
  window.addEventListener('resize', () => { resize(); renderAllPreviews(); if (isOpen(screens.help)) renderLegend(); });

  // ----- loading screen (short, and any click or key skips it) -----
  function runLoading() {
    const fill = $('load-fill');
    const ball = $('load-ball');
    const tip = $('load-tip');
    const pct = $('load-pct');
    const bar = $('load-bar');
    const tips = ['Stoking the hellfire…', 'Tuning down to drop C…', 'Sharpening claws…', 'Ready, set, shred!'];
    const DURATION = 1400;
    const t0 = performance.now();
    document.body.classList.toggle('reduce-motion', reduceMotion);
    buildCatPickers();
    buildLegend();
    let lastTip = -1;
    let done = false;
    function finish() {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', skip, true);
      screens.loading.removeEventListener('pointerdown', skip);
      screens.loading.classList.add('fade-out');
      goLanding();
      setTimeout(() => show(screens.loading, false), 600);
    }
    function skip(e) { e.stopPropagation(); wakeAudio(); finish(); }
    window.addEventListener('keydown', skip, true);
    screens.loading.addEventListener('pointerdown', skip);
    function step(now) {
      if (done) return;
      const p = Math.min(1, (now - t0) / DURATION);
      const shown = 1 - Math.pow(1 - p, 2.2); // quick start, gentle finish
      fill.style.width = (shown * 100).toFixed(1) + '%';
      ball.style.left = (shown * 100).toFixed(1) + '%';
      pct.textContent = Math.round(shown * 100) + '%';
      bar.setAttribute('aria-valuenow', String(Math.round(shown * 100)));
      const ti = Math.min(tips.length - 1, Math.floor(p * tips.length));
      if (ti !== lastTip) { tip.textContent = tips[ti]; lastTip = ti; }
      if (p < 1) requestAnimationFrame(step);
      else finish();
    }
    requestAnimationFrame(step);
  }

  // ---------- Go ----------
  resize();
  runLoading();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    if (state === 'play' || state === 'over') draw(); // nothing to draw behind the loading screen or home page
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
