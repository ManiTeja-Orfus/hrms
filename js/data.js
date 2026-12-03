/* ===== Sample data (seeded once into browser storage). Use "Reset demo data" in the profile menu to re-seed. ===== */
const REF = {
  deptNames: { ENG: 'Engineering', HR: 'Human Resources', FIN: 'Finance', SAL: 'Sales', MKT: 'Marketing', IT: 'IT', ADM: 'Administration', PRJ: 'Projects', OPS: 'Operations', PRC: 'Procurement', QA: 'Quality', PRD: 'Production' },
  desigs: {
    ENG: [['SE', 'Software Engineer', 'L2'], ['SSE', 'Senior Software Engineer', 'L3'], ['TL', 'Tech Lead', 'L4'], ['EM', 'Engineering Manager', 'L5']],
    HR: [['HRE', 'HR Executive', 'L2'], ['HRM', 'HR Manager', 'L4']], FIN: [['AE', 'Accounts Executive', 'L2'], ['FM', 'Finance Manager', 'L4']],
    SAL: [['SE', 'Sales Executive', 'L2'], ['ASM', 'Area Sales Manager', 'L4']], MKT: [['ME', 'Marketing Executive', 'L2'], ['MM', 'Marketing Manager', 'L4']],
    IT: [['ITS', 'IT Support Engineer', 'L2'], ['ITM', 'IT Manager', 'L4']], ADM: [['AE', 'Admin Executive', 'L2'], ['AM', 'Admin Manager', 'L4']],
    PRJ: [['SE', 'Site Engineer', 'L2'], ['PE', 'Project Engineer', 'L3'], ['PM', 'Project Manager', 'L5']], OPS: [['OE', 'Operations Executive', 'L2'], ['OM', 'Operations Manager', 'L4']],
    PRC: [['PCE', 'Procurement Executive', 'L2'], ['PCM', 'Procurement Manager', 'L4']], QA: [['QI', 'Quality Inspector', 'L2'], ['QM', 'Quality Manager', 'L4']],
    PRD: [['PS', 'Production Supervisor', 'L2'], ['PLM', 'Plant Manager', 'L5']]
  },
  gradeGross: { L2: 30000, L3: 55000, L4: 85000, L5: 130000 },
  categories: ['Management', 'Staff', 'Worker', 'Trainee'],
  types: ['Permanent', 'Fixed-term Contract', 'Trainee']
};

const Seed = {
  ensure() { const m = DB.getObj('meta', null); if (!m || !m.seeded) this.run(); else this.migrateSettings(); },
  migrateSettings() {
    const merge = (base, current) => {
      if (Array.isArray(base)) return Array.isArray(current) ? current : base;
      if (base && typeof base === 'object') {
        const out = Object.assign({}, base, current || {});
        Object.keys(base).forEach(k => { out[k] = merge(base[k], current && current[k]); });
        return out;
      }
      return current === undefined ? base : current;
    };
    const current = Settings.get();
    const upgraded = merge(this.defaultSettings(), current);
    upgraded.payrollProfiles = (upgraded.payrollProfiles || []).map(x => Object.assign({ locationId: 'ALL' }, x));
    const defaultsByCode = Object.fromEntries(this.defaultSettings().components.map(c => [c.code, c]));
    upgraded.components = (upgraded.components || []).map(c => { const x = Object.assign({ taxTreatment: c.taxable ? 'Taxable' : 'Not taxable', pfWage: false, esiWage: false, bonusWage: false, gratuityWage: false, ctcIncluded: c.type === 'Earning', payslipOrder: 100, effectiveFrom: '2026-04-01' }, defaultsByCode[c.code] || {}, c); if (x.type === 'Deduction') x.type = 'Employee Deduction'; return x; });
    this.defaultSettings().components.filter(c => !upgraded.components.some(x => x.code === c.code)).forEach(c => upgraded.components.push(c));
    const structures = DB.all('structures');
    if (structures.length && !structures.some(s => s.id === 'ORF-25K')) DB.insert('structures', { id: 'ORF-25K', name: 'Orfus ₹25,000 Gross Package', description: 'Orfus / Laila Group reference package from supplied CTC breakup', companyId: 'ORF', monthlyGross: 25000, ctcMonthly: 29010, ctcAnnual: 348100, componentRules: [{ code: 'BASIC', method: 'fixed', value: 13000 }, { code: 'HRA', method: 'fixed', value: 7500 }, { code: 'CONV', method: 'fixed', value: 4500 }], employerBenefits: [{ code: 'PF', name: 'Employer PF', monthly: 1560, annual: 18720 }, { code: 'ESI', name: 'Employer ESI', monthly: 423, annual: 5076 }, { code: 'BONUS', name: 'Bonus / Ex-gratia', monthly: 1400, annual: 16800 }, { code: 'GRATUITY', name: 'Gratuity', monthly: 625, annual: 7504 }], appliesTo: 'Staff', status: 'Active' });
    if (JSON.stringify(current) !== JSON.stringify(upgraded)) Settings.save(upgraded);
  },
  run() {
    DB.reset();
    DB.setObj('meta', { demoDate: '2026-12-31', seeded: true, version: 1 });
    DB.setObj('seq', { TRF: 20, ONB: 10, EXT: 10, FNF: 5, SAL: 500, ASG: 500, EML: 100, BIO: 100, LTR: 10 });
    const SYS = { name: 'System' }; App.user = App.user || { name: 'System', role: 'GROUP_HR' };
    const T = U.today(); const rnd = U.rng(20261231);
    const pick = a => a[Math.floor(rnd() * a.length)];
    const rDate = (a, b) => U.addDays(a, Math.floor(rnd() * U.diff(a, b)));

    const companies = [
      { id: 'ORF', code: 'ORF', name: 'Orfus', displayName: 'Orfus', description: 'Technology and business operations', status: 'Active', address: 'Vijayawada, Andhra Pradesh', phone: '+91 866 000 1100', email: 'hr@orfus.in', emailDomain: 'orfus.in' },
      { id: 'LIN', code: 'LIN', name: 'Laila Infra', displayName: 'Laila Infra', description: 'Infrastructure and related operations', status: 'Active', address: 'Vijayawada, Andhra Pradesh', phone: '+91 866 000 2200', email: 'hr@lailainfra.in', emailDomain: 'lailainfra.in' },
      { id: 'NUT', code: 'NUT', name: 'Nutra', displayName: 'Nutra', description: 'Nutrition and related business operations', status: 'Active', address: 'Guntur, Andhra Pradesh', phone: '+91 863 000 3300', email: 'hr@nutra.in', emailDomain: 'nutra.in' }
    ];
    const deptCodes = { ORF: ['ENG', 'HR', 'FIN', 'SAL', 'MKT', 'IT', 'ADM'], LIN: ['PRJ', 'OPS', 'FIN', 'HR', 'PRC', 'ADM', 'QA'], NUT: ['PRD', 'QA', 'SAL', 'HR', 'FIN', 'MKT', 'OPS'] };
    const departments = []; Object.entries(deptCodes).forEach(([c, codes]) => codes.forEach(dc => departments.push({ id: c + '-' + dc, code: dc, name: REF.deptNames[dc], companyId: c, headId: null, status: 'Active' })));
    const designations = []; Object.entries(REF.desigs).forEach(([dc, arr]) => arr.forEach(([code, name, grade]) => designations.push({ id: dc + '-' + code, code: dc + '-' + code, name, deptCode: dc, grade, status: 'Active' })));
    const L = (id, name, companyId, address, city, state) => ({ id, code: id, name, companyId, address, city, state, status: 'Active' });
    const locations = [
      L('ORF-VJA', 'Vijayawada Office', 'ORF', 'Benz Circle', 'Vijayawada', 'Andhra Pradesh'), L('ORF-HYD', 'Hyderabad Office', 'ORF', 'HITEC City', 'Hyderabad', 'Telangana'), L('ORF-BLR', 'Bengaluru Office', 'ORF', 'Whitefield', 'Bengaluru', 'Karnataka'),
      L('LIN-VJA', 'Vijayawada Head Office', 'LIN', 'MG Road', 'Vijayawada', 'Andhra Pradesh'), L('LIN-VSP', 'Visakhapatnam Project Site', 'LIN', 'Gajuwaka', 'Visakhapatnam', 'Andhra Pradesh'), L('LIN-HYD', 'Hyderabad Project Site', 'LIN', 'Gachibowli', 'Hyderabad', 'Telangana'),
      L('NUT-GNT', 'Guntur Plant', 'NUT', 'Auto Nagar', 'Guntur', 'Andhra Pradesh'), L('NUT-HYD', 'Hyderabad Office', 'NUT', 'Begumpet', 'Hyderabad', 'Telangana'), L('NUT-CHN', 'Chennai Depot', 'NUT', 'Ambattur', 'Chennai', 'Tamil Nadu')];
    const locIdx = { ORF: ['ORF-VJA', 'ORF-HYD', 'ORF-BLR'], LIN: ['LIN-VJA', 'LIN-VSP', 'LIN-HYD'], NUT: ['NUT-GNT', 'NUT-HYD', 'NUT-CHN'] };
    const shifts = [
      { id: 'GEN', code: 'GEN', name: 'General Shift', start: '09:30', end: '18:30', grace: 10, status: 'Active' },
      { id: 'MOR', code: 'MOR', name: 'Morning Shift', start: '06:00', end: '14:00', grace: 5, status: 'Active' },
      { id: 'EVE', code: 'EVE', name: 'Evening Shift', start: '14:00', end: '22:00', grace: 5, status: 'Active' },
      { id: 'SITE', code: 'SITE', name: 'Site Shift', start: '08:00', end: '17:00', grace: 15, status: 'Active' }];
    const devices = [];
    locations.forEach((l, i) => {
      devices.push({ id: 'MTX-' + l.id + '-01', name: 'Matrix COSEC ARGO FOE', model: 'COSEC ARGO FOE212', locationId: l.id, companyId: l.companyId, ip: `10.${10 + i}.1.21`, status: 'Online', lastHeartbeat: T + 'T09:12:00' });
      if (i % 2 === 1) devices.push({ id: 'MTX-' + l.id + '-02', name: 'Matrix COSEC VEGA FAX', model: 'COSEC VEGA FAX', locationId: l.id, companyId: l.companyId, ip: `10.${10 + i}.1.22`, status: l.id === 'LIN-VSP' ? 'Offline' : 'Online', lastHeartbeat: l.id === 'LIN-VSP' ? '2026-12-28T17:40:00' : T + 'T09:10:00' });
    });
    DB.replace('companies', companies); DB.replace('departments', departments); DB.replace('designations', designations);
    DB.replace('locations', locations); DB.replace('shifts', shifts); DB.replace('devices', devices);
    DB.replace('structures', [
      { id: 'ORF-25K', name: 'Orfus ₹25,000 Gross Package', description: 'Orfus / Laila Group reference package from supplied CTC breakup', companyId: 'ORF', monthlyGross: 25000, ctcMonthly: 29010, ctcAnnual: 348100, componentRules: [{ code: 'BASIC', method: 'fixed', value: 13000 }, { code: 'HRA', method: 'fixed', value: 7500 }, { code: 'CONV', method: 'fixed', value: 4500 }], employerBenefits: [{ code: 'PF', name: 'Employer PF', monthly: 1560, annual: 18720 }, { code: 'ESI', name: 'Employer ESI', monthly: 423, annual: 5076 }, { code: 'BONUS', name: 'Bonus / Ex-gratia', monthly: 1400, annual: 16800 }, { code: 'GRATUITY', name: 'Gratuity', monthly: 625, annual: 7504 }], appliesTo: 'Staff', status: 'Active' },
      { id: 'STD', name: 'Standard Staff Structure', description: 'Basic 50% of gross, HRA 40% of basic', basicPct: 50, hraPct: 40, otherFixed: 1600, appliesTo: 'Staff', status: 'Active' },
      { id: 'MGT', name: 'Management Structure', description: 'Basic 40% of gross, HRA 50% of basic', basicPct: 40, hraPct: 50, otherFixed: 3000, appliesTo: 'Management', status: 'Active' },
      { id: 'WRK', name: 'Plant Worker Structure', description: 'Basic 60% of gross, HRA 20% of basic', basicPct: 60, hraPct: 20, otherFixed: 1000, appliesTo: 'Worker', status: 'Active' },
      { id: 'TRN', name: 'Trainee Stipend Structure', description: 'Basic 70% of gross, HRA 20% of basic', basicPct: 70, hraPct: 20, otherFixed: 0, appliesTo: 'Trainee', status: 'Active' }]);
    Settings.save(this.defaultSettings());

    /* ---- Employees ---- */
    const specs = {
      ORF: 'ENG.EM.0 ENG.TL.0 ENG.SSE.1 ENG.SE.0 ENG.SE.1 ENG.SE.0 HR.HRM.0 HR.HRE.0 FIN.FM.0 FIN.AE.0 SAL.ASM.1 SAL.SE.1 SAL.SE.0 MKT.MM.2 MKT.ME.2 IT.ITM.0 IT.ITS.1 ADM.AE.0',
      LIN: 'PRJ.PM.0 PRJ.PE.1 PRJ.SE.1 PRJ.SE.2 PRJ.SE.1 OPS.OM.0 OPS.OE.1 OPS.OE.2 FIN.FM.0 FIN.AE.0 HR.HRM.0 HR.HRE.1 PRC.PCM.0 PRC.PCE.0 ADM.AM.0 QA.QM.1 QA.QI.1',
      NUT: 'PRD.PLM.0 PRD.PS.0 PRD.PS.0 PRD.PS.0 QA.QM.0 QA.QI.0 QA.QI.0 SAL.ASM.1 SAL.SE.1 SAL.SE.2 SAL.SE.2 HR.HRM.1 HR.HRE.0 FIN.FM.1 FIN.AE.1 MKT.MM.1 MKT.ME.1 OPS.OE.2'
    };
    const NAMES = ('Srinivas Rao M,Lakshmi Prasanna F,Karthik Reddy M,Praveen Kumar M,Anjali Reddy F,Nikhil Varma M,Divya Sri F,Sai Krishna M,Rahul Sharma M,Priya Sharma F,' +
      'Venkatesh Naidu M,Sravani Devi F,Anil Babu M,Kavya Nair F,Suresh Patnaik M,Swathi Reddy F,Mahesh Goud M,Meena Kumari F,Kiran Kumar M,Harika Rao F,' +
      'Rohit Menon M,Neha Gupta F,Vamsi Krishna M,Pooja Verma F,Harsha Vardhan M,Sowmya Rani F,Ramesh Babu M,Bhavana Reddy F,Sandeep Yadav M,Keerthi Sree F,' +
      'Ajay Chandra M,Ramya Krishna F,Prakash Raju M,Sneha Patil F,Naveen Chandra M,Aishwarya Menon F,Gopal Krishna M,Sindhu Priya F,Deepak Jain M,Madhavi Latha F,' +
      'Siddharth Rao M,Nandini Rao F,Manoj Kumar M,Revathi Devi F,Vivek Anand M,Shalini Iyer F,Tarun Teja M,Tejaswini Rao F,Chaitanya Varma M,Bharath Kumar M,' +
      'Lokesh Reddy M,Rajesh Iyer M,Arvind Swamy M').split(',');
    const OV = {
      'ORF-1': { join: '2018-06-11' }, 'ORF-2': { join: '2020-02-10' }, 'ORF-3': { join: '2021-07-12' }, 'ORF-5': { join: '2026-11-03' }, 'ORF-6': { join: '2017-03-01' },
      'ORF-9': { join: '2019-08-01' }, 'ORF-12': { join: '2026-12-01', bio: 'Requested' }, 'ORF-17': { category: 'Trainee', type: 'Trainee', join: '2026-09-14' },
      'LIN-4': { join: '2026-08-17', noSalary: true }, 'LIN-15': { type: 'Fixed-term Contract' }, 'LIN-10': { join: '2016-11-01' },
      'NUT-10': { noBank: true }, 'NUT-17': { join: '2026-07-01' }, 'NUT-11': { join: '2018-01-08' }
    };
    const banks = [['State Bank of India', 'SBIN0'], ['HDFC Bank', 'HDFC0'], ['ICICI Bank', 'ICIC0'], ['Axis Bank', 'UTIB0'], ['Union Bank of India', 'UBIN0']];
    const emps = []; const heads = {}; let ni = 0; const asg = []; const sals = [];
    Object.keys(specs).forEach(c => specs[c].split(' ').forEach((s, i) => {
      const [dc, dg, li] = s.split('.'); const [fn, ln, g] = NAMES[ni++].split(' ');
      const deptId = c + '-' + dc; const desig = designations.find(d => d.id === dc + '-' + dg);
      const isHead = !heads[deptId]; const id = c + (1001 + i); if (isHead) heads[deptId] = id;
      const o = OV[c + '-' + i] || {}; const loc = locations.find(l => l.id === locIdx[c][+li]);
      const join = o.join || (isHead ? rDate('2015-04-01', '2019-12-31') : rDate('2019-01-01', '2026-05-31'));
      const grade = desig.grade;
      let category = o.category || (['L4', 'L5'].includes(grade) ? 'Management' : (c === 'NUT' && ['PRD-PS', 'QA-QI'].includes(desig.id) ? 'Worker' : 'Staff'));
      const probEnd = U.addMonths(join, 6);
      const shiftId = c === 'NUT' && ['PRD', 'QA'].includes(dc) ? (i % 2 ? 'MOR' : 'EVE') : (c === 'LIN' && ['PRJ', 'OPS'].includes(dc) ? 'SITE' : 'GEN');
      const bk = pick(banks); const dom = companies.find(x => x.id === c).emailDomain;
      const e = {
        id, companyId: c, firstName: fn, middleName: '', lastName: ln, name: fn + ' ' + ln, gender: g === 'M' ? 'Male' : 'Female', dob: rDate(isHead ? '1975-01-01' : '1985-01-01', isHead ? '1985-12-31' : '2002-06-30'),
        phone: '9' + String(Math.floor(rnd() * 1e9)).padStart(9, '0'), personalEmail: (fn + '.' + ln + Math.floor(rnd() * 90 + 10)).toLowerCase() + '@gmail.com',
        address: { line: `${1 + Math.floor(rnd() * 80)}-${1 + Math.floor(rnd() * 30)}, ${pick(['Gandhi Nagar', 'Ashok Nagar', 'Srinagar Colony', 'Lake View Road', 'Patamata', 'Kukatpally', 'Brodipet', 'Anna Nagar'])}`, city: loc.city, state: loc.state, pin: String(500000 + Math.floor(rnd() * 99999)) },
        emergency: { name: pick(['Ravi', 'Sita', 'Ramana', 'Padma', 'Krishna', 'Uma']) + ' ' + ln, relation: pick(['Spouse', 'Father', 'Mother', 'Brother']), phone: '9' + String(Math.floor(rnd() * 1e9)).padStart(9, '0') },
        deptId, desigId: desig.id, locationId: loc.id, managerId: isHead ? null : heads[deptId], shiftId, joinDate: join, category, type: o.type || 'Permanent',
        probationMonths: 6, probationEnd: probEnd, confirmationDate: probEnd <= T ? probEnd : null, status: probEnd > T ? 'Probation' : 'Active',
        companyEmail: `${fn}.${ln}@${dom}`.toLowerCase(), emailStatus: 'Active', bioStatus: o.bio || 'Registered', bioLocationId: loc.id, bioDeviceId: 'MTX-' + loc.id + '-01', bioUserId: String(100000 + U.hash(id) % 899999),
        bank: o.noBank ? { bankName: '', account: '', ifsc: '' } : { bankName: bk[0], account: String(Math.floor(1e10 + rnd() * 9e10)), ifsc: bk[1] + String(Math.floor(100000 + rnd() * 899999)) },
        docs: this.docs(join, id), createdAt: join + 'T10:00:00'
      };
      if (e.bioStatus !== 'Registered') { e.bioDeviceId = 'MTX-' + loc.id + '-01'; }
      emps.push(e);
      asg.push({ id: 'ASG-' + id + '-1', empId: id, companyId: c, deptId, desigId: desig.id, locationId: loc.id, managerId: e.managerId, shiftId, from: join, to: null, status: 'Active', reason: 'Initial assignment (Onboarding)', ref: null });
      if (!o.noSalary) {
        const st = category === 'Management' ? 'MGT' : category === 'Worker' ? 'WRK' : category === 'Trainee' ? 'TRN' : 'STD';
        const gross = Math.round(REF.gradeGross[grade] * (category === 'Trainee' ? 0.6 : (0.9 + rnd() * 0.3)) / 500) * 500;
        if (join < '2025-04-01') {
          const old = Math.round(gross / 1.08 / 500) * 500;
          sals.push(this.sal(id, st, old, join, '2026-03-31', 'Superseded', 'Initial salary (Onboarding)'));
          sals.push(this.sal(id, st, gross, '2026-04-01', null, 'Active', 'Annual increment FY 2026-27', old));
        } else sals.push(this.sal(id, st, gross, join, null, 'Active', 'Initial salary (Onboarding)'));
      }
    }));
    departments.forEach(d => d.headId = heads[d.id] || null);
    DB.replace('departments', departments);
    const E = id => emps.find(e => e.id === id);
    const A = id => asg.find(a => a.empId === id);

    /* Scenario: completed location transfer (ORF1004 Hyderabad → Vijayawada) */
    let a = A('ORF1004'); asg.push(Object.assign({}, a, { id: 'ASG-ORF1004-0', locationId: 'ORF-HYD', to: '2025-05-31', status: 'Closed' })); Object.assign(a, { from: '2025-06-01', reason: 'Location Transfer', ref: 'TRF-2025-0007' });
    /* Scenario: promotion ORF1003 Software Engineer → Senior Software Engineer */
    a = A('ORF1003'); asg.push(Object.assign({}, a, { id: 'ASG-ORF1003-0', desigId: 'ENG-SE', to: '2026-03-31', status: 'Closed' })); Object.assign(a, { from: '2026-04-01', reason: 'Promotion', ref: 'TRF-2026-0003' });
    sals.filter(s => s.empId === 'ORF1003' && s.status === 'Active').forEach(s => { s.reason = 'Promotion – Senior Software Engineer'; });
    /* Scenario: past company transfer ORF1010 Laila Infra → Orfus */
    a = A('ORF1010'); asg.push(Object.assign({}, a, { id: 'ASG-ORF1010-0', companyId: 'LIN', deptId: 'LIN-FIN', desigId: 'FIN-AE', locationId: 'LIN-VJA', managerId: heads['LIN-FIN'], to: '2024-12-31', status: 'Closed' })); Object.assign(a, { from: '2025-01-01', reason: 'Company Transfer', ref: 'TRF-2024-0011' });
    /* Scenario: pending salary revision */
    const cur11 = sals.find(s => s.empId === 'ORF1011' && s.status === 'Active');
    const pr = this.sal('ORF1011', cur11.structureId, Math.round(cur11.gross * 1.1 / 500) * 500, '2026-12-01', null, 'Pending Approval', 'Mid-year market correction', cur11.gross);
    pr.history = [{ status: 'Pending Approval', by: 'Lakshmi Prasanna', at: '2026-12-18T11:20:00', remarks: 'Revision proposed' }]; sals.push(pr);

    /* Scenario: exits */
    const lin8 = E('LIN1008'); lin8.status = 'Separated'; lin8.separationDate = '2026-10-31'; lin8.emailStatus = 'Deactivated'; lin8.bioStatus = 'Deactivated'; lin8.emailDeactivatedOn = '2026-11-01';
    a = A('LIN1008'); a.to = '2026-10-31'; a.status = 'Closed';
    E('ORF1017').status = 'Notice Period'; E('NUT1016').status = 'Notice Period';
    E('ORF1013').emailStatus = 'Active';
    E('ORF1013').docs.forEach((d, i) => { if (i > 4) d.status = 'Pending Verification'; });
    DB.replace('employees', emps); DB.replace('assignments', asg); DB.replace('salaries', sals);

    /* Users (demo logins) */
    DB.replace('users', [
      { id: 'U1', email: 'group.hr@laila.com', password: 'demo123', name: 'Padmaja Rao', role: 'GROUP_HR', companyId: null, status: 'Active', title: 'Head – Group HR' },
      { id: 'U2', email: 'orfus.hr@laila.com', password: 'demo123', name: E('ORF1007').name, empId: 'ORF1007', role: 'COMPANY_HR', companyId: 'ORF', status: 'Active', title: 'HR Manager, Orfus' },
      { id: 'U3', email: 'infra.hr@laila.com', password: 'demo123', name: E('LIN1011').name, empId: 'LIN1011', role: 'COMPANY_HR', companyId: 'LIN', status: 'Active', title: 'HR Manager, Laila Infra' },
      { id: 'U4', email: 'nutra.hr@laila.com', password: 'demo123', name: E('NUT1012').name, empId: 'NUT1012', role: 'COMPANY_HR', companyId: 'NUT', status: 'Active', title: 'HR Manager, Nutra' },
      { id: 'U5', email: 'hr.exec@laila.com', password: 'demo123', name: E('ORF1008').name, empId: 'ORF1008', role: 'HR_EXECUTIVE', companyId: 'ORF', status: 'Active', title: 'HR Executive, Orfus (no salary access)' }]);

    /* Transfers */
    const tr = (id, empId, from, to, types, eff, status, reason, req, appr, extra) => {
      const h = [{ status: 'Transfer Initiated', by: 'Company HR', at: req + 'T10:15:00', remarks: reason }, { status: 'Pending Review', by: 'Company HR', at: req + 'T10:15:00', remarks: '' }];
      if (['Approved', 'Scheduled', 'Completed'].includes(status)) h.push({ status: 'Approved', by: 'Padmaja Rao', at: appr + 'T15:30:00', remarks: 'Approved' });
      if (status === 'Scheduled') h.push({ status: 'Scheduled', by: 'System', at: appr + 'T15:30:00', remarks: 'Current assignment stays active until ' + U.fd(U.addDays(eff, -1)) });
      if (status === 'Completed') { h.push({ status: 'Effective', by: 'System', at: eff + 'T00:05:00', remarks: 'Assignment switched' }); h.push({ status: 'Completed', by: 'System', at: eff + 'T00:05:00', remarks: 'Employee master updated' }); }
      if (status === 'Rejected') h.push({ status: 'Rejected', by: 'Padmaja Rao', at: appr + 'T12:00:00', remarks: extra && extra.rej || 'Not approved' });
      return Object.assign({ id, empId, empName: E(empId).name, companyId: from.companyId, toCompanyId: to.companyId, from, to, types, templateId: null, effectiveDate: eff, reason, comments: '', docs: [], newSalary: null, initiatedBy: 'Company HR', requestDate: req, status, approvedBy: appr ? 'Padmaja Rao' : null, approvedOn: appr, history: h, letters: [] }, extra || {});
    };
    const snap = id => { const e = E(id); return { companyId: e.companyId, deptId: e.deptId, desigId: e.desigId, locationId: e.locationId, managerId: e.managerId, shiftId: e.shiftId }; };
    const s4 = snap('ORF1004'), s3 = snap('ORF1003'), s10 = snap('ORF1010');
    const transfers = [
      tr('TRF-2025-0007', 'ORF1004', Object.assign({}, s4, { locationId: 'ORF-HYD' }), s4, ['Location Transfer'], '2025-06-01', 'Completed', 'Project requirement at Vijayawada delivery centre', '2025-05-02', '2025-05-09'),
      tr('TRF-2026-0003', 'ORF1003', Object.assign({}, s3, { desigId: 'ENG-SE' }), s3, ['Promotion'], '2026-04-01', 'Completed', 'Annual promotion cycle FY 2026-27', '2026-03-10', '2026-03-18'),
      tr('TRF-2024-0011', 'ORF1010', { companyId: 'LIN', deptId: 'LIN-FIN', desigId: 'FIN-AE', locationId: 'LIN-VJA', managerId: heads['LIN-FIN'], shiftId: 'GEN' }, s10, ['Company Transfer'], '2025-01-01', 'Completed', 'Group finance consolidation – moved to Orfus', '2024-12-02', '2024-12-10'),
      tr('TRF-2026-0014', 'LIN1003', snap('LIN1003'), Object.assign(snap('LIN1003'), { locationId: 'LIN-HYD', managerId: 'LIN1002' }), ['Location Transfer', 'Reporting Manager Change'], '2027-01-15', 'Pending Review', 'Hyderabad site mobilisation', '2026-12-22', null),
      tr('TRF-2026-0012', 'NUT1004', snap('NUT1004'), Object.assign(snap('NUT1004'), { shiftId: 'EVE', locationId: 'NUT-GNT' }), ['Shift Change'], '2027-01-01', 'Scheduled', 'Second-shift production ramp-up', '2026-12-10', '2026-12-15'),
      tr('TRF-2026-0010', 'LIN1014', snap('LIN1014'), Object.assign(snap('LIN1014'), { deptId: 'LIN-ADM', desigId: 'ADM-AE', managerId: heads['LIN-ADM'] }), ['Department Transfer'], '2026-12-01', 'Rejected', 'Employee request – move to Administration', '2026-11-12', '2026-11-18', { rej: 'Procurement backfill not available' }),
      tr('TRF-2026-0015', 'ORF1015', snap('ORF1015'), Object.assign(snap('ORF1015'), { companyId: 'NUT', deptId: 'NUT-MKT', desigId: 'MKT-ME', locationId: 'NUT-HYD', managerId: heads['NUT-MKT'] }), ['Company Transfer'], '2027-02-01', 'Pending Review', 'Nutra brand launch – marketing support', '2026-12-26', null)
    ];
    DB.replace('transfers', transfers);
    DB.replace('transferTemplates', [
      { id: 'TT-DEPT', name: 'Internal Department Transfer', types: ['Department Transfer'], required: ['deptId', 'desigId', 'managerId', 'effectiveDate', 'reason'], editable: ['deptId', 'desigId', 'managerId'], status: 'Active' },
      { id: 'TT-LOC', name: 'Location Transfer', types: ['Location Transfer'], required: ['locationId', 'effectiveDate', 'reason'], editable: ['locationId', 'managerId', 'shiftId'], status: 'Active' },
      { id: 'TT-DESIG', name: 'Designation Change', types: ['Designation Change'], required: ['desigId', 'effectiveDate', 'reason'], editable: ['desigId', 'managerId'], status: 'Active' },
      { id: 'TT-PROMO', name: 'Promotion', types: ['Promotion'], required: ['desigId', 'effectiveDate', 'reason', 'newSalary'], editable: ['desigId', 'managerId', 'newSalary'], status: 'Active' },
      { id: 'TT-COMP', name: 'Company Transfer', types: ['Company Transfer'], required: ['companyId', 'deptId', 'desigId', 'locationId', 'managerId', 'effectiveDate', 'reason'], editable: ['companyId', 'deptId', 'desigId', 'locationId', 'managerId', 'shiftId', 'newSalary'], status: 'Active' }]);

    /* Onboarding */
    const ob = (id, cid, status, p, emp, extra) => {
      const o = OnboardingService.blank(cid); o.id = id; o.status = status; o.createdAt = extra.created + 'T10:00:00'; o.updatedAt = o.createdAt; o.createdBy = 'Company HR';
      Object.assign(o.personal, p); Object.assign(o.employment, emp, { companyId: cid });
      const st = DB.find('structures', emp.category === 'Management' ? 'MGT' : 'STD');
      Object.assign(o.financial, { structureId: st.id, gross: extra.gross, bankName: 'HDFC Bank', account: '50100' + Math.floor(1e6 + rnd() * 9e6), ifsc: 'HDFC0001234' });
      o.docs = OnboardingService.DOCS.filter((d, i) => i < (extra.docs ?? 7)).map(d => ({ id: U.uid('DOC'), type: d.type, category: d.category, name: d.type.toLowerCase().replace(/ /g, '_') + '.pdf', size: 180000, uploadedOn: extra.created, status: 'Uploaded' }));
      if (extra.email) o.email = { address: extra.email, status: extra.emailStatus || 'Not Requested' };
      o.history = extra.history || [{ status: 'Draft', by: 'Company HR', at: o.createdAt, remarks: 'Onboarding record created' }];
      if (status !== 'Draft') o.history.push({ status, by: 'Company HR', at: extra.created + 'T16:00:00', remarks: '' });
      Object.assign(o, extra.o || {}); return o;
    };
    DB.replace('onboarding', [
      ob('ONB-2026-0004', 'ORF', 'Pending Approval', { firstName: 'Meghana', lastName: 'Reddy', gender: 'Female', dob: '1999-04-12', phone: '9876501234', personalEmail: 'meghana.r99@gmail.com', address: '12-4, Patamata', city: 'Vijayawada', state: 'Andhra Pradesh', pin: '520010' },
        { deptId: 'ORF-ENG', desigId: 'ENG-SE', locationId: 'ORF-VJA', managerId: 'ORF1001', joinDate: '2027-01-04', category: 'Staff', type: 'Permanent', shiftId: 'GEN', probationMonths: 6 }, { created: '2026-12-18', gross: 42000, email: 'meghana.reddy@orfus.in', emailStatus: 'Not Requested' }),
      ob('ONB-2026-0005', 'LIN', 'Pending Documents', { firstName: 'Ganesh', lastName: 'Kumar', gender: 'Male', dob: '1996-09-02', phone: '9876502345', personalEmail: 'ganesh.k96@gmail.com', address: '7-1, Gajuwaka', city: 'Visakhapatnam', state: 'Andhra Pradesh', pin: '530026' },
        { deptId: 'LIN-PRJ', desigId: 'PRJ-SE', locationId: 'LIN-VSP', managerId: 'LIN1001', joinDate: '2027-01-11', category: 'Staff', type: 'Permanent', shiftId: 'SITE', probationMonths: 6 }, { created: '2026-12-20', gross: 34000, docs: 3 }),
      ob('ONB-2026-0006', 'NUT', 'Draft', { firstName: 'Sunitha', lastName: 'Devi', gender: 'Female', dob: '1998-01-23', phone: '9876503456', personalEmail: 'sunitha.devi@gmail.com', address: 'Brodipet', city: 'Guntur', state: 'Andhra Pradesh', pin: '522002' },
        { deptId: 'NUT-QA', desigId: 'QA-QI', locationId: 'NUT-GNT', managerId: 'NUT1005', joinDate: '2027-01-18', category: 'Worker', type: 'Permanent', shiftId: 'MOR', probationMonths: 6 }, { created: '2026-12-27', gross: 24000, docs: 0, o: { step: 2 } }),
      ob('ONB-2026-0007', 'NUT', 'Pending Verification', { firstName: 'Rakesh', lastName: 'Varma', gender: 'Male', dob: '1994-07-30', phone: '9876504567', personalEmail: 'rakesh.varma94@gmail.com', address: 'Ambattur', city: 'Chennai', state: 'Tamil Nadu', pin: '600053' },
        { deptId: 'NUT-SAL', desigId: 'SAL-SE', locationId: 'NUT-CHN', managerId: 'NUT1008', joinDate: '2027-01-06', category: 'Staff', type: 'Permanent', shiftId: 'GEN', probationMonths: 6 }, { created: '2026-12-15', gross: 31000, email: 'rakesh.varma@nutra.in', emailStatus: 'Provisioned' }),
      ob('ONB-2026-0002', 'ORF', 'Joining Completed', { firstName: 'Kiran', lastName: 'Kumar', gender: 'Male', dob: E('ORF1013').dob, phone: E('ORF1013').phone, personalEmail: E('ORF1013').personalEmail, address: E('ORF1013').address.line, city: 'Vijayawada', state: 'Andhra Pradesh', pin: '520002' },
        { deptId: 'ORF-SAL', desigId: 'SAL-SE', locationId: 'ORF-VJA', managerId: 'ORF1011', joinDate: '2026-12-01', category: 'Staff', type: 'Permanent', shiftId: 'GEN', probationMonths: 6 }, { created: '2026-11-10', gross: 30000, email: E('ORF1013').companyEmail, emailStatus: 'Provisioned', o: { empId: 'ORF1013', bio: { locationId: 'ORF-VJA', deviceId: 'MTX-ORF-VJA-01', status: 'Requested', reqId: 'BIO-00099' } } }),
      ob('ONB-2026-0001', 'ORF', 'Joining Completed', { firstName: E('ORF1006').firstName, lastName: E('ORF1006').lastName, gender: E('ORF1006').gender, dob: E('ORF1006').dob, phone: E('ORF1006').phone, personalEmail: E('ORF1006').personalEmail, address: E('ORF1006').address.line, city: 'Vijayawada', state: 'Andhra Pradesh', pin: '520002' },
        { deptId: 'ORF-ENG', desigId: 'ENG-SE', locationId: 'ORF-VJA', managerId: 'ORF1001', joinDate: '2026-11-03', category: 'Staff', type: 'Permanent', shiftId: 'GEN', probationMonths: 6 }, { created: '2026-10-12', gross: 36000, email: E('ORF1006').companyEmail, emailStatus: 'Provisioned', o: { empId: 'ORF1006', bio: { locationId: 'ORF-VJA', deviceId: 'MTX-ORF-VJA-01', status: 'Registered' } } }),
      ob('ONB-2026-0003', 'LIN', 'Cancelled', { firstName: 'Imran', lastName: 'Khan', gender: 'Male', dob: '1993-03-15', phone: '9876505678', personalEmail: 'imran.k93@gmail.com', address: 'MG Road', city: 'Vijayawada', state: 'Andhra Pradesh', pin: '520010' },
        { deptId: 'LIN-OPS', desigId: 'OPS-OE', locationId: 'LIN-VJA', managerId: 'LIN1006', joinDate: '2026-12-07', category: 'Staff', type: 'Permanent', shiftId: 'SITE', probationMonths: 6 }, { created: '2026-11-20', gross: 33000 })
    ]);
    DB.replace('emailRequests', [
      { id: 'EML-00098', type: 'Provision', email: E('ORF1013').companyEmail, empId: 'ORF1013', onboardingId: 'ONB-2026-0002', companyId: 'ORF', status: 'Provisioned', attempts: 1, createdAt: '2026-11-25T10:00:00', updatedAt: '2026-11-25T10:02:00', completedAt: '2026-11-25T10:02:00', by: 'Lakshmi Prasanna' },
      { id: 'EML-00097', type: 'Deactivate', email: lin8.companyEmail, empId: 'LIN1008', companyId: 'LIN', status: 'Deactivated', attempts: 1, createdAt: '2026-10-31T18:00:00', updatedAt: '2026-11-01T09:00:00', completedAt: '2026-11-01T09:00:00', by: 'Sowmya Rani', note: 'Exit EXT-2026-0002' },
      { id: 'EML-00099', type: 'Provision', email: 'rakesh.varma@nutra.in', empId: null, onboardingId: 'ONB-2026-0007', companyId: 'NUT', status: 'Provisioned', attempts: 1, createdAt: '2026-12-16T11:00:00', updatedAt: '2026-12-16T11:01:00', completedAt: '2026-12-16T11:01:00', by: 'Nutra HR' }]);
    DB.replace('bioRequests', [
      { id: 'BIO-00099', type: 'Register', empId: 'ORF1013', onboardingId: 'ONB-2026-0002', companyId: 'ORF', locationId: 'ORF-VJA', deviceId: 'MTX-ORF-VJA-01', status: 'Requested', attempts: 0, createdAt: '2026-12-01T09:30:00', updatedAt: '2026-12-01T09:30:00', by: 'Lakshmi Prasanna', remarks: 'Employee to enrol fingerprint at device' },
      { id: 'BIO-00098', type: 'Deactivate', empId: 'LIN1008', companyId: 'LIN', locationId: lin8.locationId, deviceId: 'MTX-' + lin8.locationId + '-01', status: 'Deactivated', attempts: 1, createdAt: '2026-10-31T18:00:00', updatedAt: '2026-11-01T09:00:00', completedAt: '2026-11-01T09:00:00', by: 'Sowmya Rani' }]);

    /* Exits + settlement */
    const ex = (id, empId, stage, rd, nd, plwd, alwd, reason, hist, extra) => Object.assign({ id, empId, empName: E(empId).name, companyId: E(empId).companyId, resignationDate: rd, reason, noticeDays: nd, proposedLWD: plwd, approvedLWD: alwd, comments: '', docs: [{ id: 'D1', type: 'Resignation Letter', name: 'resignation_letter.pdf', size: 92000, uploadedOn: rd }], stage, history: hist.map(h => ({ status: h[0], by: h[1], at: h[2] + 'T11:00:00', remarks: h[3] || '' })), clearance: [], settlementId: null, createdBy: 'Company HR', createdAt: rd + 'T11:00:00' }, extra || {});
    const clr = (st) => ExitService.CLEARANCE.map((d, i) => ({ dept: d, status: st[i], remarks: st[i] === 'Cleared' ? 'No dues' : (st[i] === 'Rejected / Issues Found' ? 'Laptop charger not returned' : ''), updatedAt: st[i] !== 'Pending' ? '2026-12-28T12:00:00' : null, by: st[i] !== 'Pending' ? 'Dept. Admin' : null }));
    DB.replace('exits', [
      ex('EXT-2026-0002', 'LIN1008', 'Separated', '2026-09-01', 60, '2026-10-31', '2026-10-31', 'Better career opportunity', [['Resignation Submitted', 'Sowmya Rani', '2026-09-01'], ['Manager Review', 'Sowmya Rani', '2026-09-02'], ['HR Review', 'Sowmya Rani', '2026-09-03', 'Manager accepted'], ['Notice Period', 'Sowmya Rani', '2026-09-04', 'Approved LWD 31-Oct-2026'], ['Clearance', 'Sowmya Rani', '2026-10-25'], ['Final Settlement', 'Sowmya Rani', '2026-10-31'], ['Exit Approval', 'Sowmya Rani', '2026-11-05'], ['Exit Approved', 'Padmaja Rao', '2026-11-06'], ['Separated', 'Padmaja Rao', '2026-11-06']],
        { clearance: clr(['Cleared', 'Cleared', 'Cleared', 'Cleared', 'Cleared']), settlementId: 'FNF-2026-0001', exitApproved: true, emailReqId: 'EML-00097', bioReqId: 'BIO-00098', separatedOn: '2026-11-06' }),
      ex('EXT-2026-0004', 'ORF1017', 'Notice Period', '2026-12-01', 45, '2027-01-15', '2027-01-15', 'Higher studies', [['Resignation Submitted', 'Lakshmi Prasanna', '2026-12-01'], ['Manager Review', 'Lakshmi Prasanna', '2026-12-02'], ['HR Review', 'Lakshmi Prasanna', '2026-12-03', 'Manager accepted'], ['Notice Period', 'Lakshmi Prasanna', '2026-12-04', 'Approved LWD 15-Jan-2027']]),
      ex('EXT-2026-0005', 'NUT1016', 'Clearance', '2026-11-16', 45, '2026-12-31', '2026-12-31', 'Relocation to another city', [['Resignation Submitted', 'Bhavana Reddy', '2026-11-16'], ['Manager Review', 'Bhavana Reddy', '2026-11-17'], ['HR Review', 'Bhavana Reddy', '2026-11-18'], ['Notice Period', 'Bhavana Reddy', '2026-11-18', 'Approved LWD 31-Dec-2026'], ['Clearance', 'Bhavana Reddy', '2026-12-26']],
        { clearance: clr(['Cleared', 'Pending', 'Cleared', 'Pending', 'Rejected / Issues Found']) }),
      ex('EXT-2026-0006', 'NUT1010', 'Manager Review', '2026-12-22', 30, '2027-01-21', null, 'Personal reasons', [['Resignation Submitted', 'Bhavana Reddy', '2026-12-22'], ['Manager Review', 'Bhavana Reddy', '2026-12-22', 'Forwarded to reporting manager']])
    ]);
    DB.replace('settlements', [{ id: 'FNF-2026-0001', exitId: 'EXT-2026-0002', empId: 'LIN1008', empName: lin8.name, companyId: 'LIN', status: 'Settled',
      earnings: { pendingSalary: 0, unpaidSalary: 0, leaveEncash: 14200, bonus: 0, incentives: 0, arrears: 0, other: 0 }, deductions: { noticeRecovery: 0, advances: 5000, assetRecovery: 0, other: 0 },
      notes: { pendingSalary: 'Oct-2026 salary paid in PR-LIN-202610', leaveEncash: '8 day(s) EL × basic/30', advances: 'Salary advance (Aug-2026) balance' }, basis: {},
      history: [{ status: 'Draft', by: 'Sowmya Rani', at: '2026-10-31T12:00:00' }, { status: 'Pending HR Review', by: 'Sowmya Rani', at: '2026-11-01T12:00:00' }, { status: 'Pending Finance Review', by: 'Sowmya Rani', at: '2026-11-02T12:00:00' }, { status: 'Pending Approval', by: 'Finance', at: '2026-11-03T12:00:00' }, { status: 'Approved', by: 'Padmaja Rao', at: '2026-11-04T12:00:00' }, { status: 'Settled', by: 'Padmaja Rao', at: '2026-11-10T12:00:00', remarks: 'Paid via bank transfer (outside HRMS)' }],
      createdAt: '2026-10-31T12:00:00', createdBy: 'Sowmya Rani' }]);

    /* Integration status */
    DB.setObj('integrations', {
      attendance: { status: 'Connected', lastSync: T + 'T08:15:00', lastSuccess: T + 'T08:15:00', lastFailure: '2026-12-29T08:15:00', lastError: 'Device MTX-LIN-VSP-02 unreachable (timeout after 30s)', records: 104, failed: 2, log: [{ at: T + 'T08:15:00', status: 'Success', records: 104, failed: 2, msg: '2 record(s) skipped – unmapped employee code' }, { at: '2026-12-30T08:15:00', status: 'Success', records: 104, failed: 0, msg: 'Completed' }, { at: '2026-12-29T08:15:00', status: 'Failed', records: 0, failed: 0, msg: 'Device MTX-LIN-VSP-02 unreachable (timeout after 30s)' }] },
      leave: { status: 'Connected', lastSync: T + 'T08:30:00', lastSuccess: T + 'T08:30:00', lastFailure: '2026-12-20T08:30:00', lastError: 'Connection timed out after 30s (leave.laila.internal)', records: 312, failed: 0, log: [{ at: T + 'T08:30:00', status: 'Success', records: 312, failed: 0, msg: 'Completed' }, { at: '2026-12-20T08:30:00', status: 'Failed', records: 0, failed: 0, msg: 'Connection timed out after 30s (leave.laila.internal)' }] },
      pms: { status: 'Not Connected', lastSync: null, records: 0, log: [] },
      email: { status: 'Connected', lastSync: T + 'T07:00:00' }, biometric: { status: 'Connected', lastSync: T + 'T07:00:00' }
    });

    /* Payroll runs (Oct + Nov). Calculated with the same engine, then frozen. */
    const runs = [];
    [[10, ['ORF', 'LIN', 'NUT'], 'Finalized'], [11, ['ORF'], 'Finalized'], [11, ['LIN'], 'Pending Approval'], [11, ['NUT'], 'Review']].forEach(([m, cs, status]) => cs.forEach(cid => {
      const run = { id: `PR-${cid}-2026${U.pad(m)}`, companyId: cid, month: m, year: 2026, period: { from: U.monthStart(2026, m), to: U.monthEnd(2026, m) }, category: 'All', selection: 'All', status: 'Draft', lines: [], adjustments: {}, createdBy: 'Company HR', createdAt: `2026-${U.pad(m + 1)}-02T10:00:00`, history: [], fy: '2026-27' };
      DB.insert('payrolls', run); PayrollService.buildLines(run);
      run.lines.forEach(l => { if (l.exceptions.some(x => x.severity === 'Critical')) { l.hold = true; l.holdReason = 'Critical input missing – held at review'; } });
      const H = (s, d) => run.history.push({ status: s, by: s === 'Approved' || s === 'Finalized' ? 'Padmaja Rao' : 'Company HR', at: `2026-${U.pad(m + 1)}-${d}T11:00:00`, remarks: '' });
      H('Draft', '02'); H('Processing', '02'); H('Review', '02');
      if (status !== 'Review') H('Pending Approval', '03');
      if (status === 'Finalized') { H('Approved', '04'); H('Finalized', '05'); run.locked = true; run.finalizedAt = `2026-${U.pad(m + 1)}-05T11:00:00`; run.approvedBy = 'Padmaja Rao'; run.payslipsGenerated = true; run.snapshot = { takenAt: run.finalizedAt, totals: PayrollService.totals(run) }; }
      run.status = status; DB.save('payrolls');
    }));

    DB.replace('notifications', [
      { id: 'N1', text: 'Transfer TRF-2026-0015 (company transfer Orfus → Nutra) awaiting Group HR review', link: '#/transfers/TRF-2026-0015', companyId: 'ORF', at: '2026-12-26T10:20:00', read: false },
      { id: 'N2', text: 'Payroll PR-LIN-202611 submitted for approval', link: '#/payroll/PR-LIN-202611', companyId: 'LIN', at: '2026-12-03T11:00:00', read: false },
      { id: 'N3', text: 'Onboarding ONB-2026-0004 (Meghana Reddy) pending approval', link: '#/onboarding/ONB-2026-0004', companyId: 'ORF', at: '2026-12-18T16:00:00', read: false },
      { id: 'N4', text: 'Biometric registration pending for ORF1013 (joined 01-Dec-2026)', link: '#/employees/ORF1013?tab=access', companyId: 'ORF', at: '2026-12-02T09:00:00', read: false },
      { id: 'N5', text: 'Resignation recorded for ' + E('NUT1010').name, link: '#/exit/EXT-2026-0006', companyId: 'NUT', at: '2026-12-22T11:00:00', read: true }]);
    DB.replace('audit', [{ id: 'AU1', entity: 'System', entityId: '-', action: 'Demo data seeded', detail: 'Initial sample data', by: 'System', at: U.now() }]);
    if (App.user && App.user.name === 'System') App.user = null;
  },
  sal(empId, st, gross, from, to, status, reason, prev) {
    return { id: 'SAL-' + empId + '-' + from, empId, structureId: st, gross, components: SalaryService.breakdown(st, gross), effectiveFrom: from, effectiveTo: to, status, reason, prevGross: prev || null, revisionPct: prev ? Math.round((gross - prev) / prev * 1000) / 10 : null, createdBy: 'System', createdAt: from + 'T09:00:00', approvedBy: status === 'Pending Approval' ? null : 'Padmaja Rao', approvedOn: from, history: [] };
  },
  docs(join, id) {
    const list = [['Aadhaar Card', 'Identity'], ['PAN Card', 'Identity'], ['Address Proof', 'Address Proof'], ['Highest Qualification Certificate', 'Educational'], ['Appointment Letter', 'Employment'], ['Passport Photo', 'Other']];
    if (join <= U.addMonths(U.today(), -6)) list.push(['Confirmation Letter', 'Employment']);
    return list.map(([type, category], i) => ({ id: id + '-D' + i, type, category, name: type.toLowerCase().replace(/ /g, '_') + (type === 'Passport Photo' ? '.jpg' : '.pdf'), size: 120000 + i * 21000, uploadedOn: join, status: 'Verified', verifiedBy: 'HR', verifiedOn: join }));
  },
  defaultSettings() {
    return {
      workflow: { companyHrApproveOnboarding: true, companyHrApproveTransfers: true, companyHrApproveExit: false, payrollApprover: 'GROUP_HR', transferSteps: ['Company HR initiates', 'Group HR reviews (company transfers)', 'Approval', 'Scheduled → Effective'], settlementSteps: ['HR Review', 'Finance Review', 'Group HR Approval'] },
      empId: { ORF: { prefix: 'ORF', digits: 4, next: 1019 }, LIN: { prefix: 'LIN', digits: 4, next: 1018 }, NUT: { prefix: 'NUT', digits: 4, next: 1019 } },
      emailDomains: { ORF: 'orfus.in', LIN: 'lailainfra.in', NUT: 'nutra.in' },
      emailFormat: 'first.last',
      categories: REF.categories, types: REF.types,
      leaveTypes: [{ code: 'CL', name: 'Casual Leave', annual: 12, paid: true }, { code: 'SL', name: 'Sick Leave', annual: 12, paid: true }, { code: 'EL', name: 'Earned Leave', annual: 15, paid: true }, { code: 'LOP', name: 'Loss of Pay', annual: 0, paid: false }],
      holidays: [{ date: '2026-08-15', name: 'Independence Day' }, { date: '2026-10-02', name: 'Gandhi Jayanti' }, { date: '2026-10-20', name: 'Dussehra' }, { date: '2026-11-09', name: 'Diwali' }, { date: '2026-12-25', name: 'Christmas' }, { date: '2027-01-01', name: 'New Year' }, { date: '2027-01-14', name: 'Sankranti' }, { date: '2027-01-26', name: 'Republic Day' }],
      payroll: {
        lopBasis: 'CALENDAR', missingPunchAs: 'Present', halfDayLop: 0.5, payDay: 1,
        pf: { enabled: true, employeeRate: 12, employerRate: 12, wageCeiling: 15000, applyCeiling: true },
        esi: { enabled: true, employeeRate: 0.75, employerRate: 3.25, threshold: 21000 },
        pt: { enabled: true, slabs: [{ upto: 15000, amount: 0 }, { upto: 20000, amount: 150 }, { upto: null, amount: 200 }] },
        tds: { enabled: true, rate: 5, annualThreshold: 1000000 }
      },
      payrollProfiles: [
        { id: 'PP-ORF', companyId: 'ORF', locationId: 'ALL', state: 'Andhra Pradesh', pan: '', tan: '', pfCode: '', esiCode: '', ptRegistration: '', lwfRegistration: '', calendarId: 'CAL-MONTHLY', status: 'Draft', effectiveFrom: '2026-04-01', effectiveTo: null },
        { id: 'PP-LIN', companyId: 'LIN', locationId: 'ALL', state: 'Andhra Pradesh', pan: '', tan: '', pfCode: '', esiCode: '', ptRegistration: '', lwfRegistration: '', calendarId: 'CAL-MONTHLY', status: 'Draft', effectiveFrom: '2026-04-01', effectiveTo: null },
        { id: 'PP-NUT', companyId: 'NUT', locationId: 'ALL', state: 'Andhra Pradesh', pan: '', tan: '', pfCode: '', esiCode: '', ptRegistration: '', lwfRegistration: '', calendarId: 'CAL-MONTHLY', status: 'Draft', effectiveFrom: '2026-04-01', effectiveTo: null }
      ],
      payCalendars: [
        { id: 'CAL-MONTHLY', code: 'MONTHLY', name: 'Monthly Calendar', companyId: 'ALL', periodStartDay: 1, payDayOffset: 5, lopBasis: 'CALENDAR', attendanceCutoffDay: 25, status: 'Active', effectiveFrom: '2026-04-01', effectiveTo: null }
      ],
      statutoryRules: [
        { id: 'RULE-PF-DEMO', code: 'PF', name: 'Provident Fund (demo baseline)', jurisdiction: 'India', companyId: 'ALL', employeeRate: 12, employerRate: 12, wageCeiling: 15000, applyCeiling: true, threshold: null, taxYear: '', regime: '', source: 'Prototype baseline; verify before use', status: 'Draft', effectiveFrom: '2026-04-01', effectiveTo: null },
        { id: 'RULE-ESI-DEMO', code: 'ESI', name: 'Employees’ State Insurance (demo baseline)', jurisdiction: 'India', companyId: 'ALL', employeeRate: 0.75, employerRate: 3.25, wageCeiling: null, applyCeiling: false, threshold: 21000, taxYear: '', regime: '', source: 'Prototype baseline; verify before use', status: 'Draft', effectiveFrom: '2026-04-01', effectiveTo: null },
        { id: 'RULE-PT-AP-DEMO', code: 'PT', name: 'Professional Tax (Andhra Pradesh)', jurisdiction: 'Andhra Pradesh', companyId: 'ALL', employeeRate: null, employerRate: null, wageCeiling: null, applyCeiling: false, threshold: null, slabs: [], taxYear: '', regime: '', source: 'Add reviewed state slabs before activation', status: 'Draft', effectiveFrom: '2026-04-01', effectiveTo: null },
        { id: 'RULE-LWF-AP-DEMO', code: 'LWF', name: 'Labour Welfare Fund (Andhra Pradesh)', jurisdiction: 'Andhra Pradesh', companyId: 'ALL', employeeRate: null, employerRate: null, wageCeiling: null, applyCeiling: false, threshold: null, taxYear: '', regime: '', source: 'Confirm applicability and periodicity before activation', status: 'Draft', effectiveFrom: '2026-04-01', effectiveTo: null },
        { id: 'RULE-TDS-2026-DEMO', code: 'TDS', name: 'Salary tax withholding (Tax Year 2026–27)', jurisdiction: 'India', companyId: 'ALL', employeeRate: null, employerRate: null, wageCeiling: null, applyCeiling: false, threshold: null, taxYear: '2026-27', regime: 'Default', source: 'Configure verified annual tax rules and employee declarations', status: 'Draft', effectiveFrom: '2026-04-01', effectiveTo: '2027-03-31' }
      ],
      components: [
        { code: 'BASIC', name: 'Basic', type: 'Earning', calc: 'Structure % of gross', taxable: true, taxTreatment: 'Taxable', pfWage: true, esiWage: true, bonusWage: true, gratuityWage: true, ctcIncluded: true, payslipOrder: 10, effectiveFrom: '2026-04-01', active: true },
        { code: 'HRA', name: 'House Rent Allowance', type: 'Earning', calc: 'Structure-defined amount', taxable: true, taxTreatment: 'Regime dependent', pfWage: false, esiWage: true, bonusWage: false, gratuityWage: false, ctcIncluded: true, payslipOrder: 20, effectiveFrom: '2026-04-01', active: true },
        { code: 'CONV', name: 'Conveyance Allowance', type: 'Earning', calc: 'Structure-defined amount', taxable: true, taxTreatment: 'Configure per applicable rules', pfWage: false, esiWage: true, bonusWage: false, gratuityWage: false, ctcIncluded: true, payslipOrder: 30, effectiveFrom: '2026-04-01', active: true },
        { code: 'SPL', name: 'Special Allowance', type: 'Earning', calc: 'Balancing component', taxable: true, taxTreatment: 'Taxable', pfWage: false, esiWage: true, bonusWage: false, gratuityWage: false, ctcIncluded: true, payslipOrder: 50, effectiveFrom: '2026-04-01', active: true },
        { code: 'OTH', name: 'Other Allowances', type: 'Earning', calc: 'Fixed (structure)', taxable: true, taxTreatment: 'Taxable', pfWage: false, esiWage: true, bonusWage: false, gratuityWage: false, ctcIncluded: true, payslipOrder: 40, effectiveFrom: '2026-04-01', active: true },
        { code: 'BONUS', name: 'Bonus', type: 'Earning', calc: 'Variable – payroll input', taxable: true, taxTreatment: 'Taxable', pfWage: false, esiWage: true, bonusWage: false, gratuityWage: false, ctcIncluded: true, payslipOrder: 60, effectiveFrom: '2026-04-01', active: true },
        { code: 'INC', name: 'Incentives', type: 'Earning', calc: 'Variable – payroll input', taxable: true, taxTreatment: 'Taxable', pfWage: false, esiWage: true, bonusWage: false, gratuityWage: false, ctcIncluded: true, payslipOrder: 70, effectiveFrom: '2026-04-01', active: true },
        { code: 'ARR', name: 'Arrears', type: 'Earning', calc: 'Variable – payroll input', taxable: true, taxTreatment: 'Taxable', pfWage: false, esiWage: true, bonusWage: false, gratuityWage: false, ctcIncluded: true, payslipOrder: 80, effectiveFrom: '2026-04-01', active: true },
        { code: 'PF', name: 'Provident Fund', type: 'Employee Deduction', calc: 'Payroll config (PF)', taxable: false, taxTreatment: 'Pre-tax deduction', pfWage: false, esiWage: false, bonusWage: false, gratuityWage: false, ctcIncluded: false, payslipOrder: 110, effectiveFrom: '2026-04-01', active: true },
        { code: 'ESI', name: 'ESI', type: 'Employee Deduction', calc: 'Payroll config (ESI)', taxable: false, taxTreatment: 'Pre-tax deduction', pfWage: false, esiWage: false, bonusWage: false, gratuityWage: false, ctcIncluded: false, payslipOrder: 120, effectiveFrom: '2026-04-01', active: true },
        { code: 'PT', name: 'Professional Tax', type: 'Employee Deduction', calc: 'Payroll config (PT slabs)', taxable: false, taxTreatment: 'Pre-tax deduction', pfWage: false, esiWage: false, bonusWage: false, gratuityWage: false, ctcIncluded: false, payslipOrder: 130, effectiveFrom: '2026-04-01', active: true },
        { code: 'TDS', name: 'TDS', type: 'Employee Deduction', calc: 'Payroll config (TDS – illustrative flat %)', taxable: false, taxTreatment: 'Withholding', pfWage: false, esiWage: false, bonusWage: false, gratuityWage: false, ctcIncluded: false, payslipOrder: 140, effectiveFrom: '2026-04-01', active: true },
        { code: 'OTHD', name: 'Other Deductions', type: 'Employee Deduction', calc: 'Variable – payroll input', taxable: false, taxTreatment: 'Pre-tax deduction', pfWage: false, esiWage: false, bonusWage: false, gratuityWage: false, ctcIncluded: false, payslipOrder: 150, effectiveFrom: '2026-04-01', active: true }],
      settlement: { encashmentEnabled: true, encashableTypes: ['EL'], encashBasis: 'BASIC', encashDivisor: 30, maxEncashDays: 30, noticeRecoveryEnabled: true, defaultAssetRecovery: 2500 },
      integrations: {
        leave: { name: 'Leave Management Application', baseUrl: 'https://leave.laila.internal/api/v1', auth: 'API Key', apiKey: 'lm_live_••••••••3f2a', interval: 30, enabled: true },
        attendance: { name: 'Matrix COSEC Web API', baseUrl: 'https://cosec.laila.internal/api', auth: 'Basic', apiKey: '••••••••', interval: 15, enabled: true },
        email: { name: 'Mail / Directory platform', baseUrl: 'https://directory.laila.internal/api', auth: 'OAuth 2.0 client credentials', apiKey: '••••••••', interval: 0, enabled: true },
        biometric: { name: 'Matrix COSEC – User Provisioning', baseUrl: 'https://cosec.laila.internal/api/users', auth: 'Basic', apiKey: '••••••••', interval: 0, enabled: true },
        pms: { name: 'PMS Application (future)', baseUrl: 'https://pms.laila.internal/api/v1', auth: 'API Key', apiKey: '', interval: 1440, enabled: false }
      },
      letterTemplate: 'To,\n{{Gender}} {{EmployeeName}}\nEmployee ID: {{EmployeeID}}\n\nSubject: Transfer / Change in Employment Assignment\n\nDear {{EmployeeName}},\n\nWith reference to your current assignment as {{CurrentDesignation}} in the {{CurrentDepartment}} department of {{CurrentCompany}} at {{CurrentLocation}}, we are pleased to inform you that the management has approved a change in your assignment.\n\nWith effect from {{EffectiveDate}}, you will be designated as {{NewDesignation}} in the {{NewDepartment}} department of {{NewCompany}} at {{NewLocation}}, reporting to {{ReportingManager}}.\n\nReason: {{Reason}}.\n\nYour employee ID, continuity of service and all other terms and conditions of employment remain unchanged unless communicated separately. Please complete the hand-over of your current responsibilities before the effective date.\n\nWe wish you continued success in your new role.'
    };
  }
};
