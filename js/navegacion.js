/* =====================================================================
   Navegación intuitiva
   - Pestañas propias para lo que antes estaba escondido: Calendario, Cierre de mes,
     Te deben (Bizum pendientes). Las calculadoras están en calculadoras.js.
   - «+»: menú de acciones rápidas (gasto, ingreso, transferencia, importar, vencimiento…).
   - «Ir a…» (lupa o Ctrl/⌘ K): buscador de cualquier pantalla o acción de la app.
   ===================================================================== */

Object.assign(ICONOS, { search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>' });

/* ---------- Pestañas nuevas ---------- */
Views.calendario = () => renderCalendario($('#tab-calendario'), periodMonths());
Views.cierre = () => {
  const el = $('#tab-cierre'), ym = S.dashCierre || addMonths(mesActual(), -1);
  renderCierre(el, ym);
  // Navegación entre meses en lugar de «volver»
  const cab = el.querySelector('.card.period');
  if (cab) { const b = cab.querySelector('[data-action="cierre-close"]'); if (b) b.outerHTML = `<button class="btn sm ghost" data-action="cierre-mes" data-d="-1" aria-label="Mes anterior">‹</button><button class="btn sm ghost" data-action="cierre-mes" data-d="1" aria-label="Mes siguiente" ${ym >= mesActual() ? 'disabled' : ''}>›</button>`; }
};
Views.pendientes = () => {
  const html = typeof renderPendientesCard === 'function' ? renderPendientesCard() : '';
  $('#tab-pendientes').innerHTML = `<div class="section-head"><div><h2>Te deben</h2><div class="small muted">Gastos compartidos pendientes de cobro (Bizum, cenas, regalos a medias…)</div></div></div>
    ${html || `<div class="card"><div class="empty">✓ Nadie os debe nada ahora mismo.<br><br>Para apuntar un gasto a medias: en Movimientos, toca el gasto → <b>Compartir</b>. Cuando llegue el Bizum, el importador os propondrá asignarlo.</div></div>`}`;
};
/* ---------- Menú «+» ---------- */
Object.assign(ICONOS, {
  salida: '<path d="M7 17 17 7M9 7h8v8"/>',
  entrada: '<path d="M17 7 7 17M15 17H7V9"/>',
  cambio: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>',
  chev: '<path d="m9 6 6 6-6 6"/>'
});
// [título, descripción, acción, icono, tono]. Los tres primeros son los grandes de arriba.
const MENU_MAS = [
  ['Gasto', 'Pago o compra', { action: 'quick-open', tipo: 'gasto' }, 'salida', 'g'],
  ['Ingreso', 'Nómina, Bizum', { action: 'quick-open', tipo: 'ingreso' }, 'entrada', 'i'],
  ['Transferencia', 'Entre cuentas', { action: 'quick-open', tipo: 'transferencia' }, 'cambio', 't'],
  ['Escanear ticket del súper', 'Al frigorífico, con caducidad', { action: 'dsp-scan' }, 'receipt', 'green'],
  ['Importar extracto', 'Excel o CSV del banco', { action: 'imp-open' }, 'download', 'slate'],
  ['Vencimiento', 'Permanencia, IBI, DNI…', { action: 'venc-new' }, 'calendar', 'amber'],
  ['Meta de ahorro', 'Viaje, coche, colchón…', { action: 'meta-new' }, 'target', 'green'],
  ['Seguro', 'Coche, hogar, vida…', { action: 'seg-new' }, 'shield', 'teal'],
  ['Dinero prestado', 'A familia o amigos', { action: 'pr-new' }, 'users', 'violet'],
  ['Nota', 'Ideas y acuerdos', { action: 'nota-new' }, 'edit', 'gray'],
];
/** Gastos apuntados a mano que se repiten (últimos 60 días): se pueden volver a apuntar con un toque. */
function gastosFrecuentes(n = 4) {
  const desde = addDias(todayISO(), -60), g = new Map();
  for (const m of S.movimientos || []) {
    if (m.tipo !== 'gasto' || m.origen !== 'manual' || m.fecha < desde || !m.concepto || num(m.importe) >= 0) continue;
    const k = normText(m.concepto); const x = g.get(k) || { concepto: m.concepto, n: 0, imps: [], ult: '' };
    x.n++; x.imps.push(-num(m.importe)); if (m.fecha > x.ult) { x.ult = m.fecha; x.concepto = m.concepto; } g.set(k, x);
  }
  return [...g.values()].filter(x => x.n >= 2).sort((a, b) => b.n - a.n || (a.ult < b.ult ? 1 : -1)).slice(0, n)
    .map(x => ({ concepto: x.concepto, importe: round2(median(x.imps)) }));
}
Actions['plus-menu'] = () => {
  const frec = gastosFrecuentes(), boton = (x, i, cls) => `<button class="mm-it ${cls} mm-${x[4]}" data-i="${i}"><span class="mm-ic">${icono(x[3])}</span><span class="mm-tx"><b>${x[0]}</b><span>${x[1]}</span></span>${cls === 'mm-r' ? `<span class="mm-ch">${icono('chev')}</span>` : ''}</button>`;
  const m = modal(`<div class="mm">
    <h3 class="mm-h">¿Qué queréis apuntar?</h3>
    <div class="mm-main">${MENU_MAS.slice(0, 3).map((x, i) => boton(x, i, 'mm-p')).join('')}</div>
    ${frec.length ? `<div class="mm-st">Repetir un gasto</div><div class="mm-rep">${frec.map((f, k) => `<button class="mm-chip" data-f="${k}"><span>${esc(fraseNombre(f.concepto))}</span><b>${fmtEUR(f.importe)}</b></button>`).join('')}</div>` : ''}
    ${(r => r && r.n ? `<button class="mm-rev" data-rev="1"><span class="mm-ic">${icono('check')}</span><span class="mm-tx"><b>Revisar ${r.n} movimiento${r.n > 1 ? 's' : ''} nuevo${r.n > 1 ? 's' : ''}</b><span>${r.otros ? `Ya ${r.otros === r.n ? (r.n > 1 ? 'aceptados' : 'aceptado') : `${r.otros} aceptado${r.otros > 1 ? 's' : ''}`} por ${esc(r.quien)}` : 'Del banco o del atajo del iPhone'}</span></span><span class="mm-ch">${icono('chev')}</span></button>` : '')(typeof resumenRevision === 'function' ? resumenRevision() : null)}
    <div class="mm-st">Más</div>
    <div class="mm-list">${MENU_MAS.slice(3).map((x, i) => boton(x, i + 3, 'mm-r')).join('')}</div></div>`);
  m.el.classList.add('mm-modal');
  m.el.addEventListener('click', async e => {
    const f = e.target.closest('.mm-chip');
    if (f) { const x = frec[+f.dataset.f]; m.close(); return openQuick('gasto', { concepto: x.concepto, importe: x.importe }); }
    if (e.target.closest('.mm-rev')) { m.close(); return abrirRevision(); }
    const b = e.target.closest('.mm-it'); if (!b) return;
    const a = MENU_MAS[+b.dataset.i][2]; m.close();
    const fn = Actions[a.action]; if (fn) await fn({ dataset: { tipo: a.tipo || '' } });
  });
};

/* ---------- «Ir a…» ---------- */
function destinosIrA() {
  const nombre = k => (TABS.find(t => t[0] === k) || [k, k])[1], out = [];
  for (const s of SECCIONES) for (const k of [...s.tabs, ...(s.k === 'patrimonio' ? s.extra || [] : [])]) out.push({ t: s.k === 'ajustes' ? 'Ajustes' : `${s.l} › ${nombre(k)}`, k: `${nombre(k)} ${s.l} ${s.q || ''}`, ir: { tab: k } });
  const ex = [
    ['Anualidades: cuánto apartar cada mes', 'anualidades pagos anuales apartar', { action: 'anual-ver' }],
    ['Informe PDF del periodo o del año', 'informe pdf descargar resumen anual año', { action: 'informe-pdf' }],
    ['Resumen de la semana', 'resumen semanal semana gastado esta semana', { action: 'semana-ver' }],
    ['Exportar datos para Claude / CSV', 'exportar csv claude datos copia', { tab: 'ajustes' }],
    ['Chequeo de datos', 'chequeo errores duplicados revisar', { action: 'chequeo-datos' }],
    ['Escanear ticket del súper (frigorífico)', 'ticket mercadona escanear nevera frigorifico despensa caducidad comida', { action: 'dsp-scan' }],
    ['Qué caduca pronto', 'caduca caducidad nevera frigorifico despensa tirar comida', { tab: 'despensa' }],
    ['Importar extracto del banco', 'importar extracto excel csv banco', { action: 'imp-open' }],
    ['Reglas de categorías automáticas', 'reglas categorizar automático', { tab: 'categorias' }],
    ['Guía: ¿dónde meto este gasto?', 'guia categoria donde meto dudas', { tab: 'categorias' }],
    ['Fondo de emergencia', 'fondo emergencia colchón meses', { action: 'fe-info' }],
    ['Salud financiera', 'salud puntuacion nota', { tab: 'analisis', sec: 'salud' }],
    ['Comercios donde más gastáis', 'comercios tiendas supermercado', { tab: 'analisis', sec: 'comercios' }],
    ['Estadísticas por día, semana, mes o año', 'estadisticas dia semana mes año semanal diario gasto', { tab: 'analisis', sec: 'estadisticas' }],
    ['Comparar periodos', 'comparar mes año pasado trimestre anterior evolucion categorias', { tab: 'analisis', sec: 'comparar' }],
    ['Mi inflación frente al IPC', 'inflacion ipc precios subida vida cesta', { tab: 'analisis', sec: 'inflacion' }],
    ['Coste por km de los vehículos', 'coste km kilometro coche gasolina combustible vehiculo', { tab: 'vehiculos' }],
    ['Coste de los hijos', 'hijos bebe niños coste universidad', { tab: 'analisis', sec: 'hijos' }],
    ['Reparto ideal frente al real', 'reparto ideal porcentajes', { tab: 'analisis', sec: 'salud' }],
    ['Flujo de caja', 'flujo caja sankey', { tab: 'dashboard' }],
    ['Calendario de gastos', 'calendario dias gasto mes', { action: 'cal-open' }],
    ['Tabla de amortización de préstamos', 'amortizacion hipoteca prestamo cuota banco', { tab: 'deudas' }],
    ['Nuevo gasto', 'gasto apuntar registrar', { action: 'quick-open', tipo: 'gasto' }],
    ['Nuevo vencimiento', 'vencimiento recordatorio aviso', { action: 'venc-new' }],
    ['Calendario del iPhone (.ics)', 'calendario iphone ics avisos', { action: 'venc-ics' }],
  ];
  for (const [t, k, ir] of ex) out.push({ t, k, ir });
  if (typeof CALCS !== 'undefined') for (const c of CALCS) out.push({ t: `Calculadora: ${c.t}`, k: `calculadora simulador ${c.t} ${c.d}`, ir: { tab: 'simuladores', calc: c.k, sec: null } });
  for (const c of S.cuentas.filter(x => x.activa !== false)) out.push({ t: `Cuenta: ${c.nombre}`, k: `cuenta ${c.nombre}`, ir: { tab: 'cuentas' } });
  return out;
}
const nIr = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function irA(d) {
  if (d.ir.tab) { if (d.ir.sec) S.anSec = d.ir.sec; if (d.ir.tab === 'simuladores') S.calc = d.ir.calc || null; Actions.tab({ dataset: { tab: d.ir.tab } }); }
  else if (Actions[d.ir.action]) Actions[d.ir.action]({ dataset: { tipo: d.ir.tipo || '' } });
}
Actions['ir-a'] = () => {
  const L = destinosIrA();
  const m = modal(`<input type="search" id="ira-q" class="gc-q" placeholder="¿A dónde quieres ir? (anualidades, ITV, informe…)" autocomplete="off"><div id="ira-res" class="ira-res"></div>`);
  m.el.classList.add('ira-modal');
  const q = m.el.querySelector('#ira-q'), res = m.el.querySelector('#ira-res'); let sel = 0, vis = [];
  const pintar = () => {
    const t = nIr(q.value).trim().split(/\s+/).filter(Boolean);
    vis = (t.length ? L.filter(d => t.every(w => nIr(d.t + ' ' + d.k).includes(w))) : L.filter(d => d.ir.tab && !d.ir.sec)).slice(0, 12); sel = Math.min(sel, Math.max(0, vis.length - 1));
    res.innerHTML = vis.length ? vis.map((d, i) => `<button class="ira-it ${i === sel ? 'on' : ''}" data-i="${i}">${esc(d.t)}</button>`).join('') : '<div class="small muted" style="padding:10px">Nada con ese nombre.</div>';
  };
  q.addEventListener('input', () => { sel = 0; pintar(); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(vis.length - 1, sel + 1); pintar(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); pintar(); e.preventDefault(); }
    else if (e.key === 'Enter' && vis[sel]) { m.close(); irA(vis[sel]); }
  });
  res.addEventListener('click', e => { const b = e.target.closest('.ira-it'); if (!b) return; m.close(); irA(vis[+b.dataset.i]); });
  pintar(); setTimeout(() => q.focus(), 30);
};
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('.ira-modal')) Actions['ir-a'](); } });
