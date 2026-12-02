/* =====================================================================
   Vencimientos: calendario único de todo lo que caduca, renueva o hay que pagar
   - Automáticos: seguros (renovación), ITV y revisiones de vehículos,
     garantías, partidas previstas, fin de préstamos, metas con fecha.
   - Propios: los que añadáis a mano (fin de permanencia de la luz, IBI,
     revisión del tipo de la hipoteca…), guardados en ajustes 'vencimientos'.
   - Exportables al calendario del iPhone (.ics) con aviso previo.
   ===================================================================== */

const VENC_TIPOS = { seguro: ['shield', 'Seguros'], vehiculo: ['car', 'Vehículos'], garantia: ['receipt', 'Garantías'], pago: ['coin', 'Pagos previstos'], prestamo: ['bank', 'Préstamos'], meta: ['target', 'Metas'], casa: ['home', 'Casa'], prestado: ['users', 'Os deben'], propio: ['pin', 'Propios'] };
/** Pestaña donde se gestiona cada tipo automático (al pulsar la fila se va allí). */
const VENC_TAB = { vehiculo: 'vehiculos', garantia: 'pertenencias', prestamo: 'deudas', meta: 'planificacion', pago: 'planificacion', casa: 'inmuebles', prestado: 'prestados' };
const VENC_AVISO_DEF = 30;

const vencPropios = () => { const r = (S.ajustesRows || []).find(x => x.clave === 'vencimientos'); return (r && Array.isArray(r.valor) ? r.valor : []); };
async function guardarVencPropios(lista) {
  await DB.upsert('ajustes', { clave: 'vencimientos', valor: lista, updated_at: new Date().toISOString() }, 'clave');
  S.ajustesRows = (S.ajustesRows || []).filter(x => x.clave !== 'vencimientos').concat([{ clave: 'vencimientos', valor: lista }]);
}
/** Siguiente fecha >= hoy de algo que se repite cada `meses` (0 = no se repite). */
function proximaFecha(f, meses, hoy) {
  if (!f) return null; if (!(meses > 0)) return f;
  let x = f; for (let k = 0; k < 600 && x < hoy; k++) { const [y, m, d] = x.split('-').map(Number), ym = addMonths(`${y}-${pad(m)}`, meses), [Y, M] = ym.split('-').map(Number); x = `${ym}-${pad(Math.min(+f.slice(8, 10), daysInMonth(Y, M)))}`; void d; }
  return x;
}

/** Todos los vencimientos desde hace 30 días hasta dentro de `diasMax`. */
function listaVencimientos(diasMax = 400) {
  const hoy = todayISO(), desde = addDias(hoy, -30), hasta = addDias(hoy, diasMax), out = [];
  const add = (o) => { if (o.fecha && o.fecha >= desde && o.fecha <= hasta) out.push({ aviso: VENC_AVISO_DEF, ...o, dias: diasEntre(hoy, o.fecha) }); };
  for (const s of (S.seguros || []).filter(x => x.activo !== false)) {
    const x = seguroInfo(s);
    add({ tipo: 'seguro', fecha: x.venc, titulo: `Renovación seguro ${s.nombre || s.aseguradora || ''}`.trim(), detalle: `${s.aseguradora ? s.aseguradora + ' · ' : ''}prima ${fmtEUR(x.prima)}/año${s.renovacion_auto === false ? ' · no se renueva sola' : ''}`, importe: x.prima, accion: { a: 'seg-edit', id: s.id } });
  }
  for (const m of (S.mantenimientos || [])) {
    if (!m.proxima_fecha) continue;
    const v = (S.vehiculos || []).find(x => x.id === m.vehiculo_id);
    const nuevo = (S.mantenimientos || []).some(o => o !== m && o.vehiculo_id === m.vehiculo_id && o.tipo === m.tipo && o.fecha > m.fecha);
    if (nuevo) continue; // ya se hizo una posterior
    const pasada = m.proxima_fecha < hoy;
    add({ tipo: 'vehiculo', fecha: m.proxima_fecha, titulo: `${m.tipo === 'itv' ? 'ITV' : m.tipo === 'revision' ? 'Revisión' : (m.descripcion || 'Mantenimiento')} · ${v ? v.nombre : 'vehículo'}`,
      detalle: pasada ? '¿Ya está hecha? Anótala en el libro del vehículo y saldrá la siguiente'
        : [m.proximo_km ? `o a los ${fmtNum(num(m.proximo_km), 0)} km` : '', m.fecha ? `la última, el ${fmtDate(m.fecha)}` : ''].filter(Boolean).join(' · ') });
  }
  for (const p of (S.pertenencias || [])) {
    const g = garantiaDe(p); if (!g) continue;
    add({ tipo: 'garantia', fecha: g, titulo: `Fin de garantía · ${p.nombre}`, detalle: 'Si falla algo, reclama antes de esta fecha', aviso: 60 });
  }
  for (const p of (S.partidas_previstas || []).filter(x => x.activa !== false && x.tipo !== 'ingreso')) {
    let f = proximaFecha(p.fecha_inicio, num(p.frecuencia_meses), hoy);
    for (let k = 0; f && k < 12 && f <= hasta && (!p.fecha_fin || f <= p.fecha_fin); k++) {
      add({ tipo: 'pago', fecha: f, titulo: p.concepto, detalle: 'Partida prevista', importe: num(p.importe), aviso: 15 });
      if (!(num(p.frecuencia_meses) > 0) || num(p.frecuencia_meses) < 3) break; // los mensuales no llenan el calendario
      f = proximaFecha(addDias(f, 1), num(p.frecuencia_meses), addDias(f, 1));
    }
  }
  for (const d of (S.deudas || []).filter(x => x.activa !== false)) {
    const I = deudaInfo(d); if (!I.fin) continue;
    add({ tipo: 'prestamo', fecha: `${I.fin}-${pad(Math.min(I.dVto || 1, 28))}`, titulo: `Última cuota · ${d.nombre}`, detalle: `Quedan ${I.restantes} cuotas`, aviso: 60 });
  }
  if (typeof proximasCasa === 'function') for (const i of (S.inmuebles || [])) for (const x of proximasCasa(i.id))
    add({ tipo: 'casa', fecha: x.proxima, titulo: `${CASA_TIPOS[x.tipo] || 'Revisión'} · ${i.nombre}`, detalle: x.proxima < hoy ? '¿Ya está hecha? Anótala en el libro de la casa' : `la última, el ${fmtDate(x.fecha)}${x.empresa ? ' · ' + x.empresa : ''}`, importe: num(x.coste) || null });
  if (typeof prestadosInfo === 'function') for (const p of prestadosInfo().filter(x => !x.devueltoOK && x.prevista))
    add({ tipo: 'prestado', fecha: p.prevista, titulo: `${p.persona} os devuelve`, detalle: [`${fmtEUR(p.pendiente, 0)} pendientes`, p.concepto].filter(Boolean).join(' · '), aviso: 7 });
  for (const m of (S.metas || [])) if (m.fecha_objetivo) add({ tipo: 'meta', fecha: m.fecha_objetivo, titulo: `Meta: ${m.nombre}`, detalle: m.importe_objetivo ? `Objetivo ${fmtEUR(num(m.importe_objetivo))}` : '' });
  vencPropios().forEach((v, i) => {
    const f = proximaFecha(v.fecha, num(v.repetir_meses), v.fecha < desde ? hoy : v.fecha < hoy ? v.fecha : hoy);
    add({ tipo: 'propio', fecha: f, titulo: v.titulo, detalle: v.notas || (num(v.repetir_meses) ? `Se repite cada ${v.repetir_meses === 12 ? 'año' : v.repetir_meses + ' meses'}` : ''), importe: num(v.importe) || null, aviso: num(v.aviso) || VENC_AVISO_DEF, idx: i });
  });
  return out.sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);
}

function renderVencimientos() {
  const el = $('#tab-vencimientos'); if (!el) return;
  const filtro = S.vencFiltro || '', todos = listaVencimientos(), L = todos.filter(v => !filtro || v.tipo === filtro);
  const futuros = todos.filter(v => v.dias >= 0), prox30 = futuros.filter(v => v.dias <= 30), pasados = todos.filter(v => v.dias < 0);
  const con90 = futuros.filter(v => v.dias <= 90 && v.importe), importe90 = sum(con90, 'importe');
  const caro = futuros.filter(v => v.importe).sort((a, b) => b.importe - a.importe)[0];
  const sinFecha = (S.seguros || []).filter(s => s.activo !== false && !seguroInfo(s).venc);
  const cuandoTxt = d => d < 0 ? `hace ${-d} d` : d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} d`;
  const grupos = {};
  for (const v of L) { const k = v.dias < 0 ? 'pasado' : v.fecha.slice(0, 7); (grupos[k] = grupos[k] || []).push(v); }
  const fila = v => {
    const cls = v.dias < 0 ? 'vz-pasado' : v.dias <= 15 ? 'vz-ya' : v.dias <= (v.aviso || 30) ? 'vz-pronto' : '';
    const act = v.accion ? `data-action="${v.accion.a}" data-id="${v.accion.id}"` : v.tipo === 'propio' ? `data-action="venc-edit" data-i="${v.idx}"` : VENC_TAB[v.tipo] ? `data-action="tab" data-tab="${VENC_TAB[v.tipo]}"` : '';
    return `<div class="vz-row ${cls}" ${act} ${act ? 'role="button" tabindex="0"' : ''}>
      <div class="vz-fecha"><b>${+v.fecha.slice(8, 10)}</b><span>${MES_CORTO[+v.fecha.slice(5, 7) - 1]}</span></div>
      <span class="vz-ico">${icono(VENC_TIPOS[v.tipo][0])}</span>
      <div class="vz-main"><div class="vz-t">${esc(v.titulo)}</div>${v.detalle ? `<div class="vz-d">${esc(v.detalle)}</div>` : ''}</div>
      <div class="vz-r">${v.importe ? `<b>${fmtEUR(v.importe)}</b>` : ''}<span class="vz-c">${cuandoTxt(v.dias)}</span></div></div>`;
  };
  const chips = [['', 'Todos', todos.length], ...Object.entries(VENC_TIPOS).map(([k, [ico, l]]) => [k, `${icono(ico, 'i-s')} ${l}`, todos.filter(v => v.tipo === k).length]).filter(x => x[2])];
  el.innerHTML = `<div class="section-head"><div><h2>Vencimientos</h2><div class="sub">Todo lo que caduca, se renueva o hay que pagar, en un solo sitio</div></div>
      <div class="btn-row"><button class="btn sm" data-action="venc-ics" ${futuros.length ? '' : 'disabled'}>${icono('calendar', 'i-s')} Al calendario del iPhone</button><button class="btn sm primary" data-action="venc-new">+ Vencimiento</button></div></div>
    <div class="iv-stats dl-tot vz-stats">
      <div><span>Próximos 30 días</span><b class="${prox30.some(v => v.dias <= 15) ? 'neg' : prox30.length ? 'warn-t' : 'pos'}">${prox30.length || 'Nada'}</b><small>${prox30[0] ? `${esc(prox30[0].titulo)} · ${cuandoTxt(prox30[0].dias)}` : 'nada urgente'}</small></div>
      <div><span>A pagar en 90 días</span><b>${fmtEUR(importe90, 0)}</b><small>${con90.length ? `${con90.length} ${con90.length === 1 ? 'pago' : 'pagos'} con importe conocido` : 'ningún pago con importe'}</small></div>
      <div><span>Por confirmar</span><b class="${pasados.length ? 'neg' : 'pos'}">${pasados.length || 'Nada'}</b><small>${pasados.length ? 'vencidos en los últimos 30 días: ¿están hechos?' : 'todo al día'}</small></div>
      <div><span>El pago más grande</span><b>${caro ? fmtEUR(caro.importe, 0) : '—'}</b><small>${caro ? `${esc(caro.titulo)} · ${fmtDate(caro.fecha)}` : 'en los próximos 12 meses'}</small></div>
    </div>
    ${sinFecha.length ? `<div class="banner amber vz-falta">${icono('alert', 'i-s')} <span>${sinFecha.length === 1 ? `El seguro <b>${esc(sinFecha[0].nombre || sinFecha[0].aseguradora || '')}</b> no tiene` : `${sinFecha.length} seguros no tienen`} fecha de vencimiento, así que no aparece${sinFecha.length === 1 ? '' : 'n'} aquí ni en la previsión.</span> <button class="btn sm" data-action="tab" data-tab="seguros">Completar</button></div>` : ''}
    <div class="vz-chips">${chips.map(([k, l, n]) => `<button class="chip${filtro === k ? ' on' : ''}" data-action="venc-filtro" data-k="${k}">${l} <span>${n}</span></button>`).join('')}</div>
    ${L.length ? Object.entries(grupos).map(([k, xs]) => `<div class="card vz-mes${k === 'pasado' ? ' vz-pas' : ''}"><div class="card-head"><h3>${k === 'pasado' ? 'Vencidos en los últimos 30 días' : ymLabel(k)}</h3>${k === 'pasado' ? '<span class="sub">Comprueba que estén hechos</span>' : sum(xs.filter(x => x.importe), 'importe') ? `<span class="sub">${fmtEUR(sum(xs.filter(x => x.importe), 'importe'), 0)}</span>` : ''}</div>${xs.map(fila).join('')}</div>`).join('')
      : `<div class="card"><div class="empty">No hay vencimientos${filtro ? ' de este tipo' : ''} en los próximos 12 meses.<br><br>Se rellenan solos con vuestros seguros, revisiones e ITV de los vehículos, garantías, préstamos y metas. Añade a mano lo demás: fin de permanencia de la luz o internet, IBI, revisión del tipo de la hipoteca, DNI, pasaporte…</div></div>`}`;
}
Views.vencimientos = renderVencimientos;

const FIELDS_VENC = [
  { name: 'titulo', label: 'Qué vence', required: true, ph: 'p. ej. Fin permanencia fibra, IBI, Renovar DNI' },
  { name: 'fecha', label: 'Fecha', type: 'date', required: true },
  { name: 'repetir_meses', label: 'Se repite', type: 'select', options: [{ v: '0', l: 'No se repite' }, { v: '12', l: 'Cada año' }, { v: '6', l: 'Cada 6 meses' }, { v: '3', l: 'Cada 3 meses' }, { v: '1', l: 'Cada mes' }, { v: '24', l: 'Cada 2 años' }, { v: '60', l: 'Cada 5 años' }, { v: '120', l: 'Cada 10 años' }] },
  { name: 'importe', label: 'Importe (opcional)', type: 'number', step: '0.01' },
  { name: 'aviso', label: 'Avisar con antelación (días)', type: 'number', def: 30 },
  { name: 'notas', label: 'Notas', type: 'textarea', full: true },
];
async function guardarVenc(i, v) {
  const lista = vencPropios().slice(), row = { titulo: v.titulo, fecha: v.fecha, repetir_meses: num(v.repetir_meses), importe: num(v.importe) || null, aviso: num(v.aviso) || VENC_AVISO_DEF, notas: v.notas || '' };
  if (i === null) lista.push(row); else lista[i] = row;
  await guardarVencPropios(lista); toast('Vencimiento guardado ✓', 'ok'); render();
}

/** Fichero .ics (iCalendar) con cada vencimiento futuro como evento de día completo y una alarma previa. */
function vencimientosICS() {
  const hoy = todayISO(), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const esc2 = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const fold = l => { const o = []; let s = l; while (s.length > 72) { o.push(s.slice(0, 72)); s = ' ' + s.slice(72); } o.push(s); return o.join('\r\n'); };
  const ev = listaVencimientos().filter(v => v.dias >= 0).map(v => {
    const d = v.fecha.replace(/-/g, ''), d2 = addDias(v.fecha, 1).replace(/-/g, '');
    const uid = `${v.tipo}-${d}-${normCatV(v.titulo)}@fimisan`;
    return ['BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${d2}`, fold(`SUMMARY:${esc2(v.titulo)}`),
      fold(`DESCRIPTION:${esc2([v.detalle, v.importe ? fmtEUR(v.importe) : ''].filter(Boolean).join(' · '))}`),
      'BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc2(v.titulo)}`), `TRIGGER:-P${Math.max(1, v.aviso || VENC_AVISO_DEF)}D`, 'END:VALARM',
      'BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc2(v.titulo)}`), 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT'].join('\r\n');
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FIMISAN//Vencimientos//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Vencimientos FIMISAN', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
const normCatV = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40);

Object.assign(Actions, {
  'venc-filtro': el => { S.vencFiltro = el.dataset.k || ''; render(); },
  'venc-new': () => openForm({ title: 'Nuevo vencimiento', fields: FIELDS_VENC, values: { repetir_meses: '12', aviso: VENC_AVISO_DEF }, onSubmit: v => guardarVenc(null, v) }),
  'venc-edit': el => {
    const i = +el.dataset.i, v = vencPropios()[i]; if (!v) return;
    const m = openForm({ title: 'Editar vencimiento', fields: FIELDS_VENC, values: { ...v, repetir_meses: String(v.repetir_meses || 0) }, onSubmit: x => guardarVenc(i, x) });
    const pie = m && m.el ? m.el.querySelector('.actions, .form-actions') : null;
    if (pie) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost danger'; b.textContent = 'Eliminar';
      b.onclick = async () => { if (!(await confirmDlg(`¿Eliminar <b>${esc(v.titulo)}</b>?`, 'Eliminar'))) return; const l = vencPropios().slice(); l.splice(i, 1); await guardarVencPropios(l); m.close(); render(); };
      pie.prepend(b); }
  },
  'venc-ics': async () => {
    const txt = vencimientosICS(), nombre = 'vencimientos-fimisan.ics', file = new File([txt], nombre, { type: 'text/calendar' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Vencimientos' }); return; } }
    catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Calendario descargado: ábrelo y pulsa «Añadir todo» ✓', 'ok', 6000);
  },
});
