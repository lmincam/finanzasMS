'use strict';
/* =====================================================================
   MODO «OCULTAR NÚMEROS» (para enseñar la app a otra persona)
   ---------------------------------------------------------------------
   Botón del ojo en la cabecera, junto a «Recargar»:
     👁 abierto  → se ve todo
     👁 cerrado  → todas las cifras salen como ••• (importes, %, km, saldos,
                   ejes y etiquetas de los gráficos y los campos numéricos de
                   los formularios). Se puede navegar por todas las secciones.
   Funciona porque todas las cifras pasan por fmtNum (utilidades.js), que
   consulta PRIV. Lo que se descarga (informe PDF, exportar para Claude, CSV)
   sale siempre con las cifras reales. Se recuerda en este dispositivo.
   Depende de: utilidades.js (PRIV), graficos.js, exportar.js, informe.js
   ===================================================================== */

const OJO_ABIERTO = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const OJO_CERRADO = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10c2.2 3 5.4 5 9 5s6.8-2 9-5"/><path d="M6.2 13.4 4.5 16M10 14.8l-.6 3M14 14.8l.6 3M17.8 13.4l1.7 2.6"/></svg>';

function pintarOjo() {
  document.body.classList.toggle('privado', PRIV.on);
  const b = document.getElementById('btn-privado'); if (!b) return;
  b.innerHTML = PRIV.on ? OJO_CERRADO : OJO_ABIERTO;
  b.classList.toggle('on', PRIV.on);
  b.setAttribute('aria-pressed', PRIV.on ? 'true' : 'false');
  const t = PRIV.on ? 'Números ocultos · pulsa para verlos' : 'Ocultar los números (para enseñar la app)';
  b.title = t; b.setAttribute('aria-label', t);
}
function setPrivado(on) {
  PRIV.on = !!on;
  try { localStorage.setItem('pf_privado', PRIV.on ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
  pintarOjo();
}
/** Ejecuta fn con las cifras reales aunque el modo esté activo (para lo que se descarga o se copia). */
function conCifras(fn) {
  return function (...args) {
    PRIV.pausa++;
    let r; try { r = fn.apply(this, args); } catch (e) { PRIV.pausa--; throw e; }
    if (r && typeof r.then === 'function') return r.finally(() => { PRIV.pausa--; });
    PRIV.pausa--; return r;
  };
}

try { PRIV.on = localStorage.getItem('pf_privado') === '1'; } catch (e) { PRIV.on = false; }
pintarOjo();

// Lo que sale de la app, siempre con cifras reales
if (typeof informeClaude === 'function') informeClaude = conCifras(informeClaude);         // eslint-disable-line no-global-assign
if (typeof movimientosCSV === 'function') movimientosCSV = conCifras(movimientosCSV);       // eslint-disable-line no-global-assign
if (Actions['informe-pdf']) Actions['informe-pdf'] = conCifras(Actions['informe-pdf']);

Object.assign(Actions, {
  privado: () => {
    setPrivado(!PRIV.on);
    // Cierra ventanas abiertas (podrían tener cifras pintadas con el modo anterior) y repinta todo
    document.querySelectorAll('.modal-x').forEach(x => x.click());
    render();
    toast(PRIV.on ? 'Números ocultos 🙈 · pulsa el ojo para volver a verlos' : 'Números visibles', 'ok', 2200);
  }
});
