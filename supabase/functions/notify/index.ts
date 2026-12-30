// Nestwise daily reminders (Supabase Edge Function "notify").
// Called every 5 minutes by pg_cron (with the x-cron-secret header), and by the app's
// "Send a test notification" button (with the signed-in user's token).
// Secrets it needs: VAPID_PRIVATE_KEY, CRON_SECRET. SUPABASE_URL and the service key are built in.

const VAPID_PUBLIC = 'BFI-HGY58Ovn6T7M_-0VWX9phMCFugQvg4vHc6m0UU_yXizQbV1SXIVn0k1lom47zBVOq_LBWZ8uTfzGcWA7wB4';
const SITE = 'https://tomlagona.github.io/nestwise/';
const DAY = 864e5;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };

/* ---- due-date logic (same rules as the app), done in each person's own time zone ---- */
// A Date whose UTC fields show the wall-clock time in tz.
function wall(d, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d).map(x => [x.type, x.value]));
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute));
}
const sod = d => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const ymd = d => d.toISOString().slice(0, 10);
function addInt(d, n, u) {
  d = new Date(d);
  if (u === 'day') d.setUTCDate(d.getUTCDate() + n);
  else if (u === 'week') d.setUTCDate(d.getUTCDate() + 7 * n);
  else { const day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const dim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, dim)); }
  return d;
}
function seasonStart(months, now) {
  if (!months || !months.length || months.length === 12) return { on: true, start: null };
  if (!months.includes(now.getUTCMonth() + 1)) return { on: false };
  let d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  for (let i = 0; i < 11; i++) { const p = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)); if (!months.includes(p.getUTCMonth() + 1)) break; d = p; }
  return { on: true, start: d };
}
// Vacations stop the clock for chores not done since the vacation began (same rule as the app).
const vacDays = v => Math.round((parseYmd(v.back_on) - parseYmd(v.start_on)) / DAY) + 1;
// The pause begins when vacation mode was switched on (chores ticked off earlier that day are paused too).
function vacFrom(v, tz) { if (v.created_at) { const c = wall(new Date(v.created_at), tz); if (ymd(c) === v.start_on) return c; } return parseYmd(v.start_on); }
function vacShift(lastAt, now, vacations, tz) {
  let n = 0;
  for (const v of vacations || []) { if (lastAt < vacFrom(v, tz) && parseYmd(v.start_on) <= sod(now)) n += Math.max(0, vacDays(v)); }
  return n;
}
export function onVacation(member, nowUtc, vacations) { const d = localDate(member, nowUtc); return (vacations || []).find(v => v.start_on <= d && d <= v.back_on) || null; }
// Days until due (negative = overdue), or null when resting/snoozed.
export function daysUntilDue(t, lastDoneAt, now, tz, vacations = []) {
  const s = seasonStart(t.months, now);
  if (!s.on) return null;
  const sn = t.snooze_until ? parseYmd(t.snooze_until) : null;
  if (sn && sn > sod(now)) return null;
  const lastAt = lastDoneAt ? wall(new Date(lastDoneAt), tz) : t.start_on ? parseYmd(t.start_on) : wall(new Date(t.created_at), tz);
  let due = addInt(lastAt, t.every, t.unit);
  if (t.due_on) due = parseYmd(t.due_on);
  const vs = vacShift(lastAt, now, vacations, tz); if (vs) due = addInt(due, vs, 'day');
  if (s.start && s.start > due) due = s.start;
  if (sn && sn > due) due = sn;
  return Math.round((sod(due) - sod(now)) / DAY);
}
// Names of chores due today or overdue for this person, most overdue first.
export function dueFor(member, tasks, lastByTask, nowUtc, mode = member.notify_mode, vacations = []) {
  const tz = member.tz || 'UTC', now = wall(nowUtc, tz);
  return tasks
    .filter(t => mode === 'all' || t.assignee === member.id)
    .map(t => ({ t, d: daysUntilDue(t, lastByTask.get(t.id), now, tz, vacations) }))
    .filter(x => x.d !== null && x.d <= 0)
    .sort((a, b) => a.d - b.d)
    .map(x => x.t.name);
}
// True once a day, in the hour after the person's chosen time (so a late cron run still sends).
export function isTime(member, nowUtc) {
  if (!member.notify_mode || member.notify_mode === 'off') return false;
  const now = wall(nowUtc, member.tz || 'UTC');
  if (member.last_notified_on === ymd(now)) return false;
  const [h, m] = String(member.notify_time || '08:00').split(':').map(Number);
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes() - (h * 60 + m);
  return mins >= 0 && mins < 60;
}
export function message(names) {
  if (!names.length) return null;
  const title = names.length === 1 ? `${names[0]} is due today` : `${names.length} chores due today`;
  const body = names.length === 1 ? 'Tap to open Nestwise' : names.slice(0, 4).join(', ') + (names.length > 4 ? `, +${names.length - 4} more` : '');
  return { title, body };
}
export function localDate(member, nowUtc) { return ymd(wall(nowUtc, member.tz || 'UTC')); }

/* ---- the server ---- */
function serviceKey() {
  const k = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (k) return k;
  try { return Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'))[0]; } catch { return undefined; }
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

if (typeof Deno !== 'undefined') Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const { createClient } = await import('npm:@supabase/supabase-js@2');
  const webpush = (await import('npm:web-push@3.6.7')).default;
  const db = createClient(Deno.env.get('SUPABASE_URL'), serviceKey(), { auth: { persistSession: false } });
  webpush.setVapidDetails(SITE, VAPID_PUBLIC, Deno.env.get('VAPID_PRIVATE_KEY'));

  // Who is calling: the scheduler, or a signed-in person asking for a test.
  let testUser = null;
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) {
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data, error } = await db.auth.getUser(jwt);
    if (error || !data?.user) return json({ error: 'unauthorized' }, 401);
    testUser = data.user.id;
  }

  const now = new Date();
  const { data: members, error: e1 } = await db.from('members').select('*');
  if (e1) return json({ error: e1.message }, 500);
  const targets = testUser ? members.filter(m => m.id === testUser) : members.filter(m => isTime(m, now));
  if (!targets.length) return json({ sent: 0 });

  const { data: tasks } = await db.from('tasks').select('*');
  const { data: comps } = await db.from('completions').select('task_id,done_at').order('done_at', { ascending: false }).limit(10000);
  const lastByTask = new Map();
  for (const c of comps || []) if (!lastByTask.has(c.task_id)) lastByTask.set(c.task_id, c.done_at);
  const { data: vacations } = await db.from('vacations').select('*'); // null if the table isn't set up yet

  let sent = 0;
  for (const m of targets) {
    const mode = testUser && m.notify_mode === 'off' ? 'all' : m.notify_mode;
    const away = onVacation(m, now, vacations);
    if (away && !testUser) continue; // no reminders while the household is away
    let msg = message(dueFor(m, tasks || [], lastByTask, now, mode, vacations || []));
    if (testUser && away) msg = { title: 'Notifications are working', body: `On vacation until ${away.back_on}, so daily reminders are paused.` };
    else if (testUser) msg = msg ? { title: 'Test · ' + msg.title, body: msg.body } : { title: 'Notifications are working', body: 'Nothing is due right now.' };
    if (!testUser) await db.from('members').update({ last_notified_on: localDate(m, now) }).eq('id', m.id);
    if (!msg) continue;
    const { data: subs } = await db.from('push_subs').select('*').eq('member_id', m.id);
    for (const s of subs || []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...msg, url: SITE }), { TTL: 6 * 3600 });
        sent++;
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint);
        else console.error('push failed', err.statusCode, err.body);
      }
    }
  }
  return json({ sent });
});
