'use strict';
/* =====================================================================
   ALIMENTACIÓN · LISTA DE LA COMPRA (por pasillos del Mercadona)
   ---------------------------------------------------------------------
   Lista compartida de la familia. Al escribir un producto se coloca solo
   en su sección, y las secciones van en el orden en que se recorre un
   Mercadona: fruta y verdura a la entrada, frescos (horno, carne,
   charcutería, pescado), pasillos de alimentación, bebidas, droguería,
   lácteos y congelados al final. Cada tienda es un poco distinta, así que
   el orden de los pasillos se puede cambiar («Ordenar pasillos») y, si
   mueves un producto de sección, la app lo aprende para la próxima vez.
   Sugerencias: lo que se ha acabado en casa y lo que falta para el menú.
   Tabla: compra. Ajustes: compra_orden (orden de pasillos), compra_aprendido.
   Depende de: despensa.js (dspNorm, estimarProducto, dspActivos)
   ===================================================================== */

/* [clave, nombre, emoji, palabras (regex sobre el nombre normalizado)] — en el orden del recorrido */
const PASILLOS = [
  ['fruta', 'Fruta y verdura', '🥬', /fruta|verdura|manzana|pera|platano|banana|naranja|mandarina|limon|lima|kiwi|uva|fresa|frambuesa|arandano|melocoton|nectarina|ciruela|pina|melon|sandia|mango|aguacate|tomate(?! (frito|triturado|natural))|lechuga|ensalada|canonigo|rucula|espinaca|brotes|cogollo|iceberg|patata(?! (frita|chip))|cebolla|ajo\b|ajos|zanahoria|calabacin|calabaza|pepino|pimiento|berenjena|brocoli|coliflor|judia verde|judias verdes|champi|seta|puerro|apio|repollo|\bcol\b|alcachofa|esparrago|remolacha|boniato|perejil|cilantro|hierbabuena|albahaca|jengibre|granada|caqui|higo|cereza|papaya|maiz dulce/],
  ['horno', 'Horno y panadería', '🥖', /\bpan\b|baguette|barra|chapata|hogaza|panecillo|mollete|croissant|napolitana|magdalena|bizcocho|donut|palmera|bolleria|empanada|ensaimada|pan de molde|molde|bimbo|pan tostado|tostas|picos|regañas|biscote|pan rallado/],
  ['carne', 'Carnicería', '🥩', /pollo|pechuga(?! (de )?pavo)|contramuslo|muslo|alitas|ternera|cerdo|lomo|filete|chuleta|costilla|cordero|solomillo|secreto|presa|carrillada|carne|picada|hamburguesa|albondiga|salchicha|chistorra|longaniza fresca|conejo|magro|pluma|abanico|pavo(?! (braseado|cocido|lonchas))/],
  ['charcu', 'Charcutería y quesos', '🧀', /jamon|serrano|iberico|chorizo|salchichon|fuet|lomo embuchado|sobrasada|cecina|morcilla|mortadela|chopped|york|fiambre|pavo (braseado|cocido|lonchas)|bacon|beicon|panceta|queso|mozzarella|burrata|requeson|paté|pate|foie/],
  ['pescado', 'Pescadería', '🐟', /merluza|salmon|bacalao|dorada|lubina|pescado|gamba|langostino|calamar|sepia|mejillon|almeja|boqueron|sardina(?! en)|pulpo|rape|emperador|lenguado|caballa|trucha|marisco|chirla|navaja|pescadilla|surimi|gulas|ahumado/],
  ['prepa', 'Platos preparados', '🍱', /hummus|guacamole|gazpacho|salmorejo|tortilla (de )?patata|plato preparado|sandwich|ensaladilla|croqueta|lasana|canelon|pizza(?! congel)|empanadilla|masa (de )?(pizza|hojaldre|quebrada|empanada)|tofu|tempeh|seitan|sushi|pasta fresca|tortellini|ravioli/],
  ['lacteos', 'Lácteos, huevos y postres', '🥛', /yogur|kefir|natilla|flan|cuajada|petit|postre|griego|skyr|mantequilla|margarina|nata|huevo|leche fresca|batido|queso fresco|queso batido|arroz con leche|mousse|actimel|bifidus/],
  ['aceite', 'Aceite, salsas y especias', '🫒', /aceite|vinagre|sal\b|pimienta|especia|oregano|pimenton|comino|canela|curry|ketchup|mayonesa|mostaza|salsa(?! de tomate)|alioli|pesto|soja|caldo en pastilla|avecrem|sazonador/],
  ['pasta', 'Arroz, pasta y legumbres', '🍝', /arroz|pasta(?! fresca)|macarron|espagueti|spaghetti|fideo|tallarin|penne|helice|lazo|garbanzo|lenteja|alubia|judion|legumbre|quinoa|cuscus|harina|levadura|pure de patata/],
  ['conservas', 'Conservas, caldos y cremas', '🥫', /atun|bonito|sardinas? en|mejillones en|berberecho|anchoa|conserva|\blata\b|tomate (frito|triturado|natural)|salsa de tomate|caldo|crema de|sopa|maiz|aceituna|pepinillo|pimiento (asado|del piquillo)|esparragos en|melocoton en almibar/],
  ['desayuno', 'Desayuno: cereales, galletas y café', '🥣', /cereal|avena|muesli|copos|granola|galleta|cafe|capsula|cacao|cola cao|colacao|nesquik|\bte\b|infusion|manzanilla|poleo|leche(?! fresca)|bebida (de )?(avena|soja|almendra|arroz)|mermelada|miel|crema de cacao|nocilla|tortitas de arroz/],
  ['dulces', 'Dulces, aperitivos y frutos secos', '🍫', /chocolate|bombon|caramelo|chicle|gominola|turron|polvoron|patatas fritas|patatas chips|snack|aperitivo|frutos secos|almendra|nuez|nueces|cacahuete|pistacho|anacardo|pipas|palomitas|nachos|azucar|edulcorante/],
  ['bebidas', 'Agua, refrescos y zumos', '🥤', /agua|refresco|cola\b|coca cola|fanta|sprite|aquarius|isotonica|tonica|gaseosa|zumo|nectar|limonada|te frio/],
  ['bodega', 'Bodega', '🍷', /vino|cerveza|cava|sidra|vermut|licor|ginebra|whisky|\bron\b|tinto|rioja|ribera|sangria|tinto de verano/],
  ['bebe', 'Bebé', '🍼', /panal|toallitas|potito|papilla|tarrito|leche infantil|leche de continuacion|leche de crecimiento|biberon|chupete|crema del panal|bebe/],
  ['higiene', 'Higiene y perfumería', '🧴', /gel|champu|acondicionador|desodorante|pasta de dientes|dentifrico|cepillo|colutorio|crema|maquillaje|colonia|perfume|compresa|tampon|salvaslip|cuchilla|maquinilla|algodon|bastoncillo|papel higienico|panuelo|clinex|tirita|protector solar|jabon de manos/],
  ['limpieza', 'Limpieza y hogar', '🧽', /detergente|suavizante|lejia|friegasuelos|lavavajillas|fregona|bayeta|estropajo|papel (de )?cocina|servilleta|bolsa (de )?basura|bolsas|limpiador|limpiacristales|ambientador|insecticida|pilas|bombilla|papel aluminio|papel film|papel horno|vela|cerillas|mechero/],
  ['mascotas', 'Mascotas', '🐾', /pienso|comida (de )?(perro|gato)|arena (de )?gato|snack (para )?(perro|gato)/],
  ['congelados', 'Congelados', '🧊', /congelad|ultracongel|helado|hielo|polo |pizza congel|guisantes congel|verdura congel|croquetas congel|varitas|empanadillas congel|sorbete|lasana congel/],
  ['otros', 'Otros', '🛒', /$^/]
];
const PAS = Object.fromEntries(PASILLOS.map(p => [p[0], p]));
const compraOk = () => !(S.missing && S.missing.has('compra'));
const ordenPasillos = () => { const o = (typeof ajV === 'function' && ajV('compra_orden')) || null; const base = PASILLOS.map(p => p[0]); return Array.isArray(o) ? [...o.filter(k => PAS[k]), ...base.filter(k => !o.includes(k))] : base; };
const aprendido = () => (typeof ajV === 'function' && ajV('compra_aprendido')) || {};
/** Sección de un producto: la que aprendió la app o la que dicen sus palabras. */
function pasilloDe(nombre) {
  const n = dspNorm(nombre); if (!n) return 'otros';
  const ap = aprendido(); if (ap[n]) return ap[n];
  // las palabras más concretas primero: «tomate frito» es conserva, «leche fresca» lácteos, «pizza congelada» congelados
  for (const k of ['congelados', 'bebe', 'prepa', 'conservas', 'lacteos', 'charcu', 'pescado', 'carne', 'horno', 'fruta', 'aceite', 'pasta', 'desayuno', 'dulces', 'bebidas', 'bodega', 'higiene', 'limpieza', 'mascotas'])
    if (PAS[k][3].test(' ' + n + ' ')) return k;
  return 'otros';
}
/** «2 leche», «leche x2», «3 kg naranjas» → { nombre, cantidad } */
function leerEntrada(txt) {
  let t = String(txt || '').trim().replace(/\s+/g, ' '), cant = '';
  let m = t.match(/^(\d+(?:[.,]\d+)?\s*(?:kg|g|gr|l|litros?|ud|uds|unidades|paquetes?|botes?|latas?|docenas?)?)\s+(.+)$/i);
  if (m) { cant = m[1]; t = m[2]; }
  else if ((m = t.match(/^(.+?)\s*[x×]\s*(\d+)$/i))) { t = m[1]; cant = m[2]; }
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return { nombre: t, cantidad: cant || null };
}
const compraActivos = () => (S.compra || []).filter(x => !x.hecho);

/** Sugerencias: lo que se ha acabado en casa en las últimas semanas y no está en la lista. */
function sugerenciasCompra() {
  const enLista = new Set(compraActivos().map(x => dspNorm(x.nombre)));
  const enCasa = new Set(dspActivos().map(x => dspNorm(x.nombre)));
  const hace = addDiasDsp(todayISO(), -21), vistos = new Set(), out = [];
  for (const x of [...(S.despensa || [])].filter(x => x.estado === 'consumido' && (x.fecha_fin || '') >= hace).sort((a, b) => String(b.fecha_fin).localeCompare(String(a.fecha_fin)))) {
    const k = dspNorm(x.nombre); if (vistos.has(k) || enLista.has(k) || enCasa.has(k)) continue;
    vistos.add(k); out.push(x.nombre); if (out.length >= 10) break;
  }
  return out;
}
/** Historial de productos que se han comprado (para autocompletar). */
function historialCompra() {
  const c = {};
  for (const x of [...(S.compra || []), ...(S.despensa || [])]) { const n = String(x.nombre || '').trim(); if (n) c[n] = (c[n] || 0) + 1; }
  return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([n]) => n);
}

function filaCompra(x) {
  return `<div class="cp-it ${x.hecho ? 'ok' : ''}" data-id="${x.id}">
    <button class="cp-chk" data-action="cp-tog" data-id="${x.id}" aria-label="${x.hecho ? 'Quitar del carro' : 'Al carro'}">${x.hecho ? '✓' : ''}</button>
    <button class="cp-n" data-action="cp-edit" data-id="${x.id}"><b>${esc(x.nombre)}</b>${x.cantidad ? `<small>${esc(x.cantidad)}</small>` : ''}</button>
  </div>`;
}

Views.compra = () => {
  const el = $('#tab-compra'); if (!el) return;
  if (!compraOk()) { el.innerHTML = `<div class="section-head"><div><h2>🛒 Compra</h2></div></div><div class="banner amber">Para usar la lista de la compra, ejecuta entero <code>sql/esquema_completo.sql</code> en Supabase (bloque 18) y recarga.</div>`; return; }
  const act = compraActivos(), hechos = (S.compra || []).filter(x => x.hecho), orden = ordenPasillos();
  const grupos = orden.map(k => [k, act.filter(x => (x.seccion || pasilloDe(x.nombre)) === k).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'))]).filter(([, l]) => l.length);
  const sug = sugerenciasCompra();
  const faltaMenu = typeof faltanParaMenu === 'function' ? faltanParaMenu().filter(n => !act.some(x => dspNorm(x.nombre) === dspNorm(n))) : [];
  el.innerHTML = `<div class="section-head"><div><h2>🛒 Compra</h2><div class="sub">${act.length ? `${act.length} por comprar · ordenado por pasillos del Mercadona` : 'Ordenada por pasillos del Mercadona'}</div></div>
      <div class="btn-row"><button class="btn sm ghost" data-action="cp-orden">↕ Pasillos</button></div></div>
    <form class="cp-add" id="cp-form" autocomplete="off"><input id="cp-q" list="cp-hist" placeholder="Añadir: leche, 2 pechugas, pan…" enterkeyhint="done"><button class="btn primary" type="submit" aria-label="Añadir">＋</button>
      <datalist id="cp-hist">${historialCompra().slice(0, 150).map(n => `<option value="${esc(n)}">`).join('')}</datalist></form>
    <div id="cp-prev" class="small muted cp-prev"></div>
    ${sug.length ? `<div class="cp-sug"><span>Se ha acabado en casa:</span>${sug.map(n => `<button data-action="cp-sug" data-n="${esc(n)}">＋ ${esc(n)}</button>`).join('')}</div>` : ''}
    ${faltaMenu.length ? `<div class="cp-sug cp-sug-m"><span>Falta para el menú de la semana:</span>${faltaMenu.slice(0, 12).map(n => `<button data-action="cp-sug" data-n="${esc(n)}">＋ ${esc(n)}</button>`).join('')}<button class="cp-todo" data-action="cp-sug-todo">Añadir todo</button></div>` : ''}
    ${grupos.length ? grupos.map(([k, l]) => `<div class="card cp-g"><div class="cp-gh"><span>${PAS[k][2]}</span><b>${PAS[k][1]}</b><small>${l.length}</small></div>${l.map(filaCompra).join('')}</div>`).join('')
      : `<div class="card"><div class="empty">${hechos.length ? '✓ Todo en el carro.' : 'La lista está vacía. Escribe arriba lo que necesitas: se coloca solo en su pasillo.'}</div></div>`}
    ${hechos.length ? `<details class="card cp-hechos" ${S.cpHechos ? 'open' : ''}><summary><b>En el carro</b> <span class="muted">${hechos.length}</span></summary>${hechos.map(filaCompra).join('')}
      <div class="btn-row" style="margin-top:10px"><button class="btn sm" data-action="cp-vaciar">Quitar lo comprado de la lista</button></div></details>` : ''}`;
  const f = el.querySelector('#cp-form'), q = el.querySelector('#cp-q'), prev = el.querySelector('#cp-prev');
  q.addEventListener('input', () => { const e = leerEntrada(q.value); prev.textContent = e.nombre ? `→ ${PAS[pasilloDe(e.nombre)][2]} ${PAS[pasilloDe(e.nombre)][1]}` : ''; });
  f.addEventListener('submit', async e => { e.preventDefault(); const v = q.value.trim(); if (!v) return; q.value = ''; prev.textContent = ''; await anadirCompra(v.split(/\s*[,;]\s*|\n/)); setTimeout(() => { const q2 = $('#cp-q'); if (q2) q2.focus(); }, 30); });
  const det = el.querySelector('.cp-hechos'); if (det) det.addEventListener('toggle', () => { S.cpHechos = det.open; });
  vigilarCompra();
};

async function anadirCompra(lista) {
  const autor = typeof Auth !== 'undefined' && Auth.user ? Auth.user.email : null;
  const ya = new Set(compraActivos().map(x => dspNorm(x.nombre)));
  const rows = lista.map(leerEntrada).filter(e => e.nombre && !ya.has(dspNorm(e.nombre))).map(e => ({ nombre: e.nombre, cantidad: e.cantidad, seccion: pasilloDe(e.nombre), autor }));
  if (!rows.length) { toast('Ya está en la lista', 'ok'); return; }
  const r = await withSaving(null, async () => { await DB.insert('compra', rows); await reloadTable('compra'); });
  if (r !== FAIL) render();
}
/* Se recarga sola cada 20 s mientras está abierta, para ver lo que añade o marca la otra persona. */
let _cpTimer = null;
function vigilarCompra() {
  clearInterval(_cpTimer);
  _cpTimer = setInterval(async () => {
    if (S.tab !== 'compra') { clearInterval(_cpTimer); return; }
    if (document.hidden || document.activeElement && document.activeElement.id === 'cp-q' && document.activeElement.value) return;
    const antes = JSON.stringify(S.compra);
    try { await reloadTable('compra'); } catch (e) { return; }
    if (JSON.stringify(S.compra) !== antes && !document.querySelector('.modal')) render();
  }, 20000);
}

Object.assign(Actions, {
  'cp-tog': async el => { const x = (S.compra || []).find(c => c.id === el.dataset.id); if (!x) return;
    x.hecho = !x.hecho; render();   // al momento, sin esperar a la red
    try { await DB.update('compra', x.id, { hecho: x.hecho, hecho_en: x.hecho ? new Date().toISOString() : null }); } catch (e) { x.hecho = !x.hecho; render(); toast('No se ha podido guardar', 'err'); } },
  'cp-sug': el => anadirCompra([el.dataset.n]),
  'cp-sug-todo': () => anadirCompra(faltanParaMenu()),
  'cp-vaciar': async () => { const ids = (S.compra || []).filter(x => x.hecho).map(x => x.id);
    const r = await withSaving(null, async () => { for (const id of ids) await DB.remove('compra', id); await reloadTable('compra'); }, 'Lista limpia ✓'); if (r !== FAIL) render(); },
  'cp-edit': el => {
    const x = (S.compra || []).find(c => c.id === el.dataset.id); if (!x) return;
    const sec = x.seccion || pasilloDe(x.nombre);
    const m = modal(`<h3>${esc(x.nombre)}</h3>
      <div class="form-grid"><div class="full"><label for="cpe-n">Producto</label><input id="cpe-n" value="${esc(x.nombre)}"></div>
        <div class="full"><label for="cpe-c">Cantidad</label><input id="cpe-c" value="${esc(x.cantidad || '')}" placeholder="2, 1 kg, 6 latas…"></div>
        <div class="full"><label>Pasillo</label><div class="cp-secs">${ordenPasillos().map(k => `<button type="button" class="${k === sec ? 'on' : ''}" data-s="${k}">${PAS[k][2]} ${PAS[k][1]}</button>`).join('')}</div></div></div>
      <div class="actions"><button class="btn danger ghost" id="cpe-del">Borrar</button><button class="btn primary" id="cpe-ok">Guardar</button></div>`);
    let elegido = sec;
    m.el.querySelector('.cp-secs').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; elegido = b.dataset.s; m.el.querySelectorAll('.cp-secs button').forEach(o => o.classList.toggle('on', o === b)); });
    m.el.querySelector('#cpe-del').addEventListener('click', async () => { const r = await withSaving(null, async () => { await DB.remove('compra', x.id); await reloadTable('compra'); }); if (r !== FAIL) { m.close(); render(); } });
    m.el.querySelector('#cpe-ok').addEventListener('click', async e => {
      const nombre = m.el.querySelector('#cpe-n').value.trim() || x.nombre, cantidad = m.el.querySelector('#cpe-c').value.trim() || null;
      const r = await withSaving(e.target, async () => {
        await DB.update('compra', x.id, { nombre, cantidad, seccion: elegido }); await reloadTable('compra');
        // Si lo mueves de pasillo, se aprende para la próxima vez
        if (elegido !== pasilloDe(nombre)) await ajGuardar('compra_aprendido', { ...aprendido(), [dspNorm(nombre)]: elegido });
      });
      if (r !== FAIL) { m.close(); render(); }
    });
  },
  'cp-orden': () => {
    let o = ordenPasillos();
    const m = modal(`<h3>Orden de los pasillos</h3><p class="small muted">Ponlos en el orden en que recorres tu Mercadona. La lista se ordenará así.</p><div id="cpo-l" class="cpo-l"></div>
      <div class="actions"><button class="btn ghost" id="cpo-reset">Orden típico</button><button class="btn primary" id="cpo-ok">Guardar</button></div>`);
    const pinta = () => { m.el.querySelector('#cpo-l').innerHTML = o.map((k, i) => `<div class="cpo-it"><span>${PAS[k][2]} ${PAS[k][1]}</span><button data-i="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Subir">↑</button><button data-i="${i}" data-d="1" ${i < o.length - 1 ? '' : 'disabled'} aria-label="Bajar">↓</button></div>`).join(''); };
    m.el.querySelector('#cpo-l').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i, j = i + +b.dataset.d; [o[i], o[j]] = [o[j], o[i]]; pinta(); });
    m.el.querySelector('#cpo-reset').addEventListener('click', () => { o = PASILLOS.map(p => p[0]); pinta(); });
    m.el.querySelector('#cpo-ok').addEventListener('click', async e => { const r = await withSaving(e.target, () => ajGuardar('compra_orden', o), 'Orden guardado ✓'); if (r !== FAIL) { m.close(); render(); } });
    pinta();
  }
});
