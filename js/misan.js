'use strict';
/* =====================================================================
   MISAN · LA APP DE LA FAMILIA
   ---------------------------------------------------------------------
   El hub es la primera pantalla: saludo, lo próximo que hay que atender
   y un acceso a cada aplicación de la familia (APPS, en estado.js).
   Finanzas (FIMISAN) es una aplicación más; Alimentación lleva el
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
  arrowr: '<path d="M5 12h14M13 6l6 6-6 6"/>'
});

const appPorClave = k => APPS.find(a => a.k === k);
S.ultimaApp = S.ultimaApp || {};

/* ---------- Cabecera: cambia con la aplicación ---------- */
function pintarCabecera(app) {
  const lg = $('#app-logo'), b1 = $('#brand-1'), b2 = $('#brand-2'), hb = $('#hub-btn');
  if (hb) hb.hidden = !app;
  if (lg) {
    lg.classList.toggle('logo-misan', !app);
    lg.style.background = app ? `linear-gradient(135deg,${app.c1},${app.c2})` : '';
    lg.innerHTML = !app ? 'M' : app.k === 'finanzas' ? '€' : icono(app.i);
    lg.title = app ? 'Volver a MISAN' : 'MISAN';
  }
  if (b1) b1.textContent = app ? (app.marca || 'MISAN') : 'MISAN';
  if (b2) b2.textContent = app ? app.n : 'Miñán Sánchez';
  document.title = app ? `${app.n} · MISAN` : 'MISAN · Familia Miñán Sánchez';
}

/** Barra de la aplicación (fuera de Finanzas): su icono, su nombre y, si tiene varias, sus pestañas. */
function pintarBarraApp(app) {
  const bar = $('#appbar'); if (!bar) return;
  if (!app || app.k === 'finanzas' || app.esqueleto) { bar.hidden = true; bar.innerHTML = ''; return; }
  const nombre = k => (TABS.find(t => t[0] === k) || [k, k])[1];
  bar.hidden = false;
  bar.style.setProperty('--c1', app.c1); bar.style.setProperty('--c2', app.c2);
  bar.innerHTML = `<div class="ab-id"><span class="ab-ic">${icono(app.i)}</span><div><b>${esc(app.n)}</b><small>${esc(app.d)}</small></div></div>
    ${app.tabs.length > 1 ? `<div class="ab-tabs">${app.tabs.map(k => `<button class="${k === S.tab ? 'on' : ''}" data-action="tab" data-tab="${k}">${esc(nombre(k))}</button>`).join('')}</div>` : ''}`;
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
    ...urgDsp.map(o => ({ app: 'alimentacion', ic: 'apple', t: o.x.nombre, sub: o.e.k === 'caducado' ? 'Caducado: revísalo' : 'Caduca ' + cuandoTxt(o.e.d), d: o.e.d, tab: 'despensa' })),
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
      cuerpo = `<div class="hb-num"><span>En casa</span><b>${D.dsp.n} <small>productos</small></b></div>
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

Views.hub = () => {
  const el = $('#tab-hub'); if (!el) return;
  const D = datosHub(), ahora = new Date(), h = ahora.getHours();
  const saludo = h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  const quien = Auth && Auth.user && typeof nombreUsuario === 'function' ? nombreUsuario(Auth.user.email) : '';
  const fecha = ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const accesos = [
    ['Apuntar gasto', 'plus', 'quick-open', 'data-tipo="gasto"', '#34d399'],
    ['Escanear ticket', 'receipt', 'dsp-scan', '', '#fbbf24'],
    ['Buscar', 'search', 'ir-a', '', '#a5b4fc']
  ];
  el.innerHTML = `<div class="hb">
    <section class="hb-hero">
      <div class="hb-aurora" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="hb-hero-in">
        <div class="hb-date">${esc(fecha)}</div>
        <h1 class="hb-hi">${saludo}${quien ? `, <span>${esc(quien)}</span>` : ''}</h1>
        <p class="hb-say">${esc(fraseHub(D))}</p>
        <div class="hb-quick">${accesos.map(([t, ic, ac, extra, c]) => `<button class="hb-q" data-action="${ac}" ${extra} style="--qc:${c}">${icono(ic)}<span>${t}</span></button>`).join('')}</div>
      </div>
    </section>
    ${!S.connected ? `<div class="banner amber hb-conn">La app aún no está conectada a Supabase. <button class="btn sm" data-action="tab" data-tab="ajustes">Configurar en Ajustes</button></div>` : ''}
    <div class="hb-apps">${APPS.map(a => tarjetaApp(a, D)).join('')}</div>
    <section class="hb-next">
      <div class="hb-h"><h3>Lo próximo</h3><span>${D.prox.length ? `${D.prox.length} ${D.prox.length > 1 ? 'avisos' : 'aviso'}` : ''}</span></div>
      ${D.prox.length ? `<div class="hb-list">${D.prox.slice(0, 6).map(x => { const a = appPorClave(x.app);
        return `<button class="hb-it ${x.d < 0 ? 'tarde' : x.d <= 1 ? 'ya' : ''}" data-action="tab" data-tab="${x.tab}" style="--c1:${a.c1};--c2:${a.c2}"><span class="hb-it-ic">${icono(x.ic)}</span><span class="hb-it-t"><b>${esc(x.t)}</b><small>${esc(x.sub)}</small></span><span class="hb-it-app">${esc(a.n)}</span></button>`; }).join('')}
        ${D.prox.length > 6 ? `<button class="hb-more" data-action="tab" data-tab="vencimientos">Ver todo</button>` : ''}</div>`
        : `<div class="hb-ok">${icono('check')}<span>${D.conDatos ? 'Nada pendiente en las próximas dos semanas.' : 'Aquí saldrán caducidades y vencimientos.'}</span></div>`}
    </section>
    <footer class="hb-foot"><span>MISAN · v${APP_VERSION}</span><button class="link-btn" data-action="tab" data-tab="ajustes">Ajustes</button></footer>
  </div>`;
};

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

/* ---------- Navegación entre aplicaciones ---------- */
Object.assign(Actions, {
  hub: () => { if (typeof closeMenu === 'function') closeMenu(); S.tab = 'hub'; history.replaceState(null, '', '#hub'); render(); window.scrollTo({ top: 0 }); },
  'app-open': el => { const a = appPorClave(el.dataset.app); if (!a) return;
    const destino = S.ultimaApp[a.k] && appDe(S.ultimaApp[a.k]) === a ? S.ultimaApp[a.k] : a.tabs[0];
    Actions.tab({ dataset: { tab: destino } }); }
});
