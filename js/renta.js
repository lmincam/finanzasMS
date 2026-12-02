'use strict';
/* =====================================================================
   PESTAÑA · RENTA (Futuro › Renta)
   ---------------------------------------------------------------------
   Borrador orientativo del IRPF del año en curso, para saber antes de
   abril si saldrá a pagar o a devolver y qué se puede hacer todavía.
   Reglas: las de la renta 2025 (escala estatal, escala y mínimos de
   Andalucía, reducción por rendimientos del trabajo, base del ahorro).
   La app solo ve el neto de la nómina: el bruto, la retención y las
   cotizaciones se apuntan a mano (de una nómina o del certificado).
   Guardado en ajustes 'renta': { [año]: { ...datos } }.
   ===================================================================== */

const IRPF = {
  reglas: 2025,
  estatal: [[12450, .095], [20200, .12], [35200, .15], [60000, .185], [300000, .225], [Infinity, .245]],
  andalucia: [[13000, .095], [21100, .12], [35200, .15], [60000, .185], [Infinity, .225]],
  ahorro: [[6000, .19], [50000, .21], [200000, .23], [300000, .27], [Infinity, .30]],   // estatal + autonómica
  minEst: { yo: 5550, hijos: [2400, 2700, 4000, 4500], menor3: 2800 },
  minAnd: { yo: 5790, hijos: [2510, 2820, 4170, 4700], menor3: 2828 },
  otrosGastos: 2000, conjunta: 3400, planMax: 1500, viviendaMax: 9040
};
/** Cuota de una escala progresiva [[hasta, tipo]…] sobre una base. */
function escalaIRPF(base, tramos) { let c = 0, desde = 0; for (const [hasta, t] of tramos) { if (base <= desde) break; c += (Math.min(base, hasta) - desde) * t; desde = hasta; } return c; }
/** Reducción por obtención de rendimientos del trabajo (art. 20 LIRPF, desde 2024). */
function reduccionTrabajo(rnt) { return rnt <= 14852 ? 7302 : rnt <= 17673.52 ? 7302 - 1.75 * (rnt - 14852) : rnt <= 19747.5 ? 2364.34 - 1.14 * (rnt - 17673.52) : 0; }
const minimoHijos = (M, n, n3) => { let s = 0; for (let i = 0; i < n; i++) s += M.hijos[Math.min(i, 3)]; return s + Math.min(n, n3) * M.menor3; };

/** Datos anuales a partir de lo apuntado (año completo o una nómina normal). */
function datosRenta(d) {
  const nom = d.modo === 'nomina', ex = num(d.extra), pagas = num(d.n_extras ?? 2);
  const bruto = nom ? num(d.bm) * 12 + ex * pagas : num(d.bruto);
  const ret = nom ? num(d.rm) * 12 + (num(d.bm) > 0 ? ex * pagas * num(d.rm) / num(d.bm) : 0) : num(d.retencion);
  const cotiz = nom ? num(d.cm) * (12 + pagas) : num(d.cotiz);
  return { bruto, ret, cotiz };
}
/**
 * Liquidación de un contribuyente (o de la unidad familiar en conjunta).
 * p: { trabajo: { bruto, cotiz }, actividad (rendimiento neto), plan, ahorroBruto, ahorroRet, ganancias, retenciones, pagos,
 *      vivienda, donativos, otras, maternidad, hijos, hijos3, mitadHijos, conjunta }
 */
function liquidarIRPF(p) {
  const rntBruto = p.trabajo ? Math.max(0, p.trabajo.bruto - p.trabajo.cotiz - IRPF.otrosGastos) : 0;
  const red = p.trabajo && rntBruto > 0 ? Math.min(rntBruto, reduccionTrabajo(rntBruto)) : 0;
  const big = rntBruto - red + num(p.actividad);
  const plan = Math.min(num(p.plan), IRPF.planMax, Math.max(0, big));
  const blg = Math.max(0, big - plan - (p.conjunta ? IRPF.conjunta : 0));
  const bla = Math.max(0, num(p.ahorroBruto) + num(p.ganancias));
  const f = p.mitadHijos ? 0.5 : 1;
  const mpfE = IRPF.minEst.yo + minimoHijos(IRPF.minEst, p.hijos || 0, p.hijos3 || 0) * f;
  const mpfA = IRPF.minAnd.yo + minimoHijos(IRPF.minAnd, p.hijos || 0, p.hijos3 || 0) * f;
  const mitad = t => t.map(([h, x]) => [h, x / 2]);
  // El mínimo se descuenta en la cuota (a su tipo); lo que no quepa en la base general, en la del ahorro
  const cgE = Math.max(0, escalaIRPF(blg, IRPF.estatal) - escalaIRPF(Math.min(mpfE, blg), IRPF.estatal));
  const cgA = Math.max(0, escalaIRPF(blg, IRPF.andalucia) - escalaIRPF(Math.min(mpfA, blg), IRPF.andalucia));
  const restoE = Math.max(0, mpfE - blg), restoA = Math.max(0, mpfA - blg);
  const caE = Math.max(0, escalaIRPF(bla, mitad(IRPF.ahorro)) - escalaIRPF(Math.min(restoE, bla), mitad(IRPF.ahorro)));
  const caA = Math.max(0, escalaIRPF(bla, mitad(IRPF.ahorro)) - escalaIRPF(Math.min(restoA, bla), mitad(IRPF.ahorro)));
  const integra = cgE + cgA + caE + caA;
  const dVivienda = Math.min(num(p.vivienda), IRPF.viviendaMax) * 0.15;
  const don = num(p.donativos), dDon = Math.min(don, 250) * 0.8 + Math.max(0, don - 250) * 0.4;
  const deducciones = Math.min(integra, dVivienda + dDon + num(p.otras));
  const liquida = Math.max(0, integra - deducciones);
  const pagado = num(p.retenciones) + num(p.ahorroRet) + num(p.pagos);
  const resultado = liquida - num(p.maternidad) - pagado;    // > 0 a pagar, < 0 a devolver
  // Tipo marginal (general): estatal + autonómico del tramo en que cae la base
  const tramoDe = (t, b) => (t.find(([h]) => b < h) || t[t.length - 1])[1];
  const marginal = blg > Math.max(mpfE, 0) ? tramoDe(IRPF.estatal, blg) + tramoDe(IRPF.andalucia, blg) : 0;
  const ingresos = (p.trabajo ? p.trabajo.bruto : 0) + num(p.actividad) + bla;
  return { rntBruto, red, big, plan, blg, bla, mpfE, mpfA, cgE, cgA, ca: caE + caA, integra, dVivienda, dDon, otras: num(p.otras), deducciones, liquida,
    maternidad: num(p.maternidad), pagado, resultado, marginal, efectivo: ingresos > 0 ? liquida / ingresos : 0, ingresos };
}

const rentaTodo = () => { const v = typeof anCfg === 'function' ? anCfg('renta', {}) : {}; return v && typeof v === 'object' ? v : {}; };
const anioRenta = () => S.rentaAnio || +todayISO().slice(0, 4);
/** Intereses, dividendos y similares cobrados en el año según los movimientos (lo que llega a la cuenta, ya retenido). */
function interesesDelAnio(y) {
  const re = /interes|dividend|remunera|rendimiento/;
  return round2(sum(S.movimientos.filter(m => m.tipo === 'ingreso' && String(m.fecha).startsWith(String(y)) && num(m.importe) > 0 && (re.test(normText(catName(m.categoria_id) || '')) || /intereses|dividendo|liquidacion intereses|remuneracion/.test(normText(m.concepto || '')))), 'importe'));
}
/** Todas las opciones calculadas para un año. */
function calcularRenta(y = anioRenta()) {
  const d = rentaTodo()[y]; if (!d) return null;
  const T = datosRenta(d), hijos = num(d.hijos), hijos3 = num(d.hijos3);
  const base = { trabajo: { bruto: T.bruto, cotiz: T.cotiz }, plan: d.plan, ahorroBruto: d.ahorro_bruto, ahorroRet: d.ahorro_ret, ganancias: d.ganancias,
    retenciones: T.ret, vivienda: d.vivienda, donativos: d.donativos, otras: d.otras, hijos, hijos3 };
  const conPareja = d.pareja_rn !== undefined && d.pareja_rn !== null && d.pareja_rn !== '';
  const mat = conPareja && d.pareja_mat ? Math.min(hijos3, hijos) * 1200 : 0;
  const yo = liquidarIRPF({ ...base, mitadHijos: true });
  const pareja = conPareja ? liquidarIRPF({ actividad: d.pareja_rn, pagos: d.pareja_pagos, retenciones: d.pareja_ret, maternidad: mat, hijos, hijos3, mitadHijos: true }) : null;
  const conjunta = conPareja ? liquidarIRPF({ ...base, actividad: d.pareja_rn, pagos: d.pareja_pagos, retenciones: T.ret + num(d.pareja_ret), maternidad: mat, mitadHijos: false, conjunta: true }) : null;
  return { y, d, T, yo, pareja, conjunta, conPareja, individualTotal: pareja ? yo.resultado + pareja.resultado : null };
}

function renderRenta() {
  const el = $('#tab-renta'); if (!el) return;
  const y = anioRenta(), R = calcularRenta(y), todos = rentaTodo(), anios = [...new Set([+todayISO().slice(0, 4), +todayISO().slice(0, 4) - 1, ...Object.keys(todos).map(Number)])].sort((a, b) => b - a);
  const resTxt = r => r > 0.5 ? `A pagar` : r < -0.5 ? 'A devolver' : 'Ni pagar ni devolver';
  const head = `<div class="section-head"><div><h2>Borrador de la renta ${y}</h2><div class="sub">Se presenta en abril–junio de ${y + 1} · estimación orientativa con las reglas de la renta ${IRPF.reglas}</div></div>
    <div class="btn-row"><div class="seg">${anios.slice(0, 3).map(a => `<button data-action="renta-anio" data-y="${a}" class="${a === y ? 'active' : ''}">${a}</button>`).join('')}</div><button class="btn sm primary" data-action="renta-datos">${R ? 'Cambiar datos' : 'Rellenar datos'}</button></div></div>`;
  if (!R) {
    const int = interesesDelAnio(y);
    el.innerHTML = head + `<div class="card"><div class="empty">La app solo ve lo que llega al banco (el neto de la nómina), así que para estimar la renta necesito tres datos de tu nómina: el <b>bruto</b>, la <b>retención de IRPF</b> y las <b>cotizaciones</b> (derechos pasivos, ISFAS…). Vale con una nómina normal y la paga extra; si tienes el certificado de retenciones, mejor el año entero.<br><br>
      Con eso te digo si saldrá a pagar o a devolver, tu tipo marginal, si os conviene la declaración conjunta y lo que aún puedes hacer antes del 31 de diciembre.${int ? `<br><br><span class="small">En los movimientos de ${y} veo ${fmtEUR(int, 0)} de intereses o dividendos: los tendré en cuenta.</span>` : ''}<br><br>
      <button class="btn primary" data-action="renta-datos">Rellenar datos</button></div></div>`;
    return;
  }
  const { yo, pareja, conjunta, T, d } = R, mejorConj = conjunta && R.individualTotal !== null && conjunta.resultado < R.individualTotal - 1;
  const fila = (l, v, cls = '', sub = '') => `<tr class="${cls}"><td>${l}${sub ? `<div class="small muted">${sub}</div>` : ''}</td><td class="right num">${v}</td></tr>`;
  const desglose = (L, quien) => `<table class="tbl rt-tabla"><tbody>
    ${L.rntBruto || T.bruto ? fila('Ingresos del trabajo (bruto)', fmtEUR(T.bruto, 0)) + fila(`− Cotizaciones y ${fmtEUR(IRPF.otrosGastos, 0)} de gastos`, '−' + fmtEUR(T.cotiz + IRPF.otrosGastos, 0), '', 'derechos pasivos, ISFAS… y la deducción general por gastos') + (L.red ? fila('− Reducción por rendimientos del trabajo', '−' + fmtEUR(L.red, 0)) : '') : ''}
    ${quien === 'pareja' || quien === 'conjunta' ? fila('Rendimiento neto de la actividad (autónoma)', fmtEUR(num(d.pareja_rn), 0)) : ''}
    ${L.plan ? fila('− Plan de pensiones', '−' + fmtEUR(L.plan, 0)) : ''}${quien === 'conjunta' ? fila('− Reducción por tributación conjunta', '−' + fmtEUR(IRPF.conjunta, 0)) : ''}
    ${fila('<b>Base liquidable general</b>', `<b>${fmtEUR(L.blg, 0)}</b>`, 'rt-sub')}
    ${L.bla ? fila('Base del ahorro', fmtEUR(L.bla, 0), '', 'intereses, dividendos y ganancias por ventas') : ''}
    ${fila('Mínimo personal y familiar', fmtEUR(L.mpfE, 0), '', `no tributa (en Andalucía ${fmtEUR(L.mpfA, 0)})${quien !== 'conjunta' && num(d.hijos) ? ' · la parte de los hijos se reparte a medias' : ''}`)}
    ${fila('<b>Cuota íntegra</b>', `<b>${fmtEUR(L.integra, 0)}</b>`, 'rt-sub', `estatal ${fmtEUR(L.cgE, 0)} · andaluza ${fmtEUR(L.cgA, 0)}${L.ca ? ` · ahorro ${fmtEUR(L.ca, 0)}` : ''}`)}
    ${L.deducciones ? fila('− Deducciones', '−' + fmtEUR(L.deducciones, 0), '', [L.dVivienda ? `vivienda ${fmtEUR(L.dVivienda, 0)}` : '', L.dDon ? `donativos ${fmtEUR(L.dDon, 0)}` : '', L.otras ? `otras ${fmtEUR(L.otras, 0)}` : ''].filter(Boolean).join(' · ')) : ''}
    ${fila('<b>Lo que te toca pagar en el año</b>', `<b>${fmtEUR(L.liquida, 0)}</b>`, 'rt-sub', `${fmtPct(L.efectivo, 1)} de tus ingresos`)}
    ${L.maternidad ? fila('− Deducción por maternidad', '−' + fmtEUR(L.maternidad, 0), '', `${fmtEUR(100, 0)}/mes por hijo menor de 3 años, para la madre que trabaja`) : ''}
    ${fila('− Ya pagado (retenciones y pagos a cuenta)', '−' + fmtEUR(L.pagado, 0))}
    ${fila(`<b>${resTxt(L.resultado)}</b>`, `<b class="${L.resultado > 0.5 ? 'neg' : 'pos'}">${fmtEUR(Math.abs(L.resultado), 0)}</b>`, 'rt-res')}
  </tbody></table>`;
  const huecoPlan = Math.max(0, IRPF.planMax - num(d.plan)), ahorroPlan = huecoPlan * yo.marginal;
  const consejos = [
    yo.marginal > 0 && huecoPlan > 0 ? `Cada <b>${fmtEUR(100, 0)}</b> que metas en un plan de pensiones antes del 31/12 te ahorra <b>${fmtEUR(100 * yo.marginal, 0)}</b> (tu tipo marginal es del ${fmtPct(yo.marginal, 1)}). Aún caben ${fmtEUR(huecoPlan, 0)} este año: hasta ${fmtEUR(ahorroPlan, 0)} menos de renta. Ojo: ese dinero queda bloqueado hasta la jubilación y al rescatarlo tributa.` : '',
    `Un donativo a una ONG o fundación desgrava el 80 % de los primeros ${fmtEUR(250, 0)} (dar ${fmtEUR(250, 0)} cuesta en realidad ${fmtEUR(50, 0)}).`,
    num(d.hijos3) ? `Si la madre trabaja y cotiza, tiene <b>${fmtEUR(1200, 0)} al año</b> de deducción por maternidad por cada hijo menor de 3 años, y hasta ${fmtEUR(1000, 0)} más si va a una guardería autorizada.` : '',
    'Revisa las deducciones autonómicas de Andalucía (nacimiento, guardería, alquiler, ayuda doméstica…): casi todas tienen límite de ingresos, por eso no las cuento solas. Si te corresponde alguna, ponla en «otras deducciones».',
    R.conPareja ? '' : 'Si apuntas el rendimiento neto de tu pareja como autónoma, comparo la declaración individual con la conjunta.'
  ].filter(Boolean);
  el.innerHTML = head + `
    <div class="iv-stats dl-tot rt-stats">
      <div><span>${resTxt(yo.resultado)}</span><b class="${yo.resultado > 0.5 ? 'neg' : 'pos'}">${fmtEUR(Math.abs(yo.resultado), 0)}</b><small>tu declaración individual</small></div>
      <div><span>Te toca pagar en el año</span><b>${fmtEUR(yo.liquida, 0)}</b><small>${fmtPct(yo.efectivo, 1)} de lo que ganas (tipo efectivo)</small></div>
      <div><span>Ya retenido</span><b>${fmtEUR(yo.pagado, 0)}</b><small>${d.modo === 'nomina' ? 'estimado con una nómina normal y las pagas extra' : 'según los datos del año'}</small></div>
      <div><span>Tipo marginal</span><b>${fmtPct(yo.marginal, 1)}</b><small>lo que se va de cada euro de más que ganes</small></div>
    </div>
    ${R.conPareja ? `<div class="card rt-conj"><div class="card-head"><div><h3>¿Individual o conjunta?</h3><span class="sub">Para toda la familia: lo tuyo más lo de tu pareja</span></div></div>
      <div class="rt-opc"><div class="${!mejorConj ? 'mejor' : ''}"><span>Por separado</span><b class="${R.individualTotal > 0.5 ? 'neg' : 'pos'}">${R.individualTotal > 0.5 ? 'pagáis' : 'os devuelven'} ${fmtEUR(Math.abs(R.individualTotal), 0)}</b><small>tú ${yo.resultado > 0.5 ? 'pagas' : 'recibes'} ${fmtEUR(Math.abs(yo.resultado), 0)} · tu pareja ${pareja.resultado > 0.5 ? 'paga' : 'recibe'} ${fmtEUR(Math.abs(pareja.resultado), 0)}</small></div>
        <div class="${mejorConj ? 'mejor' : ''}"><span>Conjunta</span><b class="${conjunta.resultado > 0.5 ? 'neg' : 'pos'}">${conjunta.resultado > 0.5 ? 'pagáis' : 'os devuelven'} ${fmtEUR(Math.abs(conjunta.resultado), 0)}</b><small>con la reducción de ${fmtEUR(IRPF.conjunta, 0)}</small></div></div>
      <p class="small rt-veredicto">${mejorConj ? `<b>Os conviene la conjunta</b>: ${fmtEUR(R.individualTotal - conjunta.resultado, 0)} mejor.` : `<b>Os conviene por separado</b>${conjunta.resultado - R.individualTotal > 1 ? `: ${fmtEUR(conjunta.resultado - R.individualTotal, 0)} mejor` : ''}. Lo habitual cuando los dos tenéis ingresos.`}</p></div>` : ''}
    <div class="grid-2">
      <div class="card"><div class="card-head"><div><h3>Cómo sale</h3><span class="sub">Tu declaración individual</span></div></div>${desglose(yo, 'yo')}</div>
      <div class="card"><div class="card-head"><div><h3>Qué puedes hacer aún</h3><span class="sub">Antes del 31 de diciembre de ${y}</span></div></div>
        <ul class="rt-consejos">${consejos.map(c => `<li>${c}</li>`).join('')}</ul>
        <p class="small muted rt-nota">Cálculo orientativo con la escala estatal y la andaluza de la renta ${IRPF.reglas}, los mínimos de Andalucía, la reducción por rendimientos del trabajo y la base del ahorro. No incluye situaciones especiales (discapacidad, ascendientes, alquileres cobrados, rentas en el extranjero…). El borrador de Hacienda manda.</p></div>
    </div>
    ${conjunta ? `<details class="card rt-det"><summary><b>Detalle de la conjunta y de la de tu pareja</b></summary><div class="grid-2"><div><div class="sub-title">Conjunta</div>${desglose(conjunta, 'conjunta')}</div><div><div class="sub-title">Tu pareja (individual)</div>${desglose(pareja, 'pareja')}</div></div></details>` : ''}`;
}
Views.renta = renderRenta;

const FIELDS_RENTA = y => [
  { name: 'modo', label: '¿Qué datos tienes?', type: 'select', full: true, options: [{ v: 'nomina', l: 'Una nómina normal (y la paga extra)' }, { v: 'anual', l: 'El año entero (certificado de retenciones)' }] },
  { name: 'bm', label: 'Nómina: bruto mensual (€)', type: 'number', step: '0.01', hint: 'Total devengado de una nómina normal' },
  { name: 'rm', label: 'Nómina: retención IRPF (€)', type: 'number', step: '0.01' },
  { name: 'cm', label: 'Nómina: cotizaciones (€)', type: 'number', step: '0.01', hint: 'Derechos pasivos + ISFAS (o Seguridad Social)' },
  { name: 'extra', label: 'Paga extra: bruto (€)', type: 'number', step: '0.01' }, { name: 'n_extras', label: 'Pagas extra al año', type: 'number', def: 2 },
  { name: 'bruto', label: 'Año: rendimientos íntegros del trabajo (€)', type: 'number', step: '0.01' },
  { name: 'retencion', label: 'Año: retenciones IRPF (€)', type: 'number', step: '0.01' },
  { name: 'cotiz', label: 'Año: cotizaciones (€)', type: 'number', step: '0.01' },
  { name: 'hijos', label: 'Hijos menores de 25 en casa', type: 'number', def: 0 }, { name: 'hijos3', label: 'De ellos, menores de 3 años', type: 'number', def: 0 },
  { name: 'plan', label: 'Aportado a planes de pensiones en el año (€)', type: 'number', step: '0.01' },
  { name: 'ahorro_bruto', label: 'Intereses y dividendos brutos (€)', type: 'number', step: '0.01', hint: interesesDelAnio(y) ? `En los movimientos de ${y} veo ${fmtEUR(interesesDelAnio(y))} cobrados` : '' },
  { name: 'ahorro_ret', label: 'Retenido de esos intereses (€)', type: 'number', step: '0.01', hint: 'Suele ser el 19 %; los bancos extranjeros a veces no retienen' },
  { name: 'ganancias', label: 'Ganancia (o pérdida) por vender fondos o acciones (€)', type: 'number', step: '0.01', hint: 'Los traspasos entre fondos no cuentan' },
  { name: 'vivienda', label: 'Pagado de hipoteca si compraste antes de 2013 (€)', type: 'number', step: '0.01', hint: 'Solo con derecho a la deducción antigua por vivienda habitual; si no, déjalo vacío' },
  { name: 'donativos', label: 'Donativos a ONG o fundaciones (€)', type: 'number', step: '0.01' },
  { name: 'otras', label: 'Otras deducciones que te correspondan (€)', type: 'number', step: '0.01' },
  { name: 'pareja_rn', label: 'Tu pareja: rendimiento neto como autónoma (€, opcional)', type: 'number', step: '0.01', hint: 'Ingresos − gastos de su actividad. Si lo pones, comparo individual y conjunta' },
  { name: 'pareja_pagos', label: 'Tu pareja: pagos fraccionados (modelo 130) (€)', type: 'number', step: '0.01' },
  { name: 'pareja_ret', label: 'Tu pareja: retenciones en sus facturas (€)', type: 'number', step: '0.01' },
  { name: 'pareja_mat', label: 'Tu pareja cotiza y tiene derecho a la deducción por maternidad', type: 'checkbox', full: true }
];
Object.assign(Actions, {
  'renta-anio': el => { S.rentaAnio = +el.dataset.y; render(); },
  'renta-datos': () => {
    const y = anioRenta(), d = rentaTodo()[y] || { modo: 'nomina', n_extras: 2, ahorro_bruto: interesesDelAnio(y) || null };
    openForm({ title: `Datos de la renta ${y}`, fields: FIELDS_RENTA(y), values: d,
      intro: '<p class="small muted">Se guardan solo para este cálculo. En una nómina militar: «total devengado», «IRPF» y la suma de «derechos pasivos» e «ISFAS».</p>',
      onSubmit: async v => { const all = { ...rentaTodo() }; all[y] = v; await anGuardar('renta', all); toast('Datos guardados ✓', 'ok'); render(); } });
  }
});
