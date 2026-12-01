'use strict';
/* =====================================================================
   DIVIDIR UN MOVIMIENTO EN VARIAS CATEGORÍAS
   ---------------------------------------------------------------------
   Un cargo de 100 € que en realidad son 70 € de bares y 30 € de educación:
   el movimiento se parte en varios con la misma fecha, cuenta y concepto,
   cada uno con su importe y su categoría. La suma sigue siendo la del
   banco, así que el saldo no cambia. Todas las partes comparten una marca
   (hash_import «…~parteN», o «split|<id>» si el original no venía del
   banco) para que la sincronización reconozca el cargo original por la
   suma de sus partes y no lo vuelva a importar (gruposDivididos).
   ===================================================================== */

/** Clave de grupo de un movimiento dividido (null si no es parte de ninguno). Vale también para divisiones antiguas sin marca. */
function claveDivision(m) {
  const h = String(m.hash_import || '');
  if (/~parte\d+$/.test(h)) return 'h:' + h.replace(/~parte\d+$/, '');
  if (h.startsWith('split|')) return 'h:' + h;
  if (/✂️ Parte de /.test(m.notas || '')) return `n:${m.cuenta_id}|${m.fecha}|${normText(m.concepto || '')}`;
  return null;
}
/** Movimientos divididos agrupados: [{ cuenta_id, fecha, total, ids }] (solo grupos de 2 o más partes). */
function gruposDivididos(movs) {
  const G = new Map(), porHash = new Map();
  for (const m of movs) { const h = String(m.hash_import || ''); if (h) porHash.set(h, m); }
  for (const m of movs) {
    let k = claveDivision(m);
    if (!k && m.hash_import && porHash.has(m.hash_import + '~parte2')) k = 'h:' + m.hash_import;   // el original, que conserva la marca sin «~parte»
    if (!k) continue;
    const g = G.get(k) || { cuenta_id: m.cuenta_id, fecha: m.fecha, total: 0, ids: [] };
    g.total = round2(g.total + num(m.importe)); g.ids.push(m.id); if (m.fecha < g.fecha) g.fecha = m.fecha; G.set(k, g);
  }
  return [...G.values()].filter(g => g.ids.length > 1);
}
/* =====================================================================
   ===================================================================== */

function abrirDividir(m) {
  const total = round2(num(m.importe)), signo = total < 0 ? -1 : 1, tipo = total < 0 ? 'gasto' : 'ingreso', abs = Math.abs(total);
  const otra = m.tipo === 'transferencia' && m.transfer_id ? S.movimientos.find(x => x.transfer_id === m.transfer_id && x.id !== m.id) : null;
  const fila = (imp, cat) => `<div class="dv-fila"><input type="number" class="dv-imp" step="0.01" min="0" inputmode="decimal" value="${imp ? imp.toFixed(2) : ''}" placeholder="0,00">
    <select class="dv-cat">${catOpts(tipo, cat || '', '— Elegir categoría —')}</select><button type="button" class="mini dv-quitar" title="Quitar">✕</button></div>`;
  const md = modal(`<h3 style="margin-bottom:4px">✂️ Dividir en varias categorías</h3>
    <div class="small muted" style="margin-bottom:10px">${esc(m.concepto || '—')} · ${fmtDate(m.fecha)} · <b class="${total < 0 ? 'neg' : 'pos'}">${signed(total)}</b></div>
    ${otra ? `<div class="banner amber" style="margin-bottom:10px">Es un traspaso entre tus cuentas. Al dividirlo pasará a ser ${tipo === 'gasto' ? 'gastos' : 'ingresos'} y se borrará su otra mitad en <b>${esc(cuentaById(otra.cuenta_id)?.nombre || 'la otra cuenta')}</b>.</div>` : ''}
    <form class="dv-form"><input type="hidden" name="tipo" value="${tipo}">
      <div class="dv-filas">${fila(abs, m.tipo === tipo ? m.categoria_id : '')}${fila(0, '')}</div>
      <button type="button" class="btn sm ghost dv-mas">+ Añadir otra parte</button>
      <div class="dv-resto small" style="margin:10px 0"></div>
      <div class="actions"><button type="button" class="btn ghost dv-cancel">Cancelar</button><button type="submit" class="btn primary dv-ok">Dividir</button></div></form>`);
  const el = md.el, filas = el.querySelector('.dv-filas');
  const partes = () => [...filas.querySelectorAll('.dv-fila')].map(f => ({ f, imp: round2(parseNum(f.querySelector('.dv-imp').value) || 0), cat: f.querySelector('select.dv-cat').value }));
  const pinta = () => {
    const P = partes(), usado = round2(sum(P, 'imp')), resto = round2(abs - usado);
    const r = el.querySelector('.dv-resto');
    r.innerHTML = Math.abs(resto) < 0.005 ? `<span class="pos">✓ Suma ${fmtEUR(abs)}</span>` : resto > 0 ? `<span class="neg">Faltan <b>${fmtEUR(resto)}</b> por repartir</span>` : `<span class="neg">Te pasas en <b>${fmtEUR(-resto)}</b></span>`;
    el.querySelector('.dv-ok').disabled = Math.abs(resto) >= 0.005 || P.filter(p => p.imp > 0).length < 2;
  };
  // Al escribir en una parte, la primera se ajusta sola para que cuadre el total
  el.addEventListener('input', e => {
    if (!e.target.classList.contains('dv-imp')) return;
    const P = partes(), primera = P[0];
    if (P.length > 1 && primera.f !== e.target.closest('.dv-fila')) {
      const resto = round2(abs - sum(P.slice(1), 'imp'));
      if (resto >= 0) primera.f.querySelector('.dv-imp').value = resto.toFixed(2);
    }
    pinta();
  });
  el.addEventListener('click', e => {
    if (e.target.closest('.dv-mas')) { filas.insertAdjacentHTML('beforeend', fila(0, '')); filas.lastElementChild.querySelector('.dv-imp').focus(); pinta(); }
    else if (e.target.closest('.dv-quitar')) { if (filas.children.length > 2) { e.target.closest('.dv-fila').remove(); pinta(); } }
    else if (e.target.closest('.dv-cancel')) md.close();
  });
  el.querySelector('.dv-form').addEventListener('submit', async e => {
    e.preventDefault();
    const P = partes().filter(p => p.imp > 0);
    if (P.some(p => !p.cat) && !(await confirmDlg('Alguna parte no tiene categoría. ¿Dividir igualmente?', 'Dividir', false))) return;
    const r = await withSaving(el.querySelector('.dv-ok'), () => dividirMovimiento(m, P.map(p => ({ importe: round2(signo * p.imp), categoria_id: p.cat || null })), otra), 'Movimiento dividido ✂️');
    if (r !== FAIL) { md.close(); render(); }
  });
  setTimeout(() => { pinta(); const i = filas.children[1] && filas.children[1].querySelector('.dv-imp'); if (i) i.focus(); }, 50);
}

/** Parte el movimiento: el original se queda con la primera parte y se crean los demás. */
async function dividirMovimiento(m, partes, otra) {
  const total = round2(num(m.importe));
  if (partes.length < 2) throw new Error('Indica al menos dos partes');
  if (Math.abs(round2(sum(partes, 'importe')) - total) >= 0.005) throw new Error('Las partes no suman el importe del movimiento');
  const tipo = total < 0 ? 'gasto' : 'ingreso', nota = `✂️ Parte de ${fmtEUR(Math.abs(total))}`;
  const notas = [m.notas, nota].filter(Boolean).join(' · ');
  const comun = { tipo, transfer_id: null, cuenta_contraria_id: null, subtipo_transferencia: null, notas };
  const [p0, ...resto] = partes;
  // Marca común de las partes: si el original no la tenía, se le pone una propia
  const marca = m.hash_import || `split|${m.id}`;
  await DB.update('movimientos', m.id, { ...comun, importe: p0.importe, categoria_id: p0.categoria_id, ...(m.hash_import ? {} : { hash_import: marca }) });
  const nuevos = resto.map((p, i) => ({ id: uuid(), cuenta_id: m.cuenta_id, fecha: m.fecha, mes_imputacion: m.mes_imputacion || ymOf(m.fecha) + '-01', concepto: m.concepto,
    origen: m.origen || 'manual', hash_import: `${marca}~parte${i + 2}`, ...comun, importe: p.importe, categoria_id: p.categoria_id }));
  await DB.insert('movimientos', nuevos);
  if (otra) await DB.remove('movimientos', otra.id);
  await reloadTable('movimientos');
}

Object.assign(Actions, {
  'mov-dividir': el => { const m = S.movimientos.find(x => x.id === el.dataset.id); if (m) abrirDividir(m); }
});
