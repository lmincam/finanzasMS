/* =====================================================================
   Informe PDF del periodo elegido en Inicio: 2 páginas A4 pensadas para
   que cualquiera, sin conocer vuestras finanzas, entienda cómo vais.
     1. ¿Cómo ha ido el mes?: veredicto en una frase, entró / salió / sobró /
        ahorrado, a dónde fue cada euro, gasto por categoría con presupuesto,
        últimos 6 meses y lo más destacado.
     2. Lo que tenemos y cómo vamos: patrimonio neto y su reparto, indicadores
        con semáforo explicados, préstamos, próximos pagos y un mini glosario.
   - «Descargar PDF»: se dibuja cada página con html2canvas y se monta con jsPDF
     (ambas librerías se cargan solo al pulsar, desde jsDelivr). Si no cargan,
     se usa la impresión del navegador («Guardar como PDF»).
   ===================================================================== */

const LIBS_PDF = ['https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'];
const cargarScript = src => new Promise((ok, ko) => { if ([...document.scripts].some(s => s.src === src)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); });

function donutDe(st) {
  const by = new Map();
  for (const m of st.movs) if (m.tipo === 'gasto') { const r = rootOf(catById(m.categoria_id)); const k = r ? r.id : '_none'; by.set(k, (by.get(k) || 0) - num(m.importe)); }
  return [...by.entries()].map(([k, v]) => ({ k, v, c: catById(k) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
}
/** Periodo anterior de la misma duración (para comparar). */
const periodoAnterior = months => months.map(ym => addMonths(ym, -months.length));
const varPct = (a, b) => b > 0 ? a / b - 1 : null;
const flecha = (v, buenoSiSube) => v === null || !isFinite(v) || Math.abs(v) < 0.005 ? '' : `<span class="${(v > 0) === buenoSiSube ? 'pos' : 'neg'}">${v > 0 ? '▲' : '▼'} ${fmtPct(Math.abs(v), 0)}</span>`;

/** Lo más destacado del periodo, en frases que entiende cualquiera (de más a menos importante, máximo 6). */
function conclusionesInforme(months, st, stA, donut, donutA) {
  const out = [], ing = st.ingresos, nM = months.length, per = nM === 1 ? 'el mes' : 'el periodo';
  if (stA && stA.gastosCaja > 0) { const v = varPct(st.gastosCaja, stA.gastosCaja); if (Math.abs(v) >= 0.03) out.push(`Se gastó un <b>${fmtPct(Math.abs(v), 0)} ${v > 0 ? 'más' : 'menos'}</b> que ${nM === 1 ? 'el mes anterior' : 'en el periodo anterior'} (${fmtEUR(stA.gastosCaja, 0)}).`); else out.push(`Se gastó prácticamente lo mismo que ${nM === 1 ? 'el mes anterior' : 'en el periodo anterior'}.`); }
  if (donut[0]) out.push(`Donde más se gastó: <b>${esc(nombreDonut(donut[0]))}</b>, ${fmtEUR(donut[0].v, 0)} (${fmtPct(donut[0].v / sum(donut, 'v'), 0)} de todo el gasto).`);
  if (donutA && donutA.length) {
    const prev = new Map(donutA.map(d => [d.k, d.v])), c = donut.map(d => ({ d, dif: d.v - (prev.get(d.k) || 0) })).sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif))[0];
    if (c && Math.abs(c.dif) >= 30) out.push(`El mayor cambio: <b>${esc(nombreDonut(c.d))}</b>, ${c.dif > 0 ? '+' : '−'}${fmtEUR(Math.abs(c.dif), 0)} respecto ${nM === 1 ? 'al mes anterior' : 'al periodo anterior'}.`);
  }
  const g = st.movs.filter(m => m.tipo === 'gasto').sort((a, b) => num(a.importe) - num(b.importe))[0];
  if (g) out.push(`El gasto más grande: <b>${esc(String(g.concepto || '').slice(0, 40))}</b>, ${fmtEUR(-num(g.importe), 0)} el ${fmtDate(g.fecha)}.`);
  const conPres = S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id && budgetOf(c) > 0).map(r => { const ids = new Set([r.id, ...childrenOf(r.id).map(c => c.id)]); return { r, g: -sum(st.movs.filter(m => m.tipo === 'gasto' && ids.has(m.categoria_id)), 'importe') / nM }; });
  const pasadas = conPres.filter(x => x.g > budgetOf(x.r) * 1.02);
  if (conPres.length) out.push(pasadas.length ? `Se pasaron del presupuesto ${pasadas.length} de ${conPres.length} categorías: ${pasadas.slice(0, 3).map(x => `<b>${esc(x.r.nombre)}</b> (+${fmtEUR(x.g - budgetOf(x.r), 0)}${nM > 1 ? '/mes' : ''})`).join(', ')}.` : `Se cumplió el presupuesto en las ${conPres.length} categorías que lo tienen ✓.`);
  const raros = typeof rarosDeMeses === 'function' ? rarosDeMeses(months) : [];
  if (raros.length) out.push(`Hay <b>${raros.length} cargo${raros.length === 1 ? '' : 's'} raro${raros.length === 1 ? '' : 's'}</b> por revisar (posibles duplicados, importes inusuales o comisiones).`);
  if (st.capital > 0) out.push(`Con las cuotas de los préstamos se devolvieron <b>${fmtEUR(st.capital, 0)}</b> de deuda: no es gasto perdido, aumenta lo que es vuestro.`);
  return out.slice(0, 6);
}
/** Semáforo de un indicador: 'ok' | 'medio' | 'mal' | null. */
const semaforo = (v, bien, regular, alto = true) => v === null || v === undefined || !isFinite(v) ? null : (alto ? (v >= bien ? 'ok' : v >= regular ? 'medio' : 'mal') : (v <= bien ? 'ok' : v <= regular ? 'medio' : 'mal'));

function htmlInforme(months) {
  const st = periodStats(months), A = periodoAnterior(months), stA = periodStats(A), P = Calc.patrimonio(), nM = months.length;
  const donut = donutDe(st), donutA = donutDe(stA), totalG = sum(donut, 'v'), ing = st.ingresos, bal = ing - st.gastosCaja;
  const cerrados = months.filter(ym => ym < mesActual());
  const H = typeof saludFinanciera === 'function' ? saludFinanciera(cerrados.length ? cerrados : mesesCerrados(3)) : null;
  const F = typeof fondoEmergencia === 'function' ? fondoEmergencia() : null;
  const ahorro = st.aport.ahorro + st.aport.inversion, tasa = ing > 0 ? ahorro / ing : null;
  const cuotas = typeof cuotasDeMeses === 'function' ? cuotasDeMeses(months) : 0, fijos = typeof fijosDeMeses === 'function' ? fijosDeMeses(months) : 0;
  const per = nM === 1 ? 'el mes' : 'el periodo', titulo = nM === 1 ? ymLabel(months[0]) : periodLabel(months);
  const rango = `${fmtDate(rangoCiclo(months[0]).ini)} – ${cicloAbierto(months[nM - 1]) ? 'hoy' : fmtDate(rangoCiclo(months[nM - 1]).fin)}`;
  const cab = n => `<div class="ip-h"><div><b>MISAN</b> · Finanzas · Informe financiero familiar</div><div>${titulo} · pág. ${n}/2</div></div>`;
  const pie = `<div class="ip-f">Generado el ${fmtDate(todayISO())} · v${APP_VERSION}${mesNominaActivo() ? ' · El mes va de una nómina a la siguiente' : ''}</div>`;
  // Veredicto en una frase
  const nivel = bal < 0 ? 'mal' : tasa !== null && tasa >= 0.15 ? 'ok' : 'medio';
  const veredicto = ing <= 0 ? `Sin ingresos registrados en ${per}.` : bal < 0
    ? `Se gastó más de lo que entró: faltaron <b>${fmtEUR(-bal, 0)}</b>, que salieron de los ahorros.`
    : `Entraron ${fmtEUR(ing, 0)}, se gastaron ${fmtEUR(st.gastosCaja, 0)} y sobraron <b>${fmtEUR(bal, 0)}</b> (${fmtPct(bal / ing, 0)} de lo ingresado)${ahorro > 0.5 ? `; de ellos, ${fmtEUR(ahorro, 0)} se pasaron a ahorro e inversión` : ''}.`;
  const tituloV = { ok: nM === 1 ? 'Buen mes' : 'Buen periodo', medio: nM === 1 ? 'Mes justo' : 'Periodo justo', mal: nM === 1 ? 'Mes en negativo' : 'Periodo en negativo' }[nivel];
  // ¿A dónde fue cada euro? (sobre lo ingresado; si se gastó más, sobre lo que salió)
  const top = donut.slice(0, 6), resto = sum(donut.slice(6), 'v'), dest = typeof destinosAhorro === 'function' ? destinosAhorro(st) : [];
  const trozos = [...top.map((d, i) => ({ n: nombreDonut(d), v: d.v, c: d.k === '_none' ? '#94a3b8' : colorDonut(d, i) })), ...(resto > 0.5 ? [{ n: 'Otros gastos', v: resto, c: '#64748b' }] : []), ...dest.map(d => ({ n: d.n, v: d.v, c: d.resto ? '#334155' : d.c, ahorro: !d.resto }))];
  const baseE = Math.max(ing, sum(trozos, 'v'), 1);
  const de100 = trozos.filter(t => t.v / baseE >= 0.02).map(t => `<b>${Math.round(t.v / baseE * 100)}</b> ${esc(t.n.toLowerCase())}`);
  // Categorías
  const prevBy = new Map(donutA.map(d => [d.k, d.v]));
  const filasCat = donut.slice(0, 8).map((d, i) => {
    const pres = d.c ? budgetOf(d.c) * nM : 0, ok = pres ? d.v <= pres * 1.02 : null;
    return `<tr><td><i style="background:${esc(d.k === '_none' ? '#94a3b8' : colorDonut(d, i))}"></i>${esc(nombreDonut(d))}</td><td>${fmtEUR(d.v, 0)}</td><td>${fmtPct(d.v / (totalG || 1), 0)}</td><td>${flecha(varPct(d.v, prevBy.get(d.k) || 0), false) || '<span class="muted">=</span>'}</td><td>${pres ? `${fmtEUR(pres, 0)} <span class="${ok ? 'pos' : 'neg'}">${ok ? '✓' : '✗'}</span>` : '—'}</td></tr>`;
  }).join('');
  const conc = conclusionesInforme(months, st, stA, donut, donutA);
  const topG = st.movs.filter(m => m.tipo === 'gasto' && num(m.importe) < 0).sort((a, b) => num(a.importe) - num(b.importe)).slice(0, 5);
  // Patrimonio
  const prevP = (S.patrimonio_mensual || []).filter(x => x.anio_mes < ymOf(todayISO())).sort((a, b) => a.anio_mes < b.anio_mes ? 1 : -1)[0];
  const difP = prevP ? P.neto - num(prevP.patrimonio_neto) : null;
  const comp = [['En cuentas', P.liquidez, '#0891b2', 'bancos y efectivo'], ['Inversiones', P.inversiones, '#7c3aed', 'fondos y ETFs'], ['Inmuebles', P.inmuebles, '#2563eb', 'valor de mercado'], ['Vehículos', P.vehiculos, '#ea580c', 'valor de venta']].filter(x => x[1] > 0);
  const totA = sum(comp, x => x[1]) || 1;
  // Indicadores con semáforo
  const presC = H ? H.comps.find(c => c.k === 'pres') : null;
  const IND = [
    ['Colchón para imprevistos', F && F.cubiertos !== null ? `${fmtNum(F.cubiertos, 1)} meses` : '—', F ? `objetivo ${F.objetivo} meses` : '', F && F.cubiertos !== null ? semaforo(F.cubiertos / F.objetivo, 1, 0.5) : null, 'Cuántos meses podríais vivir sin ingresos pagando solo lo esencial.'],
    ['Ahorro e inversión', fmtPct(tasa, 0), 'recomendado ≥ 20 %', semaforo(tasa, 0.2, 0.1), 'Parte de lo ingresado que se pasa a ahorro o inversión.'],
    ['Peso de las deudas', ing > 0 ? fmtPct(cuotas / ing, 0) : '—', 'sano ≤ 35 %', ing > 0 ? semaforo(cuotas / ing, 0.25, 0.35, false) : null, 'Parte de los ingresos que se va en cuotas de préstamos.'],
    ['Gastos fijos', ing > 0 ? fmtPct(fijos / ing, 0) : '—', 'flexible ≤ 50 %', ing > 0 ? semaforo(fijos / ing, 0.5, 0.7, false) : null, 'Recibos que se pagan sí o sí cada mes (hipoteca, luz, seguros…).'],
    ['Presupuestos cumplidos', presC && presC.v !== null ? fmtPct(presC.v, 0) : '—', presC ? presC.txt : '', presC ? semaforo(presC.v, 0.9, 0.6) : null, 'Categorías que no se pasaron de lo previsto.'],
    ['Nota de salud financiera', H && H.nota !== null ? `${H.nota}/100` : '—', H ? H.nivel : '', H && H.nota !== null ? semaforo(H.nota, 65, 50) : null, 'Resumen de todo lo anterior: 80+ excelente, 65+ buena, 50+ mejorable.']
  ];
  const deudas = S.deudas.filter(d => d.activa !== false);
  const capPer = d => { const cat = categoriaCuota(d); if (!cat) return [0, 0]; const ms = st.movs.filter(m => m.tipo === 'gasto' && m.categoria_id === cat && deudaDeMovimiento(m) === d); const pag = -sum(ms, 'importe'), cap = sum(ms, m => capitalDeMovimiento(m)); return [pag - cap, cap]; };
  const ven = typeof listaVencimientos === 'function' ? listaVencimientos(45).filter(v => v.dias >= 0).slice(0, 5) : [];

  return `
  <div class="ip"><div class="ip-in">${cab(1)}
    <div class="ip-tit"><h1>¿Cómo ha ido ${nM === 1 ? ymLabel(months[0]) : 'el periodo'}?</h1><div>${rango}${nM === 1 ? ` · comparado con ${ymLabel(A[0])}` : ` · comparado con los ${nM} meses anteriores`}</div></div>
    <div class="ip-ver ${nivel}"><span class="ip-dot"></span><div><b>${tituloV}.</b> ${veredicto}</div></div>
    <div class="ik-grid">
      <div class="ik pos"><span>Entró</span><b>${fmtEUR(ing, 0)}</b><small>nóminas y otros ingresos · ${flecha(varPct(ing, stA.ingresos), true) || 'igual'} vs anterior</small></div>
      <div class="ik neg"><span>Salió</span><b>${fmtEUR(st.gastosCaja, 0)}</b><small>todo lo pagado, cuotas incluidas · ${flecha(varPct(st.gastosCaja, stA.gastosCaja), false) || 'igual'} vs anterior</small></div>
      <div class="ik ${bal >= 0 ? 'pos' : 'neg'}"><span>${bal >= 0 ? 'Sobró' : 'Faltó'}</span><b>${fmtEUR(Math.abs(bal), 0)}</b><small>${ing > 0 ? `${fmtPct(Math.abs(bal) / ing, 0)} de lo ingresado` : ''}${nM > 1 ? ` · ${fmtEUR(bal / nM, 0)}/mes` : ''}</small></div>
      <div class="ik navy"><span>Ahorrado e invertido</span><b>${fmtEUR(ahorro, 0)}</b><small>${tasa !== null ? `${fmtPct(tasa, 0)} de lo ingresado` : ''}${st.capital > 0 ? ` · +${fmtEUR(st.capital, 0)} de deuda devuelta` : ''}</small></div>
    </div>
    <h2>¿A dónde fue cada euro?</h2>
    <div class="ip-eur">${trozos.map(t => `<span style="width:${(t.v / baseE * 100).toFixed(2)}%;background:${esc(t.c)}" title="${esc(t.n)}"></span>`).join('')}</div>
    <div class="ip-eur-leg">${trozos.filter(t => t.v / baseE >= 0.015).map(t => `<span><i style="background:${esc(t.c)}"></i>${esc(t.n)} <b>${fmtPct(t.v / baseE, 0)}</b></span>`).join('')}</div>
    <div class="ip-nota">De cada 100 € que ${ing >= sum(trozos, 'v') ? 'entraron' : 'salieron'}: ${de100.join(' · ')}.</div>
    <div class="ip-2b">
      <div><h2>Gasto por categoría</h2><table class="ip-t"><thead><tr><th>Categoría</th><th>Gasto</th><th>%</th><th>vs ant.</th><th>Presupuesto</th></tr></thead><tbody>${filasCat || '<tr><td colspan="5">Sin gastos</td></tr>'}</tbody></table></div>
      <div><h2>Últimos 6 meses</h2><div class="ip-chart sm"><canvas id="inf-barras" width="300" height="190"></canvas></div><div class="ip-nota">Verde: lo que entró · rojo: lo que salió · línea: lo ahorrado e invertido.</div></div>
    </div>
    <div class="ip-2b">
      <div><h2>Lo más destacado</h2><ul class="ip-conc">${conc.map(c => `<li>${c}</li>`).join('')}</ul></div>
      <div><h2>Los 5 gastos más grandes</h2><table class="ip-t sm izq"><tbody>${topG.map(m => `<tr><td>${fmtDate(m.fecha).slice(0, 5)}</td><td>${esc(String(m.concepto || '').slice(0, 24))}</td><td>${fmtEUR(-num(m.importe), 0)}</td></tr>`).join('') || '<tr><td>—</td></tr>'}</tbody></table></div>
    </div>
  ${pie}</div></div>

  <div class="ip"><div class="ip-in">${cab(2)}
    <div class="ip-tit"><h1>Lo que tenemos y cómo vamos</h1><div>Situación a ${fmtDate(todayISO())}</div></div>
    <div class="ip-pat"><div><span>Patrimonio neto</span><b>${fmtEUR(P.neto, 0)}</b><small>todo lo que tenéis (${fmtEUR(P.activos, 0)}) menos lo que debéis (${fmtEUR(P.deudas, 0)})</small></div>
      ${difP !== null ? `<div class="ip-pat-d ${difP >= 0 ? 'pos' : 'neg'}"><b>${difP >= 0 ? '+' : '−'}${fmtEUR(Math.abs(difP), 0)}</b><small>desde el cierre de ${ymLabel(prevP.anio_mes)}</small></div>` : ''}</div>
    <div class="ip-comp">${comp.map(([n, v, c]) => `<span style="width:${v / totA * 100}%;background:${c}" title="${n}"></span>`).join('')}</div>
    <div class="ik-grid c5">${comp.map(([n, v, c, d]) => `<div class="ik"><span><i style="background:${c}"></i>${n}</span><b>${fmtEUR(v, 0)}</b><small>${fmtPct(v / totA, 0)} · ${d}</small></div>`).join('')}<div class="ik neg"><span>Deudas</span><b>${fmtEUR(P.deudas, 0)}</b><small>lo que queda por pagar de los préstamos</small></div></div>
    <h2>Indicadores clave</h2>
    <table class="ip-t ip-ind"><tbody>${IND.map(([n, v, ref, s, exp]) => `<tr><td><span class="ip-sem ${s || ''}"></span><b>${n}</b><div class="ip-exp">${exp}</div></td><td><b>${v}</b></td><td>${ref}</td></tr>`).join('')}</tbody></table>
    ${deudas.length ? `<h2>Préstamos</h2><table class="ip-t"><thead><tr><th>Préstamo</th><th>Queda por pagar</th><th>Cuota</th><th>Interés</th><th>${nM === 1 ? 'Este mes' : 'En el periodo'}</th><th>Termina</th></tr></thead><tbody>${deudas.map(d => { const I = deudaInfo(d), [i, c] = capPer(d); return `<tr><td>${esc(d.nombre)}</td><td>${fmtEUR(I.pendienteHoy, 0)}</td><td>${fmtEUR(I.cuota, 0)}</td><td>${fmtNum(num(d.interes), 2)} %</td><td>${i || c ? `${fmtEUR(c, 0)} deuda · ${fmtEUR(i, 0)} intereses` : '—'}</td><td>${I.fin ? ymLabel(I.fin, true) : '—'}</td></tr>`; }).join('')}</tbody></table>` : ''}
    ${ven.length ? `<div class="ip-opc" data-p="1"><h2>Próximos pagos importantes</h2><table class="ip-t sm"><tbody>${ven.map(v => `<tr><td>${fmtDate(v.fecha)}</td><td>${esc(v.titulo)}</td><td>${v.importe ? fmtEUR(v.importe, 0) : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${(S.patrimonio_mensual || []).length >= 2 ? `<div class="ip-opc" data-p="2"><h2>Evolución del patrimonio neto</h2><div class="ip-chart xs"><canvas id="inf-pat" width="714" height="120"></canvas></div></div>` : ''}
    <div class="ip-glos"><b>Para entender el informe.</b> <b>Salió</b>: todo lo que se pagó desde las cuentas, cuotas de préstamos incluidas. <b>Ahorrado e invertido</b>: dinero pasado a cuentas de ahorro o de inversión. <b>Deuda devuelta</b>: la parte de las cuotas que reduce lo que se debe; no es gasto perdido. <b>Patrimonio neto</b>: lo que valdría todo lo vuestro si se vendiera y se pagaran las deudas. Semáforo: <span class="ip-sem ok"></span> bien · <span class="ip-sem medio"></span> mejorable · <span class="ip-sem mal"></span> a vigilar.</div>
  ${pie}</div></div>`;
}

/** Si en alguna página el contenido pisa el pie (muchos préstamos, nombres largos…), se quitan los bloques prescindibles (.ip-opc, primero el de data-p más alto). */
function ajustarPaginasInforme(root) {
  for (const pag of root.querySelectorAll('.ip')) {
    const pie = pag.querySelector('.ip-f'); if (!pie) continue;
    const limite = () => pie.getBoundingClientRect().top - 6;
    const fondo = () => Math.max(...[...pag.querySelector('.ip-in').children].filter(x => x !== pie).map(x => x.getBoundingClientRect().bottom));
    let n = 0;
    while (fondo() > limite() && n++ < 5) {
      const opc = [...pag.querySelectorAll('.ip-opc')].sort((a, b) => +b.dataset.p - +a.dataset.p)[0]; if (!opc) break; opc.remove();
    }
  }
}
function pintarGraficasInforme(root, months) {
  if (!window.Chart) return;
  const nM = months.length, cm = Array.from({ length: 6 }, (_, i) => addMonths(months[nM - 1], i - 5));
  const pm = cm.map(ym => periodStats([ym]));
  const base = { animation: false, responsive: false, devicePixelRatio: 2, plugins: { legend: { display: false } } };
  const b = root.querySelector('#inf-barras');
  if (b) new Chart(b, { type: 'bar', data: { labels: cm.map(m => ymLabel(m, true)), datasets: [
    { label: 'Entró', data: pm.map(s => round2(s.ingresos)), backgroundColor: '#16a34a', borderRadius: 3 },
    { label: 'Salió', data: pm.map(s => round2(s.gastosCaja)), backgroundColor: '#dc2626', borderRadius: 3 },
    { type: 'line', label: 'Ahorrado', data: pm.map(s => round2(s.aport.ahorro + s.aport.inversion)), borderColor: '#e2e8f0', backgroundColor: '#e2e8f0', tension: .3, pointRadius: 2 }] },
    options: { ...base, scales: { y: { ticks: { color: '#94a3b8', font: { size: 10 }, callback: v => fmtNum(v / 1000, 0) + 'k' }, grid: { color: '#1e293b' } }, x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } } } } });
  const pp = root.querySelector('#inf-pat');
  if (pp) { const L = [...(S.patrimonio_mensual || [])].sort((x, y) => x.anio_mes < y.anio_mes ? -1 : 1).slice(-12), hoy = Calc.patrimonio().neto;
    new Chart(pp, { type: 'line', data: { labels: [...L.map(x => ymLabel(x.anio_mes, true)), 'hoy'], datasets: [{ label: 'Patrimonio neto', data: [...L.map(x => round2(num(x.patrimonio_neto))), round2(hoy)], borderColor: '#93c5fd', backgroundColor: 'rgba(147,197,253,.15)', fill: true, tension: .3, pointRadius: 2 }] },
      options: { ...base, scales: { y: { ticks: { color: '#94a3b8', font: { size: 10 }, callback: v => fmtNum(v / 1000, 0) + 'k' }, grid: { color: '#1e293b' } }, x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } } } } }); }
}

const esIOSInf = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Entrega el PDF: en iPhone con la hoja de compartir (Guardar en Archivos, WhatsApp…), que necesita un toque;
    en el ordenador se descarga directamente. Nunca abre una pestaña nueva (en la app instalada no tiene salida). */
function entregarPDF(blob, nombre) {
  const file = new File([blob], nombre, { type: 'application/pdf' });
  const puedeCompartir = navigator.canShare && navigator.canShare({ files: [file] });
  if (esIOSInf() && puedeCompartir) {
    const m = modal(`<h3>📄 Informe listo</h3><p class="small muted" style="margin:4px 0 14px">${esc(nombre)} · ${fmtNum(blob.size / 1024, 0)} KB</p>
      <div class="actions"><button class="btn ghost" data-close>Cerrar</button><button class="btn primary" id="inf-share">Guardar o compartir</button></div>`);
    m.el.querySelector('[data-close]').onclick = () => m.close();
    m.el.querySelector('#inf-share').onclick = async () => { try { await navigator.share({ files: [file], title: 'Informe financiero' }); m.close(); } catch (e) { if (!e || e.name !== 'AbortError') toast('No se pudo compartir: ' + (e.message || e), 'err'); } };
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  toast('Informe PDF descargado ✓', 'ok');
}

let _generandoInf = false;
/** Monta un PDF A4 con las páginas .ip del HTML dado (fuera de pantalla) y lo entrega. pintar(cont) dibuja sus gráficas. */
async function generarPDFInforme(html, nombre, pintar) {
  if (_generandoInf) return; _generandoInf = true;
  const cont = document.createElement('div');
  cont.className = 'inf-root inf-off'; cont.innerHTML = html;
  document.body.appendChild(cont);
  const aviso = toast('Generando el informe PDF…', 'ok', 20000);
  try {
    ajustarPaginasInforme(cont);
    if (pintar) pintar(cont);
    for (const src of LIBS_PDF) await cargarScript(src);
    const { jsPDF } = window.jspdf, pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const paginas = [...cont.querySelectorAll('.ip')];
    for (let i = 0; i < paginas.length; i++) {
      const cv = await window.html2canvas(paginas[i], { scale: 2, backgroundColor: '#0b1220', useCORS: true, logging: false, windowWidth: 820 });
      if (i) pdf.addPage();
      pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
    }
    if (aviso && aviso.remove) aviso.remove();
    entregarPDF(pdf.output('blob'), nombre);
    cont.remove();
  } catch (e) {
    console.warn(e); if (aviso && aviso.remove) aviso.remove();
    toast('No se pudo crear el PDF: se abre la impresión; elige «Guardar como PDF».', 'warn', 7000);
    document.body.classList.add('imprimiendo-informe');
    const fin = () => { document.body.classList.remove('imprimiendo-informe'); cont.remove(); window.removeEventListener('afterprint', fin); };
    window.addEventListener('afterprint', fin); setTimeout(() => window.print(), 300); setTimeout(fin, 120000);
  } finally { _generandoInf = false; }
}
/** Informe del periodo de Inicio. Si hay datos de un año, primero deja elegir entre el periodo y el informe anual. */
function informePeriodo() {
  const months = periodMonths();
  return generarPDFInforme(htmlInforme(months), `informe-fimisan-${months[0]}${months.length > 1 ? '_' + months[months.length - 1] : ''}.pdf`, cont => pintarGraficasInforme(cont, months));
}
Actions['informe-pdf'] = () => {
  if (typeof aniosInforme !== 'function' || !aniosInforme().length) return informePeriodo();
  const anios = aniosInforme().slice(0, 3);
  const m = modal(`<h3>📄 ¿Qué informe?</h3><p class="small muted" style="margin:4px 0 12px">Un PDF para guardar o compartir.</p>
    <div class="inf-elegir"><button class="btn" data-inf="periodo"><b>${esc(periodLabel(periodMonths()))}</b><small>el periodo que estás viendo en Inicio</small></button>
    ${anios.map(y => `<button class="btn" data-inf="${y}"><b>Informe del año ${y}</b><small>${y === +todayISO().slice(0, 4) ? 'lo que llevamos de año' : 'el año completo'}, comparado con el anterior</small></button>`).join('')}</div>
    <div class="actions"><button class="btn ghost" data-close>Cancelar</button></div>`);
  m.el.querySelector('[data-close]').onclick = () => m.close();
  m.el.addEventListener('click', e => { const b = e.target.closest('[data-inf]'); if (!b) return; m.close(); b.dataset.inf === 'periodo' ? informePeriodo() : informeAnual(+b.dataset.inf); });
};
