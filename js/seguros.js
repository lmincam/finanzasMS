'use strict';
/* =====================================================================
   PESTAÑA · SEGUROS
   ---------------------------------------------------------------------
   Pólizas activas de la familia: coste anual, recibos, vencimientos y
   renovaciones, coberturas y vínculo con vehículos e inmuebles.
   Depende de: datos.js, calculos.js (seguroInfo), ui.js, graficos.js, deudas.js (camposV4, bannerV4)
   ===================================================================== */

/** Pequeño resumen de los seguros vinculados a un vehículo o inmueble (se usa en sus fichas). */
function segurosDe(campo, id) {
  const ss = S.seguros.filter(s => s[campo] === id && s.activo !== false);
  if (!ss.length) return '';
  return `<div class="small" style="margin-top:10px">${ss.map(s => { const x = seguroInfo(s);
    return `🛡️ <b>${esc(s.aseguradora || s.nombre)}</b> · ${fmtEUR(x.prima, 0)}/año${x.venc ? ` · vence ${fmtDate(x.venc)}` : ''}`; }).join('<br>')}</div>`;
}
/** Prima anual de los seguros vinculados a un vehículo (o su gasto_seguro si no hay pólizas registradas). */
const seguroVehiculo = v => { const ss = S.seguros.filter(s => s.vehiculo_id === v.id && s.activo !== false); return ss.length ? sum(ss, 'prima_anual') : num(v.gasto_seguro); };

const SEG_ICO = { vehiculo: 'car', hogar: 'home', salud: 'user', vida: 'users', mascota: 'shield', decesos: 'shield', responsabilidad_civil: 'shield', accidentes: 'buoy', viaje: 'pin', otro: 'shield' };
const nombreTipoSeg = t => String(TIPO_SEGURO[t] || 'Otro').replace(/^\S+\s/, '');
/** Recibos de los próximos 12 meses: [{ ym, total, items: [{ s, importe }] }] según forma de pago y vencimiento. */
function recibosSeguros(infos) {
  return Array.from({ length: 12 }, (_, i) => addMonths(ymOf(todayISO()), i)).map(ym => {
    const items = infos.map(o => { const f = FREQ_PAGO[o.s.forma_pago] || 1, ref = o.x.venc || o.s.fecha_inicio;
      const toca = !ref ? f === 12 : ((((monthsDiff(ymOf(ref) + '-01', ym + '-01') % 12) + 12) % 12) % (12 / f) === 0);
      return toca ? { s: o.s, importe: o.x.recibo } : null; }).filter(Boolean);
    return { ym, total: sum(items, 'importe'), items };
  });
}
/** Qué cubre la póliza frente a lo que protege (vivienda, contenido, vehículo). */
function coberturaSeguro(s) {
  const out = [];
  if (s.tipo === 'hogar' && s.inmueble_id) {
    const i = S.inmuebles.find(z => z.id === s.inmueble_id);
    if (i && num(s.capital_asegurado)) out.push(['Continente', `${fmtEUR(s.capital_asegurado, 0)} · la vivienda vale ${fmtEUR(num(i.valor_mercado), 0)}`, 'El continente es lo que costaría reconstruirla (sin el suelo), no su precio de venta: suele ser bastante menor.']);
    if (typeof coberturaHogar === 'function' && typeof pertOk === 'function' && pertOk()) { const c = coberturaHogar(i ? i.id : s.inmueble_id);
      if (c.repo > 0) out.push(['Contenido', `${fmtEUR(num(s.capital_contenido), 0)} · reponer vuestras cosas costaría ${fmtEUR(c.repo, 0)}`, c.falta > 0 ? `Faltan ${fmtEUR(c.falta, 0)}: en un siniestro te pagarían en proporción.` : 'Cubierto.', c.falta > 0 ? 'neg' : 'pos']); }
  }
  if (s.tipo === 'vehiculo' && s.vehiculo_id && num(s.capital_asegurado)) { const v = S.vehiculos.find(z => z.id === s.vehiculo_id);
    if (v && num(v.valor_actual)) { const d = num(s.capital_asegurado) - num(v.valor_actual);
      out.push(['Valor asegurado', `${fmtEUR(s.capital_asegurado, 0)} · el vehículo vale ${fmtEUR(v.valor_actual, 0)}`, d < -500 ? 'Asegurado por debajo de su valor.' : d > num(v.valor_actual) * 0.25 ? 'Asegurado bastante por encima de su valor: puede que pagues de más.' : 'En línea con su valor.', d < -500 ? 'neg' : '']); } }
  return out;
}

function renderSeguros() {
  const el = $('#tab-seguros');
  if (!S.v4) { el.innerHTML = `<div class="section-head"><h2>Seguros</h2></div>${bannerV4()}`; return; }
  const act = S.seguros.filter(s => s.activo !== false), inact = S.seguros.filter(s => s.activo === false);
  const infos = act.map(s => ({ s, x: seguroInfo(s) }));
  const total = sum(infos, o => o.x.prima);
  const noMens = infos.filter(o => (FREQ_PAGO[o.s.forma_pago] || 1) < 12), mens = infos.filter(o => (FREQ_PAGO[o.s.forma_pago] || 1) === 12);
  const apartar = sum(noMens, o => o.x.prima) / 12, directoMes = sum(mens, o => o.x.recibo);
  const prox = infos.filter(o => o.x.dias !== null && o.x.dias >= 0).sort((a, b) => a.x.dias - b.x.dias), sinVenc = infos.filter(o => !o.x.venc);
  const rec = recibosSeguros(infos), maxRec = Math.max(1, ...rec.map(r => r.total));
  const porTipo = Object.keys(TIPO_SEGURO).map(t => ({ t, items: infos.filter(o => (o.s.tipo || 'otro') === t) })).filter(g => g.items.length);
  el.innerHTML = `
    <div class="section-head"><div><h2>Seguros</h2><div class="small muted">${act.length} póliza${act.length === 1 ? '' : 's'} en vigor${inact.length ? ` · ${inact.length} de baja` : ''}</div></div>
      <button class="btn sm primary" data-action="seg-new">+ Seguro</button></div>
    ${!S.seguros.length ? `<div class="card"><div class="empty">Aún no has añadido ningún seguro.<br><br><button class="btn primary" data-action="seg-new">+ Añadir el primero</button><div class="small muted" style="margin-top:10px">Coche, hogar, vida, salud, mascota, decesos… La app te avisará antes de cada renovación.</div></div></div>` : ''}
    ${act.length ? `<div class="iv-stats dl-tot">
      <div><span>Os cuestan al año</span><b>${fmtEUR(total, 0)}</b><small>${fmtEUR(total / 12, 0)}/mes de media</small></div>
      <div><span>Apartar cada mes</span><b>${fmtEUR(apartar, 0)}</b><small>para los recibos no mensuales${mens.length ? ` · aparte ${fmtEUR(directoMes, 0)}/mes directos` : ''}</small></div>
      <div><span>Próximo vencimiento</span><b>${prox.length ? fmtDate(prox[0].x.venc) : '—'}</b><small>${prox.length ? `${esc(prox[0].s.nombre)} · en ${prox[0].x.dias} días` : sinVenc.length ? 'pon las fechas de vencimiento' : ''}</small></div>
      <div><span>Pólizas</span><b>${act.length}</b><small>${porTipo.map(g => `${g.items.length} ${nombreTipoSeg(g.t).toLowerCase()}`).join(' · ')}</small></div></div>
    <div class="card iv-card seg-cal"><div class="card-head"><div><h3>Calendario de recibos</h3><span class="sub">Próximos 12 meses según la forma de pago y el vencimiento de cada póliza</span></div></div>
      <div class="seg-meses">${rec.map(r => `<div class="seg-m ${r.total ? 'con' : ''}" title="${r.items.map(it => `${esc(it.s.nombre)}: ${fmtEUR(it.importe, 0)}`).join('\n')}"><span>${ymLabel(r.ym, true).replace(' ', '<br>')}</span><i style="height:${r.total ? Math.max(8, r.total / maxRec * 52) : 2}px"></i><b>${r.total ? fmtEUR(r.total, 0) : '—'}</b></div>`).join('')}</div>
      ${sinVenc.length ? `<div class="small warn-t" style="margin-top:8px">${sinVenc.map(o => esc(o.s.nombre)).join(', ')} sin fecha de vencimiento: ${sinVenc.length === 1 ? 'su recibo se supone' : 'sus recibos se suponen'} mensual${sinVenc.length === 1 ? '' : 'es'} o no aparece${sinVenc.length === 1 ? '' : 'n'}. Ponla (✎) para que el calendario y los avisos sean exactos.</div>` : ''}</div>
    <div class="card dl-list">${infos.sort((a, b) => b.x.prima - a.x.prima).map(({ s, x }) => tarjetaSeguro(s, x)).join('')}</div>` : ''}
    ${inact.length ? `<details class="inm-det"><summary><span>Pólizas dadas de baja</span><small>${inact.length}</small><span class="iv-pd-ch">›</span></summary><div class="dl-list">${inact.map(s => tarjetaSeguro(s, seguroInfo(s))).join('')}</div></details>` : ''}`;
  el.querySelectorAll('details[data-asset]').forEach(d => d.addEventListener('toggle', () => { (S.assetOpen = S.assetOpen || {})[d.dataset.asset] = d.open; }));
}
function tarjetaSeguro(s, x) {
  const veh = s.vehiculo_id && S.vehiculos.find(v => v.id === s.vehiculo_id), inm = s.inmueble_id && S.inmuebles.find(i => i.id === s.inmueble_id), cta = s.cuenta_id && cuentaById(s.cuenta_id);
  const urg = x.dias !== null && x.dias <= 45, key = 'seg-' + s.id, cob = coberturaSeguro(s), freq = s.forma_pago || 'anual';
  const vinc = veh ? [{ autocaravana: 'van', moto: 'moto' }[veh.tipo] || 'car', veh.nombre] : inm ? ['home', inm.nombre] : s.asegurado ? ['user', s.asegurado] : null;
  return `<details class="seg-d asset-d ${s.activo === false ? 'off' : ''}" data-asset="${key}" ${(S.assetOpen || {})[key] ? 'open' : ''}>
    <summary class="asset-sum"><div class="dl-ico seg-ico">${icono(SEG_ICO[s.tipo] || 'shield')}</div>
      <div class="inm-hn"><h3>${esc(s.nombre)}${vinc ? `<span class="dl-vinc">${icono(vinc[0])}${esc(vinc[1])}</span>` : ''}${!x.venc && s.activo !== false ? '<span class="asset-al">sin vencimiento</span>' : urg ? `<span class="asset-al">vence en ${x.dias} días</span>` : ''}</h3>
        <div class="small muted">${[nombreTipoSeg(s.tipo), s.aseguradora, s.poliza ? 'póliza ' + s.poliza : ''].filter(Boolean).map(esc).join(' · ')}</div></div>
      <div class="asset-mini"><div><span>Al mes</span><b>${fmtEUR(x.prima / 12, 0)}</b></div><div><span>Al año</span><b>${fmtEUR(x.prima, 0)}</b></div><div><span>Vence</span><b class="${urg ? 'warn-t' : ''}">${x.venc ? fmtDate(x.venc) : '—'}</b></div></div>
      <span class="iv-pd-ch" aria-hidden="true">›</span></summary>
    <div class="asset-body">
      <div class="inm-h asset-acts"><div class="inm-acts"><button class="btn sm" data-action="seg-edit" data-id="${s.id}">✎ Editar</button><button class="mini" data-action="seg-del" data-id="${s.id}" title="Eliminar">🗑</button></div></div>
      <div class="inm-kv">
        <div><span>Prima anual</span><b>${fmtEUR(x.prima)}</b></div>
        ${Math.abs(x.recibo - x.prima) > 0.5 ? `<div><span>Recibo ${freq}</span><b>${fmtEUR(x.recibo)}</b></div>` : `<div><span>Forma de pago</span><b>Un recibo al año</b></div>`}
        <div><span>Vencimiento</span><b class="${urg ? 'warn-t' : ''}">${x.venc ? `${fmtDate(x.venc)}${x.dias !== null && x.dias >= 0 ? `<small> · en ${x.dias} días</small>` : ''}` : '<span class="warn-t">sin fecha</span>'}</b></div>
        <div><span>Renovación</span><b>${s.renovacion_auto === false ? 'Manual: no se renueva sola' : 'Automática'}</b></div>
        ${num(s.capital_asegurado) ? `<div><span>${s.tipo === 'hogar' ? 'Continente' : 'Capital asegurado'}</span><b>${fmtEUR(s.capital_asegurado, 0)}</b></div>` : ''}
        ${s.tipo === 'hogar' && num(s.capital_contenido) ? `<div><span>Contenido</span><b>${fmtEUR(s.capital_contenido, 0)}</b></div>` : ''}
        ${num(s.franquicia) ? `<div><span>Franquicia</span><b>${fmtEUR(s.franquicia, 0)}</b></div>` : ''}
        ${cta ? `<div><span>Se cobra en</span><b>${esc(cta.nombre)}</b></div>` : ''}
      </div>
      ${cob.length ? `<div class="seg-cob">${cob.map(c => `<div><span>${c[0]}</span><b>${c[1]}</b><small class="${c[3] || ''}">${c[2]}</small></div>`).join('')}</div>` : ''}
      ${s.coberturas ? `<div class="seg-txt"><span>Coberturas</span>${esc(s.coberturas)}</div>` : ''}
      ${s.telefono_asistencia ? `<div class="seg-tel">${icono('phone')} Asistencia: <a href="tel:${esc(s.telefono_asistencia.replace(/\s/g, ''))}">${esc(s.telefono_asistencia)}</a></div>` : ''}
      ${s.notas ? `<div class="notes">${esc(s.notas)}</div>` : ''}
    </div></details>`;
}

const FIELDS_SEG = [
  { name: 'tipo', label: 'Tipo', type: 'select', options: Object.entries(TIPO_SEGURO).map(([v, l]) => ({ v, l })) },
  { name: 'nombre', label: 'Nombre', required: true, ph: 'Ej: Seguro coche todo riesgo' },
  { name: 'aseguradora', label: 'Aseguradora' }, { name: 'poliza', label: 'Nº de póliza' },
  { name: 'tomador', label: 'Tomador' }, { name: 'asegurado', label: 'Asegurado / bien', ph: 'Persona, mascota…', cls: 'sg sg-salud sg-vida sg-mascota sg-decesos sg-accidentes sg-viaje sg-otro' },
  { name: 'vehiculo_id', label: 'Vehículo asegurado', cls: 'sg sg-vehiculo', type: 'select', options: () => [{ v: '', l: '— Ninguno —' }].concat(S.vehiculos.map(v => ({ v: v.id, l: v.nombre }))) },
  { name: 'inmueble_id', label: 'Vivienda asegurada', cls: 'sg sg-hogar', type: 'select', options: () => [{ v: '', l: '— Ninguno —' }].concat(S.inmuebles.map(i => ({ v: i.id, l: i.nombre }))) },
  { name: 'prima_anual', label: 'Prima anual total (€)', type: 'number', required: true },
  { name: 'forma_pago', label: 'Forma de pago', type: 'select', options: Object.keys(FREQ_PAGO).map(k => ({ v: k, l: k[0].toUpperCase() + k.slice(1) })) },
  { name: 'fecha_inicio', label: 'Fecha de alta', type: 'date' }, { name: 'fecha_vencimiento', label: 'Fecha de vencimiento / renovación', type: 'date' },
  { name: 'capital_asegurado', label: 'Capital asegurado (€)', type: 'number', cls: 'sg sg-vehiculo sg-hogar sg-vida sg-decesos sg-responsabilidad_civil sg-accidentes sg-otro' }, { name: 'franquicia', label: 'Franquicia (€)', type: 'number', cls: 'sg sg-vehiculo sg-hogar sg-salud sg-mascota sg-responsabilidad_civil sg-otro' },
  { name: 'capital_contenido', label: 'Capital de contenido (€)', type: 'number', cls: 'v12 sg sg-hogar', hint: 'Lo que cubre de muebles, aparatos y enseres' },
  { name: 'telefono_asistencia', label: 'Teléfono de asistencia', type: 'tel' },
  { name: 'cuenta_id', label: 'Cuenta de cargo', type: 'rawselect', html: v => accOpts(v, { empty: '— Sin indicar —' }) },
  { name: 'coberturas', label: 'Coberturas principales', type: 'textarea', full: true, ph: 'Todo riesgo con franquicia, asistencia en viaje, lunas…' },
  { name: 'renovacion_auto', label: 'Se renueva automáticamente', type: 'checkbox', def: true },
  { name: 'activo', label: 'Póliza en vigor', type: 'checkbox', def: true },
  { name: 'notas', label: 'Notas', type: 'textarea', full: true }
];
const limpiarSeg = v => {
  const t = v.tipo, vale = n => { const f = FIELDS_SEG.find(x => x.name === n); return !f || !(f.cls || '').includes('sg ') || f.cls.split(' ').includes('sg-' + t); };
  const out = { ...v, vehiculo_id: v.vehiculo_id || null, inmueble_id: v.inmueble_id || null, cuenta_id: v.cuenta_id || null, prima_anual: v.prima_anual || 0 };
  // Lo que no corresponde al tipo elegido se vacía (p. ej. el contenido en un seguro de coche)
  for (const n of ['asegurado', 'vehiculo_id', 'inmueble_id', 'capital_asegurado', 'franquicia', 'capital_contenido']) if (n in out && !vale(n)) out[n] = null;
  return out;
};
/** Textos de cada tipo de seguro: el formulario se adapta al tipo elegido. */
const SEG_TXT = {
  vehiculo: { nombre: 'Ej: Coche todo riesgo con franquicia', capital: 'Valor asegurado del vehículo (€)', cob: 'Todo riesgo con franquicia, asistencia en viaje, lunas…' },
  hogar: { nombre: 'Ej: Hogar vivienda habitual', capital: 'Continente: la vivienda (€)', cob: 'Daños por agua, robo, responsabilidad civil, asistencia 24 h…' },
  salud: { nombre: 'Ej: Salud familiar', aseg: 'Quiénes están cubiertos', asegPh: 'Ej: los cuatro de la familia', cob: 'Cuadro médico, copagos, dental…' },
  vida: { nombre: 'Ej: Vida vinculado a la hipoteca', aseg: 'Persona asegurada', capital: 'Capital en caso de fallecimiento (€)', cob: 'Fallecimiento, invalidez absoluta…' },
  mascota: { nombre: 'Ej: Seguro del perro', aseg: 'Mascota', asegPh: 'Nombre y especie', cob: 'Responsabilidad civil, veterinario…' },
  decesos: { nombre: 'Ej: Decesos familiar', aseg: 'Personas cubiertas', capital: 'Capital del servicio (€)', cob: 'Servicio funerario, traslado…' },
  responsabilidad_civil: { nombre: 'Ej: RC familiar', capital: 'Límite de cobertura (€)', cob: 'Daños a terceros…' },
  accidentes: { nombre: 'Ej: Accidentes personales', aseg: 'Persona asegurada', capital: 'Capital asegurado (€)', cob: 'Fallecimiento o invalidez por accidente…' },
  viaje: { nombre: 'Ej: Seguro de viaje anual', aseg: 'Viajeros cubiertos', cob: 'Asistencia médica, cancelación, equipaje…' },
  otro: { nombre: 'Nombre del seguro', aseg: 'Asegurado / bien', capital: 'Capital asegurado (€)', cob: 'Coberturas principales' }
};
function adaptarFormSeg(md) {
  const form = md.el.querySelector('form') || md.el, sel = form.querySelector('[name="tipo"]'); if (!sel) return;
  const setLabel = (n, t) => { const i = form.querySelector(`[name="${n}"]`); const l = i && form.querySelector(`label[for="${i.id}"]`); if (l && t) l.textContent = t; };
  const ajustar = () => {
    const t = sel.value, T = SEG_TXT[t] || SEG_TXT.otro;
    form.querySelectorAll('.sg').forEach(w => { w.style.display = w.classList.contains('sg-' + t) ? '' : 'none'; });
    setLabel('capital_asegurado', T.capital || 'Capital asegurado (€)'); setLabel('asegurado', T.aseg || 'Asegurado / bien');
    const ph = (n, v) => { const i = form.querySelector(`[name="${n}"]`); if (i && v) i.placeholder = v; };
    ph('nombre', T.nombre); ph('asegurado', T.asegPh || ''); ph('coberturas', T.cob);
  };
  sel.addEventListener('change', ajustar); ajustar();
}

Views.seguros = renderSeguros;

Object.assign(Actions, {
  'seg-new': () => adaptarFormSeg(openForm({ title: 'Nuevo seguro', fields: camposV4(FIELDS_SEG), values: { tipo: 'vehiculo', forma_pago: 'anual', renovacion_auto: true, activo: true }, onSubmit: v => saveEntity('seguros', null, limpiarSeg(v)) })),
  'seg-edit': el => { const s = S.seguros.find(x => x.id === el.dataset.id); adaptarFormSeg(openForm({ title: 'Editar seguro', fields: camposV4(FIELDS_SEG), values: s, onSubmit: v => saveEntity('seguros', s.id, limpiarSeg(v)) })); },
  'seg-del': async el => {
    const s = S.seguros.find(x => x.id === el.dataset.id);
    if (!(await confirmDlg(`¿Eliminar <b>${esc(s.nombre)}</b>?<br><span class="small">Si solo la has dado de baja, mejor edítala y desmarca “Póliza en vigor” para conservar el histórico.</span>`, 'Eliminar'))) return;
    await withSaving(null, async () => { await DB.remove('seguros', s.id); await reloadTable('seguros'); }, 'Seguro eliminado'); render();
  }
});
