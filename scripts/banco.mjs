// Conexión con el banco (open banking PSD2, solo lectura) vía Enable Banking → Supabase.
//  Modos (variable MODO):
//   auth    → pide a Enable Banking la URL de autorización del banco y la deja en ajustes 'banco_auth'
//   sesion  → canjea el código que dejó la app ('banco_code') por una sesión, guarda las cuentas y sincroniza
//   sync    → (diario) descarga movimientos y saldos de las cuentas de la sesión a 'banco_mov' / 'banco_cuentas'
//  Sin dependencias: Node 20 (fetch y crypto nativos). Nunca puede mover dinero: solo se piden permisos de lectura.
import crypto from 'node:crypto';

/** Concepto tal como lo enseña el banco: sin las marcas SEPA del texto de remesa (/TXT/, /REF/…). */
const limpiarConcepto = s => String(s || '').replace(/(^|\s)\/[A-Z]{2,5}\/\s*/g, ' ').replace(/\s+/g, ' ').trim();
const URL_SB = (process.env.SUPABASE_URL || '').replace(/\/$/, ''), KEY_SB = process.env.SUPABASE_SERVICE_ROLE_KEY;
const APP_ID = process.env.EB_APP_ID, PEM = (process.env.EB_PRIVATE_KEY || '').replace(/\\n/g, '\n');
const MODO = process.env.MODO || 'sync', EB = 'https://api.enablebanking.com';
if (!URL_SB || !KEY_SB) throw new Error('Faltan los secretos SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');
if (!APP_ID || !PEM.includes('PRIVATE KEY')) throw new Error('Faltan los secretos EB_APP_ID / EB_PRIVATE_KEY (Enable Banking)');

/* ---------- Supabase (REST con la clave de servicio) ---------- */
const H = { apikey: KEY_SB, Authorization: `Bearer ${KEY_SB}`, 'Content-Type': 'application/json' };
async function sb(path, opts = {}) {
  const r = await fetch(`${URL_SB}/rest/v1/${path}`, { ...opts, headers: { ...H, ...(opts.headers || {}) } });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const ajuste = async k => { const r = await sb(`ajustes?clave=eq.${encodeURIComponent(k)}&select=valor`); return r && r[0] ? r[0].valor : null; };
const guardarAjuste = (k, valor) => sb('ajustes?on_conflict=clave', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ clave: k, valor, updated_at: new Date().toISOString() }) });
const upsert = (tabla, filas, conflicto, ignorar = false) => filas.length ? sb(`${tabla}?on_conflict=${conflicto}`, { method: 'POST', headers: { Prefer: `resolution=${ignorar ? 'ignore' : 'merge'}-duplicates` }, body: JSON.stringify(filas) }) : null;

/* ---------- Enable Banking (JWT RS256 firmado con la clave privada de la aplicación) ---------- */
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function jwt() {
  const iat = Math.floor(Date.now() / 1000);
  const cab = b64u(JSON.stringify({ typ: 'JWT', alg: 'RS256', kid: APP_ID })), cuerpo = b64u(JSON.stringify({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat, exp: iat + 3600 }));
  const firma = crypto.createSign('RSA-SHA256').update(`${cab}.${cuerpo}`).sign(PEM);
  return `${cab}.${cuerpo}.${b64u(firma)}`;
}
async function eb(path, opts = {}) {
  const r = await fetch(EB + path, { ...opts, headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`Enable Banking ${r.status} en ${path}: ${t.slice(0, 400)}`);
  return t ? JSON.parse(t) : null;
}

/* ---------- Modos ---------- */
async function modoAuth() {
  const pet = await ajuste('banco_auth') || {};
  const lista = (await eb('/aspsps?country=ES&psu_type=personal')).aspsps || [];
  const buscado = String(pet.banco || 'Unicaja').toLowerCase();
  const aspsp = lista.find(a => a.name.toLowerCase() === buscado) || lista.find(a => a.name.toLowerCase().includes(buscado));
  if (!aspsp) throw new Error(`No encuentro el banco «${pet.banco}». Disponibles: ${lista.map(a => a.name).join(', ').slice(0, 800)}`);
  const maxSeg = Number(aspsp.maximum_consent_validity) || 180 * 86400;
  const validUntil = new Date(Date.now() + Math.min(maxSeg, 180 * 86400) * 1000 - 3600e3).toISOString();
  const r = await eb('/auth', { method: 'POST', body: JSON.stringify({ access: { valid_until: validUntil, balances: true, transactions: true }, aspsp: { name: aspsp.name, country: 'ES' },
    state: pet.state || crypto.randomUUID(), redirect_url: pet.redirect_url, psu_type: 'personal' }) });
  await guardarAjuste('banco_auth', { ...pet, url: r.url, banco: aspsp.name, valid_until: validUntil, listo: new Date().toISOString(), error: null });
  console.log('URL de autorización preparada para', aspsp.name);
}

async function modoSesion() {
  const c = await ajuste('banco_code'); if (!c || !c.code) throw new Error('No hay código de autorización (vuelve a conectar desde la app)');
  const s = await eb('/sessions', { method: 'POST', body: JSON.stringify({ code: c.code }) });
  const sesiones = ((await ajuste('banco_sesiones')) || []).filter(x => x.banco !== (s.aspsp && s.aspsp.name));
  sesiones.push({ id: s.session_id, banco: s.aspsp ? s.aspsp.name : '', valid_until: s.access ? s.access.valid_until : null, creada: new Date().toISOString() });
  await guardarAjuste('banco_sesiones', sesiones);
  await guardarAjuste('banco_code', { code: null, usado: new Date().toISOString() });
  const cuentas = (s.accounts || []).map(a => ({ uid: a.uid, banco: s.aspsp ? s.aspsp.name : '', iban: a.account_id ? a.account_id.iban : null, nombre: a.name || a.product || (a.account_id && a.account_id.iban) || a.uid }));
  await upsert('banco_cuentas', cuentas, 'uid');
  console.log(`Sesión creada con ${cuentas.length} cuenta(s)`);
  await modoSync();
}

const iso = d => d.toISOString().slice(0, 10);
async function modoSync() {
  const sesiones = (await ajuste('banco_sesiones')) || [];
  if (!sesiones.length) { console.log('Aún no hay ningún banco conectado.'); return; }
  const cuentasBD = await sb('banco_cuentas?select=uid,desde,ultima_sync');
  const estado = [];
  for (const ses of sesiones) {
    let info;
    try { info = await eb(`/sessions/${ses.id}`); }
    catch (e) { estado.push({ banco: ses.banco, error: 'La autorización del banco ha caducado o se revocó: vuelve a conectar.' }); continue; }
    for (const uid of (info.accounts || []).map(a => typeof a === 'string' ? a : a.uid)) {
      const cb = cuentasBD.find(x => x.uid === uid) || {};
      const desde = cb.ultima_sync ? iso(new Date(new Date(cb.ultima_sync).getTime() - 10 * 86400e3)) : (cb.desde || iso(new Date(Date.now() - 90 * 86400e3)));
      const movs = []; let ck = null, n = 0;
      do {
        const q = new URLSearchParams({ date_from: desde, transaction_status: 'BOOK' }); if (ck) q.set('continuation_key', ck);
        const r = await eb(`/accounts/${uid}/transactions?${q}`);
        movs.push(...(r.transactions || [])); ck = r.continuation_key; n++;
      } while (ck && n < 50);
      const occ = {};
      const filas = movs.filter(t => !t.status || t.status === 'BOOK').map(t => {
        const imp = Number(t.transaction_amount.amount) * (t.credit_debit_indicator === 'DBIT' ? -1 : 1);
        const fecha = t.booking_date || t.value_date || t.transaction_date;
        const concepto = limpiarConcepto([...(t.remittance_information || [])].join(' ')) || t.note || (t.bank_transaction_code && t.bank_transaction_code.description) || '';
        const contraparte = imp < 0 ? (t.creditor && t.creditor.name) : (t.debtor && t.debtor.name);
        let ref = t.entry_reference || t.transaction_id;
        if (!ref) { const k = `${fecha}|${imp.toFixed(2)}|${concepto}`; occ[k] = (occ[k] || 0) + 1; ref = crypto.createHash('sha1').update(`${k}#${occ[k]}`).digest('hex').slice(0, 20); }
        return { id: `${uid}:${ref}`, cuenta_uid: uid, fecha, fecha_valor: t.value_date || null, importe: Math.round(imp * 100) / 100, concepto: concepto.slice(0, 500), contraparte: contraparte || null,
          saldo: t.balance_after_transaction ? Number(t.balance_after_transaction.amount) : null, raw: t };
      }).filter(f => f.fecha && f.importe);
      for (let i = 0; i < filas.length; i += 500) await upsert('banco_mov', filas.slice(i, i + 500), 'id', true); // los ya guardados no se tocan
      let saldo = null;
      try { const b = await eb(`/accounts/${uid}/balances`); const bal = (b.balances || []).find(x => /CLBD|ITBD|XPCD|ITAV/.test(x.balance_type)) || (b.balances || [])[0]; if (bal) saldo = Number(bal.balance_amount.amount); } catch (e) { /* saldo opcional */ }
      await sb(`banco_cuentas?uid=eq.${encodeURIComponent(uid)}`, { method: 'PATCH', body: JSON.stringify({ ultima_sync: new Date().toISOString(), ...(saldo !== null ? { saldo, saldo_fecha: new Date().toISOString() } : {}) }) });
      estado.push({ banco: ses.banco, cuenta: uid, movimientos: filas.length });
      console.log(`${ses.banco} · ${uid}: ${filas.length} movimientos desde ${desde}`);
    }
  }
  await guardarAjuste('banco_estado', { fecha: new Date().toISOString(), detalle: estado });
}

try {
  if (MODO === 'auth') await modoAuth();
  else if (MODO === 'sesion') await modoSesion();
  else await modoSync();
} catch (e) {
  console.error(e.message || e);
  try { const k = MODO === 'auth' ? 'banco_auth' : 'banco_estado'; const prev = (await ajuste(k)) || {}; await guardarAjuste(k, { ...prev, error: String(e.message || e).slice(0, 600), fecha: new Date().toISOString() }); } catch (e2) { /* */ }
  process.exit(1);
}
