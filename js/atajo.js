'use strict';
/* =====================================================================
   ATAJO DEL IPHONE · APUNTAR UN GASTO SIN ABRIR LA APP
   ---------------------------------------------------------------------
   El atajo (app Atajos de iOS) pide importe, categoría y subcategoría y
   llama a dos funciones de Supabase (bloque 19 del SQL) con una clave
   propia del atajo. Aquí se activa, se elige la cuenta donde apunta y se
   explica cómo montarlo paso a paso con los datos listos para copiar.
   Guarda en ajustes 'atajo': { hash (sha256 de la clave), cuenta_id, creado }
   La clave solo se guarda en este dispositivo (para volver a enseñarla).
   Depende de: banco.js (ajV, ajGuardar), datos.js (getConn), ui.js
   ===================================================================== */

const ATAJO_LS = 'pf_atajo_clave';
const atajoCfg = () => (typeof ajV === 'function' ? ajV('atajo') : null) || {};
const atajoActivo = () => !!atajoCfg().hash;
const atajoCuentas = () => S.cuentas.filter(c => c.activa !== false && c.tipo !== 'inversion').sort(byOrden);
const atajoCuentaId = () => { const id = atajoCfg().cuenta_id; return (cuentaById(id) && id) || ((atajoCuentas().find(c => c.tipo === 'efectivo') || atajoCuentas()[0] || {}).id) || ''; };
async function sha256Hex(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function claveNueva() {
  const a = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** ¿Está el bloque 19 del SQL en Supabase? (se comprueba una vez por sesión) */
async function comprobarSQLAtajo() {
  if (S.atajoSQL !== undefined || !DB.client || S.offline) return;
  S.atajoSQL = null;
  try {
    const { error } = await DB.client.rpc('atajo_categorias', { p_token: '' });
    S.atajoSQL = !(error && (error.code === 'PGRST202' || /could not find the function|does not exist/i.test(error.message || '')));
  } catch (e) { S.atajoSQL = undefined; return; }
  if (S.tab === 'ajustes') render();
}

function renderAtajoCard() {
  if (!S.loaded) return '';
  comprobarSQLAtajo();
  const on = atajoActivo(), cfg = atajoCfg(), falta = S.atajoSQL === false;
  const usados = S.movimientos.filter(m => m.notas === ATAJO_NOTA), ult = usados.reduce((a, m) => !a || m.fecha > a.fecha ? m : a, null);
  return `<div class="card at-card"><div class="card-head"><div><h3>${icono('phone', 'i-s')} Atajo del iPhone</h3>
      <div class="small muted">Apunta un gasto sin abrir la app: importe, categoría y subcategoría. Con Siri, desde la pantalla de inicio o tocando dos veces la parte de atrás del iPhone.</div></div>
      <span class="badge ${on && !falta ? 'green' : ''}">${on && !falta ? 'Activo' : 'Desactivado'}</span></div>
    ${falta ? `<div class="banner amber" style="margin-bottom:10px">${icono('alert', 'i-s')} <span>Falta preparar Supabase: ejecuta <code>sql/esquema_completo.sql</code> en Supabase → SQL Editor (añade el bloque 19, no toca vuestros datos).</span></div>` : ''}
    <div class="at-row"><label for="at-cta">Cuenta donde apunta</label><select id="at-cta" ${on ? '' : 'disabled'}>${atajoCuentas().map(c => `<option value="${c.id}" ${c.id === atajoCuentaId() ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
    <div class="small muted at-nota">Lo normal es el efectivo. Si lo usas para pagos con tarjeta, elige la cuenta de la tarjeta: cuando llegue el cargo del banco con la misma fecha e importe, no se duplica.
      Todo lo que entra por el atajo sale luego en «Revisar nuevos».${ult ? ` Último: ${fmtDate(ult.fecha)} · ${usados.length} en total.` : ''}</div>
    <div class="btn-row at-btns">${on
      ? `<button class="btn primary" data-action="atajo-guia">Cómo montarlo en el iPhone</button><button class="btn ghost" data-action="atajo-activar" data-nueva="1">Clave nueva</button><button class="btn ghost at-off" data-action="atajo-off">Desactivar</button>`
      : `<button class="btn primary" data-action="atajo-activar" ${falta || !S.connected ? 'disabled' : ''}>Activar el atajo</button>`}</div>
    ${on && cfg.creado ? `<div class="small muted" style="margin-top:8px">Clave creada el ${fmtDate(cfg.creado.slice(0, 10))}. Si cambias la clave, hay que ponerla también en el atajo.</div>` : ''}</div>`;
}

/* ---------- Guía paso a paso con los datos para copiar ---------- */
function guiaAtajo() {
  const { url, key } = getConn(), clave = localStorage.getItem(ATAJO_LS) || '';
  const uCat = `${url}/rest/v1/rpc/atajo_categorias`, uGas = `${url}/rest/v1/rpc/atajo_gasto`, jwt = /^eyJ/.test(key);
  const cp = (l, v, id) => `<div class="at-cp"><span>${l}</span><code id="${id}">${esc(v)}</code><button type="button" class="btn sm" data-copiar="${id}">Copiar</button></div>`;
  const cabeceras = `Cabeceras: añade <b>apikey</b> con la clave publishable${jwt ? ', y <b>Authorization</b> con <code>Bearer </code> + la misma clave' : ''}.`;
  const md = modal(`<div class="at-guia"><h3>${icono('phone', 'i-s')} Montar el atajo «Apuntar gasto»</h3>
    <p class="small muted">Hazlo en el iPhone, en la app <b>Atajos</b>. Copia cada dato desde aquí cuando lo pida el paso. Se tarda unos 5 minutos y solo una vez.</p>
    <div class="at-datos">
      ${cp('URL de categorías', uCat, 'at-u1')}
      ${cp('URL del gasto', uGas, 'at-u2')}
      ${cp('Clave publishable (apikey)', key, 'at-k')}
      ${jwt ? cp('Authorization', 'Bearer ' + key, 'at-a') : ''}
      ${clave ? cp('Clave del atajo (p_token)', clave, 'at-t') : `<div class="banner amber small">${icono('alert', 'i-s')} <span>La clave del atajo se creó en otro dispositivo. Pulsa «Clave nueva» aquí para verla (y ponla en el atajo).</span></div>`}
    </div>
    <ol class="at-pasos">
      <li>Abre <b>Atajos</b>, pulsa <b>+</b> y llámalo <b>Apuntar gasto</b>.</li>
      <li>Añade <b>Solicitar entrada</b>: tipo <b>Número</b>, pregunta «¿Cuánto has gastado?».</li>
      <li>Añade <b>Obtener contenido de URL</b> con la <b>URL de categorías</b>. Toca la flecha para ver más:
        <ul><li>Método: <b>POST</b>.</li><li>${cabeceras}</li><li>Cuerpo de la solicitud: <b>JSON</b>, con un campo de texto <b>p_token</b> = la clave del atajo.</li></ul></li>
      <li>Añade <b>Elegir de la lista</b> (de «Contenido de URL»), con el mensaje «Categoría».</li>
      <li>Añade otro <b>Obtener contenido de URL</b>, igual que el paso 3, con un segundo campo de texto <b>p_padre</b> = la variable <b>Elemento seleccionado</b>.</li>
      <li>Añade <b>Elegir de la lista</b> con el mensaje «Subcategoría».</li>
      <li>Añade un tercer <b>Obtener contenido de URL</b> con la <b>URL del gasto</b>, método POST, las mismas cabeceras y estos campos JSON:
        <ul><li><b>p_token</b> (texto) = la clave del atajo.</li><li><b>p_importe</b> (número) = <b>Entrada proporcionada</b>.</li>
          <li><b>p_categoria</b> (texto) = el <b>Elemento seleccionado</b> del paso 4.</li><li><b>p_subcategoria</b> (texto) = el <b>Elemento seleccionado</b> del paso 6.</li></ul>
        <span class="small muted">Para elegir el «Elemento seleccionado» correcto, mantén pulsado el hueco, toca <b>Seleccionar variable</b> y toca el bloque de ese paso.</span></li>
      <li>Añade <b>Obtener valor del diccionario</b>: clave <b>message</b>, del «Contenido de URL».</li>
      <li>Añade <b>Mostrar notificación</b> con el <b>Valor del diccionario</b>. Ahí verás «Apuntado ${fmtEUR(12.5)} · Alimentación › Supermercado · Efectivo» o el motivo si algo falla.</li>
    </ol>
    <div class="at-extra"><b>Para tenerlo a mano</b>
      <ul><li>Siri: «Oye Siri, apuntar gasto».</li>
        <li>Doble toque en la parte de atrás: Ajustes → Accesibilidad → Tocar → Tocar atrás → Doble toque → Apuntar gasto.</li>
        <li>Pantalla de inicio: en el atajo, botón de compartir → Añadir a pantalla de inicio.</li></ul></div>
    <p class="small muted">El gasto se apunta con la fecha de hoy, en la cuenta elegida en Ajustes y con la subcategoría como concepto. Si una categoría no tiene subcategorías, sale «Sin subcategoría». La clave del atajo solo sirve para esto: no deja leer vuestros movimientos ni saldos.</p>
    <div class="actions"><button class="btn primary" data-close>Hecho</button></div></div>`);
  md.el.classList.add('modal-wide');
  md.el.querySelector('[data-close]').addEventListener('click', md.close);
  md.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-copiar]'); if (!b) return;
    const t = md.el.querySelector('#' + b.dataset.copiar).textContent;
    try { await navigator.clipboard.writeText(t); b.textContent = 'Copiado ✓'; setTimeout(() => { if (b.isConnected) b.textContent = 'Copiar'; }, 1600); }
    catch (err) { const r = document.createRange(); r.selectNodeContents(md.el.querySelector('#' + b.dataset.copiar)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Mantén pulsado y copia', 'warn'); }
  });
}

Object.assign(Actions, {
  'atajo-activar': async el => {
    if (el.dataset.nueva && !(await confirmDlg('Se crea una clave nueva y la anterior deja de funcionar. Tendrás que ponerla en el atajo del iPhone (campo <b>p_token</b>, en los tres pasos «Obtener contenido de URL»).', 'Crear clave nueva', false))) return;
    const clave = claveNueva(), hash = await sha256Hex(clave);
    const r = await withSaving(el, () => ajGuardar('atajo', { ...atajoCfg(), hash, cuenta_id: atajoCuentaId(), creado: new Date().toISOString() }), el.dataset.nueva ? 'Clave nueva creada ✓' : 'Atajo activado ✓');
    if (r === FAIL) return;
    try { localStorage.setItem(ATAJO_LS, clave); } catch (e) { /* */ }
    render(); guiaAtajo();
  },
  'atajo-guia': () => guiaAtajo(),
  'atajo-off': async el => {
    if (!(await confirmDlg('El atajo dejará de apuntar gastos hasta que lo vuelvas a activar (con una clave nueva).', 'Desactivar'))) return;
    const r = await withSaving(el, () => ajGuardar('atajo', { ...atajoCfg(), hash: null }), 'Atajo desactivado');
    if (r !== FAIL) { try { localStorage.removeItem(ATAJO_LS); } catch (e) { /* */ } render(); }
  }
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'at-cta') return;
  const id = e.target.value;
  const r = await withSaving(null, () => ajGuardar('atajo', { ...atajoCfg(), cuenta_id: id }), `El atajo apuntará en ${(cuentaById(id) || {}).nombre || ''}`);
  if (r !== FAIL) render();
});
