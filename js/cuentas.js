'use strict';
/* =====================================================================
   PESTAÑA · CUENTAS Y MOVIMIENTOS
   ---------------------------------------------------------------------
   Cuentas operativas, listado de movimientos, registro rápido y edición.
   Depende de: datos.js, calculos.js, ui.js, importador.js
   ===================================================================== */

const FIELDS_CUENTA = [
  { name: 'nombre', label: 'Nombre', required: true }, { name: 'entidad', label: 'Entidad', ph: 'Unicaja, MyInvestor…' },
  { name: 'tipo', label: 'Tipo', type: 'select', options: [{ v: 'corriente', l: 'Corriente (operativa)' }, { v: 'ahorro', l: 'Ahorro / fondo de emergencia' }, { v: 'efectivo', l: 'Efectivo' }, { v: 'inversion', l: 'Inversión' }] },
  { name: 'color', label: 'Color', type: 'color' },
  { name: 'saldo_inicial', label: 'Saldo de partida (€)', type: 'number', hint: 'Saldo real a cierre del día indicado' }, { name: 'fecha_saldo_inicial', label: 'Fecha del saldo', type: 'date' },
  { name: 'activa', label: 'Cuenta activa', type: 'checkbox', def: true }
];

function abrirMenuCuenta(id) {
  const c = cuentaById(id); if (!c) return; const inv = c.tipo === 'inversion';
  const saldo = Calc.valor(c), k = conciliacionDe(c.id);
  // Este mes (de nómina): lo que entró y salió de la cuenta, y su último movimiento
  const ym = mesActual(), movs = S.movimientos.filter(m => m.cuenta_id === c.id);
  const delMes = movs.filter(m => mesDe(m) === ym), entra = sum(delMes.filter(m => num(m.importe) > 0), 'importe'), sale = -sum(delMes.filter(m => num(m.importe) < 0), 'importe');
  const ult = movs.reduce((x, m) => !x || m.fecha > x.fecha ? m : x, null);
  const cuadra = k && Math.abs(num(k.dif)) < 0.01;
  const estado = k ? `<span class="am-est ${cuadra ? 'ok' : 'warn'}">${icono(cuadra ? 'check' : 'alert', 'i-s')}${cuadra ? 'Cuadra con el banco' : `Descuadre de ${signed(num(k.dif))}`} · ${fmtDate(k.fecha)}</span>`
    : `<span class="am-est">${icono('alert', 'i-s')}Sin conciliar todavía</span>`;
  const op = (a, ic, t, sub, cls = '') => `<button class="mm-it mm-r am-op ${cls}" data-op="${a}"><span class="mm-ic">${icono(ic)}</span><span class="mm-tx"><b>${t}</b><span>${sub}</span></span><span class="mm-ch">${icono('chev')}</span></button>`;
  const md = modal(`<div class="am">
    <div class="am-hero" style="--acc:${esc(c.color || '#1e3a5f')}">${logoCuenta(c)}
      <div class="am-n">${esc(c.nombre)}</div><div class="am-t">${esc(nombreEntidad(c))}${nombreEntidad(c) ? ' · ' : ''}${TIPO_CUENTA[c.tipo] || c.tipo}${c.activa === false ? ' · archivada' : ''}</div>
      <div class="am-s num ${saldo < 0 ? 'neg' : ''}">${fmtEUR(saldo)}</div>${estado}</div>
    ${inv ? '' : `<div class="iv-stats dl-tot c3 am-stats"><div><span>Entra este mes</span><b class="pos">${fmtEUR(entra, 0)}</b></div><div><span>Sale este mes</span><b class="neg">${fmtEUR(sale, 0)}</b></div>
      <div><span>Último apunte</span><b>${ult ? fmtDate(ult.fecha).slice(0, 5) : '—'}</b></div></div>`}
    ${(fuera => fuera.length ? `<div class="acc-det warn acc-fuera"><b>${icono('alert', 'i-s')} ${fuera.length} movimiento${fuera.length > 1 ? 's' : ''} no suma${fuera.length > 1 ? 'n' : ''} al saldo</b>
      <div class="small" style="margin:4px 0 8px">Los apuntaste después de conciliar la cuenta (el ${fmtDate(k ? k.fecha : c.fecha_saldo_inicial)}), pero con una fecha anterior, así que la app entiende que el saldo que diste ya los incluía. Si no los incluía (un reajuste, algo que apuntaste tarde), haz que cuenten:</div>
      ${fuera.map(m => `<div class="acc-fuera-r"><span>${fmtDate(m.fecha).slice(0, 5)} · ${esc(m.concepto || '—')}</span><b class="${num(m.importe) < 0 ? 'neg' : 'pos'}">${fmtEUR(num(m.importe))}</b></div>`).join('')}
      <button class="btn sm" data-op="cuenta-contar-fuera" style="margin-top:8px">Que cuenten en el saldo (${signed(sum(fuera, 'importe'))})</button></div>` : '')(S.movimientos.filter(m => m.cuenta_id === c.id && Calc.fueraDeSaldo(m)))}
    ${resumenAnualidades(c)}
    <div class="am-ops">
      ${inv ? op('cuenta-valor', 'scale', 'Conciliar valor', 'Pon el valor que marca el bróker') : op('cuenta-conciliar', 'bank', 'Conciliar saldo', 'Pon el saldo que marca el banco y se cuadra')}
      ${op('mov-filtrar-cuenta', 'list', 'Ver sus movimientos', `${movs.length} en total`)}
      ${op('cuenta-edit', 'edit', 'Editar cuenta', 'Nombre, entidad, tipo, saldo inicial…')}
      ${op('cuenta-del', 'trash', 'Eliminar', 'Borra la cuenta y sus movimientos', 'am-del')}
    </div></div>`);
  md.el.classList.add('am-modal');
  md.el.addEventListener('click', async e => { if (e.target.closest('[data-action="anual-ver"]')) { md.close(); return; } const b = e.target.closest('[data-op]'); if (!b) return; md.close();
    if (b.dataset.op === 'cuenta-contar-fuera') {
      const fuera = S.movimientos.filter(m => m.cuenta_id === id && Calc.fueraDeSaldo(m)), c2 = cuentaById(id);
      // Se suman al saldo de partida: el saldo pasa a incluirlos sin tocar la fecha de conciliación
      await withSaving(null, () => saveEntity('cuentas', id, { saldo_inicial: round2(num(c2.saldo_inicial) + sum(fuera, 'importe')), ...(S.v7 ? { saldo_actualizado: new Date().toISOString() } : {}) }), 'Saldo corregido');
      render(); return;
    }
    if (b.dataset.op === 'mov-filtrar-cuenta') { S.movFilter.cuenta = id; S.movLimit = 150; renderCuentas(); const l = $('.mv-head'); if (l) l.scrollIntoView({ behavior: 'smooth' }); return; }
    Actions[b.dataset.op]({ dataset: { id } }); });
}
Actions['cuenta-menu'] = el => abrirMenuCuenta(el.dataset.id);
/* ---------- Logo de la entidad de cada cuenta ---------- */
const ENTIDADES = [[/unicaja/, 'unicaja.es'], [/myinvestor|my investor/, 'myinvestor.es'], [/trade ?republic/, 'traderepublic.com'], [/bbva/, 'bbva.es'],
  [/santander/, 'bancosantander.es'], [/caixa ?bank|la caixa/, 'caixabank.es'], [/imagin/, 'imagin.com'], [/\bing\b/, 'ing.es'], [/openbank/, 'openbank.es'],
  [/bankinter/, 'bankinter.com'], [/sabadell/, 'bancsabadell.com'], [/revolut/, 'revolut.com'], [/\bn26\b/, 'n26.com'], [/abanca/, 'abanca.com'],
  [/kutxa/, 'kutxabank.es'], [/ibercaja/, 'ibercaja.es'], [/cajamar/, 'cajamar.es'], [/caja ?rural|ruralvia/, 'ruralvia.com'], [/evo/, 'evobanco.com'],
  [/indexa/, 'indexacapital.com'], [/finizens/, 'finizens.com'], [/degiro/, 'degiro.es'], [/interactive brokers|\bibkr\b/, 'interactivebrokers.com'],
  [/\bwise\b/, 'wise.com'], [/paypal/, 'paypal.com'], [/renta ?4/, 'r4.com'], [/selfbank|self bank/, 'selfbank.es'], [/inversis/, 'inversis.com'], [/mapfre/, 'mapfre.es']];
// Si la cuenta no tiene entidad escrita, se deduce por su nombre (las de la familia)
const ENTIDAD_POR_NOMBRE = [[/principal/, 'unicaja.es'], [/emergencia|anualidad/, 'myinvestor.es']];
function webEntidad(c) {
  const e = normText(c.entidad || ''), n = normText(c.nombre || '');
  for (const [re, web] of ENTIDADES) if (e && re.test(e)) return web;
  for (const [re, web] of ENTIDAD_POR_NOMBRE) if (re.test(n)) return web;
  for (const [re, web] of ENTIDADES) if (re.test(n)) return web;
  return null;
}
const HUCHA = '<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="31" cy="36" rx="21" ry="16" fill="#f9a8d4"/><path d="M17 26l-3-9 9 5z" fill="#f472b6"/><rect x="20" y="47" width="6" height="9" rx="2" fill="#f472b6"/><rect x="36" y="47" width="6" height="9" rx="2" fill="#f472b6"/><ellipse cx="52" cy="37" rx="6" ry="5" fill="#f472b6"/><circle cx="50.5" cy="36" r="1.2" fill="#9d174d"/><circle cx="53.5" cy="36" r="1.2" fill="#9d174d"/><circle cx="41" cy="30" r="2" fill="#831843"/><rect x="25" y="21" width="12" height="3" rx="1.5" fill="#be185d"/><circle cx="31" cy="12" r="6" fill="#facc15" stroke="#ca8a04" stroke-width="1.5"/><path d="M10 36c-4 0-5-4-2-5" stroke="#f472b6" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';
function logoCuenta(c) {
  if (c.tipo === 'efectivo') return `<span class="acc-logo hucha">${HUCHA}</span>`;
  const web = webEntidad(c), ini = esc(String(c.entidad || c.nombre || '?').trim().slice(0, 2));
  return `<span class="acc-logo${web ? ' con-logo' : ''}" style="--acc:${esc(c.color || '#1e3a5f')}"><b>${ini}</b>${web ? `<img src="${urlLogo(web).replace('sz=64', 'sz=128')}" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove('con-logo');this.remove()">` : ''}</span>`;
}
const nombreEntidad = c => c.entidad || ({ 'unicaja.es': 'Unicaja', 'myinvestor.es': 'MyInvestor' })[webEntidad(c)] || '';

/** Dos recuadros con el último movimiento de la cuenta principal y del efectivo: desde qué día retomar la carga. */
function ultimosMovs(liq) {
  const princ = liq.find(c => c.tipo === 'corriente' && c.activa !== false), efec = liq.find(c => c.tipo === 'efectivo' && c.activa !== false);
  const caja = c => {
    if (!c) return '';
    const ult = S.movimientos.filter(m => m.cuenta_id === c.id).reduce((a, m) => !a || m.fecha > a.fecha || (m.fecha === a.fecha && String(m.created_at) > String(a.created_at)) ? m : a, null);
    const dias = ult ? Math.round((new Date(todayISO()) - new Date(ult.fecha)) / 864e5) : null;
    const hace = dias === null ? '' : dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
    return `<button class="ult-mov ${dias !== null && dias > 7 ? 'viejo' : ''}" data-action="ult-mov-ver" data-id="${c.id}" title="Ver los movimientos de ${esc(c.nombre)}">
      ${logoCuenta(c)}<div class="ult-txt"><div class="ult-l">${esc(c.nombre)}</div>
      ${ult ? `<div class="ult-f">${fmtDate(ult.fecha)} <span>${hace}</span></div><div class="ult-c">${esc(ult.concepto || '—')} · <b class="${num(ult.importe) < 0 ? 'neg' : 'pos'}">${fmtEUR(num(ult.importe))}</b></div>`
            : '<div class="ult-f">Sin movimientos</div>'}</div></button>`;
  };
  const html = caja(princ) + caja(efec);
  return html ? `<div class="ult-h">Último movimiento cargado <span>· para saber desde qué día retomar</span></div><div class="ult-grid">${html}</div>` : '';
}
Actions['ult-mov-ver'] = el => { S.movFilter.cuenta = el.dataset.id; S.movFilter.mes = ''; S.movLimit = 150; renderCuentas(); const l = $('.mv-head'); if (l) l.scrollIntoView({ behavior: 'smooth' }); };

function renderCuentas() {
  const el = $('#tab-cuentas');
  const P = Calc.patrimonio();
    const ca = cuentaAnualidades();
  const grupo = c => c.tipo === 'corriente' ? 0 : c.tipo === 'efectivo' ? 1 : ca && c.id === ca.id ? 3 : c.tipo === 'ahorro' ? 2 : 4;
  // Manda el «Orden» de cada cuenta; a igual orden, corriente → efectivo → ahorro → anualidades
  const liq = [...S.cuentas].filter(c => c.tipo !== 'inversion').sort((a, b) => (num(a.orden) - num(b.orden)) || (grupo(a) - grupo(b)) || String(a.nombre).localeCompare(String(b.nombre)));
  const cards = liq.map(c => {
    const saldo = Calc.saldo(c), val = Calc.valor(c), inv = c.tipo === 'inversion';
    const tieneVM = inv && c.valor_mercado !== null && c.valor_mercado !== undefined;
    const plus = val - saldo;
    return `<div class="acc-card clickable ${c.activa === false ? 'off' : ''}" data-sort-id="${c.id}" style="--acc:${esc(c.color || '#1e3a5f')}" data-action="cuenta-menu" data-id="${c.id}" role="button" tabindex="0" title="Conciliar, ver movimientos, editar…">
      <div class="acc-top">${logoCuenta(c)}<div class="acc-id"><div class="acc-name">${esc(c.nombre)}</div><div class="acc-sub">${nombreEntidad(c) ? `${esc(nombreEntidad(c))}<span class="acc-tipo"> · ${TIPO_CUENTA[c.tipo] || c.tipo}</span>` : esc(TIPO_CUENTA[c.tipo] || c.tipo)}</div></div>
        ${c.activa === false ? '<span class="badge">Inactiva</span>' : ''}</div>
      <div class="acc-val ${val < 0 ? 'neg' : ''}">${fmtEUR(val)}</div>
      ${tieneVM ? `<div class="acc-meta">Aportado neto: ${fmtEUR(saldo)} · <b class="${plus >= 0 ? 'pos' : 'neg'}">${signed(plus)}</b> ${saldo ? `(${fmtPct(plus / saldo)})` : ''}</div><div class="acc-meta">Valor de mercado a ${fmtDate(c.fecha_valor_mercado)} + aportaciones posteriores</div>`
        : ''}
      <span class="acc-go" aria-hidden="true">›</span></div>`;
  }).join('');

  el.innerHTML = `
    <div class="section-head"><div><h2>Cuentas</h2><div class="acc-total"><span>Liquidez total</span> <b>${fmtEUR(P.liquidez)}</b>${partidasAnuales().length && !cuentaAnualidades() ? ` · <a href="#" data-action="anual-ver">elige tu cuenta de anualidades</a>` : ''}</div></div>
      <button class="btn sm ghost acc-new" data-action="cuenta-new" title="Añadir una cuenta">+ Cuenta</button></div>
    <div class="acc-grid acc-liq ${liq.length === 4 ? 'acc-4' : ''}" data-sort="cuentas">${cards || '<div class="card empty">Sin cuentas</div>'}</div>${liq.length > 1 ? '<div class="ord-hint">↕ Mantén pulsado y arrastra para cambiar el orden</div>' : ''}
    <div class="card" id="import-card" hidden></div>
    ${ultimosMovs(liq)}
    <div class="card">
      <div class="card-head mv-head"><h3>Movimientos</h3><div class="btn-row">${typeof chipRevision === 'function' ? chipRevision() : ''}${chipPendientes()}
        <button class="btn sm mf-orden" data-action="mf-orden" title="${S.movOrden === 'asc' ? 'Más antiguos primero · pulsa para ver los más recientes primero' : 'Más recientes primero · pulsa para ver los más antiguos primero'}" aria-label="${S.movOrden === 'asc' ? 'Orden: más antiguos primero' : 'Orden: más recientes primero'}">${S.movOrden === 'asc' ? '↑' : '↓'}</button></div></div>
      <div class="mov-filters">
        <div class="mf-mes"><button class="btn ghost" data-action="mf-mes-shift" data-d="-1" aria-label="Mes anterior" ${S.movFilter.mes ? '' : 'disabled'}>‹</button><button type="button" class="mpick" data-action="mf-mes-pick">${S.movFilter.mes ? ymLabel(S.movFilter.mes) + (mesNominaActivo() ? (r => `<small class="mf-rango">${r[1] ? `${fmtDate(r[0]).slice(0, 5)} – ${fmtDate(r[1]).slice(0, 5)}` : `desde el ${fmtDate(r[0]).slice(0, 5)}`}</small>`)(rangoMesMov(S.movFilter.mes)) : '') : 'Todos los meses'}</button><button class="btn ghost" data-action="mf-mes-shift" data-d="1" aria-label="Mes siguiente" ${S.movFilter.mes ? '' : 'disabled'}>›</button></div>
        <select id="mf-cuenta">${opcionesCuentaMov(S.movFilter.cuenta)}</select>
        <select id="mf-tipo"><option value="">Todos los tipos</option>${Object.entries(TIPO_MOV).map(([k, l]) => `<option value="${k}" ${S.movFilter.tipo === k ? 'selected' : ''}>${l}</option>`).join('')}<option value="raro" ${S.movFilter.tipo === 'raro' ? 'selected' : ''}>⚠ Cargos raros</option></select>
        <input class="q" id="mf-q" type="search" placeholder="Buscar concepto o #etiqueta…" value="${esc(S.movFilter.q)}">
      </div>
      <div id="mov-list"></div>
    </div>`;
  renderImport();
  renderMovList();
}
/** Cuentas del día a día (corriente y efectivo): lo que se ve en Movimientos por defecto. Una transferencia a otra cuenta
    (fondo de emergencia, anualidades, inversión…) sale solo una vez, «→ Fondo de emergencia», sin su pata de entrada en la otra cuenta. */
const cuentaPrincipal = () => S.cuentas.filter(c => c.tipo === 'corriente' && c.activa !== false).sort(byOrden)[0] || null;
const esCuentaDiario = c => (c.tipo === 'corriente' || c.tipo === 'efectivo')
  // La que solo alimenta una aportación periódica (el «efectivo» del bróker) no es del día a día: esos 100 € ya salieron
  // de la Principal al pasarlos allí. La Principal sí lo es aunque el plan salga directamente de ella.
  && (c === cuentaPrincipal() || !(S.aportaciones_periodicas || []).some(p => p.cuenta_origen_id === c.id && cuentaById(p.cuenta_id) && cuentaById(p.cuenta_id).tipo === 'inversion'));
const cuentasDiario = () => new Set(S.cuentas.filter(esCuentaDiario).map(c => c.id));
function opcionesCuentaMov(sel) {
  const dd = S.cuentas.filter(esCuentaDiario).sort(byOrden).map(c => c.nombre);
  return `<option value="" ${!sel ? 'selected' : ''}>${dd.length ? `Día a día: ${esc(dd.join(' + '))}` : 'Todas las cuentas'}</option>` +
    (dd.length ? `<option value="_todas" ${sel === '_todas' ? 'selected' : ''}>Todas las cuentas</option>` : '') + accOpts(sel, { soloActivas: false });
}
function filteredMovs() {
  const f = S.movFilter, q = normText(f.q);
  // Con un mes elegido se muestra su mes de nómina (de la nómina al día antes de la siguiente). Orden: lo más reciente arriba (o al revés con el botón ⇅)
  const asc = S.movOrden === 'asc', rango = f.mes ? rangoMesMov(f.mes) : null;
  // Sin cuenta elegida: solo las del día a día (los cargos raros se buscan en todas, para no esconder un duplicado)
  const dd = !f.cuenta && f.tipo !== 'raro' ? cuentasDiario() : null;
  const enCuentaMov = m => f.cuenta && f.cuenta !== '_todas' ? m.cuenta_id === f.cuenta : !dd || !dd.size || dd.has(m.cuenta_id);
  return S.movimientos.filter(m => (!rango || (m.fecha >= rango[0] && (!rango[1] || m.fecha <= rango[1]))) && enCuentaMov(m) && (!f.tipo || (f.tipo === 'raro' ? esRaro(m) : m.tipo === f.tipo)) &&
    (!q || normText(`${m.concepto} ${m.notas || ''} ${etiquetasDe(m).map(t => '#' + t).join(' ')}${esRaro(m) ? ' raro' : ''}`).includes(q)))
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : (a.tipo === 'ingreso') !== (b.tipo === 'ingreso') ? (a.tipo === 'ingreso' ? -1 : 1) : String(a.created_at).localeCompare(String(b.created_at))) * (asc ? 1 : -1));
}
/** Primer y último día del mes de nómina ym. Si la nómina que lo cierra aún no ha llegado, no tiene último día (null):
    no se adivina el día de cobro; todo lo anterior a la próxima nómina cuenta en este mes. */
function rangoMesMov(ym) {
  if (!mesNominaActivo()) { const [y, m] = ym.split('-').map(Number); return [ym + '-01', `${ym}-${pad(daysInMonth(y, m))}`]; }
  const C = ciclosNomina(), sig = addMonths(ym, 1), ini = inicioCiclo(ym);
  const fin = C.inicio[sig] ? addDias(C.inicio[sig], -1) : (sig <= mesActual() ? addDias(inicioCiclo(sig), -1) : null);
  return [ini, fin];
}
function renderMovList() {
  const box = $('#mov-list'); if (!box) return;
  const list = filteredMovs();
  const ing = sum(list.filter(m => m.tipo === 'ingreso'), 'importe'), gas = -sum(list.filter(m => m.tipo === 'gasto'), 'importe');
  const shown = list.slice(0, S.movLimit);
  // Agrupados por día, con el neto del día (sin transferencias internas)
  const grupos = []; for (const m of shown) { const g = grupos[grupos.length - 1]; if (g && g.f === m.fecha) g.ms.push(m); else grupos.push({ f: m.fecha, ms: [m] }); }
  box.innerHTML = `<div class="mv-sum"><span>${list.length} movimientos</span><span class="pos">+${fmtEUR(ing)}</span><span class="neg">−${fmtEUR(gas)}</span></div>` +
    (shown.length ? grupos.map(g => { const neto = sum(g.ms.filter(m => m.tipo !== 'transferencia'), 'importe');
      return `<div class="mv-day"><span>${DIAS[weekday(g.f)]} ${fmtDate(g.f).slice(0, 5)}</span>${neto ? `<span class="${neto >= 0 ? 'pos' : 'neg'}">${signed(neto)}</span>` : ''}</div>${g.ms.map(movRow).join('')}`; }).join('')
      : '<div class="empty">No hay movimientos con estos filtros</div>') +
    (list.length > shown.length ? `<div style="text-align:center;padding:12px"><button class="btn sm" data-action="mov-more">Mostrar más (${list.length - shown.length})</button></div>` : '');
}
/** Fila de movimiento: toca la fila para editar; las acciones extra van en el menú ⋯ */
function movRow(m) {
  const cta = cuentaById(m.cuenta_id), imp = num(m.importe), isT = m.tipo === 'transferencia';
  const c = catById(m.categoria_id), r = c ? rootOf(c) : null, color = isT ? '#94a3b8' : (c && c.color) || (r && r.color) || '#cbd5e1';
  const sub = isT ? `${imp < 0 ? '→' : '←'} ${esc((cuentaById(m.cuenta_contraria_id) || {}).nombre || '?')}` : esc(catName(m.categoria_id) || 'Sin categoría');
  const tags = [];
  if (S.v6 && m.reembolso_de) {
    const o = S.movimientos.find(x => x.id === m.reembolso_de);
    tags.push(o ? `<span class="mv-ref">↩ Devolución de <b>${esc(o.concepto || '—')}</b> · ${fmtDate(o.fecha).slice(0, 5)} · ${fmtEUR(num(o.importe))}</span>` : '<span class="badge green">↩ devolución</span>');
  }
  if (S.v6 && !m.reembolso_de && imp < 0) {
    const dev = S.movimientos.filter(x => x.reembolso_de === m.id);
    if (dev.length) tags.push(`<span class="mv-ref">↩ Te devolvieron <b>${fmtEUR(sum(dev, 'importe'))}</b>${dev.length === 1 && dev[0].concepto ? ` (${esc(dev[0].concepto)})` : ''}</span>`);
  }
  if (S.v6 && num(m.a_cobrar) > 0) { const i = infoCompartido(m); tags.push(`<span class="badge ${i.pendiente > 0.01 ? 'amber' : 'green'}">👥 ${i.pendiente > 0.01 ? `te deben ${fmtEUR(i.pendiente)}` : 'cobrado'}</span>`); }
  if (!isT && ymOf(m.mes_imputacion) !== ymOf(m.fecha)) tags.push(`<span class="badge blue">→ ${ymLabel(ymOf(m.mes_imputacion), true)}</span>`);
  if (!isT && !m.categoria_id) tags.push('<span class="badge amber">sin categoría</span>');
  const br = badgeRaro(m); if (br) tags.push(br);
  for (const t of etiquetasDe(m)) tags.push(`<span class="badge etq">#${esc(t)}</span>`);
  if (Calc.fueraDeSaldo(m)) tags.push(`<span class="badge red" title="Lo apuntaste después de conciliar ${esc(cta ? cta.nombre : 'la cuenta')} y tiene fecha anterior: no suma al saldo. Ábrelo desde la tarjeta de la cuenta para contarlo.">no suma al saldo</span>`);
  return `<div class="mv" data-action="mov-edit" data-id="${m.id}" role="button" tabindex="0">
    ${iconoMovimiento(m)}
    <div class="mv-main"><div class="mv-con">${esc(m.concepto || '—')}</div>
      <div class="mv-sub">${sub} · ${esc(cta ? cta.nombre : '?')}${tags.length ? ' ' + tags.join(' ') : ''}</div></div>
    <div class="mv-amt ${isT ? 'muted' : imp >= 0 ? 'pos' : 'neg'}">${signed(imp)}</div>
  </div>`;
}
/** Menú de acciones de un movimiento (en lugar de muchos botones pequeños en cada fila). */
function abrirMenuMov(m) {
  const imp = num(m.importe), op = (a, ic, t, extra = '') => `<button class="mv-op" data-action="${a}" data-id="${m.id}"><span>${ic}</span>${t}${extra}</button>`;
  const ops = [op('mov-edit', '✎', 'Editar')];
  if (esRaro(m)) ops.unshift(op('mov-raro', '⚠', `Cargo raro: ${motivosRaro(m).map(x => RARO_TXT[x.k][0]).join(', ')}`));
  if (m.tipo === 'ingreso') ops.push(op('mov-imput', '⏭', ymOf(m.mes_imputacion) === ymOf(m.fecha) ? 'Imputar al mes siguiente' : 'Imputar al mes de su fecha'));
  if (S.v6 && m.tipo === 'gasto' && imp < 0 && !m.reembolso_de) ops.push(op('mov-compartir', '👥', 'Gasto compartido (cuánto te deben)'));
  if (S.v6 && imp > 0 && m.tipo !== 'transferencia' && !m.reembolso_de) ops.push(op('mov-reembolso', '↩', 'Es la devolución de un gasto (Bizum…)'));
  if (S.v6 && m.reembolso_de) ops.push(op('mov-desvincular', '⛓', 'Quitar vínculo con el gasto'));
  if (Math.abs(imp) >= 0.02 && m.origen !== 'auto') ops.push(op('mov-dividir', '✂️', 'Dividir en varias categorías'));
  if (S.v13 && m.tipo !== 'transferencia') ops.push(op('mov-etiquetas', '🏷', etiquetasDe(m).length ? `Etiquetas: ${etiquetasDe(m).map(t => '#' + esc(t)).join(' ')}` : 'Añadir etiquetas'));
  ops.push(op('mov-icono', '🎨', 'Icono de este comercio'));
  ops.push(op('mov-hist', '🕘', 'Ver historial de cambios'));
  ops.push(op('mov-del', '🗑', 'Eliminar'));
  const md = modal(`<h3 style="margin-bottom:4px">${esc(m.concepto || 'Movimiento')}</h3><div class="small muted" style="margin-bottom:12px">${fmtDate(m.fecha)} · <b class="${imp >= 0 ? 'pos' : 'neg'}">${signed(imp)}</b></div><div class="mv-ops">${ops.join('')}</div>`);
  md.el.addEventListener('click', e => { if (e.target.closest('.mv-op')) md.close(); });
}

/* ---------- Guardado de movimientos (incluye parejas de transferencia) ---------- */
async function guardarMovimiento(d, orig) {
  const isT = d.tipo === 'transferencia';
  if (!d.cuenta_id) throw new Error('Selecciona la cuenta');
  if (!d.fecha) throw new Error('Indica la fecha');
  if (!d.importe) throw new Error('El importe no puede ser 0');
  if (isT && !d.cuenta_contraria_id) throw new Error('Indica la cuenta contraria de la transferencia');
  if (isT && d.cuenta_contraria_id === d.cuenta_id) throw new Error('Origen y destino no pueden ser la misma cuenta');
  const main = {
    cuenta_id: d.cuenta_id, fecha: d.fecha, concepto: d.concepto || '', notas: d.notas || null, importe: round2(d.importe), tipo: d.tipo,
    mes_imputacion: (isT ? ymOf(d.fecha) : (d.mes || ymOf(d.fecha))).slice(0, 7) + '-01',
    categoria_id: isT ? null : (d.categoria_id || null),
    subtipo_transferencia: isT ? (d.subtipo_transferencia || subtipoPorCuenta(cuentaById(d.importe < 0 ? d.cuenta_contraria_id : d.cuenta_id))) : null,
    cuenta_contraria_id: isT ? d.cuenta_contraria_id : null,
    transfer_id: isT ? ((orig && orig.transfer_id) || uuid()) : null
  };
  // Etiquetas: solo si el formulario las trae (el registro rápido no las toca)
  if (S.v13 && d.etiquetas !== undefined) { const l = parseEtiquetas(d.etiquetas); main.etiquetas = l.length ? l : null; }
  const counterpart = () => ({
    cuenta_id: main.cuenta_contraria_id, cuenta_contraria_id: main.cuenta_id, fecha: main.fecha, mes_imputacion: main.mes_imputacion,
    concepto: main.concepto, notas: main.notas, importe: -main.importe, tipo: 'transferencia', subtipo_transferencia: main.subtipo_transferencia,
    categoria_id: null, transfer_id: main.transfer_id
  });
  if (!orig && isT && !d._nueva) {
    // ¿Ya está esta transferencia (o una de sus patas) en alguna de las dos cuentas? Mejor enlazar que duplicar el dinero
    const co = coincidenciasTransfer(d);
    if (co.enOrigen || co.enDestino) {
      const lista = [co.enOrigen, co.enDestino].filter(Boolean).map(m => `<li>${descMov(m)}</li>`).join('');
      const v = co.completa
        ? await elegirDlg(`Esta transferencia ya está apuntada:<ul>${lista}</ul>Si la apuntas otra vez, el dinero contará dos veces.`, [['cancelar', 'No apuntarla', 'primary'], ['nueva', 'Es otra distinta', 'ghost']])
        : await elegirDlg(`Ya hay en tus cuentas un movimiento que parece esta misma transferencia:<ul>${lista}</ul>Si es la misma, lo convierto en la transferencia (sin duplicar el dinero) y creo solo lo que falte.`, [['enlazar', 'Sí, es la misma', 'primary'], ['nueva', 'No, es otra distinta', 'ghost']]);
      if (!v || v === 'cancelar') throw new Error('No se ha apuntado nada');
      if (v === 'enlazar') {
        const tid = uuid(), rows = [];
        if (co.enOrigen) await DB.update('movimientos', co.enOrigen.id, comoPata(tid, main.cuenta_contraria_id, main.subtipo_transferencia));
        else rows.push({ id: uuid(), origen: 'manual', ...main, transfer_id: tid });
        if (co.enDestino) await DB.update('movimientos', co.enDestino.id, comoPata(tid, main.cuenta_id, main.subtipo_transferencia));
        else rows.push({ id: uuid(), origen: 'manual', ...counterpart(), transfer_id: tid });
        if (rows.length) await DB.insert('movimientos', rows);
        await reloadTable('movimientos'); return;
      }
    }
  }
  if (!orig) {
    const rows = [{ id: uuid(), origen: 'manual', ...main }];
    if (isT) rows.push({ id: uuid(), origen: 'manual', ...counterpart() });
    await DB.insert('movimientos', rows);
  } else {
    const other = orig.transfer_id ? S.movimientos.find(m => m.transfer_id === orig.transfer_id && m.id !== orig.id) : null;
    await DB.update('movimientos', orig.id, main);
    if (isT) { if (other) await DB.update('movimientos', other.id, counterpart()); else await DB.insert('movimientos', [{ id: uuid(), origen: 'manual', ...counterpart() }]); }
    else if (other) await DB.remove('movimientos', other.id);
  }
  await reloadTable('movimientos');
}

/* ---------- Registro rápido (pensado para móvil) ---------- */
function openQuick(tipo = 'gasto', opts = {}) {
  if (!S.connected) { toast('Configura primero Supabase en Ajustes', 'warn'); return; }
  const efectivo = S.cuentas.find(c => c.tipo === 'efectivo' && c.activa !== false);
  const principal = S.cuentas.find(c => c.tipo === 'corriente' && c.activa !== false);
  const st = { tipo };
  const m = modal(`<h3>Registro rápido</h3>
    <div class="seg" id="q-seg" style="margin-bottom:14px">${['gasto', 'ingreso', 'transferencia'].map(t => `<button type="button" data-q="${t}" class="${t === tipo ? 'active' : ''}">${{ gasto: '− Gasto', ingreso: '+ Ingreso', transferencia: '⇄ Transferencia' }[t]}</button>`).join('')}</div>
    <form id="q-form" class="form-grid" novalidate>
      <div class="full"><label>Importe (€)</label><input id="q-imp" class="big" inputmode="decimal" placeholder="0,00" autocomplete="off" value="${opts.importe ? esc(numInput(num(opts.importe))) : ''}"></div>
      <div><label for="q-fecha__d">Fecha</label>${dateSel('q-fecha', 'q-fecha', todayISO())}</div>
      <div id="q-dyn" style="display:contents"></div>
      <div class="full"><label>Concepto</label><input id="q-concepto" placeholder="Ej: Panadería, gasolina…" autocomplete="off" value="${esc(opts.concepto || '')}"></div>
      <div class="full actions"><button type="button" class="btn ghost" data-qclose>Cancelar</button><button type="submit" class="btn success">Guardar</button></div>
    </form>`);
  const dyn = () => {
    const box = m.el.querySelector('#q-dyn');
    if (st.tipo === 'transferencia') {
      const dest = opts.destino || (efectivo ? efectivo.id : '');
      box.innerHTML = `<div><label>Desde</label><select id="q-origen">${accOpts(principal && principal.id)}</select></div>
        <div><label>Hacia</label><select id="q-destino">${accOpts(dest)}</select></div>
        <div class="full"><label>Naturaleza</label><select id="q-sub">${subOpts(subtipoPorCuenta(cuentaById(dest)))}</select>
        <small class="hint">Las transferencias internas nunca computan como gasto.</small></div>`;
      box.querySelector('#q-destino').addEventListener('change', e => { box.querySelector('#q-sub').value = subtipoPorCuenta(cuentaById(e.target.value)); });
    } else {
      const defCta = st.tipo === 'gasto' ? (efectivo || principal) : (principal || efectivo);
      box.innerHTML = `<div><label>Cuenta</label><select id="q-cuenta">${accOpts(defCta && defCta.id)}</select></div>
        <div><label>Categoría</label><select id="q-cat">${catOpts(st.tipo)}</select></div>
        ${st.tipo === 'ingreso' ? `<div><label>Imputar al mes</label><input type="month" id="q-mes" value="${ymOf(todayISO())}"><small class="hint">Nóminas de final de mes → mes siguiente</small></div>` : ''}`;
      if (st.tipo === 'ingreso') {
        const upd = () => { const f = m.el.querySelector('#q-fecha').value, v = parseNum(m.el.querySelector('#q-imp').value); if (f) m.el.querySelector('#q-mes').value = reglaNominaAplica(f, v) ? addMonths(ymOf(f), 1) : ymOf(f); };
        m.el.querySelector('#q-fecha').onchange = upd; m.el.querySelector('#q-imp').onchange = upd;
      } else { m.el.querySelector('#q-fecha').onchange = null; m.el.querySelector('#q-imp').onchange = null; }
    }
  };
  dyn();
  m.el.querySelector('#q-seg').addEventListener('click', e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    st.tipo = b.dataset.q; $$('#q-seg button', m.el).forEach(x => x.classList.toggle('active', x === b)); dyn();
  });
  m.el.querySelector('[data-qclose]').addEventListener('click', m.close);
  setTimeout(() => { if (!m.el.contains(document.activeElement)) m.el.querySelector('#q-imp').focus(); }, 80);
  m.el.querySelector('#q-form').addEventListener('submit', async e => {
    e.preventDefault();
    const v = parseNum(m.el.querySelector('#q-imp').value);
    if (!v || isNaN(v)) { toast('Introduce un importe válido', 'warn'); return; }
    const abs = Math.abs(v), fecha = m.el.querySelector('#q-fecha').value, concepto = m.el.querySelector('#q-concepto').value.trim();
    let d;
    if (st.tipo === 'transferencia') d = { tipo: 'transferencia', fecha, concepto: concepto || 'Transferencia interna', importe: -abs, cuenta_id: m.el.querySelector('#q-origen').value, cuenta_contraria_id: m.el.querySelector('#q-destino').value, subtipo_transferencia: m.el.querySelector('#q-sub').value };
    else d = { tipo: st.tipo, fecha, concepto, importe: st.tipo === 'gasto' ? -abs : abs, cuenta_id: m.el.querySelector('#q-cuenta').value, categoria_id: m.el.querySelector('#q-cat').value || null, mes: st.tipo === 'ingreso' ? m.el.querySelector('#q-mes').value : ymOf(fecha) };
    const r = await withSaving(e.submitter || m.el.querySelector('[type=submit]'), () => guardarMovimiento(d), 'Movimiento guardado ✓');
    if (r !== FAIL) { m.close(); render(); }
  });
}

/* ---------- Edición completa de un movimiento ---------- */
/* ---------- Editar un movimiento (mismo estilo que el menú «+») ---------- */
/** Compartido, devoluciones (Bizum), cargos raros, icono e historial: lo que antes estaba en el menú «⋯». */
function seccionCompartir(m) {
  const imp = num(m.importe), b = (act, ic, t) => `<button type="button" class="me-act" data-me-act="${act}">${icono(ic, 'i-s')}<span>${t}</span></button>`;
  let comp = '';
  if (S.v6 && m.reembolso_de) { const g = S.movimientos.find(x => x.id === m.reembolso_de);
    comp = `<div class="me-comp">${icono('users', 'i-s')}<span>Es la devolución de <b>${esc(g ? g.concepto || 'un gasto' : 'un gasto')}</b>${g ? ` (${fmtDate(g.fecha)})` : ''}: resta de ese gasto en vez de contar como ingreso.</span>${b('mov-desvincular', 'link', 'Quitar vínculo')}</div>`; }
  else if (S.v6 && m.tipo === 'gasto' && imp < 0) { const i = infoCompartido(m);
    comp = i.aCobrar > 0 ? `<div class="me-comp">${icono('users', 'i-s')}<span>Compartido${i.personas ? ` entre ${i.personas}` : ''}: os tienen que devolver <b>${fmtEUR(i.aCobrar)}</b> · cobrado ${fmtEUR(i.cobrado)}${i.pendiente > 0.01 ? ` · <b class="neg">faltan ${fmtEUR(i.pendiente)}</b>` : ' · <b class="pos">todo cobrado</b>'}</span>${b('mov-compartir', 'edit', 'Cambiar')}</div>`
      : b('mov-compartir', 'users', 'Es un gasto compartido: os tienen que devolver parte'); }
  else if (S.v6 && imp > 0 && m.tipo !== 'transferencia') comp = b('mov-reembolso', 'users', 'Es la devolución de un gasto (Bizum de alguien)');
  const raro = typeof esRaro === 'function' && esRaro(m) ? `<div class="me-raro">${icono('alert', 'i-s')}<span>Cargo raro: ${motivosRaro(m).map(x => RARO_TXT[x.k][0]).join(', ')}</span>${b('mov-raro', 'eye', 'Revisar')}</div>` : '';
  return `${raro}${comp ? `<div class="me-sec"><div class="me-st">Compartido</div>${comp}</div>` : ''}
    <div class="me-mas">${b('mov-icono', 'tag', 'Icono del comercio')}${b('mov-hist', 'clock', 'Historial de cambios')}</div>`;
}
const TIPOS_ED = [['gasto', 'Gasto', 'salida', 'g'], ['ingreso', 'Ingreso', 'entrada', 'i'], ['transferencia', 'Transferencia', 'cambio', 't']];
function openMovEdit(mv) {
  let tipo = mv.tipo, signo = num(mv.importe) < 0 ? -1 : 1, cat = mv.categoria_id || '';
  const mes0 = ymOf(mv.mes_imputacion || mv.fecha), puedeDividir = Math.abs(num(mv.importe)) >= 0.02 && mv.origen !== 'auto';
  const origen = mv.hash_import && String(mv.hash_import).startsWith('auto|') ? 'Aportación periódica automática' : mv.origen === 'manual' ? 'Apuntado a mano' : 'Importado del banco';
  const etqF = (typeof campoEtiquetas === 'function' ? campoEtiquetas() : [])[0];
  const md = modal(`<form class="me" novalidate><h3 class="me-h">Editar movimiento</h3>
    <div class="me-hero me-${tipo === 'gasto' ? 'g' : tipo === 'ingreso' ? 'i' : 't'}">
      <span class="me-logo">${iconoMovimiento(mv)}</span>
      <input class="me-concepto" name="concepto" value="${esc(mv.concepto || '')}" placeholder="Concepto" autocomplete="off" aria-label="Concepto">
      <div class="me-imp"><button type="button" class="me-signo" title="Cambiar entre sale y entra">${signo < 0 ? '−' : '+'}</button><input name="importe" inputmode="decimal" autocomplete="off" value="${esc(numInput(Math.abs(num(mv.importe))))}" aria-label="Importe"><span>€</span></div>
      <div class="me-sub">${esc(origen)} · ${signo < 0 ? 'sale de' : 'entra en'} <b class="me-cta-n">${esc((cuentaById(mv.cuenta_id) || {}).nombre || '')}</b></div>
    </div>
    <div class="me-tipos">${TIPOS_ED.map(([k, l, ic, c]) => `<button type="button" class="me-tipo mm-${c}${k === tipo ? ' on' : ''}" data-t="${k}"><span class="mm-ic">${icono(ic)}</span>${l}</button>`).join('')}</div>
    <div class="me-sec"><div class="me-st">Cuándo y dónde</div>
      <div class="me-grid">
        <div><label>Fecha</label>${dateSel('me_fecha', 'fecha', mv.fecha)}</div>
        <div><label>Cuenta</label><select name="cuenta_id">${accOpts(mv.cuenta_id, { soloActivas: false })}</select></div>
        <div class="me-only-t full"><label>${signo < 0 ? 'Hacia' : 'Desde'} la cuenta</label><select name="cuenta_contraria_id">${accOpts(mv.cuenta_contraria_id, { empty: '— Elige la cuenta —', soloActivas: false })}</select></div>
        <div class="me-only-t full"><label>Qué es</label><select name="subtipo_transferencia">${Object.entries(SUBTIPO).map(([v, l]) => `<option value="${v}" ${v === mv.subtipo_transferencia ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
        <div class="full me-mesinfo"></div>
      </div></div>
    <div class="me-sec me-only-nt"><div class="me-st">Categoría</div><div class="me-cats"></div></div>
    ${seccionCompartir(mv)}
    ${etqF ? `<div class="me-sec"><div class="me-st">Etiquetas</div>${fieldHtml({ ...etqF, label: '' }, etiquetasDe(mv).join(', '))}</div>` : ''}
    <div class="me-sec"><div class="me-st">Notas</div><textarea name="notas" placeholder="Concepto original del banco o lo que quieras recordar">${esc(mv.notas || '')}</textarea></div>
    <div class="actions me-acts"><button type="button" class="btn ghost danger me-del">${icono('trash', 'i-s')} Eliminar</button>${puedeDividir ? `<button type="button" class="btn ghost me-div">Dividir</button>` : ''}<span class="me-sp"></span><button type="button" class="btn ghost" data-close>Cancelar</button><button type="submit" class="btn primary">Guardar</button></div>
  </form>`);
  md.el.classList.add('me-modal');
  const form = md.el.querySelector('form'), $f = q => form.querySelector(q), $$f = q => [...form.querySelectorAll(q)];
  const pintarCats = () => {
    const t = tipo === 'ingreso' ? 'ingreso' : 'gasto', sel = catById(cat), raiz = sel ? (sel.parent_id ? catById(sel.parent_id) : sel) : null;
    const roots = S.categorias.filter(c => c.tipo === t && !c.parent_id).sort(byOrden), subs = raiz ? childrenOf(raiz.id) : [];
    $f('.me-cats').innerHTML = `<label class="me-sel" style="--cc:${esc(raiz ? raiz.color || '#94a3b8' : 'transparent')}"><span>Categoría</span><i></i><select class="me-c1" data-catpick="x">
        <option value="">— Sin categoría —</option>${roots.map(c => `<option value="${c.id}" ${raiz && raiz.id === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
      <label class="me-sel${subs.length ? '' : ' off'}" style="--cc:${esc(sel && sel.parent_id ? sel.color || raiz.color || '#94a3b8' : 'transparent')}"><span>Subcategoría</span><i></i><select class="me-c2" data-catpick="x" ${subs.length ? '' : 'disabled'}>
        <option value="">${subs.length ? 'Sin subcategoría' : 'No tiene subcategorías'}</option>${subs.map(c => `<option value="${c.id}" ${cat === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>`;
    $f('.me-c1').onchange = e => { cat = e.target.value; pintarCats(); };
    $f('.me-c2').onchange = e => { cat = e.target.value || (raiz ? raiz.id : ''); pintarCats(); };
  };
  const mesDeFecha = () => { const f = $f('[name=fecha]').value || mv.fecha, imp = signo * Math.abs(parseNum($f('[name=importe]').value) || 0);
    if (mesNominaActivo()) return { mes: ymOf(f), cuenta: cicloDe(f) };
    const m = tipo === 'ingreso' && reglaNominaAplica(f, imp) ? addMonths(ymOf(f), 1) : ymOf(f); return { mes: m, cuenta: m }; };
  const pintarMes = () => { const x = mesDeFecha(), el = $f('.me-mesinfo'); if (!el) return;
    const cerr = typeof mesCerrado === 'function' && mesCerrado(x.cuenta);
    el.classList.toggle('me-cerrado', !!cerr && tipo !== 'transferencia');
    el.innerHTML = tipo === 'transferencia' ? '' : `${icono(cerr ? 'lock' : 'calendar', 'i-s')}<span>Cuenta en <b>${ymLabel(x.cuenta)}</b>${mesNominaActivo() ? ' (mes de nómina, según la fecha)' : x.cuenta !== ymOf($f('[name=fecha]').value || mv.fecha) ? ' (nómina cobrada a final de mes)' : ''}${cerr ? ' · <b>mes cerrado</b>: al guardar te pedirá confirmación' : ''}</span>`; };
  const pintarTipo = () => {
    $$f('.me-tipo').forEach(b => b.classList.toggle('on', b.dataset.t === tipo));
    const h = $f('.me-hero'); h.className = `me-hero me-${tipo === 'gasto' ? 'g' : tipo === 'ingreso' ? 'i' : 't'}`;
    $$f('.me-only-t').forEach(x => x.style.display = tipo === 'transferencia' ? '' : 'none');
    $$f('.me-only-nt').forEach(x => x.style.display = tipo === 'transferencia' ? 'none' : '');
    $f('.me-signo').textContent = signo < 0 ? '−' : '+';
    $f('.me-sub').innerHTML = `${esc(origen)} · ${signo < 0 ? 'sale de' : 'entra en'} <b>${esc((cuentaById($f('[name=cuenta_id]').value) || {}).nombre || '')}</b>`;
    const lc = $f('[name=cuenta_contraria_id]').closest('div').querySelector('label'); if (lc) lc.textContent = signo < 0 ? 'Hacia la cuenta' : 'Desde la cuenta';
    if (tipo !== 'transferencia') { const c = catById(cat); if (c && c.tipo !== tipo) cat = ''; pintarCats(); }
    pintarMes();
  };
  form.addEventListener('click', e => {
    const tb = e.target.closest('.me-tipo'); if (tb) { tipo = tb.dataset.t; if (tipo === 'gasto') signo = -1; else if (tipo === 'ingreso') signo = 1; pintarTipo(); return; }
    if (e.target.closest('.me-signo')) { signo = -signo; pintarTipo(); return; }
    const ab = e.target.closest('[data-me-act]'); if (ab) { const act = ab.dataset.meAct; md.close(); Actions[act]({ dataset: { id: mv.id } }); return; }
  });
  $f('[name=cuenta_id]').addEventListener('change', pintarTipo);
  $f('[name=fecha]').closest('.dsel').addEventListener('change', () => setTimeout(pintarMes, 0));
  $f('[name=importe]').addEventListener('change', pintarMes);
  $f('[data-close]').addEventListener('click', md.close);
  if ($f('.me-div')) $f('.me-div').addEventListener('click', () => { md.close(); abrirDividir(mv); });
  $f('.me-del').addEventListener('click', async () => { md.close(); await Actions['mov-del']({ dataset: { id: mv.id } }); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const imp = parseNum($f('[name=importe]').value);
    if (imp === null || isNaN(imp) || !imp) { toast('Pon el importe', 'warn'); return; }
    const vals = { tipo, fecha: $f('[name=fecha]').value, cuenta_id: $f('[name=cuenta_id]').value, importe: round2(signo * Math.abs(imp)), concepto: $f('[name=concepto]').value.trim(),
      categoria_id: cat || null, mes: mesDeFecha().mes, cuenta_contraria_id: $f('[name=cuenta_contraria_id]').value || null, subtipo_transferencia: $f('[name=subtipo_transferencia]').value,
      notas: $f('[name=notas]').value.trim() || null };
    if (etqF) vals.etiquetas = $f('[name=etiquetas]').value;
    const r = await withSaving(form.querySelector('[type=submit]'), () => guardarMovimiento(vals, mv));
    if (r !== FAIL) { md.close(); render(); }
  });
  if (etqF) montarCampoEtiquetas(form);
  const ancho = () => { const i = $f('[name=importe]'); i.style.width = Math.max(3, i.value.length + 0.6) + 'ch'; };
  $f('[name=importe]').addEventListener('input', ancho); ancho();
  pintarTipo();
  return md;
}

Inputs['mf-q'] = el => { S.movFilter.q = el.value; S.movLimit = 150; renderMovList(); };

Views.cuentas = renderCuentas;

const EFE_SIN = 'Efectivo sin apuntar';
Object.assign(Actions, {
  'quick-open': el => { closeMenu(); return openQuick(el.dataset.tipo || 'gasto', { destino: el.dataset.destino, importe: el.dataset.importe, concepto: el.dataset.concepto }); },
  'cuenta-new': () => openForm({ title: 'Nueva cuenta', fields: FIELDS_CUENTA, values: { tipo: 'corriente', fecha_saldo_inicial: todayISO(), orden: S.cuentas.length + 1, activa: true, color: PALETTE[S.cuentas.length % PALETTE.length] },
    onSubmit: v => saveEntity('cuentas', null, zeroNulls({ ...v, orden: siguienteOrden(S.cuentas), fecha_saldo_inicial: v.fecha_saldo_inicial || todayISO(), ...(S.v7 ? { saldo_actualizado: new Date().toISOString() } : {}) }, ['saldo_inicial', 'orden'])) }),
  'cuenta-edit': el => { const c = cuentaById(el.dataset.id); openForm({ title: 'Editar cuenta', fields: FIELDS_CUENTA, values: c, onSubmit: v => saveEntity('cuentas', c.id, zeroNulls({ ...v, fecha_saldo_inicial: v.fecha_saldo_inicial || todayISO(), ...(S.v7 ? { saldo_actualizado: new Date().toISOString() } : {}) }, ['saldo_inicial', 'orden'])) }); },
  'cuenta-del': async el => {
    const c = cuentaById(el.dataset.id); const n = S.movimientos.filter(m => m.cuenta_id === c.id).length;
    if (!(await confirmDlg(`¿Eliminar la cuenta <b>${esc(c.nombre)}</b>?<br>Se borrarán también sus <b>${n} movimientos</b>. Si solo quieres ocultarla, edítala y desmarca “Cuenta activa”.`, 'Eliminar'))) return;
    await withSaving(null, async () => { await DB.remove('cuentas', c.id); await Promise.all([reloadTable('cuentas'), reloadTable('movimientos')]); }, 'Cuenta eliminada'); render();
  },
  'cuenta-conciliar': el => {
    const c = cuentaById(el.dataset.id), efe = c.tipo === 'efectivo';
    const catDef = (S.categorias.find(x => x.tipo === 'gasto' && /efectivo sin apuntar|sin apuntar|descuadre/.test(normText(x.nombre))) || S.categorias.find(x => x.tipo === 'gasto' && !x.parent_id && /imprevistos|otros/.test(normText(x.nombre))) || {}).id || '';
    const desde = addMonths(ymOf(todayISO()), -6) + '-01', previos = S.movimientos.filter(m => m.cuenta_id === c.id && m.tipo === 'gasto' && m.concepto === EFE_SIN && m.fecha >= desde);
    const habitual = previos.length ? -sum(previos, 'importe') / 6 : 0;
    openForm({ title: `Conciliar saldo · ${c.nombre}`, intro: `<p class="small muted">Saldo calculado ahora: <b>${fmtEUR(Calc.saldo(c))}</b>. Introduce el saldo real que ves en el banco (o el efectivo contado) tras los movimientos de la fecha indicada. Los movimientos posteriores seguirán sumando.</p>${efe ? `<p class="small muted">Si falta dinero, la diferencia se puede apuntar como gasto «${EFE_SIN}»: así cuenta en vuestros gastos del mes y no desaparece sin más.${habitual ? ` Últimos 6 meses: <b>${fmtEUR(habitual, 0)}/mes</b> sin apuntar de media.` : ''}</p>` : ''}`,
      fields: [{ name: 'saldo', label: 'Saldo real (€)', type: 'number', required: true }, { name: 'fecha', label: 'A cierre del día', type: 'date' },
        ...(efe ? [{ name: 'apuntar', label: `Si falta dinero, apuntar la diferencia como gasto`, type: 'checkbox', def: true, full: true }, { name: 'categoria_id', label: 'Categoría de la diferencia', type: 'rawselect', html: v => catOpts('gasto', v || catDef, '— Sin categoría —') }] : [])],
      values: { saldo: Calc.saldo(c), fecha: todayISO(), apuntar: true, categoria_id: catDef },
      onSubmit: async v => {
        const fecha = v.fecha || todayISO();
        if (efe && v.apuntar) {
          const calc = round2(Calc.saldo(c) - sum(S.movimientos.filter(m => m.cuenta_id === c.id && m.fecha > fecha && !Calc.fueraDeSaldo(m)), 'importe'));
          const dif = round2(num(v.saldo) - calc);
          if (dif < -0.004) {
            await DB.insert('movimientos', [{ id: uuid(), origen: 'manual', cuenta_id: c.id, fecha, mes_imputacion: ymOf(fecha) + '-01', tipo: 'gasto', importe: dif, concepto: EFE_SIN, categoria_id: v.categoria_id || null, notas: 'Diferencia al contar el efectivo' }]);
            await reloadTable('movimientos');
            toast(`Apuntados ${fmtEUR(-dif)} como «${EFE_SIN}»`, 'ok');
          }
        }
        return saveEntity('cuentas', c.id, Calc.fijarSaldo(c, v.saldo, fecha));
      } });
  },
  'mov-menu': el => { const m = S.movimientos.find(x => x.id === el.dataset.id); if (m) abrirMenuMov(m); },
  'mov-edit': el => { const m = S.movimientos.find(x => x.id === el.dataset.id); if (m) openMovEdit(m); },
  'mov-del': async el => {
    const m = S.movimientos.find(x => x.id === el.dataset.id); if (!m) return;
    const esAuto = S.movimientos.some(x => (x.id === m.id || (m.transfer_id && x.transfer_id === m.transfer_id)) && (x.hash_import || '').startsWith('auto|'));
    if (!(await confirmDlg(`¿Eliminar “${esc(m.concepto || '')}” (${fmtEUR(num(m.importe))})?${m.transfer_id ? '<br>Se eliminará también la otra pata de la transferencia.' : ''}${esAuto ? '<br><br>Es una <b>aportación periódica</b>: ese mes ya no se volverá a registrar. Si solo se registró en un día equivocado, mejor cambia el <b>día del plan</b> (Inversiones → la cuenta → Aportación periódica): se quitará y se registrará sola en su día.' : ''}`, 'Eliminar'))) return;
    await withSaving(null, async () => {
      // Si es una aportación periódica automática, se anota ese mes como omitido para que no se vuelva a generar
      const auto = S.movimientos.find(x => (x.id === m.id || (m.transfer_id && x.transfer_id === m.transfer_id)) && x.hash_import && x.hash_import.startsWith('auto|'));
      if (auto) { const [, pid, ym] = auto.hash_import.split('|'); const p = S.aportaciones_periodicas.find(x => x.id === pid);
        if (p) { const om = [...new Set([...(p.omitidos || []), ym])]; await DB.update('aportaciones_periodicas', p.id, { omitidos: om }); p.omitidos = om; } }
      if (m.transfer_id) await DB.removeWhere('movimientos', 'transfer_id', m.transfer_id); else await DB.remove('movimientos', m.id);
      await reloadTable('movimientos');
    }, 'Movimiento eliminado');
    render();
  },
  'mov-imput': async el => {
    const m = S.movimientos.find(x => x.id === el.dataset.id); if (!m) return;
    const nuevo = ymOf(m.mes_imputacion) === ymOf(m.fecha) ? addMonths(ymOf(m.fecha), 1) : ymOf(m.fecha);
    const r = await withSaving(null, async () => { await DB.update('movimientos', m.id, { mes_imputacion: nuevo + '-01' }); m.mes_imputacion = nuevo + '-01'; }, `Imputado a ${ymLabel(nuevo)}`);
    if (r !== FAIL) renderMovList();
  },
  'mov-regla': async el => {
    const cands = S.movimientos.filter(m => m.tipo === 'ingreso' && ymOf(m.mes_imputacion) === ymOf(m.fecha) && reglaNominaAplica(m.fecha, m.importe));
    if (!cands.length) { toast('No hay ingresos pendientes de aplicar la regla', 'ok'); return; }
    if (!(await confirmDlg(`Se imputarán al mes siguiente <b>${cands.length}</b> ingreso(s) cobrados en los últimos ${S.ajustes.nomina_dias} días laborables del mes con importe ≥ ${fmtEUR(S.ajustes.nomina_umbral)}:<br><br><span class="small">${cands.slice(0, 8).map(m => `${fmtDate(m.fecha)} · ${esc(m.concepto)} · ${fmtEUR(num(m.importe))}`).join('<br>')}${cands.length > 8 ? '<br>…' : ''}</span>`, 'Aplicar', false))) return;
    await withSaving(el, async () => {
      for (let i = 0; i < cands.length; i += 10) await Promise.all(cands.slice(i, i + 10).map(m => DB.update('movimientos', m.id, { mes_imputacion: addMonths(ymOf(m.fecha), 1) + '-01' })));
      await reloadTable('movimientos');
    }, 'Regla de nómina aplicada ✓', 'Aplicando…');
    render();
  },
  'mf-orden': () => { S.movOrden = S.movOrden === 'asc' ? 'desc' : 'asc'; try { localStorage.setItem('pf_mov_orden', S.movOrden); } catch (e) {} renderCuentas(); },
  'mov-allmonths': () => { S.movFilter.mes = ''; S.movLimit = 150; renderCuentas(); },
  'mf-mes-pick': () => selectorMes({ valor: S.movFilter.mes, titulo: 'Movimientos de…', todos: true, onPick: ym => { S.movFilter.mes = ym; S.movLimit = 150; renderCuentas(); } }),
  'mf-mes-shift': el => { if (!S.movFilter.mes) return; S.movFilter.mes = addMonths(S.movFilter.mes, +el.dataset.d); S.movLimit = 150; renderCuentas(); },
  'mov-more': () => { S.movLimit += 300; renderMovList(); }
});

Object.assign(Changes, {
  'mf-mes': el => { S.movFilter.mes = el.value; S.movLimit = 150; renderMovList(); },
  'mf-cuenta': el => { S.movFilter.cuenta = el.value; S.movLimit = 150; renderMovList(); },
  'mf-tipo': el => { S.movFilter.tipo = el.value; S.movLimit = 150; renderMovList(); }
});

// Al cargar, Movimientos abre en el mes de nómina en curso (no en el mes natural)
AfterLoad.push(() => { if (!S._mfIni) { S._mfIni = true; try { S.movOrden = localStorage.getItem('pf_mov_orden') || 'desc'; } catch (e) {} if (S.movFilter.mes === ymOf(todayISO())) S.movFilter.mes = mesActual(); } });
