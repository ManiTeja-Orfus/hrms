/* Hash router with per-route permission checks (direct URL access is also protected). */
const Router = {
  routes: [
    { path: '', mod: 'dashboard', perm: 'dashboard.view' },
    { path: 'organisation', mod: 'organisation', perm: 'org.view' },
    { path: 'employees', mod: 'employees', perm: 'emp.view' },
    { path: 'employees/:id', mod: 'employees', view: 'profile', perm: 'emp.view' },
    { path: 'onboarding', mod: 'onboarding', perm: 'onb.view' },
    { path: 'onboarding/new', mod: 'onboarding', view: 'wizard', perm: 'onb.create' },
    { path: 'onboarding/:id/edit', mod: 'onboarding', view: 'wizard', perm: 'onb.create' },
    { path: 'onboarding/:id', mod: 'onboarding', view: 'detail', perm: 'onb.view' },
    { path: 'attendance', mod: 'attendance', perm: 'att.view' },
    { path: 'leave', mod: 'leave', perm: 'leave.view' },
    { path: 'transfers', mod: 'transfers', perm: 'trf.view' },
    { path: 'transfers/new', mod: 'transfers', view: 'new', perm: 'trf.create' },
    { path: 'transfers/:id', mod: 'transfers', view: 'detail', perm: 'trf.view' },
    { path: 'salary', mod: 'salary', perm: 'sal.view' },
    { path: 'payroll', mod: 'payroll', perm: 'pay.view' },
    { path: 'payroll/:id', mod: 'payroll', view: 'run', perm: 'pay.view' },
    { path: 'pms', mod: 'pms', perm: 'pms.view' },
    { path: 'exit', mod: 'exit', perm: 'exit.view' },
    { path: 'exit/:id', mod: 'exit', view: 'detail', perm: 'exit.view' },
    { path: 'settlement/:id', mod: 'exit', view: 'settlement', perm: 'exit.view' },
    { path: 'reports', mod: 'reports', perm: 'reports.view' },
    { path: 'settings', mod: 'settings', perm: 'settings.view' },
    { path: 'audit', mod: 'settings', view: 'audit', perm: 'settings.view' }
  ],
  parse() { const h = decodeURIComponent(location.hash.replace(/^#\/?/, '')); const [p, q] = h.split('?'); return { path: (p || '').replace(/\/$/, ''), query: Object.fromEntries(new URLSearchParams(q || '')) }; },
  match(path) {
    const seg = path ? path.split('/') : [];
    for (const r of this.routes) {
      const rs = r.path ? r.path.split('/') : []; if (rs.length !== seg.length) continue;
      const params = {}; let ok = true;
      rs.forEach((s, i) => { if (s.startsWith(':')) params[s.slice(1)] = seg[i]; else if (s !== seg[i]) ok = false; });
      if (ok) return { route: r, params };
    }
    return null;
  },
  start() { window.addEventListener('hashchange', () => this.render()); this.render(); },
  go(h) { if (location.hash === h) this.render(); else location.hash = h; },
  setQuery(patch) { const { path, query } = this.parse(); const q = new URLSearchParams(Object.assign(query, patch)); [...q.keys()].forEach(k => { if (q.get(k) === '' || q.get(k) == null) q.delete(k); }); history.replaceState(null, '', '#/' + path + (q.toString() ? '?' + q : '')); },
  reload() { this.render(true); },
  render(keepScroll) {
    App.destroyCharts(); UI.closeAll(); document.body.classList.remove('sb-open');
    const { path, query } = this.parse(); const m = this.match(path); const el = document.getElementById('view');
    el.onclick = null; el.onchange = null; el.oninput = null;
    if (!m) { el.innerHTML = UI.page({ title: 'Page not found' }) + UI.card('', UI.empty('The page you requested does not exist', 'map-pin-off')); Shell.setActive(''); UI.icons(); return; }
    Shell.setActive(m.route.mod, path, query);
    if (!Perm.can(m.route.perm)) { UI.denied(el, `The ${Perm.role().label} role does not have the "${m.route.perm}" permission required for this screen.`); return; }
    try { Modules[m.route.mod].render(el, { view: m.route.view, params: m.params, query }); }
    catch (e) { console.error(e); el.innerHTML = UI.alert('danger', 'Something went wrong rendering this screen: ' + U.esc(e.message)); }
    UI.icons(); if (!keepScroll) window.scrollTo(0, 0);
  }
};
