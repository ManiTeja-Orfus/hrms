Modules.pms = {
  render(el, { query }) {
    const tab = query.tab === 'evaluations' ? 'evaluations' : 'overview'; const meta = PmsService.meta(); const cfg = Settings.get().integrations.pms;
    el.innerHTML = UI.page({ title: 'PMS Integration', sub: 'Placeholder for the future Performance Management System – no evaluation engine in HRMS', crumbs: [['PMS Integration']], actions: `<span class="badge b-violet">Future Integration</span>` }) +
      UI.alert('warn', '<b>Future Integration.</b> Performance cycles, evaluations and ratings will be owned by the separate PMS application. Everything on this screen is <b>sample/demo information</b> showing how HRMS will display PMS data once connected.', 'construction') +
      UI.tabs([{ id: 'overview', label: 'Overview', icon: 'target' }, { id: 'evaluations', label: 'Employee Evaluation Status', icon: 'list-checks' }], tab) + '<div id="pmB"></div>';
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => Router.go('#/pms?tab=' + b.dataset.tab));
    const box = el.querySelector('#pmB'); const cyc = PmsService.cycles(); const cur = cyc[1];
    const emps = EmployeeService.scoped().filter(e => EmployeeService.isActive(e)).map(e => ({ e, ev: PmsService.evaluation(e, cur.id) })).filter(x => x.ev.status !== 'Not Eligible');
    if (tab === 'overview') {
      const c = U.groupCount(emps, x => x.ev.status); const rt = U.groupCount(emps.filter(x => x.ev.rating), x => x.ev.rating);
      box.innerHTML = `<div class="grid g-stats mb16">${UI.stat({ label: 'Active Cycle', value: '<span style="font-size:14px">H1 FY 2026-27</span>', icon: 'repeat', tone: 'violet' })}${UI.stat({ label: 'Completed Evaluations', value: c['Completed'] || 0, icon: 'check-circle-2', tone: 'green' })}${UI.stat({ label: 'Pending Evaluations', value: emps.length - (c['Completed'] || 0), icon: 'hourglass', tone: 'amber' })}</div>
        <div class="grid g2">${UI.card('Performance cycles', `<table class="tbl compact"><tr><th>Cycle</th><th>Period</th><th>Review window</th><th>Status</th></tr>${cyc.map(c => `<tr><td><b>${c.name}</b></td><td>${U.fd(c.from)} – ${U.fd(c.to)}</td><td>${c.reviewWindow}</td><td>${UI.badge(c.status)}</td></tr>`).join('')}</table>`, UI.demo())}
        ${UI.card('Performance rating summary (H1)', '<div class="chart-box"><canvas id="rc"></canvas></div>', UI.demo())}${UI.card('Evaluation status', '<div class="chart-box"><canvas id="sc"></canvas></div>', UI.demo())}
        ${UI.card('How HRMS will use PMS data', `<ul class="small" style="line-height:1.8;padding-left:18px;margin:0"><li>Show rating & cycle status on the employee profile</li><li>Feed promotion / transfer templates and salary revision proposals</li><li>Group-level performance analytics in Reports</li><li>No goal setting, reviews or calibration inside HRMS</li></ul>`)}</div>`;
      App.chart(box.querySelector('#rc'), { type: 'bar', data: { labels: ['1 – Needs improvement', '2', '3 – Meets', '4', '5 – Outstanding'], datasets: [{ data: [1, 2, 3, 4, 5].map(i => rt[i] || 0), backgroundColor: ['#dc2626', '#f59e0b', '#64748b', '#e54f38', '#16a34a'], borderRadius: 4 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { ticks: { precision: 0 } }, x: { grid: { display: false } } } } });
      App.chart(box.querySelector('#sc'), { type: 'doughnut', data: { labels: Object.keys(c), datasets: [{ data: Object.values(c), backgroundColor: PALETTE }] }, options: { cutout: '60%', plugins: { legend: { position: 'bottom' } } } });
    }
    if (tab === 'evaluations') {
      box.innerHTML = UI.card('Employee evaluation status – ' + cur.name, '<div id="evT"></div>', UI.demo('Demo data from PMS stub'), { p0: true });
      new DataTable(box.querySelector('#evT'), { rows: emps, exportName: 'pms_status', filters: [{ key: 'st', label: 'Statuses', value: x => x.ev.status }, Perm.scopeIds().length > 1 ? { key: 'co', label: 'Companies', value: x => Org.cname(x.e.companyId) } : null].filter(Boolean), searchText: x => x.e.id + ' ' + x.e.name,
        columns: [{ key: 'n', label: 'Employee', render: x => UI.emp(x.e), value: x => x.e.name }, { key: 'co', label: 'Company', value: x => Org.cname(x.e.companyId) }, { key: 'd', label: 'Department', value: x => Org.dname(x.e.deptId) }, { key: 'r', label: 'Reviewer', value: x => x.ev.reviewer }, { key: 'g', label: 'Goals', value: x => x.ev.goals }, { key: 'st', label: 'Status', render: x => UI.badge(x.ev.status), value: x => x.ev.status }, { key: 'rt', label: 'Rating', value: x => x.ev.rating || '—' }] });
    }
  }
};
