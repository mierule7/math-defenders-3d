// Music and sound effects made with Web Audio: no files to download or license.
(() => {
  const on = { music: true, sfx: true };
  try { Object.assign(on, JSON.parse(localStorage.getItem('mathDefenders3D_sound'))); } catch (e) {}
  let ctx, out, beat = 0, next = 0;
  const last = {};

  // one note: frequency, start delay (s), length (s), wave shape, volume, slide-to frequency
  function tone(f, delay, len, type = 'sine', vol = 0.15, to) {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  const run = (notes, gap, type, vol) => notes.forEach((f, i) => tone(f, i * gap, gap * 1.8, type, vol));
  const SFX = {
    arrow:  () => tone(900, 0, 0.08, 'triangle', 0.08, 300),
    orb:    () => tone(400, 0, 0.18, 'sine', 0.1, 1200),
    ball:   () => tone(150, 0, 0.3, 'square', 0.12, 40),
    frost:  () => tone(1800, 0, 0.15, 'sine', 0.06, 900),
    die:    () => tone(320, 0, 0.18, 'sawtooth', 0.07, 80),
    hit:    () => tone(110, 0, 0.35, 'sawtooth', 0.2, 50),
    build:  () => run([330, 440, 660], 0.07, 'square', 0.07),
    coin:   () => run([988, 1319], 0.08, 'square', 0.07),
    right:  () => run([523, 659, 784, 1047], 0.08, 'triangle', 0.18),
    wrong:  () => run([262, 196], 0.16, 'sawtooth', 0.1),
    wave:   () => run([392, 392, 523], 0.14, 'square', 0.08),
    win:    () => run([523, 659, 784, 659, 784, 1047], 0.15, 'triangle', 0.2),
    lose:   () => run([392, 330, 262, 196], 0.25, 'triangle', 0.18),
    tap:    () => tone(660, 0, 0.06, 'triangle', 0.08)
  };
  function play(name) {
    if (!ctx || !on.sfx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - (last[name] || 0) < 0.07) return;          // many towers must not stack into noise
    last[name] = now; SFX[name]();
  }

  // a cheerful pentatonic loop; faster during battle
  const TUNE = [0,2,4,2, 5,4,2,0, 3,2,0,2, 4,5,4,2], SCALE = [262,294,330,392,440,523], BASS = [262,220,175,196];
  function music() {
    if (!ctx || !on.music || ctx.state !== 'running') return;
    const step = state.phase === 'wave' ? 0.22 : 0.32;
    next = Math.max(next, ctx.currentTime);
    while (next < ctx.currentTime + 0.3) {
      const d = next - ctx.currentTime;
      tone(SCALE[TUNE[beat % 16]], d, step * 1.5, 'triangle', 0.045);
      if (beat % 4 === 0) tone(BASS[(beat / 4) % 4], d, step * 3.5, 'sine', 0.09);
      beat++; next += step;
    }
  }

  function unlock() {                                    // browsers only allow sound after a tap
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      // loud enough for phone speakers; the compressor stops overlapping notes from distorting
      const limit = ctx.createDynamicsCompressor(); limit.connect(ctx.destination);
      out = ctx.createGain(); out.gain.value = 4; out.connect(limit);
      setInterval(music, 100);
    }
    // iPhones: play even with the silent switch on, and recover after a call or app switch
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    if (ctx.state !== 'running' && !document.hidden) ctx.resume();
  }
  addEventListener('pointerdown', unlock, true);
  addEventListener('touchend', unlock, true);
  addEventListener('click', e => { unlock(); if (e.target.closest('button')) play('tap'); }, true);
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

  // hook the game's functions once they all exist
  addEventListener('load', () => {
    const wrap = (name, make) => { window[name] = make(window[name]); };
    wrap('fire', f => (t, s, e) => { play(TOWER[t.type].kind); f(t, s, e); });
    wrap('die', f => e => { play('die'); f(e); });
    wrap('startWave', f => () => { f(); play('wave'); });
    wrap('endLevel', f => won => { f(won); play(won ? 'win' : 'lose'); });
    wrap('buildTower', f => slot => { const n = state.towers.length; f(slot); if (state.towers.length > n) play('build'); });
    wrap('removeEnemy', f => e => { if (e.hp > 0) play('hit'); f(e); });
    wrap('answerPrompt', f => (...a) => {
      const p = state.prompt, done = !p || p.answered, streak = state.streak;
      f(...a);
      if (!done) play(state.streak > streak ? 'right' : 'wrong');
    });
    ['tpUpgrade', 'tpSell'].forEach(id => document.getElementById(id)?.addEventListener('click', () => play('coin')));

    const bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;right:8px;top:calc(env(safe-area-inset-top,0px) + 118px);z-index:60;display:flex;flex-direction:column;gap:6px';
    [['music', '🎵', 'Music'], ['sfx', '🔊', 'Sound effects']].forEach(([key, icon, label]) => {
      const b = document.createElement('button');
      b.className = 'btn'; b.textContent = icon; b.setAttribute('aria-label', label);
      const paint = () => { b.style.opacity = on[key] ? 1 : 0.35; b.setAttribute('aria-pressed', on[key]); };
      b.onclick = () => {
        setTimeout(() => play('coin'), 50);        // lets the player hear that sound works
        on[key] = !on[key]; paint();
        try { localStorage.setItem('mathDefenders3D_sound', JSON.stringify(on)); } catch (e) {}
      };
      paint(); bar.appendChild(b);
    });
    document.body.appendChild(bar);
  });
})();
