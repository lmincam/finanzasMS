/* =====================================================================
   Informe PDF del periodo elegido en Inicio
   - Vista previa a pantalla completa (4 páginas A4) con KPIs, gráficas,
     análisis automático, categorías, flujo de caja, comercios, patrimonio,
     deudas, salud financiera y vencimientos.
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

/** Conclusiones automáticas del periodo (frases cortas, de más a menos importante). */
function conclusionesInforme(months, st, stA, donut, donutA) {
  const out = [], ing = st.ingresos, nM = months.length;
  const tasa = ing > 0 ? (st.aport.ahorro + st.aport.inversion) / ing : null;
  if (ing > 0) out.push(`Entraron <b>${fmtEUR(ing, 0)}</b> y salieron <b>${fmtEUR(st.gastosCaja, 0)}</b>: ${ing - st.gastosCaja >= 0 ? `sobraron <b class="pos">${fmtEUR(ing - st.gastosCaja, 0)}</b>` : `faltaron <b class="neg">${fmtEUR(st.gastosCaja - ing, 0)}</b> que salieron del saldo`}.`);
  if (tasa !== null) out.push(`Se apartó a ahorro e inversión el <b>${fmtPct(tasa, 1)}</b> de lo ingresado${tasa >= 0.2 ? ' — por encima del 20 % recomendado ✓' : ` — por debajo del 20 % recomendado (faltarían ${fmtEUR((0.2 - tasa) * ing / nM, 0)}/mes)`}.`);
  if (stA && stA.gastosCaja > 0) { const v = varPct(st.gastosCaja, stA.gastosCaja); out.push(`El gasto ${v > 0 ? 'sube' : 'baja'} un <b>${fmtPct(Math.abs(v), 0)}</b> frente al periodo anterior (${fmtEUR(stA.gastosCaja, 0)}).`); }
  if (donut[0]) out.push(`La categoría con más gasto es <b>${esc(nombreDonut(donut[0]))}</b>: ${fmtEUR(donut[0].v, 0)} (${fmtPct(donut[0].v / sum(donut, 'v'), 0)} del gasto).`);
  if (donutA && donutA.length) {
    const prev = new Map(donutA.map(d => [d.k, d.v])), cambios = donut.map(d => ({ d, dif: d.v - (prev.get(d.k) || 0) })).sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif));
    const c = cambios[0]; if (c && Math.abs(c.dif) >= 30) out.push(`El mayor cambio es <b>${esc(nombreDonut(c.d))}</b>: ${c.dif > 0 ? '+' : '−'}${fmtEUR(Math.abs(c.dif), 0)} respecto al periodo anterior.`);
  }
  const g = st.movs.filter(m => m.tipo === 'gasto').sort((a, b) => num(a.importe) - num(b.importe))[0];
  if (g) out.push(`El mayor gasto fue <b>${esc(String(g.concepto || '').slice(0, 40))}</b> (${fmtEUR(-num(g.importe), 0)}, ${fmtDate(g.fecha)}).`);
  const pasadas = S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id && budgetOf(c) > 0).map(r => { const ids = new Set([r.id, ...childrenOf(r.id).map(c => c.id)]); return { r, g: -sum(st.movs.filter(m => m.tipo === 'gasto' && ids.has(m.categoria_id)), 'importe') / nM }; }).filter(x => x.g > budgetOf(x.r) * 1.02);
  if (pasadas.length) out.push(`Se pasaron del presupuesto: ${pasadas.slice(0, 4).map(x => `<b>${esc(x.r.nombre)}</b> (+${fmtEUR(x.g - budgetOf(x.r), 0)}/mes)`).join(', ')}.`);
  const cuotas = typeof cuotasDeMeses === 'function' ? cuotasDeMeses(months) : 0;
  if (ing > 0 && cuotas > 0) out.push(`Las cuotas de préstamos suponen el <b>${fmtPct(cuotas / ing, 0)}</b> de los ingresos${cuotas / ing > 0.35 ? ' — por encima del 35 % recomendado' : ''}.`);
  return out;
}

function htmlInforme(months) {
  const st = periodStats(months), A = periodoAnterior(months), stA = periodStats(A), P = Calc.patrimonio(), nM = months.length;
  const donut = donutDe(st), donutA = donutDe(stA), totalG = sum(donut, 'v');
  const H = typeof saludFinanciera === 'function' ? saludFinanciera(months.filter(ym => ym < mesActual()).length ? months.filter(ym => ym < mesActual()) : mesesCerrados(3)) : null;
  const F = typeof fondoEmergencia === 'function' ? fondoEmergencia() : null;
  const tasa = st.ingresos > 0 ? (st.aport.ahorro + st.aport.inversion) / st.ingresos : null, tasaA = stA.ingresos > 0 ? (stA.aport.ahorro + stA.aport.inversion) / stA.ingresos : null;
  const K = (l, v, s = '', cls = '') => `<div class="ik ${cls}"><span>${l}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const cab = (n) => `<div class="ip-h"><div><b>FIMISAN</b> · Informe financiero</div><div>${periodLabel(months)} · pág. ${n}/4</div></div>`;
  const pie = `<div class="ip-f">Generado el ${fmtDate(todayISO())} · v${APP_VERSION} · El «mes» es el mes de nómina</div>`;
  // Meses para la gráfica de barras
  const cm = nM < 3 ? Array.from({ length: 6 }, (_, i) => addMonths(months[nM - 1], i - 5)) : months;
  const conc = conclusionesInforme(months, st, stA, donut, donutA);
  // Tabla de categorías con subcategorías principales
  const prevBy = new Map(donutA.map(d => [d.k, d.v]));
  const filasCat = donut.slice(0, 14).map((d, i) => {
    const pres = d.c ? budgetOf(d.c) * nM : 0, dif = pres ? d.v - pres : null;
    return `<tr><td><i style="background:${esc(colorDonut(d, i))}"></i>${esc(nombreDonut(d))}</td><td>${fmtEUR(d.v, 0)}</td><td>${fmtPct(d.v / totalG, 0)}</td><td>${flecha(varPct(d.v, prevBy.get(d.k) || 0), false)}</td><td>${pres ? fmtEUR(pres, 0) : '—'}</td><td class="${dif > 0 ? 'neg' : dif !== null ? 'pos' : ''}">${dif === null ? '—' : (dif > 0 ? '+' : '−') + fmtEUR(Math.abs(dif), 0)}</td></tr>`;
  }).join('');
  const subs = new Map(); for (const m of st.movs) if (m.tipo === 'gasto' && m.categoria_id) { const c = catById(m.categoria_id); if (c && c.parent_id) subs.set(c.id, (subs.get(c.id) || 0) - num(m.importe)); }
  const topSubs = [...subs.entries()].map(([id, v]) => ({ c: catById(id), v })).sort((a, b) => b.v - a.v).slice(0, 10);
  const topG = st.movs.filter(m => m.tipo === 'gasto').sort((a, b) => num(a.importe) - num(b.importe)).slice(0, 10);
  const comer = new Map(); for (const m of st.movs) if (m.tipo === 'gasto' && num(m.importe) < 0 && typeof nombreComercio === 'function') { const n = nombreComercio(m); if (!n) continue; const o = comer.get(n) || { n, v: 0, k: 0 }; o.v -= num(m.importe); o.k++; comer.set(n, o); }
  const topC = [...comer.values()].sort((a, b) => b.v - a.v).slice(0, 10);
  const sk = typeof sankeyCaja === 'function' ? sankeyCaja(st, donut.length > 9 ? donut.slice(0, 8).concat([{ k: '_otros', v: sum(donut.slice(8), 'v'), c: { nombre: 'Resto', color: '#cbd5e1' } }]) : donut, destinosAhorro(st), { W: 714, H: 330 }) : null;
  const reparto = typeof repartoReal === 'function' ? repartoReal(months) : null;
  const deudas = S.deudas.filter(d => d.activa !== false), ven = typeof listaVencimientos === 'function' ? listaVencimientos(90).filter(v => v.dias >= 0).slice(0, 8) : [];
  const capPer = d => { const cat = categoriaCuota(d); if (!cat) return [0, 0]; const ms = st.movs.filter(m => m.tipo === 'gasto' && m.categoria_id === cat && deudaDeMovimiento(m) === d); const pag = -sum(ms, 'importe'), cap = sum(ms, m => capitalDeMovimiento(m)); return [pag - cap, cap]; };
  const comp = [['Liquidez', P.liquidez, '#0891b2'], ['Inversiones', P.inversiones, '#7c3aed'], ['Inmuebles', P.inmuebles, '#1e3a8a'], ['Vehículos', P.vehiculos, '#ea580c']].filter(x => x[1] > 0), totA = sum(comp, x => x[1]);

  return `
  <div class="ip"><div class="ip-in">${cab(1)}
    <div class="ip-tit"><h1>Informe financiero</h1><div>${periodLabel(months)}${nM > 1 ? '' : ` · comparado con ${ymLabel(A[0])}`}</div></div>
    <div class="ik-grid">
      ${K('Ingresos', fmtEUR(st.ingresos, 0), flecha(varPct(st.ingresos, stA.ingresos), true) + ' vs anterior', 'pos')}
      ${K('Gastos (salido de cuenta)', fmtEUR(st.gastosCaja, 0), flecha(varPct(st.gastosCaja, stA.gastosCaja), false) + ' vs anterior', 'neg')}
      ${K('Balance', signed(round2(st.ingresos - st.gastosCaja)), nM > 1 ? `${fmtEUR((st.ingresos - st.gastosCaja) / nM, 0)}/mes` : '')}
      ${K('Tasa de ahorro e inversión', tasa === null ? '—' : fmtPct(tasa, 1), tasaA === null ? '' : `antes ${fmtPct(tasaA, 1)}`)}
      ${K('Capital amortizado', fmtEUR(st.capital, 0), 'deuda devuelta (también es ahorro)')}
      ${K('Patrimonio neto hoy', fmtEUR(P.neto, 0), `activos ${fmtEUR(P.activos, 0)} · deudas ${fmtEUR(P.deudas, 0)}`, 'navy')}
      ${K('Fondo de emergencia', F && F.cubiertos !== null ? fmtNum(F.cubiertos, 1) + ' meses' : '—', F ? `objetivo ${F.objetivo} meses` : '')}
      ${K('Salud financiera', H && H.nota !== null ? `${H.nota}/100` : '—', H ? H.nivel : '')}
    </div>
    <h2>Ingresos y gastos por mes</h2><div class="ip-chart"><canvas id="inf-barras" width="714" height="260"></canvas></div>
    <h2>Conclusiones</h2><ul class="ip-conc">${conc.map(c => `<li>${c}</li>`).join('')}</ul>
  ${pie}</div></div>

  <div class="ip"><div class="ip-in">${cab(2)}
    <h2>¿En qué se ha gastado?</h2>
    <div class="ip-2"><div class="ip-chart" style="height:250px"><canvas id="inf-dona" width="300" height="250"></canvas></div>
      <div><div class="ip-big">${fmtEUR(totalG, 0)}</div><div class="small">de gasto en ${donut.length} categorías${nM > 1 ? ` · ${fmtEUR(totalG / nM, 0)}/mes` : ''}</div>
      <ul class="ip-leg">${donut.slice(0, 8).map((d, i) => `<li><i style="background:${esc(colorDonut(d, i))}"></i>${esc(nombreDonut(d))}<b>${fmtPct(d.v / totalG, 0)}</b></li>`).join('')}</ul></div></div>
    <table class="ip-t"><thead><tr><th>Categoría</th><th>Gasto</th><th>% gasto</th><th>vs anterior</th><th>Presupuesto</th><th>Desviación</th></tr></thead><tbody>${filasCat}</tbody></table>
    <h2>Subcategorías con más gasto</h2>
    <table class="ip-t"><tbody>${topSubs.map(x => `<tr><td>${esc(catById(x.c.parent_id)?.nombre || '')} › <b>${esc(x.c.nombre)}</b></td><td>${fmtEUR(x.v, 0)}</td><td>${fmtPct(x.v / totalG, 1)}</td></tr>`).join('')}</tbody></table>
  ${pie}</div></div>

  <div class="ip"><div class="ip-in">${cab(3)}
    <h2>Flujo de caja</h2><div class="ip-sk">${sk ? sk.svg.replace(/class="sk-n"/g, 'class="sk-n" fill="#f1f5f9" font-family="system-ui,-apple-system,sans-serif" font-weight="600"').replace(/class="sk-v"/g, 'class="sk-v" fill="#94a3b8" font-family="system-ui,-apple-system,sans-serif"').replace(/fill-opacity=".28"/g, 'fill-opacity=".45"') : ''}</div>
    <div class="ip-2">
      <div><h2>10 mayores gastos</h2><table class="ip-t sm"><tbody>${topG.map(m => `<tr><td>${fmtDate(m.fecha).slice(0, 5)}</td><td>${esc(String(m.concepto || '').slice(0, 28))}</td><td>${fmtEUR(-num(m.importe), 0)}</td></tr>`).join('')}</tbody></table></div>
      <div><h2>Comercios donde más</h2><table class="ip-t sm"><tbody>${topC.map(o => `<tr><td>${esc(o.n)}</td><td>${o.k}×</td><td>${fmtEUR(o.v, 0)}</td></tr>`).join('')}</tbody></table></div></div>
    ${reparto ? `<h2>Reparto ideal frente al real</h2>${htmlReparto(reparto.slice(0, 12).concat(reparto.filter(f => f.ahorro)).filter((f, i, a) => a.indexOf(f) === i))}` : ''}
  ${pie}</div></div>

  <div class="ip"><div class="ip-in">${cab(4)}
    <h2>Patrimonio hoy</h2>
    <div class="ip-comp">${comp.map(([n, v, c]) => `<span style="width:${v / totA * 100}%;background:${c}" title="${n}"></span>`).join('')}</div>
    <div class="ik-grid c4">${comp.map(([n, v]) => K(n, fmtEUR(v, 0), fmtPct(v / totA, 0))).join('')}${K('Deudas', fmtEUR(P.deudas, 0), '', 'neg')}${K('Patrimonio neto', fmtEUR(P.neto, 0), '', 'navy')}</div>
    ${deudas.length ? `<h2>Préstamos</h2><table class="ip-t"><thead><tr><th>Préstamo</th><th>Pendiente</th><th>Cuota</th><th>TIN</th><th>Intereses periodo</th><th>Capital periodo</th><th>Fin</th></tr></thead><tbody>${deudas.map(d => { const I = deudaInfo(d), [i, c] = capPer(d); return `<tr><td>${esc(d.nombre)}</td><td>${fmtEUR(I.pendienteHoy, 0)}</td><td>${fmtEUR(I.cuota)}</td><td>${fmtNum(num(d.interes), 2)} %</td><td>${fmtEUR(i, 0)}</td><td>${fmtEUR(c, 0)}</td><td>${I.fin ? ymLabel(I.fin, true) : '—'}</td></tr>`; }).join('')}</tbody></table>` : ''}
    ${H && H.nota !== null ? `<h2>Salud financiera: ${H.nota}/100 · ${H.nivel}</h2><table class="ip-t sal"><tbody>${H.comps.map(c => `<tr><td><b>${esc(c.t)}</b></td><td>${esc(c.txt)}</td><td>${c.s === null ? '—' : Math.round(c.s * c.peso) + '/' + c.peso}</td><td class="small">${c.s === null ? '' : c.s >= 0.999 ? esc(c.ok) : esc(c.mal)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${ven.length ? `<h2>Próximos vencimientos (90 días)</h2><table class="ip-t sm"><tbody>${ven.map(v => `<tr><td>${fmtDate(v.fecha)}</td><td>${esc(v.titulo)}</td><td>${v.importe ? fmtEUR(v.importe, 0) : ''}</td></tr>`).join('')}</tbody></table>` : ''}
  ${pie}</div></div>`;
}

function pintarGraficasInforme(root, months) {
  if (!window.Chart) return;
  const nM = months.length, cm = nM < 3 ? Array.from({ length: 6 }, (_, i) => addMonths(months[nM - 1], i - 5)) : months;
  const pm = cm.map(ym => periodStats([ym]));
  const base = { animation: false, responsive: false, devicePixelRatio: 2, plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 } } } } };
  const b = root.querySelector('#inf-barras');
  if (b) new Chart(b, { type: 'bar', data: { labels: cm.map(m => ymLabel(m, true)), datasets: [
    { label: 'Ingresos', data: pm.map(s => round2(s.ingresos)), backgroundColor: '#16a34a', borderRadius: 4 },
    { label: 'Gastos', data: pm.map(s => round2(s.gastosCaja)), backgroundColor: '#dc2626', borderRadius: 4 },
    { type: 'line', label: 'Ahorro e inversión', data: pm.map(s => round2(s.aport.ahorro + s.aport.inversion)), borderColor: '#e2e8f0', backgroundColor: '#e2e8f0', tension: .3 }] },
    options: { ...base, scales: { y: { ticks: { color: '#94a3b8', callback: v => fmtNum(v, 0) + ' €' }, grid: { color: '#1e293b' } }, x: { ticks: { color: '#94a3b8' }, grid: { display: false } } } } });
  const d = root.querySelector('#inf-dona'), st = periodStats(months), don = donutDe(st).slice(0, 10);
  if (d && don.length) new Chart(d, { type: 'doughnut', data: { labels: don.map(nombreDonut), datasets: [{ data: don.map(x => round2(x.v)), backgroundColor: don.map((x, i) => colorDonut(x, i)), borderWidth: 2, borderColor: '#111a2e' }] },
    options: { ...base, cutout: '58%', plugins: { legend: { display: false } } } });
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
Actions['informe-pdf'] = async () => {
  if (_generandoInf) return; _generandoInf = true;
  const months = periodMonths(), cont = document.createElement('div');
  cont.className = 'inf-root inf-off'; cont.innerHTML = htmlInforme(months);
  document.body.appendChild(cont);
  const aviso = toast('Generando el informe PDF…', 'ok', 20000);
  try {
    pintarGraficasInforme(cont, months);
    for (const src of LIBS_PDF) await cargarScript(src);
    const { jsPDF } = window.jspdf, pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const paginas = [...cont.querySelectorAll('.ip')];
    for (let i = 0; i < paginas.length; i++) {
      const cv = await window.html2canvas(paginas[i], { scale: 2, backgroundColor: '#0b1220', useCORS: true, logging: false, windowWidth: 820 });
      if (i) pdf.addPage();
      pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
    }
    const nombre = `informe-fimisan-${months[0]}${months.length > 1 ? '_' + months[months.length - 1] : ''}.pdf`;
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
};
