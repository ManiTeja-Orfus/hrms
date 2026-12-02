/* ===== External integration status store (shared by all simulated connectors) ===== */
const Integration = {
  get(key) { return (DB.getObj('integrations', {}) || {})[key] || {}; },
  set(key, patch) { const all = Object.assign({}, DB.getObj('integrations', {})); all[key] = Object.assign({}, all[key] || {}, patch); DB.setObj('integrations', all); return all[key]; },
  /* Simulated API call: latency + ~15% failure rate. */
  async sync(key, countFn, errors) {
    this.set(key, { status: 'Syncing' });
    await U.sleep(1300 + Math.random() * 700);
    const ok = Math.random() > 0.15; const at = U.now(); const cur = this.get(key);
    const log = (cur.log || []).slice(0, 14);
    if (ok) {
      const records = countFn(); const failed = Math.random() < 0.3 ? Math.floor(Math.random() * 4) : 0;
      log.unshift({ at, status: 'Success', records, failed, msg: failed ? `${failed} record(s) skipped – unmapped employee code` : 'Completed' });
      this.set(key, { status: 'Connected', lastSync: at, lastSuccess: at, records, failed, log, lastError: cur.lastError });
    } else {
      const msg = errors[Math.floor(Math.random() * errors.length)];
      log.unshift({ at, status: 'Failed', records: 0, failed: 0, msg });
      this.set(key, { status: 'Failed', lastSync: at, lastFailure: at, lastError: msg, log });
    }
    return { ok, state: this.get(key) };
  }
};

/* ===== Attendance – read-only view over the Matrix COSEC biometric attendance system =====
   Data is generated deterministically per employee/date to simulate API responses. It is never
   written into HRMS tables; payroll only reads the monthly summary at processing time. */
const AttendanceService = {
  SOURCE: 'Matrix COSEC – Biometric Attendance',
  CODES: { 'Present': 'P', 'Absent': 'A', 'Half Day': 'HD', 'Weekly Off': 'WO', 'Holiday': 'HO', 'Leave': 'L', 'Work From Home': 'WFH', 'Missing Punch': 'MP', 'No Data': 'ND' },
  holiday(date) { return ((Settings.get().holidays) || []).find(h => h.date === date); },
  hasData(e) { return e.bioStatus === 'Registered' || e.bioStatus === 'Deactivated'; },
  toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; },
  toTime(min) { min = Math.max(0, Math.round(min)); return U.pad(Math.floor(min / 60) % 24) + ':' + U.pad(min % 60); },

  day(e, date) {
    if (!e || date < e.joinDate || (e.separationDate && date > e.separationDate) || date > U.today()) return null;
    if (!this.hasData(e)) return { date, status: 'No Data' };
    if (U.dow(date) === 0) return { date, status: 'Weekly Off' };
    const hol = this.holiday(date); if (hol) return { date, status: 'Holiday', note: hol.name };
    const lv = LeaveService.leaveOn(e.id, date);
    if (lv) return { date, status: 'Leave', leaveType: lv.type, paid: lv.paid, note: lv.type + (lv.paid ? '' : ' (unpaid)') };
    const r = U.rng(U.hash(e.id + '|' + date)); const x = r();
    const sh = Org.shift(e.shiftId) || { start: '09:30', end: '18:30', grace: 10 };
    const s = this.toMin(sh.start), en = this.toMin(sh.end);
    const special = U.hash(e.id) % 11 === 3; // a few employees with frequent missing punches
    if (x < 0.025) return { date, status: 'Absent', shift: sh.id };
    const late = r() < 0.12; const inM = late ? s + sh.grace + 3 + Math.floor(r() * 40) : s - 15 + Math.floor(r() * (15 + sh.grace));
    const early = r() < 0.06; const outM = early ? en - 15 - Math.floor(r() * 50) : en + Math.floor(r() * 55) - 5;
    const base = { date, shift: sh.id, in: this.toTime(inM), lateMin: Math.max(0, inM - s - sh.grace) };
    if (x < 0.05) { const o = s + 270 + Math.floor(r() * 30); return Object.assign(base, { status: 'Half Day', out: this.toTime(o), hours: (o - inM) / 60, earlyMin: 0 }); }
    if (x < 0.075 && Org.dept(e.deptId) && ['ENG', 'MKT', 'IT'].includes(Org.dept(e.deptId).code)) return { date, status: 'Work From Home', shift: sh.id, in: this.toTime(s), out: this.toTime(en), hours: (en - s) / 60, lateMin: 0, earlyMin: 0 };
    if (x < (special ? 0.16 : 0.09)) return Object.assign(base, { status: 'Missing Punch', out: null, hours: 0, earlyMin: 0 });
    return Object.assign(base, { status: 'Present', out: this.toTime(outM), hours: (outM - inM) / 60, earlyMin: Math.max(0, en - outM) });
  },
  month(e, y, m) { const out = []; for (let d = 1; d <= U.dim(y, m); d++) { const date = `${y}-${U.pad(m)}-${U.pad(d)}`; out.push({ date, rec: this.day(e, date) }); } return out; },
  summary(e, y, m) {
    const s = { calendarDays: U.dim(y, m), workingDays: 0, present: 0, absent: 0, half: 0, wfh: 0, leavePaid: 0, leaveUnpaid: 0, late: 0, early: 0, missing: 0, wo: 0, ho: 0, notEmployed: 0, noData: false, future: 0 };
    this.month(e, y, m).forEach(({ date, rec }) => {
      if (!rec) { if (date > U.today() && date >= e.joinDate && !(e.separationDate && date > e.separationDate)) s.future++; else s.notEmployed++; return; }
      switch (rec.status) {
        case 'No Data': s.noData = true; s.workingDays++; break;
        case 'Weekly Off': s.wo++; break;
        case 'Holiday': s.ho++; break;
        case 'Leave': s.workingDays++; rec.paid ? s.leavePaid++ : s.leaveUnpaid++; break;
        case 'Absent': s.workingDays++; s.absent++; break;
        case 'Half Day': s.workingDays++; s.half++; break;
        case 'Work From Home': s.workingDays++; s.wfh++; break;
        case 'Missing Punch': s.workingDays++; s.missing++; break;
        default: s.workingDays++; s.present++;
      }
      if (rec.lateMin > 0) s.late++; if (rec.earlyMin > 0) s.early++;
    });
    return s;
  },
  meta() { return Integration.get('attendance'); },
  sync() {
    return Integration.sync('attendance', () => EmployeeService.all().filter(e => EmployeeService.isActive(e)).length * 2,
      ['Device LIN-VSP-02 unreachable (timeout after 30s)', 'COSEC API returned HTTP 503 – service unavailable', 'Authentication token expired for COSEC web service']);
  }
};
