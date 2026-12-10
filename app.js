/* Turnover Crew: vacation-rental cleaning jobs, checklists and photo reports. Demo app by Summit IT Services. */
(function () {
  const ROOMS = [
    ['Kitchen', ['Dishes washed and put away', 'Counters, stove and sink wiped', 'Fridge emptied of guest food', 'Coffee, filters and soap restocked']],
    ['Bathrooms', ['Toilets, showers and tubs sanitized', 'Mirrors and fixtures polished', 'Fresh towels folded (2 per guest)', 'Toilet paper: 2 spare rolls']],
    ['Bedrooms', ['Beds stripped and remade', 'Under beds checked for left items', 'Closets: hangers, extra blanket']],
    ['Living & entry', ['Floors vacuumed and mopped', 'Fireplace glass and remotes wiped', 'Trash and recycling out']],
    ['Hot tub & outside', ['Water tested and chemicals added', 'Cover closed and locked', 'Deck and steps cleared of snow']]
  ];
  const ITEMS = []; ROOMS.forEach((r, i) => r[1].forEach((x, j) => ITEMS.push(i + '.' + j)));
  const C = () => window.Core;
  const uid = () => C().rid(8);

  function blank() { return { properties: [], jobs: [] }; }
  function seed() {
    const t = new Date(), iso = d => C().iso(new Date(t.getTime() + d * 864e5));
    const P = [
      ['p1', 'Peak 8 Fireside Condo #304', 'Breckenridge', 2, 2, true, 'Lockbox 4417 · park in spot 12'],
      ['p2', 'Aspen Hollow Cabin', 'Frisco', 4, 3, true, 'Keypad 0915 · dogs allowed, lint-roll the couch'],
      ['p3', 'Lakeview Townhome', 'Dillon', 4, 4, true, 'Garage code 2290 · towels in hall closet'],
      ['p4', 'Slopeside Studio Loft', 'Keystone', 1, 1, false, 'Front desk has the key · ski locker #18'],
      ['p5', 'Wildernest Getaway', 'Silverthorne', 3, 2, false, 'Keypad 7781 · snow shovel in the entry']
    ].map(a => ({ id: a[0], name: a[1], town: a[2], beds: a[3], baths: a[4], tub: a[5], notes: a[6] }));
    const all = {}; ITEMS.forEach(k => all[k] = true);
    const some = {}; ITEMS.slice(0, 9).forEach(k => some[k] = true);
    const J = [
      { id: 'j1', prop: 'p1', date: iso(0), out: '10:00', in: '16:00', cleaner: 'TC-DEMOC', status: 'progress', checks: some, photos: ['img/beds.jpg'], issues: [] },
      { id: 'j2', prop: 'p2', date: iso(0), out: '10:00', in: '15:00', cleaner: 'TC-DEMOD', status: 'ready', checks: all, photos: ['img/hero.jpg', 'img/kitchen.jpg', 'img/hottub.jpg'], issues: [{ t: 'Lamp bulb out in bedroom 2: replaced', ts: Date.now() - 36e5 }], readyAt: Date.now() - 2 * 36e5 },
      { id: 'j3', prop: 'p3', date: iso(0), out: '11:00', in: '16:00', cleaner: 'TC-DEMOC', status: 'todo', checks: {}, photos: [], issues: [] },
      { id: 'j4', prop: 'p4', date: iso(0), out: '10:00', in: '17:00', cleaner: null, status: 'todo', checks: {}, photos: [], issues: [] },
      { id: 'j5', prop: 'p5', date: iso(1), out: '10:00', in: '16:00', cleaner: 'TC-DEMOD', status: 'todo', checks: {}, photos: [], issues: [] },
      { id: 'j6', prop: 'p1', date: iso(1), out: '10:00', in: '16:00', cleaner: 'TC-DEMOC', status: 'todo', checks: {}, photos: [], issues: [] },
      { id: 'j7', prop: 'p3', date: iso(3), out: '10:00', in: '16:00', cleaner: null, status: 'todo', checks: {}, photos: [], issues: [] }
    ];
    return { properties: P, jobs: J };
  }

  const prop = id => C().data().properties.find(p => p.id === id) || { name: 'Deleted property', town: '' };
  const pct = j => Math.round(100 * ITEMS.filter(k => j.checks[k]).length / ITEMS.length);
  const chip = j => j.status === 'ready' ? '<span class="chip green">Ready</span>' : j.status === 'progress' ? '<span class="chip amber">Cleaning</span>' : '<span class="chip gray">Not started</span>';
  const cleaners = () => C().usersOfOrg('cleaner');

  function jobRow(j, mgr) {
    const p = prop(j.prop), E = C().esc;
    return '<a class="item" href="#/job/' + j.id + '"><div class="grow"><b>' + E(p.name) + '</b><span class="muted small">' + E(p.town) + ' · out ' + j.out + ' · in ' + j.in +
      (mgr ? ' · ' + E(j.cleaner ? C().userName(j.cleaner) : 'Unassigned') : '') + '</span><div class="bar" style="margin-top:8px"><i style="width:' + pct(j) + '%"></i></div></div>' + chip(j) + '</a>';
  }

  // ---------------------------------------------------------------- manager: today board
  function board(main) {
    const d = C().data(), today = C().today(), js = d.jobs.filter(j => j.date === today), E = C().esc;
    const n = s => js.filter(j => j.status === s).length;
    main.innerHTML = '<div class="row-between" style="border:0;padding:0 0 10px"><h1 style="margin:0">Today’s turnovers</h1><button class="btn" id="addj">' + C().icon('plus', 18) + ' Add turnover</button></div>' +
      '<p class="muted">' + C().day(Date.now()) + '</p><div class="stats4">' +
      [[js.length, 'turnovers'], [n('ready'), 'ready for guests'], [n('progress'), 'being cleaned'], [js.filter(j => !j.cleaner).length, 'unassigned']].map(s => '<div class="stat"><b>' + s[0] + '</b><span>' + s[1] + '</span></div>').join('') + '</div>' +
      '<div class="list">' + (js.length ? js.sort((a, b) => a.in.localeCompare(b.in)).map(j => jobRow(j, true)).join('') : '<div class="empty">No turnovers today.</div>') + '</div>' +
      (js.filter(j => !j.cleaner).length ? '<div class="card"><h3>' + C().icon('alert', 18) + ' Needs a cleaner</h3>' + js.filter(j => !j.cleaner).map(j => '<div class="row-between"><span>' + E(prop(j.prop).name) + '</span><select data-assign="' + j.id + '"><option value="">Assign…</option>' +
        cleaners().map(c => '<option value="' + c.id + '">' + E(c.name) + '</option>').join('') + '</select></div>').join('') + '</div>' : '');
    main.querySelector('#addj').onclick = addJob;
    main.querySelectorAll('[data-assign]').forEach(s => s.onchange = () => { C().save(d => { d.jobs.find(j => j.id === s.dataset.assign).cleaner = s.value || null; }); C().toast('Assigned. ' + C().userName(s.value) + ' gets a notification.'); C().render(); });
  }
  function addJob() {
    const d = C().data(), E = C().esc;
    C().modal('<h2>New turnover</h2><form class="form" id="jf"><label>Property<select name="prop">' + d.properties.map(p => '<option value="' + p.id + '">' + E(p.name) + '</option>').join('') + '</select></label>' +
      '<label>Date<input type="date" name="date" value="' + C().today() + '"></label><div class="two"><label>Checkout<input type="time" name="out" value="10:00"></label><label>Next check-in<input type="time" name="in" value="16:00"></label></div>' +
      '<label>Cleaner<select name="cleaner"><option value="">Unassigned</option>' + cleaners().map(c => '<option value="' + c.id + '">' + E(c.name) + '</option>').join('') + '</select></label>' +
      '<button class="btn block">Add turnover</button><p class="muted small">In a live build, turnovers are created automatically from your Airbnb / VRBO calendars.</p></form>', (s, close) => {
      s.querySelector('#jf').onsubmit = e => { e.preventDefault(); const f = e.target;
        if (!d.properties.length) { C().toast('Add a property first.'); return; }
        C().save(d => d.jobs.push({ id: uid(), prop: f.prop.value, date: f.date.value, out: f.out.value, in: f.in.value, cleaner: f.cleaner.value || null, status: 'todo', checks: {}, photos: [], issues: [] }));
        close(); C().toast('Turnover added'); C().render(); };
    });
  }

  // ---------------------------------------------------------------- schedule (both)
  function schedule(main, arg, u) {
    const d = C().data(), mine = u.role === 'cleaner', E = C().esc;
    let html = '<h1>Next 7 days</h1>';
    for (let i = 0; i < 7; i++) {
      const iso = C().addDays(C().today(), i), js = d.jobs.filter(j => j.date === iso && (!mine || j.cleaner === u.id || !j.cleaner));
      html += '<h3 style="margin-top:18px">' + (i ? C().day(iso + 'T12:00') : 'Today') + ' <span class="muted small">· ' + js.length + ' job' + (js.length === 1 ? '' : 's') + '</span></h3>' +
        '<div class="list">' + (js.map(j => jobRow(j, !mine)).join('') || '<div class="muted small" style="padding:4px 0 8px">Nothing scheduled.</div>') + '</div>';
    }
    main.innerHTML = html;
  }

  // ---------------------------------------------------------------- cleaner: my jobs
  function myJobs(main, arg, u) {
    const d = C().data(), today = C().today(), js = d.jobs.filter(j => j.date === today && j.cleaner === u.id), open = d.jobs.filter(j => j.date === today && !j.cleaner), E = C().esc;
    main.innerHTML = '<h1>Hi ' + E(u.name.split(' ')[0]) + ' \u{1F44B}</h1><p class="muted">' + C().day(Date.now()) + ' · ' + js.length + ' turnover' + (js.length === 1 ? '' : 's') + ' for you today</p>' +
      '<div class="list">' + (js.map(j => jobRow(j)).join('') || '<div class="empty">No jobs for you today.</div>') + '</div>' +
      (open.length ? '<h3 style="margin-top:22px">Open jobs you can pick up</h3>' + open.map(j => '<div class="card row-between"><span><b>' + E(prop(j.prop).name) + '</b><br><span class="muted small">out ' + j.out + ' · in ' + j.in + '</span></span><button class="btn sm" data-claim="' + j.id + '">Take it</button></div>').join('') : '');
    main.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => { C().save(d => { d.jobs.find(j => j.id === b.dataset.claim).cleaner = u.id; }); C().toast('It’s yours. Your manager has been told.'); C().render(); });
  }

  // ---------------------------------------------------------------- job detail
  function job(main, id, u) {
    const d = C().data(), j = d.jobs.find(x => x.id === id), E = C().esc;
    if (!j) { main.innerHTML = '<div class="empty">That job no longer exists. <a href="#/">Back</a></div>'; return; }
    const p = prop(j.prop), mgr = u.role === 'manager';
    let rooms = '';
    ROOMS.forEach((r, i) => {
      rooms += '<h3 style="margin-top:16px">' + r[0] + '</h3>' + r[1].map((x, k) => { const key = i + '.' + k, on = !!j.checks[key];
        return '<label class="check' + (on ? ' done' : '') + '"><input type="checkbox" data-k="' + key + '"' + (on ? ' checked' : '') + (j.status === 'ready' ? ' disabled' : '') + '><span>' + x + '</span></label>'; }).join('');
    });
    main.innerHTML = '<a href="#/' + (mgr ? '' : '') + '" class="muted small">&larr; Back</a><div class="row-between" style="border:0"><div><h1 style="margin:8px 0 2px">' + E(p.name) + '</h1><span class="muted">' + E(p.town) + ' · ' + C().day(j.date + 'T12:00') + ' · out ' + j.out + ' · next guest ' + j.in + '</span></div>' + chip(j) + '</div>' +
      '<div class="card" style="margin-top:12px"><span class="muted small">' + C().icon('key', 15) + ' Access &amp; notes</span><p style="margin:6px 0 0">' + E(p.notes || 'No notes') + '</p>' +
      '<p class="muted small" style="margin:8px 0 0">' + p.beds + ' bed · ' + p.baths + ' bath' + (p.tub ? ' · hot tub' : '') + ' · Cleaner: ' + E(j.cleaner ? C().userName(j.cleaner) : 'Unassigned') + '</p></div>' +
      '<div class="card"><div class="row-between" style="border:0;padding:0 0 6px"><b>Checklist</b><span class="muted small" id="pc">' + pct(j) + '% done</span></div><div class="bar"><i id="pb" style="width:' + pct(j) + '%"></i></div>' + rooms + '</div>' +
      '<div class="card"><h3>' + C().icon('camera', 18) + ' Photos <span class="muted small">(' + j.photos.length + ')</span></h3><div class="thumbs">' + j.photos.map(s => '<img src="' + E(s) + '" alt="Turnover photo">').join('') + '</div>' +
      (j.status !== 'ready' ? '<label class="btn ghost" style="margin-top:12px">' + C().icon('camera', 18) + ' Add photo<input type="file" accept="image/*" capture="environment" id="ph" hidden></label>' : '') + '</div>' +
      '<div class="card"><h3>' + C().icon('alert', 18) + ' Issues &amp; damage</h3>' + (j.issues.map(x => '<div class="row-between"><span>' + E(x.t) + '</span><span class="muted small">' + C().time(x.ts) + '</span></div>').join('') || '<p class="muted small">None reported.</p>') +
      '<form id="isf" class="form" style="grid-template-columns:1fr auto;margin-top:8px"><input name="t" placeholder="e.g. Stain on sofa, photo added"><button class="btn ghost">Report</button></form></div>' +
      (j.status === 'ready' ? '<div class="card" style="background:#dcfce7;border-color:#bbf7d0"><b>Guest-ready at ' + C().time(j.readyAt) + '.</b> The owner received this report with ' + j.photos.length + ' photos.</div>'
        : '<button class="btn block ok" id="rdy">' + C().icon('check', 18) + ' Mark guest-ready</button>');
    main.querySelectorAll('[data-k]').forEach(c => c.onchange = () => {
      C().save(d => { const x = d.jobs.find(q => q.id === id); x.checks[c.dataset.k] = c.checked; if (x.status === 'todo') x.status = 'progress'; });
      c.closest('.check').classList.toggle('done', c.checked); const v = pct(C().data().jobs.find(q => q.id === id)); main.querySelector('#pb').style.width = v + '%'; main.querySelector('#pc').textContent = v + '% done';
    });
    const ph = main.querySelector('#ph');
    if (ph) ph.onchange = async () => { if (!ph.files[0]) return; try { const src = await C().photo(ph.files[0], 640);
      C().save(d => { const x = d.jobs.find(q => q.id === id); x.photos.push(src); if (x.status === 'todo') x.status = 'progress'; }); C().toast('Photo added'); C().render(); } catch (e) { C().toast('Couldn’t read that photo.'); } };
    main.querySelector('#isf').onsubmit = e => { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return; C().save(d => d.jobs.find(q => q.id === id).issues.push({ t, ts: Date.now() })); C().toast('Reported. The manager gets a notification.'); C().render(); };
    const r = main.querySelector('#rdy');
    if (r) r.onclick = () => { const x = C().data().jobs.find(q => q.id === id), left = ITEMS.length - ITEMS.filter(k => x.checks[k]).length;
      if (left && !confirm(left + ' checklist item' + (left > 1 ? 's are' : ' is') + ' not ticked. Mark ready anyway?')) return;
      if (!x.photos.length && !confirm('No photos yet. Owners love photos. Mark ready anyway?')) return;
      C().save(d => { const q = d.jobs.find(z => z.id === id); q.status = 'ready'; q.readyAt = Date.now(); });
      C().toast('Guest-ready! The owner got a text with the photo report.', 4500); C().render(); };
  }

  // ---------------------------------------------------------------- properties (manager)
  function properties(main) {
    const d = C().data(), E = C().esc;
    main.innerHTML = '<div class="row-between" style="border:0;padding:0 0 10px"><h1 style="margin:0">Properties</h1><button class="btn" id="addp">' + C().icon('plus', 18) + ' Add property</button></div><div class="list">' +
      (d.properties.map(p => '<div class="item"><div class="grow"><b>' + E(p.name) + '</b><span class="muted small">' + E(p.town) + ' · ' + p.beds + ' bd · ' + p.baths + ' ba' + (p.tub ? ' · hot tub' : '') + '</span><br><span class="small">' + E(p.notes) + '</span></div>' +
        '<span class="chip">' + d.jobs.filter(j => j.prop === p.id && j.date >= C().today()).length + ' upcoming</span></div>').join('') || '<div class="empty">No properties yet. Add your first one.</div>') + '</div>' +
      '<div class="card"><h3>' + C().icon('users', 18) + ' Your crew</h3>' + cleaners().map(c => '<div class="row-between"><span>' + E(c.name) + '</span><code>' + c.id + '</code></div>').join('') +
      '<p class="muted small">Cleaners join with your business code <code>' + C().org().code + '</code>. Each gets their own login and user ID.</p></div>';
    main.querySelector('#addp').onclick = () => C().modal('<h2>Add property</h2><form class="form" id="pf"><label>Name<input name="name" required placeholder="e.g. Main St Condo #2"></label><label>Town<select name="town"><option>Breckenridge</option><option>Frisco</option><option>Keystone</option><option>Silverthorne</option><option>Dillon</option><option>Copper Mountain</option></select></label>' +
      '<div class="two"><label>Bedrooms<input name="beds" type="number" min="0" value="2"></label><label>Bathrooms<input name="baths" type="number" min="1" value="2"></label></div><label class="check" style="border:0"><input type="checkbox" name="tub"> <span>Hot tub</span></label>' +
      '<label>Access notes<textarea name="notes" placeholder="Door code, parking, quirks"></textarea></label><button class="btn block">Save property</button></form>', (s, close) => {
      s.querySelector('#pf').onsubmit = e => { e.preventDefault(); const f = e.target;
        C().save(d => d.properties.push({ id: uid(), name: f.name.value.trim(), town: f.town.value, beds: +f.beds.value, baths: +f.baths.value, tub: f.tub.checked, notes: f.notes.value.trim() })); close(); C().toast('Property saved'); C().render(); };
    });
  }

  window.APP = {
    id: 'turnover-crew', name: 'Turnover Crew', logo: 'sparkle', idPrefix: 'TC', orgPrefix: 'CO', demoName: 'Clean Line Turnovers (demo)',
    tagline: 'Turnover schedules, checklists and photo reports for vacation-rental cleaning teams.',
    roles: [{ key: 'manager', label: 'Manager / owner', short: 'a manager' }, { key: 'cleaner', label: 'Cleaner', short: 'a cleaner', joins: true }],
    demoUsers: [{ id: 'TC-DEMOM', name: 'Alex Rivera', email: 'manager@demo', role: 'manager' }, { id: 'TC-DEMOC', name: 'Rosa M.', email: 'rosa@demo', role: 'cleaner' },
                { id: 'TC-DEMOD', name: 'Diego S.', email: 'diego@demo', role: 'cleaner' }],
    blank, seed,
    tabs(role) {
      const jobTab = { key: 'job', label: 'Job', hidden: true, parent: '', render: job };
      return role === 'manager'
        ? [{ key: '', label: 'Today', icon: 'home', render: board }, { key: 'week', label: 'Schedule', icon: 'calendar', render: schedule }, { key: 'props', label: 'Properties', icon: 'key', render: properties }, jobTab]
        : [{ key: '', label: 'My jobs', icon: 'home', render: myJobs }, { key: 'week', label: 'Schedule', icon: 'calendar', render: schedule }, jobTab];
    }
  };
})();
