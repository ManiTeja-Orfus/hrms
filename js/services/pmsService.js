/* ===== Future PMS integration – placeholder connector returning DEMO data only.
   The evaluation engine will live in the separate PMS application. ===== */
const PmsService = {
  SOURCE: 'PMS Application (future)',
  cycles() {
    return [
      { id: 'FY25-26-AN', name: 'Annual Appraisal FY 2025-26', from: '2025-04-01', to: '2026-03-31', status: 'Closed', reviewWindow: '01-Apr-2026 – 30-Apr-2026' },
      { id: 'FY26-27-H1', name: 'Mid-Year Review FY 2026-27 (H1)', from: '2026-04-01', to: '2026-09-30', status: 'In Progress', reviewWindow: '15-Oct-2026 – 15-Jan-2027' },
      { id: 'FY26-27-AN', name: 'Annual Appraisal FY 2026-27', from: '2026-04-01', to: '2027-03-31', status: 'Planned', reviewWindow: '01-Apr-2027 – 30-Apr-2027' }
    ];
  },
  evaluation(e, cycleId) {
    const r = U.rng(U.hash('PMS' + e.id + cycleId)); const cyc = this.cycles().find(c => c.id === cycleId);
    if (e.joinDate > cyc.to || cyc.status === 'Planned') return { status: 'Not Eligible' };
    const x = r(); let status;
    if (cyc.status === 'Closed') status = 'Completed'; else status = x < .45 ? 'Completed' : x < .65 ? 'Manager Review' : x < .85 ? 'Self Review' : 'Not Started';
    const rating = status === 'Completed' ? [1, 2, 3, 3, 3, 4, 4, 4, 5][Math.floor(r() * 9)] : null;
    return { status, rating, reviewer: e.managerId ? EmployeeService.name(e.managerId) : 'Management', goals: 4 + Math.floor(r() * 4) };
  },
  meta() { return Integration.get('pms'); },
  sync() { return Integration.sync('pms', () => EmployeeService.all().length, ['PMS endpoint not yet deployed (expected for future integration)']); }
};
