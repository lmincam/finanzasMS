/* =====================================================================
   Banco conectado (open banking PSD2 vía Enable Banking, SOLO LECTURA)
   - GitHub descarga cada día los movimientos y saldos → tablas banco_mov / banco_cuentas.
   - Al abrir la app, los movimientos nuevos de cada cuenta enlazada se clasifican con
     vuestras reglas (como el importador) y se guardan solos. Sin Excel.
   - Conectar: Ajustes › Banco conectado › Conectar (vuelta desde la web del banco con ?code=).
   - Nunca se piden permisos de pago: el acceso no puede mover dinero.
   ===================================================================== */

const BANCO_REDIRECT = () => location.origin + location.pathname;
// Vuelta desde el banco: se guarda el código antes de nada (puede hacer falta iniciar sesión primero)
(() => { try { const q = new URLSearchParams(location.search); if (q.get('code') && q.get('state')) { sessionStorage.setItem('pf_eb_vuelta', JSON.stringify({ code: q.get('code'), state: q.get('state') })); history.replaceState(null, '', BANCO_REDIRECT() + (location.hash || '#ajustes')); } else if (q.get('error') && q.get('state')) { sessionStorage.setItem('pf_eb_vuelta', JSON.stringify({ error: q.get('error_description') || q.get('error') })); history.replaceState(null, '', BANCO_REDIRECT() + '#ajustes'); } } catch (e) { /* noop */ } })();

const ajV = k => ((S.ajustesRows || []).find(r => r.clave === k) || {}).valor;
async function ajGuardar(k, valor) {
  await DB.upsert('ajustes', { clave: k, valor, updated_at: new Date().toISOString() }, 'clave');
  S.ajustesRows = (S.ajustesRows || []).filter(r => r.clave !== k).concat([{ clave: k, valor }]);
}
async function ajLeer(k) { const r = (await DB.all('ajustes')).find(x => x.clave === k); if (r) S.ajustesRows = (S.ajustesRows || []).filter(x => x.clave !== k).concat([r]); return r ? r.valor : null; }

async function lanzarBanco(modo) {
  let tok = tokenGH(); if (!tok) { tok = await pedirTokenGH(); if (!tok) return false; }
  const r = await fetch(`https://api.github.com/repos/${GH_REPO}/actions/workflows/banco.yml/dispatches`, { method: 'POST',
    headers: { Authorization: `Bearer ${tok}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main', inputs: { modo } }) }).catch(() => null);
  if (r && r.ok) return true;
  if (r && [401, 403, 404].includes(r.status)) { try { localStorage.removeItem('pf_gh_token'); } catch (e) { /* */ } toast('GitHub no acepta el token (caducado o sin permiso de Actions). Vuelve a intentarlo para poner uno nuevo.', 'err', 7000); }
  else toast('No se pudo lanzar la tarea en GitHub. Revisa la conexión.', 'err');
  return false;
}
const esperar = ms => new Promise(r => setTimeout(r, ms));

/* ---------- Carga ---------- */
async function cargarBanco() {
  const c = await DB.client.from('banco_cuentas').select('*').order('created_at', { ascending: true });
  if (c.error) { S.bancoCuentas = []; S.bancoOff = true; return; }
  S.bancoCuentas = c.data || []; S.bancoOff = false;
  const n = await DB.client.from('banco_mov').select('*').eq('estado', 'nuevo').order('fecha', { ascending: true }).limit(5000);
  S.bancoNuevos = n.error ? [] : (n.data || []).filter(m => m.estado === 'nuevo');
}

/** Concepto tal como lo enseña el banco: sin las marcas SEPA del texto de remesa (/TXT/, /REF/…) que añade Enable Banking. */
const limpiarConceptoBanco = s => String(s || '').replace(/(^|\s)\/[A-Z]{2,5}\/\s*/g, ' ').replace(/\s+/g, ' ').trim();
/** Una vez: quita «/TXT/» de los movimientos ya importados del banco. */
AfterLoad.push(async () => {
  if (S.offline || S._conceptosBanco) return; S._conceptosBanco = true;
  // Reglas aprendidas con «txt …» delante: sin el prefijo seguirían sin coincidir con los conceptos limpios
  for (const r of (S.reglas_categoria || []).filter(r => /^txt\s+\S/.test(normPatron(r.patron || '')))) {
    const p = normPatron(r.patron).replace(/^txt\s+/, '');
    if (p.length < 2 || S.reglas_categoria.some(x => x !== r && normPatron(x.patron) === p)) continue;
    try { await DB.update('reglas_categoria', r.id, { patron: p }); r.patron = p; } catch (e) { console.warn(e); }
  }
  const fix = S.movimientos.filter(m => String(m.hash_import || '').startsWith('banco|') && /(^|\s)\/[A-Z]{2,5}\//.test(m.concepto || ''));
  if (!fix.length) return;
  for (let i = 0; i < fix.length; i += 10) await Promise.all(fix.slice(i, i + 10).map(m => { const c = limpiarConceptoBanco(m.concepto) || m.concepto; m.concepto = c; return DB.update('movimientos', m.id, { concepto: c }); }));
  console.log(`Conceptos del banco limpiados: ${fix.length}`);
});

/* ---------- De banco_mov a movimientos (mismo criterio que el importador) ---------- */
async function procesarBanco({ silencioso = false } = {}) {
  if (S.bancoOff || !S.bancoCuentas || !S.bancoNuevos || !S.bancoNuevos.length || S._procBanco) return 0;
  S._procBanco = true;
  let total = 0, sinCat = 0;
  // Memoria de trabajo: lo que ya hay + lo que se va creando en esta pasada (para que una cuenta vea las patas creadas desde otra)
  const mem = [...S.movimientos], usados = new Set();
  try {
    for (const bc of S.bancoCuentas.filter(c => c.cuenta_id && S.cuentas.some(x => x.id === c.cuenta_id))) {
      const cuentaId = bc.cuenta_id, nuevos = S.bancoNuevos.filter(m => m.cuenta_uid === bc.uid).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
      if (!nuevos.length) continue;
      const anteriores = nuevos.filter(m => bc.desde && m.fecha < bc.desde), validos = nuevos.filter(m => !bc.desde || m.fecha >= bc.desde);
      // Duplicados: lo que ya está en la app (importado de Excel o a mano) con misma fecha e importe, uno a uno
      const ya = new Map(); for (const m of mem.filter(x => x.cuenta_id === cuentaId)) { const k = `${m.fecha}|${round2(num(m.importe)).toFixed(2)}`; ya.set(k, (ya.get(k) || 0) + 1); }
      const ctx = contextoClasificacion(cuentaId), pendImport = new Map(), rows = [], marcas = [], cambios = [];
      // Movimientos divididos: el banco trae el cargo entero (100 €) y en la app está en partes (70 + 30): se reconoce por la suma
      const divididos = typeof gruposDivididos === 'function' ? gruposDivididos(mem.filter(x => x.cuenta_id === cuentaId)) : [];
      for (const b of validos) {
        const imp = round2(num(b.importe)), k = `${b.fecha}|${imp.toFixed(2)}`;
        const dv = divididos.find(g => !g.usado && Math.abs(g.total - imp) < 0.005 && Math.abs(diasEntre(g.fecha, b.fecha)) <= 4);
        if (dv) { dv.usado = true; marcas.push({ ...b, estado: 'duplicado', movimiento_id: dv.ids[0] }); continue; }
        if ((ya.get(k) || 0) > 0) { ya.set(k, ya.get(k) - 1); marcas.push({ ...b, estado: 'duplicado' }); continue; }
        // Transferencia que ya existe con 1-4 días de diferencia (apuntada a mano, aportación periódica o pata creada desde la otra cuenta)
        const pata = pataExistente(mem, cuentaId, imp, b.fecha, usados);
        if (pata) {
          usados.add(pata.id); marcas.push({ ...b, estado: 'duplicado', movimiento_id: pata.id });
          if (!pata.hash_import) { cambios.push([pata.id, { hash_import: `banco|${b.id}` }]); pata.hash_import = `banco|${b.id}`; }
          continue;
        }
        const concepto = (limpiarConceptoBanco(b.concepto) || b.contraparte || '(sin concepto)').trim(), cOrig = [b.contraparte, b.concepto].filter(Boolean).join(' · ');
        const bizum = esBizum(concepto, cOrig);
        let sg, reemb = null;
        if (bizum && imp > 0 && S.v6) { reemb = sugerirReembolso(imp, b.fecha, pendImport); if (reemb) pendImport.set(reemb.id, (pendImport.get(reemb.id) || 0) + imp);
          sg = reemb ? { tipo: 'gasto', categoria_id: reemb.categoria_id } : { tipo: 'ingreso', categoria_id: null }; }
        else sg = clasificar(concepto, cOrig, imp, ctx);
        let mes = reemb ? ymOf(reemb.mes_imputacion) : ymOf(b.fecha);
        if (sg.tipo === 'ingreso' && reglaNominaAplica(b.fecha, imp)) mes = addMonths(mes, 1);
        const isT = sg.tipo === 'transferencia' && sg.cuenta_contraria_id, id = uuid(), tid = isT ? uuid() : null;
        const base = { id, cuenta_id: cuentaId, fecha: b.fecha, mes_imputacion: (isT ? ymOf(b.fecha) : mes) + '-01', concepto: concepto.slice(0, 200), notas: b.contraparte && !concepto.includes(b.contraparte) ? b.contraparte : null,
          importe: imp, tipo: isT ? 'transferencia' : (sg.tipo === 'transferencia' ? (imp < 0 ? 'gasto' : 'ingreso') : sg.tipo), categoria_id: isT ? null : (sg.categoria_id || null),
          subtipo_transferencia: isT ? (sg.subtipo || 'liquidez') : null, cuenta_contraria_id: isT ? sg.cuenta_contraria_id : null, transfer_id: tid, origen: 'import', hash_import: `banco|${b.id}`, ...(reemb ? { reembolso_de: reemb.id } : {}) };
        rows.push(base); mem.push(base);
        if (isT) {
          // La otra pata: si la cuenta de destino ya tiene ese dinero (pata suelta o ingreso importado), se enlaza en vez de duplicarlo;
          // si no, se crea (y si esa cuenta también está conectada, su movimiento del banco se marcará como duplicado)
          const ex = pataParaEnlazar(mem, sg.cuenta_contraria_id, -imp, b.fecha, cuentaId, usados);
          if (ex) { usados.add(ex.id); const ch = comoPata(tid, cuentaId, base.subtipo_transferencia); cambios.push([ex.id, ch]); Object.assign(ex, ch); }
          else { const otra = { ...base, id: uuid(), cuenta_id: sg.cuenta_contraria_id, cuenta_contraria_id: cuentaId, importe: -imp, hash_import: null }; rows.push(otra); mem.push(otra); }
        }
        if (!isT && !base.categoria_id) sinCat++;
        marcas.push({ ...b, estado: 'importado', movimiento_id: id });
      }
      for (const b of anteriores) marcas.push({ ...b, estado: 'anterior' });
      for (let i = 0; i < rows.length; i += 400) await DB.insert('movimientos', rows.slice(i, i + 400));
      for (const [id, ch] of cambios) await DB.update('movimientos', id, ch);
      const ahora = new Date().toISOString();
      await DB.upsertMany('banco_mov', marcas.map(m => ({ id: m.id, cuenta_uid: m.cuenta_uid, fecha: m.fecha, importe: m.importe, estado: m.estado, movimiento_id: m.movimiento_id || null, procesado_at: ahora })), 'id');
      total += rows.filter(r => r.cuenta_id === cuentaId).length + cambios.length;
      S.bancoNuevos = S.bancoNuevos.filter(m => m.cuenta_uid !== bc.uid);
    }
  } catch (e) { console.warn('Banco:', e); if (!silencioso) toast('No se pudieron pasar los movimientos del banco: ' + (e.message || e), 'err', 7000); }
  finally { S._procBanco = false; }
  if (total) { await reloadTables('movimientos'); render(); if (typeof avisarNuevos === 'function' && colaRevision().length) avisarNuevos(); else toast(`🏦 ${total} movimiento(s) nuevo(s) del banco${sinCat ? ` · ${sinCat} sin categoría` : ''}`, 'ok', 6000); }
  return total;
}

AfterLoad.push(async () => {
  await cargarBanco();
  if (S.bancoOff) return;
  // Vuelta desde la web del banco
  let v = null; try { v = JSON.parse(sessionStorage.getItem('pf_eb_vuelta') || 'null'); sessionStorage.removeItem('pf_eb_vuelta'); } catch (e) { /* */ }
  if (v && v.error) toast('El banco no completó la autorización: ' + v.error, 'err', 8000);
  else if (v && v.code) await recibirCodigo(v.code, v.state);
  procesarBanco({ silencioso: true });
});
async function recibirCodigo(code, state) {
  const pet = ajV('banco_auth') || {};
  if (pet.state && state && pet.state !== state) { toast('Ese enlace no corresponde a la última conexión pedida. Vuelve a pulsar «Conectar».', 'err', 8000); return; }
  await ajGuardar('banco_code', { code, recibido: new Date().toISOString(), usado: null });
  render();
  if (await lanzarBanco('sesion')) { S.bancoConectando = true; toast('✓ Autorizado. Descargando vuestras cuentas (1-2 minutos)…', 'ok', 8000); render(); esperarCuentas(); }
  else toast('Falta lanzar la descarga: pulsa «Completar conexión» en Ajustes › Banco conectado.', 'warn', 9000);
}
async function esperarCuentas() {
  const t0 = Date.now(), n0 = (S.bancoCuentas || []).length;
  while (Date.now() - t0 < 240000) {
    await esperar(8000); await cargarBanco();
    const est = await ajLeer('banco_estado');
    if (S.bancoCuentas.length > n0 || (est && est.fecha && Date.parse(est.fecha) > t0)) break;
  }
  S.bancoConectando = false; render();
  if (S.bancoCuentas.some(c => !c.cuenta_id)) toast('Elige en Ajustes a qué cuenta de la app corresponde cada cuenta del banco', 'ok', 8000);
}

/* ---------- Ajustes ---------- */
function renderBancoCard() {
  if (S.bancoOff) return `<div class="card bk-card"><div class="card-head"><h3>🏦 Banco conectado</h3></div><div class="small muted">Para activarlo, ejecuta en Supabase el bloque <b>17. CONEXIÓN CON EL BANCO</b> del fichero <code>sql/esquema_completo.sql</code> y recarga.</div></div>`;
  const ses = ajV('banco_sesiones') || [], est = ajV('banco_estado') || {}, auth = ajV('banco_auth') || {}, cs = S.bancoCuentas || [];
  const cuentasApp = S.cuentas.filter(c => c.activa !== false && c.tipo !== 'inversion' && c.tipo !== 'efectivo');
  const caduca = ses.map(s => s.valid_until ? { banco: s.banco, dias: diasEntre(todayISO(), s.valid_until.slice(0, 10)) } : null).filter(Boolean);
  const avisoCad = caduca.filter(c => c.dias <= 15);
  return `<div class="card bk-card"><div class="card-head"><h3>🏦 Banco conectado</h3>${ses.length ? '<span class="badge green">Activo</span>' : ''}</div>
    <div class="small muted" style="margin-bottom:10px">Los movimientos llegan solos dos veces al día (vía PSD2, <b>solo lectura</b>: nadie puede mover dinero). Al abrir la app se clasifican con vuestras reglas. El efectivo, a mano.</div>
    ${avisoCad.map(c => `<div class="banner amber" style="margin-bottom:8px">⏳ El permiso de ${esc(c.banco)} caduca ${c.dias <= 0 ? 'hoy' : `en ${c.dias} días`}: pulsa «Conectar» para renovarlo (mismo proceso, 1 minuto).</div>`).join('')}
    ${est.error ? `<div class="banner red" style="margin-bottom:8px">${esc(est.error)}</div>` : ''}
    ${auth.error && !ses.length ? `<div class="banner red" style="margin-bottom:8px">${esc(auth.error)}</div>` : ''}
    ${cs.length ? `<div class="bk-list">${cs.map(c => { const app = S.cuentas.find(x => x.id === c.cuenta_id), dif = app && c.saldo !== null && c.saldo !== undefined ? round2(num(c.saldo) - Calc.saldo(app)) : null;
      return `<div class="bk-row"><div class="bk-i"><b>${esc(c.nombre || c.iban || c.uid)}</b><span>${esc(c.banco || '')}${c.iban ? ' · …' + esc(c.iban.slice(-4)) : ''}${c.saldo !== null && c.saldo !== undefined ? ` · saldo banco ${fmtEUR(num(c.saldo))}` : ''}${c.ultima_sync ? ` · actualizado ${fmtDate(c.ultima_sync.slice(0, 10))} ${c.ultima_sync.slice(11, 16)}` : ''}</span>
        ${dif !== null && Math.abs(dif) >= 0.01 ? `<span class="bk-dif">La app marca ${fmtEUR(Calc.saldo(app))} (${dif > 0 ? '+' : ''}${fmtEUR(dif)} de diferencia) <button class="btn sm ghost" data-action="bk-fijar" data-uid="${esc(c.uid)}">Igualar al banco</button></span>` : dif !== null ? '<span class="bk-ok">✓ cuadra con la app</span>' : ''}</div>
        <select data-bk="${esc(c.uid)}"><option value="">— No importar —</option>${cuentasApp.map(a => `<option value="${a.id}" ${a.id === c.cuenta_id ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select></div>`; }).join('')}</div>` : ''}
    ${S.bancoConectando ? '<div class="small" style="margin:8px 0">⏳ Descargando cuentas del banco…</div>' : ''}
    ${(() => { const c = ajV('banco_code') || {}; return c.code && !c.usado && !S.bancoConectando ? `<div class="banner amber" style="margin:8px 0">La autorización del banco llegó pero falta descargar las cuentas. <button class="btn sm primary" data-action="bk-completar">Completar conexión</button></div>` : ''; })()}
    ${(ajV('banco_auth') || {}).url && !cs.length && !S.bancoConectando ? `<div class="small muted" style="margin:6px 0">¿Firmaste en Unicaja y volviste a otra ventana o al navegador sin sesión? Copia la dirección completa de esa página y <button class="btn sm ghost" data-action="bk-pegar">pégala aquí</button></div>` : ''}
    <div class="actions" style="margin-top:10px;flex-wrap:wrap">
      ${ses.length ? '<button class="btn" data-action="bk-sync">⟳ Actualizar ahora</button>' : ''}
      <button class="btn ${ses.length ? 'ghost' : 'primary'}" data-action="bk-conectar">${ses.length ? 'Conectar otro banco / renovar' : '🔗 Conectar mi banco'}</button>
      <button class="btn ghost" data-action="bk-guia">Cómo se configura</button></div></div>`;
}
ChangeFilters.push(t => {
  if (!t.dataset || t.dataset.bk === undefined) return false;
  (async () => {
    const uid = t.dataset.bk, cuentaId = t.value || null, bc = S.bancoCuentas.find(c => c.uid === uid);
    // Desde el último movimiento que ya tenía esa cuenta: lo anterior no se vuelve a importar
    const movs = S.movimientos.filter(m => m.cuenta_id === cuentaId).map(m => m.fecha).sort();
    const desde = cuentaId ? (movs.length ? movs[movs.length - 1] : addDias(todayISO(), -90)) : null;
    const { error } = await DB.client.from('banco_cuentas').update({ cuenta_id: cuentaId, desde }).eq('uid', uid); if (error) { toast('No se pudo guardar: ' + error.message, 'err'); return; }
    Object.assign(bc, { cuenta_id: cuentaId, desde });
    toast(cuentaId ? `Enlazada. Se importará desde el ${fmtDate(desde)} (lo anterior ya lo teníais).` : 'Esa cuenta del banco no se importará', 'ok', 6000);
    await cargarBanco(); await procesarBanco(); render();
  })();
  return true;
});

const GUIA_BANCO = `<h3>Conectar el banco (una sola vez, ~15 min)</h3>
  <ol class="bk-guia">
    <li><b>Supabase:</b> SQL Editor → pega y ejecuta el bloque <b>17. CONEXIÓN CON EL BANCO</b> de <code>sql/esquema_completo.sql</code>.</li>
    <li><b>Enable Banking</b> (gratis para uso personal): regístrate en <b>enablebanking.com</b> → Control Panel → <b>Applications › Add a new application</b>.
      <ul><li>Environment: <b>Production</b>. Nombre: FIMISAN.</li>
      <li>Allowed redirect URLs: <code>${BANCO_REDIRECT()}</code></li>
      <li>Privacy/Terms URL: esa misma dirección. Al crearla se descarga un fichero <b>.pem</b> (la clave privada): guárdalo.</li>
      <li>En la aplicación creada pulsa <b>«Activate by linking accounts»</b> y enlaza vuestras cuentas de Unicaja (y otras si queréis). Es el modo gratuito: solo se pueden leer las cuentas que enlacéis.</li></ul></li>
    <li><b>GitHub</b> → repositorio finanzasMS → Settings → Secrets and variables → Actions → New repository secret:
      <ul><li><code>EB_APP_ID</code>: el id de la aplicación (es también el nombre del fichero .pem).</li>
      <li><code>EB_PRIVATE_KEY</code>: abre el .pem con un editor de texto y pega todo su contenido.</li></ul></li>
    <li>Aquí: <b>«Conectar mi banco»</b> → te lleva a Unicaja → firmas con su app → vuelves aquí → eliges a qué cuenta de la app va cada cuenta del banco.</li>
  </ol>
  <p class="small muted">Haz el paso 4 desde el mismo navegador donde uses la app con la sesión iniciada (en iPhone, mejor desde el ordenador: la app instalada y Safari no comparten sesión). El permiso del banco dura hasta 180 días; la app avisa antes de que caduque.</p>`;

Object.assign(Actions, {
  'bk-completar': async () => { if (await lanzarBanco('sesion')) { S.bancoConectando = true; toast('Descargando vuestras cuentas (1-2 minutos)…', 'ok', 8000); render(); esperarCuentas(); } },
  'bk-pegar': async () => {
    const url = await new Promise(res => { const m = modal(`<h3>Enlace de vuelta del banco</h3><p class="small muted">Pega la dirección completa de la página a la que volviste tras firmar (contiene <code>code=</code>).</p>
      <input id="bk-u" style="width:100%" placeholder="https://…?code=…&state=…"><div class="actions"><button class="btn" data-x>Cancelar</button><button class="btn primary" data-ok>Usar</button></div>`, { onClose: () => res('') });
      m.el.querySelector('[data-x]').onclick = () => m.close(); m.el.querySelector('[data-ok]').onclick = () => { res(m.el.querySelector('#bk-u').value.trim()); m.close(); }; });
    if (!url) return;
    let q; try { q = new URL(url).searchParams; } catch (e) { q = new URLSearchParams(url.split('?')[1] || ''); }
    if (!q.get('code')) { toast('Ese enlace no lleva el código de autorización (code=…).', 'err', 7000); return; }
    await recibirCodigo(q.get('code'), q.get('state'));
  },
  'bk-guia': () => { const m = modal(GUIA_BANCO); m.el.classList.add('modal-wide'); },
  'bk-conectar': async () => {
    const banco = await new Promise(res => { const m = modal(`<h3>Conectar banco</h3><label>Banco</label><input id="bk-b" value="Unicaja" style="width:100%">
      <div class="small muted" style="margin:6px 0 12px">Te llevaremos a su web para que autorices el acceso de <b>solo lectura</b> con su app de firma.</div>
      <div class="actions"><button class="btn" data-x>Cancelar</button><button class="btn primary" data-ok>Continuar</button></div>`, { onClose: () => res('') });
      m.el.querySelector('[data-x]').onclick = () => m.close(); m.el.querySelector('[data-ok]').onclick = () => { const v = m.el.querySelector('#bk-b').value.trim(); res(v); m.close(); }; });
    if (!banco) return;
    const state = uuid(), pedido = new Date().toISOString();
    await ajGuardar('banco_auth', { banco, state, redirect_url: BANCO_REDIRECT(), pedido, url: null, error: null });
    if (!(await lanzarBanco('auth'))) return;
    const aviso = toast('Preparando la conexión con el banco… (hasta 1 minuto)', 'ok', 90000);
    const t0 = Date.now();
    while (Date.now() - t0 < 120000) {
      await esperar(4000);
      const a = await ajLeer('banco_auth');
      if (a && a.error && a.fecha && a.fecha > pedido) { if (aviso && aviso.remove) aviso.remove(); toast('No se pudo preparar: ' + a.error, 'err', 10000); render(); return; }
      if (a && a.url && a.listo && a.listo > pedido) { if (aviso && aviso.remove) aviso.remove(); location.href = a.url; return; }
    }
    if (aviso && aviso.remove) aviso.remove(); toast('GitHub está tardando más de lo normal. Inténtalo de nuevo en unos minutos.', 'warn', 7000);
  },
  'bk-sync': async () => {
    if (!(await lanzarBanco('sync'))) return;
    toast('Pidiendo los movimientos al banco… (1-2 minutos)', 'ok', 6000);
    const t0 = Date.now();
    while (Date.now() - t0 < 240000) { await esperar(8000); const e = await ajLeer('banco_estado'); if (e && e.fecha && Date.parse(e.fecha) > t0) break; }
    await cargarBanco(); const n = await procesarBanco(); if (!n) { toast('Al día: no hay movimientos nuevos', 'ok'); render(); }
  },
  'bk-fijar': async el => {
    const bc = S.bancoCuentas.find(c => c.uid === el.dataset.uid), c = bc && S.cuentas.find(x => x.id === bc.cuenta_id); if (!c) return;
    if (!(await confirmDlg(`¿Fijar el saldo de <b>${esc(c.nombre)}</b> en ${fmtEUR(num(bc.saldo))}, el que da el banco?`, 'Igualar'))) return;
    await saveEntity('cuentas', c.id, Calc.fijarSaldo(c, num(bc.saldo), todayISO()));
    toast('Saldo igualado al del banco ✓', 'ok'); render();
  },
});
