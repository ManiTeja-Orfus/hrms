/* ===== HR workflows: onboarding, transfers, exit, full & final settlement, date-driven scheduler ===== */
const wfLog = (rec, status, remarks) => { rec.history = rec.history || []; rec.history.push({ status, by: App.user ? App.user.name : 'System', at: U.now(), remarks: remarks || '' }); };

/* ---------- Onboarding ---------- */
const OnboardingService = {
  STATUSES: ['Draft', 'Pending Documents', 'Pending Verification', 'Pending Approval', 'Approved', 'Joining Completed'],
  DOCS: [
    { type: 'Aadhaar Card', category: 'Identity', required: true }, { type: 'PAN Card', category: 'Identity', required: true },
    { type: 'Address Proof', category: 'Address Proof', required: true }, { type: 'Highest Qualification Certificate', category: 'Educational', required: true },
    { type: 'Previous Employer Relieving Letter', category: 'Employment', required: false }, { type: 'Passport Photo', category: 'Other', required: true },
    { type: 'Signed Offer Letter', category: 'Employment', required: true }
  ],
  list() { return Perm.scope(DB.all('onboarding')).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1); },
  get(id) { return DB.find('onboarding', id); },
  blank(cid) {
    return { id: null, companyId: cid, status: 'Draft', step: 1, personal: { firstName: '', middleName: '', lastName: '', gender: '', dob: '', phone: '', personalEmail: '', address: '', city: '', state: '', pin: '' },
      employment: { companyId: cid, deptId: '', desigId: '', locationId: '', managerId: '', joinDate: '', category: 'Staff', type: 'Permanent', shiftId: 'GEN', probationMonths: 6 },
      financial: { structureId: 'STD', gross: '', bankName: '', account: '', ifsc: '' }, docs: [], email: { address: '', status: 'Not Requested' }, bio: { locationId: '', deviceId: '', status: 'Not Requested' }, empId: null, history: [] };
  },
  save(o) {
    o.updatedAt = U.now(); o.companyId = o.employment.companyId || o.companyId;
    if (!o.id) { o.id = 'ONB-' + U.today().slice(0, 4) + '-' + DB.seq('ONB'); o.createdAt = U.now(); o.createdBy = App.user.name; wfLog(o, 'Draft', 'Onboarding record created'); DB.insert('onboarding', o); }
    else { const i = DB.all('onboarding').findIndex(x => x.id === o.id); DB.all('onboarding')[i] = o; DB.save('onboarding'); }
    return o;
  },
  missingDocs(o) { return this.DOCS.filter(d => d.required && !(o.docs || []).some(x => x.type === d.type)); },
  submit(o) {
    const dup = EmployeeService.findDuplicate(o.personal); if (dup && !o.empId) throw new Error(`Possible duplicate: ${dup.name} (${dup.id}) has the same phone / email / name + DOB.`);
    const miss = this.missingDocs(o);
    o.status = miss.length ? 'Pending Documents' : 'Pending Verification';
    wfLog(o, o.status, miss.length ? 'Missing: ' + miss.map(d => d.type).join(', ') : 'Submitted for document verification');
    this.save(o); App.notify(`Onboarding ${o.id} (${this.fullName(o)}) – ${o.status}`, '#/onboarding/' + o.id, o.companyId);
  },
  verify(o) { o.docs.forEach(d => { d.status = 'Verified'; d.verifiedBy = App.user.name; d.verifiedOn = U.today(); }); o.status = 'Pending Approval'; wfLog(o, 'Pending Approval', 'Documents verified'); this.save(o); },
  sendBack(o, remarks) { o.status = 'Pending Documents'; wfLog(o, 'Pending Documents', remarks); this.save(o); },
  returnToDraft(o, remarks) { o.status = 'Draft'; wfLog(o, 'Returned for correction', remarks); this.save(o); },
  cancel(o, remarks) {
    o.status = 'Cancelled'; wfLog(o, 'Cancelled', remarks); this.save(o);
    if (o.empId) { const e = EmployeeService.get(o.empId); if (e && e.status === 'Pre-Joining') { e.status = 'Cancelled'; DB.save('employees'); } }
  },
  fullName(o) { return [o.personal.firstName, o.personal.middleName, o.personal.lastName].filter(Boolean).join(' '); },
  /* Idempotent: a record that already produced an employee never creates a second one. */
  approve(o, remarks) {
    if (o.empId && EmployeeService.get(o.empId)) throw new Error('Employee ' + o.empId + ' was already created from this onboarding record.');
    const dup = EmployeeService.findDuplicate(o.personal); if (dup) throw new Error(`Duplicate employee detected: ${dup.name} (${dup.id}). Onboarding cannot create a second record.`);
    const p = o.personal, em = o.employment, f = o.financial, T = U.today();
    const id = EmployeeService.nextId(em.companyId);
    const probEnd = +em.probationMonths ? U.addMonths(em.joinDate, +em.probationMonths) : null;
    const emp = {
      id, companyId: em.companyId, firstName: p.firstName, middleName: p.middleName, lastName: p.lastName, name: [p.firstName, p.lastName].filter(Boolean).join(' '),
      gender: p.gender, dob: p.dob, phone: p.phone, personalEmail: p.personalEmail, address: { line: p.address, city: p.city, state: p.state, pin: p.pin },
      emergency: { name: p.emergencyName || '', relation: p.emergencyRelation || '', phone: p.emergencyPhone || '' },
      deptId: em.deptId, desigId: em.desigId, locationId: em.locationId, managerId: em.managerId || null, shiftId: em.shiftId, joinDate: em.joinDate,
      category: em.category, type: em.type, probationMonths: +em.probationMonths, probationEnd: probEnd, confirmationDate: null,
      status: em.joinDate > T ? 'Pre-Joining' : (probEnd ? 'Probation' : 'Active'),
      companyEmail: o.email.address || '', emailStatus: o.email.status === 'Provisioned' ? 'Active' : (o.email.address ? (o.email.status === 'Not Requested' ? 'Requested' : o.email.status) : 'Not Requested'),
      bioStatus: o.bio.status === 'Not Requested' ? (o.bio.deviceId ? 'Requested' : 'Not Requested') : o.bio.status, bioLocationId: o.bio.locationId || em.locationId, bioDeviceId: o.bio.deviceId || '',
      bank: { bankName: f.bankName, account: f.account, ifsc: (f.ifsc || '').toUpperCase() },
      docs: (o.docs || []).map(d => Object.assign({}, d)), onboardingId: o.id, createdAt: U.now()
    };
    DB.insert('employees', emp);
    DB.insert('assignments', { id: 'ASG-' + DB.seq('ASG', 5), empId: id, companyId: em.companyId, deptId: em.deptId, desigId: em.desigId, locationId: em.locationId, managerId: em.managerId || null, shiftId: em.shiftId, from: em.joinDate, to: null, status: 'Active', reason: 'Initial assignment (Onboarding)', ref: o.id });
    if (f.gross) SalaryService.assignInitial(id, f.structureId, +f.gross, em.joinDate, 'Initial salary (Onboarding ' + o.id + ')');
    // Email provisioning request: link the existing one, or raise a new one
    if (o.email.reqId) { const r = DB.find('emailRequests', o.email.reqId); if (r) { r.empId = id; DB.save('emailRequests'); EmailService._apply(r); } }
    else if (o.email.address) { const r = EmailService.create({ type: 'Provision', email: o.email.address, empId: id, onboardingId: o.id, companyId: em.companyId }); o.email.reqId = r.id; o.email.status = 'Requested'; }
    if (o.bio.reqId) { const r = DB.find('bioRequests', o.bio.reqId); if (r) { r.empId = id; DB.save('bioRequests'); BiometricService._apply(r); } }
    else if (o.bio.deviceId) { const r = BiometricService.create({ type: 'Register', empId: id, onboardingId: o.id, companyId: em.companyId, locationId: o.bio.locationId, deviceId: o.bio.deviceId }); o.bio.reqId = r.id; }
    o.empId = id; o.status = 'Approved'; o.approvedBy = App.user.name; o.approvedOn = T;
    wfLog(o, 'Approved', (remarks ? remarks + ' – ' : '') + 'Employee ID ' + id + ' generated'); this.save(o);
    App.audit('Employee', id, 'Created from onboarding', o.id);
    App.notify(`${emp.name} onboarded as ${id} (${Org.cname(emp.companyId)})`, '#/employees/' + id, emp.companyId);
    return emp;
  },
  completeJoining(o) {
    const e = EmployeeService.get(o.empId); if (!e) throw new Error('Employee record not found');
    if (e.joinDate > U.today()) throw new Error('Joining can be completed on or after the joining date (' + U.fd(e.joinDate) + ').');
    if (e.status === 'Pre-Joining') { e.status = e.probationEnd ? 'Probation' : 'Active'; DB.save('employees'); }
    o.status = 'Joining Completed'; wfLog(o, 'Joining Completed', 'Employee reported on ' + U.fd(e.joinDate)); this.save(o);
    App.audit('Employee', e.id, 'Joining completed', o.id);
  }
};

/* ---------- Transfers ---------- */
const TransferService = {
  OPEN: ['Pending Review', 'Approved', 'Scheduled'],
  FLOW: ['Transfer Initiated', 'Pending Review', 'Approved', 'Scheduled', 'Effective', 'Completed'],
  TYPES: ['Department Transfer', 'Designation Change', 'Location Transfer', 'Reporting Manager Change', 'Company Transfer', 'Shift Change', 'Promotion', 'Employment Assignment Change'],
  FIELDS: { companyId: 'Company', deptId: 'Department', desigId: 'Designation', locationId: 'Location', managerId: 'Reporting Manager', shiftId: 'Shift' },
  list() { return Perm.scope(DB.all('transfers')).sort((a, b) => a.requestDate < b.requestDate ? 1 : (a.requestDate > b.requestDate ? -1 : (a.id < b.id ? 1 : -1))); },
  get(id) { return DB.find('transfers', id); },
  snapshot(e) { return { companyId: e.companyId, deptId: e.deptId, desigId: e.desigId, locationId: e.locationId, managerId: e.managerId, shiftId: e.shiftId }; },
  fmt(field, v) { return { companyId: Org.cname, deptId: Org.dname, desigId: Org.dgname, locationId: Org.lname, managerId: id => EmployeeService.name(id), shiftId: Org.sname }[field](v); },
  changes(from, to) { return Object.keys(this.FIELDS).filter(k => (from[k] || null) !== (to[k] || null)); },
  detectTypes(from, to) {
    const ch = this.changes(from, to); const t = [];
    if (ch.includes('companyId')) t.push('Company Transfer');
    if (ch.includes('deptId') && !ch.includes('companyId')) t.push('Department Transfer');
    if (ch.includes('desigId')) { const a = Org.desig(from.desigId), b = Org.desig(to.desigId); t.push(a && b && b.grade > a.grade ? 'Promotion' : 'Designation Change'); }
    if (ch.includes('locationId')) t.push('Location Transfer');
    if (ch.includes('managerId')) t.push('Reporting Manager Change');
    if (ch.includes('shiftId')) t.push('Shift Change');
    return t;
  },
  openFor(empId) { return DB.all('transfers').find(t => t.empId === empId && this.OPEN.includes(t.status)); },
  validate(d) {
    const errs = []; const e = EmployeeService.get(d.empId);
    if (!e) return ['Employee not found'];
    if (!EmployeeService.isActive(e)) errs.push(`${e.name} is ${e.status} – only active employees can be transferred`);
    if (this.openFor(e.id)) errs.push(`An open transfer (${this.openFor(e.id).id}) already exists for ${e.name}`);
    if (!this.changes(this.snapshot(e), d.to).length && !d.newSalary) errs.push('No change proposed – at least one assignment attribute must change');
    if (!d.effectiveDate) errs.push('Effective date is required');
    const dept = Org.dept(d.to.deptId); if (!dept || dept.companyId !== d.to.companyId) errs.push('Department does not belong to the new company');
    const loc = Org.loc(d.to.locationId); if (!loc || loc.companyId !== d.to.companyId) errs.push('Location does not belong to the new company');
    const dg = Org.desig(d.to.desigId); if (!dg || !dept || dg.deptCode !== dept.code) errs.push('Designation is not valid for the new department');
    if (d.to.managerId === e.id) errs.push('Employee cannot report to themself');
    if (!Perm.canCompany(e.companyId)) errs.push('You do not have access to this employee\'s company');
    return errs;
  },
  create(d) {
    const errs = this.validate(d); if (errs.length) throw new Error(errs.join('; '));
    const e = EmployeeService.get(d.empId); const from = this.snapshot(e);
    const t = { id: 'TRF-' + U.today().slice(0, 4) + '-' + DB.seq('TRF'), empId: e.id, empName: e.name, companyId: from.companyId, toCompanyId: d.to.companyId, from, to: d.to,
      types: d.types && d.types.length ? d.types : this.detectTypes(from, d.to), templateId: d.templateId || null, effectiveDate: d.effectiveDate, reason: d.reason, comments: d.comments || '',
      docs: d.docs || [], newSalary: d.newSalary || null, initiatedBy: App.user.name, requestDate: U.today(), status: 'Pending Review', history: [], letters: [], bulk: !!d.bulk };
    wfLog(t, 'Transfer Initiated', d.reason); wfLog(t, 'Pending Review', 'Awaiting approval');
    DB.insert('transfers', t); App.audit('Transfer', t.id, 'Initiated', e.id);
    App.notify(`Transfer ${t.id} for ${e.name} awaiting review`, '#/transfers/' + t.id, t.companyId);
    return t;
  },
  canApprove(t) { if (!Perm.can('trf.approve')) return false; if (t.companyId !== t.toCompanyId && !Perm.isGroup()) return false; return Perm.canCompany(t.companyId); },
  approve(t, remarks) {
    t.status = 'Approved'; t.approvedBy = App.user.name; t.approvedOn = U.today(); wfLog(t, 'Approved', remarks);
    if (t.effectiveDate <= U.today()) this.apply(t);
    else { t.status = 'Scheduled'; wfLog(t, 'Scheduled', 'Current assignment stays active until ' + U.fd(U.addDays(t.effectiveDate, -1))); }
    DB.save('transfers'); App.audit('Transfer', t.id, 'Approved', remarks);
    App.notify(`Transfer ${t.id} approved (${t.status})`, '#/transfers/' + t.id, t.companyId);
  },
  reject(t, remarks) { t.status = 'Rejected'; wfLog(t, 'Rejected', remarks); DB.save('transfers'); App.audit('Transfer', t.id, 'Rejected', remarks); },
  cancel(t, remarks) { t.status = 'Cancelled'; wfLog(t, 'Cancelled', remarks); DB.save('transfers'); App.audit('Transfer', t.id, 'Cancelled', remarks); },
  /* Closes the old assignment, opens the new one – employee ID never changes. */
  apply(t) {
    const e = EmployeeService.get(t.empId); if (!e) return;
    const cur = EmployeeService.currentAssignment(e.id);
    if (cur) { cur.to = U.addDays(t.effectiveDate, -1); cur.status = 'Closed'; }
    DB.insert('assignments', Object.assign({ id: 'ASG-' + DB.seq('ASG', 5), empId: e.id }, t.to, { from: t.effectiveDate, to: null, status: 'Active', reason: t.types.join(', '), ref: t.id }));
    const oldCompany = e.companyId;
    Object.assign(e, t.to); DB.save('employees');
    if (t.newSalary && t.newSalary.gross) { const r = SalaryService.newRecord(e.id, t.newSalary.structureId, +t.newSalary.gross, t.effectiveDate, 'Revision with transfer ' + t.id, 'Approved'); r.approvedBy = t.approvedBy; DB.insert('salaries', r); SalaryService.activate(r); }
    if (oldCompany !== t.to.companyId && e.companyEmail) {
      const local = e.companyEmail.split('@')[0];
      EmailService.create({ type: 'Domain Change', email: local + '@' + EmailService.domain(t.to.companyId), empId: e.id, companyId: t.to.companyId, note: 'Company transfer ' + t.id });
    }
    if (t.from.locationId !== t.to.locationId) {
      const dev = BiometricService.devices(t.to.locationId).find(d => d.status === 'Online') || BiometricService.devices(t.to.locationId)[0];
      if (dev) DB.insert('bioRequests', { id: 'BIO-' + DB.seq('BIO', 5), type: 'Location Update', empId: e.id, companyId: t.to.companyId, locationId: t.to.locationId, deviceId: dev.id, status: 'Requested', attempts: 0, createdAt: U.now(), updatedAt: U.now(), by: 'System', remarks: 'Access at new location – transfer ' + t.id });
    }
    t.status = 'Completed'; t.appliedOn = U.today();
    t.history.push({ status: 'Effective', by: 'System', at: U.now(), remarks: 'Old assignment closed on ' + U.fd(U.addDays(t.effectiveDate, -1)) + ', new assignment active' });
    t.history.push({ status: 'Completed', by: 'System', at: U.now(), remarks: 'Employee master updated' });
    DB.save('transfers'); App.audit('Transfer', t.id, 'Effective', e.id + ' assignment updated');
  },
  applyDue() { DB.all('transfers').filter(t => t.status === 'Scheduled' && t.effectiveDate <= U.today()).forEach(t => this.apply(t)); },
  placeholders(t) {
    const e = EmployeeService.get(t.empId) || {};
    return { EmployeeName: t.empName, EmployeeID: t.empId, CurrentCompany: Org.cname(t.from.companyId), NewCompany: Org.cname(t.to.companyId), CurrentDepartment: Org.dname(t.from.deptId), NewDepartment: Org.dname(t.to.deptId),
      CurrentDesignation: Org.dgname(t.from.desigId), NewDesignation: Org.dgname(t.to.desigId), CurrentLocation: Org.lname(t.from.locationId), NewLocation: Org.lname(t.to.locationId),
      EffectiveDate: U.fd(t.effectiveDate), Reason: t.reason, ReportingManager: EmployeeService.name(t.to.managerId), LetterDate: U.fd(U.today()), RefNo: t.id + '/L' + ((t.letters || []).length + 1), Gender: e.gender === 'Female' ? 'Ms.' : 'Mr.' };
  },
  letterHTML(t) {
    const ph = this.placeholders(t); const tpl = Settings.get().letterTemplate || '';
    const body = tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => U.esc(ph[k] ?? m)).split(/\n\n+/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
    const c = Org.company(t.to.companyId);
    return `<div class="letter"><div class="lh"><div><b style="font-size:18px">${U.esc(c.displayName)}</b><div style="font-size:12px;color:#555">${U.esc(c.address || '')}</div></div><div style="text-align:right;font-size:12px;color:#555">A Laila Group company<br>Ref: ${U.esc(ph.RefNo)}<br>Date: ${ph.LetterDate}</div></div>${body}
      <p style="margin-top:36px">For <b>${U.esc(c.displayName)}</b><br><br><br>Authorised Signatory<br><span style="font-size:12px;color:#555">Human Resources</span></p></div>`;
  },
  generateLetter(t) { const l = { id: 'LTR-' + DB.seq('LTR'), refNo: this.placeholders(t).RefNo, at: U.now(), by: App.user.name, html: this.letterHTML(t) }; t.letters = t.letters || []; t.letters.push(l); wfLog(t, 'Letter Generated', l.refNo); DB.save('transfers'); return l; }
};

/* ---------- Exit ---------- */
const ExitService = {
  STAGES: ['Resignation Submitted', 'Manager Review', 'HR Review', 'Notice Period', 'Clearance', 'Final Settlement', 'Exit Approval', 'Separated'],
  CLEARANCE: ['IT Clearance', 'Finance Clearance', 'Administration Clearance', 'HR Clearance', 'Asset Return'],
  list() { return Perm.scope(DB.all('exits')).sort((a, b) => a.resignationDate < b.resignationDate ? 1 : -1); },
  get(id) { return DB.find('exits', id); },
  openFor(empId) { return DB.all('exits').find(x => x.empId === empId && !['Separated', 'Withdrawn', 'Rejected'].includes(x.stage)); },
  create(d) {
    const e = EmployeeService.get(d.empId);
    if (!e || !EmployeeService.isActive(e)) throw new Error('Exit can only be initiated for active employees');
    if (this.openFor(e.id)) throw new Error('An exit case is already open for ' + e.name);
    const x = { id: 'EXT-' + U.today().slice(0, 4) + '-' + DB.seq('EXT'), empId: e.id, empName: e.name, companyId: e.companyId, resignationDate: d.resignationDate, reason: d.reason, noticeDays: +d.noticeDays,
      proposedLWD: d.proposedLWD, approvedLWD: null, comments: d.comments || '', docs: d.docs || [], stage: 'Resignation Submitted', history: [], clearance: [], settlementId: null, createdBy: App.user.name, createdAt: U.now() };
    wfLog(x, 'Resignation Submitted', d.reason); DB.insert('exits', x); App.audit('Exit', x.id, 'Resignation recorded', e.id);
    App.notify(`Resignation recorded for ${e.name}`, '#/exit/' + x.id, e.companyId); return x;
  },
  move(x, stage, remarks) { x.stage = stage; wfLog(x, stage, remarks); DB.save('exits'); App.audit('Exit', x.id, stage, remarks); },
  hrApprove(x, lwd, remarks) {
    x.approvedLWD = lwd; this.move(x, 'Notice Period', (remarks ? remarks + ' – ' : '') + 'Approved LWD ' + U.fd(lwd));
    const e = EmployeeService.get(x.empId); e.status = 'Notice Period'; e.preExitStatus = e.preExitStatus || (e.probationEnd && e.probationEnd > U.today() ? 'Probation' : 'Active'); DB.save('employees');
  },
  startClearance(x) {
    x.clearance = this.CLEARANCE.map(c => ({ dept: c, status: 'Pending', remarks: '', updatedAt: null, by: null }));
    this.move(x, 'Clearance', 'Department clearances initiated');
  },
  setClearance(x, i, status, remarks) { Object.assign(x.clearance[i], { status, remarks, updatedAt: U.now(), by: App.user.name }); wfLog(x, x.clearance[i].dept + ': ' + status, remarks); DB.save('exits'); },
  allCleared(x) { return x.clearance.length && x.clearance.every(c => c.status === 'Cleared'); },
  toSettlement(x) { if (!this.allCleared(x)) throw new Error('All department clearances must be Cleared'); const s = SettlementService.create(x); x.settlementId = s.id; this.move(x, 'Final Settlement', 'F&F ' + s.id + ' prepared'); },
  toExitApproval(x) { const s = DB.find('settlements', x.settlementId); if (!s || !['Approved', 'Settled'].includes(s.status)) throw new Error('Final settlement must be approved first'); this.move(x, 'Exit Approval', 'Sent for exit approval'); },
  approveExit(x, remarks) {
    x.exitApproved = true; x.exitApprovedBy = App.user.name; wfLog(x, 'Exit Approved', remarks); DB.save('exits');
    if (x.approvedLWD <= U.today()) return this.separate(x);
    return null;
  },
  /* Separation: closes assignment, marks employee separated, raises email + biometric deactivation. */
  separate(x) {
    const e = EmployeeService.get(x.empId); const lwd = x.approvedLWD;
    e.status = 'Separated'; e.separationDate = lwd; DB.save('employees');
    const cur = EmployeeService.currentAssignment(e.id); if (cur) { cur.to = lwd; cur.status = 'Closed'; DB.save('assignments'); }
    DB.all('transfers').filter(t => t.empId === e.id && TransferService.OPEN.includes(t.status)).forEach(t => TransferService.cancel(t, 'Employee separated'));
    const er = e.companyEmail ? EmailService.create({ type: 'Deactivate', email: e.companyEmail, empId: e.id, companyId: e.companyId, note: 'Exit ' + x.id }) : null;
    const br = BiometricService.create({ type: 'Deactivate', empId: e.id, companyId: e.companyId, locationId: e.bioLocationId || e.locationId, deviceId: e.bioDeviceId || (BiometricService.devices(e.locationId)[0] || {}).id });
    x.emailReqId = er ? er.id : null; x.bioReqId = br.id; x.separatedOn = U.today();
    this.move(x, 'Separated', 'Employee separated; access deactivation requested');
    App.notify(`${e.name} separated – email & biometric deactivation requested`, '#/exit/' + x.id, e.companyId);
    return { er, br };
  },
  withdraw(x, remarks) {
    const e = EmployeeService.get(x.empId); if (e.status === 'Notice Period') { e.status = e.preExitStatus || 'Active'; DB.save('employees'); }
    this.move(x, 'Withdrawn', remarks);
  },
  applyDue() { DB.all('exits').filter(x => x.stage === 'Exit Approval' && x.exitApproved && x.approvedLWD <= U.today()).forEach(x => { const r = this.separate(x); if (r.er) EmailService.process(r.er.id); BiometricService.process(r.br.id); }); }
};

/* ---------- Full & Final settlement ---------- */
const SettlementService = {
  FLOW: ['Draft', 'Pending HR Review', 'Pending Finance Review', 'Pending Approval', 'Approved', 'Settled'],
  EARN: { pendingSalary: 'Pending Salary', unpaidSalary: 'Unpaid / Held Salary', leaveEncash: 'Eligible Leave Encashment', bonus: 'Bonus', incentives: 'Incentives', arrears: 'Arrears', other: 'Other Payments' },
  DED: { noticeRecovery: 'Notice Period Recovery', advances: 'Outstanding Advances', assetRecovery: 'Asset Recovery', other: 'Other Approved Deductions' },
  list() { return Perm.scope(DB.all('settlements')).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1); },
  get(id) { return DB.find('settlements', id); },
  create(x) {
    const s = { id: 'FNF-' + U.today().slice(0, 4) + '-' + DB.seq('FNF'), exitId: x.id, empId: x.empId, empName: x.empName, companyId: x.companyId, status: 'Draft', earnings: {}, deductions: {}, notes: {}, history: [], createdAt: U.now(), createdBy: App.user.name };
    this.autoCalc(s, x); wfLog(s, 'Draft', 'Settlement prepared with illustrative calculation'); DB.insert('settlements', s); return s;
  },
  autoCalc(s, x) {
    x = x || ExitService.get(s.exitId); const e = EmployeeService.get(s.empId); const cfg = Settings.get().settlement; const lwd = x.approvedLWD || x.proposedLWD;
    const sal = SalaryService.effectiveOn(e.id, lwd) || SalaryService.current(e.id) || { gross: 0, components: { BASIC: 0 } };
    const y = +lwd.slice(0, 4), m = +lwd.slice(5, 7); const dim = U.dim(y, m);
    const paid = DB.all('payrolls').find(r => r.companyId === e.companyId && r.year === y && r.month === m && ['Approved', 'Finalized'].includes(r.status) && r.lines.some(l => l.empId === e.id && !l.hold));
    const days = U.parse(lwd).getDate();
    const held = DB.all('payrolls').filter(r => r.status === 'Finalized').flatMap(r => r.lines.filter(l => l.empId === e.id && l.hold).map(l => ({ run: r.id, net: l.net })));
    const bal = LeaveService.balances(e.id).filter(b => (cfg.encashableTypes || []).includes(b.code));
    const encDays = Math.min(U.sum(bal, b => b.available), cfg.maxEncashDays);
    const rate = (cfg.encashBasis === 'GROSS' ? sal.gross : (sal.components.BASIC || 0)) / (cfg.encashDivisor || 30);
    const served = U.diff(x.resignationDate, lwd) + 1; const short = Math.max(0, x.noticeDays - served);
    const asset = (x.clearance || []).find(c => c.dept === 'Asset Return' && c.status !== 'Cleared');
    s.earnings = { pendingSalary: paid ? 0 : Math.round(sal.gross / dim * days), unpaidSalary: U.sum(held, h => h.net), leaveEncash: cfg.encashmentEnabled ? Math.round(encDays * rate) : 0, bonus: 0, incentives: 0, arrears: 0, other: 0 };
    s.deductions = { noticeRecovery: cfg.noticeRecoveryEnabled ? Math.round(short * sal.gross / 30) : 0, advances: 0, assetRecovery: asset ? (cfg.defaultAssetRecovery || 0) : 0, other: 0 };
    s.notes = {
      pendingSalary: paid ? `Salary for ${MONTHS[m - 1]} ${y} already in payroll ${paid.id}` : `${days} day(s) of ${MONTHS[m - 1]} ${y} × ${U.money(sal.gross)}/${dim}`,
      unpaidSalary: held.length ? 'Held in ' + held.map(h => h.run).join(', ') : 'No held salary in finalized payroll',
      leaveEncash: cfg.encashmentEnabled ? `${encDays} day(s) of ${(cfg.encashableTypes || []).join('/')} (cap ${cfg.maxEncashDays}) × ${cfg.encashBasis === 'GROSS' ? 'gross' : 'basic'}/${cfg.encashDivisor} – only configured leave types are encashable` : 'Leave encashment disabled in configuration',
      noticeRecovery: `Notice ${x.noticeDays} days, served ${served} → shortfall ${short} day(s)` + (cfg.noticeRecoveryEnabled ? ' × gross/30' : ' (recovery disabled)'),
      assetRecovery: asset ? 'Asset Return clearance: ' + asset.status + (asset.remarks ? ' – ' + asset.remarks : '') : 'All assets returned'
    };
    s.basis = { gross: sal.gross, basic: sal.components.BASIC || 0, lwd };
  },
  totals(s) { const te = U.sumObj(s.earnings), td = U.sumObj(s.deductions); return { earnings: te, deductions: td, net: te - td }; },
  advance(s, status, remarks) { s.status = status; wfLog(s, status, remarks); DB.save('settlements'); App.audit('Settlement', s.id, status, remarks); }
};

/* ---------- Date-driven scheduler (runs on load and whenever the system date changes) ---------- */
const Scheduler = {
  run() { TransferService.applyDue(); SalaryService.applyDue(); ExitService.applyDue(); }
};
