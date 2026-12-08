'use strict';
/* =====================================================================
   AUTOCARAVANA · RUTAS E INVENTARIO
   ---------------------------------------------------------------------
   Rutas: cada viaje con sus paradas en orden (área de autocaravanas,
   camping, pernocta libre, visita, servicios). Mapa (OpenStreetMap),
   km y horas por etapa (OSRM), noches, gasoil estimado y botón para
   navegar toda la ruta en Google Maps.
   park4night no tiene acceso público para otras apps: cada parada guarda
   su enlace de park4night (Compartir › Copiar enlace en su app) y las
   coordenadas se pegan desde allí; un botón abre park4night.
   Inventario: todo lo que va en la autocaravana con su zona y etiquetas
   (Siempre, Verano, Invierno, Playa, Montaña, Bebé…) y «Preparar viaje»:
   eliges etiquetas y sale la lista para ir cargando.
   Tablas: ac_rutas, ac_inventario. Ajuste: ac_cfg (consumo, precio, ritmo).
   ===================================================================== */
const acOk = t => !(S.missing && S.missing.has(t));
const acCfg = () => { const c = { consumo: 13, precio: 1.5, lento: 15, ...((typeof ajV === 'function' && ajV('ac_cfg')) || {}) }; if (c.consumo === 11) c.consumo = 13; return c; };   // 11 era el valor de fábrica anterior
/* Precio del gasoil de cada viaje: media del gasóleo A en España los días marcados de la ruta
   (ajustes.gasoil_precios, lo rellena cada día la tarea «Precio del gasoil» de GitHub). */
const gasoilPrecios = () => (typeof ajV === 'function' && ajV('gasoil_precios')) || {};
/** € de gasoil de un viaje si ya se conocen sus km (calculados al abrir la ruta o los reales) */
function gasoilViaje(r) {
  const K = (typeof ajV === 'function' && ajV('ac_km')) || {}, X = ((typeof ajV === 'function' && ajV('ac_viajes')) || {})[r.id] || {};
  const km = num(X.km) || (K[r.id] && typeof firmaRuta === 'function' && K[r.id][0] === firmaRuta(r) ? K[r.id][1] / 1000 : 0);
  return km ? km * acCfg().consumo / 100 * precioGasoilRuta(r).p : 0;
}
/** Número de parada sin contar la salida/llegada a casa */
const numParada = (P, i) => P.slice(0, i + 1).filter(p => p.tipo !== 'casa').length;
function precioGasoilRuta(r) {
  const P = gasoilPrecios(), fechas = Object.keys(P).sort(), cfg = acCfg();
  if (!fechas.length) return { p: cfg.precio, txt: 'precio fijo de ajustes' };
  const ult = fechas[fechas.length - 1];
  if (!r || !r.inicio) return { p: P[ult], txt: `último precio (${fmtDate(ult)})` };
  const dias = []; let d = r.inicio; const fin = r.fin && r.fin >= r.inicio ? r.fin : r.inicio;
  for (let n = 0; d <= fin && n < 90; n++, d = addDiasDsp(d, 1)) dias.push(d);
  const v = dias.map(x => P[x]).filter(x => x != null);
  if (v.length) return { p: v.reduce((a, b) => a + b, 0) / v.length, txt: v.length === dias.length ? `media de los ${dias.length} día${dias.length === 1 ? '' : 's'} del viaje` : `media de ${v.length} de ${dias.length} días del viaje` };
  if (r.inicio > ult) return { p: P[ult], txt: `último precio conocido (${fmtDate(ult)}); se ajustará en esas fechas` };
  const antes = fechas.filter(x => x <= r.inicio).pop();
  return antes ? { p: P[antes], txt: `precio del ${fmtDate(antes)}` } : { p: P[fechas[0]], txt: `precio del ${fmtDate(fechas[0])}` };
}
const AC_TIPOS = { area: ['🅿️', 'Área de autocaravanas'], camping: ['⛺', 'Camping'], libre: ['🌙', 'Pernocta libre'], visita: ['📍', 'Visita'], servicio: ['⛽', 'Servicios / gasolina'], casa: ['🏠', 'Salida / llegada'] };
const AC_ZONAS = ['Garaje', 'Armarios', 'Cocina', 'Baño', 'Cabina', 'Dormitorio', 'Exterior'];
const AC_ETQ = ['Siempre', 'Verano', 'Invierno', 'Playa', 'Montaña', 'Bebé', 'Lluvia'];
const autorAc = () => (typeof Auth !== 'undefined' && Auth.user ? Auth.user.email : null);
const fmtKm = m => `${fmtNum(Math.round(m / 1000), 0)} km`;
const fmtH = s => { const h = Math.floor(s / 3600), mi = Math.round((s % 3600) / 60); return h ? `${h} h ${pad(mi)}` : `${mi} min`; };

/* ---------- Mapa y cálculo de ruta (servicios abiertos y gratuitos) ---------- */
async function cargarLeaflet() {
  if (window.L) return;
  if (!document.querySelector('link[data-leaflet]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'; l.dataset.leaflet = '1'; document.head.appendChild(l); }
  await cargarScript('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js');
  if (!window.L) throw new Error('Sin mapa');
}
const _rutaCache = {};
/** Distancia y tiempo por etapa (OSRM). Se guarda en memoria por combinación de puntos. */
async function calcularRuta(P) {
  const pts = P.filter(p => p.lat != null && p.lng != null); if (pts.length < 2) return null;
  const k = pts.map(p => `${(+p.lng).toFixed(5)},${(+p.lat).toFixed(5)}`).join(';');
  if (_rutaCache[k]) return _rutaCache[k];
  const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${k}?overview=full&geometries=geojson`);
  if (!r.ok) throw new Error('No se ha podido calcular la ruta');
  const j = await r.json(); if (!j.routes || !j.routes[0]) throw new Error('No hay ruta por carretera entre esas paradas');
  return (_rutaCache[k] = { dist: j.routes[0].distance, dur: j.routes[0].duration, legs: j.routes[0].legs.map(l => ({ dist: l.distance, dur: l.duration })), geo: j.routes[0].geometry.coordinates.map(c => [c[1], c[0]]) });
}
async function buscarLugar(q) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=es&q=${encodeURIComponent(q)}`);
  if (!r.ok) throw new Error('El buscador de lugares no responde');
  return (await r.json()).map(x => ({ nombre: x.display_name.split(',').slice(0, 3).join(','), lat: +x.lat, lng: +x.lon }));
}
/** Coordenadas pegadas («37.17, -3.59», la ficha de park4night, un enlace de Google Maps…) */
function leerCoords(txt) {
  const t = String(txt || '');
  let m = t.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/) || t.match(/[?&](?:q|ll|query|destination)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/) || t.match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  return m ? { lat: +m[1], lng: +m[2] } : null;
}
const enlaceP4n = t => (String(t || '').match(/https?:\/\/(?:www\.)?park4night\.com\/\S+/) || [null])[0];
const navegarURL = P => { const pts = P.filter(p => p.lat != null); if (!pts.length) return null; const c = p => `${p.lat},${p.lng}`;
  if (pts.length === 1) return `https://www.google.com/maps/dir/?api=1&destination=${c(pts[0])}&travelmode=driving`;
  return `https://www.google.com/maps/dir/?api=1&origin=${c(pts[0])}&destination=${c(pts[pts.length - 1])}${pts.length > 2 ? `&waypoints=${pts.slice(1, -1).slice(0, 9).map(c).join('|')}` : ''}&travelmode=driving`; };

/* ---------- Rutas ---------- */
const rutas = () => [...(S.ac_rutas || [])].sort((a, b) => String(b.inicio || '').localeCompare(String(a.inicio || '')));
const estadoRuta = r => { const h = todayISO(); if (!r.inicio) return ['borrador', 'Sin fecha']; if (r.fin && r.fin < h) return ['hecha', 'Hecha']; if (r.inicio <= h) return ['curso', 'En curso']; const d = diasHasta(r.inicio); return ['proxima', d === 1 ? 'Mañana' : `En ${d} días`]; };
function proximoViaje() { const h = todayISO(); return rutas().filter(r => r.inicio && (r.fin || r.inicio) >= h).sort((a, b) => a.inicio.localeCompare(b.inicio))[0] || null; }

Views['ac-rutas'] = () => {
  const el = $('#tab-ac-rutas'); if (!el) return;
  if (!acOk('ac_rutas')) { el.innerHTML = '<div class="banner amber">Para usar la autocaravana, ejecuta entero <code>sql/esquema_completo.sql</code> en Supabase (bloque 20) y recarga.</div>'; return; }
  const r = S.acRuta && (S.ac_rutas || []).find(x => x.id === S.acRuta);
  if (r) return pintarRuta(el, r);
  const L = rutas(), h = todayISO();
  const prox = L.filter(x => x.inicio && (x.fin || x.inicio) >= h).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const hero = prox[0], resto = prox.slice(1), sinF = L.filter(x => !x.inicio), hechas = L.filter(x => x.inicio && (x.fin || x.inicio) < h);
  const nN = x => sum(x.paradas || [], p => num(p.noches));
  const meta = x => { const P = (x.paradas || []).filter(p => p.tipo !== 'casa'), n = nN(x); return `${P.length} parada${P.length === 1 ? '' : 's'}${n ? ` · ${n} noche${n === 1 ? '' : 's'}` : ''}`; };
  const cadena = x => (x.paradas || []).map(p => esc(p.nombre.split(',')[0])).join('<i>›</i>');
  const rango = x => { if (!x.inicio) return 'Sin fechas'; const f = d => new Date(d + 'T12:00:00'), a = f(x.inicio), b = f(x.fin || x.inicio), o = { day: 'numeric', month: 'short' };
    return x.fin && x.fin !== x.inicio ? `${a.toLocaleDateString('es-ES', o)} – ${b.toLocaleDateString('es-ES', { ...o, year: a.getFullYear() !== b.getFullYear() || a.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined })}` : a.toLocaleDateString('es-ES', { ...o, year: 'numeric' }); };
  const fila = x => { const [k, t] = estadoRuta(x), d = x.inicio ? new Date(x.inicio + 'T12:00:00') : null;
    return `<button class="ac-fila ${k}" data-action="ac-abrir" data-id="${x.id}">
      <span class="acf-d">${d ? `<b>${d.getDate()}</b><small>${d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}${d.getFullYear() !== new Date().getFullYear() ? ` ${String(d.getFullYear()).slice(2)}` : ''}</small>` : icono('calendar')}</span>
      <span class="acf-t"><b>${esc(x.nombre)}</b><small>${k === 'hecha' ? rango(x) + ' · ' : k === 'borrador' ? '' : `${t} · `}${meta(x)}</small>${(x.paradas || []).length ? `<span class="acf-c">${cadena(x)}</span>` : ''}</span>
      <span class="acf-go">${icono('chevR') || '›'}</span></button>`; };
  const grupo = (tit, arr) => arr.length ? `<div class="ac-gt">${tit}<small>${arr.length}</small></div><div class="ac-filas">${arr.map(fila).join('')}</div>` : '';
  el.innerHTML = `<div class="section-head"><div><h2>Rutas</h2><div class="sub">Viajes con sus paradas, km, noches y gasoil</div></div>
      <div class="btn-row"><a class="btn ac-p4n" href="https://park4night.com/es" target="_blank" rel="noopener" title="Abrir park4night">park4night</a><button class="btn primary ac-btn" data-action="ac-nueva">${icono('plus')}<span>Nueva ruta</span></button></div></div>
    ${hero ? (() => { const [k, t] = estadoRuta(hero), P = hero.paradas || [];
      return `<button class="ac-hero ${k}" data-action="ac-abrir" data-id="${hero.id}"><div class="ach-bg"></div>
        <div class="ah-top"><span class="ah-tag">${k === 'curso' ? '● De viaje' : 'Próximo viaje'}</span><span class="ah-cd">${t}</span></div>
        <div class="ah-tit">${esc(hero.nombre)}</div><div class="ah-f">${icono('calendar')} ${rango(hero)}</div>
        ${P.length ? `<div class="ah-p">${P.map(p => `<span><em>${(AC_TIPOS[p.tipo] || AC_TIPOS.visita)[0]}</em>${esc(p.nombre.split(',')[0])}</span>`).join('<i></i>')}</div>` : '<div class="ah-vacio">Aún sin paradas: toca para añadirlas</div>'}
        <div class="ah-st"><div><b>${P.filter(p => p.tipo !== 'casa').length}</b><small>paradas</small></div><div><b>${nN(hero)}</b><small>noches</small></div><div><b>${(m => m ? fmtEUR(m, 0) : '—')(gasoilViaje(hero))}</b><small>gasoil aprox.</small></div></div></button>`; })() : ''}
    ${L.length ? `${grupo('Próximos', resto)}${grupo('Ideas sin fecha', sinF)}${grupo('Hechos', hechas)}`
      : `<div class="card ac-vacio"><div class="acv-i">${icono('ruta')}</div><b>Planifica vuestro primer viaje</b><p>Crea una ruta con «Nueva ruta» y añade paradas: por nombre, tocando el mapa o pegando el enlace de park4night. Calcula km, horas de conducción y gasoil.</p></div>`}`;
};

function pintarRuta(el, r) {
  const P = r.paradas || [], cfg = acCfg(), noches = sum(P, p => num(p.noches));
  el.innerHTML = `<button class="link-btn ac-back" data-action="ac-lista">‹ Todas las rutas</button>
    <div class="section-head"><div><h2>${esc(r.nombre)}</h2><div class="sub">${r.inicio ? `${fmtDate(r.inicio)}${r.fin ? ` – ${fmtDate(r.fin)}` : ''}` : 'Sin fechas'}${r.notas ? ` · ${esc(r.notas)}` : ''}</div></div>
      <div class="btn-row"><button class="btn sm ghost" data-action="ac-editar" data-id="${r.id}">Editar</button><button class="btn sm ghost" data-action="ac-borrar" data-id="${r.id}">Borrar</button></div></div>
    <div class="ac-stats" id="ac-stats"><div><span>Distancia</span><b>—</b><small>calculando…</small></div><div><span>Conducción</span><b>—</b><small>calculando…</small></div><div><span>Noches</span><b>${noches}</b><small>fuera de casa</small></div><div><span>Gasoil</span><b>—</b><small>calculando…</small></div></div>
    <div class="ac-gnota small muted" id="ac-gnota"></div>
    <div class="ac-map" id="ac-map"></div>
    <div class="btn-row ac-acc"><button class="btn primary" data-action="ac-parada" data-id="${r.id}">＋ Parada</button>
      ${navegarURL(P) ? `<a class="btn" href="${navegarURL(P)}" target="_blank" rel="noopener">🧭 Navegar la ruta</a>` : ''}
      <a class="btn ghost" href="https://park4night.com/es" target="_blank" rel="noopener">park4night</a></div>
    <div class="card ac-pl" id="ac-pl">${P.length ? P.map((p, i) => `<div class="ac-p">
        <span class="ac-pn ${p.tipo === 'casa' ? 'casa' : ''}">${p.tipo === 'casa' ? '🏠' : numParada(P, i)}</span>
        <div class="ac-pm"><b>${(AC_TIPOS[p.tipo] || AC_TIPOS.visita)[0]} ${esc(p.nombre)}</b>
          <small>${(AC_TIPOS[p.tipo] || AC_TIPOS.visita)[1]}${p.fecha ? ` · ${fmtDate(p.fecha)}` : ''}${num(p.noches) ? ` · ${p.noches} noche${num(p.noches) === 1 ? '' : 's'}` : ''}${p.lat == null ? ' · <span class="warn-t">sin ubicación</span>' : ''}</small>
          ${p.notas ? `<small class="ac-nt">${esc(p.notas)}</small>` : ''}
          <div class="ac-pa">${p.p4n ? `<a href="${esc(p.p4n)}" target="_blank" rel="noopener">park4night</a>` : ''}${p.lat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">Ir aquí</a>` : ''}
            <button data-action="ac-pedit" data-id="${r.id}" data-i="${i}">Editar</button>${i ? `<button data-action="ac-pmov" data-id="${r.id}" data-i="${i}" data-d="-1" aria-label="Subir">↑</button>` : ''}${i < P.length - 1 ? `<button data-action="ac-pmov" data-id="${r.id}" data-i="${i}" data-d="1" aria-label="Bajar">↓</button>` : ''}</div></div>
        <div class="ac-leg" data-leg="${i}"></div></div>`).join('') : '<div class="empty">Añade la primera parada (la salida).</div>'}</div>`;
  dibujarMapa(r);
}
async function dibujarMapa(r) {
  const P = (r.paradas || []).filter(p => p.lat != null), box = $('#ac-map'); if (!box) return;
  if (!P.length) { box.innerHTML = '<div class="ac-map-v">El mapa aparece al añadir paradas con ubicación.</div>'; return; }
  try { await cargarLeaflet(); } catch (e) { box.innerHTML = '<div class="ac-map-v">No se ha podido cargar el mapa (¿sin conexión?).</div>'; return; }
  if (!$('#ac-map')) return;
  const map = L.map(box, { zoomControl: false, attributionControl: true });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
  const all = r.paradas || [];
  P.forEach(p => { const i = all.indexOf(p); L.marker([p.lat, p.lng], { icon: L.divIcon({ className: `ac-mk ${p.tipo === 'casa' ? 'casa' : ''}`, html: `<span>${p.tipo === 'casa' ? '🏠' : numParada(all, i)}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(map).bindPopup(esc(p.nombre)); });
  map.fitBounds(L.latLngBounds(P.map(p => [p.lat, p.lng])).pad(.2));
  try {
    const R = await calcularRuta(all); if (!R || !$('#ac-map')) return;
    L.polyline(R.geo, { color: '#0f766e', weight: 5, opacity: .85 }).addTo(map);
    const cfg = acCfg(), dur = R.dur * (1 + cfg.lento / 100), litros = R.dist / 1000 * cfg.consumo / 100, pg = precioGasoilRuta(r);
    // Se guardan los km de la ruta para la lista, el gasoil de cada viaje y el Wrapped
    try { const K = { ...((typeof ajV === 'function' && ajV('ac_km')) || {}) }, f = typeof firmaRuta === 'function' ? firmaRuta(r) : null;
      if (f && (!K[r.id] || K[r.id][0] !== f)) { K[r.id] = [f, Math.round(R.dist), Math.round(R.dur)]; ajGuardar('ac_km', K).catch(() => {}); } } catch (e) { /* no pasa nada */ }
    const st = $('#ac-stats'); if (st) st.innerHTML = `<div><span>Distancia</span><b>${fmtKm(R.dist)}</b><small>por carretera</small></div><div><span>Conducción</span><b>${fmtH(dur)}</b><small>a ritmo de autocaravana</small></div><div><span>Noches</span><b>${sum(all, p => num(p.noches))}</b><small>fuera de casa</small></div><div title="${esc(pg.txt)}"><span>Gasoil</span><b>≈ ${fmtEUR(litros * pg.p, 0)}</b><small>${Math.round(litros)} l · ${fmtEUR(pg.p, 3)}/l</small></div>`;
    const nt = $('#ac-gnota'); if (nt) nt.textContent = `Gasoil: ${cfg.consumo} l/100 km a ${fmtEUR(pg.p, 3)}/l (${pg.txt}).`;
    // km y tiempo de cada etapa, entre las paradas con ubicación
    const idx = all.map((p, i) => p.lat != null ? i : -1).filter(i => i >= 0);
    R.legs.forEach((l, k) => { const e = document.querySelector(`.ac-leg[data-leg="${idx[k]}"]`); if (e) e.innerHTML = `<span>↓ ${fmtKm(l.dist)} · ${fmtH(l.dur * (1 + cfg.lento / 100))}</span>`; });
  } catch (e) { const st = $('#ac-stats'); if (st) st.insertAdjacentHTML('afterend', `<div class="small muted">${esc(e.message || 'No se ha podido calcular la ruta')}</div>`); }
}

/* ---------- Formularios ---------- */
async function guardarRuta(id, patch, msg) {
  const r = await withSaving(null, async () => { if (id) await DB.update('ac_rutas', id, patch); else { const n = await DB.insert('ac_rutas', [{ ...patch, autor: autorAc() }]); S.acRuta = n && n[0] ? n[0].id : null; } await reloadTable('ac_rutas'); }, msg);
  if (r !== FAIL) render();
}
function formParada(r, i) {
  const p = i != null ? { ...r.paradas[i] } : { tipo: (r.paradas || []).length ? 'area' : 'casa', noches: (r.paradas || []).length ? 1 : 0 };
  const m = modal(`<h3>${i != null ? 'Editar parada' : 'Nueva parada'}</h3>
    <div class="form-grid">
      <div class="full"><label for="acp-q">Buscar lugar</label><div class="cp-add" style="margin:0"><input id="acp-q" placeholder="Pueblo, área, playa… o pega el enlace de park4night / coordenadas" value="${esc(p.nombre || '')}"><button class="btn" type="button" id="acp-b">Buscar</button></div>
        <div id="acp-res" class="acp-res"></div><div id="acp-sel" class="small muted">${p.lat != null ? `📍 ${(+p.lat).toFixed(4)}, ${(+p.lng).toFixed(4)}` : 'Sin ubicación todavía'}</div></div>
      <div class="full"><label>Tipo</label><div class="cp-secs" id="acp-t">${Object.entries(AC_TIPOS).map(([k, [e, l]]) => `<button type="button" class="${k === p.tipo ? 'on' : ''}" data-t="${k}">${e} ${l}</button>`).join('')}</div></div>
      <div><label for="acp-f">Fecha</label><input id="acp-f" type="date" value="${p.fecha || ''}"></div>
      <div><label for="acp-n">Noches</label><input id="acp-n" type="number" min="0" max="30" value="${num(p.noches)}"></div>
      <div class="full"><label for="acp-p">Enlace de park4night</label><input id="acp-p" placeholder="https://park4night.com/es/place/…" value="${esc(p.p4n || '')}"><small class="muted">En la app de park4night: el sitio › Compartir › Copiar enlace. Si pegas también las coordenadas de la ficha, la parada sale en el mapa.</small></div>
      <div class="full"><label for="acp-o">Notas</label><input id="acp-o" placeholder="Agua, vaciado, precio, horario…" value="${esc(p.notas || '')}"></div>
      <div class="full"><label>¿Qué tal estuvo?</label><div class="acp-st" id="acp-v">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-v="${n}" class="${num(p.valor) >= n ? 'on' : ''}" aria-label="${n} estrellas">★</button>`).join('')}</div></div>
      <div class="full"><label for="acp-r">Un recuerdo de aquí</label><textarea id="acp-r" rows="2" placeholder="El atardecer, la cena, lo que pasó… (sale en vuestro Wrapped)">${esc(p.recuerdo || '')}</textarea></div>
    </div>
    <div class="actions">${i != null ? '<button class="btn danger ghost" id="acp-del">Quitar</button>' : ''}<button class="btn primary" id="acp-ok">Guardar</button></div>`);
  m.el.classList.add('dsp-modal');
  const q = m.el.querySelector('#acp-q'), res = m.el.querySelector('#acp-res'), sel = m.el.querySelector('#acp-sel');
  const fijar = (lat, lng, nombre) => { p.lat = lat; p.lng = lng; if (nombre) { p.nombre = nombre; q.value = nombre; } sel.textContent = `📍 ${lat.toFixed(4)}, ${lng.toFixed(4)}`; res.innerHTML = ''; };
  const pegado = () => { const v = q.value, c = leerCoords(v), l = enlaceP4n(v);
    if (l) { m.el.querySelector('#acp-p').value = l; q.value = v.replace(l, '').trim(); }
    if (c) { fijar(c.lat, c.lng); if (!q.value.trim() || leerCoords(q.value)) q.value = p.nombre || ''; return true; } return !!l; };
  q.addEventListener('paste', () => setTimeout(pegado, 30));
  m.el.querySelector('#acp-p').addEventListener('change', e => { const c = leerCoords(e.target.value); if (c) fijar(c.lat, c.lng); });
  m.el.querySelector('#acp-b').addEventListener('click', async e => {
    if (pegado()) return;
    if (!q.value.trim()) return; res.innerHTML = '<span class="spin"></span>';
    try { const L2 = await buscarLugar(q.value.trim()); res.innerHTML = L2.length ? L2.map((x, k) => `<button type="button" data-k="${k}">${esc(x.nombre)}</button>`).join('') : '<small class="muted">No encontrado</small>';
      res.onclick = ev => { const b = ev.target.closest('[data-k]'); if (b) { const x = L2[+b.dataset.k]; fijar(x.lat, x.lng, x.nombre); } }; }
    catch (er) { res.innerHTML = `<small class="muted">${esc(er.message)}</small>`; }
  });
  m.el.querySelector('#acp-v').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = +b.dataset.v; p.valor = num(p.valor) === v ? 0 : v; m.el.querySelectorAll('#acp-v button').forEach(o => o.classList.toggle('on', +o.dataset.v <= p.valor)); });
  m.el.querySelector('#acp-t').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; p.tipo = b.dataset.t; m.el.querySelectorAll('#acp-t button').forEach(o => o.classList.toggle('on', o === b)); });
  const del = m.el.querySelector('#acp-del');
  if (del) del.addEventListener('click', async () => { const P = [...r.paradas]; P.splice(i, 1); m.close(); await guardarRuta(r.id, { paradas: P }); });
  m.el.querySelector('#acp-ok').addEventListener('click', async () => {
    const leido = leerCoords(m.el.querySelector('#acp-p').value); if (leido && p.lat == null) { p.lat = leido.lat; p.lng = leido.lng; }
    p.nombre = q.value.trim() || p.nombre || 'Parada'; p.fecha = m.el.querySelector('#acp-f').value || null; p.noches = Math.max(0, Math.round(num(m.el.querySelector('#acp-n').value)));
    p.p4n = enlaceP4n(m.el.querySelector('#acp-p').value) || null; p.notas = m.el.querySelector('#acp-o').value.trim() || null; p.recuerdo = m.el.querySelector('#acp-r').value.trim() || null; p.valor = num(p.valor) || null;
    const P = [...(r.paradas || [])]; if (i != null) P[i] = p; else P.push(p);
    m.close(); await guardarRuta(r.id, { paradas: P });
  });
  setTimeout(() => q.focus(), 60);
}

/* ---------- Inventario ---------- */
const inv = () => S.ac_inventario || [];
const etiquetasUsadas = () => [...new Set([...AC_ETQ, ...inv().flatMap(x => x.etiquetas || [])])];
Views['ac-inv'] = () => {
  const el = $('#tab-ac-inv'); if (!el) return;
  if (!acOk('ac_inventario')) { el.innerHTML = '<div class="banner amber">Para usar el inventario, ejecuta entero <code>sql/esquema_completo.sql</code> en Supabase (bloque 20) y recarga.</div>'; return; }
  const modo = S.acModo || 'todo', F = S.acEtq || [], E = etiquetasUsadas();
  const chips = E.map(t => `<button class="${F.includes(t) ? 'on' : ''}" data-action="ac-etq" data-t="${esc(t)}">${esc(t)}</button>`).join('');
  let L = inv();
  if (modo === 'viaje') L = L.filter(x => (x.etiquetas || []).includes('Siempre') || !(x.etiquetas || []).length || (x.etiquetas || []).some(t => F.includes(t)));
  else if (F.length) L = L.filter(x => (x.etiquetas || []).some(t => F.includes(t)));
  const zonas = [...new Set([...AC_ZONAS, ...L.map(x => x.zona || 'Sin zona')])].filter(z => L.some(x => (x.zona || 'Sin zona') === z));
  const nC = L.filter(x => x.cargado).length, pct = L.length ? Math.round(nC / L.length * 100) : 0;
  el.innerHTML = `<div class="section-head"><div><h2>Inventario</h2><div class="sub">Todo lo que va en la autocaravana, con sus etiquetas</div></div></div>
    <div class="ac-seg2"><button class="${modo === 'todo' ? 'on' : ''}" data-action="ac-modo" data-m="todo">${icono('caja')}<span>Todo</span><small>${inv().length}</small></button><button class="${modo === 'viaje' ? 'on' : ''}" data-action="ac-modo" data-m="viaje">${icono('maleta')}<span>Preparar viaje</span>${modo === 'viaje' ? `<small>${nC}/${L.length}</small>` : ''}</button></div>
    ${modo === 'viaje' ? `<div class="small muted" style="margin:0 2px 6px">¿Qué viaje es? Elige etiquetas: sale lo de esas etiquetas y lo de «Siempre».</div>` : ''}
    <div class="ac-etqs">${chips}</div>
    ${modo === 'viaje' ? `<div class="card ac-prog"><div><b>${nC} de ${L.length} cargado</b><span>${pct}%</span></div><i style="--p:${pct}%"></i>${nC ? '<button class="link-btn" data-action="ac-reset">Empezar de cero</button>' : ''}</div>`
      : `<form class="cp-add" id="aci-f" autocomplete="off"><input id="aci-q" placeholder="Añadir: toldo, calzos, sillas…"><button class="btn primary" type="submit">＋</button></form>`}
    ${L.length ? zonas.map(z => `<div class="card cp-g"><div class="cp-gh"><b>${esc(z)}</b><small>${L.filter(x => (x.zona || 'Sin zona') === z).length}</small></div>
      ${L.filter(x => (x.zona || 'Sin zona') === z).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map(x => `<div class="cp-it ${modo === 'viaje' && x.cargado ? 'ok' : ''}">
        ${modo === 'viaje' ? `<button class="cp-chk" data-action="ac-carga" data-id="${x.id}" aria-label="Cargado">${x.cargado ? '✓' : ''}</button>` : ''}
        <button class="cp-n" data-action="ac-iedit" data-id="${x.id}"><b>${esc(x.nombre)}</b>${num(x.cantidad) > 1 ? `<small>×${x.cantidad}</small>` : ''}<span class="ac-tg">${(x.etiquetas || []).map(t => `<i>${esc(t)}</i>`).join('')}</span></button></div>`).join('')}</div>`).join('')
      : `<div class="card"><div class="empty">${inv().length ? 'Nada con esas etiquetas.' : 'Apunta lo que lleváis en la autocaravana. Luego, en «Preparar viaje», eliges el tipo de viaje y sale la lista para cargar.'}</div></div>`}`;
  const f = el.querySelector('#aci-f');
  if (f) f.addEventListener('submit', async e => { e.preventDefault(); const v = el.querySelector('#aci-q').value.trim(); if (!v) return;
    const nombres = v.split(/\s*[,;]\s*/).filter(Boolean);
    const r = await withSaving(null, async () => { await DB.insert('ac_inventario', nombres.map(n => ({ nombre: n.charAt(0).toUpperCase() + n.slice(1), etiquetas: F.length ? F : ['Siempre'], autor: autorAc() }))); await reloadTable('ac_inventario'); });
    if (r !== FAIL) render(); });
};
function formItem(x) {
  let etq = [...(x.etiquetas || [])];
  const m = modal(`<h3>${esc(x.nombre)}</h3><div class="form-grid">
    <div class="full"><label for="aie-n">Nombre</label><input id="aie-n" value="${esc(x.nombre)}"></div>
    <div><label for="aie-c">Cantidad</label><input id="aie-c" type="number" min="1" value="${x.cantidad || 1}"></div>
    <div><label for="aie-z">Dónde va</label><select id="aie-z"><option value="">—</option>${AC_ZONAS.map(z => `<option ${z === x.zona ? 'selected' : ''}>${z}</option>`).join('')}</select></div>
    <div class="full"><label>Etiquetas</label><div class="cp-secs" id="aie-t">${etiquetasUsadas().map(t => `<button type="button" class="${etq.includes(t) ? 'on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}<button type="button" data-nueva="1">＋ Nueva</button></div></div>
    <div class="full"><label for="aie-o">Notas</label><input id="aie-o" value="${esc(x.notas || '')}"></div></div>
    <div class="actions"><button class="btn danger ghost" id="aie-del">Borrar</button><button class="btn primary" id="aie-ok">Guardar</button></div>`);
  m.el.querySelector('#aie-t').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.nueva) { const t = (prompt('Nombre de la etiqueta') || '').trim(); if (t && !etq.includes(t)) { etq.push(t); b.insertAdjacentHTML('beforebegin', `<button type="button" class="on" data-t="${esc(t)}">${esc(t)}</button>`); } return; }
    const t = b.dataset.t; etq = etq.includes(t) ? etq.filter(y => y !== t) : [...etq, t]; b.classList.toggle('on');
  });
  m.el.querySelector('#aie-del').addEventListener('click', async () => { const r = await withSaving(null, async () => { await DB.remove('ac_inventario', x.id); await reloadTable('ac_inventario'); }); if (r !== FAIL) { m.close(); render(); } });
  m.el.querySelector('#aie-ok').addEventListener('click', async e => {
    const patch = { nombre: m.el.querySelector('#aie-n').value.trim() || x.nombre, cantidad: Math.max(1, Math.round(num(m.el.querySelector('#aie-c').value))), zona: m.el.querySelector('#aie-z').value || null, etiquetas: etq, notas: m.el.querySelector('#aie-o').value.trim() || null };
    const r = await withSaving(e.target, async () => { await DB.update('ac_inventario', x.id, patch); await reloadTable('ac_inventario'); }); if (r !== FAIL) { m.close(); render(); }
  });
}

/* ---------- Ajustes ---------- */
Views['ac-ajustes'] = () => {
  const el = $('#tab-ac-ajustes'); if (!el) return; const c = acCfg();
  el.innerHTML = `${ajGrupo('Cálculo de las rutas', [ajSec('ac-cfg', 'van', '#0f766e', 'Consumo y precio del gasoil', `${c.consumo} l/100 km · gasoil ${(f => f.length ? `${fmtEUR(gasoilPrecios()[f[f.length - 1]], 3)}/l hoy` : `${fmtEUR(c.precio, 2)}/l`)(Object.keys(gasoilPrecios()).sort())} · ${c.lento} % más lento`,
    `<div class="form-grid"><div><label for="acc-c">Consumo (l/100 km)</label><input id="acc-c" type="number" step="0.1" value="${c.consumo}"></div>
      <div><label for="acc-p">Precio de reserva (€/l)</label><input id="acc-p" type="number" step="0.01" value="${c.precio}"><small class="muted">Solo si aún no hay precios del Ministerio.</small></div>
      <div class="full small muted">${(f => f.length ? `⛽ Cada viaje usa la media del gasóleo A en España de sus días (Ministerio, actualizado a diario). Último: ${fmtEUR(gasoilPrecios()[f[f.length - 1]], 3)}/l el ${fmtDate(f[f.length - 1])} · ${f.length} días guardados.` : '⛽ En cuanto se ejecute la tarea «Precio del gasoil» en GitHub, cada viaje usará el precio real de sus días.')(Object.keys(gasoilPrecios()).sort())}</div>
      <div class="full"><label for="acc-l">Más lento que un coche (%)</label><input id="acc-l" type="number" min="0" max="60" value="${c.lento}"><small class="muted">Los tiempos de la ruta son de coche; la autocaravana va más despacio.</small></div>
      <div class="full actions"><button class="btn primary" data-action="ac-cfg-ok">Guardar</button></div></div>`)])}
    <p class="small muted">Mapas: © OpenStreetMap. Rutas: OSRM. park4night no deja que otras apps lean sus sitios; por eso cada parada guarda su enlace.</p>`;
  el.querySelectorAll('details[data-aj]').forEach(d => d.addEventListener('toggle', () => { (S.ajOpen = S.ajOpen || {})[d.dataset.aj] = d.open; }));
};

Object.assign(Actions, {
  'ac-nueva': () => openForm({ title: 'Nueva ruta', fields: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'inicio', label: 'Salida', type: 'date' }, { name: 'fin', label: 'Vuelta', type: 'date' }, { name: 'notas', label: 'Notas' }],
    values: {}, submitLabel: 'Crear', onSubmit: v => guardarRuta(null, { nombre: v.nombre, inicio: v.inicio || null, fin: v.fin || null, notas: v.notas || null, paradas: [] }, 'Ruta creada') }),
  'ac-editar': el => { const r = (S.ac_rutas || []).find(x => x.id === el.dataset.id); if (!r) return;
    const X = (typeof acViajes === 'function' ? acViajes() : {})[r.id] || {};
    openForm({ title: 'Editar ruta', fields: [{ name: 'nombre', label: 'Nombre', required: true }, { name: 'inicio', label: 'Salida', type: 'date' }, { name: 'fin', label: 'Vuelta', type: 'date' }, { name: 'notas', label: 'Notas' },
        { name: 'con', label: '¿Quién vino? (separado por comas)', ph: 'Luis, Julia, el peque…' }, { name: 'km', label: 'Km reales (cuentakilómetros)', type: 'number', ph: 'Opcional: si no, se calculan' }, { name: 'gasto', label: 'Gasto total del viaje (€)', type: 'number', ph: 'Opcional' }],
      values: { ...r, con: (X.con || []).join(', '), km: X.km ?? '', gasto: X.gasto ?? '' },
      onSubmit: async v => { const VX = acViajes(), con = String(v.con || '').split(/\s*,\s*/).map(x => x.trim()).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1));
        const nuevo = { con, km: num(v.km) || null, gasto: num(v.gasto) || null };
        if (JSON.stringify(nuevo) !== JSON.stringify({ con: X.con || [], km: X.km || null, gasto: X.gasto || null })) { if (con.length || nuevo.km || nuevo.gasto) VX[r.id] = nuevo; else delete VX[r.id]; await ajGuardar('ac_viajes', VX); }
        await guardarRuta(r.id, { nombre: v.nombre, inicio: v.inicio || null, fin: v.fin || null, notas: v.notas || null }); } }); },
  'ac-borrar': async el => { const r = (S.ac_rutas || []).find(x => x.id === el.dataset.id); if (!r || !(await confirmDlg(`¿Borrar la ruta <b>${esc(r.nombre)}</b>?`))) return;
    const rr = await withSaving(null, async () => { await DB.remove('ac_rutas', r.id); await reloadTable('ac_rutas'); }, 'Ruta borrada'); if (rr !== FAIL) { S.acRuta = null; render(); } },
  'ac-abrir': el => { S.acRuta = el.dataset.id; render(); window.scrollTo({ top: 0 }); },
  'ac-lista': () => { S.acRuta = null; render(); },
  'ac-parada': el => { const r = (S.ac_rutas || []).find(x => x.id === el.dataset.id); if (r) formParada(r, null); },
  'ac-pedit': el => { const r = (S.ac_rutas || []).find(x => x.id === el.dataset.id); if (r) formParada(r, +el.dataset.i); },
  'ac-pmov': async el => { const r = (S.ac_rutas || []).find(x => x.id === el.dataset.id); if (!r) return; const P = [...r.paradas], i = +el.dataset.i, j = i + +el.dataset.d; [P[i], P[j]] = [P[j], P[i]]; await guardarRuta(r.id, { paradas: P }); },
  'ac-modo': el => { S.acModo = el.dataset.m; render(); },
  'ac-etq': el => { const t = el.dataset.t, F = S.acEtq || []; S.acEtq = F.includes(t) ? F.filter(x => x !== t) : [...F, t]; render(); },
  'ac-carga': async el => { const x = inv().find(i => i.id === el.dataset.id); if (!x) return; x.cargado = !x.cargado; render();
    try { await DB.update('ac_inventario', x.id, { cargado: x.cargado }); } catch (e) { x.cargado = !x.cargado; render(); toast('No se ha podido guardar', 'err'); } },
  'ac-reset': async () => { const ids = inv().filter(x => x.cargado).map(x => x.id);
    const r = await withSaving(null, async () => { await DB.updateIn('ac_inventario', ids, { cargado: false }); await reloadTable('ac_inventario'); }, 'Lista a cero'); if (r !== FAIL) render(); },
  'ac-iedit': el => { const x = inv().find(i => i.id === el.dataset.id); if (x) formItem(x); },
  'ac-cfg-ok': async el => { const v = { consumo: num($('#acc-c').value) || 13, precio: num($('#acc-p').value) || 1.5, lento: Math.max(0, Math.min(60, num($('#acc-l').value))) };
    const r = await withSaving(el, () => ajGuardar('ac_cfg', v), 'Guardado'); if (r !== FAIL) render(); }
});

/* ---------- Histórico de viajes ----------
   Eliges un periodo y salen todos los pueblos y ciudades donde habéis estado, con un mapa de chinchetas.
   El pueblo de cada parada se averigua una vez por sus coordenadas (Nominatim, gratis) y se recuerda
   en el ajuste «ac_pueblos» para no volver a preguntarlo. */
const AC_NO_LUGAR = new Set(['casa', 'servicio']);   // salida/llegada y gasolineras no cuentan como sitios visitados
const kCoord = p => `${(+p.lat).toFixed(3)},${(+p.lng).toFixed(3)}`;
const pueblosCache = () => ({ ...((typeof ajV === 'function' && ajV('ac_pueblos')) || {}) });
let _pueblosPend = false;
async function averiguarPueblos(paradas) {
  if (_pueblosPend || navigator.onLine === false) return;
  const C = pueblosCache(), faltan = [...new Map(paradas.filter(p => !C[kCoord(p)]).map(p => [kCoord(p), p])).values()].slice(0, 25);
  if (!faltan.length) return;
  _pueblosPend = true; let n = 0;
  try {
    for (const p of faltan) {
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=es&lat=${p.lat}&lon=${p.lng}`);
        if (r.ok) { const a = (await r.json()).address || {}; const pu = a.city || a.town || a.village || a.municipality || a.hamlet || a.county;
          if (pu) { C[kCoord(p)] = [pu, a.province || a.state || '', a.country_code && a.country_code !== 'es' ? (a.country || '') : '']; n++; } }
      } catch (e) { break; }
      await new Promise(res => setTimeout(res, 1100));   // Nominatim pide como mucho 1 consulta por segundo
    }
    if (n) { await ajGuardar('ac_pueblos', C); if (S.tab === 'ac-hist') render(); }
  } finally { _pueblosPend = false; }
}
const fFecha = d => new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
function durPeriodo(p) {
  if (!p.desde || !p.hasta) return 'Elige las fechas';
  const d = Math.round((new Date(p.hasta + 'T12:00:00') - new Date(p.desde + 'T12:00:00')) / 864e5) + 1;
  if (d < 1) return 'La fecha de inicio es posterior a la de fin';
  return d < 62 ? `${d} día${d === 1 ? '' : 's'}` : d < 730 ? `${Math.round(d / 30.4)} meses` : `${(d / 365.25).toFixed(1).replace('.', ',').replace(',0', '')} años`;
}
function periodoHist() {
  const h = todayISO(), y = +h.slice(0, 4), P = S.acHist || { k: 'todo' };
  switch (P.k) {
    case 'anio': return { ...P, desde: `${P.y}-01-01`, hasta: `${P.y}-12-31`, txt: String(P.y) };
    case '12m': return { ...P, desde: addDiasDsp(h, -365), hasta: h, txt: 'Últimos 12 meses' };
    case 'fechas': return { ...P, txt: `${P.desde ? fmtDate(P.desde) : '…'} – ${P.hasta ? fmtDate(P.hasta) : '…'}` };
    default: { const ini = (S.ac_rutas || []).map(r => r.inicio).filter(Boolean).sort()[0]; return { k: 'todo', desde: ini || `${y}-01-01`, hasta: h, txt: 'Todos los viajes', y }; }
  }
}
/** Sitios visitados en el periodo: cada parada con ubicación, su fecha (la suya o la del viaje) y su pueblo */
function visitasHist(per) {
  const C = pueblosCache(), out = [], h = todayISO();
  for (const r of S.ac_rutas || []) {
    if (!r.inicio || r.inicio > h) continue;            // solo viajes hechos o en curso
    for (const p of r.paradas || []) {
      if (p.lat == null || AC_NO_LUGAR.has(p.tipo)) continue;
      const f = p.fecha || r.inicio;
      if (f < (per.desde || '0000') || f > (per.hasta || '9999')) continue;
      const c = C[kCoord(p)];
      out.push({ r, p, f, pueblo: c ? c[0] : p.nombre.split(',')[0].trim(), prov: c ? c[1] : '', pais: c ? c[2] : '', exacto: !!c });
    }
  }
  return out.sort((a, b) => b.f.localeCompare(a.f));
}
Views['ac-hist'] = () => {
  const el = $('#tab-ac-hist'); if (!el) return;
  if (!acOk('ac_rutas')) { el.innerHTML = '<div class="banner amber">Para usar la autocaravana, ejecuta entero <code>sql/esquema_completo.sql</code> en Supabase (bloque 20) y recarga.</div>'; return; }
  const per = periodoHist(), V = visitasHist(per), h = todayISO();
  const anios = [...new Set((S.ac_rutas || []).filter(r => r.inicio && r.inicio <= h).map(r => +r.inicio.slice(0, 4)))].sort((a, b) => b - a);
  // Agrupar por pueblo: una chincheta por sitio
  const G = new Map();
  for (const v of V) { const k = dspNorm(v.pueblo + '|' + v.prov); if (!G.has(k)) G.set(k, { pueblo: v.pueblo, prov: v.prov, pais: v.pais, vs: [] }); G.get(k).vs.push(v); }
  const pueblos = [...G.values()], viajes = new Set(V.map(v => v.r.id)), noches = sum(V, v => num(v.p.noches)), provs = new Set(pueblos.map(x => x.prov).filter(Boolean));
  const chip = (k, txt, extra = '') => `<button class="chip ${per.k === k && (k !== 'anio' || String(per.y) === extra) ? 'on' : ''}" data-action="ach-per" data-k="${k}" data-y="${extra}">${txt}</button>`;
  el.innerHTML = `<div class="section-head"><div><h2>Histórico de viajes</h2><div class="sub">Dónde habéis estado · ${esc(per.txt)}</div></div><button class="btn primary ach-mas" data-action="ach-nuevo" aria-label="Añadir al histórico">${icono('plus')}<span>Añadir</span></button></div>
    ${typeof bannerWrapped === 'function' ? bannerWrapped(per.k === 'anio' ? per.y : null) : ''}
    <div class="ach-sel">
      <div class="ach-per">${chip('todo', 'Todo')}${chip('12m', '12 meses')}${anios.map(y => chip('anio', y, String(y))).join('')}</div>
      <div class="ach-rg">
        <label class="ach-f"><small>Desde</small><b>${per.desde ? fFecha(per.desde) : '—'}</b><input type="date" id="ach-d" value="${per.desde || ''}" max="${per.hasta || ''}" aria-label="Desde"></label>
        <span class="ach-fl">${icono('arrowR')}</span>
        <label class="ach-f"><small>Hasta</small><b>${per.hasta ? fFecha(per.hasta) : '—'}</b><input type="date" id="ach-h" value="${per.hasta || ''}" min="${per.desde || ''}" aria-label="Hasta"></label>
      </div>
      <div class="ach-dur">${icono('calendar')} ${durPeriodo(per)}</div>
    </div>
    <div class="ac-stats ach-st"><div><span>Viajes</span><b>${viajes.size}</b></div><div><span>Sitios</span><b>${pueblos.length}</b></div><div><span>Provincias</span><b>${provs.size || '—'}</b></div><div><span>Noches</span><b>${noches}</b></div></div>
    <div class="ac-map ach-map" id="ach-map"></div>
    ${V.length ? `<div class="ach-l">${pueblos.map(g => { const ds = [...new Set(g.vs.map(v => v.f))].sort(), rs = [...new Map(g.vs.map(v => [v.r.id, v.r])).values()];
        return `<div class="card ach-it"><div class="ach-n"><b>${esc(g.pueblo)}</b><small>${esc([g.prov, g.pais].filter(Boolean).join(' · '))}</small></div>
          <div class="ach-d">${ds.length > 1 ? `${fmtDate(ds[ds.length - 1])} y ${ds.length - 1} vez${ds.length === 2 ? '' : 'es'} más` : fmtDate(ds[0])}${sum(g.vs, v => num(v.p.noches)) ? ` · ${sum(g.vs, v => num(v.p.noches))} noche${sum(g.vs, v => num(v.p.noches)) === 1 ? '' : 's'}` : ''}</div>
          <div class="ach-r">${rs.map(r => `<button class="ach-viaje" data-action="ach-abrir" data-id="${r.id}">${esc(r.nombre)}</button>`).join('')}</div></div>`; }).join('')}</div>`
      : `<div class="card"><div class="empty">${(S.ac_rutas || []).some(r => r.inicio && r.inicio <= h) ? 'No hay sitios visitados en este periodo.' : 'Aún no hay viajes hechos. Añade sitios donde ya habéis estado con «＋ Añadir», o se irán sumando solos los viajes de Rutas cuando pasen sus fechas.'}</div></div>`}`;
  pintarMapaHist(pueblos); if (V.length) averiguarPueblos(V.filter(v => !v.exacto).map(v => v.p));
};
async function pintarMapaHist(pueblos) {
  const box = $('#ach-map'); if (!box) return;
  try { await cargarLeaflet(); } catch (e) { box.innerHTML = '<div class="ac-map-v">No se ha podido cargar el mapa (¿sin conexión?).</div>'; return; }
  if (!$('#ach-map') || box.dataset.ok) return; box.dataset.ok = '1';
  const map = L.map(box, { zoomControl: false, attributionControl: true });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
  const pts = [];
  for (const g of pueblos) {
    const lat = g.vs.reduce((s, v) => s + +v.p.lat, 0) / g.vs.length, lng = g.vs.reduce((s, v) => s + +v.p.lng, 0) / g.vs.length, n = new Set(g.vs.map(v => v.f)).size;
    pts.push([lat, lng]);
    L.marker([lat, lng], { icon: L.divIcon({ className: 'ach-pin', html: n > 1 ? `<span class="num"><i>${n}</i></span>` : '<span></span>', iconSize: [26, 34], iconAnchor: [13, 33], popupAnchor: [0, -30] }) }).addTo(map)
      .bindPopup(`<b>${esc(g.pueblo)}</b>${g.prov ? `<br><small>${esc(g.prov)}</small>` : ''}<br>${[...new Set(g.vs.map(v => v.f))].sort().map(fmtDate).join(', ')}<br><i>${esc([...new Set(g.vs.map(v => v.r.nombre))].join(', '))}</i>`);
  }
  if (!pts.length) map.setView([40.2, -3.7], 5);   // sin sitios en el periodo: España entera
  else if (pts.length === 1) map.setView(pts[0], 10); else map.fitBounds(L.latLngBounds(pts).pad(.15));
}
Object.assign(Actions, {
  'ach-nuevo': () => formHistorico(),
  'ach-abrir': el => { S.acRuta = el.dataset.id; Actions.tab({ dataset: { tab: 'ac-rutas' } }); window.scrollTo({ top: 0 }); },
  'ach-per': el => { const k = el.dataset.k, p = S.acHist || {}; S.acHist = k === 'anio' ? { k, y: +el.dataset.y } : k === 'fechas' ? { k, desde: p.desde || `${todayISO().slice(0, 4)}-01-01`, hasta: p.hasta || todayISO() } : { k }; S._sinAnim = true; render(); }
});
document.addEventListener('change', e => { if (e.target && (e.target.id === 'ach-d' || e.target.id === 'ach-h')) { S.acHist = { k: 'fechas', desde: $('#ach-d').value || null, hasta: $('#ach-h').value || null }; render(); } });

/** «＋ Añadir» del histórico: un sitio donde ya estuvisteis, en un viaje nuevo o en uno que ya existe */
function formHistorico() {
  const h = todayISO(), pasados = (S.ac_rutas || []).filter(r => r.inicio && r.inicio <= h).sort((a, b) => b.inicio.localeCompare(a.inicio));
  const p = { tipo: 'visita', noches: 0 };
  const m = modal(`<h3>Añadir al histórico</h3>
    <div class="form-grid">
      <div class="full"><label for="ahn-q">Sitio</label><div class="cp-add" style="margin:0"><input id="ahn-q" placeholder="Pueblo, ciudad, área… o pega coordenadas"><button class="btn" type="button" id="ahn-b">Buscar</button></div>
        <div id="ahn-res" class="acp-res"></div><div id="ahn-sel" class="small muted">Busca el sitio y elígelo para ponerlo en el mapa</div></div>
      <div class="full"><label>Tipo</label><div class="cp-secs" id="ahn-t">${Object.entries(AC_TIPOS).filter(([k]) => !AC_NO_LUGAR.has(k)).map(([k, [e, l]]) => `<button type="button" class="${k === p.tipo ? 'on' : ''}" data-t="${k}">${e} ${l}</button>`).join('')}</div></div>
      <div><label for="ahn-f">Fecha</label><input id="ahn-f" type="date" max="${h}" value="${h}"></div>
      <div><label for="ahn-n">Noches</label><input id="ahn-n" type="number" min="0" max="60" value="0"></div>
      <div class="full"><label for="ahn-v">Viaje</label><select id="ahn-v"><option value="">Nuevo viaje</option>${pasados.map(r => `<option value="${r.id}">${esc(r.nombre)} · ${fmtDate(r.inicio)}</option>`).join('')}</select></div>
      <div class="full" id="ahn-nw"><label for="ahn-nom">Nombre del viaje</label><input id="ahn-nom" placeholder="Si lo dejas vacío, el del sitio"></div>
    </div>
    <div class="actions"><button class="btn primary" id="ahn-ok">Añadir</button></div>`);
  m.el.classList.add('dsp-modal');
  const q = m.el.querySelector('#ahn-q'), res = m.el.querySelector('#ahn-res'), sel = m.el.querySelector('#ahn-sel');
  const fijar = (lat, lng, nombre) => { p.lat = lat; p.lng = lng; if (nombre) { p.nombre = nombre; q.value = nombre; } sel.textContent = `📍 ${lat.toFixed(4)}, ${lng.toFixed(4)}`; res.innerHTML = ''; };
  const buscar = async () => {
    const c = leerCoords(q.value); if (c) { fijar(c.lat, c.lng); q.value = ''; return; }
    if (!q.value.trim()) return; res.innerHTML = '<span class="spin"></span>';
    try { const L2 = await buscarLugar(q.value.trim()); res.innerHTML = L2.length ? L2.map((x, k) => `<button type="button" data-k="${k}">${esc(x.nombre)}</button>`).join('') : '<small class="muted">No encontrado</small>';
      res.onclick = ev => { const b = ev.target.closest('[data-k]'); if (b) { const x = L2[+b.dataset.k]; fijar(x.lat, x.lng, x.nombre); } }; }
    catch (er) { res.innerHTML = `<small class="muted">${esc(navigator.onLine === false ? 'Sin conexión: pega las coordenadas (p. ej. desde Google Maps) y se guardará igual' : er.message)}</small>`; }
  };
  m.el.querySelector('#ahn-b').addEventListener('click', buscar);
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } });
  q.addEventListener('paste', () => setTimeout(() => { const c = leerCoords(q.value); if (c) { fijar(c.lat, c.lng); q.value = ''; } }, 30));
  m.el.querySelector('#ahn-t').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; p.tipo = b.dataset.t; m.el.querySelectorAll('#ahn-t button').forEach(o => o.classList.toggle('on', o === b)); });
  const vs = m.el.querySelector('#ahn-v'); vs.addEventListener('change', () => { m.el.querySelector('#ahn-nw').hidden = !!vs.value; });
  m.el.querySelector('#ahn-ok').addEventListener('click', async e => {
    if (p.lat == null) { toast('Busca el sitio y elígelo de la lista (o pega sus coordenadas)', 'warn'); return; }
    p.nombre = q.value.trim() || p.nombre || 'Sitio'; p.fecha = m.el.querySelector('#ahn-f').value || h; p.noches = Math.max(0, Math.round(num(m.el.querySelector('#ahn-n').value)));
    const fin = p.noches ? addDiasDsp(p.fecha, p.noches) : p.fecha, r = pasados.find(x => x.id === vs.value);
    const ok = await withSaving(e.currentTarget, async () => {
      if (r) {
        const P = [...(r.paradas || []), p].sort((a, b) => String(a.fecha || r.inicio).localeCompare(String(b.fecha || r.inicio)));
        await DB.update('ac_rutas', r.id, { paradas: P, inicio: p.fecha < r.inicio ? p.fecha : r.inicio, fin: !r.fin || fin > r.fin ? fin : r.fin });
      } else await DB.insert('ac_rutas', [{ nombre: m.el.querySelector('#ahn-nom').value.trim() || p.nombre.split(',')[0], inicio: p.fecha, fin, paradas: [p], autor: autorAc() }]);
      await reloadTable('ac_rutas');
    }, 'Añadido al histórico');
    if (ok !== FAIL) { m.close(); const per = periodoHist(); if (p.fecha < per.desde || p.fecha > per.hasta) S.acHist = { k: 'todo' }; render(); }
  });
  setTimeout(() => q.focus(), 60);
}

/* ---------- Precio del gasoil desde el propio móvil (respaldo) ----------
   Si la tarea de GitHub no ha podido descargarlo (el servidor del Ministerio a veces no responde
   fuera de España), lo intenta la app al abrirse: media del gasóleo A en la provincia de Granada
   del día y de los días de viajes pasados que falten (pocos cada vez). Como mucho cada 6 horas. */
async function gasoilDesdeMovil() {
  if (navigator.onLine === false || !S.connected) return;
  try { if (Date.now() - (+localStorage.getItem('misan_gasoil_int') || 0) < 6 * 3600e3) return; localStorage.setItem('misan_gasoil_int', String(Date.now())); } catch (e) { return; }
  const P = { ...gasoilPrecios() }, h = todayISO(), pedir = [];
  if (P[h] == null) pedir.push(h);
  for (const r of S.ac_rutas || []) { if (!r.inicio) continue; let d = r.inicio; const fin = r.fin && r.fin >= r.inicio ? r.fin : r.inicio;
    for (let n = 0; d <= fin && n < 60; n++, d = addDiasDsp(d, 1)) if (d < h && P[d] == null && !pedir.includes(d)) pedir.push(d); }
  const API = 'https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes';
  let n = 0;
  for (const f of pedir.slice(0, 6)) {
    const [y, m, d] = f.split('-'), url = f === h ? `${API}/EstacionesTerrestres/FiltroProvincia/18` : `${API}/EstacionesTerrestresHist/FiltroProvincia/${d}-${m}-${y}/18`;
    try { const r = await fetch(url); if (!r.ok) break; const j = JSON.parse((await r.text()).replace(/^﻿/, ''));
      const v = (j.ListaEESSPrecio || []).map(e => parseFloat(String(e['Precio Gasoleo A'] || '').replace(',', '.'))).filter(x => x > .5 && x < 4);
      if (v.length) { P[f] = Math.round(v.reduce((a, b) => a + b, 0) / v.length * 1000) / 1000; n++; } }
    catch (e) { break; }   // sin acceso (CORS o caído): ya lo hará la tarea de GitHub
  }
  if (n) { await ajGuardar('gasoil_precios', P); if (/^ac-/.test(S.tab) || S.tab === 'hub') render(); }
}
AfterLoad.push(() => setTimeout(() => gasoilDesdeMovil().catch(() => {}), 4000));
