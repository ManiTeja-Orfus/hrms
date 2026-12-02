/* Browser storage + a tiny table-oriented data access layer.
   In the real application, DB.* calls are replaced by REST calls in the service layer. */
const Storage = {
  prefix: 'lg_hrms_v1_',
  get(k, d) { try { const v = localStorage.getItem(this.prefix + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(this.prefix + k, JSON.stringify(v)); } catch (e) { console.warn('Storage write failed', e); if (window.UI) UI.toast('Browser storage is full – large document previews may not be saved', 'warning'); } },
  remove(k) { localStorage.removeItem(this.prefix + k); },
  clearAll() { Object.keys(localStorage).filter(k => k.startsWith(this.prefix)).forEach(k => localStorage.removeItem(k)); }
};

const DB = {
  _t: {}, _o: {},
  all(t) { if (!this._t[t]) this._t[t] = Storage.get('t_' + t, []); return this._t[t]; },
  save(t) { Storage.set('t_' + t, this.all(t)); },
  find(t, id) { return this.all(t).find(r => r.id === id); },
  where(t, fn) { return this.all(t).filter(fn); },
  insert(t, r) { this.all(t).push(r); this.save(t); return r; },
  update(t, id, p) { const r = this.find(t, id); if (!r) return null; Object.assign(r, p); this.save(t); return r; },
  remove(t, id) { const a = this.all(t); const i = a.findIndex(r => r.id === id); if (i >= 0) { a.splice(i, 1); this.save(t); } },
  replace(t, rows) { this._t[t] = rows; this.save(t); },
  getObj(k, d) { if (!(k in this._o)) this._o[k] = Storage.get('o_' + k, null); return this._o[k] == null ? d : this._o[k]; },
  setObj(k, v) { this._o[k] = v; Storage.set('o_' + k, v); },
  seq(name, pad = 4) { const s = Object.assign({}, this.getObj('seq', {})); s[name] = (s[name] || 0) + 1; this.setObj('seq', s); return String(s[name]).padStart(pad, '0'); },
  reset() { Storage.clearAll(); this._t = {}; this._o = {}; }
};

/* HR configuration (owned by HRMS). */
const Settings = {
  get() { return DB.getObj('settings', {}); },
  save(s) { DB.setObj('settings', s); }
};
