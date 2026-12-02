'use strict';
/* =====================================================================
   Inicio › Análisis › Estadísticas
   ---------------------------------------------------------------------
   Ingresos, gastos y balance por día, semana, mes o año, comparados con
   el periodo anterior: gráfico de los últimos periodos (tocar una barra
   lo elige), gasto por categoría frente al anterior y mayores gastos.
   Día y semana van por fecha (semana de lunes a domingo); mes y año, por
   mes de nómina, igual que el resto de la app. Las transferencias entre
   cuentas no cuentan.
   Depende de: calculos.js, comparar.js (deltaTxt), cuentas.js (movRow)
   ===================================================================== */

const EST_G = [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']];
const EST_N = { dia: 14, semana: 12, mes: 12, anio: 5 };
const DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const diaSemana = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
const lunesDe = iso => addDias(iso, -((diaSemana(iso) + 6) % 7));
/** Clave del periodo de un movimiento según la granularidad. */
function claveEst(m, g) {
  if (g === 'dia') return m.fecha;
  if (g === 'semana') return lunesDe(m.fecha);
  const ym = mesDe(m); return g === 'mes' ? ym : (ym || '').slice(0, 4);
}
const claveHoy = g => g === 'dia' ? todayISO() : g === 'semana' ? lunesDe(todayISO()) : g === 'mes' ? mesActual() : mesActual().slice(0, 4);
const moverEst = (k, g, n) => g === 'dia' ? addDias(k, n) : g === 'semana' ? addDias(k, 7 * n) : g === 'mes' ? addMonths(k, n) : String(+k + n);
function etiquetaEst(k, g, corta = false) {
  if (g === 'dia') return corta ? `${DIAS_C[diaSemana(k)]} ${fmtDate(k).slice(0, 5)}` : `${DIAS_C[diaSemana(k)]} ${fmtDate(k)}`;
  if (g === 'semana') return corta ? fmtDate(k).slice(0, 5) : `Semana del ${fmtDate(k).slice(0, 5)} al ${fmtDate(addDias(k, 6)).slice(0, 5)}`;
  if (g === 'mes') return ymLabel(k, corta);
  return k;
}
const nombreUnidad = { dia: 'al día anterior', semana: 'a la semana anterior', mes: 'al mes anterior', anio: 'al año anterior' };

/** Totales por periodo: Map clave → { ing, gas, movs }. */
function totalesEst(g) {
  const T = new Map();
  for (const m of S.movimientos) {
    if (m.tipo === 'transferencia' || !m.fecha) continue;
    const k = claveEst(m, g); if (!k) continue;
    const o = T.get(k) || { ing: 0, gas: 0, movs: [] };
    if (m.tipo === 'ingreso') o.ing += num(m.importe); else o.gas -= num(m.importe);
    o.movs.push(m); T.set(k, o);
  }
  return T;
}
const vacioEst = { ing: 0, gas: 0, movs: [] };

function seccionEstadisticas() {
  const g = (S.est && S.est.g) || 'mes', hoyK = claveHoy(g);
  if (!S.est || S.est.g !== g || !S.est.ref) S.est = { g, ref: hoyK };
  const ref = S.est.ref > hoyK ? hoyK : S.est.ref, prev = moverEst(ref, g, -1);
  const T = totalesEst(g), A = T.get(ref) || vacioEst, B = T.get(prev) || vacioEst;
  // Serie: termina en el periodo elegido o, si hay posteriores, un poco después (para ver lo que vino luego)
  let fin = ref; for (let i = 0; i < Math.floor(EST_N[g] / 3) && moverEst(fin, g, 1) <= hoyK; i++) fin = moverEst(fin, g, 1);
  const serie = Array.from({ length: EST_N[g] }, (_, i) => moverEst(fin, g, i - EST_N[g] + 1));
  const datosSerie = serie.map(k => ({ k, ...(T.get(k) || vacioEst) }));
  const conDatos = datosSerie.filter(x => x.k !== ref && x.k <= hoyK && (x.ing || x.gas));
  const mediaGas = conDatos.length ? sum(conDatos, 'gas') / conDatos.length : null;
  const enCurso = ref === hoyK;
  // Gasto por categoría principal: este periodo frente al anterior
  const porRaiz = movs => { const o = new Map(); for (const m of movs) if (m.tipo === 'gasto') { const r = rootOf(catById(m.categoria_id)); const k = r ? r.id : '_none'; o.set(k, (o.get(k) || 0) - num(m.importe)); } return o; };
  const ca = porRaiz(A.movs), cb = porRaiz(B.movs);
  const cats = [...new Set([...ca.keys(), ...cb.keys()])].map(k => ({ k, c: k === '_none' ? { nombre: 'Sin categoría', color: '#94a3b8' } : catById(k), a: ca.get(k) || 0, b: cb.get(k) || 0 }))
    .filter(x => x.c && (Math.abs(x.a) > 0.5 || Math.abs(x.b) > 0.5)).sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b));
  const max = Math.max(1, ...cats.map(x => Math.max(x.a, x.b)));
  const top = A.movs.filter(m => m.tipo === 'gasto' && num(m.importe) < 0).sort((x, y) => num(x.importe) - num(y.importe)).slice(0, 5);
  const k3 = (l, a, b, inv) => `<div><span>${l}</span><b class="${l === 'Balance' ? (a >= 0 ? 'pos' : 'neg') : ''}">${fmtEUR(a, 0)}</b><small>${deltaCorto(a, b, inv)}</small></div>`;
  S._est = { datosSerie, ref, g };
  return `<div class="card cmp-card">
    <div class="cmp-ctl"><div class="seg">${EST_G.map(([k, l]) => `<button type="button" data-action="est-g" data-k="${k}" class="${g === k ? 'active' : ''}">${l}</button>`).join('')}</div></div>
    <div class="cmp-nav"><button class="btn sm ghost" data-action="est-shift" data-d="-1" aria-label="Anterior">‹</button>
      <div class="cmp-tit"><b>${esc(etiquetaEst(ref, g))}</b><span>${enCurso ? 'en curso · ' : ''}frente ${nombreUnidad[g]}</span></div>
      <button class="btn sm ghost" data-action="est-shift" data-d="1" aria-label="Siguiente" ${enCurso ? 'disabled' : ''}>›</button></div>
    <div class="iv-stats c3 cmp-ks2">${k3('Ingresos', A.ing, B.ing, true)}${k3('Gastos', A.gas, B.gas)}${k3('Balance', A.ing - A.gas, B.ing - B.gas, true)}</div>
    ${mediaGas !== null ? `<div class="small muted est-media">Gasto medio por ${{ dia: 'día', semana: 'semana', mes: 'mes', anio: 'año' }[g]}: <b>${fmtEUR(mediaGas, 0)}</b> (últimos ${conDatos.length})${A.gas && mediaGas ? ` · este ${A.gas > mediaGas ? `<b class="neg">${fmtPct(A.gas / mediaGas - 1, 0)} por encima</b>` : `<b class="pos">${fmtPct(1 - A.gas / mediaGas, 0)} por debajo</b>`}` : ''}</div>` : ''}
  </div>
  <div class="card"><div class="card-head"><h3>Últimos ${EST_N[g]} ${{ dia: 'días', semana: 'semanas', mes: 'meses', anio: 'años' }[g]}</h3><span class="sub">Toca una barra para verla</span></div><div class="chart-box"><canvas id="ch-est"></canvas></div></div>
  <div class="card"><div class="card-head"><h3>Gasto por categoría</h3><span class="cmp-leg"><i class="a"></i>${esc(etiquetaEst(ref, g, true))}<i class="b"></i>${esc(etiquetaEst(prev, g, true))}</span></div>
    ${cats.length ? `<div class="cmp-list">${cats.map(x => `<div class="cmp-row"><div class="cmp-n"><i style="background:${esc(x.c.color || '#94a3b8')}"></i><span>${esc(x.c.nombre)}</span></div>
      <div class="cmp-bars"><span class="a" style="width:${(Math.max(0, x.a) / max * 100).toFixed(1)}%;background:${esc(x.c.color || '#2563eb')}"></span><span class="b" style="width:${(Math.max(0, x.b) / max * 100).toFixed(1)}%"></span></div>
      <div class="cmp-v"><b>${fmtEUR(x.a, 0)}</b><small>${fmtEUR(x.b, 0)}</small></div><div class="cmp-d">${deltaTxt(x.a, x.b)}</div></div>`).join('')}</div>` : '<div class="empty">Sin gastos en estos dos periodos.</div>'}</div>
  ${top.length ? `<div class="card"><div class="card-head"><h3>Mayores gastos</h3><span class="sub">${esc(etiquetaEst(ref, g))}</span></div><div class="mv-list">${top.map(movRow).join('')}</div></div>` : ''}`;
}
function graficoEstadisticas() {
  const E = S._est; if (!E || !document.getElementById('ch-est')) return;
  const sel = E.datosSerie.map(x => x.k === E.ref);
  mkChart('ch-est', { type: 'bar', data: { labels: E.datosSerie.map(x => etiquetaEst(x.k, E.g, true)), datasets: [
    { label: 'Ingresos', data: E.datosSerie.map(x => round2(x.ing)), backgroundColor: sel.map(s => s ? '#16a34a' : '#86efac'), borderRadius: 4 },
    { label: 'Gastos', data: E.datosSerie.map(x => round2(x.gas)), backgroundColor: sel.map(s => s ? '#dc2626' : '#fca5a5'), borderRadius: 4 }] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { y: euroAxis, x: { grid: { display: false } } },
      onClick: (ev, els) => { if (!els || !els.length) return; const k = E.datosSerie[els[0].index].k; if (k <= claveHoy(E.g)) { S.est.ref = k; render(); } } } });
}

Object.assign(Actions, {
  'est-g': el => { S.est = { g: el.dataset.k, ref: claveHoy(el.dataset.k) }; render(); },
  'est-shift': el => { const g = S.est.g, n = moverEst(S.est.ref, g, +el.dataset.d), h = claveHoy(g); S.est.ref = n > h ? h : n; render(); }
});
