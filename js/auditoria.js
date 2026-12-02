'use strict';
/* =====================================================================
   PESTAÑA · AUDITORÍA TRIMESTRAL
   ---------------------------------------------------------------------
   Fotos patrimoniales por trimestre y evolución histórica.
   Depende de: datos.js, calculos.js, ui.js, graficos.js
   ===================================================================== */

/* ---------- Evolución: lo mensual automático manda; las fotos trimestrales quedan como histórico opcional ---------- */
const EV_COMP = [['liquidez', 'Liquidez', '#0ea5e9', 1], ['inversiones', 'Inversiones', '#8b5cf6', 1], ['inmuebles', 'Inmuebles', '#1e40af', 1], ['vehiculos', 'Vehículos', '#f59e0b', 1], ['deudas', 'Deudas', '#ef4444', -1]];
const mesesPat = () => [...S.patrimonio_mensual].sort((a, b) => a.anio_mes < b.anio_mes ? -1 : 1);
/** Qué explica el cambio entre dos fotos: cuánto aportó cada apartado (las deudas suman cuando bajan). */
function explicaCambio(a, b) { return EV_COMP.map(([k, l, c, sg]) => ({ k, l, c, v: round2((num(b[k]) - num(a[k])) * sg) })).filter(x => Math.abs(x.v) >= 1); }
function bloqueExplica(titulo, a, b) {
  if (!a || !b) return '';
  const xs = explicaCambio(a, b), tot = round2(num(b.patrimonio_neto) - num(a.patrimonio_neto)), max = Math.max(1, ...xs.map(x => Math.abs(x.v)));
  const ahorro = sum(xs.filter(x => ['liquidez', 'inversiones', 'deudas'].includes(x.k)), 'v'), reval = sum(xs.filter(x => ['inmuebles', 'vehiculos'].includes(x.k)), 'v');
  return `<div class="ev-exp"><div class="ev-exp-h"><span>${titulo}</span><b class="${tot >= 0 ? 'pos' : 'neg'}">${signed(tot, 0)}</b></div>
    <div class="ev-bars">${xs.map(x => `<div class="ev-b"><span>${x.l}${x.k === 'deudas' ? '<small> (bajan)</small>' : ''}</span><div class="ev-track"><i class="${x.v >= 0 ? 'p' : 'n'}" style="width:${(Math.abs(x.v) / max * 50).toFixed(1)}%;background:${x.c}"></i></div><b class="${x.v >= 0 ? 'pos' : 'neg'}">${signed(x.v, 0)}</b></div>`).join('') || '<div class="small muted">Sin cambios.</div>'}</div>
    ${xs.length ? `<div class="ev-sum"><span>Ahorro y deuda pagada <b class="${ahorro >= 0 ? 'pos' : 'neg'}">${signed(ahorro, 0)}</b></span><span>Revalorización de bienes <b class="${reval >= 0 ? 'pos' : 'neg'}">${signed(reval, 0)}</b></span></div>` : ''}</div>`;
}
function renderAuditoria() {
  const el = $('#tab-auditoria');
  const P = Calc.patrimonio(), t = todayISO(), y = +t.slice(0, 4), q = quarterOf(t);
  const snaps = [...S.snapshots].sort((a, b) => (a.anio - b.anio) || (a.trimestre - b.trimestre));
  const find = (yy, qq) => snaps.find(s => s.anio === yy && s.trimestre === qq);
  const ms = mesesPat(), ult = ms[ms.length - 1], ant = ms[ms.length - 2] || null;
  const iniAnio = ms.filter(m => m.anio_mes < String(y)).pop() || ms.find(m => m.anio_mes.startsWith(String(y))) || null;
  const media = ms.length > 1 ? (num(ult.patrimonio_neto) - num(ms[0].patrimonio_neto)) / (ms.length - 1) : null;
  // Años: del primer al último mes de cada año (con el cierre del año anterior como inicio si existe)
  const anios = [...new Set(ms.map(m => m.anio_mes.slice(0, 4)))].map(a => { const xs = ms.filter(m => m.anio_mes.startsWith(a)), prev = ms.filter(m => m.anio_mes < a).pop() || xs[0], fin = xs[xs.length - 1];
    const d = num(fin.patrimonio_neto) - num(prev.patrimonio_neto); return { a, ini: prev, fin, d, pct: num(prev.patrimonio_neto) ? d / Math.abs(num(prev.patrimonio_neto)) : null, n: xs.length }; }).reverse();
  el.innerHTML = `
    <div class="section-head"><div><h2>Evolución del patrimonio</h2><div class="small muted">Se guarda sola cada mes al abrir la app · ${ms.length} mes${ms.length === 1 ? '' : 'es'} registrados</div></div></div>
    ${!S.v5 ? '<div class="banner amber">Ejecuta <code>sql/esquema_completo.sql</code> para guardar automáticamente la evolución mensual.</div>' : ''}
    ${ult ? `<div class="iv-stats dl-tot">
      <div><span>Patrimonio neto hoy</span><b>${fmtEUR(P.neto, 0)}</b><small>con ${fmtEUR(P.activos, 0)} tenéis y ${fmtEUR(P.deudas, 0)} debéis</small></div>
      <div><span>Este mes</span><b class="${ant && num(ult.patrimonio_neto) >= num(ant.patrimonio_neto) ? 'pos' : 'neg'}">${ant ? signed(round2(num(ult.patrimonio_neto) - num(ant.patrimonio_neto)), 0) : '—'}</b><small>${ant ? `frente al cierre de ${ymLabel(ant.anio_mes)}` : 'el mes que viene verás la variación'}</small></div>
      <div><span>En ${y}</span><b class="${iniAnio && num(ult.patrimonio_neto) >= num(iniAnio.patrimonio_neto) ? 'pos' : 'neg'}">${iniAnio && iniAnio !== ult ? signed(round2(num(ult.patrimonio_neto) - num(iniAnio.patrimonio_neto)), 0) : '—'}</b><small>${iniAnio && iniAnio !== ult ? `desde ${ymLabel(iniAnio.anio_mes)}` : ''}</small></div>
      <div><span>Media al mes</span><b class="${media >= 0 ? 'pos' : 'neg'}">${media !== null ? signed(round2(media), 0) : '—'}</b><small>${ms.length > 1 ? `desde ${ymLabel(ms[0].anio_mes)}` : ''}</small></div></div>
    <div class="card iv-card"><div class="card-head"><div><h3>Cómo ha crecido</h3><span class="sub">Lo que tenéis por apartados, lo que debéis y el patrimonio neto, mes a mes</span></div></div>
      ${ms.length > 1 ? '<div class="chart-box"><canvas id="ch-mensual"></canvas></div>' : '<div class="empty">Desde el mes que viene se irá dibujando solo.</div>'}</div>
    <div class="ev-grid">
      <div class="card iv-card"><div class="card-head"><div><h3>Qué explica el cambio</h3><span class="sub">Cuánto ha aportado cada apartado</span></div></div>
        ${ant ? bloqueExplica(`Este mes (desde ${ymLabel(ant.anio_mes, true)})`, ant, ult) : '<div class="empty">Necesita dos meses registrados.</div>'}
        ${iniAnio && iniAnio !== ult && iniAnio !== ant ? bloqueExplica(`En ${y} (desde ${ymLabel(iniAnio.anio_mes, true)})`, iniAnio, ult) : ''}</div>
      <div class="card iv-card"><div class="card-head"><div><h3>Año a año</h3><span class="sub">Del cierre del año anterior al último mes</span></div></div>
        <div class="ev-anios">${anios.map(o => `<div><b>${o.a}</b><span>${fmtEUR(o.ini.patrimonio_neto, 0)} → ${fmtEUR(o.fin.patrimonio_neto, 0)}<small>${o.n} mes${o.n === 1 ? '' : 'es'}</small></span><b class="${o.d >= 0 ? 'pos' : 'neg'}">${signed(round2(o.d), 0)}${o.pct !== null ? `<small> · ${o.pct >= 0 ? '+' : ''}${fmtPct(o.pct, 1)}</small>` : ''}</b></div>`).join('')}</div></div>
    </div>
    <details class="inm-det" ${S.evDet ? 'open' : ''} data-ev="mes"><summary><span>📅 Detalle por mes</span><small>${ms.length} mes${ms.length === 1 ? '' : 'es'}</small><span class="iv-pd-ch">›</span></summary><div class="inm-det-b"><div class="tbl-wrap"><table class="tbl tbl-nowrap"><thead><tr><th>Mes</th>${EV_COMP.map(c => `<th class="right">${c[1]}</th>`).join('')}<th class="right">Neto</th><th class="right">Δ mes</th></tr></thead><tbody>
      ${ms.slice().reverse().map((m, i, arr) => { const p = arr[i + 1], d = p ? num(m.patrimonio_neto) - num(p.patrimonio_neto) : null;
        return `<tr><td>${ymLabel(m.anio_mes, true)}</td>${EV_COMP.map(c => `<td class="right num ${c[0] === 'deudas' ? 'neg' : ''}">${c[0] === 'deudas' ? '−' : ''}${fmtEUR(m[c[0]], 0)}</td>`).join('')}<td class="right num"><b>${fmtEUR(m.patrimonio_neto, 0)}</b></td><td class="right num ${d === null ? 'muted' : d >= 0 ? 'pos' : 'neg'}">${d === null ? '—' : signed(round2(d), 0)}</td></tr>`; }).join('')}</tbody></table></div></div></details>` : ''}
    <details class="inm-det" data-ev="fotos" ${S.evFotos ? 'open' : ''}><summary><span>📸 Fotos trimestrales</span><small>${snaps.length ? `${snaps.length} guardada${snaps.length === 1 ? '' : 's'} · opcional` : 'opcional'}</small><span class="iv-pd-ch">›</span></summary><div class="inm-det-b">
      <p class="small muted">Una foto «oficial» de cada trimestre, para comparar trimestres y años con calma. La evolución de arriba no las necesita.</p>
      ${snaps.length ? `<div class="chart-box sm"><canvas id="ch-snap"></canvas></div><div class="tbl-wrap"><table class="tbl tbl-nowrap"><thead><tr>
      <th>Periodo</th><th>Fecha</th><th class="right">Liquidez</th><th class="right">Inversiones</th><th class="right">Inmuebles</th><th class="right">Vehículos</th><th class="right">Deudas</th><th class="right">Neto</th><th class="right">Δ trimestre</th><th class="right">Δ año</th><th></th></tr></thead><tbody>
      ${snaps.slice().reverse().map(s => {
        const idx = snaps.indexOf(s), prev = idx > 0 ? snaps[idx - 1] : null, yoy = find(s.anio - 1, s.trimestre);
        const dq = prev ? num(s.patrimonio_neto) - num(prev.patrimonio_neto) : null, dy = yoy ? num(s.patrimonio_neto) - num(yoy.patrimonio_neto) : null;
        return `<tr><td><b>T${s.trimestre} ${s.anio}</b>${s.notas ? `<div class="small muted">${esc(s.notas)}</div>` : ''}</td><td class="small">${fmtDate(s.fecha)}</td>
          <td class="right num">${fmtEUR(s.liquidez, 0)}</td><td class="right num">${fmtEUR(s.inversiones, 0)}</td><td class="right num">${fmtEUR(s.inmuebles, 0)}</td><td class="right num">${fmtEUR(s.vehiculos, 0)}</td>
          <td class="right num neg">−${fmtEUR(s.deudas, 0)}</td><td class="right num"><b>${fmtEUR(s.patrimonio_neto, 0)}</b></td>
          <td class="right num ${dq === null ? 'muted' : dq >= 0 ? 'pos' : 'neg'}">${dq === null ? '—' : signed(dq, 0)}</td><td class="right num ${dy === null ? 'muted' : dy >= 0 ? 'pos' : 'neg'}">${dy === null ? '—' : signed(dy, 0)}</td>
          <td><button class="mini" data-action="snap-del" data-id="${s.id}">🗑</button></td></tr>`; }).join('')}</tbody></table></div>` : ''}
      <div class="snap-form" style="margin-top:12px"><div class="inm-kv">${EV_COMP.map(c => `<div><span>${c[1]}</span><b>${c[0] === 'deudas' ? '−' : ''}${fmtEUR(P[c[0]], 0)}</b></div>`).join('')}<div><span>Patrimonio neto</span><b>${fmtEUR(P.neto, 0)}</b></div></div>
        <div class="form-grid" style="margin-top:12px">
          <div><label>Año</label><input type="number" id="snap-anio" value="${y}"></div>
          <div><label>Trimestre</label><select id="snap-q">${[1, 2, 3, 4].map(n => `<option value="${n}" ${n === q ? 'selected' : ''}>T${n} (${['ene–mar', 'abr–jun', 'jul–sep', 'oct–dic'][n - 1]})</option>`).join('')}</select></div>
          <div class="full"><label>Notas del trimestre</label><input id="snap-notas" placeholder="Ej: revalorización piso, aportación extra…"></div>
          <div class="full actions"><button class="btn success" data-action="snap-save">Guardar foto con los valores de hoy</button></div>
        </div></div></div></details>`;
  el.querySelectorAll('details[data-ev]').forEach(d => d.addEventListener('toggle', () => { if (d.dataset.ev === 'mes') S.evDet = d.open; else { S.evFotos = d.open; if (d.open) chartSnaps(snaps); } }));
  if (S.evFotos) chartSnaps(snaps);
  chartMensual();
}
function chartSnaps(snaps) {
  if (!snaps.length || !document.getElementById('ch-snap')) return;
  mkChart('ch-snap', { type: 'bar', data: { labels: snaps.map(s => `T${s.trimestre} ${s.anio}`), datasets: [
    ...EV_COMP.map(([k, l, c, sg]) => ({ label: l, data: snaps.map(s => sg * num(s[k])), backgroundColor: c, stack: 's', order: 2 })),
    { type: 'line', label: 'Patrimonio neto', data: snaps.map(s => num(s.patrimonio_neto)), borderColor: '#10b981', backgroundColor: '#10b981', borderWidth: 3, tension: .25, order: 1 }] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { x: { stacked: true, grid: { display: false } }, y: { ...euroAxis, stacked: true } } } });
}

async function snapSave(btn) {
  const anio = parseInt($('#snap-anio').value, 10), trimestre = parseInt($('#snap-q').value, 10);
  if (!anio || !trimestre) { toast('Indica año y trimestre', 'warn'); return; }
  const prev = S.snapshots.find(s => s.anio === anio && s.trimestre === trimestre);
  if (prev && !(await confirmDlg(`Ya existe una foto de <b>Q${trimestre} ${anio}</b> (${fmtEUR(prev.patrimonio_neto, 0)}). ¿Sobrescribirla con los valores actuales?`, 'Sobrescribir', false))) return;
  const P = Calc.patrimonio();
  const row = {
    anio, trimestre, fecha: todayISO(), liquidez: round2(P.liquidez), inversiones: round2(P.inversiones), inmuebles: round2(P.inmuebles),
    vehiculos: round2(P.vehiculos), deudas: round2(P.deudas), patrimonio_neto: round2(P.neto), notas: $('#snap-notas').value.trim() || (prev ? prev.notas : null),
    detalle: {
      cuentas: P.det.map(d => ({ ...d, valor: round2(d.valor) })),
      inmuebles: S.inmuebles.map(i => ({ nombre: i.nombre, valor: num(i.valor_mercado) })),
      vehiculos: S.vehiculos.map(v => ({ nombre: v.nombre, valor: num(v.valor_actual) })),
      deudas: S.deudas.map(d => ({ nombre: d.nombre, pendiente: deudaInfo(d).pendienteHoy }))
    }
  };
  const r = await withSaving(btn, async () => { if (prev) await DB.update('snapshots', prev.id, row); else await DB.insert('snapshots', [row]); await reloadTable('snapshots'); }, `Foto Q${trimestre} ${anio} guardada ✓`);
  if (r !== FAIL) render();
}

/* ---------- Evolución mensual automática ---------- */
/** Guarda (o actualiza) la foto del patrimonio del mes actual. Se ejecuta cada vez que se abre la app. */
async function fotoMensual() {
  if (!S.v5) return;
  const P = Calc.patrimonio(), ym = ymOf(todayISO());
  const row = { anio_mes: ym, fecha: todayISO(), liquidez: round2(P.liquidez), inversiones: round2(P.inversiones), inmuebles: round2(P.inmuebles),
    vehiculos: round2(P.vehiculos), deudas: round2(P.deudas), patrimonio_neto: round2(P.neto), detalle: { cuentas: P.det.map(d => ({ ...d, valor: round2(d.valor) })) }, updated_at: new Date().toISOString() };
  const prev = S.patrimonio_mensual.find(x => x.anio_mes === ym);
  if (prev && prev.fecha === row.fecha && num(prev.patrimonio_neto) === row.patrimonio_neto) return;
  await DB.upsert('patrimonio_mensual', row, 'anio_mes');
  await reloadTable('patrimonio_mensual');
}
AfterLoad.push(fotoMensual);
function chartMensual() {
  const ms = mesesPat(); if (ms.length < 2 || !document.getElementById('ch-mensual')) return;
  mkChart('ch-mensual', { type: 'bar', data: { labels: ms.map(m => ymLabel(m.anio_mes, true)), datasets: [
    ...EV_COMP.map(([k, l, c, sg]) => ({ label: l, data: ms.map(m => sg * num(m[k])), backgroundColor: c, stack: 's', borderRadius: 3, order: 2 })),
    { type: 'line', label: 'Patrimonio neto', data: ms.map(m => num(m.patrimonio_neto)), borderColor: '#10b981', backgroundColor: '#10b981', borderWidth: 3, pointRadius: 3, tension: .25, order: 1 }] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8 } }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmtEUR(Math.abs(c.parsed.y), 0)}` } } },
      scales: { x: { stacked: true, grid: { display: false } }, y: { ...euroAxis, stacked: true } } } });
}

Views.auditoria = renderAuditoria;

Object.assign(Actions, {
  'snap-save': el => snapSave(el),
  'snap-del': async el => { const s = S.snapshots.find(x => x.id === el.dataset.id); if (!(await confirmDlg(`¿Eliminar la foto de <b>Q${s.trimestre} ${s.anio}</b>?`, 'Eliminar'))) return; await withSaving(null, async () => { await DB.remove('snapshots', s.id); await reloadTable('snapshots'); }, 'Eliminada'); render(); }
});
