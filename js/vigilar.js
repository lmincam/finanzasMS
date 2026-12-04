'use strict';
/* =====================================================================
   PRESUPUESTOS QUE VIGILAS (Inicio, debajo del resumen)
   ---------------------------------------------------------------------
   En vez de una tabla con todo (pienso al 100 %, hipoteca al 100 %…),
   eliges qué categorías o subcategorías quieres seguir de cerca. Para
   cada una: cuánto te queda, a qué ritmo vas y cuánto puedes gastar al
   día hasta el próximo cobro. La tabla completa sigue abajo, plegada.
   Guarda en ajustes 'bud_vigilar': [ids de categoría] (raíz = con sus subcategorías)
   Depende de: dashboard.js (budgetRows, renderBudgetCard), banco.js (ajV, ajGuardar)
   ===================================================================== */

const vigilados = () => { const v = typeof ajV === 'function' ? ajV('bud_vigilar') : null; return Array.isArray(v) ? v.filter(id => catById(id)) : []; };

/** Cifras de una categoría vigilada para el periodo que se está viendo. */
function datosVigilado(id, rowsAll, nM, months) {
  const c = catById(id); if (!c) return null;
  const r = rowsAll.find(x => x.catId === id && (c.parent_id ? x.lvl === 1 : x.lvl === 0));
  const color = c.color || (c.parent_id && (catById(c.parent_id) || {}).color) || '#94a3b8';
  const nombre = c.parent_id ? `${(catById(c.parent_id) || {}).nombre || ''} › ${c.nombre}` : c.nombre;
  const ids = r && r.ids ? r.ids : c.parent_id ? [c.id] : [c.id, ...childrenOf(c.id).map(x => x.id)];
  const bud = r ? r.bud : (num(c.presupuesto_mensual) > 0 ? num(c.presupuesto_mensual) : c.parent_id ? 0 : sum(childrenOf(c.id), 'presupuesto_mensual')) * nM;
  return { c, id, nombre, corto: c.nombre, padre: c.parent_id ? (catById(c.parent_id) || {}).nombre : '', color, ids, spent: r ? r.spent : 0, pend: r ? r.pend || 0 : 0, bud: round2(bud || 0),
    anual: r && r.anual, anio: r && r.anio, periodo: r && r.periodo, desde: r && r.desde };
}

/** Ritmo del mes en curso: días que han pasado y que quedan hasta el próximo cobro. */
function ritmoPeriodo(months) {
  if (months.length !== 1 || months[0] !== mesActual()) return null;
  const R = rangoCiclo(months[0]), hoy = todayISO();
  const total = diasEntre(R.ini, R.fin) + 1, pasados = Math.min(total, Math.max(1, diasEntre(R.ini, hoy) + 1));
  return { total, pasados, quedan: Math.max(0, total - pasados), frac: pasados / total };
}

function tarjetaVigilado(x, rit) {
  const queda = round2(x.bud - x.spent), pc = x.bud > 0 ? x.spent / x.bud : null;
  const ritmoOk = !rit || x.anual || x.periodo;
  const proy = !ritmoOk && x.bud > 0 && rit.frac < 0.97 ? x.spent / rit.frac : null;
  const est = !x.bud ? 'nb' : queda < -0.005 ? 'mal' : proy !== null && proy > x.bud * 1.03 ? 'ojo' : 'ok';
  const grande = !x.bud ? fmtEUR(x.spent) : queda >= 0 ? fmtEUR(queda) : fmtEUR(-queda);
  const etiqueta = !x.bud ? 'gastado' : queda >= 0 ? (rit ? 'te quedan' : 'sobraron') : (rit ? 'te has pasado' : 'te pasaste');
  let pie = '';
  if (!x.bud) pie = `Sin presupuesto. Ponlo en Categorías para saber cuánto te queda.`;
  else if (x.anual) pie = `Presupuesto anual · gastado en ${x.anio}`;
  else if (x.periodo) pie = `Presupuesto de ${x.periodo} meses (${ymLabel(x.desde, true)} – ${ymLabel(addMonths(x.desde, x.periodo - 1), true)})`;
  else if (rit && queda > 0 && rit.quedan > 0) pie = `Puedes gastar <b>${fmtEUR(queda / rit.quedan)}</b> al día durante ${rit.quedan} día${rit.quedan > 1 ? 's' : ''}`;
  else if (rit && queda > 0) pie = 'Último día del mes';
  else if (rit && queda <= 0) pie = 'Ya no queda presupuesto este mes';
  const aviso = est === 'ojo' ? `<div class="vg-av">${icono('alert', 'i-s')} A este ritmo acabarás en ${fmtEUR(proy, 0)}</div>` : '';
  const marca = rit && !x.anual && !x.periodo && x.bud > 0 ? `<i class="vg-hoy" style="left:${Math.round(rit.frac * 100)}%" title="Hoy: ${Math.round(rit.frac * 100)} % del mes"></i>` : '';
  return `<button class="vg-t vg-${est}" style="--cc:${esc(x.color)}" data-action="bud-ver" data-ids="${esc(x.ids.join(','))}" data-anual="${x.anual ? x.anio : ''}" data-desde="${x.periodo ? x.desde : ''}" data-nombre="${esc(x.nombre)}" data-spent="${round2(x.spent)}" title="Ver sus movimientos">
    <div class="vg-h"><i class="vg-dot"></i><span class="vg-n">${x.padre ? `<small>${esc(x.padre)} ›</small>` : ''}${esc(x.corto)}</span></div>
    <div class="vg-big"><b class="num">${grande}</b><span>${etiqueta}</span></div>
    <div class="vg-bar"><span style="width:${Math.min(100, Math.round((pc || 0) * 100))}%"></span>${marca}</div>
    <div class="vg-sub num">${fmtEUR(x.spent, 0)}${x.bud ? ` de ${fmtEUR(x.bud, 0)}` : ''}${x.pend > 0.01 ? ` · ↩ ${fmtEUR(x.pend, 0)} por cobrar` : ''}</div>
    ${aviso}<div class="vg-pie">${pie}</div></button>`;
}

/** Tarjeta de Inicio: lo que vigilas arriba y, plegada, la tabla con todos los presupuestos. */
function renderVigilados(rows, rowsAll, nM, months, totBud, totSpent) {
  const ids = vigilados(), rit = ritmoPeriodo(months);
  const xs = ids.map(id => datosVigilado(id, rowsAll, nM, months)).filter(Boolean);
  const sub = rit ? `${ymLabel(months[0])} · ${rit.quedan ? `quedan ${rit.quedan} día${rit.quedan === 1 ? '' : 's'} para el próximo cobro` : 'último día del mes'}` : months.length > 1 ? `${ymLabel(months[0], true)} – ${ymLabel(months[months.length - 1], true)}` : ymLabel(months[0]);
  // Sugerencias para empezar: gastos variables con presupuesto (lo fijo al 100 % no aporta nada)
  const sugeridas = !xs.length ? rowsAll.filter(r => r.bud > 0 && r.spent > 0.005 && !r.fijo && !r.anual && !r.periodo && r.catId && !(r.lvl === 0 && r.conHijos && !r.own)).sort((a, b) => b.spent - a.spent).slice(0, 6) : [];
  const cuerpo = xs.length ? `<div class="vg-grid">${xs.map(x => tarjetaVigilado(x, rit)).join('')}</div>`
    : `<div class="vg-vacio"><p>Elige las categorías que quieres seguir de cerca (comida a domicilio, ocio, ropa…). Para cada una verás cuánto te queda y cuánto puedes gastar al día hasta el próximo cobro.</p>
      ${sugeridas.length ? `<div class="vg-sug">${sugeridas.map(r => `<button class="vg-chip" data-action="vg-add" data-id="${r.catId}"><i style="background:${esc(r.color)}"></i>+ ${esc(r.padre && r.lvl ? r.padre + ' › ' + r.nombre : r.nombre)}</button>`).join('')}</div>` : ''}
      <button class="btn primary" data-action="vg-elegir">Elegir qué vigilar</button></div>`;
  const abierta = !!S.budTabla;
  return `<div class="card vg-card">
    <div class="card-head"><div><h3>${icono('target', 'i-s')} Presupuestos que vigilas <button class="info-btn" data-action="kpi-info" data-k="presupuesto" title="¿Qué significa?">ⓘ</button></h3><span class="sub">${sub}</span></div>
      ${xs.length ? `<button class="btn sm" data-action="vg-elegir">${icono('sliders', 'i-s')} Elegir</button>` : ''}</div>
    ${cuerpo}
    <details class="vg-todos" ${abierta ? 'open' : ''}><summary><span>Todos los presupuestos</span><small class="num">${fmtEUR(totSpent, 0)} de ${fmtEUR(totBud, 0)}</small><span class="iv-pd-ch" aria-hidden="true">›</span></summary>
      <div class="vg-tabla">${renderBudgetCard(rows, nM, totBud, totSpent)}</div></details>
  </div>`;
}

/* ---------- Elegir qué vigilar ---------- */
function elegirVigilados() {
  const sel = new Set(vigilados());
  const roots = S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id).sort(byOrden);
  const pres = c => { if (num(c.presupuesto_mensual) > 0) return `${fmtEUR(num(c.presupuesto_mensual), 0)}/mes`; if (presAnual(c)) return `${fmtEUR(presAnual(c), 0)}/año`;
    const h = c.parent_id ? 0 : sum(childrenOf(c.id), 'presupuesto_mensual'); return h > 0 ? `${fmtEUR(h, 0)}/mes <small>(suma)</small>` : ''; };
  const fila = (c, sub) => `<label class="vg-op${sub ? ' sub' : ''}"><input type="checkbox" value="${c.id}" ${sel.has(c.id) ? 'checked' : ''}><i style="background:${esc(c.color || (c.parent_id && (catById(c.parent_id) || {}).color) || '#94a3b8')}"></i><span>${esc(c.nombre)}${!sub && childrenOf(c.id).length ? ' <small>(toda la categoría)</small>' : ''}</span><em>${pres(c) || '<span class="muted">sin presupuesto</span>'}</em></label>`;
  const md = modal(`<div class="vg-el"><h3>${icono('target', 'i-s')} ¿Qué quieres vigilar?</h3>
    <p class="small muted">Marca las categorías o subcategorías que quieres tener a la vista en Inicio. Lo fijo (hipoteca, pienso, seguros…) no hace falta: siempre llega al 100 %.</p>
    <input type="search" class="vg-q" placeholder="Buscar categoría…">
    <div class="vg-list">${roots.map(r => `<div class="vg-grp">${fila(r)}${childrenOf(r.id).sort(byOrden).map(c => fila(c, true)).join('')}</div>`).join('')}</div>
    <div class="actions"><span class="vg-cnt small muted"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn primary vg-save">Guardar</button></div></div>`);
  md.el.classList.add('modal-wide');
  const cnt = () => { const n = md.el.querySelectorAll('.vg-list input:checked').length; md.el.querySelector('.vg-cnt').textContent = n ? `${n} elegida${n > 1 ? 's' : ''}` : ''; };
  cnt(); md.el.querySelector('.vg-list').addEventListener('change', cnt);
  md.el.querySelector('.vg-q').addEventListener('input', e => {
    const q = normText(e.target.value);
    md.el.querySelectorAll('.vg-grp').forEach(g => { let alguno = false; g.querySelectorAll('.vg-op').forEach((o, i) => { const ok = !q || normText(o.textContent).includes(q); o.hidden = !ok && !(i === 0 && [...g.querySelectorAll('.vg-op.sub')].some(s => normText(s.textContent).includes(q))); alguno = alguno || !o.hidden; }); g.hidden = !alguno; });
  });
  md.el.querySelector('[data-close]').addEventListener('click', md.close);
  md.el.querySelector('.vg-save').addEventListener('click', async e => {
    const ids = [...md.el.querySelectorAll('.vg-list input:checked')].map(i => i.value);
    const r = await withSaving(e.currentTarget, () => ajGuardar('bud_vigilar', ids), ids.length ? 'Guardado ✓' : 'Sin categorías vigiladas');
    if (r !== FAIL) { md.close(); render(); }
  });
}

Object.assign(Actions, {
  'vg-elegir': () => elegirVigilados(),
  'vg-add': async el => { const ids = [...vigilados(), el.dataset.id]; const r = await withSaving(el, () => ajGuardar('bud_vigilar', [...new Set(ids)])); if (r !== FAIL) render(); }
});
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('vg-todos')) S.budTabla = e.target.open; }, true);
