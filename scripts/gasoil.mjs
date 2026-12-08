// =====================================================================
//  PRECIO DEL GASOIL  ·  lo ejecuta GitHub Actions (.github/workflows/gasoil.yml) cada día
// ---------------------------------------------------------------------
//  Fuente oficial y gratuita: Ministerio para la Transición Ecológica (Geoportal de gasolineras),
//  API REST pública sin clave. Calcula la media del Gasóleo A de todas las gasolineras de España
//  de cada día y la guarda en Supabase (ajustes.gasoil_precios = { 'AAAA-MM-DD': €/l }).
//  · Cada día añade el de hoy.
//  · Además rellena hacia atrás los días de vuestros viajes de autocaravana que aún no tengan precio
//    (hasta 25 días por ejecución), para que cada viaje use el precio de sus fechas.
//  La app calcula el gasoil de cada ruta con la media de los días marcados (y para viajes futuros,
//  con el último precio conocido).
//  Secretos: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (los mismos que el resto de tareas).
// =====================================================================
const URL_SB = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY_SB = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
if (!URL_SB || !KEY_SB) { console.error('Faltan los secretos SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY en GitHub.'); process.exit(1); }
const H = { apikey: KEY_SB, 'Content-Type': 'application/json', ...(KEY_SB.startsWith('eyJ') ? { Authorization: `Bearer ${KEY_SB}` } : {}) };
async function sb(path, opts = {}) {
  const r = await fetch(`${URL_SB}/rest/v1/${path}`, { ...opts, headers: { ...H, ...(opts.headers || {}) } });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const ajuste = async k => ((await sb(`ajustes?select=valor&clave=eq.${k}`)) || [])[0]?.valor || null;
const guardar = (clave, valor) => sb('ajustes?on_conflict=clave', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ clave, valor, updated_at: new Date().toISOString() }]) });

const API = 'https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes';
const hoyMadrid = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const HOY = iso(hoyMadrid);
const media = lista => { const v = (lista || []).map(e => parseFloat(String(e['Precio Gasoleo A'] || '').replace(',', '.'))).filter(x => x > .5 && x < 4); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 1000) / 1000 : null; };
async function precioDia(f) {
  const [y, m, d] = f.split('-'), url = f === HOY ? `${API}/EstacionesTerrestres/` : `${API}/EstacionesTerrestresHist/${d}-${m}-${y}`;
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (MISAN; precio gasoil familiar)' } });
      if (r.ok) { const j = JSON.parse((await r.text()).replace(/^\uFEFF/, '')); const m = media(j.ListaEESSPrecio); if (m) return m; console.warn(f, 'respuesta sin precios:', j.ResultadoConsulta || Object.keys(j)); }
      else console.warn(f, 'HTTP', r.status); }
    catch (e) { console.warn(f, 'error:', e.message, e.cause ? (e.cause.code || e.cause.message) : ''); }
    await new Promise(r => setTimeout(r, 3000 * (i + 1)));
  }
  return null;
}
const P = (await ajuste('gasoil_precios')) || {};
const pedir = new Set();
if (P[HOY] == null) pedir.add(HOY);
// Días de los viajes (pasados) sin precio
let rutas = [];
try { rutas = (await sb('ac_rutas?select=inicio,fin&inicio=not.is.null')) || []; } catch (e) { console.warn('Sin tabla de rutas:', e.message); }
const faltan = [];
for (const r of rutas) {
  let d = new Date(r.inicio + 'T12:00:00'); const fin = new Date((r.fin && r.fin >= r.inicio ? r.fin : r.inicio) + 'T12:00:00');
  for (let n = 0; d <= fin && n < 60; n++, d = new Date(d.getTime() + 864e5)) { const f = iso(d); if (f < HOY && P[f] == null && f >= '2007-01-01') faltan.push(f); }
}
[...new Set(faltan)].sort().reverse().slice(0, 25).forEach(f => pedir.add(f));
let n = 0;
for (const f of pedir) { const p = await precioDia(f); if (p) { P[f] = p; n++; console.log(f, p, '€/l'); } else console.warn(f, 'sin datos'); }
if (n) { await guardar('gasoil_precios', P); console.log(`Guardados ${n} días. Total: ${Object.keys(P).length}`); } else console.log('Nada nuevo');
