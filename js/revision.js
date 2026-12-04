'use strict';
/* =====================================================================
   REVISIÓN RÁPIDA DE LOS MOVIMIENTOS NUEVOS
   ---------------------------------------------------------------------
   Lo que entra solo (banco conectado y atajo del iPhone) se revisa de uno
   en uno: la app enseña la categoría que ha puesto y con un toque se da
   por buena o se cambia. Si cambias la de un movimiento del banco, aprende
   la regla para la próxima vez.
   Guarda en ajustes 'revision': { desde: ISO, ok: [ids revisados después de «desde»] }
   Depende de: banco.js (ajV, ajGuardar), reglas.js, cuentas.js, ui.js
   ===================================================================== */

const ATAJO_NOTA = 'Atajo del iPhone';
const esDelAtajo = m => m.notas === ATAJO_NOTA;
const esDelBanco = m => String(m.hash_import || '').startsWith('banco|');
function revCfg() {
  const v = typeof ajV === 'function' ? ajV('revision') : null;
  // La primera vez se revisa lo que haya entrado en las dos últimas semanas
  return v && v.desde ? v : { desde: new Date(Date.now() - 14 * 864e5).toISOString(), ok: [] };
}
const msDe = iso => { const t = Date.parse(iso || ''); return isNaN(t) ? 0 : t; };
/** Movimientos por revisar, del más antiguo al más nuevo. */
function colaRevision() {
  if (!S.loaded) return [];
  const c = revCfg(), desde = msDe(c.desde), ok = new Set(c.ok || []);
  return S.movimientos.filter(m => (m.tipo === 'gasto' || m.tipo === 'ingreso') && !ok.has(m.id) && (esDelBanco(m) || esDelAtajo(m)) && msDe(m.created_at) > desde)
    .sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : msDe(a.created_at) - msDe(b.created_at));
}
async function guardarRevisados(ids) {
  if (!ids.length) return;
  const c = revCfg(), ok = new Set([...(c.ok || []), ...ids]);
  const pend = colaRevision().filter(m => !ok.has(m.id));
  let valor;
  if (!pend.length) {
    // Todo revisado: la marca avanza hasta el último movimiento y la lista se vacía
    const ult = S.movimientos.reduce((a, m) => Math.max(a, msDe(m.created_at)), msDe(c.desde));
    valor = { desde: new Date(ult).toISOString(), ok: [] };
  } else {
    const vivos = new Set(S.movimientos.map(m => m.id));
    valor = { desde: c.desde, ok: [...ok].filter(id => vivos.has(id)) };
  }
  await ajGuardar('revision', valor);
}
function chipRevision() {
  const n = colaRevision().length;
  return n ? `<button class="btn sm chip-rev" data-action="rev-abrir" title="Revisar las categorías de lo que ha entrado del banco o del atajo">${icono('check', 'i-s')} Revisar ${n} nuevo${n > 1 ? 's' : ''}</button>` : '';
}

/* ---------- La tarjeta de revisión ---------- */
function abrirRevision() {
  const cola = colaRevision();
  if (!cola.length) { toast('No hay movimientos nuevos por revisar ✓', 'ok'); return; }
  const total = cola.length, hechos = [], cuenta = { bien: 0, cambiados: 0, reglas: 0 };
  let i = 0, cat = '', recordar = true, guardando = false;
  const md = modal('<div class="rv"></div>', { onClose: async () => { if (hechos.length) await guardarRevisados(hechos.splice(0)).catch(e => console.warn(e)); render(); } });
  md.el.classList.add('rv-modal');
  const box = md.el.querySelector('.rv');

  const pintarFin = () => {
    box.innerHTML = `<div class="rv-fin"><span class="rv-fin-ic">${icono('check')}</span><h3>Todo revisado</h3>
      <p class="muted">${cuenta.bien} correcto${cuenta.bien === 1 ? '' : 's'} · ${cuenta.cambiados} cambiado${cuenta.cambiados === 1 ? '' : 's'}${cuenta.reglas ? ` · ${cuenta.reglas} regla${cuenta.reglas > 1 ? 's' : ''} aprendida${cuenta.reglas > 1 ? 's' : ''}` : ''}</p>
      <button class="btn primary" data-rv="cerrar">Hecho</button></div>`;
  };
  const pintar = () => {
    const m = cola[i];
    if (!m) { pintarFin(); return; }
    const t = m.tipo === 'ingreso' ? 'ingreso' : 'gasto', sel = catById(cat), raiz = sel ? (sel.parent_id ? catById(sel.parent_id) : sel) : null;
    const roots = S.categorias.filter(c => c.tipo === t && !c.parent_id).sort(byOrden), subs = raiz ? childrenOf(raiz.id) : [];
    const cambiado = (cat || '') !== (m.categoria_id || ''), imp = num(m.importe), cu = cuentaById(m.cuenta_id);
    const patron = esDelBanco(m) && !esBizum(m.concepto, m.notas) ? normPatron(proponerPatron(m.notas, m.concepto)) : '';
    const propuesta = m.categoria_id ? `<span class="rv-prop" style="--cc:${esc((c => c ? c.color || (c.parent_id && (catById(c.parent_id) || {}).color) || '#94a3b8' : '#94a3b8')(catById(m.categoria_id)))}"><i></i>${esc(catName(m.categoria_id))}</span>` : '<span class="rv-prop rv-sin">Sin categoría</span>';
    box.innerHTML = `
      <div class="rv-top"><h3>Revisar movimientos</h3><span class="rv-n">${i + 1} de ${total}</span></div>
      ${pctBar(i / total)}
      <div class="rv-card rv-${imp < 0 ? 'g' : 'i'}">
        <div class="rv-org">${esDelAtajo(m) ? `${icono('phone', 'i-s')} Atajo del iPhone` : `${icono('bank', 'i-s')} Del banco`}</div>
        <span class="me-logo">${iconoMovimiento(m)}</span>
        <div class="rv-con">${esc(fraseNombre(m.concepto || '—'))}</div>
        ${m.notas && !esDelAtajo(m) && m.notas !== m.concepto ? `<div class="rv-notas">${esc(m.notas)}</div>` : ''}
        <div class="rv-imp num">${fmtEUR(imp)}</div>
        <div class="rv-sub">${fmtDate(m.fecha)} · ${esc(cu ? cu.nombre : '')}</div>
        <div class="rv-pq">${esDelAtajo(m) ? 'Lo apuntaste en' : m.categoria_id ? 'La app lo ha puesto en' : 'La app no ha sabido categorizarlo'} ${propuesta}</div>
      </div>
      <div class="me-cats rv-cats">
        <label class="me-sel" style="--cc:${esc(raiz ? raiz.color || '#94a3b8' : 'transparent')}"><span>Categoría</span><i></i><select class="rv-c1" data-catpick="x">
          <option value="">— Sin categoría —</option>${roots.map(c => `<option value="${c.id}" ${raiz && raiz.id === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
        <label class="me-sel${subs.length ? '' : ' off'}" style="--cc:${esc(sel && sel.parent_id ? sel.color || raiz.color || '#94a3b8' : 'transparent')}"><span>Subcategoría</span><i></i><select class="rv-c2" data-catpick="x" ${subs.length ? '' : 'disabled'}>
          <option value="">${subs.length ? 'Sin subcategoría' : 'No tiene subcategorías'}</option>${subs.map(c => `<option value="${c.id}" ${cat === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
      </div>
      ${cambiado && patron && cat ? `<label class="chk-line rv-rec"><input type="checkbox" ${recordar ? 'checked' : ''}><span>Recordarlo: lo que contenga «<b>${esc(patron)}</b>» irá a esta categoría</span></label>` : ''}
      <div class="rv-acts">
        <button class="btn ghost" data-rv="editar">${icono('edit', 'i-s')} Editar</button>
        <button class="btn ghost" data-rv="saltar">Saltar</button>
        <button class="btn primary rv-ok" data-rv="ok">${cambiado ? 'Guardar y seguir' : `${icono('check', 'i-s')} Correcto`}</button>
      </div>`;
    box.querySelector('.rv-c1').onchange = e => { cat = e.target.value; pintar(); };
    box.querySelector('.rv-c2').onchange = e => { cat = e.target.value || (raiz ? raiz.id : ''); pintar(); };
    const rec = box.querySelector('.rv-rec input'); if (rec) rec.onchange = e => { recordar = e.target.checked; };
  };
  const siguiente = () => { i++; const m = cola[i]; cat = m ? m.categoria_id || '' : ''; recordar = true; pintar(); if (hechos.length >= 5) guardarRevisados(hechos.splice(0)).catch(e => console.warn(e)); };
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-rv]'); if (!b || guardando) return;
    const m = cola[i], a = b.dataset.rv;
    if (a === 'cerrar') { md.close(); return; }
    if (a === 'saltar') { siguiente(); return; }
    if (a === 'editar') { hechos.push(m.id); md.close(); openMovEdit(m); return; }
    if (a === 'ok') {
      const nueva = cat || null;
      if (nueva !== (m.categoria_id || null)) {
        guardando = true;
        const patron = esDelBanco(m) && !esBizum(m.concepto, m.notas) ? proponerPatron(m.notas, m.concepto) : '';
        const r = await withSaving(b, async () => {
          await DB.update('movimientos', m.id, { categoria_id: nueva }); m.categoria_id = nueva;
          if (recordar && patron && nueva) { const x = await aprenderReglas([{ patron, tipo: m.tipo, categoria_id: nueva }]); if (x.nuevas || x.actualizadas) { cuenta.reglas++; await reloadTable('reglas_categoria'); } }
        });
        guardando = false;
        if (r === FAIL) return;
        cuenta.cambiados++;
      } else cuenta.bien++;
      hechos.push(m.id); siguiente();
    }
  });
  // En el ordenador: Intro = correcto, → = saltar
  md.el.addEventListener('keydown', e => {
    if (e.target.closest('select')) return;
    if (e.key === 'Enter') { e.preventDefault(); const b = box.querySelector('[data-rv="ok"],[data-rv="cerrar"]'); if (b) b.click(); }
    else if (e.key === 'ArrowRight') { const b = box.querySelector('[data-rv="saltar"]'); if (b) b.click(); }
  });
  cat = cola[0].categoria_id || '';
  pintar();
  md.el.setAttribute('tabindex', '-1'); if (window.innerWidth > 700) md.el.focus();
}

Object.assign(Actions, { 'rev-abrir': () => { if (typeof closeMenu === 'function') closeMenu(); abrirRevision(); } });
