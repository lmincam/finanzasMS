'use strict';
/* =====================================================================
   PESTAÑA · AJUSTES (los de Finanzas y, aparte, los de MISAN)
   ---------------------------------------------------------------------
   Finanzas: banco, atajo, revisión, cierres, mes de nómina, alertas y exportar.
   MISAN (comunes a todas las apps): perfil y tema, ajustes de cada app, dispositivo y Face ID,
   copias de seguridad, usuarios, historial y conexión con Supabase.
   Depende de: datos.js, ui.js
   ===================================================================== */

/* Cada apartado es una tarjeta plegable: icono, título y una línea de estado. Dentro, lo de siempre. */
function ajSec(k, ic, color, titulo, estado, cuerpo, aviso = '') {
  const abierto = (S.ajOpen || {})[k];
  return `<details class="card asset-d aj-d" data-aj="${k}" style="--ac:${color}" ${abierto ? 'open' : ''}>
    <summary class="asset-sum aj-sum"><span class="aj-ic">${icono(ic)}</span><div class="aj-tt"><h3>${titulo}</h3><div class="small muted">${estado}</div></div>
      ${aviso ? `<span class="asset-al ${aviso.startsWith('!') ? 'red' : ''}">${aviso.replace(/^!/, '')}</span>` : ''}<span class="iv-pd-ch" aria-hidden="true">›</span></summary>
    <div class="asset-body aj-body">${cuerpo}</div></details>`;
}
const ajGrupo = (t, secs) => { const h = secs.filter(Boolean).join(''); return h ? `<div class="aj-gt">${t}</div><div class="aj-gr">${h}</div>` : ''; };

function renderAjustes() {
  const el = $('#tab-ajustes');
  const rc = rangoCiclo(mesActual());
  // ---- Estados de una línea ----
  const banco = (() => {
    if (typeof renderBancoCard !== 'function') return null;
    if (S.bancoOff) return { e: 'Sin preparar en Supabase', a: '' };
    const ses = ajV('banco_sesiones') || [], cs = (S.bancoCuentas || []).filter(x => x.cuenta_id), est = ajV('banco_estado') || {};
    const ult = (S.bancoCuentas || []).reduce((m, x) => x.ultima_sync && x.ultima_sync > m ? x.ultima_sync : m, '');
    const cad = ses.map(x => x.valid_until ? diasEntre(todayISO(), x.valid_until.slice(0, 10)) : 999).reduce((m, d) => Math.min(m, d), 999);
    return { e: ses.length ? `${cs.length} cuenta${cs.length === 1 ? '' : 's'} enlazada${cs.length === 1 ? '' : 's'}${ult ? ` · actualizado ${fmtDate(ult.slice(0, 10))} ${ult.slice(11, 16)}` : ''}` : 'Sin conectar',
      a: est.error ? '!Error' : cad <= 15 ? (cad <= 0 ? '!Caducado' : `Caduca en ${cad} días`) : '' };
  })();
  const at = typeof atajoActivo === 'function' ? (atajoActivo() ? `Activo · apunta en ${esc((cuentaById(atajoCuentaId()) || {}).nombre || '')}` : 'Desactivado') : '';
  const cierresEst = (() => {
    if (typeof mesConDatos !== 'function' || !S.loaded) return '';
    const mA = mesActual(), y = mA.slice(0, 4), meses = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`).filter(ym => ym < mA && mesConDatos(ym));
    const prev = Array.from({ length: 12 }, (_, i) => `${+y - 1}-${pad(i + 1)}`).filter(ym => mesConDatos(ym) && !mesCerrado(ym));
    const n = meses.filter(mesCerrado).length;
    return { e: meses.length ? `${y}: ${n} de ${meses.length} meses cerrados` : 'Aún no hay meses terminados', a: prev.length ? `${+y - 1} sin cerrar` : '' };
  })();
  const exp = typeof expPrevio === 'function' ? expPrevio() : null;

  el.innerHTML = `
    <button class="card aj-misan" data-action="tab" data-tab="misan-ajustes"><span class="aj-ic" style="--ac:#7c3aed">${icono('grid')}</span>
      <span><b>Ajustes de MISAN</b><small>Tu perfil, tema, avisos, Face ID, copias, usuarios y conexión son comunes a toda la familia</small></span><span class="iv-pd-ch" aria-hidden="true">›</span></button>
    ${ajGrupo('Bancos y movimientos', [
      banco && ajSec('banco', 'bank', '#2563eb', 'Banco conectado', banco.e, renderBancoCard(), banco.a),
      typeof renderAtajoCard === 'function' && ajSec('atajo', 'phone', '#7c3aed', 'Atajo del iPhone', at, renderAtajoCard()),
      ajSec('chequeo', 'clipboard', '#0d9488', 'Revisar mis datos', 'Duplicados, transferencias sin pareja, saldos imposibles…',
        `<p class="small muted" style="margin-top:0">Busca duplicados, transferencias sin pareja, devoluciones huérfanas, saldos imposibles y préstamos que no cuadran.</p>
        <button class="btn primary" data-action="chequeo-datos">Revisar ahora</button>`),
      typeof renderCierresCard === 'function' && cierresEst && ajSec('cierres', 'lock', '#059669', 'Meses cerrados', cierresEst.e, renderCierresCard(), cierresEst.a)
    ])}
    ${ajGrupo('Cómo cuenta la app', [
      ajSec('nomina', 'calendar', '#d97706', 'Mes de nómina', mesNominaActivo() ? `De cobro a cobro · ahora del ${fmtDate(rc.ini)} al ${fmtDate(rc.fin)}` : 'Meses naturales',
        `<label class="chk-line"><input type="checkbox" id="cfg-mesnom" ${mesNominaActivo() ? 'checked' : ''}>
          <span><b>Contar los meses de cobro a cobro</b><small>${mesNominaActivo() ? `Ahora: ${fmtDate(rc.ini)} – ${fmtDate(rc.fin)}` : 'Desactivado: meses naturales'}</small></span></label>
        <div class="form-grid" style="margin-top:12px">
          <div><label>La nómina llega en los últimos (días laborables)</label><input type="number" id="cfg-dias" min="1" max="15" value="${esc(S.ajustes.nomina_dias)}"></div>
          <div><label>Importe mínimo de la nómina (€)</label><input id="cfg-umbral" inputmode="decimal" value="${esc(numInput(S.ajustes.nomina_umbral))}"></div>
          <div class="full actions"><button class="btn ghost" data-action="mov-regla" title="Imputa al mes siguiente los ingresos de los últimos días laborables del mes">Aplicar a los movimientos</button><button class="btn primary" data-action="cfg-save-regla" ${S.connected ? '' : 'disabled'}>Guardar</button></div>
        </div>`),
      ajSec('alertas', 'bell', '#dc2626', 'Alertas', `Gasto extraordinario desde ${fmtEUR(S.ajustes.extra_umbral, 0)} · fondo de ${S.ajustes.fondo_meses} meses`,
        `<div class="form-grid">
          <div><label>Gasto extraordinario desde (€)</label><input id="cfg-extra" inputmode="decimal" value="${esc(numInput(S.ajustes.extra_umbral))}"></div>
          <div><label>Fondo de emergencia (meses de gastos)</label><input type="number" id="cfg-fondo" min="1" max="24" value="${esc(S.ajustes.fondo_meses)}"></div>
          <div class="full actions"><button class="btn primary" data-action="cfg-save-alertas" ${S.connected ? '' : 'disabled'}>Guardar</button></div>
        </div>`)
    ])}
    ${ajGrupo('Exportar', [
      ajSec('exportar', 'upload', '#7c3aed', 'Exportar para Claude', exp ? `Última exportación: ${fmtDate(exp.fecha)}` : 'Informe de vuestras finanzas para analizarlo con Claude', renderExportarCard())
    ])}
    <div class="aj-ver small muted">MISAN · Finanzas · versión ${APP_VERSION}</div>`;
  el.querySelectorAll('details[data-aj]').forEach(d => d.addEventListener('toggle', () => { (S.ajOpen = S.ajOpen || {})[d.dataset.aj] = d.open; }));
}

/* ---------- Ajustes de MISAN: lo común a todas las aplicaciones ---------- */
function renderAjustesMisan() {
  const el = $('#tab-misan-ajustes'); if (!el) return;
  const c = getConn(); const hard = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
  const st = typeof estadoCopias === 'function' ? estadoCopias() : {}, diasCopia = st.ultima ? diasEntre(st.ultima.slice(0, 10), todayISO()) : null;
  const fid = typeof lockCfg === 'function' ? lockCfg() : null;
  const inst = typeof esInstalada === 'function' && esInstalada(), avOn = typeof avisosActivos === 'function' && avisosActivos();
  const apps = APPS.map(a => `<button class="aj-app" ${a.ajustes ? `data-action="tab" data-tab="${a.ajustes}"` : 'disabled'} style="--c1:${a.c1};--c2:${a.c2}">
      <span class="aj-app-ic">${a.k === 'finanzas' ? '<b>€</b>' : icono(a.i)}</span><span><b>${esc(a.n)}</b><small>${a.ajustes ? 'Sus ajustes' : 'Sin ajustes todavía'}</small></span>${a.ajustes ? '<span class="iv-pd-ch" aria-hidden="true">›</span>' : ''}</button>`).join('');
  el.innerHTML = `
    <div class="aj-cab"><span class="aj-cab-ic"><img src="icons/icono.svg" alt="" draggable="false"></span><div><h2>Ajustes de MISAN</h2><p class="small muted">Comunes a toda la familia y a todas las aplicaciones</p></div></div>
    ${renderSesionCard()}
    ${typeof renderPushCard === 'function' ? renderPushCard() : ''}
    ${typeof renderPerfilCard === 'function' ? renderPerfilCard() : ''}
    ${typeof renderFechasCard === 'function' ? renderFechasCard() : ''}
    ${typeof renderUsoBDCard === 'function' ? renderUsoBDCard() : ''}
    <div class="aj-gt">Ajustes de cada aplicación</div><div class="aj-apps">${apps}</div>
    ${ajGrupo('Este dispositivo', [
      ajSec('app', 'download', '#475569', 'App y avisos', `${inst ? 'Instalada' : 'Sin instalar'} · avisos ${avOn ? 'activados' : 'desactivados'}`, renderAppCard()),
      typeof renderFaceIdCard === 'function' && ajSec('faceid', 'key', '#0f766e', `Bloqueo con ${nombreBio()}`, fid ? 'Activado' : 'Desactivado', renderFaceIdCard())
    ])}
    ${ajGrupo('Copias de seguridad', [
      ajSec('copias', 'cloud', '#0284c7', 'Copias de seguridad', `Última: ${st.ultima ? fmtDate(st.ultima.slice(0, 10)) : 'ninguna'} · ${st.auto !== false ? 'automática cada semana' : 'solo a mano'}`, renderCopiasCard(),
        S.copiasError ? '!Error' : diasCopia === null || diasCopia > 14 ? 'Hace falta una' : '')
    ])}
    ${ajGrupo('Familia y acceso', [
      ajSec('accesos', 'users', '#0d9488', 'Usuarios con acceso', 'Quién puede entrar en la app', renderAccesosCard()),
      ajSec('historial', 'clock', '#64748b', 'Historial de cambios', 'Quién cambió qué y cuándo', renderHistorialCard()),
      ajSec('conexion', 'link', '#64748b', 'Conexión con Supabase', S.connected ? 'Conectado' : 'No conectado',
        `<div class="form-grid">
          <div class="full"><label>Project URL</label><input id="cfg-url" value="${esc(c.url)}" placeholder="https://xxxxxxxx.supabase.co" ${hard ? 'disabled' : ''}></div>
          <div class="full"><label>Clave publishable</label><input id="cfg-key" type="password" value="${esc(c.key)}" ${hard ? 'disabled' : ''}>
            <small class="hint">Se guarda solo en este dispositivo. Cambiarla cierra la sesión.</small></div>
          <div class="full actions">${hard ? '' : '<button class="btn ghost" data-action="cfg-clear">Olvidar</button>'}<button class="btn primary" data-action="cfg-save-conn" ${hard ? 'disabled' : ''}>Guardar</button></div>
        </div>`, S.connected ? '' : '!Sin conexión')
    ])}
    <div class="aj-ver small muted">MISAN · versión ${APP_VERSION}</div>`;
  el.querySelectorAll('details[data-aj]').forEach(d => d.addEventListener('toggle', () => { (S.ajOpen = S.ajOpen || {})[d.dataset.aj] = d.open; }));
  cargarListaCopias();
  if (typeof pintarPushCard === 'function') pintarPushCard();
}
function ejemploVentana() {
  const ym = ymOf(todayISO()); const [y, m] = ym.split('-').map(Number);
  for (let d = 1; d <= daysInMonth(y, m); d++) { const iso = `${ym}-${pad(d)}`; if (enVentanaNomina(iso)) return fmtDate(iso); }
  return '—';
}

Views.ajustes = renderAjustes;
Views['misan-ajustes'] = renderAjustesMisan;

Object.assign(Actions, {
  'cfg-save-alertas': async el => {
    const extra_umbral = num($('#cfg-extra').value) || 300, fondo_meses = num($('#cfg-fondo').value) || 6;
    const r = await withSaving(el, () => DB.upsert('ajustes', { clave: 'alertas', valor: { extra_umbral, fondo_meses }, updated_at: new Date().toISOString() }, 'clave'), 'Ajustes de alertas guardados ✓');
    if (r !== FAIL) { S.ajustes.extra_umbral = extra_umbral; S.ajustes.fondo_meses = fondo_meses; render(); }
  },
  'cfg-save-conn': async () => {
    const url = $('#cfg-url').value.trim().replace(/\/+$/, ''), key = $('#cfg-key').value.trim();
    if (!/^https:\/\/.+/.test(url) || !key) { toast('Introduce una URL https válida y la clave', 'warn'); return; }
    if (!(await confirmDlg('Cambiar la conexión cerrará la sesión y recargará la app. ¿Continuar?', 'Continuar', false))) return;
    try { await DB.client.auth.signOut(); } catch (e) { /* noop */ }
    localStorage.setItem('pf_sb_url', url); localStorage.setItem('pf_sb_key', key);
    location.reload();
  },
  'cfg-clear': async () => { if (!(await confirmDlg('¿Borrar la URL y la clave guardadas en este dispositivo?', 'Olvidar'))) return; try { await DB.client.auth.signOut(); } catch (e) { /* noop */ } localStorage.removeItem('pf_sb_url'); localStorage.removeItem('pf_sb_key'); location.reload(); },
  'cfg-save-regla': async el => {
    const dias = parseInt($('#cfg-dias').value, 10) || 5, umbral = num($('#cfg-umbral').value);
    const r = await withSaving(el, () => DB.upsert('ajustes', { clave: 'regla_nomina', valor: { dias, umbral, mes_nomina: $('#cfg-mesnom').checked }, updated_at: new Date().toISOString() }, 'clave'), 'Regla guardada ✓');
    if (r !== FAIL) { S.ajustes.nomina_dias = dias; S.ajustes.nomina_umbral = umbral; S.ajustes.mes_nomina = $('#cfg-mesnom').checked; _ciclos = null; const mA = mesActual(); S.period.ref = mA; S.period.to = mA; render(); }
  }
});
