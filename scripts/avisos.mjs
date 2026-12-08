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
// Resumen del domingo a las 20:00: la semana que viene de un vistazo
{
  const madrid = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (madrid.getDay() === 0 && madrid.getHours() >= 20) {
    const hoy = iso(madrid), fin = iso(new Date(madrid.getTime() + 7 * 864e5)), hace = iso(new Date(madrid.getTime() - 6 * 864e5)), id = `resumen-${hoy}`;
    if (!enviados[id]) {
      const trozos = [];
      const ev = (cal.eventos || []).filter(e => e.ini.slice(0, 10) > hoy && e.ini.slice(0, 10) <= fin);
      if (ev.length) trozos.push(`📅 ${ev.length} evento${ev.length === 1 ? '' : 's'}: ${ev.slice(0, 3).map(e => e.t).join(', ')}${ev.length > 3 ? '…' : ''}`);
      const venc = cola.filter(x => x.id.startsWith('v-') && x.id.endsWith('-0') && x.cuando.slice(0, 10) > hoy && x.cuando.slice(0, 10) <= fin);
      if (venc.length) trozos.push(`⏰ ${venc.length} vencimiento${venc.length === 1 ? '' : 's'}: ${venc.slice(0, 2).map(x => x.b).join(', ')}`);
      const seguro = async (fn, def) => { try { return await fn(); } catch (e) { return def; } };
      const menu = await seguro(() => sb(`menu?select=id&fecha=gt.${hoy}&fecha=lte.${fin}`), null);
      if (menu) trozos.push(menu.length ? `🍽️ Menú: ${menu.length} platos planificados` : '🍽️ La semana aún no tiene menú');
      const cad = await seguro(() => sb(`despensa?select=nombre&estado=eq.activo&caduca=gte.${hoy}&caduca=lte.${fin}`), []);
      if (cad.length) trozos.push(`🍎 Caducan ${cad.length}: ${cad.slice(0, 3).map(x => x.nombre).join(', ')}${cad.length > 3 ? '…' : ''}`);
      const compra = await seguro(() => sb('compra?select=id&hecho=eq.false'), []);
      if (compra.length) trozos.push(`🛒 ${compra.length} en la lista de la compra`);
      const movs = await seguro(() => sb(`movimientos?select=importe&tipo=eq.gasto&fecha=gte.${hace}&fecha=lte.${hoy}`), []);
      const gastado = movs.reduce((t, m) => t + Math.abs(Number(m.importe) || 0), 0);
      if (gastado) trozos.push(`💶 Esta semana habéis gastado ${Math.round(gastado).toLocaleString('es-ES')} €`);
      cola.push({ id, cuando: new Date().toISOString(), t: '🗓️ Vuestra semana', b: trozos.join('\n') || 'Semana tranquila: nada en la agenda ni pendiente.', url: './#hoy' });
    }
  }
}
// Wrapped de la autocaravana: el 28 de diciembre a las 20:00, si ese año hubo viajes
{
  const madrid = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Madrid' })), y = madrid.getFullYear(), id = `wrapped-${y}`;
  if (madrid.getMonth() === 11 && madrid.getDate() === 28 && madrid.getHours() >= 20 && !enviados[id]) {
    let viajes = [];
    try { viajes = await sb(`ac_rutas?select=id&inicio=gte.${y}-01-01&inicio=lte.${y}-12-31`) || []; } catch (e) { /* sin tabla */ }
    if (viajes.length) cola.push({ id, cuando: new Date().toISOString(), t: `🚐 Vuestro ${y} en autocaravana`, b: `${viajes.length} viaje${viajes.length === 1 ? '' : 's'} este año. Ya está listo vuestro Wrapped: dale play ✨`, url: './#ac-hist' });
  }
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
