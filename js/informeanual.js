'use strict';
/* =====================================================================
   INFORME ANUAL (PDF de 3 páginas, mismo estilo que el del periodo)
     1. Vuestro año: entró / salió / sobró / ahorrado frente al año
        anterior, mes a mes, el mejor y el peor mes.
     2. En qué se fue: categorías frente al año anterior, los gastos más
        grandes, presupuestos y lo que costó la deuda.
     3. Lo que tenéis: patrimonio al empezar y al acabar el año, qué lo
        explica, inversiones, deudas y lo mejor y lo mejorable del año.
   Se pide desde Inicio › Informe. Depende de: informe.js, calculos.js
   ===================================================================== */

/** Meses (ciclos de nómina) de un año que tienen movimientos, hasta el mes actual. */
function mesesDelAnio(y) {
  const hoy = mesActual();
  return Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`).filter(ym => ym <= hoy && S.movimientos.some(m => (m.tipo === 'gasto' || m.tipo === 'ingreso') && mesDe(m) === ym));
}
/** Años con al menos 2 meses de datos, del más reciente al más antiguo. */
function aniosInforme() {
  const ys = [...new Set(S.movimientos.map(m => +String(mesDe(m)).slice(0, 4)).filter(Boolean))].sort((a, b) => b - a);
  return ys.filter(y => mesesDelAnio(y).length >= 2);
}
/** Lo pagado en cuotas de préstamos en esos meses, separando intereses y capital. */
function deudaDelPeriodo(st) {
  const cats = new Set(S.deudas.map(d => categoriaCuota(d)).filter(Boolean));
  const ms = st.movs.filter(m => m.tipo === 'gasto' && num(m.importe) < 0 && (cats.has(m.categoria_id) || esCatAmortizacion(m.categoria_id)));
  const pagado = -sum(ms, 'importe'), capital = sum(ms, m => capitalDeMovimiento(m));
  return { pagado, capital, interes: Math.max(0, pagado - capital) };
}
/** Patrimonio neto al cierre de un mes (foto mensual guardada) o null. */
const fotoPat = ym => { const f = (S.patrimonio_mensual || []).find(x => x.anio_mes === ym || String(x.anio_mes).slice(0, 7) === ym); return f ? num(f.patrimonio_neto) : null; };

function htmlInformeAnual(y) {
  const months = mesesDelAnio(y), nM = months.length, completo = nM === 12 || y < +todayISO().slice(0, 4);
  // Solo se compara si el año anterior tiene datos de todos esos meses (si no, los porcentajes engañan)
  const mesesA0 = months.map(ym => addMonths(ym, -12)), conDatosA = mesesA0.filter(ym => periodStats([ym]).ingresos > 0);
  const mesesA = conDatosA.length >= months.filter(ym => periodStats([ym]).ingresos > 0).length ? mesesA0 : [];
  const st = periodStats(months), stA = mesesA.length ? periodStats(mesesA) : null;
  const ing = st.ingresos, sal = st.gastosCaja, bal = ing - sal, ahorro = st.aport.ahorro + st.aport.inversion, tasa = ing > 0 ? ahorro / ing : null;
  const vs = (a, b, bueno) => stA && b > 0 ? `${flecha(varPct(a, b), bueno) || 'igual'} vs ${y - 1}` : (stA ? '' : `sin datos de ${y - 1}`);
  const rangoTxt = completo && nM === 12 ? `enero – diciembre ${y}` : `${ymLabel(months[0])} – ${ymLabel(months[nM - 1])}`;
  const compTxt = mesesA.length ? `comparado con los mismos meses de ${y - 1}` : `sin datos de ${y - 1} para comparar`;
  const cab = n => `<div class="ip-h"><div><b>FIMISAN</b> · Informe del año ${y}</div><div>pág. ${n}/3</div></div>`;
  const pie = `<div class="ip-f">Generado el ${fmtDate(todayISO())} · v${APP_VERSION}${mesNominaActivo() ? ' · Cada mes va de una nómina a la siguiente' : ''}</div>`;
  // Mes a mes
  const PM = months.map(ym => { const s = periodStats([ym]); return { ym, ing: s.ingresos, sal: s.gastosCaja, bal: s.ingresos - s.gastosCaja, ah: s.aport.ahorro + s.aport.inversion }; });
  const cerrados = PM.filter(p => p.ym < mesActual() && p.ing > 0);
  const mejor = [...cerrados].sort((a, b) => b.bal - a.bal)[0], peor = [...cerrados].sort((a, b) => a.bal - b.bal)[0];
  const nivel = bal < 0 ? 'mal' : tasa !== null && tasa >= 0.15 ? 'ok' : 'medio';
  const veredicto = ing <= 0 ? 'Sin ingresos registrados.' : bal < 0 ? `Se gastó más de lo que entró: faltaron <b>${fmtEUR(-bal, 0)}</b>, que salieron de los ahorros.`
    : `Entraron ${fmtEUR(ing, 0)}, salieron ${fmtEUR(sal, 0)} y sobraron <b>${fmtEUR(bal, 0)}</b>, un ${fmtPct(bal / ing, 0)} de lo ingresado. De media, <b>${fmtEUR(bal / nM, 0)} al mes</b>.`;
  // Categorías
  const donut = donutDe(st), donutA = stA ? donutDe(stA) : [], prevBy = new Map(donutA.map(d => [d.k, d.v])), totalG = sum(donut, 'v') || 1;
  const filasCat = donut.slice(0, 12).map((d, i) => { const pres = d.c ? budgetOf(d.c) * nM : 0;
    return `<tr><td><i style="background:${esc(d.k === '_none' ? '#94a3b8' : colorDonut(d, i))}"></i>${esc(nombreDonut(d))}</td><td>${fmtEUR(d.v, 0)}</td><td>${fmtEUR(d.v / nM, 0)}</td><td>${fmtPct(d.v / totalG, 0)}</td><td>${stA ? (flecha(varPct(d.v, prevBy.get(d.k) || 0), false) || '=') : '—'}</td><td>${pres ? `<span class="${d.v <= pres * 1.02 ? 'pos' : 'neg'}">${d.v <= pres * 1.02 ? 'cumplido' : '+' + fmtEUR(d.v - pres, 0)}</span>` : '—'}</td></tr>`; }).join('');
  const cambios = stA ? donut.map(d => ({ d, dif: d.v - (prevBy.get(d.k) || 0) })).filter(x => Math.abs(x.dif) >= 50).sort((a, b) => b.dif - a.dif) : [];
  const topG = st.movs.filter(m => m.tipo === 'gasto' && num(m.importe) < 0).sort((a, b) => num(a.importe) - num(b.importe)).slice(0, 10);
  const D = deudaDelPeriodo(st);
  // Patrimonio
  const P = Calc.patrimonio(), ini = fotoPat(`${y - 1}-12`) ?? (S.patrimonio_mensual || []).filter(x => String(x.anio_mes).startsWith(String(y))).map(x => num(x.patrimonio_neto))[0] ?? null;
  const fin = y < +todayISO().slice(0, 4) ? fotoPat(`${y}-12`) : P.neto, difP = ini !== null && fin !== null ? fin - ini : null;
  const comp = [['En cuentas', P.liquidez, '#0891b2'], ['Inversiones', P.inversiones, '#7c3aed'], ['Inmuebles', P.inmuebles, '#2563eb'], ['Vehículos', P.vehiculos, '#f59e0b'], ...(P.prestado ? [['Os deben', P.prestado, '#14b8a6']] : [])].filter(x => x[1] > 0);
  const totA = sum(comp, x => x[1]) || 1;
  const F = typeof fondoEmergencia === 'function' ? fondoEmergencia() : null;
  // Lo mejor y lo mejorable
  const bien = [], mejorar = [];
  if (tasa !== null) (tasa >= 0.2 ? bien : mejorar).push(tasa >= 0.2 ? `Pasasteis a ahorro e inversión el <b>${fmtPct(tasa, 0)}</b> de lo ingresado (${fmtEUR(ahorro, 0)}).` : `El ahorro e inversión se quedó en el <b>${fmtPct(tasa, 0)}</b> de lo ingresado: lo recomendable es un 20 %.`);
  if (stA && stA.gastosCaja > 0) { const v = varPct(sal, stA.gastosCaja); if (Math.abs(v) >= 0.03) (v < 0 ? bien : mejorar).push(`Salió un <b>${fmtPct(Math.abs(v), 0)} ${v < 0 ? 'menos' : 'más'}</b> que en los mismos meses de ${y - 1}.`); }
  const baja = [...cambios].reverse()[0], sube = cambios[0];
  if (baja && baja.dif < 0) bien.push(`Lo que más bajó: <b>${esc(nombreDonut(baja.d))}</b>, ${fmtEUR(-baja.dif, 0)} menos.`);
  if (sube && sube.dif > 0) mejorar.push(`Lo que más subió: <b>${esc(nombreDonut(sube.d))}</b>, ${fmtEUR(sube.dif, 0)} más.`);
  if (D.capital > 0) bien.push(`Devolvisteis <b>${fmtEUR(D.capital, 0)}</b> de deuda${D.interes > 0 ? `; los intereses costaron ${fmtEUR(D.interes, 0)}` : ''}.`);
  if (difP !== null) (difP >= 0 ? bien : mejorar).push(`El patrimonio neto ${difP >= 0 ? 'creció' : 'bajó'} <b>${fmtEUR(Math.abs(difP), 0)}</b> en el año.`);
  if (F && F.cubiertos !== null) (F.cubiertos >= F.objetivo ? bien : mejorar).push(`Fondo de emergencia: <b>${fmtNum(F.cubiertos, 1)} meses</b> de gastos esenciales (objetivo ${F.objetivo}).`);
  const pasadas = S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id && budgetOf(c) > 0).map(r => ({ r, g: (donut.find(d => d.k === r.id) || { v: 0 }).v })).filter(x => x.g > budgetOf(x.r) * nM * 1.02);
  if (pasadas.length) mejorar.push(`Categorías por encima de su presupuesto en el año: ${pasadas.slice(0, 3).map(x => `<b>${esc(x.r.nombre)}</b> (+${fmtEUR(x.g - budgetOf(x.r) * nM, 0)})`).join(', ')}.`);
  const raros = typeof rarosDeMeses === 'function' ? rarosDeMeses(months) : [];
  if (raros.length) mejorar.push(`Quedan <b>${raros.length} cargo${raros.length === 1 ? '' : 's'} raro${raros.length === 1 ? '' : 's'}</b> sin revisar (posibles duplicados o comisiones).`);

  return `
  <div class="ip"><div class="ip-in">${cab(1)}
    <div class="ip-tit"><h1>Vuestro ${y}</h1><div>${rangoTxt} · ${compTxt}</div></div>
    <div class="ip-ver ${nivel}"><span class="ip-dot"></span><div><b>${nivel === 'ok' ? 'Buen año' : nivel === 'mal' ? 'Año en negativo' : 'Año justo'}.</b> ${veredicto}</div></div>
    <div class="ik-grid">
      <div class="ik pos"><span>Entró</span><b>${fmtEUR(ing, 0)}</b><small>${fmtEUR(ing / nM, 0)}/mes · ${vs(ing, stA ? stA.ingresos : 0, true)}</small></div>
      <div class="ik neg"><span>Salió</span><b>${fmtEUR(sal, 0)}</b><small>${fmtEUR(sal / nM, 0)}/mes · ${vs(sal, stA ? stA.gastosCaja : 0, false)}</small></div>
      <div class="ik ${bal >= 0 ? 'pos' : 'neg'}"><span>${bal >= 0 ? 'Sobró' : 'Faltó'}</span><b>${fmtEUR(Math.abs(bal), 0)}</b><small>${ing > 0 ? `${fmtPct(Math.abs(bal) / ing, 0)} de lo ingresado` : ''}</small></div>
      <div class="ik navy"><span>Ahorrado e invertido</span><b>${fmtEUR(ahorro, 0)}</b><small>${tasa !== null ? `${fmtPct(tasa, 0)} de lo ingresado` : ''}${D.capital > 0 ? ` · +${fmtEUR(D.capital, 0)} de deuda devuelta` : ''}</small></div>
    </div>
    <h2>Mes a mes</h2><div class="ip-chart"><canvas id="ia-meses" width="714" height="250"></canvas></div>
    <div class="ip-nota">Verde: lo que entró · rojo: lo que salió · línea: lo que se pasó a ahorro e inversión.</div>
    <table class="ip-t sm"><thead><tr><th>Mes</th><th>Entró</th><th>Salió</th><th>Sobró</th><th>Ahorrado</th></tr></thead><tbody>
      ${PM.map(p => `<tr><td>${ymLabel(p.ym)}${p === mejor ? ' <span class="pos">· el mejor</span>' : p === peor && cerrados.length > 1 ? ' <span class="neg">· el peor</span>' : ''}</td><td>${fmtEUR(p.ing, 0)}</td><td>${fmtEUR(p.sal, 0)}</td><td class="${p.bal >= 0 ? 'pos' : 'neg'}">${p.bal >= 0 ? '' : '−'}${fmtEUR(Math.abs(p.bal), 0)}</td><td>${fmtEUR(p.ah, 0)}</td></tr>`).join('')}
    </tbody></table>
  ${pie}</div></div>

  <div class="ip"><div class="ip-in">${cab(2)}
    <div class="ip-tit"><h1>En qué se fue el dinero</h1><div>${rangoTxt}</div></div>
    <h2>Gasto por categoría</h2>
    <table class="ip-t"><thead><tr><th>Categoría</th><th>En el año</th><th>Al mes</th><th>%</th><th>vs ${y - 1}</th><th>Presupuesto</th></tr></thead><tbody>${filasCat || '<tr><td colspan="6">Sin gastos</td></tr>'}</tbody></table>
    <div class="ip-2b">
      <div><h2>Los 10 gastos más grandes</h2><table class="ip-t sm izq"><tbody>${topG.map(m => `<tr><td>${fmtDate(m.fecha).slice(0, 5)}</td><td>${esc(fraseNombre(String(m.concepto || '')).slice(0, 26))}</td><td>${fmtEUR(-num(m.importe), 0)}</td></tr>`).join('') || '<tr><td>—</td></tr>'}</tbody></table></div>
      <div><h2>Lo que más cambió</h2>${cambios.length ? `<table class="ip-t sm izq"><tbody>${[...cambios.slice(0, 4), ...cambios.slice(-4).filter(x => x.dif < 0 && !cambios.slice(0, 4).includes(x))].map(x => `<tr><td>${esc(nombreDonut(x.d))}</td><td class="${x.dif > 0 ? 'neg' : 'pos'}">${x.dif > 0 ? '+' : '−'}${fmtEUR(Math.abs(x.dif), 0)}</td></tr>`).join('')}</tbody></table>` : `<div class="ip-nota">${stA ? 'Sin cambios grandes frente al año anterior.' : `Sin datos de ${y - 1} para comparar.`}</div>`}
        ${D.pagado > 0 ? `<h2>Lo que costó la deuda</h2><table class="ip-t sm izq"><tbody><tr><td>Pagado en cuotas</td><td>${fmtEUR(D.pagado, 0)}</td></tr><tr><td>De ello, capital (es vuestro)</td><td class="pos">${fmtEUR(D.capital, 0)}</td></tr><tr><td>De ello, intereses</td><td class="neg">${fmtEUR(D.interes, 0)}</td></tr></tbody></table>` : ''}</div>
    </div>
  ${pie}</div></div>

  <div class="ip"><div class="ip-in">${cab(3)}
    <div class="ip-tit"><h1>Lo que tenéis y cómo vais</h1><div>Situación a ${y < +todayISO().slice(0, 4) ? `31/12/${y}` : fmtDate(todayISO())}</div></div>
    <div class="ip-pat"><div><span>Patrimonio neto</span><b>${fin !== null ? fmtEUR(fin, 0) : '—'}</b><small>${ini !== null ? `al empezar el año: ${fmtEUR(ini, 0)}` : 'sin foto del patrimonio al empezar el año'}</small></div>
      ${difP !== null ? `<div class="ip-pat-d ${difP >= 0 ? 'pos' : 'neg'}"><b>${difP >= 0 ? '+' : '−'}${fmtEUR(Math.abs(difP), 0)}</b><small>en el año${ini ? ` · ${difP >= 0 ? '+' : ''}${fmtPct(difP / Math.abs(ini), 1)}` : ''}</small></div>` : ''}</div>
    <div class="ip-comp">${comp.map(([n, v, c]) => `<span style="width:${v / totA * 100}%;background:${c}" title="${n}"></span>`).join('')}</div>
    <div class="ik-grid">${comp.slice(0, 4).map(([n, v, c]) => `<div class="ik"><span><i style="background:${c}"></i>${n}</span><b>${fmtEUR(v, 0)}</b><small>${fmtPct(v / totA, 0)} de lo que tenéis</small></div>`).join('')}</div>
    ${(S.patrimonio_mensual || []).length >= 2 ? `<div class="ip-opc" data-p="1"><h2>Evolución del patrimonio neto</h2><div class="ip-chart xs"><canvas id="ia-pat" width="714" height="130"></canvas></div></div>` : ''}
    <div class="ip-2b">
      <div><h2>Lo mejor del año</h2><ul class="ip-conc">${bien.map(x => `<li>${x}</li>`).join('') || '<li>—</li>'}</ul></div>
      <div><h2>A mejorar</h2><ul class="ip-conc">${mejorar.map(x => `<li>${x}</li>`).join('') || '<li>Nada destacable: ¡buen trabajo!</li>'}</ul></div>
    </div>
    <div class="ip-glos"><b>Para entender el informe.</b> <b>Salió</b>: todo lo pagado desde las cuentas, cuotas de préstamos incluidas. <b>Ahorrado e invertido</b>: dinero pasado a cuentas de ahorro o de inversión. La parte de <b>capital</b> de las cuotas no es dinero perdido: reduce lo que debéis. ${completo ? '' : `El año aún no ha terminado: se compara con los mismos meses de ${y - 1}.`}</div>
  ${pie}</div></div>`;
}

function pintarGraficasAnual(root, y) {
  if (!window.Chart) return;
  const months = mesesDelAnio(y), pm = months.map(ym => periodStats([ym]));
  const base = { animation: false, responsive: false, devicePixelRatio: 2, plugins: { legend: { display: false } } };
  const eje = { ticks: { color: '#94a3b8', font: { size: 10 }, callback: v => fmtNum(v / 1000, 0) + 'k' }, grid: { color: '#1e293b' } }, ejeX = { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } };
  const b = root.querySelector('#ia-meses');
  if (b) new Chart(b, { type: 'bar', data: { labels: months.map(m => ymLabel(m, true)), datasets: [
    { label: 'Entró', data: pm.map(s => round2(s.ingresos)), backgroundColor: '#16a34a', borderRadius: 3 },
    { label: 'Salió', data: pm.map(s => round2(s.gastosCaja)), backgroundColor: '#dc2626', borderRadius: 3 },
    { type: 'line', label: 'Ahorrado', data: pm.map(s => round2(s.aport.ahorro + s.aport.inversion)), borderColor: '#e2e8f0', backgroundColor: '#e2e8f0', tension: .3, pointRadius: 2 }] },
    options: { ...base, scales: { y: eje, x: ejeX } } });
  const pp = root.querySelector('#ia-pat');
  if (pp) { const L = [...(S.patrimonio_mensual || [])].filter(x => String(x.anio_mes) >= `${y - 1}-12` && String(x.anio_mes) <= `${y}-12`).sort((a, c) => a.anio_mes < c.anio_mes ? -1 : 1);
    const hoy = y === +todayISO().slice(0, 4);
    new Chart(pp, { type: 'line', data: { labels: [...L.map(x => ymLabel(String(x.anio_mes).slice(0, 7), true)), ...(hoy ? ['hoy'] : [])], datasets: [{ data: [...L.map(x => round2(num(x.patrimonio_neto))), ...(hoy ? [round2(Calc.patrimonio().neto)] : [])], borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,.15)', fill: true, tension: .3, pointRadius: 2 }] },
      options: { ...base, scales: { y: eje, x: ejeX } } }); }
}
function informeAnual(y) {
  return generarPDFInforme(htmlInformeAnual(y), `informe-anual-fimisan-${y}.pdf`, cont => pintarGraficasAnual(cont, y));
}
