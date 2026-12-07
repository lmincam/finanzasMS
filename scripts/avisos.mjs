// =====================================================================
//  AVISOS EN EL MÓVIL (notificaciones push) · GitHub Actions (.github/workflows/avisos.yml)
// ---------------------------------------------------------------------
//  Cada 15 minutos manda a todos los móviles apuntados (tabla push_subs) los avisos que ya toca enviar:
//   · los que deja la app en ajustes.avisos_cola (lo que caduca, vencimientos…), cada uno a su hora;
//   · los eventos de la agenda (ajustes.calendario_familia): 1 h antes, y los de todo el día a las 8:00.
//  Recuerda lo enviado en ajustes.avisos_enviados para no repetir. Si un móvil ya no existe, lo borra.
//  Secretos: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY y VAPID_PRIVATE_KEY. Dependencia: web-push.
// =====================================================================
import webpush from 'web-push';

const VAPID_PUBLIC = 'BLN3JE6QBI0CtS0UVK-aKcX6fRWtVl5ZYNJlwjmZBnF8Quj_GttO5BFUGum5l0NmmcpEKs2yfif0qnEBW8sZ8kY';
const URL_SB = (process.env.SUPABASE_URL || '').replace(/\/$/, ''), KEY_SB = process.env.SUPABASE_SERVICE_ROLE_KEY || '', PRIV = process.env.VAPID_PRIVATE_KEY || '';
if (!URL_SB || !KEY_SB) { console.error('Faltan los secretos SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1); }
if (!PRIV) { console.error('Falta el secreto VAPID_PRIVATE_KEY.'); process.exit(1); }
webpush.setVapidDetails('mailto:misan@example.com', VAPID_PUBLIC, PRIV);
const H = { apikey: KEY_SB, 'Content-Type': 'application/json', ...(KEY_SB.startsWith('eyJ') ? { Authorization: `Bearer ${KEY_SB}` } : {}) };
async function sb(path, opts = {}) {
  const r = await fetch(`${URL_SB}/rest/v1/${path}`, { ...opts, headers: { ...H, ...(opts.headers || {}) } });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const ajuste = async k => ((await sb(`ajustes?select=valor&clave=eq.${k}`)) || [])[0]?.valor || null;
const guardar = (clave, valor) => sb('ajustes?on_conflict=clave', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ clave, valor, updated_at: new Date().toISOString() }]) });

/** 'AAAA-MM-DDTHH:MM' en hora de Madrid → Date */
function deMadrid(local) {
  const [d, t = '00:00'] = local.split('T'), [y, mo, da] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, da, h, mi);
  const z = new Date(new Date(guess).toLocaleString('en-US', { timeZone: 'Europe/Madrid' })), u = new Date(new Date(guess).toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess - (z - u));
}

const ahora = Date.now(), VENTANA = 6 * 3600e3;   // lo que se pasó hace más de 6 h ya no se manda
const subs = (await sb('push_subs?select=endpoint,sub')) || [];
if (!subs.length) { console.log('Ningún móvil apuntado.'); process.exit(0); }
const enviados = (await ajuste('avisos_enviados')) || {};
const cola = [...(((await ajuste('avisos_cola')) || {}).cola || [])];
const cal = (await ajuste('calendario_familia')) || { eventos: [] };
for (const e of cal.eventos || []) {
  const cuando = e.todo ? deMadrid(e.ini.slice(0, 10) + 'T08:00') : new Date(deMadrid(e.ini).getTime() - 3600e3);
  cola.push({ id: `ag-${e.ini}-${e.t}`, cuando: cuando.toISOString(), t: e.todo ? '📅 Hoy' : `📅 A las ${e.ini.slice(11, 16)}`, b: e.t + (e.lugar ? ` · ${e.lugar}` : ''), url: './#hub' });
}
const toca = cola.filter(x => !enviados[x.id] && Date.parse(x.cuando) <= ahora && Date.parse(x.cuando) > ahora - VENTANA);
console.log(`${subs.length} móviles · ${toca.length} avisos para enviar.`);
const muertos = new Set();
for (const a of toca) {
  for (const s of subs) {
    if (muertos.has(s.endpoint)) continue;
    try { await webpush.sendNotification(s.sub, JSON.stringify({ id: a.id, t: a.t, b: a.b, url: a.url }), { TTL: 6 * 3600 }); }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) muertos.add(s.endpoint); else console.warn('Error enviando:', e.statusCode || e.message); }
  }
  enviados[a.id] = new Date().toISOString();
}
for (const ep of muertos) await sb(`push_subs?endpoint=eq.${encodeURIComponent(ep)}`, { method: 'DELETE' });
// Olvida lo enviado hace más de 40 días
for (const [k, v] of Object.entries(enviados)) if (ahora - Date.parse(v) > 40 * 864e5) delete enviados[k];
if (toca.length || muertos.size) await guardar('avisos_enviados', enviados);
console.log(`Hecho. ${muertos.size ? muertos.size + ' móviles dados de baja.' : ''}`);
