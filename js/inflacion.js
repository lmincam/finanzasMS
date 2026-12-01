'use strict';
/* =====================================================================
   Inicio › Análisis › Mi inflación
   ---------------------------------------------------------------------
   Cuánto os ha subido la vida con vuestros gastos reales frente al IPC:
   · Vuestro IPC: el IPC del INE de cada grupo de gasto (alimentos, vivienda,
     transporte…) ponderado con lo que de verdad gastáis en cada uno, en vez
     de con la cesta media de España. Es lo que hace la calculadora del INE.
   · Vuestro gasto: lo gastado en los últimos meses frente a los mismos meses
     del año anterior (precio y cantidad juntos), grupo a grupo.
   El IPC lo descarga la tarea de GitHub (scripts/ipc.mjs) en ajustes.ipc.
   Sin ella, se puede escribir a mano el IPC general.
   Hipoteca, préstamos e impuestos no cuentan: el IPC tampoco los incluye.
   Depende de: calculos.js, analisis.js, graficos.js
   ===================================================================== */

const GRUPOS_IPC = {
  alimentos: 'Alimentación', alcohol: 'Bebidas alcohólicas y tabaco', vestido: 'Ropa y calzado', vivienda: 'Vivienda y suministros', hogar: 'Muebles y hogar',
  sanidad: 'Salud', transporte: 'Transporte', comunicaciones: 'Comunicaciones', ocio: 'Ocio y cultura', ensenanza: 'Educación', restaurantes: 'Restaurantes y hoteles',
  seguros: 'Seguros', otros: 'Otros (cuidado personal…)', general: 'Sin grupo claro (IPC general)'
};
/** Palabras de la categoría → grupo del IPC. null = no es consumo (hipoteca, préstamos, impuestos, ahorro). Se mira antes la subcategoría. */
const REGLAS_IPC = [
  [null, /hipoteca|prestamo|deuda|amortiza|impuesto|hacienda|irpf|ibi\b|ahorro|inversion|traspaso|multa/],
  ['restaurantes', /restaura|bar(es)?\b|cafeter|comida a domicilio|domicilio|delivery|glovo|just eat|hotel|alojamiento|comer fuera/],
  ['alcohol', /tabaco|alcohol|vino|cerveza/],
  ['alimentos', /supermerc|aliment|comida|super\b|fruter|carnicer|pescader|panader|mercadona|mercado\b|compra (del|de|en el) super/],
  ['vestido', /ropa|calzado|vestido|zapat/],
  ['seguros', /seguro/],
  ['vivienda', /luz|electric|gas\b|agua|suministr|comunidad|alquiler|vivienda|calefac|basura/],
  ['comunicaciones', /internet|fibra|movil|telefon|comunicac/],
  ['transporte', /transporte|coche|gasolin|combust|carbur|diesel|parking|aparcamiento|peaje|taller|itv|tren|autobus|bus\b|taxi|metro|vehicul|moto|autocaravana|neumatic|uber|cabify|vuelo/],
  ['sanidad', /salud|sanidad|farmac|medic|dentist|optica|fisio|hospital|clinica/],
  ['ensenanza', /educac|formaci|guarder|colegio|escuela|ensenanza|curso|academia|universidad/],
  ['ocio', /ocio|cultura|deporte|gimnas|suscrip|libro|cine|jugue|viaje|vacacion|streaming|musica|teatro|concierto/],
  ['hogar', /hogar|mueble|electrodom|limpieza|bricolaje|decorac|menaje|ferreter/],
  ['otros', /cuidado personal|peluquer|cosmet|higiene|panal|bebe|regalo|mascota|veterinar|donacion|otros/]
];
function grupoDeTexto(t) { const n = normText(t); for (const [g, re] of REGLAS_IPC) if (re.test(n)) return { g }; return null; }
/** Grupo del IPC de una categoría (undefined si no aplica ninguno → «general»; null → no es consumo). */
function grupoIPC(cat) {
  if (!cat) return 'general';
  const sub = grupoDeTexto(cat.nombre); if (sub) return sub.g;
  const r = rootOf(cat); if (r && r !== cat) { const x = grupoDeTexto(r.nombre); if (x) return x.g; }
  return 'general';
}

/** Datos del IPC: { ultimo, series, manual } (series del INE o el valor escrito a mano). */
function datosIPC() {
  const d = anCfg('ipc', null), man = anCfg('ipc_manual', null);
  if (d && d.series && d.series.general && Object.keys(d.series.general).length) return { ...d, manual: false };
  if (man && isFinite(num(man.general)) && man.general !== '') return { ultimo: man.mes || ymOf(todayISO()), series: { general: { [man.mes || ymOf(todayISO())]: num(man.general) } }, manual: true };
  return null;
}
const ipcGrupo = (D, g, ym) => { const s = (D.series[g] || {})[ym]; return s !== undefined ? num(s) : num((D.series.general || {})[ym]); };

/** Gasto de consumo por grupo del IPC en unos meses: { porGrupo: { g: € }, total }. */
function gastoPorGrupo(months) {
  const set = new Set(months), por = {}, memo = new Map(); let total = 0;
  for (const m of S.movimientos) {
    if (m.tipo !== 'gasto' || !set.has(mesDe(m))) continue;
    const c = catById(m.categoria_id); let g = memo.get(c); if (g === undefined) { g = grupoIPC(c); memo.set(c, g); }
    if (g === null) continue;
    const v = -num(m.importe); por[g] = (por[g] || 0) + v; total += v;
  }
  return { porGrupo: por, total };
}

/** Todo el cálculo: cesta, IPC personal, comparación de gasto año contra año. */
function inflacionPersonal() {
  const D = datosIPC(), ms = mesesCerrados(12);
  if (!ms.length) return { D, vacio: true };
  const cesta = gastoPorGrupo(ms), grupos = Object.entries(cesta.porGrupo).filter(([, v]) => v > 0.5);
  const tot = sum(grupos, x => x[1]);
  const pesos = Object.fromEntries(grupos.map(([g, v]) => [g, v / tot]));
  let personal = null, general = null, serie = [];
  if (D) {
    general = num(D.series.general[D.ultimo]);
    personal = sum(Object.entries(pesos), ([g, w]) => w * ipcGrupo(D, g, D.ultimo));
    const meses = Object.keys(D.series.general).sort().slice(-24);
    serie = meses.map(ym => ({ ym, general: num(D.series.general[ym]), personal: D.manual ? null : sum(Object.entries(pesos), ([g, w]) => w * ipcGrupo(D, g, ym)) }));
  }
  // Gasto real: meses cerrados que tienen su mismo mes del año anterior con movimientos
  const conPrev = ms.filter(ym => periodStats([addMonths(ym, -12)]).movs.some(m => m.tipo === 'gasto'));
  let gasto = null;
  if (conPrev.length) {
    const a = gastoPorGrupo(conPrev), b = gastoPorGrupo(conPrev.map(ym => addMonths(ym, -12)));
    gasto = { meses: conPrev, a, b, var: b.total > 0 ? a.total / b.total - 1 : null };
  }
  const filas = Object.keys({ ...pesos, ...(gasto ? gasto.b.porGrupo : {}) }).map(g => ({
    g, n: GRUPOS_IPC[g] || g, peso: pesos[g] || 0, eurMes: (cesta.porGrupo[g] || 0) / ms.length,
    ipc: D && !D.manual ? ipcGrupo(D, g, D.ultimo) : null,
    tuVar: gasto && gasto.b.porGrupo[g] > 5 ? (gasto.a.porGrupo[g] || 0) / gasto.b.porGrupo[g] - 1 : null
  })).filter(f => f.peso > 0.001 || f.tuVar !== null).sort((x, y) => y.peso - x.peso);
  return { D, ms, cesta, pesos, personal, general, serie, gasto, filas, anual: cesta.total / ms.length * 12 };
}

function seccionInflacion() {
  const I = inflacionPersonal(), D = I.D;
  if (I.vacio) return '<div class="card"><div class="empty">Aún no hay meses cerrados con ingresos para calcular vuestra cesta de gasto.</div></div>';
  const pctS = v => v === null || !isFinite(v) ? '—' : `${v > 0 ? '+' : ''}${fmtNum(v, 1)} %`;
  const extra = I.personal !== null ? I.anual * I.personal / 100 : null;
  const sinIPC = !D ? `<div class="banner amber" style="margin-bottom:10px">Falta el IPC del INE. Lánzalo una vez en GitHub (<b>Actions › IPC (INE) › Run workflow</b>; luego se actualiza solo cada semana) o escríbelo a mano. <button class="btn sm" data-action="ipc-manual">Escribir el IPC</button></div>` : '';
  const top = `<div class="card infl-top">${sinIPC}
    <div class="infl-ks">
      <div class="infl-k main"><span>Vuestra inflación</span><b class="${I.personal !== null && I.general !== null ? (I.personal > I.general + 0.05 ? 'neg' : I.personal < I.general - 0.05 ? 'pos' : '') : ''}">${pctS(I.personal)}</b><small>${D ? (D.manual ? 'con el IPC general escrito a mano' : `precios de ${ymLabel(D.ultimo)} con vuestra cesta`) : 'falta el IPC'}</small></div>
      <div class="infl-k"><span>IPC oficial</span><b>${pctS(I.general)}</b><small>${D ? `${ymLabel(D.ultimo)} · ${D.manual ? 'a mano' : 'INE'}` : '—'}</small></div>
      <div class="infl-k"><span>Vuestro gasto</span><b class="${I.gasto && I.gasto.var !== null ? (I.gasto.var > 0 ? 'neg' : 'pos') : ''}">${I.gasto && I.gasto.var !== null ? pctS(I.gasto.var * 100) : '—'}</b><small>${I.gasto ? `${I.gasto.meses.length === 1 ? ymLabel(I.gasto.meses[0]) : `${I.gasto.meses.length} meses`} frente al año anterior` : 'hace falta historial de hace un año'}</small></div>
    </div>
    ${extra !== null ? `<div class="infl-concl">${I.personal >= 0 ? `Con lo que gastáis (${fmtEUR(I.anual, 0)} al año en consumo), la subida de precios os cuesta unos <b>${fmtEUR(extra, 0)} más al año</b>` : `Los precios de vuestra cesta han bajado: unos <b>${fmtEUR(-extra, 0)} menos al año</b>`}${I.general !== null && !D.manual ? `${Math.abs(I.personal - I.general) < 0.05 ? ', igual que la media.' : I.personal > I.general ? `, más que la media: lo que más compráis ha subido más que el IPC.` : `, menos que la media: lo que más compráis ha subido menos que el IPC.`}` : '.'}${I.gasto && I.gasto.var !== null && I.personal !== null ? ` Vuestro gasto ha cambiado un ${pctS(I.gasto.var * 100)}: ${Math.abs(I.gasto.var * 100 - I.personal) < 1 ? 'casi todo por precios.' : I.gasto.var * 100 > I.personal ? `${fmtNum(I.gasto.var * 100 - I.personal, 1)} puntos más que los precios, así que también consumís más.` : `${fmtNum(I.personal - I.gasto.var * 100, 1)} puntos menos que los precios: estáis consumiendo menos.`}` : ''}</div>` : ''}
    ${D && D.manual ? `<div class="small muted" style="margin-top:6px"><button class="btn sm ghost" data-action="ipc-manual">Cambiar el IPC escrito a mano</button></div>` : ''}</div>`;
  const filas = I.filas.map(f => `<tr><td>${esc(f.n)}</td><td class="right num">${fmtPct(f.peso, 0)}<small class="muted"> · ${fmtEUR(f.eurMes, 0)}/mes</small></td>
    <td class="right num">${f.ipc === null ? '—' : pctS(f.ipc)}</td><td class="right num ${f.tuVar === null ? '' : f.tuVar > 0 ? 'neg' : 'pos'}">${f.tuVar === null ? '—' : pctS(f.tuVar * 100)}</td></tr>`).join('');
  const tabla = `<div class="card"><div class="card-head"><div><h3>Vuestra cesta frente a los precios</h3><div class="small muted">Peso = parte de vuestro consumo en ${periodLabel(I.ms)}</div></div></div>
    <div class="tbl-wrap"><table class="tbl infl-tbl"><thead><tr><th>Grupo</th><th class="right">Peso</th><th class="right">IPC del grupo</th><th class="right">Vuestro gasto</th></tr></thead><tbody>${filas}</tbody></table></div>
    <div class="small muted" style="margin-top:8px">«IPC del grupo» = cuánto han subido los precios en un año según el INE. «Vuestro gasto» = lo gastado frente a los mismos meses del año anterior (mezcla precio y cantidad). No cuentan hipoteca, préstamos ni impuestos, igual que en el IPC. Las categorías se asignan a cada grupo por su nombre.</div></div>`;
  const graf = I.serie.length > 1 && !D.manual ? `<div class="card"><div class="card-head"><h3>Vuestro IPC mes a mes</h3><span class="sub">Con vuestra cesta actual</span></div><div class="chart-box"><canvas id="ch-infl"></canvas></div></div>` : '';
  S._infl = I;
  return top + graf + tabla;
}
/** El gráfico se dibuja tras pintar la pestaña. */
function graficoInflacion() {
  const I = S._infl; if (!I || !I.serie || I.serie.length < 2 || !document.getElementById('ch-infl')) return;
  mkChart('ch-infl', { type: 'line', data: { labels: I.serie.map(x => ymLabel(x.ym, true)), datasets: [
    { label: 'Vuestro IPC', data: I.serie.map(x => x.personal === null ? null : Math.round(x.personal * 100) / 100), borderColor: '#7c3aed', backgroundColor: '#7c3aed', tension: .3, pointRadius: 2, borderWidth: 2.5 },
    { label: 'IPC oficial', data: I.serie.map(x => x.general), borderColor: '#94a3b8', backgroundColor: '#94a3b8', borderDash: [5, 4], tension: .3, pointRadius: 0, borderWidth: 2 }] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { y: { ticks: { callback: v => fmtNum(v, 1) + ' %' }, grid: { color: () => Tema.rejilla() } }, x: { grid: { display: false } } },
      plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmtNum(c.parsed.y, 1)} %` } } } } });
}

Object.assign(Actions, {
  'ipc-manual': () => {
    const v = anCfg('ipc_manual', { general: '', mes: ymOf(todayISO()) });
    openForm({ title: 'IPC general (a mano)', intro: '<div class="small muted" style="margin-bottom:8px">La tasa anual del último IPC publicado por el INE (p. ej. 2,9). Si la tarea de GitHub descarga el IPC, se usa ese en su lugar.</div>',
      fields: [{ name: 'general', label: 'IPC general, variación anual (%)', type: 'number', required: true }, { name: 'mes', label: 'Mes del dato', type: 'month' }], values: v,
      onSubmit: async x => { await anGuardar('ipc_manual', { general: num(x.general), mes: x.mes || ymOf(todayISO()) }); } });
  }
});
