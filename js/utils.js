/* Generic helpers: dates, formatting, deterministic random, downloads. No business logic here. */
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTHS_FULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const PALETTE = ['#e54f38','#3b82f6','#16a34a','#d97706','#7c3aed','#db2777','#64748b','#0f766e','#ea580c','#4f46e5','#65a30d','#be123c'];

const U = {
  pad: n => String(n).padStart(2, '0'),
  iso(d) { return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate()); },
  parse(s) { const p = String(s).slice(0, 10).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); },
  addDays(s, n) { const d = U.parse(s); d.setDate(d.getDate() + n); return U.iso(d); },
  addMonths(s, n) {
    const d = U.parse(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, U.dim(d.getFullYear(), d.getMonth() + 1))); return U.iso(d);
  },
  dim(y, m) { return new Date(y, m, 0).getDate(); },
  diff(a, b) { return Math.round((U.parse(b) - U.parse(a)) / 864e5); },
  ym(y, m) { return y + '-' + U.pad(m); },
  monthStart(y, m) { return `${y}-${U.pad(m)}-01`; },
  monthEnd(y, m) { return `${y}-${U.pad(m)}-${U.pad(U.dim(y, m))}`; },
  monthLabel(y, m) { return MONTHS_FULL[m - 1] + ' ' + y; },
  dow(s) { return U.parse(s).getDay(); },
  fd(s) { if (!s) return '—'; const d = U.parse(String(s).slice(0, 10)); if (isNaN(d)) return '—'; return U.pad(d.getDate()) + '-' + MONTHS[d.getMonth()] + '-' + d.getFullYear(); },
  fdt(ts) { if (!ts) return '—'; return U.fd(ts.slice(0, 10)) + (ts.length > 10 ? ' ' + ts.slice(11, 16) : ''); },
  money(n) { const v = Math.round(Number(n) || 0); return (v < 0 ? '-₹' : '₹') + Math.abs(v).toLocaleString('en-IN'); },
  num(n, d = 0) { return (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: 0 }); },
  esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  uid(p = 'ID') { return p + '-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase(); },
  hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; },
  rng(seed) {
    let a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  },
  /* The prototype runs on a configurable "system date" so future-dated workflows can be demonstrated. */
  today() { const m = DB.getObj('meta', null); return (m && m.demoDate) || '2026-12-31'; },
  now() { const t = new Date(); return U.today() + 'T' + U.pad(t.getHours()) + ':' + U.pad(t.getMinutes()) + ':' + U.pad(t.getSeconds()); },
  initials(n) { return String(n || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase(); },
  sleep(ms) { return new Promise(r => setTimeout(r, ms)); },
  sum(arr, fn) { return arr.reduce((s, x) => s + (fn ? (Number(fn(x)) || 0) : (Number(x) || 0)), 0); },
  sumObj(o) { return Object.values(o || {}).reduce((s, v) => s + (Number(v) || 0), 0); },
  groupCount(arr, fn) { const m = {}; arr.forEach(x => { const k = fn(x); m[k] = (m[k] || 0) + 1; }); return m; },
  fyOf(s) { const d = U.parse(s); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return y + '-' + String(y + 1).slice(2); },
  fyRange(fy) { const y = +fy.slice(0, 4); return [`${y}-04-01`, `${y + 1}-03-31`]; },
  downloadCSV(name, header, rows) {
    const esc = v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const csv = [header, ...rows].map(r => r.map(esc).join(',')).join('\r\n');
    U.downloadBlob(name, new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  },
  downloadBlob(name, blob) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  },
  printHTML(title, html) {
    const w = window.open('', '_blank');
    if (!w) { UI.toast('Please allow pop-ups to print / save as PDF', 'warning'); return; }
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${U.esc(title)}</title><style>${PRINT_CSS}</style></head><body>${html}<script>window.onload=function(){setTimeout(function(){window.print();},200)}<\/script></body></html>`);
    w.document.close();
  },
  parseCSV(text) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(x => String(x).trim() !== '')).map(r => r.map(x => x.replace(/^﻿/, '').trim()));
  }
};

const PRINT_CSS = `body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:28px;font-size:12.5px}
table{border-collapse:collapse;width:100%;margin:8px 0}th,td{border:1px solid #cfd6e3;padding:6px 8px;text-align:left;vertical-align:top}
th{background:#f1f5f9}h1,h2,h3{margin:0 0 6px}.r,.amt{text-align:right}.muted{color:#666}
.hdr{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #e54f38;padding-bottom:10px;margin-bottom:16px}
.letter{font-family:Georgia,serif;font-size:14px;line-height:1.65}.lh{display:flex;justify-content:space-between;border-bottom:2px solid #e54f38;padding-bottom:10px;margin-bottom:20px}
.badge{border:1px solid #999;padding:1px 6px;border-radius:8px;font-size:11px}.demo{color:#7e22ce;font-size:11px}`;
