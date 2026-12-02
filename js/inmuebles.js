'use strict';
/* =====================================================================
   PESTAÑA · INMUEBLES
   ---------------------------------------------------------------------
   Valoración, plusvalía y rentabilidad de alquiler. El €/m² de venta se
   actualiza solo cada trimestre con el Índice de Precios de Vivienda del
   INE (segunda mano, por comunidad autónoma) que descarga la tarea
   automática de GitHub (scripts/vivienda.mjs → ajustes.indice_vivienda).
   Depende de: datos.js, calculos.js, ui.js
   ===================================================================== */

/* ---------- Vivienda: gastos reales, coste de vivir en ella, evolución y referencias de valor ----------
   Configuración por inmueble en ajustes (sin tocar el esquema):
   · inm_gastos: { [id]: { ibi, comunidad, seguro, mant } } → categoría de gasto de cada concepto (vacío = detectar por nombre)
   · inm_refs:   { [id]: { tasacion, fecha_tasacion, catastral, anio_catastral } } */
const INM_GASTOS = [['ibi', 'IBI', 'gastos_ibi', /\bibi\b|bienes inmuebles/], ['comunidad', 'Comunidad', 'gastos_comunidad', /comunidad/],
  ['seguro', 'Seguro de hogar', 'gastos_seguro', /seguro.*(hogar|casa|vivienda)|(hogar|casa|vivienda).*seguro/], ['mant', 'Mantenimiento y reparaciones', 'gastos_mantenimiento', /manten|repara|reforma|bricolaje|ferreter/]];
const inmCfg = (k, id) => ((((S.ajustesRows || []).find(r => r.clave === k) || {}).valor) || {})[id] || {};
async function guardarInmCfg(k, id, val) { const all = { ...((((S.ajustesRows || []).find(r => r.clave === k) || {}).valor) || {}) }; all[id] = val; await anGuardar(k, all); }
/** Categoría usada para un concepto: la elegida o, si no, la primera de gasto cuyo nombre encaja. */
function catGastoInm(i, g) {
  const elegida = inmCfg('inm_gastos', i.id)[g[0]]; if (elegida === '-') return null; if (elegida && catById(elegida)) return catById(elegida);
  return S.categorias.find(c => c.tipo === 'gasto' && g[3].test(normText(c.nombre))) || null;
}
/** Gasto anual real de un concepto: lo pagado en los últimos 12 meses (categoría y sus subcategorías). Si la app tiene menos
    de un año de datos y el gasto se repite, se anualiza; si no hay nada, el importe escrito a mano. */
function gastoAnualInm(i, g) {
  if (g[0] === 'seguro') { const ss = S.seguros.filter(s => s.inmueble_id === i.id && s.activo !== false); if (ss.length) return { v: sum(ss, s => num(s.prima_anual)), fuente: 'póliza', det: ss.map(s => s.aseguradora || s.nombre).join(', ') }; }
  const c = catGastoInm(i, g), manual = num(i[g[2]]);
  if (c) {
    const ids = new Set([c.id, ...childrenOf(c.id).map(x => x.id)]), desde = addDias(todayISO(), -365);
    const ms = S.movimientos.filter(m => m.tipo === 'gasto' && ids.has(m.categoria_id) && m.fecha > desde && num(m.importe) < 0);
    if (ms.length) {
      const total = -sum(ms, 'importe'), primero = S.movimientos.reduce((a, m) => !a || m.fecha < a ? m.fecha : a, null);
      const mesesApp = primero ? Math.max(1, Math.min(12, Math.round(diasEntre(primero, todayISO()) / 30.4))) : 12;
      if (ms.length >= 2 && mesesApp < 12) return { v: round2(total / mesesApp * 12), fuente: 'movimientos', det: `${catName(c.id)} · ${ms.length} pagos en ${mesesApp} meses, anualizado` };
      return { v: round2(total), fuente: 'movimientos', det: `${catName(c.id)} · ${ms.length} pago${ms.length === 1 ? '' : 's'} en 12 meses` };
    }
  }
  if (g[0] === 'mant') { const desde = addDias(todayISO(), -365), L = libroCasa(i.id).filter(x => x.fecha > desde && num(x.coste) > 0 && x.tipo !== 'comunidad');
    if (L.length) return { v: round2(sum(L, x => num(x.coste))), fuente: 'libro', det: `libro de la casa · ${L.length} anotaci${L.length === 1 ? 'ón' : 'ones'} en 12 meses` }; }
  return manual ? { v: manual, fuente: 'a mano', det: 'escrito en el formulario' } : { v: 0, fuente: null, det: c ? `${catName(c.id)} · sin pagos en 12 meses` : 'sin categoría' };
}
/** Coste mensual de vivir en la vivienda: intereses de la hipoteca (próximos 12 meses) + gastos. El capital es ahorro: aparte. */
function costeVivienda(i) {
  const ds = S.deudas.filter(d => d.inmueble_id === i.id && d.activa !== false), sch = ds.map(d => (deudaInfo(d).sched || []).slice(0, 12));
  const intAnual = sum(sch, s => sum(s, 'interes')), capAnual = sum(sch, s => sum(s, 'capital'));
  const gastos = INM_GASTOS.map(g => ({ g, ...gastoAnualInm(i, g) }));
  const totalAnual = intAnual + sum(gastos, 'v');
  return { ds, intAnual, capAnual, gastos, totalAnual, mes: totalAnual / 12 };
}
/* ---------- Libro de la casa: lo que se le hace a la vivienda (como el libro de taller del coche) ----------
   ajustes 'inm_libro': { [inmuebleId]: [{ fecha, tipo, descripcion, empresa, coste, proxima, notas }] } */
const CASA_TIPOS = { caldera: 'Caldera y calefacción', clima: 'Aire acondicionado', electro: 'Electrodomésticos', fontaneria: 'Fontanería', electricidad: 'Electricidad',
  pintura: 'Pintura', reforma: 'Reforma u obra', comunidad: 'Comunidad o derrama', inspeccion: 'Inspección del edificio (ITE)', plagas: 'Plagas o limpieza', otros: 'Otros' };
const libroCasa = id => { const all = anCfg('inm_libro', {}) || {}; return [...(all[id] || [])].map((x, k) => ({ ...x, k })).sort((a, b) => a.fecha < b.fecha ? 1 : -1); };
async function guardarLibroCasa(id, lista) { const all = { ...(anCfg('inm_libro', {}) || {}) }; all[id] = lista; await anGuardar('inm_libro', all); }
/** Próximas revisiones pendientes (la última anotación de cada tipo con fecha de próxima). */
function proximasCasa(id) {
  const L = libroCasa(id), vistos = new Set(), out = [];
  for (const x of L) { if (vistos.has(x.tipo)) continue; vistos.add(x.tipo); if (x.proxima) out.push(x); }
  return out.sort((a, b) => a.proxima < b.proxima ? -1 : 1);
}
function bloqueLibroCasa(i) {
  const L = libroCasa(i.id), anio = addDias(todayISO(), -365), gasto12 = sum(L.filter(x => x.fecha > anio), x => num(x.coste)), prox = proximasCasa(i.id);
  const verN = (S.casaVer || {})[i.id] ? L.length : 4;
  return `<details class="inm-det" data-inm="libro-${i.id}" ${abiertoInm('libro-' + i.id, true) ? 'open' : ''}><summary><span>🔧 Libro de la casa</span><small>${L.length ? `${L.length} anotaci${L.length === 1 ? 'ón' : 'ones'} · ${fmtEUR(gasto12, 0)} en 12 meses${prox[0] ? ` · próxima ${fmtDate(prox[0].proxima)}` : ''}` : 'vacío'}</small><span class="iv-pd-ch">›</span></summary>
    <div class="inm-det-b"><div class="veh-mh"><button class="btn sm primary" data-action="casa-new" data-id="${i.id}">+ Anotar</button></div>
    ${prox.length ? `<div class="casa-prox">${prox.map(x => { const d = diasEntre(todayISO(), x.proxima); return `<span class="${d < 0 ? 'neg' : d <= 30 ? 'warn-t' : ''}">${esc(CASA_TIPOS[x.tipo] || x.tipo)}: <b>${fmtDate(x.proxima)}</b>${d < 0 ? ' · pasada' : ''}</span>`; }).join('')}</div>` : ''}
    ${L.length ? `<div class="mant-list">${L.slice(0, verN).map(x => `
      <div class="mant-row" data-action="casa-edit" data-id="${i.id}" data-k="${x.k}" role="button" tabindex="0">
        <div class="mant-f"><b>${fmtDate(x.fecha)}</b></div>
        <div class="mant-c"><div class="mant-t">${esc(CASA_TIPOS[x.tipo] || 'Otros')}</div><div class="small muted">${[x.descripcion, x.empresa].filter(Boolean).map(esc).join(' · ')}</div></div>
        <div class="mant-e num">${num(x.coste) ? fmtEUR(num(x.coste)) : ''}</div></div>`).join('')}</div>
      ${L.length > 4 ? `<div style="text-align:center;margin-top:6px"><button class="btn sm ghost" data-action="casa-ver" data-id="${i.id}">${(S.casaVer || {})[i.id] ? 'Ver menos' : `Ver las ${L.length}`}</button></div>` : ''}`
      : '<div class="small muted">Apunta lo que se le hace a la casa: revisión de la caldera, el aire, averías, pintura, derramas de la comunidad… Tendréis el historial, lo que cuesta mantenerla y un aviso antes de cada revisión.</div>'}</div></details>`;
}
const FIELDS_CASA = [
  { name: 'fecha', label: 'Fecha', type: 'date', required: true },
  { name: 'tipo', label: 'Qué', type: 'select', options: Object.entries(CASA_TIPOS).map(([v, l]) => ({ v, l })) },
  { name: 'descripcion', label: 'Descripción', ph: 'p. ej. Revisión anual caldera, cambio de termo…', full: true },
  { name: 'empresa', label: 'Empresa o técnico' }, { name: 'coste', label: 'Coste (€)', type: 'number', step: '0.01' },
  { name: 'proxima', label: 'Próxima revisión (opcional)', type: 'date', hint: 'Sale en Vencimientos con aviso un mes antes' },
  { name: 'notas', label: 'Notas', type: 'textarea', full: true }
];
async function guardarCasa(id, k, v) {
  const all = anCfg('inm_libro', {}) || {}, lista = [...(all[id] || [])];
  const row = { fecha: v.fecha, tipo: v.tipo || 'otros', descripcion: v.descripcion || '', empresa: v.empresa || '', coste: num(v.coste) || null, proxima: v.proxima || null, notas: v.notas || '' };
  if (k === null) lista.push(row); else lista[k] = row;
  await guardarLibroCasa(id, lista); toast('Anotado en el libro de la casa ✓', 'ok'); render();
}

/** Puntos de la evolución: compra, cada valoración guardada y hoy; con la hipoteca pendiente en cada momento. */
function evolucionInm(i, x) {
  const ds = S.deudas.filter(d => d.inmueble_id === i.id && d.activa !== false), pts = new Map();
  if (i.fecha_compra && num(i.precio_compra)) pts.set(i.fecha_compra, num(i.precio_compra));
  for (const p of S.precios_m2.filter(p => p.inmueble_id === i.id && num(p.valor_venta) > 0)) pts.set(p.fecha, num(p.valor_venta));
  pts.set(todayISO(), x.vm);
  return [...pts.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([f, v]) => { const deuda = sum(ds, d => d.fecha_inicio && f < d.fecha_inicio ? 0 : pendienteEnMes(d, ymOf(f)));
    return { f, v, deuda: round2(Math.min(v, deuda)), vuestro: round2(v - deuda) }; });
}
function chartEvolInm(id, pts) {
  if (pts.length < 2 || !document.getElementById(id)) return;
  mkChart(id, { type: 'line', data: { labels: pts.map(p => fmtDate(p.f)), datasets: [
    { label: 'Valor de la vivienda', data: pts.map(p => p.v), borderColor: '#1e40af', backgroundColor: '#1e40af', borderWidth: 2.5, tension: .25, pointRadius: 3 },
    { label: 'Vuestro de verdad', data: pts.map(p => p.vuestro), borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,.14)', fill: true, borderWidth: 2, tension: .25, pointRadius: 3 },
    { label: 'Hipoteca pendiente', data: pts.map(p => p.deuda), borderColor: '#ef4444', backgroundColor: '#ef4444', borderDash: [6, 4], borderWidth: 2, tension: .25, pointRadius: 2 }] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8 } }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmtEUR(c.parsed.y, 0)}` } } },
      scales: { y: euroAxis, x: { grid: { display: false } } } } });
}

function renderInmuebles() {
  const el = $('#tab-inmuebles');
  const infos = S.inmuebles.map(i => ({ i, x: inmuebleInfo(i) }));
  const totVM = sum(infos, o => o.x.vm), totPlus = sum(infos, o => o.x.plusvalia), totNeto = sum(infos, o => o.x.neto);
  el.innerHTML = `
    <div class="section-head"><div><h2>Inmuebles</h2><div class="small muted">${S.inmuebles.length} inmueble${S.inmuebles.length === 1 ? '' : 's'}${ipvInfo() ? ` · precios de la zona actualizados a ${ipvInfo().ultimo}` : ''}</div></div>
      <button class="btn sm primary" data-action="inm-new">+ Inmueble</button></div>
    ${infos.length > 1 ? `<div class="inv-res iv-stats inm-tot"><div><span>Valor de los inmuebles</span><b>${fmtEUR(totVM, 0)}</b></div><div><span>Plusvalía</span><b class="${totPlus >= 0 ? 'pos' : 'neg'}">${signed(totPlus, 0)}</b></div><div><span>Vuestro de verdad</span><b>${fmtEUR(totNeto, 0)}</b></div></div>` : ''}
    ${infos.map(({ i, x }, k) => tarjetaInmueble(i, x, k)).join('') || `<div class="card"><div class="empty">Aún no has añadido ningún inmueble.<br><br><button class="btn primary" data-action="inm-new">+ Añadir el primero</button></div></div>`}`;
  infos.forEach(({ i, x }, k) => { chartEvolInm(`ch-inm-${k}`, evolucionInm(i, x)); chartM2(`ch-m2-${k}`, i); });
  el.querySelectorAll('details[data-inm]').forEach(d => d.addEventListener('toggle', () => { (S.inmAbierto = S.inmAbierto || {})[d.dataset.inm] = d.open; }));
  el.querySelectorAll('details[data-asset]').forEach(d => d.addEventListener('toggle', () => { (S.assetOpen = S.assetOpen || {})[d.dataset.asset] = d.open; if (d.open) { const k = [...el.querySelectorAll('details[data-asset]')].indexOf(d), x = S.inmuebles[k]; if (x) chartEvolInm(`ch-inm-${k}`, evolucionInm(x, inmuebleInfo(x))); } }));
}
const abiertoInm = (k, def = false) => (S.inmAbierto || {})[k] ?? def;

function tarjetaInmueble(i, x, k) {
  const C = costeVivienda(i), pts = evolucionInm(i, x), R = inmCfg('inm_refs', i.id);
  const pctVuestro = x.vm > 0 ? Math.max(0, Math.min(1, x.neto / x.vm)) : 0;
  const ultAnio = (() => { const h = S.precios_m2.filter(p => p.inmueble_id === i.id && num(p.valor_venta) > 0).sort((a, b) => a.fecha < b.fecha ? -1 : 1), hace = addDias(todayISO(), -365), b = [...h].reverse().find(p => p.fecha <= hace); return b ? x.vm / num(b.valor_venta) - 1 : null; })();
  const refs = [['Estimación por €/m² de la zona', x.vm, 'la que usa la app', true], ...(num(R.tasacion) ? [['Tasación del banco', num(R.tasacion), R.fecha_tasacion ? fmtDate(R.fecha_tasacion) : '']] : []),
    ...(num(R.catastral) ? [['Valor catastral', num(R.catastral), R.anio_catastral ? `recibo del IBI ${R.anio_catastral}` : 'recibo del IBI']] : []), ...(num(i.precio_compra) ? [['Precio de compra', num(i.precio_compra), i.fecha_compra ? fmtDate(i.fecha_compra) : '']] : [])];
  const maxRef = Math.max(...refs.map(r => r[1]), 1);
  const tagF = f => f === 'movimientos' ? '<span class="inm-src mov">tus movimientos</span>' : f === 'póliza' ? '<span class="inm-src pol">póliza</span>' : f === 'libro' ? '<span class="inm-src lib">libro</span>' : f === 'a mano' ? '<span class="inm-src man">a mano</span>' : '<span class="inm-src">sin dato</span>';
  const key = 'inm-' + i.id;
  return `<details class="card inm-card asset-d" data-asset="${key}" ${((S.assetOpen || {})[key] ?? true) ? 'open' : ''}>
    <summary class="asset-sum"><div class="inm-ico">${icono('home')}</div><div class="inm-hn"><h3>${esc(i.nombre)}</h3><div class="small muted">${[i.descripcion, i.direccion].filter(Boolean).map(esc).join(' · ')}</div></div>
      <div class="asset-mini"><div><span>Valor</span><b>${fmtEUR(x.vm, 0)}</b></div><div><span>Vuestro</span><b>${fmtEUR(x.neto, 0)}</b></div><div><span>Al mes</span><b>${fmtEUR(C.mes, 0)}</b></div></div>
      <span class="iv-pd-ch" aria-hidden="true">›</span></summary>
    <div class="asset-body">
    <div class="inm-h asset-acts">
      <div class="inm-acts"><button class="btn sm" data-action="inm-gastos" data-id="${i.id}">Gastos</button><button class="btn sm" data-action="inm-refs" data-id="${i.id}">Referencias de valor</button><button class="mini" data-action="inm-edit" data-id="${i.id}" title="Editar">✎</button><button class="mini" data-action="inm-del" data-id="${i.id}" title="Eliminar">🗑</button></div></div>

    <div class="inm-top">
      <div class="inm-t"><span>Valor estimado</span><b>${fmtEUR(x.vm, 0)}</b><small>${ultAnio !== null ? `<b class="${ultAnio >= 0 ? 'pos' : 'neg'}">${ultAnio >= 0 ? '+' : ''}${fmtPct(ultAnio, 1)}</b> en el último año · ` : ''}${x.coste ? `<b class="${x.plusvalia >= 0 ? 'pos' : 'neg'}">${signed(x.plusvalia, 0)}</b> desde la compra` : ''}</small></div>
      <div class="inm-t"><span>Vuestro de verdad</span><b>${fmtEUR(x.neto, 0)}</b>
        <div class="inm-eq"><i style="width:${(pctVuestro * 100).toFixed(1)}%"></i></div><small><b>${fmtPct(pctVuestro, 0)}</b> vuestro · ${x.deuda ? `${fmtEUR(x.deuda, 0)} de hipoteca` : 'sin hipoteca'}</small></div>
      <div class="inm-t"><span>Os cuesta vivir en ella</span><b>${fmtEUR(C.mes, 0)}<small>/mes</small></b><small>intereses y gastos, sin contar el capital${C.capAnual ? ` (aparte amortizáis ${fmtEUR(C.capAnual / 12, 0)}/mes, que es ahorro)` : ''}</small></div>
    </div>

    <div class="inm-sec"><span>Evolución</span><small>valor, hipoteca y lo que ya es vuestro</small></div>
    ${pts.length >= 2 ? `<div class="chart-box inm-chart"><canvas id="ch-inm-${k}"></canvas></div>` : '<div class="empty">Pon la fecha y el precio de compra (✎) para ver la evolución.</div>'}

    <div class="inm-grid">
      <div class="inm-box"><div class="inm-sec"><span>Coste real al mes</span><b>${fmtEUR(C.mes, 0)}</b></div>
        <div class="inm-lines">
          ${C.ds.length ? `<div><span>Intereses de la hipoteca<small>próximos 12 meses · ${fmtEUR(C.intAnual, 0)}/año</small></span><b>${fmtEUR(C.intAnual / 12, 0)}</b><span class="inm-src mov">préstamo</span></div>` : ''}
          ${C.gastos.map(o => `<div><span>${o.g[1]}<small>${esc(o.det)}${o.v ? ` · ${fmtEUR(o.v, 0)}/año` : ''}</small></span><b>${o.v ? fmtEUR(o.v / 12, 0) : '—'}</b>${tagF(o.fuente)}</div>`).join('')}
          <div class="inm-tot"><span>Total al año</span><b>${fmtEUR(C.totalAnual, 0)}</b><span></span></div>
        </div></div>
      <div class="inm-box"><div class="inm-sec"><span>Referencias de valor</span><button class="mini" data-action="inm-refs" data-id="${i.id}" title="Añadir tasación o valor catastral">✎</button></div>
        <div class="inm-refs">${refs.map(r => `<div class="${r[3] ? 'act' : ''}"><div class="inm-rl"><span>${r[0]}${r[2] ? `<small>${esc(r[2])}</small>` : ''}</span><b>${fmtEUR(r[1], 0)}</b></div>
          <div class="inm-rb"><i style="width:${(r[1] / maxRef * 100).toFixed(1)}%"></i></div>${!r[3] && x.vm ? `<small class="inm-rd">${r[1] >= x.vm ? '+' : ''}${fmtPct(r[1] / x.vm - 1, 0)} frente a la estimación</small>` : ''}</div>`).join('')}
          ${refs.length < 3 ? '<div class="small muted">Añade la tasación del banco o el valor catastral (sale en el recibo del IBI) para contrastar la estimación.</div>' : ''}</div></div>
    </div>

    <details class="inm-det" data-inm="m2-${i.id}" ${abiertoInm('m2-' + i.id) ? 'open' : ''}><summary><span>📐 Cómo se calcula el valor</span><small>${x.m2 ? `${fmtNum(x.m2, 0)} m² × ${i.precio_m2_venta ? fmtEUR(i.precio_m2_venta, 0) : '—'}/m²` : 'faltan datos'}</small><span class="iv-pd-ch">›</span></summary>
      <div class="inm-det-b">${bloqueM2(i, x)}
        <div class="inm-kv"><div><span>Coste de adquisición</span><b>${fmtEUR(x.coste, 0)}</b></div><div><span>Plusvalía</span><b class="${x.plusvalia >= 0 ? 'pos' : 'neg'}">${signed(x.plusvalia, 0)}${x.plusPct !== null ? ` · ${fmtPct(x.plusPct, 1)}` : ''}</b></div><div><span>LTV (hipoteca / valor)</span><b>${x.ltv !== null ? fmtPct(x.ltv, 1) : '—'}</b></div></div></div></details>

    <details class="inm-det" data-inm="alq-${i.id}" ${abiertoInm('alq-' + i.id) ? 'open' : ''}><summary><span>🔑 Si la alquilaseis</span><small>${x.renta ? `${fmtEUR(x.renta, 0)}/mes · neta ${fmtPct(x.netaVM, 1)}` : 'sin renta estimada'}</small><span class="iv-pd-ch">›</span></summary>
      <div class="inm-det-b">${x.renta ? `<div class="inm-kv">
        <div><span>Renta mensual estimada</span><b>${fmtEUR(x.renta)}</b></div><div><span>Meses vacía al año</span><b>${fmtNum(num(i.meses_vacio), 1)}</b></div>
        <div><span>Rentabilidad bruta</span><b>${fmtPct(x.brutaVM, 2)}<small> s/ valor · ${fmtPct(x.brutaCoste, 2)} s/ coste</small></b></div>
        <div><span>Rentabilidad neta</span><b class="pos">${fmtPct(x.netaVM, 2)}<small> s/ valor · ${fmtPct(x.netaCoste, 2)} s/ coste</small></b></div>
        <div><span>Gastos que descuenta</span><b>${fmtEUR(x.gastos, 0)}/año</b></div>
        <div><span>Os quedaría al mes tras la cuota</span><b class="${x.cashflow >= 0 ? 'pos' : 'neg'}">${fmtEUR(x.cashflow)}</b></div></div>`
        : '<div class="small muted">Pon una renta mensual estimada (✎ Editar) para calcular la rentabilidad bruta y neta.</div>'}</div></details>
    ${bloqueLibroCasa(i)}
    ${segurosDe('inmueble_id', i.id)}
    ${i.notas ? `<div class="notes">${esc(i.notas)}</div>` : ''}
  </div></details>`;
}

/* ---------- Valoración automática por €/m² ---------- */
const CCAA = [
  ['andalucia', 'Andalucía'], ['aragon', 'Aragón'], ['asturias', 'Asturias'], ['balears', 'Illes Balears'], ['canarias', 'Canarias'], ['cantabria', 'Cantabria'],
  ['leon', 'Castilla y León'], ['mancha', 'Castilla-La Mancha'], ['cataluna', 'Cataluña'], ['valenciana', 'Comunitat Valenciana'], ['extremadura', 'Extremadura'],
  ['galicia', 'Galicia'], ['madrid', 'Comunidad de Madrid'], ['murcia', 'Región de Murcia'], ['navarra', 'Navarra'], ['vasco', 'País Vasco'], ['rioja', 'La Rioja'],
  ['ceuta', 'Ceuta'], ['melilla', 'Melilla']
];
/** Provincias: [clave, nombre, comunidad]. La clave es la que usa la tarea de GitHub (scripts/vivienda.mjs). */
const PROVINCIAS = [
  ['alava', 'Álava', 'vasco'], ['albacete', 'Albacete', 'mancha'], ['alicante', 'Alicante', 'valenciana'], ['almeria', 'Almería', 'andalucia'], ['asturias', 'Asturias', 'asturias'],
  ['avila', 'Ávila', 'leon'], ['badajoz', 'Badajoz', 'extremadura'], ['balears', 'Illes Balears', 'balears'], ['barcelona', 'Barcelona', 'cataluna'], ['bizkaia', 'Bizkaia', 'vasco'],
  ['burgos', 'Burgos', 'leon'], ['caceres', 'Cáceres', 'extremadura'], ['cadiz', 'Cádiz', 'andalucia'], ['cantabria', 'Cantabria', 'cantabria'], ['castellon', 'Castellón', 'valenciana'],
  ['ceuta', 'Ceuta', 'ceuta'], ['ciudad real', 'Ciudad Real', 'mancha'], ['cordoba', 'Córdoba', 'andalucia'], ['coruna', 'A Coruña', 'galicia'], ['cuenca', 'Cuenca', 'mancha'],
  ['gipuzkoa', 'Gipuzkoa', 'vasco'], ['girona', 'Girona', 'cataluna'], ['granada', 'Granada', 'andalucia'], ['guadalajara', 'Guadalajara', 'mancha'], ['huelva', 'Huelva', 'andalucia'],
  ['huesca', 'Huesca', 'aragon'], ['jaen', 'Jaén', 'andalucia'], ['leon_p', 'León', 'leon'], ['lleida', 'Lleida', 'cataluna'], ['lugo', 'Lugo', 'galicia'], ['madrid', 'Madrid', 'madrid'],
  ['malaga', 'Málaga', 'andalucia'], ['melilla', 'Melilla', 'melilla'], ['murcia', 'Murcia', 'murcia'], ['navarra', 'Navarra', 'navarra'], ['ourense', 'Ourense', 'galicia'],
  ['palencia', 'Palencia', 'leon'], ['palmas', 'Las Palmas', 'canarias'], ['pontevedra', 'Pontevedra', 'galicia'], ['rioja', 'La Rioja', 'rioja'], ['salamanca', 'Salamanca', 'leon'],
  ['tenerife', 'Santa Cruz de Tenerife', 'canarias'], ['segovia', 'Segovia', 'leon'], ['sevilla', 'Sevilla', 'andalucia'], ['soria', 'Soria', 'leon'], ['tarragona', 'Tarragona', 'cataluna'],
  ['teruel', 'Teruel', 'aragon'], ['toledo', 'Toledo', 'mancha'], ['valencia', 'Valencia', 'valenciana'], ['valladolid', 'Valladolid', 'leon'], ['zamora', 'Zamora', 'leon'], ['zaragoza', 'Zaragoza', 'aragon']
];
/** Zona del inmueble (columna ccaa): una provincia ('granada') o, en fichas antiguas, una comunidad ('andalucia'). */
function zonaDe(i) {
  const k = i && i.ccaa; if (!k) return null;
  const p = PROVINCIAS.find(x => x[0] === k), c = CCAA.find(x => x[0] === (p ? p[2] : k));
  return { prov: p ? p[0] : null, provNombre: p ? p[1] : null, ccaa: c ? c[0] : null, ccaaNombre: c ? c[1] : null };
}
/* ---------- Índice de Precios de Vivienda (INE) ---------- */
/** Datos que guarda la tarea automática: { actualizado, ultimo:'2026T2', series: { madrid: { '2025T4': 2.1, … }, nacional: {…} } } (variación trimestral %). */
function ipvInfo() { const r = (S.ajustesRows || []).find(x => x.clave === 'indice_vivienda'); return r && r.valor && r.valor.series ? r.valor : null; }
const trimestreDe = iso => `${iso.slice(0, 4)}T${Math.floor((+iso.slice(5, 7) - 1) / 3) + 1}`;
const cmpTrim = (a, b) => a < b ? -1 : a > b ? 1 : 0;   // 'AAAAT1' se ordena bien como texto
/** Factor acumulado de precios desde el trimestre de la fecha base (sin incluirlo) hasta el último publicado. */
function factorIPV(i, fechaBase) {
  const I = ipvInfo(), z = zonaDe(i); if (!I || !z || !fechaBase) return null;
  // Lo más cercano que haya: provincia (Ministerio de Vivienda) → comunidad (INE) → España
  const opciones = [[z.prov && I.series['p:' + z.prov], z.provNombre, 'Ministerio de Vivienda'], [I.series[z.ccaa], z.ccaaNombre, 'INE'], [I.series.nacional, 'España', 'INE']];
  const [serie, ambito, fuente] = opciones.find(o => o[0] && Object.keys(o[0]).length) || []; if (!serie) return null;
  const tb = trimestreDe(fechaBase), qs = Object.keys(serie).filter(q => cmpTrim(q, tb) > 0).sort(cmpTrim);
  return { factor: qs.reduce((f, q) => f * (1 + num(serie[q]) / 100), 1), desde: tb, hasta: qs.length ? qs[qs.length - 1] : tb, n: qs.length, ambito, fuente };
}
/** €/m² de venta de la zona actualizado con el INE a partir del último valor que metiste tú. */
function m2Actualizado(i) {
  if (!num(i.precio_m2_base) || !i.fecha_m2_base) return null;
  const f = factorIPV(i, i.fecha_m2_base); if (!f) return null;
  return { ...f, m2: round2(num(i.precio_m2_base) * f.factor) };
}
/** Tras cada carga: si el INE ha publicado un trimestre nuevo, actualiza €/m², valor y el histórico (una vez por trimestre). */
async function actualizarInmueblesIPV() {
  if (!S.v11 || S.offline || !ipvInfo()) return;
  let cambios = 0;
  for (const i of S.inmuebles) {
    if (i.valor_automatico === false) continue;
    const u = m2Actualizado(i); if (!u || u.n === 0 || i.trimestre_ipv === u.hasta) continue;
    const v = { ...stripInm(i), precio_m2_venta: u.m2, fecha_precio_m2: todayISO(), trimestre_ipv: u.hasta };
    await guardarInmueble(i.id, v, { auto: true }); cambios++;
  }
  if (cambios) toast(`🏠 Precio de venta actualizado con el INE (${ipvInfo().ultimo})`, 'ok', 4000);
}
AfterLoad.push(actualizarInmueblesIPV);

function bloqueM2(i, x) {
  if (!S.v4) return '';
  const idx = S.inmuebles.indexOf(i), hist = S.precios_m2.filter(p => p.inmueble_id === i.id);
  if (!x.m2) return `<div class="banner blue">Añade los m² construidos, tu comunidad autónoma y el precio medio €/m² de tu zona (✎). A partir de ahí el precio de venta se actualiza solo cada trimestre.</div>`;
  const car = ajusteCaracteristicas(i), u = S.v11 ? m2Actualizado(i) : null, I = ipvInfo();
  const auto = i.valor_automatico !== false;
  const revisar = i.fecha_m2_base && diasEntre(i.fecha_m2_base, todayISO()) > 365;
  const estado = !S.v11 ? '' : !i.ccaa ? '<div class="banner amber" style="margin-bottom:10px">Indica la provincia (✎) para que el precio se actualice solo cada trimestre.</div>'
    : !I ? '<div class="banner blue" style="margin-bottom:10px">Esperando los datos oficiales: la tarea automática los descarga en su próxima ejecución.</div>'
    : revisar ? `<div class="banner blue" style="margin-bottom:10px">Ha pasado un año desde tu €/m² de referencia: compruébalo en el <a href="${NOTARIADO}" target="_blank" rel="noopener">portal del notariado ↗</a> buscando tu código postal. <button class="btn sm" data-action="inm-m2" data-id="${i.id}">Corregir</button></div>` : '';
  return `<div class="sub-title">Valor de venta estimado ${auto ? '<span class="badge green">se actualiza solo</span>' : '<span class="badge">manual</span>'}</div>
    ${estado}
    <div class="inm-calc">
      <div class="ic-big"><span>Precio de venta estimado</span><b>${x.ventaCalc !== null ? fmtEUR(x.ventaCalc, 0) : '—'}</b>
        <small>${fmtNum(x.m2, 0)} m² × ${i.precio_m2_venta ? fmtEUR(i.precio_m2_venta, 0) : '—'}/m²${(num(i.ajuste_pct) + car.pct) ? ` × ${fmtPct((num(i.ajuste_pct) + car.pct) / 100 + 1, 0)}` : ''}${num(i.valor_anejos) ? ` + anejos ${fmtEUR(i.valor_anejos, 0)}` : ''}</small></div>
      <div class="ic-steps">
        <div><span>€/m² de referencia que metiste</span><b>${i.precio_m2_base ? `${fmtEUR(i.precio_m2_base, 0)} <small>(${fmtDate(i.fecha_m2_base)})</small>` : i.precio_m2_venta ? fmtEUR(i.precio_m2_venta, 0) : '—'}</b></div>
        ${u && u.n ? `<div><span>Evolución ${esc(u.ambito)} <small class="muted">(${u.fuente})</small> ${u.desde} → ${u.hasta}</span><b class="${u.factor >= 1 ? 'pos' : 'neg'}">${u.factor >= 1 ? '+' : ''}${fmtNum((u.factor - 1) * 100, 1)} %</b></div>` : ''}
        <div><span>€/m² de la zona hoy</span><b>${i.precio_m2_venta ? fmtEUR(i.precio_m2_venta, 0) : '—'}</b></div>
        ${car.partes.map(p => `<div class="ic-aj"><span>${esc(p[0])}</span><b>${p[1] > 0 ? '+' : ''}${p[1]} %</b></div>`).join('')}
        ${num(i.ajuste_pct) ? `<div class="ic-aj"><span>Ajuste adicional</span><b>${num(i.ajuste_pct) > 0 ? '+' : ''}${fmtNum(num(i.ajuste_pct), 1)} %</b></div>` : ''}
      </div>
    </div>
    <div class="metrics" style="margin-top:10px">
      ${metric('€/m² alquiler zona', i.precio_m2_alquiler ? fmtEUR(i.precio_m2_alquiler) + '/mes' : '—')}
      ${metric('Alquiler estimado', x.rentaCalc !== null ? fmtEUR(x.rentaCalc, 0) + '/mes' : '—', 'pos')}
      ${metric('Tu coste por m²', x.costeM2 ? fmtEUR(x.costeM2, 0) : '—')}
      ${metric(`Actualizado${i.trimestre_ipv ? ` · ${i.trimestre_ipv}` : ''}`, i.fecha_precio_m2 ? fmtDate(i.fecha_precio_m2) : '—')}
    </div>
    <div class="btn-row" style="margin-top:8px"><button class="btn sm" data-action="inm-m2" data-id="${i.id}">Corregir €/m² de la zona</button>${S.v11 ? `<button class="btn sm" data-action="inm-car" data-id="${i.id}">Características del piso</button>` : ''}</div>
    ${hist.length >= 2 ? `<div class="chart-box sm" style="margin-top:10px"><canvas id="ch-m2-${idx}"></canvas></div>` : ''}`;
}
function chartM2(id, i) {
  const h = S.precios_m2.filter(p => p.inmueble_id === i.id).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
  if (h.length < 2) return;
  mkChart(id, { type: 'line', data: { labels: h.map(p => fmtDate(p.fecha)), datasets: [
    { label: '€/m² venta', data: h.map(p => num(p.m2_venta)), borderColor: '#1e3a8a', backgroundColor: '#1e3a8a', tension: .25, yAxisID: 'y' },
    { label: '€/m² alquiler (mes)', data: h.map(p => num(p.m2_alquiler)), borderColor: '#16a34a', backgroundColor: '#16a34a', tension: .25, yAxisID: 'y1' }
  ] }, options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    plugins: { tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmtEUR(ctx.parsed.y)}` } } },
    scales: { y: { ...euroAxis, title: { display: true, text: 'Venta €/m²' } }, y1: { position: 'right', grid: { display: false }, ticks: { callback: v => fmtNum(v, 1) + ' €' }, title: { display: true, text: 'Alquiler €/m²' } }, x: { grid: { display: false } } } } });
}
/** Guarda un inmueble aplicando la valoración automática y registrando el histórico de €/m² si ha cambiado. */
async function guardarInmueble(id, v, { auto = false } = {}) {
  const prev = id ? S.inmuebles.find(x => x.id === id) : null;
  // El formulario muestra el €/m² de referencia: si no lo has cambiado, se mantiene el actualizado
  if (S.v11 && !auto && prev && prev.precio_m2_base && num(v.precio_m2_venta) === num(prev.precio_m2_base)) {
    v.precio_m2_venta = prev.precio_m2_venta; v.fecha_precio_m2 = prev.fecha_precio_m2;
  } else if (S.v11 && !auto && num(v.precio_m2_venta) && (!prev || num(prev.precio_m2_venta) !== num(v.precio_m2_venta) || !prev.precio_m2_base)) {
    // Un €/m² metido a mano es la nueva referencia: desde aquí lo actualiza el INE
    v.precio_m2_base = v.precio_m2_venta; v.fecha_m2_base = v.fecha_precio_m2 || todayISO(); v.trimestre_ipv = trimestreDe(v.fecha_m2_base);
  }
  if (S.v4 && v.valor_automatico !== false) {
    const c = calcM2(v);
    if (c.ventaCalc !== null) { v.valor_mercado = c.ventaCalc; v.fecha_valoracion = v.fecha_precio_m2 || todayISO(); }
    if (c.rentaCalc !== null) v.renta_mensual = c.rentaCalc;
  }
  let saved;
  if (id) saved = (await DB.update('inmuebles', id, v))[0]; else saved = (await DB.insert('inmuebles', [v]))[0];
  const cambio = !prev || num(prev.precio_m2_venta) !== num(v.precio_m2_venta) || num(prev.precio_m2_alquiler) !== num(v.precio_m2_alquiler);
  if (S.v4 && saved && cambio && (num(v.precio_m2_venta) || num(v.precio_m2_alquiler))) {
    const c = calcM2(v);
    await DB.insert('precios_m2', [{ inmueble_id: saved.id, fecha: v.fecha_precio_m2 || todayISO(), m2_venta: v.precio_m2_venta, m2_alquiler: v.precio_m2_alquiler, valor_venta: c.ventaCalc, renta_mensual: c.rentaCalc }]);
    await reloadTable('precios_m2');
  }
  await reloadTable('inmuebles');
}
const NOTARIADO = 'https://penotariado.com';
const FIELDS_INM_M2 = [
  { name: 'ccaa', label: 'Provincia', type: 'select', cls: 'v11', options: [{ v: '', l: '— Elige —' }, ...PROVINCIAS.map(([v, l]) => ({ v, l })), ...CCAA.map(([v, l]) => ({ v, l: `${l} (toda la comunidad)` }))], hint: 'El precio se actualiza solo cada trimestre con la evolución oficial de tu provincia' },
  { name: 'metros_construidos', label: 'm² construidos', type: 'number', cls: 'v4', hint: 'Los del Catastro' },
  { name: 'precio_m2_venta', label: 'Precio medio venta de tu código postal (€/m²)', type: 'number', cls: 'v4', hint: `Del <a href="${NOTARIADO}" target="_blank" rel="noopener">portal del notariado ↗</a> (precios reales de compraventa). Una vez al año basta` },
  { name: 'fecha_precio_m2', label: 'Fecha de ese precio', type: 'date', cls: 'v4' },
  { name: 'precio_m2_alquiler', label: 'Alquiler medio de la zona (€/m²/mes)', type: 'number', cls: 'v4' },
  { name: 'valor_anejos', label: 'Parking + trastero (€)', type: 'number', cls: 'v4', hint: 'Si no están en los m²' },
  { name: 'ajuste_pct', label: 'Ajuste adicional (%)', type: 'number', cls: 'v4', hint: 'Además de las características del piso' },
  { name: 'valor_automatico', label: 'Calcular solo el valor de mercado', type: 'checkbox', def: true, full: true, cls: 'v4' }
];
const FIELDS_INM = [
  { name: 'nombre', label: 'Nombre', required: true }, { name: 'descripcion', label: 'Descripción', ph: 'Piso + plaza de parking + trastero' },
  { name: 'direccion', label: 'Dirección', full: true },
  { name: 'fecha_compra', label: 'Fecha de compra', type: 'date' }, { name: 'precio_compra', label: 'Precio de compra (€)', type: 'number' },
  { name: 'gastos_adquisicion', label: 'Gastos de adquisición (€)', type: 'number', hint: 'Impuestos, notaría, registro, gestoría, reformas' },
  { name: 'valor_mercado', label: 'Valor actual de mercado (€)', type: 'number' }, { name: 'fecha_valoracion', label: 'Fecha de la valoración', type: 'date' },
  { name: 'renta_mensual', label: 'Renta mensual estimada (€)', type: 'number', hint: 'Para calcular la rentabilidad potencial' },
  { name: 'meses_vacio', label: 'Meses vacío / año', type: 'number', ph: '0', hint: 'Prudente: 0,5 – 1' },
  { name: 'gastos_ibi', label: 'IBI anual (€)', type: 'number' }, { name: 'gastos_comunidad', label: 'Comunidad anual (€)', type: 'number' },
  { name: 'gastos_seguro', label: 'Seguro anual (€)', type: 'number' }, { name: 'gastos_mantenimiento', label: 'Mantenimiento anual (€)', type: 'number' },
  { name: 'notas', label: 'Notas', type: 'textarea', full: true }
];
Views.inmuebles = renderInmuebles;

/** Campos del formulario: los de m² solo si la migración v4 está aplicada. */
const camposInm = () => camposV4([...FIELDS_INM.slice(0, 3), ...FIELDS_INM_M2, ...FIELDS_INM.slice(3)]);
/** Copia editable de un inmueble (sin id ni metadatos). */
const stripInm = i => { const o = { ...i }; delete o.id; delete o.created_at; return o; };

Object.assign(Actions, {
  'casa-new': el => openForm({ title: 'Libro de la casa · anotar', fields: FIELDS_CASA, values: { fecha: todayISO(), tipo: 'caldera' }, onSubmit: v => guardarCasa(el.dataset.id, null, v) }),
  'casa-edit': el => {
    const id = el.dataset.id, k = +el.dataset.k, x = ((anCfg('inm_libro', {}) || {})[id] || [])[k]; if (!x) return;
    const m = openForm({ title: 'Libro de la casa · editar', fields: FIELDS_CASA, values: x, onSubmit: v => guardarCasa(id, k, v) });
    const pie = m && m.el ? m.el.querySelector('.actions, .form-actions') : null;
    if (pie) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost danger'; b.textContent = 'Eliminar';
      b.onclick = async () => { if (!(await confirmDlg('¿Eliminar esta anotación?', 'Eliminar'))) return; const l = [...((anCfg('inm_libro', {}) || {})[id] || [])]; l.splice(k, 1); await guardarLibroCasa(id, l); m.close(); render(); };
      pie.prepend(b); }
  },
  'casa-ver': el => { (S.casaVer = S.casaVer || {})[el.dataset.id] = !(S.casaVer || {})[el.dataset.id]; render(); },
  'inm-gastos': el => {
    const i = S.inmuebles.find(x => x.id === el.dataset.id), cfg = inmCfg('inm_gastos', i.id);
    const fields = INM_GASTOS.flatMap(g => [{ name: 'c_' + g[0], label: `${g[1]}: categoría`, type: 'rawselect', html: v => `<option value="">Detectar por el nombre${(c => c ? ` (${esc(c.nombre)})` : '')(S.categorias.find(c => c.tipo === 'gasto' && g[3].test(normText(c.nombre))))}</option><option value="-" ${v === '-' ? 'selected' : ''}>— Ninguna (a mano) —</option>` + catOptsTipo('gasto', v) },
      { name: g[2], label: `${g[1]}: importe anual a mano (€)`, type: 'number', hint: 'Solo se usa si no hay pagos en esa categoría' }]);
    openForm({ title: `Gastos · ${i.nombre}`, fields,
      intro: '<p class="small muted">La app suma lo que de verdad has pagado en los últimos 12 meses en cada categoría (y sus subcategorías). El seguro sale de la póliza vinculada en Seguros, si la hay. El importe a mano solo se usa cuando no hay pagos.</p>',
      values: { ...Object.fromEntries(INM_GASTOS.map(g => ['c_' + g[0], cfg[g[0]] || ''])), ...Object.fromEntries(INM_GASTOS.map(g => [g[2], i[g[2]]])) },
      onSubmit: async v => { await guardarInmCfg('inm_gastos', i.id, Object.fromEntries(INM_GASTOS.map(g => [g[0], v['c_' + g[0]] || '']))); await DB.update('inmuebles', i.id, Object.fromEntries(INM_GASTOS.map(g => [g[2], v[g[2]] || 0]))); await reloadTable('inmuebles'); } });
  },
  'inm-refs': el => {
    const i = S.inmuebles.find(x => x.id === el.dataset.id), R = inmCfg('inm_refs', i.id);
    openForm({ title: `Referencias de valor · ${i.nombre}`, intro: '<p class="small muted">Para contrastar la estimación por €/m². El valor catastral viene en el recibo del IBI; la tasación, en la del banco (hipoteca o subrogación).</p>',
      fields: [{ name: 'tasacion', label: 'Valor de tasación (€)', type: 'number' }, { name: 'fecha_tasacion', label: 'Fecha de la tasación', type: 'date' }, { name: 'catastral', label: 'Valor catastral (€)', type: 'number' }, { name: 'anio_catastral', label: 'Año del recibo', type: 'int' }],
      values: R, onSubmit: v => guardarInmCfg('inm_refs', i.id, v) });
  },
  'inm-new': () => openForm({ title: 'Nuevo inmueble', fields: camposInm(), values: { valor_automatico: true }, onSubmit: v => guardarInmueble(null, v) }),
  'inm-edit': el => { const i = S.inmuebles.find(x => x.id === el.dataset.id); openForm({ title: 'Editar inmueble', fields: camposInm(), values: { ...i, ...(i.precio_m2_base ? { precio_m2_venta: i.precio_m2_base, fecha_precio_m2: i.fecha_m2_base } : {}) }, onSubmit: v => guardarInmueble(i.id, v) }); },
  'inm-car': el => {
    const i = S.inmuebles.find(x => x.id === el.dataset.id), c = i.caracteristicas || {};
    const yn = [{ v: '', l: '—' }, { v: 'si', l: 'Sí' }, { v: 'no', l: 'No' }], b = x => x === true ? 'si' : x === false ? 'no' : '';
    openForm({ title: `Características · ${i.nombre}`, intro: '<p class="small muted">Ajustan el precio medio de la zona a tu piso (valores orientativos de tasación).</p>',
      fields: [
        { name: 'estado', label: 'Estado', type: 'select', options: [{ v: '', l: '—' }, ...Object.entries(CAR_ESTADO).map(([v, x]) => ({ v, l: `${x[0]} (${x[1] > 0 ? '+' : ''}${x[1]} %)` }))] },
        { name: 'planta', label: 'Planta', type: 'select', options: [{ v: '', l: '—' }, ...Object.entries(CAR_PLANTA).map(([v, x]) => ({ v, l: x[0] }))] },
        { name: 'ascensor', label: 'Ascensor', type: 'select', options: yn }, { name: 'exterior', label: 'Exterior', type: 'select', options: yn },
        { name: 'terraza', label: 'Terraza', type: 'select', options: yn }, { name: 'garaje', label: 'Garaje incluido en el precio', type: 'select', options: yn },
        { name: 'anio', label: 'Año de construcción', type: 'int' }],
      values: { ...c, ascensor: b(c.ascensor), exterior: b(c.exterior), terraza: b(c.terraza), garaje: b(c.garaje) },
      onSubmit: v => { const bb = x => x === 'si' ? true : x === 'no' ? false : null;
        const car = { estado: v.estado || null, planta: v.planta || null, ascensor: bb(v.ascensor), exterior: bb(v.exterior), terraza: bb(v.terraza), garaje: bb(v.garaje), anio: v.anio || null };
        return guardarInmueble(i.id, { ...stripInm(i), caracteristicas: car }, { auto: true }); } });
  },
  'inm-m2': el => {
    const i = S.inmuebles.find(x => x.id === el.dataset.id);
    openForm({ title: `€/m² de la zona · ${i.nombre}`, intro: `<p class="small muted">Busca tu código postal en el <a href="${NOTARIADO}" target="_blank" rel="noopener">portal del notariado ↗</a> (pisos, segunda mano) y copia el €/m². Será la nueva referencia; desde ahí se actualiza solo cada trimestre.</p>`,
      fields: [{ name: 'precio_m2_venta', label: 'Venta (€/m²)', type: 'number' }, { name: 'precio_m2_alquiler', label: 'Alquiler (€/m²/mes)', type: 'number' }, { name: 'fecha_precio_m2', label: 'Fecha', type: 'date' }],
      values: { precio_m2_venta: i.precio_m2_venta, precio_m2_alquiler: i.precio_m2_alquiler, fecha_precio_m2: todayISO() },
      onSubmit: v => guardarInmueble(i.id, { ...stripInm(i), ...v, fecha_precio_m2: v.fecha_precio_m2 || todayISO() }) });
  },
  'inm-del': async el => { const i = S.inmuebles.find(x => x.id === el.dataset.id); if (!(await confirmDlg(`¿Eliminar <b>${esc(i.nombre)}</b>?`, 'Eliminar'))) return; await withSaving(null, async () => { await DB.remove('inmuebles', i.id); await Promise.all([reloadTable('inmuebles'), reloadTable('deudas')]); }, 'Eliminado'); render(); }
});
