// =====================================================================
//  IPC (INE) · GitHub Actions (.github/workflows/ipc.yml)
// ---------------------------------------------------------------------
//  Guarda en Supabase (tabla ajustes, clave "ipc") la variación ANUAL del IPC nacional, general y por
//  grupos de gasto (alimentos, vivienda, transporte…), mes a mes. La app la usa en Análisis › Mi inflación
//  para comparar «cuánto te ha subido la vida» con el IPC oficial y calcular tu IPC con tu propia cesta.
//  Tablas del INE (API pública, sin clave):
//    · 50913  IPC base 2021 (ECOICOP, 12 grupos), histórico hasta diciembre de 2025
//    · la tabla vigente «Índices nacionales: general y de grupos ECOICOP» (base 2025, 13 grupos): se busca sola
//      entre las tablas de la operación IPC (así sigue funcionando si el INE cambia su número)
//  Las tasas anuales no dependen de la base, así que se encadenan sin más (la base nueva manda si coinciden).
//  Lo lanza ipc.yml cada viernes (o a mano). Si ya tiene el último mes publicado y consultó hace < 7 días, no hace nada.
//  Secretos: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY. Sin dependencias: Node 20.
//  Pruebas: INE_FIXTURE=ruta.json usa un archivo local { "78824": [...], "50913": [...] }.
// =====================================================================
import { readFileSync } from 'node:fs';

const URL_SB = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY_SB = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
if (!URL_SB || !KEY_SB) { console.error('Faltan los secretos SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY en GitHub.'); process.exit(1); }
const H = { apikey: KEY_SB, 'Content-Type': 'application/json', ...(KEY_SB.startsWith('eyJ') ? { Authorization: `Bearer ${KEY_SB}` } : {}) };
async function sb(path, opts = {}) {
  const r = await fetch(`${URL_SB}/rest/v1/${path}`, { ...opts, headers: { ...H, ...(opts.headers || {}) } });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}

const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Grupo del INE (nombre de la serie, base 2021 o 2025) → clave que usa la app (js/inflacion.js, GRUPOS_IPC). El orden importa. */
const GRUPOS = [
  ['general', /indice general|\bgeneral\b/],
  ['alimentos', /alimentos/],
  ['alcohol', /alcoholicas y tabaco|tabaco|estupefacientes/],
  ['vestido', /vestido|calzado/],
  ['vivienda', /vivienda, agua|electricidad, gas/],
  ['hogar', /muebles|mobiliario|equipamiento del hogar|articulos del hogar|mantenimiento (corriente|rutinario) del hogar/],
  ['sanidad', /sanidad|salud/],
  ['transporte', /transporte/],
  ['comunicaciones', /comunicacion|informacion y comunicaciones/],
  ['ocio', /ocio|recreativ|deporte|cultura/],
  ['ensenanza', /ensenanza|educacion/],
  ['restaurantes', /restaurantes|alojamiento|hoteles/],
  ['seguros', /seguros|servicios financieros/],
  ['otros', /otros bienes|cuidado personal|bienes diversos|proteccion social/]
];
/** 'AAAA-MM' de un dato del INE (T3_Periodo 'M11', FK_Periodo 1-12 o la fecha). */
function mesDato(d) {
  let m = String(d.NombrePeriodo || '').match(/^(\d{4})\s*M(\d{1,2})$/i);
  if (m) return `${m[1]}-${String(+m[2]).padStart(2, '0')}`;
  const t = String(d.T3_Periodo || ''); m = t.match(/^M(\d{1,2})$/i);
  if (m && d.Anyo) return `${d.Anyo}-${String(+m[1]).padStart(2, '0')}`;
  const p = Number(d.FK_Periodo); if (p >= 1 && p <= 12 && d.Anyo) return `${d.Anyo}-${String(p).padStart(2, '0')}`;
  const f = new Date(typeof d.Fecha === 'number' ? d.Fecha : Date.parse(d.Fecha));
  if (isNaN(f)) return null;
  // Fecha en hora española (p. ej. 2025-12-01T00:00+01:00 = 30/11 23:00 UTC): se suma medio día para no caer en el mes anterior
  const g = new Date(f.getTime() + 12 * 3600e3); return `${g.getUTCFullYear()}-${String(g.getUTCMonth() + 1).padStart(2, '0')}`;
}
/** Lee una tabla del INE → { grupo: { 'AAAA-MM': variación anual % } } solo con las series NACIONALES de «Variación anual». */
function parsearTabla(series, sinTerritorio = false) {
  const out = {};
  for (const s of series || []) {
    // Nombres según la tabla: «Nacional. Alimentos y bebidas no alcohólicas. Variación anual.» (base 2021)
    // o «01 Alimentos y bebidas no alcohólicas, Variación anual» (base 2025, tabla solo nacional)
    const n = norm(s.Nombre).trim();
    if (!/variacion anual/.test(n)) continue;
    const nac = /^(total )?nacional[.,]\s*/.test(n);
    if (!sinTerritorio && !nac) continue;
    const grupo = n.replace(/^(total )?nacional[.,]\s*/, '').replace(/[.,]?\s*(tasa de )?variacion anual.*$/, '').replace(/^\d+\s+/, '').replace(/\.+$/, '').trim();
    if (sinTerritorio && grupo.includes('.')) continue;   // otra dimensión (p. ej. «Andalucía. Índice general»)
    const g = GRUPOS.find(([, re]) => re.test(grupo)); if (!g) continue;
    // «Índice general» solo si de verdad es el general (no «general» dentro de otro nombre)
    if (g[0] === 'general' && !/^(indice )?general$/.test(grupo)) continue;
    for (const d of s.Data || []) {
      if (d.Valor === null || d.Valor === undefined || d.Secreto) continue;
      const ym = mesDato(d), v = Number(d.Valor); if (!ym || !isFinite(v)) continue;
      (out[g[0]] ||= {})[ym] = Math.round(v * 100) / 100;
    }
  }
  return out;
}

async function tabla(id) {
  if (process.env.INE_FIXTURE) { const f = JSON.parse(readFileSync(process.env.INE_FIXTURE, 'utf8')); return f[id] || []; }
  const r = await fetch(`https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/${id}?nult=40&tip=A`, { headers: { 'User-Agent': 'patrimonio-familiar (IPC mensual)' } });
  if (!r.ok) throw new Error(`INE ${id}: HTTP ${r.status}`);
  return r.json();
}

const hoy = new Date().toISOString().slice(0, 10);
const prev = ((await sb('ajustes?select=valor&clave=eq.ipc')) || [])[0];
const forzar = process.env.FORZAR === '1' || process.env.INE_FIXTURE;
if (prev && prev.valor && prev.valor.consultado && (Date.parse(hoy) - Date.parse(prev.valor.consultado)) / 864e5 < 7 && !forzar) {
  console.log(`IPC ya consultado el ${prev.valor.consultado} (último mes ${prev.valor.ultimo}). Nada que hacer.`); process.exit(0);
}
/** Tablas «Índices nacionales: general y de grupos» del IPC (no IPCA ni anuarios), de la más antigua a la más reciente. */
async function tablasVigentes() {
  if (process.env.INE_FIXTURE) return ['78824'];
  try {
    const r = await fetch('https://servicios.ine.es/wstempus/js/ES/TABLAS_OPERACION/IPC', { headers: { 'User-Agent': 'patrimonio-familiar (IPC mensual)' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const L = (await r.json()).filter(t => { const n = norm(t.Nombre); return /indices nacionales/.test(n) && /general y de grupos/.test(n) && !/ipca|armonizad|anual|subgrupo|impuestos constantes|constante/.test(n); });
    L.sort((a, b) => (Number(a.Ultima_Modificacion) || 0) - (Number(b.Ultima_Modificacion) || 0) || Number(a.Id) - Number(b.Id));
    console.log(`Tablas del INE encontradas: ${L.map(t => `${t.Id} «${t.Nombre}»`).join(' · ') || 'ninguna'}`);
    return L.slice(-4).map(t => String(t.Id));
  } catch (e) { console.warn(`No se pudo listar las tablas del IPC: ${e.message}`); return []; }
}
const tablas = process.env.INE_TABLAS ? process.env.INE_TABLAS.split(',').map(x => x.trim()).filter(Boolean)
  : [...new Set(['50913', ...(await tablasVigentes()).filter(id => id !== '50913')])];
const series = {};
for (const id of tablas) {                    // primero el histórico; la base nueva manda en los meses que coinciden
  try {
    const datos = await tabla(id); let t = parsearTabla(datos);
    if (!Object.keys(t).length) t = parsearTabla(datos, true);   // tabla solo nacional, sin «Nacional.» en el nombre
    // Solo tablas mensuales (alguna «general y de grupos» es de medias anuales: daría un dato por año)
    const hace2 = `${new Date().getUTCFullYear() - 2}-01`, recientes = Object.keys(t.general || {}).filter(m => m >= hace2).length;
    if (recientes < 6) { console.log(`Tabla ${id}: no es mensual o no tiene datos recientes, se ignora.`); continue; }
    for (const [k, v] of Object.entries(t)) series[k] = { ...(series[k] || {}), ...v };
    console.log(`Tabla ${id}: ${Object.keys(t).length} grupos (${Object.keys(t).join(', ')})${t.general ? ` · general: ${Object.entries(t.general).sort().slice(-3).map(([m, v]) => `${m} ${v} %`).join(', ')}` : ''}`);
    if (!Object.keys(t).length) console.log(`  Ejemplo: ${JSON.stringify((Array.isArray(datos) ? datos : [])[2] || null).slice(0, 600)}`);
    if (!Object.keys(t).length) console.log(`  Series de ejemplo: ${(Array.isArray(datos) ? datos : [datos]).slice(0, 8).map(x => x && (x.Nombre || JSON.stringify(x).slice(0, 120))).join(' | ')} · total ${Array.isArray(datos) ? datos.length : '?'}`);
  } catch (e) { console.warn(`Tabla ${id}: ${e.message}`); }
}
if (!series.general || !Object.keys(series.general).length) { console.error('No se obtuvo el IPC general.'); process.exit(prev ? 0 : 1); }
// Solo los últimos 4 años
const corte = `${new Date().getUTCFullYear() - 4}-01`;
for (const k of Object.keys(series)) for (const m of Object.keys(series[k])) if (m < corte) delete series[k][m];
const ultimo = Object.keys(series.general).sort().pop();
const valor = { consultado: hoy, ultimo, fuente: 'INE · IPC nacional, tasa de variación anual', series };
await sb('ajustes?on_conflict=clave', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify([{ clave: 'ipc', valor, updated_at: new Date().toISOString() }]) });
console.log(`Guardado: IPC general ${series.general[ultimo]} % en ${ultimo}${prev && prev.valor && prev.valor.ultimo !== ultimo ? ` (antes ${prev.valor.ultimo})` : ''} · ${Object.keys(series).length} grupos.`);
