Modules.dashboard = {
  render(el) {
    const T = U.today(), ym = T.slice(0, 7); const grp = Perm.isGroup() && App.state.company === 'ALL';
    const emps = EmployeeService.scoped(); const act = emps.filter(e => EmployeeService.isActive(e));
    const prob = emps.filter(e => e.status === 'Probation');
    const newJ = emps.filter(e => e.joinDate.slice(0, 7) === ym && e.status !== 'Cancelled');
    const exited = emps.filter(e => e.separationDate && e.separationDate.slice(0, 7) === ym);
    const onb = OnboardingService.list().filter(o => !['Joining Completed', 'Cancelled'].includes(o.status));
    const trf = TransferService.list().filter(t => TransferService.OPEN.includes(t.status));
    const pendEmail = act.filter(e => !['Active', 'Provisioned'].includes(e.emailStatus));
    const pendBio = act.filter(e => e.bioStatus !== 'Registered');
    const today = act.map(e => ({ e, r: AttendanceService.day(e, T) })).filter(x => x.r);
    const present = today.filter(x => ['Present', 'Work From Home', 'Half Day', 'Missing Punch'].includes(x.r.status));
    const absent = today.filter(x => x.r.status === 'Absent'); const onLeave = today.filter(x => x.r.status === 'Leave');
    const runs = PayrollService.runs(); const cos = Perm.scopeIds();
    const curM = +T.slice(5, 7), curY = +T.slice(0, 4);
    const thisMonth = cos.map(c => runs.find(r => r.companyId === c && r.month === curM && r.year === curY));
    const payTxt = thisMonth.filter(Boolean).length ? `${thisMonth.filter(r => r && r.status === 'Finalized').length}/${cos.length} finalized` : 'Not started';
    const coName = grp ? 'Laila Group – all companies' : Org.cname(cos[0]);

    el.innerHTML = UI.page({ title: grp ? 'Group HR Dashboard' : 'Company HR Dashboard', sub: `${U.esc(coName)} · as of ${U.fd(T)}`,
      actions: (Perm.can('onb.create') ? `<a class="btn" href="#/onboarding/new">${UI.ic('user-plus')} New Onboarding</a>` : '') + (Perm.can('pay.prepare') ? `<a class="btn btn-primary" href="#/payroll">${UI.ic('banknote')} Payroll</a>` : '') }) +
      `<div class="grid g-stats mb16">
        ${UI.stat({ label: 'Total Employees', value: emps.filter(e => e.status !== 'Cancelled').length, icon: 'users', href: '#/employees' })}
        ${UI.stat({ label: 'Active Employees', value: act.length, icon: 'user-check', tone: 'green', href: '#/employees?status=Active' })}
        ${UI.stat({ label: 'On Probation', value: prob.length, icon: 'hourglass', tone: 'amber', href: '#/employees?status=Probation' })}
        ${UI.stat({ label: 'New Joiners This Month', value: newJ.length, icon: 'sparkles', tone: 'cyan', href: '#/employees?joined=month' })}
        ${UI.stat({ label: 'Exited This Month', value: exited.length, icon: 'user-minus', tone: 'gray', href: '#/exit' })}
        ${UI.stat({ label: 'Pending Onboarding', value: onb.length, icon: 'clipboard-list', tone: 'violet', href: '#/onboarding' })}
        ${UI.stat({ label: 'Pending Transfers', value: trf.length, icon: 'arrow-left-right', tone: 'amber', href: '#/transfers?status=open' })}
        ${UI.stat({ label: 'Pending Email Provisioning', value: pendEmail.length, icon: 'mail', tone: 'blue', href: '#/employees?pending=email' })}
        ${UI.stat({ label: 'Pending Biometric Registration', value: pendBio.length, icon: 'fingerprint', tone: 'red', href: '#/employees?pending=bio' })}
        ${UI.stat({ label: 'Attendance Today', value: present.length + '<span class="small muted"> / ' + today.length + '</span>', icon: 'clock', tone: 'green', href: '#/attendance?tab=daily', sub: 'From Matrix COSEC' })}
        ${UI.stat({ label: 'Absent Today', value: absent.length, icon: 'user-x', tone: 'red', href: '#/attendance?tab=daily&status=Absent' })}
        ${UI.stat({ label: 'On Leave Today', value: onLeave.length, icon: 'plane', tone: 'cyan', href: '#/leave?tab=dashboard', sub: 'From Leave Mgmt app' })}
        ${UI.stat({ label: 'Payroll – ' + MONTHS[curM - 1] + ' ' + curY, value: '<span style="font-size:15px">' + payTxt + '</span>', icon: 'banknote', tone: 'violet', href: '#/payroll' })}
      </div>
      <div class="grid g3 mb16">
        ${UI.card(grp ? 'Employees by Company' : 'Employees by Location', '<div class="chart-box"><canvas id="c1"></canvas></div>')}
        ${UI.card('Employees by Department', '<div class="chart-box"><canvas id="c2"></canvas></div>')}
        ${UI.card('Employment Category', '<div class="chart-box"><canvas id="c5"></canvas></div>')}
        ${UI.card('Monthly Joining vs Exits (12 months)', '<div class="chart-box"><canvas id="c3"></canvas></div>', '', { cls: 'span2' })}
        ${UI.card('Payroll Preparation Status', '<div class="chart-box"><canvas id="c6"></canvas></div>')}
        ${UI.card('Attendance Trend – last 14 days', '<div class="chart-box"><canvas id="c4"></canvas></div>', UI.ext('Matrix COSEC'), { cls: 'span2' })}
        ${UI.card('Upcoming Probation Confirmations', '<div id="t5"></div>', '', { p0: true })}
      </div>
      <div class="grid g2">
        ${UI.card('Recent Joiners', '<div id="t1"></div>', '<a class="small" href="#/employees?joined=90">View all</a>', { p0: true })}
        ${UI.card('Pending Onboarding', '<div id="t2"></div>', '<a class="small" href="#/onboarding">View all</a>', { p0: true })}
        ${UI.card('Pending Transfer Requests', '<div id="t3"></div>', '<a class="small" href="#/transfers?status=open">View all</a>', { p0: true })}
        ${UI.card('Attendance Exceptions Today', '<div id="t4"></div>', UI.ext('Matrix COSEC'), { p0: true })}
        ${UI.card('Employees Requiring HR Action', '<div id="t6"></div>', '<a class="small" href="#/employees?pending=action">View all</a>', { p0: true, cls: 'span2' })}
      </div>`;

    const cnt = (list, fn) => { const m = U.groupCount(list, fn); return [Object.keys(m), Object.values(m)]; };
    let [l1, v1] = grp ? cnt(act, e => Org.cname(e.companyId)) : cnt(act, e => Org.lcity(e.locationId));
    App.chart(el.querySelector('#c1'), { type: 'doughnut', data: { labels: l1, datasets: [{ data: v1, backgroundColor: PALETTE, borderWidth: 2 }] }, options: { cutout: '62%', plugins: { legend: { position: 'bottom' } }, onClick: (e, a) => { if (a.length && grp) { const c = Org.companies().find(x => x.displayName === l1[a[0].index]); if (c) App.setCompany(c.id); } } } });
    const dm = U.groupCount(act, e => Org.dname(e.deptId)); const dk = Object.keys(dm).sort((a, b) => dm[b] - dm[a]);
    App.chart(el.querySelector('#c2'), { type: 'bar', data: { labels: dk, datasets: [{ data: dk.map(k => dm[k]), backgroundColor: '#e54f38', borderRadius: 4, barThickness: 12 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { precision: 0 } }, y: { grid: { display: false } } } } });
    const months = []; for (let i = 11; i >= 0; i--) months.push(U.addMonths(ym + '-01', -i).slice(0, 7));
    App.chart(el.querySelector('#c3'), { type: 'bar', data: { labels: months.map(m => MONTHS[+m.slice(5) - 1] + ' ' + m.slice(2, 4)), datasets: [
      { label: 'Joiners', data: months.map(m => emps.filter(e => e.joinDate.slice(0, 7) === m && e.status !== 'Cancelled').length), backgroundColor: '#16a34a', borderRadius: 4 },
      { label: 'Exits', data: months.map(m => emps.filter(e => e.separationDate && e.separationDate.slice(0, 7) === m).length), backgroundColor: '#dc2626', borderRadius: 4 }] }, options: { plugins: { legend: { position: 'bottom' } }, scales: { y: { ticks: { precision: 0 }, beginAtZero: true }, x: { grid: { display: false } } } } });
    const days = []; for (let i = 13; i >= 0; i--) days.push(U.addDays(T, -i));
    const pct = days.map(d => { const rs = act.map(e => AttendanceService.day(e, d)).filter(r => r && !['Weekly Off', 'Holiday', 'No Data'].includes(r.status)); return rs.length ? Math.round(rs.filter(r => ['Present', 'Work From Home', 'Half Day', 'Missing Punch'].includes(r.status)).length / rs.length * 100) : null; });
    App.chart(el.querySelector('#c4'), { type: 'line', data: { labels: days.map(d => U.fd(d).slice(0, 6)), datasets: [{ label: 'Present %', data: pct, borderColor: '#e54f38', backgroundColor: 'rgba(229,79,56,.08)', fill: true, tension: .35, spanGaps: true, pointRadius: 3 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { min: 50, max: 100, ticks: { callback: v => v + '%' } }, x: { grid: { display: false } } } } });
    const [l5, v5] = cnt(act, e => e.category);
    App.chart(el.querySelector('#c5'), { type: 'pie', data: { labels: l5, datasets: [{ data: v5, backgroundColor: ['#e54f38', '#0891b2', '#d97706', '#7c3aed'] }] }, options: { plugins: { legend: { position: 'bottom' } } } });
    const lastRuns = cos.map(c => runs.filter(r => r.companyId === c)[0]);
    App.chart(el.querySelector('#c6'), { type: 'bar', data: { labels: cos.map(c => Org.cname(c)), datasets: PayrollService.STATUSES.map((s, i) => ({ label: s, data: cos.map(c => runs.filter(r => r.companyId === c && r.status === s).length), backgroundColor: ['#94a3b8', '#60a5fa', '#f59e0b', '#fb923c', '#22c55e', '#15803d'][i] })) }, options: { plugins: { legend: { position: 'bottom', labels: { font: { size: 10 } } }, tooltip: { callbacks: { footer: it => { const r = lastRuns[it[0].dataIndex]; return r ? 'Latest: ' + r.id + ' (' + r.status + ')' : ''; } } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { precision: 0 } } } } });

    const mini = (sel, rows, cols, empty) => new DataTable(el.querySelector(sel), { rows, columns: cols, search: false, pageSize: 5, emptyText: empty });
    mini('#t1', newJ.concat(emps.filter(e => e.joinDate >= U.addDays(T, -90) && e.joinDate.slice(0, 7) !== ym && e.status !== 'Cancelled')).slice(0, 10),
      [{ key: 'name', label: 'Employee', render: e => UI.emp(e) }, { key: 'companyId', label: 'Company', value: e => Org.cname(e.companyId) }, { key: 'desigId', label: 'Designation', value: e => Org.dgname(e.desigId) }, { key: 'joinDate', label: 'Joined', render: e => U.fd(e.joinDate) }], 'No recent joiners');
    mini('#t2', onb, [{ key: 'id', label: 'Case', render: o => `<a href="#/onboarding/${o.id}">${o.id}</a>` }, { key: 'n', label: 'Candidate', value: o => OnboardingService.fullName(o) }, { key: 'companyId', label: 'Company', value: o => Org.cname(o.companyId) }, { key: 'j', label: 'Joining', value: o => U.fd(o.employment.joinDate) }, { key: 'status', label: 'Status', render: o => UI.badge(o.status) }], 'No pending onboarding');
    mini('#t3', trf, [{ key: 'id', label: 'Request', render: t => `<a href="#/transfers/${t.id}">${t.id}</a>` }, { key: 'empName', label: 'Employee' }, { key: 'types', label: 'Type', value: t => t.types.join(', ') }, { key: 'effectiveDate', label: 'Effective', render: t => U.fd(t.effectiveDate) }, { key: 'status', label: 'Status', render: t => UI.badge(t.status) }], 'No pending transfers');
    mini('#t4', today.filter(x => ['Absent', 'Missing Punch', 'No Data'].includes(x.r.status) || x.r.lateMin > 0), [{ key: 'n', label: 'Employee', render: x => UI.emp(x.e), value: x => x.e.name }, { key: 'c', label: 'Company', value: x => Org.cname(x.e.companyId) }, { key: 's', label: 'Exception', render: x => UI.badge(x.r.lateMin > 0 && x.r.status === 'Present' ? 'Late ' + x.r.lateMin + ' min' : x.r.status) }, { key: 'i', label: 'In', value: x => x.r.in || '—' }], 'No exceptions today');
    mini('#t5', act.filter(e => e.status === 'Probation' && e.probationEnd <= U.addDays(T, 60)).sort((a, b) => a.probationEnd < b.probationEnd ? -1 : 1), [{ key: 'n', label: 'Employee', render: e => UI.emp(e) }, { key: 'p', label: 'Probation ends', render: e => U.fd(e.probationEnd) + (e.probationEnd < T ? ' ' + UI.badge('Overdue', 'b-red') : '') }], 'No confirmations due in 60 days');
    mini('#t6', act.map(e => ({ e, i: EmployeeService.issues(e) })).filter(x => x.i.length), [{ key: 'n', label: 'Employee', render: x => UI.emp(x.e), value: x => x.e.name }, { key: 'c', label: 'Company', value: x => Org.cname(x.e.companyId) }, { key: 'i', label: 'Action required', render: x => x.i.map(t => UI.badge(t, /missing|not assigned/i.test(t) ? 'b-red' : 'b-amber')).join(' ') }, { key: 'a', label: '', render: x => `<a class="btn btn-xs" href="#/employees/${x.e.id}">Open</a>` }], 'Nothing pending');
  }
};
