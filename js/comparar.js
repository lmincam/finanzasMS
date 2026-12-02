'use strict';
/* =====================================================================
   Inicio › Análisis › Comparar periodos
   ---------------------------------------------------------------------
   Un mes, un trimestre o un año frente al anterior o frente al mismo
   periodo del año pasado, categoría a categoría (con sus subcategorías).
   Si el periodo está en curso, se compara solo hasta el mismo punto
   (p. ej. enero–noviembre frente a enero–noviembre del año pasado).
   Usa los meses de nómina, igual que el resto de la app.
   Depende de: calculos.js, analisis.js
   ===================================================================== */

const CMP_G = [['mes', 'Mes'], ['tri', 'Trimestre'], ['anio', 'Año']];
const CMP_VS = [['anio', 'vs. hace un año'], ['prev', 'vs. el anterior']];
const trimDe = ym => { const [y, m] = ym.split('-').map(Number); return { y, q: Math.floor((m - 1) / 3) + 1, ini: `${y}-${pad(Math.floor((m - 1) / 3) * 3 + 1)}` }; };
const mesesDesde = (ini, n) => Array.from({ length: n }, (_, i) => addMonths(ini, i));

/** Los dos periodos a comparar: { A, B, la, lb, parcial }. A = el elegido; B = con el que se compara. */
function periodosComparar(c = S.cmp) {
  let A, B, la, lb;
  if (c.g === 'anio') {
    const y = +c.ref.slice(0, 4); A = mesesDesde(`${y}-01`, 12); B = mesesDesde(`${y - 1}-01`, 12); la = String(y); lb = String(y - 1);
  } else if (c.g === 'tri') {
    const t = trimDe(c.ref); A = mesesDesde(t.ini, 3);
    const bIni = addMonths(t.ini, c.vs === 'anio' ? -12 : -3), tb = trimDe(bIni); B = mesesDesde(bIni, 3);
    la = `T${t.q} ${t.y}`; lb = `T${tb.q} ${tb.y}`;
  } else {
    A = [c.ref]; B = [addMonths(c.ref, c.vs === 'anio' ? -12 : -1)]; la = ymLabel(A[0]); lb = ymLabel(B[0]);
  }
  // Periodo en curso: se corta en el mes actual y el otro, en el mismo punto
  const hoy = mesActual(), n = A.filter(m => m <= hoy).length, parcial = n > 0 && n < A.length;
  if (parcial) { A = A.slice(0, n); B = B.slice(0, n); const mc = ym => ymLabel(ym, true).split(' ')[0]; la += n > 1 ? ` (${mc(A[0])}–${mc(A[n - 1])})` : ` (${mc(A[0])})`; lb += ' (mismos meses)'; }
  return { A, B, la, lb, parcial, enCurso: A.includes(hoy) && cicloAbierto(hoy) };
}

/** Gasto por categoría (raíz y subcategoría) de unos meses: Map id → €. '_none' = sin categoría. */
function gastoPorCategoria(months) {
  const set = new Set(months), out = new Map();
  for (const m of S.movimientos) {
    if (m.tipo !== 'gasto' || !set.has(mesDe(m))) continue;
    const v = -num(m.importe), c = catById(m.categoria_id), r = rootOf(c);
    const kr = r ? r.id : '_none'; out.set(kr, (out.get(kr) || 0) + v);
    if (c && c.parent_id) out.set(c.id, (out.get(c.id) || 0) + v);
  }
  return out;
}

/** Línea corta para los recuadros: «antes 783 € · +1.575 € (+201 %)». */
const deltaCorto = (a, b, inverso = false, antes = 'antes') => {
  const d = a - b; if (Math.abs(d) < 0.5) return `${antes} ${fmtEUR(b, 0)} · igual`;
  const p = b > 0.5 ? d / b : null, malo = inverso ? d < 0 : d > 0;
  return `${antes} ${fmtEUR(b, 0)} · <b class="${malo ? 'neg' : 'pos'}">${d > 0 ? '+' : '−'}${fmtEUR(Math.abs(d), 0)}${p !== null && Math.abs(p) < 10 ? ` (${d > 0 ? '+' : '−'}${fmtNum(Math.abs(p) * 100, 0)} %)` : ''}</b>`;
};
const deltaTxt = (a, b, inverso = false) => {
  const d = a - b; if (Math.abs(d) < 0.5) return '<span class="muted">=</span>';
  const p = b > 0.5 ? d / b : null, malo = inverso ? d < 0 : d > 0;
  return `<b class="${malo ? 'neg' : 'pos'}">${d > 0 ? '+' : '−'}${fmtEUR(Math.abs(d), 0)}</b>${p !== null ? `<small>${d > 0 ? '+' : ''}${fmtNum(p * 100, 0)} %</small>` : '<small>nuevo</small>'}`;
};

function seccionComparar() {
  if (!S.cmp) S.cmp = { g: 'mes', vs: 'anio', ref: mesActual() };
  const c = S.cmp, P = periodosComparar(c);
  const sa = periodStats(P.A), sb = periodStats(P.B), ga = gastoPorCategoria(P.A), gb = gastoPorCategoria(P.B);
  const hayB = sb.movs.some(m => m.tipo !== 'transferencia');
  const roots = [...S.categorias.filter(x => x.tipo === 'gasto' && !x.parent_id), { id: '_none', nombre: 'Sin categoría', color: '#94a3b8' }]
    .map(r => ({ r, a: ga.get(r.id) || 0, b: gb.get(r.id) || 0 })).filter(x => Math.abs(x.a) > 0.5 || Math.abs(x.b) > 0.5)
    .sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b));
  const max = Math.max(1, ...roots.map(x => Math.max(x.a, x.b)));
  const abiertas = S.cmpOpen || (S.cmpOpen = new Set());
  const fila = (n, color, a, b, sub = false, id = '') => `<div class="cmp-row ${sub ? 'sub' : ''}${id ? ' clickable' : ''}"${id ? ` data-action="cmp-toggle" data-id="${id}" role="button" tabindex="0"` : ''}>
      <div class="cmp-n">${sub ? '' : `<i style="background:${esc(color || '#94a3b8')}"></i>`}<span>${esc(n)}</span>${id ? `<em class="cmp-chev ${abiertas.has(id) ? 'on' : ''}">›</em>` : ''}</div>
      <div class="cmp-bars"><span class="a" style="width:${(Math.max(0, a) / max * 100).toFixed(1)}%;background:${esc(color || '#2563eb')}"></span><span class="b" style="width:${(Math.max(0, b) / max * 100).toFixed(1)}%"></span></div>
      <div class="cmp-v"><b>${fmtEUR(a, 0)}</b><small>${fmtEUR(b, 0)}</small></div>
      <div class="cmp-d">${deltaTxt(a, b)}</div></div>`;
  const filas = roots.map(({ r, a, b }) => {
    const subs = r.id === '_none' ? [] : childrenOf(r.id).map(s => ({ s, a: ga.get(s.id) || 0, b: gb.get(s.id) || 0 })).filter(x => Math.abs(x.a) > 0.5 || Math.abs(x.b) > 0.5).sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b));
    return fila(r.nombre, r.color, a, b, false, subs.length ? r.id : '') + (abiertas.has(r.id) ? subs.map(x => fila(x.s.nombre, x.s.color, x.a, x.b, true)).join('') : '');
  }).join('');
  // Lo que más ha cambiado
  const cambios = roots.filter(x => x.r.id !== '_none').map(x => ({ n: x.r.nombre, d: x.a - x.b })).filter(x => Math.abs(x.d) >= 10).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 3);
  const resumen = (l, a, b, inverso) => `<div><span>${l}</span><b class="${l === 'Balance' ? (a >= 0 ? 'pos' : 'neg') : ''}">${fmtEUR(a, 0)}</b><small>${hayB ? deltaCorto(a, b, inverso) : 'sin datos para comparar'}</small></div>`;
  return `<div class="card cmp-card">
    <div class="cmp-ctl"><div class="seg">${CMP_G.map(([k, l]) => `<button type="button" data-action="cmp-g" data-k="${k}" class="${c.g === k ? 'active' : ''}">${l}</button>`).join('')}</div>
      ${c.g !== 'anio' ? `<div class="seg">${CMP_VS.map(([k, l]) => `<button type="button" data-action="cmp-vs" data-k="${k}" class="${c.vs === k ? 'active' : ''}">${l}</button>`).join('')}</div>` : ''}</div>
    <div class="cmp-nav"><button class="btn sm ghost" data-action="cmp-shift" data-d="-1" aria-label="Anterior">‹</button>
      <div class="cmp-tit"><b>${esc(P.la)}</b><span>frente a ${esc(P.lb)}</span></div>
      <button class="btn sm ghost" data-action="cmp-shift" data-d="1" aria-label="Siguiente" ${P.A[P.A.length - 1] >= mesActual() ? 'disabled' : ''}>›</button></div>
    ${P.enCurso ? '<div class="small muted" style="text-align:center;margin-top:-4px">Mes en curso: aún faltan gastos por llegar.</div>' : ''}
    <div class="iv-stats c3 cmp-ks2">${resumen('Ingresos', sa.ingresos, sb.ingresos, true)}${resumen('Gastos', sa.gastosCaja, sb.gastosCaja)}${resumen('Balance', sa.ahorro, sb.ahorro, true)}</div>
    ${cambios.length && hayB ? `<div class="cmp-camb">${cambios.map(x => `<span class="${x.d > 0 ? 'neg' : 'pos'}">${x.d > 0 ? '▲' : '▼'} ${esc(x.n)} ${x.d > 0 ? '+' : '−'}${fmtEUR(Math.abs(x.d), 0)}</span>`).join('')}</div>` : ''}
  </div>
  <div class="card"><div class="card-head"><h3>Por categoría</h3><span class="cmp-leg"><i class="a"></i>${esc(P.la.split(' (')[0])}<i class="b"></i>${esc(P.lb.split(' (')[0])}</span></div>
    ${!hayB ? `<div class="banner amber" style="margin-bottom:10px">No hay movimientos de ${esc(P.lb.split(' (')[0])}: la comparación saldrá cuando tengáis historial de esas fechas.</div>` : ''}
    ${filas ? `<div class="cmp-list">${filas}</div>` : '<div class="empty">Sin gastos en ninguno de los dos periodos.</div>'}
    <div class="small muted" style="margin-top:8px">Gasto que ha salido de las cuentas (incluye el capital de las cuotas), por meses de nómina. Toca una categoría para ver sus subcategorías.</div></div>`;
}

Object.assign(Actions, {
  'cmp-g': el => { S.cmp.g = el.dataset.k; render(); },
  'cmp-vs': el => { S.cmp.vs = el.dataset.k; render(); },
  'cmp-shift': el => { const paso = { mes: 1, tri: 3, anio: 12 }[S.cmp.g]; const n = addMonths(S.cmp.ref, +el.dataset.d * paso); S.cmp.ref = n > mesActual() ? mesActual() : n; render(); },
  'cmp-toggle': el => { const s = S.cmpOpen || (S.cmpOpen = new Set()); s.has(el.dataset.id) ? s.delete(el.dataset.id) : s.add(el.dataset.id); render(); }
});
