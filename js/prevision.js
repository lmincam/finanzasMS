'use strict';
/* =====================================================================
   PREVISIÓN DE TESORERÍA
   ---------------------------------------------------------------------
   Proyecta mes a mes el dinero disponible en cuentas operativas
   (corriente + efectivo) combinando:
     • Recurrentes detectados en tu historial (nómina, luz, colegio…)
     • Partidas previstas que añades a mano (pagas extra, IBI…)
     • Cuotas de préstamos, recibos de seguros, aportaciones periódicas
       y plan de amortizaciones que ya conoce la app
     • Gasto variable estimado (media de lo no recurrente)
     • Aportación mensual a tus metas (opcional)
   Depende de: calculos.js, reglas.js (proponerPatron), seguros (seguroInfo), metas.js
   ===================================================================== */

const FREQS_DET = [1, 2, 3, 6, 12];
const FREQ_LABEL = { 0: 'Una vez', 1: 'Mensual', 2: 'Bimestral', 3: 'Trimestral', 4: 'Cuatrimestral', 6: 'Semestral', 12: 'Anual' };
const cuentasOperativas = () => S.cuentas.filter(c => (c.tipo === 'corriente' || c.tipo === 'efectivo') && c.activa !== false);
const prevIgnorados = () => new Set((((S.ajustesRows || []).find(r => r.clave === 'prevision_ignorar') || {}).valor || {}).claves || []);
const median2 = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Detecta ingresos y gastos que se repiten con una periodicidad y un importe estables. */
/**
 * Nómina(s): el banco suele poner un concepto distinto cada mes ("NÓMINA OCTUBRE", referencias…),
 * así que se agrupan todos los cobros de nómina (los mismos que usa el mes de nómina) en una sola partida.
 * Importe: mediana de los últimos meses sin contar los de paga extra.
 */
function detectarNomina(ops, desde, hoy) {
  const umbral = Math.max(300, num(S.ajustes.nomina_umbral));
  const movs = S.movimientos.filter(m => m.tipo === 'ingreso' && num(m.importe) > 0 && ops.has(m.cuenta_id) && ymOf(m.fecha) >= desde && m.fecha <= hoy
    && !m.reembolso_de && (num(m.importe) >= umbral || /nomina|sueldo|salario/.test(normText(`${catName(m.categoria_id) || ''} ${m.concepto || ''}`))));
  if (!movs.length) return null;
  const mesPaga = m => +m.fecha.slice(8, 10) >= 20 ? addMonths(ymOf(m.fecha), 1) : ymOf(m.fecha);   // cobro a final de mes = mes siguiente
  const porMes = new Map(); movs.forEach(m => { const k = mesPaga(m); porMes.set(k, (porMes.get(k) || 0) + num(m.importe)); });
  const meses = [...porMes.keys()].sort(); if (meses.length < 2) return null;
  const imps = meses.map(k => porMes.get(k)), med = median2(imps);
  const normales = imps.filter(v => v <= med * 1.4 && v >= med * 0.6);           // fuera pagas extra y meses incompletos
  const recientes = normales.slice(-4);
  const ult = [...movs].sort((x, y) => x.fecha < y.fecha ? 1 : -1)[0];
  // Pagas extra (junio y diciembre en la función pública): los meses que cobran bastante más que la mediana.
  // Se prevé que se repitan el mismo mes del año siguiente con el mismo importe extra.
  const extras = new Map();
  for (const k of meses) { const v = porMes.get(k); if (v <= med * 1.4) continue;
    const pago = ymOf(movs.filter(m => mesPaga(m) === k).sort((x, y) => num(y.importe) - num(x.importe))[0].fecha);
    extras.set(pago.slice(5), { mes: pago.slice(5), pagoYm: pago, importe: round2(v - med) }); }
  if (monthsDiff(meses[meses.length - 1] + '-01', addMonths(ymOf(hoy), 1) + '-01') > 2) return null;   // ya no se cobra
  return { key: 'ingreso|nomina', tipo: 'ingreso', categoria_id: ult.categoria_id, patron: 'nomina', movs, freq: 1, ultimo: ymOf(ult.fecha),
    dia: Math.round(median2(movs.map(m => +m.fecha.slice(8, 10)))), importe: round2(recientes.reduce((x, y) => x + y, 0) / (recientes.length || 1)),
    veces: meses.length, cv: 0, nombre: movs.length > meses.length * 1.5 ? 'Nóminas' : 'Nómina', variable: false, extras: [...extras.values()] };
}
function detectarRecurrentes() {
  const hoy = todayISO(), ymH = ymOf(hoy), desde = addMonths(ymH, -13);
  const ops = new Set(cuentasOperativas().map(c => c.id));
  const grupos = new Map();
  const nomina = detectarNomina(ops, desde, hoy), enNomina = new Set(nomina ? nomina.movs.map(m => m.id) : []);
  for (const m of S.movimientos) {
    if (enNomina.has(m.id)) continue;
    if ((m.tipo !== 'gasto' && m.tipo !== 'ingreso') || !ops.has(m.cuenta_id) || ymOf(m.fecha) < desde || m.fecha > hoy) continue;
    if (m.reembolso_de || (m.tipo === 'gasto' && num(m.importe) > 0)) continue; // devoluciones y reembolsos no son recurrentes
    const pat = normPatron(proponerPatron(m.notas, m.concepto)) || normConcept(m.concepto);
    const k = `${m.tipo}|${m.categoria_id || ''}|${pat}`;
    if (!grupos.has(k)) grupos.set(k, { key: k, tipo: m.tipo, categoria_id: m.categoria_id, patron: pat, movs: [] });
    grupos.get(k).movs.push(m);
  }
  const out = [];
  for (const g of grupos.values()) {
    const porMes = new Map();
    for (const m of g.movs) { const ym = ymOf(m.fecha); porMes.set(ym, (porMes.get(ym) || 0) + Math.abs(num(m.importe))); }
    const meses = [...porMes.keys()].sort();
    if (meses.length < 2) continue;
    // Varias compras al mes en el mismo sitio (supermercado, gasolina…) son consumo variable, no un recibo
    const vecesMes = meses.map(ym => g.movs.filter(m => ymOf(m.fecha) === ym).length);
    if (median2(vecesMes) > 1) continue;
    const gaps = meses.slice(1).map((ym, i) => monthsDiff(meses[i] + '-01', ym + '-01'));
    const gap = median2(gaps);
    const freq = FREQS_DET.reduce((b, f) => Math.abs(f - gap) < Math.abs(b - gap) ? f : b, 1);
    if (Math.abs(freq - gap) > (freq >= 6 ? 1 : 0.5)) continue;
    if (meses.length < (freq <= 3 ? 3 : 2)) continue;
    const imps = meses.map(ym => porMes.get(ym)), media = imps.reduce((a, b) => a + b, 0) / imps.length;
    const cv = Math.sqrt(imps.reduce((a, b) => a + (b - media) ** 2, 0) / imps.length) / (media || 1);
    if (cv > 0.35) continue;
    const ultimo = meses[meses.length - 1];
    if (monthsDiff(ultimo + '-01', ymH + '-01') > freq + 1) continue; // ha dejado de repetirse
    const ultMov = g.movs.filter(m => ymOf(m.fecha) === ultimo).sort((a, b) => a.fecha < b.fecha ? 1 : -1)[0];
    const recientes = imps.slice(-3);
    out.push({ ...g, freq, ultimo, dia: +ultMov.fecha.slice(8, 10), importe: round2(recientes.reduce((a, b) => a + b, 0) / recientes.length),
      veces: meses.length, cv, nombre: ultMov.concepto || g.patron, variable: cv > 0.12 });
  }
  if (nomina) out.push(nomina);
  return out.sort((a, b) => b.importe - a.importe);
}

/** Fecha dentro de un mes respetando el número de días. */
const fechaEnMes = (ym, dia) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(Math.min(Math.max(1, dia || 1), daysInMonth(y, m)))}`; };
/** ¿Una serie periódica que empezó en inicioYm cae en el mes ym? */
const caeEnMes = (inicioYm, freq, ym) => { const d = monthsDiff(inicioYm + '-01', ym + '-01'); return freq > 0 ? d >= 0 && d % freq === 0 : d === 0; };

/** Calcula la previsión mes a mes. Devuelve { meses:[{ym, items, ingresos, fijos, variable, ahorro, saldoFinal}], ... } */
function calcularPrevision(horizonte = S.prevH) {
  const hoy = todayISO(), ymH = ymOf(hoy), [cy, cm, cd] = hoy.split('-').map(Number);
  const ops = cuentasOperativas(), opsIds = new Set(ops.map(c => c.id));
  const saldoInicial = sum(ops, c => Calc.valor(c));
  const ign = prevIgnorados();
  const detectados = detectarRecurrentes().filter(r => !ign.has(r.key));
  const explicitos = []; // partidas que la app ya conoce de forma explícita
  const meses = Array.from({ length: horizonte }, (_, i) => addMonths(ymH, i));
  const items = meses.map(() => []);
  const push = (i, it) => { const f = it.fecha; if (i === 0 && f < hoy) return; items[i].push(it); };

  // 1) Préstamos: cuota mensual
  const catsCuota = new Set();
  for (const d of S.deudas.filter(x => x.activa !== false)) {
    const I = deudaInfo(d); if (!I.cuota || !I.restantes) continue;
    const cat = categoriaCuota(d); if (cat) catsCuota.add(cat);
    const dia = d.fecha_inicio ? +d.fecha_inicio.slice(8, 10) : 1;
    meses.forEach((ym, i) => { if (i === 0 || monthsDiff(ymH + '-01', ym + '-01') <= I.restantes) push(i, { fecha: fechaEnMes(ym, dia), concepto: `Cuota ${d.nombre}`, importe: -I.cuota, grupo: 'fijos', origen: 'Préstamo' }); });
    explicitos.push({ cat, importe: I.cuota, freq: 1 });
  }
  // 2) Seguros: recibos según forma de pago
  for (const s of S.seguros.filter(x => x.activo !== false)) {
    const x = seguroInfo(s), f = FREQ_PAGO[s.forma_pago] || 1, cada = 12 / f, ref = x.venc || s.fecha_inicio;
    if (!ref || !x.prima) continue;
    meses.forEach((ym, i) => { const d = ((monthsDiff(ymOf(ref) + '-01', ym + '-01') % cada) + cada) % cada; if (d === 0) push(i, { fecha: fechaEnMes(ym, +ref.slice(8, 10)), concepto: `Seguro ${s.nombre}`, importe: -x.recibo, grupo: 'fijos', origen: 'Seguro' }); });
    explicitos.push({ importe: x.recibo, freq: cada });
  }
  // 3) Aportaciones periódicas que salen de cuentas operativas
  for (const p of S.aportaciones_periodicas.filter(x => x.activo !== false && opsIds.has(x.cuenta_origen_id))) {
    const dest = cuentaById(p.cuenta_id);
    meses.forEach((ym, i) => { const f = fechaEnMes(ym, p.dia_mes); if (f >= p.desde && (!p.hasta || f <= p.hasta)) push(i, { fecha: f, concepto: `Aportación a ${dest ? dest.nombre : '?'}`, importe: -num(p.importe), grupo: 'ahorro', origen: 'Aportación periódica' }); });
  }
  // 4) Plan de amortizaciones anticipadas
  for (const p of S.amortizaciones_plan.filter(x => x.activo !== false)) {
    const d = S.deudas.find(x => x.id === p.deuda_id);
    meses.forEach((ym, i) => { if (caeEnMes(ymOf(p.desde), Math.max(1, num(p.cada_meses)), ym) && (!p.hasta || ym <= ymOf(p.hasta))) push(i, { fecha: fechaEnMes(ym, +p.desde.slice(8, 10)), concepto: `Amortización ${d ? d.nombre : ''}`, importe: -num(p.importe), grupo: 'ahorro', origen: 'Plan de amortización' }); });
  }
  // 5) Partidas previstas manuales
  for (const p of S.partidas_previstas.filter(x => x.activa !== false)) {
    meses.forEach((ym, i) => { if (caeEnMes(ymOf(p.fecha_inicio), num(p.frecuencia_meses), ym) && (!p.fecha_fin || ym <= ymOf(p.fecha_fin)))
      push(i, { fecha: fechaEnMes(ym, +p.fecha_inicio.slice(8, 10)), concepto: p.concepto, importe: p.tipo === 'ingreso' ? num(p.importe) : -num(p.importe), grupo: p.tipo === 'ingreso' ? 'ingresos' : 'fijos', origen: 'Partida prevista' }); });
    if (p.categoria_id) explicitos.push({ cat: p.categoria_id, importe: num(p.importe), freq: num(p.frecuencia_meses) });
  }
  // 6) Recurrentes detectados (sin duplicar lo anterior)
  const usados = [];
  for (const r of detectados) {
    if (r.tipo === 'gasto' && r.categoria_id && catsCuota.has(r.categoria_id)) continue;
    if (r.tipo === 'gasto' && explicitos.some(e => e.freq === r.freq && Math.abs(e.importe - r.importe) <= Math.max(1, e.importe * 0.1) && (!e.cat || !r.categoria_id || e.cat === r.categoria_id))) continue;
    usados.push(r);
    meses.forEach((ym, i) => {
      const k = monthsDiff(r.ultimo + '-01', ym + '-01'); // meses desde la última vez que apareció
      if (k <= 0 || k % r.freq !== 0) return;
      push(i, { fecha: fechaEnMes(ym, r.dia), concepto: r.nombre, importe: r.tipo === 'ingreso' ? r.importe : -r.importe, grupo: r.tipo === 'ingreso' ? 'ingresos' : 'fijos', origen: `Recurrente (${FREQ_LABEL[r.freq].toLowerCase()})`, variable: r.variable });
    });
  }
  // 6b) Pagas extra de la nómina (las del año pasado, el mismo mes)
  const nom = usados.find(r => r.key === 'ingreso|nomina');
  for (const x of (nom && nom.extras) || []) meses.forEach((ym, i) => { if (ym.slice(5) === x.mes && ym > x.pagoYm)
    push(i, { fecha: fechaEnMes(ym, nom.dia), concepto: 'Paga extra', importe: x.importe, grupo: 'ingresos', origen: `Como la de ${ymLabel(x.pagoYm, true)}` }); });
  // 7) Contraste con lo real: los 6 últimos meses naturales completos de las cuentas del día a día
  const H = historicoCaja(opsIds, ymH, 6);
  const nH = H.length, histIng = median2(H.map(x => x.ing)), histGas = median2(H.map(x => x.gas)), histTras = median2(H.map(x => x.trasNeto));
  // Lo que ya está previsto en un mes normal (equivalente mensual)
  const eqMes = (lista, signo) => sum(usados.filter(r => r.tipo === signo), r => r.importe / (r.freq || 1)) + sum(lista, x => x);
  const ingPrevMes = eqMes(S.partidas_previstas.filter(p => p.activa !== false && p.tipo === 'ingreso' && num(p.frecuencia_meses) > 0).map(p => num(p.importe) / num(p.frecuencia_meses)), 'ingreso');
  const fijosEqMes = eqMes([
    ...S.deudas.filter(x => x.activa !== false).map(d => { const I = deudaInfo(d); return I.cuota && I.restantes ? I.cuota : 0; }),
    ...S.seguros.filter(x => x.activo !== false).map(s2 => { const x = seguroInfo(s2), f = FREQ_PAGO[s2.forma_pago] || 1; return x.prima ? x.recibo * f / 12 : 0; }),
    ...S.partidas_previstas.filter(p => p.activa !== false && p.tipo !== 'ingreso' && num(p.frecuencia_meses) > 0).map(p => num(p.importe) / num(p.frecuencia_meses))
  ], 'gasto');
  // 7a) Ingresos habituales que no se han reconocido como recurrentes (otro sueldo, ayudas…): la diferencia con lo cobrado de verdad
  const otrosIng = nH >= 3 && histIng > 0 && ingPrevMes < histIng * 0.85 ? round2(histIng - ingPrevMes) : 0;
  if (otrosIng > 0) meses.forEach((ym, i) => push(i, { fecha: fechaEnMes(ym, i === 0 ? Math.max(cd, 28) : 28), concepto: ingPrevMes > 0 ? 'Otros ingresos habituales' : 'Ingresos habituales',
    importe: i === 0 ? round2(otrosIng * Math.max(0, 1 - (cd - 1) / daysInMonth(cy, cm))) : otrosIng, grupo: 'ingresos', origen: `Media real de ${nH} meses` }));
  // 7b) Gasto variable: lo que gastáis de verdad al mes menos lo fijo ya previsto (así el total coincide con vuestro historial)
  const clavesRec = new Set(usados.map(r => r.key));
  const varPorMes = [1, 2, 3].map(k => { const ym = addMonths(ymH, -k);
    return -sum(S.movimientos.filter(m => m.tipo === 'gasto' && opsIds.has(m.cuenta_id) && ymOf(m.fecha) === ym && !catsCuota.has(m.categoria_id) && !esCatAmortizacion(m.categoria_id)
      && !clavesRec.has(`gasto|${m.categoria_id || ''}|${normPatron(proponerPatron(m.notas, m.concepto)) || normConcept(m.concepto)}`)), 'importe'); });
  const variableMes = nH >= 3 ? Math.max(0, round2(histGas - fijosEqMes)) : Math.max(0, median2(varPorMes.filter(v => v > 0)));
  // 7c) Traspasos habituales a ahorro o inversión hechos a mano (lo programado ya va arriba)
  const aportMes = sum(S.aportaciones_periodicas.filter(x => x.activo !== false && opsIds.has(x.cuenta_origen_id)), 'importe');
  const traspasos = nH >= 3 && histTras < 0 ? Math.max(0, round2(-histTras - aportMes)) : 0;
  if (traspasos > 0) meses.forEach((ym, i) => { if (i > 0) push(i, { fecha: fechaEnMes(ym, 28), concepto: 'Traspasos habituales a ahorro', importe: -traspasos, grupo: 'ahorro', origen: `Media real de ${nH} meses` }); });
  // 8) Metas: lo que habría que apartar al mes. No sale de las cuentas (es una hucha), así que no baja el saldo: se enseña aparte
  const metasMes = sum(S.metas.filter(m => !metaInfo(m).conseguida), m => metaInfo(m).necesariaMes || 0);

  let saldo = saldoInicial, minimo = { saldo: Infinity };
  const fracRestante = (daysInMonth(cy, cm) - cd + 1) / daysInMonth(cy, cm);
  const res = meses.map((ym, i) => {
    const its = items[i].sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    const variable = round2(variableMes * (i === 0 ? fracRestante : 1));
    const ingresos = sum(its.filter(x => x.importe > 0), 'importe');
    const fijos = -sum(its.filter(x => x.importe < 0 && x.grupo === 'fijos'), 'importe');
    const ahorro = -sum(its.filter(x => x.grupo === 'ahorro'), 'importe');
    const ini = saldo; saldo = round2(saldo + ingresos - fijos - variable - ahorro);
    // saldo mínimo dentro del mes: el gasto variable se reparte por igual entre los días
    const dias = daysInMonth(+ym.slice(0, 4), +ym.slice(5, 7)), d0 = i === 0 ? cd : 1, porDia = variable / Math.max(1, dias - d0 + 1);
    let sd = ini, minMes = ini, k = 0;
    for (let d = d0; d <= dias; d++) { sd -= porDia; while (k < its.length && +its[k].fecha.slice(8, 10) <= d) sd += its[k++].importe; minMes = Math.min(minMes, sd); }
    const r = { ym, items: its, ingresos, fijos, variable, ahorro, neto: round2(ingresos - fijos - variable - ahorro), saldoInicial: ini, saldoFinal: saldo, minMes: Math.min(minMes, saldo) };
    if (r.minMes < minimo.saldo) minimo = { saldo: r.minMes, ym };
    return r;
  });
  return { saldoInicial, meses: res, detectados, usados, variableMes, metasMes, minimo, colchon: gastoMensualMedio(), extras: (nom && nom.extras) || [],
    hist: { meses: H, ing: histIng, gas: histGas, tras: histTras, delta: median2(H.map(x => x.delta)) }, otrosIng, traspasos, fijosEqMes, ingPrevMes };
}
/** Los últimos n meses naturales completos de las cuentas del día a día: lo que entró, lo que se gastó y cómo cambió el saldo. */
function historicoCaja(opsIds, ymH, n = 6) {
  const out = [];
  for (let k = n; k >= 1; k--) {
    const ym = addMonths(ymH, -k), ms = S.movimientos.filter(m => opsIds.has(m.cuenta_id) && ymOf(m.fecha) === ym);
    if (!ms.some(m => m.tipo === 'gasto' || m.tipo === 'ingreso')) continue;
    const ing = sum(ms.filter(m => m.tipo === 'ingreso' && num(m.importe) > 0 && !m.reembolso_de), 'importe');
    const gas = -sum(ms.filter(m => m.tipo === 'gasto' && !esCatAmortizacion(m.categoria_id)), 'importe') - sum(ms.filter(m => m.tipo === 'ingreso' && m.reembolso_de), 'importe');
    const tras = ms.filter(m => m.tipo === 'transferencia' && !opsIds.has(m.cuenta_contraria_id) && ['ahorro', 'inversion'].includes((cuentaById(m.cuenta_contraria_id) || {}).tipo));
    out.push({ ym, ing: round2(ing), gas: round2(gas), trasNeto: round2(sum(tras, 'importe')), delta: round2(sum(ms, 'importe')) });
  }
  return out;
}
/** Salidas de caja medias al mes (para el colchón operativo). */
function gastoMensualMedio() {
  const h = mediaHistorica(mesActual(), 6);
  return h && h.gastosCaja > 0 ? h.gastosCaja : 0;
}

/* =====================================================================
   SECCIÓN EN LA PESTAÑA "PREVISIÓN Y METAS"
   ===================================================================== */
const fraseNombre = t => { t = String(t || '').trim(); return t && t === t.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t; };
function renderPrevisionSection() {
  if (!S.v52) return `<div class="card"><div class="card-head"><h3>Previsión de tesorería</h3></div><div class="banner amber">Ejecuta <code>sql/esquema_completo.sql</code> en Supabase para activar la previsión y las metas.</div></div>`;
  const P = calcularPrevision(), M = P.meses, col = P.colchon, ops = cuentasOperativas(), Hh = P.hist, fin = M[M.length - 1];
  const proximos = M.flatMap(m => m.items).filter(x => diasEntre(todayISO(), x.fecha) <= 30).slice(0, 25);
  const nivel = v => v < 0 ? 'neg' : (col && v < col) ? 'warn-t' : 'pos';
  const ign = prevIgnorados(), usadosK = new Set(P.usados.map(r => r.key));
  const tensos = M.filter(m => m.minMes < (col || 0));
  // Un mes normal: mediana de los meses completos que vienen (sin el actual, que va a medias)
  const R = M.slice(1).length ? M.slice(1) : M, med = k => median2(R.map(m => m[k]));
  const ingN = med('ingresos'), saleN = median2(R.map(m => m.fijos + m.variable + m.ahorro)), netoN = median2(R.map(m => m.neto));
  const mesesExtra = [...new Set(P.extras.map(x => MES_CORTO[+x.mes - 1]))];
  const nom = P.usados.find(r => r.key === 'ingreso|nomina');
  const filaFuente = (t, prev, real, nota) => `<div class="pv-fr"><span class="pv-fl">${t}</span><b class="num">${prev}</b><span class="num pv-real">${real}</span>${nota ? `<small>${nota}</small>` : ''}</div>`;
  const fuentes = `<div class="card pv-fuentes"><div class="card-head"><div><h3>${icono('check', 'i-s')} ¿De dónde salen estas cifras?</h3><span class="sub">Previsto en un mes normal frente a lo real de ${Hh.meses.length ? `los últimos ${Hh.meses.length} meses (mediana)` : 'vuestro historial'}</span></div></div>
    ${Hh.meses.length < 3 ? `<div class="banner amber small" style="margin-bottom:10px">${icono('alert', 'i-s')} <span>Solo hay ${Hh.meses.length} mes${Hh.meses.length === 1 ? '' : 'es'} completo${Hh.meses.length === 1 ? '' : 's'} de historial en estas cuentas: la previsión se irá afinando.</span></div>` : ''}
    <div class="pv-fr pv-fh"><span></span><span>Previsto</span><span>Real</span></div>
    ${filaFuente('Entra', fmtEUR(ingN, 0), Hh.meses.length ? fmtEUR(Hh.ing, 0) : '—', [nom ? `${nom.nombre} ${fmtEUR(nom.importe, 0)} (${nom.veces} cobros)` : 'No se ha detectado la nómina', P.otrosIng ? `otros habituales ${fmtEUR(P.otrosIng, 0)}` : '', mesesExtra.length ? `paga extra en ${mesesExtra.join(' y ')}` : ''].filter(Boolean).join(' · '))}
    ${filaFuente('Gastos', fmtEUR(P.fijosEqMes + P.variableMes, 0), Hh.meses.length ? fmtEUR(Hh.gas, 0) : '—', `${fmtEUR(P.fijosEqMes, 0)} fijos (cuotas, seguros, recibos) + ${fmtEUR(P.variableMes, 0)} del día a día`)}
    ${filaFuente('A ahorro e inversión', fmtEUR(med('ahorro'), 0), Hh.meses.length ? fmtEUR(Math.max(0, -Hh.tras), 0) : '—', [sum(S.aportaciones_periodicas.filter(x => x.activo !== false), 'importe') ? 'aportaciones programadas' : '', P.traspasos ? `traspasos a mano habituales ${fmtEUR(P.traspasos, 0)}` : ''].filter(Boolean).join(' + ') || 'sin aportaciones programadas')}
    ${filaFuente('El saldo cambia', signed(netoN, 0), Hh.meses.length ? signed(Hh.delta, 0) : '—', 'al mes, contando todo lo que entra y sale de las cuentas del día a día')}
    ${Hh.meses.length >= 3 && Math.abs(netoN - Hh.delta) > Math.max(150, Math.abs(Hh.delta) * 0.5) ? `<div class="banner amber small" style="margin-top:10px">${icono('alert', 'i-s')} <span>La previsión y lo real no se parecen: suele ser un cobro o pago grande puntual en estos meses, o un recurrente mal detectado. Revisa la lista de recurrentes de abajo.</span></div>` : ''}
  </div>`;
  const mesFila = (m, i) => `<details class="pv-mes"><summary><span class="pv-mn">${ymLabel(m.ym, true)}${i === 0 ? ' <small>resto del mes</small>' : ''}</span>
      <span class="num pos">${fmtEUR(m.ingresos, 0)}</span><span class="num neg">${fmtEUR(m.fijos + m.variable + m.ahorro, 0)}</span><b class="num ${nivel(m.saldoFinal)}">${fmtEUR(m.saldoFinal, 0)}</b><span class="iv-pd-ch" aria-hidden="true">›</span></summary>
    <div class="pv-items">${m.items.map(x => `<div class="pv-it"><span class="pv-f">${+x.fecha.slice(8, 10)}</span><span class="pv-c">${esc(fraseNombre(x.concepto))}<small>${esc(x.origen)}${x.variable ? ' · importe variable' : ''}</small></span><b class="num ${x.importe >= 0 ? 'pos' : 'neg'}">${signed(x.importe, 0)}</b></div>`).join('')}
      ${m.variable ? `<div class="pv-it"><span class="pv-f">·</span><span class="pv-c">Gasto del día a día<small>supermercado, gasolina, ocio… (estimado con lo real)</small></span><b class="num neg">−${fmtEUR(m.variable, 0)}</b></div>` : ''}
      <div class="pv-it pv-tot"><span class="pv-f"></span><span class="pv-c">${m.neto >= 0 ? 'Sobra' : 'Falta'} este mes</span><b class="num ${m.neto >= 0 ? 'pos' : 'neg'}">${signed(m.neto, 0)}</b></div></div></details>`;
  return `
    <div class="section-head"><div><h2>Previsión de vuestro dinero</h2><div class="sub">${ops.length === 1 ? esc(ops[0].nombre) : 'Cuentas del día a día y efectivo'} · próximos ${M.length} meses</div></div>
      <div class="seg">${[3, 6, 12].map(h => `<button data-action="prev-h" data-h="${h}" class="${S.prevH === h ? 'active' : ''}">${h} meses</button>`).join('')}</div></div>
    <div class="iv-stats dl-tot pv-stats">
      <div><span>Disponible hoy</span><b>${fmtEUR(P.saldoInicial, 0)}</b><small>${ops.length} cuenta${ops.length === 1 ? '' : 's'} del día a día</small></div>
      <div><span>Entra en un mes normal</span><b class="pos">${ingN > 0 ? fmtEUR(ingN, 0) : '—'}</b><small>${ingN > 0 ? (nom ? 'nómina y recurrentes' : 'media de lo cobrado') : '<a href="#" data-action="pp-new">añade tu nómina como partida</a>'}</small></div>
      <div><span>Sale en un mes normal</span><b class="neg">${fmtEUR(saleN, 0)}</b><small>gastos y lo que pasáis a ahorro</small></div>
      <div><span>Saldo en ${ymLabel(fin.ym, true)}</span><b class="${nivel(fin.saldoFinal)}">${fmtEUR(fin.saldoFinal, 0)}</b><small>${signed(netoN, 0)} al mes · lo más bajo ${fmtEUR(P.minimo.saldo, 0)}</small></div>
    </div>
    ${tensos.length ? (neg => `<div class="banner ${neg ? 'red' : 'amber'} prev-alerta"><span class="pa-ic">${icono('alert')}</span><div class="pa-c">
      <b>${neg ? 'En algún momento la cuenta quedaría en negativo' : `Meses con el saldo por debajo de 1 mes de gastos (${fmtEUR(col, 0)})`}</b>
      <div class="pa-meses">${tensos.map(m => `<span class="${m.minMes < 0 ? 'neg' : ''}">${ymLabel(m.ym, true)} · <b>${fmtEUR(m.minMes, 0)}</b></span>`).join('')}</div>
      <small>Es el punto más bajo dentro del mes (justo antes de cobrar). Revisa los cargos de esos meses o adelanta saldo desde el fondo de emergencia.</small></div></div>`)(tensos.some(m => m.minMes < 0)) : ''}
    <div class="card pv-graf"><div class="card-head"><div><h3>Cómo evolucionará el dinero en las cuentas</h3><span class="sub">La línea es el saldo a final de cada mes; las barras, lo que sobra (verde) o falta (rojo) ese mes</span></div></div>
      <div class="chart-box"><canvas id="ch-prev"></canvas></div></div>
    <div class="grid-2">
      ${fuentes}
      <div class="card"><div class="card-head"><h3>Próximos 30 días</h3><span class="sub">Cobros y pagos que se esperan</span></div>
        <div class="pv-prox">${proximos.length ? proximos.map(x => `<div class="vz-row"><div class="vz-fecha"><b>${+x.fecha.slice(8, 10)}</b><span>${MES_CORTO[+x.fecha.slice(5, 7) - 1]}</span></div><div class="vz-main"><div class="vz-t">${esc(fraseNombre(x.concepto))}</div><div class="vz-d">${esc(x.origen)}${x.variable ? ' · importe variable' : ''}</div></div><div class="vz-r"><b class="${x.importe >= 0 ? 'pos' : 'neg'}">${signed(x.importe)}</b></div></div>`).join('') : '<div class="empty">Nada previsto. Importa unos meses de movimientos o añade partidas previstas.</div>'}</div></div>
    </div>
    <div class="card pv-meses"><div class="card-head"><div><h3>Mes a mes</h3><span class="sub">Toca un mes para ver sus cobros y pagos</span></div></div>
      <div class="pv-mh"><span>Mes</span><span>Entra</span><span>Sale</span><span>Saldo final</span><span></span></div>
      ${M.map(mesFila).join('')}</div>
    <div class="grid-2e">
      <details class="card asset-d pv-det"><summary class="asset-sum"><div class="aj-tt"><h3>Recurrentes detectados</h3><div class="small muted">${P.usados.length} en la previsión · de los últimos 12 meses</div></div><span class="iv-pd-ch" aria-hidden="true">›</span></summary><div class="asset-body">
        ${P.detectados.length || ign.size ? detectarRecurrentes().map(r => `<div class="cat-row rec-row" style="${ign.has(r.key) ? 'opacity:.45' : ''}">${iconoMovimiento({ concepto: r.nombre, importe: r.tipo === 'ingreso' ? 1 : -1 })}<span class="cname"><b>${esc(fraseNombre(r.nombre))}</b><span class="small muted">${FREQ_LABEL[r.freq]} · día ${r.dia} · ${r.veces} veces${r.variable ? ' · varía' : ''}${!usadosK.has(r.key) && !ign.has(r.key) ? ' · ya contado en préstamos/seguros/partidas' : ''}</span></span>
          <span class="num ${r.tipo === 'ingreso' ? 'pos' : 'neg'}">${r.tipo === 'ingreso' ? '+' : '−'}${fmtEUR(r.importe)}</span>
          <button class="mini" data-action="prev-ign" data-k="${esc(r.key)}" title="${ign.has(r.key) ? 'Volver a tener en cuenta' : 'No tener en cuenta'}">${ign.has(r.key) ? '↺' : '✕'}</button></div>`).join('')
          : '<div class="empty">Aún no hay suficiente historial: con 3 meses de movimientos empezaré a detectar nóminas, recibos y suscripciones.</div>'}
        <p class="small muted" style="margin:10px 0 0">Si uno no se va a repetir, quítalo con ✕ y la previsión se recalcula.</p></div></details>
      <details class="card asset-d pv-det"><summary class="asset-sum"><div class="aj-tt"><h3>Partidas previstas</h3><div class="small muted">${S.partidas_previstas.length ? `${S.partidas_previstas.length} añadida${S.partidas_previstas.length === 1 ? '' : 's'} a mano` : 'Lo que sabéis que llegará: IBI, una paga, un viaje…'}</div></div><span class="iv-pd-ch" aria-hidden="true">›</span></summary><div class="asset-body">
        ${S.partidas_previstas.length ? S.partidas_previstas.map(p => `<div class="cat-row rec-row" style="${p.activa === false ? 'opacity:.5' : ''}"><span class="cname"><b>${esc(p.concepto)}</b><span class="small muted">${FREQ_LABEL[num(p.frecuencia_meses)] || `Cada ${p.frecuencia_meses} meses`} · desde ${fmtDate(p.fecha_inicio)}${p.fecha_fin ? ' hasta ' + fmtDate(p.fecha_fin) : ''}</span></span>
          <span class="num ${p.tipo === 'ingreso' ? 'pos' : 'neg'}">${p.tipo === 'ingreso' ? '+' : '−'}${fmtEUR(p.importe)}</span>
          <button class="mini" data-action="pp-edit" data-id="${p.id}">✎</button><button class="mini" data-action="pp-del" data-id="${p.id}">🗑</button></div>`).join('') : '<div class="empty">Sin partidas previstas.</div>'}
        <div class="btn-row" style="margin-top:10px"><button class="btn sm" data-action="pp-new">+ Partida</button></div></div></details>
    </div>`;
}
function chartPrevision() {
  if (!S.v52 || !$('#ch-prev')) return;
  const P = calcularPrevision(), M = P.meses, osc = Tema.oscuro();
  const verde = osc ? '#34d399' : '#16a34a', rojo = osc ? '#f87171' : '#dc2626', linea = osc ? '#e2e8f0' : '#0f1f3a';
  mkChart('ch-prev', { type: 'bar', data: { labels: M.map((m, i) => ymLabel(m.ym, true) + (i === 0 ? '*' : '')), datasets: [
    { type: 'line', label: 'Saldo a final de mes', data: M.map(m => m.saldoFinal), borderColor: linea, backgroundColor: linea, tension: .3, borderWidth: 3, pointRadius: 4, yAxisID: 'y', order: 1 },
    ...(P.colchon ? [{ type: 'line', label: 'Colchón (1 mes de gastos)', data: M.map(() => round2(P.colchon)), borderColor: 'rgba(245,158,11,.55)', borderWidth: 1.5, pointRadius: 0, yAxisID: 'y', order: 2 }] : []),
    { label: 'Sobra o falta en el mes', data: M.map(m => m.neto), backgroundColor: M.map(m => m.neto >= 0 ? verde : rojo), borderRadius: 6, maxBarThickness: 34, yAxisID: 'y', order: 3 }
  ] }, options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    plugins: { legend: { labels: { usePointStyle: true, boxWidth: 8 } }, tooltip: { callbacks: {
      label: ctx => ` ${ctx.dataset.label}: ${fmtEUR(ctx.parsed.y, 0)}`,
      afterBody: items => { const m = M[items[0].dataIndex]; return [``, `Entra: ${fmtEUR(m.ingresos, 0)}`, `Gastos fijos: ${fmtEUR(m.fijos, 0)}`, `Día a día: ${fmtEUR(m.variable, 0)}`, `A ahorro: ${fmtEUR(m.ahorro, 0)}`]; } } } },
    scales: { y: euroAxis, x: { grid: { display: false } } } } });
}

const FIELDS_PP = [
  { name: 'concepto', label: 'Concepto', required: true, ph: 'Ej: Paga extra de junio' },
  { name: 'tipo', label: 'Tipo', type: 'select', options: [{ v: 'gasto', l: 'Gasto' }, { v: 'ingreso', l: 'Ingreso' }] },
  { name: 'importe', label: 'Importe (€)', type: 'number', required: true },
  { name: 'frecuencia_meses', label: 'Se repite', type: 'select', options: [0, 1, 2, 3, 4, 6, 12].map(v => ({ v, l: FREQ_LABEL[v] })) },
  { name: 'fecha_inicio', label: 'Primera vez (día incluido)', type: 'date', required: true }, { name: 'fecha_fin', label: 'Última vez (opcional)', type: 'date' },
  { name: 'categoria_id', label: 'Categoría (opcional)', type: 'rawselect', html: v => catOptsAll(v) },
  { name: 'activa', label: 'Activa', type: 'checkbox', def: true }, { name: 'notas', label: 'Notas', type: 'textarea', full: true }
];
async function guardarPartida(id, v) {
  const row = { ...v, frecuencia_meses: +v.frecuencia_meses, importe: Math.abs(v.importe), categoria_id: v.categoria_id || null };
  if (id) await DB.update('partidas_previstas', id, row); else await DB.insert('partidas_previstas', [row]);
  await reloadTable('partidas_previstas');
}

Object.assign(Actions, {
  'prev-h': el => { S.prevH = +el.dataset.h; render(); },
  'prev-mes': el => { const r = $('#prev-det-' + el.dataset.i); if (r) r.hidden = !r.hidden; },
  'prev-ign': async el => {
    const k = el.dataset.k, s = prevIgnorados(); s.has(k) ? s.delete(k) : s.add(k);
    const valor = { claves: [...s] };
    await withSaving(null, () => DB.upsert('ajustes', { clave: 'prevision_ignorar', valor, updated_at: new Date().toISOString() }, 'clave'));
    const r = (S.ajustesRows || []).find(x => x.clave === 'prevision_ignorar'); if (r) r.valor = valor; else (S.ajustesRows = S.ajustesRows || []).push({ clave: 'prevision_ignorar', valor });
    render();
  },
  'pp-new': () => openForm({ title: 'Nueva partida prevista', fields: FIELDS_PP, values: { tipo: 'gasto', frecuencia_meses: 12, fecha_inicio: todayISO(), activa: true }, onSubmit: v => guardarPartida(null, v) }),
  'pp-edit': el => { const p = S.partidas_previstas.find(x => x.id === el.dataset.id); openForm({ title: 'Editar partida prevista', fields: FIELDS_PP, values: p, onSubmit: v => guardarPartida(p.id, v) }); },
  'pp-del': async el => { if (!(await confirmDlg('¿Eliminar esta partida prevista?', 'Eliminar'))) return; await withSaving(null, async () => { await DB.remove('partidas_previstas', el.dataset.id); await reloadTable('partidas_previstas'); }, 'Eliminada'); render(); }
});
