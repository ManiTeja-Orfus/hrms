Modules.organisation = {
  TABS: [{ id: 'companies', label: 'Companies', icon: 'building-2' }, { id: 'departments', label: 'Departments', icon: 'network' }, { id: 'designations', label: 'Designations', icon: 'badge' }, { id: 'locations', label: 'Locations', icon: 'map-pin' }, { id: 'hierarchy', label: 'Reporting Hierarchy', icon: 'git-fork' }],
  render(el, { query }) {
    const tab = query.tab || 'companies';
    el.innerHTML = UI.page({ title: 'Organisation', sub: 'Group structure, masters and reporting hierarchy', crumbs: [['Organisation']] }) +
      (Perm.can('org.manage') ? '' : UI.alert('info', 'Organisation masters are maintained by Group HR. You have read-only access to your company.')) +
      UI.tabs(this.TABS, tab) + '<div id="orgBody"></div>';
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => Router.go('#/organisation?tab=' + b.dataset.tab));
    this.renderTab(el.querySelector('#orgBody'), tab);
  },
  defs() {
    const coOpts = Org.companies(true).filter(c => Perm.canCompany(c.id)).map(c => ({ value: c.id, label: c.displayName }));
    const deptCodes = Object.entries(REF.deptNames).map(([k, v]) => ({ value: k, label: v + ' (' + k + ')' }));
    return {
      companies: { table: 'companies', title: 'Company', idField: 'code', rows: () => DB.all('companies').filter(c => Perm.canCompany(c.id)),
        cols: [{ key: 'code', label: 'Code', render: r => `<b>${r.code}</b>` }, { key: 'name', label: 'Company Name' }, { key: 'displayName', label: 'Display Name' }, { key: 'description', label: 'Description' }, { key: 'address', label: 'Address' }, { key: 'contact', label: 'Contact', value: r => r.email + ' · ' + r.phone }, { key: 'emp', label: 'Employees', value: r => EmployeeService.all().filter(e => e.companyId === r.id && EmployeeService.isActive(e)).length }, { key: 'status', label: 'Status', render: r => UI.badge(r.status) }],
        fields: [{ name: 'code', label: 'Company Code', required: true, pattern: '^[A-Z]{2,5}$', msg: '2–5 uppercase letters', col: 4 }, { name: 'name', label: 'Company Name', required: true, col: 8 }, { name: 'displayName', label: 'Display Name', required: true }, { name: 'emailDomain', label: 'Email Domain', required: true, pattern: '^[a-z0-9.-]+\\.[a-z]{2,}$', msg: 'e.g. company.in' }, { name: 'description', label: 'Description', col: 12 }, { name: 'address', label: 'Address', type: 'textarea', col: 12 }, { name: 'email', label: 'Contact Email', type: 'email' }, { name: 'phone', label: 'Contact Phone' }],
        onCreate: r => { r.id = r.code; const s = Settings.get(); s.empId[r.id] = { prefix: r.code, digits: 4, next: 1001 }; s.emailDomains[r.id] = r.emailDomain; Settings.save(s); } },
      departments: { table: 'departments', title: 'Department', rows: () => Perm.scope(DB.all('departments')),
        cols: [{ key: 'code', label: 'Code', render: r => `<b>${r.companyId}-${r.code}</b>` }, { key: 'name', label: 'Department Name' }, { key: 'companyId', label: 'Company', value: r => Org.cname(r.companyId) }, { key: 'headId', label: 'Department Head', render: r => r.headId ? UI.empById(r.headId, Org.dgname((EmployeeService.get(r.headId) || {}).desigId)) : '<span class="muted">Not assigned</span>', value: r => EmployeeService.name(r.headId) }, { key: 'n', label: 'Employees', value: r => EmployeeService.all().filter(e => e.deptId === r.id && EmployeeService.isActive(e)).length }, { key: 'status', label: 'Status', render: r => UI.badge(r.status) }],
        filters: [{ key: 'companyId', label: 'Companies', value: r => Org.cname(r.companyId) }],
        fields: r => [{ name: 'companyId', label: 'Company', type: 'select', options: coOpts, required: true, disabled: !!(r && r.id) }, { name: 'code', label: 'Department Code', type: 'select', options: deptCodes, required: true, disabled: !!(r && r.id) }, { name: 'name', label: 'Department Name', required: true }, { name: 'headId', label: 'Department Head', type: 'select', options: EmployeeService.all().filter(e => EmployeeService.isActive(e) && (!r || !r.companyId || e.companyId === r.companyId)).map(e => ({ value: e.id, label: `${e.name} (${e.id}) – ${Org.cname(e.companyId)}` })) }],
        onCreate: r => { r.id = r.companyId + '-' + r.code; if (DB.find('departments', r.id)) throw new Error('Department already exists for this company'); } },
      designations: { table: 'designations', title: 'Designation', rows: () => DB.all('designations'),
        cols: [{ key: 'code', label: 'Code', render: r => `<b>${r.code}</b>` }, { key: 'name', label: 'Designation Name' }, { key: 'deptCode', label: 'Department', value: r => REF.deptNames[r.deptCode] }, { key: 'grade', label: 'Grade / Level' }, { key: 'n', label: 'Employees', value: r => Perm.scope(EmployeeService.all()).filter(e => e.desigId === r.id && EmployeeService.isActive(e)).length }, { key: 'status', label: 'Status', render: r => UI.badge(r.status) }],
        filters: [{ key: 'deptCode', label: 'Departments', value: r => REF.deptNames[r.deptCode] }, { key: 'grade', label: 'Grades' }],
        fields: r => [{ name: 'code', label: 'Designation Code', required: true, pattern: '^[A-Z]{2,4}-[A-Z0-9]{1,5}$', msg: 'Format DEPT-CODE e.g. ENG-SA', disabled: !!(r && r.id) }, { name: 'name', label: 'Designation Name', required: true }, { name: 'deptCode', label: 'Department', type: 'select', options: deptCodes, required: true }, { name: 'grade', label: 'Grade / Level', type: 'select', options: ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'], required: true }],
        onCreate: r => { r.id = r.code; if (DB.find('designations', r.id)) throw new Error('Designation code already exists'); } },
      locations: { table: 'locations', title: 'Location', rows: () => Perm.scope(DB.all('locations')),
        cols: [{ key: 'code', label: 'Code', render: r => `<b>${r.code}</b>` }, { key: 'name', label: 'Location Name' }, { key: 'companyId', label: 'Company', value: r => Org.cname(r.companyId) }, { key: 'address', label: 'Address' }, { key: 'city', label: 'City' }, { key: 'state', label: 'State' }, { key: 'dev', label: 'Biometric Devices', value: r => BiometricService.devices(r.id).length }, { key: 'status', label: 'Status', render: r => UI.badge(r.status) }],
        filters: [{ key: 'companyId', label: 'Companies', value: r => Org.cname(r.companyId) }, { key: 'state', label: 'States' }],
        fields: r => [{ name: 'companyId', label: 'Company', type: 'select', options: coOpts, required: true, disabled: !!(r && r.id) }, { name: 'code', label: 'Location Code', required: true, pattern: '^[A-Z]{2,5}-[A-Z]{2,5}$', msg: 'Format CO-CITY e.g. ORF-PUN', disabled: !!(r && r.id) }, { name: 'name', label: 'Location Name', required: true, col: 12 }, { name: 'address', label: 'Address', col: 12 }, { name: 'city', label: 'City', required: true }, { name: 'state', label: 'State', required: true }],
        onCreate: r => { r.id = r.code; if (DB.find('locations', r.id)) throw new Error('Location code already exists'); } }
    };
  },
  renderTab(box, tab) {
    if (tab === 'hierarchy') return this.hierarchy(box);
    const d = this.defs()[tab]; if (!d) return;
    const manage = Perm.can('org.manage');
    box.innerHTML = UI.card('', '<div id="orgTbl"></div>', '', { p0: true });
    const cols = d.cols.concat(manage ? [{ label: 'Actions', render: r => `<button class="btn btn-xs" data-ed="${r.id}">${UI.ic('pencil')} Edit</button> <button class="btn btn-xs ${r.status === 'Active' ? 'btn-danger' : ''}" data-tg="${r.id}">${r.status === 'Active' ? 'Deactivate' : 'Activate'}</button>` }] : []);
    const dt = new DataTable(box.querySelector('#orgTbl'), { rows: d.rows(), columns: cols, filters: d.filters || [], exportName: tab, toolbar: manage ? `<button class="btn btn-primary btn-sm" data-add>${UI.ic('plus')} Add ${d.title}</button>` : '' });
    const form = rec => {
      const fields = typeof d.fields === 'function' ? d.fields(rec) : d.fields.map(f => Object.assign({}, f, { disabled: f.name === 'code' && rec && rec.id }));
      UI.modal({ title: (rec ? 'Edit ' : 'Add ') + d.title, size: 'lg', body: UI.form(fields, rec || {}), buttons: [{ label: 'Cancel' }, { label: 'Save', cls: 'btn-primary', action: m => {
        if (!UI.validate(m.body)) return false;
        const v = UI.readForm(m.body);
        if (rec) { Object.keys(v).forEach(k => { if (v[k] !== undefined && !m.body.querySelector(`[name=${k}]`).disabled) rec[k] = v[k]; }); DB.save(d.table); if (tab === 'companies') { const s = Settings.get(); s.emailDomains[rec.id] = rec.emailDomain; Settings.save(s); } App.audit(d.title, rec.id, 'Updated'); }
        else { const r = Object.assign({ status: 'Active' }, v); d.onCreate(r); DB.insert(d.table, r); App.audit(d.title, r.id, 'Created'); }
        UI.toast(d.title + ' saved'); if (tab === 'companies') Shell.renderTop(); this.renderTab(box, tab);
      } }] });
    };
    box.onclick = async e => {
      const a = e.target.closest('[data-add],[data-ed],[data-tg]'); if (!a) return;
      if (a.hasAttribute('data-add')) form(null);
      if (a.dataset.ed) form(DB.find(d.table, a.dataset.ed));
      if (a.dataset.tg) { const r = DB.find(d.table, a.dataset.tg); const deact = r.status === 'Active';
        if (deact) { const inUse = EmployeeService.all().filter(x => EmployeeService.isActive(x) && (x.companyId === r.id || x.deptId === r.id || x.desigId === r.id || x.locationId === r.id)).length; if (inUse) { UI.toast(`Cannot deactivate – ${inUse} active employee(s) are assigned. Transfer them first.`, 'error'); return; } }
        if (await UI.confirm(`${deact ? 'Deactivate' : 'Activate'} ${d.title.toLowerCase()} <b>${U.esc(r.name || r.code)}</b>?`, { danger: deact })) { r.status = deact ? 'Inactive' : 'Active'; DB.save(d.table); App.audit(d.title, r.id, r.status); UI.toast(d.title + ' ' + r.status.toLowerCase()); this.renderTab(box, tab); } }
    };
  },
  hierarchy(box) {
    const cos = Org.companies().filter(c => Perm.scopeIds().includes(c.id));
    const empNode = (e, depth) => {
      const reps = EmployeeService.all().filter(x => x.managerId === e.id && EmployeeService.isActive(x));
      return `<li class="${depth > 0 ? 'closed' : ''}"><span class="node" data-tg>${reps.length ? `<span class="tg">${UI.ic('chevron-right')}</span>` : '<span class="tg"></span>'}${UI.avatar(e.name)}<span><b>${U.esc(e.name)}</b> <span class="xs muted">${e.id}</span><br><span class="xs muted">${U.esc(Org.dgname(e.desigId))} · ${U.esc(Org.lcity(e.locationId))}</span></span>${reps.length ? `<span class="badge b-gray">${reps.length}</span>` : ''}<a class="btn btn-xs btn-ghost" href="#/employees/${e.id}" title="Open profile">${UI.ic('external-link')}</a></span>${reps.length ? `<ul>${reps.map(r => empNode(r, depth + 1)).join('')}</ul>` : ''}</li>`;
    };
    const coNode = c => {
      const hr = DB.all('users').find(u => u.role === 'COMPANY_HR' && u.companyId === c.id);
      const depts = Org.depts(c.id);
      return `<li><span class="node co" data-tg><span class="tg">${UI.ic('chevron-right')}</span>${UI.ic('building-2')} ${U.esc(c.displayName)} HR <span class="xs muted">${hr ? '· ' + U.esc(hr.name) : ''}</span></span><ul>${depts.map(d => {
        const head = d.headId && EmployeeService.get(d.headId);
        const n = EmployeeService.all().filter(e => e.deptId === d.id && EmployeeService.isActive(e)).length;
        return `<li class="closed"><span class="node" data-tg><span class="tg">${UI.ic('chevron-right')}</span>${UI.ic('network')} <b>${U.esc(d.name)}</b> <span class="badge b-blue">${n}</span></span><ul>${head ? empNode(head, 0) : '<li class="muted small">No head assigned</li>'}${EmployeeService.all().filter(e => e.deptId === d.id && EmployeeService.isActive(e) && e.id !== d.headId && (!e.managerId || EmployeeService.get(e.managerId).deptId !== d.id)).map(e => empNode(e, 1)).join('')}</ul></li>`;
      }).join('')}</ul></li>`;
    };
    box.innerHTML = UI.card('Reporting Hierarchy', `<div class="tree"><ul><li><span class="node grp" data-tg><span class="tg">${UI.ic('chevron-down')}</span>${UI.ic('landmark')} Laila Group – Group HR</span><ul>${cos.map(coNode).join('')}</ul></li></ul></div>`,
      `<button class="btn btn-sm" data-exp>${UI.ic('unfold-vertical')} Expand all</button><button class="btn btn-sm" data-col>${UI.ic('fold-vertical')} Collapse</button>`);
    UI.icons();
    box.onclick = e => {
      if (e.target.closest('[data-exp]')) box.querySelectorAll('.tree li').forEach(l => l.classList.remove('closed'));
      if (e.target.closest('[data-col]')) box.querySelectorAll('.tree li li').forEach(l => l.classList.add('closed'));
      const n = e.target.closest('[data-tg]'); if (n && !e.target.closest('a')) n.parentElement.classList.toggle('closed');
    };
  }
};
