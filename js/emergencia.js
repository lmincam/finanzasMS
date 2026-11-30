/* =====================================================================
   Fondo de emergencia: cuántos meses de gastos esenciales cubre vuestra liquidez
   - Gastos esenciales = media de los últimos meses cerrados (hasta 6) de las
     categorías esenciales (vivienda, suministros, alimentación, transporte,
     hijos, salud, deudas…), sin restaurantes ni comida a domicilio.
   - Liquidez disponible = cuentas corrientes, ahorro y efectivo, sin la cuenta
     de anualidades (ese dinero ya tiene destino) ni inversiones.
   - Objetivo y categorías esenciales configurables (ajustes 'fondo_emergencia').
   ===================================================================== */

const ESENCIALES_DEF = ['vivienda', 'suministros', 'facturas', 'servicios', 'alimentacion', 'comida', 'transporte', 'coche', 'hijos', 'bebe', 'ninos', 'salud', 'deudas', 'prestamos', 'seguros', 'impuestos y finanzas', 'impuestos', 'educacion y formacion', 'mascotas'];
const NO_ESENCIALES_SUB = ['restaurantes y bares', 'comida a domicilio', 'restaurantes', 'autocaravana', 'actividades y extraescolares', 'gimnasio y deporte', 'juguetes y material', 'multas'];
const normE = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

const cfgFondo = () => { const r = (S.ajustesRows || []).find(x => x.clave === 'fondo_emergencia'); return { meses: 6, ...(r && r.valor ? r.valor : {}) }; };
async function guardarCfgFondo(v) {
  const valor = { ...cfgFondo(), ...v };
  await DB.upsert('ajustes', { clave: 'fondo_emergencia', valor, updated_at: new Date().toISOString() }, 'clave');
  S.ajustesRows = (S.ajustesRows || []).filter(x => x.clave !== 'fondo_emergencia').concat([{ clave: 'fondo_emergencia', valor }]);
}
/** Ids de las categorías raíz de gasto que cuentan como esenciales. */
function raicesEsenciales() {
  const cfg = cfgFondo(), roots = S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id);
  return new Set(Array.isArray(cfg.esenciales) ? cfg.esenciales.filter(id => roots.some(r => r.id === id)) : roots.filter(r => ESENCIALES_DEF.includes(normE(r.nombre))).map(r => r.id));
}
/** Cuenta del fondo de emergencia: la elegida en ajustes o la que se llame FEMER / «fondo de emergencia». */
function cuentaFondo() {
  const cfg = cfgFondo(), act = S.cuentas.filter(c => c.activa !== false);
  if (cfg.cuenta_id === '_liquidez') return null;
  return act.find(c => c.id === cfg.cuenta_id) || act.find(c => /femer|fondo\s*(de\s*)?emergencia/i.test(normE(c.nombre))) || null;
}
function fondoEmergencia() {
  const ess = raicesEsenciales(), cfg = cfgFondo(), mA = mesActual();
  // Últimos meses cerrados con ingresos (el primero, registrado a medias, no cuenta)
  const meses = []; for (let k = 1; k <= 12 && meses.length < 6; k++) { const ym = addMonths(mA, -k); if (periodStats([ym]).ingresos > 0) meses.push(ym); }
  const set = new Set(meses);
  let total = 0;
  for (const m of S.movimientos) {
    if (m.tipo !== 'gasto' || !set.has(mesDe(m)) || !m.categoria_id) continue;
    const c = catById(m.categoria_id), r = c ? rootOf(c) : null; if (!r || !ess.has(r.id)) continue;
    if (c.parent_id && NO_ESENCIALES_SUB.includes(normE(c.nombre))) continue;
    total -= num(m.importe);
  }
  const P = Calc.patrimonio(), cta = cuentaFondo();
  // El fondo es lo que hay en su cuenta (FEMER); si no hay cuenta dedicada, la liquidez sin anualidades
  const disponible = cta ? round2(Calc.valor(cta)) : round2(P.liquidez - P.anualidades);
  const esencialMes = meses.length ? round2(total / meses.length) : 0;
  const cubiertos = esencialMes > 0 ? disponible / esencialMes : null, objetivo = num(cfg.meses) || 6;
  return { meses, esencialMes, disponible, cuenta: cta, anualidades: P.anualidades, cubiertos, objetivo, falta: Math.max(0, round2(objetivo * esencialMes - disponible)), ess };
}

function renderFondoEmergencia() {
  const F = fondoEmergencia();
  if (!(F.esencialMes > 0)) return '';
  const pct = Math.min(1, F.cubiertos / F.objetivo), est = F.cubiertos >= F.objetivo ? 'ok' : F.cubiertos >= 3 ? 'medio' : 'bajo';
  const msg = est === 'ok' ? `Objetivo cumplido: ${fmtEUR(Math.max(0, F.disponible - F.objetivo * F.esencialMes), 0)} por encima de ${F.objetivo} meses` : `Faltan ${fmtEUR(F.falta, 0)} para llegar a ${F.objetivo} meses`;
  return `<div class="card fe-card fe-${est} clickable" data-action="fe-info" role="button" tabindex="0" title="Cómo se calcula y ajustes">
    <div class="fe-top"><div><div class="l">🛟 Fondo de emergencia</div><div class="fe-v"><b>${fmtNum(F.cubiertos, 1)}</b> <span>meses cubiertos</span></div></div>
      <div class="fe-obj"><span>Objetivo</span><b>${F.objetivo} meses</b></div></div>
    <div class="fe-bar"><span style="width:${Math.round(pct * 100)}%"></span>${[3, 6, 9, 12].filter(x => x < F.objetivo).map(x => `<i style="left:${x / F.objetivo * 100}%"></i>`).join('')}</div>
    <div class="fe-s">${fmtEUR(F.disponible, 0)} en ${F.cuenta ? esc(F.cuenta.nombre) : 'liquidez'} ÷ ${fmtEUR(F.esencialMes, 0)}/mes de gastos esenciales · ${msg}</div></div>`;
}

Object.assign(Actions, {
  'fe-info': () => {
    const F = fondoEmergencia(), roots = S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id).sort(byOrden);
    const m = modal(`<h3>🛟 Fondo de emergencia</h3>
      <p class="small" style="line-height:1.55">Cuántos meses podríais vivir solo con vuestra liquidez si mañana dejaran de entrar ingresos, pagando únicamente lo esencial.</p>
      <div class="fe-calc">
        ${F.cuenta ? `<div class="t"><span>Saldo de ${esc(F.cuenta.nombre)}</span><b>${fmtEUR(F.disponible)}</b></div>` : `<div><span>Liquidez (cuentas, ahorro y efectivo)</span><b>${fmtEUR(F.disponible + F.anualidades)}</b></div>
        ${F.anualidades ? `<div><span>− Cuenta de anualidades (ya tiene destino)</span><b>${fmtEUR(F.anualidades)}</b></div>` : ''}
        <div class="t"><span>= Disponible para emergencias</span><b>${fmtEUR(F.disponible)}</b></div>`}
        <div><span>Gastos esenciales al mes (media de ${F.meses.length} mes${F.meses.length === 1 ? '' : 'es'} cerrado${F.meses.length === 1 ? '' : 's'})</span><b>${fmtEUR(F.esencialMes)}</b></div>
        <div class="t"><span>= Meses cubiertos</span><b>${fmtNum(F.cubiertos, 1)}</b></div></div>
      <p class="small muted">Lo habitual es tener de 3 a 6 meses; con hijos pequeños o un solo sueldo principal, mejor 6. Las inversiones no cuentan: pueden estar en pérdidas justo cuando las necesitéis.</p>
      <form id="fe-form"><label>Cuenta del fondo<select name="cuenta">${S.cuentas.filter(c => c.activa !== false && c.tipo !== 'inversion').map(c => `<option value="${c.id}" ${F.cuenta && F.cuenta.id === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}<option value="_liquidez" ${!F.cuenta ? 'selected' : ''}>Toda la liquidez (sin anualidades)</option></select></label>
      <label>Objetivo<select name="meses">${[3, 4, 6, 9, 12].map(n => `<option value="${n}" ${n === F.objetivo ? 'selected' : ''}>${n} meses</option>`).join('')}</select></label>
      <div class="small" style="margin:10px 0 4px"><b>Categorías esenciales</b> <span class="muted">(sin restaurantes, comida a domicilio ni autocaravana)</span></div>
      <div class="fe-cats">${roots.map(r => `<label class="chk"><input type="checkbox" name="ess" value="${r.id}" ${F.ess.has(r.id) ? 'checked' : ''}> ${esc(r.nombre)}</label>`).join('')}</div>
      <div class="actions"><button type="button" class="btn ghost" data-close>Cerrar</button><button type="submit" class="btn primary">Guardar</button></div></form>`);
    const f = m.el.querySelector('#fe-form');
    m.el.querySelector('[data-close]').onclick = () => m.close();
    f.onsubmit = async e => { e.preventDefault();
      await guardarCfgFondo({ cuenta_id: f.cuenta.value, meses: +f.meses.value, esenciales: [...f.querySelectorAll('[name=ess]:checked')].map(x => x.value) });
      m.close(); toast('Fondo de emergencia actualizado ✓', 'ok'); render(); };
  },
});
