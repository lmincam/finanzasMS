'use strict';
/* =====================================================================
   INMUEBLES · VIVIENDA PRINCIPAL Y REAL ESTATE
   ---------------------------------------------------------------------
   Dos secciones dentro de Inmuebles:
   · Vivienda principal: la que elegís. Cuánto vale, cuánto es vuestro y
     cuánto cuesta vivir en ella (la tarjeta de siempre).
   · Real estate: el resto. Se gestionan como inversión: contrato de
     alquiler, cobros mes a mes sacados de los movimientos, gastos reales,
     rentabilidad neta y lo que queda tras la cuota.
   Ajustes (sin tocar el esquema):
   · inm_principal: id de la vivienda principal
   · inm_alquiler: { [id]: { inquilino, renta, dia, desde, hasta, fianza, cat, patron, notas } }
   Depende de: inmuebles.js, calculos.js, ui.js
   ===================================================================== */

const inmPrincipalId = () => { const v = anCfg('inm_principal', null); if (v && S.inmuebles.some(i => i.id === v)) return v;
  // Con un solo inmueble y sin elegir, es la vivienda principal (se guarda la primera vez que se abre Inmuebles)
  return !v && S.inmuebles.length === 1 ? S.inmuebles[0].id : null; };
const viviendaPrincipal = () => S.inmuebles.find(i => i.id === inmPrincipalId()) || null;
const inmInversion = () => S.inmuebles.filter(i => i.id !== inmPrincipalId());
const contratoDe = id => (anCfg('inm_alquiler', {}) || {})[id] || null;
async function guardarContrato(id, v) { const all = { ...(anCfg('inm_alquiler', {}) || {}) }; if (v) all[id] = v; else delete all[id]; await anGuardar('inm_alquiler', all); }

/** Cobros del alquiler: ingresos de la categoría elegida o cuyo concepto contiene el texto del contrato (o el nombre del inquilino). */
function cobrosAlquiler(i) {
  const K = contratoDe(i.id); if (!K) return [];
  const ids = K.cat ? new Set([K.cat, ...childrenOf(K.cat).map(x => x.id)]) : null;
  const pat = normText(K.patron || (ids ? '' : K.inquilino) || '');
  if (!ids && pat.length < 3) return [];
  return S.movimientos.filter(m => m.tipo === 'ingreso' && num(m.importe) > 0 && (!ids || ids.has(m.categoria_id)) && (!pat || normText(`${m.concepto || ''} ${m.notas || ''}`).includes(pat)));
}
/** Los últimos 12 meses naturales: qué se cobró cada mes y si falta. */
function mesesCobro(i) {
  const K = contratoDe(i.id), cobros = cobrosAlquiler(i), hoy = todayISO(), ymH = ymOf(hoy), renta = num(K && K.renta);
  return Array.from({ length: 12 }, (_, k) => {
    const ym = addMonths(ymH, k - 11), c = sum(cobros.filter(m => ymOf(m.fecha) === ym), 'importe');
    const vigente = K && (!K.desde || ym >= ymOf(K.desde)) && (!K.hasta || ym <= ymOf(K.hasta));
    const toca = vigente && renta > 0 && (ym < ymH || +hoy.slice(8, 10) > (+K.dia || 5));
    return { ym, c: round2(c), vigente, estado: !vigente ? 'fuera' : c >= renta * 0.98 ? 'ok' : c > 0 ? 'parcial' : toca ? 'falta' : 'pend' };
  });
}
/** Rentabilidad real de un inmueble de inversión con lo cobrado y pagado de verdad en 12 meses. */
function rentaReal(i) {
  const x = inmuebleInfo(i), K = contratoDe(i.id), C = costeVivienda(i), meses = mesesCobro(i);
  const cobrado12 = sum(meses, 'c'), conCobros = cobrosAlquiler(i).length > 0;
  const ingresos = conCobros ? cobrado12 : (K ? num(K.renta) * 12 : x.rentaAnual);
  const gastos = sum(C.gastos, 'v'), intereses = C.intAnual, neto = ingresos - gastos - intereses;
  const cuotaAnual = x.cuota * 12;
  return { x, K, C, meses, ingresos, fuenteIng: conCobros ? 'cobrado' : K ? 'contrato' : 'estimada', gastos, intereses, neto,
    netaVM: x.vm ? neto / x.vm : null, netaCoste: x.coste ? neto / x.coste : null, brutaVM: x.vm ? ingresos / x.vm : null,
    cashMes: (ingresos - gastos - cuotaAnual) / 12, roe: x.neto > 0 ? (ingresos - gastos - intereses) / x.neto : null,
    pendientes: meses.filter(m => m.estado === 'falta').length };
}

/* ---------- Pantalla ---------- */
function renderInmuebles() {
  if (!anCfg('inm_principal', null) && S.inmuebles.length === 1 && S.connected) anGuardar('inm_principal', S.inmuebles[0].id).catch(() => {});
  const el = $('#tab-inmuebles'), sec = S.inmSec || 'principal', pr = viviendaPrincipal(), inv = inmInversion();
  const tabs = `<div class="seg re-seg"><button class="seg-btn ${sec === 'principal' ? 'active' : ''}" data-action="inm-sec" data-s="principal">${icono('home')}<span>Vivienda principal</span></button>
    <button class="seg-btn ${sec === 'inversion' ? 'active' : ''}" data-action="inm-sec" data-s="inversion">${icono('building')}<span>Real estate${inv.length ? ` · ${inv.length}` : ''}</span></button></div>`;
  let cuerpo = '';
  if (sec === 'principal') {
    if (pr) cuerpo = tarjetaInmueble(pr, inmuebleInfo(pr), 0) + `<div class="re-cambiar small muted">${S.inmuebles.length > 1 ? `<button class="link-btn" data-action="inm-principal">Cambiar cuál es la vivienda principal</button>` : ''}</div>`;
    else if (S.inmuebles.length) cuerpo = `<div class="card re-elige"><h3>${icono('home', 'i-s')} ¿Cuál es vuestra vivienda principal?</h3><p class="small muted">Elige la casa en la que vivís. El resto irá a Real estate, donde se gestionan los alquileres y la rentabilidad.</p>
      <div class="re-ops">${S.inmuebles.map(i => `<button class="mm-it mm-r am-op" data-action="inm-principal-set" data-id="${i.id}"><span class="mm-ic">${icono('home')}</span><span class="mm-tx"><b>${esc(i.nombre)}</b><span>${esc([i.descripcion, i.direccion].filter(Boolean).join(' · ') || fmtEUR(inmuebleInfo(i).vm, 0))}</span></span><span class="mm-ch">${icono('chev')}</span></button>`).join('')}</div></div>`;
    else cuerpo = `<div class="card"><div class="empty">Aún no has añadido ningún inmueble.<br><br><button class="btn primary" data-action="inm-new" data-tipo="principal">+ Añadir la vivienda</button></div></div>`;
  } else {
    const R = inv.map(i => ({ i, r: rentaReal(i) }));
    const alq = R.filter(o => o.r.K), totVM = sum(R, o => o.r.x.vm), totIng = sum(R, o => o.r.ingresos), totNeto = sum(R, o => o.r.neto), totCash = sum(R, o => o.r.cashMes);
    cuerpo = R.length ? `
      <div class="iv-stats dl-tot re-stats">
        <div><span>Valor de la cartera</span><b>${fmtEUR(totVM, 0)}</b><small>${R.length} inmueble${R.length === 1 ? '' : 's'} · ${fmtEUR(sum(R, o => o.r.x.neto), 0)} vuestro</small></div>
        <div><span>Rentas en 12 meses</span><b class="pos">${fmtEUR(totIng, 0)}</b><small>${alq.length} de ${R.length} alquilado${R.length === 1 ? '' : 's'}</small></div>
        <div><span>Rentabilidad neta</span><b>${totVM ? fmtPct(totNeto / totVM, 1) : '—'}</b><small>${fmtEUR(totNeto, 0)} al año tras gastos e intereses</small></div>
        <div><span>Os queda al mes</span><b class="${totCash >= 0 ? 'pos' : 'neg'}">${signed(totCash, 0)}</b><small>tras gastos y cuotas</small></div>
      </div>
      ${R.some(o => o.r.pendientes) ? `<div class="banner amber">${icono('alert', 'i-s')} <span>${R.filter(o => o.r.pendientes).map(o => `<b>${esc(o.i.nombre)}</b>: ${o.r.pendientes} mes${o.r.pendientes > 1 ? 'es' : ''} sin cobrar`).join(' · ')}</span></div>` : ''}
      ${R.map(({ i, r }) => tarjetaInversion(i, r)).join('')}`
      : `<div class="card re-vacio"><h3>${icono('building', 'i-s')} Real estate</h3><p class="small muted">Aquí irán los inmuebles de inversión: pisos alquilados, locales, plazas de garaje… Para cada uno: el contrato de alquiler, los cobros mes a mes sacados de vuestros movimientos, los gastos reales, la rentabilidad neta y lo que os queda tras la cuota de la hipoteca.</p>
        <button class="btn primary" data-action="inm-new" data-tipo="inversion">+ Añadir un inmueble de inversión</button></div>`;
  }
  el.innerHTML = `
    <div class="section-head"><div><h2>Inmuebles</h2><div class="small muted">${S.inmuebles.length} inmueble${S.inmuebles.length === 1 ? '' : 's'}${ipvInfo() ? ` · precios de la zona actualizados a ${ipvInfo().ultimo}` : ''}</div></div>
      <button class="btn sm primary" data-action="inm-new" data-tipo="${sec}">+ Inmueble</button></div>
    ${tabs}${cuerpo}`;
  const visibles = sec === 'principal' ? (pr ? [pr] : []) : inmInversion();
  visibles.forEach(i => { const k = S.inmuebles.indexOf(i), x = inmuebleInfo(i); chartEvolInm(`ch-inm-${k}`, evolucionInm(i, x)); chartM2(`ch-m2-${k}`, i); });
  el.querySelectorAll('details[data-inm]').forEach(d => d.addEventListener('toggle', () => { (S.inmAbierto = S.inmAbierto || {})[d.dataset.inm] = d.open; }));
  el.querySelectorAll('details[data-asset]').forEach(d => d.addEventListener('toggle', () => { (S.assetOpen = S.assetOpen || {})[d.dataset.asset] = d.open;
    if (d.open) { const id = d.dataset.asset.replace(/^(inm|re)-/, ''), x = S.inmuebles.find(z => z.id === id); if (x) chartEvolInm(`ch-inm-${S.inmuebles.indexOf(x)}`, evolucionInm(x, inmuebleInfo(x))); } }));
}

function tarjetaInversion(i, r) {
  const { x, K, C, meses } = r, k = S.inmuebles.indexOf(i), key = 're-' + i.id, pts = evolucionInm(i, x);
  const finDias = K && K.hasta ? diasEntre(todayISO(), K.hasta) : null;
  const aniv = K && K.desde ? (() => { let f = todayISO().slice(0, 4) + K.desde.slice(4); if (f < todayISO()) f = (+f.slice(0, 4) + 1) + f.slice(4); return f; })() : null;
  const estado = K ? `<span class="re-chip ok">${icono('key', 'i-s')} Alquilado${K.inquilino ? ` · ${esc(K.inquilino)}` : ''}</span>` : `<span class="re-chip">${icono('pause', 'i-s')} Sin alquilar</span>`;
  const tagI = { cobrado: '<span class="inm-src mov">cobrado</span>', contrato: '<span class="inm-src man">contrato</span>', estimada: '<span class="inm-src">estimada</span>' }[r.fuenteIng];
  const tagF = f => f === 'movimientos' ? '<span class="inm-src mov">tus movimientos</span>' : f === 'póliza' ? '<span class="inm-src pol">póliza</span>' : f === 'libro' ? '<span class="inm-src lib">libro</span>' : f === 'a mano' ? '<span class="inm-src man">a mano</span>' : '<span class="inm-src">sin dato</span>';
  return `<details class="card inm-card asset-d re-card" data-asset="${key}" ${((S.assetOpen || {})[key] ?? true) ? 'open' : ''}>
    <summary class="asset-sum"><div class="inm-ico re-ico">${icono('building')}</div><div class="inm-hn"><h3>${esc(i.nombre)}</h3><div class="re-sumx">${estado}</div></div>
      <div class="asset-mini"><div><span>Valor</span><b>${fmtEUR(x.vm, 0)}</b></div><div><span>Renta</span><b>${K ? fmtEUR(num(K.renta), 0) : '—'}</b></div><div><span>Neta</span><b>${r.netaVM !== null ? fmtPct(r.netaVM, 1) : '—'}</b></div></div>
      <span class="iv-pd-ch" aria-hidden="true">›</span></summary>
    <div class="asset-body">
    <div class="inm-h asset-acts"><div class="inm-acts"><button class="btn sm primary" data-action="re-contrato" data-id="${i.id}">${K ? 'Contrato' : '+ Contrato de alquiler'}</button><button class="btn sm" data-action="inm-gastos" data-id="${i.id}">Gastos</button><button class="btn sm" data-action="inm-refs" data-id="${i.id}">Referencias de valor</button><button class="mini" data-action="inm-edit" data-id="${i.id}" title="Editar">✎</button><button class="mini" data-action="inm-del" data-id="${i.id}" title="Eliminar">🗑</button></div></div>

    <div class="iv-stats dl-tot re-kpi">
      <div><span>Ingresos 12 meses</span><b class="pos">${fmtEUR(r.ingresos, 0)}</b><small>${tagI}</small></div>
      <div><span>Gastos e intereses</span><b class="neg">${fmtEUR(r.gastos + r.intereses, 0)}</b><small>IBI, comunidad, seguro, mantenimiento${r.intereses ? ', hipoteca' : ''}</small></div>
      <div><span>Rentabilidad neta</span><b>${r.netaVM !== null ? fmtPct(r.netaVM, 2) : '—'}</b><small>s/ valor${r.netaCoste !== null ? ` · ${fmtPct(r.netaCoste, 2)} s/ coste` : ''}</small></div>
      <div><span>Os queda al mes</span><b class="${r.cashMes >= 0 ? 'pos' : 'neg'}">${signed(r.cashMes, 0)}</b><small>${x.cuota ? `tras la cuota de ${fmtEUR(x.cuota, 0)}` : 'sin hipoteca'}</small></div>
    </div>

    ${K ? `<div class="inm-sec"><span>Contrato</span><small>${K.desde ? `desde ${fmtDate(K.desde)}` : ''}${K.hasta ? ` · hasta ${fmtDate(K.hasta)}` : ''}</small></div>
      <div class="inm-kv re-kv">
        <div><span>Inquilino</span><b>${esc(K.inquilino || '—')}</b></div><div><span>Renta</span><b>${fmtEUR(num(K.renta))}/mes</b></div>
        <div><span>Cobro</span><b>día ${+K.dia || 5}</b></div><div><span>Fianza</span><b>${num(K.fianza) ? fmtEUR(num(K.fianza), 0) : '—'}</b></div>
        <div><span>Actualización de la renta</span><b>${aniv ? fmtDate(aniv) : '—'}</b></div>
        <div><span>Fin del contrato</span><b class="${finDias !== null && finDias < 90 ? 'warn-t' : ''}">${finDias === null ? 'sin fecha' : finDias < 0 ? 'vencido' : `en ${finDias} días`}</b></div></div>
      <div class="inm-sec"><span>Cobros mes a mes</span><small>${K.cat || K.patron ? 'sacados de vuestros movimientos' : 'elige en el contrato cómo reconocer los cobros'}</small></div>
      <div class="re-meses">${meses.map(m => `<div class="re-m ${m.estado}" title="${ymLabel(m.ym)}: ${m.c ? fmtEUR(m.c) : 'sin cobro'}"><span>${MES_CORTO[+m.ym.slice(5) - 1]}</span><b>${m.estado === 'ok' ? icono('check') : m.estado === 'falta' ? icono('alert') : m.estado === 'parcial' ? '½' : ''}</b><small class="num">${m.c ? fmtNum(m.c, 0) + '€' : ''}</small></div>`).join('')}</div>
      <div class="re-ley small muted"><span><i class="ok"></i>Cobrado</span><span><i class="parcial"></i>A medias</span><span><i class="falta"></i>Falta</span><span><i class="fuera"></i>Sin contrato</span></div>`
      : `<div class="re-sin"><p>Sin contrato de alquiler. Añádelo para llevar los cobros mes a mes, el fin del contrato y la actualización de la renta.${x.renta ? ` Con la renta estimada (${fmtEUR(x.renta, 0)}/mes) la rentabilidad neta sería del ${fmtPct(x.netaVM, 1)}.` : ''}</p></div>`}

    <div class="inm-grid">
      <div class="inm-box"><div class="inm-sec"><span>Gastos reales al año</span><b>${fmtEUR(r.gastos + r.intereses, 0)}</b></div>
        <div class="inm-lines">
          ${C.ds.length ? `<div><span>Intereses de la hipoteca<small>próximos 12 meses</small></span><b>${fmtEUR(C.intAnual, 0)}</b><span class="inm-src mov">préstamo</span></div>` : ''}
          ${C.gastos.map(o => `<div><span>${o.g[1]}<small>${esc(o.det)}</small></span><b>${o.v ? fmtEUR(o.v, 0) : '—'}</b>${tagF(o.fuente)}</div>`).join('')}</div></div>
      <div class="inm-box"><div class="inm-sec"><span>Valor y deuda</span></div>
        <div class="inm-lines">
          <div><span>Valor estimado<small>${x.m2 ? `${fmtNum(x.m2, 0)} m² × €/m² de la zona` : 'valor escrito'}</small></span><b>${fmtEUR(x.vm, 0)}</b><span></span></div>
          <div><span>Coste de compra<small>precio + gastos</small></span><b>${fmtEUR(x.coste, 0)}</b><span></span></div>
          <div><span>Plusvalía</span><b class="${x.plusvalia >= 0 ? 'pos' : 'neg'}">${signed(x.plusvalia, 0)}</b><span></span></div>
          <div><span>Hipoteca pendiente<small>${x.ltv !== null ? `LTV ${fmtPct(x.ltv, 0)}` : ''}</small></span><b>${fmtEUR(x.deuda, 0)}</b><span></span></div>
          <div class="inm-tot"><span>Vuestro</span><b>${fmtEUR(x.neto, 0)}</b><span></span></div></div></div>
    </div>
    ${pts.length >= 2 ? `<div class="inm-sec"><span>Evolución</span><small>valor, hipoteca y lo que ya es vuestro</small></div><div class="chart-box inm-chart"><canvas id="ch-inm-${k}"></canvas></div>` : ''}
    <details class="inm-det" data-inm="m2-${i.id}" ${abiertoInm('m2-' + i.id) ? 'open' : ''}><summary><span>Cómo se calcula el valor</span><small>${x.m2 ? `${fmtNum(x.m2, 0)} m² × ${i.precio_m2_venta ? fmtEUR(i.precio_m2_venta, 0) : '—'}/m²` : 'faltan datos'}</small><span class="iv-pd-ch">›</span></summary>
      <div class="inm-det-b">${bloqueM2(i, x)}</div></details>
    ${bloqueLibroCasa(i)}
    ${segurosDe('inmueble_id', i.id)}
    ${K && K.notas ? `<div class="notes">${esc(K.notas)}</div>` : ''}${i.notas ? `<div class="notes">${esc(i.notas)}</div>` : ''}
  </div></details>`;
}

const FIELDS_CONTRATO = () => [
  { name: 'inquilino', label: 'Inquilino', ph: 'Nombre' }, { name: 'renta', label: 'Renta mensual (€)', type: 'number', step: '0.01', required: true },
  { name: 'dia', label: 'Día de cobro', type: 'int', hint: 'Pasado ese día, si no ha llegado, se marca como «falta»' }, { name: 'fianza', label: 'Fianza (€)', type: 'number' },
  { name: 'desde', label: 'Inicio del contrato', type: 'date' }, { name: 'hasta', label: 'Fin del contrato', type: 'date' },
  { name: 'cat', label: 'Categoría de ingreso del alquiler', type: 'rawselect', full: true, html: v => `<option value="">— Ninguna (usar solo el texto) —</option>${S.categorias.filter(c => c.tipo === 'ingreso').sort(byOrden).map(c => `<option value="${c.id}" ${v === c.id ? 'selected' : ''}>${esc(catName(c.id))}</option>`).join('')}` },
  { name: 'patron', label: 'Texto que aparece en el cobro', ph: 'p. ej. el nombre del inquilino o «ALQUILER PISO»', full: true, hint: 'Sirve para reconocer los cobros en vuestros movimientos. Si dejas la categoría vacía, se usa este texto; si pones las dos, deben cumplirse las dos.' },
  { name: 'notas', label: 'Notas', type: 'textarea', full: true }
];

Object.assign(Actions, {
  'inm-sec': el => { S.inmSec = el.dataset.s; render(); },
  'inm-principal': () => { S.inmSec = 'principal'; anGuardar('inm_principal', null).then(render); },
  'inm-principal-set': async el => { await withSaving(el, () => anGuardar('inm_principal', el.dataset.id), 'Vivienda principal guardada ✓'); render(); },
  're-contrato': el => {
    const i = S.inmuebles.find(x => x.id === el.dataset.id), K = contratoDe(i.id);
    const m = openForm({ title: `Contrato de alquiler · ${i.nombre}`, fields: FIELDS_CONTRATO(), values: K || { renta: num(i.renta_mensual) || '', dia: 5, desde: todayISO() },
      onSubmit: async v => { await guardarContrato(i.id, { inquilino: v.inquilino || '', renta: num(v.renta), dia: +v.dia || 5, fianza: num(v.fianza) || null, desde: v.desde || null, hasta: v.hasta || null, cat: v.cat || '', patron: v.patron || '', notas: v.notas || '' });
        if (num(v.renta) && num(v.renta) !== num(i.renta_mensual)) await DB.update('inmuebles', i.id, { renta_mensual: num(v.renta) }).then(() => reloadTable('inmuebles')).catch(() => {});
        toast('Contrato guardado ✓', 'ok'); render(); } });
    const pie = K && m && m.el ? m.el.querySelector('.actions, .form-actions') : null;
    if (pie) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost danger'; b.textContent = 'Terminar contrato';
      b.onclick = async () => { if (!(await confirmDlg('El inmueble quedará como «sin alquilar». Los cobros ya registrados no se tocan.', 'Terminar'))) return; await guardarContrato(i.id, null); m.close(); render(); };
      pie.prepend(b); }
  }
});

Views.inmuebles = renderInmuebles;
// Al añadir un inmueble desde una sección: si es la vivienda y aún no hay principal, queda como principal
{ const nuevo = Actions['inm-new'];
  Actions['inm-new'] = el => {
    const antes = new Set(S.inmuebles.map(i => i.id)), tipo = el && el.dataset && el.dataset.tipo;
    nuevo(el);
    if (tipo === 'principal' && !inmPrincipalId()) {
      const t = setInterval(async () => { const n = S.inmuebles.find(i => !antes.has(i.id)); if (n) { clearInterval(t); await anGuardar('inm_principal', n.id); render(); } }, 500);
      setTimeout(() => clearInterval(t), 5 * 60000);
    }
  };
}
