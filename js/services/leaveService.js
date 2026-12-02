/* ===== Leave Management – READ-ONLY integration with the existing Leave Management application =====
   Approvals (Employee → Reporting Manager → HR) happen in that application. HRMS only consumes
   balances, requests and approval status. Responses are simulated deterministically. */
const LeaveService = {
  SOURCE: 'Leave Management Application',
  _c: {},
  types() { return (Settings.get().leaveTypes) || []; },
  type(code) { return this.types().find(t => t.code === code) || { code, name: code, paid: true }; },
  isBiz(d) { return U.dow(d) !== 0 && !AttendanceService.holiday(d); },
  bizDays(from, to) { let n = 0; for (let d = from; d <= to; d = U.addDays(d, 1)) if (this.isBiz(d)) n++; return n; },

  requests(empId) {
    const e = EmployeeService.get(empId); if (!e) return [];
    const T = U.today();
    const key = [e.joinDate, e.separationDate, T, e.managerId].join('|');
    if (this._c[empId] && this._c[empId].key === key) return this._c[empId].list;
    const r = U.rng(U.hash('LV' + empId)); const list = []; const used = new Set();
    let start = U.addDays(e.joinDate, 14); if (start < '2026-04-01') start = '2026-04-01';
    const limit = U.addMonths(T, 1);
    const mgr = e.managerId ? EmployeeService.name(e.managerId) : 'Management';
    const hr = (DB.all('users').find(u => u.role === 'COMPANY_HR' && u.companyId === e.companyId) || {}).name || 'Company HR';
    const reasons = { CL: ['Personal work', 'Family function', 'Bank / documentation work'], SL: ['Fever', 'Medical check-up', 'Viral infection'], EL: ['Family vacation', 'Native place visit', 'Marriage in family'], LOP: ['Extended personal leave', 'Leave balance exhausted'] };
    const add = (type, from, days, status) => {
      while (!this.isBiz(from)) from = U.addDays(from, 1);
      let to = from, c = 1; while (c < days) { to = U.addDays(to, 1); if (this.isBiz(to)) c++; }
      if (e.separationDate && from > e.separationDate) return;
      for (let d = from; d <= to; d = U.addDays(d, 1)) if (used.has(d)) return;
      for (let d = from; d <= to; d = U.addDays(d, 1)) used.add(d);
      const applied = U.addDays(from, -(1 + Math.floor(r() * 6)));
      const rec = { id: 'LMS-' + from.slice(0, 4) + '-' + (10000 + U.hash(empId + from) % 89999), empId, type, from, to, days: this.bizDays(from, to), status, appliedOn: applied, reason: reasons[type][Math.floor(r() * 3)] };
      const d1 = U.addDays(applied, 1), d2 = U.addDays(applied, 2);
      if (status === 'Approved') { rec.mgr = { status: 'Approved', by: mgr, on: d1 }; rec.hr = { status: 'Approved', by: hr, on: d2 }; }
      else if (status === 'Rejected') { const atMgr = r() < .6; rec.mgr = { status: atMgr ? 'Rejected' : 'Approved', by: mgr, on: d1, remarks: atMgr ? 'Critical deliverables during this period' : '' }; rec.hr = atMgr ? { status: '—' } : { status: 'Rejected', by: hr, on: d2, remarks: 'Insufficient balance' }; }
      else { const atMgr = r() < .5; rec.mgr = atMgr ? { status: 'Pending' } : { status: 'Approved', by: mgr, on: d1 }; rec.hr = { status: atMgr ? 'Awaiting' : 'Pending' }; }
      list.push(rec);
    };
    if (U.hash(empId) % 9 === 0 && T >= start) add('CL', T, 1, 'Approved');
    if (U.hash(empId) % 6 === 1 && '2026-12-08' >= start && '2026-12-08' <= T) add('LOP', '2026-12-08', 2, 'Approved');
    let d = start.slice(0, 7) + '-01';
    while (d <= limit) {
      const y = +d.slice(0, 4), m = +d.slice(5, 7);
      if (r() < 0.55) {
        const from = U.ym(y, m) + '-' + U.pad(1 + Math.floor(r() * (U.dim(y, m) - 3)));
        if (from >= start) {
          const x = r(); const type = x < .4 ? 'CL' : x < .65 ? 'SL' : x < .87 ? 'EL' : 'LOP';
          const days = type === 'EL' ? 1 + Math.floor(r() * 3) : 1 + Math.floor(r() * 2);
          let status; if (from > T) status = 'Pending'; else { const z = r(); status = z < .86 ? 'Approved' : z < .95 ? 'Rejected' : (U.diff(from, T) < 12 ? 'Pending' : 'Approved'); }
          add(type, from, days, status);
        }
      }
      d = U.addMonths(d, 1);
    }
    list.sort((a, b) => a.from < b.from ? 1 : -1);
    this._c[empId] = { key, list };
    return list;
  },
  leaveOn(empId, date) {
    const q = this.requests(empId).find(x => x.status === 'Approved' && date >= x.from && date <= x.to);
    if (!q || !this.isBiz(date)) return null;
    return { type: q.type, paid: this.type(q.type).paid, ref: q.id };
  },
  balances(empId) {
    const e = EmployeeService.get(empId); const T = U.today(); const fy = U.fyOf(T); const [fs, fe] = U.fyRange(fy);
    const from = e.joinDate > fs ? e.joinDate : fs; const months = Math.max(0, 12 - (U.parse(from).getFullYear() * 12 + U.parse(from).getMonth() - (U.parse(fs).getFullYear() * 12 + U.parse(fs).getMonth())));
    const req = this.requests(empId).filter(x => x.from >= fs && x.from <= fe);
    return this.types().map(t => {
      const alloc = t.paid ? Math.round(t.annual * months / 12 * 2) / 2 : 0;
      const used = U.sum(req.filter(x => x.type === t.code && x.status === 'Approved' && x.from <= T), x => x.days);
      const booked = U.sum(req.filter(x => x.type === t.code && x.status === 'Approved' && x.from > T), x => x.days);
      const pending = U.sum(req.filter(x => x.type === t.code && x.status === 'Pending'), x => x.days);
      return { code: t.code, name: t.name, paid: t.paid, allocated: alloc, used: used + booked, pending, available: t.paid ? Math.max(0, alloc - used - booked - pending) : 0 };
    });
  },
  monthSummary(empId, y, m) {
    const ms = U.monthStart(y, m), me = U.monthEnd(y, m); let paid = 0, unpaid = 0; const refs = [];
    this.requests(empId).filter(x => x.status === 'Approved' && x.to >= ms && x.from <= me).forEach(x => {
      for (let d = x.from; d <= x.to; d = U.addDays(d, 1)) if (d >= ms && d <= me && this.isBiz(d)) { this.type(x.type).paid ? paid++ : unpaid++; }
      refs.push(x.id);
    });
    return { paid, unpaid, refs };
  },
  meta() { return Integration.get('leave'); },
  sync() {
    this._c = {};
    return Integration.sync('leave', () => U.sum(EmployeeService.all(), e => this.requests(e.id).length),
      ['Leave API responded 401 Unauthorized – API key rejected', 'Connection timed out after 30s (leave.laila.internal)', 'Leave API returned malformed payload for page 3']);
  }
};
