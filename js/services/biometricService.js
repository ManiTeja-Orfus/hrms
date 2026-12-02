/* ===== Matrix biometric registration (simulated). HRMS never stores biometric templates –
   it only requests a user record on the device and tracks enrolment status. ===== */
const BiometricService = {
  devices(locationId) { return DB.all('devices').filter(d => !locationId || d.locationId === locationId); },
  device(id) { return DB.find('devices', id); },
  requests(filter) { return DB.all('bioRequests').filter(filter || (() => true)).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1); },
  create({ type, empId, onboardingId, companyId, locationId, deviceId }) {
    const r = { id: 'BIO-' + DB.seq('BIO', 5), type, empId: empId || null, onboardingId: onboardingId || null, companyId, locationId, deviceId, status: 'Requested', attempts: 0, error: null, createdAt: U.now(), updatedAt: U.now(), completedAt: null, by: App.user ? App.user.name : 'System', remarks: '' };
    DB.insert('bioRequests', r); this._apply(r); return r;
  },
  async process(id) {
    const r = DB.find('bioRequests', id); if (!r) return null;
    DB.update('bioRequests', id, { status: 'In Progress', updatedAt: U.now(), error: null }); this._apply(r);
    await U.sleep(1300);
    const dev = this.device(r.deviceId); const attempts = (r.attempts || 0) + 1;
    if (!dev || dev.status !== 'Online') {
      DB.update('bioRequests', id, { status: 'Failed', attempts, error: `Device ${r.deviceId} is offline – user record could not be pushed (simulated)`, updatedAt: U.now() });
    } else if (r.type === 'Deactivate') {
      DB.update('bioRequests', id, { status: 'Deactivated', attempts, updatedAt: U.now(), completedAt: U.now() });
    } else {
      DB.update('bioRequests', id, { status: 'Registered', attempts, updatedAt: U.now(), completedAt: U.now(), deviceUserId: String(100000 + U.hash(String(r.empId || r.onboardingId)) % 899999) });
    }
    this._apply(DB.find('bioRequests', id)); return DB.find('bioRequests', id);
  },
  manualComplete(id, remarks) {
    DB.update('bioRequests', id, { status: r_status(DB.find('bioRequests', id)), remarks, manual: true, updatedAt: U.now(), completedAt: U.now(), error: null });
    this._apply(DB.find('bioRequests', id)); return DB.find('bioRequests', id);
    function r_status(r) { return r.type === 'Deactivate' ? 'Deactivated' : 'Registered'; }
  },
  _apply(r) {
    if (r.empId) {
      const patch = {};
      if (r.type === 'Register') { patch.bioStatus = r.status === 'Registered' ? 'Registered' : r.status; patch.bioLocationId = r.locationId; patch.bioDeviceId = r.deviceId; if (r.deviceUserId) patch.bioUserId = r.deviceUserId; if (r.status === 'Registered') patch.bioRegisteredOn = U.today(); }
      else { patch.bioStatus = r.status === 'Deactivated' ? 'Deactivated' : 'Deactivation ' + r.status; }
      if (EmployeeService.get(r.empId)) DB.update('employees', r.empId, patch);
    }
    if (r.onboardingId) { const o = DB.find('onboarding', r.onboardingId); if (o) { o.bio = Object.assign({}, o.bio, { status: r.status, reqId: r.id, error: r.error, locationId: r.locationId, deviceId: r.deviceId }); DB.save('onboarding'); } }
  }
};
