'use strict';
/* =====================================================================
   MISAN · LA APP DE LA FAMILIA
   ---------------------------------------------------------------------
   El hub es la primera pantalla: saludo, lo próximo que hay que atender
   y un acceso a cada aplicación de la familia (APPS, en estado.js).
   Finanzas es una aplicación más; Alimentación lleva el
   frigorífico; Bebé, Casa, Documentos y Personal son esqueletos.
   Todas comparten el mismo inicio de sesión, Supabase y ajustes.
   Para añadir una aplicación: su entrada en APPS, sus pestañas en TABS,
   sus <section> en index.html y su Views.<pestaña>.
   Depende de: estado.js, iconos.js, calculos.js, despensa.js, vencimientos.js
   ===================================================================== */

Object.assign(ICONOS, {
  apple: '<path d="M12 7.5c-1.4-1.3-3.6-1.7-5.2-.6C4.6 8.4 4.4 12 5.8 15.2 7 18 9 20.6 10.6 20.2c.7-.2 1-.5 1.4-.5s.7.3 1.4.5c1.6.4 3.6-2.2 4.8-5 1.4-3.2 1.2-6.8-1-8.3-1.6-1.1-3.8-.7-5.2.6"/><path d="M12 7.5c0-2 1-3.6 3-4.3"/>',
  baby: '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01"/><path d="M9.5 14.5a3.5 3.5 0 0 0 5 0"/><path d="M12 3c-1 1.2-1 2.6 0 3.5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 10h18"/>',
  run: '<circle cx="14" cy="4.5" r="1.8"/><path d="M8 21l3-6 3 2v4M6 12l3-4h4l2 3 3 1"/><path d="M11 15l-1-4"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  arrowr: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevl: '<path d="M15 5l-7 7 7 7"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
});

const appPorClave = k => APPS.find(a => a.k === k);
S.ultimaApp = S.ultimaApp || {};

/* ---------- Cabecera: cambia con la aplicación ---------- */
function pintarCabecera(app) {
  const lg = $('#app-logo'), b1 = $('#brand-1'), b2 = $('#brand-2'), hb = $('#hub-btn');
  if (hb) hb.hidden = S.tab === 'hub';
  if (lg) {
    lg.classList.toggle('logo-misan', !app);
    lg.style.background = app ? `linear-gradient(135deg,${app.c1},${app.c2})` : '';
    lg.innerHTML = !app ? '<img src="icons/icono.svg" alt="" draggable="false">' : app.k === 'finanzas' ? '€' : icono(app.i);
    lg.title = app ? 'Volver a MISAN' : 'MISAN';
  }
  if (b1) b1.textContent = 'MISAN';
  if (b2) b2.textContent = app ? app.n : S.tab === 'misan-ajustes' ? 'Ajustes' : 'Miñán Sánchez';
  document.title = app ? `${app.n} · MISAN` : 'MISAN · Familia Miñán Sánchez';
}

/** Barra de la aplicación (fuera de Finanzas): su icono, su nombre y, si tiene varias, sus pestañas. */
/* Iconos de línea de Alimentación (mismo trazo que el resto de la app) */
Object.assign(ICONOS, {
  cesta: '<path d="M4 9h16l-1.6 9.2a2 2 0 0 1-2 1.8H7.6a2 2 0 0 1-2-1.8L4 9z"/><path d="M8.5 9 11 4M15.5 9 13 4M9 13v3M12 13v3M15 13v3"/>',
  chef: '<path d="M7 14.5A4 4 0 0 1 6.5 6.6 4.5 4.5 0 0 1 12 4a4.5 4.5 0 0 1 5.5 2.6 4 4 0 0 1-.5 7.9"/><path d="M7 14.5V20h10v-5.5M7 17h10"/>',
  nevera: '<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M6 10h12M9 6.5v1.5M9 13v3"/>',
  ruta: '<circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="5" r="2.2"/><path d="M8.2 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.8"/>',
  caja: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  maleta: '<rect x="5" y="7" width="14" height="13" rx="2.5"/><path d="M9 7V4.5h6V7M9 11v5M15 11v5M8 20v1.5M16 20v1.5"/>',
  chevR: '<path d="m9 5 7 7-7 7"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  camara: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  tarro: '<path d="M8 3h8v3H8zM7 6h10l1 3v9.5A2.5 2.5 0 0 1 15.5 21h-7A2.5 2.5 0 0 1 6 18.5V9l1-3z"/><path d="M6 12h12M6 17h12"/>'
});
function pintarBarraApp(app) {
  requestAnimationFrame(() => { const on = document.querySelector('.ab-tabs .on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  const bar = $('#appbar'); if (!bar) return;
  if (!app || app.k === 'finanzas' || app.esqueleto) { bar.hidden = true; bar.innerHTML = ''; return; }
  const nombre = k => (TABS.find(t => t[0] === k) || [k, k])[1];
  bar.hidden = false;
  bar.style.setProperty('--c1', app.c1); bar.style.setProperty('--c2', app.c2);
  const pest = app.tabs.filter(k => k !== app.ajustes);
  // Ajustes de cada app: se entra tocando la foto de perfil (arriba a la derecha)
  // El nombre de la app ya está en la cabecera: aquí solo pestañas y ajustes
  bar.innerHTML = `${app.barra ? `<div class="ab-tabs ab-big">${app.barra.map(([k, l, g, ic]) => { const on = (g || [k]).includes(S.tab), dest = g ? (g.includes(S.ultimaInv) ? S.ultimaInv : g[0]) : k;
      return `<button class="${on ? 'on' : ''}" data-action="tab" data-tab="${dest}">${ic ? `<span class="ab-e">${icono(ic)}</span>` : ''}<span>${esc(l)}</span></button>`; }).join('')}</div>`
    : pest.length > 1 ? `<div class="ab-tabs">${pest.map(k => `<button class="${k === S.tab ? 'on' : ''}" data-action="tab" data-tab="${k}">${esc(nombre(k))}</button>`).join('')}</div>` : `<div class="ab-sub">${esc(app.d)}</div>`}`;
}

/* ---------- Datos del hub (todo opcional: si algo falta, el hub se pinta igual) ---------- */
const seguro = (fn, def) => { try { return fn(); } catch (e) { console.warn(e); return def; } };
const cuandoTxt = d => d < 0 ? (d === -1 ? 'ayer' : `hace ${-d} días`) : d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} días`;

function datosHub() {
  const conDatos = S.connected && S.loaded;
  const fin = conDatos ? seguro(() => { const ym = mesActual(), st = periodStats([ym]); return { ym, gastos: st.gastos, ingresos: st.ingresos, ahorro: st.ahorro }; }, null) : null;
  const dspOk = conDatos && typeof despensaOk === 'function' && despensaOk();
  const dsp = dspOk ? seguro(() => resumenDespensa(), null) : null;
  const urgDsp = dspOk ? seguro(() => dspActivos().map(x => ({ x, e: estadoCaducidad(x) })).filter(o => ['caducado', 'hoy', 'pronto'].includes(o.e.k)), []) : [];
  const venc = conDatos && typeof listaVencimientos === 'function' ? seguro(() => listaVencimientos(30).filter(v => v.dias >= -7 && v.dias <= 14), []) : [];
  // «Lo próximo»: lo que caduca y lo que vence, juntos y por fecha
  const prox = [
    ...urgDsp.map(o => ({ app: 'alimentacion', ic: 'apple', t: o.x.nombre, sub: (o.e.k === 'caducado' ? 'Caducado: revísalo' : 'Caduca ' + cuandoTxt(o.e.d)) + ' · ' + DSP_UBI[o.x.ubicacion || 'despensa'][1], d: o.e.d, tab: tabDeUbi(o.x.ubicacion) })),
    ...venc.map(v => ({ app: 'finanzas', ic: (typeof VENC_TIPOS !== 'undefined' && VENC_TIPOS[v.tipo] || ['calendar'])[0], t: v.titulo, sub: (v.dias < 0 ? 'Venció ' : 'Vence ') + cuandoTxt(v.dias) + (v.importe ? ` · ${fmtEUR(v.importe, 0)}` : ''), d: v.dias, tab: (typeof VENC_TAB !== 'undefined' && VENC_TAB[v.tipo]) || 'vencimientos' }))
  ].sort((a, b) => a.d - b.d);
  return { conDatos, fin, dsp, urgDsp, venc, prox };
}

function fraseHub(D) {
  if (!D.conDatos) return 'Conecta la app en Ajustes para ver lo de hoy.';
  const p = [], nU = D.urgDsp.length, nV = D.venc.filter(v => v.dias >= 0 && v.dias <= 7).length;
  if (nU) p.push(`${nU} ${nU > 1 ? 'cosas caducan' : 'cosa caduca'} pronto`);
  if (nV) p.push(`${nV} ${nV > 1 ? 'vencimientos' : 'vencimiento'} esta semana`);
  return p.length ? `Hoy toca mirar: ${p.join(' y ')}.` : 'Todo en orden. Nada urgente en casa.';
}

/* ---------- Agenda de la familia (calendario compartido de Google) ----------
   La trae cada media hora la tarea calendario.yml de GitHub a ajustes.calendario_familia. */
const DSEM_AG = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MES_AG = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function eventosFamilia() {
  const v = typeof ajV === 'function' ? ajV('calendario_familia') : null;
  if (!v || !Array.isArray(v.eventos)) return null;
  const ahora = new Date(), hoy = todayISO(), hm = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  // En mayúsculas aunque la tarea de GitHub aún no haya pasado (los datos ya guardados)
  const may = s => s ? String(s).toLocaleUpperCase('es-ES') : s;
  const ev = v.eventos.map(e => ({ ...e, t: may(e.t), lugar: may(e.lugar) })).filter(e => { const f = e.fin || e.ini; return e.todo ? f.slice(0, 10) >= hoy : (f.slice(0, 10) > hoy || (f.slice(0, 10) === hoy && f.slice(11, 16) >= hm)); });
  return { ev, actualizado: v.actualizado };
}
function filaEvento(e) {
  const dia = e.ini.slice(0, 10), d = diasHasta(dia), [y, m, dd] = dia.split('-').map(Number), dw = new Date(y, m - 1, dd).getDay();
  const cuando = d <= 0 ? 'Hoy' : d === 1 ? 'Mañana' : d < 7 ? `En ${d} días` : '';
  const hora = e.todo ? (e.fin && e.fin !== dia ? `Hasta el ${+e.fin.slice(8, 10)} ${MES_AG[+e.fin.slice(5, 7) - 1]}` : 'Todo el día') : e.ini.slice(11, 16) + (e.fin ? '–' + e.fin.slice(11, 16) : '');
  return `<div class="ag-ev ${d <= 0 ? 'hoy' : d === 1 ? 'man' : ''}">
    <div class="ag-d"><small>${DSEM_AG[dw]}</small><b>${dd}</b><small>${MES_AG[m - 1]}</small></div>
    <div class="ag-t"><b>${esc(e.t)}</b><small>${esc(hora)}${e.lugar ? ` · ${esc(e.lugar)}` : ''}</small></div>
    ${typeof chipResp === 'function' && chipResp(e) ? chipResp(e) : cuando ? `<span class="ag-c">${cuando}</span>` : ''}</div>`;
}
function agendaHub() {
  const A = eventosFamilia();
  if (!A) return `<section class="hb-ag"><div class="hb-h"><h3>📅 Agenda de la familia</h3></div>
    <div class="small muted">Aquí saldrán los eventos del calendario compartido de Google. Falta conectarlo: <button class="link-btn" data-action="ag-ayuda">cómo se hace</button>.</div></section>`;
  const todos = S.agTodo, L = todos ? A.ev : A.ev.slice(0, 5);
  const act = A.actualizado ? Math.round((Date.now() - Date.parse(A.actualizado)) / 60000) : null;
  return `<section class="hb-ag"><div class="hb-h"><h3>📅 Agenda de la familia</h3><span>${act === null ? '' : act < 60 ? `hace ${Math.max(1, act)} min` : act < 1440 ? `hace ${Math.round(act / 60)} h` : `hace ${Math.round(act / 1440)} d`}</span></div>
    ${L.length ? `<div class="ag-l">${L.map(filaEvento).join('')}</div>` : '<div class="small muted" style="padding:6px 2px">No hay nada en el calendario en los próximos meses.</div>'}
    ${A.ev.length > 5 ? `<button class="hb-more" data-action="ag-todo">${todos ? 'Ver solo los 5 próximos' : `Ver todos (${A.ev.length})`}</button>` : ''}</section>`;
}
Object.assign(Actions, {
  'ag-todo': () => { S.agTodo = !S.agTodo; render(); },
  'ag-ayuda': () => { const m = modal(`<h3>Conectar el calendario de Google</h3>
    <ol class="ag-pasos"><li>En el ordenador, abre <b>calendar.google.com</b> → junto al calendario de la familia, <b>⋮ › Configuración y uso compartido</b>.</li>
      <li>Baja hasta <b>«Dirección secreta en formato iCal»</b> y cópiala (es privada: no la compartas).</li>
      <li>En GitHub, en el repositorio de la app: <b>Settings › Secrets and variables › Actions › New repository secret</b>. Nombre: <code>GCAL_ICS_URL</code>; valor: la dirección copiada.</li>
      <li>En <b>Actions › Calendario de la familia › Run workflow</b>. En un minuto salen aquí los eventos; luego se actualizan solos cada media hora.</li></ol>
    <div class="actions"><button class="btn primary" data-close>Entendido</button></div>`); m.el.querySelector('[data-close]').addEventListener('click', m.close); }
});

/* ---------- Tarjetas de las aplicaciones ---------- */
function tarjetaApp(a, D) {
  let cuerpo = '', ancha = !a.esqueleto;
  if (a.k === 'finanzas') {
    cuerpo = D.fin ? `<div class="hb-num"><span>Gastado este mes</span><b>${fmtEUR(D.fin.gastos, 0)}</b></div>
      <div class="hb-meta"><span>Ingresos <b>${fmtEUR(D.fin.ingresos, 0)}</b></span><span class="${D.fin.ahorro >= 0 ? 'pos' : 'neg'}">Ahorro <b>${fmtEUR(D.fin.ahorro, 0)}</b></span></div>`
      : '<div class="hb-meta"><span>Movimientos, patrimonio, metas y previsión</span></div>';
  } else if (a.k === 'alimentacion') {
    if (D.dsp) {
      const urg = D.urgDsp.slice().sort((x, y) => x.e.d - y.e.d);
      const nU = u => dspActivos().filter(x => x.ubicacion === u).length;
      cuerpo = `<div class="hb-num"><span>En casa</span><b>${D.dsp.n} <small>productos</small></b></div>
        <div class="hb-meta hb-sitios">${Object.entries(DSP_UBI).map(([u, [e, l]]) => `<span>${e} ${l} <b>${nU(u)}</b></span>`).join('')}</div>
        ${urg.length ? `<div class="hb-pills">${urg.slice(0, 3).map(o => `<span class="${o.e.cls}">${estimarProducto(o.x.nombre).emoji} ${esc(o.x.nombre)}</span>`).join('')}${urg.length > 3 ? `<span>+${urg.length - 3}</span>` : ''}</div>`
          : '<div class="hb-meta"><span class="pos">Nada caduca en los próximos días</span></div>'}`;
    } else cuerpo = '<div class="hb-meta"><span>Escanea el ticket del súper y te aviso antes de que caduque</span></div>';
  } else cuerpo = '<div class="hb-soon">Próximamente</div>';
  return `<button class="hb-app ${ancha ? 'ancha' : 'mini'} ${a.esqueleto ? 'esq' : ''}" data-action="app-open" data-app="${a.k}" style="--c1:${a.c1};--c2:${a.c2}">
    <span class="hb-glow" aria-hidden="true"></span>
    <span class="hb-top"><span class="hb-ic">${a.k === 'finanzas' ? '<b>€</b>' : icono(a.i)}</span>${ancha ? `<span class="hb-go">${icono('arrowr')}</span>` : ''}</span>
    <span class="hb-name">${esc(a.n)}${a.marca ? `<small>${esc(a.marca)}</small>` : ''}</span>
    <span class="hb-desc">${esc(a.d)}</span>
    ${cuerpo}</button>`;
}

/** Línea corta bajo cada app del hub: su dato de un vistazo. */
function miniApp(a, D) {
  if (a.esqueleto) return 'Próximamente';
  if (a.k === 'autocaravana') { const v = typeof proximoViaje === 'function' && acOk('ac_rutas') ? proximoViaje() : null; return v ? `${v.nombre} · ${estadoRuta(v)[1].toLowerCase()}` : 'Rutas e inventario'; }
  if (a.k === 'finanzas') return D.fin ? `${fmtEUR(D.fin.gastos, 0)} este mes` : 'Cuentas y patrimonio';
  if (a.k === 'alimentacion') { if (!D.dsp) return 'Frigo, compra y menú'; const nC = typeof compraActivos === 'function' ? compraActivos().length : 0; return D.urgDsp.length ? `${D.urgDsp.length} caduca${D.urgDsp.length === 1 ? '' : 'n'} pronto` : nC ? `${nC} en la compra` : `${D.dsp.n} en casa`; }
  return a.d;
}
function filaAviso(x) {
  const a = appPorClave(x.app) || { c1: '#94a3b8', c2: '#475569' };
  return `<button class="av-it ${x.nivel}" data-action="tab" data-tab="${x.tab}" style="--c1:${a.c1};--c2:${a.c2}">
    <span class="av-ic">${icono(x.ic)}</span><span class="av-tx"><b>${esc(x.t)}</b><small>${esc(x.sub)}</small></span><span class="av-app">${esc(a.n || '')}</span></button>`;
}
Views.hub = () => {
  const el = $('#tab-hub'); if (!el) return;
  const D = datosHub(), ahora = new Date(), h = ahora.getHours();
  const saludo = h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  const quien = Auth && Auth.user && typeof nombreUsuario === 'function' ? nombreUsuario(Auth.user.email) : '';
  const fecha = ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const AV = D.conDatos && typeof avisosMisan === 'function' ? avisosMisan() : [], porApp = {};
  for (const x of AV) if (x.nivel !== 'info') porApp[x.app] = (porApp[x.app] || 0) + 1;
  const urg = AV.filter(x => x.nivel === 'rojo').length, AG = typeof eventosFamilia === 'function' ? eventosFamilia() : null;
  const evHoy = AG ? AG.ev.filter(e => e.ini.slice(0, 10) <= todayISO()).length : 0;
  const frase = !D.conDatos ? 'Conecta la app en Ajustes para ver lo de hoy.'
    : [urg ? `${urg} aviso${urg === 1 ? '' : 's'} urgente${urg === 1 ? '' : 's'}` : '', evHoy ? `${evHoy} evento${evHoy === 1 ? '' : 's'} hoy` : ''].filter(Boolean).join(' · ') || 'Todo en orden. Nada urgente en casa.';
  const hoyMenu = typeof menuOk === 'function' && menuOk() ? ['comida', 'cena'].map(m => (S.menu || []).find(x => x.fecha === todayISO() && x.momento === m)).filter(Boolean) : [];
  const L = S.avTodo ? AV : AV.slice(0, 5);
  const espHoy = typeof especialesDe === 'function' ? [...especialesDe(todayISO()), ...(typeof eventosFamilia === 'function' && eventosFamilia() ? eventosFamilia().ev.filter(e => e.ini.slice(0, 10) === todayISO() && esEventoEspecial(e)).map(e => ({ e: '🎉', txt: e.t })) : [])] : [];
  el.innerHTML = `<div class="hb hb2">
    <section class="hb-hero ${espHoy.length ? 'fiesta' : ''}">
      <div class="hb-aurora" aria-hidden="true" style="--ad:-${((Date.now() / 1000) % 44).toFixed(2)}s"><i></i><i></i><i></i><i></i></div>
      ${espHoy.length ? '<div class="hb-confeti" aria-hidden="true">' + Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 6) * .4}s;--c:${['#fbbf24', '#f472b6', '#60a5fa', '#34d399', '#fff'][i % 5]}"></i>`).join('') + '</div>' : ''}
      <div class="hb-hero-in">
        <div class="hb-top2"><div class="hb-saludo">
        <div class="hb-date">${esc(fecha)}</div>
        <h1 class="hb-hi">${saludo}${quien ? `, <span>${esc(quien)}</span>` : ''}</h1>
        ${espHoy.map(x => `<div class="hb-esp">${x.e} ${esc(x.txt)}</div>`).join('')}
        <p class="hb-say">${esc(frase)}</p>
        ${hoyMenu.length ? `<button class="hb-menu" data-action="tab" data-tab="menu">${hoyMenu.map(x => `<span>${x.momento === 'cena' ? '🌙' : '🍽️'} ${esc(x.plato)}</span>`).join('')}</button>` : ''}
        </div><div class="hb-tiempo">${typeof tiempoHub === 'function' ? tiempoHub() : ''}</div></div>
        <div class="hb-btns"><button class="hb-hoy" data-action="tab" data-tab="hoy">☀️ Hoy</button><button class="hb-search" data-action="ir-a">${icono('search')}<span>Buscar en MISAN…</span><kbd>⌘K</kbd></button></div>
      </div>
    </section>
    ${!S.connected ? `<div class="banner amber hb-conn">La app aún no está conectada a Supabase. <button class="btn sm" data-action="tab" data-tab="misan-ajustes">Configurar en Ajustes</button></div>` : ''}
    <section class="hb-dock no-swipe ${_tabPrev === 'hub' ? 'quieto' : ''}">${(typeof appsDelPerfil === 'function' ? appsDelPerfil() : APPS).map((a, i) => `<button class="hb-ico ${a.esqueleto ? 'esq' : ''}" data-action="app-open" data-app="${a.k}" style="--c1:${a.c1};--c2:${a.c2};--i:${i}">
      <span class="hb-sq">${a.k === 'finanzas' ? '<b>€</b>' : icono(a.i)}${porApp[a.k] ? `<i class="hb-bd">${porApp[a.k]}</i>` : ''}</span>
      <span class="hb-in">${esc(a.n)}</span><small>${esc(miniApp(a, D))}</small></button>`).join('')}</section>
    ${typeof wrappedHub === 'function' ? wrappedHub() : ''}
    ${semanaHub(AV, D)}
    <div class="hb-acc">
      <button data-action="quick-open" data-tipo="gasto">${icono('plus')}<span>Gasto</span></button>
      <button data-action="dsp-scan">${icono('receipt')}<span>Ticket</span></button>
      <button data-action="tab" data-tab="compra">🛒<span>Compra</span></button>
      <button data-action="tab" data-tab="menu">📅<span>Menú</span></button>
    </div>
    <footer class="hb-foot"><span>MISAN · v${APP_VERSION}</span><button class="link-btn" data-action="tab" data-tab="misan-ajustes">Ajustes de MISAN</button></footer>
  </div>`;
};
Actions['av-todo'] = () => { S.avTodo = !S.avTodo; render(); };

/* ---------- «Esta semana»: tira de 7 días (como el Calendario del iPhone) ----------
   Arriba, lo pendiente (vencido o caducado) en una franja. Debajo, los 7 días desde hoy con
   puntos: azul = eventos de la agenda, rojo/ámbar = avisos. En el móvil se toca un día y sale
   su lista; en el ordenador se ven los 7 días a la vez, como columnas. */
function semanaHub(AV, D) {
  const AG = eventosFamilia(), hoy = todayISO(), sel = Math.min(6, Math.max(0, S.semDia || 0)), off = S.semOff || 0;
  const dias = Array.from({ length: 7 }, (_, j) => { const i = off * 7 + j, iso = addDiasDsp(hoy, i), t = new Date(iso + 'T12:00:00');
    const ev = (AG ? AG.ev : []).filter(e => e.ini.slice(0, 10) <= iso && (e.fin || e.ini).slice(0, 10) >= iso).sort((x, y) => (x.todo ? '' : x.ini).localeCompare(y.todo ? '' : y.ini));
    const av = AV.filter(x => (i === 0 ? x.d === 0 : x.d === i));
    const esp = typeof especialesDe === 'function' ? [...especialesDe(iso), ...ev.filter(esEventoEspecial).map(e => ({ e: '🎉', txt: e.t }))] : [];
    // Salidas en autocaravana: las rutas de la app mandan; un evento de Google que hable de la autocaravana ese día se oculta
    const vj = viajesDia(iso), evAC = ev.filter(esEventoAC), ev2 = ev.filter(e => !esEventoAC(e));
    if (!vj.length) evAC.forEach(e => vj.push(viajeDeEvento(e, iso)));
    return { i, j, iso, t, ev: ev2, av, esp, vj }; });
  const pend = off ? [] : AV.filter(x => x.d < 0), luego = AV.filter(x => x.d > dias[6].i).length + (AG ? AG.ev.filter(e => e.ini.slice(0, 10) > dias[6].iso).length : 0);
  const peso = { rojo: 0, ambar: 1, info: 2 };
  const dot = d => `${d.av.some(x => x.nivel === 'rojo') ? '<i class="r"></i>' : d.av.some(x => x.nivel === 'ambar') ? '<i class="a"></i>' : d.av.length ? '<i class="g"></i>' : ''}${d.vj.length ? '<i class="v"></i>' : ''}${d.ev.slice(0, 3).map(() => '<i class="e"></i>').join('')}`;
  const nomDia = d => d.i === 0 ? 'Hoy' : d.i === 1 ? 'Mañana' : d.i === -1 ? 'Ayer' : d.t.toLocaleDateString('es-ES', { weekday: 'long' });
  const filas = d => { const L = [...d.vj.map(filaViajeW), ...d.av.sort((x, y) => peso[x.nivel] - peso[y.nivel]).map(filaAvisoW), ...d.ev.map(filaEventoW)];
    const E = d.esp.map(x => `<div class="wk-esp"><span>${x.e}</span><b>${esc(x.txt)}</b></div>`).join('');
    return E + (L.length ? L.join('') : d.esp.length ? '' : '<div class="wk-nada">Nada este día</div>'); };
  return `<section class="hb-wk">
    <div class="wk-h"><h3>${off === 0 ? 'Esta semana' : off === 1 ? 'Próxima semana' : off === -1 ? 'Semana pasada' : off > 0 ? `Dentro de ${off} semanas` : `Hace ${-off} semanas`}</h3><div class="wk-nav"><button class="wk-fl" data-action="wk-sem" data-d="-1" aria-label="Semana anterior">‹</button><button class="wk-rg" data-action="wk-sem" data-d="0" ${off ? 'title="Volver a hoy"' : ''}>${dias[0].t.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} – ${dias[6].t.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</button><button class="wk-fl" data-action="wk-sem" data-d="1" aria-label="Semana siguiente">›</button></div></div>
    ${pend.length ? `<button class="wk-pend" data-action="wk-pend"><span class="wk-pi">!</span><span class="wk-pt"><b>${pend.length} pendiente${pend.length === 1 ? '' : 's'}</b><small>${esc(pend.slice(0, 3).map(x => x.t).join(' · '))}</small></span><span class="wk-pc">${S.wkPend ? '⌃' : '›'}</span></button>
      ${S.wkPend ? `<div class="wk-pl">${pend.map(filaAvisoW).join('')}</div>` : ''}` : ''}
    <div class="wk-strip">${dias.map(d => `<button class="wk-d ${d.j === sel ? 'on' : ''} ${d.i === 0 ? 'hoy' : ''} ${d.esp.length ? 'esp' : ''}" data-action="wk-dia" data-i="${d.j}">${d.esp.length ? `<em class="wk-de">${d.esp[0].e}</em>` : ''}
      <small>${d.i === 0 ? 'Hoy' : d.t.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')}</small><b>${d.t.getDate()}</b><span class="wk-dots">${dot(d)}</span></button>`).join('')}</div>
    <div class="wk-dia ${dias[sel].esp.length ? 'esp' : ''}"><div class="wk-dt">${esc(nomDia(dias[sel]))}<small>${dias[sel].t.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</small></div>${filas(dias[sel])}</div>
    <div class="wk-lista">${dias.map(d => { const L = [...d.esp.filter(x => !d.ev.some(e => e.t === x.txt)).map(x => `<div class="wm-esp">${x.e} ${esc(x.txt)}</div>`), ...d.vj.map(filaViajeMini), ...d.av.sort((x, y) => peso[x.nivel] - peso[y.nivel]).map(filaAvisoMini), ...d.ev.map(filaEventoMini)];
      return `<div class="wm-d ${d.i === 0 ? 'hoy' : ''} ${d.esp.length ? 'esp' : ''} ${L.length ? '' : 'vacio'}"><div class="wm-f"><small>${d.i === 0 ? 'Hoy' : d.i === 1 ? 'Mañ' : d.t.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')}</small><b>${d.t.getDate()}</b></div>
        <div class="wm-l">${L.length ? L.join('') : '<span class="wm-nada">Libre</span>'}</div></div>`; }).join('')}</div>
    <div class="wk-cols">${dias.map(d => `<div class="wk-col ${d.i === 0 ? 'hoy' : ''} ${d.esp.length ? 'esp' : ''}"><div class="wk-ch"><small>${esc(nomDia(d))}</small><b>${d.t.getDate()}</b></div>${filas(d)}</div>`).join('')}</div>
    ${luego ? `<div class="wk-luego">Y ${luego} cosa${luego === 1 ? '' : 's'} más adelante · <button class="link-btn" data-action="ir-a">buscar</button></div>` : ''}
    ${!AG ? `<div class="wk-luego">Agenda sin conectar · <button class="link-btn" data-action="ag-ayuda">cómo se hace</button></div>` : ''}
  </section>`;
}
/* ---------- Salidas en autocaravana dentro de la semana ---------- */
const RE_AC = /autocaravana|auto caravana|caravana|camper|furgo(neta)?\b|🚐|park4night|pernocta|area ac\b|área ac\b/i;
const esEventoAC = e => RE_AC.test(`${e.t || ''} ${e.lugar || ''}`);
/** Viajes de la app que tocan ese día, con en qué parada estáis */
function viajesDia(iso) {
  const out = [];
  for (const r of S.ac_rutas || []) {
    if (!r.inicio) continue; const fin = r.fin && r.fin >= r.inicio ? r.fin : r.inicio;
    if (iso < r.inicio || iso > fin) continue;
    const total = Math.round((new Date(fin + 'T12:00:00') - new Date(r.inicio + 'T12:00:00')) / 864e5) + 1, n = Math.round((new Date(iso + 'T12:00:00') - new Date(r.inicio + 'T12:00:00')) / 864e5) + 1;
    // Calendario de paradas: la fecha de cada una o, si no tiene, la llegada tras las noches de la anterior
    const P = (r.paradas || []).filter(p => p.tipo !== 'casa'); let d = r.inicio; const plan = [];
    for (const p of P) { const ll = p.fecha || d; plan.push({ p, ll, sal: addDiasDsp(ll, Math.max(0, num(p.noches))) }); d = addDiasDsp(ll, Math.max(0, num(p.noches))); }
    const aqui = plan.filter(x => x.ll <= iso && iso <= x.sal), llega = plan.find(x => x.ll === iso), duerme = plan.find(x => x.ll <= iso && iso < x.sal);
    const nom = x => x.p.nombre.split(',')[0];
    const sub = n === 1 ? (llega || duerme ? `Salida · ${nom(llega || duerme)}` : 'Salida') : n === total && total > 1 ? 'Vuelta a casa' : duerme ? (llega && llega !== duerme ? `${nom(llega)}` : `En ${nom(duerme)}`) : aqui.length ? aqui.map(nom).join(' → ') : 'En ruta';
    out.push({ id: r.id, t: r.nombre, sub, n, total, noche: !!duerme && n < total, tipo: duerme ? duerme.p.tipo : null });
  }
  return out;
}
/** Un evento de Google sobre la autocaravana, sin ruta en la app: se pinta con el mismo diseño */
function viajeDeEvento(e, iso) {
  const a = e.ini.slice(0, 10), b = (e.fin || e.ini).slice(0, 10), total = Math.max(1, Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5) + (e.todo && e.fin ? 0 : 1)), n = Math.round((new Date(iso + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5) + 1;
  return { id: null, t: e.t, sub: e.lugar ? e.lugar : n === 1 ? 'Salida' : n >= total ? 'Vuelta a casa' : 'En ruta', n: Math.min(n, total), total, google: true };
}
function filaViajeW(v) {
  const pc = Math.round(v.n / v.total * 100);
  return `<button class="wk-vj ${v.google ? 'gg' : ''}" ${v.id ? `data-action="ach-abrir" data-id="${v.id}"` : 'data-action="tab" data-tab="ac-rutas"'} style="--p:${pc}%"><span class="vj-ic">🚐</span>
    <span class="vj-tx"><b>${esc(v.t)}</b><small>${esc(v.sub)}${v.total > 1 ? ` · día ${v.n} de ${v.total}` : ''}${v.noche ? ` · ${v.tipo === 'libre' ? '🌙' : v.tipo === 'camping' ? '⛺' : '🅿️'}` : ''}</small></span><i class="vj-bar"></i></button>`;
}
function filaViajeMini(v) {
  return `<button class="wm-it vj" ${v.id ? `data-action="ach-abrir" data-id="${v.id}"` : 'data-action="tab" data-tab="ac-rutas"'} style="--p:${Math.round(v.n / v.total * 100)}%"><span class="wm-vi">🚐</span><b>${esc(v.t)}</b><small>${esc(v.sub)}${v.total > 1 ? ` · ${v.n}/${v.total}` : ''}</small><i class="vj-bar"></i></button>`;
}
function filaAvisoW(x) {
  const a = appPorClave(x.app) || { c1: '#94a3b8', c2: '#475569', n: '' };
  return `<button class="wk-it av ${x.nivel}" data-action="tab" data-tab="${x.tab}" style="--c1:${a.c1};--c2:${a.c2}"><span class="wk-ic">${icono(x.ic)}</span><span class="wk-tx"><b>${esc(x.t)}</b><small>${esc(x.sub)}</small></span></button>`;
}
function filaAvisoMini(x) {
  return `<button class="wm-it av ${x.nivel}" data-action="tab" data-tab="${x.tab}"><i class="wm-p"></i><b>${esc(x.t)}</b></button>`;
}
function filaEventoMini(e) {
  const p = typeof responsableDe === 'function' ? responsableDe(e) : null;
  return `<button class="wm-it ev" data-action="ev-resp" data-k="${esc(claveEv(e))}"><span class="wm-h">${e.todo ? 'Día' : e.ini.slice(11, 16)}</span><b>${esc(e.t)}</b>${p ? `<span class="wm-r resp-${p[0]}">${caraResp(p)}</span>` : ''}</button>`;
}
function filaEventoW(e) {
  return `<button class="wk-it ev" data-action="ev-resp" data-k="${esc(claveEv(e))}"><span class="wk-hr ${e.todo ? 'td' : ''}">${e.todo ? 'Todo el día' : e.ini.slice(11, 16)}</span><span class="wk-tx"><b>${esc(e.t)}</b><small>${e.todo ? '' : e.fin ? 'hasta las ' + e.fin.slice(11, 16) : ''}${e.lugar ? `${e.todo ? '' : ' · '}${esc(e.lugar)}` : ''}</small>${chipResp(e) ? `<span class="wk-rp">${chipResp(e)}</span>` : ''}</span></button>`;
}
Object.assign(Actions, { 'wk-dia': el => { S.semDia = +el.dataset.i; render(); }, 'wk-pend': () => { S.wkPend = !S.wkPend; render(); },
  'wk-sem': el => { const d = +el.dataset.d; S.semOff = d ? (S.semOff || 0) + d : 0; S.semDia = 0; render(); } });
/** Evento de la agenda como fila de la línea de tiempo (misma forma que un aviso). */
function filaEventoT(e) {
  const hora = e.todo ? (e.fin && e.fin !== e.ini.slice(0, 10) ? `hasta el ${+e.fin.slice(8, 10)}` : 'Todo el día') : e.ini.slice(11, 16) + (e.fin ? '–' + e.fin.slice(11, 16) : '');
  return `<div class="av-it ev"><span class="av-ic ev">${e.todo ? '📅' : `<b>${e.ini.slice(11, 16)}</b>`}</span><span class="av-tx"><b>${esc(e.t)}</b><small>${esc(hora)}${e.lugar ? ` · ${esc(e.lugar)}` : ''}</small></span><span class="av-app ev">Agenda</span></div>`;
}
Actions['sem-f'] = el => { S.semF = el.dataset.f; S.avTodo = false; render(); };

/* ---------- Aplicaciones aún vacías ---------- */
function renderEsqueleto(k) {
  const a = appPorClave(k), el = $('#tab-' + k); if (!a || !el) return;
  el.innerHTML = `<div class="esq-card" style="--c1:${a.c1};--c2:${a.c2}">
    <span class="esq-ic">${icono(a.i)}</span>
    <h2>${esc(a.n)}</h2>
    <p>${esc(a.d)}</p>
    <div class="esq-tag">${icono('sparkle')}<span>En construcción</span></div>
    <p class="small muted">Este espacio ya forma parte de MISAN, con el mismo acceso y los mismos datos. Aún no tiene contenido.</p>
    <button class="btn" data-action="hub">${icono('grid')} Volver a MISAN</button>
  </div>`;
}
for (const a of APPS.filter(x => x.esqueleto)) Views[a.k] = () => renderEsqueleto(a.k);

/* ---------- Ajustes de Alimentación ---------- */
Views['ali-ajustes'] = () => {
  const el = $('#tab-ali-ajustes'); if (!el) return;
  const cfg = typeof claudeCfg === 'function' ? claudeCfg() : { key: '', modelo: '' }, pronto = typeof dspPronto === 'function' ? dspPronto() : 3;
  el.innerHTML = `
    ${ajGrupo('Caducidades', [ajSec('ali-pronto', 'clock', '#ea580c', 'Avisar de lo que caduca', `Con ${pronto} día${pronto === 1 ? '' : 's'} de antelación`,
      `<div class="form-grid"><div><label for="ali-pronto">«Caduca pronto»: hoy y los próximos… (días)</label><input type="number" id="ali-pronto" min="1" max="10" value="${pronto}"></div>
        <div class="full actions"><button class="btn primary" data-action="ali-save-pronto" ${S.connected ? '' : 'disabled'}>Guardar</button></div></div>
        <p class="small muted">Se aplica a toda la familia: al frigorífico, a su tarjeta del hub y a «Lo próximo».</p>`)])}
    ${ajGrupo('Menú semanal', [ajSec('ali-menu', 'clock', '#0ea5e9', 'Kcal y comidas del día', `Objetivo ${typeof menuCfg === 'function' ? menuCfg().kcal : 2000} kcal · ${typeof menuCfg === 'function' && menuCfg().merienda ? 'con' : 'sin'} merienda`,
      `<div class="form-grid"><div><label for="ali-kcal">Kcal al día (por persona)</label><input type="number" id="ali-kcal" min="1000" max="4000" step="50" value="${typeof menuCfg === 'function' ? menuCfg().kcal : 2000}"></div>
        <div class="full"><label class="chk"><input type="checkbox" id="ali-mer" ${typeof menuCfg !== 'function' || menuCfg().merienda ? 'checked' : ''}> Incluir merienda en el menú</label></div>
        <div class="full actions"><button class="btn primary" data-action="ali-save-menu">Guardar</button></div></div>`)])}
    ${ajGrupo('Tickets del súper', [
      ajSec('ali-ia', 'sparkle', '#7c3aed', 'Leer tickets con IA (de pago, opcional)', cfg.key ? 'Activada en este dispositivo' : 'Desactivada · gratis, se leen en el móvil',
      `<p class="small muted" style="margin-top:0"><b>No hace falta.</b> Sin clave, todo es gratis: el ticket se lee en el propio móvil. La API de Claude es un servicio aparte de tu suscripción a Claude y se paga por uso (unos céntimos por ticket), por eso viene desactivada. La clave se guarda <b>solo en este dispositivo</b>.</p>
       <div class="form-grid"><div class="full"><label for="ali-key">Clave de la API (console.anthropic.com)</label><input id="ali-key" type="password" autocomplete="off" placeholder="sk-ant-…" value="${esc(cfg.key)}"></div>
        <div><label for="ali-mod">Modelo</label><input id="ali-mod" autocomplete="off" value="${esc(cfg.modelo)}"></div>
        <div class="full actions">${cfg.key ? '<button class="btn ghost" data-action="ali-key-del">Quitar</button>' : ''}<button class="btn primary" data-action="ali-key-save">Guardar</button></div></div>`)])}
    <div class="aj-ver small muted">Alimentación · MISAN ${APP_VERSION} · <button class="link-btn" data-action="tab" data-tab="misan-ajustes">Ajustes de MISAN</button></div>`;
  el.querySelectorAll('details[data-aj]').forEach(d => d.addEventListener('toggle', () => { (S.ajOpen = S.ajOpen || {})[d.dataset.aj] = d.open; }));
};

/* ---------- Navegación entre aplicaciones, con animación ---------- */
const sinMovimiento = () => !document.body.animate || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Abre una app desde su tarjeta: la tarjeta se expande hasta llenar la pantalla con los colores de la app,
    aparece su icono y, debajo, la app entra en cascada. */
function entrarEnApp(a, destino, origen) {
  const ir = () => { Actions.tab({ dataset: { tab: destino } }); window.scrollTo({ top: 0 }); };
  if (sinMovimiento() || !origen) { ir(); return; }
  const r = origen.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  const ov = document.createElement('div');
  ov.className = 'app-portal'; ov.style.setProperty('--c1', a.c1); ov.style.setProperty('--c2', a.c2);
  ov.innerHTML = `<div class="ap-in"><span class="ap-ic">${a.k === 'finanzas' ? '<b>€</b>' : icono(a.i)}</span><span class="ap-n">${esc(a.n)}</span>${a.marca ? `<span class="ap-m">${esc(a.marca)}</span>` : ''}</div>`;
  document.body.appendChild(ov);
  const desde = `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px round 22px)`;
  origen.style.visibility = 'hidden';
  const abre = ov.animate([{ clipPath: desde }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 480, easing: 'cubic-bezier(.75,0,.2,1)', fill: 'forwards' });
  abre.finished.then(() => new Promise(res => setTimeout(res, 170))).then(() => {
    ir();
    document.body.classList.add('app-entra');
    ov.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.08)' }], { duration: 360, easing: 'ease-in', fill: 'forwards' })
      .finished.then(() => ov.remove());
    setTimeout(() => document.body.classList.remove('app-entra'), 1100);
  }).catch(() => { ov.remove(); ir(); });
}

/** Vuelve al hub: la app se aleja y el hub entra con su cascada. */
function volverAlHub() {
  const go = () => { if (typeof closeMenu === 'function') closeMenu(); S.tab = 'hub'; history.replaceState(null, '', '#hub'); render(); window.scrollTo({ top: 0 }); };
  const main = $('main');
  if (sinMovimiento() || !main || S.tab === 'hub') { go(); return; }
  main.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], { duration: 200, easing: 'ease-in' })
    .finished.then(go, go);
}

Object.assign(Actions, {
  hub: volverAlHub,
  'app-open': el => { const a = appPorClave(el.dataset.app); if (!a) return;
    const ult = S.ultimaApp[a.k], destino = ult && appDe(ult) === a && ult !== a.ajustes ? ult : a.tabs[0];
    entrarEnApp(a, destino, el.closest('.hb-ico')); },
  // El círculo del usuario abre los ajustes de donde estés: los de la app o, en el hub, los de MISAN
  'mis-ajustes': () => { const a = appDe(S.tab); Actions.tab({ dataset: { tab: (a && a.ajustes) || 'misan-ajustes' } }); },
  'ali-save-menu': async el => {
    const k = Math.round(+$('#ali-kcal').value); if (!(k >= 1000 && k <= 4000)) { toast('Pon entre 1000 y 4000 kcal', 'warn'); return; }
    const r = await withSaving(el, () => ajGuardar('menu_cfg', { ...(ajV('menu_cfg') || {}), kcal: k, merienda: $('#ali-mer').checked }), 'Guardado'); if (r !== FAIL) render();
  },
  'ali-save-pronto': async el => {
    const v = Math.round(+$('#ali-pronto').value);
    if (!(v >= 1 && v <= 10)) { toast('Pon entre 1 y 10 días', 'warn'); return; }
    const r = await withSaving(el, () => ajGuardar('despensa_cfg', { ...(ajV('despensa_cfg') || {}), pronto: v }), 'Guardado');
    if (r !== FAIL) render();
  },
  'ali-key-save': () => {
    const k = $('#ali-key').value.trim(), mo = $('#ali-mod').value.trim();
    try { if (k) localStorage.setItem('pf_claude_key', k); else localStorage.removeItem('pf_claude_key'); if (mo) localStorage.setItem('pf_claude_modelo', mo); } catch (e) { /* sin almacenamiento */ }
    toast(k ? 'Lectura con IA activada en este dispositivo ✓' : 'Clave quitada', 'ok'); render();
  },
  'ali-key-del': () => { try { localStorage.removeItem('pf_claude_key'); } catch (e) { /* sin almacenamiento */ } toast('Clave quitada de este dispositivo', 'ok'); render(); }
});

/* =====================================================================
   DESLIZAR PARA VOLVER (como en las apps del iPhone)
   Deslizar de izquierda a derecha cierra la ventana abierta o el menú, o vuelve
   a la pantalla anterior (y al final, al hub). La pantalla sigue al dedo.
   No salta si el gesto empieza en algo que se desplaza en horizontal, en un
   campo de texto o en un gráfico.
   ===================================================================== */
const Pila = [];
function registrarNav(tab) {
  if (S._atras) { S._atras = false; return; }
  if (Pila[Pila.length - 1] !== tab) Pila.push(tab);
  if (Pila.length > 40) Pila.splice(0, Pila.length - 40);
}
/** A dónde lleva «atrás» ahora mismo (null si no hay a dónde). */
function destinoAtras() {
  let i = Pila.length - 1; while (i >= 0 && Pila[i] === S.tab) i--;
  const t = i >= 0 ? Pila[i] : null;
  return t || (S.tab !== 'hub' ? 'hub' : null);
}
function irAtras() {
  S._sinAnim = true;   // el gesto ya hace su propia animación
  const t = destinoAtras(); if (!t) return false;
  while (Pila.length && Pila[Pila.length - 1] !== t) Pila.pop();
  if (!Pila.length) Pila.push(t);
  S._atras = true;
  if (typeof closeMenu === 'function') closeMenu();
  S.tab = t; history.replaceState(null, '', '#' + t); render(); window.scrollTo({ top: 0 });
  return true;
}
function cerrarCapa() {
  const mb = [...document.querySelectorAll('#modal-root .modal-back')].pop();
  if (mb) { const x = mb.querySelector('.modal-x'); if (x) { x.click(); return true; } }
  return typeof closeMenu === 'function' && closeMenu();
}

(function deslizarAtras() {
  if (!('ontouchstart' in window)) return;
  const UMBRAL = 80;
  let x0 = 0, y0 = 0, t0 = 0, activo = false, decidido = false, dx = 0, capa = false, main = null, pista = null;
  const ignorar = el => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (n.matches && n.matches('input, textarea, select, canvas, [contenteditable], .no-swipe')) return true;
      if (n.scrollWidth > n.clientWidth + 4) { const ox = getComputedStyle(n).overflowX; if (ox === 'auto' || ox === 'scroll') return true; }
    }
    return false;
  };
  const crearPista = () => { pista = document.createElement('div'); pista.className = 'swipe-pista'; pista.innerHTML = icono('chevl') || '‹'; document.body.appendChild(pista); };
  const limpiar = () => { if (main) { main.style.transition = ''; main.style.transform = ''; main.style.opacity = ''; } if (pista) { pista.remove(); pista = null; } main = null; };
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || (typeof faceIdPendiente === 'function' && faceIdPendiente())) { activo = false; return; }
    const t = e.touches[0];
    activo = !ignorar(e.target); decidido = false; dx = 0;
    x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!activo) return;
    const t = e.touches[0], ddx = t.clientX - x0, ddy = t.clientY - y0;
    if (!decidido) {
      if (Math.abs(ddx) < 12 && Math.abs(ddy) < 12) return;
      decidido = true;
      if (ddx <= 0 || Math.abs(ddy) > Math.abs(ddx) * 0.7) { activo = false; return; }
      capa = !!document.querySelector('#modal-root .modal-back') || !!document.querySelector('#drawer.open');
      if (!capa && !destinoAtras()) { activo = false; return; }
      if (!capa) { main = $('main'); if (main) main.style.transition = 'none'; }
      crearPista();
    }
    dx = Math.max(0, ddx);
    if (main) { main.style.transform = `translateX(${dx * 0.55}px)`; main.style.opacity = String(1 - Math.min(dx / 900, .25)); }
    if (pista) { const p = Math.min(dx / UMBRAL, 1); pista.style.opacity = String(p); pista.style.transform = `translate(${Math.min(dx * 0.35, 34)}px,-50%) scale(${.6 + .4 * p})`; pista.classList.toggle('lista', dx >= UMBRAL); }
  }, { passive: true });
  const fin = () => {
    if (!activo || !decidido) { activo = false; return; }
    activo = false;
    const rapido = dx > 40 && Date.now() - t0 < 250, ok = dx >= UMBRAL || rapido;
    if (!ok) { if (main) { main.style.transition = 'transform .25s ease, opacity .25s ease'; main.style.transform = ''; main.style.opacity = ''; const m = main; setTimeout(() => { m.style.transition = ''; }, 260); main = null; } if (pista) { pista.remove(); pista = null; } return; }
    if (capa) { limpiar(); cerrarCapa(); return; }
    const m = main;
    if (m && m.animate && !sinMovimiento()) {
      m.style.transition = 'transform .18s ease-in, opacity .18s ease-in'; m.style.transform = 'translateX(60%)'; m.style.opacity = '0';
      setTimeout(() => { if (pista) { pista.remove(); pista = null; } m.style.transition = 'none'; m.style.transform = 'translateX(-14%)'; m.style.opacity = '0';
        irAtras();
        requestAnimationFrame(() => requestAnimationFrame(() => { m.style.transition = 'transform .32s cubic-bezier(.2,.8,.2,1), opacity .32s ease'; m.style.transform = ''; m.style.opacity = '';
          setTimeout(() => { m.style.transition = ''; }, 340); }));
        main = null; }, 170);
    } else { limpiar(); irAtras(); }
  };
  document.addEventListener('touchend', fin, { passive: true });
  document.addEventListener('touchcancel', () => { activo = false; limpiar(); }, { passive: true });
})();

/* =====================================================================
   ANIMACIÓN AL CAMBIAR DE PANTALLA (en toda MISAN)
   La pantalla nueva entra deslizándose un poco y apareciendo: hacia la
   izquierda si vas «adelante» (una pestaña posterior), hacia la derecha
   si vuelves. Las ventanas y menús suben desde abajo (en estilos.css).
   No se anima si el móvil tiene «Reducir movimiento».
   ===================================================================== */
let _tabPrev = null;
function animarCambio() {
  const t = S.tab, prev = _tabPrev; _tabPrev = t;
  // El hub solo hace su animación de entrada al llegar a él; si se repinta (datos nuevos, el tiempo…) se queda quieto
  document.body.classList.toggle('hub-quieto', t === 'hub' && prev === 'hub');
  const saltar = S._sinAnim; S._sinAnim = false;
  if (!prev || prev === t || saltar || t === 'hub' || document.body.classList.contains('app-entra') || sinMovimiento()) return;
  const el = $('#tab-' + t); if (!el || !el.animate) return;
  const orden = TABS.map(x => x[0]), dir = prev === 'hub' || orden.indexOf(t) >= orden.indexOf(prev) ? 1 : -1;
  el.animate([{ opacity: 0, transform: `translate3d(${dir * 24}px,0,0)` }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
  const sub = document.querySelector('#subtabs:not([hidden]) .active, .ab-tabs .on, #bottomnav .active');
  if (sub && sub.animate) sub.animate([{ transform: 'scale(.92)' }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,1.4,.4,1)' });
}
