'use strict';
/* =====================================================================
   MESES Y AÑOS CERRADOS · BLOQUEO CON CONFIRMACIÓN
   ---------------------------------------------------------------------
   Un mes cerrado (Cierre de mes) queda protegido: si tocas un movimiento
   que cuenta en ese mes (crear, cambiar importe, fecha, categoría, cuenta
   o borrarlo), la app pide confirmación antes de guardar. Si confirmas, el
   cierre queda marcado como «cambiado después de cerrar».
   Lo automático (banco, aportaciones periódicas, copias) no pregunta.
   Cerrar un año = cerrar de una vez todos sus meses con movimientos.
   Depende de: datos.js, cierre.js, ui.js, calculos.js
   ===================================================================== */

const mesCerrado = ym => !!(ym && (cierres()[ym] || {}).cerrado);
/** Campos que cambian las cuentas del mes (el concepto, las notas o las etiquetas no). */
const CAMPOS_CIERRE = ['importe', 'fecha', 'mes_imputacion', 'tipo', 'categoria_id', 'cuenta_id', 'cuenta_contraria_id', 'subtipo_transferencia', 'reembolso_de'];

// Solo preguntamos cuando el cambio lo hace la persona (no las tareas que corren solas al abrir)
let _ultToque = 0;
['pointerdown', 'keydown', 'submit'].forEach(ev => document.addEventListener(ev, () => { _ultToque = Date.now(); }, true));
const cambioDelUsuario = () => Date.now() - _ultToque < 60000 && !S._procBanco && !S._sinBloqueo;
const _cierreOK = {}; // mes → hasta cuándo vale la confirmación (para no preguntar en cada paso de un mismo cambio)

class CambioCancelado extends Error { constructor(msg) { super(msg); this.cancelado = true; } }

/** Pide confirmación si alguno de los meses está cerrado. Lanza CambioCancelado si se cancela. */
async function vigilarCierre(meses, que = 'cambiar') {
  if (!cambioDelUsuario()) return;
  const ahora = Date.now();
  const cerr = [...new Set([...meses].filter(Boolean))].filter(ym => mesCerrado(ym) && !(_cierreOK[ym] > ahora)).sort();
  if (!cerr.length) return;
  const nombres = cerr.map(ym => `<b>${ymLabel(ym)}</b>`).join(', ');
  const fecha = (cierres()[cerr[0]] || {}).cerrado;
  const ok = await confirmDlg(`${icono('lock', 'i-s')} ${nombres} ${cerr.length > 1 ? 'están cerrados' : `está cerrado${fecha ? ` desde el ${fmtDate(fecha.slice(0, 10))}` : ''}`}.<br><br>
    Si ${que === 'borrar' ? 'borras este movimiento' : que === 'crear' ? 'apuntas este movimiento' : 'cambias este movimiento'}, el mes dejará de cuadrar con lo que cerrasteis. ¿Seguir igualmente?`,
    que === 'borrar' ? 'Borrar igualmente' : 'Guardar igualmente', false);
  if (!ok) throw new CambioCancelado('Sin cambios: el mes está cerrado');
  cerr.forEach(ym => { _cierreOK[ym] = ahora + 120000; });
  // Queda anotado en el cierre que se tocó después de cerrarlo
  const all = { ...cierres() }; const hoy = new Date().toISOString();
  cerr.forEach(ym => { all[ym] = { ...all[ym], cambiado: hoy }; });
  guardarCierres(all).catch(e => console.warn(e));
}
const mesSeguro = m => { try { return m && (m.mes_imputacion || m.fecha) ? mesDe({ ...m, mes_imputacion: m.mes_imputacion || String(m.fecha).slice(0, 7) + '-01' }) : null; } catch (e) { return null; } };
const mesesDeIds = ids => { const set = new Set(ids); return S.movimientos.filter(m => set.has(m.id)).map(mesSeguro); };

// Envolver la capa de datos: todo cambio de movimientos pasa por aquí
(() => {
  const o = { insert: DB.insert, update: DB.update, updateIn: DB.updateIn, remove: DB.remove, removeWhere: DB.removeWhere };
  DB.insert = async function (table, rows) {
    if (table === 'movimientos') {
      const manuales = (Array.isArray(rows) ? rows : [rows]).filter(r => !r.origen || r.origen === 'manual');
      if (manuales.length) await vigilarCierre(manuales.map(mesSeguro), 'crear');
    }
    return o.insert.call(this, table, rows);
  };
  DB.update = async function (table, id, patch) {
    if (table === 'movimientos' && Object.keys(patch || {}).some(k => CAMPOS_CIERRE.includes(k))) {
      const m = S.movimientos.find(x => x.id === id);
      if (m) await vigilarCierre([mesSeguro(m), (patch.fecha || patch.mes_imputacion) ? mesSeguro({ ...m, ...patch }) : null]);
    }
    return o.update.call(this, table, id, patch);
  };
  DB.updateIn = async function (table, ids, patch) {
    if (table === 'movimientos' && Object.keys(patch || {}).some(k => CAMPOS_CIERRE.includes(k))) await vigilarCierre(mesesDeIds(ids));
    return o.updateIn.call(this, table, ids, patch);
  };
  DB.remove = async function (table, id) {
    if (table === 'movimientos') await vigilarCierre(mesesDeIds([id]), 'borrar');
    return o.remove.call(this, table, id);
  };
  DB.removeWhere = async function (table, col, val) {
    if (table === 'movimientos') await vigilarCierre(S.movimientos.filter(m => m[col] === val).map(mesSeguro), 'borrar');
    return o.removeWhere.call(this, table, col, val);
  };
})();

/* ---------- Tarjeta en Ajustes: meses y años cerrados ---------- */
const INI_MES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
function aniosConDatos() {
  const s = new Set(S.movimientos.filter(m => m.tipo === 'gasto' || m.tipo === 'ingreso').map(m => mesDe(m).slice(0, 4)));
  return [...s].sort().reverse();
}
let _mesesDatos = null, _mesesDatosRef = null;
const mesConDatos = ym => {
  if (_mesesDatosRef !== S.movimientos || !_mesesDatos) { _mesesDatosRef = S.movimientos; _mesesDatos = new Set(S.movimientos.filter(m => m.tipo === 'gasto' || m.tipo === 'ingreso').map(m => mesDe(m))); }
  return _mesesDatos.has(ym);
};
function renderCierresCard() {
  if (!S.loaded) return '';
  const anios = aniosConDatos().slice(0, 4), mA = mesActual(), C = cierres();
  if (!anios.length) return '';
  const filas = anios.map(y => {
    const meses = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`);
    const conDatos = meses.filter(ym => ym < mA && mesConDatos(ym)), abiertos = conDatos.filter(ym => !mesCerrado(ym));
    const terminado = `${y}-12` < mA;
    const celdas = meses.map((ym, i) => {
      const c = C[ym] || {}, cerr = !!c.cerrado, dat = ym < mA && conDatos.includes(ym);
      const cls = cerr ? (c.cambiado && c.cambiado > c.cerrado ? 'on mod' : 'on') : dat ? 'ab' : 'nada';
      const t = cerr ? `${ymLabel(ym)}: cerrado el ${fmtDate(c.cerrado.slice(0, 10))}${c.cambiado && c.cambiado > c.cerrado ? ' · se cambió algo después' : ''}` : dat ? `${ymLabel(ym)}: abierto · toca para cerrarlo` : ym >= mA ? `${ymLabel(ym)}: aún no ha terminado` : `${ymLabel(ym)}: sin movimientos`;
      return `<button type="button" class="cm-m ${cls}" ${cerr || dat ? `data-action="cierre-open" data-ym="${ym}"` : 'disabled'} title="${esc(t)}" aria-label="${esc(t)}">${cerr ? icono('lock') : ''}<span>${INI_MES[i]}</span></button>`;
    }).join('');
    const estado = !conDatos.length ? '<span class="muted">Sin meses terminados</span>'
      : !abiertos.length ? `<span class="pos">${icono('lock', 'i-s')} ${terminado ? 'Año cerrado' : 'Todo lo terminado está cerrado'}</span>`
      : `<span>${abiertos.length === 1 ? '1 mes sin cerrar' : `${abiertos.length} meses sin cerrar`}${conDatos.length > abiertos.length ? ` · ${conDatos.length - abiertos.length} cerrado${conDatos.length - abiertos.length > 1 ? 's' : ''}` : ''}</span>`;
    const boton = abiertos.length && terminado ? `<button class="btn sm primary" data-action="cierre-anio" data-y="${y}">Cerrar ${y}</button>`
      : abiertos.length ? `<button class="btn sm" data-action="cierre-anio" data-y="${y}">Cerrar ${abiertos.length === 1 ? 'el mes pendiente' : `los ${abiertos.length} pendientes`}</button>` : '';
    return `<div class="cm-y"><div class="cm-yh"><b>${y}</b><span class="small">${estado}</span>${boton}</div><div class="cm-ms">${celdas}</div></div>`;
  }).join('');
  return `<div class="card cm-card"><div class="card-head"><div><h3>${icono('lock', 'i-s')} Meses cerrados</h3>
      <div class="small muted">Un mes cerrado pide confirmación antes de cambiar o borrar sus movimientos. Toca un mes para ver su cierre.</div></div></div>${filas}
    <div class="cm-ley small muted"><span><i class="cm-dot on"></i>Cerrado</span><span><i class="cm-dot mod"></i>Cambiado después de cerrar</span><span><i class="cm-dot ab"></i>Abierto</span></div></div>`;
}

Object.assign(Actions, {
  'cierre-anio': async el => {
    const y = el.dataset.y, mA = mesActual();
    const pend = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`).filter(ym => ym < mA && mesConDatos(ym) && !mesCerrado(ym));
    if (!pend.length) return;
    const sinCat = S.movimientos.filter(m => (m.tipo === 'gasto' || m.tipo === 'ingreso') && !m.categoria_id && pend.includes(mesDe(m))).length;
    const ok = await confirmDlg(`Se cerrarán <b>${pend.length} mes${pend.length > 1 ? 'es' : ''}</b> de ${y} (${pend.map(ym => ymLabel(ym, true)).join(', ')}) y se guardará el resumen de cada uno.
      ${sinCat ? `<br><br>${icono('alert', 'i-s')} Quedan <b>${sinCat}</b> movimiento(s) sin categoría en esos meses.` : ''}
      <br><br>Después, cambiar un movimiento de esos meses pedirá confirmación. Se puede reabrir cualquier mes.`, `Cerrar ${pend.length > 1 ? 'meses' : 'mes'}`, false);
    if (!ok) return;
    const all = { ...cierres() }, hoy = new Date().toISOString();
    pend.forEach(ym => { all[ym] = { ...(all[ym] || {}), cerrado: hoy, cambiado: null, resumen: resumenCierre(ym) }; });
    const r = await withSaving(el, () => guardarCierres(all), pend.length > 1 ? `${pend.length} meses de ${y} cerrados ✓` : `${ymLabel(pend[0])} cerrado ✓`);
    if (r !== FAIL) render();
  }
});
