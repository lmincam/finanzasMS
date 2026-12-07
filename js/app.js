'use strict';
/* =====================================================================
   ARRANQUE Y NAVEGACIÓN
   ---------------------------------------------------------------------
   Pinta la pestaña activa, delega los eventos en los registros y arranca la app.
   Se carga el ÚLTIMO.
   Depende de: todos los módulos
   ===================================================================== */

/** Navegación: 5 secciones (arriba en el ordenador, barra inferior en el móvil) y, dentro de cada una, sus pestañas. */
S.ultimaSub = S.ultimaSub || {};
function renderTabs() {
  if (typeof registrarNav === 'function') registrarNav(S.tab);
  // MISAN: el hub y cada aplicación tienen su propia cabecera; el menú de abajo es solo de Finanzas
  const app = appDe(S.tab);
  document.body.classList.toggle('en-hub', S.tab === 'hub');
  for (const a of APPS) document.body.classList.toggle('app-' + a.k, app === a);
  if (app) S.ultimaApp[app.k] = S.tab;
  pintarCabecera(app); pintarBarraApp(app);
  if (!app || app.k !== 'finanzas') {
    document.body.classList.remove('con-sidenav');
    for (const id of ['#tabs', '#bottomnav', '#sidenav', '#subtabs']) { const x = $(id); if (x) { x.innerHTML = ''; if (id === '#subtabs') x.hidden = true; } }
    $$('.tab').forEach(s => s.classList.toggle('active', s.id === 'tab-' + S.tab));
    return;
  }
  const sec = seccionDe(S.tab); S.ultimaSub[sec.k] = S.tab;
  const nombre = k => (TABS.find(t => t[0] === k) || [k, k])[1];
  const btnSec = (x, cls) => `<button class="${cls} ${x.k === sec.k ? 'active' : ''}" data-action="sec" data-sec="${x.k}" aria-label="${x.l}">${icono(x.i)}<span>${x.l}</span></button>`;
  // Ordenador: igual que en el móvil — Ajustes se abre desde el círculo del usuario y el + va en medio de la barra
  const visibles = SECCIONES.filter(x => x.k !== 'ajustes');
  $('#tabs').innerHTML = `<div class="nav-l">${visibles.slice(0, 2).map(x => btnSec(x, 'nav-sec')).join('')}</div>`
    + `<button class="nav-plus" data-action="plus-menu" aria-label="Añadir" title="Añadir (gasto, ingreso, transferencia, vencimiento…)">${icono('plus')}</button>`
    + `<div class="nav-r">${visibles.slice(2).map(x => btnSec(x, 'nav-sec')).join('')}</div>`;
  const bn = $('#bottomnav');
  if (bn) bn.innerHTML = SECCIONES.slice(0, 2).map(x => btnSec(x, 'bn-item')).join('')
    + `<button class="bn-plus" data-action="plus-menu" aria-label="Añadir">${icono('plus')}</button>`
    + SECCIONES.slice(2).filter(x => x.k !== 'ajustes').map(x => btnSec(x, 'bn-item')).join('');
  const uc = $('#user-chip'); if (uc) uc.classList.toggle('active', S.tab === 'ajustes' || S.tab === 'misan-ajustes');
  const sub = $('#subtabs');
  // Sección de una sola pestaña (Patrimonio): sin menú; dentro de un apartado, solo «‹ Resumen» para volver
  const enApartado = sec.tabs.length < 2 && (sec.extra || []).includes(S.tab);
  if (sub && enApartado) { sub.hidden = false; sub.innerHTML = `<div class="subtabs-in sub-volver"><button data-action="tab" data-tab="${sec.tabs[0]}">‹ ${esc(nombre(sec.tabs[0]))}</button><span class="sub-act">${esc(nombre(S.tab))}</span></div>`; }
  else if (sub) { sub.hidden = sec.tabs.length < 2;
    sub.innerHTML = sec.tabs.length < 2 ? '' : `<div class="subtabs-in">${sec.tabs.map(k => `<button class="${k === S.tab ? 'active' : ''}" data-action="tab" data-tab="${k}">${esc(nombre(k))}</button>`).join('')}</div>`;
    const act = sub.querySelector('.active'); if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  // Ordenador ancho: menú lateral con todas las secciones y sus pestañas a la vista
  const sn = $('#sidenav');
  document.body.classList.add('con-sidenav');
  const hdr = document.querySelector('.topbar'); if (hdr) document.documentElement.style.setProperty('--hdr-h', hdr.getBoundingClientRect().height + 'px');
  if (sn) sn.innerHTML = `<button class="sn-plus" data-action="plus-menu">${icono('plus')}<span>Añadir</span></button>
    ${SECCIONES.filter(x => x.k !== 'ajustes').map(x => `<div class="sn-sec ${x.k === sec.k ? 'on' : ''}"><button class="sn-h" data-action="sec" data-sec="${x.k}" title="${esc(x.q || '')}">${icono(x.i)}<span class="sn-hl">${esc(x.l)}<small>${esc((x.q || '').replace(/[¿?]/g, ''))}</small></span></button>
      ${[...x.tabs, ...(x.k === 'patrimonio' ? x.extra || [] : [])].map(k => `<button class="sn-t ${k === S.tab ? 'active' : ''}" data-action="tab" data-tab="${k}">${esc(nombre(k))}</button>`).join('')}</div>`).join('')}
    <button class="sn-t sn-aj ${S.tab === 'ajustes' ? 'active' : ''}" data-action="tab" data-tab="ajustes">${icono('sliders')}<span>Ajustes</span></button>`;
  $$('.tab').forEach(s => s.classList.toggle('active', s.id === 'tab-' + S.tab));
}
function openMenu() { const d = $('#drawer'); if (!d) return; d.classList.add('open'); d.setAttribute('aria-hidden', 'false'); document.body.classList.add('no-scroll'); }
function closeMenu() { const d = $('#drawer'); if (!d || !d.classList.contains('open')) return false; d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); document.body.classList.remove('no-scroll'); return true; }
function render() {
  _deudaCache = new Map();
  // El mes en curso sigue a la nómina: si entra la de diciembre (p. ej. al llegar del banco), Inicio y Movimientos pasan a diciembre
  if (S.loaded && S.movimientos) { const mA = mesActual();
    if (S._mesVisto && mA !== S._mesVisto) {
      if (S.period.mode !== 'custom' && S.period.ref === S._mesVisto) { S.period.ref = mA; S.period.to = mA; S.period.from = addMonths(mA, -2); }
      if (S.movFilter && S.movFilter.mes === S._mesVisto) S.movFilter.mes = mA;
    }
    S._mesVisto = mA; }
  document.body.classList.toggle('clasico', S.tab === 'dashboard' || S.tab === 'cuentas');
  const ob = $('#offline-bar'); if (ob) { ob.hidden = !S.offline; if (S.offline) { const d = new Date(S.offline); ob.innerHTML = `📴 Sin conexión · datos guardados el ${d.toLocaleDateString('es-ES')} a las ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · solo lectura`; } }
  destroyCharts();
  renderTabs();
  if (typeof animarCambio === 'function') animarCambio();
  const el = $('#tab-' + S.tab);
  if (!S.connected && !['ajustes', 'misan-ajustes', 'hub'].includes(S.tab)) {
    el.innerHTML = `<div class="card"><div class="empty">🔌 La aplicación aún no está conectada a Supabase.<br><br>
      <button class="btn primary" data-action="tab" data-tab="misan-ajustes">Ir a ⚙️ Ajustes de MISAN para configurarla</button></div></div>`;
    return;
  }
  try { (Views[S.tab] || Views.dashboard)(); if (S.tab === 'dashboard' && typeof ajustarInicioMovil === 'function') { preajustarInicio(); ajustarInicioMovil(); requestAnimationFrame(ajustarInicioMovil); } if ((S.tab === 'dashboard' || S.tab === 'patrimonio') && typeof reajustarLuego === 'function') reajustarLuego(); if (S.tab === 'patrimonio' && typeof ajustarPatrimonioMovil === 'function') requestAnimationFrame(ajustarPatrimonioMovil); }
  catch (e) { console.error(e); el.innerHTML = `<div class="banner red">Error al pintar esta pestaña: ${esc(e.message)}</div>`; }
}

Object.assign(Actions, {
  tab: el => { closeMenu(); if (el.dataset.tab !== S.tab) { S.invSel = null; if (S.tab === 'simuladores') S.calc = null; } S.tab = el.dataset.tab; history.replaceState(null, '', '#' + S.tab); render(); window.scrollTo({ top: 0 }); },
  sec: el => { const x = SECCIONES.find(s => s.k === el.dataset.sec); if (!x) return;
    const destino = x.k === seccionDe(S.tab).k ? x.tabs[0] : (S.ultimaSub[x.k] || x.tabs[0]);
    if (x.k === 'inicio') { S.dashCal = false; S.dashDet = null; S.dashCierre = null; }
    S.tab = destino; history.replaceState(null, '', '#' + S.tab); render(); window.scrollTo({ top: 0 }); },
  'menu-open': () => openMenu(),
  'menu-close': () => closeMenu(),
  refresh: () => loadAll()
});

function bindEvents() {
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-action]'); if (!t || t.disabled) return;
    const fn = Actions[t.dataset.action]; if (!fn) return;
    e.preventDefault();
    try { await fn(t, e); } catch (err) { console.error(err); toast(err.message || String(err), 'err'); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    for (const f of ChangeFilters) if (f(t)) return;
    const h = Changes[t.id]; if (h) h(t);
  });
  document.addEventListener('input', debounce(e => { const h = Inputs[e.target.id]; if (h) h(e.target); }, 250));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const x = $$('.modal-x').pop(); if (x) x.click(); else closeMenu(); } });
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (TABS.some(t => t[0] === h) && h !== S.tab) { S.tab = h; render(); } });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (S.tab === 'dashboard') render(); }, 400); });
}

(function boot() {
  const v = $('#app-version'); if (v) v.textContent = 'v' + APP_VERSION;
  const dv = $('#drawer-version'); if (dv) dv.textContent = 'v' + APP_VERSION;
  // MISAN: al abrir la app (el icono del móvil abre «#dashboard» o nada) se empieza en el hub;
  // al recargar, o con un enlace a otra pestaña, se respeta la pestaña
  const h = location.hash.slice(1); let vivo = false;
  try { vivo = sessionStorage.getItem('misan_vivo') === '1'; sessionStorage.setItem('misan_vivo', '1'); } catch (e) { /* sin almacenamiento */ }
  S.tab = TABS.some(t => t[0] === h) && (vivo || !['', 'hub', 'dashboard'].includes(h)) ? h : 'hub';
  if (location.hash.slice(1) !== S.tab) history.replaceState(null, '', '#' + S.tab);
  setupChartDefaults();
  Tema.aplicar();
  bindEvents();
  // La cabecera es fija: el contenido empieza justo debajo de su altura real (cambia en móvil, al rotar o con la barra offline)
  const hdr = $('.sticky');
  if (hdr) { const fit = () => document.documentElement.style.setProperty('--hdr', hdr.offsetHeight + 'px'); fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(hdr); else window.addEventListener('resize', fit); }
  iniciarPWA();
  if (!window.supabase) { toast('No se pudo cargar la librería de Supabase. Revisa tu conexión.', 'err', 6000); return; }
  arrancarAuth();
})();
