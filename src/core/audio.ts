const SOUND_KEY = 'accompanying_sound_enabled';
let audioCtx: AudioContext | null = null;

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, String(enabled));
  } catch {
    // ignore storage errors
  }
}

export function toggleSound(): boolean {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  if (next) playSound('coin');
  return next;
}

function getCtx(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playNoiseBurst(
  ctx: AudioContext,
  now: number,
  duration: number,
  filterFreq: number,
  q: number,
  vol: number
): void {
  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp((-i / bufferSize) * 3.5);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, now);
  filter.Q.setValueAtTime(q, now);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
  src.stop(now + duration + 0.02);
}

function playKungFuPandaSound(
  ctx: AudioContext,
  type: 'tap' | 'coin' | 'ultimate' | 'error' | 'stamp',
  combo: number
): void {
  const now = ctx.currentTime;
  // 中国五声音阶 C5, D5, E5, G5, A5, C6, D6
  const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

  if (type === 'ultimate') {
    // 铜锣低频震荡 + 五声音阶上行琵琶/古筝琶音
    const gong = ctx.createOscillator();
    const gongGain = ctx.createGain();
    gong.type = 'triangle';
    gong.frequency.setValueAtTime(146.83, now);
    gong.frequency.exponentialRampToValueAtTime(110.0, now + 0.65);
    gongGain.gain.setValueAtTime(0.22, now);
    gongGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    gong.connect(gongGain);
    gongGain.connect(ctx.destination);
    gong.start(now);
    gong.stop(now + 0.78);
    playNoiseBurst(ctx, now, 0.25, 900, 1.4, 0.1);

    [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      const t0 = now + 0.05 + i * 0.055;
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.36);
    });
    return;
  }

  if (type === 'stamp' || type === 'coin') {
    // 竹木清脆双音 + 五声音阶跳跃
    const notes = type === 'coin' ? [659.25, 880.0, 1046.5] : [523.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      const t0 = now + i * 0.05;
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.13, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.24);
    });
    return;
  }

  if (type === 'error') {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(196, now);
    o.frequency.linearRampToValueAtTime(130.81, now + 0.18);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.21);
    return;
  }

  // tap: 功夫拳风 + 竹梆子清响（按连击爬升五声音阶）
  const freq = pentatonic[(Math.max(1, combo) - 1) % pentatonic.length];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq * 0.92, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.08, now + 0.06);
  gain.gain.setValueAtTime(0.15, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
  playNoiseBurst(ctx, now, 0.06, 1200 + Math.min(combo, 12) * 80, 2.0, 0.05);
}

function playNezhaSound(
  ctx: AudioContext,
  type: 'tap' | 'coin' | 'ultimate' | 'error' | 'stamp',
  combo: number
): void {
  const now = ctx.currentTime;
  // 炽烈仙侠法宝音阶（金属乾坤圈泛音 + 风火轮火焰呼啸）
  const heroScale = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  if (type === 'ultimate') {
    // 风火轮呼啸 + 乾坤圈双金属共鸣 + 炽焰冲天琶音
    playNoiseBurst(ctx, now, 0.42, 1600, 0.9, 0.13);
    [587.33, 880.0, 1174.66, 1318.51, 1760.0].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      const t0 = now + i * 0.05;
      o.type = 'sawtooth';
      overtone.type = 'sine';
      o.frequency.setValueAtTime(freq, t0);
      overtone.frequency.setValueAtTime(freq * 1.5, t0);
      g.gain.setValueAtTime(0.09, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
      o.connect(g);
      overtone.connect(g);
      g.connect(ctx.destination);
      o.start(t0);
      overtone.start(t0);
      o.stop(t0 + 0.38);
      overtone.stop(t0 + 0.38);
    });
    return;
  }

  if (type === 'stamp' || type === 'coin') {
    // 乾坤圈清脆金鸣 + 火焰升腾
    const notes = type === 'coin' ? [880.0, 1174.66, 1567.98] : [587.33, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t0 = now + i * 0.045;
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t0);
      o.frequency.exponentialRampToValueAtTime(freq * 1.06, t0 + 0.16);
      g.gain.setValueAtTime(0.13, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.25);
    });
    playNoiseBurst(ctx, now, 0.1, 2200, 1.5, 0.04);
    return;
  }

  if (type === 'error') {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(240, now);
    o.frequency.linearRampToValueAtTime(145, now + 0.16);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.19);
    return;
  }

  // tap: 风火轮疾驰火声 + 乾坤金圈高音清鸣
  const freq = heroScale[(Math.max(1, combo) - 1) % heroScale.length];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.11);
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.17);
  playNoiseBurst(ctx, now, 0.08, 1800 + Math.min(combo, 12) * 110, 1.2, 0.055);
}

export function playSound(
  type: 'tap' | 'coin' | 'ultimate' | 'error' | 'stamp' = 'tap',
  combo = 1,
  themeId?: string
): void {
  if (!isSoundEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    if (themeId === 'kungfupanda') {
      playKungFuPandaSound(ctx, type, combo);
      return;
    }
    if (themeId === 'nezha') {
      playNezhaSound(ctx, type, combo);
      return;
    }

    const now = ctx.currentTime;
    if (type === 'ultimate') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + i * 0.06);
        g.gain.setValueAtTime(0.14, now + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.35);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + i * 0.06);
        o.stop(now + i * 0.06 + 0.36);
      });
      return;
    }

    if (type === 'error') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(220, now);
      o.frequency.linearRampToValueAtTime(150, now + 0.16);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.19);
      return;
    }

    if (type === 'stamp') {
      [440, 659.25, 880].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + i * 0.05);
        g.gain.setValueAtTime(0.12, now + i * 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.25);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + i * 0.05);
        o.stop(now + i * 0.05 + 0.26);
      });
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const baseFreq = type === 'coin' ? 880 : 360 + Math.min(combo, 12) * 42;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.14);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.start(now);
    osc.stop(now + 0.19);
  } catch {
    // AudioContext may be blocked before gesture
  }
}
