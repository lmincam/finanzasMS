'use strict';
/* =====================================================================
   Futuro › CALCULADORAS
   ---------------------------------------------------------------------
   Todas las calculadoras y simuladores de la app en un solo sitio:
   un panel con tarjetas por temas y, al tocar una, su formulario con el
   resultado al momento. Las que pueden, arrancan con vuestros datos
   (ingresos, gastos, liquidez, préstamos…), y todas se pueden cambiar.
   · Reutiliza: simulador de interés compuesto (simulador.js), simuladores
     de Análisis (amortizar o invertir, coche, reducir ingresos, segundo
     hogar) y el simulador de amortización de cada préstamo (deudas.js).
   · Nuevas: hipoteca, cuánto me pueden prestar, alquilar o comprar, orden
     para pagar deudas, financiar una compra (TAE real), TIN ↔ TAE, meta de
     ahorro, independencia financiera, fondo de emergencia, 50/30/20,
     inflación y horas de trabajo.
   Los valores escritos se recuerdan en este dispositivo (pf_calc).
   Depende de: analisis.js, simulador.js, deudas.js, emergencia.js
   ===================================================================== */

const CALC_GRUPOS = [['prestamos', 'Préstamos y vivienda'], ['ahorro', 'Ahorro e inversión'], ['economia', 'Vuestra economía'], ['dia', 'Día a día']];
let _calcVal = null;
const calcVals = () => { if (!_calcVal) { try { _calcVal = JSON.parse(localStorage.getItem('pf_calc') || '{}') || {}; } catch (e) { _calcVal = {}; } } return _calcVal; };
const cv = (id, def) => { const v = calcVals()[id]; if (v === undefined || v === '') return def === null || def === undefined || !isFinite(def) ? 0 : Math.round(def * 100) / 100; const n = parseNum(String(v)); return n === null || isNaN(n) ? def : n; };
/** Campo numérico de una calculadora (recuerda lo escrito). */
const cf = (id, l, def, hint = '') => `<label class="sm-f"><span>${l}</span><input id="c-${id}" data-calc="${id}" type="text" inputmode="decimal" value="${esc(numInput(cv(id, def)))}">${hint ? `<small class="hint">${hint}</small>` : ''}</label>`;
const V = id => { const e = document.getElementById('c-' + id); if (!e) return 0; const n = parseNum(String(e.value)); return n === null || isNaN(n) ? 0 : n; };
const tarjetas = (...xs) => `<div class="sm-cards">${xs.filter(Boolean).map(([t, v, s = '', cls = '']) => `<div class="${cls}"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`).join('')}</div>`;
const conclusion = h => `<div class="sm-concl">${h}</div>`;
const pv = (cuota, r, n) => r > 0 ? cuota * (1 - Math.pow(1 + r, -n)) / r : cuota * n;
/** Tipo mensual que iguala el valor actual de n cuotas al capital (TIR por bisección). */
function tirMensual(capital, cuota, n) {
  if (!(capital > 0) || !(cuota > 0) || !(n > 0) || cuota * n <= capital) return 0;
  let lo = 0, hi = 1; for (let k = 0; k < 100; k++) { const mid = (lo + hi) / 2; if (pv(cuota, mid, n) > capital) lo = mid; else hi = mid; } return (lo + hi) / 2;
}
const taeDe = rMes => Math.pow(1 + rMes, 12) - 1;
const base = () => (typeof datosBase === 'function' ? datosBase() : { ing: 0, gas: 0, cuotas: 0, F: null });

/* ---------------- Préstamos y vivienda ---------------- */
function fHipoteca() { return cf('h-cap', 'Importe del préstamo (€)', 150000) + cf('h-tin', 'TIN (%)', 2.5) + cf('h-anios', 'Plazo (años)', 25); }
function cHipoteca() {
  const P = V('h-cap'), tin = V('h-tin'), n = Math.round(V('h-anios') * 12); if (!(P > 0) || !(n > 0)) return '';
  const r = tin / 100 / 12, c = cuotaF(P, tin, n), tot = c * n;
  let p = P; const anios = [];
  for (let a = 1; a <= Math.ceil(n / 12); a++) { let i = 0, k = 0; for (let m = 0; m < 12 && p > 0.005; m++) { const im = p * r; i += im; k += Math.min(p, c - im); p -= Math.min(p, c - im); } anios.push({ a, i, k, p: Math.max(0, p) }); }
  const ver = anios.filter(x => x.a <= 3 || x.a % 5 === 0 || x.a === anios.length);
  return tarjetas(['Cuota mensual', fmtEUR(c)], ['Intereses totales', fmtEUR(tot - P, 0), `pagarás ${fmtEUR(tot, 0)} en total`, 'sm-bad'], ['Primer año', `${fmtEUR(anios[0].i, 0)} de intereses`, `y ${fmtEUR(anios[0].k, 0)} de capital`], ['TAE sin comisiones', fmtPct(taeDe(r), 2)])
    + `<div class="tbl-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>Año</th><th class="right">Intereses</th><th class="right">Capital</th><th class="right">Queda</th></tr></thead><tbody>${ver.map(x => `<tr><td>${x.a}</td><td class="right num">${fmtEUR(x.i, 0)}</td><td class="right num">${fmtEUR(x.k, 0)}</td><td class="right num">${fmtEUR(x.p, 0)}</td></tr>`).join('')}</tbody></table></div>`;
}
function fCapacidad() { const B = base(); return cf('cp-ing', 'Ingresos netos del hogar (€/mes)', B.ing) + cf('cp-otras', 'Otras cuotas que seguiréis pagando (€/mes)', B.cuotas) + cf('cp-max', 'Máximo en cuotas (% de ingresos)', 35, 'Los bancos suelen poner el límite en 30–35 %') + cf('cp-tin', 'TIN (%)', 2.5) + cf('cp-anios', 'Plazo (años)', 30) + cf('cp-ahorro', 'Ahorros para la compra (€)', B.F ? B.F.disponible : 0) + cf('cp-gastos', 'Impuestos y gastos de compra (%)', 10, 'ITP en Andalucía 7 % + notaría, registro, gestoría'); }
function cCapacidad() {
  const cuotaMax = Math.max(0, V('cp-ing') * V('cp-max') / 100 - V('cp-otras')), prest = pv(cuotaMax, V('cp-tin') / 100 / 12, Math.round(V('cp-anios') * 12));
  const g = V('cp-gastos') / 100, porBanco = prest / 0.8, porAhorro = V('cp-ahorro') / (0.2 + g), precio = Math.min(porBanco, porAhorro);
  return tarjetas(['Cuota máxima', fmtEUR(cuotaMax, 0) + '/mes'], ['Préstamo máximo', fmtEUR(prest, 0), 'al 80 % del precio, lo habitual'], ['Vivienda de hasta', fmtEUR(precio, 0), `necesitas ${fmtEUR(precio * (0.2 + g), 0)} ahorrados`])
    + conclusion(porAhorro < porBanco ? `<b>Os limita el ahorro</b>: el banco os prestaría para una vivienda de ${fmtEUR(porBanco, 0)}, pero con ${fmtEUR(V('cp-ahorro'), 0)} solo cubrís la entrada (20 %) y los gastos de una de ${fmtEUR(porAhorro, 0)}.` : `<b>Os limitan los ingresos</b>: tenéis ahorro de sobra para la entrada; el tope lo pone la cuota máxima.`);
}
function fPrestamo() {
  const ds = S.deudas.filter(d => d.activa !== false); if (!ds.length) return '<div class="empty">No hay préstamos activos.</div>';
  const sel = ds.find(d => d.id === S.calcDeuda) || ds[0]; S.calcDeuda = sel.id;
  const I = deudaInfo(sel);
  const html = I.sched && I.sched.length ? renderSimulador(sel, I, simDefault(sel), true) : '<div class="empty">Este préstamo no tiene cuotas pendientes.</div>';
  return `<label class="sm-f" style="max-width:420px;margin-bottom:10px"><span>Préstamo</span><select id="c-deuda">${ds.map(d => `<option value="${d.id}" ${d.id === sel.id ? 'selected' : ''}>${esc(d.nombre)} · TIN ${fmtNum(num(d.interes), 2)} %</option>`).join('')}</select></label>${html}`;
}
function fAlquiler() { return cf('al-precio', 'Precio de la vivienda (€)', 200000) + cf('al-entrada', 'Entrada + gastos de compra (%)', 30) + cf('al-tin', 'TIN hipoteca (%)', 2.5) + cf('al-anios', 'Plazo hipoteca (años)', 25)
  + cf('al-gastosp', 'IBI, comunidad, seguro y mantenimiento (% del precio al año)', 1.2) + cf('al-reval', 'Revalorización de la vivienda (%/año)', 2) + cf('al-alq', 'Alquiler equivalente (€/mes)', 800) + cf('al-subida', 'Subida del alquiler (%/año)', 3)
  + cf('al-rent', 'Rentabilidad si invertís la diferencia (%/año)', 5) + cf('al-horiz', 'Horizonte (años)', 20); }
function cAlquiler() {
  const precio = V('al-precio'), ini = precio * V('al-entrada') / 100, prest = Math.max(0, precio * 0.8), n = Math.round(V('al-anios') * 12), H = Math.max(1, Math.round(V('al-horiz')));
  if (!(precio > 0)) return '';
  const r = V('al-tin') / 100 / 12, cuota = cuotaF(prest, V('al-tin'), n), rm = Math.pow(1 + V('al-rent') / 100, 1 / 12) - 1;
  let pend = prest, valor = precio, alq = V('al-alq'), cartera = ini, cruce = null; const filas = [];
  for (let a = 1; a <= H; a++) {
    for (let m = 0; m < 12; m++) {
      const cuotaM = pend > 0.005 ? Math.min(cuota, pend * (1 + r)) : 0; if (pend > 0.005) { pend = Math.max(0, pend - (cuotaM - pend * r)); }
      const costeCompra = cuotaM + precio * V('al-gastosp') / 100 / 12 * Math.pow(1 + V('al-reval') / 100, a - 1);
      cartera = cartera * (1 + rm) + (costeCompra - alq);   // el inquilino invierte lo que se ahorra (o lo saca si el alquiler cuesta más)
    }
    valor *= 1 + V('al-reval') / 100; alq *= 1 + V('al-subida') / 100;
    const comprar = valor - pend; if (cruce === null && comprar >= cartera) cruce = a; filas.push({ a, comprar, alquilar: cartera });
  }
  const f = filas[filas.length - 1], gana = f.comprar >= f.alquilar;
  return tarjetas(['Comprando', fmtEUR(f.comprar, 0), `vivienda menos lo que se debe, a ${H} años`, gana ? 'sm-win' : ''], ['Alquilando e invirtiendo', fmtEUR(f.alquilar, 0), `cartera a ${H} años`, gana ? '' : 'sm-win'], ['Cuota hipoteca', fmtEUR(cuota, 0) + '/mes', `${fmtEUR(ini, 0)} de entrada y gastos`])
    + conclusion(`${gana ? '<b>Comprar sale mejor</b>' : '<b>Alquilar e invertir sale mejor</b>'} a ${H} años, por ${fmtEUR(Math.abs(f.comprar - f.alquilar), 0)}.${cruce ? ` Comprar empieza a compensar a partir del año ${cruce}.` : ' En este horizonte comprar no llega a compensar.'} Supone que el inquilino invierte la entrada y, cada mes, lo que se ahorra frente al propietario.`);
}
function fBola() { return cf('bo-extra', 'Dinero extra al mes para deudas (€)', 100, 'Además de las cuotas'); }
function cBola() {
  const ds = S.deudas.filter(d => d.activa !== false).map(d => { const I = deudaInfo(d); return { n: d.nombre, p: num(I.pendienteHoy), tin: num(d.interes), c: num(I.cuota) }; }).filter(x => x.p > 0 && x.c > 0);
  if (!ds.length) return '<div class="empty">No hay préstamos activos con cuota.</div>';
  const sim = (orden, extra) => {
    const L = ds.map(x => ({ ...x })); let mes = 0, int = 0; const fin = {};
    while (L.some(x => x.p > 0.005) && mes < 1200) {
      mes++; let libre = extra;
      for (const x of L) { if (x.p <= 0.005) { libre += x.c; continue; } const i = x.p * x.tin / 100 / 12; int += i; const pago = Math.min(x.c, x.p + i); x.p = x.p + i - pago; libre += x.c - pago; if (x.p <= 0.005 && !fin[x.n]) fin[x.n] = mes; }
      const vivos = L.filter(x => x.p > 0.005).sort(orden);
      for (const x of vivos) { if (libre <= 0) break; const a = Math.min(libre, x.p); x.p -= a; libre -= a; if (x.p <= 0.005 && !fin[x.n]) fin[x.n] = mes; }
    }
    return { mes, int, fin };
  };
  const aval = sim((a, b) => b.tin - a.tin, V('bo-extra')), bola = sim((a, b) => a.p - b.p, V('bo-extra')), nada = sim(() => 0, 0);
  const fecha = m => ymLabel(addMonths(ymOf(todayISO()), m));
  const orden = (o) => [...ds].sort(o).map(x => esc(x.n)).join(' → ');
  return tarjetas(['Avalancha (primero el TIN más alto)', fmtEUR(aval.int, 0) + ' de intereses', `libres de deudas en ${fecha(aval.mes)} · ${orden((a, b) => b.tin - a.tin)}`, aval.int <= bola.int ? 'sm-win' : ''],
      ['Bola de nieve (primero la más pequeña)', fmtEUR(bola.int, 0) + ' de intereses', `libres en ${fecha(bola.mes)} · ${orden((a, b) => a.p - b.p)}`, bola.int < aval.int ? 'sm-win' : ''],
      ['Sin dinero extra', fmtEUR(nada.int, 0) + ' de intereses', `libres en ${fecha(nada.mes)}`])
    + conclusion(`Con ${fmtEUR(V('bo-extra'), 0)}/mes extra os ahorráis <b>${fmtEUR(nada.int - aval.int, 0)}</b> de intereses y acabáis ${nada.mes - aval.mes} meses antes. La avalancha siempre ahorra más; la bola de nieve da antes la alegría de cerrar un préstamo. Cuando uno se acaba, su cuota pasa al siguiente.`);
}
function fFinanciar() { return cf('fi-precio', 'Precio al contado (€)', 1200) + cf('fi-entrada', 'Entrada (€)', 0) + cf('fi-n', 'Número de cuotas', 12) + cf('fi-cuota', 'Cuota que te ofrecen (€)', 105) + cf('fi-com', 'Comisión de apertura (€)', 0); }
function cFinanciar() {
  const cap = V('fi-precio') - V('fi-entrada') - V('fi-com'), n = Math.round(V('fi-n')), c = V('fi-cuota'); if (!(cap > 0) || !(n > 0) || !(c > 0)) return '';
  const r = tirMensual(cap, c, n), tae = taeDe(r), extra = c * n + V('fi-entrada') - V('fi-precio');
  return tarjetas(['TAE real', fmtPct(tae, 2), tae > 0.15 ? 'muy cara' : tae > 0.07 ? 'cara' : tae > 0.001 ? 'razonable' : 'sin intereses', tae > 0.1 ? 'sm-bad' : ''], ['Pagas de más', fmtEUR(Math.max(0, extra), 2), `${fmtEUR(c * n + V('fi-entrada'), 2)} en total`])
    + conclusion(tae <= 0.001 ? '<b>Financiación sin intereses</b>: si no hay más comisiones ni seguros obligatorios, pagar a plazos no te cuesta más.' : `Pagar a plazos te cuesta un <b>${fmtPct(tae, 1)} al año</b>. ${tae > 0.07 ? 'Si tienes liquidez fuera del colchón, mejor al contado.' : 'Es poco: puede compensar si así no tocas tu colchón.'}`);
}
function fTae() { return cf('ta-tin', 'TIN (%)', 3) + cf('ta-n', 'Liquidaciones al año', 12, '12 mensual · 4 trimestral · 1 anual') + cf('ta-tae', '…o TAE (%) para pasarla a TIN', 0); }
function cTae() {
  const n = Math.max(1, Math.round(V('ta-n'))), tae = Math.pow(1 + V('ta-tin') / 100 / n, n) - 1, tin = V('ta-tae') ? n * (Math.pow(1 + V('ta-tae') / 100, 1 / n) - 1) : null;
  return tarjetas(['TAE equivalente', fmtPct(tae, 3), `de un TIN del ${fmtNum(V('ta-tin'), 2)} % con ${n} liquidaciones`], tin !== null ? ['TIN equivalente', fmtPct(tin, 3), `de una TAE del ${fmtNum(V('ta-tae'), 2)} %`] : null)
    + conclusion('La <b>TAE</b> incluye el efecto de cobrar los intereses varias veces al año (y, en préstamos, las comisiones). Para comparar ofertas, mira siempre la TAE.');
}

/* ---------------- Ahorro e inversión ---------------- */
function fMeta() { return cf('me-obj', 'Objetivo (€)', 20000) + cf('me-tengo', 'Ya tenéis (€)', 0) + cf('me-anios', 'En cuántos años', 5) + cf('me-rent', 'Rentabilidad (%/año)', 2, '0 en cuenta sin remunerar, 2–3 en cuenta remunerada') + cf('me-aport', '…o con este ahorro al mes (€)', 0, 'Opcional: te dice cuándo llegaríais'); }
function cMeta() {
  const obj = V('me-obj'), tengo = V('me-tengo'), n = Math.max(1, Math.round(V('me-anios') * 12)), r = Math.pow(1 + V('me-rent') / 100, 1 / 12) - 1;
  const fv = tengo * Math.pow(1 + r, n), falta = Math.max(0, obj - fv), mes = r > 0 ? falta * r / (Math.pow(1 + r, n) - 1) : falta / n;
  let cuando = null; if (V('me-aport') > 0) { let s = tengo, k = 0; while (s < obj && k < 1200) { s = s * (1 + r) + V('me-aport'); k++; } cuando = k < 1200 ? k : null; }
  return tarjetas(['Ahorro necesario', fmtEUR(mes, 0) + '/mes', `durante ${fmtNum(n / 12, 1)} años`], ['Lo pondréis vosotros', fmtEUR(mes * n + tengo, 0), `y ${fmtEUR(Math.max(0, obj - mes * n - tengo), 0)} lo pone la rentabilidad`], V('me-aport') > 0 ? ['Con ' + fmtEUR(V('me-aport'), 0) + '/mes', cuando === null ? 'no se llega' : `${fmtNum(cuando / 12, 1)} años`, cuando === null ? '' : `en ${ymLabel(addMonths(ymOf(todayISO()), cuando))}`] : null)
    + conclusion('Para metas de menos de 3–5 años, mejor una cuenta remunerada o un monetario que la bolsa: no da tiempo a recuperarse de una caída.');
}
function fFire() {
  const C = typeof costeDeVida === 'function' ? costeDeVida() : null;
  return cf('fi2-gasto', 'Gasto anual que queréis cubrir (€)', C ? C.total * 12 : 30000) + cf('fi2-tasa', 'Retirada segura (%/año)', 4, 'La regla del 4 %: 25 veces el gasto anual') + cf('fi2-cap', 'Capital invertible hoy (€)', C ? C.capital : 0)
    + cf('fi2-ahorro', 'Ahorro e inversión al mes (€)', C ? C.ahorroMes : 500) + cf('fi2-rent', 'Rentabilidad real (%/año, ya sin inflación)', 4) + cf('fi2-edad', 'Vuestra edad hoy (opcional)', 0);
}
function cFire() {
  const obj = V('fi2-gasto') / Math.max(0.1, V('fi2-tasa') / 100), r = Math.pow(1 + V('fi2-rent') / 100, 1 / 12) - 1;
  let c = V('fi2-cap'), k = 0; while (c < obj && k < 12 * 80) { c = c * (1 + r) + V('fi2-ahorro'); k++; }
  const anios = k < 12 * 80 ? k / 12 : null, edad = V('fi2-edad');
  const mas = a => { let c2 = V('fi2-cap'), k2 = 0; while (c2 < obj && k2 < 12 * 80) { c2 = c2 * (1 + r) + V('fi2-ahorro') + a; k2++; } return k2 < 12 * 80 ? k2 / 12 : null; }, a200 = mas(200);
  return tarjetas(['Número de independencia', fmtEUR(obj, 0), `${fmtNum(100 / Math.max(0.1, V('fi2-tasa')), 0)} veces el gasto anual`], ['Tenéis', fmtPct(V('fi2-cap') / obj, 1), fmtEUR(V('fi2-cap'), 0)], ['Lo alcanzaríais en', anios === null ? 'más de 80 años' : `${fmtNum(anios, 1)} años`, anios !== null && edad ? `con ${Math.round(edad + anios)} años` : '', anios !== null ? 'sm-win' : 'sm-bad'])
    + (a200 !== null && anios !== null ? conclusion(`Con <b>200 €/mes más</b> lo alcanzaríais en ${fmtNum(a200, 1)} años (${fmtNum(anios - a200, 1)} años antes). La rentabilidad «real» descuenta la inflación, así que todo está en euros de hoy.`) : '');
}

/* ---------------- Vuestra economía ---------------- */
function fColchon() { const F = base().F; return cf('co-gasto', 'Gasto esencial (€/mes)', F ? F.esencialMes : 1500, 'Vivienda, súper, suministros, transporte, hijos, salud y cuotas') + cf('co-meses', 'Meses de colchón', F ? F.objetivo : 6, '3 con dos sueldos estables · 6 lo habitual · 9–12 autónomos') + cf('co-tengo', 'Lo que tenéis apartado (€)', F ? F.disponible : 0) + cf('co-ahorro', 'Lo que podéis apartar al mes (€)', 300); }
function cColchon() {
  const obj = V('co-gasto') * V('co-meses'), falta = Math.max(0, obj - V('co-tengo')), meses = V('co-ahorro') > 0 ? Math.ceil(falta / V('co-ahorro')) : null;
  return tarjetas(['Colchón objetivo', fmtEUR(obj, 0)], ['Cubre ahora', `${fmtNum(V('co-gasto') ? V('co-tengo') / V('co-gasto') : 0, 1)} meses`, fmtPct(obj ? V('co-tengo') / obj : 0, 0) + ' del objetivo', falta ? '' : 'sm-win'], ['Falta', fmtEUR(falta, 0), falta && meses ? `${meses} meses al ritmo de ${fmtEUR(V('co-ahorro'), 0)}/mes` : falta ? '' : 'completo ✓', falta ? 'sm-bad' : ''])
    + conclusion(falta ? 'Hasta completarlo, prioridad al colchón antes que invertir más. Guardadlo en una cuenta remunerada, separada de la del día a día.' : '<b>Colchón completo.</b> Lo que sobre cada mes puede ir a inversión o a amortizar.');
}
function f503020() { return cf('rg-ing', 'Ingresos netos (€/mes)', base().ing); }
function c503020() {
  const ing = V('rg-ing'), B = base(), F = B.F; if (!(ing > 0)) return '';
  const nec = F && F.esencialMes ? F.esencialMes : null, gas = B.gas, ahorro = B.ing ? B.ing - B.gas : null;
  const real = nec !== null && B.ing ? [nec / B.ing, Math.max(0, gas - nec) / B.ing, Math.max(0, ahorro) / B.ing] : null;
  const fila = (l, ideal, r, color, txt) => `<div class="rp-row"><div class="rp-n"><i style="background:${color}"></i>${l}</div><div class="rp-bar"><span style="width:${Math.min(100, (r ?? 0) * 100 / 0.6)}%;background:${color}"></span><em style="left:${ideal * 100 / 0.6}%"></em></div>
    <div class="rp-v"><b>${fmtEUR(ing * ideal, 0)}</b><span>${txt}</span></div><div class="rp-d">${r === null ? '' : fmtPct(r, 0)}</div></div>`;
  return `<div class="rp-list">${fila('Necesidades', 0.5, real && real[0], '#2563eb', '50 %: vivienda, súper, recibos')}${fila('Caprichos', 0.3, real && real[1], '#f59e0b', '30 %: ocio, restaurantes, viajes')}${fila('Ahorro e inversión', 0.2, real && real[2], '#16a34a', '20 %: colchón, inversión, amortizar')}</div>`
    + `<div class="small muted" style="margin-top:6px">${real ? 'La barra es lo que hacéis de verdad (media de los últimos 3 meses cerrados); la raya, el 50/30/20.' : 'Con más historial verás también vuestro reparto real.'}</div>`
    + (real ? conclusion(real[2] >= 0.2 ? '<b>Ahorráis el 20 % o más</b>: cumplís la regla en lo importante.' : `Para llegar al 20 % de ahorro os faltan unos <b>${fmtEUR((0.2 - real[2]) * B.ing, 0)}/mes</b>; lo más fácil suele estar en los caprichos.`) : '');
}
function fInflacion() { return cf('in-imp', 'Importe (€)', 1000) + cf('in-anios', 'Años', 10) + cf('in-inf', 'Inflación (%/año)', 2.5); }
function cInflacion() {
  const f = Math.pow(1 + V('in-inf') / 100, V('in-anios')), imp = V('in-imp');
  return tarjetas([`Lo que hoy vale ${fmtEUR(imp, 0)}`, fmtEUR(imp * f, 0), `costará dentro de ${fmtNum(V('in-anios'), 0)} años`], [`${fmtEUR(imp, 0)} guardados`, fmtEUR(imp / f, 0), 'de poder de compra de hoy', 'sm-bad'], ['Pérdida de valor', fmtPct(1 - 1 / f, 1)])
    + conclusion(`Para no perder poder adquisitivo, ese dinero tiene que rendir al menos un <b>${fmtNum(V('in-inf'), 1)} % al año</b> después de impuestos.`);
}

/* ---------------- Día a día ---------------- */
function fHoras() { return cf('ho-precio', 'Precio (€)', 300) + cf('ho-sueldo', 'Tu sueldo neto (€/mes)', base().ing) + cf('ho-horas', 'Horas trabajadas al mes', 150) + cf('ho-cada', '¿Se repite? Veces al año (0 = una vez)', 0, 'p. ej. 12 si es una suscripción mensual'); }
function cHoras() {
  const ph = V('ho-sueldo') / Math.max(1, V('ho-horas')), h = ph ? V('ho-precio') / ph : 0, anual = V('ho-cada') > 0 ? V('ho-precio') * V('ho-cada') : 0;
  const inv10 = anual ? anual * ((Math.pow(1.05, 10) - 1) / 0.05) : V('ho-precio') * Math.pow(1.05, 10);
  return tarjetas(['Te cuesta', `${fmtNum(h, 1)} horas`, `≈ ${fmtNum(h / 8, 1)} días de trabajo · ganas ${fmtEUR(ph)}/hora`], anual ? ['Al año', fmtEUR(anual, 0), `${fmtNum(anual / ph, 0)} horas de trabajo`, 'sm-bad'] : null, ['Invertido 10 años al 5 %', fmtEUR(inv10, 0), anual ? 'si inviertes lo de cada año' : 'si no lo gastas'])
    + conclusion('Antes de un capricho grande, la regla de las 48 horas: espera dos días y, si aún lo quieres, adelante.');
}

/* ---------------- Registro y vista ---------------- */
const CALCS = [
  { k: 'hipoteca', g: 'prestamos', i: 'home', t: 'Hipoteca o préstamo', d: 'Cuota, intereses totales y año a año', f: fHipoteca, c: cHipoteca },
  { k: 'capacidad', g: 'prestamos', i: 'key', t: '¿Cuánto me pueden prestar?', d: 'Vivienda máxima según ingresos y ahorro', f: fCapacidad, c: cCapacidad },
  { k: 'prestamo', g: 'prestamos', i: 'bank', t: 'Amortizar uno de mis préstamos', d: 'Reducir plazo o cuota con vuestro préstamo: ahorro, gráfico y año a año', f: fPrestamo, solo: true },
  { k: 'amort', g: 'prestamos', i: 'scale', t: 'Amortizar o invertir', d: 'Qué rinde más con un dinero extra', sim: 'amort' },
  { k: 'bola', g: 'prestamos', i: 'snow', t: 'Orden para pagar deudas', d: 'Avalancha frente a bola de nieve', f: fBola, c: cBola },
  { k: 'alquiler', g: 'prestamos', i: 'building', t: '¿Alquilar o comprar?', d: 'Patrimonio de cada opción a largo plazo', f: fAlquiler, c: cAlquiler },
  { k: 'casa2', g: 'prestamos', i: 'sun', t: 'Segundo hogar', d: 'Hipoteca, endeudamiento y si os lo podéis permitir', sim: 'casa2' },
  { k: 'interes', g: 'ahorro', i: 'chart', t: 'Interés compuesto', d: 'Cuánto crece una inversión con aportaciones', propio: true },
  { k: 'meta', g: 'ahorro', i: 'target', t: 'Meta de ahorro', d: 'Cuánto apartar al mes para llegar a tiempo', f: fMeta, c: cMeta },
  { k: 'fire', g: 'ahorro', i: 'flame', t: 'Independencia financiera', d: 'Cuánto necesitáis para vivir de rentas y cuándo', f: fFire, c: cFire },
  { k: 'colchon', g: 'economia', i: 'buoy', t: 'Fondo de emergencia', d: 'Cuánto colchón necesitáis y cuándo lo tendréis', f: fColchon, c: cColchon },
  { k: 'regla', g: 'economia', i: 'pie', t: 'Regla 50/30/20', d: 'Necesidades, caprichos y ahorro', f: f503020, c: c503020 },
  { k: 'jornada', g: 'economia', i: 'pause', t: 'Reducir ingresos', d: 'Excedencia, reducción de jornada…', sim: 'jornada' },
  { k: 'inflacion', g: 'economia', i: 'percent', t: 'Inflación', d: 'Lo que pierde vuestro dinero con los años', f: fInflacion, c: cInflacion },
  { k: 'coche', g: 'dia', i: 'car', t: 'Cambiar de coche', d: 'Cuota, coste total y efecto en vuestro mes', sim: 'coche' },
  { k: 'financiar', g: 'dia', i: 'card', t: '¿Pagar a plazos?', d: 'La TAE real de una financiación', f: fFinanciar, c: cFinanciar },
  { k: 'horas', g: 'dia', i: 'clock', t: 'Horas de trabajo', d: 'Lo que cuesta algo en horas de tu vida', f: fHoras, c: cHoras },
  { k: 'tae', g: 'dia', i: 'repeat', t: 'TIN ↔ TAE', d: 'Pasar de uno a otro para comparar ofertas', f: fTae, c: cTae }
];
const calcDe = k => CALCS.find(x => x.k === k);

function renderCalculadoras() {
  const el = $('#tab-simuladores'), C = calcDe(S.calc);
  if (!C) {
    el.innerHTML = `<div class="section-head"><div><h2>Calculadoras</h2><div class="small muted">Decidid con números antes de dar el paso · las que pueden, arrancan con vuestros datos</div></div></div>
      ${CALC_GRUPOS.map(([g, l]) => `<div class="sub-title">${l}</div><div class="calc-grid">${CALCS.filter(x => x.g === g).map(x => `<button class="calc-card" data-action="calc-abrir" data-k="${x.k}"><span class="calc-i">${icono(x.i)}</span><span class="calc-t"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></span></button>`).join('')}</div>`).join('')}`;
    return;
  }
  const volver = '<button class="btn sm ghost" data-action="calc-volver">‹ Calculadoras</button>';
  if (C.propio) {   // interés compuesto: su pantalla de siempre, con «volver» a Calculadoras
    renderSimInteres(el);
    const b = el.querySelector('[data-action="sic-close"]'); if (b) b.outerHTML = volver;
    return;
  }
  let cuerpo;
  if (C.sim) { S.simSel = C.sim; cuerpo = `<div class="card sm-card">${{ amort: simAmortizar, coche: simCoche, jornada: simJornada, casa2: simCasa2 }[C.sim]()}</div>`; }
  else if (C.solo) cuerpo = C.f();
  else cuerpo = `<div class="card"><div class="calc-form">${C.f()}</div><div id="calc-res" class="sm-res"></div></div>`;
  el.innerHTML = `<div class="section-head"><div>${volver}<h2 style="margin-top:8px">${icono(C.i, 'i-t')} ${esc(C.t)}</h2><div class="small muted">${esc(C.d)}</div></div>${C.f && !C.solo ? '<button class="btn sm ghost" data-action="calc-reset" title="Volver a los valores iniciales (vuestros datos)">↺ Valores iniciales</button>' : ''}</div>${cuerpo}
    <div class="small muted" style="margin-top:6px">Son estimaciones para decidir, no ofertas reales.</div>`;
  if (C.sim) recalcSim(); else if (!C.solo) recalcCalc();
  if (C.k === 'prestamo' && typeof chartSimulador === 'function') chartSimulador();
}
function recalcCalc() {
  const C = calcDe(S.calc), box = document.getElementById('calc-res'); if (!C || !C.c || !box) return;
  try { box.innerHTML = C.c(); } catch (e) { console.error(e); box.innerHTML = ''; }
}
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset || !t.dataset.calc) return;
  calcVals()[t.dataset.calc] = t.value; try { localStorage.setItem('pf_calc', JSON.stringify(calcVals())); } catch (er) { /* sin almacenamiento */ }
  recalcCalc();
});
document.addEventListener('change', e => { if (e.target.id === 'c-deuda') { S.calcDeuda = e.target.value; render(); } });

Views.simuladores = renderCalculadoras;
Object.assign(Actions, {
  'calc-abrir': el => { S.calc = el.dataset.k; render(); window.scrollTo({ top: 0 }); },
  'calc-volver': () => { S.calc = null; render(); window.scrollTo({ top: 0 }); },
  'calc-reset': () => { _calcVal = {}; try { localStorage.removeItem('pf_calc'); } catch (e) { /* noop */ } render(); }
});
