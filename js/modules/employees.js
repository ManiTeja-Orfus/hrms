Modules.employees = {
  render(el, ctx) { if (ctx.view === 'profile') return this.profile(el, ctx.params.id, ctx.query.tab || 'personal'); this.list(el, ctx.query); },

  list(el, q) {
    const T = U.today(); let rows = EmployeeService.scoped().filter(e => e.status !== 'Cancelled');
    let note = '';
    if (q.joined === 'month') { rows = rows.filter(e => e.joinDate.slice(0, 7) === T.slice(0, 7)); note = 'Joined this month'; }
    if (q.joined === '90') { rows = rows.filter(e => e.joinDate >= U.addDays(T, -90)); note = 'Joined in last 90 days'; }
    if (q.pending === 'email') { rows = rows.filter(e => EmployeeService.isActive(e) && !['Active', 'Provisioned'].includes(e.emailStatus)); note = 'Pending email provisioning'; }
    if (q.pending === 'bio') { rows = rows.filter(e => EmployeeService.isActive(e) && e.bioStatus !== 'Registered'); note = 'Pending biometric registration'; }
    if (q.pending === 'action') { rows = rows.filter(e => EmployeeService.issues(e).length); note = 'Employees requiring HR action'; }
    const grp = Perm.scopeIds().length > 1;
    el.innerHTML = UI.page({ title: 'Employee Directory', sub: `${rows.length} employees · ${grp ? 'all accessible companies' : Org.cname(Perm.scopeIds()[0])}`, crumbs: [['Employee Management']],
      actions: Perm.can('onb.create') ? `<a class="btn btn-primary" href="#/onboarding/new">${UI.ic('user-plus')} Onboard Employee</a>` : '' }) +
      (note ? UI.alert('info', `Filtered: <b>${note}</b> · <a href="#/employees">Clear filter</a>`, 'filter') : '') +
      UI.card('', '<div id="empTbl"></div>', '', { p0: true });
    const cols = [
      { key: 'id', label: 'Employee ID', render: e => `<a href="#/employees/${e.id}" class="mono">${e.id}</a>` },
      { key: 'name', label: 'Employee', render: e => `<a class="emp-cell" href="#/employees/${e.id}">${UI.avatar(e.name)}<span><span class="nm">${U.esc(e.name)}</span><br><span class="id">${U.esc(e.companyEmail || e.personalEmail)}</span></span></a>` },
      grp ? { key: 'companyId', label: 'Company', value: e => Org.cname(e.companyId) } : null,
      { key: 'deptId', label: 'Department', value: e => Org.dname(e.deptId) },
      { key: 'desigId', label: 'Designation', value: e => Org.dgname(e.desigId) },
      { key: 'locationId', label: 'Location', value: e => Org.lcity(e.locationId) },
      { key: 'managerId', label: 'Reporting Manager', value: e => e.managerId ? EmployeeService.name(e.managerId) : '—' },
      { key: 'joinDate', label: 'Joining Date', render: e => U.fd(e.joinDate), exportValue: e => e.joinDate },
      { key: 'category', label: 'Category' },
      { key: 'status', label: 'Status', render: e => UI.badge(e.status) },
      { label: 'Actions', render: e => `<div class="flex gap4"><a class="btn btn-xs" href="#/employees/${e.id}">View</a>${Perm.can('emp.edit') && e.status !== 'Separated' ? `<button class="btn btn-xs" data-edit="${e.id}">Edit</button>` : ''}${Perm.can('trf.create') && EmployeeService.isActive(e) ? `<a class="btn btn-xs" href="#/transfers/new?emp=${e.id}" title="Initiate transfer">${UI.ic('arrow-left-right')}</a>` : ''}${Perm.can('exit.manage') && EmployeeService.isActive(e) && !ExitService.openFor(e.id) ? `<button class="btn btn-xs" data-exit="${e.id}" title="Record resignation">${UI.ic('log-out')}</button>` : ''}</div>` }
    ].filter(Boolean);
    new DataTable(el.querySelector('#empTbl'), {
      rows, columns: cols, exportName: 'employee_directory', pageSize: 15, searchPlaceholder: 'Search name, ID, email…',
      searchText: e => [e.id, e.name, e.companyEmail, e.personalEmail, e.phone].join(' '),
      initial: { status: q.status || '', dept: q.dept || '' },
      filters: [grp ? { key: 'company', label: 'Companies', value: e => Org.cname(e.companyId) } : null, { key: 'dept', label: 'Departments', value: e => Org.dname(e.deptId) }, { key: 'desig', label: 'Designations', value: e => Org.dgname(e.desigId) },
        { key: 'loc', label: 'Locations', value: e => Org.lname(e.locationId) }, { key: 'status', label: 'Statuses' }, { key: 'category', label: 'Categories' }, { key: 'joinedFrom', label: 'Joined on/after', type: 'date', match: (e, v) => e.joinDate >= v }].filter(Boolean)
    });
    el.onclick = e => { const a = e.target.closest('[data-edit],[data-exit]'); if (!a) return; if (a.dataset.edit) this.editPersonal(EmployeeService.get(a.dataset.edit), () => Router.reload()); if (a.dataset.exit) Modules.exit.newResignation(a.dataset.exit); };
  },

  editPersonal(e, done) {
    UI.modal({ title: 'Edit employee – ' + U.esc(e.name), size: 'lg', body: UI.alert('info', 'Organisational changes (department, designation, location, manager, company, shift) are made through <b>Employee Transfers</b> so that history is preserved.') + UI.form([
      { section: 'Personal' }, { name: 'firstName', label: 'First Name', required: true, col: 4 }, { name: 'middleName', label: 'Middle Name', col: 4 }, { name: 'lastName', label: 'Last Name', required: true, col: 4 },
      { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'], required: true, col: 4 }, { name: 'dob', label: 'Date of Birth', type: 'date', required: true, col: 4 }, { name: 'phone', label: 'Phone', required: true, pattern: '^[6-9][0-9]{9}$', msg: '10-digit mobile number', col: 4 },
      { name: 'personalEmail', label: 'Personal Email', type: 'email', required: true }, { name: 'line', label: 'Address', }, { name: 'city', label: 'City', col: 4 }, { name: 'state', label: 'State', col: 4 }, { name: 'pin', label: 'PIN', pattern: '^[0-9]{6}$', msg: '6 digits', col: 4 },
      { section: 'Emergency contact' }, { name: 'eName', label: 'Name', col: 4 }, { name: 'eRel', label: 'Relation', type: 'select', options: ['Spouse', 'Father', 'Mother', 'Brother', 'Sister', 'Friend', 'Other'], col: 4 }, { name: 'ePhone', label: 'Phone', pattern: '^[6-9][0-9]{9}$', msg: '10-digit mobile number', col: 4 },
      { section: 'Employment (non-assignment)' }, { name: 'category', label: 'Employment Category', type: 'select', options: Settings.get().categories, required: true, col: 4 }, { name: 'type', label: 'Employment Type', type: 'select', options: Settings.get().types, required: true, col: 4 }, { name: 'probationEnd', label: 'Probation End Date', type: 'date', col: 4 }
    ], Object.assign({}, e, { line: e.address.line, city: e.address.city, state: e.address.state, pin: e.address.pin, eName: e.emergency.name, eRel: e.emergency.relation, ePhone: e.emergency.phone })),
    buttons: [{ label: 'Cancel' }, { label: 'Save changes', cls: 'btn-primary', action: m => {
      if (!UI.validate(m.body)) return false; const v = UI.readForm(m.body);
      const dup = EmployeeService.findDuplicate(v, e.id); if (dup) { UI.toast(`Phone/email already used by ${dup.name} (${dup.id})`, 'error'); return false; }
      EmployeeService.update(e.id, { firstName: v.firstName, middleName: v.middleName, lastName: v.lastName, name: v.firstName + ' ' + v.lastName, gender: v.gender, dob: v.dob, phone: v.phone, personalEmail: v.personalEmail, address: { line: v.line, city: v.city, state: v.state, pin: v.pin }, emergency: { name: v.eName, relation: v.eRel, phone: v.ePhone }, category: v.category, type: v.type, probationEnd: v.probationEnd || null }, 'Personal / employment details updated');
      UI.toast('Employee updated'); done && done();
    } }] });
  },

  profile(el, id, tab) {
    const e = EmployeeService.get(id);
    if (!e) { el.innerHTML = UI.page({ title: 'Employee not found', crumbs: [['Employees', '#/employees']] }) + UI.card('', UI.empty('No employee with ID ' + id)); return; }
    if (!Perm.canCompany(e.companyId)) return UI.denied(el, `Employee ${id} belongs to ${Org.cname(e.companyId)}. Your access is limited to ${Perm.companies().map(c => Org.cname(c)).join(', ')}.`);
    const tabs = [{ id: 'personal', label: 'Personal', icon: 'user' }, { id: 'employment', label: 'Employment', icon: 'briefcase' }, { id: 'documents', label: 'Documents', icon: 'file-text', count: (e.docs || []).length },
      { id: 'salary', label: 'Salary', icon: 'wallet' }, { id: 'attendance', label: 'Attendance', icon: 'fingerprint' }, { id: 'leave', label: 'Leave', icon: 'calendar-days' }, { id: 'history', label: 'Employment History', icon: 'history' }, { id: 'access', label: 'Email & Biometric', icon: 'key-round' }];
    const mgr = e.managerId && EmployeeService.get(e.managerId); const ex = ExitService.openFor(e.id); const tr = TransferService.openFor(e.id);
    el.innerHTML = UI.page({ title: e.name, crumbs: [['Employees', '#/employees'], [e.id]],
      actions: (Perm.can('emp.edit') && e.status !== 'Separated' ? `<button class="btn" data-a="edit">${UI.ic('pencil')} Edit</button>` : '') + (Perm.can('trf.create') && EmployeeService.isActive(e) && !tr ? `<a class="btn" href="#/transfers/new?emp=${e.id}">${UI.ic('arrow-left-right')} Transfer</a>` : '') + (Perm.can('exit.manage') && EmployeeService.isActive(e) && !ex ? `<button class="btn" data-a="exit">${UI.ic('log-out')} Record Resignation</button>` : '') + `<button class="btn" data-a="print">${UI.ic('printer')}</button>` }) +
      `<div class="card mb16"><div class="profile-head">${UI.avatar(e.name, true)}<div class="info"><div class="flex flex-wrap"><h2>${U.esc(e.name)}</h2>${UI.badge(e.status)}${e.category ? UI.badge(e.category, 'b-blue') : ''}</div>
        <div class="muted mt8">${U.esc(Org.dgname(e.desigId))} · ${U.esc(Org.dname(e.deptId))} · ${U.esc(Org.cname(e.companyId))}</div>
        <div class="chips"><span class="chip">${UI.ic('hash')} ${e.id}</span><span class="chip">${UI.ic('map-pin')} ${U.esc(Org.lname(e.locationId))}</span><span class="chip">${UI.ic('mail')} ${U.esc(e.companyEmail || 'No company email')}</span><span class="chip">${UI.ic('phone')} ${U.esc(e.phone)}</span><span class="chip">${UI.ic('calendar')} Joined ${U.fd(e.joinDate)}</span>${mgr ? `<span class="chip">${UI.ic('user')} Reports to <a href="#/employees/${mgr.id}">${U.esc(mgr.name)}</a></span>` : ''}</div></div>
        <div class="small" style="min-width:200px">${tr ? UI.alert('warn', `Transfer <a href="#/transfers/${tr.id}">${tr.id}</a> ${tr.status.toLowerCase()} – effective ${U.fd(tr.effectiveDate)}`) : ''}${ex ? UI.alert('danger', `Exit case <a href="#/exit/${ex.id}">${ex.id}</a> – ${ex.stage}${ex.approvedLWD ? ', LWD ' + U.fd(ex.approvedLWD) : ''}`) : ''}${e.status === 'Separated' ? UI.alert('info', 'Separated on ' + U.fd(e.separationDate)) : ''}</div></div></div>` +
      UI.tabs(tabs, tab) + '<div id="pBody"></div>';
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { Router.setQuery({ tab: b.dataset.tab }); this.profile(el, id, b.dataset.tab); UI.icons(); });
    el.querySelector('[data-a=edit]') && (el.querySelector('[data-a=edit]').onclick = () => this.editPersonal(e, () => this.profile(el, id, tab)));
    el.querySelector('[data-a=exit]') && (el.querySelector('[data-a=exit]').onclick = () => Modules.exit.newResignation(e.id));
    el.querySelector('[data-a=print]').onclick = () => U.printHTML(e.name, `<div class="hdr"><div><h2>${U.esc(e.name)} (${e.id})</h2><div class="muted">${U.esc(Org.dgname(e.desigId))}, ${U.esc(Org.dname(e.deptId))} – ${U.esc(Org.cname(e.companyId))}</div></div><div>${U.esc(e.status)}</div></div>${el.querySelector('#pBody').innerHTML}`);
    const box = el.querySelector('#pBody'); App.destroyCharts();
    this['tab_' + tab](box, e, () => this.profile(el, id, tab));
    UI.icons();
  },

  tab_personal(box, e) {
    box.innerHTML = `<div class="grid g2">${UI.card('Personal Information', UI.kv([['Full Name', U.esc([e.firstName, e.middleName, e.lastName].filter(Boolean).join(' '))], ['Date of Birth', U.fd(e.dob) + ` <span class="muted small">(${Math.floor(U.diff(e.dob, U.today()) / 365.25)} yrs)</span>`], ['Gender', e.gender], ['Phone', e.phone], ['Personal Email', U.esc(e.personalEmail)], ['Address', U.esc([e.address.line, e.address.city, e.address.state, e.address.pin].filter(Boolean).join(', '))]]), UI.hrms())}
      ${UI.card('Emergency Contact', UI.kv([['Name', U.esc(e.emergency.name)], ['Relation', e.emergency.relation], ['Phone', e.emergency.phone]]))}</div>`;
  },
  tab_employment(box, e) {
    const head = Org.deptHeadId(e.deptId);
    box.innerHTML = UI.card('Employment Information', UI.kv([['Employee ID', `<span class="mono">${e.id}</span>`], ['Company', Org.cname(e.companyId)], ['Department', Org.dname(e.deptId)], ['Designation', Org.dgname(e.desigId) + ' <span class="muted small">(' + ((Org.desig(e.desigId) || {}).grade || '') + ')</span>'],
      ['Reporting Manager', e.managerId ? `<a href="#/employees/${e.managerId}">${U.esc(EmployeeService.name(e.managerId))}</a>` : 'Management'], ['Department Head', head ? `<a href="#/employees/${head}">${U.esc(EmployeeService.name(head))}</a>` : '—'],
      ['Location', Org.lname(e.locationId)], ['Shift', Org.sname(e.shiftId)], ['Joining Date', U.fd(e.joinDate)], ['Employment Category', e.category], ['Employment Type', e.type],
      ['Probation End Date', U.fd(e.probationEnd)], ['Confirmation Date', e.confirmationDate ? U.fd(e.confirmationDate) : (e.status === 'Probation' ? '<span class="muted">Pending</span>' : '—')], ['Employment Status', UI.badge(e.status)],
      e.separationDate ? ['Separation Date', U.fd(e.separationDate)] : null, ['Service', (() => { const d = U.diff(e.joinDate, e.separationDate || U.today()); return d < 0 ? 'Joins on ' + U.fd(e.joinDate) : Math.floor(d / 365) + ' yr ' + Math.floor(d % 365 / 30) + ' mo'; })()]]),
      (e.status === 'Probation' && Perm.can('emp.edit') ? `<button class="btn btn-sm btn-success" data-confirm>${UI.ic('badge-check')} Confirm employment</button>` : '') + UI.hrms());
    const b = box.querySelector('[data-confirm]');
    if (b) b.onclick = async () => { if (await UI.confirm(`Confirm ${U.esc(e.name)} effective ${U.fd(U.today())}? A confirmation letter entry will be added to documents.`)) { e.docs.push({ id: U.uid('DOC'), type: 'Confirmation Letter', category: 'Employment', name: 'confirmation_letter_' + e.id + '.pdf', size: 84000, uploadedOn: U.today(), status: 'Verified', verifiedBy: App.user.name }); EmployeeService.update(e.id, { status: 'Active', confirmationDate: U.today(), docs: e.docs }, 'Probation confirmed'); UI.toast('Employment confirmed'); Router.reload(); } };
  },
  tab_documents(box, e, rerender) {
    const cats = ['Identity', 'Educational', 'Address Proof', 'Employment', 'Other'];
    const docs = e.docs || [];
    box.innerHTML = UI.card('Documents', cats.map(c => { const ds = docs.filter(d => d.category === c); return `<div class="section-title">${U.esc(c)} ${c === 'Employment' ? '<span class="xs muted">(appointment, confirmation, relieving letters)</span>' : ''}</div>` + (ds.length ? `<table class="tbl compact mb12"><tr><th>Document</th><th>File</th><th>Uploaded</th><th>Status</th><th></th></tr>${ds.map(d => `<tr><td><b>${U.esc(d.type)}</b></td><td>${UI.ic('file')} ${U.esc(d.name)} <span class="xs muted">${U.num((d.size || 0) / 1024)} KB</span></td><td>${U.fd(d.uploadedOn)}</td><td>${UI.badge(d.status)}</td><td class="right nowrap"><button class="btn btn-xs" data-pv="${d.id}">${UI.ic('eye')} Preview</button>${Perm.can('emp.edit') && d.status !== 'Verified' ? ` <button class="btn btn-xs btn-success" data-vf="${d.id}">Verify</button>` : ''}${Perm.can('emp.edit') ? ` <button class="btn btn-xs btn-danger" data-rm="${d.id}">${UI.ic('trash-2')}</button>` : ''}</td></tr>`).join('')}</table>` : '<div class="small muted mb12">No documents in this category</div>'); }).join(''),
      Perm.can('emp.edit') ? `<button class="btn btn-primary btn-sm" data-up>${UI.ic('upload')} Upload document</button>` : '');
    box.onclick = async ev => {
      const a = ev.target.closest('[data-up],[data-pv],[data-vf],[data-rm]'); if (!a) return;
      if (a.dataset.pv) UI.previewDoc(docs.find(d => d.id === a.dataset.pv));
      if (a.dataset.vf) { const d = docs.find(x => x.id === a.dataset.vf); Object.assign(d, { status: 'Verified', verifiedBy: App.user.name, verifiedOn: U.today() }); EmployeeService.update(e.id, { docs }, 'Document verified: ' + d.type); UI.toast('Document verified'); rerender(); }
      if (a.dataset.rm) { const d = docs.find(x => x.id === a.dataset.rm); if (await UI.confirm(`Remove <b>${U.esc(d.type)}</b>?`, { danger: true, ok: 'Remove' })) { EmployeeService.update(e.id, { docs: docs.filter(x => x.id !== d.id) }, 'Document removed: ' + d.type); UI.toast('Document removed'); rerender(); } }
      if (a.hasAttribute('data-up')) {
        let file = null;
        const m = UI.modal({ title: 'Upload document', body: UI.form([{ name: 'category', label: 'Category', type: 'select', options: cats, required: true }, { name: 'type', label: 'Document Type', required: true, placeholder: 'e.g. Passport, Degree certificate' }, { name: 'f', label: 'File', type: 'html', col: 12, html: `<div class="dropzone" id="dz">${UI.ic('upload-cloud')}<div>Click to choose a file (PDF / JPG / PNG)</div></div>` }]),
          buttons: [{ label: 'Cancel' }, { label: 'Upload', cls: 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; if (!file) { UI.toast('Choose a file', 'error'); return false; } const v = UI.readForm(m.body); docs.push({ id: U.uid('DOC'), category: v.category, type: v.type, name: file.name, size: file.size, data: file.data, uploadedOn: U.today(), status: 'Pending Verification' }); EmployeeService.update(e.id, { docs }, 'Document uploaded: ' + v.type); UI.toast('Uploaded – pending verification'); rerender(); } }] });
        m.body.querySelector('#dz').onclick = async () => { file = await UI.pickFile(); if (file) { m.body.querySelector('#dz').innerHTML = `${UI.ic('file-check')}<div><b>${U.esc(file.name)}</b> · ${U.num(file.size / 1024)} KB</div>`; UI.icons(); } };
      }
    };
  },
  tab_salary(box, e, rerender) {
    if (!Perm.canSeeSalary()) { box.innerHTML = UI.card('', `<div class="denied" style="margin:20px auto"><div class="ic">${UI.ic('lock')}</div><h3>Salary information restricted</h3><p class="muted">Your role (${Perm.role().label}) does not have salary access.</p></div>`); return; }
    const cur = SalaryService.current(e.id); const hist = SalaryService.history(e.id);
    const comp = cur ? Object.entries(cur.components).map(([k, v]) => `<tr><td>${U.esc(SalaryService.compName(k))}</td><td class="amt">${U.money(v)}</td><td class="amt">${U.money(v * 12)}</td></tr>`).join('') : '';
    const benefits = cur ? SalaryService.packageBenefits(cur) : [];
    const ec = cur ? SalaryService.employerCost(cur.components, e.companyId, cur.effectiveFrom, e.locationId) : null;
    const benefitRows = benefits.length ? benefits.map(b => `<tr><td>${U.esc(b.name)}</td><td class="amt">${U.money(b.monthly)}</td><td class="amt">${U.money(b.annual)}</td></tr>`).join('') : `<tr><td>Employer PF</td><td class="amt">${U.money(ec.pf)}</td><td class="amt">${U.money(ec.pf * 12)}</td></tr><tr><td>Employer ESI</td><td class="amt">${U.money(ec.esi)}</td><td class="amt">${U.money(ec.esi * 12)}</td></tr>`;
    box.innerHTML = `<div class="grid g2">${UI.card('Current Salary Structure', cur ? `${UI.kv([['Structure', U.esc((SalaryService.structure(cur.structureId) || {}).name)], ['Effective Date', U.fd(cur.effectiveFrom)], ['Monthly Gross', '<b>' + U.money(cur.gross) + '</b>'], ['Annual Gross', U.money(cur.gross * 12)], ['Annual CTC', U.money(SalaryService.ctc(cur))]])}
        <table class="tbl compact mt16"><tr><th>Emoluments / Benefits</th><th class="amt">Per Month</th><th class="amt">Per Year</th></tr>${comp}<tr><td><b>Gross Salary</b></td><td class="amt"><b>${U.money(cur.gross)}</b></td><td class="amt"><b>${U.money(cur.gross * 12)}</b></td></tr>${benefitRows}<tfoot><tr><td><b>Cost to Company (CTC)</b></td><td class="amt"><b>${U.money(cur.ctcMonthly != null ? cur.ctcMonthly : cur.gross + ec.pf + ec.esi)}</b></td><td class="amt"><b>${U.money(SalaryService.ctc(cur))}</b></td></tr></tfoot></table>${benefits.length ? UI.alert('warning', 'Monthly package lines add to ₹29,008; the supplied CTC is ₹29,010. Source annual figures are preserved as supplied.') : ''}` : UI.alert('danger', 'No salary structure assigned – this employee will raise a <b>Missing Salary Structure</b> exception in payroll.'),
        Perm.can('sal.manage') && EmployeeService.isActive(e) ? `<button class="btn btn-sm btn-primary" data-sal>${UI.ic(cur ? 'trending-up' : 'plus')} ${cur ? 'Revise salary' : 'Assign salary'}</button>` : '')}
      ${UI.card('Bank Details', UI.kv([['Bank', U.esc(e.bank.bankName)], ['Account Number', e.bank.account ? '••••••' + e.bank.account.slice(-4) : '<span style="color:var(--danger)">Missing</span>'], ['IFSC', e.bank.ifsc || '<span style="color:var(--danger)">Missing</span>']]), Perm.can('emp.edit') ? `<button class="btn btn-sm" data-bank>${UI.ic('pencil')} Update</button>` : '')}</div>
      <div class="mt16">${UI.card('Salary Revision History', '<div id="salHist"></div>', '', { p0: true })}</div>`;
    new DataTable(box.querySelector('#salHist'), { rows: hist, search: false, columns: [{ key: 'effectiveFrom', label: 'Effective From', render: s => U.fd(s.effectiveFrom) }, { key: 'effectiveTo', label: 'Effective To', render: s => U.fd(s.effectiveTo) }, { key: 'structureId', label: 'Structure', value: s => (SalaryService.structure(s.structureId) || {}).name }, { key: 'gross', label: 'Monthly Gross', cls: 'amt', render: s => U.money(s.gross) }, { key: 'revisionPct', label: 'Change', render: s => s.revisionPct != null ? (s.revisionPct >= 0 ? '+' : '') + s.revisionPct + '%' : '—' }, { key: 'reason', label: 'Reason' }, { key: 'status', label: 'Status', render: s => UI.badge(s.status) }] });
    box.onclick = ev => {
      if (ev.target.closest('[data-sal]')) Modules.salary.reviseDialog(e.id, rerender);
      if (ev.target.closest('[data-bank]')) UI.modal({ title: 'Update bank details', body: UI.form([{ name: 'bankName', label: 'Bank Name', required: true, col: 12 }, { name: 'account', label: 'Account Number', required: true, pattern: '^[0-9]{9,18}$', msg: '9–18 digits' }, { name: 'ifsc', label: 'IFSC', required: true, pattern: '^[A-Za-z]{4}0[A-Za-z0-9]{6}$', msg: 'e.g. HDFC0001234' }], e.bank),
        buttons: [{ label: 'Cancel' }, { label: 'Save', cls: 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; const v = UI.readForm(m.body); v.ifsc = v.ifsc.toUpperCase(); EmployeeService.update(e.id, { bank: v }, 'Bank details updated'); UI.toast('Bank details saved'); rerender(); } }] });
    };
  },
  tab_attendance(box, e) {
    let y = +U.today().slice(0, 4), m = +U.today().slice(5, 7);
    const draw = () => {
      const s = AttendanceService.summary(e, y, m); const meta = AttendanceService.meta();
      box.innerHTML = UI.alert('ext', `Attendance is retrieved from <b>${AttendanceService.SOURCE}</b>. HRMS does not capture punches.`) +
        UI.card(`Attendance – ${U.monthLabel(y, m)}`, (s.noData ? UI.alert('warn', `No attendance received – biometric status is <b>${U.esc(e.bioStatus)}</b>. Complete registration in the Email & Biometric tab.`) : '') +
          `<div class="grid g-stats mb16">${[['Working Days', s.workingDays], ['Present', s.present + s.wfh], ['Absent', s.absent], ['Half Day', s.half], ['Paid Leave', s.leavePaid], ['Unpaid Leave', s.leaveUnpaid], ['Late', s.late], ['Early Out', s.early], ['Missing Punch', s.missing]].map(([k, v]) => `<div class="stat"><div><div class="lbl">${k}</div><div class="val">${v}</div></div></div>`).join('')}</div>` + Modules.attendance.calendar(e, y, m),
          `<button class="btn btn-sm" data-m="-1">${UI.ic('chevron-left')}</button><button class="btn btn-sm" data-m="1">${UI.ic('chevron-right')}</button>${UI.ext('Matrix COSEC')}`);
      UI.icons();
      box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { m += +b.dataset.m; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } draw(); });
    };
    draw();
  },
  tab_leave(box, e) {
    const bal = LeaveService.balances(e.id); const req = LeaveService.requests(e.id); const meta = LeaveService.meta();
    box.innerHTML = UI.alert('ext', `<b>Leave requests and approvals are managed in the Leave Management application.</b> HRMS shows a read-only copy.`) +
      `<div class="grid g4 mb16">${bal.map(b => `<div class="card"><div class="card-b"><div class="flex between"><b>${U.esc(b.name)}</b>${UI.badge(b.paid ? 'Paid' : 'Unpaid', b.paid ? 'b-green' : 'b-red')}</div><div class="val" style="font-size:26px;font-weight:700;margin-top:6px">${b.paid ? b.available : b.used}<span class="small muted"> ${b.paid ? 'available' : 'days taken'}</span></div><div class="small muted">Allocated ${b.allocated} · Used ${b.used} · Pending ${b.pending}</div></div></div>`).join('')}</div>` +
      UI.card('Leave History', '<div id="lvTbl"></div>', UI.ext(LeaveService.SOURCE), { p0: true });
    new DataTable(box.querySelector('#lvTbl'), { rows: req, exportName: 'leave_' + e.id, filters: [{ key: 'type', label: 'Types' }, { key: 'status', label: 'Statuses' }], columns: Modules.leave.historyCols(false) });
  },
  tab_history(box, e) {
    const ev = EmployeeService.history(e.id).filter(x => !x.salary || Perm.canSeeSalary());
    const asg = EmployeeService.assignments(e.id).slice().reverse();
    box.innerHTML = `<div class="grid g2">${UI.card('Employment Timeline', `<div class="timeline">${ev.map(x => `<div class="tl-item ${x.tone === 'red' ? 'red' : x.tone === 'green' ? 'green' : x.tone === 'amber' ? 'amber' : ''}"><div class="t">${U.esc(x.type)} <span class="small muted">· ${U.fd(x.date)}</span>${x.ref ? ` <a class="small" href="${x.ref.startsWith('TRF') ? '#/transfers/' + x.ref : '#/onboarding/' + x.ref}">${x.ref}</a>` : ''}</div><div class="d">${x.changes ? x.changes.map(c => `${c[0]}: <span class="diff-old">${U.esc(c[1])}</span> → <span class="diff-new">${U.esc(c[2])}</span>`).join('<br>') : U.esc(x.text)}</div></div>`).join('')}</div>`)}
      ${UI.card('Transfers', '<div id="trTbl"></div>', '', { p0: true })}</div><div class="mt16">${UI.card('Employment Assignments (history preserved)', '<div id="asgTbl"></div>', UI.hrms(), { p0: true })}</div>`;
    new DataTable(box.querySelector('#asgTbl'), { rows: asg, search: false, columns: [{ key: 'from', label: 'From', render: a => U.fd(a.from) }, { key: 'to', label: 'To', render: a => a.to ? U.fd(a.to) : '<b>Current</b>' }, { key: 'companyId', label: 'Company', value: a => Org.cname(a.companyId) }, { key: 'deptId', label: 'Department', value: a => Org.dname(a.deptId) }, { key: 'desigId', label: 'Designation', value: a => Org.dgname(a.desigId) }, { key: 'locationId', label: 'Location', value: a => Org.lname(a.locationId) }, { key: 'managerId', label: 'Manager', value: a => EmployeeService.name(a.managerId) }, { key: 'shiftId', label: 'Shift', value: a => (Org.shift(a.shiftId) || {}).name }, { key: 'reason', label: 'Reason' }, { key: 'status', label: 'Status', render: a => UI.badge(a.status) }] });
    new DataTable(box.querySelector('#trTbl'), { rows: DB.where('transfers', t => t.empId === e.id), search: false, pageSize: 5, emptyText: 'No transfers', columns: [{ key: 'id', label: 'Request', render: t => `<a href="#/transfers/${t.id}">${t.id}</a>` }, { key: 'types', label: 'Type', value: t => t.types.join(', ') }, { key: 'effectiveDate', label: 'Effective', render: t => U.fd(t.effectiveDate) }, { key: 'status', label: 'Status', render: t => UI.badge(t.status) }] });
  },
  tab_access(box, e, rerender) {
    const er = EmailService.requests(r => r.empId === e.id); const br = BiometricService.requests(r => r.empId === e.id);
    const dev = BiometricService.device(e.bioDeviceId);
    const lastE = er[0], lastB = br.find(r => r.type === 'Register') || br[0];
    box.innerHTML = `<div class="grid g2">${UI.card('Company Email', UI.kv([['Company Email', U.esc(e.companyEmail || '—')], ['Provisioning Status', UI.badge(e.emailStatus || 'Not Requested')], ['Domain', EmailService.domain(e.companyId)], ['Deactivated On', U.fd(e.emailDeactivatedOn)]]) +
        (lastE && lastE.status === 'Failed' ? UI.alert('danger', 'Last request failed: ' + U.esc(lastE.error)) : ''),
        Perm.can('email.manage') ? (lastE && ['Requested', 'Failed'].includes(lastE.status) ? `<button class="btn btn-sm btn-primary" data-ep="${lastE.id}">${UI.ic('send')} ${lastE.status === 'Failed' ? 'Retry' : 'Process'} request</button>` : (!e.companyEmail || e.emailStatus === 'Not Requested') && EmployeeService.isActive(e) ? `<button class="btn btn-sm btn-primary" data-enew>${UI.ic('mail-plus')} Request email</button>` : '') + UI.ext('Mail platform') : '')}
      ${UI.card('Biometric Registration', UI.kv([['Registration Status', UI.badge(e.bioStatus || 'Not Requested')], ['Biometric Location', Org.lname(e.bioLocationId)], ['Device', dev ? `${U.esc(dev.id)}<br><span class="xs muted">${U.esc(dev.model)} · ${dev.ip} · ${UI.badge(dev.status)}</span>` : '—'], ['Device User ID', e.bioUserId || '—']]) +
        UI.alert('info', 'HRMS does not store fingerprints or face data – only the device user record and enrolment status.', 'shield') + (lastB && lastB.status === 'Failed' ? UI.alert('danger', U.esc(lastB.error)) : ''),
        Perm.can('bio.manage') ? (lastB && ['Requested', 'Failed'].includes(lastB.status) ? `<button class="btn btn-sm btn-primary" data-bp="${lastB.id}">${UI.ic('send')} ${lastB.status === 'Failed' ? 'Retry' : 'Push to device'}</button><button class="btn btn-sm" data-bm="${lastB.id}">${UI.ic('check')} Record manual completion</button>` : (!['Registered', 'Requested', 'In Progress'].includes(e.bioStatus) && EmployeeService.isActive(e) ? `<button class="btn btn-sm btn-primary" data-bnew>${UI.ic('fingerprint')} Create registration request</button>` : '')) + UI.ext('Matrix COSEC') : '')}</div>
      <div class="grid g2 mt16">${UI.card('Email Request History', '<div id="erT"></div>', '', { p0: true })}${UI.card('Biometric Request History', '<div id="brT"></div>', '', { p0: true })}</div>`;
    const rc = [{ key: 'id', label: 'Request' }, { key: 'type', label: 'Type' }, { key: 'createdAt', label: 'Created', render: r => U.fdt(r.createdAt) }, { key: 'status', label: 'Status', render: r => UI.badge(r.status) + (r.error ? `<div class="xs" style="color:var(--danger)">${U.esc(r.error)}</div>` : '') }, { key: 'completedAt', label: 'Completed', render: r => U.fdt(r.completedAt) }];
    new DataTable(box.querySelector('#erT'), { rows: er, search: false, pageSize: 5, columns: [rc[0], rc[1], { key: 'email', label: 'Email' }, rc[2], rc[3], rc[4]], emptyText: 'No requests' });
    new DataTable(box.querySelector('#brT'), { rows: br, search: false, pageSize: 5, columns: [rc[0], rc[1], { key: 'deviceId', label: 'Device' }, rc[2], rc[3], rc[4]], emptyText: 'No requests' });
    const run = async (p, label) => { UI.toast(label + ' – contacting external system…', 'info'); const r = await p; UI.toast(r.status === 'Failed' ? 'Failed: ' + r.error : label + ': ' + r.status, r.status === 'Failed' ? 'error' : 'success'); rerender(); };
    box.onclick = async ev => {
      const a = ev.target.closest('[data-ep],[data-enew],[data-bp],[data-bm],[data-bnew]'); if (!a) return; a.disabled = true;
      if (a.dataset.ep) run(EmailService.process(a.dataset.ep), 'Email provisioning');
      if (a.hasAttribute('data-enew')) { const sug = EmailService.suggestions(e.firstName, e.lastName, e.companyId).filter(x => EmailService.isAvailable(x, { empId: e.id })); const email = sug[0]; const r = EmailService.create({ type: 'Provision', email, empId: e.id, companyId: e.companyId }); DB.update('employees', e.id, { companyEmail: email, emailStatus: 'Requested' }); run(EmailService.process(r.id), 'Email provisioning'); }
      if (a.dataset.bp) run(BiometricService.process(a.dataset.bp), 'Biometric');
      if (a.dataset.bm) { const rem = await UI.prompt({ title: 'Record manual completion', label: 'Remarks (who enrolled, at which device)', ok: 'Mark registered' }); if (rem != null) { BiometricService.manualComplete(a.dataset.bm, rem); UI.toast('Biometric registration marked complete'); rerender(); } else a.disabled = false; }
      if (a.hasAttribute('data-bnew')) { const d = BiometricService.devices(e.locationId).find(x => x.status === 'Online'); if (!d) { UI.toast('No online device at this location', 'error'); return; } const r = BiometricService.create({ type: 'Register', empId: e.id, companyId: e.companyId, locationId: e.locationId, deviceId: d.id }); run(BiometricService.process(r.id), 'Biometric'); }
    };
  }
};
