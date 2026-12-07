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
  el.innerHTML = `<div class="hoy-h"><span>${esc(fecha)}</span><h2>Hoy</h2></div>
    ${moms.length ? bloque('🍽️ Qué comemos', `<div class="mn-hoy-l">${moms.map(m => huecoMenu(hoy, m, true)).join('')}</div>`, `<span>${kHoy ? kHoy + ' kcal' : ''}</span>`) : ''}
    ${AG ? bloque('📅 Agenda', `${evHoy.length ? `<div class="ag-l">${evHoy.map(filaEvento).join('')}</div>` : '<div class="small muted">Nada en el calendario hoy.</div>'}
      ${evMan.length ? `<div class="aj-gt" style="margin-top:10px">Mañana</div><div class="ag-l">${evMan.map(filaEvento).join('')}</div>` : ''}`) : ''}
    ${bloque('🔔 Lo urgente', AV.length ? `<div class="av-l">${AV.map(filaAviso).join('')}</div>` : `<div class="hb-ok">${icono('check')}<span>Nada urgente hoy.</span></div>`)}
    ${viaje ? bloque('🚐 Viaje', `<button class="hoy-v" data-action="hoy-viaje" data-id="${viaje.id}"><b>${esc(viaje.nombre)}</b><small>${estadoRuta(viaje)[1]} · ${(viaje.paradas || []).length} paradas</small></button>`) : ''}
    ${nCompra ? `<button class="card hoy-c" data-action="tab" data-tab="compra">🛒 <b>${nCompra}</b> cosa${nCompra === 1 ? '' : 's'} en la lista de la compra <span>›</span></button>` : ''}`;
};
Actions['hoy-viaje'] = el => { S.acRuta = el.dataset.id; Actions.tab({ dataset: { tab: 'ac-rutas' } }); };
