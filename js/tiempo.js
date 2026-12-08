'use strict';
/* =====================================================================
   MISAN · EL TIEMPO EN LA ZUBIA · FECHAS ESPECIALES · TIRAR PARA ACTUALIZAR
   ---------------------------------------------------------------------
   El tiempo: Open-Meteo (gratis, sin claves) en el punto exacto de La Zubia
   (37,1206 N · 3,5850 O, 740 m de altitud, que corrige la temperatura por
   la altura). Ahora, las próximas horas, 4 días y avisos útiles (lluvia,
   calor, helada, viento, UV). Se guarda 20 minutos en el móvil.
   Fechas especiales: cumpleaños, aniversarios, fechas únicas y los meses
   del bebé (Ajustes de MISAN). Ese día el hub se pone de fiesta y el día
   sale dorado en «Esta semana». Los eventos de la agenda con «cumple»,
   «aniversario» o «santo» también se marcan.
   Tirar hacia abajo (solo en móvil): actualiza los datos al soltar.
   ===================================================================== */
const ZUBIA = { lat: 37.1206, lng: -3.585, alt: 740 };
const WMO = { 0: ['☀️', 'Despejado'], 1: ['🌤️', 'Casi despejado'], 2: ['⛅', 'Nubes y claros'], 3: ['☁️', 'Nublado'], 45: ['🌫️', 'Niebla'], 48: ['🌫️', 'Niebla con escarcha'],
  51: ['🌦️', 'Llovizna débil'], 53: ['🌦️', 'Llovizna'], 55: ['🌧️', 'Llovizna fuerte'], 56: ['🌧️', 'Llovizna helada'], 57: ['🌧️', 'Llovizna helada'], 61: ['🌦️', 'Lluvia débil'], 63: ['🌧️', 'Lluvia'], 65: ['🌧️', 'Lluvia fuerte'],
  66: ['🌧️', 'Lluvia helada'], 67: ['🌧️', 'Lluvia helada'], 71: ['🌨️', 'Nieve débil'], 73: ['🌨️', 'Nieve'], 75: ['❄️', 'Nieve fuerte'], 77: ['🌨️', 'Granizo fino'], 80: ['🌦️', 'Chubascos'], 81: ['🌧️', 'Chubascos'], 82: ['⛈️', 'Chubascos fuertes'],
  85: ['🌨️', 'Chubascos de nieve'], 86: ['❄️', 'Chubascos de nieve'], 95: ['⛈️', 'Tormenta'], 96: ['⛈️', 'Tormenta con granizo'], 99: ['⛈️', 'Tormenta con granizo'] };
const wmo = (c, dia = true) => { const w = WMO[c] || ['🌡️', '—']; return c <= 1 && !dia ? ['🌙', c ? 'Casi despejado' : 'Despejado'] : w; };
let _tiempo = null, _tiempoCargando = false;
function tiempoGuardado() { try { const t = JSON.parse(localStorage.getItem('pf_tiempo') || 'null'); return t && Date.now() - t.ts < 20 * 60000 ? t : t ? { ...t, viejo: true } : null; } catch (e) { return null; } }
async function cargarTiempo() {
  if (_tiempoCargando) return; _tiempoCargando = true;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${ZUBIA.lat}&longitude=${ZUBIA.lng}&elevation=${ZUBIA.alt}&timezone=Europe%2FMadrid&forecast_days=4`
      + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,wind_gusts_10m,precipitation'
      + '&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,is_day'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_gusts_10m_max,uv_index_max,sunrise,sunset';
    const r = await fetch(u); if (!r.ok) throw new Error('tiempo ' + r.status);
    const j = await r.json(); _tiempo = { ts: Date.now(), j };
    try { localStorage.setItem('pf_tiempo', JSON.stringify(_tiempo)); } catch (e) { /* sin almacenamiento */ }
    // Solo se repinta la tarjeta del tiempo, no toda la pantalla
    document.querySelectorAll('.hb-tiempo, .hoy-tmp').forEach(el => { el.innerHTML = tiempoHub(); });
  } catch (e) { console.warn('El tiempo no responde', e); } finally { _tiempoCargando = false; }
}
function datosTiempo() {
  const g = _tiempo || tiempoGuardado(); if (!g || g.viejo || !_tiempo) { if (!_tiempoCargando && (!g || g.viejo || !_tiempo)) setTimeout(cargarTiempo, 50); }
  if (!g) return null; const j = g.j; if (!j || !j.current) return null;
  const ahora = new Date(), hIdx = Math.max(0, j.hourly.time.findIndex(t => new Date(t) >= new Date(ahora.getTime() - 30 * 60000)));
  const horas = j.hourly.time.slice(hIdx, hIdx + 12).map((t, i) => ({ h: t.slice(11, 16), t: Math.round(j.hourly.temperature_2m[hIdx + i]), p: j.hourly.precipitation_probability[hIdx + i], c: j.hourly.weather_code[hIdx + i], dia: j.hourly.is_day[hIdx + i] }));
  const dias = j.daily.time.map((t, i) => ({ f: t, c: j.daily.weather_code[i], max: Math.round(j.daily.temperature_2m_max[i]), min: Math.round(j.daily.temperature_2m_min[i]), p: j.daily.precipitation_probability_max[i], mm: j.daily.precipitation_sum[i], racha: Math.round(j.daily.wind_gusts_10m_max[i]), uv: j.daily.uv_index_max[i], sale: j.daily.sunrise[i].slice(11, 16), pone: j.daily.sunset[i].slice(11, 16) }));
  const c = j.current;
  // Avisos útiles de hoy y mañana
  const av = [];
  const lluviaH = horas.find(x => x.p >= 50); if (lluviaH) av.push(`☔ Lluvia probable hacia las ${lluviaH.h} (${lluviaH.p} %)`);
  else if (dias[1] && dias[1].p >= 60) av.push(`☔ Mañana probable lluvia (${dias[1].p} %)`);
  if (dias[0].max >= 36) av.push(`🥵 Mucho calor: hasta ${dias[0].max}°. Ojo con el bebé al sol`); else if (dias[1] && dias[1].max >= 36) av.push(`🥵 Mañana hasta ${dias[1].max}°`);
  if (dias[1] && dias[1].min <= 0) av.push(`🧊 Helada esta noche: ${dias[1].min}°`); else if (dias[0].min <= 0 && ahora.getHours() < 11) av.push(`🧊 Helada: ${dias[0].min}°`);
  if (dias[0].racha >= 50) av.push(`💨 Rachas de viento de ${dias[0].racha} km/h`);
  if (dias[0].uv >= 8 && ahora.getHours() < 17) av.push(`🕶️ UV muy alto (${Math.round(dias[0].uv)})`);
  return { t: Math.round(c.temperature_2m), st: Math.round(c.apparent_temperature), hum: c.relative_humidity_2m, viento: Math.round(c.wind_speed_10m), c: c.weather_code, dia: c.is_day, horas, dias, av, viejo: g.viejo, ts: g.ts };
}
function tiempoHub() {
  const T = datosTiempo();
  if (!T) return `<button class="hb-tmp cargando" data-action="tmp-abrir"><span class="tm-e">🌡️</span><span class="tm-t"><b>La Zubia</b><small>Cargando el tiempo…</small></span></button>`;
  const [e, txt] = wmo(T.c, T.dia), hoy = T.dias[0];
  return `<button class="hb-tmp" data-action="tmp-abrir" aria-haspopup="dialog">
    <span class="tm-e">${e}</span><span class="tm-n">${T.t}°</span>
    <span class="tm-t"><b>${txt}</b><small>La Zubia · ↑${hoy.max}° ↓${hoy.min}°${T.av.length ? '' : ` · ${hoy.p}% lluvia`}</small></span>
    ${T.av.length ? `<span class="tm-av">${esc(T.av[0])}</span>` : ''}</button>`;
}
function htmlTiempoPop(T) {
  const [e, txt] = wmo(T.c, T.dia), hoy = T.dias[0];
  const nd = (d, i) => i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : new Date(d.f + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long' });
  const lo = Math.min(...T.dias.map(d => d.min)), hi = Math.max(...T.dias.map(d => d.max)), pc = v => Math.round((v - lo) / Math.max(1, hi - lo) * 100);
  return `<div class="tp">
    <div class="tp-top"><small>LA ZUBIA · 740 m</small><div class="tp-ahora"><span class="tp-e">${e}</span><b>${T.t}°</b></div>
      <div class="tp-txt">${txt}</div><div class="tp-mm">↑${hoy.max}° ↓${hoy.min}° · Sensación ${T.st}°</div></div>
    ${T.av.length ? `<div class="tp-avs">${T.av.map(a => `<span>${esc(a)}</span>`).join('')}</div>` : ''}
    <div class="tp-sec">Próximas horas</div>
    <div class="tm-hs">${T.horas.map(h => `<div><small>${h.h}</small><span>${wmo(h.c, h.dia)[0]}</span><b>${h.t}°</b>${h.p >= 20 ? `<i>${h.p}%</i>` : '<i></i>'}</div>`).join('')}</div>
    <div class="tp-sec">Próximos días</div>
    <div class="tm-ds">${T.dias.map((d, i) => `<div><b>${nd(d, i)}</b><span>${wmo(d.c)[0]}</span><small>${d.p >= 20 ? `💧${d.p}%` : ''}</small><em>${d.min}° <i style="--a:${pc(d.min)}%;--b:${pc(d.max)}%"></i> ${d.max}°</em></div>`).join('')}</div>
    <div class="tp-grid">
      <div><small>Humedad</small><b>${T.hum}%</b></div><div><small>Viento</small><b>${T.viento} km/h</b></div>
      <div><small>Rachas hoy</small><b>${hoy.racha} km/h</b></div><div><small>Índice UV</small><b>${Math.round(hoy.uv)}</b></div>
      <div><small>Lluvia hoy</small><b>${hoy.mm} mm</b></div><div><small>Sol ☀️</small><b class="tp-sol">${hoy.sale}<br>${hoy.pone}</b></div></div>
    <div class="tm-pie">Datos de Open-Meteo${T.ts ? ' · actualizado a las ' + new Date(T.ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : ''}</div></div>`;
}
Actions['tmp-abrir'] = () => {
  const T = datosTiempo(); if (!T) { if (typeof toast === 'function') toast('Cargando el tiempo…'); if (typeof cargarTiempo === 'function') cargarTiempo(); return; }
  const m = modal(htmlTiempoPop(T)); m.el.classList.add('tm-modal'); m.el.parentNode.classList.add('tm-back');
  const esc_ = ev => { if (ev.key === 'Escape') { m.close(); document.removeEventListener('keydown', esc_); } }; document.addEventListener('keydown', esc_);
};

/* ---------- Fechas especiales ---------- */
const TIPOS_FE = { cumple: ['🎂', 'Cumpleaños'], aniv: ['💍', 'Aniversario'], meses: ['👶', 'Meses del bebé'], unica: ['⭐', 'Fecha única'] };
const fechasEsp = () => (typeof ajV === 'function' && ajV('fechas_especiales')) || [];
/** Lo especial de un día (AAAA-MM-DD): [{ emoji, texto }] */
function especialesDe(iso) {
  const out = [], [y, m, d] = iso.split('-').map(Number);
  for (const f of fechasEsp()) {
    if (!f.fecha) continue; const [fy, fm, fd] = f.fecha.split('-').map(Number), e = f.emoji || TIPOS_FE[f.tipo || 'cumple'][0];
    if ((f.tipo === 'cumple' || f.tipo === 'aniv' || !f.tipo) && fm === m && fd === d && y >= fy) {
      const n = y - fy; out.push({ e, txt: f.tipo === 'aniv' ? `${f.nombre}${n ? ` · ${n} año${n === 1 ? '' : 's'}` : ''}` : `Cumpleaños de ${f.nombre}${n ? ` · ${n} año${n === 1 ? '' : 's'}` : ''}` });
    } else if (f.tipo === 'meses' && fd === d && (y * 12 + m) > (fy * 12 + fm)) {
      const n = (y * 12 + m) - (fy * 12 + fm); if (n < 24) out.push({ e, txt: `${f.nombre} cumple ${n} ${n === 1 ? 'mes' : 'meses'}` });
      else if (n % 12 === 0) out.push({ e: '🎂', txt: `Cumpleaños de ${f.nombre} · ${n / 12} años` });
    } else if (f.tipo === 'unica' && f.fecha === iso) out.push({ e, txt: f.nombre });
  }
  return out;
}
const esEventoEspecial = e => /cumple|aniversario|\bsanto\b|onomastica/i.test(String(e.t).normalize('NFD').replace(/[̀-ͯ]/g, ''));
function renderFechasCard() {
  const L = fechasEsp();
  return `<div class="card"><div class="card-head"><h3>🎉 Fechas especiales</h3><span class="sub">${L.length || ''}</span></div>
    <p class="small muted" style="margin-top:0">Ese día el hub se pone de fiesta y el día sale dorado en «Esta semana». Comunes a la familia.</p>
    ${L.length ? `<div class="fe-l">${L.map((f, i) => `<button class="fe-it" data-action="fe-edit" data-i="${i}"><span>${f.emoji || TIPOS_FE[f.tipo || 'cumple'][0]}</span><b>${esc(f.nombre)}</b><small>${TIPOS_FE[f.tipo || 'cumple'][1]} · ${fmtDate(f.fecha)}</small></button>`).join('')}</div>` : ''}
    <div class="btn-row" style="margin-top:10px"><button class="btn" data-action="fe-edit">＋ Añadir fecha</button></div></div>`;
}
Actions['fe-edit'] = el => {
  const L = [...fechasEsp()], i = el.dataset.i != null ? +el.dataset.i : null, f = i != null ? { ...L[i] } : { tipo: 'cumple', emoji: '' };
  const m = modal(`<h3>${i != null ? 'Editar fecha' : 'Nueva fecha especial'}</h3>
    <div class="form-grid"><div class="full"><label>Tipo</label><div class="cp-secs" id="fe-t">${Object.entries(TIPOS_FE).map(([k, [e, l]]) => `<button type="button" class="${k === f.tipo ? 'on' : ''}" data-t="${k}">${e} ${l}</button>`).join('')}</div></div>
      <div class="full"><label for="fe-n">Nombre</label><input id="fe-n" placeholder="Julia, Boda, el bebé…" value="${esc(f.nombre || '')}"></div>
      <div><label for="fe-f">Fecha (de nacimiento, de la boda…)</label><input id="fe-f" type="date" value="${f.fecha || ''}"></div>
      <div><label for="fe-e">Emoji (opcional)</label><input id="fe-e" maxlength="4" placeholder="🎂" value="${esc(f.emoji || '')}"></div></div>
    <div class="actions">${i != null ? '<button class="btn danger ghost" id="fe-del">Borrar</button>' : ''}<button class="btn primary" id="fe-ok">Guardar</button></div>`);
  m.el.querySelector('#fe-t').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; f.tipo = b.dataset.t; m.el.querySelectorAll('#fe-t button').forEach(o => o.classList.toggle('on', o === b)); });
  const guardar = async (lista, btn) => { const r = await withSaving(btn, () => ajGuardar('fechas_especiales', lista), 'Guardado'); if (r !== FAIL) { m.close(); render(); } };
  const del = m.el.querySelector('#fe-del'); if (del) del.addEventListener('click', e => { L.splice(i, 1); guardar(L, e.target); });
  m.el.querySelector('#fe-ok').addEventListener('click', e => {
    f.nombre = m.el.querySelector('#fe-n').value.trim(); f.fecha = m.el.querySelector('#fe-f').value; f.emoji = m.el.querySelector('#fe-e').value.trim();
    if (!f.nombre || !f.fecha) { toast('Pon nombre y fecha', 'warn'); return; }
    if (i != null) L[i] = f; else L.push(f); guardar(L, e.target);
  });
};

/* ---------- Tirar hacia abajo para actualizar (solo en pantallas táctiles) ---------- */
(function tirarParaActualizar() {
  if (!('ontouchstart' in window)) return;
  const UMBRAL = 72; let y0 = 0, x0 = 0, activo = false, dy = 0, ind = null, ocupado = false;
  const pinta = () => { if (!ind) { ind = document.createElement('div'); ind.className = 'ptr'; ind.innerHTML = `<span>${icono('refresh')}</span>`; document.body.appendChild(ind); }
    const p = Math.min(dy / UMBRAL, 1); ind.style.transform = `translate(-50%, ${Math.min(dy * .6, 70)}px) rotate(${p * 270}deg)`; ind.style.opacity = String(p); ind.classList.toggle('listo', dy >= UMBRAL); };
  const quita = () => { if (ind) { const i = ind; ind = null; i.style.transition = 'transform .25s, opacity .25s'; i.style.opacity = '0'; setTimeout(() => i.remove(), 260); } };
  document.addEventListener('touchstart', e => {
    activo = false; if (ocupado || e.touches.length !== 1 || window.scrollY > 2 || document.querySelector('.modal-back, #drawer.open') || (typeof faceIdPendiente === 'function' && faceIdPendiente())) return;
    if (e.target.closest && e.target.closest('.hb-dock, input, textarea, select, .ac-map, .tm-hs')) return;
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; activo = true;
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!activo) return; const t = e.touches[0], d = t.clientY - y0;
    if (d < 0 || Math.abs(t.clientX - x0) > Math.abs(d)) { if (dy === 0) activo = false; return; }
    if (window.scrollY > 2) { activo = false; quita(); return; }
    dy = d; pinta();
  }, { passive: true });
  document.addEventListener('touchend', async () => {
    if (!activo) return; activo = false;
    if (dy < UMBRAL) { quita(); return; }
    ocupado = true; if (ind) { ind.classList.add('gira'); ind.style.transform = 'translate(-50%, 50px)'; }
    if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) { /* sin vibración */ }
    try { S.cacheRapida = S.cacheRapida || true; await loadAll(); _tiempo = null; try { localStorage.removeItem('pf_tiempo'); } catch (e) { /* */ } cargarTiempo(); }
    finally { S.cacheRapida = null; ocupado = false; quita(); }
  }, { passive: true });
})();

/* ---------- Uso de la base de datos (estimación desde los datos cargados) ----------
   Supabase gratis: 500 MB de base de datos. Las fotos de tickets no se guardan nunca, solo los datos leídos. */
function renderUsoBDCard() {
  const tablas = Object.keys(ORDER).map(t => [t, t === 'ajustes' ? S.ajustesRows : S[t]]).filter(([, v]) => Array.isArray(v));
  const T = tablas.map(([t, v]) => { const b = new Blob([JSON.stringify(v)]).size; return { t, n: v.length, b }; }).sort((a, b) => b.b - a.b);
  const datos = T.reduce((s, x) => s + x.b, 0), filas = T.reduce((s, x) => s + x.n, 0);
  // Postgres ocupa más que el JSON (cabeceras de fila, índices, historial interno): ×3 es una estimación prudente; +25 MB fijos del propio Supabase
  const est = datos * 3 / 1048576 + 25, pct = Math.min(100, est / 500 * 100);
  const mb = b => b > 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
  return `<div class="card"><h3>💾 Uso de la base de datos</h3>
    <div class="bd-bar"><i style="width:${Math.max(2, pct).toFixed(1)}%"></i></div>
    <p class="small"><b>≈ ${est.toFixed(0)} MB de 500 MB</b> (${pct.toFixed(1).replace('.', ',')} %) · ${filas.toLocaleString('es-ES')} filas, ${mb(datos)} de datos reales.</p>
    <p class="small muted">Lo que más ocupa: ${T.slice(0, 4).map(x => `${esc(x.t)} ${mb(x.b)}`).join(' · ')}. Las fotos de tickets no se guardan: solo los productos y precios leídos. Las copias de seguridad van aparte (Storage, 1 GB gratis).</p>
    <button class="btn sm ghost" id="bd-sql">Copiar consulta para ver el dato exacto en Supabase</button></div>`;
}
document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('#bd-sql')) return;
  const sql = "select relname as tabla, pg_size_pretty(pg_total_relation_size(relid)) as tamano, n_live_tup as filas from pg_stat_user_tables order by pg_total_relation_size(relid) desc;\nselect pg_size_pretty(pg_database_size(current_database())) as total;";
  (navigator.clipboard ? navigator.clipboard.writeText(sql) : Promise.reject()).then(() => toast('Copiada: pégala en Supabase › SQL Editor › Run'), () => toast('No se pudo copiar'));
});
