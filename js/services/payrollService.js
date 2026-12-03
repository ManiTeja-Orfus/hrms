/* ===== Salary structures & employee salary records (HRMS-owned) ===== */
const SalaryService = {
  structures() { return DB.all('structures'); },
  structure(id) { return DB.find('structures', id); },
  components() { return (Settings.get().components) || []; },
  compName(code) { const c = this.components().find(x => x.code === code); return c ? c.name : code; },
  /* Splits monthly gross into components using the structure's configurable rules. */
  breakdown(structureId, gross) {
    const st = this.structure(structureId) || { basicPct: 50, hraPct: 40, otherFixed: 0 };
    if (st.monthlyGross && Array.isArray(st.componentRules)) return this.calculateRules(st.componentRules, st.monthlyGross);
    gross = Math.round(Number(gross) || 0);
    if (Array.isArray(st.componentRules) && st.componentRules.length) {
      return this.calculateRules(st.componentRules, gross);
    }
    const BASIC = Math.round(gross * st.basicPct / 100);
    const HRA = Math.round(BASIC * st.hraPct / 100);
    const OTH = Math.max(0, Math.min(st.otherFixed || 0, gross - BASIC - HRA));
    const SPL = Math.max(0, gross - BASIC - HRA - OTH);
    return { BASIC, HRA, SPL, OTH };
  },
  calculateRules(rules, gross) {
    const out = {}, total = Math.max(0, Math.round(Number(gross) || 0));
    (rules || []).filter(r => r.active !== false).slice().sort((a, b) => (a.method === 'balance' ? 1 : 0) - (b.method === 'balance' ? 1 : 0)).forEach(r => {
      const remaining = Math.max(0, total - U.sumObj(out)); let amount = 0;
      if (r.method === 'percentGross') amount = Math.round(total * (+r.value || 0) / 100);
      else if (r.method === 'percentComponent') amount = Math.round((out[r.baseCode] || 0) * (+r.value || 0) / 100);
      else if (r.method === 'fixed') amount = Math.round(+r.value || 0);
      else if (r.method === 'balance') amount = remaining;
      out[r.code] = Math.min(remaining, Math.max(0, amount));
    });
    return out;
  },
  wageBase(components, flag, fallbackCode, date) {
    const masters = this.components();
    const configured = Object.entries(components || {}).filter(([code]) => { const c = masters.find(x => x.code === code); return c && c[flag] && (!date || (!c.effectiveFrom || c.effectiveFrom <= date) && (!c.effectiveTo || c.effectiveTo >= date)); });
    if (configured.length) return U.sum(configured, ([, amount]) => amount);
    return fallbackCode ? Number((components || {})[fallbackCode] || 0) : U.sumObj(components);
  },
  employerCost(components, companyId, date, locationId) {
    const p = PayrollService.cfg(companyId, date, locationId); let pf = 0, esi = 0;
    const pfBase = this.wageBase(components, 'pfWage', 'BASIC', date), esiBase = this.wageBase(components, 'esiWage', null, date);
    if (p.pf && p.pf.enabled) pf = Math.round((p.pf.applyCeiling ? Math.min(pfBase, p.pf.wageCeiling) : pfBase) * p.pf.employerRate / 100);
    if (p.esi && p.esi.enabled && esiBase <= p.esi.threshold) esi = Math.round(esiBase * p.esi.employerRate / 100);
    return { pf, esi };
  },
  packageBenefits(rec) {
    if (!rec) return [];
    if (Array.isArray(rec.employerBenefits)) return rec.employerBenefits;
    const st = this.structure(rec.structureId);
    return st && Array.isArray(st.employerBenefits) ? st.employerBenefits : [];
  },
  ctc(rec) {
    if (!rec) return 0;
    if (rec.ctcAnnual != null) return rec.ctcAnnual;
    const benefits = this.packageBenefits(rec);
    if (benefits.length) return benefits.reduce((n, b) => n + (+b.annual || (+b.monthly || 0) * 12), 0) + rec.gross * 12;
    const e = EmployeeService.get(rec.empId); const ec = this.employerCost(rec.components, e && e.companyId, rec.effectiveFrom, e && e.locationId);
    return (rec.gross + ec.pf + ec.esi) * 12;
  },
  history(empId) { return DB.where('salaries', s => s.empId === empId).sort((a, b) => a.effectiveFrom < b.effectiveFrom ? 1 : (a.effectiveFrom > b.effectiveFrom ? -1 : (a.createdAt < b.createdAt ? 1 : -1))); },
  current(empId) { return DB.all('salaries').find(s => s.empId === empId && s.status === 'Active'); },
  effectiveOn(empId, date) {
    return this.history(empId).find(s => ['Active', 'Superseded'].includes(s.status) && s.effectiveFrom <= date && (!s.effectiveTo || s.effectiveTo >= date));
  },
  pending(empId) { return DB.all('salaries').filter(s => s.empId === empId && ['Pending Approval', 'Scheduled'].includes(s.status)); },
  newRecord(empId, structureId, gross, effectiveFrom, reason, status) {
    const prev = this.current(empId);
    const st = this.structure(structureId) || {}; gross = Math.round(st.monthlyGross || gross);
    return { id: 'SAL-' + DB.seq('SAL', 5), empId, structureId, gross, components: this.breakdown(structureId, gross), employerBenefits: st.employerBenefits ? JSON.parse(JSON.stringify(st.employerBenefits)) : [], ctcAnnual: st.ctcAnnual || null, ctcMonthly: st.ctcMonthly || null, effectiveFrom, effectiveTo: null, status, reason, revisionPct: prev ? Math.round((gross - prev.gross) / prev.gross * 1000) / 10 : null, prevGross: prev ? prev.gross : null, createdBy: App.user ? App.user.name : 'System', createdAt: U.now(), history: [] };
  },
  assignInitial(empId, structureId, gross, effectiveFrom, reason) {
    const r = this.newRecord(empId, structureId, gross, effectiveFrom, reason || 'Initial salary', 'Active');
    r.approvedBy = App.user ? App.user.name : 'System'; r.approvedOn = U.today();
    DB.insert('salaries', r); App.audit('Salary', empId, 'Salary assigned', `${U.money(gross)} effective ${U.fd(effectiveFrom)}`); return r;
  },
  proposeRevision(empId, structureId, gross, effectiveFrom, reason) {
    if (this.pending(empId).some(s => s.status === 'Pending Approval')) throw new Error('A salary revision is already pending approval for this employee.');
    const cur = this.current(empId); if (cur && effectiveFrom <= cur.effectiveFrom) throw new Error('Effective date must be after the current structure\'s effective date (' + U.fd(cur.effectiveFrom) + ').');
    const r = this.newRecord(empId, structureId, gross, effectiveFrom, reason, 'Pending Approval');
    r.history.push({ status: 'Pending Approval', by: r.createdBy, at: U.now(), remarks: 'Revision proposed' });
    DB.insert('salaries', r); App.audit('Salary', empId, 'Revision proposed', `${U.money(gross)} effective ${U.fd(effectiveFrom)}`);
    App.notify(`Salary revision for ${EmployeeService.name(empId)} awaiting approval`, '#/salary?tab=revisions', EmployeeService.get(empId).companyId);
    return r;
  },
  approve(id, remarks) {
    const r = DB.find('salaries', id);
    r.approvedBy = App.user.name; r.approvedOn = U.today();
    r.history.push({ status: 'Approved', by: App.user.name, at: U.now(), remarks: remarks || '' });
    if (r.effectiveFrom <= U.today()) this.activate(r); else { r.status = 'Scheduled'; DB.save('salaries'); }
    App.audit('Salary', r.empId, 'Revision approved', r.id); return r;
  },
  reject(id, remarks) { const r = DB.find('salaries', id); r.status = 'Rejected'; r.history.push({ status: 'Rejected', by: App.user.name, at: U.now(), remarks }); DB.save('salaries'); App.audit('Salary', r.empId, 'Revision rejected', remarks); },
  /* Historical records are closed, never overwritten – finalized payroll snapshots stay untouched. */
  activate(r) {
    const cur = this.current(r.empId);
    if (cur && cur.id !== r.id) { cur.status = 'Superseded'; cur.effectiveTo = U.addDays(r.effectiveFrom, -1); }
    r.status = 'Active'; r.history = r.history || []; r.history.push({ status: 'Active', by: 'System', at: U.now(), remarks: 'Effective from ' + U.fd(r.effectiveFrom) });
    DB.save('salaries');
  },
  applyDue() { DB.all('salaries').filter(s => s.status === 'Scheduled' && s.effectiveFrom <= U.today()).forEach(s => this.activate(s)); }
};

/* ===== Payroll preparation ===== */
const PayrollService = {
  STATUSES: ['Draft', 'Processing', 'Review', 'Pending Approval', 'Approved', 'Finalized'],
  STEPS: ['Create Payroll Run', 'Fetch Employee Data', 'Fetch Attendance', 'Fetch Approved Leave', 'Retrieve Salary Structures', 'Calculate Payable Days',
    'Calculate LOP', 'Calculate Earnings', 'Calculate Deductions', 'Calculate Net Pay', 'Validate Payroll', 'Review Exceptions'],
  profile(companyId, date, locationId) {
    return (Settings.get().payrollProfiles || []).filter(x => x.companyId === companyId && (x.locationId === locationId || x.locationId === 'ALL') && x.effectiveFrom <= date && (!x.effectiveTo || x.effectiveTo >= date) && x.status === 'Active').sort((a, b) => (a.locationId === locationId ? -1 : 0) - (b.locationId === locationId ? -1 : 0) || b.effectiveFrom.localeCompare(a.effectiveFrom))[0] || null;
  },
  cfg(companyId, date, locationId) {
    const base = Settings.get().payroll;
    if (!companyId) return base;
    date = date || U.today();
    const profile = this.profile(companyId, date, locationId);
    const cfg = Object.assign({}, base, { pf: Object.assign({}, base.pf), esi: Object.assign({}, base.esi), pt: Object.assign({}, base.pt) });
    const rules = (Settings.get().statutoryRules || []).filter(r => r.status === 'Active' && r.effectiveFrom <= date && (!r.effectiveTo || r.effectiveTo >= date) && (r.companyId === companyId || r.companyId === 'ALL') && (['PT', 'LWF'].includes(r.code) ? !!profile && r.jurisdiction === profile.state : r.jurisdiction === 'India'));
    const get = code => rules.filter(r => r.code === code).sort((a, b) => (a.companyId === companyId ? -1 : 0) - (b.companyId === companyId ? -1 : 0) || b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
    const pf = get('PF'); if (pf) cfg.pf = Object.assign({}, cfg.pf, { enabled: true, employeeRate: pf.employeeRate ?? cfg.pf.employeeRate, employerRate: pf.employerRate ?? cfg.pf.employerRate, wageCeiling: pf.wageCeiling ?? cfg.pf.wageCeiling, applyCeiling: !!pf.applyCeiling });
    const esi = get('ESI'); if (esi) cfg.esi = Object.assign({}, cfg.esi, { enabled: true, employeeRate: esi.employeeRate ?? cfg.esi.employeeRate, employerRate: esi.employerRate ?? cfg.esi.employerRate, threshold: esi.threshold ?? cfg.esi.threshold });
    const pt = get('PT'); if (pt && pt.slabs && pt.slabs.length) cfg.pt = Object.assign({}, cfg.pt, { enabled: true, slabs: pt.slabs.slice().sort((a, b) => (a.upto ?? Infinity) - (b.upto ?? Infinity)) });
    if (profile && profile.calendarId) {
      const calendar = (Settings.get().payCalendars || []).find(c => c.id === profile.calendarId && c.status === 'Active' && c.effectiveFrom <= date && (!c.effectiveTo || c.effectiveTo >= date));
      if (calendar) cfg.lopBasis = calendar.lopBasis;
    }
    return cfg;
  },
  runs() { return Perm.scope(DB.all('payrolls')).sort((a, b) => (b.year * 100 + b.month) - (a.year * 100 + a.month) || (a.companyId < b.companyId ? -1 : 1)); },
  get(id) { return DB.find('payrolls', id); },
  editable(run) { return ['Draft', 'Review'].includes(run.status); },
  eligible(cid, y, m, category) {
    const ms = U.monthStart(y, m), me = U.monthEnd(y, m);
    return EmployeeService.all().filter(e => e.companyId === cid && e.joinDate <= me && !(e.separationDate && e.separationDate < ms)
      && !['Pre-Joining', 'Cancelled'].includes(e.status) && (!category || category === 'All' || e.category === category));
  },
  create({ companyId, month, year, category, selection }) {
    month = +month; year = +year;
    if (U.monthStart(year, month) > U.today()) throw new Error('Payroll cannot be created for a month that has not started (system date ' + U.fd(U.today()) + ').');
    const clash = DB.all('payrolls').find(r => r.companyId === companyId && r.month === month && r.year === year && !['Cancelled'].includes(r.status) && (r.category === 'All' || category === 'All' || r.category === category));
    if (clash) throw new Error(`A payroll run already exists for ${Org.cname(companyId)} – ${U.monthLabel(year, month)} (${clash.id}, ${clash.status}).`);
    const id = `PR-${companyId}-${year}${U.pad(month)}` + (category && category !== 'All' ? '-' + category.slice(0, 3).toUpperCase() : '');
    const run = { id, companyId, month, year, period: { from: U.monthStart(year, month), to: U.monthEnd(year, month) }, category: category || 'All', selection: selection && selection.length ? selection : 'All', status: 'Draft', lines: [], adjustments: {}, createdBy: App.user.name, createdAt: U.now(), history: [{ status: 'Draft', by: App.user.name, at: U.now(), remarks: 'Payroll run created' }], fy: U.fyOf(U.monthStart(year, month)) };
    DB.insert('payrolls', run); App.audit('Payroll', id, 'Created', U.monthLabel(year, month)); return run;
  },

  calcLine(emp, run) {
    const y = run.year, m = run.month, dim = U.dim(y, m), ms = U.monthStart(y, m), me = U.monthEnd(y, m);
    const cfg = this.cfg(emp.companyId, ms, emp.locationId);
    const sal = this.salaryFor(emp.id, ms, me);
    const att = AttendanceService.summary(emp, y, m);
    const lv = LeaveService.monthSummary(emp.id, y, m);
    const startDay = emp.joinDate > ms ? emp.joinDate : ms;
    const endDay = emp.separationDate && emp.separationDate < me ? emp.separationDate : me;
    const empDays = Math.max(0, U.diff(startDay, endDay) + 1);
    const nonEmp = dim - empDays;
    const missAsPresent = cfg.missingPunchAs === 'Present';
    const lop = att.noData ? 0 : (att.absent + att.half * (cfg.halfDayLop || 0.5) + att.leaveUnpaid + (missAsPresent ? 0 : att.missing));
    const payable = Math.max(0, empDays - lop);
    const factor = cfg.lopBasis === 'FIXED30' ? Math.max(0, 1 - (dim - payable) / 30) : payable / dim;
    const earnings = {};
    if (sal) Object.entries(sal.components).forEach(([k, v]) => earnings[k] = Math.round(v * factor));
    const adj = (run.adjustments || {})[emp.id] || {};
    if (adj.bonus) earnings.BONUS = +adj.bonus; if (adj.incentive) earnings.INC = +adj.incentive; if (adj.arrears) earnings.ARR = +adj.arrears;
    const grossEarned = U.sumObj(earnings); const fullGross = sal ? sal.gross : 0;
    const ded = {};
    const fullEsiWage = SalaryService.wageBase(sal ? sal.components : {}, 'esiWage', null, ms);
    const earnedPfWage = SalaryService.wageBase(earnings, 'pfWage', 'BASIC', ms), earnedEsiWage = SalaryService.wageBase(earnings, 'esiWage', null, ms);
    if (sal && cfg.pf.enabled) { const base = cfg.pf.applyCeiling ? Math.min(earnedPfWage, cfg.pf.wageCeiling) : earnedPfWage; ded.PF = Math.round(base * cfg.pf.employeeRate / 100); }
    if (sal && cfg.esi.enabled && fullEsiWage <= cfg.esi.threshold) ded.ESI = Math.ceil(earnedEsiWage * cfg.esi.employeeRate / 100);
    if (sal && cfg.pt.enabled && grossEarned > 0) { const sl = cfg.pt.slabs.find(s => s.upto == null || grossEarned <= s.upto); ded.PT = sl ? sl.amount : 0; }
    if (sal && cfg.tds.enabled && fullGross * 12 > cfg.tds.annualThreshold) ded.TDS = Math.round(grossEarned * cfg.tds.rate / 100);
    if (adj.otherDeduction) ded.OTHD = +adj.otherDeduction;
    Object.keys(ded).forEach(k => { if (!ded[k]) delete ded[k]; });
    const totalDed = U.sumObj(ded);

    const ex = [];
    if (!sal) ex.push({ code: 'NO_SALARY', label: 'Missing Salary Structure', severity: 'Critical', detail: 'No active salary structure effective for this period' });
    if (!emp.bank || !emp.bank.account || !emp.bank.ifsc) ex.push({ code: 'NO_BANK', label: 'Missing Bank Information', severity: 'Critical', detail: 'Bank account / IFSC not captured' });
    if (att.noData) ex.push({ code: 'NO_ATT', label: 'Missing Attendance', severity: 'Critical', detail: 'No attendance received from Matrix COSEC (biometric ' + (emp.bioStatus || 'not registered') + ')' });
    if (att.future > 0) ex.push({ code: 'PARTIAL_ATT', label: 'Missing Attendance', severity: 'Warning', detail: att.future + ' day(s) of the period are after the system date – attendance not yet available' });
    if ((Integration.get('leave').status) === 'Failed') ex.push({ code: 'NO_LEAVE', label: 'Missing Leave Data', severity: 'Critical', detail: 'Last Leave Management sync failed – approved leave could not be confirmed' });
    if (att.missing > 0) ex.push({ code: 'MISS_PUNCH', label: 'Missing Punches', severity: 'Warning', detail: `${att.missing} day(s) with a single punch treated as ${missAsPresent ? 'Present' : 'LOP'} (configurable)` });
    if (emp.status === 'Separated' || (emp.separationDate && emp.separationDate <= me)) ex.push({ code: 'STATUS', label: 'Invalid Employee Status', severity: 'Warning', detail: 'Separated on ' + U.fd(emp.separationDate) + ' – paid pro-rata; F&F handled separately' });
    if (DB.all('salaries').some(s => s.empId === emp.id && s.status === 'Pending Approval' && s.effectiveFrom <= me)) ex.push({ code: 'PEND_REV', label: 'Pending Salary Revision', severity: 'Warning', detail: 'A revision effective in/before this period is awaiting approval – current approved structure used' });
    const dup = DB.all('payrolls').find(r => r.id !== run.id && r.companyId === run.companyId && r.month === run.month && r.year === run.year && r.status !== 'Cancelled' && (r.lines || []).some(l => l.empId === emp.id && !l.hold));
    if (dup) ex.push({ code: 'DUP', label: 'Duplicate Payroll Entry', severity: 'Critical', detail: 'Employee already included in ' + dup.id });

    return {
      empId: emp.id, name: emp.name, companyId: emp.companyId, deptId: emp.deptId, desigId: emp.desigId, category: emp.category,
      gross: fullGross, calendarDays: dim, workingDays: att.workingDays, present: att.present + att.wfh + att.half * 0.5 + (missAsPresent ? att.missing : 0),
      paidLeave: att.leavePaid, unpaidLeave: att.leaveUnpaid, absent: att.absent, halfDays: att.half, lop, nonEmpDays: nonEmp, payableDays: payable,
      leaveRefs: lv.refs, earnings, deductions: ded, totalEarnings: grossEarned, totalDeductions: totalDed, net: grossEarned - totalDed,
      structureId: sal ? sal.structureId : null, salaryRef: sal ? sal.id : null,
      bank: Object.assign({}, emp.bank || {}), exceptions: ex, hold: false, holdReason: ''
    };
  },
  salaryFor(empId, ms, me) { return SalaryService.effectiveOn(empId, me) || SalaryService.effectiveOn(empId, ms); },
  buildLines(run) {
    const prev = {}; (run.lines || []).forEach(l => prev[l.empId] = l);
    let emps = this.eligible(run.companyId, run.year, run.month, run.category);
    if (Array.isArray(run.selection)) emps = emps.filter(e => run.selection.includes(e.id));
    run.lines = emps.map(e => { const l = this.calcLine(e, run); if (prev[e.id] && prev[e.id].hold) { l.hold = true; l.holdReason = prev[e.id].holdReason; } return l; });
    run.calculatedAt = U.now();
    DB.save('payrolls'); return run;
  },
  async process(run, onStep) {
    run.status = 'Processing'; run.history.push({ status: 'Processing', by: App.user.name, at: U.now(), remarks: 'Processing started' }); DB.save('payrolls');
    for (let i = 0; i < this.STEPS.length; i++) { onStep && onStep(i); await U.sleep(230); if (i === 9) this.buildLines(run); }
    onStep && onStep(this.STEPS.length);
    run.status = 'Review'; run.history.push({ status: 'Review', by: App.user.name, at: U.now(), remarks: `${run.lines.length} employees calculated` }); DB.save('payrolls');
    App.audit('Payroll', run.id, 'Processed', run.lines.length + ' employees');
  },
  totals(run) {
    const ls = (run.lines || []).filter(l => !l.hold);
    return { count: ls.length, held: (run.lines || []).filter(l => l.hold).length, gross: U.sum(ls, l => l.gross), earnings: U.sum(ls, l => l.totalEarnings), deductions: U.sum(ls, l => l.totalDeductions), net: U.sum(ls, l => l.net), lop: U.sum(ls, l => l.lop) };
  },
  openCritical(run) { return (run.lines || []).filter(l => !l.hold && l.exceptions.some(x => x.severity === 'Critical')); },
  log(run, status, remarks) { run.history.push({ status, by: App.user.name, at: U.now(), remarks: remarks || '' }); },
  hold(run, empId, reason) { const l = run.lines.find(x => x.empId === empId); l.hold = true; l.holdReason = reason; this.log(run, 'Employee On Hold', `${l.name}: ${reason}`); DB.save('payrolls'); },
  release(run, empId) { const l = run.lines.find(x => x.empId === empId); l.hold = false; l.holdReason = ''; this.log(run, 'Hold Released', l.name); DB.save('payrolls'); },
  submit(run) {
    if (this.openCritical(run).length) throw new Error('Resolve or hold employees with critical exceptions before submitting.');
    if (!this.totals(run).count) throw new Error('No employees to submit.');
    run.status = 'Pending Approval'; this.log(run, 'Pending Approval', 'Submitted for approval'); run.submittedAt = U.now(); DB.save('payrolls');
    App.notify(`Payroll ${run.id} submitted for approval`, '#/payroll/' + run.id, run.companyId); App.audit('Payroll', run.id, 'Submitted', '');
  },
  approve(run, remarks) { run.status = 'Approved'; run.approvedBy = App.user.name; run.approvedAt = U.now(); this.log(run, 'Approved', remarks); DB.save('payrolls'); App.notify(`Payroll ${run.id} approved`, '#/payroll/' + run.id, run.companyId); App.audit('Payroll', run.id, 'Approved', remarks); },
  reject(run, remarks) { run.status = 'Review'; run.rejection = { by: App.user.name, at: U.now(), remarks }; this.log(run, 'Rejected', remarks); DB.save('payrolls'); App.notify(`Payroll ${run.id} returned: ${remarks}`, '#/payroll/' + run.id, run.companyId); App.audit('Payroll', run.id, 'Rejected', remarks); },
  /* Freezes the calculation. Later attendance/salary changes never alter a finalized run. */
  finalize(run) {
    run.status = 'Finalized'; run.locked = true; run.finalizedAt = U.now(); run.payslipsGenerated = true;
    run.snapshot = { takenAt: U.now(), config: JSON.parse(JSON.stringify(this.cfg())), totals: this.totals(run) };
    this.log(run, 'Finalized', 'Snapshot locked, payslips generated'); DB.save('payrolls'); App.audit('Payroll', run.id, 'Finalized', '');
  },
  cancel(run, remarks) { run.status = 'Cancelled'; this.log(run, 'Cancelled', remarks); DB.save('payrolls'); },
  bankExport(run) {
    const ls = run.lines.filter(l => !l.hold && l.net > 0);
    U.downloadCSV(`${run.id}_bank_export.csv`, ['Sl', 'Employee ID', 'Beneficiary Name', 'Bank', 'Account Number', 'IFSC', 'Amount', 'Narration'],
      ls.map((l, i) => [i + 1, l.empId, l.name, l.bank.bankName || '', l.bank.account || '', l.bank.ifsc || '', l.net, `SALARY ${MONTHS[run.month - 1].toUpperCase()} ${run.year}`]));
    run.bankExportedAt = U.now(); this.log(run, 'Bank Export Generated', ls.length + ' records'); DB.save('payrolls');
  },
  payslipHTML(run, l) {
    const c = Org.company(run.companyId); const comps = SalaryService.components();
    const nm = code => (comps.find(x => x.code === code) || { name: { BONUS: 'Bonus', INC: 'Incentives', ARR: 'Arrears', OTHD: 'Other Deductions' }[code] || code }).name;
    const er = Object.entries(l.earnings), dd = Object.entries(l.deductions); const n = Math.max(er.length, dd.length);
    let rows = ''; for (let i = 0; i < n; i++) { const a = er[i], b = dd[i]; rows += `<tr><td>${a ? U.esc(nm(a[0])) : ''}</td><td class="amt">${a ? U.money(a[1]) : ''}</td><td>${b ? U.esc(nm(b[0])) : ''}</td><td class="amt">${b ? U.money(b[1]) : ''}</td></tr>`; }
    const e = EmployeeService.get(l.empId) || {};
    return `<div class="payslip"><div class="hdr" style="display:flex;justify-content:space-between;border-bottom:2px solid #e54f38;padding-bottom:10px;margin-bottom:14px">
      <div><h2 style="margin:0">${U.esc(c.displayName)}</h2><div class="muted">${U.esc(c.address || '')}</div><div class="muted small">A Laila Group company</div></div>
      <div style="text-align:right"><h3 style="margin:0">Payslip</h3><div>${U.monthLabel(run.year, run.month)}</div><div class="demo">Illustrative demo values</div></div></div>
      <table><tr><th>Employee</th><td>${U.esc(l.name)}</td><th>Employee ID</th><td>${l.empId}</td></tr>
      <tr><th>Department</th><td>${U.esc(Org.dname(l.deptId))}</td><th>Designation</th><td>${U.esc(Org.dgname(l.desigId))}</td></tr>
      <tr><th>Pay Period</th><td>${U.fd(run.period.from)} to ${U.fd(run.period.to)}</td><th>Bank A/c</th><td>${U.esc(l.bank.bankName || '')} ••••${String(l.bank.account || '').slice(-4)}</td></tr>
      <tr><th>Calendar Days</th><td>${l.calendarDays}</td><th>Payable Days</th><td>${l.payableDays}</td></tr>
      <tr><th>LOP Days</th><td>${l.lop}</td><th>Date of Joining</th><td>${U.fd(e.joinDate)}</td></tr></table>
      <table style="margin-top:12px"><tr><th>Earnings</th><th class="amt">Amount</th><th>Deductions</th><th class="amt">Amount</th></tr>${rows}
      <tr><th>Total Earnings</th><th class="amt">${U.money(l.totalEarnings)}</th><th>Total Deductions</th><th class="amt">${U.money(l.totalDeductions)}</th></tr></table>
      <table style="margin-top:12px"><tr><th style="width:50%">Monthly Gross (structure)</th><td class="amt">${U.money(l.gross)}</td></tr><tr><th>Net Pay</th><td class="amt" style="font-size:15px;font-weight:700">${U.money(l.net)}</td></tr></table>
      <p class="muted small" style="margin-top:14px">System-generated payslip from Laila Group HRMS prototype. Run ${run.id}. Values are illustrative and not statutory advice.</p></div>`;
  }
};
