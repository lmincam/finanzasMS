/* =====================================================================
   Bloqueo con Face ID / Touch ID / huella (por dispositivo)
   - Usa el autenticador del propio móvil u ordenador (WebAuthn, el mismo
     sistema que las «llaves de acceso»): la cara o la huella nunca salen
     del dispositivo; la app solo recibe «verificado» o «no».
   - Tapa la app al abrirla y al volver tras X minutos en segundo plano.
   - Es un candado local encima del inicio de sesión: la sesión de Supabase
     y las reglas de acceso de la base de datos siguen siendo la seguridad real.
   ===================================================================== */

const LOCK_KEY = 'pf_faceid';
const lockCfg = () => { try { return JSON.parse(localStorage.getItem(LOCK_KEY) || 'null'); } catch (e) { return null; } };
const lockGuardar = v => { try { v ? localStorage.setItem(LOCK_KEY, JSON.stringify(v)) : localStorage.removeItem(LOCK_KEY); } catch (e) { /* noop */ } };
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const desb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const azar = n => crypto.getRandomValues(new Uint8Array(n));
const nombreBio = () => /iPhone|iPad/.test(navigator.userAgent) ? 'Face ID' : /Mac/.test(navigator.userAgent) ? 'Touch ID' : 'huella o cara';

async function bioDisponible() {
  try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; }
}
async function activarFaceId(minutos = 1) {
  if (!(await bioDisponible())) throw new Error(`Este dispositivo no tiene ${nombreBio()} disponible para apps web.`);
  const email = (S.user && S.user.email) || 'familia';
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { name: 'FIMISAN' }, challenge: azar(32),
    user: { id: azar(16), name: email, displayName: email },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
    timeout: 60000, attestation: 'none' } });
  lockGuardar({ id: b64u(cred.rawId), min: minutos, desde: new Date().toISOString() });
}
async function verificarFaceId() {
  const c = lockCfg(); if (!c) return true;
  const r = await navigator.credentials.get({ publicKey: { challenge: azar(32), allowCredentials: [{ type: 'public-key', id: desb64u(c.id) }], userVerification: 'required', timeout: 60000 } });
  return !!r;
}

/* ---------- Pantalla de bloqueo ---------- */
let _bloqueada = false, _ocultaDesde = null;
function mostrarBloqueo() {
  if (!lockCfg() || _bloqueada) return;
  _bloqueada = true; document.body.classList.add('fid-on');
  let el = document.getElementById('fid-lock');
  if (!el) { el = document.createElement('div'); el.id = 'fid-lock'; document.body.appendChild(el); }
  el.innerHTML = `<div class="fid-box"><div class="logo fid-logo">€</div><h2>FIMISAN</h2><p>Bloqueado para proteger vuestras finanzas</p>
    <button class="btn primary fid-btn" id="fid-go">🔓 Desbloquear con ${nombreBio()}</button>
    <div class="fid-err" id="fid-err"></div>
    <button class="fid-alt" id="fid-pass">Entrar con la contraseña</button></div>`;
  el.querySelector('#fid-go').onclick = desbloquear;
  el.querySelector('#fid-pass').onclick = async () => {
    if (!(await confirmDlg('Se cerrará la sesión y tendrás que entrar con tu email y contraseña. El bloqueo seguirá activado.', 'Usar contraseña', false))) return;
    try { await DB.client.auth.signOut(); } catch (e) { /* noop */ } location.reload();
  };
  setTimeout(desbloquear, 250); // en muchos dispositivos se lanza solo; si no, queda el botón
}
let _verificando = false;
async function desbloquear() {
  if (_verificando) return; _verificando = true;
  const err = document.getElementById('fid-err'); if (err) err.textContent = '';
  try {
    if (await verificarFaceId()) { _bloqueada = false; document.body.classList.remove('fid-on'); const el = document.getElementById('fid-lock'); if (el) el.remove(); }
  } catch (e) {
    if (err && e && e.name !== 'NotAllowedError') err.textContent = 'No se pudo verificar. Vuelve a intentarlo.';
    else if (err) err.textContent = 'Pulsa el botón para desbloquear.';
  } finally { _verificando = false; }
}
// Al abrir la app y al volver de segundo plano tras el tiempo elegido
if (lockCfg()) mostrarBloqueo();
document.addEventListener('visibilitychange', () => {
  const c = lockCfg(); if (!c) return;
  if (document.hidden) { _ocultaDesde = Date.now(); if (!num(c.min)) mostrarBloqueo(); }
  else if (_ocultaDesde && Date.now() - _ocultaDesde >= num(c.min) * 60000) mostrarBloqueo();
});

/* ---------- Ajustes ---------- */
function renderFaceIdCard() {
  const c = lockCfg();
  const opts = [[0, 'Al salir de la app'], [1, 'Tras 1 minuto fuera'], [5, 'Tras 5 minutos fuera'], [15, 'Tras 15 minutos fuera']];
  return `<div class="card fid-card"><div class="card-head"><h3>🔐 Bloqueo con ${nombreBio()}</h3>${c ? '<span class="badge green">Activado</span>' : ''}</div>
    <div class="small muted" style="margin-bottom:10px">Al abrir la app (y al volver a ella) pide tu ${nombreBio()}. Se guarda solo en este dispositivo: actívalo también en el de tu pareja si quiere.</div>
    <div class="form-grid"><div><label>Pedirlo</label><select id="fid-min">${opts.map(([v, l]) => `<option value="${v}" ${(c ? num(c.min) : 1) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="actions" style="align-self:end">${c ? '<button class="btn ghost" data-action="fid-off">Desactivar</button><button class="btn" data-action="fid-test">Probar</button>' : `<button class="btn primary" data-action="fid-on">Activar ${nombreBio()}</button>`}</div></div></div>`;
}
Changes['fid-min'] = el => { const c = lockCfg(); if (c) { c.min = +el.value; lockGuardar(c); toast('Guardado ✓', 'ok'); } };
Object.assign(Actions, {
  'fid-on': async () => {
    try { await activarFaceId(+(($('#fid-min') || {}).value || 1)); toast(`${nombreBio()} activado ✓`, 'ok'); render(); }
    catch (e) { toast(e && e.name === 'NotAllowedError' ? 'Cancelado.' : (e.message || String(e)), e && e.name === 'NotAllowedError' ? 'warn' : 'err', 6000); }
  },
  'fid-off': async () => {
    try { if (!(await verificarFaceId())) return; } catch (e) { toast('Hace falta verificar para desactivarlo.', 'warn'); return; }
    lockGuardar(null); toast('Bloqueo desactivado', 'ok'); render();
  },
  'fid-test': async () => { try { toast(await verificarFaceId() ? 'Verificado ✓' : 'No verificado', 'ok'); } catch (e) { toast('Cancelado', 'warn'); } },
});
