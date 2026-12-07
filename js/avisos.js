'use strict';
/* =====================================================================
   MISAN · AVISOS COMUNES Y NOTIFICACIONES EN EL MÓVIL
   ---------------------------------------------------------------------
   avisosMisan(): lo que necesita atención en todas las aplicaciones,
   junto y por urgencia (lo vencido o caducado, lo de hoy, lo próximo).
   Hoy reúne: Finanzas (vencimientos: seguros, ITV, IBI, recibos… y las
   alertas rojas del mes) y Alimentación (lo que caduca). Las apps nuevas
   solo tienen que añadir su fuente a FUENTES_AVISOS.
   Notificaciones: cada móvil se apunta (push) en Ajustes de MISAN. La app
   deja en ajustes.avisos_cola qué avisar y cuándo; la tarea avisos.yml de
   GitHub lo envía a todos los móviles a su hora (y los eventos de la agenda
   1 h antes), aunque la app esté cerrada.
   ===================================================================== */
const VAPID_PUBLIC = 'BLN3JE6QBI0CtS0UVK-aKcX6fRWtVl5ZYNJlwjmZBnF8Quj_GttO5BFUGum5l0NmmcpEKs2yfif0qnEBW8sZ8kY';

/* Cada fuente devuelve [{ id, app, ic, t, sub, d (días: <0 pasado), nivel: 'rojo'|'ambar'|'info', tab, avisar: [{ dia, hora }] }] */
const FUENTES_AVISOS = [
  // Alimentación: lo que caduca
  () => typeof dspActivos !== 'function' || !despensaOk() ? [] : dspActivos().map(x => ({ x, e: estadoCaducidad(x) })).filter(o => ['caducado', 'hoy', 'pronto'].includes(o.e.k)).map(o => ({
    id: 'dsp-' + o.x.id, app: 'alimentacion', ic: 'apple', t: o.x.nombre, d: o.e.d,
    sub: (o.e.k === 'caducado' ? 'Caducado: revísalo' : 'Caduca ' + cuandoTxt(o.e.d)) + ' · ' + DSP_UBI[o.x.ubicacion || 'despensa'][1],
    nivel: o.e.d <= 0 ? 'rojo' : 'ambar', tab: tabDeUbi(o.x.ubicacion) })),
  // Finanzas: vencimientos de las próximas dos semanas
  () => typeof listaVencimientos !== 'function' ? [] : listaVencimientos(30).filter(v => v.dias >= -7 && v.dias <= 14).map(v => ({
    id: `v-${v.tipo}-${v.id || v.titulo}-${v.fecha}`, app: 'finanzas', ic: (typeof VENC_TIPOS !== 'undefined' && VENC_TIPOS[v.tipo] || ['calendar'])[0], t: v.titulo, d: v.dias, fecha: v.fecha,
    sub: (v.dias < 0 ? 'Venció ' : 'Vence ') + cuandoTxt(v.dias) + (v.importe ? ` · ${fmtEUR(v.importe, 0)}` : ''),
    nivel: v.dias <= 0 ? 'rojo' : v.dias <= 3 ? 'ambar' : 'info', tab: (typeof VENC_TAB !== 'undefined' && VENC_TAB[v.tipo]) || 'vencimientos' })),
  // Finanzas: alertas rojas del mes (presupuesto pasado, saldo bajo…)
  () => { try {
    if (typeof buildAlertas !== 'function') return [];
    const ym = mesActual(), st = periodStats([ym]), P = Calc.patrimonio(), rows = budgetRows(st.movs.filter(m => m.tipo === 'gasto'), 1, [ym]), oc = typeof alertasOcultas === 'function' ? alertasOcultas() : {}, hoy = todayISO();
    return buildAlertas([ym], st, P, rows).filter(a => a.nivel === 'red' && !(oc[a.key] && oc[a.key] >= hoy)).slice(0, 3).map(a => ({
      id: 'al-' + (a.key || a.t), app: 'finanzas', ic: 'alert', t: String(a.t).replace(/<[^>]+>/g, ''), sub: String(a.txt || '').replace(/<[^>]+>/g, '').slice(0, 90), d: 0, nivel: 'rojo', tab: 'dashboard', sinPush: true }));
  } catch (e) { return []; } }
];
function avisosMisan() {
  const out = [];
  for (const f of FUENTES_AVISOS) { try { out.push(...f()); } catch (e) { console.warn(e); } }
  const peso = { rojo: 0, ambar: 1, info: 2 };
  return out.sort((a, b) => peso[a.nivel] - peso[b.nivel] || a.d - b.d);
}
const avisosPorApp = () => { const c = {}; for (const a of avisosMisan()) if (a.nivel !== 'info') c[a.app] = (c[a.app] || 0) + 1; return c; };

/* ---------- Cola de notificaciones (la envía GitHub a su hora) ---------- */
const enHora = (iso, h) => new Date(`${iso}T${pad(h)}:00:00`).toISOString();
function colaAvisos() {
  const hoy = todayISO(), cola = [];
  // Comida: un resumen a las 9:00 de cada día con lo que caduca ese día o el siguiente
  if (typeof dspActivos === 'function' && despensaOk()) for (let i = 0; i < 7; i++) {
    const d = addDiasDsp(hoy, i), L = dspActivos().filter(x => x.caduca === d || x.caduca === addDiasDsp(d, 1));
    if (L.length) cola.push({ id: `dsp-${d}`, cuando: enHora(d, 9), t: '🍎 Cómelo primero', b: L.slice(0, 4).map(x => `${x.nombre} (${x.caduca === d ? 'hoy' : 'mañana'})`).join(', ') + (L.length > 4 ? ` y ${L.length - 4} más` : ''), url: './#frigo' });
  }
  // Vencimientos: 3 días antes a las 10:00 y el mismo día a las 9:00
  if (typeof listaVencimientos === 'function') for (const v of listaVencimientos(40).filter(v => v.dias >= 0 && v.dias <= 35)) {
    const base = `v-${v.tipo}-${v.id || v.titulo}-${v.fecha}`, txt = `${v.titulo}${v.importe ? ` · ${fmtEUR(v.importe, 0)}` : ''}`;
    if (v.dias >= 3) cola.push({ id: base + '-3', cuando: enHora(addDiasDsp(v.fecha, -3), 10), t: '📅 Vence en 3 días', b: txt, url: './#vencimientos' });
    cola.push({ id: base + '-0', cuando: enHora(v.fecha, 9), t: '⏰ Vence hoy', b: txt, url: './#vencimientos' });
  }
  return cola.filter(x => x.cuando > new Date(Date.now() - 3600e3).toISOString()).sort((a, b) => a.cuando.localeCompare(b.cuando)).slice(0, 120);
}
let _colaHash = '';
async function subirColaAvisos() {
  if (!S.connected || S.offline || (S.missing && S.missing.has('push_subs')) || typeof ajGuardar !== 'function') return;
  const cola = colaAvisos(), h = JSON.stringify(cola);
  if (h === _colaHash || h === JSON.stringify((ajV('avisos_cola') || {}).cola || [])) { _colaHash = h; return; }
  _colaHash = h;
  try { await ajGuardar('avisos_cola', { cola, actualizado: new Date().toISOString() }); } catch (e) { console.warn('cola de avisos', e); }
}
AfterLoad.push(() => setTimeout(subirColaAvisos, 3000));

/* ---------- Apuntar este móvil a las notificaciones ---------- */
const b64aBytes = b => { const p = '='.repeat((4 - b.length % 4) % 4), s = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...s].map(c => c.charCodeAt(0))); };
const pushSoportado = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function pushEstado() {
  if (!pushSoportado()) return 'no';
  if (Notification.permission === 'denied') return 'bloqueado';
  try { const reg = await navigator.serviceWorker.getRegistration(); const s = reg && await reg.pushManager.getSubscription(); return s ? 'activo' : 'apagado'; } catch (e) { return 'apagado'; }
}
async function activarPush() {
  if (!pushSoportado()) { toast(esIOS() && !esInstalada() ? 'En iPhone, primero añade MISAN a la pantalla de inicio y ábrela desde ahí' : 'Este navegador no admite notificaciones', 'warn', 6000); return; }
  const p = await Notification.requestPermission();
  if (p !== 'granted') { toast('No se han concedido los permisos de notificaciones', 'warn'); return; }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aBytes(VAPID_PUBLIC) });
  const j = sub.toJSON(), autor = typeof Auth !== 'undefined' && Auth.user ? Auth.user.email : null;
  const disp = (esIOS() ? 'iPhone' : /android/i.test(navigator.userAgent) ? 'Android' : 'Ordenador') + ' · ' + new Date().toLocaleDateString('es-ES');
  const { error } = await DB.client.from('push_subs').upsert({ endpoint: j.endpoint, sub: j, autor, dispositivo: disp }, { onConflict: 'endpoint' });
  if (error) throw error;
  try { localStorage.setItem('pf_avisos', '1'); } catch (e) { /* sin almacenamiento */ }
  _colaHash = ''; await subirColaAvisos();
  toast('Notificaciones activadas en este móvil ✓', 'ok');
  if (typeof mostrarAviso === 'function') mostrarAviso('🔔 MISAN', 'Así te llegarán los avisos de la familia.', './#hub');
}
async function desactivarPush() {
  try { const reg = await navigator.serviceWorker.getRegistration(), s = reg && await reg.pushManager.getSubscription();
    if (s) { await DB.client.from('push_subs').delete().eq('endpoint', s.endpoint); await s.unsubscribe(); } } catch (e) { console.warn(e); }
  toast('Notificaciones desactivadas en este móvil', 'ok');
}
function renderPushCard() {
  return `<div class="card push-card" id="push-card"><div class="card-head"><h3>🔔 Notificaciones en este móvil</h3></div>
    <div id="push-est" class="small muted">Comprobando…</div>
    <p class="small muted" style="margin:10px 0 0">Saltan aunque la app esté cerrada: lo que caduca (a las 9:00), los vencimientos (3 días antes y el mismo día) y los eventos de la agenda (1 h antes; los de todo el día, a las 8:00). Hay que activarlas en cada móvil.</p></div>`;
}
async function pintarPushCard() {
  const el = $('#push-est'); if (!el) return;
  const e = await pushEstado();
  el.innerHTML = e === 'activo' ? '<span class="badge green">✓ Activadas</span> <button class="btn sm" data-action="push-probar">Probar</button> <button class="btn sm ghost" data-action="push-off">Desactivar</button>'
    : e === 'bloqueado' ? '<span class="warn-t">Bloqueadas en los ajustes del móvil: Ajustes › Notificaciones › MISAN.</span>'
    : e === 'no' ? (esIOS() && !esInstalada() ? 'En iPhone, primero añade MISAN a la pantalla de inicio (Safari › Compartir › Añadir a pantalla de inicio) y ábrela desde el icono.' : 'Este navegador no admite notificaciones.')
    : '<button class="btn primary" data-action="push-on">Activar notificaciones</button>';
}
Object.assign(Actions, {
  'push-on': async el => { try { await withSaving(el, activarPush); } catch (e) { toast(e.message || String(e), 'err', 6000); } pintarPushCard(); },
  'push-off': async () => { await desactivarPush(); pintarPushCard(); },
  'push-probar': () => mostrarAviso('🔔 MISAN', 'Las notificaciones funcionan en este móvil.', './#hub')
});
