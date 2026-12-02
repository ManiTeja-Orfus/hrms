Modules.leave = {
  TABS: [{ id: 'dashboard', label: 'Leave Dashboard', icon: 'layout-dashboard' }, { id: 'balances', label: 'Employee Leave Balances', icon: 'scale' }, { id: 'history', label: 'Leave History', icon: 'list' }],
  render(el, { query }) {
    const tab = this.TABS.some(t => t.id === query.tab) ? query.tab : 'dashboard'; const meta = LeaveService.meta();
    el.innerHTML = UI.page({ title: 'Leave Management', sub: 'Integration view of the Leave Management application', crumbs: [['Leave Management']]}) +
      UI.alert('ext', '<b>Leave requests and approvals are managed in the Leave Management application.</b> Workflow there: Employee → Reporting Manager → HR. HRMS displays this data read-only and uses approved leave as payroll input.') +
      UI.tabs(this.TABS, tab) + '<div id="lvBody"></div>';
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => Router.go('#/leave?tab=' + b.dataset.tab));
    this[tab](el.querySelector('#lvBody'), query);
  },
  all() { return EmployeeService.scoped().filter(e => !['Pre-Joining', 'Cancelled'].includes(e.status)).flatMap(e => LeaveService.requests(e.id).map(r => Object.assign({ e }, r))); },
  historyCols(withEmp = true) {
    return [withEmp ? { key: 'empId', label: 'Employee ID' } : null, withEmp ? { key: 'n', label: 'Employee', render: r => UI.emp(r.e), value: r => r.e.name } : null,
      { key: 'type', label: 'Leave Type', render: r => `${UI.badge(r.type, r.type === 'LOP' ? 'b-red' : 'b-blue')} <span class="xs muted">${U.esc(LeaveService.type(r.type).name)}</span>`, value: r => r.type },
      { key: 'from', label: 'From', render: r => U.fd(r.from) }, { key: 'to', label: 'To', render: r => U.fd(r.to) }, { key: 'days', label: 'Days' },
      { key: 'status', label: 'Request Status', render: r => UI.badge(r.status) }, { key: 'mgr', label: 'Reporting Manager', render: r => `${UI.badge(r.mgr.status)}${r.mgr.by ? `<div class="xs muted">${U.esc(r.mgr.by)} · ${U.fd(r.mgr.on)}</div>` : ''}`, value: r => r.mgr.status },
      { key: 'hr', label: 'HR Approval', render: r => `${UI.badge(r.hr.status)}${r.hr.by ? `<div class="xs muted">${U.esc(r.hr.by)} · ${U.fd(r.hr.on)}</div>` : ''}`, value: r => r.hr.status },
      { key: 'id', label: 'External Request ID', render: r => `<span class="mono">${r.id}</span>` }].filter(Boolean);
  },
  dashboard(box) {
    const T = U.today(), ym = T.slice(0, 7); const rows = this.all(); const emps = EmployeeService.scoped();
    const todayL = rows.filter(r => r.status === 'Approved' && T >= r.from && T <= r.to);
    const pend = rows.filter(r => r.status === 'Pending'); const apprM = rows.filter(r => r.status === 'Approved' && r.from.slice(0, 7) === ym); const rej = rows.filter(r => r.status === 'Rejected');
    const lop = U.sum(emps, e => LeaveService.monthSummary(e.id, +ym.slice(0, 4), +ym.slice(5)).unpaid);
    box.innerHTML = `<div class="grid g-stats mb16">${UI.stat({ label: 'On Leave Today', value: todayL.length, icon: 'plane', tone: 'cyan' })}${UI.stat({ label: 'Pending Requests', value: pend.length, icon: 'hourglass', tone: 'amber', href: '#/leave?tab=history&status=Pending' })}${UI.stat({ label: 'Approved This Month', value: apprM.length, icon: 'check-circle-2', tone: 'green' })}${UI.stat({ label: 'Rejected Requests', value: rej.length, icon: 'x-circle', tone: 'red', href: '#/leave?tab=history&status=Rejected' })}${UI.stat({ label: 'LOP Days – ' + MONTHS[+ym.slice(5) - 1], value: lop, icon: 'ban', tone: 'violet' })}</div>
      <div class="grid g2">${UI.card('Company-wise Leave Summary (FY ' + U.fyOf(T) + ')', '<div id="coT"></div>', UI.ext(LeaveService.SOURCE), { p0: true })}${UI.card('Monthly Leave Days by Type', '<div class="chart-box"><canvas id="lvC"></canvas></div>')}
      ${UI.card('On Leave Today', '<div id="tdT"></div>', '', { p0: true })}${UI.card('Pending in Leave Management App', '<div id="pdT"></div>', '<span class="small muted">Approve in the Leave app</span>', { p0: true })}</div>`;
    const cos = Perm.scopeIds();
    new DataTable(box.querySelector('#coT'), { rows: cos.map(c => { const r = rows.filter(x => x.e.companyId === c); return { c, emp: emps.filter(e => e.companyId === c && EmployeeService.isActive(e)).length, appr: U.sum(r.filter(x => x.status === 'Approved'), x => x.days), pend: r.filter(x => x.status === 'Pending').length, rej: r.filter(x => x.status === 'Rejected').length, lop: U.sum(r.filter(x => x.status === 'Approved' && x.type === 'LOP'), x => x.days) }; }), search: false,
      columns: [{ key: 'c', label: 'Company', value: r => Org.cname(r.c) }, { key: 'emp', label: 'Employees' }, { key: 'appr', label: 'Approved Days' }, { key: 'pend', label: 'Pending' }, { key: 'rej', label: 'Rejected' }, { key: 'lop', label: 'LOP Days' }] });
    const months = []; for (let i = 5; i >= 0; i--) months.push(U.addMonths(ym + '-01', -i).slice(0, 7));
    App.chart(box.querySelector('#lvC'), { type: 'bar', data: { labels: months.map(m => MONTHS[+m.slice(5) - 1]), datasets: LeaveService.types().map((t, i) => ({ label: t.code, data: months.map(m => U.sum(rows.filter(r => r.status === 'Approved' && r.type === t.code && r.from.slice(0, 7) === m), r => r.days)), backgroundColor: PALETTE[i] })) }, options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true } } } });
    const short = [{ key: 'n', label: 'Employee', render: r => UI.emp(r.e), value: r => r.e.name }, { key: 'type', label: 'Type' }, { key: 'from', label: 'From', render: r => U.fd(r.from) }, { key: 'to', label: 'To', render: r => U.fd(r.to) }, { key: 'id', label: 'Ext. ID', render: r => `<span class="mono xs">${r.id}</span>` }];
    new DataTable(box.querySelector('#tdT'), { rows: todayL, search: false, pageSize: 5, columns: short, emptyText: 'Nobody on leave today' });
    new DataTable(box.querySelector('#pdT'), { rows: pend, search: false, pageSize: 5, columns: short.concat([{ key: 'st', label: 'Waiting on', value: r => r.mgr.status === 'Pending' ? 'Manager' : 'HR' }]), emptyText: 'No pending requests' });
  },
  balances(box) {
    const multi = Perm.scopeIds().length > 1;
    const rows = EmployeeService.scoped().filter(e => EmployeeService.isActive(e)).flatMap(e => LeaveService.balances(e.id).map(b => Object.assign({ e }, b)));
    box.innerHTML = UI.card('Leave Balances – FY ' + U.fyOf(U.today()), '<div id="bT"></div>', UI.ext(LeaveService.SOURCE), { p0: true });
    new DataTable(box.querySelector('#bT'), { rows, exportName: 'leave_balances', pageSize: 20, searchText: r => r.e.id + ' ' + r.e.name,
      filters: [multi ? { key: 'co', label: 'Companies', value: r => Org.cname(r.e.companyId) } : null, { key: 'dept', label: 'Departments', value: r => Org.dname(r.e.deptId) }, { key: 'code', label: 'Leave Types' }].filter(Boolean),
      columns: [{ key: 'id', label: 'Employee', render: r => UI.emp(r.e), value: r => r.e.name }, multi ? { key: 'co', label: 'Company', value: r => Org.cname(r.e.companyId) } : null, { key: 'name', label: 'Leave Type' }, { key: 'allocated', label: 'Allocated' }, { key: 'used', label: 'Used' }, { key: 'pending', label: 'Pending' }, { key: 'available', label: 'Available', render: r => r.paid ? `<b>${r.available}</b>` : '<span class="muted">n/a</span>' }].filter(Boolean) });
  },
  history(box, q) {
    const multi = Perm.scopeIds().length > 1;
    box.innerHTML = UI.card('', '<div id="hT"></div>', '', { p0: true });
    new DataTable(box.querySelector('#hT'), { rows: this.all(), exportName: 'leave_history', pageSize: 15, initial: { status: q.status || '' }, searchText: r => r.empId + ' ' + r.e.name + ' ' + r.id,
      filters: [multi ? { key: 'co', label: 'Companies', value: r => Org.cname(r.e.companyId) } : null, { key: 'type', label: 'Leave Types' }, { key: 'status', label: 'Statuses' }, { key: 'from', label: 'From date', type: 'date', match: (r, v) => r.to >= v }].filter(Boolean),
      columns: this.historyCols(true) });
  },
};
