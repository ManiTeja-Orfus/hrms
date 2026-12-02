Modules.attendance = {
  TABS: [{ id: 'daily', label: 'Daily Attendance', icon: 'calendar-check' }, { id: 'monthly', label: 'Monthly Attendance', icon: 'calendar-range' }, { id: 'summary', label: 'Attendance Summary', icon: 'sigma' }],
  render(el, { query }) {
    const tab = this.TABS.some(t => t.id === query.tab) ? query.tab : 'daily'; const meta = AttendanceService.meta();
    el.innerHTML = UI.page({ title: 'Attendance', sub: 'Read-only view of biometric attendance from Matrix COSEC devices', crumbs: [['Attendance']]}) +
      UI.alert('ext', `Source: <b>${AttendanceService.SOURCE}</b>. HRMS does not capture punches – data below is read-only and used by payroll.`) +
      UI.tabs(this.TABS, tab) + '<div id="atBody"></div>';
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => Router.go('#/attendance?tab=' + b.dataset.tab));
    this[tab](el.querySelector('#atBody'), query);
  },
  emps(q) {
    let list = EmployeeService.scoped().filter(e => !['Pre-Joining', 'Cancelled'].includes(e.status));
    return list;
  },
  filters(multi) { return [multi ? { key: 'co', label: 'Companies', value: r => Org.cname(r.e.companyId) } : null, { key: 'dept', label: 'Departments', value: r => Org.dname(r.e.deptId) }, { key: 'loc', label: 'Locations', value: r => Org.lname(r.e.locationId) }].filter(Boolean); },
  daily(box, q) {
    const date = q.date || U.today(); const multi = Perm.scopeIds().length > 1;
    const rows = this.emps().map(e => ({ e, r: AttendanceService.day(e, date) })).filter(x => x.r);
    const c = U.groupCount(rows, x => x.r.status);
    box.innerHTML = `<div class="grid g-stats mb16">${[['Present', (c['Present'] || 0) + (c['Work From Home'] || 0), 'green', 'user-check'], ['Absent', c['Absent'] || 0, 'red', 'user-x'], ['Half Day', c['Half Day'] || 0, 'amber', 'clock-4'], ['On Leave', c['Leave'] || 0, 'cyan', 'plane'], ['Missing Punch', c['Missing Punch'] || 0, 'amber', 'alert-triangle'], ['Late Arrivals', rows.filter(x => x.r.lateMin > 0).length, 'violet', 'alarm-clock'], ['No Data', c['No Data'] || 0, 'gray', 'database-zap']].map(([l, v, t, i]) => UI.stat({ label: l, value: v, tone: t, icon: i })).join('')}</div>` +
      UI.card('', '<div id="dT"></div>', '', { p0: true });
    new DataTable(box.querySelector('#dT'), { rows, exportName: 'daily_attendance_' + date, pageSize: 15, initial: { status: q.status || '' },
      searchText: x => x.e.id + ' ' + x.e.name,
      toolbar: `<input type="date" class="inp" style="height:32px;width:auto" id="dDate" value="${date}" max="${U.today()}">`,
      filters: this.filters(multi).concat([{ key: 'status', label: 'Statuses', value: x => x.r.status }]),
      columns: [{ key: 'id', label: 'Employee ID', value: x => x.e.id }, { key: 'name', label: 'Employee', render: x => UI.emp(x.e, Org.dgname(x.e.desigId)), value: x => x.e.name }, multi ? { key: 'co', label: 'Company', value: x => Org.cname(x.e.companyId) } : null, { key: 'dept', label: 'Department', value: x => Org.dname(x.e.deptId) },
        { key: 'shift', label: 'Shift', value: x => (Org.shift(x.e.shiftId) || {}).name }, { key: 'in', label: 'In Time', value: x => x.r.in || '—' }, { key: 'out', label: 'Out Time', value: x => x.r.out || '—' },
        { key: 'hrs', label: 'Working Hours', value: x => x.r.hours ? x.r.hours.toFixed(1) + ' h' : '—', sortValue: x => x.r.hours || 0 }, { key: 'status', label: 'Status', render: x => UI.badge(x.r.status + (x.r.leaveType ? ' · ' + x.r.leaveType : '')), value: x => x.r.status },
        { key: 'late', label: 'Late (min)', value: x => x.r.lateMin || 0, render: x => x.r.lateMin ? `<span style="color:var(--warning);font-weight:600">${x.r.lateMin}</span>` : '0' }, { key: 'early', label: 'Early Out (min)', value: x => x.r.earlyMin || 0 }].filter(Boolean) });
    box.querySelector('#dDate').onchange = ev => Router.go('#/attendance?tab=daily&date=' + ev.target.value);
  },
  monthPicker(q) { const ym = q.month || U.today().slice(0, 7); return { ym, y: +ym.slice(0, 4), m: +ym.slice(5, 7) }; },
  monthly(box, q) {
    const { ym, y, m } = this.monthPicker(q); const dim = U.dim(y, m); const multi = Perm.scopeIds().length > 1;
    const emps = this.emps().filter(e => e.joinDate <= U.monthEnd(y, m) && !(e.separationDate && e.separationDate < U.monthStart(y, m)));
    const code = r => { if (!r) return ['NA', '·']; const c = AttendanceService.CODES[r.status]; if (r.status === 'Leave') return [r.paid ? 'L' : 'LP', r.paid ? 'L' : 'LP']; return [c, c]; };
    box.innerHTML = UI.card(`Monthly Attendance – ${U.monthLabel(y, m)}`, `<div class="flex flex-wrap mb12"><input type="month" class="inp" style="width:auto" id="mPick" value="${ym}" max="${U.today().slice(0, 7)}">
      <select class="inp" style="width:auto" id="mDept"><option value="">All departments</option>${[...new Set(emps.map(e => Org.dname(e.deptId)))].sort().map(d => `<option${q.dept === d ? ' selected' : ''}>${U.esc(d)}</option>`).join('')}</select>
      <select class="inp" style="width:auto" id="mLoc"><option value="">All locations</option>${[...new Set(emps.map(e => Org.lname(e.locationId)))].sort().map(d => `<option${q.loc === d ? ' selected' : ''}>${U.esc(d)}</option>`).join('')}</select>
      <div class="grow"></div><div class="legend">${[['P', 'Present'], ['A', 'Absent'], ['HD', 'Half Day'], ['WO', 'Weekly Off'], ['HO', 'Holiday'], ['L', 'Paid Leave'], ['LP', 'Unpaid Leave'], ['WFH', 'Work From Home'], ['MP', 'Missing Punch'], ['ND', 'No Data']].map(([c, l]) => `<span><span class="ac ac-${c}">${c}</span>${l}</span>`).join('')}</div></div>
      <div class="dt-wrap" style="max-height:620px"><table class="tbl att-grid"><thead><tr><th>Employee</th>${Array.from({ length: dim }, (_, i) => { const d = `${ym}-${U.pad(i + 1)}`; return `<th title="${U.fd(d)}" style="${U.dow(d) === 0 ? 'color:#94a3b8' : ''}">${i + 1}<br><span class="xs">${'SMTWTFS'[U.dow(d)]}</span></th>`; }).join('')}<th>P</th><th>A</th><th>L</th><th>LOP</th></tr></thead><tbody>
      ${emps.filter(e => (!q.dept || Org.dname(e.deptId) === q.dept) && (!q.loc || Org.lname(e.locationId) === q.loc)).map(e => { const days = AttendanceService.month(e, y, m); const s = AttendanceService.summary(e, y, m);
        return `<tr><td><a href="#/employees/${e.id}?tab=attendance"><b>${U.esc(e.name)}</b></a> <span class="xs muted">${e.id}${multi ? ' · ' + Org.cname(e.companyId) : ''}</span></td>${days.map(d => { const [c, t] = code(d.rec); return `<td><span class="ac ac-${c}" title="${U.fd(d.date)}: ${d.rec ? U.esc(d.rec.status + (d.rec.in ? ' ' + d.rec.in + '–' + (d.rec.out || '?') : '') + (d.rec.note ? ' – ' + d.rec.note : '')) : 'Not applicable'}">${t}</span></td>`; }).join('')}<td><b>${s.present + s.wfh}</b></td><td>${s.absent}</td><td>${s.leavePaid}</td><td>${s.absent + s.half * 0.5 + s.leaveUnpaid}</td></tr>`; }).join('')}
      </tbody></table></div>`, UI.ext('Matrix COSEC'), {});
    const go = () => Router.go(`#/attendance?tab=monthly&month=${box.querySelector('#mPick').value}&dept=${encodeURIComponent(box.querySelector('#mDept').value)}&loc=${encodeURIComponent(box.querySelector('#mLoc').value)}`);
    ['#mPick', '#mDept', '#mLoc'].forEach(s => box.querySelector(s).onchange = go);
  },
  summary(box, q) {
    const { ym, y, m } = this.monthPicker(q); const multi = Perm.scopeIds().length > 1;
    const rows = this.emps().filter(e => e.joinDate <= U.monthEnd(y, m) && !(e.separationDate && e.separationDate < U.monthStart(y, m))).map(e => ({ e, s: AttendanceService.summary(e, y, m) }));
    const T = k => U.sum(rows, r => r.s[k]);
    box.innerHTML = `<div class="grid g-stats mb16">${[['Employees', rows.length, 'users'], ['Working Days (avg)', rows.length ? Math.round(T('workingDays') / rows.length) : 0, 'calendar'], ['Present Days', T('present') + T('wfh'), 'user-check'], ['Absent Days', T('absent'), 'user-x'], ['Paid Leave', T('leavePaid'), 'plane'], ['Unpaid Leave', T('leaveUnpaid'), 'ban'], ['Late Count', T('late'), 'alarm-clock'], ['Early Out', T('early'), 'log-out'], ['Missing Punches', T('missing'), 'alert-triangle']].map(([l, v, i]) => UI.stat({ label: l, value: v, icon: i })).join('')}</div>` + UI.card('', '<div id="sT"></div>', '', { p0: true });
    new DataTable(box.querySelector('#sT'), { rows, exportName: 'attendance_summary_' + ym, pageSize: 15, searchText: r => r.e.id + ' ' + r.e.name, filters: this.filters(multi), toolbar: `<input type="month" class="inp" style="height:32px;width:auto" id="sPick" value="${ym}" max="${U.today().slice(0, 7)}">`,
      columns: [{ key: 'name', label: 'Employee', render: r => UI.emp(r.e), value: r => r.e.name }, multi ? { key: 'co', label: 'Company', value: r => Org.cname(r.e.companyId) } : null, { key: 'd', label: 'Department', value: r => Org.dname(r.e.deptId) },
        ...[['workingDays', 'Working Days'], ['present', 'Present'], ['absent', 'Absent'], ['half', 'Half Day'], ['leavePaid', 'Paid Leave'], ['leaveUnpaid', 'Unpaid Leave'], ['late', 'Late'], ['early', 'Early Out'], ['missing', 'Missing Punch']].map(([k, l]) => ({ key: k, label: l, value: r => k === 'present' ? r.s.present + r.s.wfh : r.s[k] })),
        { key: 'nd', label: 'Data', render: r => r.s.noData ? UI.badge('No Data') : UI.badge('Received', 'b-green'), value: r => r.s.noData ? 'No Data' : 'Received' }].filter(Boolean) });
    box.querySelector('#sPick').onchange = ev => Router.go('#/attendance?tab=summary&month=' + ev.target.value);
  },
  /* Calendar used in employee profile */
  calendar(e, y, m) {
    const days = AttendanceService.month(e, y, m); const first = U.dow(U.monthStart(y, m));
    const col = { 'Present': 'P', 'Absent': 'A', 'Half Day': 'HD', 'Weekly Off': 'WO', 'Holiday': 'HO', 'Leave': 'L', 'Work From Home': 'WFH', 'Missing Punch': 'MP', 'No Data': 'ND' };
    return `<div class="cal">${'Sun Mon Tue Wed Thu Fri Sat'.split(' ').map(d => `<div class="dh">${d}</div>`).join('')}${'<div class="dc blank"></div>'.repeat(first)}${days.map(d => { const r = d.rec; const c = r ? (r.status === 'Leave' && !r.paid ? 'LP' : col[r.status]) : 'NA';
      return `<div class="dc"><div class="dn">${+d.date.slice(8)}</div>${r ? `<span class="st ac-${c}">${U.esc(r.status === 'Leave' ? r.leaveType + (r.paid ? '' : ' (LOP)') : r.status)}</span>${r.in ? `<div class="xs muted mt8">${r.in} – ${r.out || '??'}</div>` : ''}${r.lateMin ? `<div class="xs" style="color:var(--warning)">Late ${r.lateMin}m</div>` : ''}${r.note && r.status === 'Holiday' ? `<div class="xs muted">${U.esc(r.note)}</div>` : ''}` : '<span class="xs muted">—</span>'}</div>`; }).join('')}</div>`;
  }
};
