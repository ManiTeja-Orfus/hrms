Modules.onboarding = {
  STEPS: ['Personal Information', 'Employment Information', 'Financial Information', 'Documents', 'Email Assignment', 'Biometric Registration', 'Review & Submit'],
  render(el, ctx) {
    if (ctx.view === 'wizard') return this.wizard(el, ctx.params.id);
    if (ctx.view === 'detail') return this.detail(el, ctx.params.id);
    this.list(el, ctx.query);
  },
  list(el, q) {
    const rows = OnboardingService.list(); const st = q.status || '';
    const counts = U.groupCount(rows, o => o.status);
    el.innerHTML = UI.page({ title: 'Employee Onboarding', sub: 'Candidate to employee – documents, verification, approval, email and biometric provisioning', crumbs: [['Onboarding']], actions: Perm.can('onb.create') ? `<a class="btn btn-primary" href="#/onboarding/new">${UI.ic('user-plus')} New Onboarding</a>` : '' }) +
      `<div class="pills mb12">${['', 'Draft', 'Pending Documents', 'Pending Verification', 'Pending Approval', 'Approved', 'Joining Completed', 'Cancelled'].map(s => `<button class="pill ${s === st ? 'on' : ''}" data-st="${s}">${s || 'All'} <b>${s ? counts[s] || 0 : rows.length}</b></button>`).join('')}</div>` + UI.card('', '<div id="obT"></div>', '', { p0: true });
    new DataTable(el.querySelector('#obT'), { rows: st ? rows.filter(o => o.status === st) : rows, exportName: 'onboarding', rowClick: o => Router.go('#/onboarding/' + o.id),
      filters: Perm.scopeIds().length > 1 ? [{ key: 'co', label: 'Companies', value: o => Org.cname(o.companyId) }] : [],
      columns: [{ key: 'id', label: 'Case ID', render: o => `<a href="#/onboarding/${o.id}">${o.id}</a>` }, { key: 'n', label: 'Candidate', render: o => `<span class="emp-cell">${UI.avatar(OnboardingService.fullName(o) || '?')}<span><span class="nm">${U.esc(OnboardingService.fullName(o) || '(unnamed)')}</span><br><span class="id">${U.esc(o.personal.personalEmail)}</span></span></span>`, value: o => OnboardingService.fullName(o) },
        { key: 'co', label: 'Company', value: o => Org.cname(o.companyId) }, { key: 'd', label: 'Department / Designation', value: o => Org.dname(o.employment.deptId) + ' / ' + Org.dgname(o.employment.desigId) }, { key: 'j', label: 'Joining Date', render: o => U.fd(o.employment.joinDate), value: o => o.employment.joinDate },
        { key: 'em', label: 'Email', render: o => o.email.address ? `<span class="small">${U.esc(o.email.address)}</span><br>${UI.badge(o.email.status)}` : '<span class="muted small">—</span>' }, { key: 'bio', label: 'Biometric', render: o => UI.badge(o.bio.status || 'Not Requested') },
        { key: 'empId', label: 'Employee ID', render: o => o.empId ? `<a href="#/employees/${o.empId}">${o.empId}</a>` : '—' }, { key: 'status', label: 'Status', render: o => UI.badge(o.status) }] });
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => Router.go('#/onboarding' + (b.dataset.st ? '?status=' + encodeURIComponent(b.dataset.st) : '')));
  },

  /* ---------------- Wizard ---------------- */
  wizard(el, id) {
    let o;
    if (id) { const src = OnboardingService.get(id); if (!src) return UI.denied(el, 'Onboarding record not found'); if (!Perm.canCompany(src.companyId)) return UI.denied(el, 'This onboarding belongs to another company.'); if (!['Draft', 'Pending Documents'].includes(src.status)) { UI.toast('Only Draft / Pending Documents records can be edited', 'warning'); return Router.go('#/onboarding/' + id); } o = JSON.parse(JSON.stringify(src)); }
    else { const cid = App.state.company !== 'ALL' ? App.state.company : Perm.companies()[0]; o = OnboardingService.blank(cid); }
    this.o = o; this.step = id ? (o.step || 1) : 1; this.el = el; this.drawWizard();
  },
  drawWizard() {
    const o = this.o, el = this.el, s = this.step;
    el.innerHTML = UI.page({ title: o.id ? `Onboarding ${o.id}` : 'New Employee Onboarding', sub: o.id ? U.esc(OnboardingService.fullName(o)) + ' · ' + UI.badge(o.status) : 'Create a new employee record – saved as draft at every step', crumbs: [['Onboarding', '#/onboarding'], [o.id || 'New']] }) +
      `<div class="wiz"><div class="card wiz-nav">${this.STEPS.map((t, i) => `<div class="wiz-step ${i + 1 === s ? 'on' : ''} ${i + 1 < s ? 'ok' : ''}" data-go="${i + 1}"><span class="n">${i + 1 < s ? '✓' : i + 1}</span>${t}</div>`).join('')}
        <div class="small muted" style="padding:10px">Employee ID preview<br><b class="mono">${EmployeeService.previewId(o.employment.companyId)}</b><br><span class="xs">Generated on approval</span></div></div>
        <div class="card"><div class="card-h"><h3>Step ${s} of 7 · ${this.STEPS[s - 1]}</h3>${o.id ? UI.badge('Draft saved', 'b-gray') : ''}</div><div class="card-b" id="wzBody"></div>
        <div class="modal-f"><button class="btn" data-w="cancel">Cancel</button><div class="grow"></div>${s > 1 ? `<button class="btn" data-w="back">${UI.ic('arrow-left')} Back</button>` : ''}<button class="btn" data-w="save">${UI.ic('save')} Save draft</button>${s < 7 ? `<button class="btn btn-primary" data-w="next">Next ${UI.ic('arrow-right')}</button>` : `<button class="btn btn-success" data-w="submit">${UI.ic('send')} Submit onboarding</button>`}</div></div></div>`;
    const body = el.querySelector('#wzBody'); this['step' + s](body); UI.icons();
    el.querySelectorAll('[data-go]').forEach(g => g.onclick = () => { const t = +g.dataset.go; if (t < s || this.collect(body, s)) { this.step = t; this.drawWizard(); } });
    el.querySelectorAll('[data-w]').forEach(b => b.onclick = async () => {
      const a = b.dataset.w;
      if (a === 'cancel') return Router.go(o.id ? '#/onboarding/' + o.id : '#/onboarding');
      if (a === 'back') { this.collect(body, s, true); this.step--; return this.drawWizard(); }
      if (a === 'save') { this.collect(body, s, true); o.step = s; OnboardingService.save(o); UI.toast('Draft saved – ' + o.id); history.replaceState(null, '', '#/onboarding/' + o.id + '/edit'); return this.drawWizard(); }
      if (a === 'next') { if (!this.collect(body, s)) return; o.step = s + 1; OnboardingService.save(o); history.replaceState(null, '', '#/onboarding/' + o.id + '/edit'); this.step++; return this.drawWizard(); }
      if (a === 'submit') {
        for (let i = 1; i <= 3; i++) if (!this.valid(i)) { this.step = i; this.drawWizard(); UI.toast('Step ' + i + ' has missing information', 'error'); return; }
        const miss = OnboardingService.missingDocs(o);
        if (!await UI.confirm(miss.length ? `${miss.length} mandatory document(s) are missing – the case will move to <b>Pending Documents</b>. Submit anyway?` : 'Submit this onboarding for document verification and approval?')) return;
        try { OnboardingService.submit(o); UI.toast('Onboarding submitted – ' + o.status); Router.go('#/onboarding/' + o.id); } catch (err) { UI.toast(err.message, 'error'); }
      }
    });
  },
  valid(i) {
    const o = this.o, p = o.personal, e = o.employment, f = o.financial;
    if (i === 1) return p.firstName && p.lastName && p.gender && p.dob && /^[6-9]\d{9}$/.test(p.phone) && p.personalEmail;
    if (i === 2) return e.companyId && e.deptId && e.desigId && e.locationId && e.joinDate && e.category && e.type && e.shiftId;
    if (i === 3) return f.structureId && +f.gross > 0;
    return true;
  },
  collect(body, s, lenient) {
    const o = this.o;
    if ([1, 2, 3].includes(s)) {
      const extra = v => {
        const r = {};
        if (s === 1) { if (v.dob && U.diff(v.dob, U.today()) < 18 * 365) r.dob = 'Employee must be at least 18 years old'; const dup = v.firstName && EmployeeService.findDuplicate(v, o.empId); if (dup) r.phone = `Matches existing employee ${dup.name} (${dup.id})`; }
        if (s === 2) { if (v.joinDate && v.joinDate < U.addDays(U.today(), -60)) r.joinDate = 'Joining date cannot be more than 60 days in the past'; if (v.managerId && v.managerId === o.empId) r.managerId = 'Invalid manager'; }
        return r;
      };
      if (!lenient && !UI.validate(body, extra)) return false;
      const v = UI.readForm(body);
      if (s === 1) Object.assign(o.personal, v);
      if (s === 2) { Object.assign(o.employment, v); o.companyId = v.companyId; }
      if (s === 3) Object.assign(o.financial, v);
    }
    return true;
  },
  step1(b) {
    b.innerHTML = UI.form([{ name: 'firstName', label: 'First Name', required: true, col: 4 }, { name: 'middleName', label: 'Middle Name', col: 4 }, { name: 'lastName', label: 'Last Name', required: true, col: 4 },
      { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'], required: true, col: 4 }, { name: 'dob', label: 'Date of Birth', type: 'date', required: true, col: 4, max: U.addDays(U.today(), -18 * 365) }, { name: 'phone', label: 'Phone', required: true, pattern: '^[6-9][0-9]{9}$', msg: '10-digit mobile number', col: 4, placeholder: '98XXXXXXXX' },
      { name: 'personalEmail', label: 'Personal Email', type: 'email', required: true }, { name: 'address', label: 'Address', required: true }, { name: 'city', label: 'City', required: true, col: 4 }, { name: 'state', label: 'State', required: true, col: 4 }, { name: 'pin', label: 'PIN Code', pattern: '^[0-9]{6}$', msg: '6 digits', col: 4 },
      { section: 'Emergency contact' }, { name: 'emergencyName', label: 'Contact Name', col: 4 }, { name: 'emergencyRelation', label: 'Relation', type: 'select', options: ['Spouse', 'Father', 'Mother', 'Brother', 'Sister', 'Other'], col: 4 }, { name: 'emergencyPhone', label: 'Contact Phone', pattern: '^[6-9][0-9]{9}$', msg: '10-digit mobile number', col: 4 }], this.o.personal);
  },
  step2(b) {
    const e = this.o.employment; const cos = Org.companies().filter(c => Perm.canCompany(c.id));
    const draw = () => {
      const cid = e.companyId; const head = e.deptId && Org.deptHeadId(e.deptId);
      b.innerHTML = UI.form([{ name: 'companyId', label: 'Company', type: 'select', options: cos.map(c => ({ value: c.id, label: c.displayName })), required: true, disabled: cos.length === 1 },
        { name: 'deptId', label: 'Department', type: 'select', options: Org.depts(cid).map(d => ({ value: d.id, label: d.name })), required: true },
        { name: 'desigId', label: 'Designation', type: 'select', options: Org.desigsForDept(e.deptId).map(d => ({ value: d.id, label: `${d.name} (${d.grade})` })), required: true, help: e.deptId ? '' : 'Select a department first' },
        { name: 'locationId', label: 'Work Location', type: 'select', options: Org.locs(cid).map(l => ({ value: l.id, label: l.name })), required: true },
        { name: 'managerId', label: 'Reporting Manager', type: 'select', options: EmployeeService.managersFor(cid).sort((a, b) => (a.deptId === e.deptId ? 0 : 1) - (b.deptId === e.deptId ? 0 : 1)).map(m => ({ value: m.id, label: `${m.name} – ${Org.dgname(m.desigId)}${m.deptId === e.deptId ? '' : ' (' + Org.dname(m.deptId) + ')'}` })) },
        { name: 'deptHead', label: 'Department Head', readonly: true, help: 'Auto-derived from department master' },
        { name: 'joinDate', label: 'Joining Date', type: 'date', required: true, col: 4 }, { name: 'category', label: 'Employment Category', type: 'select', options: Settings.get().categories, required: true, col: 4 }, { name: 'type', label: 'Employment Type', type: 'select', options: Settings.get().types, required: true, col: 4 },
        { name: 'shiftId', label: 'Shift', type: 'select', options: Org.shifts().map(s => ({ value: s.id, label: `${s.name} (${s.start}–${s.end})` })), required: true, col: 4 }, { name: 'probationMonths', label: 'Probation Duration (months)', type: 'number', min: 0, max: 12, required: true, col: 4 },
        { name: 'probEnd', label: 'Probation End (calculated)', readonly: true, col: 4 }],
        Object.assign({}, e, { deptHead: head ? EmployeeService.name(head) + ' (' + head + ')' : '—', probEnd: e.joinDate && +e.probationMonths ? U.fd(U.addMonths(e.joinDate, +e.probationMonths)) : '—' }));
      if (cos.length === 1) b.querySelector('[name=companyId]').value = cos[0].id;
      ['companyId', 'deptId', 'joinDate', 'probationMonths', 'category'].forEach(n => b.querySelector(`[name=${n}]`).onchange = ev => {
        Object.assign(e, UI.readForm(b)); if (cos.length === 1) e.companyId = cos[0].id;
        if (n === 'companyId') { e.deptId = ''; e.desigId = ''; e.locationId = ''; e.managerId = ''; }
        if (n === 'deptId') { e.desigId = ''; e.managerId = Org.deptHeadId(e.deptId) || ''; }
        if (n === 'category') this.o.financial.structureId = { Management: 'MGT', Worker: 'WRK', Trainee: 'TRN' }[e.category] || 'STD';
        draw();
      });
    };
    draw();
  },
  step3(b) {
    const f = this.o.financial;
    const draw = () => {
      const br = SalaryService.breakdown(f.structureId, f.gross || 0);
      b.innerHTML = UI.form([{ name: 'structureId', label: 'Salary Structure', type: 'select', options: SalaryService.structures().filter(s => s.status === 'Active').map(s => ({ value: s.id, label: s.name })), required: true },
        { name: 'gross', label: 'Monthly Gross Salary (₹)', type: 'number', min: 1000, required: true, step: 500 },
        { name: 'basic', label: 'Basic', readonly: true, col: 4 }, { name: 'hra', label: 'HRA', readonly: true, col: 4 }, { name: 'allow', label: 'Allowances (Special + Other)', readonly: true, col: 4 },
        { section: 'Bank details (for salary credit)' }, { name: 'bankName', label: 'Bank Name', required: true, col: 4 }, { name: 'account', label: 'Bank Account Number', required: true, pattern: '^[0-9]{9,18}$', msg: '9–18 digits', col: 4 }, { name: 'ifsc', label: 'IFSC', required: true, pattern: '^[A-Za-z]{4}0[A-Za-z0-9]{6}$', msg: 'e.g. HDFC0001234', col: 4 }],
        Object.assign({}, f, { basic: U.money(br.BASIC), hra: U.money(br.HRA), allow: U.money(br.SPL + br.OTH) })) +
        (f.gross ? `<div class="small muted mt12">${UI.ic('info')} Annual gross ${U.money(f.gross * 12)} · CTC (incl. employer PF/ESI) ${U.money(SalaryService.ctc({ gross: +f.gross, components: br }))} · structure rules are configurable in Salary Management.</div>` : '');
      ['structureId', 'gross'].forEach(n => b.querySelector(`[name=${n}]`).onchange = () => { Object.assign(f, UI.readForm(b)); draw(); UI.icons(); });
    };
    draw();
  },
  step4(b) {
    const o = this.o;
    const draw = () => {
      b.innerHTML = UI.alert('info', 'Upload simulation – files up to 350 KB are stored for preview; larger files are recorded by name only.') +
        `<table class="tbl"><tr><th>Document</th><th>Category</th><th>Required</th><th>File</th><th></th></tr>${OnboardingService.DOCS.map(d => { const x = (o.docs || []).find(y => y.type === d.type); return `<tr><td><b>${U.esc(d.type)}</b></td><td>${d.category}</td><td>${d.required ? UI.badge('Mandatory', 'b-red') : UI.badge('Optional', 'b-gray')}</td><td>${x ? `${UI.ic('file-check')} ${U.esc(x.name)} <span class="xs muted">${U.num(x.size / 1024)} KB</span>` : '<span class="muted">Not uploaded</span>'}</td><td class="right nowrap">${x ? `<button class="btn btn-xs" data-pv="${d.type}">${UI.ic('eye')}</button> <button class="btn btn-xs btn-danger" data-rm="${d.type}">${UI.ic('x')}</button>` : `<button class="btn btn-xs btn-primary" data-up="${d.type}">${UI.ic('upload')} Upload</button> <button class="btn btn-xs" data-smp="${d.type}" title="Attach a sample file">Sample</button>`}</td></tr>`; }).join('')}</table>
        <div class="mt12 flex"><button class="btn btn-sm" data-all>${UI.ic('files')} Attach sample files for all mandatory documents</button><span class="small muted">${OnboardingService.missingDocs(o).length} mandatory pending</span></div>`;
      UI.icons();
    };
    draw();
    const add = (type, file) => { const d = OnboardingService.DOCS.find(x => x.type === type); o.docs = (o.docs || []).filter(x => x.type !== type); o.docs.push(Object.assign({ id: U.uid('DOC'), type, category: d.category, uploadedOn: U.today(), status: 'Uploaded' }, file)); };
    b.onclick = async ev => {
      const a = ev.target.closest('[data-up],[data-smp],[data-rm],[data-pv],[data-all]'); if (!a) return;
      if (a.dataset.up) { const f = await UI.pickFile(); if (f) { add(a.dataset.up, f); UI.toast('Uploaded ' + f.name); } }
      if (a.dataset.smp) add(a.dataset.smp, { name: a.dataset.smp.toLowerCase().replace(/ /g, '_') + '.pdf', size: 150000 });
      if (a.dataset.rm) o.docs = o.docs.filter(x => x.type !== a.dataset.rm);
      if (a.dataset.pv) return UI.previewDoc(o.docs.find(x => x.type === a.dataset.pv));
      if (a.hasAttribute('data-all')) OnboardingService.missingDocs(o).forEach(d => add(d.type, { name: d.type.toLowerCase().replace(/ /g, '_') + '.pdf', size: 150000 }));
      draw();
    };
  },
  step5(b) {
    const o = this.o; const p = o.personal; const cid = o.employment.companyId;
    const draw = () => {
      const sug = EmailService.suggestions(p.firstName, p.lastName, cid);
      if (!o.email.address && sug.length) o.email.address = sug.find(x => EmailService.isAvailable(x, { onbId: o.id })) || sug[0];
      const avail = EmailService.isAvailable(o.email.address, { onbId: o.id, empId: o.empId });
      const st = o.email.status || 'Not Requested'; const locked = ['Requested', 'In Progress', 'Provisioned'].includes(st);
      b.innerHTML = `<div class="small muted mb8">Domain for ${U.esc(Org.cname(cid))}: <b>@${EmailService.domain(cid)}</b> (configurable in Settings › Email Domains)</div>
        <div class="fg c12 mb12"><label>Suggestions for ${U.esc(p.firstName + ' ' + p.lastName)}</label><div class="sugg">${sug.map(x => `<button type="button" class="${x === o.email.address ? 'on' : ''}" data-sg="${x}" ${locked ? 'disabled' : ''}>${x} ${EmailService.isAvailable(x, { onbId: o.id, empId: o.empId }) ? '✓' : '✗'}</button>`).join('')}</div></div>
        <div class="form-grid"><div class="fg c8"><label>Company Email <span class="req">*</span></label><input id="emIn" value="${U.esc(o.email.address)}" ${locked ? 'readonly' : ''}><div class="help">${avail ? '<span style="color:var(--success)">✓ Available</span>' : '<span style="color:var(--danger)">✗ Not available / invalid – choose another</span>'}</div></div>
        <div class="fg c4"><label>Provisioning Status</label><div style="padding-top:6px">${UI.badge(st)}</div></div></div>
        ${o.email.error ? UI.alert('danger', 'Provisioning failed: ' + U.esc(o.email.error)) : ''}
        <div class="flex mt12">${!locked ? `<button class="btn" data-chk>${UI.ic('search-check')} Check availability</button><button class="btn btn-primary" data-req ${avail ? '' : 'disabled'}>${UI.ic('send')} Request provisioning now</button>` : ''}${st === 'Failed' ? `<button class="btn btn-primary" data-retry>${UI.ic('rotate-cw')} Retry provisioning</button>` : ''}${st === 'Requested' ? `<button class="btn btn-primary" data-proc>${UI.ic('send')} Process request</button>` : ''}<span class="small muted">Optional here – if not requested now, a provisioning request is raised automatically on approval.</span></div>
        <div class="mt16">${UI.ext('Mail / directory platform (simulated)')}</div>`;
      UI.icons();
      const inp = b.querySelector('#emIn'); if (inp) inp.onchange = () => { o.email.address = inp.value.trim().toLowerCase(); draw(); };
    };
    draw();
    const proc = async (id) => { if (!o.id) OnboardingService.save(o); UI.toast('Contacting mail platform…', 'info'); const r = await EmailService.process(id); Object.assign(o.email, { status: r.status, error: r.error, reqId: r.id }); OnboardingService.save(o); UI.toast(r.status === 'Failed' ? 'Provisioning failed – you can retry' : 'Mailbox provisioned', r.status === 'Failed' ? 'error' : 'success'); draw(); };
    b.onclick = async ev => {
      const a = ev.target.closest('[data-sg],[data-chk],[data-req],[data-retry],[data-proc]'); if (!a) return;
      if (a.dataset.sg) { o.email.address = a.dataset.sg; draw(); }
      if (a.hasAttribute('data-chk')) { o.email.address = b.querySelector('#emIn').value.trim().toLowerCase(); draw(); UI.toast(EmailService.isAvailable(o.email.address, { onbId: o.id }) ? 'Email is available' : 'Email is not available', EmailService.isAvailable(o.email.address, { onbId: o.id }) ? 'success' : 'error'); }
      if (a.hasAttribute('data-req')) { if (!o.id) OnboardingService.save(o); const r = EmailService.create({ type: 'Provision', email: o.email.address, onboardingId: o.id, companyId: cid }); Object.assign(o.email, { status: 'Requested', reqId: r.id }); a.disabled = true; await proc(r.id); }
      if (a.hasAttribute('data-retry') || a.hasAttribute('data-proc')) { a.disabled = true; await proc(o.email.reqId); }
    };
  },
  step6(b) {
    const o = this.o; const cid = o.employment.companyId; if (!o.bio.locationId) o.bio.locationId = o.employment.locationId;
    const draw = () => {
      const devs = BiometricService.devices(o.bio.locationId); const st = o.bio.status || 'Not Requested';
      if (!o.bio.deviceId || !devs.some(d => d.id === o.bio.deviceId)) o.bio.deviceId = (devs.find(d => d.status === 'Online') || devs[0] || {}).id || '';
      const locked = !['Not Requested', 'Failed'].includes(st);
      b.innerHTML = UI.alert('info', 'HRMS creates the user on the Matrix device and tracks enrolment status. <b>No fingerprint or face data is stored in HRMS.</b>', 'shield') +
        `<div class="form-grid"><div class="fg c6"><label>Biometric Location</label><select id="bLoc" ${locked ? 'disabled' : ''}>${UI.opts(Org.locs(cid).map(l => ({ value: l.id, label: l.name })), o.bio.locationId, false)}</select></div>
        <div class="fg c6"><label>Device</label><select id="bDev" ${locked ? 'disabled' : ''}>${UI.opts(devs.map(d => ({ value: d.id, label: `${d.id} – ${d.model} (${d.status})` })), o.bio.deviceId, false)}</select></div></div>
        <table class="tbl compact mt12"><tr><th>Device</th><th>Model</th><th>IP</th><th>Status</th><th>Last heartbeat</th></tr>${devs.map(d => `<tr><td class="mono">${d.id}</td><td>${d.model}</td><td>${d.ip}</td><td>${UI.badge(d.status)}</td><td>${U.fdt(d.lastHeartbeat)}</td></tr>`).join('')}</table>
        <div class="flex mt16"><b>Registration status:</b> ${UI.badge(st)}</div>${o.bio.error ? UI.alert('danger', U.esc(o.bio.error)) : ''}
        <div class="flex mt12 flex-wrap">${st === 'Not Requested' ? `<button class="btn btn-primary" data-cr>${UI.ic('fingerprint')} Create registration request</button>` : ''}${['Requested', 'Failed'].includes(st) ? `<button class="btn btn-primary" data-push>${UI.ic('send')} ${st === 'Failed' ? 'Retry' : 'Push user to device'}</button><button class="btn" data-man>${UI.ic('check')} Record manual completion</button>` : ''}<span class="small muted">Optional here – can also be completed from the employee profile on joining day.</span></div>
        <div class="mt16">${UI.ext('Matrix COSEC (simulated)')}</div>`;
      UI.icons();
      const l = b.querySelector('#bLoc'), d = b.querySelector('#bDev');
      l.onchange = () => { o.bio.locationId = l.value; o.bio.deviceId = ''; draw(); }; d.onchange = () => { o.bio.deviceId = d.value; draw(); };
    };
    draw();
    b.onclick = async ev => {
      const a = ev.target.closest('[data-cr],[data-push],[data-man]'); if (!a) return; if (!o.id) OnboardingService.save(o);
      if (a.hasAttribute('data-cr')) { const r = BiometricService.create({ type: 'Register', onboardingId: o.id, companyId: cid, locationId: o.bio.locationId, deviceId: o.bio.deviceId }); Object.assign(o.bio, { status: 'Requested', reqId: r.id }); OnboardingService.save(o); UI.toast('Registration request ' + r.id + ' created'); draw(); }
      if (a.hasAttribute('data-push')) { a.disabled = true; if (o.bio.status === 'Failed') { const cur = DB.find('bioRequests', o.bio.reqId); if (cur && cur.deviceId !== o.bio.deviceId) DB.update('bioRequests', cur.id, { deviceId: o.bio.deviceId, locationId: o.bio.locationId }); } UI.toast('Pushing user to device…', 'info'); const r = await BiometricService.process(o.bio.reqId); Object.assign(o.bio, { status: r.status, error: r.error }); OnboardingService.save(o); UI.toast(r.status === 'Failed' ? 'Device push failed – choose an online device and retry' : 'User registered on device', r.status === 'Failed' ? 'error' : 'success'); draw(); }
      if (a.hasAttribute('data-man')) { const rem = await UI.prompt({ title: 'Manual completion', label: 'Remarks', ok: 'Mark registered' }); if (rem != null) { const r = BiometricService.manualComplete(o.bio.reqId, rem); Object.assign(o.bio, { status: r.status, error: null }); OnboardingService.save(o); draw(); } }
    };
  },
  step7(b) { b.innerHTML = this.summary(this.o) + (OnboardingService.missingDocs(this.o).length ? UI.alert('warn', 'Missing mandatory documents: ' + OnboardingService.missingDocs(this.o).map(d => d.type).join(', ')) : UI.alert('success', 'All mandatory documents attached.')); },
  summary(o) {
    const p = o.personal, e = o.employment, f = o.financial; const br = SalaryService.breakdown(f.structureId, f.gross || 0);
    const sal = Perm.canSeeSalary();
    return `<div class="section-title">${UI.ic('user')} Personal</div>${UI.kv([['Name', U.esc(OnboardingService.fullName(o))], ['Gender', p.gender], ['Date of Birth', U.fd(p.dob)], ['Phone', p.phone], ['Personal Email', U.esc(p.personalEmail)], ['Address', U.esc([p.address, p.city, p.state, p.pin].filter(Boolean).join(', '))]])}
      <div class="section-title mt16">${UI.ic('briefcase')} Employment</div>${UI.kv([['Company', Org.cname(e.companyId)], ['Department', Org.dname(e.deptId)], ['Designation', Org.dgname(e.desigId)], ['Location', Org.lname(e.locationId)], ['Reporting Manager', EmployeeService.name(e.managerId)], ['Department Head', EmployeeService.name(Org.deptHeadId(e.deptId))], ['Joining Date', U.fd(e.joinDate)], ['Category / Type', e.category + ' / ' + e.type], ['Shift', Org.sname(e.shiftId)], ['Probation', e.probationMonths + ' months']])}
      <div class="section-title mt16">${UI.ic('wallet')} Financial</div>${sal ? UI.kv([['Structure', U.esc((SalaryService.structure(f.structureId) || {}).name)], ['Monthly Gross', U.money(f.gross)], ['Basic', U.money(br.BASIC)], ['HRA', U.money(br.HRA)], ['Allowances', U.money(br.SPL + br.OTH)], ['Bank', U.esc(f.bankName) + ' · ' + (f.account ? '••••' + String(f.account).slice(-4) : '—') + ' · ' + U.esc(f.ifsc)]]) : '<div class="muted small">Restricted for your role</div>'}
      <div class="section-title mt16">${UI.ic('files')} Documents</div><div class="chips">${(o.docs || []).map(d => `<span class="chip">${UI.ic('file-check')} ${U.esc(d.type)} ${UI.badge(d.status)}</span>`).join('') || '<span class="muted small">None</span>'}</div>
      <div class="section-title mt16">${UI.ic('key-round')} Access</div>${UI.kv([['Company Email', U.esc(o.email.address || '—') + ' ' + UI.badge(o.email.status || 'Not Requested')], ['Biometric', Org.lname(o.bio.locationId) + ' · ' + (o.bio.deviceId || '—') + ' ' + UI.badge(o.bio.status || 'Not Requested')]])}`;
  },

  /* ---------------- Detail ---------------- */
  detail(el, id) {
    const o = OnboardingService.get(id); if (!o) return UI.denied(el, 'Onboarding record not found');
    if (!Perm.canCompany(o.companyId)) return UI.denied(el, `This onboarding belongs to ${Org.cname(o.companyId)}.`);
    const flow = OnboardingService.STATUSES; const idx = o.status === 'Cancelled' ? -1 : flow.indexOf(o.status);
    const can = Perm.can('onb.create'), appr = Perm.can('onb.approve');
    const act = [];
    if (['Draft', 'Pending Documents'].includes(o.status) && can) act.push(`<a class="btn btn-primary" href="#/onboarding/${o.id}/edit">${UI.ic('pencil')} ${o.status === 'Draft' ? 'Continue' : 'Update documents'}</a>`);
    if (o.status === 'Pending Documents' && can) act.push(`<button class="btn" data-a="resubmit">${UI.ic('send')} Re-submit</button>`);
    if (o.status === 'Pending Verification' && can) act.push(`<button class="btn btn-primary" data-a="verify">${UI.ic('file-check')} Verify documents</button><button class="btn" data-a="sendback">Send back</button>`);
    if (o.status === 'Pending Approval' && appr) act.push(`<button class="btn btn-success" data-a="approve">${UI.ic('check')} Approve & create employee</button><button class="btn btn-danger" data-a="return">Return for correction</button>`);
    if (o.status === 'Pending Approval' && !appr) act.push(UI.badge('Awaiting approver', 'b-amber'));
    if (o.status === 'Approved' && can) act.push(`<button class="btn btn-success" data-a="join">${UI.ic('door-open')} Mark joining completed</button>`);
    if (!['Joining Completed', 'Cancelled'].includes(o.status) && can) act.push(`<button class="btn btn-danger" data-a="cancel">${UI.ic('x')} Cancel</button>`);
    const er = o.email.reqId && DB.find('emailRequests', o.email.reqId), br = o.bio.reqId && DB.find('bioRequests', o.bio.reqId);
    el.innerHTML = UI.page({ title: `Onboarding ${o.id}`, sub: U.esc(OnboardingService.fullName(o)) + ' · ' + U.esc(Org.cname(o.companyId)), crumbs: [['Onboarding', '#/onboarding'], [o.id]], actions: act.join('') }) +
      `<div class="card mb16"><div class="card-b">${o.status === 'Cancelled' ? UI.alert('danger', 'This onboarding was cancelled.') : UI.stepper(flow, idx, { allDone: o.status === 'Joining Completed' })}</div></div>` +
      (o.empId ? UI.alert('success', `Employee record <a href="#/employees/${o.empId}"><b>${o.empId}</b></a> created on approval – email request ${er ? er.id + ' (' + er.status + ')' : 'n/a'}, biometric request ${br ? br.id + ' (' + br.status + ')' : 'n/a'}.`) : '') +
      `<div class="grid g3"><div class="span2">${UI.card('Onboarding Summary', this.summary(o))}</div><div>${UI.card('Status History', UI.timeline(o.history.slice().reverse()))}
        <div class="mt16">${UI.card('Provisioning', `<div class="flex between mb8"><span>${UI.ic('mail')} Email</span>${UI.badge(o.email.status || 'Not Requested')}</div><div class="flex between"><span>${UI.ic('fingerprint')} Biometric</span>${UI.badge(o.bio.status || 'Not Requested')}</div>
          <div class="flex flex-wrap mt12">${er && ['Requested', 'Failed'].includes(er.status) && Perm.can('email.manage') ? `<button class="btn btn-sm" data-a="email">${er.status === 'Failed' ? 'Retry' : 'Process'} email</button>` : ''}${br && ['Requested', 'Failed'].includes(br.status) && Perm.can('bio.manage') ? `<button class="btn btn-sm" data-a="bio">${br.status === 'Failed' ? 'Retry' : 'Push'} biometric</button>` : ''}</div>`)}</div></div></div>`;
    el.onclick = async ev => {
      const a = ev.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      try {
        if (k === 'resubmit') { OnboardingService.submit(o); UI.toast('Status: ' + o.status); }
        if (k === 'verify') { if (!await UI.confirm('Mark all uploaded documents as verified and move to Pending Approval?')) return; OnboardingService.verify(o); UI.toast('Documents verified'); }
        if (k === 'sendback') { const r = await UI.prompt({ title: 'Send back for documents', label: 'What is missing / incorrect?' }); if (r == null) return; OnboardingService.sendBack(o, r); }
        if (k === 'approve') { if (!await UI.confirm(`Approve onboarding and create the employee record?<br><br>Employee ID <b>${EmployeeService.previewId(o.companyId)}</b> will be generated, the initial assignment, salary, email and biometric requests will be created.`, { ok: 'Approve' })) return; const e = OnboardingService.approve(o); UI.toast(`Employee ${e.id} created`); }
        if (k === 'return') { const r = await UI.prompt({ title: 'Return for correction', label: 'Comments' }); if (r == null) return; OnboardingService.returnToDraft(o, r); }
        if (k === 'join') { OnboardingService.completeJoining(o); UI.toast('Joining completed'); }
        if (k === 'cancel') { const r = await UI.prompt({ title: 'Cancel onboarding', label: 'Reason', danger: true, ok: 'Cancel onboarding' }); if (r == null) return; OnboardingService.cancel(o, r); UI.toast('Onboarding cancelled', 'warning'); }
        if (k === 'email') { a.disabled = true; const r = await EmailService.process(er.id); UI.toast('Email: ' + r.status, r.status === 'Failed' ? 'error' : 'success'); }
        if (k === 'bio') { a.disabled = true; const r = await BiometricService.process(br.id); UI.toast('Biometric: ' + r.status, r.status === 'Failed' ? 'error' : 'success'); }
        this.detail(el, id); UI.icons();
      } catch (err) { UI.toast(err.message, 'error'); }
    };
  }
};
