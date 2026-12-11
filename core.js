/* Summit IT Services — shared core for the installable demo apps.
   Accounts with salted PBKDF2 password hashes, a user ID per person, a business (workspace) code that staff/clients join,
   hash router, app shell (sidebar on desktop, tab bar on phones), install prompt, offline service worker.
   DEMO STORAGE: everything lives in this browser's localStorage. A client build swaps Store for a server (e.g. Cloudflare D1). */
(function () {
  'use strict';
  const A = window.APP;
  const K = k => A.id + ':' + k;
  const Store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(K(k))); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { localStorage.setItem(K(k), JSON.stringify(v)); },
    del(k) { localStorage.removeItem(K(k)); }
  };
  const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rid = (n = 6) => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => ALPH[x % ALPH.length]).join('');
  async function hash(pw, salt) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 150000, hash: 'SHA-256' }, key, 256);
    return btoa(String.fromCharCode.apply(null, new Uint8Array(bits)));
  }
  const users = () => Store.get('users', {});
  const orgs = () => Store.get('orgs', {});

  const Core = window.Core = {
    rid, Store,
    esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    money(n) { return '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); },
    day(d) { return new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); },
    time(d) { return new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); },
    iso(d) { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); },
    today() { return Core.iso(Date.now()); },
    addDays(iso, n) { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return Core.iso(d); },
    me() { const id = Store.get('session', null); return id ? users()[id] || null : null; },
    org() { const u = Core.me(); return u ? orgs()[u.org] || null : null; },
    data() { const o = Core.org(); return o ? o.data : null; },
    save(mut) { const os = orgs(), u = Core.me(); if (!u) return; if (mut) mut(os[u.org].data); Store.set('orgs', os); },
    usersOfOrg(role) { const u = Core.me(); return Object.values(users()).filter(x => x.org === u.org && (!role || x.role === role)); },
    userName(id) { const x = users()[id]; return x ? x.name : 'Unassigned'; },
    async signUp(f) {
      const us = users(), email = f.email.trim().toLowerCase();
      if (!f.name.trim() || !email || f.password.length < 6) throw new Error('Fill in your name, email and a password of 6+ characters.');
      if (Object.values(us).some(u => u.email === email)) throw new Error('An account with this email already exists on this device. Sign in instead.');
      const os = orgs(); let code = (f.orgCode || '').trim().toUpperCase();
      const role = A.roles.find(r => r.key === f.role);
      if (role.joins) {
        if (!os[code]) throw new Error('No business with code "' + code + '" on this device. Try the demo code DEMO.');
      } else {
        code = A.orgPrefix + '-' + rid(4);
        os[code] = { code, name: (f.orgName || '').trim() || f.name.trim() + "'s business", data: A.blank(), created: Date.now() };
        Store.set('orgs', os);
      }
      const id = A.idPrefix + '-' + rid(6), salt = rid(16);
      us[id] = { id, name: f.name.trim(), email, role: f.role, org: code, salt, hash: await hash(f.password, salt), created: Date.now() };
      Store.set('users', us); Store.set('session', id);
      if (A.onJoin) A.onJoin(us[id]);
      return us[id];
    },
    async signIn(email, pw) {
      const u = Object.values(users()).find(x => x.email === email.trim().toLowerCase());
      if (!u || !u.salt || u.hash !== await hash(pw, u.salt)) throw new Error('That email and password don’t match an account on this device.');
      Store.set('session', u.id); return u;
    },
    demo(roleKey) {
      const os = orgs(), us = users();
      if (!os.DEMO) {
        os.DEMO = { code: 'DEMO', name: A.demoName, data: A.seed(), created: Date.now() }; Store.set('orgs', os);
        (A.demoUsers || []).forEach(d => { us[d.id] = Object.assign({ org: 'DEMO', salt: '', hash: '', created: Date.now() }, d); });
        Store.set('users', us);
      }
      const u = Object.values(users()).find(x => x.org === 'DEMO' && x.role === roleKey);
      Store.set('session', u.id); go('');
    },
    resetDemo() { const os = orgs(), us = users(); delete os.DEMO; Object.keys(us).forEach(k => { if (us[k].org === 'DEMO') delete us[k]; }); Store.set('orgs', os); Store.set('users', us); Store.del('session'); go(''); },
    signOut() { Store.del('session'); go(''); },
    toast(msg, ms) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms || 3200); },
    modal(html, onMount) {
      const m = document.createElement('div'); m.className = 'modal';
      m.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><button class="x" aria-label="Close">×</button>' + html + '</div>';
      document.body.appendChild(m); requestAnimationFrame(() => m.classList.add('open'));
      const close = () => { m.classList.remove('open'); setTimeout(() => m.remove(), 220); };
      m.addEventListener('click', e => { if (e.target === m || e.target.closest('.x')) close(); });
      if (onMount) onMount(m.querySelector('.sheet'), close);
      return close;
    },
    icon(n, s) { return '<svg width="' + (s || 20) + '" height="' + (s || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; },
    photo(file, max) { // compress a camera photo to a small JPEG data URL
      return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => {
        const sc = Math.min(1, (max || 640) / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', .62)); }; im.onerror = rej; im.src = r.result; }; r.onerror = rej; r.readAsDataURL(file); });
    },
    render() { render(); },
    go: p => go(p)
  };

  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    users: '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M20 6 9 17l-5-5"/>', camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>', chart: '<path d="M3 3v18h18M7 15l4-4 3 3 5-6"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"/>',
    board: '<rect x="3" y="3" width="7" height="18" rx="1.5"/><rect x="14" y="3" width="7" height="11" rx="1.5"/>', tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>', download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>', sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>', dollar: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>', wifi: '<path d="M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0M2 8.82a15 15 0 0 1 20 0M12 20h.01"/>'
  };

  // ------------------------------------------------------------------ router + shell
  function route() { const h = location.hash.replace(/^#\/?/, '').split('/'); return { tab: h[0] || '', arg: decodeURIComponent(h.slice(1).join('/') || '') }; }
  function go(p) { if (location.hash === '#/' + p) render(); else location.hash = '#/' + p; }
  window.addEventListener('hashchange', render);

  function render() {
    const root = document.getElementById('app'), u = Core.me();
    if (!u || !Core.org()) { if (u) Store.del('session'); root.innerHTML = authView(); bindAuth(); return; }
    const tabs = A.tabs(u.role).concat([{ key: 'me', label: 'Profile', icon: 'user', render: profileView }]);
    const r = route(); const tab = tabs.find(t => t.key === r.tab) || tabs[0];
    const nav = tabs.filter(t => !t.hidden).map(t => '<a href="#/' + t.key + '" class="' + (t === tab || t.key === tab.parent ? 'on' : '') + '">' + Core.icon(t.icon, 22) + '<span>' + t.label + '</span></a>').join('');
    const navOn = tab.hidden ? (tabs.find(t => t.key === tab.parent) || {}) : tab;
    root.innerHTML = '<div class="shell"><aside class="side"><div class="logo">' + Core.icon(A.logo, 22) + '<b>' + A.name + '</b></div><nav>' + nav + '</nav>' +
      '<div class="org"><small>' + Core.esc(roleLabel(u.role)) + '</small><b>' + Core.esc(Core.org().name) + '</b></div></aside>' +
      '<header class="top"><div class="logo">' + Core.icon(A.logo, 20) + '<b>' + Core.esc(Core.org().name) + '</b></div><a class="avatar" href="#/me" aria-label="Profile">' + Core.esc(u.name[0]) + '</a></header>' +
      '<main class="main" id="main"></main><nav class="tabbar">' + nav + '</nav></div>';
    const main = document.getElementById('main');
    const out = tab.render(main, r.arg, u);
    if (typeof out === 'string') main.innerHTML = out;
    if (tab.mount) tab.mount(main, r.arg, u);
    main.focus && main.scrollTo && main.scrollTo(0, 0);
    // a new page rises in and its numbers count up; a re-render of the same page (after a save) stays still
    const key = location.hash || '#/';
    if (key !== render.last) {
      render.last = key; main.classList.add('enter');
      main.querySelectorAll('.list .item, .stats4 .stat, .kc').forEach((el, i) => el.style.setProperty('--i', Math.min(i, 8)));
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) main.querySelectorAll('.stat b').forEach(countUp);
    }
  }
  function countUp(b) {
    const orig = b.textContent, m = orig.match(/^(\D*)([\d,]+)(\D*)$/); if (!m) return;
    const to = +m[2].replace(/,/g, ''); if (!to) return;
    const t0 = performance.now(), dur = 700;
    const step = now => { const k = Math.min(1, (now - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      b.textContent = m[1] + (m[2].includes(',') || v >= 1000 && orig.includes(',') ? v.toLocaleString('en-US') : v) + m[3]; if (k < 1) requestAnimationFrame(step); else b.textContent = orig; };
    requestAnimationFrame(step);
  }
  const roleLabel = k => (A.roles.find(r => r.key === k) || {}).label || k;

  // ------------------------------------------------------------------ auth screens
  function authView() {
    const roles = A.roles.map((r, i) => '<label class="opt"><input type="radio" name="role" value="' + r.key + '"' + (i ? '' : ' checked') + '>' + r.label + '</label>').join('');
    const demos = A.roles.map(r => '<button class="btn ghost" data-demo="' + r.key + '">' + Core.icon('user', 18) + ' Try as ' + r.short + '</button>').join('');
    const feats = [['user', 'A login for everyone', 'Each person gets their own account and user ID.'],
      ['users', A.roles.map(r => r.label).join(' · '), 'Each role sees only the screens it needs.'],
      ['download', 'Installs like an app', 'From Chrome, or Add to Home Screen on iPhone. Works offline.']];
    const aside = '<aside class="auth-aside"><div class="logo">' + Core.icon(A.logo, 26) + '<b>' + A.name + '</b></div><h2>' + Core.esc(A.tagline) + '</h2>' +
      '<ul>' + feats.map(f => '<li>' + Core.icon(f[0], 20) + '<span><b>' + Core.esc(f[1]) + '</b>' + f[2] + '</span></li>').join('') + '</ul>' +
      '<div class="idcard"><span class="avatar">' + Core.esc(A.demoUsers[0].name[0]) + '</span><span><small>Your user ID</small><code>' + A.idPrefix + '-7KQ2PX</code></span></div></aside>';
    return '<div class="auth split">' + aside + '<div class="auth-main"><div class="auth-card"><div class="logo big">' + Core.icon(A.logo, 30) + '<b>' + A.name + '</b></div><p class="muted">' + A.tagline + '</p>' +
      '<div class="demo-row">' + demos + '</div><div class="or"><span>or use your own account</span></div>' +
      '<div class="seg2" role="tablist"><button data-mode="in" class="on">Sign in</button><button data-mode="up">Create account</button></div>' +
      '<form id="authf" class="form" autocomplete="on"><div class="up-only" hidden><label>Your name<input name="name" autocomplete="name"></label>' +
      '<div class="roles">' + roles + '</div>' +
      '<label class="org-new">Business name<input name="orgName" placeholder="e.g. ' + Core.esc(A.demoName.replace(' (demo)', '')) + '"></label>' +
      '<label class="org-join" hidden>Business code<input name="orgCode" placeholder="e.g. DEMO" autocapitalize="characters"></label></div>' +
      '<label>Email<input name="email" type="email" required autocomplete="email"></label>' +
      '<label>Password<input name="password" type="password" required minlength="6" autocomplete="current-password"></label>' +
      '<p class="err" id="aerr" role="alert"></p><button class="btn block" type="submit" id="asub">Sign in</button></form>' +
      '<p class="fine">' + Core.icon('key', 14) + ' Demo app: accounts and data are stored only in this browser, with passwords hashed. ' +
      'A real build for your business keeps them on a secure server so your team shares them across devices.</p>' +
      '<p class="fine"><a href="/">&larr; Built by Summit IT Services</a></p></div></div></div>';
  }
  function bindAuth() {
    let mode = 'in'; const f = document.getElementById('authf');
    document.querySelectorAll('[data-demo]').forEach(b => b.onclick = () => Core.demo(b.dataset.demo));
    const setRole = () => { const r = A.roles.find(x => x.key === (f.role.value || A.roles[0].key)); f.querySelector('.org-new').hidden = !!r.joins; f.querySelector('.org-join').hidden = !r.joins; };
    f.querySelectorAll('input[name=role]').forEach(i => i.onchange = setRole);
    document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
      mode = b.dataset.mode; document.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('on', x === b));
      f.querySelector('.up-only').hidden = mode === 'in'; document.getElementById('asub').textContent = mode === 'in' ? 'Sign in' : 'Create my account';
      f.password.autocomplete = mode === 'in' ? 'current-password' : 'new-password'; setRole();
    });
    f.onsubmit = async e => {
      e.preventDefault(); const err = document.getElementById('aerr'); err.textContent = '';
      try {
        if (mode === 'in') await Core.signIn(f.email.value, f.password.value);
        else { const u = await Core.signUp({ name: f.name.value, email: f.email.value, password: f.password.value, role: f.role.value, orgName: f.orgName.value, orgCode: f.orgCode.value });
          Core.toast('Welcome, ' + u.name + '! Your user ID is ' + u.id, 5000); }
        go('');
      } catch (x) { err.textContent = x.message; }
    };
  }

  // ------------------------------------------------------------------ profile (shared)
  function profileView(main, arg, u) {
    const o = Core.org(), others = Object.values(users()).filter(x => x.id !== u.id);
    const r = A.roles.find(x => x.key === u.role);
    const share = A.roles.filter(x => x.joins).map(x => x.label.toLowerCase()).join(' and ');
    return '<h1>Profile</h1><div class="card prof"><div class="avatar xl">' + Core.esc(u.name[0]) + '</div><div><h2>' + Core.esc(u.name) + '</h2><p class="muted">' + Core.esc(u.email) + ' · ' + Core.esc(r.label) + '</p></div></div>' +
      '<div class="grid2"><div class="card"><small class="muted">Your user ID</small><div class="idline"><code>' + u.id + '</code><button class="btn ghost sm" data-copy="' + u.id + '">' + Core.icon('copy', 16) + ' Copy</button></div>' +
      '<p class="muted small">Every person gets their own ID. Bookings, jobs and photos are saved under it.</p></div>' +
      '<div class="card"><small class="muted">Business</small><h3>' + Core.esc(o.name) + '</h3><div class="idline"><code>' + o.code + '</code><button class="btn ghost sm" data-copy="' + o.code + '">' + Core.icon('copy', 16) + ' Copy</button></div>' +
      (share && !r.joins ? '<p class="muted small">Share this code with your ' + share + ' so they can create their own logins.</p>' : '') + '</div></div>' +
      '<div class="card"><h3>' + Core.icon('download', 18) + ' Install this app</h3><p class="muted small">Works like a normal app: its own icon, full screen, and it opens offline.</p>' +
      '<button class="btn" id="inst">Install app</button><p class="muted small" id="insthelp"></p></div>' +
      (others.length ? '<div class="card"><h3>Other accounts on this device</h3>' + others.map(x => '<div class="row-between"><span>' + Core.esc(x.name) + ' <small class="muted">· ' + Core.esc(roleLabel(x.role)) + (x.org === 'DEMO' ? ' (demo)' : '') + '</small></span>' +
        (x.org === 'DEMO' ? '<button class="btn ghost sm" data-switch="' + x.id + '">Switch</button>' : '<small class="muted">sign in with password</small>') + '</div>').join('') + '</div>' : '') +
      '<div class="row-gap"><button class="btn ghost" id="so">' + Core.icon('logout', 18) + ' Sign out</button>' + (u.org === 'DEMO' ? '<button class="btn ghost" id="rd">Reset demo data</button>' : '') + '</div>';
  }
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-copy]'); if (c) { navigator.clipboard && navigator.clipboard.writeText(c.dataset.copy); Core.toast('Copied ' + c.dataset.copy); }
    const s = e.target.closest('[data-switch]'); if (s) { const x = users()[s.dataset.switch]; if (x && x.org === 'DEMO') { Store.set('session', x.id); go(''); } }
    if (e.target.closest('#so')) Core.signOut();
    if (e.target.closest('#rd') && confirm('Reset the demo data to how it started?')) Core.resetDemo();
    if (e.target.closest('#inst')) install();
  });

  // ------------------------------------------------------------------ install + offline
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
  function install() {
    const help = document.getElementById('insthelp');
    if (deferred) { deferred.prompt(); deferred.userChoice.then(c => { if (c.outcome === 'accepted') Core.toast('Installed! Find it on your home screen or desktop.'); deferred = null; }); return; }
    if (matchMedia('(display-mode: standalone)').matches) { help.textContent = 'You’re already using the installed app.'; return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    help.textContent = ios ? 'On iPhone/iPad: tap the Share button in Safari, then "Add to Home Screen".' : 'In Chrome or Edge: open the browser menu (⋮) and choose "Install app" or "Save and share → Install page as app".';
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.addEventListener('DOMContentLoaded', render);
})();
