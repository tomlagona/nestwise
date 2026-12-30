/* Nestwise — shared household cleaning planner */
{
const CFG = window.NESTWISE_CONFIG || {};
const app = document.getElementById('app');
const sheet = document.getElementById('sheet');

/* ---------- small helpers ---------- */
const mem = {};
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { mem[k] = v; } },
  del(k) { try { localStorage.removeItem(k); } catch { delete mem[k]; } }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c == 'x' ? r : (r & 3 | 8)).toString(16); }));
const DAY = 864e5;
const sod = d => { d = new Date(d); d.setHours(0, 0, 0, 0); return d; };
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const localDT = d => `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmtDate = d => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
const fmtWhen = d => {
  const days = Math.round((sod(new Date()) - sod(d)) / DAY);
  const t = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (days === 0) return 'Today ' + t;
  if (days === 1) return 'Yesterday ' + t;
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: 'short' }) + ' ' + t;
  return fmtDate(d);
};
const fmtMin = m => { m = Math.round(m || 0); if (m < 60) return m + ' min'; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} min` : `${h} h`; };
const fmtMinShort = m => { m = Math.round(m || 0); if (m < 60) return m + 'm'; const h = Math.floor(m / 60), r = m % 60; return r ? `${h}h ${r}m` : `${h}h`; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function addInt(d, n, u, sign = 1) {
  d = new Date(d);
  if (u === 'day') d.setDate(d.getDate() + n * sign);
  else if (u === 'week') d.setDate(d.getDate() + 7 * n * sign);
  else { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n * sign); const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, dim)); }
  return d;
}
const weekStart = d => { d = sod(d); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return d; };
const everyText = t => {
  const u = { day: 'day', week: 'week', month: 'month' }[t.unit];
  const base = t.every === 1 ? `Every ${u}` : `Every ${t.every} ${u}s`;
  return base + seasonText(t.months);
};
function seasonText(ms) {
  if (!ms || !ms.length || ms.length === 12) return '';
  const s = [...ms].sort((a, b) => a - b);
  // compress into ranges, wrapping around the year
  const runs = []; let cur = [s[0]];
  for (let i = 1; i < s.length; i++) { if (s[i] === cur[cur.length - 1] + 1) cur.push(s[i]); else { runs.push(cur); cur = [s[i]]; } }
  runs.push(cur);
  if (runs.length > 1 && runs[0][0] === 1 && runs[runs.length - 1].slice(-1)[0] === 12) { const last = runs.pop(); runs[0] = last.concat(runs[0]); }
  return ' · ' + runs.map(r => r.length === 1 ? MON[r[0] - 1] : `${MON[r[0] - 1]}–${MON[r[r.length - 1] - 1]}`).join(', ');
}
const I = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/></svg>',
  timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M10 2.5h4M18.5 6l1.5-1.5"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  snooze: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>'
};
const LOGO = `<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#fff" fill-opacity=".18"/><path d="M14 31 32 16l18 15v17a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z" fill="#fff"/><path d="M24 36.5l6 6 11-12" fill="none" stroke="#0f8a7e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M48 9l1.6 4.4L54 15l-4.4 1.6L48 21l-1.6-4.4L42 15l4.4-1.6z" fill="#ffd166"/></svg>`;

/* ---------- starter tasks ---------- */
const STARTER = [
  ['Kitchen', [['Wipe counters', 2, 'day', null, 5], ['Clean stovetop', 1, 'week', null, 10], ['Mop floor', 1, 'week', null, 15], ['Clean out fridge', 1, 'month', null, 20], ['Descale kettle', 3, 'month', null, 10]]],
  ['Bathroom', [['Clean toilet', 1, 'week', null, 10], ['Scrub shower', 2, 'week', null, 20], ['Wash bath mats', 1, 'month', null, 5]]],
  ['Living room', [['Vacuum', 1, 'week', null, 20], ['Dust surfaces', 2, 'week', null, 15], ['Wash windows', 1, 'month', [4, 5, 6, 7, 8, 9, 10], 45]]],
  ['Bedroom', [['Change sheets', 1, 'week', null, 15], ['Vacuum under bed', 1, 'month', null, 10]]],
  ['Outdoors', [['Sweep patio', 2, 'week', [4, 5, 6, 7, 8, 9, 10], 15], ['Clean gutters', 1, 'month', [5, 10], 60], ['Clear snow from steps', 3, 'day', [12, 1, 2], 10]]]
];
function starterRows() {
  const areas = [], tasks = [];
  STARTER.forEach(([name, list], i) => {
    const a = { id: uid(), name, sort: i };
    areas.push(a);
    list.forEach(([n, every, unit, months, est]) => tasks.push({ id: uid(), area_id: a.id, name: n, every, unit, months, est_min: est, snooze_until: null, assignee: null, notes: null, start_on: ymd(new Date()), created_at: new Date().toISOString() }));
  });
  return { areas, tasks };
}
function demoSeed() {
  const members = [{ id: uid(), name: 'You', joined_at: '2026-01-01T00:00:00Z' }, { id: uid(), name: 'Partner', joined_at: '2026-01-02T00:00:00Z' }];
  const { areas, tasks } = starterRows();
  const completions = [];
  let r = 7; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const now = new Date();
  tasks.forEach(t => {
    t.start_on = ymd(addInt(now, 70, 'day', -1));
    t.created_at = addInt(now, 70, 'day', -1).toISOString();
    let d = addInt(now, Math.floor(rnd() * 3 * (t.unit === 'day' ? 1 : t.unit === 'week' ? 6 : 20)), 'day', -1);
    const stop = addInt(now, 60, 'day', -1);
    while (d > stop) {
      const m = d.getMonth() + 1;
      if (!t.months || t.months.includes(m)) {
        const dt = new Date(d); dt.setHours(9 + Math.floor(rnd() * 11), Math.floor(rnd() * 60));
        if (dt < now) completions.push({ id: uid(), task_id: t.id, member_id: members[rnd() < .5 ? 0 : 1].id, done_at: dt.toISOString(), minutes: Math.max(1, Math.round(t.est_min * (0.7 + rnd() * 0.6))), timed: rnd() < .3, skipped: false });
      }
      d = addInt(d, Math.max(1, Math.round((t.unit === 'day' ? 1 : t.unit === 'week' ? 7 : 30) * t.every * (0.8 + rnd() * 0.5))), 'day', -1);
    }
  });
  tasks[1].assignee = members[1].id;
  return { members, areas, tasks, completions };
}

/* ---------- backends ---------- */
function demoBackend() {
  let data = ls.get('nw-demo', null);
  if (!data) { data = demoSeed(); ls.set('nw-demo', data); }
  data.vacations ||= [];
  const save = () => ls.set('nw-demo', data);
  return {
    mode: 'demo',
    async load() { return JSON.parse(JSON.stringify(data)); },
    async put(t, row) { const a = data[t]; const i = a.findIndex(x => x.id === row.id); if (i >= 0) a[i] = row; else a.push(row); save(); },
    async putMany(t, rows) { for (const r of rows) await this.put(t, r); },
    async patch(t, id, f) { const x = data[t].find(r => r.id === id); if (x) Object.assign(x, f); save(); },
    async del(t, id) {
      data[t] = data[t].filter(x => x.id !== id);
      if (t === 'areas') { const ids = data.tasks.filter(x => x.area_id === id).map(x => x.id); data.tasks = data.tasks.filter(x => x.area_id !== id); data.completions = data.completions.filter(c => !ids.includes(c.task_id)); }
      if (t === 'tasks') data.completions = data.completions.filter(c => c.task_id !== id);
      save();
    },
    reset() { data = demoSeed(); save(); },
    clear() { data = { members: data.members, areas: [], tasks: [], completions: [], vacations: [] }; save(); },
    subscribe() {}
  };
}
function cloudBackend(url, key) {
  const sb = window.supabase.createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  const all = async (t, order) => {
    let out = [], from = 0;
    for (;;) {
      const { data, error } = await sb.from(t).select('*').order(order, { ascending: true }).range(from, from + 999);
      if (error) throw error;
      out = out.concat(data);
      if (data.length < 1000) break;
      from += 1000;
    }
    return out;
  };
  return {
    mode: 'cloud', sb,
    async load() {
      const [members, areas, tasks, completions, vacations] = await Promise.all([all('members', 'joined_at'), all('areas', 'sort'), all('tasks', 'created_at'), all('completions', 'done_at'),
        all('vacations', 'start_on').catch(() => [])]); // table is optional until its setup SQL has been run
      return { members, areas, tasks, completions, vacations };
    },
    async put(t, row) { const { error } = await sb.from(t).upsert(row); if (error) throw error; },
    async putMany(t, rows) { const { error } = await sb.from(t).upsert(rows); if (error) throw error; },
    async patch(t, id, f) { const { error } = await sb.from(t).update(f).eq('id', id); if (error) throw error; },
    async del(t, id) { const { error } = await sb.from(t).delete().eq('id', id); if (error) throw error; },
    subscribe(fn) {
      sb.channel('nestwise').on('postgres_changes', { event: '*', schema: 'public' }, fn).subscribe(s => { syncState = s === 'SUBSCRIBED' ? 'live' : syncState; paintSync(); });
    }
  };
}

/* ---------- state ---------- */
let B = null;               // backend
let D = { members: [], areas: [], tasks: [], completions: [] };
let byTask = new Map();     // task_id -> completions, newest first
let me = null;              // member id
let tab = ls.get('nw-tab', 'todo');
let areaFilter = ls.get('nw-area', 'all');
let mineOnly = ls.get('nw-mine', false);
let weekOff = 0;
let roomOpen = null;        // room shown on its own screen (Rooms tab, tile layout)
let folded = new Set(ls.get('nw-fold', [])); // room ids collapsed in the Rooms tab (this phone)
let syncState = '';
let timer = ls.get('nw-timer', null); // {taskId,start,acc,running}
let tick = null;

function index() {
  D.vacations ||= [];
  byTask = new Map();
  for (const c of D.completions) { if (!byTask.has(c.task_id)) byTask.set(c.task_id, []); byTask.get(c.task_id).push(c); }
  for (const l of byTask.values()) l.sort((a, b) => new Date(b.done_at) - new Date(a.done_at));
  D.areas.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.name.localeCompare(b.name));
  D.members.sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at)));
}
const member = id => D.members.find(m => m.id === id);
const mColor = id => { const i = D.members.findIndex(m => m.id === id); return i < 0 ? 'var(--mute)' : `var(--p${i % 2})`; };
const mName = id => member(id)?.name || 'Someone';
const area = id => D.areas.find(a => a.id === id);
const task = id => D.tasks.find(t => t.id === id);

async function refresh() {
  try {
    D = await B.load(); index();
    ls.set('nw-cache-' + B.mode, D);
    if (syncState !== 'live') syncState = 'ok';
  } catch (e) { syncState = 'offline'; console.warn(e); }
  render();
}
let refreshT = null;
const refreshSoon = () => { clearTimeout(refreshT); refreshT = setTimeout(refresh, 350); };

async function save(t, changes) {
  const cur = D[t].find(r => r.id === changes.id);
  const row = { ...(cur || {}), ...changes };
  if (cur) Object.assign(cur, row); else D[t].push(row);
  index(); render();
  try { await B.put(t, row); } catch (e) { toast('Could not save: ' + (e.message || e)); refresh(); }
  return row;
}
async function patchRow(t, id, f) {
  const cur = D[t].find(r => r.id === id); if (cur) Object.assign(cur, f);
  index(); render();
  try { await B.patch(t, id, f); } catch (e) { toast('Could not save: ' + (e.message || e)); refresh(); throw e; }
}
async function remove(t, id) {
  D[t] = D[t].filter(r => r.id !== id);
  if (t === 'tasks') D.completions = D.completions.filter(c => c.task_id !== id);
  if (t === 'areas') { const ids = D.tasks.filter(x => x.area_id === id).map(x => x.id); D.tasks = D.tasks.filter(x => x.area_id !== id); D.completions = D.completions.filter(c => !ids.includes(c.task_id)); }
  index(); render();
  try { await B.del(t, id); } catch (e) { toast('Could not delete: ' + (e.message || e)); refresh(); }
}

/* ---------- scheduling ---------- */
function seasonInfo(months, now) {
  if (!months || !months.length || months.length === 12) return { on: true, start: null };
  const m = now.getMonth() + 1;
  if (!months.includes(m)) {
    for (let i = 1; i <= 12; i++) { const d = new Date(now.getFullYear(), now.getMonth() + i, 1); if (months.includes(d.getMonth() + 1)) return { on: false, next: d }; }
  }
  let d = new Date(now.getFullYear(), now.getMonth(), 1);
  for (let i = 0; i < 11; i++) { const p = new Date(d.getFullYear(), d.getMonth() - 1, 1); if (!months.includes(p.getMonth() + 1)) break; d = p; }
  return { on: true, start: d };
}
/* Vacations stop the clock: a chore not done since a vacation began has its due date pushed back by the
   vacation's length, so after the trip it picks up where it left off. A chore only ever has one next due
   date, so repeats that fell during the trip never pile up. */
const vacDays = v => Math.round((parseYmd(v.back_on) - parseYmd(v.start_on)) / DAY) + 1;
// The pause begins when vacation mode was switched on (chores ticked off earlier that day are paused too).
const vacFrom = v => { const c = v.created_at ? new Date(v.created_at) : null; return c && ymd(c) === v.start_on ? c : parseYmd(v.start_on); };
function vacShift(lastAt, now = new Date()) {
  const today = sod(now);
  let n = 0;
  for (const v of D.vacations || []) { if (lastAt < vacFrom(v) && parseYmd(v.start_on) <= today) n += Math.max(0, vacDays(v)); }
  return n;
}
const vacationNow = (now = new Date()) => { const d = ymd(now); return (D.vacations || []).find(v => v.start_on <= d && d <= v.back_on) || null; };
const lastAtOf = t => { const last = (byTask.get(t.id) || [])[0]; return last ? new Date(last.done_at) : (t.start_on ? parseYmd(t.start_on) : new Date(t.created_at)); };
function status(t, now = new Date()) {
  const last = (byTask.get(t.id) || [])[0] || null;
  const lastAt = lastAtOf(t);
  const s = seasonInfo(t.months, now);
  if (!s.on) return { kind: 'season', until: s.next, last };
  const sn = t.snooze_until ? parseYmd(t.snooze_until) : null;
  if (sn && sn > sod(now)) return { kind: 'snoozed', until: sn, last };
  let due = addInt(lastAt, t.every, t.unit);
  if (t.due_on) due = parseYmd(t.due_on); // a due date set by hand wins until the chore is next logged
  const vs = vacShift(lastAt, now); if (vs) due = addInt(due, vs, 'day');
  if (s.start && s.start > due) due = s.start;
  if (sn && sn > due) due = sn;
  const start = addInt(due, t.every, t.unit, -1);
  const p = Math.max(0, (now - start) / Math.max(1, due - start));
  const days = Math.round((sod(due) - sod(now)) / DAY);
  return { kind: 'active', due, p, days, last };
}
function dueText(s) {
  if (s.kind === 'season') return `Resting until ${MONTHS[s.until.getMonth()]}`;
  if (s.kind === 'snoozed') return `Snoozed until ${fmtDate(s.until)}`;
  const d = s.days;
  if (d < 0) return `${plural(-d, 'day')} overdue`;
  if (d === 0) return 'Due today';
  if (d === 1) return 'Due tomorrow';
  if (d < 14) return `Due in ${d} days`;
  if (d < 60) return `Due in ${Math.round(d / 7)} weeks`;
  return `Due ${fmtDate(s.due)}`;
}
const barCls = s => s.kind !== 'active' ? '' : s.days < 0 ? 'over' : (s.days <= 1 || s.p >= 0.8) ? 'due' : '';
const barHtml = s => `<span class="bar ${barCls(s)}"><i style="width:${s.kind === 'active' ? Math.min(100, Math.round(s.p * 100)) : 0}%"></i></span>`;

/* ---------- rendering ---------- */
function render() {
  if (!B) return;
  if (!me) return;
  const wk = weekStats(0);
  document.body.classList.toggle('compact', ls.get('nw-size', 'standard') === 'compact');
  app.innerHTML = `
  <header>
    <div class="hrow">${LOGO}<h1>Nestwise</h1>
      <button class="ibtn" id="b-settings" aria-label="Settings">${I.gear}</button></div>
    <div class="week">
      <span class="pill"><b>${wk.count}</b>done this week</span>
      <span class="pill"><b>${fmtMinShort(wk.minutes)}</b>spent</span>
      <span class="sync" id="sync"></span>
    </div>
  </header>
  <main id="main">${tab === 'rooms' ? roomsView() : tab === 'stats' ? statsView() : todoView()}</main>
  <button class="fab" id="b-add" aria-label="Add a chore">${I.plus}</button>
  <div id="timerbar"></div>
  <nav class="tabs" aria-label="Sections">
    ${[['todo', 'To do', I.list], ['rooms', 'Rooms', I.home], ['stats', 'Report', I.chart]].map(([k, l, ic]) => `<button data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}>${ic}${l}</button>`).join('')}
  </nav>`;
  paintSync(); paintTimer();
}
function paintSync() {
  const el = document.getElementById('sync'); if (!el) return;
  el.textContent = B.mode === 'demo' ? 'Demo · this phone only' : syncState === 'live' ? 'Synced' : syncState === 'offline' ? 'Offline — showing saved copy' : 'Syncing…';
}

function taskRow(t, s, inRoom) {
  const a = inRoom ? null : area(t.area_id);
  const who = t.assignee ? `<span class="dot" style="background:${mColor(t.assignee)}"></span>${esc(mName(t.assignee))}` : '';
  const bits = [a ? esc(a.name) : '', t.est_min ? `${t.est_min} min` : '', who].filter(Boolean).join(' · ');
  return `<li class="task">
    <button class="tmain" data-open="${esc(t.id)}">
      <span class="tname">${esc(t.name)}</span>
      <span class="tmeta">${bits}</span>
      ${barHtml(s)}
      <span class="duet ${s.kind === 'active' && s.days < 0 ? 'over' : ''}">${dueText(s)}</span>
    </button>
    ${s.kind === 'active' ? `<button class="check" data-quick="${esc(t.id)}" aria-label="${esc(t.name)}: tap for options, double-tap to mark done"><span>${I.check}</span></button>` : ''}
  </li>`;
}
function vacBanner() {
  const v = vacationNow(); if (!v) return '';
  const back = parseYmd(v.back_on);
  return `<div class="banner vac">${I.sun}<span><b>On vacation until ${esc(fmtDay(back))}.</b> Chores are paused and pick up where they left off the next day.</span><button class="btn sm" data-vac>Change</button></div>`;
}
const fmtDay = d => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
function todoView() {
  let banner = vacBanner() + (B.mode === 'demo' ? `<div class="banner">Demo mode with sample chores. Data stays on this phone until you connect your shared database. <button class="btn sm" id="b-connect">Connect</button></div>` : '');
  if (!D.tasks.length) return banner + emptyState();
  const now = new Date();
  let list = D.tasks.map(t => ({ t, s: status(t, now) }));
  if (areaFilter !== 'all') list = list.filter(x => x.t.area_id === areaFilter);
  if (mineOnly) list = list.filter(x => x.t.assignee === me); // only chores assigned to me, not "anyone"
  const act = list.filter(x => x.s.kind === 'active');
  const now_ = act.filter(x => x.s.days <= 0).sort((a, b) => a.s.days - b.s.days || b.s.p - a.s.p);
  const soon = act.filter(x => x.s.days > 0).sort((a, b) => a.s.days - b.s.days || b.s.p - a.s.p);
  const rest = list.filter(x => x.s.kind !== 'active').sort((a, b) => a.s.until - b.s.until);
  const nowMin = now_.reduce((n, x) => n + (x.t.est_min || 0), 0);
  const chips = `<div class="chips" role="group" aria-label="Filter">
    <button class="chip" data-mine aria-pressed="${mineOnly}">Just mine</button>
    <button class="chip" data-area="all" aria-pressed="${areaFilter === 'all'}">All rooms</button>
    ${D.areas.map(a => `<button class="chip" data-area="${esc(a.id)}" aria-pressed="${areaFilter === a.id}">${esc(a.name)}</button>`).join('')}
  </div>`;
  if (mineOnly && !list.length) return banner + chips + `<p class="muted">No chores are assigned to you${areaFilter !== 'all' ? ' in this room' : ''}. To take one on, open it, tap Edit and set <b>Whose job</b> to yourself.</p>`;
  const restHtml = rest.length ? `<details class="rest"><summary>Resting & snoozed · ${rest.length}</summary><ul class="tasks">${rest.map(x => taskRow(x.t, x.s)).join('')}</ul></details>` : '';
  if (ls.get('nw-layout', 'urgency') === 'day') {
    // calendar-style: one group per due day; overdue chores sit under today
    const groups = new Map();
    for (const x of [...now_, ...soon]) { const k = Math.max(0, x.s.days); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }
    const today = sod(new Date());
    const html = [...groups.keys()].sort((a, b) => a - b).map(k => {
      const d = addInt(today, k, 'day'), items = groups.get(k);
      const name = k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : k < 7 ? d.toLocaleDateString(undefined, { weekday: 'long' }) : d.toLocaleDateString(undefined, { weekday: 'short' });
      const mins = items.reduce((n, x) => n + (x.t.est_min || 0), 0);
      return `<h2 class="day"><b>${name}</b><span>${fmtDate(d)}</span><em>${plural(items.length, 'chore')}${mins ? ' · ' + fmtMinShort(mins) : ''}</em></h2><ul class="tasks">${items.map(x => taskRow(x.t, x.s)).join('')}</ul>`;
    }).join('');
    return banner + chips + (html || `<p class="muted">Nothing coming up. Enjoy the clean house.</p>`) + restHtml;
  }
  return banner + chips +
    `<h2 class="sec">Needs doing <span>· ${now_.length}${nowMin ? ' · about ' + fmtMin(nowMin) : ''}</span></h2>` +
    (now_.length ? `<ul class="tasks">${now_.map(x => taskRow(x.t, x.s)).join('')}</ul>` : `<p class="muted">Nothing due. Enjoy the clean house.</p>`) +
    (soon.length ? `<h2 class="sec">Coming up <span>· ${soon.length}</span></h2><ul class="tasks">${soon.map(x => taskRow(x.t, x.s)).join('')}</ul>` : '') +
    restHtml;
}
function emptyState() {
  return `<div class="empty">
    <svg viewBox="0 0 260 160" aria-hidden="true"><ellipse cx="130" cy="146" rx="110" ry="10" fill="var(--chip)"/><path d="M58 80 130 26l72 54v60H58z" fill="var(--brand)"/><path d="M50 84 130 22l80 62" fill="none" stroke="var(--deep)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><rect x="112" y="98" width="36" height="42" rx="4" fill="var(--bg)"/><rect x="74" y="92" width="26" height="22" rx="3" fill="var(--bg)" opacity=".85"/><rect x="160" y="92" width="26" height="22" rx="3" fill="var(--bg)" opacity=".85"/><path d="M214 30l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="var(--due)"/><path d="M40 46l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="var(--due)"/></svg>
    <h3>Let's set up your home</h3>
    <p>Add rooms and the chores in them, or start from a ready-made list you can edit.</p>
    <div class="row" style="justify-content:center"><button class="btn pri" id="b-starter">Use starter chores</button><button class="btn" id="b-newtask">Add my own</button></div>
  </div>`;
}
function roomsView() {
  if (!D.areas.length) return emptyState();
  if (ls.get('nw-rooms', 'grid') === 'list') return vacBanner() + roomsList();
  if (roomOpen && !area(roomOpen)) roomOpen = null;
  return vacBanner() + (roomOpen ? roomScreen(area(roomOpen)) : roomsGrid());
}
function roomStats(a, now) {
  const all = D.tasks.filter(t => t.area_id === a.id).map(t => ({ t, s: status(t, now) }));
  const act = all.filter(x => x.s.kind === 'active');
  const due = act.filter(x => x.s.days <= 0);
  const p = act.length ? act.reduce((n, x) => n + Math.min(1, x.s.p), 0) / act.length : 0;
  return { all, act, due, p, over: act.some(x => x.s.days < 0) };
}
function roomsGrid() {
  const now = new Date();
  return `<div class="rgrid">${D.areas.map((a, i) => {
    const r = roomStats(a, now);
    const cls = r.over ? 'over' : r.due.length ? 'due' : '';
    return `<button class="rtile" data-room="${esc(a.id)}" style="--tc:var(--t${i % 6})">
      <span class="rt-name">${esc(a.name)}</span>
      <span class="bar ${cls}"><i style="width:${Math.round(r.p * 100)}%"></i></span>
      <span class="rt-sum">${plural(r.all.length, 'chore')} · ${r.due.length ? `<b>${r.due.length} due</b>` : 'all caught up'}</span>
    </button>`;
  }).join('')}<button class="rtile add" id="b-newarea">${I.plus}<span>Add a room</span></button></div>`;
}
function roomScreen(a) {
  const r = roomStats(a, new Date());
  const act = r.act.sort((x, y) => x.s.days - y.s.days || y.s.p - x.s.p);
  const rest = r.all.filter(x => x.s.kind !== 'active').sort((x, y) => x.s.until - y.s.until);
  const mins = r.due.reduce((n, x) => n + (x.t.est_min || 0), 0);
  return `<div class="rhead">
      <button class="ibtn" data-roomback aria-label="Back to all rooms">${I.left}</button>
      <h2>${esc(a.name)}</h2>
      <button class="ibtn" data-editarea="${esc(a.id)}" aria-label="Edit ${esc(a.name)}">${I.edit}</button>
    </div>
    <p class="rsub">${plural(r.all.length, 'chore')} · ${r.due.length ? `${r.due.length} due${mins ? ' · about ' + fmtMin(mins) : ''}` : 'all caught up'}
      <button class="link" data-addto="${esc(a.id)}">+ Chore</button></p>
    ${act.length ? `<ul class="tasks">${act.map(x => taskRow(x.t, x.s, true)).join('')}</ul>` : r.all.length ? '' : '<p class="muted">No chores in this room yet.</p>'}
    ${rest.length ? `<details class="rest"><summary>Resting & snoozed · ${rest.length}</summary><ul class="tasks">${rest.map(x => taskRow(x.t, x.s, true)).join('')}</ul></details>` : ''}`;
}
function enterRoom(id) { roomOpen = id; history.pushState({ room: id }, ''); render(); window.scrollTo(0, 0); }
function leaveRoom() { if (!roomOpen) return; roomOpen = null; if (history.state?.room) history.back(); }
window.addEventListener('popstate', () => { if (roomOpen) { roomOpen = null; render(); } });
function roomsList() {
  const now = new Date();
  const allFolded = D.areas.every(a => folded.has(a.id));
  return `<div class="foldall"><button class="link" data-foldall="${allFolded ? 'open' : 'shut'}">${allFolded ? 'Expand all' : 'Collapse all'}</button></div>` + D.areas.map((a, i) => {
    const ts = D.tasks.filter(t => t.area_id === a.id).map(t => ({ t, s: status(t, now) })).sort((x, y) => (x.s.kind === 'active' ? x.s.days : 1e6 + x.s.until / DAY) - (y.s.kind === 'active' ? y.s.days : 1e6 + y.s.until / DAY));
    const shut = folded.has(a.id);
    const due = ts.filter(({ s }) => s.kind === 'active' && s.days <= 0).length;
    const sum = shut ? `<span class="fsum">${plural(ts.length, 'chore')}${due ? ` · <b>${due} due</b>` : ''}</span>` : '';
    return `<section class="room${shut ? ' folded' : ''}"><header><h3><button class="fold" data-fold="${esc(a.id)}" aria-expanded="${!shut}">${I.right}<span>${esc(a.name)}</span>${sum}</button></h3>
      ${shut ? '' : `<button class="link" data-addto="${esc(a.id)}">+ Chore</button>`}
      <button class="ibtn" style="background:var(--chip)" data-editarea="${esc(a.id)}" aria-label="Edit ${esc(a.name)}">${I.edit}</button></header>
      ${shut ? '' : `<ul>${ts.map(({ t, s }) => `<li><button data-open="${esc(t.id)}"><span><b>${esc(t.name)}</b></span>${barHtml(s)}<span class="sub">${esc(everyText(t))}${t.est_min ? ' · ' + t.est_min + ' min' : ''} · ${dueText(s)}</span></button></li>`).join('') || '<li class="sub" style="padding:8px">No chores yet.</li>'}</ul>`}</section>`;
  }).join('') + `<button class="btn" id="b-newarea" style="width:100%">${I.plus} Add a room</button>`;
}

/* ---------- report ---------- */
function weekStats(off) {
  const s = weekStart(new Date()); s.setDate(s.getDate() + 7 * off);
  const e = new Date(s); e.setDate(e.getDate() + 7);
  const list = D.completions.filter(c => !c.skipped && new Date(c.done_at) >= s && new Date(c.done_at) < e);
  const minutes = list.reduce((n, c) => n + (c.minutes || 0), 0);
  return { s, e, list, count: list.length, minutes };
}
function statsView() {
  const w = weekStats(weekOff);
  const prev = weekStats(weekOff - 1);
  const title = weekOff === 0 ? 'This week' : weekOff === -1 ? 'Last week' : `Week of ${fmtDate(w.s)}`;
  const end = new Date(w.e - DAY);
  const diff = w.minutes - prev.minutes;
  const byMin = ls.get('nw-metric', 'count') === 'min'; // report measures chores (default) or minutes
  const val = x => byMin ? x.min : x.n, lab = v => byMin ? fmtMinShort(v) : String(v);
  const people = D.members.map(m => { const l = w.list.filter(c => c.member_id === m.id); return { m, n: l.length, min: l.reduce((a, c) => a + (c.minutes || 0), 0) }; });
  const maxP = Math.max(1, ...people.map(val));
  const rooms = D.areas.map(a => { const ids = new Set(D.tasks.filter(t => t.area_id === a.id).map(t => t.id)); const l = w.list.filter(c => ids.has(c.task_id)); return { a, n: l.length, min: l.reduce((x, c) => x + (c.minutes || 0), 0) }; }).filter(r => r.n).sort((x, y) => val(y) - val(x) || y.n - x.n);
  const maxR = Math.max(1, ...rooms.map(val));
  // 8 weeks ending at selected week (or current)
  const weeks = []; for (let i = 7; i >= 0; i--) weeks.push(weekStats(Math.min(0, weekOff + 3) - i));
  const wv = x => byMin ? x.minutes : x.count;
  const maxW = Math.max(byMin ? 30 : 5, ...weeks.map(wv));
  const cols = weeks.map(x => {
    const off = Math.round((x.s - weekStart(new Date())) / (7 * DAY));
    const segs = D.members.map(m => { const l = x.list.filter(c => c.member_id === m.id); return byMin ? l.reduce((a, c) => a + (c.minutes || 0), 0) : l.length; });
    const other = wv(x) - segs.reduce((a, b) => a + b, 0);
    const sel = off === weekOff;
    const tip = `Week of ${fmtDate(x.s)}: ${x.count} chores, ${fmtMin(x.minutes)}` + D.members.map((m, i) => ` · ${m.name} ${byMin ? fmtMin(segs[i]) : plural(segs[i], 'chore')}`).join('');
    return `<button class="col" data-week="${off}" aria-pressed="${sel}" title="${esc(tip)}" aria-label="${esc(tip)}">
      ${sel ? `<span class="v" style="bottom:calc(${wv(x) / maxW * 100}% + 4px)">${lab(wv(x))}</span>` : ''}
      ${other > 0 ? `<i style="height:${other / maxW * 100}%;background:var(--mute)"></i>` : ''}
      ${D.members.map((m, i) => segs[i] ? `<i style="height:${segs[i] / maxW * 100}%;background:${mColor(m.id)}"></i>` : '').reverse().join('')}
    </button>`;
  }).join('');
  const xl = weeks.map((x, i) => `<span>${(weeks.length - 1 - i) % 2 ? '' : MON[x.s.getMonth()] + ' ' + x.s.getDate()}</span>`).join('');
  return `
  <div class="wnav"><button class="ibtn" data-wk="-1" aria-label="Previous week">${I.left}</button>
    <h2>${title}<br><span class="muted" style="font-size:14px;font-weight:700">${fmtDate(w.s)} – ${fmtDate(end)}</span></h2>
    <button class="ibtn" data-wk="1" aria-label="Next week" ${weekOff >= 0 ? 'disabled style="opacity:.35"' : ''}>${I.right}</button></div>
  <div class="seg" role="group" aria-label="Measure the report by">
    <button data-metric="count" aria-pressed="${!byMin}">Chores done</button><button data-metric="min" aria-pressed="${byMin}">Minutes spent</button></div>
  <div class="hero">
    <div class="${byMin ? '' : 'on'}"><b>${w.count}</b><span>chores done</span><small>${prev.count} the week before</small></div>
    <div class="${byMin ? 'on' : ''}"><b>${fmtMinShort(w.minutes)}</b><span>time spent</span><small>${diff === 0 ? 'Same as the week before' : (diff > 0 ? fmtMin(diff) + ' more' : fmtMin(-diff) + ' less') + ' than the week before'}</small></div>
  </div>
  <div class="card"><h3>Who did what</h3>
    <div class="hb">${people.map(p => `<span class="nm"><span class="dot" style="background:${mColor(p.m.id)}"></span>${esc(p.m.name)}</span><span class="t"><i style="width:${val(p) / maxP * 100}%;background:${mColor(p.m.id)}"></i></span><b>${plural(p.n, 'chore')} · ${fmtMinShort(p.min)}</b>`).join('')}</div>
  </div>
  <div class="card"><h3>${byMin ? 'Minutes' : 'Chores done'} per week</h3>
    <div class="legend">${D.members.map(m => `<span><span class="dot" style="background:${mColor(m.id)}"></span>${esc(m.name)}</span>`).join('')}</div>
    <div class="cols">${cols}</div><div class="xl">${xl}</div>
  </div>
  ${rooms.length ? `<div class="card"><h3>By room</h3><div class="hb">${rooms.map(r => `<span class="nm">${esc(r.a.name)}</span><span class="t"><i style="width:${val(r) / maxR * 100}%"></i></span><b>${plural(r.n, 'chore')} · ${fmtMinShort(r.min)}</b>`).join('')}</div></div>` : ''}
  <div class="card"><h3>Done ${weekOff === 0 ? 'this week' : 'that week'}</h3>
    ${w.list.length ? `<ul class="log">${[...w.list].sort((a, b) => new Date(b.done_at) - new Date(a.done_at)).map(c => logRow(c, true)).join('')}</ul>` : '<p class="muted">Nothing logged yet.</p>'}
  </div>`;
}
function logRow(c, withTask) {
  const t = task(c.task_id);
  return `<li><span class="dot" style="background:${mColor(c.member_id)}"></span>
    <span class="w">${withTask ? `<b>${esc(t?.name || 'Deleted chore')}</b>` : ''}<span>${esc(mName(c.member_id))}${c.skipped ? ' skipped it' : ''}</span><small>${fmtWhen(new Date(c.done_at))}${c.timed ? ' · timed' : ''}</small></span>
    <span class="m">${c.skipped ? '' : c.minutes ? fmtMin(c.minutes) : ''}</span>
    ${withTask ? '' : `<button class="xbtn" data-delc="${esc(c.id)}" aria-label="Remove this entry">×</button>`}</li>`;
}

/* ---------- sheets ---------- */
function open(html) {
  sheet.innerHTML = `<div class="sh"><div class="grab"></div>${html}</div>`;
  if (!sheet.open) { try { sheet.showModal(); } catch { sheet.setAttribute('open', ''); } }
  const f = sheet.querySelector('[autofocus]'); if (f) f.focus();
}
function close() { try { sheet.close(); } catch { sheet.removeAttribute('open'); } }
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
const head = (title, sub) => `<div class="shead"><h2>${title}</h2><button class="ibtn" data-close aria-label="Close">${I.close}</button></div>${sub ? `<div class="sub">${sub}</div>` : ''}`;

function openTask(id) {
  const t = task(id); if (!t) return close();
  const s = status(t);
  const hist = (byTask.get(t.id) || []);
  const done = hist.filter(c => !c.skipped);
  const timed = done.filter(c => c.timed && c.minutes);
  const avgT = timed.length ? Math.round(timed.reduce((a, c) => a + c.minutes, 0) / timed.length) : null;
  const a = area(t.area_id);
  open(`${head(esc(t.name), `${esc(a?.name || '')} · ${esc(everyText(t))}${t.assignee ? ' · ' + esc(mName(t.assignee)) + "'s job" : ''}`)}
    <div style="margin-top:14px">${barHtml(s)}<div class="duet ${s.kind === 'active' && s.days < 0 ? 'over' : ''}" style="margin-top:6px">${dueText(s)}${s.last ? ` · last ${s.last.skipped ? 'skipped' : 'done'} ${fmtWhen(new Date(s.last.done_at)).replace(/^(Today|Yesterday)/, w => w.toLowerCase())} by ${esc(mName(s.last.member_id))}` : ' · never logged'}</div></div>
    <div class="acts">
      <button class="btn pri" data-done="${esc(t.id)}">${I.check} Done</button>
      ${s.kind === 'snoozed' || (t.snooze_until && s.kind === 'season') ? `<button class="btn" data-wake="${esc(t.id)}">${I.snooze} Unsnooze</button>` : `<button class="btn" data-snooze="${esc(t.id)}">${I.snooze} Snooze…</button>`}
      <button class="btn sm" data-donemore="${esc(t.id)}">Done, with details</button>
      <button class="btn sm" data-skip="${esc(t.id)}">Skip this time</button>
      <button class="btn sm" data-start="${esc(t.id)}">${I.timer} Start timer</button>
      <button class="btn sm" data-edit="${esc(t.id)}">${I.edit} Edit</button>
    </div>
    <div class="stats3">
      <div><b>${t.est_min ? fmtMinShort(t.est_min) : '—'}</b><span>estimate</span></div>
      <div><b>${avgT ? fmtMinShort(avgT) : '—'}</b><span>timed average</span></div>
      <div><b>${done.length}</b><span>times done</span></div>
    </div>
    ${avgT && avgT !== t.est_min ? `<button class="link" data-setest="${esc(t.id)}" data-v="${avgT}">Use ${avgT} min as the estimate</button>` : ''}
    ${t.notes ? `<p class="note">${esc(t.notes)}</p>` : ''}
    <div class="big">History</div>
    ${hist.length ? `<ul class="log">${hist.slice(0, 30).map(c => logRow(c, false)).join('')}</ul>` : '<p class="muted">Not done yet.</p>'}`);
}

function openDone(id, opts = {}) {
  const t = task(id);
  const mins = opts.minutes ?? t.est_min ?? '';
  open(`${head('Log ' + esc(t.name))}
    <form id="f-done">
      <div class="two">
        <label class="f"><span>Minutes</span><input type="number" inputmode="numeric" min="0" max="1440" id="d-min" value="${esc(mins)}"></label>
        <label class="f"><span>Done by</span><select id="d-who">${D.members.map(m => `<option value="${esc(m.id)}" ${m.id === me ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
      </div>
      <label class="f"><span>When</span><input type="datetime-local" id="d-when" value="${localDT(new Date())}" max="${localDT(new Date())}"></label>
      ${opts.timed ? `<label class="mrow"><input type="checkbox" id="d-est" ${!t.est_min ? 'checked' : ''} style="width:22px;height:22px"> Save ${mins} min as this chore's estimate</label>` : ''}
      <div class="acts"><button class="btn pri full" type="submit">${I.check} Mark done</button>
      ${opts.timed ? '<button class="btn sm warn full" type="button" id="d-discard">Discard timer</button>' : ''}</div>
    </form>`);
  sheet.querySelector('#f-done').addEventListener('submit', async e => {
    e.preventDefault();
    const m = sheet.querySelector('#d-min').value;
    const whenV = sheet.querySelector('#d-when').value;
    const when = whenV ? new Date(whenV) : new Date();
    const est = sheet.querySelector('#d-est')?.checked;
    if (opts.timed) stopTimer();
    close();
    await logDone(id, { minutes: m === '' ? null : Math.round(+m), member_id: sheet.querySelector('#d-who').value, done_at: when.toISOString(), timed: !!opts.timed });
    if (est && m) await save('tasks', { id, est_min: Math.round(+m) });
  });
  sheet.querySelector('#d-discard')?.addEventListener('click', () => { stopTimer(); close(); toast('Timer discarded'); });
}
async function logDone(id, extra = {}) {
  const t = task(id);
  if (!extra.skipped && ls.get('nw-buzz', true)) { try { navigator.vibrate?.(35); } catch {} }
  const c = { id: uid(), task_id: id, member_id: me, done_at: new Date().toISOString(), minutes: t.est_min ?? null, timed: false, skipped: false, ...extra };
  // finishing a chore clears an expired snooze
  if (t.snooze_until && parseYmd(t.snooze_until) <= sod(new Date())) save('tasks', { id, snooze_until: null });
  const hadDue = t.due_on || null;
  if (hadDue) save('tasks', { id, due_on: null });
  await save('completions', c);
  toast(c.skipped ? `Skipped ${t.name}` : `${t.name} done${c.minutes ? ' · ' + fmtMin(c.minutes) : ''}`, () => { remove('completions', c.id); if (hadDue) save('tasks', { id, due_on: hadDue }); });
}

function openSnooze(id) {
  const t = task(id);
  const today = sod(new Date());
  const q = [['3 days', addInt(today, 3, 'day')], ['1 week', addInt(today, 1, 'week')], ['2 weeks', addInt(today, 2, 'week')], ['1 month', addInt(today, 1, 'month')]];
  const nextMonth = m => { const d = new Date(today.getFullYear(), m, 1); if (d <= today) d.setFullYear(d.getFullYear() + 1); return d; };
  open(`${head('Snooze ' + esc(t.name), "It won't show as due until then. Its schedule picks up from that date.")}
    <div class="opts">${q.map(([l, d]) => `<button class="btn sm" data-snz="${ymd(d)}">${l}</button>`).join('')}</div>
    <label class="f"><span>Until the start of</span>
      <select id="s-month"><option value="">Pick a month…</option>${MONTHS.map((m, i) => `<option value="${ymd(nextMonth(i))}">${m} ${nextMonth(i).getFullYear()}</option>`).join('')}</select></label>
    <label class="f"><span>Or until a date</span><input type="date" id="s-date" min="${ymd(addInt(today, 1, 'day'))}"></label>
    <div class="acts"><button class="btn pri full" id="s-go">Snooze</button></div>`);
  const go = async v => { if (!v) return; close(); await save('tasks', { id, snooze_until: v }); toast(`Snoozed until ${fmtDate(parseYmd(v))}`, () => save('tasks', { id, snooze_until: t.snooze_until ?? null })); };
  sheet.querySelectorAll('[data-snz]').forEach(b => b.addEventListener('click', () => go(b.dataset.snz)));
  sheet.querySelector('#s-go').addEventListener('click', () => go(sheet.querySelector('#s-date').value || sheet.querySelector('#s-month').value));
}

function openEdit(id, areaId) {
  const t = id ? task(id) : { id: null, name: '', area_id: areaId || (areaFilter !== 'all' ? areaFilter : D.areas[0]?.id), every: 1, unit: 'week', months: null, est_min: null, assignee: null, notes: '' };
  const st0 = id ? status(t) : null;
  const dueVal = st0 && st0.kind === 'active' ? ymd(st0.due) : '';
  let months = new Set(t.months && t.months.length ? t.months : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  open(`${head(id ? 'Edit chore' : 'New chore')}
    <form id="f-task">
      <label class="f"><span>Chore</span><input type="text" id="t-name" required maxlength="80" value="${esc(t.name)}" placeholder="e.g. Wash windows" ${id ? '' : 'autofocus'}></label>
      <label class="f"><span>Room</span><select id="t-area">${D.areas.map(a => `<option value="${esc(a.id)}" ${a.id === t.area_id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}<option value="__new">+ New room…</option></select></label>
      <input type="text" id="t-newarea" placeholder="New room name" maxlength="40" style="margin-top:8px" ${D.areas.length ? 'hidden' : ''}>
      <div class="two">
        <label class="f"><span>Repeat every</span><input type="number" inputmode="numeric" id="t-every" min="1" max="365" value="${t.every}"></label>
        <label class="f"><span>&nbsp;</span><select id="t-unit">${['day', 'week', 'month'].map(u => `<option value="${u}" ${t.unit === u ? 'selected' : ''}>${u}s</option>`).join('')}</select></label>
      </div>
      <label class="f" style="margin-bottom:6px"><span>Active months</span></label>
      <div class="months" id="t-months">${MON.map((m, i) => `<button type="button" data-m="${i + 1}" aria-pressed="${months.has(i + 1)}">${m}</button>`).join('')}</div>
      <div class="mrow"><button type="button" class="link" id="t-all">All year</button><span class="sub" id="t-mtext"></span></div>
      <div class="two">
        <label class="f"><span>Estimate (min)</span><input type="number" inputmode="numeric" id="t-est" min="0" max="1440" value="${esc(t.est_min ?? '')}" placeholder="—"></label>
        <label class="f"><span>Whose job</span><select id="t-who"><option value="">Anyone</option>${D.members.map(m => `<option value="${esc(m.id)}" ${m.id === t.assignee ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
      </div>
      ${id ? `<label class="f"><span>Next due</span><span class="mrow" style="margin:0"><input type="date" id="t-due" value="${esc(dueVal)}" style="flex:1"><button type="button" class="btn sm" id="t-today">Today</button></span></label>` : `<label class="f"><span>Last done (roughly)</span><input type="date" id="t-start" value="${ymd(new Date())}" max="${ymd(new Date())}"></label>`}
      <label class="f"><span>Notes</span><textarea id="t-notes" maxlength="500" placeholder="Products, tips…">${esc(t.notes || '')}</textarea></label>
      <div class="acts"><button class="btn pri full" type="submit">Save</button>
      ${id ? '<button class="btn sm warn full" type="button" id="t-del">Delete chore</button>' : ''}</div>
    </form>`);
  const mt = () => { sheet.querySelector('#t-mtext').textContent = months.size === 12 ? 'Active all year' : months.size ? 'Only in' + seasonText([...months]).slice(2) : 'Pick at least one month'; };
  mt();
  sheet.querySelector('#t-months').addEventListener('click', e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const m = +b.dataset.m; months.has(m) ? months.delete(m) : months.add(m);
    b.setAttribute('aria-pressed', months.has(m)); mt();
  });
  sheet.querySelector('#t-all').addEventListener('click', () => { months = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]); sheet.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', 'true')); mt(); });
  const sel = sheet.querySelector('#t-area'), na = sheet.querySelector('#t-newarea');
  if (!D.areas.length) sel.value = '__new';
  sel.addEventListener('change', () => { na.hidden = sel.value !== '__new'; if (!na.hidden) na.focus(); });
  sheet.querySelector('#t-today')?.addEventListener('click', () => { sheet.querySelector('#t-due').value = ymd(new Date()); });
  let armed = false;
  sheet.querySelector('#t-del')?.addEventListener('click', e => {
    if (!armed) { armed = true; e.target.textContent = 'Tap again to delete chore and its history'; return; }
    close(); remove('tasks', id); toast('Chore deleted');
  });
  sheet.querySelector('#f-task').addEventListener('submit', async e => {
    e.preventDefault();
    if (!months.size) { mt(); return; }
    let areaId = sel.value;
    if (areaId === '__new') {
      const n = na.value.trim(); if (!n) { na.focus(); return; }
      const a = await save('areas', { id: uid(), name: n, sort: D.areas.length });
      areaId = a.id;
    }
    const v = k => sheet.querySelector(k).value;
    const row = {
      id: id || uid(), name: v('#t-name').trim(), area_id: areaId,
      every: Math.max(1, Math.round(+v('#t-every') || 1)), unit: v('#t-unit'),
      months: months.size === 12 ? null : [...months].sort((a, b) => a - b),
      est_min: v('#t-est') === '' ? null : Math.round(+v('#t-est')),
      assignee: v('#t-who') || null, notes: v('#t-notes').trim() || null
    };
    if (id) { const nd = v('#t-due'); if (nd && nd !== dueVal) { row.due_on = ymd(addInt(parseYmd(nd), -vacShift(lastAtOf(t)), 'day')); row.snooze_until = null; } }
    if (!id) Object.assign(row, { snooze_until: null, start_on: v('#t-start') || ymd(new Date()), created_at: new Date().toISOString() });
    close();
    await save('tasks', row);
    toast(id ? 'Saved' : 'Chore added');
  });
}

function openArea(id) {
  const a = id ? area(id) : { name: '' };
  const i = D.areas.findIndex(x => x.id === id);
  open(`${head(id ? 'Edit room' : 'New room')}
    <form id="f-area">
      <label class="f"><span>Room name</span><input type="text" id="a-name" required maxlength="40" value="${esc(a.name)}" ${id ? '' : 'autofocus'}></label>
      ${id ? `<div class="opts"><button class="btn sm" type="button" data-mv="-1" ${i === 0 ? 'disabled' : ''}>Move up</button><button class="btn sm" type="button" data-mv="1" ${i === D.areas.length - 1 ? 'disabled' : ''}>Move down</button></div>` : ''}
      <div class="acts"><button class="btn pri full" type="submit">Save</button>
      ${id ? '<button class="btn sm warn full" type="button" id="a-del">Delete room</button>' : ''}</div>
    </form>`);
  sheet.querySelector('#f-area').addEventListener('submit', async e => {
    e.preventDefault(); close();
    await save('areas', { id: id || uid(), name: sheet.querySelector('#a-name').value.trim(), sort: id ? a.sort : D.areas.length });
  });
  sheet.querySelectorAll('[data-mv]').forEach(b => b.addEventListener('click', async () => {
    const list = [...D.areas]; const j = i + +b.dataset.mv;
    [list[i], list[j]] = [list[j], list[i]];
    close();
    for (let k = 0; k < list.length; k++) if (list[k].sort !== k) await save('areas', { id: list[k].id, sort: k });
  }));
  let armed = false;
  sheet.querySelector('#a-del')?.addEventListener('click', e => {
    const n = D.tasks.filter(t => t.area_id === id).length;
    if (!armed) { armed = true; e.target.textContent = n ? `Tap again to delete the room and its ${plural(n, 'chore')}` : 'Tap again to delete'; return; }
    close(); remove('areas', id); toast('Room deleted');
  });
}

function openVacation() {
  const v = vacationNow(), today = new Date();
  const pick = v ? v.back_on : ymd(addInt(today, 7, 'day'));
  open(`${head(`${I.sun} Vacation mode`)}
    ${v ? `<p class="sub">You've been away since ${esc(fmtDay(parseYmd(v.start_on)))}. Every chore is paused, and reminders are off.</p>`
        : `<p class="sub">Every chore pauses from today. The day after you're back, each one picks up where it left off: something due in 3 days is due 3 days after you return. Chores that would have come up more than once while you're away still only show once. Reminders stay off while you're away.</p>`}
    <label class="f"><span>We're back on</span><input type="date" id="v-back" value="${esc(pick)}" min="${ymd(today)}"></label>
    <p class="note" id="v-note"></p>
    <div class="acts">
      <button class="btn pri full" id="v-save">${v ? 'Save new date' : 'Start vacation'}</button>
      ${v ? '<button class="btn full" id="v-end">We\'re back. End vacation now</button>' : ''}
    </div>`);
  const note = () => { const b = sheet.querySelector('#v-back').value; sheet.querySelector('#v-note').textContent = b ? `Chores pick up again on ${fmtDay(addInt(parseYmd(b), 1, 'day'))}.` : ''; };
  sheet.querySelector('#v-back').addEventListener('input', note); note();
  sheet.querySelector('#v-save').addEventListener('click', async () => {
    const b = sheet.querySelector('#v-back').value;
    if (!b || b < ymd(today)) return toast('Pick the day you get back');
    close();
    if (v) { await save('vacations', { id: v.id, back_on: b }); toast(`Vacation now ends ${fmtDay(parseYmd(b))}`); }
    else { await save('vacations', { id: uid(), start_on: ymd(today), back_on: b, created_by: me, created_at: new Date().toISOString() }); toast(`Enjoy the trip! Chores are paused until ${fmtDay(parseYmd(b))}`); }
  });
  sheet.querySelector('#v-end')?.addEventListener('click', async () => {
    close();
    // started today: nothing was paused yet, so drop it; otherwise the pause covers up to yesterday
    if (v.start_on >= ymd(today)) await remove('vacations', v.id);
    else await save('vacations', { id: v.id, back_on: ymd(addInt(today, -1, 'day')) });
    toast('Welcome back! Chores are running again');
  });
}
function openSettings() {
  const meM = member(me);
  open(`${head('Settings')}
    <label class="f"><span>Your name</span><input type="text" id="g-name" maxlength="30" value="${esc(meM?.name || '')}"></label>
    ${B.mode === 'demo' ? `<label class="f"><span>In demo mode, act as</span><select id="g-me">${D.members.map(m => `<option value="${esc(m.id)}" ${m.id === me ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>` : ''}
    <div class="acts"><button class="btn pri full" id="g-save">Save name</button></div>
    <div class="big">Daily reminder</div>
    ${B.mode === 'demo' ? '<p class="sub">Reminders work once your shared database is connected.</p>' : `
    <p class="sub">Your own setting. Each person picks theirs on their phone.</p>
    <div class="radios">${[['off', 'Off'], ['all', 'Everything due today'], ['mine', 'Only chores assigned to me']].map(([v, l]) => `<label class="rad"><input type="radio" name="nmode" value="${v}" ${(meM?.notify_mode || 'off') === v ? 'checked' : ''}>${l}</label>`).join('')}</div>
    <label class="f"><span>Time</span><input type="time" id="n-time" value="${esc(meM?.notify_time || '08:00')}"></label>
    <div class="acts"><button class="btn pri full" id="n-save">Save reminder</button><button class="btn sm full" id="n-test">Send a test notification</button></div>
    <p class="note" id="n-status" role="status"></p>`}
    <div class="big">Vacation</div>
    ${(() => { const v = vacationNow(); return v ? `<p class="sub">On vacation until ${esc(fmtDay(parseYmd(v.back_on)))}. Chores and reminders are paused.</p><div class="acts"><button class="btn full" data-vac>${I.sun} Change or end vacation</button></div>`
      : `<p class="sub">Going away? Pause every chore until you're back. This applies to everyone in the household.</p><div class="acts"><button class="btn full" data-vac>${I.sun} Start vacation mode</button></div>`; })()}
    <div class="big">On this phone</div>
    <div class="radios"><span class="sub">To do list</span>${[['urgency', 'By urgency (needs doing, then coming up)'], ['day', 'By day, like a calendar']].map(([v, l]) => `<label class="rad"><input type="radio" name="glayout" value="${v}" ${ls.get('nw-layout', 'urgency') === v ? 'checked' : ''}>${l}</label>`).join('')}</div>
    <div class="radios"><span class="sub">Rooms tab</span>${[['grid', 'Room tiles (tap a room to open it)'], ['list', 'One long list (tap a heading to collapse it)']].map(([v, l]) => `<label class="rad"><input type="radio" name="grooms" value="${v}" ${ls.get('nw-rooms', 'grid') === v ? 'checked' : ''}>${l}</label>`).join('')}</div>
    <div class="radios"><span class="sub">Chore cards</span>${[['standard', 'Standard'], ['compact', 'Compact']].map(([v, l]) => `<label class="rad"><input type="radio" name="gsize" value="${v}" ${ls.get('nw-size', 'standard') === v ? 'checked' : ''}>${l}</label>`).join('')}</div>
    <label class="rad" style="margin-top:10px"><input type="checkbox" id="g-buzz" ${ls.get('nw-buzz', true) ? 'checked' : ''}>Vibrate when I complete a chore</label>
    <div class="big">Household</div>
    <ul class="log">${D.members.map(m => `<li><span class="dot" style="background:${mColor(m.id)}"></span><span class="w"><b>${esc(m.name)}</b></span></li>`).join('')}</ul>
    ${B.mode === 'demo' ? `
      <div class="big">Shared database</div>
      <p class="sub">Paste your Supabase project URL and anon key to sync between phones. The README explains where to find them.</p>
      <label class="f"><span>Project URL</span><input type="text" id="g-url" placeholder="https://xxxx.supabase.co" autocapitalize="off" spellcheck="false"></label>
      <label class="f"><span>Anon public key</span><input type="text" id="g-key" placeholder="eyJ…" autocapitalize="off" spellcheck="false"></label>
      <div class="acts"><button class="btn pri full" id="g-connect">Connect</button>
      <button class="btn sm" id="g-reset">Reset sample data</button><button class="btn sm" id="g-clear">Start empty</button></div>`
    : `<div class="big">Account</div><p class="sub">Signed in as ${esc(signedInEmail)}. Changes sync to everyone in the household.</p>
      <div class="acts"><button class="btn sm full" id="g-out">Sign out</button>
      ${ls.get('nw-conn', null) ? '<button class="btn sm warn full" id="g-disc">Disconnect database on this phone</button>' : ''}</div>`}
  `);
  sheet.querySelector('#g-save').addEventListener('click', async () => {
    const n = sheet.querySelector('#g-name').value.trim(); if (!n) return;
    const target = B.mode === 'demo' ? (sheet.querySelector('#g-me')?.value || me) : me;
    if (B.mode === 'demo' && target !== me) { me = target; ls.set('nw-demo-me', me); }
    await patchRow('members', me, { name: n }); close();
  });
  sheet.querySelectorAll('input[name=grooms]').forEach(x => x.addEventListener('change', () => { ls.set('nw-rooms', x.value); leaveRoom(); render(); }));
  sheet.querySelectorAll('input[name=gsize]').forEach(x => x.addEventListener('change', () => { ls.set('nw-size', x.value); render(); }));
  sheet.querySelectorAll('input[name=glayout]').forEach(x => x.addEventListener('change', () => { ls.set('nw-layout', x.value); render(); }));
  sheet.querySelector('#g-buzz').addEventListener('change', e => { ls.set('nw-buzz', e.target.checked); if (e.target.checked) { try { navigator.vibrate?.(35); } catch {} } });
  const nst = msg => { const el = sheet.querySelector('#n-status'); if (el) el.textContent = msg; };
  sheet.querySelector('#n-save')?.addEventListener('click', async () => {
    const mode = sheet.querySelector('input[name=nmode]:checked')?.value || 'off';
    const time = sheet.querySelector('#n-time').value || '08:00';
    if (mode !== 'off') { nst('Setting up this phone…'); const r = await ensurePush(true); if (r !== 'ok') return nst(r); }
    try { await patchRow('members', me, { notify_mode: mode, notify_time: time, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }); } catch { return; }
    close(); toast(mode === 'off' ? 'Reminders off' : `Reminder set for ${fmtTime(time)}`);
  });
  sheet.querySelector('#n-test')?.addEventListener('click', async () => {
    nst('Sending…');
    const r = await ensurePush(true); if (r !== 'ok') return nst(r);
    const { data, error } = await B.sb.functions.invoke('notify', { body: { test: true } });
    let why = error ? (error.message || String(error)) : '';
    try { const body = await error?.context?.json(); if (body?.error) why = body.error; } catch {}
    nst(error ? 'Test failed: ' + why : data?.sent ? 'Sent. It should pop up in a few seconds.' : 'The server found no phone to send to. Try Save reminder first.');
  });
  sheet.querySelector('#g-me')?.addEventListener('change', e => { me = e.target.value; ls.set('nw-demo-me', me); sheet.querySelector('#g-name').value = mName(me); render(); });
  sheet.querySelector('#g-connect')?.addEventListener('click', () => {
    const url = sheet.querySelector('#g-url').value.trim().replace(/\/+$/, ''), key = sheet.querySelector('#g-key').value.trim();
    if (!/^https:\/\/.+/.test(url) || key.length < 20) { toast('Check the URL and key'); return; }
    ls.set('nw-conn', { url, key }); location.reload();
  });
  sheet.querySelector('#g-reset')?.addEventListener('click', () => { B.reset(); me = null; ls.del('nw-demo-me'); close(); boot(); });
  sheet.querySelector('#g-clear')?.addEventListener('click', () => { B.clear(); close(); refresh(); });
  sheet.querySelector('#g-out')?.addEventListener('click', async () => { await B.sb.auth.signOut(); location.reload(); });
  sheet.querySelector('#g-disc')?.addEventListener('click', () => { ls.del('nw-conn'); location.reload(); });
}

/* ---------- push notifications ---------- */
const fmtTime = hm => { const [h, m] = hm.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
const b64u = s => { const r = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
async function ensurePush(ask) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return "This browser can't show notifications. Open Nestwise from its home-screen icon.";
  if (!CFG.vapidPublicKey || B.mode !== 'cloud') return 'Notifications are not set up.';
  let perm = Notification.permission;
  if (perm === 'default' && ask) perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'Notifications are blocked. Long-press the Nestwise icon → App info → Notifications, allow them, then try again.' : 'Notifications were not allowed.';
  try {
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('the app is still installing, try again in a moment')), 10000))]);
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CFG.vapidPublicKey) });
    const j = sub.toJSON();
    const { error } = await B.sb.from('push_subs').upsert({ endpoint: j.endpoint, member_id: me, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (error) throw error;
    return 'ok';
  } catch (e) { return 'Could not set up notifications: ' + (e.message || e); }
}

/* ---------- timer ---------- */
const elapsed = () => timer ? timer.acc + (timer.running ? Date.now() - timer.start : 0) : 0;
function startTimer(id) {
  if (timer && timer.taskId !== id && elapsed() > 30000) { toast(`Finish the ${task(timer.taskId)?.name || 'current'} timer first`); return; }
  timer = { taskId: id, start: Date.now(), acc: 0, running: true };
  ls.set('nw-timer', timer); close(); paintTimer();
}
function stopTimer() { timer = null; ls.del('nw-timer'); paintTimer(); }
function paintTimer() {
  const el = document.getElementById('timerbar'); if (!el) return;
  clearInterval(tick);
  if (!timer || !task(timer.taskId)) { el.innerHTML = ''; document.body.classList.remove('timing'); return; }
  document.body.classList.add('timing');
  const t = task(timer.taskId);
  el.innerHTML = `<div class="timer" role="timer"><span class="tt"><small>${esc(t.name)}${t.est_min ? ' · est ' + t.est_min + ' min' : ''}</small><span class="clock" id="clock"></span></span>
    <button id="tm-p">${timer.running ? 'Pause' : 'Resume'}</button><button class="stop" id="tm-s">Stop</button></div>`;
  const draw = () => { const s = Math.floor(elapsed() / 1000); const c = document.getElementById('clock'); if (c) c.textContent = `${s >= 3600 ? Math.floor(s / 3600) + ':' : ''}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
  draw(); if (timer.running) tick = setInterval(draw, 1000);
  el.querySelector('#tm-p').addEventListener('click', () => {
    if (timer.running) { timer.acc = elapsed(); timer.running = false; } else { timer.start = Date.now(); timer.running = true; }
    ls.set('nw-timer', timer); paintTimer();
  });
  el.querySelector('#tm-s').addEventListener('click', () => {
    const mins = Math.max(1, Math.round(elapsed() / 60000));
    timer.acc = elapsed(); timer.running = false; ls.set('nw-timer', timer); paintTimer();
    openDone(timer.taskId, { minutes: mins, timed: true });
  });
}

/* ---------- toast ---------- */
let toastT = null;
function toast(msg, undo) {
  document.querySelector('.toast')?.remove(); clearTimeout(toastT);
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`;
  if (undo) el.querySelector('button').addEventListener('click', () => { el.remove(); undo(); });
  document.body.appendChild(el);
  toastT = setTimeout(() => el.remove(), undo ? 6000 : 2600);
}

/* ---------- events ---------- */
let quickT = null, quickId = null;
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-open]'); if (!b) return;
  const d = b.dataset;
  if ('close' in d) return close();
  if (d.tab) { leaveRoom(); tab = d.tab; ls.set('nw-tab', tab); weekOff = 0; render(); window.scrollTo(0, 0); return; }
  if (d.open) return openTask(d.open);
  if (d.quick) { // single tap opens the chore; a quick second tap marks it done
    if (quickT && quickId === d.quick) { clearTimeout(quickT); quickT = null; b.classList.remove('armed'); return logDone(d.quick); }
    clearTimeout(quickT); document.querySelectorAll('.check.armed').forEach(x => x.classList.remove('armed'));
    quickId = d.quick; b.classList.add('armed');
    quickT = setTimeout(() => { quickT = null; b.classList.remove('armed'); openTask(quickId); }, 320);
    return;
  }
  if (d.done) { close(); return logDone(d.done); }
  if (d.donemore) return openDone(d.donemore);
  if (d.skip) { close(); return logDone(d.skip, { skipped: true, minutes: null }); }
  if (d.snooze) return openSnooze(d.snooze);
  if (d.wake) { close(); return save('tasks', { id: d.wake, snooze_until: null }); }
  if (d.edit) return openEdit(d.edit);
  if (d.start) return startTimer(d.start);
  if (d.setest) { save('tasks', { id: d.setest, est_min: +d.v }); return openTask(d.setest); }
  if (d.delc) { const c = D.completions.find(x => x.id === d.delc); remove('completions', d.delc); toast('Entry removed', () => save('completions', c)); return c && openTask(c.task_id); }
  if (d.area) { areaFilter = d.area; ls.set('nw-area', areaFilter); return render(); }
  if ('mine' in d) { mineOnly = !mineOnly; ls.set('nw-mine', mineOnly); return render(); }
  if ('vac' in d) return openVacation();
  if (d.metric) { ls.set('nw-metric', d.metric); return render(); }
  if (d.wk) { weekOff = Math.min(0, weekOff + +d.wk); return render(); }
  if (d.week !== undefined && b.classList.contains('col')) { weekOff = +d.week; return render(); }
  if (d.room) return enterRoom(d.room);
  if ('roomback' in d) { leaveRoom(); render(); return window.scrollTo(0, 0); }
  if (d.fold) { folded.has(d.fold) ? folded.delete(d.fold) : folded.add(d.fold); ls.set('nw-fold', [...folded]); return render(); }
  if (d.foldall) { folded = new Set(d.foldall === 'shut' ? D.areas.map(a => a.id) : []); ls.set('nw-fold', [...folded]); return render(); }
  if (d.addto) return openEdit(null, d.addto);
  if (d.editarea) return openArea(d.editarea);
  switch (b.id) {
    case 'b-add': return D.areas.length ? openEdit(null, tab === 'rooms' ? roomOpen : undefined) : openArea(null);
    case 'b-settings': case 'b-connect': return openSettings();
    case 'b-newarea': return openArea(null);
    case 'b-newtask': return D.areas.length ? openEdit(null) : openArea(null);
    case 'b-starter': {
      const { areas, tasks } = starterRows();
      D.areas.push(...areas); D.tasks.push(...tasks); index(); render();
      (async () => { try { await B.putMany('areas', areas); await B.putMany('tasks', tasks); toast('Starter chores added — edit anything'); } catch (err) { toast('Could not save: ' + err.message); refresh(); } })();
      return;
    }
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && B) { refresh(); paintTimer(); } });

/* ---------- auth (cloud) ---------- */
let signedInEmail = '';
function authView(err) {
  app.innerHTML = `<div class="center" style="background:var(--brand);color:#fff">
    <form class="authbox" id="f-auth">${LOGO.replace('class="logo"', 'class="logo" style="width:64px;height:64px"')}
      <h1>Nestwise</h1><p style="margin:0 0 8px;opacity:.9">Sign in with the account set up for your household.</p>
      <label class="f"><span style="color:#fff">Email</span><input type="email" id="u-email" autocomplete="username" required style="color:var(--ink)"></label>
      <label class="f"><span style="color:#fff">Password</span><input type="password" id="u-pass" autocomplete="current-password" required style="color:var(--ink)"></label>
      ${err ? `<p class="err" style="color:#fff;background:var(--over);padding:8px 12px;border-radius:10px">${esc(err)}</p>` : ''}
      <div class="acts"><button class="btn full" type="submit" style="background:#fff;color:#0b6158">Sign in</button>
      <button class="btn sm full" type="button" id="u-demo" style="background:rgb(255 255 255 / .16);color:#fff">Use demo mode instead</button></div>
    </form></div>`;
  app.querySelector('#f-auth').addEventListener('submit', async e => {
    e.preventDefault();
    const { error } = await B.sb.auth.signInWithPassword({ email: app.querySelector('#u-email').value.trim(), password: app.querySelector('#u-pass').value });
    if (error) authView(error.message); else boot();
  });
  app.querySelector('#u-demo').addEventListener('click', () => { ls.del('nw-conn'); location.reload(); });
}
function nameView(uidv) {
  app.innerHTML = `<div class="center"><form class="authbox" id="f-name"><h1>Welcome</h1><p class="sub">What should the household call you?</p>
    <label class="f"><span>Your name</span><input type="text" id="n-name" required maxlength="30" autofocus></label>
    <div class="acts"><button class="btn pri full">Continue</button></div></form></div>`;
  app.querySelector('#f-name').addEventListener('submit', async e => {
    e.preventDefault();
    const row = { id: uidv, name: app.querySelector('#n-name').value.trim(), joined_at: new Date().toISOString() };
    try { await B.put('members', row); boot(); } catch (err) { toast(err.message); }
  });
}

/* ---------- boot ---------- */
async function boot() {
  const conn = (CFG.supabaseUrl && CFG.supabaseAnonKey) ? { url: CFG.supabaseUrl, key: CFG.supabaseAnonKey } : ls.get('nw-conn', null);
  if (conn && window.supabase) {
    if (!B || B.mode !== 'cloud') B = cloudBackend(conn.url, conn.key);
    const { data: { session } } = await B.sb.auth.getSession();
    if (!session) return authView();
    signedInEmail = session.user.email;
    me = session.user.id;
    const cached = ls.get('nw-cache-cloud', null);
    if (cached && !D.tasks.length) { D = cached; index(); }
    try { D = await B.load(); index(); ls.set('nw-cache-cloud', D); syncState = 'ok'; }
    catch (e) { syncState = 'offline'; if (!cached) { app.innerHTML = `<div class="center"><div class="authbox"><h1>Can't reach the database</h1><p class="err">${esc(e.message || e)}</p><button class="btn pri" onclick="location.reload()">Try again</button></div></div>`; return; } }
    if (!member(me)) return nameView(me);
    B.subscribe(refreshSoon);
    const mm = member(me);
    if (mm.notify_mode && mm.notify_mode !== 'off' && 'Notification' in window && Notification.permission === 'granted') {
      ensurePush(false);
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (mm.tz !== tz) B.patch('members', me, { tz }).catch(() => {});
    }
  } else {
    if (!B || B.mode !== 'demo') B = demoBackend();
    D = await B.load(); index();
    me = ls.get('nw-demo-me', null);
    if (!member(me)) { me = D.members[0].id; ls.set('nw-demo-me', me); }
  }
  render();
}
boot();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) { navigator.serviceWorker.register('sw.js').catch(() => {}); }
setInterval(() => { if (!document.hidden && B && me && !sheet.open) render(); }, 5 * 60 * 1000); // keep due labels fresh
}
