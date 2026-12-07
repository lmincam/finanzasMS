'use strict';
/* =====================================================================
   MISAN · OFFLINE FIRST
   ---------------------------------------------------------------------
   Sin cobertura la app sigue funcionando igual: cada alta, cambio o
   borrado se aplica al momento en el móvil y se apunta en una «bandeja
   de salida». En cuanto vuelve la conexión, la bandeja se envía a
   Supabase en el mismo orden en que hiciste los cambios y después se
   recargan los datos del servidor.
   · Las altas reciben su id (uuid) en el propio móvil, así un cambio o
     un borrado posterior sobre lo recién creado también funciona offline.
   · Mientras quede algo pendiente, todo lo nuevo pasa por la bandeja
     (para no adelantar cambios a otros anteriores).
   · Un error que no sea de red (p. ej. un dato no válido) descarta solo
     esa operación y avisa; el resto sigue.
   · La bandeja vive en localStorage y la copia de los datos en IndexedDB:
     sobrevive a cerrar la app o reiniciar el móvil.
   Envuelve los métodos de escritura de DB (datos.js). Lo que habla
   directamente con Supabase (banco, usuarios, historial) sigue
   necesitando conexión.
   ===================================================================== */
const OUTBOX_K = 'misan_outbox';
const Outbox = {
  lista() { try { return JSON.parse(localStorage.getItem(OUTBOX_K) || '[]'); } catch (e) { return []; } },
  guardar(L) { try { localStorage.setItem(OUTBOX_K, JSON.stringify(L)); } catch (e) { console.warn('Bandeja offline', e); } pintarPendientes(); },
  pendientes() { return this.lista().length; },
  meter(op) { const L = this.lista(); L.push({ ...op, ts: Date.now() }); this.guardar(L); },
  enviando: false
};
const uuidLocal = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
// Tablas cuya clave no es «id» (o no la genera el móvil)
const CLAVE_TABLA = { ajustes: 'clave', usuarios_permitidos: 'email', push_subs: 'endpoint' };
const filasDe = t => t === 'ajustes' ? (S.ajustesRows = S.ajustesRows || []) : (S[t] = Array.isArray(S[t]) ? S[t] : []);

/* ---------- Aplicar un cambio en local (lo mismo que hará Supabase) ---------- */
function aplicarLocal(op) {
  const L = filasDe(op.t), ahora = new Date().toISOString();
  switch (op.m) {
    case 'insert': for (const r of op.rows) L.push({ created_at: ahora, ...r }); return op.rows;
    case 'update': { const x = L.find(r => r.id === op.id); if (x) Object.assign(x, op.patch); return x ? [x] : []; }
    case 'updateIn': { const s = new Set(op.ids); L.forEach(r => { if (s.has(r.id)) Object.assign(r, op.patch); }); return; }
    case 'remove': { const i = L.findIndex(r => r.id === op.id); if (i >= 0) L.splice(i, 1); return; }
    case 'removeWhere': { for (let i = L.length - 1; i >= 0; i--) if (L[i][op.col] === op.val) L.splice(i, 1); return; }
    case 'upsert': case 'upsertMany': {
      const k = op.onConflict || CLAVE_TABLA[op.t] || 'id', out = [];
      for (const r of op.rows) { const x = L.find(y => y[k] === r[k]); if (x) { Object.assign(x, r); out.push(x); } else { const n = { created_at: ahora, ...r }; L.push(n); out.push(n); } }
      return out;
    }
  }
}
/* ---------- Enviar una operación a Supabase (los métodos originales) ---------- */
const DB_RED = {};
async function enviarOp(op) {
  switch (op.m) {
    case 'insert': return DB_RED.insert.call(DB, op.t, op.rows);
    case 'update': return DB_RED.update.call(DB, op.t, op.id, op.patch);
    case 'updateIn': return DB_RED.updateIn.call(DB, op.t, op.ids, op.patch);
    case 'remove': return DB_RED.remove.call(DB, op.t, op.id);
    case 'removeWhere': return DB_RED.removeWhere.call(DB, op.t, op.col, op.val);
    case 'upsert': return DB_RED.upsert.call(DB, op.t, op.rows[0], op.onConflict);
    case 'upsertMany': return DB_RED.upsertMany.call(DB, op.t, op.rows, op.onConflict);
  }
}
let _copiaT = null;
const guardarCopiaPronto = () => { clearTimeout(_copiaT); _copiaT = setTimeout(() => { if (typeof guardarCopiaLocal === 'function') guardarCopiaLocal(); }, 400); };
const sinRed = () => navigator.onLine === false || !!S.offline;

/** Ejecuta una escritura: online va directa; sin red (o con cola pendiente) se aplica en local y se encola */
async function escribir(op) {
  if (!DB.client) throw new Error('Sin conectar a la base de datos');
  if (op.m === 'insert') op.rows = op.rows.map(r => (r.id != null || CLAVE_TABLA[op.t]) ? r : { ...r, id: uuidLocal() });
  if (!sinRed() && !Outbox.pendientes()) {
    try { return await enviarOp(op); }
    catch (e) { if (!esErrorRed(e)) throw e; marcarSinRed(); }
  }
  const out = aplicarLocal(op);
  Outbox.meter(op); guardarCopiaPronto(); programarEnvio();
  return out;
}
['insert', 'update', 'updateIn', 'remove', 'removeWhere', 'upsert', 'upsertMany', 'all'].forEach(m => { DB_RED[m] = DB[m]; });
Object.assign(DB, {
  insert(t, rows) { return escribir({ m: 'insert', t, rows: (Array.isArray(rows) ? rows : [rows]).map(r => ({ ...r })) }); },
  update(t, id, patch) { return escribir({ m: 'update', t, id, patch: { ...patch } }); },
  updateIn(t, ids, patch) { return escribir({ m: 'updateIn', t, ids: [...ids], patch: { ...patch } }); },
  remove(t, id) { return escribir({ m: 'remove', t, id }); },
  removeWhere(t, col, val) { return escribir({ m: 'removeWhere', t, col, val }); },
  upsert(t, row, onConflict) { return escribir({ m: 'upsert', t, rows: [{ ...row }], onConflict }); },
  upsertMany(t, rows, onConflict = 'id') { return escribir({ m: 'upsertMany', t, rows: rows.map(r => ({ ...r })), onConflict }); },
  /** Leer: sin red o con cambios por enviar, se devuelve lo que hay en el móvil (que ya incluye esos cambios) */
  async all(t) {
    if (!S.loaded) return DB_RED.all.call(DB, t);   // primera carga: sin red falla y se usa la copia del móvil
    if (Outbox.pendientes() && !sinRed()) await enviarBandeja();
    if (sinRed() || Outbox.pendientes()) return [...filasDe(t)];
    try { return await DB_RED.all.call(DB, t); }
    catch (e) { if (!esErrorRed(e) || !S.loaded) throw e; marcarSinRed(); return [...filasDe(t)]; }
  }
});
// Las escrituras ya no se bloquean sin conexión: se encolan
soloLectura = function () {};   // eslint-disable-line no-func-assign

/* ---------- Enviar la bandeja ---------- */
async function enviarBandeja() {
  if (Outbox.enviando || !Outbox.pendientes() || navigator.onLine === false || !DB.client) return false;
  Outbox.enviando = true; pintarPendientes();
  let enviadas = 0, fallidas = 0; const tablas = new Set();
  try {
    for (;;) {
      const L = Outbox.lista(); if (!L.length) break;
      const op = L[0];
      try { await enviarOp(op); enviadas++; }
      catch (e) {
        if (esErrorRed(e)) { marcarSinRed(); break; }                       // sigue sin cobertura: se reintenta luego
        if (!/duplicate key|23505/i.test(e.message || '') || op.m !== 'insert') { fallidas++; console.warn('Cambio descartado', op, e); }
      }
      tablas.add(op.t);
      Outbox.guardar(Outbox.lista().slice(1));
    }
  } finally { Outbox.enviando = false; pintarPendientes(); }
  if (!Outbox.pendientes() && (enviadas || fallidas)) {
    S.offline = null;
    if (fallidas) toast(`${fallidas} cambio${fallidas === 1 ? '' : 's'} hecho${fallidas === 1 ? '' : 's'} sin conexión no se ${fallidas === 1 ? 'pudo' : 'pudieron'} guardar (dato no válido o ya borrado por otra persona)`, 'warn', 7000);
    else toast(`✓ Sincronizado: ${enviadas} cambio${enviadas === 1 ? '' : 's'} hecho${enviadas === 1 ? '' : 's'} sin conexión`, 'ok');
    // Se recarga del servidor lo tocado (por si alguien más cambió algo mientras tanto)
    try { await Promise.all([...tablas].map(async t => { const v = await DB_RED.all.call(DB, t); if (t === 'ajustes') S.ajustesRows = v; else S[t] = v; })); if (tablas.has('categorias') && typeof colorearCategorias === 'function') colorearCategorias(); } catch (e) { /* se verá en la próxima carga */ }
    guardarCopiaPronto(); render();
  }
  return !Outbox.pendientes();
}
let _envioT = null;
function programarEnvio(ms = 4000) { clearTimeout(_envioT); _envioT = setTimeout(async () => { await enviarBandeja(); if (Outbox.pendientes()) programarEnvio(20000); }, ms); }
function marcarSinRed() { if (!S.offline) { S.offline = new Date().toISOString(); render(); } pintarPendientes(); }

/* ---------- Indicador ---------- */
function pintarPendientes() {
  const n = Outbox.pendientes();
  if (typeof setConn === 'function' && document.getElementById('conn-dot')) {
    if (Outbox.enviando) setConn('busy', 'Sincronizando…');
    else if (sinRed()) setConn('err', n ? `Sin conexión · ${n} pendiente${n === 1 ? '' : 's'}` : 'Sin conexión');
    else if (n) setConn('busy', `${n} cambio${n === 1 ? '' : 's'} por enviar`);
    else if (S.connected) setConn('ok', 'Conectado');
  }
  const ob = document.getElementById('offline-bar');
  if (ob) { ob.hidden = !(sinRed() || n); if (!ob.hidden) ob.innerHTML = sinRed()
    ? `📴 Sin conexión · puedes seguir usando MISAN${n ? ` · <b>${n} cambio${n === 1 ? '' : 's'}</b> se guardará${n === 1 ? '' : 'n'} al volver la cobertura` : ''}`
    : `⏳ Enviando ${n} cambio${n === 1 ? '' : 's'} hecho${n === 1 ? '' : 's'} sin conexión…`; }
}

/* ---------- Cuándo se intenta enviar ---------- */
window.addEventListener('online', () => { S.offline = null; pintarPendientes(); if (Outbox.pendientes()) programarEnvio(800); else if (S.loaded) { S.cacheRapida = true; loadAll().finally(() => { S.cacheRapida = null; }); } });
window.addEventListener('offline', () => marcarSinRed());
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return;
  if (Outbox.pendientes()) programarEnvio(500);
  else if (S.offline && navigator.onLine !== false && S.loaded) { S.offline = null; S.cacheRapida = true; loadAll().finally(() => { S.cacheRapida = null; }); } });
AfterLoad.push(async () => { if (Outbox.pendientes()) programarEnvio(300); pintarPendientes(); });
