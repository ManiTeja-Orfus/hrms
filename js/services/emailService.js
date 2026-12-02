/* ===== Company email provisioning (simulated external directory / mail platform) ===== */
const EmailService = {
  RESERVED: ['admin', 'hr', 'info', 'support', 'accounts', 'careers', 'it', 'noreply'],
  domain(cid) { const d = (Settings.get().emailDomains || {})[cid]; return d || (Org.company(cid) || {}).emailDomain || 'example.com'; },
  clean(s) { return String(s || '').toLowerCase().replace(/[^a-z]/g, ''); },
  suggestions(first, last, cid) {
    const f = this.clean(first), l = this.clean(last), dm = this.domain(cid);
    if (!f) return [];
    const out = [l ? `${f}.${l}` : f, f, l ? `${f}${l[0]}` : `${f}1`, l ? `${f[0]}${l}` : `${f}.${cid.toLowerCase()}`, l ? `${f}.${l}1` : `${f}2`];
    return [...new Set(out)].map(x => x + '@' + dm);
  },
  valid(email) { return /^[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email || ''); },
  isAvailable(email, exclude = {}) {
    const e = String(email || '').toLowerCase(); if (!this.valid(e)) return false;
    if (this.RESERVED.includes(e.split('@')[0])) return false;
    if (EmployeeService.all().some(x => x.id !== exclude.empId && String(x.companyEmail || '').toLowerCase() === e && x.emailStatus !== 'Deactivated')) return false;
    if (DB.all('onboarding').some(o => o.id !== exclude.onbId && o.status !== 'Cancelled' && !o.empId && String((o.email || {}).address || '').toLowerCase() === e)) return false;
    return true;
  },
  requests(filter) { return DB.all('emailRequests').filter(filter || (() => true)).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1); },
  create({ type, email, empId, onboardingId, companyId, note }) {
    const r = { id: 'EML-' + DB.seq('EML', 5), type, email, empId: empId || null, onboardingId: onboardingId || null, companyId, status: 'Requested', attempts: 0, error: null, note: note || '', createdAt: U.now(), updatedAt: U.now(), completedAt: null, by: App.user ? App.user.name : 'System' };
    DB.insert('emailRequests', r); return r;
  },
  async process(id) {
    const r = DB.find('emailRequests', id); if (!r) return null;
    DB.update('emailRequests', id, { status: 'In Progress', updatedAt: U.now(), error: null });
    this._apply(r); await U.sleep(1200);
    const attempts = (r.attempts || 0) + 1;
    const fail = attempts === 1 && U.hash(r.email + r.type) % 3 === 0;
    if (fail) {
      DB.update('emailRequests', id, { status: 'Failed', attempts, error: r.type === 'Provision' ? 'Directory service timeout while creating mailbox (simulated)' : 'Mailbox has an active litigation hold (simulated)', updatedAt: U.now() });
    } else {
      DB.update('emailRequests', id, { status: r.type === 'Deactivate' ? 'Deactivated' : 'Provisioned', attempts, updatedAt: U.now(), completedAt: U.now() });
    }
    this._apply(DB.find('emailRequests', id));
    return DB.find('emailRequests', id);
  },
  /* Reflect request status on the employee / onboarding record */
  _apply(r) {
    if (r.empId) {
      const e = EmployeeService.get(r.empId);
      if (e) {
        const patch = {};
        if (r.type === 'Provision' || r.type === 'Domain Change') { patch.emailStatus = r.status === 'Provisioned' ? 'Active' : r.status; if (r.status === 'Provisioned') patch.companyEmail = r.email; }
        if (r.type === 'Deactivate') { patch.emailStatus = r.status === 'Deactivated' ? 'Deactivated' : 'Deactivation ' + r.status; if (r.status === 'Deactivated') patch.emailDeactivatedOn = U.today(); }
        DB.update('employees', e.id, patch);
      }
    }
    if (r.onboardingId) { const o = DB.find('onboarding', r.onboardingId); if (o) { o.email = Object.assign({}, o.email, { status: r.status, reqId: r.id, error: r.error }); DB.save('onboarding'); } }
  }
};
