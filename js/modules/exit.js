Modules.exit = {
  render(el, ctx) {
    if (ctx.view === 'detail') return this.detail(el, ctx.params.id);
    if (ctx.view === 'settlement') return this.settlement(el, ctx.params.id);
    const tab = ctx.query.tab || 'resignations';
    el.innerHTML = UI.page({ title: 'Exit Management', sub: 'Resignation → reviews → notice → clearance → full & final settlement → separation', crumbs: [['Exit Management']], actions: Perm.can('exit.manage') ? `<button class="btn btn-primary" data-new>${UI.ic('plus')} Record Resignation</button>` : '' }) +
      UI.tabs([{ id: 'resignations', label: 'Resignations', icon: 'log-out' }, { id: 'clearance', label: 'Pending Clearance', icon: 'clipboard-check' }, { id: 'settlements', label: 'Final Settlement', icon: 'calculator' }], tab) + '<div id="xB"></div>';
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => Router.go('#/exit?tab=' + b.dataset.tab));
    const nb = el.querySelector('[data-new]'); if (nb) nb.onclick = () => this.newResignation();
    const box = el.querySelector('#xB'); const rows = ExitService.list(); const multi = Perm.scopeIds().length > 1;
    if (tab === 'resignations') {
      const c = U.groupCount(rows, x => x.stage);
      box.innerHTML = `<div class="grid g-stats mb16">${[['Manager Review', 'user-check'], ['HR Review', 'shield-check'], ['Notice Period', 'hourglass'], ['Clearance', 'clipboard-check'], ['Final Settlement', 'calculator'], ['Exit Approval', 'stamp'], ['Separated', 'log-out']].map(([s, i]) => UI.stat({ label: s, value: c[s] || 0, icon: i, tone: s === 'Separated' ? 'gray' : 'amber' })).join('')}</div>` + UI.card('Resignation register', '<div id="rT"></div>', '', { p0: true });
      new DataTable(box.querySelector('#rT'), { rows, exportName: 'resignation_register', rowClick: x => Router.go('#/exit/' + x.id), filters: [multi ? { key: 'co', label: 'Companies', value: x => Org.cname(x.companyId) } : null, { key: 'stage', label: 'Stages' }].filter(Boolean),
        columns: [{ key: 'id', label: 'Case', render: x => `<a href="#/exit/${x.id}">${x.id}</a>` }, { key: 'empName', label: 'Employee', render: x => UI.empById(x.empId) }, multi ? { key: 'co', label: 'Company', value: x => Org.cname(x.companyId) } : null, { key: 'resignationDate', label: 'Resigned', render: x => U.fd(x.resignationDate) }, { key: 'reason', label: 'Reason' }, { key: 'noticeDays', label: 'Notice' }, { key: 'proposedLWD', label: 'Proposed LWD', render: x => U.fd(x.proposedLWD) }, { key: 'approvedLWD', label: 'Approved LWD', render: x => U.fd(x.approvedLWD) }, { key: 'stage', label: 'Stage', render: x => UI.badge(x.stage) }].filter(Boolean) });
    }
    if (tab === 'clearance') {
      const items = rows.filter(x => x.stage === 'Clearance').flatMap(x => x.clearance.map((c, i) => Object.assign({ x, i }, c)));
      box.innerHTML = UI.card('Department clearances', '<div id="cT"></div>', '', { p0: true });
      new DataTable(box.querySelector('#cT'), { rows: items, exportName: 'pending_clearance', initial: { status: '' }, filters: [{ key: 'dept', label: 'Departments' }, { key: 'status', label: 'Statuses' }],
        columns: [{ key: 'c', label: 'Case', render: r => `<a href="#/exit/${r.x.id}">${r.x.id}</a>`, value: r => r.x.id }, { key: 'e', label: 'Employee', value: r => r.x.empName }, { key: 'lwd', label: 'LWD', render: r => U.fd(r.x.approvedLWD) }, { key: 'dept', label: 'Clearance' }, { key: 'status', label: 'Status', render: r => UI.badge(r.status) }, { key: 'remarks', label: 'Remarks' }, { key: 'updatedAt', label: 'Updated', render: r => U.fdt(r.updatedAt) }] });
    }
    if (tab === 'settlements') {
      const ss = SettlementService.list();
      box.innerHTML = UI.alert('info', 'Settlement values are <b>illustrative</b>. Encashable leave types, notice recovery and asset recovery rules are configurable in Settings › Payroll Configuration (F&F).', 'flask-conical') + UI.card('Final settlement register', '<div id="sT"></div>', '', { p0: true });
      new DataTable(box.querySelector('#sT'), { rows: ss, exportName: 'final_settlement_register', rowClick: s => Router.go('#/settlement/' + s.id),
        columns: [{ key: 'id', label: 'F&F ID', render: s => `<a href="#/settlement/${s.id}">${s.id}</a>` }, { key: 'empName', label: 'Employee', render: s => UI.empById(s.empId) }, { key: 'co', label: 'Company', value: s => Org.cname(s.companyId) }, { key: 'e', label: 'Earnings', cls: 'amt', render: s => U.money(SettlementService.totals(s).earnings), value: s => SettlementService.totals(s).earnings }, { key: 'd', label: 'Deductions', cls: 'amt', render: s => U.money(SettlementService.totals(s).deductions), value: s => SettlementService.totals(s).deductions }, { key: 'n', label: 'Net Settlement', cls: 'amt', render: s => `<b>${U.money(SettlementService.totals(s).net)}</b>`, value: s => SettlementService.totals(s).net }, { key: 'status', label: 'Status', render: s => UI.badge(s.status) }] });
    }
  },
  newResignation(empId) {
    const emps = EmployeeService.scoped().filter(e => EmployeeService.isActive(e) && e.status !== 'Notice Period' && !ExitService.openFor(e.id));
    const T = U.today(); let docs = [];
    const m = UI.modal({ title: 'Record resignation', size: 'lg', body: UI.form([{ name: 'empId', label: 'Employee', type: 'select', options: emps.map(e => ({ value: e.id, label: `${e.name} (${e.id}) – ${Org.cname(e.companyId)}` })), required: true, col: 12 },
      { name: 'resignationDate', label: 'Resignation Date', type: 'date', required: true, col: 4, max: T }, { name: 'noticeDays', label: 'Notice Period (days)', type: 'number', min: 0, max: 180, required: true, col: 4 }, { name: 'proposedLWD', label: 'Proposed Last Working Day', type: 'date', required: true, col: 4 },
      { name: 'reason', label: 'Resignation Reason', type: 'select', options: ['Better career opportunity', 'Higher studies', 'Relocation', 'Personal reasons', 'Health reasons', 'Compensation', 'Other'], required: true }, { name: 'comments', label: 'Comments', col: 6 },
      { name: 'd', label: 'Supporting Documents', type: 'html', col: 12, html: `<div class="flex"><button class="btn btn-sm" type="button" id="rdoc">${UI.ic('upload')} Attach resignation letter</button><span id="rdocs" class="small muted"></span></div>` }],
      { empId: empId || '', resignationDate: T, noticeDays: 30, proposedLWD: U.addDays(T, 30) }),
      buttons: [{ label: 'Cancel' }, { label: 'Submit resignation', cls: 'btn-primary', action: m => {
        if (!UI.validate(m.body, v => v.proposedLWD < v.resignationDate ? { proposedLWD: 'Must be on/after resignation date' } : {})) return false;
        const v = UI.readForm(m.body); const x = ExitService.create(Object.assign(v, { docs })); UI.toast('Resignation recorded – ' + x.id); Router.go('#/exit/' + x.id); } }] });
    const upd = () => { const v = UI.readForm(m.body); if (v.resignationDate && v.noticeDays !== '') m.body.querySelector('[name=proposedLWD]').value = U.addDays(v.resignationDate, +v.noticeDays); };
    m.body.querySelector('[name=noticeDays]').oninput = upd; m.body.querySelector('[name=resignationDate]').onchange = upd;
    m.body.querySelector('#rdoc').onclick = async () => { const f = await UI.pickFile(); if (f) { docs.push(Object.assign({ id: U.uid('D'), type: 'Resignation Letter', uploadedOn: T }, f)); m.body.querySelector('#rdocs').textContent = docs.map(d => d.name).join(', '); } };
  },
  detail(el, id) {
    const x = ExitService.get(id); if (!x) return UI.denied(el, 'Exit case not found');
    if (!Perm.canCompany(x.companyId)) return UI.denied(el, `This exit case belongs to ${Org.cname(x.companyId)}.`);
    const e = EmployeeService.get(x.empId); const st = ExitService.STAGES; const term = ['Withdrawn', 'Rejected'].includes(x.stage); const idx = term ? 1 : st.indexOf(x.stage);
    const mg = Perm.can('exit.manage'); const s = x.settlementId && SettlementService.get(x.settlementId); const T = U.today();
    const act = [];
    if (mg && x.stage === 'Resignation Submitted') act.push(`<button class="btn btn-primary" data-a="fwd">${UI.ic('send')} Forward to manager</button>`);
    if (mg && x.stage === 'Manager Review') act.push(`<button class="btn btn-primary" data-a="mgr">${UI.ic('check')} Record manager acceptance</button>`);
    if (mg && x.stage === 'HR Review') act.push(`<button class="btn btn-success" data-a="hr">${UI.ic('check')} HR approve & set LWD</button>`);
    if (mg && x.stage === 'Notice Period') act.push(`<button class="btn btn-primary" data-a="clr">${UI.ic('clipboard-check')} Initiate clearance</button>`);
    if (mg && x.stage === 'Clearance') act.push(`<button class="btn btn-primary" data-a="fnf" ${ExitService.allCleared(x) ? '' : 'disabled title="All clearances must be Cleared"'}>${UI.ic('calculator')} Proceed to final settlement</button>`);
    if (mg && x.stage === 'Final Settlement') act.push(`<a class="btn" href="#/settlement/${x.settlementId}">${UI.ic('calculator')} Open settlement</a><button class="btn btn-primary" data-a="exa" ${s && ['Approved', 'Settled'].includes(s.status) ? '' : 'disabled title="Settlement must be approved"'}>${UI.ic('send')} Send for exit approval</button>`);
    if (x.stage === 'Exit Approval' && !x.exitApproved && Perm.can('exit.approve')) act.push(`<button class="btn btn-success" data-a="approve">${UI.ic('stamp')} Approve exit & separate</button>`);
    if (x.stage === 'Exit Approval' && !Perm.can('exit.approve')) act.push(UI.badge('Awaiting Group HR exit approval', 'b-amber'));
    if (mg && ['Resignation Submitted', 'Manager Review', 'HR Review', 'Notice Period'].includes(x.stage)) act.push(`<button class="btn btn-danger" data-a="wd">Withdraw</button>`);
    const er = x.emailReqId && DB.find('emailRequests', x.emailReqId), br = x.bioReqId && DB.find('bioRequests', x.bioReqId);
    el.innerHTML = UI.page({ title: 'Exit ' + x.id, sub: `${U.esc(x.empName)} (${x.empId}) · ${U.esc(Org.dgname(e.desigId))}, ${U.esc(Org.cname(x.companyId))}`, crumbs: [['Exit Management', '#/exit'], [x.id]], actions: act.join('') }) +
      `<div class="card mb16"><div class="card-b">${UI.stepper(term ? ['Resignation Submitted', x.stage] : st, idx, { rejected: term, allDone: x.stage === 'Separated' })}</div></div>` +
      (x.exitApproved && x.stage === 'Exit Approval' ? UI.alert('info', `Exit approved – separation will be processed automatically on the LWD <b>${U.fd(x.approvedLWD)}</b> (system date ${U.fd(T)}).`) : '') +
      `<div class="grid g3"><div class="span2">${UI.card('Resignation', UI.kv([['Employee', `<a href="#/employees/${e.id}">${U.esc(e.name)}</a>`], ['Resignation Date', U.fd(x.resignationDate)], ['Reason', U.esc(x.reason)], ['Notice Period', x.noticeDays + ' days'], ['Proposed LWD', U.fd(x.proposedLWD)], ['Approved LWD', x.approvedLWD ? '<b>' + U.fd(x.approvedLWD) + '</b>' : '—'], ['Comments', U.esc(x.comments)], ['Documents', (x.docs || []).map(d => U.esc(d.name)).join(', ') || '—'], ['Employee Status', UI.badge(e.status)]]))}
        ${x.clearance.length ? `<div class="mt16">${UI.card('Department clearance', `<table class="tbl"><tr><th>Clearance</th><th>Status</th><th>Remarks</th><th>Updated</th><th></th></tr>${x.clearance.map((c, i) => `<tr><td><b>${c.dept}</b></td><td>${UI.badge(c.status)}</td><td>${U.esc(c.remarks)}</td><td class="small">${c.updatedAt ? U.fdt(c.updatedAt) + '<br><span class="muted">' + U.esc(c.by) + '</span>' : '—'}</td><td class="right">${mg && x.stage === 'Clearance' ? `<button class="btn btn-xs" data-cl="${i}">Update</button>` : ''}</td></tr>`).join('')}</table>`, mg && x.stage === 'Clearance' ? `<button class="btn btn-sm" data-a="clrall">Mark all cleared</button>` : '')}</div>` : ''}
        ${x.stage === 'Separated' ? `<div class="mt16">${UI.card('Access deactivation', `<table class="tbl"><tr><th>System</th><th>Request</th><th>Status</th><th>Completed</th><th></th></tr>
          <tr><td>${UI.ic('mail')} Email (${U.esc(e.companyEmail || '—')})</td><td class="mono">${er ? er.id : '—'}</td><td>${er ? UI.badge(er.status) + (er.error ? `<div class="xs" style="color:var(--danger)">${U.esc(er.error)}</div>` : '') : '—'}</td><td>${er ? U.fdt(er.completedAt) : '—'}</td><td>${er && ['Requested', 'Failed'].includes(er.status) ? `<button class="btn btn-xs" data-pe>${er.status === 'Failed' ? 'Retry' : 'Process'}</button>` : ''}</td></tr>
          <tr><td>${UI.ic('fingerprint')} Biometric (${U.esc(e.bioDeviceId || '—')})</td><td class="mono">${br ? br.id : '—'}</td><td>${br ? UI.badge(br.status) + (br.error ? `<div class="xs" style="color:var(--danger)">${U.esc(br.error)}</div>` : '') : '—'}</td><td>${br ? U.fdt(br.completedAt) : '—'}</td><td>${br && ['Requested', 'Failed'].includes(br.status) ? `<button class="btn btn-xs" data-pb>${br.status === 'Failed' ? 'Retry' : 'Process'}</button> <button class="btn btn-xs" data-mb>Manual</button>` : ''}</td></tr></table>`, UI.ext('Mail platform / Matrix'))}</div>` : ''}</div>
        <div>${s ? UI.card('Final settlement', UI.kv([['F&F', `<a href="#/settlement/${s.id}">${s.id}</a>`], ['Net amount', '<b>' + U.money(SettlementService.totals(s).net) + '</b>'], ['Status', UI.badge(s.status)]])) + '<div class="mt16"></div>' : ''}${UI.card('Workflow history', UI.timeline(x.history.slice().reverse()))}</div></div>`;
    const re = () => { this.detail(el, id); UI.icons(); };
    el.onclick = async ev => {
      try {
        const cl = ev.target.closest('[data-cl]');
        if (cl) { const i = +cl.dataset.cl; const c = x.clearance[i]; UI.modal({ title: c.dept, body: UI.form([{ name: 'status', label: 'Status', type: 'select', options: ['Pending', 'Cleared', 'Rejected / Issues Found'], required: true, col: 12 }, { name: 'remarks', label: 'Remarks', type: 'textarea', col: 12 }], c), buttons: [{ label: 'Cancel' }, { label: 'Update', cls: 'btn-primary', action: m => { const v = UI.readForm(m.body); if (v.status === 'Rejected / Issues Found' && !v.remarks) { UI.toast('Remarks required for issues', 'error'); return false; } ExitService.setClearance(x, i, v.status, v.remarks); UI.toast(c.dept + ' updated'); re(); } }] }); return; }
        if (ev.target.closest('[data-pe]')) { ev.target.disabled = true; const r = await EmailService.process(er.id); UI.toast('Email: ' + r.status, r.status === 'Failed' ? 'error' : 'success'); return re(); }
        if (ev.target.closest('[data-pb]')) { ev.target.disabled = true; const r = await BiometricService.process(br.id); UI.toast('Biometric: ' + r.status, r.status === 'Failed' ? 'error' : 'success'); return re(); }
        if (ev.target.closest('[data-mb]')) { const r = await UI.prompt({ title: 'Manual biometric deactivation', label: 'Remarks' }); if (r == null) return; BiometricService.manualComplete(br.id, r); return re(); }
        const a = ev.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
        if (k === 'fwd') ExitService.move(x, 'Manager Review', 'Forwarded to ' + EmployeeService.name(e.managerId));
        if (k === 'mgr') { const r = await UI.prompt({ title: 'Manager acceptance', label: 'Manager comments (recorded by HR)', required: false, ok: 'Record' }); if (r == null) return; ExitService.move(x, 'HR Review', 'Manager accepted' + (r ? ': ' + r : '')); }
        if (k === 'hr') { await new Promise(res => UI.modal({ title: 'HR approval', body: UI.alert('info', `Notice period ${x.noticeDays} days → proposed LWD ${U.fd(x.proposedLWD)}. A shorter LWD may lead to notice recovery in F&F.`) + UI.form([{ name: 'lwd', label: 'Approved Last Working Day', type: 'date', required: true, col: 12, min: x.resignationDate }, { name: 'rem', label: 'Remarks', col: 12 }], { lwd: x.proposedLWD }), buttons: [{ label: 'Cancel', action: () => res() }, { label: 'Approve', cls: 'btn-success', action: m => { if (!UI.validate(m.body)) return false; const v = UI.readForm(m.body); ExitService.hrApprove(x, v.lwd, v.rem); UI.toast('Approved – employee in notice period'); res(); } }] })); }
        if (k === 'clr') { if (x.approvedLWD > U.addDays(T, 15) && !await UI.confirm(`LWD is ${U.fd(x.approvedLWD)}. Start clearance early?`)) return; ExitService.startClearance(x); }
        if (k === 'clrall') { x.clearance.forEach((c, i) => { if (c.status !== 'Cleared') ExitService.setClearance(x, i, 'Cleared', 'Cleared (bulk update)'); }); }
        if (k === 'fnf') { ExitService.toSettlement(x); UI.toast('Final settlement prepared'); return Router.go('#/settlement/' + x.settlementId); }
        if (k === 'exa') ExitService.toExitApproval(x);
        if (k === 'approve') { const r = await UI.prompt({ title: 'Approve exit', label: 'Comments', required: false, ok: 'Approve' }); if (r == null) return; const res = ExitService.approveExit(x, r);
          if (res) { UI.toast('Employee separated – deactivating email & biometric…', 'info'); re(); if (res.er) await EmailService.process(res.er.id); await BiometricService.process(res.br.id); UI.toast('Access deactivation processed'); } else UI.toast('Exit approved – separation scheduled for LWD'); }
        if (k === 'wd') { const r = await UI.prompt({ title: 'Withdraw resignation', label: 'Reason', ok: 'Withdraw' }); if (r == null) return; ExitService.withdraw(x, r); }
        re();
      } catch (err) { UI.toast(err.message, 'error'); }
    };
  },
  settlement(el, id) {
    const s = SettlementService.get(id); if (!s) return UI.denied(el, 'Settlement not found');
    if (!Perm.canCompany(s.companyId)) return UI.denied(el, 'This settlement belongs to another company.');
    if (!Perm.canSeeSalary()) return UI.denied(el, 'Final settlement contains salary information restricted for your role.');
    const x = ExitService.get(s.exitId); const e = EmployeeService.get(s.empId); const t = SettlementService.totals(s);
    const flow = SettlementService.FLOW; const idx = flow.indexOf(s.status); const edit = s.status === 'Draft' && Perm.can('settle.prepare');
    const act = [];
    if (edit) act.push(`<button class="btn" data-a="calc">${UI.ic('refresh-cw')} Re-calculate</button><button class="btn btn-primary" data-a="save">${UI.ic('save')} Save</button><button class="btn btn-primary" data-a="hr">${UI.ic('send')} Submit for HR review</button>`);
    if (s.status === 'Pending HR Review' && Perm.can('settle.prepare')) act.push(`<button class="btn btn-success" data-a="hrok">HR reviewed</button><button class="btn" data-a="back">Return to draft</button>`);
    if (s.status === 'Pending Finance Review' && Perm.isGroup()) act.push(`<button class="btn btn-success" data-a="fin">Finance reviewed</button><button class="btn" data-a="back">Return to draft</button>`);
    if (s.status === 'Pending Approval' && Perm.isGroup()) act.push(`<button class="btn btn-success" data-a="appr">${UI.ic('check')} Approve settlement</button><button class="btn" data-a="back">Return to draft</button>`);
    if (['Pending Finance Review', 'Pending Approval'].includes(s.status) && !Perm.isGroup()) act.push(UI.badge('Awaiting ' + (s.status === 'Pending Approval' ? 'Group HR approval' : 'Finance review (Group)'), 'b-amber'));
    if (s.status === 'Approved' && Perm.isGroup()) act.push(`<button class="btn" data-a="paid">Mark settled (paid outside HRMS)</button>`);
    act.push(`<button class="btn" data-a="stmt">${UI.ic('printer')} Settlement statement</button>`);
    const row = (grp, k, lbl) => `<tr><td>${lbl}<div class="xs muted">${U.esc((s.notes || {})[k] || '')}</div></td><td class="amt" style="width:170px">${edit ? `<input class="inp" style="text-align:right;height:30px" type="number" min="0" data-g="${grp}" data-k="${k}" value="${s[grp][k] || 0}">` : U.money(s[grp][k])}</td></tr>`;
    el.innerHTML = UI.page({ title: 'Full & Final Settlement ' + s.id, sub: `${U.esc(s.empName)} (${s.empId}) · LWD ${U.fd(x.approvedLWD)} · ${U.esc(Org.cname(s.companyId))}`, crumbs: [['Exit Management', '#/exit'], [x.id, '#/exit/' + x.id], [s.id]], actions: act.join('') }) +
      `<div class="card mb16"><div class="card-b">${UI.stepper(flow, idx, { allDone: s.status === 'Settled' })}</div></div>` + UI.alert('info', 'Illustrative calculation. Only leave types configured as encashable are included; statutory/contractual rules are not hard-coded – HR can adjust every line before review.', 'flask-conical') +
      `<div class="grid g3"><div class="span2"><div class="grid g2">${UI.card('Earnings', `<table class="tbl">${Object.entries(SettlementService.EARN).map(([k, l]) => row('earnings', k, l)).join('')}<tfoot><tr><td>Total Earnings</td><td class="amt" id="te">${U.money(t.earnings)}</td></tr></tfoot></table>`)}
        ${UI.card('Deductions', `<table class="tbl">${Object.entries(SettlementService.DED).map(([k, l]) => row('deductions', k, l)).join('')}<tfoot><tr><td>Total Deductions</td><td class="amt" id="td">${U.money(t.deductions)}</td></tr></tfoot></table>`)}</div>
        <div class="card mt16"><div class="card-b flex between"><div><div class="muted small">Net Settlement Amount</div><div style="font-size:26px;font-weight:700" id="tn">${U.money(t.net)}</div></div><div class="small muted right">${t.net < 0 ? 'Recoverable from employee' : 'Payable to employee'}<br>Payment is made outside HRMS</div></div></div></div>
        <div>${UI.card('Supporting details', UI.kv([['Monthly gross', U.money((s.basis || {}).gross)], ['Basic', U.money((s.basis || {}).basic)], ['Resignation', U.fd(x.resignationDate)], ['Notice', x.noticeDays + ' days'], ['Approved LWD', U.fd(x.approvedLWD)], ['Leave balances (external)', LeaveService.balances(e.id).filter(b => b.paid).map(b => `${b.code}: ${b.available}`).join(', ')], ['Clearance', x.clearance.map(c => c.dept.split(' ')[0] + ' ' + (c.status === 'Cleared' ? '✓' : '✗')).join(' · ')]]))}
        <div class="mt16">${UI.card('Settlement history', UI.timeline(s.history.slice().reverse()))}</div></div></div>`;
    const recalc = () => { el.querySelectorAll('[data-g]').forEach(i => s[i.dataset.g][i.dataset.k] = +i.value || 0); const t = SettlementService.totals(s); el.querySelector('#te').textContent = U.money(t.earnings); el.querySelector('#td').textContent = U.money(t.deductions); el.querySelector('#tn').textContent = U.money(t.net); };
    el.oninput = ev => { if (ev.target.dataset.g) recalc(); };
    el.onclick = async ev => {
      const a = ev.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (edit) recalc();
      if (k === 'calc') { SettlementService.autoCalc(s, x); DB.save('settlements'); UI.toast('Recalculated from current data'); }
      if (k === 'save') { DB.save('settlements'); UI.toast('Settlement saved'); }
      if (k === 'hr') SettlementService.advance(s, 'Pending HR Review', 'Submitted');
      if (k === 'hrok') SettlementService.advance(s, 'Pending Finance Review', 'HR reviewed');
      if (k === 'fin') SettlementService.advance(s, 'Pending Approval', 'Finance reviewed');
      if (k === 'appr') { SettlementService.advance(s, 'Approved', 'Approved'); UI.toast('Settlement approved – proceed with exit approval'); }
      if (k === 'paid') SettlementService.advance(s, 'Settled', 'Paid outside HRMS');
      if (k === 'back') { const r = await UI.prompt({ title: 'Return to draft', label: 'Comments' }); if (r == null) return; SettlementService.advance(s, 'Draft', r); }
      if (k === 'stmt') { const T = SettlementService.totals(s); return U.printHTML('F&F ' + s.id, `<div class="hdr"><div><h2>${U.esc(Org.cname(s.companyId))}</h2><div class="muted">Full & Final Settlement Statement</div></div><div>${s.id}<br>${U.fd(U.today())}</div></div><table><tr><th>Employee</th><td>${U.esc(s.empName)} (${s.empId})</td><th>Designation</th><td>${U.esc(Org.dgname(e.desigId))}</td></tr><tr><th>Date of joining</th><td>${U.fd(e.joinDate)}</td><th>Last working day</th><td>${U.fd(x.approvedLWD)}</td></tr></table><table><tr><th>Earnings</th><th class="r">Amount</th><th>Deductions</th><th class="r">Amount</th></tr>${Array.from({ length: 7 }, (_, i) => { const ek = Object.keys(SettlementService.EARN)[i], dk = Object.keys(SettlementService.DED)[i]; return `<tr><td>${ek ? SettlementService.EARN[ek] : ''}</td><td class="r">${ek ? U.money(s.earnings[ek]) : ''}</td><td>${dk ? SettlementService.DED[dk] : ''}</td><td class="r">${dk ? U.money(s.deductions[dk]) : ''}</td></tr>`; }).join('')}<tr><th>Total</th><th class="r">${U.money(T.earnings)}</th><th>Total</th><th class="r">${U.money(T.deductions)}</th></tr></table><h3>Net settlement: ${U.money(T.net)}</h3><p class="demo">Illustrative statement from HRMS prototype. Status: ${s.status}.</p>`); }
      this.settlement(el, id); UI.icons();
    };
  }
};
