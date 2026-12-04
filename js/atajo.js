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
const pasoAt = (n, t, html) => `<details class="at-paso"${n === 1 ? ' open' : ''}><summary><span class="at-n">${n}</span><b>${t}</b><span class="iv-pd-ch" aria-hidden="true">›</span></summary><div class="at-pb">${html}</div></details>`;
function guiaAtajo() {
  const { url, key } = getConn(), clave = localStorage.getItem(ATAJO_LS) || '';
  const uCat = `${url}/rest/v1/rpc/atajo_categorias`, uGas = `${url}/rest/v1/rpc/atajo_gasto`, jwt = /^eyJ/.test(key);
  const cp = (l, v, id) => `<div class="at-cp"><span>${l}</span><code id="${id}">${esc(v)}</code><button type="button" class="btn sm" data-copiar="${id}">Copiar</button></div>`;
  const cabeceras = `Cabeceras: añade <b>apikey</b> con la clave publishable${jwt ? ', y <b>Authorization</b> con <code>Bearer </code> + la misma clave' : ''}.`;
  const md = modal(`<div class="at-guia"><h3>${icono('phone', 'i-s')} Montar el atajo «Apuntar gasto»</h3>
    <p class="small muted">Hazlo en el iPhone, en la app <b>Atajos</b>. Copia cada dato desde aquí cuando lo pida el paso. Se tarda unos 10 minutos y solo una vez. Abre cada paso, hazlo y pasa al siguiente.</p>
    <div class="at-datos">
      ${cp('URL de categorías', uCat, 'at-u1')}
      ${cp('URL del gasto', uGas, 'at-u2')}
      ${cp('Clave publishable (apikey)', key, 'at-k')}
      ${jwt ? cp('Authorization', 'Bearer ' + key, 'at-a') : ''}
      ${clave ? cp('Clave del atajo (p_token)', clave, 'at-t') : `<div class="banner amber small">${icono('alert', 'i-s')} <span>La clave del atajo se creó en otro dispositivo. Pulsa «Clave nueva» aquí para verla (y ponla en el atajo).</span></div>`}
    </div>
    <div class="at-idea"><b>Cómo funciona, en una frase:</b> el atajo te pregunta el importe, le pide a la app la lista de categorías, te deja elegir, le pide las subcategorías de esa categoría, te deja elegir otra vez y manda el gasto. Son <b>11 bloques</b> uno debajo de otro (13 pasos contando crear y probar), que se añaden siempre igual: abajo, en <b>«Buscar acciones»</b>, escribes el nombre del bloque y lo tocas.</div>
    <div class="at-ojo">${icono('alert', 'i-s')}<span><b>Lo que más confunde:</b> cuando añades un bloque, el iPhone a veces rellena solo un hueco con lo del bloque anterior (sale en azul, por ejemplo «Entrada proporcionada»). Si en un paso te digo que en ese hueco va otra cosa, tócalo y pulsa la <b>✕</b> del teclado o «Borrar» para vaciarlo antes de escribir.</span></div>
    ${pasoAt(1, 'Crear el atajo vacío', `<ol><li>Abre la app <b>Atajos</b> (icono de cuadrados de colores).</li><li>Abajo, pestaña <b>Atajos</b>. Arriba a la derecha, toca el <b>+</b>.</li>
      <li>Arriba sale «Nuevo atajo»: tócalo, elige <b>Renombrar</b> y escribe <b>Apuntar gasto</b>. Pulsa OK.</li></ol>`)}
    ${pasoAt(2, 'Preguntar el importe', `<ol><li>Abajo, en <b>Buscar acciones</b>, escribe <b>solicitar</b> y toca <b>Solicitar entrada</b>.</li>
      <li>Sale: «Solicitar <u>Texto</u> con <u>Pregunta</u>». Toca <b>Texto</b> y cámbialo a <b>Número</b>.</li>
      <li>Toca <b>Pregunta</b> y escribe: <i>¿Cuánto has gastado?</i></li></ol>`)}
    ${pasoAt(3, 'Guardar el importe con nombre', `<ol><li>Busca <b>variable</b> y toca <b>Establecer variable</b>.</li>
      <li>Sale: «Establecer variable <u>Nombre de la variable</u> como <u>Entrada proporcionada</u>». Toca <b>Nombre de la variable</b> y escribe <b>Importe</b>.</li>
      <li>Lo de «Entrada proporcionada» déjalo como está: es el número que escribirás.</li></ol>`)}
    ${pasoAt(4, 'Pedir la lista de categorías', `<ol><li>Busca <b>URL</b> y toca <b>Obtener contenido de URL</b>.</li>
      <li>Toca el hueco azul de la URL (si pone otra cosa, bórrala) y pega la <b>URL de categorías</b> (cópiala arriba).</li>
      <li>Toca la <b>flechita ›</b> o «Mostrar más» del bloque para ver más opciones.</li>
      <li><b>Método:</b> toca «GET» y elige <b>POST</b>.</li>
      <li><b>Cabeceras:</b> toca «Añadir nueva cabecera». En <b>Clave</b> escribe <code>apikey</code>; en <b>Texto</b> pega la <b>clave publishable</b>.${jwt ? ' Toca otra vez «Añadir nueva cabecera»: Clave <code>Authorization</code>, Texto: pega el dato <b>Authorization</b> de arriba (empieza por «Bearer »).' : ''}</li>
      <li><b>Cuerpo de la solicitud:</b> debe poner <b>JSON</b> (si no, tócalo y elige JSON). Toca «Añadir nuevo campo» → <b>Texto</b>. En <b>Clave</b> escribe <code>p_token</code>; en <b>Texto</b> pega la <b>clave del atajo</b>.</li></ol>`)}
    ${pasoAt(5, 'Elegir la categoría', `<ol><li>Busca <b>lista</b> y toca <b>Elegir de la lista</b>.</li>
      <li>Debe poner «Elegir de <u>Contenido de URL</u>». Si pone otra cosa, toca el hueco y elige <b>Contenido de URL</b> en la barra de encima del teclado.</li>
      <li>Toca la flechita › y en <b>Mensaje</b> escribe <i>Categoría</i>.</li></ol>`)}
    ${pasoAt(6, 'Guardar la categoría con nombre', `<ol><li>Añade otro <b>Establecer variable</b>.</li><li>Nombre: <b>Categoria</b> (sin tilde). Debe poner «como <u>Elemento seleccionado</u>». Déjalo así.</li></ol>`)}
    ${pasoAt(7, 'Pedir las subcategorías', `<ol><li>Añade otro <b>Obtener contenido de URL</b>.</li>
      <li>Hazlo <b>igual que el paso 4</b>: la misma URL de categorías, método POST, la misma cabecera <code>apikey</code>${jwt ? ' (y la de Authorization)' : ''} y el campo de texto <code>p_token</code> con la clave del atajo.</li>
      <li>Añade un <b>segundo campo</b>: «Añadir nuevo campo» → <b>Texto</b>. Clave: <code>p_padre</code>. En el valor <b>no escribas nada</b>: tócalo y, en la barra de encima del teclado, toca <b>Seleccionar variable</b> o directamente <b>Categoria</b>. Tiene que quedar la cajita azul «Categoria».</li></ol>`)}
    ${pasoAt(8, 'Elegir la subcategoría', `<ol><li>Añade otro <b>Elegir de la lista</b>. Debe poner «Elegir de <u>Contenido de URL</u>».</li><li>Mensaje: <i>Subcategoría</i>.</li></ol>`)}
    ${pasoAt(9, 'Guardar la subcategoría con nombre', `<ol><li>Añade otro <b>Establecer variable</b>, con nombre <b>Subcategoria</b> (sin tilde), como «Elemento seleccionado».</li></ol>`)}
    ${pasoAt(10, 'Mandar el gasto', `<ol><li>Añade un tercer <b>Obtener contenido de URL</b>. Esta vez pega la <b>URL del gasto</b> (la segunda de arriba, la que acaba en <code>atajo_gasto</code>).</li>
      <li>Método <b>POST</b> y la misma cabecera <code>apikey</code>${jwt ? ' y Authorization' : ''}.</li>
      <li>En Cuerpo de la solicitud (JSON) añade <b>cuatro campos</b>:
        <table class="at-tb"><tr><th>Tipo</th><th>Clave</th><th>Valor</th></tr>
          <tr><td>Texto</td><td><code>p_token</code></td><td>pega la clave del atajo</td></tr>
          <tr><td><b>Número</b></td><td><code>p_importe</code></td><td>variable <b>Importe</b></td></tr>
          <tr><td>Texto</td><td><code>p_categoria</code></td><td>variable <b>Categoria</b></td></tr>
          <tr><td>Texto</td><td><code>p_subcategoria</code></td><td>variable <b>Subcategoria</b></td></tr></table></li>
      <li>Las variables se ponen igual que en el paso 7: tocas el valor y eliges la variable en la barra de encima del teclado. Ojo: el de <code>p_importe</code> tiene que ser de tipo <b>Número</b>, no Texto.</li></ol>`)}
    ${pasoAt(11, 'Sacar la respuesta', `<ol><li>Busca <b>diccionario</b> y toca <b>Obtener valor del diccionario</b>.</li>
      <li>Sale: «Obtener <u>Valor</u> para <u>Clave</u> en <u>Contenido de URL</u>». Toca <b>Clave</b> y escribe <code>message</code> (en inglés, en minúscula).</li></ol>`)}
    ${pasoAt(12, 'Enseñar el resultado', `<ol><li>Busca <b>notificación</b> y toca <b>Mostrar notificación</b>.</li>
      <li>En el texto, borra «Hola mundo» si sale y pon la variable <b>Valor del diccionario</b>.</li></ol>`)}
    ${pasoAt(13, 'Probarlo', `<ol><li>Toca <b>Hecho</b> arriba a la derecha para guardar.</li><li>Toca el atajo «Apuntar gasto» en la lista. La primera vez el iPhone pregunta si puede conectarse con supabase.co: pulsa <b>Permitir siempre</b> (puede preguntarlo dos o tres veces, una por cada envío).</li>
      <li>Si todo va bien, sale la notificación «Apuntado ${fmtEUR(12.5)} · Alimentación › Supermercado · Efectivo» y el gasto aparece en la app (y en «Revisar nuevos»).</li></ol>`)}
    <div class="at-fallos"><b>Si algo falla</b>
      <table class="at-tb">
        <tr><td>En la lista de categorías sale «⚠️ La clave del atajo no es correcta»</td><td>La clave del atajo (<code>p_token</code>) está mal pegada en algún paso (4, 7 o 10). Vuelve a copiarla de arriba. Si creaste una clave nueva, hay que cambiarla en los tres.</td></tr>
        <tr><td>Sale «⚠️ El atajo está desactivado»</td><td>Actívalo aquí, en Ajustes › Atajo del iPhone.</td></tr>
        <tr><td>La lista sale con palabras raras (code, message, hint…)</td><td>Falta preparar Supabase (ejecutar el SQL completo) o la cabecera <code>apikey</code> está mal: revisa que la clave sea <code>apikey</code> en minúscula y que el texto sea la clave publishable completa.</td></tr>
        <tr><td>La lista de subcategorías es la de categorías</td><td>En el paso 7 falta el campo <code>p_padre</code> con la variable Categoria.</td></tr>
        <tr><td>La notificación sale vacía</td><td>En el paso 11 la clave tiene que ser exactamente <code>message</code>.</td></tr>
        <tr><td>«Pon un importe mayor que cero»</td><td>En el paso 10, <code>p_importe</code> debe ser de tipo Número y llevar la variable Importe.</td></tr>
      </table></div>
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
