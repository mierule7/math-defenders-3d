// Player profiles and scores, kept on this device only. Nothing is sent anywhere.
addEventListener('load', () => {
  const KEY = 'mathDefenders3D_players';
  let players = [], me = null, run = null, naming = null;
  try { players = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) {}
  const newId = () => crypto.randomUUID();
  players.forEach(p => p.id = p.id || newId());
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(players)); } catch (e) {} };
  const save = () => { store(); window.Players.changed?.(); };
  const total = p => Object.values(p.best).reduce((a, b) => a + b, 0);
  const stars = p => p.progress.completed.reduce((n, i) => n + (p.stars[i] || 3), 0);   // levels won before scoring count as 3
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

  const style = el('style', { textContent: `
    #who{z-index:90; background:rgba(8,14,38,.96); justify-content:flex-start; overflow-y:auto; touch-action:pan-y;}
    #who h1{font-size:1.8rem; margin-top:4vh;}
    #who .list{width:min(440px,100%); display:flex; flex-direction:column; gap:8px; margin:14px 0;}
    #who .row{display:flex; gap:6px;}
    #who .row .btn{justify-content:space-between; flex:1; font-size:1rem; padding:13px;}
    #who .row .del{flex:0 0 auto; justify-content:center;}
    #who input{padding:13px; border-radius:12px; border:2px solid var(--gold); font-size:1rem; width:100%; user-select:text;}` });
  const screen = el('div', { className: 'screen', id: 'who' });
  document.head.append(style); document.body.append(screen);

  function draw() {
    const list = el('div', { className: 'list' });
    [...players].sort((a, b) => total(b) - total(a)).forEach((p, rank) => {
      const pick = el('button', { className: 'btn', onclick: () => use(p) },
        el('span', { textContent: `${['🥇','🥈','🥉'][rank] || rank + 1 + '.'} ${p.name} · Year ${p.year}` }),
        el('span', { textContent: `${total(p)} pts · ⭐${stars(p)}` }));
      const del = el('button', { className: 'btn del', textContent: '🗑️', ariaLabel: `Delete ${p.name}` });
      del.onclick = () => {                                   // two taps, so a slip doesn't erase a child's progress
        if (del.textContent === '🗑️') { del.textContent = 'Tap to delete'; return; }
        players.splice(players.indexOf(p), 1); window.Players.removed?.(p.id); save();
        if (p === me) { me = null; progress = { completed: [], unlocked: [0] }; }
        draw();
      };
      list.append(el('div', { className: 'row' }, pick, del));
    });
    const name = el('input', { placeholder: 'New player nickname', maxLength: 12, ariaLabel: 'Nickname' });
    const add = el('button', { className: 'start-btn', textContent: 'Add player' });
    add.onclick = () => {
      if (!name.value.trim()) return name.focus();
      naming = name.value.trim();
      screen.classList.remove('show'); showLanding();          // next: choose the school year
    };
    name.onkeydown = e => { if (e.key === 'Enter') add.onclick(); };
    const extra = [];
    if (me) extra.push(el('button', { className: 'btn', textContent: `Change ${me.name}'s year`, onclick: () => { screen.classList.remove('show'); showLanding(); } }));
    screen.replaceChildren(el('h1', { textContent: 'Who is playing?' }), list, el('div', { className: 'list' }, name, add, ...extra, ...(window.Players.extra ? [window.Players.extra] : [])));
  }
  const show = () => { draw(); screen.classList.add('show'); };
  const label = () => { if (me) document.getElementById('yearBtn').textContent = `👤 ${me.name} · Year ${me.year}`; };
  function use(p) {
    me = p; progress = p.progress;
    screen.classList.remove('show');
    chooseYear(p.year); showMapScreen();
  }

  const wrap = (fn, make) => { window[fn] = make(window[fn]); };
  wrap('chooseYear', f => y => {
    f(y);
    if (naming) {
      // the first player inherits the progress saved before profiles existed
      const old = players.length ? { completed: [], unlocked: [0] } : progress;
      me = { id: newId(), name: naming, year: y, progress: old, best: {}, stars: {} };
      players.push(me); naming = null; progress = me.progress; showMapScreen();
    }
    if (me) me.year = y;
    save(); label();
  });
  wrap('saveProgress', f => () => { f(); if (me) { me.progress = progress; save(); } });
  wrap('getTotalStars', f => () => me ? stars(me) : f());

  // scoring
  const pill = el('div', { className: 'pill' }, '🏆 ', el('b', { textContent: '0' }));
  document.querySelector('.stats').prepend(pill);
  const add = n => { if (run) { run.score += n; pill.lastChild.textContent = run.score; } };
  wrap('loadLevel', f => i => { f(i); run = { score: 0 }; add(0); });
  wrap('die', f => e => { add(e.boss ? 100 : 10); f(e); });
  wrap('answerPrompt', f => (...a) => {
    const streak = state.streak; f(...a);
    if (state.streak > streak) add(50 + 10 * Math.min(state.streak, 5));
  });
  wrap('endLevel', f => won => {
    f(won);
    if (!me || !run) return;
    const i = state.currentLevelIndex, hp = Math.max(0, Math.floor(state.castleHP));
    let text = `${run.score} points`;
    if (won) {
      add(hp * 5);
      const got = hp >= 80 ? 3 : hp >= 40 ? 2 : 1, record = run.score > (me.best[i] || 0);
      me.best[i] = Math.max(me.best[i] || 0, run.score);
      me.stars[i] = Math.max(me.stars[i] || 0, got);
      save();
      text = `${'⭐'.repeat(got)}  ${run.score} points${record ? ' · New best!' : ` · Best ${me.best[i]}`}`;
    }
    ovSub.textContent += ` — ${text}`;
    run = null;
  });

  // used by account.js to load players saved in the cloud
  window.Players = {
    list: () => players, redraw: draw,
    replace(list) {
      players = list; store();
      if (me) me = players.find(p => p.id === me.id) || null;
      progress = me ? me.progress : { completed: [], unlocked: [0] };
      if (state.phase === 'map') buildMapUI();
      label(); draw();
    }
  };
  document.getElementById('yearBtn').onclick = show;
  document.getElementById('landing').classList.remove('show');
  show();
});
