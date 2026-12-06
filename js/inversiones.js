'use strict';
/* =====================================================================
   PESTAÑA · INVERSIONES
   ---------------------------------------------------------------------
   Vista global de la cartera (todas las cuentas) y detalle por cuenta:
   Asset Location por producto/ISIN, clase y región, valoraciones,
   aportaciones y aportaciones periódicas automáticas.
   Depende de: datos.js, calculos.js, ui.js, graficos.js, cuentas.js, deudas.js (bannerV4)
   ===================================================================== */


/* ---------- Aportaciones periódicas: generación automática de movimientos ---------- */
function fechaAportacion(p, ym) { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(Math.min(num(p.dia_mes) || 1, daysInMonth(y, m)))}`; }
function proximaAportacion(p) {
  const hoy = todayISO(); let ym = ymOf(p.desde > hoy ? p.desde : hoy);
  for (let k = 0; k < 3; k++, ym = addMonths(ym, 1)) { const f = fechaAportacion(p, ym); if (f >= hoy && f >= p.desde && (!p.hasta || f <= p.hasta)) return f; }
  return null;
}
/** Crea las transferencias de las aportaciones periódicas vencidas que aún no existan. Idempotente. */
async function generarAportaciones() {
  if (S.missing.has('aportaciones_periodicas') || !S.aportaciones_periodicas.length) return 0;
  const hoy = todayISO(), rows = [];
  const hechas = new Set(S.movimientos.filter(m => m.hash_import && m.hash_import.startsWith('auto|')).map(m => m.hash_import));
  for (const p of S.aportaciones_periodicas.filter(x => x.activo !== false)) {
    const dest = cuentaById(p.cuenta_id), orig = cuentaById(p.cuenta_origen_id);
    if (!dest || !orig || !(num(p.importe) > 0)) continue;
    const omit = new Set(p.omitidos || []), fin = p.hasta && p.hasta < hoy ? p.hasta : hoy;
    for (let ym = ymOf(p.desde), k = 0; ym <= ymOf(fin) && k < 600; ym = addMonths(ym, 1), k++) {
      const fecha = fechaAportacion(p, ym), hash = `auto|${p.id}|${ym}`;
      if (fecha < p.desde || fecha > fin || hechas.has(hash) || omit.has(ym)) continue;
      if (fecha <= dest.fecha_saldo_inicial) continue; // ya incluida en el capital aportado de partida
      const tid = uuid(), imp = round2(num(p.importe));
      const base = { fecha, mes_imputacion: ym + '-01', concepto: `Aportación periódica · ${dest.nombre}`, tipo: 'transferencia', subtipo_transferencia: subtipoPorCuenta(dest), transfer_id: tid, origen: 'auto', notas: p.notas || null, categoria_id: null };
      rows.push({ id: uuid(), ...base, cuenta_id: orig.id, cuenta_contraria_id: dest.id, importe: -imp, hash_import: hash });
      rows.push({ id: uuid(), ...base, cuenta_id: dest.id, cuenta_contraria_id: orig.id, importe: imp, hash_import: null });
    }
  }
  if (!rows.length) return 0;
  for (let i = 0; i < rows.length; i += 400) await DB.insert('movimientos', rows.slice(i, i + 400));
  await reloadTable('movimientos');
  toast(`Registradas ${rows.length / 2} aportación(es) periódica(s) ✓`, 'ok', 4000);
  return rows.length / 2;
}
AfterLoad.push(generarAportaciones);

/** Al cambiar un plan (día o importe), las aportaciones ya registradas del mes en curso o posteriores se adaptan:
 *  si su nuevo día aún no ha llegado, se quitan (se volverán a registrar solas ese día); si ya pasó, se corrige su fecha/importe.
 *  Así, si se registró el día 1 y el plan es el día 2, cambiando el día del plan desaparece hasta mañana. */
async function reajustarAportaciones(p) {
  const hoy = todayISO(), ymHoy = ymOf(hoy), imp = round2(num(p.importe));
  const legs = S.movimientos.filter(m => m.hash_import && m.hash_import.startsWith(`auto|${p.id}|`));
  for (const o of legs) {
    const ym = o.hash_import.split('|')[2]; if (!ym || ym < ymHoy) continue;
    const fecha = fechaAportacion(p, ym), otra = o.transfer_id ? S.movimientos.find(x => x.transfer_id === o.transfer_id && x.id !== o.id) : null;
    if (fecha === o.fecha && Math.abs(Math.abs(num(o.importe)) - imp) < 0.005) continue;
    if (fecha > hoy || p.activo === false) { if (o.transfer_id) await DB.removeWhere('movimientos', 'transfer_id', o.transfer_id); else await DB.remove('movimientos', o.id); continue; }
    await DB.update('movimientos', o.id, { fecha, importe: -imp });
    if (otra) await DB.update('movimientos', otra.id, { fecha, importe: imp });
  }
  await reloadTable('movimientos');
}

/* ---------- Tarjeta "Precios automáticos" ---------- */
const REPO_GH = 'https://github.com/lmincam/finanzasMS';
function renderPreciosCard() {
  if (!S.v10) return '<div class="banner blue">📡 Para que el valor de tus fondos y ETF se actualice solo cada día, ejecuta <code>sql/esquema_completo.sql</code> en Supabase (bloque 12).</div>';
  const est = ((S.ajustesRows || []).find(r => r.clave === 'precios_estado') || {}).valor;
  const isins = [...new Set(S.posiciones.filter(p => p.isin).map(p => p.isin.toUpperCase()))];
  const sinPart = S.posiciones.filter(p => p.isin && !(num(p.participaciones) > 0));
  const filas = isins.map(i => { const u = precioEn(i, todayISO()), r = est && est.resultados && est.resultados.find(x => x.isin === i), p = S.posiciones.find(x => (x.isin || '').toUpperCase() === i);
    return `<div class="acc-row"><span><b>${esc(p ? p.nombre : i)}</b> <span class="muted small">${i}</span></span>
      <span class="small">${u ? `<b class="num">${fmtNum(u.precio, 4)}</b> · ${fmtDate(u.fecha)}${u.fuente ? ` <span class="muted">(${esc(u.fuente)})</span>` : ''}` : (r && !r.ok ? `<span class="neg">❌ ${esc(r.error)}</span>` : '<span class="muted">sin precio aún</span>')}</span></div>`; }).join('');
  const activo = !!est;
  return `<div class="card"><div class="card-head"><div><h3>Precios automáticos</h3><div class="small muted">${activo ? `Última actualización: ${new Date(est.ejecutado).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}${est.eodhd ? ' · EODHD + Yahoo' : ' · Yahoo Finance (sin clave EODHD)'}` : 'Aún no se ha ejecutado la tarea diaria'}</div></div>
      <a class="btn sm" href="${REPO_GH}/actions/workflows/precios.yml" target="_blank" rel="noopener">Ver / lanzar en GitHub</a></div>
    ${isins.length ? filas : '<div class="small muted">Añade productos con su ISIN en cada cuenta de inversión.</div>'}
    ${sinPart.length ? `<div class="banner amber" style="margin-top:10px">Para valorar solo ${sinPart.length === 1 ? 'este producto' : 'estos productos'} falta indicar las <b>participaciones</b>: ${sinPart.map(p => esc(p.nombre)).join(', ')}. Edita el producto (✎) en su cuenta.</div>` : ''}
    ${activo ? '' : `<details class="small" style="margin-top:10px"><summary><b>Cómo activarlo (5 minutos, una sola vez)</b></summary><ol style="line-height:1.6;padding-left:18px">
      <li>Regístrate gratis en <a href="https://eodhd.com/register" target="_blank" rel="noopener">eodhd.com/register</a> y copia tu <b>API token</b> del <a href="https://eodhd.com/cp/dashboard" target="_blank" rel="noopener">Dashboard</a> (también llega por email). Es opcional, pero cubre mejor los fondos europeos.</li>
      <li>En Supabase → ⚙️ Project Settings → <b>API Keys</b> → apartado <b>Secret keys</b>, copia la clave que empieza por <code>sb_secret_</code> (si no hay, pulsa <i>Create new API keys</i>).</li>
      <li>En <a href="${REPO_GH}/settings/secrets/actions" target="_blank" rel="noopener">GitHub → Settings → Secrets → Actions</a> crea <code>SUPABASE_URL</code>, <code>SUPABASE_SERVICE_ROLE_KEY</code> y <code>EODHD_API_KEY</code>.</li>
      <li>En <a href="${REPO_GH}/actions/workflows/precios.yml" target="_blank" rel="noopener">Actions → Precios diarios</a> pulsa <b>Run workflow</b> para la primera carga.</li></ol></details>`}
  </div>`;
}

/** Valoración automática: si hay precios nuevos de los ISIN de una cuenta, guarda su valor de mercado y una valoración (para gráficos y TIR). */
async function sincronizarValoresAuto() {
  if (S.offline || !S.v10) return;
  let cambios = 0;
  for (const c of S.cuentas.filter(x => x.tipo === 'inversion' && x.activa !== false)) {
    const A = valorAutoCuenta(c); if (!A) continue;
    const mismo = c.fecha_valor_mercado === A.fecha && Math.abs(num(c.valor_mercado) - A.valor) < 0.01;
    if (mismo || (c.fecha_valor_mercado && c.fecha_valor_mercado > A.fecha)) continue;
    try {
      await DB.update('cuentas', c.id, { valor_mercado: A.valor, fecha_valor_mercado: A.fecha, ...(S.v7 ? { valor_actualizado: new Date().toISOString() } : {}) });
      if (S.tablaValoraciones) {
        const prev = S.valoraciones.find(v => v.cuenta_id === c.id && v.fecha === A.fecha), row = { cuenta_id: c.id, fecha: A.fecha, valor: A.valor, aportado_neto: Calc.aportadoA(c, A.fecha) };
        if (prev) await DB.update('valoraciones', prev.id, row); else await DB.insert('valoraciones', [row]);
      }
      cambios++;
    } catch (e) { console.warn('Valoración automática', c.nombre, e); }
  }
  if (cambios) { await reloadTables('cuentas', ...(S.tablaValoraciones ? ['valoraciones'] : [])); render(); }
}
AfterLoad.push(sincronizarValoresAuto);

/* ---------- Paleta y bloques reutilizables ----------
   Una sola paleta para toda la pestaña: el mismo producto lleva el mismo color en su recuadro, en la barra de la
   cuenta y en el gráfico de reparto. Las cuentas no llevan color: se reconocen por el logo de su entidad. */
const INV_COLORES = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#64748b'];
const colorDe = (x, i) => x.k === '_sin' ? '#cbd5e1' : INV_COLORES[i % INV_COLORES.length];
const claveProducto = p => (p.isin || '').toUpperCase() || normText(p.nombre);
/** Color de cada producto según su orden por valor en la cartera completa (así coincide en todas partes). */
function coloresProducto() {
  const m = new Map(); distribucion(S.cuentas.filter(c => c.tipo === 'inversion' && c.activa !== false), 'producto').forEach((x, i) => m.set(x.k, colorDe(x, i)));
  return p => m.get(claveProducto(p)) || '#94a3b8';
}
const pctSig = (v, d = 1) => v === null || v === undefined || !isFinite(v) ? '—' : `${v >= 0 ? '+' : ''}${fmtPct(v, d)}`;
const chipVar = (v, txt) => `<span class="iv-chip ${v >= 0 ? 'pos' : 'neg'}">${v >= 0 ? '▲' : '▼'} ${txt}</span>`;
/** Barra fina con el peso de cada producto. */
const barraProductos = (items, col) => items.length ? `<div class="iv-bar">${items.map(p => `<i style="flex:${Math.max(0.0001, p.val)};background:${col(p)}" title="${esc(p.nombre)}: ${fmtEUR(p.val, 0)}"></i>`).join('')}</div>` : '';

function bloqueDistribucion(id, dist, titulo, sub) { return tarjetaDistribucion(id, dist, null, titulo, sub); }
function chartDistribucion(id, dist) {
  if (!dist.length) return;
  mkChart(id, { type: 'doughnut', data: { labels: dist.map(x => x.label), datasets: [{ data: dist.map(x => round2(x.val)), backgroundColor: dist.map(colorDe), borderColor: Tema.hueco(), borderWidth: 2 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { display: false },
      tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${fmtEUR(ctx.parsed)} (${fmtPct(dist[ctx.dataIndex].pct, 1)})` } } } } });
}
function chartEvolucion(id, cuentas) {
  const vals = S.valoraciones.filter(v => cuentas.some(c => c.id === v.cuenta_id));
  if (!vals.length) return false;
  const fechas = [...new Set(vals.map(v => v.fecha))].sort();
  const series = cuentas.map((c, i) => {
    const vs = vals.filter(v => v.cuenta_id === c.id).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    let lv = null, la = null; const val = [], ap = [];
    for (const f of fechas) { const h = vs.filter(v => v.fecha === f).pop(); if (h) { lv = num(h.valor); la = apVal(h); } val.push(lv); ap.push(la); }
    return { c, val, ap, color: INV_COLORES[(i + 1) % INV_COLORES.length] };
  }).filter(s => s.val.some(v => v));   // las cuentas a 0 no se dibujan: bajarían el eje hasta 0 y aplanarían las líneas
  const tot = fechas.map((_, k) => sum(series, s => s.val[k] || 0)), totA = fechas.map((_, k) => sum(series, s => s.ap[k] || 0));
  mkChart(id, { type: 'line', data: { labels: fechas.map(fmtDate), datasets: [
    { label: 'Valor', data: tot.map(round2), borderColor: '#4f46e5', backgroundColor: 'rgba(79,70,229,.10)', fill: true, borderWidth: 2.5, pointRadius: 2, tension: .3 },
    { label: 'Invertido', data: totA.map(round2), borderColor: '#94a3b8', borderWidth: 2, pointRadius: 0, tension: .3 },
    ...(series.length > 1 ? series.map(s => ({ label: s.c.nombre, data: s.val, borderColor: s.color, backgroundColor: s.color, borderWidth: 1.5, pointRadius: 0, tension: .3, spanGaps: true })) : [])
  ] }, options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    plugins: { legend: { labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } } },
    // El eje se ajusta a los datos (no empieza en 0) con un pequeño margen, para que se vea bien la subida y la bajada
    scales: { y: { ...euroAxis, ...(r => ({ suggestedMin: Math.max(0, r.min - r.pad), suggestedMax: r.max + r.pad }))((xs => { const min = Math.min(...xs), max = Math.max(...xs); return { min, max, pad: Math.max((max - min) * 0.06, max * 0.005, 2) }; })([...tot, ...totA, ...series.flatMap(x => x.val)].filter(v => v))) },
      x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } } } } });
  return true;
}
function listaAportPeriodicas(planes, conCuenta) {
  if (!planes.length) return '<div class="empty">Sin aportaciones periódicas configuradas.</div>';
  return `<div class="iv-planes">${planes.map(p => { const c = cuentaById(p.cuenta_id), o = cuentaById(p.cuenta_origen_id), prox = p.activo !== false ? proximaAportacion(p) : null;
    return `<div class="iv-plan ${p.activo === false ? 'off' : ''}"><div class="iv-plan-m"><b>${fmtEUR(p.importe)}<small>/mes</small></b><span>día ${p.dia_mes}${conCuenta && c ? ` · ${esc(c.nombre)}` : ''}</span></div>
      <div class="iv-plan-s">Desde ${esc(o ? o.nombre : '?')} · inicio ${fmtDate(p.desde)}${p.hasta ? ' · fin ' + fmtDate(p.hasta) : ''}${p.activo === false ? ' · <b>pausada</b>' : prox ? ` · próxima <b>${fmtDate(prox)}</b>` : ''}</div>
      <div class="iv-plan-a"><button class="mini" data-action="ap-edit" data-id="${p.id}" title="Editar">✎</button><button class="mini" data-action="ap-del" data-id="${p.id}" title="Eliminar">🗑</button></div></div>`; }).join('')}</div>`;
}

/* =====================================================================
   VISTA GLOBAL
   ===================================================================== */
function renderInversiones() {
  const c0 = S.invSel && S.cuentas.find(c => c.id === S.invSel && c.tipo === 'inversion');
  if (c0) return renderInversionDetalle(c0);
  S.invSel = null;
  const el = $('#tab-inversiones');
  const inv = S.cuentas.filter(c => c.tipo === 'inversion').sort(byOrden), act = inv.filter(c => c.activa !== false);
  const infos = act.map(c => ({ c, x: invInfo(c), A: valorAutoCuenta(c), P: posicionesCuenta(c) }));
  const totVal = sum(infos, o => o.x.valor), totAp = sum(infos, o => o.x.aportado), totPlus = totVal - totAp;
  const cambios = infos.filter(o => o.A && o.A.cambio !== null), cambioDia = cambios.length ? sum(cambios, o => o.A.cambio) : null;
  const t = tirInversion(act);
  const mensual = aportacionMensual();
  const dimDist = S.invDist || 'producto', dist = distribucion(act, dimDist);
  const avisos = avisosInversion(act), col = coloresProducto();
  const est = ((S.ajustesRows || []).find(r => r.clave === 'precios_estado') || {}).valor;

  el.innerHTML = `
    <div class="iv-head"><div><h2>Inversiones</h2><div class="iv-sub">${act.length} cuenta${act.length === 1 ? '' : 's'}${cambios.length ? ` · precios de cierre del ${fmtDate(cambios[0].A.fecha)}` : ''}</div></div>
      <div class="iv-acts"><button class="btn sm" data-action="inv-actualizar" ${S.actualizandoCartera ? 'disabled' : ''} title="Descargar los precios de cierre ahora">${S.actualizandoCartera ? '⟳ Actualizando…' : '⟳ Actualizar'}</button><button class="btn sm primary" data-action="inv-new">+ Cuenta</button></div></div>
    ${bannerV4()}
    ${avisos}
    ${heroInversion({ valor: totVal, aportado: totAp, plus: totPlus, cambio: cambioDia, pctCambio: cambioDia !== null && totVal - cambioDia > 0 ? cambioDia / (totVal - cambioDia) : null, t, mensual, titulo: 'Valor de la cartera' })}

    <div class="iv-sec"><span>Tus cuentas</span>${infos.length > 1 ? '<small>↕ mantén pulsado y arrastra para ordenar</small>' : ''}</div>
    <div class="iv-cuentas" data-sort="cuentas">${infos.map(({ c, x, A, P }) => {
      const plan = S.aportaciones_periodicas.find(p => p.cuenta_id === c.id && p.activo !== false && proximaAportacion(p)), am = aportacionMensual(c.id);
      return `<div class="iv-cta inv-card2" data-sort-id="${c.id}" data-action="inv-open" data-id="${c.id}" role="button" tabindex="0">
        <div class="iv-cta-h">${logoCuenta(c)}<div class="iv-cta-n"><b>${esc(c.nombre)}</b><span>${esc(nombreEntidad(c) || '')}${nombreEntidad(c) ? ' · ' : ''}${A ? 'valor automático' : x.tieneVM ? `valor del ${fmtDate(c.fecha_valor_mercado)}` : 'sin valorar'}</span></div>
          <div class="iv-cta-v"><b>${fmtEUR(x.valor)}</b>${A && A.cambio !== null ? chipVar(A.cambio, fmtPct(Math.abs(A.pctCambio), 2)) : ''}</div><span class="iv-go">›</span></div>
        ${barraProductos(P.ps, col)}
        <div class="iv-kpis">
          <div><span>Invertido</span><b>${fmtEUR(x.aportado, 0)}</b></div>
          <div><span>Ganancia</span><b class="${x.plus >= 0 ? 'pos' : 'neg'}">${signed(x.plus, 0)}</b></div>
          <div><span>Rentabilidad</span><b class="${x.plus >= 0 ? 'pos' : 'neg'}">${x.aportado > 0 ? pctSig(x.plus / x.aportado) : '—'}</b></div>
        </div>
        ${P.ps.length ? `<div class="iv-cta-p">${P.ps.map(p => `<div class="iv-cp"><i style="background:${col(p)}"></i><span class="iv-cp-n">${esc(p.nombre)}</span><b>${fmtEUR(p.val, 0)}</b><small>${x.valor > 0 ? fmtPct(p.val / x.valor, 1) : ''}</small></div>`).join('')}</div>` : ''}
        ${am ? `<div class="iv-cta-f">🔁 <b>${fmtEUR(am, 0)}/mes</b>${plan ? ` · próxima ${fmtDate(proximaAportacion(plan))}` : ''}${plan && typeof ipcAportDe === 'function' && (ipcAportDe(plan.id) || {}).on ? ` · <span class="ipa-tag${revisionIpc(plan) && revisionIpc(plan).pendiente ? ' pend' : ''}">📈 IPC${revisionIpc(plan) && revisionIpc(plan).pendiente ? ': revisar' : ''}</span>` : ''}</div>` : ''}
      </div>`; }).join('') || '<div class="card empty">No tienes cuentas de inversión.</div>'}</div>

    <div class="iv-grid2">
      <div class="card iv-card"><div class="card-head"><div><h3>Evolución</h3><span class="sub">Valor frente a lo invertido: la distancia es tu ganancia</span></div></div>
        ${S.valoraciones.some(v => act.some(c => c.id === v.cuenta_id)) ? '<div class="chart-box iv-evo"><canvas id="ch-inv-evo"></canvas></div>' : '<div class="empty">Se irá dibujando con cada valoración diaria.</div>'}</div>
      ${tarjetaDistribucion('ch-inv-dist', dist, dimDist, '¿En qué está invertido?')}
    </div>

    <details class="card iv-prods-d iv-more inv-more"><summary><span class="iv-pd-t">📡 Precios automáticos y aportaciones</span>
        <span class="iv-pd-r"><span class="iv-more-s">${est && est.ejecutado ? `Precios actualizados el ${fmtDateShort(String(est.ejecutado).slice(0, 10))}` : 'Pendiente de la primera descarga'}</span><span class="iv-pd-ch" aria-hidden="true">›</span></span></summary>
      <div class="iv-more-b"><div class="iv-more-c">${renderPreciosCard()}</div>
        <div class="iv-more-c"><div class="iv-more-h"><h3>🔁 Aportaciones periódicas</h3></div>${S.v4 ? listaAportPeriodicas(S.aportaciones_periodicas.filter(p => inv.some(c => c.id === p.cuenta_id)), true) : bannerV4()}</div></div>
    </details>`;

  chartDistribucion('ch-inv-dist', dist);
  chartEvolucion('ch-inv-evo', act);
}

/** Cabecera: valor, variación del último día y cuatro cifras alineadas (invertido, ganancia, TIR, aportación). */
function heroInversion({ valor, aportado, plus, cambio, pctCambio = null, t, mensual, titulo }) {
  const rent = aportado > 0 ? plus / aportado : null, pctGan = valor > 0 ? Math.max(0, Math.min(1, plus / valor)) : 0;
  const tirCls = t.tir === null ? '' : t.dias < 365 ? 'muted' : t.tir >= 0 ? 'pos' : 'neg';
  return `<div class="card iv-hero inv-hero">
    <div class="iv-hero-top"><div><div class="iv-l">${titulo}</div><div class="iv-big">${fmtEUR(valor)}</div></div>
      ${cambio !== null && cambio !== undefined ? `<div class="iv-dia ${cambio >= 0 ? 'pos' : 'neg'}"><b>${cambio >= 0 ? '▲' : '▼'} ${signed(cambio)}</b><span>${pctCambio !== null ? pctSig(pctCambio, 2) + ' · ' : ''}último día</span></div>` : ''}</div>
    ${valor > 0 && plus > 0 ? `<div class="iv-comp"><div class="iv-comp-b"><i class="ap" style="flex:${aportado}"></i><i class="ga" style="flex:${plus}"></i></div>
      <div class="iv-comp-l"><span><i class="ap"></i>Invertido ${fmtPct(1 - pctGan, 0)}</span><span><i class="ga"></i>Ganancia ${fmtPct(pctGan, 0)}</span></div></div>` : ''}
    <div class="iv-stats">
      <div><span>Invertido de tu bolsillo</span><b>${fmtEUR(aportado, 0)}</b><small>aportaciones − retiradas</small></div>
      <div><span>Ganancia</span><b class="${plus >= 0 ? 'pos' : 'neg'}">${signed(plus, 0)}</b><small>${rent !== null ? `${pctSig(rent)} sobre lo invertido` : '—'}</small></div>
      <div><span>Rentabilidad anual (TIR)</span><b class="${tirCls}">${t.tir !== null ? fmtPct(t.tir, 1) : '—'}</b><small>${t.tir !== null ? (t.dias < 365 ? 'menos de 1 año: orientativa' : `${fmtPct((1 + t.tir) / (1 + supuestos().inflacion / 100) - 1, 1)} descontando inflación`) : esc(t.motivo || '')}</small></div>
      <div><span>Aportas</span><b>${fmtEUR(mensual, 0)}<small>/mes</small></b><small>${fmtEUR(mensual * 12, 0)} al año</small></div>
    </div></div>`;
}
/** Reparto con selector Producto / Clase / Región: donut con el total en el centro y leyenda alineada en columnas. */
function tarjetaDistribucion(id, dist, dim, titulo, sub = '') {
  const tabs = [['producto', 'Producto'], ['clase', 'Clase'], ['region', 'Región']], tot = sum(dist, 'val');
  return `<div class="card iv-card"><div class="card-head"><div><h3>${titulo}</h3>${sub ? `<span class="sub">${sub}</span>` : ''}</div>${dim ? `<div class="seg seg-sm">${tabs.map(([k, l]) => `<button data-action="inv-dist" data-k="${k}" class="${dim === k ? 'active' : ''}">${l}</button>`).join('')}</div>` : ''}</div>
    ${dist.length ? `<div class="iv-dist"><div class="iv-donut"><div class="chart-box sm"><canvas id="${id}"></canvas></div><div class="iv-donut-c"><b>${fmtEUR(tot, 0)}</b><span>${dist.length} ${dim === 'clase' ? 'clase' : dim === 'region' ? 'región' : 'producto'}${dist.length === 1 ? '' : dim === 'region' ? 'es' : 's'}</span></div></div>
      <div class="iv-leg">${dist.map((x, i) => `<div><i style="background:${colorDe(x, i)}"></i><span class="n" title="${esc(x.label)}${x.isin ? ' · ' + esc(x.isin) : ''}">${esc(x.label)}</span><b>${fmtPct(x.pct, 1)}</b><span class="v">${fmtEUR(x.val, 0)}</span></div>`).join('')}</div></div>`
      : '<div class="empty">Añade los productos de cada cuenta (ISIN, fondo, ETF…) para ver la distribución.</div>'}</div>`;
}
/** Solo lo que requiere atención: precios que fallan, productos sin participaciones, repartos que no suman 100 %, valoraciones viejas. */
function avisosInversion(cuentas) {
  const out = [];
  const est = ((S.ajustesRows || []).find(r => r.clave === 'precios_estado') || {}).valor;
  const fallos = est && est.resultados ? est.resultados.filter(r => !r.ok) : [];
  if (fallos.length) out.push(`📡 No hay precio automático para ${fallos.map(f => esc(f.nombre || f.isin)).join(', ')}. Revisa el ISIN en el producto.`);
  if (est && est.ejecutado && diasEntre(est.ejecutado.slice(0, 10), todayISO()) > 4) out.push(`📡 La descarga de precios no se ejecuta desde el ${fmtDate(est.ejecutado.slice(0, 10))}. Revisa la tarea en GitHub (Actions → Precios diarios).`);
  for (const c of cuentas) {
    const ps = S.posiciones.filter(p => p.cuenta_id === c.id), auto = ps.filter(tieneAuto);
    const sinPart = ps.filter(p => p.isin && !(num(p.participaciones) > 0));
    if (S.v10 && sinPart.length) out.push(`<b>${esc(c.nombre)}</b>: indica las participaciones de ${sinPart.map(p => esc(p.nombre)).join(', ')} para que se valore solo.`);
    const sumPct = sum(auto, p => num(p.porcentaje));
    if (auto.length > 1 && aportacionMensual(c.id) && Math.abs(sumPct - 100) > 0.5) out.push(`<b>${esc(c.nombre)}</b>: el reparto de la aportación suma ${fmtNum(sumPct, 1)} % (debería ser 100 %). Ajusta el % de cada producto.`);
    const x = invInfo(c);
    if (!valorAutoCuenta(c) && x.diasVal !== null && x.diasVal > 60) out.push(`<b>${esc(c.nombre)}</b>: el valor se actualizó hace ${x.diasVal} días.`);
  }
  return out.length ? `<div class="banner amber inv-avisos">${out.map(t => `<div>⚠ ${t}</div>`).join('')}</div>` : '';
}

/* =====================================================================
   DETALLE DE UNA CUENTA
   ===================================================================== */
function renderInversionDetalle(c) {
  const el = $('#tab-inversiones');
  const x = invInfo(c), P = posicionesCuenta(c), A = valorAutoCuenta(c);
  const dimDist = S.invDistD || 'clase', dist = distribucion([c], dimDist);
  const planes = S.aportaciones_periodicas.filter(p => p.cuenta_id === c.id), plan = planes.find(p => p.activo !== false);
  const vals = S.valoraciones.filter(v => v.cuenta_id === c.id).sort((a, b) => a.fecha < b.fecha ? 1 : -1);
  const mensual = aportacionMensual(c.id);
  const totPeso = sum(P.ps, p => num(p.porcentaje));
  const col = coloresProducto(), base = Math.max(P.V, P.asignado);
  const ent = esc(nombreEntidad(c) || c.entidad || 'el bróker');

  // Un producto por fila, con sus cifras en columnas alineadas (en el móvil, debajo del nombre en dos columnas)
  const filaProducto = p => {
    const a = p.auto, peso = base ? p.val / base : null, obj = num(p.porcentaje) / 100, desv = obj && peso !== null ? peso - obj : null;
    const part = a ? a.acciones : num(p.participaciones), nuevas = a ? a.acciones - a.base : 0;
    return `<div class="iv-pr" data-sort-id="${p.id}">
      <div class="iv-pr-n"><i style="background:${col(p)}"></i><div><b>${esc(p.nombre)}</b>
        <span>${[TIPO_ACTIVO[p.tipo_activo], CLASE_ACTIVO[p.clase], p.region].filter(Boolean).map(esc).join(' · ')}</span>
        ${p.isin ? `<span class="iv-isin">${esc(p.isin)}${isinValido(p.isin) ? '' : ' <b class="neg" title="ISIN con formato o dígito de control incorrecto">⚠</b>'} · <a href="https://www.morningstar.es/es/funds/SecuritySearchResults.aspx?search=${esc(p.isin)}" target="_blank" rel="noopener">ficha</a></span>` : ''}</div></div>
      <div class="iv-pr-c" data-l="Participaciones"><b>${part ? fmtNum(part, 4) : '—'}</b>${nuevas > 0.00005 ? `<small class="pos">+${fmtNum(nuevas, 4)} desde ${fmtDate(p.fecha_participaciones).slice(0, 5)}</small>` : ''}</div>
      <div class="iv-pr-c" data-l="Precio"><b>${a ? fmtNum(a.precio, 4) : '—'}</b>${a ? `<small class="${a.pctDia === null ? '' : a.pctDia >= 0 ? 'pos' : 'neg'}">${a.pctDia === null ? '' : pctSig(a.pctDia, 2) + ' · '}${fmtDate(a.fecha).slice(0, 5)}</small>` : ''}</div>
      <div class="iv-pr-c" data-l="Aportación"><b>${obj ? fmtNum(obj * 100, 1) + ' %' : '—'}</b>${obj && mensual ? `<small>${fmtEUR(mensual * obj)}/mes</small>` : ''}</div>
      <div class="iv-pr-c" data-l="Peso real"><b>${peso !== null ? fmtPct(peso, 1) : '—'}</b>${desv !== null && Math.abs(desv) >= 0.005 ? `<small class="${Math.abs(desv) >= 0.05 ? 'warn-t' : ''}" title="Diferencia con el % de la aportación que eliges">${desv > 0 ? '+' : ''}${fmtNum(desv * 100, 1)} pp vs ${fmtNum(obj * 100, 0)} %</small>` : obj ? '<small>igual que el objetivo</small>' : ''}</div>
      <div class="iv-pr-c iv-pr-v" data-l="Valor"><b>${fmtEUR(p.val)}</b></div>
      <div class="iv-pr-a"><button class="mini" data-action="pos-edit" data-id="${p.id}" title="Editar">✎</button><button class="mini" data-action="pos-del" data-id="${p.id}" title="Quitar">🗑</button></div>
    </div>`;
  };

  el.innerHTML = `
    <div class="iv-head iv-head-d"><button class="btn sm ghost iv-back" data-action="inv-back" aria-label="Volver a Inversiones">‹<span class="iv-lg"> Inversiones</span></button>
      <div class="iv-head-c">${logoCuenta(c)}<div><h2>${esc(c.nombre)}</h2><div class="iv-sub">${esc(nombreEntidad(c) || c.entidad || '')}${nombreEntidad(c) || c.entidad ? ' · ' : ''}${A ? `valor automático · cierre del ${fmtDate(A.fecha)}` : x.tieneVM ? `valor manual del ${fmtDate(c.fecha_valor_mercado)}` : 'sin valoración de mercado'}</div></div></div>
      <div class="iv-acts"><button class="btn sm primary" data-action="quick-open" data-tipo="transferencia" data-destino="${c.id}">+ Aportar</button>
        <button class="btn sm" data-action="cuenta-valor" data-id="${c.id}" title="Pon el valor real que muestra ${ent} y la app ajusta su cálculo">⚖️ Conciliar</button>
        <button class="mini" data-action="cuenta-edit" data-id="${c.id}" title="Editar cuenta">✎</button><button class="mini" data-action="cuenta-del" data-id="${c.id}" title="Eliminar">🗑</button></div></div>
    ${bannerV4()}
    ${avisosInversion([c])}
    ${heroInversion({ valor: x.valor, aportado: x.aportado, plus: x.plus, cambio: A ? A.cambio : null, pctCambio: A ? A.pctCambio : null, t: tirInversion([c]), mensual, titulo: 'Valor de la cuenta' })}

    <details class="card iv-prods-d" ${S.invProdAbierto !== false ? 'open' : ''}><summary><span class="iv-pd-t">🧩 Tus productos <small>${P.ps.length}</small></span>
        <span class="iv-pd-r">${P.ps.length ? `<span class="iv-pd-chips">${P.ps.map(p => `<span><i style="background:${col(p)}"></i>${esc(p.nombre)} <b>${base ? fmtPct(p.val / base, 0) : ''}</b></span>`).join('')}</span>` : ''}<span class="iv-pd-ch" aria-hidden="true">›</span></span></summary>
      ${P.ps.length ? `<div class="iv-prs"><div class="iv-pr iv-pr-h"><div>Producto</div><div>Participaciones</div><div>Precio</div><div>Aportación</div><div>Peso real</div><div>Valor</div><div></div></div>
        <div data-sort="posiciones">${P.ps.map(filaProducto).join('')}</div></div>
        ${P.resto > 0.5 && !A ? `<div class="iv-resto">Sin asignar a ningún producto: <b>${fmtEUR(P.resto)}</b> (${fmtPct(P.resto / P.V, 1)})</div>` : ''}
        ${totPeso && Math.abs(totPeso - 100) > 0.5 ? `<div class="small warn-t iv-resto">El reparto de la aportación suma ${fmtNum(totPeso, 1)} %: debería sumar 100 %.</div>` : ''}
        <div class="iv-pd-f"><span class="iv-nota">${A ? '«Aportación» es el % de cada aportación mensual que va a ese producto; «Peso real», lo que pesa hoy en la cuenta. Participaciones = las que indicaste + las compradas con cada aportación.' : 'Indica ISIN y participaciones de cada producto para que se valore solo.'}</span>${S.v4 ? `<button class="btn sm" data-action="pos-new" data-id="${c.id}">+ Producto</button>` : ''}</div>`
      : `<div class="empty">Añade cada fondo, ETF o acción con su ISIN, sus participaciones y el % de la aportación mensual que va a cada uno.${S.v4 ? `<div style="margin-top:8px"><button class="btn sm" data-action="pos-new" data-id="${c.id}">+ Producto</button></div>` : '<br>' + bannerV4()}</div>`}
    </details>

    <div class="iv-grid2">
      <div class="card iv-card"><div class="card-head"><h3>🔁 Aportación mensual</h3>${S.v4 ? `<button class="btn sm" data-action="ap-new" data-id="${c.id}">+ Programar</button>` : ''}</div>
        ${plan ? `<div class="iv-ap"><b>${fmtEUR(plan.importe)}<small>/mes</small></b><span>día ${plan.dia_mes} · desde ${esc((cuentaById(plan.cuenta_origen_id) || {}).nombre || '?')}${proximaAportacion(plan) ? ` · próxima <b>${fmtDate(proximaAportacion(plan))}</b>` : ''}</span></div>
          ${A && P.ps.some(p => p.auto) ? `<div class="iv-tabla"><div class="iv-tr iv-th"><span class="n">Producto</span><span>Reparto</span><span>Importe</span><span>Compra ≈</span></div>
            ${P.ps.filter(p => p.auto && p.auto.peso > 0).map(p => `<div class="iv-tr"><span class="n"><i style="background:${col(p)}"></i>${esc(p.nombre)}</span><span>${fmtPct(p.auto.peso, 1)}</span><span>${fmtEUR(num(plan.importe) * p.auto.peso)}</span><span><b>${fmtNum(num(plan.importe) * p.auto.peso / p.auto.precio, 4)}</b> part.</span></div>`).join('')}</div>
            <div class="iv-nota">Cada mes se registra sola la transferencia y se compran participaciones con este reparto, al precio del día en que entra el dinero.</div>` : ''}
          ${typeof bloqueIpcAport === 'function' ? bloqueIpcAport(plan) : ''}
          ${listaAportPeriodicas(planes, false)}`
        : (S.v4 ? '<div class="empty">Programa tu aportación mensual: se registrará sola cada mes y comprará participaciones según el reparto de cada producto.</div>' : bannerV4())}
      </div>
      <div class="card iv-card"><div class="card-head"><div><h3>🧾 Últimas compras</h3><span class="sub">${A ? 'Participaciones compradas con cada aportación' : 'Aportaciones y retiradas'}</span></div></div>
        ${A && A.compras.length ? `<div class="iv-compras">${A.compras.slice(0, 8).map(cm => `<div class="iv-compra"><div class="iv-compra-h"><b>${fmtDate(cm.fecha)}</b>${cm.auto ? '<span class="badge blue">mensual</span>' : ''}<b class="num ${cm.importe >= 0 ? 'pos' : 'neg'}">${signed(cm.importe)}</b></div>
            ${cm.items.map(it => `<div class="iv-compra-i"><span>${esc(it.nombre)}</span><span>${fmtNum(it.acciones, 4)} part.</span><span>a ${fmtNum(it.precio, 2)}</span></div>`).join('')}</div>`).join('')}</div>`
          : (() => { const ult = S.movimientos.filter(m => m.tipo === 'transferencia' && m.cuenta_id === c.id).sort((a, b) => a.fecha < b.fecha ? 1 : -1).slice(0, 8);
            return ult.length ? `<div class="iv-compras">${ult.map(m => `<div class="iv-compra"><div class="iv-compra-h"><b>${fmtDate(m.fecha)}</b>${m.origen === 'auto' ? '<span class="badge blue">mensual</span>' : ''}<b class="num ${num(m.importe) >= 0 ? 'pos' : 'neg'}">${signed(num(m.importe))}</b></div><div class="iv-compra-i"><span>${esc(m.concepto || '')}</span></div></div>`).join('')}</div>` : '<div class="empty">Sin movimientos todavía.</div>'; })()}
      </div>
    </div>

    <div class="iv-grid2">
      <div class="card iv-card"><div class="card-head"><div><h3>Evolución</h3><span class="sub">Valor frente a lo invertido</span></div></div>${vals.length ? '<div class="chart-box iv-evo"><canvas id="ch-acc-evo"></canvas></div>' : '<div class="empty">Se irá dibujando con cada valoración diaria.</div>'}</div>
      ${tarjetaDistribucion('ch-acc-dist', dist, dimDist, 'Diversificación')}
    </div>

    <details class="card inv-more"><summary><b>📋 Histórico de valoraciones y ajustes</b> <span class="small muted">· ${vals.length} valoraciones</span></summary>
      <div class="btn-row" style="margin:12px 0"><button class="btn sm" data-action="cuenta-valor" data-id="${c.id}">Fijar valor a mano</button><button class="btn sm ghost" data-action="inv-aportado" data-id="${c.id}">Ajustar lo invertido</button></div>
      ${vals.length ? `<div class="tbl-wrap" style="max-height:320px;overflow:auto"><table class="tbl"><thead><tr><th>Fecha</th><th class="right">Valor</th><th class="right">Invertido</th><th class="right">Ganancia</th><th></th></tr></thead><tbody>
        ${vals.map(v => { const ap = apVal(v), pl = num(v.valor) - ap; return `<tr><td class="small">${fmtDate(v.fecha)}</td><td class="right num">${fmtEUR(v.valor)}</td><td class="right num">${fmtEUR(ap)}</td><td class="right num ${pl >= 0 ? 'pos' : 'neg'}">${signed(pl)}</td><td><button class="mini" data-action="val-del" data-id="${v.id}">🗑</button></td></tr>`; }).join('')}
      </tbody></table></div>` : ''}
    </details>`;
  const dp = el.querySelector('.iv-prods-d'); if (dp) dp.addEventListener('toggle', () => { S.invProdAbierto = dp.open; });
  chartDistribucion('ch-acc-dist', dist);
  chartEvolucion('ch-acc-evo', [c]);
}

/* ---------- Formularios ---------- */
const FIELDS_POS = [
  { name: 'nombre', label: 'Producto', required: true, full: true, ph: 'Ej: Vanguard Global Stock Index Fund' },
  { name: 'isin', label: 'ISIN', ph: 'IE00B03HCZ61', hint: '12 caracteres; se comprueba el dígito de control' },
  { name: 'tipo_activo', label: 'Tipo de producto', type: 'select', options: Object.entries(TIPO_ACTIVO).map(([v, l]) => ({ v, l })) },
  { name: 'clase', label: 'Clase de activo', type: 'select', options: Object.entries(CLASE_ACTIVO).map(([v, l]) => ({ v, l })) },
  { name: 'region', label: 'Región', ph: 'Global, EEUU, Europa, Emergentes…' },
  { name: 'porcentaje', label: '% de cada aportación (reparto)', type: 'number', ph: 'Ej: 70', hint: 'Cuánto de cada aportación mensual va a este producto. Entre todos deben sumar 100 %' },
  { name: 'valor', label: '… o el valor en € (prevalece sobre el %)', type: 'number' },
  { name: 'participaciones', label: '📡 Participaciones', type: 'number', cls: 'v10', hint: 'Con el ISIN y las participaciones, el valor se actualiza solo cada día' },
  { name: 'fecha_participaciones', label: 'A fecha de', type: 'date', cls: 'v10', hint: 'Las aportaciones posteriores se suman solas' },
  { name: 'notas', label: 'Notas', type: 'textarea', full: true, ph: 'TER, índice que replica, cartera modelo…' }
];
const FIELDS_AP = [
  { name: 'importe', label: 'Importe mensual (€)', type: 'number', required: true },
  { name: 'dia_mes', label: 'Día del mes (1-28)', type: 'int', required: true },
  { name: 'cuenta_origen_id', label: 'Sale de la cuenta', type: 'rawselect', html: v => accOpts(v, { empty: '— Selecciona —' }) },
  { name: 'desde', label: 'Primera aportación', type: 'date', required: true, hint: 'La primera que aún NO tengas registrada' },
  { name: 'hasta', label: 'Última (opcional)', type: 'date' },
  { name: 'activo', label: 'Activa', type: 'checkbox', def: true }, { name: 'notas', label: 'Notas', type: 'textarea', full: true }
];
const camposPos = () => FIELDS_POS.filter(f => f.cls !== 'v10' || S.v10);
async function guardarPosicion(cid, id, v) {
  if (v.isin) { v.isin = v.isin.toUpperCase().replace(/\s/g, ''); if (!isinValido(v.isin)) throw new Error(`El ISIN ${v.isin} no es válido (formato o dígito de control). Revísalo o déjalo vacío.`); }
  if (v.porcentaje === null && v.valor === null && !(num(v.participaciones) > 0 && v.isin)) throw new Error('Indica el % de la cuenta, su valor en € o el ISIN con las participaciones');
  if (num(v.participaciones) > 0 && !v.fecha_participaciones) v.fecha_participaciones = todayISO();
  if (!S.v10) { delete v.participaciones; delete v.fecha_participaciones; }
  const p0 = id && S.posiciones.find(x => x.id === id), row = { ...v, cuenta_id: cid, orden: p0 ? num(p0.orden) : siguienteOrden(S.posiciones.filter(x => x.cuenta_id === cid)) };
  if (id) await DB.update('posiciones', id, row); else await DB.insert('posiciones', [row]);
  await reloadTable('posiciones');
}
async function guardarAportPeriodica(cid, id, v) {
  if (!v.cuenta_origen_id) throw new Error('Indica de qué cuenta sale el dinero');
  if (v.cuenta_origen_id === cid) throw new Error('La cuenta de origen no puede ser la propia cuenta de inversión');
  if (!(v.dia_mes >= 1 && v.dia_mes <= 28)) throw new Error('El día debe estar entre 1 y 28');
  const row = { ...v, cuenta_id: cid };
  if (id) await DB.update('aportaciones_periodicas', id, row); else await DB.insert('aportaciones_periodicas', [row]);
  if (id) await reajustarAportaciones({ ...(S.aportaciones_periodicas.find(x => x.id === id) || {}), ...row, id });
  await reloadTable('aportaciones_periodicas');
  await generarAportaciones();
}

/* ---------- Conciliar una cuenta valorada sola con el valor real del bróker ----------
   La app calcula el valor con participaciones × precio de cierre. Con el tiempo se separa del real (comisiones,
   divisa, dividendos, redondeos, precios de compra distintos…). Al conciliar, se ajustan las participaciones de cada
   producto en la misma proporción para que hoy dé exactamente el valor real; a partir de ahí, la cuenta sigue subiendo
   y bajando con el precio diario de cada producto (su índice), pero desde la cifra buena. */
function conciliarInversion(c) {
  const A = valorAutoCuenta(c), actual = Calc.valor(c), pendiente = round2(actual - A.valor);
  const autos = S.posiciones.filter(p => p.cuenta_id === c.id && tieneAuto(p)), fijos = round2(A.valor - sum(autos, p => A.pos.get(p.id).valor));
  openForm({ title: `⚖️ Conciliar · ${c.nombre}`, submitLabel: 'Conciliar',
    intro: `<p class="small muted" style="line-height:1.5">Pon el <b>valor total que te muestra ${esc(c.entidad || 'el bróker')} ahora</b>. La app calcula <b>${fmtEUR(actual)}</b> (precios de cierre del ${fmtDate(A.fecha)}). Ajustaré las participaciones de cada producto en la misma proporción para que cuadre, y desde ahí seguirá a su índice cada día.</p>
      <div class="cv-dif small" style="margin:-2px 0 8px"></div>`,
    fields: [{ name: 'valor', label: `Valor real en ${c.entidad || 'el bróker'} (€)`, type: 'number', required: true, full: true }], values: { valor: actual },
    onMount: form => { const i = form.elements.valor, d = form.parentElement.querySelector('.cv-dif');
      const p = () => { const v = parseNum(i.value), x = round2(v - actual); d.innerHTML = !isFinite(v) || Math.abs(x) < 0.005 ? '' : `Diferencia con la app: <b class="${x >= 0 ? 'pos' : 'neg'}">${signed(x)}</b> (${fmtPct(actual ? x / actual : 0)})`; };
      i.addEventListener('input', p); i.select && i.select(); p(); },
    onSubmit: async v => {
      const real = round2(num(v.valor)), base = round2(A.valor - fijos), objetivo = round2(real - pendiente - fijos);
      if (!(real > 0)) throw new Error('Indica un valor mayor que 0');
      if (!(base > 0) || !(objetivo > 0)) throw new Error('Con ese valor no puedo repartir el ajuste entre los productos');
      const f = objetivo / base;
      for (const p of autos) { const x = A.pos.get(p.id); await DB.update('posiciones', p.id, { participaciones: Math.round(x.acciones * f * 1e6) / 1e6, fecha_participaciones: x.fecha }); }
      const valor = round2(real - pendiente);
      await DB.update('cuentas', c.id, { valor_mercado: valor, fecha_valor_mercado: A.fecha, ...(S.v7 ? { valor_actualizado: new Date().toISOString() } : {}) });
      if (S.tablaValoraciones) {
        const prev = S.valoraciones.find(x => x.cuenta_id === c.id && x.fecha === A.fecha), row = { cuenta_id: c.id, fecha: A.fecha, valor, aportado_neto: Calc.aportadoA(c, A.fecha) };
        if (prev) await DB.update('valoraciones', prev.id, row); else await DB.insert('valoraciones', [row]);
      }
      await reloadTables('posiciones', 'cuentas', ...(S.tablaValoraciones ? ['valoraciones'] : []));
      toast(`Conciliada: ${fmtEUR(real)} (${signed(round2(real - actual))} respecto a la app)`, 'ok', 5000);
    } });
}

Views.inversiones = renderInversiones;

Object.assign(Actions, {
  'inv-open': el => { S.invSel = el.dataset.id; render(); window.scrollTo({ top: 0 }); },
  'inv-back': () => { S.invSel = null; render(); },
  'inv-dist': el => { if (S.invSel) S.invDistD = el.dataset.k; else S.invDist = el.dataset.k; render(); },
  'cuenta-valor': el => {
    const c = cuentaById(el.dataset.id);
    if (S.v10 && valorAutoCuenta(c)) return conciliarInversion(c);
    openForm({ title: `Valor de mercado · ${c.nombre}`, intro: `<p class="small muted">Introduce el valor total actual de la cartera (lo que muestra ${esc(c.entidad || 'el bróker')}). Las aportaciones posteriores a esta fecha se sumarán automáticamente.</p>`,
      fields: [{ name: 'valor', label: 'Valor actual (€)', type: 'number', required: true }, { name: 'fecha', label: 'Fecha', type: 'date' }], values: { valor: Calc.valor(c), fecha: todayISO() },
      onSubmit: async v => {
        const fecha = v.fecha || todayISO();
        await saveEntity('cuentas', c.id, { valor_mercado: v.valor, fecha_valor_mercado: fecha, ...(S.v7 ? { valor_actualizado: new Date().toISOString() } : {}) });
        if (S.tablaValoraciones) { await DB.insert('valoraciones', [{ cuenta_id: c.id, fecha, valor: v.valor, aportado_neto: Calc.aportadoA(c, fecha) }]); await reloadTable('valoraciones'); }
      } });
  },
  'inv-new': () => openForm({ title: 'Nueva cuenta de inversión', fields: FIELDS_CUENTA, values: { tipo: 'inversion', fecha_saldo_inicial: todayISO(), orden: S.cuentas.length + 1, activa: true, color: PALETTE[S.cuentas.length % PALETTE.length] },
    onSubmit: v => saveEntity('cuentas', null, zeroNulls({ ...v, orden: siguienteOrden(S.cuentas), fecha_saldo_inicial: v.fecha_saldo_inicial || todayISO(), ...(S.v7 ? { saldo_actualizado: new Date().toISOString() } : {}) }, ['saldo_inicial', 'orden'])) }),
  'inv-aportado': el => {
    const c = cuentaById(el.dataset.id);
    openForm({ title: `Capital aportado · ${c.nombre}`, intro: '<p class="small muted">Total que has aportado de tu bolsillo a esta cuenta (aportaciones − retiradas) hasta la fecha indicada. Las aportaciones posteriores (puntuales o periódicas) se sumarán solas.</p>',
      fields: [{ name: 'saldo', label: 'Capital aportado neto (€)', type: 'number', required: true }, { name: 'fecha', label: 'Hasta el día', type: 'date' }], values: { saldo: Calc.saldo(c), fecha: todayISO() },
      onSubmit: v => saveEntity('cuentas', c.id, { saldo_inicial: v.saldo, fecha_saldo_inicial: v.fecha || todayISO(), ...(S.v7 ? { saldo_actualizado: new Date().toISOString() } : {}) }) });
  },
  'val-del': async el => {
    const v = S.valoraciones.find(x => x.id === el.dataset.id); if (!v) return;
    if (!(await confirmDlg(`¿Eliminar la valoración del ${fmtDate(v.fecha)} (${fmtEUR(v.valor)}) del histórico?`, 'Eliminar'))) return;
    await withSaving(null, async () => { await DB.remove('valoraciones', v.id); await reloadTable('valoraciones'); }, 'Valoración eliminada'); render();
  },
  'pos-new': el => openForm({ title: 'Añadir producto', fields: camposPos(), values: { tipo_activo: 'fondo', clase: 'renta_variable' }, onSubmit: v => guardarPosicion(el.dataset.id, null, v) }),
  'pos-edit': el => { const p = S.posiciones.find(x => x.id === el.dataset.id); openForm({ title: 'Editar producto', fields: camposPos(), values: p, onSubmit: v => guardarPosicion(p.cuenta_id, p.id, v) }); },
  'pos-del': async el => { const p = S.posiciones.find(x => x.id === el.dataset.id); if (!(await confirmDlg(`¿Quitar <b>${esc(p.nombre)}</b> de la cuenta?`, 'Quitar'))) return; await withSaving(null, async () => { await DB.remove('posiciones', p.id); await reloadTable('posiciones'); }, 'Producto quitado'); render(); },
  'ap-new': el => { const def = S.cuentas.find(c => c.tipo === 'corriente' && c.activa !== false);
    openForm({ title: `Programar aportación periódica · ${cuentaById(el.dataset.id).nombre}`, fields: FIELDS_AP, values: { dia_mes: 1, desde: todayISO(), activo: true, cuenta_origen_id: def && def.id }, onSubmit: v => guardarAportPeriodica(el.dataset.id, null, v) }); },
  'ap-edit': el => { const p = S.aportaciones_periodicas.find(x => x.id === el.dataset.id); openForm({ title: 'Editar aportación periódica', fields: FIELDS_AP, values: { ...p, ipc: typeof ipcAportDe === 'function' && !!(ipcAportDe(p.id) || {}).on },
    intro: '<p class="small muted">Los cambios se aplican a las aportaciones futuras; las ya registradas no se modifican.</p>', onSubmit: v => guardarAportPeriodica(p.cuenta_id, p.id, v) }); },
  'ap-del': async el => {
    if (!(await confirmDlg('¿Eliminar esta aportación periódica?<br><span class="small">Las aportaciones ya registradas se conservan como movimientos.</span>', 'Eliminar'))) return;
    await withSaving(null, async () => { await DB.remove('aportaciones_periodicas', el.dataset.id); await reloadTable('aportaciones_periodicas'); }, 'Eliminada'); render();
  }
});

/* ---------- Actualizar cartera ya (además de las ejecuciones automáticas) ----------
   Los precios los descarga la tarea "Precios diarios" de GitHub (necesita claves que no pueden estar en la web).
   Este botón la lanza en el momento con un token de GitHub guardado SOLO en este dispositivo,
   espera a que termine y recarga los datos. */
const GH_REPO = 'lmincam/finanzasMS';
const tokenGH = () => { try { return localStorage.getItem('pf_gh_token') || ''; } catch (e) { return ''; } };
const estadoPreciosAhora = async () => (((await DB.all('ajustes')).find(r => r.clave === 'precios_estado') || {}).valor || {}).ejecutado || '';

function pedirTokenGH() {
  return new Promise(res => {
    const md = modal(`<h3>Actualizar cartera desde la app</h3>
      <p class="small" style="line-height:1.5">Los precios los descarga GitHub. Para lanzarlo desde aquí, la app necesita un <b>token de GitHub</b> con permiso solo para eso. Se guarda únicamente en este dispositivo.</p>
      <ol class="small" style="line-height:1.6;padding-left:18px;margin:8px 0 12px">
        <li>En GitHub: <b>Settings › Developer settings › Personal access tokens › Fine-grained tokens › Generate new token</b>.</li>
        <li><b>Repository access:</b> «Only select repositories» › <b>finanzasMS</b>.</li>
        <li><b>Permissions › Actions:</b> «Read and write». Nada más.</li>
        <li>Genera el token y pégalo aquí.</li></ol>
      <input id="gh-tok" type="password" placeholder="github_pat_…" autocomplete="off" style="width:100%">
      <div class="actions"><button class="btn" data-x>Cancelar</button><button class="btn primary" data-ok>Guardar y actualizar</button></div>`, { onClose: () => res('') });
    md.el.querySelector('[data-x]').addEventListener('click', () => md.close());
    md.el.querySelector('[data-ok]').addEventListener('click', () => { const t = md.el.querySelector('#gh-tok').value.trim(); if (!t) return;
      try { localStorage.setItem('pf_gh_token', t); } catch (e) { /* sin almacenamiento */ } res(t); md.close(); });
  });
}

Actions['inv-actualizar'] = async () => {
  if (S.actualizandoCartera) return;
  let tok = tokenGH();
  if (!tok) { tok = await pedirTokenGH(); if (!tok) return; }
  const antes = await estadoPreciosAhora().catch(() => '');
  const r = await fetch(`https://api.github.com/repos/${GH_REPO}/actions/workflows/precios.yml/dispatches`, {
    method: 'POST', headers: { Authorization: `Bearer ${tok}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main' })
  }).catch(() => null);
  if (!r || !r.ok) {
    if (r && (r.status === 401 || r.status === 403 || r.status === 404)) { try { localStorage.removeItem('pf_gh_token'); } catch (e) { /* */ } toast('GitHub no acepta el token (caducado o sin permiso de Actions). Vuelve a pulsar para poner uno nuevo.', 'err'); }
    else toast('No se pudo lanzar la actualización. Revisa la conexión.', 'err');
    return;
  }
  S.actualizandoCartera = true; render();
  toast('Descargando precios… suele tardar 1-2 minutos', 'ok');
  const t0 = Date.now();
  const mirar = async () => {
    let ahora = ''; try { ahora = await estadoPreciosAhora(); } catch (e) { /* reintenta */ }
    if (ahora && ahora !== antes) {
      await loadAll(); S.actualizandoCartera = false; render(); toast('Cartera actualizada con los últimos precios', 'ok'); return;
    }
    if (Date.now() - t0 > 6 * 60000) { S.actualizandoCartera = false; render(); toast('Está tardando más de lo normal. Los precios aparecerán solos en cuanto termine.', 'warn'); return; }
    setTimeout(mirar, 10000);
  };
  setTimeout(mirar, 20000);
};
