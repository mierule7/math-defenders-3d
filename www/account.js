// Parent / teacher sign-in (Neon Auth) and cloud save (Neon Data API). Children never enter an email.
addEventListener('load', () => {
  const CFG = window.APP_CONFIG || {};
  if (!CFG.auth || !CFG.data || !window.Players) return;
  const DEL = 'mathDefenders3D_deleted';
  let jwt = '', user = null, busy = null, timer;
  const $ = id => document.getElementById(id);
  const deleted = () => { try { return JSON.parse(localStorage.getItem(DEL)) || []; } catch (e) { return []; } };
  const setDeleted = v => { try { localStorage.setItem(DEL, JSON.stringify(v)); } catch (e) {} };

  async function auth(path, body) {
    const r = await fetch(CFG.auth + path, { credentials: 'include', method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
    if (!r.ok) throw Object.assign(new Error('auth'), { status: r.status });
    return r;
  }
  async function data(q, opt = {}) {
    const r = await fetch(CFG.data + q, { ...opt, headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json', ...opt.headers } });
    if (!r.ok) throw new Error(r.status);
    return r;
  }
  async function refresh() {
    const r = await auth('/get-session'), s = await r.json();
    user = s && s.user; jwt = r.headers.get('set-auth-jwt') || '';
    return user;
  }

  // progress only ever grows, so two devices can be merged without losing anything
  const union = (a, b) => [...new Set([...a, ...b])];
  const higher = (a, b) => { const o = { ...a }; for (const k in b) o[k] = Math.max(o[k] || 0, b[k]); return o; };
  async function syncNow() {
    if (!await refresh()) return false;
    for (const id of deleted()) await data('/players?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
    setDeleted([]);
    const rows = await (await data('/players?select=id,name,year,completed,unlocked,best,stars')).json();
    // players left behind by a different account are never uploaded into this one
    const mine = Players.list().filter(p => !p.owner || p.owner === user.id);
    const merged = rows.map(r => ({ id: r.id, owner: user.id, name: r.name, year: r.year, progress: { completed: r.completed, unlocked: r.unlocked }, best: r.best, stars: r.stars }));
    for (const p of mine) {
      const m = merged.find(x => x.id === p.id);
      if (!m) { if (!p.owner) merged.push({ ...p, owner: user.id }); continue; }   // owned but gone from server: deleted elsewhere
      m.year = p.year;
      m.progress = { completed: union(m.progress.completed, p.progress.completed), unlocked: union(m.progress.unlocked, p.progress.unlocked) };
      m.best = higher(m.best, p.best); m.stars = higher(m.stars, p.stars);
    }
    if (merged.length) await data('/players?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(merged.map(m => ({ id: m.id, name: m.name, year: m.year, completed: m.progress.completed, unlocked: m.progress.unlocked, best: m.best, stars: m.stars, updated_at: new Date().toISOString() }))) });
    Players.replace(merged);
    return true;
  }
  const sync = () => busy || (busy = syncNow().finally(() => busy = null));
  const later = () => { clearTimeout(timer); timer = setTimeout(() => { if (user) sync().catch(() => {}); }, 1500); };
  Players.changed = later;
  Players.removed = id => { setDeleted([...deleted(), id]); later(); };
  addEventListener('online', later);

  // ---- the sign-in box ----
  const box = document.createElement('div');
  box.className = 'screen'; box.id = 'account';
  box.innerHTML = `<h1>Parent / teacher</h1><p id="acMsg" role="status"></p>
    <div id="acIn"><input id="acEmail" type="email" placeholder="Your email" autocomplete="email">
      <input id="acPass" type="password" placeholder="Password (8+ characters)" autocomplete="current-password">
      <input id="acCode" inputmode="numeric" placeholder="Code from email" hidden>
      <label id="acAgeRow"><input id="acAge" type="checkbox"> I am an adult: the parent, guardian or teacher of these players</label>
      <button class="start-btn" id="acGo">Sign in</button>
      <button class="btn" id="acNew">Create account</button>
      <button class="btn" id="acForgot">Forgot password</button></div>
    <div id="acOut"><p id="acWho"></p><button class="btn" id="acSync">Save now</button><button class="btn" id="acBye">Sign out</button></div>
    <button class="btn" id="acClose">Close</button>`;
  const style = document.createElement('style');
  style.textContent = `#account{z-index:95; background:#080e26; gap:10px; overflow-y:auto; touch-action:pan-y;} #account h1{font-size:1.6rem;}
    #acIn,#acOut{display:flex; flex-direction:column; gap:8px; width:min(360px,100%);} #acIn[hidden],#acOut[hidden],#account input[hidden]{display:none;}
    #account input:not([type=checkbox]){padding:12px; border-radius:12px; border:2px solid #3a4480; font-size:1rem; user-select:text;}
    #account .btn{justify-content:center;} #acAgeRow{font-size:.85rem; color:#aab3e0;}`;
  document.head.append(style); document.body.append(box);

  let mode = 'in';
  const say = t => $('acMsg').textContent = t;
  function paint() {
    $('acIn').hidden = !!user; $('acOut').hidden = !user;
    $('acWho').textContent = user ? 'Signed in as ' + user.email : '';
    $('acCode').hidden = mode === 'in' || mode === 'new';
    $('acGo').textContent = { in: 'Sign in', new: 'Create account', verify: 'Confirm email', reset: 'Set new password' }[mode];
  }
  const creds = () => ({ email: $('acEmail').value.trim(), password: $('acPass').value });
  async function signedIn() {
    if (!await refresh()) throw new Error('no session');
    $('acPass').value = ''; say('Saving players…');
    await sync(); say('Players are saved to your account.'); paint();
  }
  const run = fn => async () => { try { await fn(); } catch (e) { say('That did not work. Check your details and internet connection.'); } paint(); };
  $('acGo').onclick = run(async () => {
    const { email, password } = creds(), code = $('acCode').value.trim();
    if (mode === 'verify') { await auth('/email-otp/verify-email', { email, otp: code }); mode = 'in'; await auth('/sign-in/email', { email, password }); return signedIn(); }
    if (mode === 'reset') { await auth('/email-otp/reset-password', { email, otp: code, password }); mode = 'in'; return say('Password changed. Sign in.'); }
    if (mode === 'new') {
      if (!$('acAge').checked) return say('Please confirm that you are an adult.');
      await auth('/sign-up/email', { email, password, name: email.split('@')[0] });
    }
    try { await auth('/sign-in/email', { email, password }); await signedIn(); }
    catch (e) {
      if (mode !== 'new' && e.status !== 403) throw e;
      await auth('/email-otp/send-verification-otp', { email, type: 'email-verification' });
      mode = 'verify'; say('Enter the code we emailed you.');
    }
  });
  $('acNew').onclick = () => { mode = mode === 'new' ? 'in' : 'new'; say(''); paint(); };
  $('acForgot').onclick = run(async () => {
    const { email } = creds();
    if (!email) return say('Type your email first.');
    await auth('/forget-password/email-otp', { email });
    mode = 'reset'; $('acPass').value = ''; say('Enter the emailed code and a new password.');
  });
  $('acSync').onclick = run(async () => { await sync(); say('Saved.'); });
  // sign out only after a successful save, then clear the names from this (possibly shared) device
  $('acBye').onclick = run(async () => { await sync(); await auth('/sign-out', {}); user = null; jwt = ''; Players.replace([]); say('Signed out.'); });
  $('acClose').onclick = () => box.classList.remove('show');

  const open = document.createElement('button');
  open.className = 'btn'; open.textContent = '☁️ Parent / teacher sign in';
  open.onclick = () => { say(''); paint(); box.classList.add('show'); };
  Players.extra = open; Players.redraw();
  sync().catch(() => {});
});
