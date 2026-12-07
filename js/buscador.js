'use strict';
/* =====================================================================
   MISAN · BUSCADOR GLOBAL
   ---------------------------------------------------------------------
   Una sola caja para buscar en todas las aplicaciones a la vez:
   pantallas y acciones, movimientos (por concepto, nota o importe),
   cuentas, seguros, vehículos, préstamos, notas, frigorífico/congelador/
   despensa, compra, menú, recetas y agenda. Resultados al instante,
   agrupados por aplicación, con filtro por app, teclado (↑ ↓ Enter) y
   búsquedas recientes. Se abre desde el hub, la lupa o Ctrl/⌘ K.
   Para que una app nueva salga en el buscador: añadir su fuente a FUENTES_BUSCA.
   ===================================================================== */
const nB = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const appC = k => APPS.find(a => a.k === k) || { n: 'MISAN', c1: '#94a3b8', c2: '#475569', i: 'grid' };

/* Cada fuente: (palabras, texto) → [{ app, t, sub, ic, peso, ir: () => … }] */
const FUENTES_BUSCA = [
  // Pantallas y acciones de todas las apps
  (w) => {
    const L = typeof destinosIrA === 'function' ? destinosIrA().map(d => ({ ...d, app: 'finanzas' })) : [];
    for (const a of APPS) for (const k of a.tabs) { if (a.k === 'finanzas') continue; const n = (TABS.find(t => t[0] === k) || [k, k])[1]; L.push({ t: `${a.n} › ${n}`, k: `${a.n} ${n} ${a.d}`, ir: { tab: k }, app: a.k }); }
    L.push({ t: 'Ajustes de MISAN', k: 'ajustes perfil tema notificaciones avisos copias usuarios conexion', ir: { tab: 'misan-ajustes' }, app: null });
    L.push({ t: 'Añadir a la lista de la compra', k: 'compra lista añadir comprar mercadona', ir: { tab: 'compra' }, app: 'alimentacion' });
    L.push({ t: 'Menú de hoy', k: 'menu hoy comida cena kcal semana', ir: { tab: 'menu' }, app: 'alimentacion' });
    return L.filter(d => w.every(x => nB(d.t + ' ' + d.k).includes(x))).slice(0, 8).map(d => ({ app: d.app, t: d.t, sub: 'Ir a la pantalla', ic: 'arrowr', peso: 3, ir: () => irA(d), pantalla: true }));
  },
  // Movimientos (concepto, nota, comercio o importe)
  (w, q) => {
    const imp = q.replace(',', '.').match(/^-?\d+(\.\d{1,2})?$/) ? Math.abs(parseFloat(q.replace(',', '.'))) : null;
    const L = (S.movimientos || []).filter(m => imp !== null ? Math.abs(Math.abs(num(m.importe)) - imp) < 0.005 : w.every(x => nB(`${m.concepto} ${m.notas || ''} ${(typeof catName === 'function' && m.categoria_id) ? catName(m.categoria_id) : ''}`).includes(x)));
    return L.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 12).map(m => ({ app: 'finanzas', ic: m.tipo === 'ingreso' ? 'entrada' : m.tipo === 'transferencia' ? 'cambio' : 'salida', peso: 1,
      t: m.concepto || '(sin concepto)', sub: `${fmtDate(m.fecha)} · ${typeof catName === 'function' && m.categoria_id ? catName(m.categoria_id) : m.tipo}`, der: fmtEUR(num(m.importe)), derC: num(m.importe) < 0 ? 'neg' : 'pos',
      ir: () => { Actions.tab({ dataset: { tab: 'cuentas' } }); setTimeout(() => Actions['mov-edit'] && Actions['mov-edit']({ dataset: { id: m.id } }), 80); } }));
  },
  // Otras cosas de Finanzas
  (w) => {
    const out = [], mira = (lista, campos, f) => { for (const x of lista || []) if (w.every(p => nB(campos(x)).includes(p))) out.push(f(x)); };
    mira(S.cuentas, c => `cuenta ${c.nombre} ${c.entidad || ''}`, c => ({ app: 'finanzas', ic: 'wallet', t: c.nombre, sub: 'Cuenta', der: typeof saldoCuenta === 'function' ? fmtEUR(saldoCuenta(c), 0) : '', peso: 2, ir: () => Actions.tab({ dataset: { tab: 'cuentas' } }) }));
    mira(S.seguros, s => `seguro ${s.nombre} ${s.compania || ''} ${s.tipo || ''}`, s => ({ app: 'finanzas', ic: 'shield', t: s.nombre, sub: `Seguro${s.compania ? ' · ' + s.compania : ''}`, peso: 2, ir: () => Actions.tab({ dataset: { tab: 'seguros' } }) }));
    mira(S.vehiculos, v => `vehiculo ${v.nombre} ${v.marca_modelo || ''} ${v.matricula || ''}`, v => ({ app: 'finanzas', ic: 'car', t: v.nombre, sub: v.marca_modelo || 'Vehículo', peso: 2, ir: () => Actions.tab({ dataset: { tab: 'vehiculos' } }) }));
    mira(S.deudas, d => `prestamo hipoteca deuda ${d.nombre} ${d.entidad || ''}`, d => ({ app: 'finanzas', ic: 'bank', t: d.nombre, sub: 'Préstamo', peso: 2, ir: () => Actions.tab({ dataset: { tab: 'deudas' } }) }));
    mira(S.pertenencias, p => `${p.nombre} ${p.marca_modelo || ''}`, p => ({ app: 'finanzas', ic: 'tag', t: p.nombre, sub: 'Pertenencia', peso: 1, ir: () => Actions.tab({ dataset: { tab: 'pertenencias' } }) }));
    mira(S.notas, n => n.texto || '', n => ({ app: 'finanzas', ic: 'edit', t: String(n.texto || '').split('\n')[0].slice(0, 60), sub: 'Nota', peso: 1, ir: () => Actions.tab({ dataset: { tab: 'notas' } }) }));
    return out.slice(0, 10);
  },
  // Alimentación
  (w) => {
    const out = [];
    if (typeof dspActivos === 'function') for (const x of dspActivos()) if (w.every(p => nB(`${x.nombre} ${x.original || ''} ${DSP_UBI[x.ubicacion] ? DSP_UBI[x.ubicacion][1] : ''}`).includes(p))) {
      const e = estadoCaducidad(x); out.push({ app: 'alimentacion', emo: estimarProducto(x.nombre).emoji, t: x.nombre, sub: `${DSP_UBI[x.ubicacion] ? DSP_UBI[x.ubicacion][1] : ''} · ${e.txt}${num(x.cantidad) !== 1 ? ` · quedan ${fmtNum(num(x.cantidad), 0)}` : ''}`, peso: 3, ir: () => Actions.tab({ dataset: { tab: tabDeUbi(x.ubicacion) } }) });
    }
    for (const x of (S.compra || []).filter(c => !c.hecho)) if (w.every(p => nB(x.nombre).includes(p))) out.push({ app: 'alimentacion', emo: '🛒', t: x.nombre, sub: 'En la lista de la compra', peso: 2, ir: () => Actions.tab({ dataset: { tab: 'compra' } }) });
    for (const x of (S.menu || []).filter(m => m.fecha >= todayISO())) if (w.every(p => nB(x.plato).includes(p))) out.push({ app: 'alimentacion', emo: '📅', t: x.plato, sub: `Menú · ${fmtDate(x.fecha)} · ${x.momento}`, peso: 2, ir: () => { S.mnLunes = lunesMenu(x.fecha); Actions.tab({ dataset: { tab: 'menu' } }); } });
    if (typeof RECETAS !== 'undefined') for (const r of RECETAS) if (w.every(p => nB(`${r[1]} receta ${(r[3] || []).map(i => { const k = typeof i === 'string' ? i : i.k; return ING[k] ? ING[k][0] : ''; }).join(' ')}`).includes(p)))
      out.push({ app: 'alimentacion', emo: r[0], t: r[1], sub: `Receta · ${r[2]} min`, peso: 1, ir: () => { S.recAbierta = r[1]; Actions.tab({ dataset: { tab: 'recetas' } }); } });
    return out.slice(0, 14);
  },
  // Autocaravana
  (w) => { const out = [];
    for (const r of S.ac_rutas || []) { if (w.every(p => nB(`${r.nombre} ruta viaje ${r.notas || ''}`).includes(p))) out.push({ app: 'autocaravana', ic: 'van', t: r.nombre, sub: `Ruta${r.inicio ? ' · ' + fmtDate(r.inicio) : ''}`, peso: 2, ir: () => { S.acRuta = r.id; Actions.tab({ dataset: { tab: 'ac-rutas' } }); } });
      for (const p of r.paradas || []) if (w.every(q => nB(`${p.nombre} ${p.notas || ''}`).includes(q))) out.push({ app: 'autocaravana', emo: (AC_TIPOS[p.tipo] || AC_TIPOS.visita)[0], t: p.nombre.split(',')[0], sub: `Parada de ${r.nombre}`, peso: 1, ir: () => { S.acRuta = r.id; Actions.tab({ dataset: { tab: 'ac-rutas' } }); } }); }
    for (const x of S.ac_inventario || []) if (w.every(p => nB(`${x.nombre} ${x.zona || ''} ${(x.etiquetas || []).join(' ')}`).includes(p))) out.push({ app: 'autocaravana', emo: '🎒', t: x.nombre, sub: `Inventario${x.zona ? ' · ' + x.zona : ''}${(x.etiquetas || []).length ? ' · ' + x.etiquetas.join(', ') : ''}`, peso: 2, ir: () => Actions.tab({ dataset: { tab: 'ac-inv' } }) });
    return out.slice(0, 10); },
  // Agenda de la familia
  (w) => { const A = typeof eventosFamilia === 'function' ? eventosFamilia() : null; if (!A) return [];
    return A.ev.filter(e => w.every(p => nB(`${e.t} ${e.lugar || ''} agenda calendario`).includes(p))).slice(0, 8).map(e => ({ app: null, agenda: true, ic: 'calendar', t: e.t, sub: `${fmtDate(e.ini.slice(0, 10))}${e.todo ? '' : ' · ' + e.ini.slice(11, 16)}${e.lugar ? ' · ' + e.lugar : ''}`, peso: 2, ir: () => { S.agTodo = true; Actions.hub(); } })); }
];

function buscarTodo(q) {
  const w = nB(q).trim().split(/\s+/).filter(Boolean); if (!w.length) return [];
  const out = [];
  for (const f of FUENTES_BUSCA) { try { out.push(...f(w, q.trim())); } catch (e) { console.warn(e); } }
  return out;
}
const RECIENTES_K = 'pf_busca_recientes';
const recientes = () => { try { return JSON.parse(localStorage.getItem(RECIENTES_K) || '[]'); } catch (e) { return []; } };
const guardarReciente = q => { try { const r = [q, ...recientes().filter(x => x !== q)].slice(0, 6); localStorage.setItem(RECIENTES_K, JSON.stringify(r)); } catch (e) { /* sin almacenamiento */ } };

Actions['ir-a'] = () => {
  if (document.querySelector('.bg-modal')) return;
  const m = modal(`<div class="bg-top"><span class="bg-lupa">${icono('search')}</span><input type="search" id="bg-q" placeholder="Buscar en MISAN…" autocomplete="off" enterkeyhint="search"></div>
    <div class="bg-f" id="bg-f"></div><div id="bg-res" class="bg-res"></div>`);
  m.el.classList.add('bg-modal');
  const q = m.el.querySelector('#bg-q'), res = m.el.querySelector('#bg-res'), fil = m.el.querySelector('#bg-f');
  let filtro = '', vis = [], sel = 0, t0 = null;
  const ir = r => { guardarReciente(q.value.trim()); m.close(); r.ir(); };
  const icoR = r => r.emo ? `<span class="bg-ic e">${r.emo}</span>` : `<span class="bg-ic" style="--c1:${appC(r.app).c1};--c2:${appC(r.app).c2}">${icono(r.ic || 'grid')}</span>`;
  const resaltar = (txt, w) => { let h = esc(txt); for (const p of w) { const i = nB(txt).indexOf(p); if (i >= 0) { const o = txt.substr(i, p.length); h = h.replace(esc(o), `<mark>${esc(o)}</mark>`); } } return h; };
  const pintar = () => {
    const txt = q.value.trim(), w = nB(txt).split(/\s+/).filter(Boolean);
    if (!txt) {
      fil.innerHTML = ''; const rc = recientes();
      res.innerHTML = (rc.length ? `<div class="bg-gt">Recientes</div><div class="bg-rec">${rc.map(r => `<button data-r="${esc(r)}">${icono('clock')} ${esc(r)}</button>`).join('')}</div>` : '')
        + `<div class="bg-gt">Ir a</div><div class="bg-apps">${APPS.map(a => `<button data-app="${a.k}" style="--c1:${a.c1};--c2:${a.c2}"><span class="bg-ic">${a.k === 'finanzas' ? '<b>€</b>' : icono(a.i)}</span>${esc(a.n)}</button>`).join('')}</div>
          <div class="small muted bg-tip">Prueba: «yogur», «seguro coche», «45,20», «pediatra», «lentejas»…</div>`;
      vis = []; return;
    }
    const todos = buscarTodo(txt), grupos = {};
    for (const r of todos) { const g = r.pantalla ? 'Pantallas' : r.agenda ? 'Agenda' : appC(r.app).n; (grupos[g] = grupos[g] || []).push(r); }
    const nombres = Object.keys(grupos);
    if (filtro && !grupos[filtro]) filtro = '';
    fil.innerHTML = nombres.length > 1 ? `<button class="${filtro ? '' : 'on'}" data-f="">Todo <span>${todos.length}</span></button>${nombres.map(n => `<button class="${filtro === n ? 'on' : ''}" data-f="${esc(n)}">${esc(n)} <span>${grupos[n].length}</span></button>`).join('')}` : '';
    const orden = ['Pantallas', ...nombres.filter(n => n !== 'Pantallas')];
    vis = []; let html = '';
    for (const g of orden.filter(n => grupos[n] && (!filtro || filtro === n))) {
      html += `<div class="bg-gt">${esc(g)}</div>`;
      for (const r of grupos[g].slice(0, filtro ? 40 : 6)) { const i = vis.length; vis.push(r);
        html += `<button class="bg-it ${i === sel ? 'on' : ''}" data-i="${i}">${icoR(r)}<span class="bg-tx"><b>${resaltar(r.t, w)}</b><small>${esc(r.sub || '')}</small></span>${r.der ? `<span class="bg-der ${r.derC || ''}">${esc(r.der)}</span>` : ''}</button>`; }
      if (!filtro && grupos[g].length > 6) html += `<button class="bg-mas" data-f="${esc(g)}">Ver los ${grupos[g].length} de ${esc(g)}</button>`;
    }
    sel = Math.min(sel, Math.max(0, vis.length - 1));
    res.innerHTML = html || `<div class="bg-nada">Nada con «${esc(txt)}».</div>`;
  };
  q.addEventListener('input', () => { sel = 0; clearTimeout(t0); t0 = setTimeout(pintar, 60); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(vis.length - 1, sel + 1); pintar(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); pintar(); e.preventDefault(); }
    else if (e.key === 'Enter' && vis[sel]) { e.preventDefault(); ir(vis[sel]); }
  });
  fil.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; filtro = b.dataset.f; sel = 0; pintar(); });
  res.addEventListener('click', e => {
    const b = e.target.closest('.bg-it'); if (b) { ir(vis[+b.dataset.i]); return; }
    const mf = e.target.closest('.bg-mas'); if (mf) { filtro = mf.dataset.f; pintar(); return; }
    const r = e.target.closest('[data-r]'); if (r) { q.value = r.dataset.r; pintar(); q.focus(); return; }
    const a = e.target.closest('[data-app]'); if (a) { m.close(); const ap = APPS.find(x => x.k === a.dataset.app); Actions['app-open']({ dataset: { app: ap.k }, closest: () => null }); }
  });
  pintar(); setTimeout(() => q.focus(), 40);
};
