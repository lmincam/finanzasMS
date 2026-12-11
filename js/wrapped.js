'use strict';
/* =====================================================================
   MISAN · WRAPPED DE LA AUTOCARAVANA
   ---------------------------------------------------------------------
   Vuestro año en autocaravana contado como historias a pantalla completa
   (toca a la derecha para avanzar, a la izquierda para volver, mantén
   pulsado para pausar, desliza hacia abajo para cerrar).
   Todo se calcula con lo que ya hay en Rutas:
   · km y horas de conducción (OSRM, se guardan en «ac_km»)
   · altitud de cada sitio (Open-Meteo, se guarda en «ac_alt»)
   · pueblos y provincias (Nominatim, «ac_pueblos»)
   · y, si los rellenáis, la valoración ⭐ y el recuerdo de cada parada
     y quién fue / km reales / gasto de cada viaje («ac_viajes»).
   Se abre desde Autocaravana › Histórico, desde el hub en diciembre y
   enero, y llega un aviso el 28 de diciembre.
   ===================================================================== */
const WR_HOME = () => (typeof ZUBIA !== 'undefined' ? ZUBIA : { lat: 37.1206, lng: -3.585 });
const acViajes = () => ({ ...((typeof ajV === 'function' && ajV('ac_viajes')) || {}) });
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function distKm(a, b) {
  const R = 6371, r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const firmaRuta = r => (r.paradas || []).filter(p => p.lat != null).map(p => `${(+p.lat).toFixed(4)},${(+p.lng).toFixed(4)}`).join(';');
const nfmt = (n, d = 0) => Number(n || 0).toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: 'always' }).replace(/^(\d)\.(\d{3})$/, (m, a, b) => Number(n) >= 1000 ? `${a}.${b}` : m);

/* ---------- Completar datos que necesitan internet (una vez; luego quedan guardados) ---------- */
async function prepararWrapped(y, avance) {
  const R = viajesHechos(y);
  // 1) km por carretera de cada viaje
  const K = { ...((typeof ajV === 'function' && ajV('ac_km')) || {}) }; let cambioK = false, i = 0;
  for (const r of R) {
    avance(`Midiendo carreteras · ${++i}/${R.length}`, i / Math.max(1, R.length) * .5);
    const f = firmaRuta(r); if (!f || f.split(';').length < 2 || (K[r.id] && K[r.id][0] === f)) continue;
    if (navigator.onLine === false) continue;
    try { const x = await calcularRuta(r.paradas); if (x) { K[r.id] = [f, Math.round(x.dist), Math.round(x.dur)]; cambioK = true; } } catch (e) { /* sigue con los demás */ }
  }
  if (cambioK) try { await ajGuardar('ac_km', K); } catch (e) { /* no pasa nada */ }
  // 2) altitud de cada sitio
  const A = { ...((typeof ajV === 'function' && ajV('ac_alt')) || {}) };
  const P = [...new Map(R.flatMap(r => (r.paradas || []).filter(p => p.lat != null)).map(p => [kCoord(p), p])).values()].filter(p => A[kCoord(p)] == null);
  avance('Subiendo a los puertos de montaña…', .6);
  if (P.length && navigator.onLine !== false) {
    try {
      for (let j = 0; j < P.length; j += 90) {
        const lote = P.slice(j, j + 90);
        const r = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lote.map(p => (+p.lat).toFixed(4)).join(',')}&longitude=${lote.map(p => (+p.lng).toFixed(4)).join(',')}`);
        if (r.ok) { const e = (await r.json()).elevation || []; lote.forEach((p, k) => { if (e[k] != null) A[kCoord(p)] = Math.round(e[k]); }); }
      }
      await ajGuardar('ac_alt', A);
    } catch (e) { /* sin altitudes */ }
  }
  // 3) pueblos que falten (en segundo plano, no hace falta esperar)
  avance('Poniendo chinchetas…', .85);
  try { averiguarPueblos(R.flatMap(r => (r.paradas || []).filter(p => p.lat != null && !AC_NO_LUGAR.has(p.tipo)))); } catch (e) { /* luego */ }
  avance('¡Listo!', 1);
}

/* ---------- Todos los números del año ---------- */
function datosWrapped(y) {
  const h = todayISO(), cfg = acCfg(), K = (typeof ajV === 'function' && ajV('ac_km')) || {}, A = (typeof ajV === 'function' && ajV('ac_alt')) || {}, VX = acViajes();
  const R = viajesHechos(y);
  if (!R.length) return null;
  const V = visitasHist({ desde: `${y}-01-01`, hasta: `${y}-12-31` }).filter(v => R.includes(v.r)).sort((a, b) => a.f.localeCompare(b.f));
  const kmDe = r => num((VX[r.id] || {}).km) || (K[r.id] && K[r.id][0] === firmaRuta(r) ? K[r.id][1] / 1000 : 0);
  const horasDe = r => K[r.id] && K[r.id][0] === firmaRuta(r) ? K[r.id][2] * (1 + cfg.lento / 100) / 3600 : 0;
  const km = sum(R, kmDe), horas = sum(R, horasDe), litros = km * cfg.consumo / 100;
  const sinKm = R.filter(r => !kmDe(r)).length;
  const todas = R.flatMap(r => (r.paradas || []).map(p => ({ r, p })));
  const noches = sum(todas, x => num(x.p.noches));
  const porTipo = {}; todas.forEach(x => { const n = num(x.p.noches); if (n) porTipo[x.p.tipo || 'visita'] = (porTipo[x.p.tipo || 'visita'] || 0) + n; });
  // Días en ruta (sin contar dos veces días de viajes que se pisan)
  const dias = new Set(); for (const r of R) { let d = r.inicio; const fin = r.fin && r.fin >= r.inicio ? r.fin : r.inicio; let n = 0; while (d <= fin && n++ < 120) { dias.add(d); d = addDiasDsp(d, 1); } }
  const porMes = Array(12).fill(0); dias.forEach(d => { porMes[+d.slice(5, 7) - 1]++; });
  const mesTop = porMes.indexOf(Math.max(...porMes));
  // Sitios agrupados por pueblo
  const G = new Map(); for (const v of V) { const k = dspNorm(v.pueblo + '|' + v.prov); if (!G.has(k)) G.set(k, { pueblo: v.pueblo, prov: v.prov, pais: v.pais, vs: [] }); G.get(k).vs.push(v); }
  const sitios = [...G.values()].map(g => ({ ...g, lat: g.vs[0].p.lat, lng: g.vs[0].p.lng, noches: sum(g.vs, v => num(v.p.noches)), val: Math.max(0, ...g.vs.map(v => num(v.p.valor))), veces: new Set(g.vs.map(v => v.f)).size, alt: Math.max(...g.vs.map(v => A[kCoord(v.p)] ?? -1)), primero: g.vs[0].f }));
  const provincias = [...new Set(sitios.map(s => s.prov).filter(Boolean))];
  const paises = [...new Set(sitios.map(s => s.pais).filter(Boolean))];
  const top = [...sitios].sort((a, b) => b.val - a.val || b.noches - a.noches || b.veces - a.veces || a.primero.localeCompare(b.primero)).slice(0, 5);
  const casa = WR_HOME(), lejos = sitios.map(s => ({ s, d: distKm(casa, s) })).sort((a, b) => b.d - a.d)[0];
  const alto = sitios.filter(s => s.alt >= 0).sort((a, b) => b.alt - a.alt)[0];
  const ext = sitios.length ? { n: [...sitios].sort((a, b) => b.lat - a.lat)[0], s: [...sitios].sort((a, b) => a.lat - b.lat)[0], e: [...sitios].sort((a, b) => b.lng - a.lng)[0], o: [...sitios].sort((a, b) => a.lng - b.lng)[0] } : null;
  const largo = R.map(r => ({ r, d: r.fin ? Math.round((new Date(r.fin) - new Date(r.inicio)) / 864e5) + 1 : 1 })).sort((a, b) => b.d - a.d || sum(b.r.paradas || [], p => num(p.noches)) - sum(a.r.paradas || [], p => num(p.noches)))[0];
  const recuerdos = todas.filter(x => x.p.recuerdo && x.p.recuerdo.trim()).map(x => ({ t: x.p.recuerdo.trim(), d: x.p.nombre.split(',')[0], r: x.r.nombre, f: x.p.fecha || x.r.inicio }));
  const comp = {}; R.forEach(r => ((VX[r.id] || {}).con || []).forEach(c => { comp[c] = (comp[c] || 0) + 1; }));
  const gasto = sum(R, r => num((VX[r.id] || {}).gasto));
  // Personalidad: cómo dormís y cómo os movéis
  const tot = Object.values(porTipo).reduce((a, b) => a + b, 0) || 1, pl = (porTipo.libre || 0) / tot, pa = (porTipo.area || 0) / tot, pc = (porTipo.camping || 0) / tot;
  const persona = pl >= .4 ? ['🌙', 'Espíritus libres', 'Lo vuestro es aparcar donde el paisaje manda. Las mejores vistas no salen en ninguna guía, y vosotros lo sabéis.', ['#312e81', '#7c3aed', '#0f172a']]
    : provincias.length >= 6 ? ['🧭', 'Trotamundos', `${provincias.length} provincias en un año. No os quedáis quietos ni con pegamento: el mapa de España se os queda pequeño.`, ['#9a3412', '#f97316', '#1e1b4b']]
    : pc >= .45 ? ['⛺', 'Campistas de manual', 'Toldo, sillas, mesa y vecinos nuevos. Para vosotros el viaje también es el sitio donde paráis.', ['#14532d', '#22c55e', '#0f172a']]
    : pa >= .45 ? ['🅿️', 'Maestros de las áreas', 'Sabéis dónde hay agua, vaciado y sitio antes de llegar. Logística de autocaravana nivel experto.', ['#0c4a6e', '#0ea5e9', '#0f172a']]
    : sitios.length >= 12 ? ['📍', 'Exploradores incansables', `${sitios.length} sitios distintos. Cada parada, una excusa para ver otra cosa.`, ['#831843', '#ec4899', '#1e1b4b']]
    : R.length >= 4 ? ['🔁', 'Escapistas de fin de semana', 'Viernes, arrancar y desaparecer. Muchos viajes cortos valen por uno largo… o por más.', ['#115e59', '#14b8a6', '#0f172a']]
    : ['🌱', 'Aventureros en ruta', 'Cada viaje suma. Este año habéis empezado a llenar el mapa, y lo que queda por venir pinta muy bien.', ['#065f46', '#10b981', '#0f172a']];
  // Comparación con el año anterior
  const prevR = (S.ac_rutas || []).filter(r => r.inicio && r.inicio.startsWith(String(y - 1)));
  const prev = prevR.length ? { viajes: prevR.length, noches: sum(prevR.flatMap(r => r.paradas || []), p => num(p.noches)), km: sum(prevR, kmDe) } : null;
  return { y, R, V, km, horas, litros, euros: sum(R, r => kmDe(r) * cfg.consumo / 100 * precioGasoilRuta(r).p), sinKm, noches, porTipo, dias: dias.size, porMes, mesTop, sitios, provincias, paises, top, lejos, alto, ext, largo, recuerdos, comp, gasto, persona, prev, casa };
}

/* ---------- Comparaciones que dan sentido a los números ---------- */
function equivalenciaKm(km) {
  const E = [[40075, 'de la vuelta al mundo', true], [4800, 'vueltas a la costa de España'], [1050, 'viajes Granada – Barcelona'], [420, 'viajes Granada – Madrid'], [100, 'veces Granada – Motril']];
  if (km >= 40075) return `${nfmt(km / 40075, 1)} vueltas al mundo`;
  for (const [d, t, pct] of E) if (pct ? km >= 8000 : km >= d * 1.5) return pct ? `el ${nfmt(km / d * 100)} % ${t}` : `${nfmt(km / d, 1)} ${t}`;
  return km ? `${nfmt(km)} km de carretera y recuerdos` : '';
}

/* ---------- Las historias ---------- */
function slidesWrapped(D) {
  const S_ = [], y = D.y, pct = D.dias / (y % 4 === 0 ? 366 : 365) * 100;
  const fondo = (a, b, c = '#0b1220') => `--a:${a};--b:${b};--c:${c}`;
  S_.push({ k: 'intro', st: fondo('#0f766e', '#2dd4bf'), html: `<div class="wr-road"><i></i></div><div class="wr-van">🚐</div>
    <div class="wr-c"><div class="wr-k">MISAN WRAPPED</div><div class="wr-year">${y}</div><div class="wr-h">Vuestro año<br>en autocaravana</div><div class="wr-s">Dale al play: ${D.R.length} viaje${D.R.length === 1 ? '' : 's'} os esperan</div></div>` });
  if (D.km) S_.push({ k: 'km', st: fondo('#1e3a8a', '#3b82f6'), html: `<div class="wr-c"><div class="wr-k">Este año habéis recorrido</div>
    <div class="wr-big"><span data-n="${Math.round(D.km)}">0</span><small>km</small></div><div class="wr-eq">Eso son ${esc(equivalenciaKm(D.km))}</div>
    <div class="wr-tri">${D.horas ? `<div><b data-n="${Math.round(D.horas)}">0</b><small>horas al volante</small></div>` : ''}<div><b data-n="${Math.round(D.litros)}">0</b><small>litros de gasoil</small></div><div><b data-n="${Math.round(D.gasto || D.euros)}">0</b><small>€ ${D.gasto ? 'de gasto' : 'en gasoil aprox.'}</small></div></div>
    ${D.sinKm ? `<div class="wr-nota">${D.sinKm} viaje${D.sinKm === 1 ? '' : 's'} sin ubicaciones: con ellas, aún serían más</div>` : ''}</div>` });
  if (D.noches) S_.push({ k: 'noches', st: fondo('#312e81', '#8b5cf6'), html: `<div class="wr-stars">${Array.from({ length: 40 }, () => `<i style="--x:${Math.random() * 100}%;--y:${Math.random() * 70}%;--d:${(Math.random() * 3).toFixed(2)}s"></i>`).join('')}</div><div class="wr-moon">🌙</div>
    <div class="wr-c"><div class="wr-k">Dormisteis fuera de casa</div><div class="wr-big"><span data-n="${D.noches}">0</span><small>noche${D.noches === 1 ? '' : 's'}</small></div>
    <div class="wr-s">${D.dias} días en ruta: el ${nfmt(pct, pct < 10 ? 1 : 0)} % del año viviendo sobre ruedas</div>
    <div class="wr-bars">${Object.entries(D.porTipo).sort((a, b) => b[1] - a[1]).map(([t, n], i) => `<div style="--w:${n / Math.max(...Object.values(D.porTipo)) * 100}%;--i:${i}"><span>${(AC_TIPOS[t] || AC_TIPOS.visita)[0]} ${(AC_TIPOS[t] || AC_TIPOS.visita)[1]}</span><i></i><b>${n}</b></div>`).join('')}</div></div>` });
  if (D.sitios.length) S_.push({ k: 'sitios', st: fondo('#9d174d', '#f472b6'), html: `<div class="wr-lluvia">${D.sitios.slice(0, 24).map((s, i) => `<span style="--x:${(i * 37) % 88 + 2}%;--d:${(i * .18).toFixed(2)}s;--r:${(i % 5 - 2) * 6}deg">${esc(s.pueblo)}</span>`).join('')}</div>
    <div class="wr-c wr-abajo"><div class="wr-k">Pisasteis</div><div class="wr-big"><span data-n="${D.sitios.length}">0</span><small>sitio${D.sitios.length === 1 ? '' : 's'}</small></div>
    <div class="wr-s">en ${D.provincias.length || 1} provincia${D.provincias.length === 1 ? '' : 's'}${D.paises.length ? ` y ${D.paises.length} país${D.paises.length === 1 ? '' : 'es'} más` : ''}${D.provincias.length ? `: ${esc(D.provincias.slice(0, 5).join(', '))}${D.provincias.length > 5 ? '…' : ''}` : ''}</div></div>` });
  if (D.sitios.length) S_.push({ k: 'mapa', dur: 11000, st: fondo('#0f172a', '#0f766e'), html: `<div class="wr-map" id="wr-map"></div><div class="wr-c wr-sobre"><div class="wr-k">Vuestro ${y} en el mapa</div><div class="wr-mapn" id="wr-mapn">${esc(D.sitios[0].pueblo)}</div></div>`, entrar: el => mapaWrapped(el, D) });
  if (D.dias) S_.push({ k: 'meses', st: fondo('#7c2d12', '#fb923c'), html: `<div class="wr-c"><div class="wr-k">Vuestro mes estrella</div><div class="wr-h wr-mes">${MESES_L[D.mesTop]}</div>
    <div class="wr-s">${D.porMes[D.mesTop]} día${D.porMes[D.mesTop] === 1 ? '' : 's'} de viaje</div>
    <div class="wr-graf">${D.porMes.map((n, i) => `<div class="${i === D.mesTop ? 'top' : ''}" style="--h:${n / Math.max(1, ...D.porMes) * 100}%;--i:${i}"><i></i><small>${MESES_L[i][0].toUpperCase()}</small></div>`).join('')}</div></div>` });
  if (D.largo && D.R.length > 1 && (D.largo.d > 1 || (D.largo.r.paradas || []).some(p => p.tipo !== 'casa'))) { const P = (D.largo.r.paradas || []).filter(p => p.tipo !== 'casa'); S_.push({ k: 'largo', st: fondo('#065f46', '#34d399'), html: `<div class="wr-c"><div class="wr-k">El viaje más largo</div><div class="wr-h">${esc(D.largo.r.nombre)}</div>
    <div class="wr-big"><span data-n="${D.largo.d}">0</span><small>día${D.largo.d === 1 ? '' : 's'}</small></div>
    <div class="wr-cadena">${P.map((p, i) => `<span style="--i:${i}">${(AC_TIPOS[p.tipo] || AC_TIPOS.visita)[0]} ${esc(p.nombre.split(',')[0])}</span>`).join('')}</div></div>` }); }
  if (D.lejos && D.lejos.d > 20) S_.push({ k: 'lejos', st: fondo('#1e1b4b', '#6366f1'), html: `<div class="wr-radar"><i></i><i></i><i></i></div>
    <div class="wr-c"><div class="wr-k">Lo más lejos de casa</div><div class="wr-h">${esc(D.lejos.s.pueblo)}</div><div class="wr-big"><span data-n="${Math.round(D.lejos.d)}">0</span><small>km en línea recta</small></div>
    ${D.ext && D.sitios.length > 2 ? `<div class="wr-brujula"><div><b>N</b>${esc(D.ext.n.pueblo)}</div><div><b>S</b>${esc(D.ext.s.pueblo)}</div><div><b>E</b>${esc(D.ext.e.pueblo)}</div><div><b>O</b>${esc(D.ext.o.pueblo)}</div></div>` : ''}</div>` });
  if (D.alto && D.alto.alt > 300) S_.push({ k: 'alto', st: fondo('#0c4a6e', '#38bdf8'), html: `<svg class="wr-monte" viewBox="0 0 400 200" preserveAspectRatio="none"><path d="M0 200 L90 90 L140 130 L230 30 L300 110 L340 80 L400 140 L400 200Z"/><path class="n" d="M210 52 L230 30 L250 55 L238 50 L230 58 L220 48Z"/></svg>
    <div class="wr-c"><div class="wr-k">Tocasteis el cielo en</div><div class="wr-h">${esc(D.alto.pueblo)}</div><div class="wr-big"><span data-n="${D.alto.alt}">0</span><small>metros</small></div>
    <div class="wr-s">${D.alto.alt > 2000 ? 'Más alto que muchos aviones de papel. Y que el Veleta casi.' : D.alto.alt > 1200 ? 'Aire de montaña y noches frescas.' : 'Vistas de altura para la autocaravana.'}</div></div>` });
  if (D.top.length >= 2) S_.push({ k: 'top', st: fondo('#4a044e', '#d946ef'), html: `<div class="wr-c"><div class="wr-k">Vuestros sitios del año</div><div class="wr-h">Top ${D.top.length}</div>
    <ol class="wr-top">${D.top.map((s, i) => `<li style="--i:${i}"><em>${i + 1}</em><div><b>${esc(s.pueblo)}</b><small>${[s.prov, s.val ? '⭐'.repeat(s.val) : '', s.noches ? `${s.noches} noche${s.noches === 1 ? '' : 's'}` : '', s.veces > 1 ? `${s.veces} visitas` : ''].filter(Boolean).join(' · ')}</small></div></li>`).join('')}</ol></div>` });
  if (D.recuerdos.length) S_.push({ k: 'recuerdos', dur: 6000 + Math.min(3, D.recuerdos.length) * 2500, st: fondo('#78350f', '#fbbf24'), html: `<div class="wr-c"><div class="wr-k">Lo que no sale en los km</div>
    ${D.recuerdos.sort(() => Math.random() - .5).slice(0, 3).map((r, i) => `<blockquote class="wr-q" style="--i:${i}">“${esc(r.t)}”<cite>${esc(r.d)} · ${fmtDate(r.f)}</cite></blockquote>`).join('')}</div>` });
  const C = Object.entries(D.comp).sort((a, b) => b[1] - a[1]);
  if (C.length) S_.push({ k: 'comp', st: fondo('#134e4a', '#2dd4bf'), html: `<div class="wr-c"><div class="wr-k">La tripulación</div><div class="wr-h">${esc(C[0][0])}</div><div class="wr-s">no faltó a ${C[0][1] === D.R.length ? 'ningún viaje' : `${C[0][1]} de ${D.R.length} viajes`}</div>
    <div class="wr-trip">${C.map(([n, c], i) => `<span style="--i:${i}"><b>${esc(n)}</b>${c}</span>`).join('')}</div></div>` });
  const [pe, pt, pd, pc] = D.persona;
  S_.push({ k: 'persona', dur: 9000, st: fondo(pc[0], pc[1], pc[2]), html: `<div class="wr-c"><div class="wr-k">Vuestra personalidad viajera</div>
    <div class="wr-holo"><div class="wr-pe">${pe}</div><div class="wr-pt">${pt}</div><div class="wr-pd">${pd}</div><div class="wr-py">MISAN · ${y}</div></div></div>` });
  if (D.prev) { const d = (a, b) => b ? Math.round((a - b) / b * 100) : null, fl = v => v == null ? '' : v >= 0 ? `<em class="up">▲ ${v} %</em>` : `<em class="dn">▼ ${-v} %</em>`;
    S_.push({ k: 'vs', st: fondo('#1f2937', '#64748b'), html: `<div class="wr-c"><div class="wr-k">${y} contra ${y - 1}</div><div class="wr-h">${D.noches >= D.prev.noches ? 'Subiendo de nivel' : 'Año de calidad, no de cantidad'}</div>
      <div class="wr-vs"><div><small>Viajes</small><b>${D.prev.viajes} → ${D.R.length}</b>${fl(d(D.R.length, D.prev.viajes))}</div><div><small>Noches</small><b>${D.prev.noches} → ${D.noches}</b>${fl(d(D.noches, D.prev.noches))}</div>${D.prev.km && D.km ? `<div><small>Kilómetros</small><b>${nfmt(D.prev.km)} → ${nfmt(D.km)}</b>${fl(d(D.km, D.prev.km))}</div>` : ''}</div></div>` }); }
  S_.push({ k: 'fin', dur: 0, st: fondo('#0f766e', '#a855f7'), html: `<div class="wr-c wr-final"><div class="wr-k">MISAN WRAPPED ${y}</div>
    <div class="wr-poster"><div class="wr-pg"><div><b>${nfmt(D.km)}</b><small>km</small></div><div><b>${D.noches}</b><small>noches</small></div><div><b>${D.sitios.length}</b><small>sitios</small></div><div><b>${D.R.length}</b><small>viajes</small></div></div>
      <div class="wr-pp">${pe} ${pt}</div>${D.top[0] ? `<div class="wr-pf">Sitio del año: <b>${esc(D.top[0].pueblo)}</b></div>` : ''}${D.mesTop >= 0 && D.dias ? `<div class="wr-pf">Mes estrella: <b>${MESES_L[D.mesTop]}</b></div>` : ''}</div>
    <div class="wr-acc"><button class="wr-b1" id="wr-share">${icono('share') || ''} Compartir</button><button class="wr-b2" id="wr-otra">↺ Ver otra vez</button></div></div>` });
  return S_;
}

/* ---------- Mapa animado: chinchetas que caen en orden y la línea del año ---------- */
async function mapaWrapped(el, D) {
  const box = el.querySelector('#wr-map'); if (!box) return;
  try { await cargarLeaflet(); } catch (e) { box.innerHTML = `<div class="wr-mapx">${D.sitios.map(s => `<span>${esc(s.pueblo)}</span>`).join('')}</div>`; return; }
  if (!box.isConnected) return;
  const map = L.map(box, { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false });
  // Mapa de OpenStreetMap (sin clave) oscurecido con CSS; el de CARTO pedía clave y salía «API key required»
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, className: 'wr-tiles' }).addTo(map);
  const pts = D.sitios.map(s => [s.lat, s.lng]).concat([[D.casa.lat, D.casa.lng]]);
  map.fitBounds(L.latLngBounds(pts).pad(.25));
  L.marker([D.casa.lat, D.casa.lng], { icon: L.divIcon({ className: 'wr-casa', html: '<span>🏠</span>', iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(map);
  const orden = [...D.sitios].sort((a, b) => a.primero.localeCompare(b.primero)), linea = L.polyline([[D.casa.lat, D.casa.lng]], { color: '#5eead4', weight: 3, opacity: .9, dashArray: '6 8' }).addTo(map);
  const paso = Math.max(250, Math.min(900, 8000 / orden.length)), nom = el.querySelector('#wr-mapn');
  orden.forEach((s, i) => setTimeout(() => { if (!box.isConnected) return;
    L.marker([s.lat, s.lng], { icon: L.divIcon({ className: 'wr-pin', html: '<span></span>', iconSize: [22, 30], iconAnchor: [11, 29] }) }).addTo(map);
    linea.addLatLng([s.lat, s.lng]); if (nom) { nom.textContent = s.pueblo; nom.classList.remove('pop'); void nom.offsetWidth; nom.classList.add('pop'); } }, 700 + i * paso));
}

/* ---------- Reproductor de historias ---------- */
let _wr = null;
async function abrirWrapped(y) {
  y = +y || +todayISO().slice(0, 4);
  const ov = document.createElement('div'); ov.className = 'wr'; ov.innerHTML = `<div class="wr-load"><div class="wr-k">MISAN WRAPPED ${y}</div><div class="wr-spin">🚐</div><div class="wr-lt" id="wr-lt">Preparando vuestro año…</div><div class="wr-lb"><i id="wr-lb"></i></div></div>`;
  document.body.appendChild(ov); document.body.classList.add('wr-on');
  try { await prepararWrapped(y, (t, p) => { const a = ov.querySelector('#wr-lt'), b = ov.querySelector('#wr-lb'); if (a) a.textContent = t; if (b) b.style.width = `${Math.round(p * 100)}%`; }); } catch (e) { /* se sigue con lo que haya */ }
  const D = datosWrapped(y);
  if (!D) { ov.remove(); document.body.classList.remove('wr-on'); toast(`No hay viajes en ${y} todavía`, 'warn'); return; }
  const SL = slidesWrapped(D);
  ov.innerHTML = `<div class="wr-prog">${SL.map(() => '<i><b></b></i>').join('')}</div><button class="wr-x" aria-label="Cerrar">✕</button><div class="wr-stage"></div><div class="wr-tapL"></div><div class="wr-tapR"></div>`;
  const stage = ov.querySelector('.wr-stage'), barras = [...ov.querySelectorAll('.wr-prog b')];
  _wr = { i: -1, t0: 0, pausa: false, transcurrido: 0, raf: 0 };
  const cerrar = () => { cancelAnimationFrame(_wr.raf); ov.classList.add('sale'); setTimeout(() => { ov.remove(); document.body.classList.remove('wr-on'); }, 280); document.removeEventListener('keydown', tecla); };
  const ir = n => {
    if (n < 0) n = 0; if (n >= SL.length) return cerrar();
    _wr.i = n; _wr.transcurrido = 0; _wr.t0 = performance.now();
    barras.forEach((b, k) => { b.style.width = k < n ? '100%' : '0%'; });
    const s = SL[n], d = document.createElement('div'); d.className = `wr-sl wrs-${s.k}`; d.setAttribute('style', s.st); d.innerHTML = `<div class="wr-blob a"></div><div class="wr-blob b"></div><div class="wr-grano"></div>${s.html}`;
    stage.innerHTML = ''; stage.appendChild(d);
    requestAnimationFrame(() => d.classList.add('in'));
    contar(d); if (s.entrar) s.entrar(d);
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) { /* nada */ }
    if (s.k === 'fin') finalWrapped(d, D, () => ir(0));
  };
  const bucle = t => {
    const s = SL[_wr.i], dur = s.dur === 0 ? 0 : (s.dur || 7000);
    if (!_wr.pausa && dur) { const p = (_wr.transcurrido + t - _wr.t0) / dur; barras[_wr.i].style.width = `${Math.min(100, p * 100)}%`; if (p >= 1) ir(_wr.i + 1); }
    else if (!dur) barras[_wr.i].style.width = '100%';
    _wr.raf = requestAnimationFrame(bucle);
  };
  const pausar = v => { if (v === _wr.pausa) return; if (v) _wr.transcurrido += performance.now() - _wr.t0; else _wr.t0 = performance.now(); _wr.pausa = v; ov.classList.toggle('pausa', v); };
  let pd = 0, py = 0, larga = null;
  ov.addEventListener('pointerdown', e => { if (e.target.closest('button,.wr-map')) return; pd = performance.now(); py = e.clientY; larga = setTimeout(() => pausar(true), 220); });
  ov.addEventListener('pointerup', e => { clearTimeout(larga); if (e.target.closest('button')) return; const corto = performance.now() - pd < 220, dy = e.clientY - py;
    if (dy > 90) return cerrar();
    if (_wr.pausa) { pausar(false); return; }
    if (corto && !e.target.closest('.wr-map')) ir(e.clientX < window.innerWidth * .3 ? _wr.i - 1 : _wr.i + 1); });
  ov.addEventListener('pointercancel', () => { clearTimeout(larga); pausar(false); });
  ov.querySelector('.wr-x').addEventListener('click', cerrar);
  const tecla = e => { if (e.key === 'Escape') cerrar(); else if (e.key === 'ArrowRight' || e.key === ' ') ir(_wr.i + 1); else if (e.key === 'ArrowLeft') ir(_wr.i - 1); };
  document.addEventListener('keydown', tecla);
  ir(0); _wr.raf = requestAnimationFrame(bucle);
}
/** Números que suben solos */
function contar(el) {
  el.querySelectorAll('[data-n]').forEach((n, k) => { const fin = +n.dataset.n, t0 = performance.now() + 350 + k * 120, dur = 1400;
    const f = t => { const p = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - p, 4); n.textContent = nfmt(Math.round(fin * e)); if (p < 1 && n.isConnected) requestAnimationFrame(f); };
    requestAnimationFrame(f); });
}
/* ---------- Póster final para compartir (imagen 1080×1920 dibujada en el móvil) ---------- */
function finalWrapped(el, D, otra) {
  el.querySelector('#wr-otra').addEventListener('click', otra);
  el.querySelector('#wr-share').addEventListener('click', async () => {
    try {
      const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 1080, 1920); gr.addColorStop(0, '#0f766e'); gr.addColorStop(.55, '#4c1d95'); gr.addColorStop(1, '#0b1220'); g.fillStyle = gr; g.fillRect(0, 0, 1080, 1920);
      const blob = (x, y, r, col) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 1080, 1920); };
      blob(900, 200, 600, 'rgba(45,212,191,.45)'); blob(150, 1500, 700, 'rgba(236,72,153,.35)');
      g.fillStyle = '#fff'; g.textAlign = 'left';
      g.font = '700 40px system-ui, -apple-system, sans-serif'; g.globalAlpha = .8; g.fillText('MISAN WRAPPED', 90, 170); g.globalAlpha = 1;
      g.font = '900 250px system-ui, -apple-system, sans-serif'; g.fillText(String(D.y), 80, 420);
      g.font = '800 64px system-ui, -apple-system, sans-serif'; g.fillText('Nuestro año en autocaravana', 90, 520);
      const st = [[nfmt(D.km), 'km'], [String(D.noches), 'noches'], [String(D.sitios.length), 'sitios'], [String(D.R.length), 'viajes']];
      st.forEach(([v, l], i) => { const x = 90 + (i % 2) * 470, y = 700 + Math.floor(i / 2) * 270;
        g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); (g.roundRect ? g.roundRect(x, y, 430, 230, 40) : g.rect(x, y, 430, 230)); g.fill();
        g.fillStyle = '#fff'; g.font = '900 110px system-ui, -apple-system, sans-serif'; g.fillText(v, x + 40, y + 140); g.font = '600 40px system-ui, -apple-system, sans-serif'; g.globalAlpha = .8; g.fillText(l, x + 44, y + 195); g.globalAlpha = 1; });
      g.font = '800 70px system-ui, -apple-system, sans-serif'; g.fillText(`${D.persona[0]} ${D.persona[1]}`, 90, 1360);
      g.font = '500 44px system-ui, -apple-system, sans-serif'; g.globalAlpha = .9;
      let yy = 1460; if (D.top[0]) { g.fillText(`Sitio del año: ${D.top[0].pueblo}`, 90, yy); yy += 70; }
      if (D.dias) { g.fillText(`Mes estrella: ${MESES_L[D.mesTop]}`, 90, yy); yy += 70; }
      if (D.alto && D.alto.alt > 300) g.fillText(`Lo más alto: ${D.alto.pueblo} (${nfmt(D.alto.alt)} m)`, 90, yy);
      g.globalAlpha = .6; g.font = '600 34px system-ui, -apple-system, sans-serif'; g.fillText('🚐  MISAN', 90, 1830);
      const b = await new Promise(r => c.toBlob(r, 'image/png')), f = new File([b], `MISAN Wrapped ${D.y}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: `Nuestro ${D.y} en autocaravana` });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Imagen descargada', 'ok'); }
    } catch (e) { if (e && e.name !== 'AbortError') toast('No se pudo crear la imagen', 'warn'); }
  });
}

/* ---------- Dónde aparece ---------- */
/** Viajes ya terminados de un año (o de todos): un viaje cuenta cuando ha vuelto a casa, no antes de salir ni a mitad */
function viajesHechos(y) {
  const h = todayISO();
  return (S.ac_rutas || []).filter(r => r.inicio && (y == null || r.inicio.startsWith(String(y))) && (r.fin && r.fin >= r.inicio ? r.fin : r.inicio) < h).sort((a, b) => a.inicio.localeCompare(b.inicio));
}
const aniosConViajes = () => [...new Set(viajesHechos().map(r => +r.inicio.slice(0, 4)))].sort((a, b) => b - a);
/** Año que toca enseñar: en diciembre el actual; en enero, el que acaba de terminar */
function anioWrapped() { const h = todayISO(), y = +h.slice(0, 4), m = +h.slice(5, 7); const A = aniosConViajes(); if (m === 1 && A.includes(y - 1)) return y - 1; return A.includes(y) ? y : A[0] || null; }
function bannerWrapped(yPref, solo) {
  const A = aniosConViajes(); if (!A.length) return '';
  const y = A.includes(yPref) ? yPref : anioWrapped(), R = viajesHechos(y);
  return `<button class="wr-ban" data-action="wr-abrir" data-y="${y}"><span class="wb-g"></span><span class="wb-t"><small>MISAN WRAPPED</small><b>Vuestro ${y} en autocaravana</b><em>${R.length} viaje${R.length === 1 ? '' : 's'} · ${sum(R.flatMap(r => r.paradas || []), p => num(p.noches))} noches · dale al play</em></span><span class="wb-p">▶</span></button>
    ${!solo ? galeriaWrapped(A) : ''}`;
}
/** Todos los años, siempre a mano: una tarjeta por año con su resumen (se recalcula con lo último que apuntéis) */
function galeriaWrapped(A) {
  const C = A.map(y => { const D = datosWrapped(y); if (!D) return ''; const [pe, pt, , pc] = D.persona;
    return `<button class="wg-c" data-action="wr-abrir" data-y="${y}" style="--a:${pc[0]};--b:${pc[1]}"><span class="wg-y">${y}</span><span class="wg-p">${pe}</span>
      <span class="wg-n">${D.km ? `<b>${nfmt(D.km)}</b> km · ` : ''}<b>${D.noches}</b> noche${D.noches === 1 ? '' : 's'}</span><span class="wg-n"><b>${D.sitios.length}</b> sitio${D.sitios.length === 1 ? '' : 's'} · <b>${D.R.length}</b> viaje${D.R.length === 1 ? '' : 's'}</span><span class="wg-t">${esc(pt)}</span><span class="wg-play">▶</span></button>`; }).join('');
  return `<div class="wg"><div class="wg-h">Vuestros Wrapped<small>${A.length} año${A.length === 1 ? '' : 's'} · siempre disponibles</small></div><div class="wg-l">${C}</div></div>`;
}
/** En el hub, solo en diciembre y enero */
function wrappedHub() {
  // En el hub solo cuando toca: del 28 de diciembre (día del aviso) al 31 de enero, y con algún viaje terminado ese año
  const h = todayISO(), y = +h.slice(0, 4), md = h.slice(5);
  const anio = md >= '12-28' ? y : md <= '01-31' ? y - 1 : null;
  if (!anio || !viajesHechos(anio).length) return '';
  return `<div class="wr-hub">${bannerWrapped(anio, true)}</div>`;
}
Actions['wr-abrir'] = el => abrirWrapped(el.dataset.y);
