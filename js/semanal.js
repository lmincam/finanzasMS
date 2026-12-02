'use strict';
/* =====================================================================
   RESUMEN DE LA SEMANA
   ---------------------------------------------------------------------
   La primera vez que se abre la app cada semana (de lunes a domingo)
   sale un resumen de la anterior: lo gastado frente a lo normal, en qué,
   lo raro y lo que viene en los próximos 7 días. Si los avisos del
   sistema están activados, además llega como notificación.
   También se puede abrir cuando se quiera (Análisis › Semana, «Ir a…»).
   La app no tiene servidor: sin abrirla no puede avisar por su cuenta.
   ===================================================================== */

const SEM_KEY = 'pf_semana_vista';

function resumenSemanal(hoy = todayISO()) {
  const ini = addDias(lunesDe(hoy), -7), fin = addDias(ini, 6), enSem = (f, a, b) => f >= a && f <= b;
  const gastosDe = (a, b) => S.movimientos.filter(m => m.tipo === 'gasto' && num(m.importe) < 0 && enSem(m.fecha, a, b));
  const G = gastosDe(ini, fin), gastado = -sum(G, 'importe');
  // Lo normal: mediana de las 8 semanas anteriores con movimientos (sin contar las cuotas de préstamos, que son fijas)
  const cuotas = new Set(S.deudas.map(d => categoriaCuota(d)).filter(Boolean)), sinCuotas = xs => xs.filter(m => !cuotas.has(m.categoria_id));
  const previas = Array.from({ length: 8 }, (_, k) => { const a = addDias(ini, -7 * (k + 1)); return gastosDe(a, addDias(a, 6)); }).filter(xs => xs.length).map(xs => -sum(sinCuotas(xs), 'importe'));
  const normal = previas.length >= 3 ? median(previas) : null, variable = -sum(sinCuotas(G), 'importe');
  const ingresos = sum(S.movimientos.filter(m => m.tipo === 'ingreso' && num(m.importe) > 0 && enSem(m.fecha, ini, fin)), 'importe');
  const porCat = new Map(); for (const m of G) { const r = rootOf(catById(m.categoria_id)), k = r ? r.nombre : 'Sin categoría'; porCat.set(k, (porCat.get(k) || 0) - num(m.importe)); }
  const top = [...porCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const grande = [...G].sort((a, b) => num(a.importe) - num(b.importe))[0] || null;
  const raros = typeof esRaro === 'function' ? S.movimientos.filter(m => enSem(m.fecha, ini, fin) && esRaro(m)) : [];
  const sinCat = G.filter(m => !m.categoria_id).length;
  // Lo que viene en 7 días: vencimientos y cargos previstos
  const hasta = addDias(hoy, 7), viene = [];
  if (typeof listaVencimientos === 'function') for (const v of listaVencimientos(8).filter(v => v.dias >= 0 && v.fecha <= hasta)) viene.push({ fecha: v.fecha, t: v.titulo, imp: v.importe ? -v.importe : null });
  if (typeof calcularPrevision === 'function' && S.v52) { try { for (const m of calcularPrevision(2, false).meses) for (const x of m.items) if (x.fecha >= hoy && x.fecha <= hasta && !viene.some(v => v.fecha === x.fecha && Math.abs((v.imp || 0) - x.importe) < 1)) viene.push({ fecha: x.fecha, t: fraseNombre(x.concepto), imp: x.importe }); } catch (e) { /* sin previsión */ } }
  viene.sort((a, b) => a.fecha < b.fecha ? -1 : 1);
  // Presupuestos del mes que van justos
  let justos = [];
  try { const ym = mesActual(), st = periodStats([ym]); justos = budgetRows(st.movs.filter(m => m.tipo === 'gasto'), 1, [ym]).filter(r => r.lvl === 0 && r.bud > 0 && r.spent / r.bud >= 0.9).slice(0, 3).map(r => ({ n: r.nombre || '', pct: r.spent / r.bud })); } catch (e) { justos = []; }
  return { ini, fin, gastado, variable, normal, ingresos, top, grande, raros, sinCat, viene: viene.slice(0, 8), justos, n: G.length };
}

function htmlResumenSemanal(R) {
  const dif = R.normal ? R.variable / R.normal - 1 : null;
  const veredicto = !R.n ? 'No hay gastos apuntados esa semana: ¿falta importar el extracto del banco?' : R.normal === null ? 'Aún no hay semanas suficientes para saber qué es lo normal.' : Math.abs(dif) < 0.1 ? 'Una semana normal.' : dif > 0 ? `Habéis gastado <b>un ${fmtPct(dif, 0)} más</b> de lo normal.` : `Habéis gastado <b>un ${fmtPct(-dif, 0)} menos</b> de lo normal.`;
  return `<div class="sem">
    <h3>${icono('calendar', 'i-t')} Vuestra semana</h3><div class="small muted">Del ${fmtDate(R.ini)} al ${fmtDate(R.fin)}</div>
    <div class="iv-stats sem-stats">
      <div><span>Gastado</span><b>${fmtEUR(R.gastado, 0)}</b><small>${R.n} cargo${R.n === 1 ? '' : 's'}</small></div>
      <div><span>Lo normal</span><b>${R.normal !== null ? fmtEUR(R.normal, 0) : '—'}</b><small>${R.normal !== null ? 'sin cuotas de préstamos' : 'faltan semanas'}</small></div>
    </div>
    <p class="sem-ver">${veredicto}${R.ingresos > 0 ? ` Entraron ${fmtEUR(R.ingresos, 0)}.` : ''}</p>
    ${R.top.length ? `<div class="sub-title">En qué</div><div class="sem-l">${R.top.map(([n, v]) => `<div><span>${esc(n)}</span><b>${fmtEUR(v, 0)}</b></div>`).join('')}</div>` : ''}
    ${R.grande ? `<div class="small muted sem-g">Lo más grande: ${esc(fraseNombre(R.grande.concepto || ''))}, ${fmtEUR(-num(R.grande.importe), 0)} el ${fmtDate(R.grande.fecha)}.</div>` : ''}
    ${R.raros.length || R.sinCat || R.justos.length ? `<div class="sub-title">Para revisar</div><ul class="sem-rev">
      ${R.raros.length ? `<li><a href="#" data-action="raros-ver" data-close-modal>${R.raros.length} cargo${R.raros.length === 1 ? ' raro' : 's raros'}</a> (posibles duplicados, comisiones o importes inusuales)</li>` : ''}
      ${R.sinCat ? `<li>${R.sinCat} gasto${R.sinCat === 1 ? '' : 's'} sin categoría</li>` : ''}
      ${R.justos.map(j => `<li>${esc(j.n)}: ${j.pct > 1.005 ? `os habéis pasado del presupuesto del mes (<b>${fmtPct(j.pct, 0)}</b>)` : `lleváis el <b>${fmtPct(j.pct, 0)}</b> del presupuesto del mes`}</li>`).join('')}</ul>` : ''}
    <div class="sub-title">Próximos 7 días</div>
    ${R.viene.length ? `<div class="sem-l">${R.viene.map(v => `<div><span>${fmtDate(v.fecha).slice(0, 5)} · ${esc(v.t)}</span>${v.imp !== null && v.imp !== undefined ? `<b class="${v.imp >= 0 ? 'pos' : 'neg'}">${signed(v.imp, 0)}</b>` : '<b></b>'}</div>`).join('')}</div>` : '<div class="small muted">Nada previsto.</div>'}
  </div>`;
}
function abrirResumenSemanal() {
  const m = modal(htmlResumenSemanal(resumenSemanal()) + `<div class="actions"><button class="btn primary" data-close>Entendido</button></div>`);
  m.el.querySelectorAll('[data-close], [data-close-modal]').forEach(b => b.addEventListener('click', () => m.close()));
  return m;
}
/** Al abrir la app: si es la primera vez esta semana, el resumen (y el aviso del sistema si están activados). La primera vez que se usa, solo se apunta. */
function resumenAlAbrir() {
  if (!S.loaded || S.offline || !S.movimientos || S.movimientos.length < 20) return;
  const lunes = lunesDe(todayISO()); let visto = null; try { visto = localStorage.getItem(SEM_KEY); } catch (e) { return; }
  try { localStorage.setItem(SEM_KEY, lunes); } catch (e) { /* noop */ }
  if (!visto || visto >= lunes) return;
  const R = resumenSemanal();
  if (!R.n) return;
  abrirResumenSemanal();
  if (typeof avisosActivos === 'function' && avisosActivos()) mostrarAviso('Vuestra semana', `Gastado ${fmtEUR(R.gastado, 0)}${R.normal ? ` (lo normal: ${fmtEUR(R.normal, 0)})` : ''} · ${R.viene.length} pago${R.viene.length === 1 ? '' : 's'} en 7 días`);
}
AfterLoad.push(() => setTimeout(resumenAlAbrir, 2500));
Actions['semana-ver'] = () => abrirResumenSemanal();
