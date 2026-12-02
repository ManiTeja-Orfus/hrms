/* Role-based access control + company data scoping.
   Every screen checks a permission in the router, and every list goes through Perm.scope(),
   so hidden buttons are never the only protection. */
const Perm = {
  ROLES: {
    GROUP_HR: { label: 'Group HR', all: true, desc: 'All companies, configuration, approvals' },
    COMPANY_HR: {
      label: 'Company HR', desc: 'Own company – operations & payroll preparation',
      perms: ['dashboard.view', 'org.view', 'emp.view', 'emp.edit', 'emp.salary', 'onb.view', 'onb.create', 'att.view', 'leave.view',
        'trf.view', 'trf.create', 'sal.view', 'sal.manage', 'pay.view', 'pay.prepare', 'pms.view', 'exit.view', 'exit.manage',
        'settle.prepare', 'reports.view', 'email.manage', 'bio.manage']
    },
    HR_EXECUTIVE: {
      label: 'HR Executive', desc: 'Own company – employee data entry, no salary/payroll access',
      perms: ['dashboard.view', 'org.view', 'emp.view', 'emp.edit', 'onb.view', 'onb.create', 'att.view', 'leave.view', 'trf.view',
        'exit.view', 'reports.view', 'email.manage', 'bio.manage', 'pms.view']
    }
  },
  /* Permissions that Group HR can delegate to Company HR from Settings › Approval Workflow */
  DELEGABLE: { 'onb.approve': 'companyHrApproveOnboarding', 'trf.approve': 'companyHrApproveTransfers', 'exit.approve': 'companyHrApproveExit' },

  role() { return App.user ? this.ROLES[App.user.role] : null; },
  isGroup() { return App.user && App.user.role === 'GROUP_HR'; },
  can(p) {
    const r = this.role(); if (!r) return false;
    if (r.all) return true;
    if (r.perms.includes(p)) return true;
    if (this.DELEGABLE[p] && App.user.role === 'COMPANY_HR') { const wf = (Settings.get().workflow || {}); return !!wf[this.DELEGABLE[p]]; }
    return false;
  },
  companies() {
    if (!App.user) return [];
    if (this.isGroup()) return DB.all('companies').map(c => c.id);
    return [App.user.companyId];
  },
  canCompany(cid) { return this.companies().includes(cid); },
  scopeIds() {
    const sel = App.state.company;
    if (!sel || sel === 'ALL') return this.companies();
    return this.canCompany(sel) ? [sel] : [];
  },
  scope(list, key = 'companyId') { const ids = this.scopeIds(); return list.filter(r => ids.includes(r[key]) || (r.toCompanyId && ids.includes(r.toCompanyId))); },
  canSeeSalary() { return this.can('emp.salary'); }
};
