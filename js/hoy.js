'use strict';
/* =====================================================================
   MISAN · HOY  y  PERFILES DE LA FAMILIA
   ---------------------------------------------------------------------
   «Hoy»: una sola pantalla con lo de hoy de todas las apps: comidas del
   menú (con «hecho»), agenda de hoy y mañana, lo que vence o caduca hoy,
   la compra pendiente y el viaje en curso. Se abre desde el hub.
   Perfiles: cada persona que entra (según su cuenta) tiene su hub:
   orden de las apps, apps ocultas y qué sale primero (Avisos o Agenda).
   Se guarda en ajustes.perfil_<email>, así le sigue en cualquier móvil.
   ===================================================================== */

/* ---------- Perfil ---------- */
const emailPerfil = () => (typeof Auth !== 'undefined' && Auth.user && Auth.user.email || '').toLowerCase();
const perfilK = () => 'perfil_' + emailPerfil();
const miPerfil = () => ({ orden: [], ocultas: [], primero: 'todo', ...((emailPerfil() && typeof ajV === 'function' && ajV(perfilK())) || {}) });
/** Apps del hub en el orden de esta persona, sin las que ha ocultado. */
function appsDelPerfil() {
  const p = miPerfil(), ord = p.orden.filter(k => APPS.some(a => a.k === k));
  return [...ord.map(k => APPS.find(a => a.k === k)), ...APPS.filter(a => !ord.includes(a.k))].filter(a => !p.ocultas.includes(a.k));
}
function renderPerfilCard() {
  if (!emailPerfil()) return '';
  return `<div class="card"><div class="card-head"><h3>👤 Mi inicio</h3><span class="sub">Solo para ${esc(typeof nombreUsuario === 'function' ? nombreUsuario(emailPerfil()) : emailPerfil())}</span></div>
    <p class="small muted" style="margin-top:0">Ordena tus aplicaciones, oculta las que no uses y elige qué ves primero en «Tu semana». Cada uno de la familia tiene el suyo.</p>
    <div class="btn-row"><button class="btn" data-action="perfil-edit">Personalizar mi inicio</button></div></div>`;
}
Actions['perfil-edit'] = () => {
  const p = miPerfil(); let orden = [...p.orden.filter(k => APPS.some(a => a.k === k)), ...APPS.map(a => a.k).filter(k => !p.orden.includes(k))], ocultas = [...p.ocultas], primero = p.primero;
  const m = modal(`<h3>Mi inicio</h3><div class="small muted">Toca el ojo para ocultar una app de tu hub (seguirá en el buscador).</div><div id="pf-l" class="cpo-l" style="margin-top:10px"></div>
    <div class="aj-gt" style="margin-top:14px">Qué ves en «Tu semana» al abrir</div><div class="inv-seg"><button data-p="todo">Todo</button><button data-p="avisos">🔔 Avisos</button><button data-p="agenda">📅 Agenda</button></div>
    <div class="actions"><button class="btn primary" id="pf-ok">Guardar</button></div>`);
  const pinta = () => {
    m.el.querySelector('#pf-l').innerHTML = orden.map((k, i) => { const a = APPS.find(x => x.k === k), off = ocultas.includes(k);
      return `<div class="cpo-it ${off ? 'off' : ''}"><span>${esc(a.n)}</span><button data-o="${k}" aria-label="Ocultar o mostrar">${off ? '🙈' : '👁️'}</button><button data-i="${i}" data-d="-1" ${i ? '' : 'disabled'}>↑</button><button data-i="${i}" data-d="1" ${i < orden.length - 1 ? '' : 'disabled'}>↓</button></div>`; }).join('');
    m.el.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === primero));
  };
  m.el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.o) { const k = b.dataset.o; ocultas = ocultas.includes(k) ? ocultas.filter(x => x !== k) : [...ocultas, k]; pinta(); }
    else if (b.dataset.i) { const i = +b.dataset.i, j = i + +b.dataset.d; [orden[i], orden[j]] = [orden[j], orden[i]]; pinta(); }
    else if (b.dataset.p) { primero = b.dataset.p; pinta(); }
    else if (b.id === 'pf-ok') { const r = await withSaving(b, () => ajGuardar(perfilK(), { orden, ocultas, primero }), 'Tu inicio está guardado ✓'); if (r !== FAIL) { m.close(); render(); } }
  });
  pinta();
};

/* ---------- Hoy ---------- */
Views.hoy = () => {
  const el = $('#tab-hoy'); if (!el) return;
  const hoy = todayISO(), man = addDiasDsp(hoy, 1), ahora = new Date();
  const fecha = ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const moms = typeof momentosActivos === 'function' && menuOk() ? momentosActivos() : [];
  const kHoy = typeof kcalDia === 'function' ? kcalDia(hoy) : 0;
  const AG = typeof eventosFamilia === 'function' ? eventosFamilia() : null, evHoy = AG ? AG.ev.filter(e => e.ini.slice(0, 10) <= hoy) : [], evMan = AG ? AG.ev.filter(e => e.ini.slice(0, 10) === man) : [];
  const AV = typeof avisosMisan === 'function' ? avisosMisan().filter(x => x.d <= 1) : [];
  const nCompra = typeof compraActivos === 'function' && compraOk() ? compraActivos().length : 0;
  const viaje = typeof proximoViaje === 'function' && acOk('ac_rutas') ? proximoViaje() : null;
  const bloque = (t, html, extra = '') => `<section class="card hoy-b"><div class="hb-h"><h3>${t}</h3>${extra}</div>${html}</section>`;
  const espH = typeof especialesDe === 'function' ? especialesDe(hoy) : [];
  el.innerHTML = `<div class="hoy-h"><span>${esc(fecha)}</span><h2>Hoy</h2></div>
    ${espH.map(x => `<div class="card wk-esp hoy-esp"><span>${x.e}</span><b>${esc(x.txt)}</b></div>`).join('')}
    ${typeof tiempoHub === 'function' ? `<div class="hoy-tmp">${tiempoHub()}</div>` : ''}
    ${moms.length ? bloque('🍽️ Qué comemos', `<div class="mn-hoy-l">${moms.map(m => huecoMenu(hoy, m, true)).join('')}</div>`, `<span>${kHoy ? kHoy + ' kcal' : ''}</span>`) : ''}
    ${AG ? bloque('📅 Agenda', `${evHoy.length ? `<div class="ag-l">${evHoy.map(filaEvento).join('')}</div>` : '<div class="small muted">Nada en el calendario hoy.</div>'}
      ${evMan.length ? `<div class="aj-gt" style="margin-top:10px">Mañana</div><div class="ag-l">${evMan.map(filaEvento).join('')}</div>` : ''}`) : ''}
    ${bloque('🔔 Lo urgente', AV.length ? `<div class="av-l">${AV.map(filaAviso).join('')}</div>` : `<div class="hb-ok">${icono('check')}<span>Nada urgente hoy.</span></div>`)}
    ${viaje ? bloque('🚐 Viaje', `<button class="hoy-v" data-action="hoy-viaje" data-id="${viaje.id}"><b>${esc(viaje.nombre)}</b><small>${estadoRuta(viaje)[1]} · ${(viaje.paradas || []).length} paradas</small></button>`) : ''}
    ${nCompra ? `<button class="card hoy-c" data-action="tab" data-tab="compra">🛒 <b>${nCompra}</b> cosa${nCompra === 1 ? '' : 's'} en la lista de la compra <span>›</span></button>` : ''}`;
};
Actions['hoy-viaje'] = el => { S.acRuta = el.dataset.id; Actions.tab({ dataset: { tab: 'ac-rutas' } }); };

/* =====================================================================
   ORDENAR LAS APPS DEL HUB ARRASTRANDO
   Mantén pulsada una app (en el móvil) o arrástrala (con el ratón): las
   apps tiemblan, la mueves a su sitio y al soltar se guarda en tu inicio.
   ===================================================================== */
(function arrastrarApps() {
  let pulsado = null, t = null, arr = null, x0 = 0, y0 = 0, fantasma = null, movido = false, bloqueaClick = false;
  const dock = () => document.querySelector('.hb-dock');
  const fin = async guardar => {
    clearTimeout(t); t = null;
    if (arr) {
      arr.classList.remove('arrastrando'); arr.style.transform = '';
      if (fantasma) { fantasma.remove(); fantasma = null; }
      const d = dock(); if (d) d.classList.remove('editando');
      document.body.classList.remove('arrastrando-app');
      if (guardar && movido && d) {
        const orden = [...d.querySelectorAll('.hb-ico')].map(b => b.dataset.app), p = miPerfil();
        const todas = [...orden, ...APPS.map(a => a.k).filter(k => !orden.includes(k))];
        try { await ajGuardar(perfilK(), { ...p, orden: todas }); toast('Orden guardado ✓', 'ok', 1800); } catch (e) { toast('No se ha podido guardar el orden', 'err'); }
      }
      bloqueaClick = true; setTimeout(() => { bloqueaClick = false; }, 350);
    }
    arr = null; pulsado = null; movido = false;
  };
  const empezar = (el, x, y) => {
    arr = el; const d = dock(); if (!d) return;
    d.classList.add('editando'); el.classList.add('arrastrando'); document.body.classList.add('arrastrando-app');
    if (navigator.vibrate) try { navigator.vibrate(15); } catch (e) { /* sin vibración */ }
    x0 = x; y0 = y;
  };
  const mover = (x, y) => {
    if (!arr) return;
    arr.style.transform = `translate(${x - x0}px,${y - y0}px) scale(1.12)`;
    arr.style.pointerEvents = 'none';
    const bajo = document.elementFromPoint(x, y), dest = bajo && bajo.closest('.hb-ico');
    arr.style.pointerEvents = '';
    if (dest && dest !== arr && dest.parentNode === arr.parentNode) {
      const r = arr.getBoundingClientRect(), L = [...arr.parentNode.children], iA = L.indexOf(arr), iD = L.indexOf(dest);
      dest.parentNode.insertBefore(arr, iA < iD ? dest.nextSibling : dest);
      const r2 = arr.getBoundingClientRect(); x0 += r2.left - r.left; y0 += r2.top - r.top;   // que siga bajo el dedo
      arr.style.transform = `translate(${x - x0}px,${y - y0}px) scale(1.12)`; movido = true;
    }
  };
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest && e.target.closest('.hb-ico'); if (!el || e.button > 0) return;
    pulsado = el; x0 = e.clientX; y0 = e.clientY;
    clearTimeout(t);
    t = setTimeout(() => { if (pulsado === el) empezar(el, x0, y0); }, e.pointerType === 'mouse' ? 220 : 420);
  });
  document.addEventListener('pointermove', e => {
    if (arr) { mover(e.clientX, e.clientY); return; }
    if (pulsado && (Math.abs(e.clientX - x0) > 8 || Math.abs(e.clientY - y0) > 8)) {
      if (e.pointerType === 'mouse') { empezar(pulsado, x0, y0); mover(e.clientX, e.clientY); } else { clearTimeout(t); pulsado = null; }   // en el móvil, mover antes de tiempo es desplazar la pantalla
    }
  });
  // En el iPhone, mientras se arrastra no se desplaza la pantalla
  document.addEventListener('touchmove', e => { if (arr) e.preventDefault(); }, { passive: false });
  document.addEventListener('pointerup', () => fin(true));
  document.addEventListener('pointercancel', () => fin(false));
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.hb-ico')) e.preventDefault(); });
  // Tras arrastrar, el «clic» de soltar no abre la app
  document.addEventListener('click', e => { if (bloqueaClick && e.target.closest && e.target.closest('.hb-ico')) { e.stopPropagation(); e.preventDefault(); } }, true);
})();

/* =====================================================================
   RESPONSABLE DE CADA EVENTO DE LA AGENDA
   Se elige en MISAN (no en Google Calendar): tocando el evento en el hub.
   Se puede asignar a ese día o a todas las veces que se repite.
   Ajustes: agenda_resp = { ev: { 'título|inicio': persona }, tit: { título: persona } }
   ===================================================================== */
const PERSONAS = [['luis', 'Luis', '👨🏻'], ['julia', 'Julia', '👩🏻'], ['familia', 'Familia', '👨🏻‍👩🏻‍👧🏻']];   // tono de piel claro
const respMapa = () => { const m = { ev: {}, tit: {}, ...((typeof ajV === 'function' && ajV('agenda_resp')) || {}) }, U = k => String(k).toLocaleUpperCase('es-ES');
  // las claves en mayúsculas, como los eventos (así sirven las asignaciones hechas antes del cambio)
  return { ev: Object.fromEntries(Object.entries(m.ev).map(([k, v]) => [U(k), v])), tit: Object.fromEntries(Object.entries(m.tit).map(([k, v]) => [U(k), v])) }; };
const claveEv = e => `${e.t}|${e.ini}`;
function responsableDe(e) { const m = respMapa(), ke = m.ev[claveEv(e)], k = ke === '-' ? null : ke || m.tit[e.t]; return PERSONAS.find(p => p[0] === k) || null; }
/** Icono de la persona: emoji con tono de piel; la familia, un dibujo de grupo (el emoji de familia con tono de piel no se ve bien en todos los equipos). */
const caraResp = p => p[0] === 'familia' ? icono('users') : p[2];
const chipResp = e => { const p = responsableDe(e); return p ? `<span class="resp-sq resp-${p[0]}" title="Se encarga ${p[1]}"><span>${caraResp(p)}</span><b>${p[1]}</b></span>` : ''; };
Actions['ev-resp'] = el => {
  const A = eventosFamilia(); if (!A) return;
  const e = A.ev.find(x => claveEv(x) === el.dataset.k); if (!e) return;
  const act = responsableDe(e), m0 = respMapa(), esSerie = !!m0.tit[e.t] && !m0.ev[claveEv(e)];
  const repite = A.ev.filter(x => x.t === e.t).length > 1;
  const m = modal(`<h3>${esc(e.t)}</h3><div class="small muted">${fmtDate(e.ini.slice(0, 10))}${e.todo ? ' · todo el día' : ' · ' + e.ini.slice(11, 16)}${e.lugar ? ' · ' + esc(e.lugar) : ''}</div>
    <div class="aj-gt" style="margin-top:14px">¿Quién se encarga?</div>
    <div class="resp-op">${PERSONAS.map(p => `<button class="${act && act[0] === p[0] ? 'on' : ''} rp-${p[0]}" data-p="${p[0]}"><span>${caraResp(p)}</span>${p[1]}</button>`).join('')}<button class="${act ? '' : 'on'}" data-p=""><span>➖</span>Nadie</button></div>
    ${repite ? `<label class="chk" style="margin-top:12px"><input type="checkbox" id="resp-serie" ${esSerie ? 'checked' : ''}> Todas las veces que se repite «${esc(e.t)}»</label>` : ''}`);
  m.el.classList.add('dsp-modal');
  m.el.querySelector('.resp-op').addEventListener('click', async ev => {
    const b = ev.target.closest('[data-p]'); if (!b) return;
    const p = b.dataset.p, serie = !!(m.el.querySelector('#resp-serie') || {}).checked, mapa = respMapa(), k = claveEv(e);
    const nuevo = { ev: { ...mapa.ev }, tit: { ...mapa.tit } };
    if (serie) { delete nuevo.ev[k]; for (const x of A.ev.filter(y => y.t === e.t)) delete nuevo.ev[claveEv(x)]; if (p) nuevo.tit[e.t] = p; else delete nuevo.tit[e.t]; }
    else { if (p) nuevo.ev[k] = p; else { delete nuevo.ev[k]; if (nuevo.tit[e.t]) nuevo.ev[k] = '-'; } }
    // limpia lo de eventos que ya pasaron
    const hoy = todayISO(); for (const kk of Object.keys(nuevo.ev)) if ((kk.split('|')[1] || '').slice(0, 10) < addDiasDsp(hoy, -2)) delete nuevo.ev[kk];
    const r = await withSaving(b, () => ajGuardar('agenda_resp', nuevo)); if (r !== FAIL) { m.close(); render(); }
  });
};
