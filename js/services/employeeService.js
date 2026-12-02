/* HRMS-owned master data: organisation + employees + employment assignments.
   Replace DB.* with API calls (GET /companies, /employees/:id/assignments ...) in production. */
const Org = {
  companies(includeInactive) { const c = DB.all('companies'); return includeInactive ? c : c.filter(x => x.status === 'Active'); },
  company(id) { return DB.find('companies', id); },
  cname(id) { const c = DB.find('companies', id); return c ? (c.displayName || c.name) : '—'; },
  depts(cid, includeInactive) { return DB.all('departments').filter(d => (!cid || d.companyId === cid) && (includeInactive || d.status === 'Active')); },
  dept(id) { return DB.find('departments', id); },
  dname(id) { const d = DB.find('departments', id); return d ? d.name : '—'; },
  desig(id) { return DB.find('designations', id); },
  dgname(id) { const d = DB.find('designations', id); return d ? d.name : '—'; },
  desigsForDept(deptId) { const d = this.dept(deptId); if (!d) return []; return DB.all('designations').filter(x => x.deptCode === d.code && x.status === 'Active'); },
  locs(cid, includeInactive) { return DB.all('locations').filter(l => (!cid || l.companyId === cid) && (includeInactive || l.status === 'Active')); },
  loc(id) { return DB.find('locations', id); },
  lname(id) { const l = DB.find('locations', id); return l ? l.name : '—'; },
  lcity(id) { const l = DB.find('locations', id); return l ? l.city : '—'; },
  shifts() { return DB.all('shifts').filter(s => s.status === 'Active'); },
  shift(id) { return DB.find('shifts', id); },
  sname(id) { const s = DB.find('shifts', id); return s ? `${s.name} (${s.start}–${s.end})` : '—'; },
  deptHeadId(deptId) { const d = this.dept(deptId); return d ? d.headId : null; }
};

const EmployeeService = {
  ACTIVE: ['Active', 'Probation', 'Notice Period'],
  all() { return DB.all('employees'); },
  get(id) { return DB.find('employees', id); },
  scoped() { return Perm.scope(this.all()); },
  isActive(e) { return this.ACTIVE.includes(e.status); },
  activeScoped() { return this.scoped().filter(e => this.isActive(e)); },
  name(id) { const e = this.get(id); return e ? e.name : '—'; },
  managersFor(companyId) { return this.all().filter(e => e.companyId === companyId && this.isActive(e)); },
  assignments(empId) { return DB.where('assignments', a => a.empId === empId).sort((a, b) => a.from < b.from ? -1 : 1); },
  currentAssignment(empId) { return DB.all('assignments').find(a => a.empId === empId && a.status === 'Active'); },
  previewId(cid) { const c = (Settings.get().empId || {})[cid]; return c ? c.prefix + String(c.next).padStart(c.digits, '0') : cid + '????'; },
  nextId(cid) {
    const s = Settings.get(); const c = s.empId[cid];
    let id; do { id = c.prefix + String(c.next).padStart(c.digits, '0'); c.next++; } while (this.get(id));
    Settings.save(s); return id;
  },
  findDuplicate(p, excludeId) {
    const low = v => String(v || '').trim().toLowerCase();
    return this.all().find(e => e.id !== excludeId && e.status !== 'Cancelled' && (
      (p.phone && e.phone === p.phone) ||
      (p.personalEmail && low(e.personalEmail) === low(p.personalEmail)) ||
      (low(e.firstName) === low(p.firstName) && low(e.lastName) === low(p.lastName) && e.dob === p.dob)));
  },
  update(id, patch, note) { const e = DB.update('employees', id, patch); App.audit('Employee', id, 'Updated', note || ('Changed: ' + Object.keys(patch).join(', '))); return e; },

  /* Builds a readable employment history from assignment records + salary revisions + exits. */
  history(empId) {
    const ev = [];
    const asg = this.assignments(empId);
    asg.forEach((a, i) => {
      if (i === 0) { ev.push({ date: a.from, type: 'Joined', icon: 'user-plus', tone: 'green', text: `Joined ${Org.cname(a.companyId)} as ${Org.dgname(a.desigId)}, ${Org.dname(a.deptId)} – ${Org.lname(a.locationId)}`, ref: a.ref }); return; }
      const p = asg[i - 1]; const ch = [];
      if (p.companyId !== a.companyId) ch.push(['Company', Org.cname(p.companyId), Org.cname(a.companyId)]);
      if (p.deptId !== a.deptId) ch.push(['Department', Org.dname(p.deptId), Org.dname(a.deptId)]);
      if (p.desigId !== a.desigId) ch.push(['Designation', Org.dgname(p.desigId), Org.dgname(a.desigId)]);
      if (p.locationId !== a.locationId) ch.push(['Location', Org.lname(p.locationId), Org.lname(a.locationId)]);
      if (p.managerId !== a.managerId) ch.push(['Reporting Manager', this.name(p.managerId), this.name(a.managerId)]);
      if (p.shiftId !== a.shiftId) ch.push(['Shift', Org.sname(p.shiftId), Org.sname(a.shiftId)]);
      ev.push({ date: a.from, type: a.reason || 'Assignment Change', icon: 'arrow-left-right', tone: 'blue', changes: ch, ref: a.ref });
    });
    SalaryService.history(empId).filter(s => ['Active', 'Superseded'].includes(s.status)).forEach((s, i, arr) => {
      const prev = arr[i + 1];
      if (prev) ev.push({ date: s.effectiveFrom, type: 'Salary Revision', icon: 'wallet', tone: 'amber', text: `Gross ${U.money(prev.gross)} → ${U.money(s.gross)} (${s.reason || 'Revision'})`, salary: true });
    });
    const ex = DB.all('exits').find(x => x.empId === empId && x.stage === 'Separated');
    if (ex) ev.push({ date: ex.approvedLWD, type: 'Separated', icon: 'log-out', tone: 'red', text: `Last working day – ${ex.reason}` });
    return ev.sort((a, b) => a.date < b.date ? 1 : -1);
  },

  /* Outstanding HR actions for an employee – used by the dashboard. */
  issues(e) {
    const out = [];
    if (!this.isActive(e)) return out;
    if (!e.bank || !e.bank.account || !e.bank.ifsc) out.push('Bank details missing');
    if (!SalaryService.current(e.id)) out.push('Salary structure not assigned');
    if (!['Active', 'Provisioned'].includes(e.emailStatus)) out.push('Email ' + (e.emailStatus || 'not requested').toLowerCase());
    if (e.bioStatus !== 'Registered') out.push('Biometric ' + (e.bioStatus || 'not requested').toLowerCase());
    const pendDocs = (e.docs || []).filter(d => d.status === 'Pending Verification').length;
    if (pendDocs) out.push(pendDocs + ' document(s) pending verification');
    if (e.status === 'Probation' && e.probationEnd && e.probationEnd <= U.addDays(U.today(), 30)) out.push('Probation confirmation due ' + U.fd(e.probationEnd));
    return out;
  }
};
