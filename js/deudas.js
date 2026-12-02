'use strict';
/* =====================================================================
   PESTAÑA · DEUDAS Y PASIVOS
   ---------------------------------------------------------------------
   Vista general de deudas y detalle de cada préstamo: cuadro de amortización
   (mensual/anual), simulador reducir plazo vs. cuota vs. invertir,
   amortizaciones realizadas (ahorro conseguido) y plan periódico.
   Depende de: datos.js, calculos.js, ui.js, graficos.js
   ===================================================================== */


const FIELDS_DEUDA = [
  { name: 'nombre', label: 'Nombre', required: true }, { name: 'tipo', label: 'Tipo', type: 'select', options: Object.entries(TIPO_DEUDA).map(([v, l]) => ({ v, l })) },
  { name: 'entidad', label: 'Entidad' }, { name: 'inmueble_id', label: 'Inmueble asociado', type: 'select', options: () => [{ v: '', l: '— Ninguno —' }].concat(S.inmuebles.map(i => ({ v: i.id, l: i.nombre }))) },
  { name: 'vehiculo_link', label: 'Vehículo asociado', type: 'select', options: () => [{ v: '', l: '— Ninguno —' }].concat(S.vehiculos.map(x => ({ v: x.id, l: x.nombre }))), hint: 'Su cuota y pendiente salen en la ficha del vehículo' },
  { name: 'capital_inicial', label: 'Capital inicial (€)', type: 'number' }, { name: 'fecha_inicio', label: 'Fecha de inicio (1ª cuota)', type: 'date' },
  { name: 'plazo_meses', label: 'Plazo total (meses)', type: 'int' }, { name: 'tipo_interes', label: 'Tipo de interés', type: 'select', options: [{ v: 'fijo', l: 'Fijo' }, { v: 'variable', l: 'Variable' }, { v: 'mixto', l: 'Mixto' }] },
  { name: 'interes', label: 'TIN anual vigente (%)', type: 'number', ph: '2,50' }, { name: 'cuota_mensual', label: 'Cuota mensual (€)', type: 'number', hint: 'Si la dejas vacía se calcula' },
  { name: 'capital_pendiente', label: 'Capital pendiente (€)', type: 'number', hint: 'Del último recibo / app del banco' }, { name: 'fecha_capital_pendiente', label: 'A fecha de', type: 'date' },
  { name: 'comision_amortizacion', label: 'Comisión amortización anticipada (%)', type: 'number', ph: '0,00', hint: 'Mira tu escritura: suele ser 0 – 2 %', cls: 'v4' },
  { name: 'categoria_cuota_id', label: 'Categoría donde se registra la cuota', type: 'rawselect', html: v => catOpts('gasto', v, '— Automática (Hipoteca para hipotecas) —'), cls: 'v5', hint: 'Sirve para separar cada cuota en intereses (gasto) y capital (ahorro)' },
  { name: 'activa', label: 'Préstamo activo', type: 'checkbox', def: true }, { name: 'notas', label: 'Notas', type: 'textarea', full: true, ph: 'Revisiones del variable, bonificaciones, seguros vinculados…' }
];
/** Quita los campos que dependen de la migración v4 si aún no se ha ejecutado. */
/** Al copiar el capital pendiente del banco: avisa del desfase entre lo que calculaba la app y el dato del banco. */
async function guardarPendiente(d, v) {
  const fecha = v.fecha_capital_pendiente || todayISO();
  const tiene = d.capital_pendiente !== null && d.capital_pendiente !== undefined && d.capital_pendiente !== '';
  const prev = tiene && d.fecha_capital_pendiente && fecha > d.fecha_capital_pendiente && num(v.capital_pendiente) > 0 ? ledgerDeuda(d, BASE_BANCO, fecha) : null;
  await saveEntity('deudas', d.id, { ...v, fecha_capital_pendiente: fecha });
  if (prev && prev.pagos.length) toast(`La app calculaba un desfase de ${signed(round2(prev.pendiente - num(v.capital_pendiente)))} respecto al banco. Corregido.`, 'ok', 8000);
}
const camposV4 = fields => fields.filter(f => !((f.cls || '').includes('v4') && !S.v4) && !((f.cls || '').includes('v5') && !S.v5) && !((f.cls || '').includes('v9') && !S.v9) && !((f.cls || '').includes('v11') && !S.v11) && !((f.cls || '').includes('v12') && !S.v12));
const bannerV4 = () => S.v4 ? '' : '<div class="banner amber">Para usar esta función ejecuta <code>sql/03_migracion_v4.sql</code> en Supabase (solo añade tablas y campos, no toca tus datos).</div>';
const FRECUENCIAS = [{ v: 0, l: 'Una sola vez' }, { v: 1, l: 'Cada mes' }, { v: 3, l: 'Cada trimestre' }, { v: 6, l: 'Cada semestre' }, { v: 12, l: 'Cada año' }];
const frecLabel = n => (FRECUENCIAS.find(f => f.v === num(n)) || { l: `Cada ${n} meses` }).l;
const MODO_AMORT = { plazo: 'Reducir plazo (misma cuota)', cuota: 'Reducir cuota (mismo plazo)' };
S.deudaSim = S.deudaSim || {};

/* =====================================================================
   VISTA GENERAL
   ===================================================================== */
function renderDeudas() {
  const d = S.deudaSel && S.deudas.find(x => x.id === S.deudaSel);
  if (d) return renderDeudaDetalle(d);
  S.deudaSel = null;
  const el = $('#tab-deudas');
  const act = S.deudas.filter(x => x.activa !== false);
  const infos = S.deudas.map(x => ({ d: x, I: deudaInfo(x) }));
  const A = infos.filter(o => o.d.activa !== false);
  const tot = sum(A, o => o.I.pendienteHoy), cuotas = sum(A, o => o.I.cuota), intPend = sum(A, o => o.I.interesesPendientes);
  const amos = S.amortizaciones.filter(a => S.deudas.some(x => x.id === a.deuda_id));
  const ahorroPrev = sum(amos, a => num(a.ahorro_intereses) - num(a.comision));
  const ahorroYa = sum(amos, a => ahorroDevengado(a, S.deudas.find(x => x.id === a.deuda_id)));
  const fin = A.map(o => o.I.fin).filter(Boolean).sort().pop();

  const finAnios = fin ? monthsDiff(todayISO(), fin + '-01') / 12 : null;
  const vinc = x => { const i = x.inmueble_id && S.inmuebles.find(z => z.id === x.inmueble_id), vid = typeof vehCfg === 'function' && vehCfg('deuda_veh', x.id), v = vid && S.vehiculos.find(z => z.id === vid);
    return i ? ['home', i.nombre] : v ? [{ autocaravana: 'van', moto: 'moto' }[v.tipo] || 'car', v.nombre] : null; };
  const fila = ({ d: x, I }) => { const av = x.activa !== false && (num(x.interes) || num(x.cuota_mensual)) ? avisosCuadreDeuda(x) : [], vi = vinc(x);
    return `<div class="dl-row ${x.activa === false ? 'off' : ''}" data-action="deu-open" data-id="${x.id}" role="button" tabindex="0">
      <div class="dl-ico">${icono(vi ? vi[0] : x.tipo === 'hipoteca' ? 'bank' : 'card')}</div>
      <div class="dl-m"><div class="dl-t">${esc(x.nombre)}${vi ? `<span class="dl-vinc">${icono(vi[0])}${esc(vi[1])}</span>` : ''}${x.activa === false ? '<span class="badge">Cancelado</span>' : ''}</div>
        <div class="dl-s">${[TIPO_DEUDA[x.tipo], x.entidad, num(x.interes) ? `TIN ${fmtNum(num(x.interes), 2)} % ${x.tipo_interes || 'fijo'}` : '<span class="warn-t">sin TIN</span>'].filter(Boolean).join(' · ')}</div>
        ${av.length ? `<div class="dl-av">${icono('alert')}${String(av[0]).replace(/<[^>]+>/g, '').split('.')[0]}${av.length > 1 ? ` <b>(+${av.length - 1})</b>` : ''}</div>` : ''}</div>
      <div class="dl-k"><div><span>Pendiente</span><b class="neg">${fmtEUR(I.pendienteHoy, 0)}</b></div><div><span>Cuota</span><b>${fmtEUR(I.cuota, 0)}<small>/mes</small></b></div>
        <div><span>Pagado</span><b>${I.pctAmort !== null ? fmtPct(I.pctAmort, 0) : '—'}</b></div><div><span>Termina</span><b>${I.fin ? ymMedio(I.fin) : '—'}</b></div></div>
      <span class="pz-go">›</span></div>`; };
  el.innerHTML = `
    <div class="section-head"><div><h2>Deudas</h2><div class="small muted">${A.length} préstamo${A.length === 1 ? '' : 's'} activo${A.length === 1 ? '' : 's'}</div></div>
      <button class="btn sm primary" data-action="deu-new">+ Préstamo</button></div>
    ${bannerV4()}
    ${A.length ? `<div class="iv-stats dl-tot">
      <div><span>Debéis en total</span><b class="neg">${fmtEUR(tot, 0)}</b><small>${A.length} préstamo${A.length === 1 ? '' : 's'}</small></div>
      <div><span>Cuotas al mes</span><b>${fmtEUR(cuotas, 0)}</b><small>${fmtEUR(cuotas * 12, 0)} al año</small></div>
      <div><span>Intereses por pagar</span><b class="warn-t">${fmtEUR(intPend, 0)}</b><small>${ahorroPrev > 0 ? `ya os ahorráis ${fmtEUR(ahorroPrev, 0)} amortizando` : 'si no amortizáis nada'}</small></div>
      <div><span>Libres de deudas</span><b>${fin ? ymMedio(fin) : '—'}</b><small>${finAnios !== null ? `dentro de ${fmtNum(finAnios, 1)} años` : ''}</small></div></div>` : ''}
    <div class="card dl-list">${infos.filter(o => o.d.activa !== false).map(fila).join('') || '<div class="empty">Sin préstamos registrados</div>'}</div>
    ${infos.some(o => o.d.activa === false) ? `<details class="inm-det"><summary><span>Préstamos cancelados</span><small>${infos.filter(o => o.d.activa === false).length}</small><span class="iv-pd-ch">›</span></summary><div class="dl-list">${infos.filter(o => o.d.activa === false).map(fila).join('')}</div></details>` : ''}
    ${A.length ? `<div class="card iv-card"><div class="card-head"><div><h3>Cómo baja la deuda</h3><span class="sub">Capital pendiente a final de cada año, por préstamo</span></div></div><div class="chart-box sm"><canvas id="ch-deu-global"></canvas></div></div>` : ''}`;

  if (A.length) {
    const years = new Set(); const porDeuda = A.map(o => { const Y = yearly(o.I.sched); Y.forEach(y => years.add(y.anio)); return { d: o.d, Y }; });
    const labels = [...years].sort();
    mkChart('ch-deu-global', { type: 'bar', data: { labels, datasets: porDeuda.map((o, i) => ({ label: o.d.nombre, stack: 's', backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#a855f7'][i % 4], borderRadius: 3,
      data: labels.map(y => { const r = o.Y.find(z => z.anio === y); return r ? round2(r.pendiente) : 0; }) })) },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { x: { stacked: true, grid: { display: false } }, y: { ...euroAxis, stacked: true } } } });
  }
}

/* =====================================================================
   DETALLE DE UN PRÉSTAMO
   ===================================================================== */
function simDefault(d) {
  return S.deudaSim[d.id] || { importe: null, cada: 0, desde: addMonths(ymOf(todayISO()), 1), hasta: '', comision: num(d.comision_amortizacion), rent: 4, tax: 21 };
}
function extrasSim(sim, modo) { return extrasPauta({ importe: sim.importe, cada: num(sim.cada), desdeYm: sim.desde, hastaYm: sim.hasta || null, modo }); }

/** Avisos de cuadre del capital pendiente (TIN, cargos que faltan…). */
function renderCuotasReales(d) {
  if (!num(d.interes) && !num(d.cuota_mensual)) return '';
  const avisos = avisosCuadreDeuda(d, ledgerDeuda(d));
  return avisos.length ? `<div class="banner amber deu-avisos"><b>Revisa estos puntos para que el capital pendiente (y tu patrimonio) sea el real:</b><ul>${avisos.map(a => `<li>${a}</li>`).join('')}</ul></div>` : '';
}
/** Lo que puede hacer que Inicio (capital amortizado) y el pendiente del préstamo no cuadren. */
function avisosCuadreDeuda(d, L = ledgerDeuda(d)) {
  const out = [], cat = categoriaCuota(d), I = deudaInfo(d);
  if (!cat) out.push(`La cuota no está vinculada a ninguna categoría (✎ Editar › <b>Categoría donde se registra la cuota</b>). Sin eso, Inicio cuenta la cuota entera como gasto y aquí el pendiente se calcula con cuotas <i>estimadas</i>, no con lo que de verdad se ha cobrado.`);
  if (!num(d.interes)) out.push(`No tiene <b>TIN</b> (tipo de interés) puesto: la app considera que toda la cuota es capital, así que el capital amortizado sale más alto de lo real. Pon el TIN de tu contrato o recibo en ✎ Editar.`);
  const est = L.pagos.filter(p => !p.real && !p.extra).length;
  if (cat && est) out.push(`${est} cuota${est > 1 ? 's' : ''} sin cargo registrado en la categoría (sale${est > 1 ? 'n' : ''} como «estimada»). Si ya se cobraron, impórtalas o revisa que estén en <b>${esc(catName(cat))}</b>.`);
  const grandes = L.pagos.filter(p => p.real && !p.extra && I.cuota && p.importe > I.cuota * 1.4);
  if (grandes.length) out.push(`En ${grandes.map(p => ymLabel(ymOf(p.fecha), true)).join(', ')} se cargó en la categoría de la cuota bastante más que la cuota (${grandes.map(p => fmtEUR(p.importe)).join(', ')}). Si había otro gasto en esa categoría, muévelo: se está tomando como capital amortizado.`);
  if (cat) { const otros = S.deudas.filter(x => x.id !== d.id && x.activa !== false && categoriaCuota(x) === cat); if (otros.length) out.push(`Comparte la categoría de la cuota con <b>${otros.map(x => esc(x.nombre)).join(', ')}</b>. Cada cargo se asigna al préstamo de cuota más parecida; si las cuotas se parecen, usa una categoría distinta para cada uno.`); }
  // Amortizaciones anticipadas pagadas (movimientos) que no están registradas en ningún préstamo
  const regs = (S.amortizaciones || []).filter(a => a.deuda_id === d.id);
  const sueltas = S.movimientos.filter(m => m.tipo === 'gasto' && num(m.importe) < 0 && esCatAmortizacion(m.categoria_id) && m.fecha >= addDias(todayISO(), -400)
    && !(S.amortizaciones || []).some(a => Math.abs(num(a.importe) - Math.abs(num(m.importe))) < 1 && Math.abs(diasEntre(a.fecha, m.fecha)) <= 7));
  if (sueltas.length) out.push(`Hay ${sueltas.length} movimiento${sueltas.length > 1 ? 's' : ''} de amortización anticipada (${sueltas.map(m => `${fmtDate(m.fecha)} ${fmtEUR(-num(m.importe))}`).join(', ')}) sin registrar en ningún préstamo. Inicio los cuenta como capital, pero el pendiente no baja hasta que la registras en «Amortizaciones realizadas › + Registrar» del préstamo que corresponda.`);
  return out;
}
/* ---------- Tabla de amortización mes a mes (francesa) para comparar con el banco ----------
   - Antes del último dato del banco: cuadro francés teórico desde la 1ª cuota (capital inicial, plazo y TIN).
   - Desde el dato del banco hasta hoy: las cuotas reales (las mismas con las que se calcula el pendiente).
   - Después: el cuadro previsto con la cuota vigente.
   En cada fila puedes apuntar el capital que dice el banco y la app marca si coincide. */
const claveBanco = d => 'cuadro_banco:' + d.id;
const capBanco = d => (((S.ajustesRows || []).find(r => r.clave === claveBanco(d)) || {}).valor) || {};
function filasAmortizacion(d) {
  const I = deudaInfo(d), r = I.r, L = ledgerDeuda(d), hoy = todayISO();
  const tiene = d.capital_pendiente !== null && d.capital_pendiente !== undefined && d.capital_pendiente !== '';
  const ymAncla = ymOf(tiene ? (d.fecha_capital_pendiente || hoy) : (d.fecha_inicio || hoy));
  const cat = categoriaCuota(d);
  const cargos = cat ? S.movimientos.filter(m => m.tipo === 'gasto' && m.categoria_id === cat && num(m.importe) < 0 && deudaDeMovimiento(m) === d) : [];
  const dia = cargos.length ? Math.round(median(cargos.slice(-12).map(m => +m.fecha.slice(8, 10)))) : +((d.fecha_inicio || hoy).slice(8, 10));
  const fechaEn = ym => { const [y, mo] = ym.split('-').map(Number); return `${ym}-${pad(Math.min(dia, daysInMonth(y, mo)))}`; };
  const nDe = ym => d.fecha_inicio ? monthsDiff(ymOf(d.fecha_inicio) + '-01', ym + '-01') + 1 : null;
  const cargoMes = ym => { const xs = cargos.filter(m => ymOf(m.fecha) === ym); return xs.length ? { fecha: xs[0].fecha, imp: -sum(xs, 'importe') } : null; };
  const rows = [];
  // 1) Teórico desde el inicio hasta el dato del banco
  if (d.fecha_inicio && num(d.capital_inicial) > 0 && num(d.plazo_meses) > 0) {
    let P = num(d.capital_inicial); const c = cuotaFrancesa(P, r, num(d.plazo_meses));
    for (let ym = ymOf(d.fecha_inicio); ym < ymAncla && P > 0.005; ym = addMonths(ym, 1)) {
      const act = I.base === 'act/360' || I.base === 'act/365';
      const int = act ? round2(P * r * 12 * diasEntre(vencimiento(addMonths(ym, -1), I.dVto), vencimiento(ym, I.dVto)) / (I.base === 'act/365' ? 365 : 360)) : P * r, cap = Math.min(P, c - int); P -= cap; if (act) P = round2(P); const cg = cargoMes(ym);
      rows.push({ n: nDe(ym), ym, fecha: cg ? cg.fecha : fechaEn(ym), cuota: c, cobrado: cg ? cg.imp : null, interes: int, capital: cap, pendiente: Math.max(0, P), tipo: 'teorico' });
    }
  }
  // 1b) Cuotas cobradas antes del dato del banco: reparto real reconstruido hacia atrás (sustituye al teórico)
  for (const p of ledgerAtras(d)) { const i = rows.findIndex(x => x.ym === p.ym); const f = { n: nDe(p.ym), ym: p.ym, fecha: p.fecha, cuota: null, cobrado: p.importe, interes: p.interes, capital: p.capital, pendiente: p.pendiente, tipo: 'real' };
    if (i >= 0) rows[i] = f; else rows.push(f); }
  rows.sort((a, b) => a.ym < b.ym ? -1 : a.ym > b.ym ? 1 : 0);
  // 1c) Amortizaciones anticipadas hasta el dato del banco (las posteriores ya vienen en el paso 2). Al registrarlas, el dato del banco
  //     pasa a ser su fecha, así que hay que pintarlas aquí: pendiente justo después = el de la fila anterior − lo amortizado.
  const f0 = tiene ? (d.fecha_capital_pendiente || hoy) : null;
  for (const a of (S.amortizaciones || []).filter(x => x.deuda_id === d.id && f0 && x.fecha <= f0).sort((x, y) => x.fecha < y.fecha ? -1 : 1)) {
    const ant = rows.filter(x => x.fecha <= a.fecha).pop(), antes = ant ? ant.pendiente : num(a.pendiente_antes);
    const pos = ant ? rows.indexOf(ant) + 1 : 0;
    rows.splice(pos, 0, { n: null, ym: ymOf(a.fecha), fecha: a.fecha, cuota: null, cobrado: null, interes: 0, capital: num(a.importe), pendiente: round2(Math.max(0, (num(a.pendiente_antes) || antes) - num(a.importe))), tipo: 'extra' });
  }
  // 2) Real desde el dato del banco
  for (const p of L.pagos) rows.push({ n: p.extra ? null : nDe(ymOf(p.fecha)), ym: ymOf(p.fecha), fecha: p.fecha, cuota: p.extra ? null : (p.real ? null : p.importe), cobrado: p.real ? p.importe : null, interes: p.interes, capital: p.capital, pendiente: p.pendiente, tipo: p.extra ? 'extra' : p.real ? 'real' : 'estimada' });
  // 3) Previsto
  // Sin huecos: se proyecta desde la última fila (incluye el mes en curso aunque su cargo aún no esté registrado)
  const last = rows[rows.length - 1], ymHoy = ymOf(hoy);
  const desde = last ? addMonths(last.ym, 1) : addMonths(ymHoy, 1), P0 = last ? last.pendiente : I.pendienteHoy;
  for (const x of amortizar(P0, r, I.cuota, desde, I.base, I.dVto) || []) rows.push({ n: nDe(x.ym), ym: x.ym, fecha: fechaEn(x.ym), cuota: x.cuota, cobrado: null, interes: x.interes, capital: x.capital, pendiente: x.pendiente, tipo: x.ym <= ymHoy ? 'curso' : 'prevista' });
  return rows;
}
/** Tabla de amortización por años: eliges el año arriba y ves todas sus cuotas con su reparto intereses / capital,
    las amortizaciones anticipadas que hiciste ese año y el pendiente tras cada una. Tras una amortización, la tabla
    sigue con la misma cuota sobre el nuevo pendiente: menos intereses y más capital cada mes, y termina antes. */
function renderTablaAmortizacion(d) {
  if (!num(d.interes) && !num(d.cuota_mensual)) return '';
  const rows = filasAmortizacion(d); if (!rows.length) return '';
  const anios = [...new Set(rows.map(x => x.ym.slice(0, 4)))], hoyA = todayISO().slice(0, 4);
  S.deudaAnio = S.deudaAnio || {};
  let anio = S.deudaAnio[d.id]; if (!anios.includes(anio)) anio = anios.includes(hoyA) ? hoyA : anios[anios.length - 1];
  const i = anios.indexOf(anio), xs = rows.filter(x => x.ym.startsWith(anio)), cuotas = xs.filter(x => x.tipo !== 'extra'), extras = xs.filter(x => x.tipo === 'extra');
  const ESTADO = { teorico: ['Pagada', 'ok'], real: ['Pagada', 'ok'], estimada: ['Sin cargo', 'warn'], extra: ['Amortización', 'amo'], curso: ['Por cobrar', 'warn'], prevista: ['Prevista', ''] };
  const pagado = x => x.cobrado !== null ? x.cobrado : x.cuota !== null ? x.cuota : x.interes + x.capital;
  const fila = x => { const e = ESTADO[x.tipo] || ['', ''], ex = x.tipo === 'extra';
    return `<tr class="ta-${x.tipo}"><td class="num muted">${ex ? '' : x.n || ''}</td><td>${ymMedio(x.ym)}</td><td class="muted">${fmtDate(x.fecha).slice(0, 5)}</td>
      <td class="right num">${ex ? '' : `<b>${fmtEUR(pagado(x))}</b>`}</td><td class="right num warn-t">${ex ? '' : fmtEUR(x.interes)}</td><td class="right num">${ex ? '' : fmtEUR(x.capital)}</td>
      <td class="right num pos">${ex ? `<b>${fmtEUR(x.capital)}</b>` : ''}</td><td class="right num"><b>${fmtEUR(x.pendiente)}</b></td><td><span class="ta-est ${e[1]}">${e[0]}</span></td></tr>`; };
  const tot = { pag: sum(cuotas, pagado), int: sum(cuotas, 'interes'), cap: sum(cuotas, 'capital'), ext: sum(extras, 'capital') };
  return `<div class="card ta-card"><div class="card-head"><div><h3>📑 Tabla de amortización</h3><div class="small muted">Cuota fija: cada mes intereses = pendiente × TIN y el resto amortiza capital. Las amortizaciones anticipadas bajan el pendiente y, con la misma cuota, a partir de ahí pagas menos intereses.</div></div></div>
    <div class="ta-sel"><button class="btn sm ghost" data-action="ta-anio" data-id="${d.id}" data-v="${anios[i - 1] || ''}" ${i > 0 ? '' : 'disabled'} aria-label="Año anterior">‹</button>
      <select class="ta-anio-s" data-deu="${d.id}" aria-label="Año">${anios.map(a => `<option value="${a}" ${a === anio ? 'selected' : ''}>${a}${a === hoyA ? ' · este año' : ''}</option>`).join('')}</select>
      <button class="btn sm ghost" data-action="ta-anio" data-id="${d.id}" data-v="${anios[i + 1] || ''}" ${i < anios.length - 1 ? '' : 'disabled'} aria-label="Año siguiente">›</button>
      <span class="ta-rango muted small">Año ${i + 1} de ${anios.length}</span></div>
    <div class="ta-res">
      <div><span>Cuotas</span><b>${cuotas.length}</b></div><div><span>Pagado en cuotas</span><b>${fmtEUR(tot.pag)}</b></div>
      <div><span>Intereses</span><b class="warn-t">${fmtEUR(tot.int)}</b></div><div><span>Capital</span><b>${fmtEUR(tot.cap)}</b></div>
      ${tot.ext ? `<div><span>Amortizado aparte</span><b class="pos">${fmtEUR(tot.ext)}</b></div>` : ''}<div><span>Pendiente a fin de año</span><b>${fmtEUR(xs[xs.length - 1].pendiente)}</b></div></div>
    <div class="tbl-wrap"><table class="tbl tbl-nowrap ta-tbl"><thead><tr><th>Nº</th><th>Mes</th><th>Cobro</th><th class="right">Cuota</th><th class="right">Intereses</th><th class="right">Capital</th><th class="right">Amortización</th><th class="right">Pendiente</th><th></th></tr></thead>
      <tbody>${xs.map(fila).join('')}</tbody>
      <tfoot><tr><td colspan="3"><b>Total ${anio}</b></td><td class="right num"><b>${fmtEUR(tot.pag)}</b></td><td class="right num warn-t"><b>${fmtEUR(tot.int)}</b></td><td class="right num"><b>${fmtEUR(tot.cap)}</b></td><td class="right num pos"><b>${tot.ext ? fmtEUR(tot.ext) : ''}</b></td><td></td><td></td></tr></tfoot></table></div>
  </div>`;
}
document.addEventListener('change', e => {
  const s = e.target.closest && e.target.closest('.ta-anio-s'); if (!s) return;
  (S.deudaAnio = S.deudaAnio || {})[s.dataset.deu] = s.value; const y = window.scrollY; render(); window.scrollTo(0, y);
});
/** Intereses de toda la vida del préstamo si no se amortiza nada: cuadro francés desde la 1.ª cuota con capital, plazo y TIN del contrato. */
function interesTotalContrato(d) {
  const P0 = num(d.capital_inicial), n = num(d.plazo_meses), I = deudaInfo(d), r = I.r;
  if (!(P0 > 0) || !(n > 0) || !d.fecha_inicio) return null;
  const c = cuotaFrancesa(P0, r, n), act = I.base === 'act/360' || I.base === 'act/365';
  let P = P0, tot = 0, ym = ymOf(d.fecha_inicio);
  for (let k = 0; k < n && P > 0.005; k++, ym = addMonths(ym, 1)) {
    const int = act ? round2(P * r * 12 * diasEntre(vencimiento(addMonths(ym, -1), I.dVto), vencimiento(ym, I.dVto)) / (I.base === 'act/365' ? 365 : 360)) : P * r;
    const cap = k === n - 1 ? P : Math.min(P, c - int); tot += int; P -= cap; if (act) P = round2(P);
  }
  return round2(tot);
}

function renderDeudaDetalle(d) {
  const el = $('#tab-deudas');
  const I = deudaInfo(d), sim = simDefault(d), V = S.deudaVista;
  const amos = S.amortizaciones.filter(a => a.deuda_id === d.id).sort((a, b) => a.fecha < b.fecha ? 1 : -1);
  const planes = S.amortizaciones_plan.filter(p => p.deuda_id === d.id);
  const ahorroPrev = sum(amos, a => num(a.ahorro_intereses) - num(a.comision)), ahorroYa = sum(amos, a => ahorroDevengado(a, d));
  const planMap = extrasDelPlan(d.id);
  const cmpPlan = planMap.size ? compararAmortizacion(d, planMap) : null;
  // Recordatorio: el plan toca este mes y no hay amortización registrada este mes
  const ymHoy = ymOf(todayISO());
  const tocaHoy = planes.filter(p => p.activo !== false).some(p => { let ym = ymOf(p.desde); const cada = Math.max(1, num(p.cada_meses)); while (ym < ymHoy) ym = addMonths(ym, cada); return ym === ymHoy && (!p.hasta || ymOf(p.hasta) >= ymHoy); })
    && !amos.some(a => ymOf(a.fecha) === ymHoy);


  el.innerHTML = `
    <div class="section-head"><div style="display:flex;gap:10px;align-items:center"><button class="btn sm ghost" data-action="deu-back">← Todas las deudas</button>
      <div><h2>${esc(d.nombre)}</h2><div class="small muted">${TIPO_DEUDA[d.tipo] || ''}${d.entidad ? ' · ' + esc(d.entidad) : ''} · Interés ${d.tipo_interes || 'fijo'} · <b>TIN ${num(d.interes) ? fmtNum(num(d.interes), 2) + ' %' : 'sin poner ⚠'}</b>${num(d.comision_amortizacion) ? ` · Comisión amortización ${fmtNum(num(d.comision_amortizacion), 2)} %` : ''}</div></div></div>
      <div class="btn-row"><button class="btn sm" data-action="deu-pend" data-id="${d.id}">Actualizar pendiente</button><button class="btn sm" data-action="deu-edit" data-id="${d.id}">✎ Editar</button><button class="btn sm ghost" data-action="deu-del" data-id="${d.id}">🗑</button></div></div>
    ${bannerV4()}
    ${!I.viable ? '<div class="banner red">⚠ La cuota no cubre los intereses: revisa cuota e interés (✎ Editar).</div>' : ''}
    ${!num(d.capital_inicial) && !num(d.capital_pendiente) ? '<div class="banner blue">Completa los datos del préstamo (✎ Editar): capital inicial, fecha de inicio, plazo, interés, cuota y capital pendiente.</div>' : ''}
    ${tocaHoy ? `<div class="banner amber">📅 Según tu plan, este mes toca una amortización anticipada. Cuando la hagas, regístrala para actualizar el préstamo y tu ahorro. <button class="btn sm" data-action="amo-new" data-id="${d.id}">Registrar amortización</button></div>` : ''}
    ${d.tipo_interes && d.tipo_interes !== 'fijo' ? '<div class="banner blue">Interés variable/mixto: los cálculos suponen que el TIN actual se mantiene. Actualízalo en cada revisión.</div>' : ''}

    <div class="kpis">
      ${kpi(`Capital pendiente${I.estimado ? ' (estimado hoy)' : ''}`, fmtEUR(I.pendienteHoy), `Inicial ${fmtEUR(d.capital_inicial, 0)}`, 'neg')}
      ${kpi('Cuota mensual', fmtEUR(I.cuota), (() => { const int = Math.min(I.cuota, pendienteEnMes(d, ymHoy) * I.r);
        return `Este mes: <b class="neg">${fmtEUR(int)}</b> intereses · <b class="pos">${fmtEUR(I.cuota - int)}</b> capital<br>${fmtNum(I.pagadas || 0, 0)} pagadas · ${I.restantes !== null ? fmtNum(I.restantes, 0) : '—'} restantes`; })())}
      ${kpi('Fin previsto', I.fin ? ymMedio(I.fin) : '—', d.plazo_meses ? `Plazo contractual ${fmtNum(d.plazo_meses, 0)} meses` : '')}
      ${(t => { const coste = t !== null ? num(d.capital_inicial) + t : null;
        return kpi('Total interés', t !== null ? fmtEUR(t) : '—', coste !== null ? `Coste total: <b>${fmtEUR(coste, 0)}</b> <span class="muted">(capital + interés)</span>` : 'Pon capital inicial, plazo y fecha de inicio (✎ Editar)', 'warn', true)
          + kpi('Intereses ahorrados', fmtEUR(ahorroPrev), coste !== null ? `Coste total: <b>${fmtEUR(coste - ahorroPrev, 0)}</b> <span class="muted">${ahorroPrev > 0 ? 'con tus amortizaciones' : '(sin amortizar aún)'}</span>` : amos.length ? `Ya conseguido ${fmtEUR(ahorroYa)}` : 'Aún no has amortizado anticipadamente', 'pos', true); })(interesTotalContrato(d))}
    </div>
    ${I.pctAmort !== null ? `<div class="card" style="padding:14px 18px"><div class="small muted" style="margin-bottom:6px">Amortizado <b>${fmtPct(I.pctAmort)}</b> del capital inicial</div>${pctBar(I.pctAmort, 'navy')}</div>` : ''}

    ${renderCuotasReales(d)}
    ${renderTablaAmortizacion(d)}

    ${I.sched.length ? renderSimulador(d, I, sim) : ''}

    <div class="grid-2e">
      <div class="card"><div class="card-head"><h3>✅ Amortizaciones realizadas</h3>${S.v4 ? `<button class="btn sm" data-action="amo-new" data-id="${d.id}">+ Registrar</button>` : ''}</div>
        ${amos.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Fecha</th><th class="right">Importe</th><th>Modo</th><th class="right">Ahorro previsto</th><th class="right">Ya ahorrado</th><th></th></tr></thead><tbody>
          ${amos.map(a => `<tr><td class="small">${fmtDate(a.fecha)}</td><td class="right num">${fmtEUR(a.importe)}</td>
            <td class="small">${a.modo === 'cuota' ? `Cuota ${fmtEUR(a.cuota_antes)} → ${fmtEUR(a.cuota_despues)}` : `Plazo −${num(a.meses_ahorrados)} meses`}${num(a.comision) ? `<br><span class="muted">Comisión ${fmtEUR(a.comision)}</span>` : ''}</td>
            <td class="right num pos">${fmtEUR(num(a.ahorro_intereses) - num(a.comision))}</td><td class="right num pos">${fmtEUR(ahorroDevengado(a, d))}</td>
            <td><button class="mini" data-action="amo-del" data-id="${a.id}">🗑</button></td></tr>`).join('')}
          <tr class="root"><td>Total</td><td class="right num">${fmtEUR(sum(amos, 'importe'))}</td><td></td><td class="right num pos">${fmtEUR(ahorroPrev)}</td><td class="right num pos">${fmtEUR(ahorroYa)}</td><td></td></tr>
          </tbody></table></div>`
        : '<div class="empty">Aún no has registrado amortizaciones anticipadas.</div>'}</div>
      <div class="card"><div class="card-head"><h3>🗓️ Plan de amortizaciones periódicas</h3>${S.v4 ? `<button class="btn sm" data-action="plan-new" data-id="${d.id}">+ Añadir</button>` : ''}</div>
        ${planes.length ? planes.map(p => `<div class="cat-row"><span class="cname"><b>${fmtEUR(p.importe)}</b> · ${frecLabel(p.cada_meses)} · desde ${ymLabel(ymOf(p.desde), true)}${p.hasta ? ' hasta ' + ymLabel(ymOf(p.hasta), true) : ''}<br><span class="small muted">${MODO_AMORT[p.modo] || ''}${p.activo === false ? ' · pausado' : ''}</span></span>
          <button class="mini" data-action="plan-edit" data-id="${p.id}">✎</button><button class="mini" data-action="plan-del" data-id="${p.id}">🗑</button></div>`).join('')
          + (cmpPlan ? `<div class="metrics" style="margin-top:12px">${metric('Aportarás en total', fmtEUR(cmpPlan.totalExtra, 0))}${metric('Ahorro neto en intereses', fmtEUR(cmpPlan.neto, 0), 'pos')}${metric('Terminarías en', cmpPlan.finCon ? ymMedio(cmpPlan.finCon) : '—')}${metric('Cuota final', fmtEUR(cmpPlan.cuotaFinal))}</div>` : '')
        : '<div class="empty">Sin plan. Simula arriba una amortización periódica y pulsa “Guardar como plan”.</div>'}</div>
    </div>
    ${d.notas ? `<div class="notes">${esc(d.notas)}</div>` : ''}`;

  void cmpPlan;
}

/* ---------- Simulador de amortizaciones ----------
   Compacto en el préstamo (comparativa y mejor opción) y completo en Calculadoras (además: resumen, gráfico del
   pendiente y tabla año a año sin amortizar / reduciendo plazo / reduciendo cuota). */
function renderSimulador(d, I, sim, completo = false) {
  let res = '';
  if (num(sim.importe) > 0) {
    const dd = { ...d, comision_amortizacion: sim.comision };
    const P = compararAmortizacion(dd, extrasSim(sim, 'plazo'), 'plazo');
    const C = compararAmortizacion(dd, extrasSim(sim, 'cuota'), 'cuota');
    const mejorAmort = P.neto >= C.neto ? P : C, mejorNombre = P.neto >= C.neto ? 'reducir plazo' : 'reducir cuota';
    const unaVez = !num(sim.cada);
    const FILAS = [
      ['Importe amortizado', '—', fmtEUR(P.totalExtra), fmtEUR(C.totalExtra)],
      ['Cuotas restantes', fmtNum(P.base.length, 0), `${fmtNum(P.con.length, 0)} <small class="pos">(−${P.mesesAhorro})</small>`, fmtNum(C.con.length, 0)],
      ['Fecha de fin', P.finBase ? ymMedio(P.finBase) : '—', P.finCon ? ymMedio(P.finCon) : '—', C.finCon ? ymMedio(C.finCon) : '—'],
      ['Cuota mensual', fmtEUR(I.cuota), fmtEUR(P.cuotaFinal), `${fmtEUR(C.cuotaFinal)} <small class="pos">(−${fmtEUR(I.cuota - C.cuotaFinal)})</small>`],
      ['Intereses que pagarás', fmtEUR(P.intBase), fmtEUR(P.intCon), fmtEUR(C.intCon)],
      ['Total que pagarás', fmtEUR(P.pagadoBase), fmtEUR(P.pagadoCon), fmtEUR(C.pagadoCon)],
      [`Comisión (${fmtNum(num(sim.comision), 2)} %)`, '—', fmtEUR(P.comision), fmtEUR(C.comision)],
      ['<b>Ahorro neto en intereses</b>', '—', `<b class="pos">${fmtEUR(P.neto)}</b>`, `<b class="pos">${fmtEUR(C.neto)}</b>`],
      ['Ahorro por cada 1.000 €', '—', P.totalExtra ? fmtEUR(P.neto / P.totalExtra * 1000) : '—', C.totalExtra ? fmtEUR(C.neto / C.totalExtra * 1000) : '—']];
    const COLS = ['Sin amortizar', 'Reducir plazo', 'Reducir cuota'], mejorI = mejorNombre === 'reducir plazo' ? 1 : 2;
    // Ordenador: tabla de tres columnas · móvil: una tarjeta por opción
    const tabla = `<div class="sa-tabla"><table class="tbl sa-tbl"><thead><tr><th></th>${COLS.map((c, i) => `<th class="right ${i === mejorI ? 'sa-best' : ''}">${c}</th>`).join('')}</tr></thead>
      <tbody>${FILAS.map(f => `<tr><td>${f[0]}</td>${f.slice(1).map((v, i) => `<td class="right num ${i === mejorI ? 'sa-best' : ''}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="sa-cards">${COLS.map((c, i) => `<div class="sa-card ${i === mejorI ? 'sa-best' : ''}"><b class="sa-card-t">${c}${i === mejorI ? ' <span class="badge green">mejor</span>' : ''}</b>${FILAS.map(f => `<div><span>${f[0].replace(/<[^>]+>/g, '')}</span><span class="num">${f[i + 1]}</span></div>`).join('')}</div>`).join('')}</div>`;
    let resumen = '', detalle = '';
    if (completo) {
      const Y = arr => { const m = new Map(); for (const x of arr) { const y = x.ym.slice(0, 4), o = m.get(y) || { int: 0, pend: 0, ext: 0 }; o.int += x.interes; o.pend = x.pendiente; o.ext += x.extra || 0; m.set(y, o); } return m; };
      const yb = Y(P.base), yp = Y(P.con), yc = Y(C.con), anios = [...yb.keys()];
      resumen = `<div class="sa-res">
          <div><span>Ahorro neto (reducir plazo)</span><b class="pos">${fmtEUR(P.neto, 0)}</b><small>terminas ${P.mesesAhorro} meses antes</small></div>
          <div><span>Ahorro neto (reducir cuota)</span><b class="pos">${fmtEUR(C.neto, 0)}</b><small>pagas ${fmtEUR(I.cuota - C.cuotaFinal)} menos al mes</small></div>
          <div><span>Rentabilidad de amortizar</span><b>${fmtNum(num(d.interes), 2)} %</b><small>lo que te cuesta el préstamo: segura y sin impuestos</small></div>
          <div><span>Coste total del préstamo</span><b>${fmtEUR(P.pagadoCon, 0)}</b><small>antes ${fmtEUR(P.pagadoBase, 0)} (reduciendo plazo)</small></div></div>`;
      detalle = `<div class="sub-title" style="margin-top:18px">Capital pendiente año a año</div><div class="chart-box"><canvas id="ch-sa"></canvas></div>
        <div class="sub-title" style="margin-top:18px">Año a año</div>
        <div class="tbl-wrap sa-anual"><table class="tbl tbl-nowrap"><thead><tr><th>Año</th><th class="right">Amortizas</th><th class="right">Intereses sin amortizar</th><th class="right">Intereses reduciendo plazo</th><th class="right">Intereses reduciendo cuota</th><th class="right">Pendiente sin amortizar</th><th class="right">Pendiente reduciendo plazo</th><th class="right">Pendiente reduciendo cuota</th></tr></thead>
          <tbody>${anios.map(a => { const b = yb.get(a), pp = yp.get(a), cc = yc.get(a); return `<tr><td><b>${a}</b></td><td class="right num pos">${pp && pp.ext ? fmtEUR(pp.ext, 0) : ''}</td><td class="right num warn-t">${fmtEUR(b.int, 0)}</td><td class="right num">${pp ? fmtEUR(pp.int, 0) : '—'}</td><td class="right num">${cc ? fmtEUR(cc.int, 0) : '—'}</td><td class="right num">${fmtEUR(b.pend, 0)}</td><td class="right num">${pp ? fmtEUR(pp.pend, 0) : '<span class="pos">pagado</span>'}</td><td class="right num">${cc ? fmtEUR(cc.pend, 0) : '<span class="pos">pagado</span>'}</td></tr>`; }).join('')}</tbody></table></div>`;
      S._saChart = { anios, b: anios.map(a => round2(yb.get(a).pend)), p: anios.map(a => yp.get(a) ? round2(yp.get(a).pend) : 0), c: anios.map(a => yc.get(a) ? round2(yc.get(a).pend) : 0) };
    }
    res = `${resumen}${tabla}
      <div class="alert green" style="margin-top:12px"><div class="ic">✅</div><div><b class="t">Mejor opción: ${mejorNombre}</b>
        Te ahorras <b>${fmtEUR(mejorAmort.neto)}</b> netos en intereses${mejorNombre === 'reducir plazo' ? ` y terminas ${P.mesesAhorro} meses antes` : ` y tu cuota baja ${fmtEUR(I.cuota - C.cuotaFinal)}/mes`}. Reducir plazo siempre ahorra más intereses; reducir cuota da más margen cada mes.</div></div>
      ${detalle}
      <div class="btn-row" style="margin-top:12px">
        ${S.v4 && !unaVez ? `<button class="btn sm primary" data-action="sim-plan" data-id="${d.id}">Guardar como plan periódico</button>` : ''}
        ${S.v4 && unaVez ? `<button class="btn sm primary" data-action="amo-new" data-id="${d.id}" data-imp="${sim.importe}" data-fecha="${esc(sim.desdeF || '')}">Ya la he hecho: registrar amortización</button>` : ''}
      </div>`;
  }
  return `<div class="card sa-card-w"><div class="card-head"><div><h3>🧮 Simulador de amortizaciones</h3><span class="sub">Cálculo exacto mes a mes con los datos de tu préstamo</span></div>
      ${completo ? '' : `<button class="btn sm ghost" data-action="deu-calc" data-id="${d.id}" title="Gráfico, tabla año a año y más detalle">Más detalle en Calculadoras ›</button>`}</div>
    <div class="sa-form">
      <label><span>Importe (€)</span><input id="sim-imp" inputmode="decimal" placeholder="Ej: 3.000" value="${esc(numInput(sim.importe))}"></label>
      <label><span>Frecuencia</span><select id="sim-cada">${FRECUENCIAS.map(f => `<option value="${f.v}" ${num(sim.cada) === f.v ? 'selected' : ''}>${f.l}</option>`).join('')}</select></label>
      <label><span>${num(sim.cada) ? 'Primera amortización' : 'Fecha'}</span><input type="date" id="sim-desde" value="${esc(sim.desdeF || sim.desde + '-01')}"></label>
      <label class="sim-hasta"${num(sim.cada) ? '' : ' hidden'}><span>Última (opcional)</span><input type="date" id="sim-hasta" value="${esc(sim.hastaF || (sim.hasta ? sim.hasta + '-01' : ''))}"></label>
      <label><span>Comisión (%)</span><input id="sim-com" inputmode="decimal" value="${esc(numInput(sim.comision))}"></label>
      <div class="sa-go"><button class="btn primary" data-action="deu-sim" data-id="${d.id}">Calcular</button></div>
    </div>${res}</div>`;
}
/** Gráfico del simulador completo (Calculadoras). */
function chartSimulador() {
  const G = S._saChart; if (!G || !document.getElementById('ch-sa')) return;
  mkChart('ch-sa', { type: 'line', data: { labels: G.anios, datasets: [
    { label: 'Sin amortizar', data: G.b, borderColor: '#94a3b8', borderDash: [6, 4], pointRadius: 0, tension: .25 },
    { label: 'Reduciendo plazo', data: G.p, borderColor: '#16a34a', backgroundColor: 'rgba(22,163,74,.10)', fill: true, pointRadius: 0, tension: .25 },
    { label: 'Reduciendo cuota', data: G.c, borderColor: '#4f46e5', pointRadius: 0, tension: .25 }] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { y: euroAxis, x: { grid: { display: false } } } } });
}

function tablaCuadro(rows, anual) {
  if (!rows.length) return '<div class="empty">Sin cuotas pendientes.</div>';
  const tot = { cuota: sum(rows, 'cuota'), interes: sum(rows, 'interes'), capital: sum(rows, 'capital'), extra: sum(rows, 'extra') };
  let body;
  if (anual) {
    const m = new Map();
    for (const r of rows) { const y = r.ym.slice(0, 4); const o = m.get(y) || { y, n: 0, cuota: 0, interes: 0, capital: 0, extra: 0, pendiente: 0 }; o.n++; o.cuota += r.cuota; o.interes += r.interes; o.capital += r.capital; o.extra += r.extra || 0; o.pendiente = r.pendiente; m.set(y, o); }
    body = [...m.values()].map(o => `<tr><td>${o.y}</td><td class="right">${o.n}</td><td class="right num">${fmtEUR(o.cuota)}</td><td class="right num warn-t">${fmtEUR(o.interes)}</td><td class="right num">${fmtEUR(o.capital)}</td><td class="right num pos">${o.extra ? fmtEUR(o.extra) : '—'}</td><td class="right num">${fmtEUR(o.pendiente)}</td></tr>`).join('');
    return `<div class="tbl-wrap" style="max-height:520px;overflow:auto"><table class="tbl"><thead><tr><th>Año</th><th class="right">Cuotas</th><th class="right">Pagado en cuotas</th><th class="right">Intereses</th><th class="right">Capital</th><th class="right">Amort. extra</th><th class="right">Pendiente fin año</th></tr></thead><tbody>${body}
      <tr class="root"><td>Total</td><td class="right">${rows.length}</td><td class="right num">${fmtEUR(tot.cuota)}</td><td class="right num warn-t">${fmtEUR(tot.interes)}</td><td class="right num">${fmtEUR(tot.capital)}</td><td class="right num pos">${fmtEUR(tot.extra)}</td><td></td></tr></tbody></table></div>`;
  }
  body = rows.map(r => `<tr${r.extra ? ' style="background:#f0fdf4"' : ''}><td class="right">${r.n}</td><td>${ymLabel(r.ym, true)}</td><td class="right num">${fmtEUR(r.cuota)}</td><td class="right num warn-t">${fmtEUR(r.interes)}</td><td class="right num">${fmtEUR(r.capital)}</td><td class="right num pos">${r.extra ? fmtEUR(r.extra) : ''}</td><td class="right num">${fmtEUR(r.pendiente)}</td></tr>`).join('');
  return `<div class="tbl-wrap" style="max-height:520px;overflow:auto"><table class="tbl"><thead><tr><th class="right">Nº</th><th>Mes</th><th class="right">Cuota</th><th class="right">Intereses</th><th class="right">Capital</th><th class="right">Amort. extra</th><th class="right">Pendiente</th></tr></thead><tbody>${body}
    <tr class="root"><td></td><td>Total</td><td class="right num">${fmtEUR(tot.cuota)}</td><td class="right num warn-t">${fmtEUR(tot.interes)}</td><td class="right num">${fmtEUR(tot.capital)}</td><td class="right num pos">${fmtEUR(tot.extra)}</td><td></td></tr></tbody></table></div>`;
}
function yearly(sched) {
  const m = new Map();
  for (const s of sched) { const y = s.ym.slice(0, 4); const o = m.get(y) || { anio: y, cuotas: 0, cuota: 0, interes: 0, capital: 0, pendiente: 0 }; o.cuotas++; o.cuota += s.cuota; o.interes += s.interes; o.capital += s.capital; o.pendiente = s.pendiente; m.set(y, o); }
  return [...m.values()];
}

/* ---------- Formularios ---------- */
const FIELDS_PLAN = [
  { name: 'importe', label: 'Importe de cada amortización (€)', type: 'number', required: true },
  { name: 'cada_meses', label: 'Frecuencia', type: 'select', options: FRECUENCIAS.filter(f => f.v > 0).map(f => ({ v: f.v, l: f.l })) },
  { name: 'desde', label: 'Primera amortización', type: 'date', required: true }, { name: 'hasta', label: 'Última (opcional)', type: 'date' },
  { name: 'modo', label: 'Modalidad', type: 'select', options: Object.entries(MODO_AMORT).map(([v, l]) => ({ v, l })) },
  { name: 'activo', label: 'Plan activo', type: 'checkbox', def: true }, { name: 'notas', label: 'Notas', type: 'textarea', full: true }
];
function openAmortizacion(d, importe, fecha = null) {
  const fields = [
    { name: 'fecha', label: 'Fecha', type: 'date', required: true }, { name: 'importe', label: 'Importe amortizado (€)', type: 'number', required: true },
    { name: 'modo', label: 'Modalidad', type: 'select', options: Object.entries(MODO_AMORT).map(([v, l]) => ({ v, l })) },
    { name: 'comision', label: 'Comisión cobrada (€)', type: 'number', hint: `Vacío = ${fmtNum(num(d.comision_amortizacion), 2)} % del importe` },
    { name: 'actualizar', label: 'Actualizar el capital pendiente (y la cuota) del préstamo', type: 'checkbox', def: true, full: true },
    { name: 'notas', label: 'Notas', type: 'textarea', full: true }
  ];
  openForm({ title: `Registrar amortización · ${d.nombre}`, fields, values: { fecha: fecha && fecha <= todayISO() ? fecha : todayISO(), importe: importe || null, modo: 'plazo', actualizar: true },
    intro: `<p class="small muted">Capital pendiente estimado hoy: <b>${fmtEUR(deudaInfo(d).pendienteHoy)}</b>. Se guardará el ahorro previsto en intereses calculado con tus datos actuales.</p>`,
    onSubmit: async v => {
      _deudaCache = new Map();
      const I = deudaInfo(d);
      if (v.importe <= 0 || v.importe > I.pendienteHoy + 0.01) throw new Error('El importe debe ser mayor que 0 y no superar el capital pendiente');
      const ef = efectoAmortizacion(d, v.importe, v.modo);
      const comision = v.comision !== null ? v.comision : round2(v.importe * num(d.comision_amortizacion) / 100);
      await DB.insert('amortizaciones', [{ deuda_id: d.id, fecha: v.fecha, importe: v.importe, modo: v.modo, comision, pendiente_antes: ef.antes, cuota_antes: ef.cuotaAntes, cuota_despues: ef.cuotaDespues, meses_ahorrados: ef.meses, ahorro_intereses: ef.ahorro, notas: v.notas }]);
      if (v.actualizar) await DB.update('deudas', d.id, { capital_pendiente: ef.despues, fecha_capital_pendiente: v.fecha, cuota_mensual: ef.cuotaDespues });
      await reloadTables('amortizaciones', 'deudas');
      toast(`Amortización registrada · ahorro previsto ${fmtEUR(ef.ahorro - comision)}`, 'ok', 4500);
    } });
}

Views.deudas = renderDeudas;

Object.assign(Actions, {
  'deu-open': el => { S.deudaSel = el.dataset.id; render(); window.scrollTo({ top: 0 }); },
  'deu-back': () => { S.deudaSel = null; render(); },
  'deu-new': () => openForm({ title: 'Nuevo préstamo', fields: camposV4(FIELDS_DEUDA), values: { tipo: 'prestamo_personal', tipo_interes: 'fijo', activa: true, fecha_capital_pendiente: todayISO() }, onSubmit: async v => {
    const { vehiculo_link, ...row } = v, antes = new Set(S.deudas.map(d => d.id));
    await saveEntity('deudas', null, { ...row, inmueble_id: row.inmueble_id || null });
    const nueva = S.deudas.find(d => !antes.has(d.id)); if (nueva && vehiculo_link) await guardarVehCfg('deuda_veh', nueva.id, vehiculo_link); } }),
  'deu-edit': el => { const d = S.deudas.find(x => x.id === el.dataset.id); openForm({ title: 'Editar préstamo', fields: camposV4(FIELDS_DEUDA), values: { ...d, vehiculo_link: vehCfg('deuda_veh', d.id) || '' }, onSubmit: async v => {
    const { vehiculo_link, ...resto } = v, row = { ...resto, inmueble_id: resto.inmueble_id || null };
    if ((vehiculo_link || '') !== (vehCfg('deuda_veh', d.id) || '')) await guardarVehCfg('deuda_veh', d.id, vehiculo_link || null);
    return num(v.capital_pendiente) !== num(d.capital_pendiente) || v.fecha_capital_pendiente !== d.fecha_capital_pendiente ? guardarPendiente(d, row) : saveEntity('deudas', d.id, row); } }); },
  'deu-del': async el => { const d = S.deudas.find(x => x.id === el.dataset.id); if (!(await confirmDlg(`¿Eliminar <b>${esc(d.nombre)}</b> con sus amortizaciones y plan?`, 'Eliminar'))) return; await withSaving(null, async () => { await DB.remove('deudas', d.id); await reloadTables('deudas', ...(S.v4 ? ['amortizaciones', 'amortizaciones_plan'] : [])); }, 'Eliminado'); S.deudaSel = null; render(); },
  'deu-pend': el => {
    const d = S.deudas.find(x => x.id === el.dataset.id);
    openForm({ title: `Capital pendiente · ${d.nombre}`, intro: '<p class="small muted">Copia el capital pendiente del último recibo o de la app del banco, con la <b>fecha de ese recibo</b>. La app parte de ese dato y calcula los intereses de cada recibo como el banco: días reales entre recibos / 365.</p>',
      fields: [{ name: 'capital_pendiente', label: 'Capital pendiente (€)', type: 'number', required: true }, { name: 'fecha_capital_pendiente', label: 'A fecha de', type: 'date' }, { name: 'interes', label: 'TIN vigente (%)', type: 'number' }, { name: 'cuota_mensual', label: 'Cuota mensual (€)', type: 'number' }],
      values: { capital_pendiente: deudaInfo(d).pendienteHoy, fecha_capital_pendiente: todayISO(), interes: d.interes, cuota_mensual: d.cuota_mensual },
      onSubmit: v => guardarPendiente(d, v) });
  },
  'deu-sim': el => {
    const d = S.deudas.find(x => x.id === el.dataset.id);
    const imp = parseNum($('#sim-imp').value);
    if (!imp || isNaN(imp) || imp <= 0) { toast('Introduce el importe a amortizar', 'warn'); return; }
    const fD = $('#sim-desde').value || addMonths(ymOf(todayISO()), 1) + '-01', cada = +$('#sim-cada').value, fH = cada ? ($('#sim-hasta').value || '') : '';
    S.deudaSim[d.id] = { importe: Math.abs(imp), cada, desde: fD.slice(0, 7), desdeF: fD, hasta: fH ? fH.slice(0, 7) : '', hastaF: fH, comision: num($('#sim-com').value) };
    render();
  },
  'sim-plan': el => {
    const d = S.deudas.find(x => x.id === el.dataset.id), sim = S.deudaSim[d.id];
    openForm({ title: 'Guardar plan de amortizaciones', fields: FIELDS_PLAN, values: { importe: sim.importe, cada_meses: sim.cada, desde: sim.desdeF || sim.desde + '-01', hasta: sim.hastaF || (sim.hasta ? sim.hasta + '-28' : null), modo: S.deudaVista.modo, activo: true },
      onSubmit: async v => { await DB.insert('amortizaciones_plan', [{ ...v, cada_meses: +v.cada_meses, deuda_id: d.id }]); await reloadTable('amortizaciones_plan'); } });
  },
  'amo-new': el => openAmortizacion(S.deudas.find(x => x.id === el.dataset.id), el.dataset.imp ? num(el.dataset.imp) : null, el.dataset.fecha || null),
  'ta-anio': el => { if (!el.dataset.v) return; (S.deudaAnio = S.deudaAnio || {})[el.dataset.id] = el.dataset.v; const y = window.scrollY; render(); window.scrollTo(0, y); },
  'amo-del': async el => {
    const a = S.amortizaciones.find(x => x.id === el.dataset.id);
    if (!(await confirmDlg(`¿Eliminar la amortización del ${fmtDate(a.fecha)} (${fmtEUR(a.importe)}) del historial?<br><span class="small">No revierte el capital pendiente del préstamo: si hace falta, corrígelo con “Actualizar pendiente”.</span>`, 'Eliminar'))) return;
    await withSaving(null, async () => { await DB.remove('amortizaciones', a.id); await reloadTable('amortizaciones'); }, 'Eliminada'); render();
  },
  'plan-new': el => openForm({ title: 'Nuevo plan de amortización', fields: FIELDS_PLAN, values: { cada_meses: 12, desde: todayISO(), modo: 'plazo', activo: true },
    onSubmit: async v => { await DB.insert('amortizaciones_plan', [{ ...v, cada_meses: +v.cada_meses, deuda_id: el.dataset.id }]); await reloadTable('amortizaciones_plan'); } }),
  'plan-edit': el => { const p = S.amortizaciones_plan.find(x => x.id === el.dataset.id); openForm({ title: 'Editar plan', fields: FIELDS_PLAN, values: p, onSubmit: async v => { await DB.update('amortizaciones_plan', p.id, { ...v, cada_meses: +v.cada_meses }); await reloadTable('amortizaciones_plan'); } }); },
  'plan-del': async el => { if (!(await confirmDlg('¿Eliminar este plan?', 'Eliminar'))) return; await withSaving(null, async () => { await DB.remove('amortizaciones_plan', el.dataset.id); await reloadTable('amortizaciones_plan'); }, 'Plan eliminado'); render(); },
  'dv-esc': el => { S.deudaVista.esc = el.dataset.v; render(); },
  'dv-modo': el => { S.deudaVista.modo = el.dataset.v; render(); },
  'dv-anual': el => { S.deudaVista.anual = el.dataset.v === '1'; render(); }
});
/* Ajuste único (5.30.1): hipoteca de Unicaja con los datos deducidos de los recibos reales del banco.
   Cuota 425,62 €, TIN 1,90 %, días reales entre vencimientos / 365; pendiente tras el recibo del 01/11/2026 ≈ 112.808,32 €. */
AfterLoad.push(async () => {
  const CLAVE = 'fix_hipoteca_5301';
  if ((S.ajustesRows || []).some(r => r.clave === CLAVE) || !S.deudas) return;
  const hips = S.deudas.filter(d => d.activa !== false && Math.abs(num(d.cuota_mensual) - 425.62) < 0.01);
  const d = hips.length === 1 ? hips[0] : null;
  if (d) {
    const patch = { interes: 1.9 };
    if (!d.fecha_capital_pendiente || d.fecha_capital_pendiente < '2026-11-01') Object.assign(patch, { capital_pendiente: 112808.32, fecha_capital_pendiente: '2026-11-01' });
    await DB.update('deudas', d.id, patch); Object.assign(d, patch); _deudaCache = new Map();
  }
  const valor = { aplicado: !!d, fecha: todayISO() };
  await DB.upsert('ajustes', { clave: CLAVE, valor, updated_at: new Date().toISOString() }, 'clave');
  (S.ajustesRows = S.ajustesRows || []).push({ clave: CLAVE, valor });
  if (d) { toast('Hipoteca ajustada a los recibos del banco: TIN 1,90 % · días reales/365', 'ok', 5000); if (typeof render === 'function') render(); }
});
/* Ajuste único (5.30.2): préstamo de la autocaravana según sus recibos reales.
   48.100 € formalizado el 23/01/2026, cuota 692,27 €, TIN 8,50 %, días reales entre vencimientos (día 23) / 365;
   pendiente tras el recibo del 23/11/2026: 44.466,98 €. */
AfterLoad.push(async () => {
  const CLAVE = 'fix_autocaravana_5302';
  if ((S.ajustesRows || []).some(r => r.clave === CLAVE) || !S.deudas) return;
  const xs = S.deudas.filter(d => d.activa !== false && Math.abs(num(d.cuota_mensual) - 692.27) < 0.01);
  const d = xs.length === 1 ? xs[0] : null;
  if (d) {
    const patch = { interes: 8.5 };
    if (!d.fecha_capital_pendiente || d.fecha_capital_pendiente < '2026-11-23') Object.assign(patch, { capital_pendiente: 44466.98, fecha_capital_pendiente: '2026-11-23' });
    await DB.update('deudas', d.id, patch); Object.assign(d, patch); _deudaCache = new Map();
  }
  const valor = { aplicado: !!d, fecha: todayISO() };
  await DB.upsert('ajustes', { clave: CLAVE, valor, updated_at: new Date().toISOString() }, 'clave');
  (S.ajustesRows = S.ajustesRows || []).push({ clave: CLAVE, valor });
  if (d) { toast('Préstamo de la autocaravana ajustado a los recibos: TIN 8,50 % · días reales/365', 'ok', 5000); if (typeof render === 'function') render(); }
});
Actions['deu-calc'] = el => { S.calc = 'prestamo'; S.calcDeuda = el.dataset.id; Actions.tab({ dataset: { tab: 'simuladores' } }); window.scrollTo({ top: 0 }); };
// Simulador: «Última» solo tiene sentido si se repite
document.addEventListener('change', e => {
  const s = e.target.closest && e.target.closest('#sim-cada'); if (!s) return;
  const h = document.querySelector('.sim-hasta'), lab = document.querySelector('#sim-desde') && document.querySelector('#sim-desde').closest('label').querySelector('span');
  if (h) h.hidden = !+s.value; if (lab) lab.textContent = +s.value ? 'Primera amortización' : 'Fecha';
});
