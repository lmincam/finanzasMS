'use strict';
/* =====================================================================
   PESTAÑA · VEHÍCULOS
   ---------------------------------------------------------------------
   Ficha de cada vehículo (valor, depreciación, gastos fijos) y su
   libro de mantenimiento: lo que se le ha hecho en el taller, cuánto
   costó y cuándo toca lo siguiente (por fecha o por kilómetros).
   Coste por km: combustible y otros gastos con la etiqueta del vehículo,
   seguro e impuesto anuales prorrateados, ITV y taller del libro (o de los
   movimientos etiquetados), entre los km recorridos (bloque 18 del SQL).
   Tabla: mantenimientos (bloque 14 del SQL).
   Depende de: datos.js, ui.js, seguros.js
   ===================================================================== */

/** Qué se le puede hacer a un vehículo: [nombre, icono, cada cuánto suele tocar { meses, km }]. Un registro puede llevar varios (tipo = 'revision,neumaticos'). */
const MANT = {
  revision: ['Revisión y aceite', 'wrench', { meses: 12, km: 15000 }], itv: ['ITV', 'clipboard', null], neumaticos: ['Neumáticos', 'tire', { km: 40000 }],
  frenos: ['Frenos', 'disc', { km: 40000 }], bateria: ['Batería', 'battery', { meses: 48 }], distribucion: ['Distribución y correas', 'gear', { meses: 60, km: 100000 }],
  aire: ['Aire acondicionado', 'snow', { meses: 24 }], averia: ['Avería o reparación', 'alert', null], carroceria: ['Carrocería y chapa', 'car', null],
  limpieza: ['Limpieza', 'sparkle', null], otro: ['Otro', 'dots', null]
};
const TIPOS_MANT = Object.fromEntries(Object.entries(MANT).map(([k, [l]]) => [k, l]));   // compatibilidad
const tiposMant = m => { const t = String((m && m.tipo) || 'otro').split(',').map(x => x.trim()).filter(x => MANT[x]); return t.length ? t : ['otro']; };
const etiquetaMant = x => (Array.isArray(x) ? x : tiposMant(x)).map(t => MANT[t][0]).join(' + ');
Object.assign(ICONOS, {
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  tire: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>',
  disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 5.5a6.5 6.5 0 0 1 6.5 6.5"/>',
  battery: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M7 7V5M17 7V5M7 13.5h3M14 13.5h3M15.5 12v3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>'
});
const FIELDS_VEH = [
  { name: 'tipo', label: 'Tipo', type: 'select', options: [{ v: 'coche', l: '🚗 Coche' }, { v: 'moto', l: '🏍️ Moto' }, { v: 'autocaravana', l: '🚐 Autocaravana' }, { v: 'otro', l: 'Otro' }] },
  { name: 'nombre', label: 'Nombre', required: true }, { name: 'marca_modelo', label: 'Marca y modelo' }, { name: 'matricula', label: 'Matrícula' },
  { name: 'anio', label: 'Año', type: 'int' }, { name: 'fecha_compra', label: 'Fecha de compra', type: 'date' }, { name: 'km', label: 'Kilómetros actuales', type: 'int' },
  { name: 'km_inicial', label: 'Km al empezar a llevar la cuenta', type: 'int', cls: 'v14', hint: 'Con la fecha de abajo: desde ahí se calcula el coste por km' },
  { name: 'fecha_km_inicial', label: 'Fecha de esos km', type: 'date', cls: 'v14' },
  { name: 'etiqueta', label: 'Etiqueta de sus gastos', cls: 'v14', ph: 'coche', hint: 'Los movimientos con esta etiqueta (repostajes, parking, lavados…) cuentan para este vehículo. Vacío = su nombre.' },
  { name: 'valor_compra', label: 'Valor de compra (€)', type: 'number' }, { name: 'valor_actual', label: 'Valor actual de mercado (€)', type: 'number' },
  { name: 'fecha_valoracion', label: 'Fecha de la valoración', type: 'date' },
  { name: 'gasto_seguro', label: 'Seguro anual (€)', type: 'number' }, { name: 'gasto_impuesto', label: 'Impuesto circulación (€)', type: 'number' },
  { name: 'gasto_mantenimiento', label: 'Mantenimiento anual estimado (€)', type: 'number' },
  { name: 'notas', label: 'Notas', type: 'textarea', full: true, ph: 'Cualquier otra cosa que quieras recordar' }
];
const FIELDS_MANT = [
  { name: 'fecha', label: 'Fecha', type: 'date', required: true }, { name: 'km', label: 'Kilómetros', type: 'int' },
  { name: 'coste', label: 'Coste total (€)', type: 'number' }, { name: 'taller', label: 'Taller', ph: 'Nombre del taller' },
  { name: 'descripcion', label: 'Qué se hizo exactamente', full: true, ph: 'Aceite 5W30, filtros de aire y habitáculo, 2 ruedas delanteras…' },
  { name: 'proxima_fecha', label: 'Próxima vez (fecha)', type: 'date' },
  { name: 'proximo_km', label: 'Próxima vez (km)', type: 'int' },
  { name: 'notas', label: 'Notas', type: 'textarea', full: true, ph: 'Garantía, presupuesto, lo que dijo el mecánico…' }
];

const camposVeh = () => FIELDS_VEH.filter(f => !((f.cls || '').includes('v14') && !S.v14));
const etiquetaVeh = v => limpiarEtq(v.etiqueta || v.nombre);
/** Tipo de gasto de un vehículo según la categoría y el concepto del movimiento. */
const TIPOS_COSTE = [['combustible', 'Combustible', '#ea580c'], ['seguro', 'Seguro', '#2563eb'], ['itv', 'ITV', '#7c3aed'], ['taller', 'Taller', '#dc2626'], ['impuesto', 'Impuesto', '#64748b'], ['otros', 'Otros', '#0891b2']];
function tipoCosteMov(m) {
  const t = normText(`${catName(m.categoria_id) || ''} ${m.concepto || ''}`);
  if (/combust|gasolin|gasoil|gasoleo|diesel|carbur|repost|recarga|electrolinera|repsol|cepsa|galp|\bbp\b|shell|plenoil|ballenoil|petronor|petroprix|avia\b/.test(t)) return 'combustible';
  if (/\bitv\b|inspeccion tecnica/.test(t)) return 'itv';
  if (/seguro|mapfre|mutua|linea directa|allianz|axa|generali|reale|pelayo|liberty|zurich|verti/.test(t)) return 'seguro';
  if (/impuesto|ivtm|circulacion|tributo|ayuntamiento/.test(t)) return 'impuesto';
  if (/taller|mantenim|revision|neumatic|reparac|mecanic|aceite|frenos|bateria|norauto|feu vert|midas|euromaster/.test(t)) return 'taller';
  return 'otros';
}
/** Lecturas de km con fecha: la inicial, las del libro de mantenimiento y la actual. */
function lecturasKm(v) {
  const L = [];
  if (num(v.km_inicial) && v.fecha_km_inicial) L.push({ f: v.fecha_km_inicial, km: num(v.km_inicial) });
  for (const m of mantDe(v.id)) if (num(m.km) && m.fecha) L.push({ f: m.fecha, km: num(m.km) });
  if (num(v.km)) L.push({ f: v.fecha_km || todayISO(), km: num(v.km) });
  return L.sort((a, b) => (a.f < b.f ? -1 : a.f > b.f ? 1 : a.km - b.km));
}
/** Coste por km entre la primera y la última lectura de km. null si faltan datos (con el motivo en .falta). */
function costeVehiculo(v) {
  const L = lecturasKm(v), ini = L[0], fin = L[L.length - 1];
  if (!ini || !fin || fin.km - ini.km < 100 || diasEntre(ini.f, fin.f) < 28)
    return { falta: !S.v14 ? 'sql' : !num(v.km) ? 'km' : 'inicial' };
  const dias = diasEntre(ini.f, fin.f), km = fin.km - ini.km, G = gastosVehiculo(v, addDias(ini.f, -1), fin.f), partes = G.partes, etq = etiquetaVeh(v), nMov = 0;
  const total = sum(Object.values(partes), x => x), dep = num(v.valor_compra) - num(v.valor_actual);
  const desde = v.fecha_compra || (v.anio ? `${v.anio}-07-01` : null), aniosVida = desde ? Math.max(0.5, monthsDiff(desde, todayISO()) / 12) : null;
  const depKm = aniosVida && dep > 0 ? (dep / aniosVida) * (dias / 365) / km : null;
  return { km, dias, total, porKm: total / km, porMes: total / dias * 30.44, kmAnio: km / dias * 365, partes, ini, fin, etq, nMov, depKm };
}
function bloqueCosteKm(v) {
  const C = costeVehiculo(v);
  if (C.falta === 'sql') return '';
  if (C.falta) return `<div class="vk vk-empty"><div class="sub-title" style="margin:0">Coste por km</div><div class="small muted">${C.falta === 'km'
    ? 'Pon los kilómetros actuales (botón «Km») para calcular cuánto te cuesta cada kilómetro.'
    : 'Falta un punto de partida: en ✎ pon los km que tenía cuando empezaste a llevar la cuenta (y su fecha), o apunta un mantenimiento con sus km. Actualiza los km de vez en cuando con «Km».'}
    Los repostajes cuentan si llevan la etiqueta <b>#${esc(etiquetaVeh(v))}</b>.</div></div>`;
  const ps = TIPOS_COSTE.map(([k, l, c]) => ({ k, l, c, v: C.partes[k] })).filter(p => p.v > 0.5);
  return `<div class="vk"><div class="vk-top"><div><div class="sub-title" style="margin:0">Coste por km</div>
      <div class="small muted">${fmtNum(C.km, 0)} km del ${fmtDate(C.ini.f)} al ${fmtDate(C.fin.f)} · ${fmtNum(C.kmAnio, 0)} km/año</div></div>
      <div class="vk-big"><b>${fmtNum(C.porKm, 3).replace(/0$/, '')} €</b><span>por km</span></div></div>
    <div class="vk-bar">${ps.map(p => `<span style="width:${(p.v / C.total * 100).toFixed(1)}%;background:${p.c}" title="${esc(p.l)}"></span>`).join('')}</div>
    <div class="vk-leg">${ps.map(p => `<span><i style="background:${p.c}"></i>${esc(p.l)} <b>${fmtEUR(p.v, 0)}</b> · ${fmtNum(p.v / C.km * 100, 1)} cts/km</span>`).join('')}</div>
    <div class="small muted" style="margin-top:6px">${fmtEUR(C.total, 0)} en total · ${fmtEUR(C.porMes, 0)}/mes${C.depKm ? ` · con la depreciación, ${fmtNum(C.porKm + C.depKm, 2)} €/km` : ''}${!C.partes.combustible ? ` · <span class="warn-t">sin repostajes: etiqueta los movimientos con <b>#${esc(C.etq)}</b></span>` : ''}</div></div>`;
}

const mantDe = vid => (S.mantenimientos || []).filter(m => m.vehiculo_id === vid).sort((a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : num(b.km) - num(a.km));
/** Lo que toca hacer próximamente: para cada tipo, el último registro con próxima fecha/km. */
function proximosMant(v) {
  const hoy = todayISO(), vistos = new Set(), out = [];
  for (const m of mantDe(v.id)) {
    const nuevos = tiposMant(m).filter(t => !vistos.has(t)); tiposMant(m).forEach(t => vistos.add(t));
    if (!nuevos.length || (!m.proxima_fecha && !num(m.proximo_km))) continue;
    const dias = m.proxima_fecha ? diasEntre(hoy, m.proxima_fecha) : null;
    const kmRest = num(m.proximo_km) && num(v.km) ? num(m.proximo_km) - num(v.km) : null;
    const nivel = (dias !== null && dias < 0) || (kmRest !== null && kmRest < 0) ? 'red' : (dias !== null && dias <= 45) || (kmRest !== null && kmRest <= 1500) ? 'amber' : 'ok';
    out.push({ m, tipos: nuevos, dias, kmRest, nivel });
  }
  return out.sort((a, b) => ({ red: 0, amber: 1, ok: 2 }[a.nivel] - { red: 0, amber: 1, ok: 2 }[b.nivel]));
}
/** Lo último que se hizo de cada cosa (para «Cómo está»). */
function ultimoDeCadaMant(v) {
  const out = {};
  for (const m of mantDe(v.id)) for (const t of tiposMant(m)) if (!out[t]) out[t] = m;
  return out;
}
/** Próxima ITV en España para uso particular: turismos y autocaravanas cada 2 años hasta los 10 y luego cada año; motos cada 2 años. */
function proximaItv(v, fecha) {
  const ref = v.fecha_compra || (v.anio ? `${v.anio}-07-01` : null); if (!ref) return null;
  const edad = monthsDiff(ref, fecha) / 12, meses = v.tipo === 'moto' || edad < 10 ? 24 : 12;
  return addMonths(fecha.slice(0, 7), meses) + '-' + pad(Math.min(28, +fecha.slice(8, 10)));
}

/* ---------- Gastos reales de cada vehículo ----------
   Cuenta para un vehículo: sus categorías (las elegidas en «Gastos», o las que llevan su nombre, p. ej. «Gasolina coche»
   o «Autocaravana» con sus subcategorías), los movimientos con su etiqueta, su libro de taller, la póliza de Seguros
   y el impuesto. Sin duplicar: un cargo de taller que ya está en el libro no se suma otra vez. */
const vehCfg = (k, id) => ((((S.ajustesRows || []).find(r => r.clave === k) || {}).valor) || {})[id];
async function guardarVehCfg(k, id, val) { const all = { ...((((S.ajustesRows || []).find(r => r.clave === k) || {}).valor) || {}) }; if (val === null) delete all[id]; else all[id] = val; await anGuardar(k, all); }
/** Categorías de gasto de un vehículo (con sus subcategorías). */
function catsVehiculo(v) {
  const elegidas = vehCfg('veh_cats', v.id);
  const base = Array.isArray(elegidas) ? elegidas.map(catById).filter(Boolean)
    : S.categorias.filter(c => c.tipo === 'gasto' && normText(v.nombre).length >= 3 && new RegExp(`\\b${normText(v.nombre).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(normText(c.nombre)));
  const ids = new Set(); for (const c of base) { ids.add(c.id); childrenOf(c.id).forEach(x => ids.add(x.id)); }
  return ids;
}
/** Préstamos vinculados a un vehículo (ajustes «deuda_veh»: { deudaId: vehiculoId }). */
const deudasVehiculo = v => S.deudas.filter(d => d.activa !== false && vehCfg('deuda_veh', d.id) === v.id);
/** Gastos de un vehículo entre dos fechas, por tipo, con el detalle de cada fuente. */
function gastosVehiculo(v, desde, hasta = todayISO()) {
  const dentro = f => f > desde && f <= hasta, dias = Math.max(1, diasEntre(desde, hasta));
  const partes = Object.fromEntries(TIPOS_COSTE.map(([k]) => [k, 0])), fuentes = Object.fromEntries(TIPOS_COSTE.map(([k]) => [k, new Set()]));
  const etq = etiquetaVeh(v), cats = catsVehiculo(v), libro = mantDe(v.id).filter(m => dentro(m.fecha) && num(m.coste) > 0);
  for (const m of libro) { const k = tiposMant(m).every(t => t === 'itv') ? 'itv' : 'taller'; partes[k] += num(m.coste); fuentes[k].add('libro'); }
  const segPol = S.seguros.filter(s => s.vehiculo_id === v.id && s.activo !== false), segAnual = segPol.length ? sum(segPol, s => num(s.prima_anual)) : num(v.gasto_seguro), impAnual = num(v.gasto_impuesto);
  for (const m of S.movimientos) {
    if (m.tipo !== 'gasto' || num(m.importe) >= 0 || !dentro(m.fecha) || !(cats.has(m.categoria_id) || tieneEtiqueta(m, etq))) continue;
    const t = tipoCosteMov(m), imp = -num(m.importe) - devueltoDeGasto(m);
    if ((t === 'taller' || t === 'itv') && libro.some(x => Math.abs(diasEntre(x.fecha, m.fecha)) <= 10 && Math.abs(num(x.coste) - imp) <= 1)) continue;   // ya está en el libro
    if ((t === 'seguro' && segAnual > 0) || (t === 'impuesto' && impAnual > 0)) continue;   // se reparte el anual
    partes[t] += imp; fuentes[t].add('movimientos');
  }
  if (segAnual) { partes.seguro += segAnual * dias / 365; fuentes.seguro.add(segPol.length ? 'póliza' : 'a mano'); }
  if (impAnual) { partes.impuesto += impAnual * dias / 365; fuentes.impuesto.add('a mano'); }
  return { partes, fuentes, total: sum(Object.values(partes), x => x), dias };
}
/** Lo que cuesta el vehículo al mes: últimos 12 meses (o desde que hay datos, si la app tiene menos de un año). */
function costeMesVehiculo(v) {
  const hoy = todayISO(), primero = S.movimientos.reduce((a, m) => !a || m.fecha < a ? m.fecha : a, null), hace = addDias(hoy, -365);
  const desde = primero && primero > hace ? addDias(primero, -1) : hace, G = gastosVehiculo(v, desde, hoy), meses = G.dias / 30.44;
  return { ...G, mes: G.total / meses, meses };
}

function renderVehiculos() {
  const el = $('#tab-vehiculos');
  const totVeh = sum(S.vehiculos, 'valor_actual'), totMes = sum(S.vehiculos, v => costeMesVehiculo(v).mes);
  const proxAll = S.vehiculos.flatMap(v => proximosMant(v).filter(p => p.nivel !== 'ok').map(p => ({ v, ...p })));
  const sinTabla = S.missing && S.missing.has('mantenimientos');
  el.innerHTML = `
    <div class="section-head"><div><h2>Vehículos</h2><div class="small muted">${S.vehiculos.length} vehículo${S.vehiculos.length === 1 ? '' : 's'}</div></div>
      <button class="btn sm primary" data-action="veh-new">+ Vehículo</button></div>
    ${S.vehiculos.length ? `<div class="vh-top">
      <div class="vh-k"><span class="vh-ki" style="--c:#2563eb">${icono('tag')}</span><div><span>Valor</span><b class="num">${fmtEUR(totVeh, 0)}</b></div></div>
      <div class="vh-k"><span class="vh-ki" style="--c:#d97706">${icono('receipt')}</span><div><span>Al mes</span><b class="num">${fmtEUR(totMes, 0)}</b></div></div>
      <div class="vh-k ${proxAll.some(p => p.nivel === 'red') ? 'red' : ''}"><span class="vh-ki" style="--c:${proxAll.length ? '#dc2626' : '#059669'}">${icono(proxAll.length ? 'wrench' : 'check')}</span><div><span>Pendiente</span><b>${proxAll.length || 'Nada'}</b></div></div>
    </div>
    <div class="vh-lt">Vuestros vehículos <small>precio de venta, lo que cuestan y lo próximo del taller</small></div>` : ''}
    ${sinTabla ? '<div class="banner amber">Ejecuta el SQL actualizado (<code>sql/esquema_completo.sql</code>, bloque 14) para activar el libro de mantenimiento.</div>' : ''}
    ${S.vehiculos.map(v => tarjetaVehiculo(v, sinTabla)).join('') || `<div class="card"><div class="empty">Aún no has añadido ningún vehículo.<br><br><button class="btn primary" data-action="veh-new">+ Añadir el primero</button></div></div>`}`;
  el.querySelectorAll('details[data-veh]').forEach(d => d.addEventListener('toggle', () => { (S.vehDet = S.vehDet || {})[d.dataset.veh] = d.open; }));
  el.querySelectorAll('details[data-asset]').forEach(d => d.addEventListener('toggle', () => { (S.assetOpen = S.assetOpen || {})[d.dataset.asset] = d.open; }));
}
/** Libro de mantenimiento: cómo está cada cosa, filtro por tipo y el historial. */
function libroMantenimiento(v) {
  const det = S.vehDet || {}, todo = mantDe(v.id), filtro = (S.mantFiltro || {})[v.id] || '', lista = filtro ? todo.filter(m => tiposMant(m).includes(filtro)) : todo;
  const abierto = S.vehAbierto === v.id, verN = abierto ? lista.length : 5, anio = todayISO().slice(0, 4);
  const gAnio = sum(todo.filter(m => String(m.fecha).startsWith(anio)), m => num(m.coste)), total = sum(todo, m => num(m.coste));
  const ult = ultimoDeCadaMant(v), usados = Object.keys(MANT).filter(t => ult[t]);
  const hace = m => { const d = diasEntre(m.fecha, todayISO()), t = d < 45 ? `hace ${d} días` : d < 700 ? `hace ${Math.round(d / 30.4)} meses` : `hace ${fmtNum(d / 365, 1)} años`;
    return [t, num(m.km) && num(v.km) >= num(m.km) ? `${fmtNum(num(v.km) - num(m.km), 0)} km recorridos` : ''].filter(Boolean).join(' · '); };
  const prox = Object.fromEntries(proximosMant(v).flatMap(p => p.tipos.map(t => [t, p])));
  const chipT = t => `<span class="mt-chip">${icono(MANT[t][1])}${esc(MANT[t][0])}</span>`;
  return `<details class="inm-det" data-veh="mant-${v.id}" ${det['mant-' + v.id] !== false ? 'open' : ''}><summary><span>${icono('wrench', 'i-s')} Libro de mantenimiento</span><small>${todo.length ? `${todo.length} registro${todo.length === 1 ? '' : 's'} · ${fmtEUR(gAnio, 0)} en ${anio} · ${fmtEUR(total, 0)} en total` : 'vacío'}</small><span class="iv-pd-ch">›</span></summary>
    <div class="inm-det-b">
      <div class="veh-mh"><button class="btn sm primary" data-action="mant-new" data-id="${v.id}">+ Anotar</button></div>
      ${usados.length ? `<div class="mt-estado">${usados.map(t => { const p = prox[t];
        return `<div class="mt-e ${p ? p.nivel : ''}"><span class="mt-ic">${icono(MANT[t][1])}</span><div><b>${esc(MANT[t][0])}</b><small>${hace(ult[t])}</small>${p ? `<small class="mt-p">${p.dias !== null && p.dias < 0 ? 'vencida' : 'próxima'}: ${[p.m.proxima_fecha ? fmtDate(p.m.proxima_fecha) : '', num(p.m.proximo_km) ? `${fmtNum(p.m.proximo_km, 0)} km` : ''].filter(Boolean).join(' o ')}</small>` : ''}</div></div>`; }).join('')}</div>` : ''}
      ${usados.length > 1 ? `<div class="mt-filtro">${[['', 'Todo', todo.length], ...usados.map(t => [t, MANT[t][0], todo.filter(m => tiposMant(m).includes(t)).length])].map(([k, l, n]) => `<button class="chip${filtro === k ? ' on' : ''}" data-action="mant-filtro" data-id="${v.id}" data-k="${k}">${l} <span>${n}</span></button>`).join('')}</div>` : ''}
      ${lista.length ? `<div class="mant-list mt-list">${lista.slice(0, verN).map(m => `
        <div class="mant-row mt-row" data-action="mant-edit" data-id="${m.id}" role="button" tabindex="0">
          <div class="mt-f"><b>${+m.fecha.slice(8, 10)}</b><span>${MES_CORTO[+m.fecha.slice(5, 7) - 1]} ${m.fecha.slice(2, 4)}</span></div>
          <div class="mt-c"><div class="mt-chips">${tiposMant(m).map(chipT).join('')}</div>
            <div class="small muted">${[num(m.km) ? `${fmtNum(m.km, 0)} km` : '', m.taller, m.descripcion].filter(Boolean).map(esc).join(' · ')}</div></div>
          <div class="mant-e num">${num(m.coste) ? fmtEUR(m.coste) : ''}</div></div>`).join('')}</div>
        ${lista.length > 5 ? `<div style="text-align:center;margin-top:6px"><button class="btn sm ghost" data-action="mant-toggle" data-id="${v.id}">${abierto ? 'Ver menos' : `Ver los ${lista.length}`}</button></div>` : ''}`
        : '<div class="small muted">Apunta cada visita al taller. En un mismo registro puedes marcar varias cosas (revisión y neumáticos, por ejemplo): tendrás el historial, cuánto hace de cada cosa y un aviso antes de la próxima.</div>'}
    </div></details>`;
}
/** Pone una fecha (AAAA-MM-DD) en un selector de fecha de tres partes. */
function ponerFechaSel(hidden, iso) {
  const box = hidden.closest('.dsel'); if (!box) { hidden.value = iso; return; }
  const [y, m, d] = iso.split('-').map(Number), ys = box.querySelector('.ds-y');
  if (![...ys.options].some(o => +o.value === y)) ys.insertAdjacentHTML('afterbegin', `<option value="${y}">${y}</option>`);
  ys.value = String(y); box.querySelector('.ds-m').value = String(m); box.querySelector('.ds-d').value = String(d); hidden.value = iso;
}
/** Formulario de mantenimiento: varias cosas a la vez, km y fecha de la próxima sugeridos. */
function formMantenimiento(v, m) {
  const sel = new Set(m ? tiposMant(m) : ['revision']), talleres = [...new Set((S.mantenimientos || []).map(x => x.taller).filter(Boolean))].slice(0, 30);
  const md = openForm({ title: `${m ? 'Editar' : 'Anotar'} mantenimiento · ${v.nombre}`, fields: FIELDS_MANT,
    values: m || { fecha: todayISO(), km: v.km || null },
    intro: `<div class="mt-pick-l">Qué se hizo <span>(puedes marcar varias)</span></div><div class="mt-pick">${Object.entries(MANT).map(([k, [l, ic]]) => `<button type="button" class="mt-op${sel.has(k) ? ' on' : ''}" data-t="${k}">${icono(ic)}<span>${l}</span></button>`).join('')}</div>`,
    onSubmit: x => { if (!sel.size) { toast('Marca al menos una cosa', 'warn'); throw new Error('Falta el tipo'); }
      return guardarMant(m ? m.id : null, { ...x, tipo: Object.keys(MANT).filter(k => sel.has(k)).join(','), vehiculo_id: v.id }); },
    onMount: (form, mm) => {
      const taller = form.elements.taller; if (taller && talleres.length) { taller.setAttribute('list', 'mt-talleres'); form.insertAdjacentHTML('beforeend', `<datalist id="mt-talleres">${talleres.map(t => `<option value="${esc(t)}">`).join('')}</datalist>`); }
      // Sugerencias para la próxima vez, según lo marcado
      const pf = form.elements.proxima_fecha, pk = form.elements.proximo_km, caja = document.createElement('div');
      caja.className = 'full mt-sug'; pf.closest('.dsel').parentElement.before(caja);
      const sugerir = () => {
        const f = form.elements.fecha.value || todayISO(), km = num(String(form.elements.km.value).replace(/\./g, '')), ops = [];
        if (sel.has('itv')) { const x = proximaItv(v, f); if (x) ops.push([`ITV: ${fmtDate(x)}`, x, null]); }
        for (const t of sel) { const c = MANT[t][2]; if (!c) continue;
          ops.push([`${MANT[t][0]}: ${[c.meses ? (c.meses % 12 ? `${c.meses} meses` : `${c.meses / 12} año${c.meses === 12 ? '' : 's'}`) : '', c.km && km ? `${fmtNum(km + c.km, 0)} km` : ''].filter(Boolean).join(' o ')}`,
            c.meses ? addMonths(f.slice(0, 7), c.meses) + '-' + pad(Math.min(28, +f.slice(8, 10))) : null, c.km && km ? km + c.km : null]); }
        caja.innerHTML = ops.length ? `<span>Sugerencia para la próxima:</span>${ops.map((o, i) => `<button type="button" class="chip" data-s="${i}">${esc(o[0])}</button>`).join('')}` : '';
        caja.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const o = ops[+b.dataset.s]; if (o[1]) ponerFechaSel(pf, o[1]); if (o[2]) pk.value = String(o[2]); });
      };
      mm.el.querySelectorAll('.mt-op').forEach(b => b.addEventListener('click', () => { const t = b.dataset.t; sel.has(t) ? sel.delete(t) : sel.add(t); b.classList.toggle('on', sel.has(t)); sugerir(); }));
      form.elements.fecha.closest('.dsel').addEventListener('change', () => setTimeout(sugerir, 0)); form.elements.km.addEventListener('change', sugerir);
      sugerir();
    } });
  return md;
}
function tarjetaVehiculo(v, sinTabla) {
  const dep = num(v.valor_compra) - num(v.valor_actual), desde = v.fecha_compra || (v.anio ? `${v.anio}-07-01` : null);
  const anios = desde ? Math.max(0.5, monthsDiff(desde, todayISO()) / 12) : null;
  const M = costeMesVehiculo(v), K = costeVehiculo(v), prox = proximosMant(v), lista = mantDe(v.id), abierto = S.vehAbierto === v.id, verN = abierto ? lista.length : 3;
  const ds = deudasVehiculo(v), deuda = sum(ds, d => deudaInfo(d).pendienteHoy), cuota = sum(ds, d => deudaInfo(d).cuota);
  const anuncios = vehCfg('veh_anuncios', v.id) || [], mesesVal = v.fecha_valoracion ? monthsDiff(v.fecha_valoracion, todayISO()) : null;
  const tag = f => f === 'movimientos' ? '<span class="inm-src mov">movimientos</span>' : f === 'libro' ? '<span class="inm-src lib">libro</span>' : f === 'póliza' ? '<span class="inm-src pol">póliza</span>' : f === 'a mano' ? '<span class="inm-src man">a mano</span>' : '';
  const det = S.vehDet || {};
  const malas = prox.filter(p => p.nivel !== 'ok'), key = 'veh-' + v.id;
  return `<details class="card veh-card2 asset-d" data-asset="${key}" ${(S.assetOpen || {})[key] ? 'open' : ''}>
    <summary class="asset-sum vh-sum">${(() => {
      const tipo = { autocaravana: 'van', moto: 'moto' }[v.tipo] || 'car', p0 = prox[0];
      const proxTxt = p0 ? (p0.dias !== null && p0.dias !== undefined ? (p0.dias < 0 ? `${etiquetaMant(p0.tipos)} pasada` : `${etiquetaMant(p0.tipos)} en ${p0.dias} días`) : p0.kmRest !== null && p0.kmRest !== undefined ? `${etiquetaMant(p0.tipos)} en ${fmtNum(p0.kmRest, 0)} km` : etiquetaMant(p0.tipos)) : 'Todo al día';
      const chips = [v.anio, v.km ? fmtNum(v.km, 0) + ' km' : '', v.matricula].filter(Boolean);
      return `<div class="vh-ic vh-${tipo}">${icono(tipo)}</div>
      <div class="vh-hn"><h3>${esc(v.nombre)}</h3><div class="vh-sub">${esc(v.marca_modelo || '')}${chips.length ? chips.map(c => `<span>${esc(c)}</span>`).join('') : (v.marca_modelo ? '' : '<span>Completa la ficha (✎)</span>')}</div></div>
      <div class="vh-val"><b class="num">${num(v.valor_actual) ? fmtEUR(v.valor_actual, 0) : '—'}</b><small>precio de venta</small></div>
      <span class="iv-pd-ch" aria-hidden="true">›</span>
      <div class="vh-strip"><div><span>Al mes</span><b class="num">${fmtEUR(M.mes, 0)}</b></div><div><span>Por km</span><b class="num">${K.porKm ? fmtNum(K.porKm, 2) + ' €' : '—'}</b></div>
        <div class="vh-px ${malas.some(p => p.nivel === 'red') ? 'red' : malas.length ? 'amb' : 'ok'}"><span>Próximo</span><b>${icono(malas.length ? 'alert' : 'check', 'i-s')}${esc(proxTxt)}</b></div></div>`; })()}</summary>
    <div class="asset-body">
    <div class="inm-h asset-acts">
      <div class="inm-acts">${S.v14 ? `<button class="btn sm" data-action="veh-km" data-id="${v.id}" title="Actualizar los kilómetros">Km</button>` : ''}<button class="btn sm" data-action="veh-gastos" data-id="${v.id}">Gastos</button><button class="btn sm" data-action="veh-valor" data-id="${v.id}">Precio de venta</button><button class="mini" data-action="veh-edit" data-id="${v.id}" title="Editar">✎</button><button class="mini" data-action="veh-del" data-id="${v.id}" title="Eliminar">🗑</button></div></div>

    <div class="inm-top">
      <div class="inm-t"><span>Precio de venta</span><b>${num(v.valor_actual) ? fmtEUR(v.valor_actual, 0) : '—'}</b>
        <small>${anuncios.length ? `según ${anuncios.length} anuncio${anuncios.length === 1 ? '' : 's'} · ` : ''}${v.fecha_valoracion ? `${mesesVal >= 12 ? '<b class="neg">revisar</b> · ' : ''}${fmtDate(v.fecha_valoracion)}` : 'sin fecha'}${num(v.valor_compra) ? ` · conserva el <b>${fmtPct(num(v.valor_actual) / num(v.valor_compra), 0)}</b>` : ''}</small></div>
      <div class="inm-t"><span>Os cuesta al mes</span><b>${fmtEUR(M.mes, 0)}<small>/mes</small></b><small>${M.meses < 11.5 ? `con ${fmtNum(M.meses, 0)} meses de datos` : 'últimos 12 meses'}${ds.length ? ` · aparte, <b>${fmtEUR(cuota, 0)}/mes</b> de préstamo` : ''}</small></div>
      <div class="inm-t"><span>Coste por km</span><b>${K.porKm ? fmtNum(K.porKm, 2) + ' €' : '—'}</b><small>${K.porKm ? `${fmtNum(K.km, 0)} km medidos · ${fmtNum(K.kmAnio, 0)} km/año${K.depKm ? ` · ${fmtNum(K.porKm + K.depKm, 2)} € con depreciación` : ''}` : K.falta === 'km' ? 'pon los km actuales con «Km»' : 'falta un punto de partida de km (✎)'}</small></div>
    </div>
    ${ds.length ? `<div class="veh-deuda">${icono('card')}<span><b>${ds.map(d => esc(d.nombre)).join(', ')}</b> · pendiente <b class="neg">${fmtEUR(deuda, 0)}</b> · ${fmtEUR(cuota, 0)}/mes${ds.length === 1 && deudaInfo(ds[0]).fin ? ` hasta ${ymMedio(deudaInfo(ds[0]).fin)}` : ''} · <b>${fmtEUR(num(v.valor_actual) - deuda, 0)}</b> vuestro de verdad</span><button class="mini" data-action="tab" data-tab="deudas" title="Ver el préstamo">›</button></div>` : ''}
    ${prox.length ? `<div class="veh-prox">${prox.map(p => `<div class="vp ${p.nivel}"><b>${esc(etiquetaMant(p.tipos))}</b><span>${p.m.proxima_fecha ? (p.dias < 0 ? `venció hace ${-p.dias} días` : p.dias === 0 ? 'hoy' : `en ${p.dias} días · ${fmtDate(p.m.proxima_fecha)}`) : ''}${p.m.proxima_fecha && num(p.m.proximo_km) ? ' · ' : ''}${num(p.m.proximo_km) ? (p.kmRest !== null ? (p.kmRest < 0 ? `pasado ${fmtNum(-p.kmRest, 0)} km` : `faltan ${fmtNum(p.kmRest, 0)} km`) : `${fmtNum(p.m.proximo_km, 0)} km`) : ''}</span></div>`).join('')}</div>` : ''}

    <div class="inm-grid">
      <div class="inm-box"><div class="inm-sec"><span>Gasto al mes</span><b>${fmtEUR(M.mes, 0)}</b></div>
        <div class="inm-lines">${TIPOS_COSTE.map(([k, l, c]) => ({ k, l, c, v: M.partes[k], f: [...M.fuentes[k]] })).filter(p => p.v > 0.5).map(p => `<div><span><i class="veh-dot" style="background:${p.c}"></i>${p.l}<small>${fmtEUR(p.v / M.meses * 12, 0)}/año</small></span><b>${fmtEUR(p.v / M.meses, 0)}</b>${p.f.map(tag).join('')}</div>`).join('')
          || `<div class="small muted inm-note">Sin gastos todavía. Cuentan sus categorías (${[...catsVehiculo(v)].map(id => esc(catName(id))).join(', ') || `ninguna con «${esc(v.nombre)}» en el nombre`}), la etiqueta <b>#${esc(etiquetaVeh(v))}</b>, el libro de taller y la póliza.</div>`}
          ${M.total > 0.5 ? `<div class="inm-tot"><span>Total al año</span><b>${fmtEUR(M.total / M.meses * 12, 0)}</b><span></span></div>` : ''}
          ${!M.partes.combustible ? `<div class="small warn-t inm-note">Sin combustible: crea su categoría con el nombre del vehículo (p. ej. «Gasolina ${esc(v.nombre.toLowerCase())}» o «Gasoil ${esc(v.nombre.toLowerCase())}») o elígela en «Gastos».</div>` : ''}</div></div>
      <div class="inm-box"><div class="inm-sec"><span>Valor</span><button class="mini" data-action="veh-valor" data-id="${v.id}" title="Comparar con anuncios">✎</button></div>
        <div class="inm-kv veh-kv">
          <div><span>Lo pagasteis</span><b>${num(v.valor_compra) ? fmtEUR(v.valor_compra, 0) : '—'}</b></div>
          <div><span>Os darían hoy</span><b>${num(v.valor_actual) ? fmtEUR(v.valor_actual, 0) : '—'}</b></div>
          <div><span>Ha perdido</span><b class="${dep > 0 ? 'neg' : ''}">${num(v.valor_compra) ? (dep > 0 ? '−' : '') + fmtEUR(Math.abs(dep), 0) : '—'}${num(v.valor_compra) ? `<small> · ${fmtPct(dep / num(v.valor_compra), 0)}</small>` : ''}</b></div>
          <div><span>Pierde al año</span><b>${anios && dep > 0 ? fmtEUR(dep / anios, 0) : '—'}${anios && dep > 0 ? `<small> · ${fmtEUR(dep / anios / 12, 0)}/mes</small>` : ''}</b></div>
        </div>
        ${anuncios.length ? `<div class="veh-anun">${anuncios.map(a => `<div><span>${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.titulo || 'Anuncio')}</a>` : esc(a.titulo || 'Anuncio')}<small>${[a.anio, num(a.km) ? fmtNum(a.km, 0) + ' km' : ''].filter(Boolean).join(' · ')}</small></span><b>${fmtEUR(a.precio, 0)}</b></div>`).join('')}</div>` : '<div class="small muted" style="margin-top:8px">Pulsa «Precio de venta» y apunta 3–5 anuncios de vehículos iguales (mismo modelo, año y km parecidos) de portales de segunda mano: la app calcula el precio.</div>'}
      </div>
    </div>

    ${sinTabla ? '' : libroMantenimiento(v)}
    ${segurosDe('vehiculo_id', v.id)}
    ${v.notas ? `<div class="notes">${esc(v.notas)}</div>` : ''}</div></details>`;
}

/** Si cambian los km de la ficha, se guarda la fecha de la lectura (sirve para el coste por km). */
function conFechaKm(v, v0) {
  if (!S.v14) return v;
  const out = { ...v, etiqueta: v.etiqueta ? limpiarEtq(v.etiqueta) : null };
  if (num(v.km) && (!v0 || num(v.km) !== num(v0.km))) out.fecha_km = todayISO();
  return out;
}
/** Al guardar un mantenimiento con más km que la ficha, actualiza los km del vehículo. */
async function guardarMant(id, v) {
  await saveEntity('mantenimientos', id, v);
  const veh = S.vehiculos.find(x => x.id === v.vehiculo_id);
  if (veh && num(v.km) > num(veh.km)) { await DB.update('vehiculos', veh.id, { km: v.km, ...(S.v14 ? { fecha_km: v.fecha } : {}) }); await reloadTable('vehiculos'); }
}

Views.vehiculos = renderVehiculos;

Object.assign(Actions, {
  'veh-new': () => openForm({ title: 'Nuevo vehículo', fields: camposVeh(), values: { tipo: 'coche' }, onSubmit: v => saveEntity('vehiculos', null, conFechaKm(v, null)) }),
  'veh-edit': el => { const v0 = S.vehiculos.find(x => x.id === el.dataset.id); openForm({ title: 'Editar vehículo', fields: camposVeh(), values: v0, onSubmit: v => saveEntity('vehiculos', v0.id, conFechaKm(v, v0)) }); },
  'veh-km': el => { const v0 = S.vehiculos.find(x => x.id === el.dataset.id);
    openForm({ title: `Kilómetros · ${v0.nombre}`, intro: v0.km ? `<div class="small muted" style="margin-bottom:8px">Última lectura: ${fmtNum(v0.km, 0)} km${v0.fecha_km ? ` el ${fmtDate(v0.fecha_km)}` : ''}</div>` : '',
      fields: [{ name: 'km', label: 'Kilómetros que marca hoy', type: 'int', required: true }, { name: 'fecha_km', label: 'Fecha', type: 'date' }], values: { km: v0.km, fecha_km: todayISO() },
      onSubmit: async x => {
        if (num(v0.km) && num(x.km) < num(v0.km) && !(await confirmDlg(`Pones menos km (${fmtNum(x.km, 0)}) que la última lectura (${fmtNum(v0.km, 0)}). ¿Guardar igualmente?`, 'Guardar', false))) throw new Error('No se ha guardado');
        const nuevo = { km: x.km, fecha_km: x.fecha_km || todayISO() };
        // Primera lectura sin punto de partida: los km anteriores sirven de inicio
        if (!num(v0.km_inicial) && num(v0.km) && num(v0.km) < num(x.km)) Object.assign(nuevo, { km_inicial: v0.km, fecha_km_inicial: v0.fecha_km || null });
        if (nuevo.km_inicial && !nuevo.fecha_km_inicial) { delete nuevo.km_inicial; delete nuevo.fecha_km_inicial; }
        await saveEntity('vehiculos', v0.id, nuevo);
      } }); },
  'veh-del': async el => { const v = S.vehiculos.find(x => x.id === el.dataset.id); if (!(await confirmDlg(`¿Eliminar <b>${esc(v.nombre)}</b>? También se borrará su historial de mantenimiento.`, 'Eliminar'))) return; await withSaving(null, async () => { await DB.remove('vehiculos', v.id); await Promise.all([reloadTable('vehiculos'), S.missing.has('mantenimientos') ? null : reloadTable('mantenimientos')]); }, 'Eliminado'); render(); },
  'mant-new': el => { const v = S.vehiculos.find(x => x.id === el.dataset.id); formMantenimiento(v, null); },
  'mant-edit': el => { const m = S.mantenimientos.find(x => x.id === el.dataset.id); const v = S.vehiculos.find(x => x.id === m.vehiculo_id);
    const md = formMantenimiento(v || { id: m.vehiculo_id, nombre: '' }, m);
    const acts = md.el.querySelector('.actions');
    acts.insertAdjacentHTML('afterbegin', '<button type="button" class="btn danger" data-del style="margin-right:auto">Eliminar</button>');
    acts.querySelector('[data-del]').addEventListener('click', async () => { if (!(await confirmDlg('¿Eliminar este registro de mantenimiento?', 'Eliminar'))) return; md.close();
      await withSaving(null, async () => { await DB.remove('mantenimientos', m.id); await reloadTable('mantenimientos'); }, 'Eliminado'); render(); }); },
  'mant-filtro': el => { (S.mantFiltro = S.mantFiltro || {})[el.dataset.id] = el.dataset.k; render(); },
  'mant-toggle': el => { S.vehAbierto = S.vehAbierto === el.dataset.id ? null : el.dataset.id; render(); }
});

/* ---------- Gastos del vehículo: qué categorías cuentan ---------- */
Actions['veh-gastos'] = el => {
  const v = S.vehiculos.find(x => x.id === el.dataset.id), elegidas = vehCfg('veh_cats', v.id), actuales = catsVehiculo(v);
  const raices = S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id).sort(byOrden);
  const chk = (c, sub) => `<label class="vg-c${sub ? ' sub' : ''}"><input type="checkbox" value="${c.id}" ${(Array.isArray(elegidas) ? elegidas.includes(c.id) : actuales.has(c.id) && (!c.parent_id || !actuales.has(c.parent_id))) ? 'checked' : ''}> ${esc(c.nombre)}</label>`;
  const md = modal(`<h3>Gastos de ${esc(v.nombre)}</h3>
    <p class="small muted">Marca las categorías que son de este vehículo (p. ej. «Gasolina ${esc(v.nombre.toLowerCase())}», o toda «Autocaravana»): cuenta todo lo que haya en ellas y en sus subcategorías. Además cuentan los movimientos con la etiqueta <b>#${esc(etiquetaVeh(v))}</b>, el libro de taller y la póliza de Seguros.${Array.isArray(elegidas) ? '' : ' Ahora se detectan solas por el nombre.'}</p>
    <div class="vg-list">${raices.map(r => chk(r, false) + childrenOf(r.id).map(c => chk(c, true)).join('')).join('')}</div>
    <div class="actions" style="margin-top:12px">${Array.isArray(elegidas) ? '<button type="button" class="btn ghost" data-auto style="margin-right:auto">Volver a detectar por el nombre</button>' : ''}<button type="button" class="btn ghost" data-x>Cancelar</button><button type="button" class="btn primary" data-ok>Guardar</button></div>`);
  md.el.querySelector('[data-x]').addEventListener('click', md.close);
  const auto = md.el.querySelector('[data-auto]'); if (auto) auto.addEventListener('click', async () => { md.close(); await withSaving(null, () => guardarVehCfg('veh_cats', v.id, null), 'Se detectan por el nombre'); render(); });
  md.el.querySelector('[data-ok]').addEventListener('click', async () => {
    const ids = [...md.el.querySelectorAll('.vg-list input:checked')].map(x => x.value); md.close();
    await withSaving(null, () => guardarVehCfg('veh_cats', v.id, ids), 'Categorías guardadas'); render(); });
};
/* ---------- Precio de venta: comparar con anuncios de segunda mano ---------- */
Actions['veh-valor'] = el => {
  const v = S.vehiculos.find(x => x.id === el.dataset.id), A = vehCfg('veh_anuncios', v.id) || [], N = 5, val = {};
  for (let k = 0; k < N; k++) { const a = A[k] || {}; Object.assign(val, { ['t' + k]: a.titulo || '', ['p' + k]: a.precio || null, ['a' + k]: a.anio || null, ['k' + k]: a.km || null, ['u' + k]: a.url || '' }); }
  const fields = []; for (let k = 0; k < N; k++) fields.push({ name: 'p' + k, label: `Anuncio ${k + 1}: precio (€)`, type: 'number' }, { name: 'a' + k, label: 'Año', type: 'int' }, { name: 'k' + k, label: 'Km', type: 'int' }, { name: 't' + k, label: 'Portal / modelo', ph: 'coches.net · 1.5 TSI' }, { name: 'u' + k, label: 'Enlace', full: true, ph: 'https://…' });
  const q = encodeURIComponent([v.marca_modelo || v.nombre, v.anio].filter(Boolean).join(' '));
  openForm({ title: `Precio de venta · ${v.nombre}`, submitLabel: 'Calcular y guardar',
    intro: `<p class="small muted">Busca vehículos <b>iguales al tuyo</b> (modelo, año ±1 y km parecidos${v.km ? `, el tuyo tiene ${fmtNum(v.km, 0)} km` : ''}) y apunta 3–5 anuncios. La app toma la mediana y la ajusta por los km: será el precio de venta, y te avisará para revisarlo cada año.
      Buscar en <a href="https://www.coches.net/search/?q=${q}" target="_blank" rel="noopener">coches.net ↗</a> · <a href="https://www.milanuncios.com/anuncios/?s=${q}" target="_blank" rel="noopener">milanuncios ↗</a> · <a href="https://es.wallapop.com/app/search?keywords=${q}" target="_blank" rel="noopener">wallapop ↗</a> · <a href="https://www.autoscout24.es/lst?q=${q}" target="_blank" rel="noopener">autoscout24 ↗</a></p>
      <p class="small muted">Los anuncios piden algo más de lo que se acaba pagando: se descuenta un 5 % de negociación.</p>`,
    fields, values: val,
    onSubmit: async x => {
      const lista = []; for (let k = 0; k < N; k++) if (num(x['p' + k]) > 0) lista.push({ precio: num(x['p' + k]), anio: x['a' + k] || null, km: x['k' + k] || null, titulo: x['t' + k] || '', url: x['u' + k] || '' });
      await guardarVehCfg('veh_anuncios', v.id, lista);
      if (!lista.length) return;
      // Ajuste por km: ±4 % por cada 20.000 km de diferencia con el tuyo; mediana y −5 % de negociación
      const aj = lista.map(a => a.precio * (num(v.km) && num(a.km) ? 1 + (num(a.km) - num(v.km)) / 20000 * 0.04 : 1)).sort((p, q2) => p - q2);
      const med = aj.length % 2 ? aj[(aj.length - 1) / 2] : (aj[aj.length / 2 - 1] + aj[aj.length / 2]) / 2, precio = Math.round(med * 0.95 / 50) * 50;
      await DB.update('vehiculos', v.id, { valor_actual: precio, fecha_valoracion: todayISO() }); await reloadTable('vehiculos');
      toast(`Precio de venta: ${fmtEUR(precio, 0)} (mediana de ${lista.length} anuncios, ajustada)`, 'ok', 4500);
    } });
};
