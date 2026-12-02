/* =====================================================================
   Planificar › Análisis: todo el análisis «profundo» en un solo sitio,
   para que Inicio no se sature. Secciones (pastillas arriba):
     · Salud financiera: puntuación 0-100, reparto ideal vs. real y coste de vida mínimo
     · Comercios: dónde se va el dinero, frecuencia, ticket medio y tendencia
     · Hijos: coste real y su patrimonio / objetivo
     · Simuladores: amortizar vs. invertir, cambiar de coche, reducir ingresos, segundo hogar
   En Inicio solo aparece una línea con la puntuación (enlaza aquí).
   ===================================================================== */

const AN_SECC = [['salud', 'Salud financiera'], ['estadisticas', 'Estadísticas'], ['comparar', 'Comparar'], ['inflacion', 'Mi inflación'], ['comercios', 'Comercios'], ['hogares', 'Hogares'], ['hijos', 'Hijos']];
const AN_ICO = { salud: 'heart', estadisticas: 'bars', comparar: 'scale', inflacion: 'percent', comercios: 'cart', hogares: 'home', hijos: 'baby' };
const AN_SUB = { salud: 'La nota de vuestra economía y qué la mejora', estadisticas: 'Lo que entra y sale, día a día, semana a semana o mes a mes', comparar: 'Un periodo frente a otro, categoría a categoría',
  inflacion: 'Cuánto os sube la vida a vosotros, no a la media', comercios: 'Dónde se va el dinero, tienda a tienda', hogares: 'Vuestro gasto frente al de familias como la vuestra', hijos: 'Lo que cuestan y lo que les vais ahorrando' };
Object.assign(ICONOS, {
  heart: '<path d="M12 20s-7-4.4-9.2-8.6C1.3 8.4 3 5 6.3 5c2 0 3.2 1.1 3.9 2.2.3.5 1.2.5 1.5 0C12.5 6.1 13.7 5 15.7 5 19 5 20.7 8.4 19.2 11.4 17 15.6 12 20 12 20z"/>',
  cart: '<path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
  baby: '<circle cx="12" cy="10" r="6.5"/><path d="M9.5 10h.01M14.5 10h.01M10 13.2c1.2.8 2.8.8 4 0M12 3.5c0 1.5 1 2.2 2 2.2"/><path d="M8 17.5 7 21M16 17.5l1 3.5"/>',
  file: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 17h5"/>'
});
const nAn = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const anCfg = (k, def) => { const r = (S.ajustesRows || []).find(x => x.clave === k); return r && r.valor !== undefined && r.valor !== null ? r.valor : def; };
async function anGuardar(k, valor) {
  await DB.upsert('ajustes', { clave: k, valor, updated_at: new Date().toISOString() }, 'clave');
  S.ajustesRows = (S.ajustesRows || []).filter(x => x.clave !== k).concat([{ clave: k, valor }]);
}
/** Últimos `n` meses de nómina cerrados con ingresos (los incompletos no cuentan). */
function mesesCerrados(n = 3, hasta = mesActual()) {
  const out = []; for (let k = 1; k <= 24 && out.length < n; k++) { const ym = addMonths(hasta, -k); if (periodStats([ym]).ingresos > 0) out.unshift(ym); }
  return out;
}
const pctTxt = v => v === null || !isFinite(v) ? '—' : fmtPct(v, 0);
const lin = (v, malo, bueno) => v === null || !isFinite(v) ? null : Math.max(0, Math.min(1, (v - malo) / (bueno - malo)));

/* ---------------- Salud financiera ---------------- */
/** Cuotas de préstamos cargadas en esos meses. */
function cuotasDeMeses(months) {
  const set = new Set(months), cats = new Set(S.deudas.filter(d => d.activa !== false).map(categoriaCuota).filter(Boolean));
  return -sum(S.movimientos.filter(m => m.tipo === 'gasto' && cats.has(m.categoria_id) && set.has(mesDe(m))), 'importe');
}
function fijosDeMeses(months) {
  const set = new Set(months), ref = months[months.length - 1], memo = new Map();
  const fijo = id => { if (!memo.has(id)) { try { memo.set(id, !!esGastoFijo(id, ref)); } catch (e) { memo.set(id, false); } } return memo.get(id); };
  return -sum(S.movimientos.filter(m => m.tipo === 'gasto' && m.categoria_id && set.has(mesDe(m)) && fijo(m.categoria_id)), 'importe');
}
/** Puntuación 0-100 con 6 componentes, cada uno con su peso, valor y consejo. */
function saludFinanciera(months = mesesCerrados(3)) {
  if (!months.length) return null;
  const st = periodStats(months), ing = st.ingresos; if (!(ing > 0)) return null;
  const F = typeof fondoEmergencia === 'function' ? fondoEmergencia() : null;
  const ahorro = (st.aport.ahorro + st.aport.inversion + st.aport.anualidades * 0 + st.capital) / ing;
  const deuda = cuotasDeMeses(months) / ing, fijos = fijosDeMeses(months) / ing, inversion = st.aport.inversion / ing;
  // Presupuestos cumplidos: categorías raíz con presupuesto mensual que no se pasaron (media del periodo)
  const conPres = S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id && budgetOf(c) > 0);
  const gastoRaiz = r => { const ids = new Set([r.id, ...childrenOf(r.id).map(c => c.id)]); return -sum(st.movs.filter(m => m.tipo === 'gasto' && ids.has(m.categoria_id)), 'importe') / months.length; };
  const cumplidas = conPres.filter(r => gastoRaiz(r) <= budgetOf(r) * 1.02).length;
  const C = [
    { k: 'ahorro', t: 'Ahorro e inversión', peso: 25, v: ahorro, txt: pctTxt(ahorro) + ' de los ingresos', s: lin(ahorro, 0, 0.2), ok: 'Ahorráis el 20 % o más: perfecto.', mal: 'Programad una transferencia automática el día de la nómina hasta llegar al 20 %.' },
    { k: 'deuda', t: 'Endeudamiento', peso: 20, v: deuda, txt: pctTxt(deuda) + ' en cuotas', s: deuda <= 0.25 ? 1 : lin(-deuda, -0.45, -0.25), ok: 'Cuotas por debajo del 25 %: margen holgado.', mal: 'Las cuotas pesan mucho: amortizar primero el préstamo con mayor TIN libera más.' },
    { k: 'fondo', t: 'Fondo de emergencia', peso: 20, v: F ? F.cubiertos : null, txt: F && F.cubiertos !== null ? `${fmtNum(F.cubiertos, 1)} de ${F.objetivo} meses` : 'sin datos', s: F && F.cubiertos !== null ? lin(F.cubiertos, 0, F.objetivo) : null, ok: 'Colchón completo.', mal: 'Antes de invertir más, completad el fondo de emergencia en una cuenta remunerada.' },
    { k: 'pres', t: 'Presupuestos cumplidos', peso: 15, v: conPres.length ? cumplidas / conPres.length : null, txt: conPres.length ? `${cumplidas} de ${conPres.length} categorías` : 'sin presupuestos', s: conPres.length ? cumplidas / conPres.length : null, ok: 'Os ceñís a lo presupuestado.', mal: 'Revisad las categorías que se pasan: o se ajusta el gasto o el presupuesto era irreal.' },
    { k: 'fijos', t: 'Gastos fijos', peso: 10, v: fijos, txt: pctTxt(fijos) + ' de los ingresos', s: lin(-fijos, -0.7, -0.5), ok: 'Fijos por debajo del 50 %: tenéis flexibilidad.', mal: 'Muchos fijos: renegociad seguros, luz, internet y suscripciones.' },
    { k: 'inv', t: 'Inversión constante', peso: 10, v: inversion, txt: pctTxt(inversion) + ' a inversión', s: lin(inversion, 0, 0.05), ok: 'Invertís cada mes: el interés compuesto trabaja.', mal: 'Aunque sea poco, una aportación mensual automática a un indexado marca la diferencia a largo plazo.' },
  ];
  const validos = C.filter(c => c.s !== null), pesoT = sum(validos, 'peso');
  const nota = pesoT ? Math.round(sum(validos, c => c.s * c.peso) / pesoT * 100) : null;
  const nivel = nota === null ? '' : nota >= 80 ? 'Excelente' : nota >= 65 ? 'Buena' : nota >= 50 ? 'Mejorable' : 'En riesgo';
  return { nota, nivel, comps: C, months, ing, st };
}
const colorNota = n => n >= 80 ? '#16a34a' : n >= 65 ? '#65a30d' : n >= 50 ? '#f59e0b' : '#dc2626';
function anilloNota(n, tam = 92) {
  const r = tam / 2 - 7, L = 2 * Math.PI * r, c = colorNota(n);
  return `<svg width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}" class="an-ring"><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="var(--card2)" stroke-width="9"/>
    <circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(n / 100) * L} ${L}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/>
    <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-size="${tam * 0.3}" font-weight="800" fill="currentColor">${PRIV.on && !PRIV.pausa ? OCULTO : n}</text></svg>`;
}
/** Línea compacta para Inicio. */
function renderSaludMini() {
  const H = saludFinanciera(); if (!H || H.nota === null) return '';
  const peor = H.comps.filter(c => c.s !== null).sort((a, b) => a.s * a.peso - b.s * b.peso || a.s - b.s)[0];
  return `<div class="card an-mini clickable" data-action="an-ir" data-s="salud" role="button" tabindex="0">${anilloNota(H.nota, 54)}
    <div class="an-mini-t"><div class="l">Salud financiera · <b style="color:${colorNota(H.nota)}">${H.nivel}</b></div><div class="small muted">${peor && peor.s < 0.999 ? `A mejorar: ${esc(peor.t.toLowerCase())} (${esc(peor.txt)})` : 'Todo en orden en los últimos meses'}</div></div><span class="kpi-arrow">›</span></div>`;
}

/* Reparto ideal (sobre 100 de ingresos netos) por categoría raíz de la guía */
const REPARTO_IDEAL = { vivienda: 25, suministros: 6, alimentacion: 13, transporte: 8, hijos: 7, salud: 4, 'ropa y cuidado personal': 3, ocio: 4, viajes: 3, 'compras y hogar': 2, suscripciones: 1, 'regalos y celebraciones': 2, 'educacion y formacion': 1, 'impuestos y finanzas': 1, deudas: 0, mascotas: 0, 'imprevistos y otros': 0 };
const ALIAS_IDEAL = { compras: 'compras y hogar', ropa: 'ropa y cuidado personal', regalos: 'regalos y celebraciones', impuestos: 'impuestos y finanzas', 'ocio y restaurantes': 'ocio', comida: 'alimentacion', 'otros gastos': 'imprevistos y otros', otros: 'imprevistos y otros' };
function idealDe(nombre) { const ideal = anCfg('reparto_ideal', REPARTO_IDEAL), k = nAn(nombre); const kk = ideal[k] !== undefined ? k : ALIAS_IDEAL[k]; return kk !== undefined && ideal[kk] !== undefined ? num(ideal[kk]) : null; }
function repartoReal(months) {
  const st = periodStats(months), ing = st.ingresos; if (!(ing > 0)) return null;
  const roots = S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id);
  const filas = roots.map(r => { const ids = new Set([r.id, ...childrenOf(r.id).map(c => c.id)]); const g = -sum(st.movs.filter(m => m.tipo === 'gasto' && ids.has(m.categoria_id)), 'importe'); return { n: r.nombre, color: r.color, real: g / ing * 100, ideal: idealDe(r.nombre), eur: g / months.length }; })
    .filter(x => x.real > 0.05 || x.ideal);
  const sinCat = -sum(st.movs.filter(m => m.tipo === 'gasto' && !m.categoria_id), 'importe');
  if (sinCat > 0) filas.push({ n: 'Sin categoría', color: '#94a3b8', real: sinCat / ing * 100, ideal: 0, eur: sinCat / months.length });
  const ahorro = (st.aport.ahorro + st.aport.inversion + st.capital) / ing * 100;
  filas.sort((a, b) => b.real - a.real);
  filas.push({ n: 'Ahorro e inversión', color: '#16a34a', real: ahorro, ideal: num(anCfg('reparto_ideal', REPARTO_IDEAL).ahorro ?? 20), eur: (st.aport.ahorro + st.aport.inversion + st.capital) / months.length, ahorro: true });
  return filas;
}
function htmlReparto(filas) {
  const max = Math.max(30, ...filas.map(f => Math.max(f.real, f.ideal || 0)));
  return `<div class="rp-list">${filas.map(f => {
    const d = f.ideal === null ? null : f.real - f.ideal, malo = d !== null && (f.ahorro ? d < -2 : d > 2), bueno = d !== null && (f.ahorro ? d >= 0 : d <= 0.5);
    return `<div class="rp-row"><div class="rp-n"><i style="background:${esc(f.color || '#94a3b8')}"></i><span>${esc(f.n)}</span></div>
      <div class="rp-v"><b>${fmtNum(f.real, 1)} %</b><span>${f.ideal === null ? 'sin ideal' : `ideal ${fmtNum(f.ideal, 0)} %`}</span></div>
      <div class="rp-d ${malo ? 'neg' : bueno ? 'pos' : ''}">${d === null ? '' : Math.abs(d) < 0.05 ? '=' : `${d > 0 ? '+' : '−'}${fmtNum(Math.abs(d), 1)}`}</div>
      <div class="rp-bar"><span style="width:${Math.min(100, f.real / max * 100)}%;background:${esc(f.color || '#94a3b8')}"></span>${f.ideal ? `<em style="left:${f.ideal / max * 100}%" title="Ideal ${f.ideal} %"></em>` : ''}</div></div>`;
  }).join('')}</div><div class="rp-ley"><span><i class="b"></i>lo real</span><span><i class="r"></i>el ideal</span><span>Diferencia en puntos: en rojo si os pasáis (o, en ahorro, si no llegáis)</span></div>`;
}
/** Coste de vida mínimo, real e independencia financiera (regla del 4 %). */
function costeDeVida() {
  const F = typeof fondoEmergencia === 'function' ? fondoEmergencia() : null, ms = mesesCerrados(6);
  if (!ms.length) return null;
  const st = periodStats(ms), total = st.gastosCaja / ms.length, minimo = F ? F.esencialMes : null;
  const P = Calc.patrimonio(), capital = Math.max(0, P.inversiones + (F ? F.disponible : P.liquidez));
  const objMin = minimo ? minimo * 12 * 25 : null, objTot = total * 12 * 25;
  const ahorroMes = (st.aport.ahorro + st.aport.inversion) / ms.length;
  const anios = (obj) => { if (!(obj > 0)) return null; let c = capital, n = 0; const r = 0.05 / 12; while (c < obj && n < 12 * 80) { c = c * (1 + r) + ahorroMes; n++; } return n >= 12 * 80 ? null : n / 12; };
  return { minimo, total, capital, objMin, objTot, aMin: anios(objMin), aTot: anios(objTot), ahorroMes, meses: ms.length };
}

const HS_ICO = { ahorro: 'coin', deuda: 'bank', fondo: 'buoy', pres: 'target', fijos: 'repeat', inv: 'chart' };
function seccionSalud() {
  const H = saludFinanciera();
  if (!H) return '<div class="card"><div class="empty">Aún no hay meses cerrados con ingresos para analizar.</div></div>';
  const filas = repartoReal(H.months), V = costeDeVida();
  // Lo que más nota sube si se arregla (puntos que faltan)
  const mejora = H.comps.filter(c => c.s !== null && c.s < 0.999).sort((a, b) => (1 - b.s) * b.peso - (1 - a.s) * a.peso)[0];
  const estado = c => c.s === null ? 'na' : c.s >= 0.999 ? 'ok' : c.s >= 0.5 ? 'medio' : 'mal';
  const comps = H.comps.map(c => { const e = estado(c), pts = c.s === null ? null : Math.round(c.s * c.peso);
    return `<div class="hs-t hs-${e}"><div class="hs-th"><span class="hs-ic">${icono(HS_ICO[c.k] || 'info')}</span><b>${esc(c.t)}</b><span class="hs-pts">${pts === null ? '—' : `${pts}<small>/${c.peso}</small>`}</span></div>
      <div class="hs-v">${esc(c.txt)}</div><div class="hs-tip">${c.s === null ? 'Sin datos suficientes.' : c.s >= 0.999 ? esc(c.ok) : esc(c.mal)}</div></div>`; }).join('');
  const niveles = [[80, 'Excelente'], [65, 'Buena'], [50, 'Mejorable'], [0, 'En riesgo']];
  return `<div class="card hs-hero"><div class="hs-top">${anilloNota(H.nota, 112)}
      <div class="hs-tx"><div class="hs-niv" style="color:${colorNota(H.nota)}">${H.nivel}</div><h3>Salud financiera</h3>
        <div class="small muted">${periodLabel(H.months)} · ${fmtEUR(H.ing / H.months.length, 0)}/mes de ingresos</div>
        ${mejora ? `<div class="hs-mejora">${icono('trend', 'i-s')}<span>Lo que más sube la nota: <b>${esc(mejora.t.toLowerCase())}</b>, hasta ${Math.round((1 - mejora.s) * mejora.peso)} puntos.</span></div>` : '<div class="hs-mejora ok">' + icono('check', 'i-s') + '<span>Todo en orden: no hay nada que mejorar.</span></div>'}
      </div></div>
      <div class="hs-esc">${niveles.map(([n, l], i) => `<span class="${H.nota >= n && (i === 0 || H.nota < niveles[i - 1][0]) ? 'on' : ''}"><i style="background:${colorNota(n || 1)}"></i>${l}${n ? ` ${n}+` : ''}</span>`).join('')}</div></div>
    <div class="hs-grid2">${comps}</div>
    <div class="card"><div class="card-head"><div><h3>Reparto ideal frente al real</h3><span class="sub">% de los ingresos · media de ${periodLabel(H.months)}</span></div><button class="btn sm ghost" data-action="an-ideal">Ajustar ideal</button></div>${htmlReparto(filas)}</div>
    ${V ? `<div class="card"><div class="card-head"><div><h3>Coste de vida</h3><span class="sub">Media de ${V.meses} meses cerrados</span></div></div>
      <div class="iv-stats c3 cv-stats">
        <div><span>Mínimo, solo lo esencial</span><b>${V.minimo ? `${fmtEUR(V.minimo, 0)}<small>/mes</small>` : '—'}</b><small>vivienda, súper, suministros, transporte, hijos, salud y deudas</small></div>
        <div><span>Real, todo lo que sale</span><b>${fmtEUR(V.total, 0)}<small>/mes</small></b><small>${V.minimo ? `${fmtEUR(Math.max(0, V.total - V.minimo), 0)}/mes en lo no esencial` : 'de todas las cuentas'}</small></div>
        <div><span>Al año</span><b>${fmtEUR(V.total * 12, 0)}</b><small>lo que cuesta vuestra vida hoy</small></div>
      </div>
      <div class="cv-link"><span>¿Cuándo podríais vivir de vuestras inversiones? Está calculado en la proyección, con vuestros supuestos.</span><button class="btn sm" data-action="tab" data-tab="futuro">Ver proyección ›</button></div></div>` : ''}`;
}

/* ---------------- Comercios ---------------- */
function nombreComercio(m) {
  const k = comercioConocido(m.concepto);
  if (k && k[3]) { const n = k[3].split('.')[0]; return n.charAt(0).toUpperCase() + n.slice(1); }
  const c = claveComercio(m.concepto); return c ? c.replace(/\b\w/g, x => x.toUpperCase()) : null;
}
function analisisComercios(meses12 = 12) {
  const mA = mesActual(), desde = addMonths(mA, -(meses12 - 1)), mapa = new Map();
  for (const m of S.movimientos) {
    if (m.tipo !== 'gasto' || num(m.importe) >= 0) continue; const ym = mesDe(m); if (!ym || ym < desde) continue;
    const n = nombreComercio(m); if (!n) continue;
    const o = mapa.get(n) || { n, total: 0, veces: 0, por: {}, cat: m.categoria_id, ult: m.fecha, ej: m };
    o.total -= num(m.importe); o.veces++; o.por[ym] = (o.por[ym] || 0) - num(m.importe); if (m.fecha > o.ult) { o.ult = m.fecha; o.ej = m; }
    mapa.set(n, o);
  }
  const mitad = addMonths(mA, -Math.floor(meses12 / 2));
  return [...mapa.values()].map(o => {
    const meses = Object.keys(o.por).length, ticket = o.total / o.veces;
    const a = sum(Object.entries(o.por).filter(([k]) => k < mitad), x => x[1]), b = sum(Object.entries(o.por).filter(([k]) => k >= mitad), x => x[1]);
    return { ...o, meses, ticket, anual: o.total / meses12 * 12, frecuencia: o.veces / meses12, tendencia: a > 0 && b > 0 ? b / a - 1 : null };
  }).sort((x, y) => y.total - x.total);
}
function seccionComercios() {
  const L = analisisComercios(12); if (!L.length) return '<div class="card"><div class="empty">Sin gastos en los últimos 12 meses.</div></div>';
  const total = sum(L, 'total'), veces = sum(L, 'veces'), n = S.coVer ? 60 : 12, top = L.slice(0, n), uno = L[0];
  const top5 = sum(L.slice(0, 5), 'total') / total;
  const sube = L.filter(o => o.tendencia !== null && o.tendencia >= 0.2 && o.total >= 100).sort((a, b) => b.tendencia - a.tendencia)[0];
  return `<div class="iv-stats dl-tot">
      <div><span>Gastado en comercios</span><b>${fmtEUR(total, 0)}</b><small>últimos 12 meses · ${fmtEUR(total / 12, 0)}/mes</small></div>
      <div><span>Comercios distintos</span><b>${L.length}</b><small>${veces} compras · ${fmtEUR(total / veces, 0)} de media</small></div>
      <div><span>Donde más</span><b>${esc(uno.n)}</b><small>${fmtEUR(uno.total, 0)} · ${fmtPct(uno.total / total, 0)} del total</small></div>
      <div><span>${sube ? 'El que más sube' : 'Los 5 primeros'}</span><b>${sube ? esc(sube.n) : fmtPct(top5, 0)}</b><small>${sube ? `+${fmtPct(sube.tendencia, 0)} en el 2.º semestre` : 'del gasto en comercios'}</small></div>
    </div>
    <div class="card"><div class="card-head"><div><h3>Comercio a comercio</h3><span class="sub">Ordenados por lo gastado en 12 meses</span></div></div>
    <div class="co-list2">${top.map((o, i) => `<div class="co-r"><span class="co-n">${i + 1}</span><span class="co-i">${iconoMovimiento(o.ej)}</span>
      <div class="co-m"><b>${esc(o.n)}</b><small>${o.veces} ${o.veces === 1 ? 'vez' : 'veces'}${o.frecuencia >= 1 ? ` · ${fmtNum(o.frecuencia * 12 / 52, 1)} por semana` : ''} · ${fmtEUR(o.ticket, 0)} de media${o.tendencia !== null && Math.abs(o.tendencia) >= 0.1 ? ` · <span class="${o.tendencia > 0 ? 'neg' : 'pos'}">${o.tendencia > 0 ? '▲' : '▼'} ${fmtPct(Math.abs(o.tendencia), 0)}</span>` : ''}</small></div>
      <div class="co-v"><b>${fmtEUR(o.total, 0)}</b><small>${fmtPct(o.total / total, 1)}</small></div></div>`).join('')}</div>
    ${L.length > 12 ? `<div class="co-mas"><button class="btn sm ghost" data-action="co-ver">${S.coVer ? 'Ver menos' : `Ver los ${Math.min(60, L.length)}`}</button></div>` : ''}
    <div class="small muted co-nota">▲▼: lo gastado en los últimos 6 meses frente a los 6 anteriores.</div></div>`;
}

/* ---------------- Hijos ---------------- */
const esRaizHijos = c => ['hijos', 'bebe', 'ninos', 'ninos y bebe', 'hijo'].includes(nAn(c.nombre));
const cuentaHijos = () => S.cuentas.filter(c => c.activa !== false && /niñ|nin[oa]s|hij|beb/i.test(nAn(c.nombre)));
function seccionHijos() {
  const r = S.categorias.find(c => c.tipo === 'gasto' && !c.parent_id && esRaizHijos(c)), cfg = anCfg('hijos_objetivo', { importe: 30000, fecha: '' });
  const cs = cuentaHijos(), valor = sum(cs, c => Calc.valor(c)), aportado = sum(cs, c => Calc.aportadoA ? Calc.aportadoA(c, todayISO()) : 0);
  let gasto = '';
  if (r) {
    const ids = new Set([r.id, ...childrenOf(r.id).map(c => c.id)]), ms = S.movimientos.filter(m => m.tipo === 'gasto' && ids.has(m.categoria_id));
    const total = -sum(ms, 'importe'), y = todayISO().slice(0, 4), anio = -sum(ms.filter(m => m.fecha.startsWith(y)), 'importe');
    const mesesH = new Set(ms.map(mesDe)).size || 1, ult12 = mesesCerrados(12), set = new Set(ult12), m12 = -sum(ms.filter(m => set.has(mesDe(m))), 'importe');
    const subs = childrenOf(r.id).map(c => ({ n: c.nombre, v: -sum(ms.filter(m => m.categoria_id === c.id), 'importe'), color: c.color })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
    const totSub = sum(subs, 'v') || 1;
    gasto = `<div class="card"><div class="card-head"><div><h3>Lo que cuestan</h3><span class="sub">Categoría ${esc(r.nombre)}</span></div></div>
      <div class="iv-stats c3"><div><span>Este año</span><b>${fmtEUR(anio, 0)}</b><small>desde enero</small></div>
        <div><span>Al mes</span><b>${fmtEUR(ult12.length ? m12 / ult12.length : total / mesesH, 0)}</b><small>media de ${ult12.length || mesesH} meses</small></div>
        <div><span>Desde el principio</span><b>${fmtEUR(total, 0)}</b><small>${mesesH} meses con registros</small></div></div>
      ${subs.length ? `<div class="co-list2 hj-subs">${subs.map(x => `<div class="co-r"><i class="hj-dot" style="background:${esc(x.color || '#94a3b8')}"></i><div class="co-m"><b>${esc(x.n)}</b></div><div class="co-v"><b>${fmtEUR(x.v, 0)}</b><small>${fmtPct(x.v / totSub, 0)}</small></div></div>`).join('')}</div>` : ''}</div>`;
  } else gasto = `<div class="card hj-vacio"><span class="hj-ic">${icono('baby')}</span><div><b>¿Cuánto cuestan los niños?</b><div class="small muted">Crea la categoría <b>Hijos</b> (Presupuestos › Completar mis categorías) y apunta ahí pañales, guardería, ropa, médico… Aquí verás lo que cuestan al mes, al año y en qué.</div></div></div>`;
  const obj = num(cfg.importe), fecha = cfg.fecha, mesesRest = fecha ? Math.max(1, monthsDiff(ymOf(todayISO()) + '-01', ymOf(fecha) + '-01')) : null;
  const r5 = 0.05 / 12, fv = mesesRest ? valor * Math.pow(1 + r5, mesesRest) : null, necesita = mesesRest && obj > fv ? (obj - fv) * r5 / (Math.pow(1 + r5, mesesRest) - 1) : 0;
  const ap = (S.aportaciones_periodicas || []).filter(a => a.activo !== false && cs.some(c => c.id === a.cuenta_id)), apMes = sum(ap, 'importe');
  const fvAp = mesesRest ? fv + apMes * (Math.pow(1 + r5, mesesRest) - 1) / r5 : null;
  const patr = cs.length ? `<div class="card"><div class="card-head"><div><h3>Lo que les vais ahorrando</h3><span class="sub">${cs.map(c => esc(c.nombre)).join(' · ')}</span></div><button class="btn sm ghost" data-action="an-hijos-obj">${fecha ? 'Cambiar objetivo' : 'Poner objetivo'}</button></div>
      <div class="iv-stats c3"><div><span>Valor hoy</span><b class="pos">${fmtEUR(valor, 0)}</b><small>${aportado ? `${signed(round2(valor - aportado))} de rentabilidad` : 'en su cuenta'}</small></div>
        <div><span>Aportado</span><b>${fmtEUR(aportado, 0)}</b><small>lo que habéis metido</small></div>
        <div><span>Cada mes</span><b>${apMes ? `${fmtEUR(apMes, 0)}<small>/mes</small>` : '—'}</b><small>${apMes ? 'aportación automática' : 'sin aportación automática'}</small></div></div>
      ${fecha ? `<div class="hj-obj"><div>Objetivo: <b>${fmtEUR(obj, 0)}</b> para ${fmtDate(fecha)} (${fmtNum(mesesRest / 12, 1)} años)</div>
        <div>Al ritmo actual (${fmtEUR(apMes, 0)}/mes al 5 %) llegaríais a <b class="${fvAp >= obj ? 'pos' : 'neg'}">${fmtEUR(fvAp, 0)}</b>${fvAp >= obj ? ' ✓' : ` · para llegar hacen falta <b>${fmtEUR(necesita, 0)}/mes</b>`}</div></div>`
        : '<div class="small muted hj-pista">Pon un objetivo (p. ej. para la universidad a los 18) y os digo si llegáis al ritmo actual o cuánto hace falta al mes.</div>'}</div>`
    : '<div class="card"><div class="empty">No encuentro su cuenta de inversión: llámala con «niños» o «hijos» en el nombre.</div></div>';
  return gasto + patr;
}

/* ---------------- Simuladores ---------------- */
const SIMS = [['amort', '🏦 Amortizar o invertir'], ['coche', '🚗 Cambiar de coche'], ['jornada', '⏸️ Reducir ingresos'], ['casa2', '🏡 Segundo hogar']];
function datosBase() {
  const ms = mesesCerrados(3), st = ms.length ? periodStats(ms) : null, n = ms.length || 1;
  return { ing: st ? st.ingresos / n : 0, gas: st ? st.gastosCaja / n : 0, cuotas: ms.length ? cuotasDeMeses(ms) / n : 0, F: typeof fondoEmergencia === 'function' ? fondoEmergencia() : null };
}
const campo = (id, l, v, extra = '') => `<label class="sm-f"><span>${l}</span><input id="${id}" type="number" step="any" inputmode="decimal" value="${v}" ${extra}></label>`;
const vSim = id => { const e = document.getElementById(id); return e ? num(String(e.value).replace(',', '.')) : 0; };
function cuotaF(P, tinAnual, meses) { const r = tinAnual / 100 / 12; return r > 0 ? P * r / (1 - Math.pow(1 + r, -meses)) : P / meses; }
function simAmortizar() {
  const ds = S.deudas.filter(d => d.activa !== false); if (!ds.length) return '<div class="empty">No hay préstamos activos.</div>';
  const sel = S.simDeuda && ds.find(d => d.id === S.simDeuda) ? S.simDeuda : [...ds].sort((a, b) => num(b.interes) - num(a.interes))[0].id;
  return `<div class="sm-form"><label class="sm-f"><span>Préstamo</span><select id="sa-d">${ds.map(d => `<option value="${d.id}" ${d.id === sel ? 'selected' : ''}>${esc(d.nombre)} · TIN ${fmtNum(num(d.interes), 2)} %</option>`).join('')}</select></label>
    ${campo('sa-imp', 'Dinero extra (€)', 5000)}${campo('sa-rent', 'Rentabilidad esperada invirtiendo (% anual)', 6)}${campo('sa-imp2', 'Impuestos sobre ganancias (%)', 21)}</div><div id="sa-res" class="sm-res"></div>`;
}
function calcAmortizar() {
  const d = S.deudas.find(x => x.id === (document.getElementById('sa-d') || {}).value); if (!d) return '';
  S.simDeuda = d.id;
  const I = deudaInfo(d), extra = vSim('sa-imp'), rent = vSim('sa-rent') / 100, imp = vSim('sa-imp2') / 100;
  if (!(extra > 0) || !I.pendienteHoy) return '';
  const tin = num(d.interes), P = I.pendienteHoy, n = I.restantes || 1, c = I.cuota;
  const antes = sum(I.sched || [], 'interes');
  // Reducir plazo: misma cuota, menos meses
  let p = Math.max(0, P - extra), k = 0, intP = 0; const r = tin / 100 / 12;
  while (p > 0.01 && k < 1200) { const i = p * r; intP += i; p -= Math.min(p, c - i); k++; }
  const ahorroPlazo = antes - intP, mesesMenos = n - k;
  // Reducir cuota: mismo plazo
  const cNueva = cuotaF(Math.max(0, P - extra), tin, n), intC = cNueva * n - Math.max(0, P - extra);
  // Invertir el mismo dinero durante el plazo restante
  const anios = n / 12, bruto = extra * Math.pow(1 + rent, anios) - extra, neto = bruto * (1 - imp);
  const gana = neto > ahorroPlazo ? 'invertir' : 'amortizar';
  return `<div class="sm-cards"><div class="${gana === 'amortizar' ? 'sm-win' : ''}"><span>Amortizar (reduciendo plazo)</span><b>${fmtEUR(ahorroPlazo, 0)}</b><small>de intereses ahorrados · terminas ${fmtNum(mesesMenos, 0)} meses antes · rentabilidad segura del ${fmtNum(tin, 2)} %</small></div>
    <div><span>Amortizar (reduciendo cuota)</span><b>${fmtEUR(c - cNueva, 0)}/mes menos</b><small>${fmtEUR(antes - intC, 0)} de intereses ahorrados · la cuota baja a ${fmtEUR(cNueva)}</small></div>
    <div class="${gana === 'invertir' ? 'sm-win' : ''}"><span>Invertirlo ${fmtNum(anios, 1)} años</span><b>${fmtEUR(neto, 0)}</b><small>de ganancia neta estimada al ${fmtNum(rent * 100, 1)} % (no garantizado)</small></div></div>
    <div class="sm-concl">${gana === 'amortizar' ? `<b>Amortizar gana</b>: ahorras más intereses que lo que darían los ${fmtNum(rent * 100, 1)} % invirtiendo, y sin riesgo.` : `<b>Invertir gana sobre el papel</b> por ${fmtEUR(neto - ahorroPlazo, 0)}, pero con riesgo; amortizar te da un ${fmtNum(tin, 2)} % seguro.`} ${num(d.comision_amortizacion) ? `Ojo: comisión de amortización del ${fmtNum(num(d.comision_amortizacion), 2)} % (${fmtEUR(extra * num(d.comision_amortizacion) / 100)}).` : ''} Antes de amortizar, mantén completo el fondo de emergencia.</div>`;
}
function simCoche() {
  const v = S.vehiculos[0];
  return `<div class="sm-form">${campo('sc-precio', 'Precio del coche nuevo (€)', 25000)}${campo('sc-venta', 'Lo que te dan por el actual (€)', v ? Math.round(num(v.valor_actual)) : 0)}${campo('sc-entrada', 'Entrada además de la venta (€)', 3000)}
    ${campo('sc-tin', 'TIN de la financiación (%)', 7.5)}${campo('sc-plazo', 'Plazo (meses)', 72)}${campo('sc-dif', 'Diferencia de gastos al mes (seguro, combustible…) (€)', 0)}</div><div id="sc-res" class="sm-res"></div>`;
}
function calcCoche() {
  const B = datosBase(), fin = Math.max(0, vSim('sc-precio') - vSim('sc-venta') - vSim('sc-entrada')), plazo = Math.max(1, vSim('sc-plazo')), tin = vSim('sc-tin');
  const cuota = fin > 0 ? cuotaF(fin, tin, plazo) : 0, intereses = cuota * plazo - fin, extraMes = cuota + vSim('sc-dif');
  const endeu = B.ing ? (B.cuotas + cuota) / B.ing : null, balance = B.ing - B.gas - extraMes;
  return `<div class="sm-cards"><div><span>Cuota</span><b>${fmtEUR(cuota)}/mes</b><small>${fmtEUR(fin, 0)} financiados a ${plazo} meses · ${fmtEUR(intereses, 0)} de intereses</small></div>
    <div class="${endeu > 0.35 ? 'sm-bad' : ''}"><span>Endeudamiento</span><b>${pctTxt(endeu)}</b><small>todas las cuotas sobre ingresos (límite sano: 35 %)</small></div>
    <div class="${balance < 0 ? 'sm-bad' : ''}"><span>Os quedaría al mes</span><b>${fmtEUR(balance, 0)}</b><small>ingresos − gastos actuales − cuota − diferencia de gastos</small></div></div>
    <div class="sm-concl">${endeu > 0.35 ? '<b>Demasiado endeudamiento.</b> Más entrada o un coche más barato.' : balance < B.ing * 0.1 ? '<b>Asumible pero justo:</b> el ahorro mensual quedaría por debajo del 10 %.' : '<b>Asumible</b> con vuestros números actuales.'} Pagar al contado ahorra ${fmtEUR(intereses, 0)} de intereses.</div>`;
}
function simJornada() { return `<div class="sm-form">${campo('sj-pct', 'Reducción de ingresos (%)', 30)}${campo('sj-meses', 'Durante (meses)', 12)}${campo('sj-rec', 'Recorte de gastos que haríais (€/mes)', 150)}</div><div id="sj-res" class="sm-res"></div>`; }
function calcJornada() {
  const B = datosBase(), ing2 = B.ing * (1 - vSim('sj-pct') / 100), gas2 = B.gas - vSim('sj-rec'), bal = ing2 - gas2, meses = vSim('sj-meses');
  const disp = B.F ? B.F.disponible : 0, consumo = bal < 0 ? -bal * meses : 0, aguanta = bal < 0 ? disp / -bal : null;
  return `<div class="sm-cards"><div><span>Ingresos</span><b>${fmtEUR(ing2, 0)}/mes</b><small>antes ${fmtEUR(B.ing, 0)}</small></div>
    <div class="${bal < 0 ? 'sm-bad' : ''}"><span>Balance mensual</span><b>${fmtEUR(bal, 0)}</b><small>con gastos de ${fmtEUR(gas2, 0)}/mes</small></div>
    <div class="${bal < 0 && consumo > disp ? 'sm-bad' : ''}"><span>${bal < 0 ? 'Saldría de los ahorros' : 'Seguiríais ahorrando'}</span><b>${fmtEUR(bal < 0 ? consumo : bal * meses, 0)}</b><small>${bal < 0 ? `en ${meses} meses · la liquidez aguanta ${fmtNum(aguanta, 1)} meses` : `en ${meses} meses`}</small></div></div>
    <div class="sm-concl">${bal >= 0 ? '<b>Viable</b> sin tocar el colchón.' : consumo <= disp * 0.5 ? '<b>Viable</b> usando menos de la mitad de la liquidez disponible.' : consumo <= disp ? '<b>Posible pero arriesgado</b>: consumiría la mayor parte del fondo de emergencia.' : '<b>No llega</b>: haría falta recortar más o acortar el periodo.'}</div>`;
}
function simCasa2() { return `<div class="sm-form">${campo('sh-precio', 'Precio (€)', 150000)}${campo('sh-entrada', 'Entrada + gastos de compra (%)', 30)}${campo('sh-tin', 'TIN hipoteca (%)', 2.9)}${campo('sh-anios', 'Plazo (años)', 25)}
    ${campo('sh-gastos', 'IBI + comunidad + seguro + mantenimiento (€/año)', 1800)}${campo('sh-alq', 'Alquiler que podríais cobrar (€/mes, 0 si es para vosotros)', 0)}</div><div id="sh-res" class="sm-res"></div>`; }
function calcCasa2() {
  const B = datosBase(), precio = vSim('sh-precio'), ent = precio * vSim('sh-entrada') / 100, prest = Math.max(0, precio * 1.1 - ent);
  const cuota = cuotaF(prest, vSim('sh-tin'), vSim('sh-anios') * 12), gastos = vSim('sh-gastos') / 12, alq = vSim('sh-alq') * 11 / 12;
  const neto = cuota + gastos - alq, endeu = B.ing ? (B.cuotas + cuota) / B.ing : null, disp = B.F ? B.F.disponible : 0;
  const rent = precio ? (alq * 12 - gastos * 12) / (precio * 1.1) : null;
  return `<div class="sm-cards"><div><span>Hipoteca</span><b>${fmtEUR(cuota)}/mes</b><small>${fmtEUR(prest, 0)} prestados · necesitáis ${fmtEUR(ent, 0)} de entrada y gastos</small></div>
    <div class="${endeu > 0.35 ? 'sm-bad' : ''}"><span>Endeudamiento total</span><b>${pctTxt(endeu)}</b><small>con las cuotas actuales (límite sano: 35 %)</small></div>
    <div><span>Coste neto al mes</span><b>${fmtEUR(neto, 0)}</b><small>cuota + gastos${alq ? ` − alquiler (11 meses/año) · rentabilidad bruta ${fmtPct(rent, 1)}` : ''}</small></div></div>
    <div class="sm-concl">${ent > disp ? `<b>Falta entrada:</b> tenéis ${fmtEUR(disp, 0)} disponibles y harían falta ${fmtEUR(ent, 0)} sin vaciar el colchón.` : endeu > 0.35 ? '<b>Endeudamiento demasiado alto</b> para que el banco lo apruebe con holgura.' : '<b>Asumible</b> con vuestros números, dejando aparte el fondo de emergencia.'} Los gastos de compra (impuestos, notaría, registro) suelen ser un 10 % del precio.</div>`;
}
const CALC_SIM = { amort: calcAmortizar, coche: calcCoche, jornada: calcJornada, casa2: calcCasa2 };
function seccionSimul() {
  const s = S.simSel || 'amort', html = { amort: simAmortizar, coche: simCoche, jornada: simJornada, casa2: simCasa2 }[s]();
  return `<div class="card sm-card"><div class="an-pills sm-pills">${SIMS.map(([k, l]) => `<button class="${k === s ? 'on' : ''}" data-action="an-sim" data-k="${k}">${l}</button>`).join('')}</div>${html}
    <div class="small muted" style="margin-top:10px">Usa la media de vuestros últimos 3 meses cerrados. Son estimaciones para decidir, no ofertas reales.</div></div>`;
}
function recalcSim() { const s = S.simSel || 'amort', box = document.querySelector('.sm-res'); if (box && CALC_SIM[s]) box.innerHTML = CALC_SIM[s](); }
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('.sm-form')) recalcSim(); });
document.addEventListener('change', e => { if (e.target.closest && e.target.closest('.sm-form')) recalcSim(); });

/* ---------------- Vista ---------------- */
function renderAnalisis() {
  const el = $('#tab-analisis'); if (!el) return;
  const s = AN_SECC.some(x => x[0] === S.anSec) ? S.anSec : 'salud', body = { salud: seccionSalud, estadisticas: seccionEstadisticas, comparar: seccionComparar, inflacion: seccionInflacion, comercios: seccionComercios, hogares: seccionHogares, hijos: seccionHijos }[s]();
  // La barra de secciones se rehace en cada pintado: se conserva su desplazamiento para que no vuelva al principio
  const navAntes = el.querySelector('.an-nav'), scrollAntes = navAntes ? navAntes.scrollLeft : null;
  el.innerHTML = `<div class="section-head an-head"><div><h2>Análisis</h2><div class="sub">${esc(AN_SUB[s] || '')}</div></div>
      <div class="btn-row"><button class="btn sm" data-action="semana-ver">${icono('calendar', 'i-s')} La semana</button><button class="btn sm" data-action="informe-pdf">${icono('file', 'i-s')} Informe PDF</button></div></div>
    <nav class="an-nav" aria-label="Secciones de análisis">${AN_SECC.map(([k, l]) => `<button class="${k === s ? 'on' : ''}" data-action="an-sec" data-k="${k}" ${k === s ? 'aria-current="page"' : ''}>${icono(AN_ICO[k])}<span>${l}</span></button>`).join('')}</nav>
    <div class="an-body">${body}</div>`;
  const nav = el.querySelector('.an-nav'), on = nav && nav.querySelector('.on');
  if (nav) {
    if (scrollAntes !== null) nav.scrollLeft = scrollAntes;
    if (on) { const izq = on.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft, der = izq + on.offsetWidth;   // que la sección elegida se vea entera
      if (izq < nav.scrollLeft + 8 || der > nav.scrollLeft + nav.clientWidth - 8) nav.scrollLeft = Math.max(0, izq - (nav.clientWidth - on.offsetWidth) / 2); }
  }
  if (s === 'inflacion') graficoInflacion();
  if (s === 'estadisticas') graficoEstadisticas();
}
Views.analisis = renderAnalisis;

Object.assign(Actions, {
  'an-sec': el => { S.anSec = el.dataset.k; render(); },
  'an-sim': el => { S.simSel = el.dataset.k; render(); },
  'co-ver': () => { S.coVer = !S.coVer; render(); },
  'an-ir': el => { S.anSec = el.dataset.s || 'salud'; Actions.tab({ dataset: { tab: 'analisis' } }); },
  'an-ideal': () => {
    const ideal = anCfg('reparto_ideal', REPARTO_IDEAL), roots = S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id).sort(byOrden);
    const filas = roots.map(r => { const k = ideal[nAn(r.nombre)] !== undefined ? nAn(r.nombre) : (ALIAS_IDEAL[nAn(r.nombre)] || nAn(r.nombre)); return { k, n: r.nombre, v: ideal[k] ?? '' }; });
    const m = modal(`<h3>Reparto ideal</h3><div class="small muted" style="margin-bottom:10px">% de los ingresos netos para cada categoría. Lo habitual: vivienda ≤ 30 %, ahorro ≥ 20 %.</div>
      <form id="ri-f" class="ri-grid">${filas.map(f => `<label><span>${esc(f.n)}</span><input type="number" step="0.5" name="${esc(f.k)}" value="${f.v}"></label>`).join('')}<label><span><b>Ahorro e inversión</b></span><input type="number" step="0.5" name="ahorro" value="${ideal.ahorro ?? 20}"></label>
      <div class="full small" id="ri-tot"></div><div class="full actions"><button type="button" class="btn ghost" data-r="def">Valores recomendados</button><button type="submit" class="btn primary">Guardar</button></div></form>`);
    const f = m.el.querySelector('#ri-f'), tot = () => { const t = sum([...f.querySelectorAll('input')], i => num(i.value)); m.el.querySelector('#ri-tot').innerHTML = `Suma: <b class="${Math.abs(t - 100) < 0.6 ? 'pos' : 'neg'}">${fmtNum(t, 1)} %</b> (debería ser 100 %)`; };
    f.addEventListener('input', tot); tot();
    m.el.querySelector('[data-r=def]').onclick = async () => { await anGuardar('reparto_ideal', REPARTO_IDEAL); m.close(); render(); };
    f.onsubmit = async e => { e.preventDefault(); const v = { ...ideal }; f.querySelectorAll('input').forEach(i => { v[i.name] = num(i.value); }); await anGuardar('reparto_ideal', v); m.close(); toast('Reparto ideal guardado ✓', 'ok'); render(); };
  },
  'an-hijos-obj': () => {
    const c = anCfg('hijos_objetivo', { importe: 30000, fecha: '' });
    openForm({ title: 'Objetivo para los niños', fields: [{ name: 'importe', label: 'Cuánto queréis tener (€)', type: 'number', required: true }, { name: 'fecha', label: 'Para cuándo', type: 'date', required: true, hint: 'p. ej. cuando cumpla 18 años' }],
      values: c, onSubmit: async v => { await anGuardar('hijos_objetivo', { importe: num(v.importe), fecha: v.fecha }); render(); } });
  },
});
