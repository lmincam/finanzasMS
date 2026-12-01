'use strict';
/* =====================================================================
   ETIQUETAS DE MOVIMIENTOS
   ---------------------------------------------------------------------
   Etiquetas libres en cada movimiento (vacaciones, bautizo, coche…),
   independientes de la categoría: un gasto de «Restaurantes» puede llevar
   la etiqueta «vacaciones verano». Se guardan en movimientos.etiquetas (text[]).
   · Editar movimiento: campo «Etiquetas» con las ya usadas para tocar y añadir.
   · Inicio: recuadro con lo gastado por etiqueta en el periodo elegido.
   · Vehículos: la etiqueta de cada vehículo reparte repostajes y otros gastos (vehiculos.js).
   Depende de: calculos.js, ui.js, cuentas.js
   ===================================================================== */

/** Normaliza una etiqueta: sin #, sin espacios sobrantes y en minúsculas (se conservan las tildes para mostrarla). */
const limpiarEtq = t => String(t || '').replace(/^#+/, '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 40);
/** Texto escrito por el usuario («vacaciones, #coche, bautizo») → lista sin repetidos. */
function parseEtiquetas(txt) {
  const out = [], vistos = new Set();
  for (const p of String(txt || '').split(/[,;#\n]+/)) { const t = limpiarEtq(p); const k = normText(t); if (t && !vistos.has(k)) { vistos.add(k); out.push(t); } }
  return out;
}
const etiquetasDe = m => Array.isArray(m && m.etiquetas) ? m.etiquetas.filter(Boolean) : [];
const tieneEtiqueta = (m, t) => { const k = normText(limpiarEtq(t)); return !!k && etiquetasDe(m).some(x => normText(x) === k); };
/** Etiquetas usadas, de la más reciente a la más antigua: [{ t, n }]. */
function todasEtiquetas() {
  const mapa = new Map();
  for (const m of S.movimientos) for (const t of etiquetasDe(m)) {
    const k = normText(t), o = mapa.get(k) || { t, n: 0, ult: '' }; o.n++; if (m.fecha > o.ult) o.ult = m.fecha; mapa.set(k, o);
  }
  return [...mapa.values()].sort((a, b) => (a.ult < b.ult ? 1 : a.ult > b.ult ? -1 : b.n - a.n));
}
/** Lo devuelto (Bizum…) de un gasto: se descuenta para contar solo lo que de verdad pagasteis. */
function devueltoDeGasto(m) { return sum(S.movimientos.filter(x => x.reembolso_de === m.id && num(x.importe) > 0), 'importe'); }

/** Resumen por etiqueta de los meses dados: [{ t, gasto, ingreso, n, movs }] ordenado por gasto. */
function resumenEtiquetas(months) {
  const set = new Set(months), mapa = new Map();
  for (const m of S.movimientos) {
    const ts = etiquetasDe(m); if (!ts.length || m.tipo === 'transferencia' || !set.has(mesDe(m))) continue;
    if (m.reembolso_de) continue;   // la devolución ya se descuenta de su gasto
    for (const t of ts) {
      const k = normText(t), o = mapa.get(k) || { t, gasto: 0, ingreso: 0, n: 0, movs: [] };
      const imp = num(m.importe);
      if (m.tipo === 'gasto') o.gasto += -imp - (imp < 0 ? devueltoDeGasto(m) : 0); else o.ingreso += imp;
      o.n++; o.movs.push(m); mapa.set(k, o);
    }
  }
  return [...mapa.values()].map(o => ({ ...o, gasto: round2(o.gasto), ingreso: round2(o.ingreso) }))
    .sort((a, b) => b.gasto - a.gasto || b.ingreso - a.ingreso);
}

/** Recuadro de Inicio: lo gastado por etiqueta en el periodo. Vacío si no hay etiquetas en esos meses. */
function renderEtiquetasCard(months) {
  if (!S.v13) return '';
  const L = resumenEtiquetas(months); if (!L.length) return '';
  const max = Math.max(...L.map(o => Math.max(o.gasto, o.ingreso)), 1), vis = S.etqTodas ? L : L.slice(0, 6);
  return `<div class="card etq-card"><div class="card-head"><h3>🏷 Etiquetas</h3><span class="sub">${months.length === 1 ? ymLabel(months[0]) : periodLabel(months)}</span></div>
    <div class="co-list">${vis.map(o => `<div class="co-row clickable" data-action="etq-ver" data-t="${esc(o.t)}" role="button" tabindex="0">
      <div class="co-m"><div class="co-t"><b>#${esc(o.t)}</b><span class="${o.gasto > 0.005 ? '' : 'pos'}">${o.gasto > 0.005 ? fmtEUR(o.gasto) : '+' + fmtEUR(o.ingreso)}</span></div>
      <div class="co-bar"><span style="width:${(Math.max(o.gasto, o.ingreso) / max * 100).toFixed(1)}%;${o.gasto > 0.005 ? '' : 'background:#16a34a'}"></span></div>
      <div class="co-d">${o.n} movimiento${o.n === 1 ? '' : 's'}${o.gasto > 0.005 && o.ingreso > 0.005 ? ` · +${fmtEUR(o.ingreso)} de ingresos` : ''}</div></div></div>`).join('')}</div>
    ${L.length > 6 ? `<div style="text-align:center;margin-top:8px"><button class="btn sm ghost" data-action="etq-todas">${S.etqTodas ? 'Ver menos' : `Ver las ${L.length}`}</button></div>` : ''}</div>`;
}

/** Lista de movimientos de una etiqueta (en el periodo de Inicio o en todos los meses). */
function abrirEtiqueta(t, months) {
  const pinta = todos => {
    const set = new Set(months || []), lista = S.movimientos.filter(m => tieneEtiqueta(m, t) && (todos || !months || set.has(mesDe(m))))
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    const gasto = sum(lista.filter(m => m.tipo === 'gasto' && !m.reembolso_de), m => -num(m.importe) - (num(m.importe) < 0 ? devueltoDeGasto(m) : 0));
    return `<h3>#${esc(t)}</h3><div class="small muted" style="margin-bottom:10px">${todos || !months ? 'Todos los meses' : periodLabel(months)} · ${lista.length} movimiento${lista.length === 1 ? '' : 's'} · <b class="neg">${fmtEUR(gasto)}</b> de gasto</div>
      ${months ? `<div class="seg" style="margin-bottom:10px"><button type="button" data-etq-r="p" class="${todos ? '' : 'active'}">Este periodo</button><button type="button" data-etq-r="t" class="${todos ? 'active' : ''}">Todos los meses</button></div>` : ''}
      <div class="mv-list">${lista.map(movRow).join('') || '<div class="empty">Sin movimientos</div>'}</div>
      <div class="actions" style="margin-top:12px"><button class="btn ghost" data-etq-ren>Renombrar etiqueta</button><button class="btn primary" data-close>Cerrar</button></div>`;
  };
  const md = modal(`<div data-etq-cont>${pinta(false)}</div>`), cont = md.el.querySelector('[data-etq-cont]');
  md.el.addEventListener('click', e => {
    const r = e.target.closest('[data-etq-r]'); if (r) { cont.innerHTML = pinta(r.dataset.etqR === 't'); return; }
    if (e.target.closest('[data-etq-ren]')) { md.close(); renombrarEtiqueta(t); return; }
    if (e.target.closest('[data-close]') || (e.target.closest('.mv') && !e.target.closest('.mv-more'))) md.close();
  });
}
async function renombrarEtiqueta(t) {
  openForm({ title: `Renombrar #${t}`, fields: [{ name: 'nueva', label: 'Nuevo nombre', required: true, hint: 'Si ya existe otra etiqueta con ese nombre, se juntan.' }], values: { nueva: t },
    onSubmit: async v => {
      const nueva = limpiarEtq(v.nueva); if (!nueva) throw new Error('Escribe un nombre');
      const afect = S.movimientos.filter(m => tieneEtiqueta(m, t));
      for (const m of afect) {
        const lista = parseEtiquetas(etiquetasDe(m).map(x => normText(x) === normText(t) ? nueva : x).join(','));
        await DB.update('movimientos', m.id, { etiquetas: lista }); m.etiquetas = lista;
      }
      toast(`${afect.length} movimiento(s) actualizados ✓`, 'ok');
    } });
}

/** Campo de etiquetas en un formulario: texto + las ya usadas para tocar. */
function montarCampoEtiquetas(form) {
  const inp = form.elements.etiquetas; if (!inp) return;
  const box = document.createElement('div'); box.className = 'etq-sug';
  const pinta = () => {
    const act = new Set(parseEtiquetas(inp.value).map(normText)), sug = todasEtiquetas().slice(0, 14);
    box.innerHTML = sug.map(o => `<button type="button" class="etq-chip ${act.has(normText(o.t)) ? 'on' : ''}" data-t="${esc(o.t)}">#${esc(o.t)}</button>`).join('');
  };
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const lista = parseEtiquetas(inp.value), k = normText(b.dataset.t), i = lista.findIndex(x => normText(x) === k);
    if (i >= 0) lista.splice(i, 1); else lista.push(b.dataset.t);
    inp.value = lista.join(', '); pinta();
  });
  inp.addEventListener('input', pinta);
  inp.parentElement.appendChild(box); pinta();
}
/** Campo para openForm (solo si la base de datos ya tiene la columna). */
const campoEtiquetas = () => S.v13 ? [{ name: 'etiquetas', label: 'Etiquetas', full: true, ph: 'vacaciones, coche, bautizo…', hint: 'Separadas por comas. Sirven para sumar gastos de cosas concretas aunque sean de categorías distintas.' }] : [];

Object.assign(Actions, {
  'etq-ver': el => abrirEtiqueta(el.dataset.t, typeof periodMonths === 'function' && S.tab === 'dashboard' ? periodMonths() : null),
  'etq-todas': () => { S.etqTodas = !S.etqTodas; render(); },
  'mov-etiquetas': el => {
    const m = S.movimientos.find(x => x.id === el.dataset.id); if (!m) return;
    if (!S.v13) { toast('Ejecuta el SQL actualizado (bloque 18) para activar las etiquetas', 'warn', 5000); return; }
    openForm({ title: 'Etiquetas', intro: `<div class="small muted" style="margin-bottom:8px">${esc(m.concepto || '')} · ${fmtDate(m.fecha)} · ${signed(num(m.importe))}</div>`, fields: campoEtiquetas(), values: { etiquetas: etiquetasDe(m).join(', ') },
      onMount: form => montarCampoEtiquetas(form),
      onSubmit: async v => { const lista = parseEtiquetas(v.etiquetas); await DB.update('movimientos', m.id, { etiquetas: lista.length ? lista : null }); m.etiquetas = lista.length ? lista : null; } });
  }
});
