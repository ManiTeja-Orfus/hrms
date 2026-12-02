/* ===== Reusable UI components: badges, cards, modals, toasts, forms, tables, tabs ===== */
const Modules = {};
const UI = {
  icons() { if (window.lucide) lucide.createIcons(); },
  ic(name, cls) { return `<i data-lucide="${name}"${cls ? ` class="${cls}"` : ''}></i>`; },
  statusClass(s) {
    s = String(s || '').toLowerCase();
    if (/inactive|not connected|not eligible|not requested|n\/a|withdrawn/.test(s)) return 'b-gray';
    if (/reject|fail|absent|critical|error|cancel|offline|disconnected|issues|missing bank|missing salary/.test(s)) return 'b-red';
    if (/pending|draft|review|requested|in progress|processing|notice|probation|scheduled|initiated|half|late|missing|warning|hold|submitted|clearance|enrol|not started|verification|documents|pre-joining|syncing|awaiting|planned|exit approval|final settlement/.test(s)) return 'b-amber';
    if (/separated|closed|superseded|deactivated/.test(s)) return 'b-gray';
    if (/approved|active|completed|registered|provisioned|cleared|present|finalized|paid|success|connected|effective|verified|online|confirmed|settled|uploaded/.test(s)) return 'b-green';
    if (/leave|holiday|weekly off|future|external|wfh|work from home/.test(s)) return 'b-blue';
    return 'b-gray';
  },
  badge(s, cls) { return `<span class="badge ${cls || UI.statusClass(s)}">${U.esc(s || '—')}</span>`; },
  avatar(name, lg) { const c = PALETTE[U.hash(name || '') % PALETTE.length]; return `<span class="avatar${lg ? ' lg' : ''}" style="background:${c}">${U.esc(U.initials(name))}</span>`; },
  emp(e, sub) { if (!e) return '—'; return `<a class="emp-cell" href="#/employees/${e.id}">${UI.avatar(e.name)}<span><span class="nm">${U.esc(e.name)}</span><br><span class="id">${U.esc(sub || e.id)}</span></span></a>`; },
  empById(id, sub) { return UI.emp(EmployeeService.get(id), sub); },
  ext(src) { return `<span class="ext-tag">${UI.ic('plug-zap')} External · ${U.esc(src)}</span>`; },
  hrms() { return `<span class="hrms-tag">${UI.ic('database')} HRMS record</span>`; },
  demo(t) { return `<span class="demo-tag">${UI.ic('flask-conical')} ${U.esc(t || 'Demo data')}</span>`; },
  alert(type, html, icon) { return `<div class="alert a-${type}">${UI.ic(icon || ({ info: 'info', warn: 'alert-triangle', danger: 'octagon-alert', success: 'check-circle-2', ext: 'plug-zap' }[type]))}<div>${html}</div></div>`; },
  page({ title, sub, crumbs = [], actions = '' }) {
    const c = [['Home', '#/'], ...crumbs].map(([l, h], i, a) => i < a.length - 1 || h ? `<a href="${h || '#/'}">${U.esc(l)}</a>` : `<span>${U.esc(l)}</span>`).join(UI.ic('chevron-right', 'xs'));
    return `<div class="page-head"><div><div class="crumbs">${c}</div><h1>${U.esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="page-actions">${actions}</div></div>`;
  },
  card(title, body, actions = '', opts = {}) { return `<div class="card ${opts.cls || ''}"${opts.id ? ` id="${opts.id}"` : ''}>${title ? `<div class="card-h"><h3>${title}</h3><div class="flex flex-wrap">${actions}</div></div>` : ''}<div class="card-b${opts.p0 ? ' p0' : ''}">${body}</div></div>`; },
  stat({ label, value, icon, tone = 'blue', href, sub }) {
    const inner = `<div class="ic">${UI.ic(icon)}</div><div><div class="lbl">${U.esc(label)}</div><div class="val">${value}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
    return href ? `<a class="stat t-${tone}" href="${href}">${inner}</a>` : `<div class="stat t-${tone}">${inner}</div>`;
  },
  empty(text, icon = 'inbox', sub = '') { return `<div class="empty">${UI.ic(icon)}<b>${U.esc(text)}</b>${sub}</div>`; },
  kv(pairs) { return `<div class="kv">${pairs.filter(Boolean).map(([k, v]) => `<div><div class="k">${U.esc(k)}</div><div class="v">${v === undefined || v === null || v === '' ? '—' : v}</div></div>`).join('')}</div>`; },
  tabs(list, active) { return `<div class="tabs">${list.map(t => `<button class="tab${t.id === active ? ' active' : ''}" data-tab="${t.id}">${t.icon ? UI.ic(t.icon) : ''}${U.esc(t.label)}${t.count != null ? ` <span class="cnt">${t.count}</span>` : ''}</button>`).join('')}</div>`; },
  stepper(steps, cur, opts = {}) {
    const ci = typeof cur === 'number' ? cur : steps.indexOf(cur);
    return `<div class="stepper">${steps.map((s, i) => `<div class="step ${i < ci || (opts.allDone && i <= ci) ? 'done' : ''} ${i === ci && !opts.allDone ? (opts.rejected ? 'rej' : 'cur') : ''}"><div class="dot">${i < ci || (opts.allDone && i <= ci) ? UI.ic('check') : (opts.rejected && i === ci ? UI.ic('x') : i + 1)}</div>${U.esc(s)}</div>`).join('')}</div>`;
  },
  timeline(items) {
    if (!items || !items.length) return UI.empty('No history yet', 'history');
    return `<div class="timeline">${items.map(h => `<div class="tl-item ${/reject|cancel|fail|separated/i.test(h.status) ? 'red' : /approved|completed|effective|finalized|cleared|settled|registered|provisioned/i.test(h.status) ? 'green' : 'amber'}"><div class="t">${U.esc(h.status)}</div><div class="d">${U.fdt(h.at)} · ${U.esc(h.by || '')}${h.remarks ? ' — ' + U.esc(h.remarks) : ''}</div></div>`).join('')}</div>`;
  },
  denied(el, msg) {
    el.innerHTML = `<div class="denied"><div class="ic">${UI.ic('shield-alert')}</div><h2>Access restricted</h2><p class="muted">${U.esc(msg || 'Your role does not permit access to this screen.')}</p>
      <p class="small muted">Signed in as <b>${U.esc(App.user.name)}</b> · ${U.esc(Perm.role().label)}${App.user.companyId ? ' · ' + U.esc(Org.cname(App.user.companyId)) : ''}</p><a class="btn btn-primary" href="#/">${UI.ic('home')} Back to dashboard</a></div>`;
    UI.icons();
  },
  syncPanel(meta, key, label) {
    const st = meta.status || 'Unknown'; const dot = st === 'Connected' ? 'sd-green' : st === 'Failed' ? 'sd-red' : st === 'Syncing' ? 'sd-amber' : 'sd-gray';
    return `<div class="sync-panel">
      <div><div class="k">Source system</div><div class="v">${U.esc(label)}</div></div>
      <div><div class="k">Connection status</div><div class="v flex"><span class="status-dot ${dot}"></span>${U.esc(st)}</div></div>
      <div><div class="k">Last sync</div><div class="v">${U.fdt(meta.lastSync)}</div></div>
      <div><div class="k">Last successful sync</div><div class="v">${U.fdt(meta.lastSuccess)}</div></div>
      <div><div class="k">Last failed sync</div><div class="v">${U.fdt(meta.lastFailure)}</div></div>
      <div><div class="k">Records retrieved</div><div class="v">${U.num(meta.records)}</div></div>
      <div><div class="k">Failed records</div><div class="v">${U.num(meta.failed)}</div></div>
    </div>${meta.lastError ? `<div class="small mt12 ${st === 'Failed' ? '' : 'muted'}" style="${st === 'Failed' ? 'color:var(--danger)' : ''}">${UI.ic('alert-circle')} Last error: ${U.esc(meta.lastError)}</div>` : ''}`;
  },
  syncBar(meta, key) {
    const st = meta.status || '—'; const dot = st === 'Connected' ? 'sd-green' : st === 'Failed' ? 'sd-red' : 'sd-amber';
    return `<div class="flex small"><span class="status-dot ${dot}"></span><span>${U.esc(st)} · last synced ${U.fdt(meta.lastSync)}</span><button class="btn btn-sm" data-action="sync-${key}">${UI.ic('refresh-cw')} Sync now</button></div>`;
  },

  /* ---------- Toast ---------- */
  toast(msg, type = 'success') {
    const root = document.getElementById('toast-root'); if (!root) return;
    const t = document.createElement('div'); t.className = 'toast ' + type;
    t.innerHTML = UI.ic({ success: 'check-circle-2', error: 'x-circle', warning: 'alert-triangle', info: 'info' }[type] || 'info') + `<span>${U.esc(msg)}</span>`;
    root.appendChild(t); UI.icons(); setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, 3800);
  },

  /* ---------- Modal ---------- */
  modal({ title, body, size = 'md', buttons = [{ label: 'Close' }], onOpen }) {
    const ov = document.createElement('div'); ov.className = 'modal-ov';
    ov.innerHTML = `<div class="modal ${size}"><div class="modal-h"><h3>${title}</h3><button class="btn btn-ghost btn-icon btn-sm" data-x>${UI.ic('x')}</button></div><div class="modal-b">${body}</div>${buttons.length ? `<div class="modal-f">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-b="${i}">${b.icon ? UI.ic(b.icon) : ''}${U.esc(b.label)}</button>`).join('')}</div>` : ''}</div>`;
    document.getElementById('modal-root').appendChild(ov);
    const m = { el: ov, body: ov.querySelector('.modal-b'), close() { ov.remove(); } };
    ov.addEventListener('mousedown', e => { if (e.target === ov) m.close(); });
    ov.querySelector('[data-x]').onclick = () => m.close();
    ov.querySelectorAll('[data-b]').forEach(btn => btn.onclick = async () => {
      const b = buttons[+btn.dataset.b];
      if (b.action) { btn.disabled = true; let r; try { r = await b.action(m); } catch (err) { UI.toast(err.message, 'error'); r = false; } btn.disabled = false; if (r === false) return; }
      m.close();
    });
    UI.icons(); if (onOpen) onOpen(m); return m;
  },
  closeAll() { const r = document.getElementById('modal-root'); if (r) r.innerHTML = ''; },
  confirm(msg, { title = 'Please confirm', ok = 'Confirm', danger = false } = {}) {
    return new Promise(res => UI.modal({ title, size: 'sm', body: `<p style="margin:0">${msg}</p>`, buttons: [{ label: 'Cancel', action: () => res(false) }, { label: ok, cls: danger ? 'btn-danger-solid' : 'btn-primary', action: () => res(true) }] }));
  },
  prompt({ title, label = 'Comments', required = true, ok = 'Submit', danger = false, placeholder = '', value = '' }) {
    return new Promise(res => UI.modal({ title, size: 'sm', body: `<div class="form-grid">${UI.field({ name: 'v', label, type: 'textarea', required, placeholder, col: 12 }, value)}</div>`,
      buttons: [{ label: 'Cancel', action: () => res(null) }, { label: ok, cls: danger ? 'btn-danger-solid' : 'btn-primary', action: m => { if (!UI.validate(m.body)) return false; res(UI.readForm(m.body).v || ''); } }] }));
  },

  /* ---------- Forms ---------- */
  opts(list, val, placeholder) {
    const o = (list || []).map(x => typeof x === 'object' ? x : { value: x, label: x });
    return (placeholder !== false ? `<option value="">${U.esc(placeholder || 'Select…')}</option>` : '') + o.map(x => `<option value="${U.esc(x.value)}"${String(x.value) === String(val ?? '') ? ' selected' : ''}>${U.esc(x.label)}</option>`).join('');
  },
  field(f, v) {
    const req = f.required ? ' required' : ''; const ro = f.readonly ? ' readonly' : ''; const dis = f.disabled ? ' disabled' : '';
    const attrs = `name="${f.name}"${req}${ro}${dis}${f.pattern ? ` data-pattern="${U.esc(f.pattern)}" data-msg="${U.esc(f.msg || 'Invalid format')}"` : ''}${f.min != null ? ` min="${f.min}"` : ''}${f.max != null ? ` max="${f.max}"` : ''}${f.placeholder ? ` placeholder="${U.esc(f.placeholder)}"` : ''}${f.step ? ` step="${f.step}"` : ''}`;
    let input;
    if (f.type === 'select') input = `<select ${attrs}>${UI.opts(f.options, v, f.placeholder)}</select>`;
    else if (f.type === 'textarea') input = `<textarea ${attrs}>${U.esc(v ?? '')}</textarea>`;
    else if (f.type === 'checkbox') return `<div class="fg c${f.col || 6}"><label class="chk"><input type="checkbox" name="${f.name}"${v ? ' checked' : ''}${dis}> ${U.esc(f.label)}</label>${f.help ? `<div class="help">${f.help}</div>` : ''}</div>`;
    else if (f.type === 'html') return `<div class="fg c${f.col || 6}">${f.label ? `<label>${U.esc(f.label)}</label>` : ''}${f.html}</div>`;
    else input = `<input type="${f.type || 'text'}" ${attrs} value="${U.esc(v ?? '')}">`;
    return `<div class="fg c${f.col || 6}" data-f="${f.name}"><label>${U.esc(f.label)}${f.required ? ' <span class="req">*</span>' : ''}</label>${input}${f.help ? `<div class="help">${f.help}</div>` : ''}<div class="err"></div></div>`;
  },
  form(fields, values = {}) { return `<div class="form-grid">${fields.map(f => f.section ? `<div class="section-title">${f.section}</div>` : UI.field(f, values[f.name])).join('')}</div>`; },
  readForm(el) {
    const o = {}; el.querySelectorAll('[name]').forEach(i => { if (i.type === 'checkbox') o[i.name] = i.checked; else if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; } else if (i.type !== 'file') o[i.name] = i.type === 'number' && i.value !== '' ? Number(i.value) : i.value.trim(); });
    return o;
  },
  validate(el, extra) {
    let ok = true; el.querySelectorAll('.fg.invalid').forEach(f => { f.classList.remove('invalid'); f.querySelector('.err').textContent = ''; });
    const fail = (inp, msg) => { const fg = inp.closest('.fg'); if (fg) { fg.classList.add('invalid'); const e = fg.querySelector('.err'); if (e) e.textContent = msg; } ok = false; };
    el.querySelectorAll('[name]').forEach(i => {
      if (i.disabled || i.type === 'checkbox' || i.type === 'file') return; const v = (i.value || '').trim();
      if (i.required && !v) return fail(i, 'This field is required');
      if (v && i.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return fail(i, 'Enter a valid email');
      if (v && i.dataset.pattern && !new RegExp(i.dataset.pattern).test(v)) return fail(i, i.dataset.msg);
      if (v && i.type === 'number' && i.min !== '' && Number(v) < Number(i.min)) return fail(i, 'Must be at least ' + i.min);
      if (v && i.type === 'number' && i.max !== '' && Number(v) > Number(i.max)) return fail(i, 'Must be at most ' + i.max);
    });
    if (extra) Object.entries(extra(UI.readForm(el)) || {}).forEach(([n, msg]) => { const i = el.querySelector(`[name="${n}"]`); if (i && msg) fail(i, msg); });
    if (!ok) { const f = el.querySelector('.fg.invalid [name]'); if (f) f.focus(); UI.toast('Please correct the highlighted fields', 'error'); }
    return ok;
  },
  /* File picker simulation – keeps small files as data URLs for preview. */
  pickFile(accept = '.pdf,.jpg,.jpeg,.png,.csv,.xlsx') {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept;
      i.onchange = () => { const f = i.files[0]; if (!f) return res(null); const meta = { name: f.name, size: f.size, mime: f.type };
        if (f.size <= 350000 && /image|pdf/.test(f.type)) { const r = new FileReader(); r.onload = () => res(Object.assign(meta, { data: r.result })); r.readAsDataURL(f); } else res(meta); };
      i.click();
    });
  },
  previewDoc(d) {
    let body;
    if (d.data && /^data:image/.test(d.data)) body = `<img src="${d.data}" style="max-width:100%;border-radius:8px">`;
    else if (d.data && /^data:application\/pdf/.test(d.data)) body = `<iframe src="${d.data}" style="width:100%;height:520px;border:0"></iframe>`;
    else body = `<div class="letter" style="text-align:center;padding:60px 30px"><div style="font-size:48px">📄</div><h3>${U.esc(d.type || d.name)}</h3><p class="muted">${U.esc(d.name)} · ${U.num((d.size || 0) / 1024)} KB</p><p class="small muted">Sample document – in production the file is streamed from the document store.</p></div>`;
    UI.modal({ title: 'Preview – ' + U.esc(d.type || d.name), size: 'lg', body });
  }
};

/* ---------- Data table: search, filters, sort, pagination, export ---------- */
class DataTable {
  constructor(el, o) {
    this.el = typeof el === 'string' ? document.querySelector(el) : el;
    this.o = Object.assign({ pageSize: 10, search: true, filters: [], toolbar: '', emptyText: 'No records found', exportName: null, rowClass: null }, o);
    this.s = { q: '', sort: o.sort || null, dir: o.dir || 'asc', page: 1, f: Object.assign({}, o.initial || {}) };
    this.render();
  }
  val(c, r) { return c.value ? c.value(r) : r[c.key]; }
  setRows(rows) { this.o.rows = rows; this.s.page = 1; this.renderBody(); }
  rows() {
    let r = this.o.rows || [];
    const q = this.s.q.toLowerCase();
    if (q) r = r.filter(x => (this.o.searchText ? this.o.searchText(x) : this.o.columns.map(c => this.val(c, x)).join(' ')).toString().toLowerCase().includes(q));
    this.o.filters.forEach(f => { const v = this.s.f[f.key]; if (v !== undefined && v !== '') r = r.filter(x => f.match ? f.match(x, v) : String(f.value ? f.value(x) : x[f.key]) === v); });
    if (this.s.sort) { const c = this.o.columns.find(c => c.key === this.s.sort); if (c) { const d = this.s.dir === 'asc' ? 1 : -1; r = r.slice().sort((a, b) => { const x = c.sortValue ? c.sortValue(a) : this.val(c, a), y = c.sortValue ? c.sortValue(b) : this.val(c, b); return (x > y ? 1 : x < y ? -1 : 0) * d; }); } }
    return r;
  }
  render() {
    const o = this.o;
    const filt = o.filters.map(f => { const opts = f.options || [...new Set((o.rows || []).map(x => f.value ? f.value(x) : x[f.key]))].filter(Boolean).sort().map(v => ({ value: v, label: v })); return f.type === 'date' ? `<input type="date" data-f="${f.key}" title="${U.esc(f.label)}" value="${this.s.f[f.key] || ''}">` : `<select data-f="${f.key}">${UI.opts(opts, this.s.f[f.key], 'All ' + f.label)}</select>`; }).join('');
    this.el.innerHTML = `${o.search || filt || o.toolbar || o.exportName ? `<div class="dt-toolbar">${o.search ? `<div class="dt-search">${UI.ic('search')}<input placeholder="${U.esc(o.searchPlaceholder || 'Search…')}" value="${U.esc(this.s.q)}"></div>` : ''}${filt}<div class="grow"></div>${o.toolbar}${o.exportName ? `<button class="btn btn-sm" data-dt="export">${UI.ic('file-spreadsheet')} Export</button><button class="btn btn-sm" data-dt="print">${UI.ic('printer')} Print</button>` : ''}</div>` : ''}<div class="dt-wrap"><table class="tbl ${o.compact ? 'compact' : ''}"><thead></thead><tbody></tbody>${o.footer ? '<tfoot></tfoot>' : ''}</table></div><div class="dt-foot"></div>`;
    const inp = this.el.querySelector('.dt-search input'); if (inp) inp.oninput = () => { this.s.q = inp.value; this.s.page = 1; this.renderBody(); };
    this.el.querySelectorAll('[data-f]').forEach(s => s.onchange = () => { this.s.f[s.dataset.f] = s.value; this.s.page = 1; this.renderBody(); });
    const ex = this.el.querySelector('[data-dt=export]'); if (ex) ex.onclick = () => this.export();
    const pr = this.el.querySelector('[data-dt=print]'); if (pr) pr.onclick = () => this.print();
    this.renderBody();
  }
  renderBody() {
    const o = this.o; const all = this.rows(); const ps = o.pageSize; const pages = Math.max(1, Math.ceil(all.length / ps));
    if (this.s.page > pages) this.s.page = pages;
    const rows = all.slice((this.s.page - 1) * ps, this.s.page * ps);
    this.el.querySelector('thead').innerHTML = '<tr>' + o.columns.map(c => `<th class="${c.sortable !== false && c.key ? 'sortable' : ''} ${this.s.sort === c.key ? 'sorted' : ''} ${c.cls || ''}" data-k="${c.key || ''}">${U.esc(c.label)}${c.sortable !== false && c.key ? `<span class="sort">${this.s.sort === c.key ? (this.s.dir === 'asc' ? '▲' : '▼') : '↕'}</span>` : ''}</th>`).join('') + '</tr>';
    this.el.querySelector('tbody').innerHTML = rows.length ? rows.map((r, i) => `<tr data-i="${i}" class="${o.rowClick ? 'clickable' : ''} ${o.rowClass ? o.rowClass(r) : ''}">${o.columns.map(c => `<td class="${c.cls || ''}">${c.render ? c.render(r) : U.esc(this.val(c, r) ?? '—')}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${o.columns.length}">${UI.empty(o.emptyText, 'search-x')}</td></tr>`;
    if (o.footer) this.el.querySelector('tfoot').innerHTML = o.footer(all);
    this.el.querySelectorAll('th.sortable').forEach(th => th.onclick = () => { const k = th.dataset.k; if (this.s.sort === k) this.s.dir = this.s.dir === 'asc' ? 'desc' : 'asc'; else { this.s.sort = k; this.s.dir = 'asc'; } this.renderBody(); });
    if (o.rowClick) this.el.querySelectorAll('tbody tr[data-i]').forEach(tr => tr.onclick = e => { if (e.target.closest('a,button,input,select')) return; o.rowClick(rows[+tr.dataset.i]); });
    const from = all.length ? (this.s.page - 1) * ps + 1 : 0, to = Math.min(all.length, this.s.page * ps);
    let pg = ''; if (pages > 1) { pg = `<button data-p="${this.s.page - 1}" ${this.s.page === 1 ? 'disabled' : ''}>‹</button>`; for (let p = 1; p <= pages; p++) { if (pages > 7 && Math.abs(p - this.s.page) > 2 && p !== 1 && p !== pages) { if (Math.abs(p - this.s.page) === 3) pg += '<span>…</span>'; continue; } pg += `<button data-p="${p}" class="${p === this.s.page ? 'on' : ''}">${p}</button>`; } pg += `<button data-p="${this.s.page + 1}" ${this.s.page === pages ? 'disabled' : ''}>›</button>`; }
    this.el.querySelector('.dt-foot').innerHTML = `<span>Showing ${from}–${to} of ${all.length}</span><div class="flex"><div class="pager">${pg}</div><select class="inp" style="height:28px;width:auto" data-ps>${[10, 25, 50, 100].map(n => `<option${n === ps ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`;
    this.el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { this.s.page = +b.dataset.p; this.renderBody(); });
    this.el.querySelector('[data-ps]').onchange = e => { this.o.pageSize = +e.target.value; this.s.page = 1; this.renderBody(); };
    UI.icons();
  }
  exportCols() { return this.o.columns.filter(c => c.key && c.export !== false); }
  export() {
    const cols = this.exportCols();
    U.downloadCSV((this.o.exportName || 'export') + '_' + U.today() + '.csv', cols.map(c => c.label), this.rows().map(r => cols.map(c => c.exportValue ? c.exportValue(r) : this.val(c, r))));
    UI.toast('Exported ' + this.rows().length + ' rows (CSV opens in Excel)');
  }
  print() {
    const cols = this.exportCols();
    U.printHTML(this.o.exportName || 'Report', `<div class="hdr"><div><h2>${U.esc(this.o.printTitle || this.o.exportName || 'Report')}</h2><div class="muted">Laila Group HRMS · ${U.esc(App.state.company === 'ALL' ? 'All Companies' : Org.cname(App.state.company))}</div></div><div class="muted">Generated ${U.fd(U.today())} by ${U.esc(App.user.name)}</div></div>
      <table><tr>${cols.map(c => `<th>${U.esc(c.label)}</th>`).join('')}</tr>${this.rows().map(r => `<tr>${cols.map(c => `<td>${U.esc(c.exportValue ? c.exportValue(r) : this.val(c, r))}</td>`).join('')}</tr>`).join('')}</table>`);
  }
}
