Modules.settings = {
  SECTIONS: [['companies', 'Company Configuration', 'building-2'], ['departments', 'Department Configuration', 'network'], ['designations', 'Designation Configuration', 'badge'], ['locations', 'Location Configuration', 'map-pin'],
    ['shifts', 'Shift Configuration', 'clock'], ['categories', 'Employment Categories & Types', 'tags'], ['email', 'Email Domain Configuration', 'at-sign'], ['empid', 'Employee ID Configuration', 'hash'],
    ['workflow', 'Approval Workflow Configuration', 'git-pull-request'], ['payrollProfiles', 'Company Payroll Profiles', 'building-2'], ['payCalendars', 'Pay Calendars', 'calendar-days'], ['statutoryRules', 'India Statutory Rule Masters', 'landmark'], ['payroll', 'Payroll Calculation Settings (demo)', 'banknote'], ['components', 'Salary Component Configuration', 'puzzle'], ['templates', 'Transfer Template Configuration', 'layout-template'],
    ['holidays', 'Holiday Calendar', 'calendar-heart'], ['users', 'User & Role Management', 'shield-check'], ['audit', 'Audit Log', 'scroll-text']],
  render(el, ctx) {
    const sec = ctx.view === 'audit' ? 'audit' : (ctx.query.s || 'companies'); const cur = this.SECTIONS.find(s => s[0] === sec) || this.SECTIONS[0];
    el.innerHTML = UI.page({ title: 'Settings & Configuration', sub: 'Group HR configuration – changes apply to all companies', crumbs: [['Settings']] }) +
      `<div class="settings-layout"><div class="card report-list" style="padding:8px">${this.SECTIONS.map(s => `<a href="#/settings?s=${s[0]}" class="${s[0] === cur[0] ? 'on' : ''}">${UI.ic(s[2])} ${s[1]}</a>`).join('')}</div><div id="stB"></div></div>`;
    const box = el.querySelector('#stB');
    if (['companies', 'departments', 'designations', 'locations'].includes(cur[0])) { box.innerHTML = '<div id="og"></div>'; return Modules.organisation.renderTab(box.querySelector('#og'), cur[0]); }
    this[cur[0]](box, cur[1]);
  },
  formCard(box, title, fields, vals, onSave, extra = '') {
    box.innerHTML = UI.card(title, `<div id="sf">${UI.form(fields, vals)}</div>${extra}`, `<button class="btn btn-primary btn-sm" data-save>${UI.ic('save')} Save</button>`);
    box.querySelector('[data-save]').onclick = () => { const f = box.querySelector('#sf'); if (!UI.validate(f)) return; onSave(UI.readForm(f), box); App.audit('Settings', title, 'Updated'); UI.toast(title + ' saved'); };
  },
  shifts(box, t) {
    box.innerHTML = UI.card(t, '<div id="shT"></div>', `<button class="btn btn-primary btn-sm" data-new>${UI.ic('plus')} Add shift</button>`, { p0: true });
    new DataTable(box.querySelector('#shT'), { rows: DB.all('shifts'), search: false, columns: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Shift' }, { key: 'start', label: 'Start' }, { key: 'end', label: 'End' }, { key: 'grace', label: 'Grace (min)' }, { key: 'n', label: 'Employees', value: s => EmployeeService.all().filter(e => e.shiftId === s.id && EmployeeService.isActive(e)).length }, { key: 'status', label: 'Status', render: s => UI.badge(s.status) }, { label: '', render: s => `<button class="btn btn-xs" data-ed="${s.id}">Edit</button>` }] });
    const ed = s => UI.modal({ title: s ? 'Edit shift' : 'Add shift', body: UI.form([{ name: 'code', label: 'Code', required: true, pattern: '^[A-Z]{2,5}$', msg: '2–5 letters', disabled: !!s, col: 4 }, { name: 'name', label: 'Name', required: true, col: 8 }, { name: 'start', label: 'Start', type: 'time', required: true, col: 4 }, { name: 'end', label: 'End', type: 'time', required: true, col: 4 }, { name: 'grace', label: 'Grace minutes', type: 'number', min: 0, max: 60, required: true, col: 4 }, { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], required: true }], s || { status: 'Active', grace: 10 }),
      buttons: [{ label: 'Cancel' }, { label: 'Save', cls: 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; const v = UI.readForm(m.body); if (s) { delete v.code; Object.assign(s, v); DB.save('shifts'); } else { if (DB.find('shifts', v.code)) { UI.toast('Code exists', 'error'); return false; } DB.insert('shifts', Object.assign({ id: v.code }, v)); } UI.toast('Shift saved'); this.shifts(box, t); UI.icons(); } }] });
    box.onclick = e => { if (e.target.closest('[data-new]')) ed(null); const b = e.target.closest('[data-ed]'); if (b) ed(DB.find('shifts', b.dataset.ed)); };
  },
  categories(box, t) {
    const s = Settings.get();
    this.formCard(box, t, [{ name: 'categories', label: 'Employment Categories (comma separated)', required: true, col: 12, help: 'Used for payroll filtering, structures and reports' }, { name: 'types', label: 'Employment Types (comma separated)', required: true, col: 12 }],
      { categories: s.categories.join(', '), types: s.types.join(', ') }, v => { const s = Settings.get(); s.categories = v.categories.split(',').map(x => x.trim()).filter(Boolean); s.types = v.types.split(',').map(x => x.trim()).filter(Boolean); Settings.save(s); });
  },
  email(box, t) {
    const s = Settings.get(); const cos = Org.companies(true);
    this.formCard(box, t, cos.map(c => ({ name: c.id, label: c.displayName + ' – email domain', required: true, pattern: '^[a-z0-9.-]+\\.[a-z]{2,}$', msg: 'e.g. company.in', col: 4 })).concat([{ name: 'emailFormat', label: 'Primary suggestion format', type: 'select', options: ['first.last', 'first', 'firstl'], col: 4 }]),
      Object.assign({ emailFormat: s.emailFormat }, s.emailDomains), v => { const s = Settings.get(); cos.forEach(c => { s.emailDomains[c.id] = v[c.id]; c.emailDomain = v[c.id]; }); s.emailFormat = v.emailFormat; Settings.save(s); DB.save('companies'); },
      `<div class="small muted mt12">Onboarding suggests e.g. <b>${EmailService.suggestions('Arjun', 'Kumar', 'ORF').join(', ')}</b>. Reserved names: ${EmailService.RESERVED.join(', ')}.</div>`);
  },
  empid(box, t) {
    const s = Settings.get();
    box.innerHTML = UI.card(t, `<table class="tbl"><tr><th>Company</th><th>Prefix</th><th>Digits</th><th>Next number</th><th>Next ID preview</th></tr>${Object.entries(s.empId).map(([c, v]) => `<tr><td>${Org.cname(c)}</td><td><input class="inp" style="width:90px" data-c="${c}" data-k="prefix" value="${v.prefix}"></td><td><input class="inp" style="width:70px" type="number" min="3" max="8" data-c="${c}" data-k="digits" value="${v.digits}"></td><td><input class="inp" style="width:110px" type="number" data-c="${c}" data-k="next" value="${v.next}"></td><td class="mono"><b>${EmployeeService.previewId(c)}</b></td></tr>`).join('')}</table>
      ${UI.alert('info', 'IDs are generated only when onboarding is approved and never change – transfers (including company transfers) keep the same employee ID. Duplicate IDs are skipped automatically.')}`, `<button class="btn btn-primary btn-sm" data-save>Save</button>`);
    box.querySelector('[data-save]').onclick = () => { const s = Settings.get(); box.querySelectorAll('[data-c]').forEach(i => { s.empId[i.dataset.c][i.dataset.k] = i.type === 'number' ? +i.value : i.value.toUpperCase(); }); Settings.save(s); UI.toast('Employee ID configuration saved'); this.empid(box, t); };
  },
  workflow(box, t) {
    const w = Settings.get().workflow;
    this.formCard(box, t, [{ section: 'Delegation to Company HR' }, { name: 'companyHrApproveOnboarding', label: 'Company HR can approve onboarding for own company', type: 'checkbox', col: 12 }, { name: 'companyHrApproveTransfers', label: 'Company HR can approve intra-company transfers (company transfers always need Group HR)', type: 'checkbox', col: 12 }, { name: 'companyHrApproveExit', label: 'Company HR can give final exit approval', type: 'checkbox', col: 12 },
      { section: 'Fixed workflows (reference)' }, { name: 'x', label: 'Payroll', type: 'html', col: 12, html: '<div class="small">Draft → Processing → Review (Company HR) → Pending Approval → Approved (Group HR) → Finalized</div>' }, { name: 'y', label: 'Leave (external app)', type: 'html', col: 12, html: '<div class="small">Employee → Reporting Manager → HR – managed in the Leave Management application, not in HRMS</div>' }, { name: 'z', label: 'Final settlement', type: 'html', col: 12, html: '<div class="small">Draft → HR Review → Finance Review → Group HR Approval → Settled</div>' }],
      w, v => { const s = Settings.get(); ['companyHrApproveOnboarding', 'companyHrApproveTransfers', 'companyHrApproveExit'].forEach(k => s.workflow[k] = v[k]); Settings.save(s); });
  },
  payrollProfiles(box, t) {
    const draw = () => {
      const rows = Settings.get().payrollProfiles || [];
      box.innerHTML = UI.alert('info', 'Maintain one effective-dated statutory profile per legal entity. Registration fields are blank demo placeholders; add verified company data before use.') + UI.card(t, '<div id="ppT"></div>', `<button class="btn btn-primary btn-sm" data-new>${UI.ic('plus')} Add profile</button>`, { p0: true });
      new DataTable(box.querySelector('#ppT'), { rows, search: false, columns: [
        { key: 'company', label: 'Legal entity', value: r => Org.cname(r.companyId) }, { key: 'location', label: 'Establishment / location', value: r => r.locationId === 'ALL' ? 'Company default' : Org.lname(r.locationId) }, { key: 'state', label: 'State / jurisdiction' }, { key: 'pan', label: 'PAN', value: r => r.pan || '—' }, { key: 'tan', label: 'TAN', value: r => r.tan || '—' },
        { key: 'pf', label: 'PF registration', value: r => r.pfCode || '—' }, { key: 'esi', label: 'ESI registration', value: r => r.esiCode || '—' }, { key: 'pt', label: 'PT registration', value: r => r.ptRegistration || '—' },
        { key: 'cal', label: 'Calendar', value: r => (Settings.get().payCalendars.find(c => c.id === r.calendarId) || {}).name || '—' }, { key: 'dates', label: 'Effective', value: r => `${U.fd(r.effectiveFrom)} – ${U.fd(r.effectiveTo)}` }, { key: 'status', label: 'Status', render: r => UI.badge(r.status) }, { label: '', render: r => `<button class="btn btn-xs" data-ed="${U.esc(r.id)}">Edit</button>` }
      ] });
      const edit = r => UI.modal({ title: r ? 'Edit payroll profile' : 'Add payroll profile', size: 'lg', body: UI.form([
        { name: 'companyId', label: 'Legal entity', type: 'select', options: Org.companies(true).map(c => ({ value: c.id, label: Org.cname(c.id) })), required: true, col: 4 }, { name: 'locationId', label: 'Establishment / location', type: 'select', options: [{ value: 'ALL', label: 'Company default' }, ...Org.locs(null, true).map(l => ({ value: l.id, label: Org.cname(l.companyId) + ' · ' + l.name }))], required: true, col: 4 }, { name: 'state', label: 'State / jurisdiction', required: true, col: 4 },
        { name: 'pan', label: 'PAN', col: 4 }, { name: 'tan', label: 'TAN', col: 4 }, { name: 'pfCode', label: 'PF establishment code', col: 4 }, { name: 'esiCode', label: 'ESI employer code', col: 4 },
        { name: 'ptRegistration', label: 'Professional Tax registration', col: 4 }, { name: 'lwfRegistration', label: 'Labour Welfare Fund registration', col: 4 },
        { name: 'calendarId', label: 'Pay calendar', type: 'select', options: (Settings.get().payCalendars || []).map(c => ({ value: c.id, label: c.name })), required: true, col: 6 },
        { name: 'effectiveFrom', label: 'Effective from', type: 'date', required: true, col: 3 }, { name: 'effectiveTo', label: 'Effective to', type: 'date', col: 3 }, { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'Active', 'Inactive'], required: true, col: 4 }
      ], r || { companyId: Org.companies(true)[0]?.id, locationId: 'ALL', state: 'Andhra Pradesh', calendarId: (Settings.get().payCalendars[0] || {}).id, effectiveFrom: U.today(), status: 'Draft' }), buttons: [
        { label: 'Cancel' }, { label: 'Save', cls: 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; const v = UI.readForm(m.body); const all = Settings.get().payrollProfiles || [];
          if (v.locationId !== 'ALL' && Org.loc(v.locationId)?.companyId !== v.companyId) { UI.toast('Choose a location that belongs to the selected company.', 'error'); return false; }
          if (all.some(x => x.id !== (r && r.id) && x.companyId === v.companyId && x.locationId === v.locationId && x.effectiveFrom <= (v.effectiveTo || '9999-12-31') && (!x.effectiveTo || x.effectiveTo >= v.effectiveFrom))) { UI.toast('This company location already has a profile covering that effective date.', 'error'); return false; }
          if (r) Object.assign(r, v); else all.push(Object.assign({ id: U.uid('PP') }, v)); const s = Settings.get(); s.payrollProfiles = all; Settings.save(s); App.audit('Payroll profile', v.companyId, r ? 'Updated' : 'Created', v.effectiveFrom); draw(); UI.icons();
        } }
      ] });
      box.onclick = e => { if (e.target.closest('[data-new]')) edit(null); const b = e.target.closest('[data-ed]'); if (b) edit(rows.find(x => x.id === b.dataset.ed)); };
    };
    draw();
  },
  payCalendars(box, t) {
    const draw = () => {
      const rows = Settings.get().payCalendars || [];
      box.innerHTML = UI.alert('info', 'Pay calendars define the period, pay date, attendance cut-off, and proration basis. Payroll runs should retain the calendar version used.') + UI.card(t, '<div id="pcT"></div>', `<button class="btn btn-primary btn-sm" data-new>${UI.ic('plus')} Add calendar</button>`, { p0: true });
      new DataTable(box.querySelector('#pcT'), { rows, search: false, columns: [
        { key: 'code', label: 'Code' }, { key: 'name', label: 'Calendar' }, { key: 'company', label: 'Company scope', value: r => r.companyId === 'ALL' ? 'All companies' : Org.cname(r.companyId) }, { key: 'start', label: 'Period starts', value: r => `Day ${r.periodStartDay}` },
        { key: 'pay', label: 'Pay date', value: r => `${r.payDayOffset} days after period end` }, { key: 'cutoff', label: 'Attendance cut-off', value: r => `Day ${r.attendanceCutoffDay}` }, { key: 'basis', label: 'Proration basis', value: r => r.lopBasis === 'FIXED30' ? 'Fixed 30 days' : 'Calendar days' },
        { key: 'dates', label: 'Effective', value: r => `${U.fd(r.effectiveFrom)} – ${U.fd(r.effectiveTo)}` }, { key: 'status', label: 'Status', render: r => UI.badge(r.status) }, { label: '', render: r => `<button class="btn btn-xs" data-ed="${U.esc(r.id)}">Edit</button>` }
      ] });
      const edit = r => UI.modal({ title: r ? 'Edit pay calendar' : 'Add pay calendar', body: UI.form([
        { name: 'code', label: 'Code', required: true, pattern: '^[A-Z0-9_-]{2,16}$', disabled: !!r, col: 4 }, { name: 'name', label: 'Name', required: true, col: 8 },
        { name: 'companyId', label: 'Company scope', type: 'select', options: [{ value: 'ALL', label: 'All companies' }, ...Org.companies(true).map(c => ({ value: c.id, label: Org.cname(c.id) }))], required: true, col: 4 },
        { name: 'periodStartDay', label: 'Period start day', type: 'number', min: 1, max: 28, required: true, col: 4 }, { name: 'payDayOffset', label: 'Pay days after period end', type: 'number', min: 0, max: 31, required: true, col: 4 },
        { name: 'attendanceCutoffDay', label: 'Attendance cut-off day', type: 'number', min: 1, max: 31, required: true, col: 4 }, { name: 'lopBasis', label: 'Proration basis', type: 'select', options: [{ value: 'CALENDAR', label: 'Calendar days' }, { value: 'FIXED30', label: 'Fixed 30 days' }], required: true, col: 4 },
        { name: 'effectiveFrom', label: 'Effective from', type: 'date', required: true, col: 4 }, { name: 'effectiveTo', label: 'Effective to', type: 'date', col: 4 }, { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'Active', 'Inactive'], required: true, col: 4 }
      ], r || { companyId: 'ALL', periodStartDay: 1, payDayOffset: 5, attendanceCutoffDay: 25, lopBasis: 'CALENDAR', effectiveFrom: U.today(), status: 'Active' }), buttons: [
        { label: 'Cancel' }, { label: 'Save', cls: 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; const v = UI.readForm(m.body); const all = Settings.get().payCalendars || [];
          if (!r && all.some(x => x.code === v.code)) { UI.toast('Calendar code already exists.', 'error'); return false; }
          if (all.some(x => x.id !== (r && r.id) && x.code === v.code && x.companyId === v.companyId && x.effectiveFrom <= (v.effectiveTo || '9999-12-31') && (!x.effectiveTo || x.effectiveTo >= v.effectiveFrom))) { UI.toast('This calendar already has a version covering those dates for that company scope.', 'error'); return false; }
          if (r) Object.assign(r, v); else all.push(Object.assign({ id: U.uid('CAL') }, v)); const s = Settings.get(); s.payCalendars = all; Settings.save(s); App.audit('Pay calendar', v.code, r ? 'Updated' : 'Created', v.effectiveFrom); draw(); UI.icons();
        } }
      ] });
      box.onclick = e => { if (e.target.closest('[data-new]')) edit(null); const b = e.target.closest('[data-ed]'); if (b) edit(rows.find(x => x.id === b.dataset.ed)); };
    };
    draw();
  },
  statutoryRules(box, t) {
    const draw = () => {
      const rows = Settings.get().statutoryRules || [];
      box.innerHTML = UI.alert('warn', 'Demo rule records are drafts and are not compliance advice. Verify eligibility, wage bases, rates, state applicability, and effective dates before activating a rule. Active PF, ESI, and PT rule versions can drive the prototype calculator when company and jurisdiction match; LWF and income-tax records are reference masters only.') + UI.card(t, '<div id="srT"></div>', `<button class="btn btn-primary btn-sm" data-new>${UI.ic('plus')} Add rule version</button>`, { p0: true });
      new DataTable(box.querySelector('#srT'), { rows, search: false, columns: [
        { key: 'code', label: 'Code' }, { key: 'name', label: 'Rule' }, { key: 'jurisdiction', label: 'Jurisdiction' }, { key: 'scope', label: 'Company', value: r => r.companyId === 'ALL' ? 'All companies' : Org.cname(r.companyId) },
        { key: 'rates', label: 'Rates / parameters', value: r => [r.employeeRate != null ? `Employee ${r.employeeRate}%` : '', r.employerRate != null ? `Employer ${r.employerRate}%` : '', r.wageCeiling != null ? `Ceiling ₹${U.num(r.wageCeiling)}` : '', r.threshold != null ? `Threshold ₹${U.num(r.threshold)}` : ''].filter(Boolean).join(' · ') || (r.slabs ? `${r.slabs.length} slabs` : 'Configure rule') },
        { key: 'year', label: 'Tax year', value: r => r.taxYear || '—' }, { key: 'dates', label: 'Effective', value: r => `${U.fd(r.effectiveFrom)} – ${U.fd(r.effectiveTo)}` }, { key: 'status', label: 'Status', render: r => UI.badge(r.status) }, { label: '', render: r => `<button class="btn btn-xs" data-ed="${U.esc(r.id)}">Edit</button>` }
      ] });
      const edit = r => UI.modal({ title: r ? 'Edit rule version' : 'Add statutory rule', size: 'lg', body: UI.form([
        { name: 'code', label: 'Rule code', type: 'select', options: ['PF', 'ESI', 'PT', 'LWF', 'TDS', 'BONUS', 'GRATUITY'], required: true, col: 4 }, { name: 'name', label: 'Rule name', required: true, col: 8 },
        { name: 'jurisdiction', label: 'Jurisdiction (India / state)', required: true, col: 6 }, { name: 'companyId', label: 'Company scope', type: 'select', options: [{ value: 'ALL', label: 'All companies' }, ...Org.companies(true).map(c => ({ value: c.id, label: Org.cname(c.id) }))], required: true, col: 6 },
        { name: 'employeeRate', label: 'Employee rate (%)', type: 'number', step: 0.01, min: 0, col: 4 }, { name: 'employerRate', label: 'Employer rate (%)', type: 'number', step: 0.01, min: 0, col: 4 }, { name: 'wageCeiling', label: 'Wage ceiling (₹)', type: 'number', min: 0, col: 4 }, { name: 'applyCeiling', label: 'Apply wage ceiling', type: 'checkbox', col: 4 },
        { name: 'threshold', label: 'Eligibility / contribution threshold (₹)', type: 'number', min: 0, col: 6 }, { name: 'ptSlabs', label: 'PT slabs (upto:amount, blank upto = above)', col: 12, help: 'Example format only: 15000:0, 20000:150, :200. Verify state rules before activation.' }, { name: 'taxYear', label: 'Tax year (where applicable)', col: 3 }, { name: 'regime', label: 'Regime (where applicable)', col: 3 },
        { name: 'source', label: 'Source / review note', required: true, col: 12 }, { name: 'effectiveFrom', label: 'Effective from', type: 'date', required: true, col: 4 }, { name: 'effectiveTo', label: 'Effective to', type: 'date', col: 4 },
        { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'Approved', 'Active', 'Inactive'], required: true, col: 4 }
      ], Object.assign({ code: 'PF', jurisdiction: 'India', companyId: 'ALL', source: 'Needs statutory review', effectiveFrom: U.today(), status: 'Draft', ptSlabs: ((r && r.slabs) || []).map(x => (x.upto ?? '') + ':' + x.amount).join(', ') }, r || {})), buttons: [
        { label: 'Cancel' }, { label: 'Save', cls: 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; const v = UI.readForm(m.body); if (v.effectiveTo && v.effectiveTo < v.effectiveFrom) { UI.toast('Effective-to must be on or after effective-from.', 'error'); return false; }
          ['employeeRate', 'employerRate', 'wageCeiling', 'threshold'].forEach(k => v[k] = v[k] === '' ? null : +v[k]); v.slabs = (v.ptSlabs || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const [u, a] = x.split(':'); return { upto: u === '' ? null : +u, amount: +a || 0 }; }); delete v.ptSlabs; const all = Settings.get().statutoryRules || [];
          if (all.some(x => x.id !== (r && r.id) && x.code === v.code && x.companyId === v.companyId && x.jurisdiction === v.jurisdiction && x.effectiveFrom <= (v.effectiveTo || '9999-12-31') && (!x.effectiveTo || x.effectiveTo >= v.effectiveFrom))) { UI.toast('A rule version already covers those dates for this company and jurisdiction.', 'error'); return false; }
          if (r) { Object.assign(r, v); } else all.push(Object.assign({ id: U.uid('RULE'), applyCeiling: false, taxYear: '', regime: '' }, v)); const s = Settings.get(); s.statutoryRules = all; Settings.save(s); App.audit('Statutory rule', v.code, r ? 'Updated' : 'Created', `${v.jurisdiction} · ${v.effectiveFrom} · ${v.status}`); draw(); UI.icons();
        } }
      ] });
      box.onclick = e => { if (e.target.closest('[data-new]')) edit(null); const b = e.target.closest('[data-ed]'); if (b) edit(rows.find(x => x.id === b.dataset.ed)); };
    };
    draw();
  },
  payroll(box, t) {
    const p = Settings.get().payroll, st = Settings.get().settlement;
    this.formCard(box, t, [{ section: 'Attendance & LOP' }, { name: 'lopBasis', label: 'Per-day salary basis', type: 'select', options: [{ value: 'CALENDAR', label: 'Calendar days of the month' }, { value: 'FIXED30', label: 'Fixed 30 days' }], required: true, col: 4 }, { name: 'missingPunchAs', label: 'Missing punch treated as', type: 'select', options: ['Present', 'LOP'], required: true, col: 4 }, { name: 'halfDayLop', label: 'Half day LOP factor', type: 'number', step: 0.1, min: 0, max: 1, required: true, col: 4 },
      { section: 'Provident Fund (illustrative – configure per policy)' }, { name: 'pfEnabled', label: 'Enable PF', type: 'checkbox', col: 3 }, { name: 'pfEmp', label: 'Employee %', type: 'number', step: 0.01, col: 3 }, { name: 'pfEr', label: 'Employer %', type: 'number', step: 0.01, col: 3 }, { name: 'pfCeil', label: 'Wage ceiling (₹)', type: 'number', col: 3 }, { name: 'pfApply', label: 'Apply wage ceiling', type: 'checkbox', col: 12 },
      { section: 'ESI' }, { name: 'esiEnabled', label: 'Enable ESI', type: 'checkbox', col: 3 }, { name: 'esiEmp', label: 'Employee %', type: 'number', step: 0.01, col: 3 }, { name: 'esiEr', label: 'Employer %', type: 'number', step: 0.01, col: 3 }, { name: 'esiTh', label: 'Gross threshold (₹)', type: 'number', col: 3 },
      { section: 'Professional Tax slabs (monthly gross)' }, { name: 'ptEnabled', label: 'Enable PT', type: 'checkbox', col: 3 }, { name: 'ptSlabs', label: 'Slabs "upto:amount" (blank upto = above)', col: 9, help: 'e.g. 15000:0, 20000:150, :200' },
      { section: 'TDS (simplified, illustrative)' }, { name: 'tdsEnabled', label: 'Enable TDS', type: 'checkbox', col: 3 }, { name: 'tdsRate', label: 'Flat %', type: 'number', step: 0.1, col: 3 }, { name: 'tdsTh', label: 'Annual gross threshold (₹)', type: 'number', col: 6 },
      { section: 'Full & Final settlement' }, { name: 'encEnabled', label: 'Leave encashment enabled', type: 'checkbox', col: 4 }, { name: 'encTypes', label: 'Encashable leave types', col: 4, help: 'Comma separated codes, e.g. EL' }, { name: 'encBasis', label: 'Encashment basis', type: 'select', options: ['BASIC', 'GROSS'], col: 4 }, { name: 'encDiv', label: 'Divisor (days)', type: 'number', col: 4 }, { name: 'encMax', label: 'Max encashable days', type: 'number', col: 4 }, { name: 'nrEnabled', label: 'Notice period recovery', type: 'checkbox', col: 4 }, { name: 'assetRec', label: 'Default asset recovery (₹) when asset clearance not cleared', type: 'number', col: 6 }],
      { lopBasis: p.lopBasis, missingPunchAs: p.missingPunchAs, halfDayLop: p.halfDayLop, pfEnabled: p.pf.enabled, pfEmp: p.pf.employeeRate, pfEr: p.pf.employerRate, pfCeil: p.pf.wageCeiling, pfApply: p.pf.applyCeiling, esiEnabled: p.esi.enabled, esiEmp: p.esi.employeeRate, esiEr: p.esi.employerRate, esiTh: p.esi.threshold, ptEnabled: p.pt.enabled, ptSlabs: p.pt.slabs.map(s => (s.upto ?? '') + ':' + s.amount).join(', '), tdsEnabled: p.tds.enabled, tdsRate: p.tds.rate, tdsTh: p.tds.annualThreshold,
        encEnabled: st.encashmentEnabled, encTypes: st.encashableTypes.join(', '), encBasis: st.encashBasis, encDiv: st.encashDivisor, encMax: st.maxEncashDays, nrEnabled: st.noticeRecoveryEnabled, assetRec: st.defaultAssetRecovery },
      v => { const s = Settings.get(); Object.assign(s.payroll, { lopBasis: v.lopBasis, missingPunchAs: v.missingPunchAs, halfDayLop: +v.halfDayLop }); s.payroll.pf = { enabled: v.pfEnabled, employeeRate: +v.pfEmp, employerRate: +v.pfEr, wageCeiling: +v.pfCeil, applyCeiling: v.pfApply }; s.payroll.esi = { enabled: v.esiEnabled, employeeRate: +v.esiEmp, employerRate: +v.esiEr, threshold: +v.esiTh };
        s.payroll.pt = { enabled: v.ptEnabled, slabs: v.ptSlabs.split(',').map(x => x.trim()).filter(Boolean).map(x => { const [u, a] = x.split(':'); return { upto: u === '' ? null : +u, amount: +a || 0 }; }) }; s.payroll.tds = { enabled: v.tdsEnabled, rate: +v.tdsRate, annualThreshold: +v.tdsTh };
        Object.assign(s.settlement, { encashmentEnabled: v.encEnabled, encashableTypes: v.encTypes.split(',').map(x => x.trim().toUpperCase()).filter(Boolean), encashBasis: v.encBasis, encashDivisor: +v.encDiv, maxEncashDays: +v.encMax, noticeRecoveryEnabled: v.nrEnabled, defaultAssetRecovery: +v.assetRec }); Settings.save(s); },
      UI.alert('warn', 'These global settings are illustrative fallbacks. Matching active PF, ESI, and PT masters take precedence. Changes affect future calculations; finalized runs keep their snapshot.'));
    box.insertAdjacentHTML('afterbegin', UI.alert('info', 'Company profiles, pay calendars, and statutory rule versions are maintained in the dedicated settings sections.'));
  },
  components(box, t) {
    const draw = () => {
      const cs = Settings.get().components;
      box.innerHTML = UI.alert('info', 'Component flags classify payroll treatment; they are not a substitute for reviewed statutory rules. Changes are effective from the configured date and do not rewrite finalized payroll snapshots.') + UI.card(t, `<div class="dt-wrap"><table class="tbl"><tr><th>Code</th><th>Component</th><th>Type</th><th>Tax treatment</th><th>PF wage</th><th>ESI wage</th><th>CTC</th><th>Effective from</th><th>Status</th><th></th></tr>${cs.map(c => `<tr><td class="mono">${U.esc(c.code)}</td><td>${U.esc(c.name)}</td><td>${UI.badge(c.type, c.type === 'Earning' ? 'b-green' : 'b-red')}</td><td>${U.esc(c.taxTreatment || (c.taxable ? 'Taxable' : 'Not taxable'))}</td><td>${c.pfWage ? 'Yes' : 'No'}</td><td>${c.esiWage ? 'Yes' : 'No'}</td><td>${c.ctcIncluded ? 'Yes' : 'No'}</td><td>${U.fd(c.effectiveFrom)}</td><td>${UI.badge(c.active ? 'Active' : 'Inactive')}</td><td><button class="btn btn-xs" data-ed="${U.esc(c.code)}">Edit</button></td></tr>`).join('')}</table></div>`, `<button class="btn btn-sm" data-add>${UI.ic('plus')} Add component</button>`);
      UI.icons();
    };
    draw();
    const edit = c => UI.modal({ title: c ? 'Edit salary component' : 'Add salary component', size: 'lg', body: UI.form([
      { name: 'code', label: 'Code', required: true, pattern: '^[A-Z0-9_]{2,10}$', msg: '2–10 capital letters, numbers, or underscores', disabled: !!c, col: 4 }, { name: 'name', label: 'Name', required: true, col: 8 },
      { name: 'type', label: 'Component type', type: 'select', options: ['Earning', 'Employee Deduction', 'Employer Contribution', 'Informational'], required: true, col: 4 },
      { name: 'calc', label: 'Calculation method', type: 'select', options: ['Variable – payroll input', 'Fixed (structure)', '% of basic', '% of gross', 'Balancing component', 'Statutory rule'], required: true, col: 8 },
      { name: 'taxTreatment', label: 'Income-tax treatment', type: 'select', options: ['Taxable', 'Not taxable', 'Regime dependent', 'Withholding', 'Pre-tax deduction'], required: true, col: 4 },
      { name: 'pfWage', label: 'Include in PF wage basis', type: 'checkbox', col: 4 }, { name: 'esiWage', label: 'Include in ESI wage basis', type: 'checkbox', col: 4 }, { name: 'bonusWage', label: 'Include in bonus wage basis', type: 'checkbox', col: 4 }, { name: 'gratuityWage', label: 'Include in gratuity wage basis', type: 'checkbox', col: 4 }, { name: 'ctcIncluded', label: 'Include in CTC', type: 'checkbox', col: 4 },
      { name: 'payslipOrder', label: 'Payslip display order', type: 'number', min: 0, required: true, col: 4 }, { name: 'effectiveFrom', label: 'Effective from', type: 'date', required: true, col: 4 }, { name: 'active', label: 'Active', type: 'checkbox', col: 4 }
    ], c || { type: 'Earning', calc: 'Variable – payroll input', taxTreatment: 'Taxable', ctcIncluded: true, payslipOrder: 100, effectiveFrom: U.today(), active: true }), buttons: [
      { label: 'Cancel' }, { label: 'Save', cls: 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; const v = UI.readForm(m.body); const s = Settings.get();
        if (!c && s.components.some(x => x.code === v.code)) { UI.toast('Component code already exists.', 'error'); return false; }
        v.taxable = ['Taxable', 'Regime dependent'].includes(v.taxTreatment); if (c) Object.assign(c, v); else s.components.push(v); Settings.save(s); App.audit('Salary component', v.code, c ? 'Updated' : 'Created', `Effective ${v.effectiveFrom}`); draw(); UI.icons();
      } }
    ] });
    box.onclick = e => { if (e.target.closest('[data-add]')) edit(null); const b = e.target.closest('[data-ed]'); if (b) edit(Settings.get().components.find(x => x.code === b.dataset.ed)); };
  },
  templates(box) {
    box.innerHTML = '<div id="tt"></div><div class="mt16" id="lt"></div>';
    Modules.transfers.templates(box.querySelector('#tt'));
    const lt = box.querySelector('#lt');
    lt.innerHTML = UI.card('Transfer letter template', `<div class="small muted mb8">Placeholders: ${['EmployeeName', 'EmployeeID', 'CurrentCompany', 'NewCompany', 'CurrentDepartment', 'NewDepartment', 'CurrentDesignation', 'NewDesignation', 'CurrentLocation', 'NewLocation', 'EffectiveDate', 'Reason', 'ReportingManager', 'LetterDate', 'Gender'].map(k => `<code>{{${k}}}</code>`).join(' ')}</div><textarea class="inp" style="height:320px;padding:10px;font-family:Georgia,serif" id="ltx">${U.esc(Settings.get().letterTemplate)}</textarea>`, `<button class="btn btn-sm" data-pv>Preview</button><button class="btn btn-primary btn-sm" data-sv>Save</button>`);
    lt.onclick = e => {
      if (e.target.closest('[data-sv]')) { const s = Settings.get(); s.letterTemplate = lt.querySelector('#ltx').value; Settings.save(s); UI.toast('Letter template saved'); }
      if (e.target.closest('[data-pv]')) { const s = Settings.get(); const old = s.letterTemplate; s.letterTemplate = lt.querySelector('#ltx').value; const t = DB.all('transfers').find(x => x.status === 'Scheduled') || DB.all('transfers')[0]; UI.modal({ title: 'Preview (sample transfer ' + t.id + ')', size: 'lg', body: TransferService.letterHTML(t) }); s.letterTemplate = old; }
    };
  },
  holidays(box, t) {
    const draw = () => { const hs = Settings.get().holidays.slice().sort((a, b) => a.date < b.date ? -1 : 1);
      box.innerHTML = UI.card(t, `<table class="tbl"><tr><th>Date</th><th>Day</th><th>Holiday</th><th></th></tr>${hs.map(h => `<tr><td>${U.fd(h.date)}</td><td>${'Sun Mon Tue Wed Thu Fri Sat'.split(' ')[U.dow(h.date)]}</td><td>${U.esc(h.name)}</td><td class="right"><button class="btn btn-xs btn-danger" data-rm="${h.date}">${UI.ic('trash-2')}</button></td></tr>`).join('')}</table><div class="small muted mt8">Sample calendar used by the attendance simulation and payroll working-day logic. In production, holidays come from the attendance system per location.</div>`, `<button class="btn btn-primary btn-sm" data-add>${UI.ic('plus')} Add holiday</button>`); UI.icons(); };
    draw();
    box.onclick = async e => { const r = e.target.closest('[data-rm]'); if (r && await UI.confirm('Remove this holiday?', { danger: true })) { const s = Settings.get(); s.holidays = s.holidays.filter(h => h.date !== r.dataset.rm); Settings.save(s); LeaveService._c = {}; draw(); }
      if (e.target.closest('[data-add]')) UI.modal({ title: 'Add holiday', body: UI.form([{ name: 'date', label: 'Date', type: 'date', required: true }, { name: 'name', label: 'Holiday', required: true }]), buttons: [{ label: 'Cancel' }, { label: 'Add', cls: 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; const s = Settings.get(); s.holidays.push(UI.readForm(m.body)); Settings.save(s); LeaveService._c = {}; draw(); } }] }); };
  },
  users(box, t) {
    const draw = () => {
      box.innerHTML = UI.card('Users', '<div id="uT"></div>', `<button class="btn btn-primary btn-sm" data-new>${UI.ic('user-plus')} Add user</button>`, { p0: true }) +
        `<div class="mt16">${UI.card('Role permission matrix', `<div class="dt-wrap"><table class="tbl compact"><tr><th>Permission</th>${Object.values(Perm.ROLES).map(r => `<th class="center">${r.label}</th>`).join('')}</tr>${['dashboard.view', 'org.view', 'org.manage', 'emp.view', 'emp.edit', 'emp.salary', 'onb.create', 'onb.approve', 'att.view', 'leave.view', 'trf.create', 'trf.approve', 'sal.manage', 'pay.prepare', 'pay.approve', 'exit.manage', 'exit.approve', 'settle.prepare', 'reports.view', 'settings.view'].map(p => `<tr><td class="mono">${p}</td>${Object.entries(Perm.ROLES).map(([k, r]) => `<td class="center">${r.all || r.perms.includes(p) ? '✅' : (Perm.DELEGABLE[p] && k === 'COMPANY_HR' && Settings.get().workflow[Perm.DELEGABLE[p]] ? '☑️ <span class="xs muted">delegated</span>' : '—')}</td>`).join('')}</tr>`).join('')}</table></div><div class="small muted mt8">Company HR and HR Executive roles are always restricted to their own company. Data scoping is enforced in every service call and route, not only by hiding buttons.</div>`)}</div>`;
      new DataTable(box.querySelector('#uT'), { rows: DB.all('users'), search: false, columns: [{ key: 'name', label: 'User', render: u => `<span class="emp-cell">${UI.avatar(u.name)}<span><span class="nm">${U.esc(u.name)}</span><br><span class="id">${U.esc(u.email)}</span></span></span>` }, { key: 'role', label: 'Role', render: u => UI.badge(Perm.ROLES[u.role].label, 'b-violet') }, { key: 'companyId', label: 'Company Scope', value: u => u.companyId ? Org.cname(u.companyId) : 'All companies' }, { key: 'title', label: 'Title' }, { key: 'status', label: 'Status', render: u => UI.badge(u.status) }, { label: '', render: u => u.id === App.user.id ? '<span class="xs muted">You</span>' : `<button class="btn btn-xs" data-ed="${u.id}">Edit</button> <button class="btn btn-xs" data-tg="${u.id}">${u.status === 'Active' ? 'Disable' : 'Enable'}</button>` }] });
      UI.icons();
    };
    draw();
    const ed = u => UI.modal({ title: u ? 'Edit user' : 'Add user', body: UI.form([{ name: 'name', label: 'Name', required: true }, { name: 'email', label: 'Username (email)', type: 'email', required: true }, { name: 'role', label: 'Role', type: 'select', options: Object.entries(Perm.ROLES).map(([k, r]) => ({ value: k, label: r.label })), required: true }, { name: 'companyId', label: 'Company (for company roles)', type: 'select', options: Org.companies().map(c => ({ value: c.id, label: c.displayName })) }, { name: 'title', label: 'Title', col: 12 }], u || { role: 'COMPANY_HR' }) + '<div class="small muted mt8">New users get the demo password <b>demo123</b>.</div>',
      buttons: [{ label: 'Cancel' }, { label: 'Save', cls: 'btn-primary', action: m => { if (!UI.validate(m.body, v => v.role !== 'GROUP_HR' && !v.companyId ? { companyId: 'Required for company roles' } : (DB.all('users').some(x => x.email === v.email && (!u || x.id !== u.id)) ? { email: 'Username already exists' } : {}))) return false; const v = UI.readForm(m.body); if (v.role === 'GROUP_HR') v.companyId = null; if (u) Object.assign(u, v); else DB.insert('users', Object.assign({ id: U.uid('U'), password: 'demo123', status: 'Active' }, v)); DB.save('users'); App.audit('User', v.email, u ? 'Updated' : 'Created'); UI.toast('User saved'); draw(); } }] });
    box.onclick = e => { if (e.target.closest('[data-new]')) ed(null); const b = e.target.closest('[data-ed]'); if (b) ed(DB.find('users', b.dataset.ed)); const tg = e.target.closest('[data-tg]'); if (tg) { const u = DB.find('users', tg.dataset.tg); u.status = u.status === 'Active' ? 'Inactive' : 'Active'; DB.save('users'); App.audit('User', u.email, u.status); draw(); } };
  },
  audit(box) {
    box.innerHTML = UI.card('Audit log', '<div id="auT"></div>', '', { p0: true });
    new DataTable(box.querySelector('#auT'), { rows: DB.all('audit').slice().reverse(), exportName: 'audit_log', pageSize: 20, filters: [{ key: 'entity', label: 'Entities' }, { key: 'by', label: 'Users' }], columns: [{ key: 'at', label: 'Time', render: a => U.fdt(a.at) }, { key: 'by', label: 'User' }, { key: 'entity', label: 'Entity' }, { key: 'entityId', label: 'Reference' }, { key: 'action', label: 'Action' }, { key: 'detail', label: 'Detail' }] });
  }
};
