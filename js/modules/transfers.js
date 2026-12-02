Modules.transfers = {
  TABS: [{ id: 'requests', label: 'Transfer Requests', icon: 'list' }, { id: 'bulk', label: 'Bulk Transfer', icon: 'sheet' }, { id: 'templates', label: 'Transfer Templates', icon: 'layout-template' }, { id: 'letters', label: 'Transfer Letters', icon: 'mail' }],
  render(el, ctx) {
    if (ctx.view === 'new') return this.form(el, ctx.query);
    if (ctx.view === 'detail') return this.detail(el, ctx.params.id);
    const tab = ctx.query.tab || 'requests';
    el.innerHTML = UI.page({ title: 'Employee Transfers', sub: 'Department, designation, location, manager, company and shift changes – employee ID never changes, history is preserved', crumbs: [['Transfers']], actions: Perm.can('trf.create') ? `<a class="btn btn-primary" href="#/transfers/new">${UI.ic('plus')} New Transfer</a>` : '' }) + UI.tabs(this.TABS, tab) + '<div id="trBody"></div>';
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => Router.go('#/transfers?tab=' + b.dataset.tab));
    this[tab](el.querySelector('#trBody'), ctx.query);
  },
  asgText(a) { return `${Org.cname(a.companyId)} · ${Org.dname(a.deptId)} · ${Org.dgname(a.desigId)} · ${Org.lcity(a.locationId)}`; },
  requests(box, q) {
    const rows = TransferService.list(); const multi = Perm.scopeIds().length > 1;
    const c = U.groupCount(rows, t => t.status);
    box.innerHTML = `<div class="grid g-stats mb16">${[['Pending Review', 'hourglass', 'amber'], ['Scheduled', 'calendar-clock', 'violet'], ['Completed', 'check-circle-2', 'green'], ['Rejected', 'x-circle', 'red']].map(([s, i, t]) => UI.stat({ label: s, value: c[s] || 0, icon: i, tone: t })).join('')}</div>` + UI.card('Transfer History', '<div id="tT"></div>', '', { p0: true });
    new DataTable(box.querySelector('#tT'), { rows: q.status === 'open' ? rows.filter(t => TransferService.OPEN.includes(t.status)) : rows, exportName: 'transfers', rowClick: t => Router.go('#/transfers/' + t.id), searchText: t => t.id + ' ' + t.empId + ' ' + t.empName,
      filters: [multi ? { key: 'co', label: 'Companies', value: t => Org.cname(t.companyId) } : null, { key: 'type', label: 'Transfer Types', value: t => t.types[0], match: (t, v) => t.types.includes(v), options: TransferService.TYPES.map(x => ({ value: x, label: x })) }, { key: 'status', label: 'Statuses' }].filter(Boolean),
      columns: [{ key: 'id', label: 'Request ID', render: t => `<a href="#/transfers/${t.id}">${t.id}</a>${t.bulk ? ' ' + UI.badge('Bulk', 'b-gray') : ''}` }, { key: 'empName', label: 'Employee', render: t => UI.empById(t.empId) }, { key: 'types', label: 'Transfer Type', value: t => t.types.join(', ') },
        { key: 'from', label: 'From Assignment', render: t => `<span class="small">${U.esc(this.asgText(t.from))}</span>`, value: t => this.asgText(t.from) }, { key: 'to', label: 'To Assignment', render: t => `<span class="small">${U.esc(this.asgText(t.to))}</span>`, value: t => this.asgText(t.to) },
        { key: 'effectiveDate', label: 'Effective Date', render: t => U.fd(t.effectiveDate) }, { key: 'status', label: 'Approval Status', render: t => UI.badge(t.status) }, { key: 'initiatedBy', label: 'Initiated By' }, { key: 'requestDate', label: 'Requested', render: t => U.fd(t.requestDate) }] });
  },

  /* ---------- New transfer form ---------- */
  form(el, q) {
    const emps = EmployeeService.scoped().filter(e => EmployeeService.isActive(e));
    const st = { empId: q.emp || '', templateId: '', to: null, newSal: false };
    const draw = () => {
      const e = st.empId && EmployeeService.get(st.empId); const tpl = st.templateId && DB.find('transferTemplates', st.templateId);
      if (e && !st.to) st.to = TransferService.snapshot(e);
      const to = st.to || {}; const cos = Org.companies().filter(c => Perm.isGroup() || c.id === (e && e.companyId));
      const editable = f => !tpl || tpl.editable.includes(f); const req = f => tpl ? tpl.required.includes(f) : false;
      const open = e && TransferService.openFor(e.id);
      const ch = e ? TransferService.changes(TransferService.snapshot(e), to) : [];
      const types = e ? TransferService.detectTypes(TransferService.snapshot(e), to) : [];
      const cur = e && SalaryService.current(e.id);
      el.innerHTML = UI.page({ title: 'New Transfer Request', sub: 'Current assignment stays active until the effective date', crumbs: [['Transfers', '#/transfers'], ['New']] }) +
        `<div class="grid g3"><div class="span2"><div class="card"><div class="card-b" id="tf">
          ${UI.form([{ name: 'empId', label: 'Employee', type: 'select', options: emps.map(x => ({ value: x.id, label: `${x.name} (${x.id}) – ${Org.cname(x.companyId)}` })), required: true, col: 8 }, { name: 'templateId', label: 'Transfer Template', type: 'select', options: DB.all('transferTemplates').filter(t => t.status === 'Active').map(t => ({ value: t.id, label: t.name })), placeholder: 'Custom (all fields)', col: 4 }], st)}
          ${open ? UI.alert('danger', `${U.esc(e.name)} already has an open transfer <a href="#/transfers/${open.id}">${open.id}</a> (${open.status}).`) : ''}
          ${e ? `<div class="section-title mt16">${UI.ic('user')} Current assignment <span class="xs muted">(retrieved automatically)</span></div>${UI.kv([['Employee ID', e.id], ['Company', Org.cname(e.companyId)], ['Department', Org.dname(e.deptId)], ['Designation', Org.dgname(e.desigId)], ['Location', Org.lname(e.locationId)], ['Reporting Manager', EmployeeService.name(e.managerId)], ['Shift', Org.sname(e.shiftId)]])}
          <div class="section-title mt16">${UI.ic('arrow-right-left')} Proposed assignment ${tpl ? `<span class="xs muted">(template “${U.esc(tpl.name)}” – locked fields cannot be changed)</span>` : ''}</div>
          ${UI.form([
            { name: 'companyId', label: 'New Company', type: 'select', options: cos.map(c => ({ value: c.id, label: c.displayName })), required: true, disabled: !editable('companyId') || !Perm.isGroup(), help: Perm.isGroup() ? '' : 'Company transfers are initiated by Group HR', col: 4 },
            { name: 'deptId', label: 'New Department', type: 'select', options: Org.depts(to.companyId).map(d => ({ value: d.id, label: d.name })), required: true, disabled: !editable('deptId'), col: 4 },
            { name: 'desigId', label: 'New Designation', type: 'select', options: Org.desigsForDept(to.deptId).map(d => ({ value: d.id, label: `${d.name} (${d.grade})` })), required: true, disabled: !editable('desigId'), col: 4 },
            { name: 'locationId', label: 'New Location', type: 'select', options: Org.locs(to.companyId).map(l => ({ value: l.id, label: l.name })), required: true, disabled: !editable('locationId'), col: 4 },
            { name: 'managerId', label: 'New Reporting Manager', type: 'select', options: EmployeeService.managersFor(to.companyId).filter(m => m.id !== e.id).map(m => ({ value: m.id, label: `${m.name} – ${Org.dgname(m.desigId)}` })), required: req('managerId'), disabled: !editable('managerId'), col: 4 },
            { name: 'deptHead', label: 'New Department Head', readonly: true, col: 4 },
            { name: 'shiftId', label: 'New Shift', type: 'select', options: Org.shifts().map(s => ({ value: s.id, label: s.name })), required: true, disabled: !editable('shiftId'), col: 4 },
            { name: 'effectiveDate', label: 'Effective Date', type: 'date', required: true, col: 4, min: U.addDays(U.today(), -30) },
            { name: 'requestDate', label: 'Request Date', readonly: true, col: 4 }
          ], Object.assign({}, to, { deptHead: EmployeeService.name(Org.deptHeadId(to.deptId)), requestDate: U.fd(U.today()), effectiveDate: st.effectiveDate || '' }))}
          ${Perm.canSeeSalary() ? `<label class="chk mt16"><input type="checkbox" id="newSal" ${st.newSal || req('newSalary') ? 'checked' : ''} ${!editable('newSalary') && tpl ? 'disabled' : ''}> Include new salary structure (optional${req('newSalary') ? ' – required by template' : ''})</label>
          <div class="form-grid mt8 ${st.newSal || req('newSalary') ? '' : 'hidden'}" id="salBox">${UI.field({ name: 'structureId', label: 'Structure', type: 'select', options: SalaryService.structures().map(s => ({ value: s.id, label: s.name })), col: 6 }, st.structureId || (cur && cur.structureId))}${UI.field({ name: 'gross', label: 'New Monthly Gross (₹)' + (cur ? ' – current ' + U.money(cur.gross) : ''), type: 'number', min: 1000, step: 500, col: 6 }, st.gross || '')}</div>` : ''}
          <div class="section-title mt16">${UI.ic('file-text')} Transfer information</div>
          ${UI.form([{ name: 'types', label: 'Transfer Type(s)', readonly: true, col: 12, help: 'Auto-detected from changes' + (tpl ? ' + template' : '') }, { name: 'reason', label: 'Transfer Reason', required: true, col: 12, placeholder: 'e.g. Project requirement at Hyderabad delivery centre' }, { name: 'comments', label: 'Additional Comments', type: 'textarea', col: 12 }, { name: 'docs', label: 'Supporting Documents', type: 'html', col: 12, html: `<div class="flex flex-wrap">${(st.docs || []).map(d => `<span class="chip">${UI.ic('paperclip')} ${U.esc(d.name)}</span>`).join('')}<button class="btn btn-sm" type="button" id="addDoc">${UI.ic('upload')} Attach</button></div>` }, { name: 'initiatedBy', label: 'Initiated By', readonly: true, col: 6 }],
            { types: [...new Set((tpl ? tpl.types : []).concat(types))].join(', ') || '—', reason: st.reason || '', comments: st.comments || '', initiatedBy: App.user.name + ' (' + Perm.role().label + ')' })}` : UI.empty('Select an employee to load the current assignment', 'user-search')}
        </div>${e ? `<div class="modal-f"><a class="btn" href="#/transfers">Cancel</a><button class="btn btn-primary" id="tfSubmit" ${open ? 'disabled' : ''}>${UI.ic('send')} Submit for review</button></div>` : ''}</div></div>
        <div>${UI.card('Change preview', e ? (ch.length ? `<table class="tbl compact">${ch.map(k => `<tr><td class="small muted">${TransferService.FIELDS[k]}</td><td><span class="diff-old">${U.esc(TransferService.fmt(k, TransferService.snapshot(e)[k]))}</span><br><span class="diff-new">${U.esc(TransferService.fmt(k, to[k]))}</span></td></tr>`).join('')}</table>` : '<div class="muted small">No changes yet</div>') + `<div class="mt12">${types.map(t => UI.badge(t, 'b-blue')).join(' ')}</div>` + (ch.includes('companyId') ? UI.alert('warn', 'Company transfer: requires Group HR approval. Employee ID stays the same; a new email domain request will be raised.') : '') : '<div class="muted small">—</div>')}
        <div class="mt16">${UI.card('How it works', `<ol class="small" style="padding-left:18px;line-height:1.7;margin:0"><li>Request is created with status <b>Pending Review</b>.</li><li>Approver approves or rejects with comments.</li><li>If the effective date is in the future it becomes <b>Scheduled</b> – the current assignment stays active.</li><li>On the effective date the old assignment is closed, the new one activated, the employee master updated and an audit entry recorded.</li></ol>`)}</div></div></div>`;
      UI.icons();
      const f = el.querySelector('#tf');
      const sync = () => { const v = UI.readForm(f); ['companyId', 'deptId', 'desigId', 'locationId', 'managerId', 'shiftId'].forEach(k => { if (v[k] !== undefined) to[k] = v[k] || null; }); st.effectiveDate = v.effectiveDate; st.reason = v.reason; st.comments = v.comments; st.structureId = v.structureId; st.gross = v.gross; };
      f.querySelector('[name=empId]').onchange = ev => { st.empId = ev.target.value; st.to = null; draw(); };
      f.querySelector('[name=templateId]').onchange = ev => { if (e) sync(); st.templateId = ev.target.value; draw(); };
      if (!e) return;
      f.querySelector('[name=companyId]').onchange = () => { sync(); to.deptId = Org.depts(to.companyId)[0] && Org.depts(to.companyId).find(d => d.code === Org.dept(e.deptId).code) ? to.companyId + '-' + Org.dept(e.deptId).code : ''; to.locationId = ''; to.managerId = ''; to.desigId = to.deptId ? to.desigId : ''; draw(); };
      f.querySelector('[name=deptId]').onchange = () => { sync(); to.desigId = (Org.desigsForDept(to.deptId).find(d => d.id === e.desigId) || {}).id || ''; to.managerId = Org.deptHeadId(to.deptId) !== e.id ? Org.deptHeadId(to.deptId) : to.managerId; draw(); };
      ['desigId', 'locationId', 'managerId', 'shiftId'].forEach(n => f.querySelector(`[name=${n}]`).onchange = () => { sync(); draw(); });
      const ns = f.querySelector('#newSal'); if (ns) ns.onchange = () => { st.newSal = ns.checked; f.querySelector('#salBox').classList.toggle('hidden', !ns.checked); };
      f.querySelector('#addDoc').onclick = async () => { sync(); const d = await UI.pickFile(); if (d) { st.docs = (st.docs || []).concat([d]); draw(); } };
      el.querySelector('#tfSubmit').onclick = () => {
        sync();
        const extra = v => { const r = {}; if (tpl) tpl.required.forEach(k => { if (k !== 'newSalary' && !v[k] && f.querySelector(`[name=${k}]`)) r[k] = 'Required by template'; }); if (ns && ns.checked && !(+v.gross > 0)) r.gross = 'Enter the new gross'; return r; };
        if (!UI.validate(f, extra)) return;
        try {
          const t = TransferService.create({ empId: e.id, to: Object.assign({}, to), templateId: st.templateId, types: [...new Set((tpl ? tpl.types : []).concat(types))], effectiveDate: st.effectiveDate, reason: st.reason, comments: st.comments, docs: st.docs || [], newSalary: ns && ns.checked ? { structureId: st.structureId, gross: +st.gross } : null });
          UI.toast('Transfer ' + t.id + ' submitted for review'); Router.go('#/transfers/' + t.id);
        } catch (err) { UI.toast(err.message, 'error'); }
      };
    };
    draw();
  },

  /* ---------- Detail ---------- */
  detail(el, id) {
    const t = TransferService.get(id); if (!t) return UI.denied(el, 'Transfer not found');
    if (!Perm.canCompany(t.companyId) && !Perm.canCompany(t.toCompanyId)) return UI.denied(el, 'This transfer belongs to another company.');
    const flow = TransferService.FLOW; const rej = ['Rejected', 'Cancelled'].includes(t.status);
    const idx = rej ? 2 : flow.indexOf(t.status === 'Completed' ? 'Completed' : t.status);
    const can = TransferService.canApprove(t); const T = U.today();
    const act = [];
    if (t.status === 'Pending Review' && can) act.push(`<button class="btn btn-success" data-a="approve">${UI.ic('check')} Approve</button><button class="btn btn-danger" data-a="reject">${UI.ic('x')} Reject</button>`);
    if (t.status === 'Pending Review' && !can) act.push(UI.badge(t.companyId !== t.toCompanyId ? 'Awaiting Group HR approval' : 'Awaiting approver', 'b-amber'));
    if (['Pending Review', 'Scheduled'].includes(t.status) && Perm.can('trf.create')) act.push(`<button class="btn" data-a="cancel">Cancel request</button>`);
    if (['Approved', 'Scheduled', 'Completed'].includes(t.status)) act.push(`<button class="btn" data-a="letter">${UI.ic('file-text')} Generate letter</button>`);
    const e = EmployeeService.get(t.empId);
    const asg = EmployeeService.assignments(t.empId).slice().reverse();
    el.innerHTML = UI.page({ title: 'Transfer ' + t.id, sub: `${U.esc(t.empName)} (${t.empId}) · ${t.types.map(x => UI.badge(x, 'b-blue')).join(' ')}`, crumbs: [['Transfers', '#/transfers'], [t.id]], actions: act.join('') }) +
      `<div class="card mb16"><div class="card-b">${UI.stepper(rej ? ['Transfer Initiated', 'Pending Review', t.status] : flow, idx, { rejected: rej, allDone: t.status === 'Completed' })}</div></div>` +
      (t.status === 'Scheduled' ? UI.alert('info', `Approved and <b>scheduled</b>. The current assignment remains active until <b>${U.fd(U.addDays(t.effectiveDate, -1))}</b>; the new assignment activates on <b>${U.fd(t.effectiveDate)}</b> (system date is ${U.fd(T)}). Use the system date control in the top bar to move time forward.`) : '') +
      (t.status === 'Completed' ? UI.alert('success', `Effective ${U.fd(t.effectiveDate)} – old assignment closed and preserved in history; employee master updated.`) : '') +
      `<div class="grid g3"><div class="span2">${UI.card('Assignment change', `<table class="tbl"><tr><th>Attribute</th><th>Current (from)</th><th>Proposed (to)</th></tr>${Object.keys(TransferService.FIELDS).map(k => { const c = (t.from[k] || null) !== (t.to[k] || null); return `<tr><td class="muted">${TransferService.FIELDS[k]}</td><td class="${c ? 'diff-old' : ''}">${U.esc(TransferService.fmt(k, t.from[k]))}</td><td class="${c ? 'diff-new' : ''}">${U.esc(TransferService.fmt(k, t.to[k]))}</td></tr>`; }).join('')}
        <tr><td class="muted">Department Head</td><td>${U.esc(EmployeeService.name(Org.deptHeadId(t.from.deptId)))}</td><td>${U.esc(EmployeeService.name(Org.deptHeadId(t.to.deptId)))}</td></tr>
        ${t.newSalary && Perm.canSeeSalary() ? `<tr><td class="muted">Monthly Gross</td><td>${U.money((SalaryService.effectiveOn(t.empId, U.addDays(t.effectiveDate, -1)) || {}).gross)}</td><td class="diff-new">${U.money(t.newSalary.gross)}</td></tr>` : ''}</table>`) }
        <div class="mt16">${UI.card('Transfer information', UI.kv([['Request ID', t.id], ['Request Date', U.fd(t.requestDate)], ['Effective Date', '<b>' + U.fd(t.effectiveDate) + '</b>'], ['Approval Date', U.fd(t.approvedOn)], ['Initiated By', U.esc(t.initiatedBy)], ['Approved By', U.esc(t.approvedBy || '—')], ['Template', t.templateId ? U.esc((DB.find('transferTemplates', t.templateId) || {}).name) : 'Custom'], ['Reason', U.esc(t.reason)], ['Comments', U.esc(t.comments)], ['Documents', (t.docs || []).map(d => U.esc(d.name)).join(', ') || '—']]))}</div>
        <div class="mt16">${UI.card('Employee assignment history', '<div id="aT"></div>', UI.hrms(), { p0: true })}</div></div>
        <div>${UI.card('Workflow history', UI.timeline(t.history.slice().reverse()))}<div class="mt16">${UI.card('Letters', (t.letters || []).length ? `<table class="tbl compact">${t.letters.map(l => `<tr><td>${l.refNo}<div class="xs muted">${U.fdt(l.at)} · ${U.esc(l.by)}</div></td><td class="right"><button class="btn btn-xs" data-lv="${l.id}">View</button></td></tr>`).join('')}</table>` : '<div class="small muted">No letters generated</div>')}</div></div></div>`;
    new DataTable(el.querySelector('#aT'), { rows: asg, search: false, columns: [{ key: 'from', label: 'From', render: a => U.fd(a.from) }, { key: 'to', label: 'To', render: a => a.to ? U.fd(a.to) : '<b>Current</b>' }, { key: 'x', label: 'Assignment', value: a => this.asgText(a) }, { key: 'm', label: 'Manager', value: a => EmployeeService.name(a.managerId) }, { key: 'ref', label: 'Ref', render: a => a.ref ? `<span class="mono xs">${a.ref}</span>` : '—' }, { key: 'status', label: 'Status', render: a => UI.badge(a.status) }] });
    el.onclick = async ev => {
      const a = ev.target.closest('[data-a],[data-lv]'); if (!a) return;
      if (a.dataset.lv) return this.showLetter(t, t.letters.find(l => l.id === a.dataset.lv));
      const k = a.dataset.a;
      if (k === 'approve') { const r = await UI.prompt({ title: 'Approve transfer', label: 'Approval comments', required: false, ok: 'Approve' }); if (r == null) return; TransferService.approve(t, r); UI.toast(t.status === 'Scheduled' ? 'Approved – scheduled for ' + U.fd(t.effectiveDate) : 'Approved and applied'); }
      if (k === 'reject') { const r = await UI.prompt({ title: 'Reject transfer', label: 'Reason for rejection', danger: true, ok: 'Reject' }); if (r == null) return; TransferService.reject(t, r); UI.toast('Transfer rejected', 'warning'); }
      if (k === 'cancel') { const r = await UI.prompt({ title: 'Cancel transfer', label: 'Reason', danger: true, ok: 'Cancel request' }); if (r == null) return; TransferService.cancel(t, r); }
      if (k === 'letter') { const l = TransferService.generateLetter(t); UI.toast('Letter ' + l.refNo + ' generated'); this.showLetter(t, l); }
      this.detail(el, id); UI.icons();
    };
  },
  showLetter(t, l) {
    UI.modal({ title: 'Transfer letter – ' + l.refNo, size: 'lg', body: l.html, buttons: [{ label: 'Close' }, { label: 'Download PDF / Print', cls: 'btn-primary', icon: 'printer', action: () => { U.printHTML('Transfer Letter ' + l.refNo, l.html); return false; } }] });
  },

  /* ---------- Bulk transfer ---------- */
  bulk(box) {
    if (!Perm.can('trf.create')) { box.innerHTML = UI.alert('warn', 'Your role cannot initiate transfers.'); return; }
    const header = ['Employee ID', 'New Company Code', 'New Department Code', 'New Designation Code', 'New Location Code', 'New Manager ID', 'New Shift Code', 'Effective Date (YYYY-MM-DD)', 'Reason'];
    const sample = () => { const es = EmployeeService.scoped().filter(e => EmployeeService.isActive(e) && !TransferService.openFor(e.id)).slice(2, 6); const d = U.addDays(U.today(), 15);
      return [header, ...es.map((e, i) => [e.id, e.companyId, Org.dept(e.deptId).code, e.desigId, i === 1 ? 'XXX-BAD' : e.locationId, e.managerId || '', i === 2 ? 'EVE' : e.shiftId, i === 3 ? '2026-02-30' : d, 'Bulk reorganisation ' + (i + 1)]), ['ZZZ9999', 'ORF', 'ENG', 'ENG-SE', 'ORF-VJA', '', 'GEN', d, 'Unknown employee']]; };
    let parsed = null;
    const draw = () => {
      box.innerHTML = `<div class="grid g3"><div>${UI.card('1. Download template', `<p class="small muted" style="margin-top:0">CSV template (opens in Excel). One row per employee; leave a column blank to keep the current value.</p><table class="tbl compact">${header.map(h => `<tr><td class="small">${h}</td></tr>`).join('')}</table>`, `<button class="btn btn-sm" data-dl>${UI.ic('download')} Template</button>`)}</div>
        <div class="span2">${UI.card('2. Upload & validate', `<div class="dropzone" data-up>${UI.ic('upload-cloud')}<div><b>Click to upload</b> a completed .csv file</div><div class="small">or <button class="link-btn" data-smp>use a generated sample file</button> (includes some invalid rows)</div></div>
          ${parsed ? `<div class="flex mt16 mb8"><b>${U.esc(parsed.name)}</b>${UI.badge(parsed.rows.filter(r => !r.errors.length).length + ' valid', 'b-green')}${UI.badge(parsed.rows.filter(r => r.errors.length).length + ' with errors', 'b-red')}<div class="grow"></div><button class="btn btn-primary btn-sm" data-sub ${parsed.rows.some(r => !r.errors.length) ? '' : 'disabled'}>${UI.ic('send')} Submit valid transfers</button></div>
          <div class="dt-wrap"><table class="tbl compact"><tr><th>#</th><th>Employee</th><th>Changes (preview)</th><th>Effective</th><th>Validation</th></tr>${parsed.rows.map((r, i) => `<tr class="${r.errors.length ? '' : ''}"><td>${i + 1}</td><td>${r.emp ? UI.emp(r.emp) : U.esc(r.raw[0])}</td><td class="small">${r.changes ? r.changes.map(c => `${c[0]}: <span class="diff-old">${U.esc(c[1])}</span> → <span class="diff-new">${U.esc(c[2])}</span>`).join('<br>') || '<span class="muted">No change</span>' : '—'}</td><td>${U.esc(r.raw[7])}</td><td>${r.errors.length ? r.errors.map(x => `<div class="xs" style="color:var(--danger)">✗ ${U.esc(x)}</div>`).join('') : UI.badge('Valid', 'b-green')}</td></tr>`).join('')}</table></div>` : ''}`)}</div></div>`;
      UI.icons();
    };
    const validate = (name, rows) => {
      const body = rows.slice(1);
      parsed = { name, rows: body.map(raw => {
        const errors = []; const e = EmployeeService.get(raw[0]);
        if (!e) return { raw, errors: ['Employee ID not found'] };
        if (!Perm.canCompany(e.companyId)) return { raw, errors: ['Employee belongs to a company outside your access'] };
        const v = (i, cur) => raw[i] ? raw[i] : cur;
        const to = { companyId: v(1, e.companyId), deptId: raw[2] ? v(1, e.companyId) + '-' + raw[2] : e.deptId, desigId: v(3, e.desigId), locationId: v(4, e.locationId), managerId: v(5, e.managerId) || null, shiftId: v(6, e.shiftId) };
        if (to.companyId !== e.companyId && !Perm.isGroup()) errors.push('Company transfer requires Group HR');
        if (!Org.company(to.companyId)) errors.push('Invalid company code');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(raw[7] || '') || isNaN(U.parse(raw[7])) || U.iso(U.parse(raw[7])) !== raw[7]) errors.push('Invalid effective date');
        if (!Org.shift(to.shiftId)) errors.push('Invalid shift code');
        if (to.managerId && !EmployeeService.get(to.managerId)) errors.push('Manager ID not found');
        if (!raw[8]) errors.push('Reason is required');
        const d = { empId: e.id, to, effectiveDate: raw[7], reason: raw[8] };
        if (!errors.length) errors.push(...TransferService.validate(d));
        const from = TransferService.snapshot(e);
        const changes = TransferService.changes(from, to).map(k => [TransferService.FIELDS[k], TransferService.fmt(k, from[k]), Org.company(to.companyId) ? TransferService.fmt(k, to[k]) : to[k]]);
        return { raw, emp: e, d, errors: [...new Set(errors)], changes };
      }) };
      draw();
    };
    draw();
    box.onclick = async ev => {
      if (ev.target.closest('[data-dl]')) { U.downloadCSV('bulk_transfer_template.csv', header, sample().slice(1, 2)); UI.toast('Template downloaded'); }
      if (ev.target.closest('[data-smp]')) { ev.stopPropagation(); validate('sample_bulk_transfer.csv', sample()); UI.toast('Sample file validated'); return; }
      if (ev.target.closest('[data-up]')) { const i = document.createElement('input'); i.type = 'file'; i.accept = '.csv'; i.onchange = () => { const f = i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const rows = U.parseCSV(r.result); if (rows.length < 2) return UI.toast('File has no data rows', 'error'); validate(f.name, rows); }; r.readAsText(f); }; i.click(); }
      if (ev.target.closest('[data-sub]')) {
        const ok = parsed.rows.filter(r => !r.errors.length);
        if (!await UI.confirm(`Create <b>${ok.length}</b> transfer request(s)? ${parsed.rows.length - ok.length} invalid row(s) will be skipped.`)) return;
        const ids = []; ok.forEach(r => { try { ids.push(TransferService.create(Object.assign({ bulk: true }, r.d)).id); } catch (err) { UI.toast(r.emp.id + ': ' + err.message, 'error'); } });
        UI.toast(ids.length + ' transfer request(s) created'); Router.go('#/transfers?status=open');
      }
    };
  },
  templates(box) {
    const manage = Perm.isGroup(); const fl = TransferService.FIELDS; const all = Object.assign({}, fl, { newSalary: 'New Salary' });
    box.innerHTML = UI.card('Reusable transfer form templates', '<div id="ttT"></div>', manage ? `<button class="btn btn-primary btn-sm" data-new>${UI.ic('plus')} New template</button>` : '', { p0: true });
    new DataTable(box.querySelector('#ttT'), { rows: DB.all('transferTemplates'), search: false, columns: [{ key: 'name', label: 'Template', render: t => `<b>${U.esc(t.name)}</b>` }, { key: 'types', label: 'Transfer Types', value: t => t.types.join(', ') }, { key: 'editable', label: 'Editable Fields', value: t => t.editable.map(k => all[k]).join(', ') }, { key: 'required', label: 'Required Fields', value: t => t.required.map(k => all[k] || (k === 'effectiveDate' ? 'Effective Date' : k === 'reason' ? 'Reason' : k)).join(', ') }, { key: 'status', label: 'Status', render: t => UI.badge(t.status) }, manage ? { label: '', render: t => `<button class="btn btn-xs" data-ed="${t.id}">Configure</button>` } : null].filter(Boolean) });
    const edit = t => {
      const keys = Object.keys(all);
      UI.modal({ title: t ? 'Configure template' : 'New template', size: 'lg', body: UI.form([{ name: 'name', label: 'Template name', required: true, col: 8 }, { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], col: 4, required: true }], t || { status: 'Active' }) +
        `<div class="section-title mt16">Transfer types</div><div class="flex flex-wrap">${TransferService.TYPES.map(x => `<label class="chk"><input type="checkbox" data-ty="${x}" ${t && t.types.includes(x) ? 'checked' : ''}> ${x}</label>`).join('')}</div>
        <table class="tbl compact mt16"><tr><th>Field</th><th>Editable</th><th>Required</th></tr>${keys.map(k => `<tr><td>${all[k]}</td><td><input type="checkbox" data-edf="${k}" ${t && t.editable.includes(k) ? 'checked' : ''}></td><td><input type="checkbox" data-rq="${k}" ${t && t.required.includes(k) ? 'checked' : ''}></td></tr>`).join('')}</table><div class="small muted mt8">Effective date and reason are always required.</div>`,
        buttons: [{ label: 'Cancel' }, { label: 'Save', cls: 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; const v = UI.readForm(m.body); const q = s => [...m.body.querySelectorAll(s)].filter(x => x.checked);
          const rec = Object.assign(t || { id: U.uid('TT') }, { name: v.name, status: v.status, types: q('[data-ty]').map(x => x.dataset.ty), editable: q('[data-edf]').map(x => x.dataset.edf), required: q('[data-rq]').map(x => x.dataset.rq).concat(['effectiveDate', 'reason']) });
          if (!rec.types.length) { UI.toast('Select at least one transfer type', 'error'); return false; }
          if (!t) DB.insert('transferTemplates', rec); else DB.save('transferTemplates'); UI.toast('Template saved'); this.templates(box); UI.icons(); } }] });
    };
    box.onclick = ev => { if (ev.target.closest('[data-new]')) edit(null); const e = ev.target.closest('[data-ed]'); if (e) edit(DB.find('transferTemplates', e.dataset.ed)); };
  },
  letters(box) {
    const rows = TransferService.list().flatMap(t => (t.letters || []).map(l => Object.assign({ t }, l)));
    const eligible = TransferService.list().filter(t => ['Approved', 'Scheduled', 'Completed'].includes(t.status));
    box.innerHTML = `<div class="grid g3"><div class="span2">${UI.card('Letter history', '<div id="lT"></div>', '', { p0: true })}</div><div>${UI.card('Generate a letter', `<select class="inp" id="lSel">${UI.opts(eligible.map(t => ({ value: t.id, label: `${t.id} – ${t.empName}` })), '', 'Select approved transfer…')}</select><button class="btn btn-primary mt12" id="lGen">${UI.ic('file-plus')} Preview & generate</button>
      <div class="small muted mt12">Template and placeholders are configured in Settings › Transfer Template Configuration. Supported: ${Object.keys(TransferService.placeholders(eligible[0] || TransferService.list()[0] || { from: {}, to: {}, letters: [] })).map(k => `<code>{{${k}}}</code>`).join(' ')}</div>`)}</div></div>`;
    new DataTable(box.querySelector('#lT'), { rows, search: true, emptyText: 'No letters generated yet', columns: [{ key: 'refNo', label: 'Reference' }, { key: 'e', label: 'Employee', value: r => r.t.empName }, { key: 'tr', label: 'Transfer', render: r => `<a href="#/transfers/${r.t.id}">${r.t.id}</a>`, value: r => r.t.id }, { key: 'at', label: 'Generated', render: r => U.fdt(r.at) }, { key: 'by', label: 'By' }, { label: '', render: r => `<button class="btn btn-xs" data-lv="${r.t.id}|${r.id}">View / Print</button>` }] });
    box.onclick = ev => {
      const v = ev.target.closest('[data-lv]'); if (v) { const [tid, lid] = v.dataset.lv.split('|'); const t = TransferService.get(tid); this.showLetter(t, t.letters.find(l => l.id === lid)); }
      if (ev.target.closest('#lGen')) { const id = box.querySelector('#lSel').value; if (!id) return UI.toast('Select a transfer', 'error'); const t = TransferService.get(id); UI.modal({ title: 'Letter preview', size: 'lg', body: TransferService.letterHTML(t), buttons: [{ label: 'Close' }, { label: 'Generate & save', cls: 'btn-primary', action: () => { const l = TransferService.generateLetter(t); UI.toast('Letter ' + l.refNo + ' saved to history'); this.letters(box); UI.icons(); } }] }); }
    };
  }
};
