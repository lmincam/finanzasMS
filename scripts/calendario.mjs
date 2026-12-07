// =====================================================================
//  CALENDARIO DE LA FAMILIA (Google Calendar) · GitHub Actions (.github/workflows/calendario.yml)
// ---------------------------------------------------------------------
//  Lee el calendario compartido de Google por su «Dirección secreta en formato iCal» y guarda los
//  próximos eventos en Supabase (tabla ajustes, clave "calendario_familia"). El hub de MISAN los enseña.
//  Se hace aquí y no en el móvil porque Google no deja leer ese enlace desde una página web (CORS),
//  y así el enlace secreto no sale de GitHub.
//  Entiende eventos de día entero y con hora, zonas horarias, repeticiones (diaria, semanal con días,
//  mensual y anual, con INTERVAL, COUNT y UNTIL), excepciones (EXDATE), cambios de una repetición
//  (RECURRENCE-ID) y eventos cancelados.
//  Secretos: GCAL_ICS_URL (uno o varios enlaces separados por espacios o saltos de línea),
//            SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY. Sin dependencias: Node 20.
//  Pruebas: ICS_FIXTURE=ruta.ics lee un archivo local y SIN_GUARDAR=1 solo lo imprime.
// =====================================================================
import { readFileSync } from 'node:fs';

const TZ = 'Europe/Madrid', DIAS_ATRAS = 1, DIAS_ADELANTE = 180, MAX = 300;
const URLS = (process.env.GCAL_ICS_URL || '').split(/\s+/).filter(Boolean);
const URL_SB = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY_SB = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const FIXTURE = process.env.ICS_FIXTURE, SIN_GUARDAR = !!process.env.SIN_GUARDAR;
if (!URLS.length && !FIXTURE) { console.error('Falta el secreto GCAL_ICS_URL en GitHub (la «Dirección secreta en formato iCal» del calendario).'); process.exit(1); }
if (!SIN_GUARDAR && (!URL_SB || !KEY_SB)) { console.error('Faltan los secretos SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY en GitHub.'); process.exit(1); }

/* ---------- Fechas en hora de Madrid ---------- */
const pad = n => String(n).padStart(2, '0');
const fmtLocal = d => { // Date → 'AAAA-MM-DDTHH:MM' en hora de Madrid
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
};
/** Hora de pared en una zona → Date (UTC). */
function deZona(y, mo, d, h, mi, s, tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  const enZona = new Date(new Date(guess).toLocaleString('en-US', { timeZone: tz || TZ }));
  const enUtc = new Date(new Date(guess).toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess - (enZona - enUtc));
}
/** Valor de DTSTART/DTEND → { todo, local: 'AAAA-MM-DD' o 'AAAA-MM-DDTHH:MM' } */
function leerFecha(valor, params) {
  const m = String(valor).match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return null;
  if (!m[4] || /VALUE=DATE(?!-)/.test(params)) return { todo: true, local: `${m[1]}-${m[2]}-${m[3]}` };
  const tz = (params.match(/TZID=([^;:]+)/) || [])[1];
  const d = m[7] ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])) : deZona(+m[1], +m[2], +m[3], +m[4], +m[5], +m[6], tz && tz.replace(/"/g, ''));
  return { todo: false, local: fmtLocal(d) };
}

/* ---------- Lectura del .ics ---------- */
function eventosICS(texto) {
  const lineas = texto.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const evs = []; let ev = null;
  const unesc = s => s.replace(/\\n/gi, ' · ').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\').trim();
  for (const l of lineas) {
    if (l === 'BEGIN:VEVENT') { ev = { exdates: [] }; continue; }
    if (l === 'END:VEVENT') { if (ev) evs.push(ev); ev = null; continue; }
    if (!ev) continue;
    const i = l.indexOf(':'); if (i < 0) continue;
    const izq = l.slice(0, i), valor = l.slice(i + 1), [nombre, ...ps] = izq.split(';'), params = ps.join(';');
    if (nombre === 'SUMMARY') ev.titulo = unesc(valor);
    else if (nombre === 'LOCATION') ev.lugar = unesc(valor);
    else if (nombre === 'UID') ev.uid = valor;
    else if (nombre === 'STATUS') ev.estado = valor;
    else if (nombre === 'DTSTART') ev.ini = leerFecha(valor, params);
    else if (nombre === 'DTEND') ev.fin = leerFecha(valor, params);
    else if (nombre === 'RRULE') ev.rrule = Object.fromEntries(valor.split(';').map(x => x.split('=')));
    else if (nombre === 'EXDATE') for (const v of valor.split(',')) { const f = leerFecha(v, params); if (f) ev.exdates.push(f.local); }
    else if (nombre === 'RECURRENCE-ID') ev.recId = leerFecha(valor, params);
  }
  return evs.filter(e => e.ini);
}

/* ---------- Repeticiones ---------- */
const sumarDias = (iso, n) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
const diaSemana = iso => new Date(iso.slice(0, 10) + 'T12:00:00Z').getUTCDay();
const DSEM = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
const duracionDias = e => e.fin ? Math.round((Date.parse(e.fin.local.slice(0, 10)) - Date.parse(e.ini.local.slice(0, 10))) / 864e5) : 0;
function ocurrencias(e, desde, hasta) {
  const hora = e.ini.local.slice(10), base = e.ini.local.slice(0, 10);
  if (!e.rrule) return [e.ini.local];
  const r = e.rrule, freq = r.FREQ, intv = +(r.INTERVAL || 1), count = r.COUNT ? +r.COUNT : Infinity;
  const until = r.UNTIL ? (leerFecha(r.UNTIL, r.UNTIL.length === 8 ? 'VALUE=DATE' : '') || {}).local : null;
  const bydays = (r.BYDAY || '').split(',').filter(Boolean).map(x => DSEM[x.slice(-2)]);
  const out = []; let n = 0;
  const empuja = dia => { n++; const loc = dia + hora; if (until && loc.slice(0, 10) > until.slice(0, 10)) return false; if (dia >= desde && dia <= hasta) out.push(loc); return n < count && dia <= hasta; };
  if (freq === 'DAILY') { for (let d = base; ; d = sumarDias(d, intv)) if (!empuja(d)) break; }
  else if (freq === 'WEEKLY') {
    const dias = bydays.length ? bydays : [diaSemana(base)];
    let lunes = sumarDias(base, -((diaSemana(base) + 6) % 7));
    for (let s = 0; s < 2000; s++, lunes = sumarDias(lunes, 7 * intv)) {
      let seguir = true;
      for (const dw of [...dias].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))) {
        const d = sumarDias(lunes, (dw + 6) % 7); if (d < base) continue;
        if (!empuja(d)) { seguir = false; break; }
      }
      if (!seguir) break;
    }
  } else if (freq === 'MONTHLY' || freq === 'YEARLY') {
    const [y0, m0, d0] = base.split('-').map(Number);
    for (let k = 0; k < 2000; k++) {
      const mesesMas = freq === 'MONTHLY' ? k * intv : k * 12 * intv;
      const y = y0 + Math.floor((m0 - 1 + mesesMas) / 12), m = ((m0 - 1 + mesesMas) % 12) + 1;
      let d;
      const bd = (r.BYDAY || '').match(/^(-?\d)([A-Z]{2})$/);
      if (freq === 'MONTHLY' && bd) {   // p. ej. «el segundo martes de cada mes»
        const nth = +bd[1], dw = DSEM[bd[2]], ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
        const dias = []; for (let x = 1; x <= ultimo; x++) if (new Date(Date.UTC(y, m - 1, x)).getUTCDay() === dw) dias.push(x);
        const x = nth > 0 ? dias[nth - 1] : dias[dias.length + nth]; if (!x) continue; d = `${y}-${pad(m)}-${pad(x)}`;
      } else {
        if (new Date(Date.UTC(y, m - 1, d0)).getUTCMonth() !== m - 1) continue;   // 31 en meses de 30: se salta, como Google
        d = `${y}-${pad(m)}-${pad(d0)}`;
      }
      if (d < base) continue;
      if (!empuja(d)) break;
    }
  } else return [e.ini.local];
  return out;
}

/** Todo el texto de la agenda en mayúsculas, se escriba como se escriba en Google Calendar. */
const MAY = s => String(s).toLocaleUpperCase('es-ES');

/* ---------- Principal ---------- */
const hoy = fmtLocal(new Date()).slice(0, 10), desde = sumarDias(hoy, -DIAS_ATRAS), hasta = sumarDias(hoy, DIAS_ADELANTE);
let todos = [];
const fuentes = FIXTURE ? [readFileSync(FIXTURE, 'utf8')] : await Promise.all(URLS.map(async u => {
  const r = await fetch(u); if (!r.ok) throw new Error(`Google respondió ${r.status} al pedir el calendario. ¿Está bien copiada la dirección secreta?`);
  return r.text();
}));
for (const txt of fuentes) {
  const evs = eventosICS(txt);
  const cambios = evs.filter(e => e.recId), base = evs.filter(e => !e.recId);
  for (const e of base) {
    if (e.estado === 'CANCELLED') continue;
    const dur = duracionDias(e), finHora = e.fin && !e.fin.todo ? e.fin.local.slice(10) : '';
    for (const loc of ocurrencias(e, sumarDias(desde, -Math.max(0, dur)), hasta)) {
      if (e.exdates.some(x => x.slice(0, 10) === loc.slice(0, 10))) continue;
      const cambio = cambios.find(c => c.uid === e.uid && c.recId.local.slice(0, 10) === loc.slice(0, 10));
      if (cambio) continue;   // la repetición cambiada va aparte, con sus datos
      const fin = e.ini.todo ? (dur > 1 ? sumarDias(loc, dur - 1) : null) : (e.fin ? sumarDias(loc, dur) + finHora : null);
      todos.push({ t: MAY(e.titulo || '(sin título)'), ini: loc, fin, todo: !!e.ini.todo, lugar: e.lugar ? MAY(e.lugar) : null });
    }
  }
  for (const c of cambios) {
    if (c.estado === 'CANCELLED') continue;
    const dur = duracionDias(c);
    todos.push({ t: MAY(c.titulo || '(sin título)'), ini: c.ini.local, fin: c.ini.todo ? (dur > 1 ? sumarDias(c.ini.local, dur - 1) : null) : (c.fin ? c.fin.local : null), todo: !!c.ini.todo, lugar: c.lugar ? MAY(c.lugar) : null });
  }
}
// Solo lo que no ha terminado (desde ayer) y en los próximos meses
todos = todos.filter(e => (e.fin || e.ini).slice(0, 10) >= desde && e.ini.slice(0, 10) <= hasta)
  .sort((a, b) => a.ini.localeCompare(b.ini) || a.t.localeCompare(b.t, 'es')).slice(0, MAX);
const valor = { actualizado: new Date().toISOString(), eventos: todos };
console.log(`${todos.length} eventos entre ${desde} y ${hasta}.`);
if (SIN_GUARDAR) { console.log(JSON.stringify(todos.slice(0, 15), null, 2)); process.exit(0); }
const H = { apikey: KEY_SB, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal', ...(KEY_SB.startsWith('eyJ') ? { Authorization: `Bearer ${KEY_SB}` } : {}) };
const r = await fetch(`${URL_SB}/rest/v1/ajustes?on_conflict=clave`, { method: 'POST', headers: H, body: JSON.stringify([{ clave: 'calendario_familia', valor, updated_at: new Date().toISOString() }]) });
if (!r.ok) { console.error(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`); process.exit(1); }
console.log('Guardado en Supabase ✓');
