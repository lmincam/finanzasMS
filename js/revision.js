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
/* ---------- Quién es quién ---------- */
const miEmail = () => String((typeof Auth !== 'undefined' && Auth.user && Auth.user.email) || 'yo').toLowerCase();
const nombresUsuarios = () => (typeof ajV === 'function' ? ajV('nombres') : null) || {};
/** Nombre para mostrar: el que cada uno se pone en Ajustes › Tu cuenta, o el del email («luis.minan@…» → «Luis»). */
function nombreUsuario(email) {
  email = String(email || '').toLowerCase();
  const n = nombresUsuarios()[email]; if (n) return n;
  const base = email.split('@')[0].split(/[._\-+0-9]/).filter(Boolean)[0] || email;
  return base.charAt(0).toUpperCase() + base.slice(1);
}
const listaNombres = es => { const n = [...new Set(es)].map(nombreUsuario); return n.length <= 1 ? (n[0] || '') : n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1]; };

/* ---------- Estado de la revisión (uno por usuario) ----------
   ajustes 'revision' = { u: { email: { desde, ok: [ids] } }, por: { movId: [{ e: email, f: ISO, c: categoría nueva si la cambió, de: la anterior }] } } */
function revTodo() {
  const v = (typeof ajV === 'function' ? ajV('revision') : null) || {};
  if (v.desde && !v.u) return { u: { [miEmail()]: { desde: v.desde, ok: v.ok || [] } }, por: {} }; // formato de la 5.70.0
  return { u: v.u || {}, por: v.por || {} };
}
function revCfg() {
  const t = revTodo(), mio = t.u[miEmail()];
  if (mio && mio.desde) return mio;
  // La primera vez de cada uno: lo que haya entrado en las dos últimas semanas
  return { desde: new Date(Date.now() - 14 * 864e5).toISOString(), ok: [] };
}
const msDe = iso => { const t = Date.parse(iso || ''); return isNaN(t) ? 0 : t; };
/** Quién más ha aceptado ya este movimiento (sin contarme a mí). */
const aceptadoPor = m => (revTodo().por[m.id] || []).filter(x => x.e !== miEmail());
/** Movimientos por revisar por mí, del más antiguo al más nuevo. */
function colaRevision() {
  if (!S.loaded) return [];
  const c = revCfg(), desde = msDe(c.desde), ok = new Set(c.ok || []);
  return S.movimientos.filter(m => (m.tipo === 'gasto' || m.tipo === 'ingreso') && !ok.has(m.id) && (esDelBanco(m) || esDelAtajo(m)) && msDe(m.created_at) > desde)
    .sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : msDe(a.created_at) - msDe(b.created_at));
}
/** Resumen para avisos: cuántos hay y cuántos ya aceptó otra persona. */
function resumenRevision() {
  const cola = colaRevision(), otros = cola.filter(m => aceptadoPor(m).length);
  return { n: cola.length, otros: otros.length, quien: listaNombres(otros.flatMap(m => aceptadoPor(m).map(x => x.e))) };
}
const textoRevision = r => !r.n ? '' : r.otros === r.n
  ? `${r.n} movimiento${r.n > 1 ? 's' : ''} nuevo${r.n > 1 ? 's' : ''}, ya ${r.n > 1 ? 'aceptados' : 'aceptado'} por ${r.quien}`
  : `${r.n} movimiento${r.n > 1 ? 's' : ''} nuevo${r.n > 1 ? 's' : ''}${r.otros ? ` · ${r.otros} ya ${r.otros > 1 ? 'aceptados' : 'aceptado'} por ${r.quien}` : ''}`;

/** Guarda lo revisado. hechos: [{ id, c?, de? }]. Se lee antes de escribir para no pisar lo que haya guardado el otro usuario. */
async function guardarRevisados(hechos) {
  if (!hechos.length) return;
  if (typeof ajLeer === 'function') { try { await ajLeer('revision'); } catch (e) { /* se usa lo que haya en memoria */ } }
  const t = revTodo(), yo = miEmail(), ahora = new Date().toISOString();
  const c = t.u[yo] && t.u[yo].desde ? t.u[yo] : revCfg(), ok = new Set([...(c.ok || []), ...hechos.map(h => h.id)]);
  // Quién aceptó qué (y si cambió la categoría), para que lo vea el otro
  const por = { ...t.por };
  for (const h of hechos) por[h.id] = (por[h.id] || []).filter(x => x.e !== yo).concat([{ e: yo, f: ahora, ...(h.c !== undefined ? { c: h.c, de: h.de || null } : {}) }]);
  // Limpieza: solo se recuerda lo de los últimos 60 días
  const vivos = new Map(S.movimientos.map(m => [m.id, m])), lim = Date.now() - 60 * 864e5;
  for (const id of Object.keys(por)) { const m = vivos.get(id); if (!m || msDe(m.created_at) < lim) delete por[id]; }
  const pend = colaRevision().filter(m => !ok.has(m.id));
  let mio;
  if (!pend.length) {
    // Todo revisado: la marca avanza hasta el último movimiento y la lista se vacía
    const ult = S.movimientos.reduce((a, m) => Math.max(a, msDe(m.created_at)), msDe(c.desde));
    mio = { desde: new Date(ult).toISOString(), ok: [] };
  } else mio = { desde: c.desde, ok: [...ok].filter(id => vivos.has(id)) };
  await ajGuardar('revision', { u: { ...t.u, [yo]: mio }, por });
}
function chipRevision() {
  const r = resumenRevision();
  if (!r.n) return '';
  return `<button class="btn sm chip-rev" data-action="rev-abrir" title="${esc(textoRevision(r))}">${icono('check', 'i-s')} Revisar ${r.n} nuevo${r.n > 1 ? 's' : ''}${r.otros === r.n ? `<span class="chip-rev-q"> · ya ${r.n > 1 ? 'aceptados' : 'aceptado'} por ${esc(r.quien)}</span>` : ''}</button>`;
}

/** La regla tuya que ya clasifica este movimiento (la más concreta), si hay. */
function reglaDe(m) {
  const t = normPatron(`${m.notas || ''} ${m.concepto || ''}`);
  return (S.reglas_categoria || []).filter(r => r.activa !== false && r.categoria_id && normPatron(r.patron).length >= 2 && t.includes(normPatron(r.patron)))
    .sort((a, b) => normPatron(b.patron).length - normPatron(a.patron).length)[0] || null;
}

/* ---------- La tarjeta de revisión ---------- */
function abrirRevision() {
  const cola = colaRevision();
  if (!cola.length) { toast('No hay movimientos nuevos por revisar ✓', 'ok'); return; }
  let total = cola.length; const hechos = [], cuenta = { bien: 0, cambiados: 0, reglas: 0 };
  let i = 0, cat = '', recordar = null, guardando = false; // null = lo que toque por defecto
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
    const otros = aceptadoPor(m), restoOtros = cola.slice(i).filter(x => aceptadoPor(x).length).length;
    const quienTxt = otros.map(x => x.c !== undefined && x.c !== x.de
      ? `${esc(nombreUsuario(x.e))} lo cambió${x.de ? ` de ${esc(catName(x.de) || '—')}` : ''} a <b>${esc(catName(x.c) || 'sin categoría')}</b>`
      : `${esc(nombreUsuario(x.e))} ya lo aceptó`).join(' · ');
    box.innerHTML = `
      <div class="rv-top"><h3>Revisar movimientos</h3><span class="rv-n">${i + 1} de ${total}</span></div>
      ${pctBar(i / total)}
      ${i === 0 && restoOtros ? `<div class="rv-otros">${icono('users', 'i-s')}<span>${esc(textoRevision(resumenRevision()))}.</span>${restoOtros > 1 ? `<button class="btn sm" data-rv="todos">Aceptar los ${restoOtros}</button>` : ''}</div>` : ''}
      <div class="rv-card rv-${imp < 0 ? 'g' : 'i'}">
        <div class="rv-org">${esDelAtajo(m) ? `${icono('phone', 'i-s')} Atajo del iPhone` : `${icono('bank', 'i-s')} Del banco`}</div>
        <span class="me-logo">${iconoMovimiento(m)}</span>
        <div class="rv-con">${esc(fraseNombre(m.concepto || '—'))}</div>
        ${m.notas && !esDelAtajo(m) && m.notas !== m.concepto ? `<div class="rv-notas">${esc(m.notas)}</div>` : ''}
        <div class="rv-imp num">${fmtEUR(imp)}</div>
        <div class="rv-sub">${fmtDate(m.fecha)} · ${esc(cu ? cu.nombre : '')}</div>
        ${otros.length ? `<div class="rv-ya">${icono('check', 'i-s')}<span>${quienTxt} · ${fmtDate(otros[otros.length - 1].f.slice(0, 10))}</span></div>` : ''}
        <div class="rv-pq">${otros.some(x => x.c !== undefined) ? 'Ahora está en' : esDelAtajo(m) ? 'Lo apuntaste en' : m.categoria_id ? 'La app lo ha puesto en' : 'La app no ha sabido categorizarlo'} ${propuesta}</div>
      </div>
      <div class="me-cats rv-cats">
        <label class="me-sel" style="--cc:${esc(raiz ? raiz.color || '#94a3b8' : 'transparent')}"><span>Categoría</span><i></i><select class="rv-c1" data-catpick="x">
          <option value="">— Sin categoría —</option>${roots.map(c => `<option value="${c.id}" ${raiz && raiz.id === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
        <label class="me-sel${subs.length ? '' : ' off'}" style="--cc:${esc(sel && sel.parent_id ? sel.color || raiz.color || '#94a3b8' : 'transparent')}"><span>Subcategoría</span><i></i><select class="rv-c2" data-catpick="x" ${subs.length ? '' : 'disabled'}>
          <option value="">${subs.length ? 'Sin subcategoría' : 'No tiene subcategorías'}</option>${subs.map(c => `<option value="${c.id}" ${cat === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
      </div>
      ${cambiado && patron && cat ? (() => { const rg = reglaDe(m), on = recordar === null ? !rg : recordar;
        return `<label class="chk-line rv-rec"><input type="checkbox" ${on ? 'checked' : ''}><span>${rg
          ? `Cambiar también la regla: lo que contenga «<b>${esc(normPatron(rg.patron))}</b>» irá siempre aquí <small>Sin marcar, el cambio es solo para este movimiento y la regla sigue en ${esc(catName(rg.categoria_id))}.</small>`
          : `Recordarlo: lo que contenga «<b>${esc(patron)}</b>» irá a esta categoría <small>Sin marcar, el cambio es solo para este movimiento.</small>`}</span></label>`; })() : ''}
      <div class="rv-acts">
        <button class="btn ghost" data-rv="editar">${icono('edit', 'i-s')} Editar</button>
        <button class="btn ghost" data-rv="saltar">Saltar</button>
        <button class="btn primary rv-ok" data-rv="ok">${cambiado ? 'Guardar y seguir' : `${icono('check', 'i-s')} Correcto`}</button>
      </div>`;
    box.querySelector('.rv-c1').onchange = e => { cat = e.target.value; pintar(); };
    box.querySelector('.rv-c2').onchange = e => { cat = e.target.value || (raiz ? raiz.id : ''); pintar(); };
    const rec = box.querySelector('.rv-rec input'); if (rec) rec.onchange = e => { recordar = e.target.checked; };
  };
  const siguiente = () => { i++; const m = cola[i]; cat = m ? m.categoria_id || '' : ''; recordar = null; pintar(); if (hechos.length >= 5) guardarRevisados(hechos.splice(0)).catch(e => console.warn(e)); };
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-rv]'); if (!b || guardando) return;
    const m = cola[i], a = b.dataset.rv;
    if (a === 'cerrar') { md.close(); return; }
    if (a === 'saltar') { siguiente(); return; }
    if (a === 'todos') {
      // Dar por buenos de una vez los que ya aceptó otra persona (con la categoría que tienen ahora)
      const ya = cola.slice(i).filter(x => aceptadoPor(x).length), ids = new Set(ya.map(x => x.id));
      ya.forEach(x => hechos.push({ id: x.id })); cuenta.bien += ya.length;
      const resto = cola.slice(i).filter(x => !ids.has(x.id)); cola.splice(i, cola.length - i, ...resto); total = cola.length;
      cat = cola[i] ? cola[i].categoria_id || '' : ''; recordar = null; pintar();
      await guardarRevisados(hechos.splice(0)).catch(err => console.warn(err)); return;
    }
    if (a === 'editar') { hechos.push({ id: m.id }); md.close(); openMovEdit(m); return; }
    if (a === 'ok') {
      const nueva = cat || null, antes = m.categoria_id || null, cambia = nueva !== antes;
      if (cambia) {
        guardando = true;
        const rg = reglaDe(m), rec = recordar === null ? !rg : recordar;
        const patron = esDelBanco(m) && !esBizum(m.concepto, m.notas) ? (rg ? rg.patron : proponerPatron(m.notas, m.concepto)) : '';
        const r = await withSaving(b, async () => {
          await DB.update('movimientos', m.id, { categoria_id: nueva }); m.categoria_id = nueva;
          if (rec && patron && nueva) { const x = await aprenderReglas([{ patron, tipo: m.tipo, categoria_id: nueva }]); if (x.nuevas || x.actualizadas) { cuenta.reglas++; await reloadTable('reglas_categoria'); } }
        });
        guardando = false;
        if (r === FAIL) return;
        cuenta.cambiados++;
      } else cuenta.bien++;
      hechos.push(cambia ? { id: m.id, c: nueva, de: antes } : { id: m.id }); siguiente();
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

/* ---------- Aviso al abrir la app ---------- */
let _avisoFirma = '';
/** Tarjeta flotante «N movimientos nuevos» con botón Revisar. Sale una vez por cada tanda nueva. */
function avisarNuevos() {
  if (!S.loaded || document.body.classList.contains('fid-on')) return;
  const cola = colaRevision(), firma = cola.map(m => m.id).join(',');
  if (!cola.length || firma === _avisoFirma) return;
  _avisoFirma = firma;
  const r = resumenRevision(), banco = cola.filter(esDelBanco).length, atajo = cola.length - banco;
  const origen = [banco ? `${banco} del banco` : '', atajo ? `${atajo} del atajo` : ''].filter(Boolean).join(' y ');
  document.querySelectorAll('.nv-aviso').forEach(x => x.remove());
  const el = document.createElement('div'); el.className = 'nv-aviso'; el.setAttribute('role', 'status');
  el.innerHTML = `<span class="nv-ic">${icono(banco ? 'bank' : 'phone')}</span>
    <div class="nv-tx"><b>${r.n} movimiento${r.n > 1 ? 's' : ''} nuevo${r.n > 1 ? 's' : ''}</b><span>${r.otros === r.n ? `Ya ${r.n > 1 ? 'aceptados' : 'aceptado'} por ${esc(r.quien)}` : `${origen}${r.otros ? ` · ${r.otros} ya ${r.otros > 1 ? 'aceptados' : 'aceptado'} por ${esc(r.quien)}` : ' · por revisar'}`}</span></div>
    <button class="btn sm primary nv-ok">Revisar</button><button class="nv-x" aria-label="Cerrar">${icono('x')}</button>`;
  const bn = document.getElementById('bottomnav');
  if (bn && bn.offsetHeight && getComputedStyle(bn).display !== 'none') el.style.bottom = `${bn.getBoundingClientRect().height + 12}px`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  const quitar = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 250); };
  el.querySelector('.nv-ok').onclick = () => { quitar(); abrirRevision(); };
  el.querySelector('.nv-x').onclick = quitar;
  setTimeout(() => { if (el.isConnected) quitar(); }, 15000);
}
AfterLoad.push(() => { setTimeout(avisarNuevos, 1500); });

Object.assign(Actions, { 'rev-abrir': () => { if (typeof closeMenu === 'function') closeMenu(); abrirRevision(); } });
