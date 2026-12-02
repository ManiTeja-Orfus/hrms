/* ===== Application bootstrap, shell (sidebar + top navigation), audit + notifications ===== */
const App = {
  user: null, state: { company: 'ALL', fy: '2026-27' }, charts: [],
  init() {
    Seed.ensure();
    const s = Storage.get('session', null);
    const u = s && DB.find('users', s.userId);
    if (!u || u.status !== 'Active') { Storage.remove('session'); location.replace('login.html'); return; }
    this.user = u;
    Object.assign(this.state, Storage.get('ui_' + u.id, {}));
    if (!Perm.isGroup()) this.state.company = u.companyId;
    if (window.Chart) { Chart.defaults.font.family = 'Inter, system-ui, sans-serif'; Chart.defaults.color = '#64748b'; Chart.defaults.plugins.legend.labels.boxWidth = 10; Chart.defaults.maintainAspectRatio = false; }
    Scheduler.run();
    Shell.render(); Router.start();
  },
  saveState() { Storage.set('ui_' + this.user.id, this.state); },
  setCompany(c) { this.state.company = c; this.saveState(); Shell.renderTop(); Router.reload(); UI.toast('Showing ' + (c === 'ALL' ? 'all companies' : Org.cname(c)), 'info'); },
  destroyCharts() { this.charts.forEach(c => { try { c.destroy(); } catch (e) { } }); this.charts = []; },
  chart(canvas, cfg) { if (!window.Chart || !canvas) return null; const c = new Chart(canvas, cfg); this.charts.push(c); return c; },
  notify(text, link, companyId) { DB.insert('notifications', { id: U.uid('N'), text, link, companyId, at: U.now(), read: false }); if (document.getElementById('topbar')) Shell.renderTop(); },
  audit(entity, entityId, action, detail) { DB.insert('audit', { id: U.uid('AU'), entity, entityId, action, detail: detail || '', by: this.user ? this.user.name : 'System', role: this.user ? this.user.role : '', at: U.now() }); },
  logout() { Storage.remove('session'); location.replace('login.html'); },
  setDemoDate(d) { const m = Object.assign({}, DB.getObj('meta', {})); m.demoDate = d; DB.setObj('meta', m); LeaveService._c = {}; Scheduler.run(); Shell.renderTop(); Router.reload(); UI.toast('System date set to ' + U.fd(d) + ' – scheduled transfers, revisions and exits were processed', 'info'); }
};

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard', href: '#/', perm: 'dashboard.view' },
  { id: 'organisation', label: 'Organisation', icon: 'building-2', perm: 'org.view', sub: [['Companies', '#/organisation?tab=companies'], ['Departments', '#/organisation?tab=departments'], ['Designations', '#/organisation?tab=designations'], ['Locations', '#/organisation?tab=locations'], ['Reporting Hierarchy', '#/organisation?tab=hierarchy']] },
  { id: 'employees', label: 'Employee Management', icon: 'users', perm: 'emp.view', sub: [['Employee Directory', '#/employees'], ['On Probation', '#/employees?status=Probation'], ['Requiring HR Action', '#/employees?pending=action']] },
  { id: 'onboarding', label: 'Onboarding', icon: 'user-plus', perm: 'onb.view', sub: [['Onboarding Cases', '#/onboarding'], ['New Onboarding', '#/onboarding/new', 'onb.create']] },
  { id: 'attendance', label: 'Attendance', icon: 'fingerprint', perm: 'att.view', sub: [['Daily Attendance', '#/attendance?tab=daily'], ['Monthly Attendance', '#/attendance?tab=monthly'], ['Attendance Summary', '#/attendance?tab=summary']] },
  { id: 'leave', label: 'Leave Management', icon: 'calendar-days', perm: 'leave.view', sub: [['Leave Dashboard', '#/leave?tab=dashboard'], ['Leave Balances', '#/leave?tab=balances'], ['Leave History', '#/leave?tab=history']] },
  { id: 'transfers', label: 'Employee Transfers', icon: 'arrow-left-right', perm: 'trf.view', sub: [['Transfer Requests', '#/transfers'], ['New Transfer', '#/transfers/new', 'trf.create'], ['Bulk Transfer', '#/transfers?tab=bulk', 'trf.create'], ['Transfer Templates', '#/transfers?tab=templates'], ['Transfer Letters', '#/transfers?tab=letters']] },
  { id: 'salary', label: 'Salary Management', icon: 'wallet', perm: 'sal.view', sub: [['Employee Salaries', '#/salary'], ['Salary Revisions', '#/salary?tab=revisions'], ['Salary Structures', '#/salary?tab=structures'], ['Salary Components', '#/salary?tab=components']] },
  { id: 'payroll', label: 'Payroll', icon: 'banknote', perm: 'pay.view', href: '#/payroll' },
  { id: 'pms', label: 'PMS Integration', icon: 'target', perm: 'pms.view', href: '#/pms', tag: 'Future' },
  { id: 'exit', label: 'Exit Management', icon: 'log-out', perm: 'exit.view', sub: [['Resignations', '#/exit'], ['Final Settlement', '#/exit?tab=settlements']] },
  { id: 'reports', label: 'Reports', icon: 'bar-chart-3', perm: 'reports.view', href: '#/reports' },
  { id: 'settings', label: 'Settings', icon: 'settings', perm: 'settings.view', href: '#/settings' }
];

const Shell = {
  render() { this.renderSide(); this.renderTop(); },
  renderSide() {
    const pinned = Storage.get('sb_pinned', true) !== false;
    const sb = document.getElementById('sidebar');
    sb.classList.toggle('sidebar-pinned', pinned);
    sb.classList.toggle('sidebar-collapsed', !pinned);
    sb.innerHTML = `<div class="sb-inner">
        <div class="sb-brand">
          <button type="button" class="sb-lock" id="sbPin" title="${pinned ? 'Unlock sidebar (auto-collapses)' : 'Lock sidebar open'}" aria-label="${pinned ? 'Unlock sidebar' : 'Lock sidebar open'}">${UI.ic(pinned ? 'lock' : 'lock-open')}</button>
          <div class="sb-brand-main">
            <div class="sb-logo">LG</div>
            <div class="sb-co"><b>Laila Group HRMS</b><span>My Company</span></div>
          </div>
        </div>
        <nav class="sb-nav">${NAV.filter(n => Perm.can(n.perm)).map(n => n.sub
          ? `<div class="sb-group" data-g="${n.id}"><a class="sb-item" data-toggle="${n.id}">${UI.ic(n.icon)}<span class="sb-label">${n.label}</span>${UI.ic('chevron-right', 'chev')}</a><div class="sb-sub">${n.sub.filter(s => !s[2] || Perm.can(s[2])).map(s => `<a href="${s[1]}">${s[0]}</a>`).join('')}</div></div>`
          : `<a class="sb-item" data-m="${n.id}" href="${n.href}">${UI.ic(n.icon)}<span class="sb-label">${n.label}</span>${n.tag ? `<span class="sb-tag">${n.tag}</span>` : ''}</a>`).join('')}</nav>
      </div>
      <div class="sb-foot"><span class="sb-ver-label">Prototype</span> · local browser</div>
      <button type="button" class="sb-fab" id="sbFab" title="${pinned ? 'Collapse sidebar' : 'Expand sidebar'}" aria-label="Toggle sidebar">${UI.ic(pinned ? 'chevron-left' : 'chevron-right')}</button>`;
    sb.querySelectorAll('[data-toggle]').forEach(a => a.onclick = e => { e.preventDefault(); a.parentElement.classList.toggle('open'); });
    const togglePin = () => {
      Storage.set('sb_pinned', !sb.classList.contains('sidebar-pinned'));
      const mod = (this._activeMod != null ? this._activeMod : ((location.hash || '#/').replace(/^#\/?/, '').split(/[/?]/)[0] || 'dashboard'));
      this.renderSide();
      this.setActive(mod || 'dashboard');
    };
    sb.querySelector('#sbPin').onclick = togglePin;
    sb.querySelector('#sbFab').onclick = togglePin;
    document.getElementById('backdrop').onclick = () => document.body.classList.remove('sb-open');
    UI.icons();
  },
  setActive(mod, path, query) {
    this._activeMod = mod;
    const sb = document.getElementById('sidebar'); const h = location.hash || '#/';
    sb.querySelectorAll('.active').forEach(x => x.classList.remove('active'));
    const top = sb.querySelector(`[data-m="${mod}"]`); if (top) top.classList.add('active');
    const g = sb.querySelector(`[data-g="${mod}"]`);
    if (g) { g.classList.add('open'); const links = [...g.querySelectorAll('.sb-sub a')]; const exact = links.find(a => a.getAttribute('href') === h) || links.find(a => h.startsWith(a.getAttribute('href').split('?')[0]) && !a.getAttribute('href').includes('?') ); if (exact) exact.classList.add('active'); else g.querySelector('.sb-item').classList.add('active'); }
  },
  renderTop() {
    const tb = document.getElementById('topbar'); const u = App.user; const grp = Perm.isGroup();
    const cos = Org.companies(); const notes = this.notes(); const unread = notes.filter(n => !n.read).length;
    const fys = ['2025-26', '2026-27', '2027-28'];
    tb.innerHTML = `<button class="icon-btn menu-btn" id="menuBtn">${UI.ic('menu')}</button>
      <div class="tb-select" title="${grp ? 'Switch company scope' : 'Company HR is restricted to own company'}">${UI.ic('building-2')}<select id="coSel" ${grp ? '' : 'disabled'}>${grp ? '<option value="ALL">All Companies</option>' : ''}${cos.filter(c => Perm.canCompany(c.id)).map(c => `<option value="${c.id}"${App.state.company === c.id ? ' selected' : ''}>${U.esc(c.displayName)}</option>`).join('')}</select></div>
      <div class="tb-select fy" title="Financial year">${UI.ic('calendar')}<select id="fySel">${fys.map(f => `<option${App.state.fy === f ? ' selected' : ''} value="${f}">FY ${f}</option>`).join('')}</select></div>
      <div class="tb-search">${UI.ic('search')}<input id="gSearch" placeholder="Search employees, IDs, pages…" autocomplete="off"><div class="search-results hidden" id="gResults"></div></div>
      <div class="grow"></div>
      <div class="demo-date" id="demoDate" title="Prototype system date – change it to run future-dated transfers / exits">${UI.ic('clock')}<span class="lbl">System date:</span> <b>${U.fd(U.today())}</b></div>
      <button class="icon-btn tb-help" id="helpBtn" title="Help & demo guide">${UI.ic('circle-help')}</button>
      <div style="position:relative"><button class="icon-btn" id="bellBtn" title="Notifications">${UI.ic('bell')}${unread ? `<span class="dot-count">${unread}</span>` : ''}</button><div class="dropdown hidden" id="bellDd" style="width:360px"></div></div>
      <div class="tb-user" id="userBtn">${UI.avatar(u.name)}<div class="meta"><b>${U.esc(u.name)}</b><span class="role-pill">${U.esc(Perm.role().label)}${u.companyId ? ' · ' + U.esc(Org.cname(u.companyId)) : ' · All companies'}</span></div>${UI.ic('chevron-down')}<div class="dropdown hidden" id="userDd"></div></div>`;
    UI.icons();
    tb.querySelector('#menuBtn').onclick = () => document.body.classList.toggle('sb-open');
    tb.querySelector('#coSel').onchange = e => App.setCompany(e.target.value);
    tb.querySelector('#fySel').onchange = e => { App.state.fy = e.target.value; App.saveState(); Router.reload(); UI.toast('Financial year FY ' + e.target.value, 'info'); };
    tb.querySelector('#demoDate').onclick = () => this.dateDialog();
    tb.querySelector('#helpBtn').onclick = () => this.help();
    this.bindSearch(); this.bindBell(); this.bindUser();
  },
  notes() { const ids = Perm.companies(); return DB.all('notifications').filter(n => !n.companyId || ids.includes(n.companyId)).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 20); },
  closeDd(except) { ['bellDd', 'userDd'].forEach(id => { if (id !== except) { const d = document.getElementById(id); if (d) d.classList.add('hidden'); } }); },
  bindBell() {
    const btn = document.getElementById('bellBtn'), dd = document.getElementById('bellDd');
    btn.onclick = e => { e.stopPropagation(); this.closeDd('bellDd'); const n = this.notes();
      dd.innerHTML = `<div class="dd-head flex between"><b>Notifications</b><button class="link-btn small" id="markAll">Mark all read</button></div><div style="max-height:380px;overflow:auto">${n.length ? n.map(x => `<a class="notif ${x.read ? '' : 'unread'}" href="${x.link || '#/'}" data-n="${x.id}">${U.esc(x.text)}<div class="xs muted">${U.fdt(x.at)}</div></a>`).join('') : UI.empty('No notifications', 'bell-off')}</div>`;
      dd.classList.toggle('hidden'); UI.icons();
      dd.querySelectorAll('[data-n]').forEach(a => a.onclick = () => { DB.update('notifications', a.dataset.n, { read: true }); setTimeout(() => this.renderTop(), 50); });
      dd.querySelector('#markAll').onclick = ev => { ev.stopPropagation(); n.forEach(x => x.read = true); DB.save('notifications'); this.renderTop(); };
    };
    document.onclick = e => { if (!e.target.closest('.dropdown') && !e.target.closest('#userBtn')) this.closeDd(); if (!e.target.closest('.tb-search')) { const r = document.getElementById('gResults'); if (r) r.classList.add('hidden'); } };
  },
  bindUser() {
    const btn = document.getElementById('userBtn'), dd = document.getElementById('userDd'); const u = App.user;
    btn.onclick = e => { if (e.target.closest('.dropdown')) return; e.stopPropagation(); this.closeDd('userDd');
      dd.innerHTML = `<div class="dd-head"><b>${U.esc(u.name)}</b><div class="small muted">${U.esc(u.email)}</div><div class="mt8">${UI.badge(Perm.role().label, 'b-violet')} ${UI.badge(u.companyId ? Org.cname(u.companyId) : 'All companies', 'b-blue')}</div><div class="xs muted mt8">${U.esc(Perm.role().desc)}</div></div>
        ${u.empId ? `<a class="dd-item" href="#/employees/${u.empId}">${UI.ic('user')} My employee profile</a>` : ''}
        <a class="dd-item" data-u="switch">${UI.ic('repeat')} Switch demo user</a>
        <a class="dd-item" data-u="reset">${UI.ic('rotate-ccw')} Reset demo data</a>
        <a class="dd-item" data-u="logout">${UI.ic('log-out')} Sign out</a>`;
      dd.classList.toggle('hidden'); UI.icons();
      dd.querySelectorAll('[data-u]').forEach(a => a.onclick = async ev => { ev.stopPropagation(); this.closeDd(); const k = a.dataset.u;
        if (k === 'logout' || k === 'switch') App.logout();
        if (k === 'reset' && await UI.confirm('All demo changes (onboardings, transfers, payroll runs…) will be discarded and sample data re-created. Continue?', { title: 'Reset demo data', ok: 'Reset', danger: true })) { const s = Storage.get('session'); Seed.run(); Storage.set('session', s); location.reload(); }
      });
    };
  },
  bindSearch() {
    const inp = document.getElementById('gSearch'), box = document.getElementById('gResults'); let hl = -1;
    const pages = NAV.filter(n => Perm.can(n.perm)).flatMap(n => n.sub ? n.sub.filter(s => !s[2] || Perm.can(s[2])).map(s => ({ label: n.label + ' › ' + s[0], href: s[1], icon: n.icon })) : [{ label: n.label, href: n.href, icon: n.icon }]);
    const run = () => {
      const q = inp.value.trim().toLowerCase(); if (!q) { box.classList.add('hidden'); return; }
      const emps = EmployeeService.scoped().filter(e => (e.name + ' ' + e.id + ' ' + (e.companyEmail || '')).toLowerCase().includes(q)).slice(0, 8);
      const pg = pages.filter(p => p.label.toLowerCase().includes(q)).slice(0, 5);
      box.innerHTML = (emps.length ? `<div class="sr-head">Employees</div>` + emps.map(e => `<a href="#/employees/${e.id}">${UI.avatar(e.name)}<span><b>${U.esc(e.name)}</b><br><span class="xs muted">${e.id} · ${U.esc(Org.cname(e.companyId))} · ${U.esc(Org.dgname(e.desigId))}</span></span><span class="grow"></span>${UI.badge(e.status)}</a>`).join('') : '')
        + (pg.length ? `<div class="sr-head">Pages</div>` + pg.map(p => `<a href="${p.href}">${UI.ic(p.icon)}<span>${U.esc(p.label)}</span></a>`).join('') : '')
        + (!emps.length && !pg.length ? `<div class="empty small">No matches in your accessible companies</div>` : '');
      box.classList.remove('hidden'); hl = -1; UI.icons();
      box.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { box.classList.add('hidden'); inp.value = ''; }));
    };
    inp.oninput = run; inp.onfocus = run;
    inp.onkeydown = e => { const as = [...box.querySelectorAll('a')]; if (!as.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hl = (hl + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length; as.forEach((a, i) => a.classList.toggle('hl', i === hl)); }
      if (e.key === 'Enter') { (as[hl] || as[0]).click(); location.hash = (as[hl] || as[0]).getAttribute('href'); }
      if (e.key === 'Escape') box.classList.add('hidden'); };
  },
  dateDialog() {
    UI.modal({ title: 'Prototype system date', size: 'sm', body: `<p class="small muted" style="margin-top:0">HRMS processes future-dated actions (scheduled transfers, salary revisions, exits) when their effective date arrives. Move the system date forward to demonstrate this. Attendance/leave simulations follow this date.</p>${UI.form([{ name: 'd', label: 'System date', type: 'date', required: true, col: 12, min: '2026-12-01', max: '2027-12-31' }], { d: U.today() })}
      <div class="flex flex-wrap mt12"><button class="btn btn-sm" data-q="2026-12-31">31-Dec-2026 (default)</button><button class="btn btn-sm" data-q="2027-01-01">01-Jan-2027</button><button class="btn btn-sm" data-q="2027-01-15">15-Jan-2027</button></div>`,
      buttons: [{ label: 'Cancel' }, { label: 'Apply date', cls: 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; App.setDemoDate(UI.readForm(m.body).d); } }],
      onOpen: m => m.body.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { m.body.querySelector('[name=d]').value = b.dataset.q; }) });
  },
  help() {
    UI.modal({ title: 'Help & demo guide', size: 'lg', buttons: [{ label: 'Close' }], body: `
      ${UI.alert('info', 'This is an interactive prototype. All data lives in your browser (localStorage). External systems – Leave Management, Matrix attendance, email platform and PMS – are <b>simulated</b> and clearly labelled.')}
      <h4>Demo logins (password <code>demo123</code>)</h4>
      <table class="tbl compact mt8"><tr><th>User</th><th>Role</th><th>Scope</th></tr>${DB.all('users').map(u => `<tr><td class="mono">${u.email}</td><td>${Perm.ROLES[u.role].label}</td><td>${u.companyId ? Org.cname(u.companyId) : 'All companies'}</td></tr>`).join('')}</table>
      <h4 class="mt16">Suggested walkthrough</h4><ol class="small" style="line-height:1.8">
      <li><b>Onboarding:</b> Onboarding › New Onboarding – create Arjun Kumar in Orfus, request email + biometric, submit, verify, approve (employee ID is generated) and complete joining.</li>
      <li><b>Company isolation:</b> sign in as orfus.hr – Laila Infra / Nutra data is not listed, and direct links (e.g. <code>#/employees/LIN1001</code>) are blocked.</li>
      <li><b>Leave / attendance:</b> open an employee › Leave and Attendance tabs – external data with sync status, no approve buttons.</li>
      <li><b>Transfer:</b> Transfers › New Transfer – Vijayawada → Hyderabad, new designation + manager, effective 01-Jan-2027. Approve → Scheduled. Change the system date to 01-Jan-2027 to make it effective.</li>
      <li><b>Payroll:</b> Payroll › Create Payroll Run – Orfus, December 2026. Process, review exceptions, hold/resolve, submit, approve (Group HR), finalize, payslips, bank export.</li>
      <li><b>Exit:</b> Exit › Record Resignation – move through reviews, clearance, final settlement and separation (email + biometric deactivation).</li></ol>` });
  }
};

if (document.getElementById('app')) document.addEventListener('DOMContentLoaded', () => App.init());
