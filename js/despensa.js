'use strict';
/* =====================================================================
   PESTAÑA · MI FRIGORÍFICO (Inicio › Frigorífico)
   ---------------------------------------------------------------------
   Lo que hay en casa (nevera, congelador y despensa) y cuándo caduca.
   • Escanear el ticket del súper: ticket digital en PDF (Mercadona y otros),
     foto del ticket (lectura en el propio móvil) o, si hay clave de Claude
     en este dispositivo, lectura con IA (más precisa y con nombres legibles).
   • Caducidad aproximada según el tipo de producto y dónde se guarda.
   • Filtros: caduca pronto, caducado, por sitio y buscador.
   • Lo que se tira queda apuntado con su valor: «comida tirada» en €.
   • Cada ticket se vincula con su gasto del banco si lo encuentra.
   Tabla: despensa (bloque 17 del SQL). Depende de: datos.js, ui.js
   ===================================================================== */

const despensaOk = () => !(S.missing && S.missing.has('despensa'));
const DSP_UBI = { nevera: ['🧊', 'Frigorífico'], congelador: ['❄️', 'Congelador'], despensa: ['🥫', 'Despensa'] };
/** Alimentación tiene una pestaña por sitio. */
const DSP_TABS = { frigo: 'nevera', congela: 'congelador', despensa: 'despensa' };
const tabDeUbi = u => Object.keys(DSP_TABS).find(k => DSP_TABS[k] === u) || 'frigo';
const DSP_TXT = { frigo: ['Frigorífico', 'Lo fresco: cuándo caduca cada cosa'], congela: ['Congelador', 'Lo congelado y hasta cuándo aguanta'], despensa: ['Despensa', 'Lo que se guarda fuera de la nevera'] };
/** «Caduca pronto»: hoy y los N días siguientes (Ajustes de Alimentación; 3 si no se ha tocado). */
const dspPronto = () => { const v = Math.round(+(((typeof ajV === 'function' && ajV('despensa_cfg')) || {}).pronto)); return v >= 1 && v <= 10 ? v : 3; };

/* ---------- Caducidad aproximada por tipo de producto ----------
   [palabras (regex sobre el nombre en minúsculas y sin tildes), categoría, sitio, días desde la compra, emoji]
   El orden importa: lo más concreto primero. 'no' = no es comida (no se mete en la nevera). */
const DSP_REGLAS = [
  [/panal|toallita|detergente|suavizante|lejia|friegasuelos|lavavajillas|papel (higienico|cocina)|servilleta|bolsa (de )?(plastico|papel|basura|reutilizable|rafia)|^bolsa$|gel |champu|desodorante|dentifrico|pasta (de )?dientes|cepillo|compresa|tampon|limpia|fregona|estropajo|bayeta|insecticida|ambientador|crema (de )?(manos|corporal|facial|solar)|colonia|maquinilla|algodon|bastoncillo|vela|pila|aluminio|film|estuche|lavadora|quitagrasa|jabon|higienico|cuchilla|esponja|recambio|parking/, 'Hogar', 'no', 0, '🧴'],
  [/congelad|ultracongel|helado|hielo|polo |pizza congel|guisante congel|sorbete/, 'Congelados', 'congelador', 180, '🧊'],
  [/leche (infantil|de (continuacion|crecimiento))|potito|papilla|tarrito|cereales? (infantil|bebe)|puré bebe/, 'Bebé', 'despensa', 180, '🍼'],
  [/leche.*fresca|leche del dia/, 'Lácteos', 'nevera', 6, '🥛'],
  [/yogur|yog\b|kefir|natilla|flan|cuajada|petit|postre lacteo|arroz con leche|mousse|griego|skyr|\+prot/, 'Lácteos', 'nevera', 21, '🥛'],
  [/queso fresco|burgos|mozzarella|requeson|ricotta|queso batido|cottage|mascarpone|philadelphia|queso untar|burrata/, 'Lácteos', 'nevera', 8, '🧀'],
  [/queso|^q\.? /, 'Lácteos', 'nevera', 30, '🧀'],
  [/mantequilla|margarina/, 'Lácteos', 'nevera', 60, '🧈'],
  [/nata/, 'Lácteos', 'nevera', 20, '🥛'],
  [/huevo/, 'Huevos', 'nevera', 28, '🥚'],
  [/^q |queso.*lonchas|lonchas.*queso|queso.*loncha/, 'Lácteos', 'nevera', 21, '🧀'],
  [/jamon cocido|lonchas|loncheado|fiambre|mortadela|chopped|york|pechuga (de )?pavo (cocida|braseada|lonchas)|pavo braseado|salchichas? (cocidas|frankfurt|tipo)/, 'Fiambre', 'nevera', 7, '🥓'],
  [/bacon|beicon|panceta ahumada/, 'Fiambre', 'nevera', 12, '🥓'],
  [/jamon|serrano|iberico|chorizo|salchichon|fuet|embuchado|longaniza|sobrasada|cecina|morcilla|paleta|taquitos/, 'Embutido', 'nevera', 30, '🥓'],
  [/picada|hamburguesa|burger|albondiga|salchicha|longaniza fresca|chistorra/, 'Carne', 'nevera', 2, '🥩'],
  [/pollo|pavo|contramuslo|pechuga|alitas|muslo|traseros|jamoncito/, 'Carne', 'nevera', 2, '🍗'],
  [/ternera|cerdo|lomo|filete|chuleta|costilla|cordero|solomillo|secreto|presa|carrillada|carne|añojo|vacuno|cochinillo|conejo|magro|pluma|abanico/, 'Carne', 'nevera', 3, '🥩'],
  [/atun (claro|en|aceite|natural)|sardinas? en|mejillones en|berberecho|caballa en|bonito en|anchoas|conserva|\blatas?\b/, 'Conservas', 'despensa', 730, '🥫'],
  [/salmon ahumado|surimi|gula|palitos de cangrejo|pulpo cocido/, 'Pescado', 'nevera', 10, '🐟'],
  [/merluza|salmon|bacalao|dorada|lubina|atun|pescado|gamba|langostino|calamar|sepia|mejillon|almeja|boqueron|sardina|pulpo|rape|emperador|lenguado|caballa|trucha|marisco|chirla|navaja/, 'Pescado', 'nevera', 2, '🐟'],
  [/pan (de )?molde|pan tostado|biscote|picos|regañas|tortitas|tostas|pan de hamburguesa|pan perrito|wrap|tortilla de trigo|pan bimbo/, 'Pan', 'despensa', 20, '🍞'],
  [/magdalena|bizcocho|croissant|napolitana|donut|bolleria|palmera|sobao/, 'Bollería', 'despensa', 12, '🥐'],
  [/\bpan\b|baguette|barra|chapata|hogaza|panecillo|mollete|bollo|pan rustico|pan integral/, 'Pan', 'despensa', 3, '🥖'],
  [/ensalada|lechuga|canonigo|rucula|espinaca|brotes|mezclum|iceberg|cogollo|escarola/, 'Verdura', 'nevera', 5, '🥬'],
  [/fresa|frambuesa|arandano|mora|cereza|higo/, 'Fruta', 'nevera', 4, '🍓'],
  [/platano|banana/, 'Fruta', 'despensa', 5, '🍌'],
  [/aguacate/, 'Fruta', 'despensa', 5, '🥑'],
  [/tomate (frito|triturado|natural)|ketchup|mayonesa|mostaza|salsa|alioli|pesto|vinagreta|soja/, 'Salsas', 'despensa', 180, '🫙'],
  [/tomate/, 'Verdura', 'nevera', 7, '🍅'],
  [/manzana|pera|naranja|mandarina|limon|lima|kiwi|uva|melocoton|nectarina|ciruela|pina|melon|sandia|mango|papaya|granada|caqui|paraguayo|albaricoque|fruta/, 'Fruta', 'nevera', 10, '🍎'],
  [/patata|cebolla|\bajo\b|ajos|boniato|calabaza|chalota/, 'Verdura', 'despensa', 30, '🧅'],
  [/zanahoria|calabacin|pepino|pimiento|berenjena|brocoli|coliflor|judia verde|judias verdes|champi|seta|puerro|apio|verdura|repollo|\bcol\b|alcachofa|esparrago|remolacha|hortaliza|maiz dulce|cebolleta|hierbabuena|perejil|cilantro|albahaca|parrillada/, 'Verdura', 'nevera', 7, '🥕'],
  [/hummus|guacamole|gazpacho|salmorejo|masa (de )?(pizza|hojaldre|quebrada|empanada)|tortilla (de )?patata|plato preparado|sandwich|ensaladilla|croqueta|lasana|canelon|pizza|empanadilla|sopa fresca|crema fresca|pasta fresca|ravioli|tortellini|gnocchi|nuggets|caldo fresco/, 'Preparados', 'nevera', 5, '🥡'],
  [/tofu|tempeh|seitan/, 'Preparados', 'nevera', 14, '🥡'],
  [/zumo|jugo|smoothie|batido/, 'Bebidas', 'nevera', 10, '🧃'],
  [/leche|bebida (de )?(avena|soja|almendra|arroz|coco)/, 'Lácteos', 'despensa', 120, '🥛'],
  [/garbanzo|lenteja|alubia|judion|legumbre|frijol|maiz/, 'Legumbres', 'despensa', 365, '🫘'],
  [/arroz|pasta|macarron|espagueti|spaghetti|fideo|tallarin|harina|azucar|\bsal\b|cereal|avena|muesli|copos|quinoa|cuscus|galleta|cacao|cafe|\bte\b|infusion|manzanilla|chocolate|aceite|vinagre|especia|pimenton|oregano|comino|canela|caldo|levadura|pan rallado|frutos secos|almendra|nuez|nueces|pipas|cacahuete|pistacho|anacardo|pasas|datil|miel|mermelada|crema de cacao|nocilla|nutella|snack|patatas fritas|nachos|palomitas|barrita|tortitas de|turron|polvoron/, 'Despensa', 'despensa', 365, '🌾'],
  [/agua|refresco|cerveza|vino|cola|tonica|gaseosa|fanta|sprite|aquarius|isotonica|cava|sidra|licor|ginebra|whisky|vermut|tinto|\bron\b/, 'Bebidas', 'despensa', 365, '🥤'],
  [/pienso|comida (de )?(perro|gato)|arena/, 'Mascotas', 'no', 0, '🐾'],
];
const dspNorm = s => normText(s).replace(/[^a-z0-9ñ+ ]/g, ' ').replace(/\s+/g, ' ').trim();
/** Tipo, sitio y días de vida aproximados de un producto por su nombre. */
function estimarProducto(nombre) {
  const n = ' ' + dspNorm(nombre) + ' ';
  for (const [re, cat, ubi, dias, emo] of DSP_REGLAS) if (re.test(n.trim()) || re.test(n)) return { categoria: cat, ubicacion: ubi === 'no' ? null : ubi, dias, emoji: emo, comida: ubi !== 'no', conocido: true };
  return { categoria: 'Otros', ubicacion: 'despensa', dias: 14, emoji: '🛒', comida: true, conocido: false };
}
/** Días de vida al cambiar de sitio (congelar alarga; descongelar acorta). */
function diasPorUbicacion(est, ubi) {
  if (ubi === 'congelador') return Math.max(est.dias, 90);
  if (est.ubicacion === 'congelador' && ubi !== 'congelador') return 2;   // descongelado: 1-2 días
  return est.dias;
}
const addDiasDsp = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
const diasHasta = iso => { if (!iso) return null; const [y, m, d] = iso.split('-').map(Number), [a, b, c] = todayISO().split('-').map(Number); return Math.round((new Date(y, m - 1, d) - new Date(a, b - 1, c)) / 86400000); };

/* ---------- Lectura del ticket (texto) ----------
   Entiende el ticket digital de Mercadona (cantidad · descripción · precio unidad · importe, y las líneas de peso
   «1,234 kg 1,99 €/kg 2,46») y, de forma más flexible, el texto de otros súper o de una foto (OCR). */
const DSP_TIENDAS = [[/mercadona/i, 'Mercadona'], [/lidl/i, 'Lidl'], [/carrefour/i, 'Carrefour'], [/coviran|covirán/i, 'Covirán'], [/alcampo/i, 'Alcampo'], [/\baldi\b/i, 'Aldi'],
  [/eroski/i, 'Eroski'], [/consum/i, 'Consum'], [/hipercor|corte ingl/i, 'El Corte Inglés'], [/supersol/i, 'Supersol'], [/ahorramas/i, 'Ahorramas'], [/\bdia\b|dia retail/i, 'Dia'], [/maskom/i, 'Maskom'], [/bm supermercados|\bbm\b/i, 'BM']];
const DSP_SALTAR = /^(total|subtotal|sub total|iva|i\.v\.a|base|cuota|tarjeta|tarj|efectivo|entregado|cambio|importe|descuento|dto|ahorro|factura|n\.?i\.?f|c\.?i\.?f|telef|tfno|tel\b|gracias|devoluc|visa|master|maestro|op\b|tpv|aut\b|pago|vuelta|redondeo|cupon|puntos|club|socio|saldo|n\.? ?art|articulos|precio|p\. unit|descripcion|caja|ticket|fecha|hora|cajero|comercio|establecimiento|mercadona|lidl|carrefour|contactless|verificado|copia|cliente|operacion|bonific|promoc|oferta|cheque|vale|euros?\b)/;
const precioNum = s => { const n = parseFloat(String(s).replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
function parseTicketTexto(texto) {
  const lineas = String(texto || '').replace(/\r/g, '').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
  const todo = lineas.join('\n');
  const tienda = (DSP_TIENDAS.find(([re]) => re.test(todo)) || [null, ''])[1];
  let fecha = null; const fm = todo.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/);
  if (fm) { const y = fm[3].length === 2 ? '20' + fm[3] : fm[3]; const f = `${y}-${pad(+fm[2])}-${pad(+fm[1])}`; if (/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(f) && f <= addDiasDsp(todayISO(), 1)) fecha = f; }
  let total = null; for (const l of lineas) { const m = l.match(/^total[^0-9]*(\d+[.,]\d{2})/i); if (m) { total = precioNum(m[1]); break; } }
  const items = [];
  let pendiente = null;   // línea de producto a peso: la cantidad y el precio vienen en la línea siguiente
  for (const l of lineas) {
    const n = dspNorm(l);
    if (/^total\b/.test(n)) break;
    const peso = l.match(/^(\d+[.,]\d{1,3})\s*kg\s+(\d+[.,]\d{2})\s*€?\s*\/\s*kg\s+(\d+[.,]\d{2})/i);
    if (peso && pendiente) { pendiente.precio = precioNum(peso[3]); pendiente.peso = l.match(/^[\d.,]+\s*kg/i)[0].replace(/\s+/, ' '); items.push(pendiente); pendiente = null; continue; }
    pendiente = null;
    if (!n || DSP_SALTAR.test(n) || /€\s*\/\s*kg|%/.test(l) || !/[a-zñ]{2,}/.test(n)) continue;
    // cantidad · descripción · [precio unidad] · importe
    let m = l.match(/^(\d{1,2})\s*(?:[xX]\s*)?(?=\D)(.+?)\s+(\d+[.,]\d{2})(?:\s+(\d+[.,]\d{2}))?\s*(?:€|EUR|[A-E])?$/);
    if (m && /[A-Za-zÁÉÍÓÚÑáéíóúñ]{2,}/.test(m[2])) { items.push({ original: m[2].trim(), cantidad: +m[1] || 1, precio: precioNum(m[4] || m[3]) }); continue; }
    m = l.match(/^(?!\d+[.,]\d)(.*?[A-Za-zÁÉÍÓÚÑáéíóúñ]{2,}.*?)\s+(?:(\d{1,2})\s*[xX]\s*)?(?:\d+[.,]\d{2}\s+)?(-?\d+[.,]\d{2})\s*(?:€|EUR|[A-E])?$/);
    if (m) { const p = precioNum(m[3]); if (p !== null && p > 0) items.push({ original: m[1].trim(), cantidad: +m[2] || 1, precio: p }); continue; }
    // «1 PLATANO» sin precio: producto a peso (Mercadona)
    m = l.match(/^(\d{1,2})\s+([A-Za-zÁÉÍÓÚÑáéíóúñ].{2,})$/);
    if (m) pendiente = { original: m[2].trim(), cantidad: 1, precio: null };
  }
  return { tienda, fecha, total, items: items.filter(x => x.original && x.original.length >= 2) };
}

/* ---------- Lectores: PDF (pdf.js), foto (Tesseract, en el propio dispositivo) y Claude (opcional) ---------- */
/* cargarScript(src) está en informe.js */
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
async function textoDePdf(file) {
  await cargarScript(PDFJS);
  const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = PDFJS.replace('pdf.min.js', 'pdf.worker.min.js');
  const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise; let out = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent(), filas = new Map();
    for (const it of tc.items) { if (!it.str || !it.str.trim()) continue; const y = Math.round(it.transform[5] / 3) * 3; if (!filas.has(y)) filas.set(y, []); filas.get(y).push([it.transform[4], it.str]); }
    out = out.concat([...filas.entries()].sort((a, b) => b[0] - a[0]).map(([, xs]) => xs.sort((a, b) => a[0] - b[0]).map(x => x[1].trim()).join(' ')));
  }
  return out.join('\n');
}
/** Reduce la foto (máx. 2000 px) para leerla más rápido y para no pasar del límite de la IA. */
async function fotoReducida(file, max = 2000) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('No se pudo abrir la foto')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext('2d'); g.filter = 'grayscale(1) contrast(1.25)'; g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}
async function textoDeFoto(file, avance) {
  await cargarScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
  const r = await window.Tesseract.recognize(await fotoReducida(file), 'spa', { logger: m => { if (avance && m.status === 'recognizing text') avance(Math.round(m.progress * 100)); } });
  return r.data.text;
}
const claudeCfg = () => ({ key: (localStorage.getItem('pf_claude_key') || '').trim(), modelo: (localStorage.getItem('pf_claude_modelo') || '').trim() || 'claude-sonnet-5-5' });
const b64DeFile = file => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(file); });
async function preguntarClaude(content, maxTokens = 4000) {
  const { key, modelo } = claudeCfg(); if (!key) throw new Error('Falta la clave de Claude');
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: modelo, max_tokens: maxTokens, messages: [{ role: 'user', content }] }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Claude: ' + ((j.error && j.error.message) || r.status));
  return (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
}
const DSP_PROMPT = () => `Lee este ticket de supermercado español con precisión absoluta, línea a línea. Hoy es ${todayISO()}.
Devuelve SOLO un JSON (sin texto alrededor) con esta forma:
{"tienda":"Mercadona","fecha":"AAAA-MM-DD","total":45.32,"productos":[{"nombre":"Queso havarti en lonchas","original":"Q. LONCHAS HAVARTI","cantidad":1,"precio":2.15,"peso":null,"comida":true,"ubicacion":"nevera","dias":30}]}
Reglas para no fallar:
- Una entrada por cada línea de producto del ticket, en el mismo orden. No juntes ni partas líneas.
- "precio": importe TOTAL de esa línea en euros, el de la columna de la derecha (no el precio por unidad ni por kilo).
- "cantidad": unidades de la línea. En Mercadona el número al principio de la línea son las unidades («2 LECHE ENTERA 0,89 1,78» → cantidad 2, precio 1.78). Con «2 x 1,25» → cantidad 2. A peso («0,532 kg x 5,99 €/kg») → cantidad 1 y "peso":"0,532 kg".
- Descuentos, promociones o vales en negativo: réstalos del precio del producto al que afectan; no los pongas como producto.
- "total": el importe final pagado. La suma de todos los "precio" debe coincidir con "total"; si no coincide, vuelve a leer el ticket hasta que cuadre.
- "nombre": nombre claro en español, sin abreviaturas del ticket. "original": el texto tal cual sale en el ticket.
- "comida": false para limpieza, higiene, droguería, bolsas, pañales, mascotas, parking…
- "ubicacion": dónde se guarda en una casa española nada más llegar de la compra: "nevera", "congelador" (solo si el producto se vende congelado) o "despensa".
- "dias": días aproximados desde la compra hasta que caduca o deja de estar bueno guardado ahí, siendo prudente: carne picada y pescado fresco 1-2, carne fresca 2-3, pan del día 2, fruta y verdura 4-10 según cuál, lácteos frescos y yogures 15-25, leche UHT cerrada 90, embutido envasado 15-30, huevos 28, congelados 180, conservas 700, pasta, arroz y legumbres 365.
- No incluyas totales, IVA, pagos, cambio ni descuentos como productos.`;
const leerJSON = txt => JSON.parse((String(txt).match(/\{[\s\S]*\}/) || ['{}'])[0]);
const normLeido = j => ({ tienda: j.tienda || '', fecha: /^\d{4}-\d{2}-\d{2}$/.test(j.fecha || '') ? j.fecha : null, total: j.total != null ? num(j.total) : null, ia: true,
  items: (j.productos || []).map(p => ({ original: p.original || p.nombre, nombre: p.nombre, cantidad: num(p.cantidad) || 1, precio: p.precio != null ? num(p.precio) : null, peso: p.peso || null,
    ia: { comida: p.comida !== false, ubicacion: DSP_UBI[p.ubicacion] ? p.ubicacion : null, dias: num(p.dias) || null } })) });
/** ¿Lo leído suma lo mismo que el total del ticket (al céntimo)? */
const cuadraTicket = l => l && l.total != null && l.items.length > 0 && Math.abs(round2(sum(l.items, it => num(it.precio))) - l.total) <= 0.02;
/** Lee el ticket con la IA y lo comprueba: si las líneas no suman el total, se lo devuelve para que lo corrija (hasta 2 veces). */
async function leerConClaude(file, avance) {
  const pdf = /pdf/i.test(file.type) || /\.pdf$/i.test(file.name || '');
  const src = pdf ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: await b64DeFile(file) } }
    : { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await fotoReducida(file, 2400)).split(',')[1] } };
  let txt = await preguntarClaude([src, { type: 'text', text: DSP_PROMPT() }], 8000), leido = normLeido(leerJSON(txt)), intento = 0;
  while (!cuadraTicket(leido) && leido.total != null && leido.items.length && intento < 2) {
    intento++; if (avance) avance(`Comprobando la lectura (${intento}/2)…`);
    const suma = round2(sum(leido.items, it => num(it.precio)));
    txt = await preguntarClaude([src, { type: 'text', text: DSP_PROMPT() + `\n\nYa lo leíste así:\n${JSON.stringify(leerJSON(txt))}\nLas líneas suman ${suma.toFixed(2)} € pero el total del ticket es ${leido.total.toFixed(2)} €. Revisa el ticket línea a línea (falta o sobra algo, un precio mal leído, unidades, un descuento…) y devuelve el JSON corregido completo.` }], 8000);
    const nuevo = normLeido(leerJSON(txt));
    if (nuevo.items.length) leido = nuevo;
  }
  leido.cuadra = cuadraTicket(leido);
  return leido;
}

/** Nombre legible a partir del texto del ticket («Q. LONCHAS HAVARTI» → «Q. lonchas havarti»). */
const nombreLegible = s => { const t = String(s || '').trim().replace(/\s+/g, ' '); if (t !== t.toUpperCase()) return t; const l = t.toLowerCase(); return l.charAt(0).toUpperCase() + l.slice(1); };
/** Unidades que trae un envase según su nombre («6x125g», «pack 4», «12 huevos», «docena»…); 1 si no lo dice. */
function unidadesEnvase(txt) {
  const t = dspNorm(txt);
  if (/media docena/.test(t)) return 6;
  if (/docena/.test(t)) return 12;
  const m = t.match(/\b(\d{1,2}) ?x ?\d/) || t.match(/pack (?:de )?(\d{1,2})\b/) || t.match(/\b(\d{1,2}) ?pack/) || t.match(/\b(\d{1,2}) ?(?:uds?|unidades|u)\b/)
    || t.match(/\b(\d{1,2}) (?:huevos|yogures|yogur|natillas|flanes|latas|briks?|bricks?|botellas|botellines|sobres|tarrinas|bolsitas|piezas|rollos|vasitos|petit)/);
  const n = m ? +m[1] : 1;
  return n >= 2 && n <= 48 ? n : 1;
}
/** Convierte lo leído en filas para revisar, con sitio y caducidad aproximados. */
function filasRevision(leido) {
  const compra = leido.fecha || todayISO();
  return leido.items.map(it => {
    const est = estimarProducto(it.nombre || it.original), ia = it.ia || {};
    const comida = ia.comida !== undefined ? (ia.comida && est.comida) : est.comida;   // si cualquiera de los dos dice que no es comida, se desmarca
    const ubi = ia.ubicacion || est.ubicacion || 'despensa', dias = ia.dias || diasPorUbicacion(est, ubi);
    return { incl: comida, comida, nombre: it.nombre || nombreLegible(it.original), original: it.original, cantidad: (it.cantidad || 1) * unidadesEnvase((it.original || '') + ' ' + (it.nombre || '')), envases: it.cantidad || 1, precio: it.precio,
      ubicacion: ubi, caduca: addDiasDsp(compra, Math.max(1, Math.round(dias))), emoji: est.emoji, categoria: est.categoria, peso: it.peso || null };
  });
}
/** Fila de la tabla «despensa» a partir de una fila revisada. */
function filaGuardar(f, ctx, cambios = {}) {
  const nombre = cambios.nombre || f.nombre, cant = cambios.cantidad || f.cantidad || 1, cad = cambios.caduca !== undefined ? cambios.caduca : f.caduca;
  return { nombre, original: f.original || null, cantidad: cant, cantidad_inicial: cant, ubicacion: cambios.ubicacion || f.ubicacion,
    categoria: estimarProducto(nombre).categoria, caduca: cad || null, caduca_estimada: cad === f.caduca, fecha_compra: ctx.fecha, precio: f.precio != null ? round2(f.precio) : null,
    tienda: ctx.tienda || null, ticket: ctx.ref, movimiento_id: ctx.movId || null, estado: 'activo', autor: ctx.autor };
}
const dspAuto = () => { try { return localStorage.getItem('pf_dsp_auto') !== '0'; } catch (e) { return true; } };
const ticketRef = l => l.total != null ? [l.tienda || '', l.fecha || todayISO(), l.total.toFixed(2)].join('|') : null;

/** Guardado automático: si la IA lo ha leído y cuadra al céntimo, va directo al inventario y se enseña el resumen (con «Deshacer»). */
async function guardarTicketAuto(leido) {
  const filas = filasRevision(leido).filter(f => f.incl);
  const fecha = leido.fecha || todayISO(), mov = gastoDelTicket(fecha, leido.total, leido.tienda);
  const ctx = { fecha, tienda: leido.tienda, ref: ticketRef(leido), movId: mov ? mov.id : null, autor: typeof Auth !== 'undefined' && Auth.user ? Auth.user.email : null };
  const rows = filas.map(f => filaGuardar(f, ctx));
  let creados = [];
  const r = await withSaving(null, async () => { creados = await DB.insert('despensa', rows) || []; await reloadTable('despensa'); });
  if (r === FAIL) return;
  render();
  const noComida = leido.items.length - filas.length;
  const porSitio = Object.keys(DSP_UBI).map(u => [u, rows.filter(x => x.ubicacion === u)]).filter(([, l]) => l.length);
  const m = modal(`<div class="dsp-ok-h"><span class="dsp-ok-ic">✓</span><div><h3>Compra guardada</h3>
      <div class="small muted">${leido.tienda ? esc(leido.tienda) + ' · ' : ''}${fmtDate(fecha)} · ${fmtEUR(leido.total)} · <b class="pos">cuadra al céntimo</b>${leido.ia ? '' : ' · leído gratis en el móvil'}${mov ? ' · vinculada al gasto del banco' : ''}</div></div></div>
    <div class="dsp-ok-s">${porSitio.map(([u, l]) => `<div class="dsp-ok-g"><div class="dsp-ok-gt">${DSP_UBI[u][0]} ${DSP_UBI[u][1]} <span>${l.length}</span></div>
      ${l.map(x => `<div class="dsp-ok-it"><span>${estimarProducto(x.nombre).emoji} ${esc(x.nombre)}${x.cantidad !== 1 ? ` ×${fmtNum(x.cantidad, x.cantidad % 1 ? 1 : 0)}` : ''}</span><small>≈ ${x.caduca ? fmtDateShort(x.caduca) : '—'}</small></div>`).join('')}</div>`).join('')}</div>
    ${noComida ? `<div class="small muted">${noComida} producto${noComida === 1 ? '' : 's'} que no ${noComida === 1 ? 'es' : 'son'} comida (limpieza, higiene…) no se ${noComida === 1 ? 'ha' : 'han'} guardado.</div>` : ''}
    <div class="small muted" style="margin-top:6px">Las fechas son aproximadas por tipo de alimento. Si un envase dice otra cosa, cámbiala con ⋯ en el producto.</div>
    <div class="actions"><button class="btn ghost" id="dsp-undo">Deshacer</button><button class="btn primary" data-close>Perfecto</button></div>`);
  m.el.classList.add('dsp-modal');
  m.el.querySelector('[data-close]').addEventListener('click', m.close);
  m.el.querySelector('#dsp-undo').addEventListener('click', async e => {
    const ids = creados.map(x => x.id).filter(Boolean);
    const r2 = await withSaving(e.target, async () => { for (const id of ids) await DB.remove('despensa', id); await reloadTable('despensa'); }, 'Compra deshecha');
    if (r2 !== FAIL) { m.close(); render(); }
  });
}

/** Gasto del banco que corresponde al ticket (mismo importe, ±4 días). */
function gastoDelTicket(fecha, total, tienda) {
  if (!total || !fecha) return null;
  const c = (S.movimientos || []).filter(m => m.tipo === 'gasto' && Math.abs(-num(m.importe) - total) < 0.06 && Math.abs(diasEntre(m.fecha, fecha)) <= 4);
  return c.sort((a, b) => (tienda && normText(b.concepto).includes(normText(tienda)) ? 1 : 0) - (tienda && normText(a.concepto).includes(normText(tienda)) ? 1 : 0) || Math.abs(diasEntre(a.fecha, fecha)) - Math.abs(diasEntre(b.fecha, fecha)))[0] || null;
}

/* ---------- Cálculos ---------- */
const dspActivos = () => (S.despensa || []).filter(x => (x.estado || 'activo') === 'activo');
const precioUnidad = x => num(x.cantidad_inicial) > 0 && x.precio != null ? num(x.precio) / num(x.cantidad_inicial) : (x.precio != null ? num(x.precio) : 0);
const valorRestante = x => round2(precioUnidad(x) * num(x.cantidad));
function estadoCaducidad(x) {
  const d = diasHasta(x.caduca);
  if (d === null) return { k: 'sin', d, txt: 'Sin fecha', cls: '' };
  if (d < 0) return { k: 'caducado', d, txt: d === -1 ? 'Caducó ayer' : `Caducó hace ${-d} días`, cls: 'dsp-rojo' };
  if (d === 0) return { k: 'hoy', d, txt: 'Caduca hoy', cls: 'dsp-rojo' };
  if (d === 1) return { k: 'pronto', d, txt: 'Caduca mañana', cls: 'dsp-ambar' };
  if (d <= dspPronto()) return { k: 'pronto', d, txt: `Caduca en ${d} días`, cls: 'dsp-ambar' };
  if (d <= 7) return { k: 'semana', d, txt: `En ${d} días`, cls: '' };
  return { k: 'luego', d, txt: d > 60 ? `En ${Math.round(d / 30.4)} meses` : `En ${d} días`, cls: 'dsp-verde' };
}
/** Comida tirada y aprovechada en un mes (AAAA-MM), en euros. */
function resumenMesDsp(ym) {
  const fin = (S.despensa || []).filter(x => x.fecha_fin && ymOf(x.fecha_fin) === ym);
  const tir = fin.filter(x => x.estado === 'tirado'), con = fin.filter(x => x.estado === 'consumido');
  const tirado = round2(sum(tir, x => num(x.valor_tirado))), usado = round2(sum(con, x => num(x.precio)));
  return { tirado, nTir: tir.length, usado, nCon: con.length, pct: tirado + usado > 0 ? usado / (tirado + usado) : null };
}
const resumenDespensa = ubi => {
  const A = dspActivos().filter(x => !ubi || x.ubicacion === ubi), est = A.map(estadoCaducidad);
  return { n: A.length, pronto: est.filter(e => e.k === 'hoy' || e.k === 'pronto').length, caducados: est.filter(e => e.k === 'caducado').length, valor: round2(sum(A, valorRestante)) };
};

/* ---------- Pantalla ---------- */
function filaDsp(x) {
  const e = estadoCaducidad(x), u = DSP_UBI[x.ubicacion] || DSP_UBI.despensa, emo = estimarProducto(x.nombre).emoji;
  const cant = num(x.cantidad) !== 1 ? `<span class="dsp-cant">×${fmtNum(num(x.cantidad), num(x.cantidad) % 1 ? 1 : 0)}</span>` : '';
  return `<div class="dsp-it ${e.cls}">
    ${fotoHTML(x, emo)}
    <div class="dsp-m"><b>${esc(x.nombre)}${cant}</b>
      <small>${u[0]} ${u[1]}${x.tienda ? ` · ${esc(x.tienda)}` : ''}${x.fecha_compra ? ` · comprado ${fmtDateShort(x.fecha_compra)}` : ''}</small></div>
    <div class="dsp-cad"><b>${e.txt}</b><small>${x.caduca ? `${x.caduca_estimada === false ? '' : '≈ '}${fmtDateShort(x.caduca)}` : ''}</small></div>
    <div class="dsp-acc">
      ${num(x.cantidad) > 1 ? `<button class="mini" data-action="dsp-usar" data-id="${x.id}" title="Usar uno">−1</button>` : ''}
      <button class="mini dsp-ok" data-action="dsp-gastar" data-id="${x.id}" title="Gastar: elige cuántas unidades">✓</button>
      <button class="mini dsp-tir" data-action="dsp-tirar" data-id="${x.id}" title="Tirado a la basura">🗑</button>
      <button class="mini" data-action="dsp-mas" data-id="${x.id}" title="Más opciones" aria-label="Más opciones">⋯</button>
    </div></div>`;
}
function renderDespensa(tab = 'frigo') {
  const el = $('#tab-' + tab); if (!el) return;
  const ubi = DSP_TABS[tab], [tit, sub] = DSP_TXT[tab], [emoU] = DSP_UBI[ubi];
  if (!despensaOk()) { el.innerHTML = `<div class="section-head"><div><h2>${tit}</h2></div></div><div class="banner amber">Para usar el frigorífico, ejecuta entero <code>sql/esquema_completo.sql</code> en Supabase → SQL Editor (bloque 17) y recarga.</div>`; return; }
  const F = S.dspF || (S.dspF = { ver: 'todo', ubi: '', q: '' });
  const A = dspActivos().filter(x => x.ubicacion === ubi), R = resumenDespensa(ubi), hoyYM = ymOf(todayISO()), M = resumenMesDsp(hoyYM), Mprev = resumenMesDsp(addMonths(hoyYM, -1));
  const q = normText(F.q || '');
  let L = A.filter(x => (!q || normText(x.nombre + ' ' + (x.original || '')).includes(q)));
  if (F.ver === 'pronto') L = L.filter(x => { const e = estadoCaducidad(x); return e.k === 'hoy' || e.k === 'pronto'; });
  if (F.ver === 'caducado') L = L.filter(x => estadoCaducidad(x).k === 'caducado');
  L.sort((a, b) => String(a.caduca || '9999').localeCompare(String(b.caduca || '9999')) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const grupos = [['caducado', 'Caducado: revísalo antes de tirarlo'], ['hoy', 'Hoy'], ['pronto', `Próximos ${dspPronto()} días: cómelo primero`], ['semana', 'Esta semana'], ['luego', 'Más adelante'], ['sin', 'Sin fecha']];
  const porGrupo = k => L.filter(x => estadoCaducidad(x).k === k);
  const urg = A.filter(x => ['hoy', 'pronto'].includes(estadoCaducidad(x).k));
  const chip = (k, l, n) => `<button class="${F.ver === k ? 'active' : ''}" data-action="dsp-ver" data-v="${k}">${l}${n ? ` <span class="dsp-n">${n}</span>` : ''}</button>`;
  const chipU = (k, l) => `<button class="${F.ubi === k ? 'active' : ''}" data-action="dsp-ubi" data-v="${k}">${l}</button>`;
  const hist = (() => { const ms = []; for (let i = 5; i >= 0; i--) { const ym = addMonths(hoyYM, -i); ms.push({ ym, ...resumenMesDsp(ym) }); } return ms; })();
  const maxT = Math.max(1, ...hist.map(h => h.tirado));
  const topTir = (() => { const g = {}; for (const x of (S.despensa || []).filter(x => x.estado === 'tirado')) { const k = nombreLegible(x.nombre); g[k] = g[k] || { n: 0, v: 0 }; g[k].n++; g[k].v += num(x.valor_tirado); } return Object.entries(g).sort((a, b) => b[1].v - a[1].v || b[1].n - a[1].n).slice(0, 5); })();

  S.ultimaInv = tab;
  const nSitio = u => dspActivos().filter(x => x.ubicacion === u).length;
  el.innerHTML = `<div class="inv-seg">${Object.entries(DSP_TABS).map(([t, u]) => `<button class="${t === tab ? 'on' : ''}" data-action="tab" data-tab="${t}"><span class="inv-ic">${icono({ nevera: 'nevera', congelador: 'snow', despensa: 'tarro' }[u])}</span><b>${DSP_TXT[t][0]}</b><small>${nSitio(u)}</small></button>`).join('')}</div>
    <div class="section-head"><div><h2>${tit}</h2><div class="sub">${sub}</div></div>
      <div class="btn-row"><button class="btn primary" data-action="dsp-scan">${icono('camara')} Foto al ticket</button><button class="btn" data-action="dsp-new" data-ubi="${ubi}">${icono('plus')} A mano</button></div></div>
    <div class="iv-stats dsp-stats">
      <div><span>En casa</span><b>${R.n}</b><small>${R.valor > 0 ? `${fmtEUR(R.valor, 0)} en comida` : 'productos'}</small></div>
      <div class="${R.pronto ? 'dsp-s-amb' : ''}"><span>Caduca pronto</span><b>${R.pronto}</b><small>hoy y próximos ${dspPronto()} días</small></div>
      <div class="${R.caducados ? 'dsp-s-roj' : ''}"><span>Caducado</span><b>${R.caducados}</b><small>${R.caducados ? 'revisa si sigue bien' : 'nada pasado'}</small></div>
      <div><span>Tirado en ${MESES[+hoyYM.slice(5) - 1]}</span><b class="${M.tirado > 0 ? 'neg' : 'pos'}">${fmtEUR(M.tirado, 2)}</b><small>${M.nTir ? `${M.nTir} producto${M.nTir === 1 ? '' : 's'}` : 'nada tirado'}${Mprev.tirado > 0 ? ` · ${fmtEUR(Mprev.tirado, 0)} el mes pasado` : ''}</small></div>
    </div>
    ${urg.length ? `<div class="card dsp-urg"><div class="card-head"><h3>⏰ Cómelo primero</h3><span class="sub">${urg.length} producto${urg.length === 1 ? '' : 's'} caduca${urg.length === 1 ? '' : 'n'} en ${dspPronto()} días o menos</span></div>
      <div class="dsp-urg-l">${urg.slice(0, 8).map(x => `<span>${estimarProducto(x.nombre).emoji} ${esc(x.nombre)} <small>${estadoCaducidad(x).txt.replace('Caduca ', '')}</small></span>`).join('')}</div>
      <div class="btn-row" style="margin-top:10px"><button class="btn sm primary" data-action="dsp-recetas">🍳 ¿Qué cocino con esto?</button></div></div>` : ''}
    <div class="dsp-filtros">
      <div class="per-chips dsp-chips">${chip('todo', 'Todo', 0)}${chip('pronto', 'Caduca pronto', R.pronto)}${chip('caducado', 'Caducado', R.caducados)}</div>
      ${A.length > 5 ? `<input class="notas-q dsp-q" id="dsp-q" type="search" placeholder="Buscar: leche, pollo, yogur…" value="${esc(F.q || '')}">` : ''}
    </div>
    ${L.length ? grupos.map(([k, t]) => { const g = porGrupo(k); return g.length ? `<div class="card dsp-g dsp-g-${k}"><div class="card-head"><h3>${t}</h3><span class="sub">${g.length}</span></div><div class="dsp-list">${g.map(filaDsp).join('')}</div></div>` : ''; }).join('')
      : `<div class="card"><div class="empty">${A.length ? 'Nada con ese filtro. ✓' : `Aún no hay nada apuntado.<br><br>Toca <b>📷 Escanear ticket</b> después de la compra: con el <b>ticket digital en PDF</b> de Mercadona (app o email) se lee solo; también vale una foto del ticket de papel. Revisas la lista, ajustas alguna fecha si quieres y listo.<br><br><span class="small">Cuando os comáis algo, toca ✓. Si se tira, 🗑: así veréis cuánto dinero se va a la basura cada mes.</span>`}</div></div>`}
    ${tab === 'frigo' && hist.some(h => h.tirado + h.usado > 0) ? `<details class="card dsp-hist" ${S.dspHist ? 'open' : ''}><summary><b>Comida tirada · últimos 6 meses</b> <span class="muted">${fmtEUR(sum(hist, 'tirado'), 0)}</span></summary>
      <div class="dsp-bars">${hist.map(h => `<div class="dsp-bar"><span class="dsp-bv">${h.tirado > 0 ? fmtEUR(h.tirado, 0) : '0'}</span><i style="height:${Math.max(2, h.tirado / maxT * 70).toFixed(0)}px"></i><span>${ymLabel(h.ym, true).split(' ')[0]}</span>${h.pct != null ? `<small>${fmtPct(h.pct, 0)} aprov.</small>` : '<small>&nbsp;</small>'}</div>`).join('')}</div>
      ${topTir.length ? `<div class="dsp-top"><div class="small muted">Lo que más tiráis</div>${topTir.map(([n, o]) => `<div><span>${esc(n)}</span><b>${o.n}× · ${fmtEUR(o.v, 2)}</b></div>`).join('')}</div>` : ''}
      <p class="small muted">«Aprov.»: de lo que se acabó ese mes, qué parte (en €) os comisteis en vez de tirarla.</p></details>` : ''}`;
  const inp = el.querySelector('#dsp-q');
  if (inp) inp.addEventListener('input', () => { F.q = inp.value; const pos = inp.selectionStart; renderDespensa(tab); const i2 = el.querySelector('#dsp-q'); if (i2) { i2.focus(); i2.setSelectionRange(pos, pos); } });
  pintarFotos(el);
  const det = el.querySelector('.dsp-hist'); if (det) det.addEventListener('toggle', () => { S.dspHist = det.open; });
}
for (const t of Object.keys(DSP_TABS)) Views[t] = () => renderDespensa(t);

/** Tarjeta pequeña para Inicio: qué caduca pronto y cuánto se ha tirado este mes. */
function renderDespensaCard() {
  if (!despensaOk() || !(S.despensa || []).length) return '';
  const R = resumenDespensa(), M = resumenMesDsp(ymOf(todayISO()));
  const urg = dspActivos().filter(x => ['caducado', 'hoy', 'pronto'].includes(estadoCaducidad(x).k)).sort((a, b) => String(a.caduca).localeCompare(String(b.caduca)));
  return `<div class="card dsp-card clickable" data-action="tab" data-tab="frigo" role="button" tabindex="0"><div class="card-head"><h3>🧊 Frigorífico</h3><span class="sub">${R.n} en casa</span></div>
    ${urg.length ? `<div class="dsp-card-l">${urg.slice(0, 4).map(x => { const e = estadoCaducidad(x); return `<div class="${e.cls}"><span>${estimarProducto(x.nombre).emoji} ${esc(x.nombre)}</span><b>${e.txt.replace('Caduca ', '')}</b></div>`; }).join('')}
      ${urg.length > 4 ? `<div class="small muted">y ${urg.length - 4} más…</div>` : ''}</div>` : '<div class="small muted">Nada caduca en los próximos días ✓</div>'}
    <div class="dsp-card-f"><span>Tirado este mes</span><b class="${M.tirado > 0 ? 'neg' : 'pos'}">${fmtEUR(M.tirado, 2)}</b></div></div>`;
}

/* ---------- Escanear ticket ---------- */
Actions['dsp-scan'] = () => {
  if (!despensaOk()) { Actions.tab({ dataset: { tab: 'frigo' } }); return; }
  const cfg = claudeCfg();
  const m = modal(`<h3>Escanear ticket</h3>
    <p class="small muted" style="margin-top:4px">Se lee gratis en el móvil, se comprueba que las líneas suman el total y se reparte en frigorífico, congelador y despensa con su caducidad. Antes de guardar nada te enseño lo leído, con la foto de cada producto, para que lo confirmes.</p>
    <div class="small muted dsp-noia">💡 Lo más fiable y gratis: el <b>ticket digital en PDF</b> de Mercadona (app o email). Con foto, que salga el ticket entero, recto y con buena luz.</div>
    <div class="dsp-src">
      <label class="dsp-srcb dsp-srcb-main"><input type="file" accept="image/*" capture="environment" id="dsp-f-foto" hidden><span>📷</span><div><b>Hacer foto al ticket</b><small>Ticket entero, estirado y con luz</small></div></label>
      <label class="dsp-srcb"><input type="file" accept="application/pdf,.pdf" id="dsp-f-pdf" hidden><span>📄</span><div><b>Ticket digital (PDF)</b><small>El de la app o el email de Mercadona</small></div></label>
      <button type="button" class="dsp-srcb" id="dsp-f-txt"><span>📋</span><div><b>Pegar el texto</b><small>Copiado del email o de otra app</small></div></button>
    </div>
    <div id="dsp-prog" class="small muted" hidden></div>
    <details class="dsp-ia"><summary>${cfg.key ? '✨ Lectura con IA activada (de pago)' : '✨ Leer con IA (opcional y de pago)'}</summary>
      <p class="small muted">Con una clave de la API de Claude, el ticket lo lee la IA: entiende cualquier súper, pone nombres claros («Q. LONCHAS HAVARTI» → «Queso havarti en lonchas») y estima mejor la caducidad. No hace falta: sin ella todo es gratis. La API de Claude se paga aparte de tu suscripción (unos céntimos por ticket). La clave se guarda <b>solo en este dispositivo</b>, como la de Supabase.</p>
      <div class="form-grid"><div class="full"><label for="dsp-key">Clave de la API (console.anthropic.com)</label><input id="dsp-key" type="password" autocomplete="off" placeholder="sk-ant-…" value="${esc(cfg.key)}"></div>
      <div><label for="dsp-mod">Modelo</label><input id="dsp-mod" autocomplete="off" value="${esc(cfg.modelo)}"></div>
      <div class="dsp-ia-b"><button type="button" class="btn sm primary" id="dsp-key-ok">Guardar</button>${cfg.key ? '<button type="button" class="btn sm ghost" id="dsp-key-del">Quitar</button>' : ''}</div></div></details>`);
  m.el.classList.add('dsp-modal');
  const prog = m.el.querySelector('#dsp-prog');
  const aviso = t => { prog.hidden = !t; prog.innerHTML = t ? `<span class="spin"></span> ${t}` : ''; };
  const procesar = async (fn) => {
    m.el.querySelectorAll('.dsp-srcb').forEach(b => b.classList.add('off'));
    try {
      const leido = await fn(); m.close();
      const ref = ticketRef(leido), repetido = ref && (S.despensa || []).some(x => x.ticket === ref);
      if (leido.cuadra === undefined) leido.cuadra = cuadraTicket(leido);
      revisarTicket(leido);   // siempre se confirma antes de guardar
    }
    catch (e) { console.error(e); aviso(''); m.el.querySelectorAll('.dsp-srcb').forEach(b => b.classList.remove('off')); toast(e.message || String(e), 'err', 6000); }
  };
  const leerArchivo = async (file, tipo) => {
    if (claudeCfg().key) {
      aviso('Leyendo el ticket con IA…');
      try { return await leerConClaude(file, aviso); } catch (e) { console.warn(e); toast('La IA no pudo leerlo (' + (e.message || e) + '). Probando sin IA…', 'warn', 5000); }
    }
    if (tipo === 'pdf') { aviso('Leyendo el PDF…'); return parseTicketTexto(await textoDePdf(file)); }
    aviso('Leyendo la foto en el móvil (puede tardar 20-40 s la primera vez)…');
    const t = await textoDeFoto(file, p => aviso(`Leyendo la foto… ${p} %`));
    return { ...parseTicketTexto(t), ocr: true };
  };
  m.el.querySelector('#dsp-f-pdf').addEventListener('change', e => { const f = e.target.files[0]; if (f) procesar(() => leerArchivo(f, 'pdf')); });
  m.el.querySelector('#dsp-f-foto').addEventListener('change', e => { const f = e.target.files[0]; if (f) procesar(() => leerArchivo(f, 'foto')); });
  m.el.querySelector('#dsp-f-txt').addEventListener('click', () => {
    m.close();
    const m2 = modal(`<h3>Pegar el ticket</h3><textarea id="dsp-txt" rows="10" style="width:100%" placeholder="Pega aquí el texto del ticket (una línea por producto)…"></textarea>
      <div class="actions"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" id="dsp-txt-ok">Leer</button></div>`);
    m2.el.querySelector('[data-close]').addEventListener('click', m2.close);
    m2.el.querySelector('#dsp-txt-ok').addEventListener('click', () => { const t = m2.el.querySelector('#dsp-txt').value; m2.close(); revisarTicket(parseTicketTexto(t)); });
  });
  m.el.querySelector('#dsp-key-ok').addEventListener('click', () => {
    const k = m.el.querySelector('#dsp-key').value.trim(), mo = m.el.querySelector('#dsp-mod').value.trim();
    try { if (k) localStorage.setItem('pf_claude_key', k); else localStorage.removeItem('pf_claude_key'); if (mo) localStorage.setItem('pf_claude_modelo', mo); } catch (e) {}
    toast(k ? 'Lectura con IA activada en este dispositivo ✓' : 'Clave quitada', 'ok'); m.el.querySelector('.dsp-ia summary').textContent = k ? '✨ Lectura con IA activada (de pago)' : '✨ Leer con IA (opcional y de pago)';
  });
  const del = m.el.querySelector('#dsp-key-del');
  if (del) del.addEventListener('click', () => { try { localStorage.removeItem('pf_claude_key'); } catch (e) {} m.el.querySelector('#dsp-key').value = ''; toast('Clave quitada de este dispositivo', 'ok'); });
};

/** Lista para revisar lo leído antes de guardarlo. */
function revisarTicket(leido) {
  const filas = filasRevision(leido);
  if (!filas.length) { toast(leido.ocr ? 'No se ha podido leer ningún producto de la foto. Prueba con más luz, con el ticket recto, o con el PDF del ticket digital.' : 'No se ha encontrado ningún producto en el ticket.', 'warn', 7000); return; }
  const fecha = leido.fecha || todayISO(), tienda = leido.tienda || '', total = leido.total, mov = gastoDelTicket(fecha, total, tienda);
  const ref = [tienda, fecha, total != null ? total.toFixed(2) : ''].join('|');
  const repetido = total != null && (S.despensa || []).some(x => x.ticket === ref);
  const sumaLeida = round2(sum(filas, f => num(f.precio)));
  const opU = sel => Object.entries(DSP_UBI).map(([k, [e, l]]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${e} ${l}</option>`).join('');
  const fila = (f, i) => `<div class="dsp-rv ${f.incl ? '' : 'off'}" data-i="${i}">
      <label class="dsp-rv-c"><input type="checkbox" class="rv-incl" ${f.incl ? 'checked' : ''} aria-label="Incluir"></label>
      ${fotoHTML({ ...f, tienda }, f.emoji, true)}
      <div class="dsp-rv-m"><input class="rv-nom" value="${esc(f.nombre)}" aria-label="Nombre">
        <small>${f.original && f.original !== f.nombre ? esc(f.original) + ' · ' : ''}${f.precio != null ? fmtEUR(f.precio) : ''}${f.peso ? ' · ' + esc(f.peso) : ''}${f.envases && f.cantidad !== f.envases ? ` · ${fmtU(f.envases)} envase${f.envases === 1 ? '' : 's'} × ${fmtU(f.cantidad / f.envases)} ud` : ''}${f.comida ? '' : ' · <b>no es comida</b>'}</small></div>
      <div class="dsp-rv-d">
        <input class="rv-cant" inputmode="decimal" value="${esc(numInput(f.cantidad))}" aria-label="Unidades" title="Unidades (por ejemplo, 6 yogures)">
        <select class="rv-ubi" aria-label="Dónde se guarda">${opU(f.ubicacion)}</select>
        <input class="rv-cad" type="date" value="${f.caduca}" aria-label="Caduca"></div></div>`;
  const m = modal(`<h3>¿Es correcto lo leído?</h3>
    <div class="small muted" style="margin:-4px 0 8px">Mira cada producto con su foto. Corrige o desmarca lo que no esté bien y confirma. No se guarda nada hasta que confirmes.</div>
    ${cuadraTicket(leido) ? `<div class="banner green dsp-cuadra">✓ Las líneas suman exactamente el total del ticket (${fmtEUR(total)}).</div>` : ''}
    ${leido.ia && !leido.cuadra && leido.total != null ? '<div class="banner amber">La IA no ha conseguido que las líneas sumen el total del ticket: revisa precios y que no falte nada antes de guardar.</div>' : ''}
    <div class="dsp-rv-h">${tienda ? `<b>${esc(tienda)}</b> · ` : ''}${fmtDate(fecha)}${total != null ? ` · total <b>${fmtEUR(total)}</b>` : ''}${leido.ia ? ' · ✨ leído con IA' : leido.ocr ? ' · leído de la foto' : ''}</div>
    ${repetido ? '<div class="banner amber">Este ticket ya se había metido en el frigorífico. Si lo guardas otra vez, los productos saldrán repetidos.</div>' : ''}
    ${leido.ocr ? '<div class="banner blue">Leído de la foto: revisa los nombres, puede haber letras cambiadas o alguna línea de menos.</div>' : ''}
    ${total != null && sumaLeida > 0 && Math.abs(sumaLeida - total) > 0.1 ? `<div class="small muted" style="margin-bottom:8px">Lo leído suma ${fmtEUR(sumaLeida)} de ${fmtEUR(total)}: puede faltar alguna línea (añádela luego a mano).</div>` : ''}
    ${mov ? `<label class="chk dsp-mov"><input type="checkbox" id="rv-mov" checked> Vincular con el gasto del banco «${esc(mov.concepto || '—')}» del ${fmtDate(mov.fecha)} (${fmtEUR(-num(mov.importe))})</label>` : ''}
    <div class="small muted dsp-rv-ayuda">Fechas aproximadas según el tipo de producto. Cámbialas si el envase dice otra cosa. Lo gris no se guarda (limpieza, higiene, bolsas…).</div>
    <div class="dsp-rv-l">${filas.map(fila).join('')}</div>
    <div class="actions"><button class="btn ghost" data-close>Cancelar</button><button class="btn primary" id="rv-ok">Confirmar y guardar ${filas.filter(f => f.incl).length} productos</button></div>`);
  m.el.classList.add('dsp-modal', 'dsp-rv-modal');
  pintarFotos(m.el);
  const btn = m.el.querySelector('#rv-ok');
  const contar = () => { const n = m.el.querySelectorAll('.rv-incl:checked').length; btn.textContent = `Confirmar y guardar ${n} producto${n === 1 ? '' : 's'}`; btn.disabled = !n; };
  m.el.querySelector('[data-close]').addEventListener('click', m.close);
  m.el.addEventListener('change', e => {
    const r = e.target.closest('.dsp-rv'); if (!r) return; const f = filas[+r.dataset.i];
    if (e.target.classList.contains('rv-incl')) { r.classList.toggle('off', !e.target.checked); contar(); }
    if (e.target.classList.contains('rv-ubi')) {   // al cambiar de sitio, se recalcula la fecha (congelar alarga)
      const est = estimarProducto(r.querySelector('.rv-nom').value); r.querySelector('.rv-cad').value = addDiasDsp(fecha, Math.max(1, diasPorUbicacion({ ...est, ubicacion: f.ubicacion }, e.target.value)));
    }
  });
  btn.addEventListener('click', async () => {
    const autor = typeof Auth !== 'undefined' && Auth.user ? Auth.user.email : null, vincular = mov && m.el.querySelector('#rv-mov') && m.el.querySelector('#rv-mov').checked;
    const rows = [...m.el.querySelectorAll('.dsp-rv')].filter(r => r.querySelector('.rv-incl').checked).map(r => {
      const f = filas[+r.dataset.i], cant = num(r.querySelector('.rv-cant').value) || 1, cad = r.querySelector('.rv-cad').value || null;
      return { nombre: r.querySelector('.rv-nom').value.trim() || f.nombre, original: f.original || null, cantidad: cant, cantidad_inicial: cant, ubicacion: r.querySelector('.rv-ubi').value,
        categoria: estimarProducto(r.querySelector('.rv-nom').value).categoria, caduca: cad, caduca_estimada: cad === f.caduca, fecha_compra: fecha, precio: f.precio != null ? round2(f.precio) : null,
        tienda: tienda || null, ticket: total != null ? ref : null, movimiento_id: vincular ? mov.id : null, estado: 'activo', autor };
    });
    // Precios: se aprenden de TODAS las líneas del ticket (también lo que no va a la nevera). La foto no se guarda nunca.
    const todas = [...m.el.querySelectorAll('.dsp-rv')].map(r => { const f = filas[+r.dataset.i]; return { nombre: r.querySelector('.rv-nom').value.trim() || f.nombre, original: f.original, cantidad: num(r.querySelector('.rv-cant').value) || f.cantidad || 1, precio: f.precio, peso: f.peso }; });
    if (typeof aprenderPreciosTicket === 'function') aprenderPreciosTicket(todas, fecha).catch(e => console.warn('precios', e));
    const r = await withSaving(btn, async () => { await DB.insert('despensa', rows); await reloadTable('despensa'); }, `${rows.length} producto${rows.length === 1 ? '' : 's'} al frigorífico ✓`);
    if (r !== FAIL) { m.close(); S.dspF = { ver: 'todo', ubi: '', q: '' }; if (!DSP_TABS[S.tab]) Actions.tab({ dataset: { tab: 'frigo' } }); else render(); }
  });
}

/* ---------- Acciones sobre los productos ---------- */
const dspById = id => (S.despensa || []).find(x => x.id === id);
async function dspGuardar(id, patch, msg) { await withSaving(null, async () => { await DB.update('despensa', id, patch); await reloadTable('despensa'); }, msg); render(); }
const FIELDS_DSP = [
  { name: 'nombre', label: 'Producto', required: true, full: true, ph: 'p. ej. Pechuga de pollo' },
  { name: 'cantidad', label: 'Cantidad', type: 'number', ph: '1' },
  { name: 'ubicacion', label: 'Dónde está', type: 'select', options: Object.entries(DSP_UBI).map(([k, [e, l]]) => ({ v: k, l: `${e} ${l}` })) },
  { name: 'caduca', label: 'Caduca', type: 'date', hint: 'Si lo dejas vacío se calcula según el tipo de producto' },
  { name: 'precio', label: 'Precio (€, opcional)', type: 'number', hint: 'Para saber cuánto se tira' },
  { name: 'fecha_compra', label: 'Comprado el', type: 'date' }
];
async function guardarDspManual(id, v) {
  const est = estimarProducto(v.nombre), ubi = v.ubicacion || est.ubicacion || 'despensa', compra = v.fecha_compra || todayISO();
  const cant = num(v.cantidad) || 1, cad = v.caduca || addDiasDsp(compra, Math.max(1, diasPorUbicacion(est, ubi)));
  const prev = id ? dspById(id) : null;
  const row = { nombre: v.nombre, cantidad: cant, ubicacion: ubi, categoria: est.categoria, caduca: cad, caduca_estimada: !v.caduca || (prev && prev.caduca === v.caduca && prev.caduca_estimada !== false),
    precio: v.precio, fecha_compra: compra };
  if (id) { if (!prev || num(prev.cantidad_inicial) < cant) row.cantidad_inicial = cant; await DB.update('despensa', id, row); }
  else await DB.insert('despensa', [{ ...row, cantidad_inicial: cant, estado: 'activo', autor: typeof Auth !== 'undefined' && Auth.user ? Auth.user.email : null }]);
  await reloadTable('despensa');
}
/** Tira n unidades: queda una fila «tirado» con su valor (para el total de comida tirada) y la original baja. */
async function tirarDsp(x, n) {
  const hoy = todayISO(), valor = round2(precioUnidad(x) * n);
  if (n >= num(x.cantidad) - 0.001) await DB.update('despensa', x.id, { estado: 'tirado', fecha_fin: hoy, valor_tirado: valor });
  else {
    await DB.insert('despensa', [{ nombre: x.nombre, original: x.original || null, cantidad: n, cantidad_inicial: n, ubicacion: x.ubicacion, categoria: x.categoria || null, caduca: x.caduca, caduca_estimada: x.caduca_estimada,
      fecha_compra: x.fecha_compra || null, precio: x.precio != null ? round2(precioUnidad(x) * n) : null, tienda: x.tienda || null, estado: 'tirado', fecha_fin: hoy, valor_tirado: valor, autor: x.autor || null }]);
    const resto = round2(num(x.cantidad) - n), patch = { cantidad: resto, cantidad_inicial: round2(num(x.cantidad_inicial) - n) };
    if (x.precio != null) patch.precio = round2(precioUnidad(x) * patch.cantidad_inicial);
    await DB.update('despensa', x.id, patch);
  }
  await reloadTable('despensa');
  return valor;
}
Object.assign(Actions, {
  'dsp-ver': el => { (S.dspF || (S.dspF = { ver: 'todo', ubi: '', q: '' })).ver = el.dataset.v; render(); },
  'dsp-ubi': el => { (S.dspF || (S.dspF = { ver: 'todo', ubi: '', q: '' })).ubi = el.dataset.v; render(); },
  'dsp-new': el => openForm({ title: 'Añadir a mano', fields: FIELDS_DSP, values: { cantidad: 1, ubicacion: (el && el.dataset && el.dataset.ubi) || DSP_TABS[S.tab] || 'nevera', fecha_compra: todayISO() }, submitLabel: 'Añadir',
    onSubmit: v => guardarDspManual(null, v),
    onMount: form => { const n = form.elements.nombre, u = form.elements.ubicacion; n.addEventListener('change', () => { const e = estimarProducto(n.value); if (e.ubicacion) u.value = e.ubicacion; }); } }),
  'dsp-edit': el => { const x = dspById(el.dataset.id); if (x) openForm({ title: 'Editar producto', fields: FIELDS_DSP, values: x, onSubmit: v => guardarDspManual(x.id, v) }); },
  'dsp-usar': async el => { const x = dspById(el.dataset.id); if (!x) return; const resto = round2(num(x.cantidad) - 1);
    await dspGuardar(x.id, resto > 0.001 ? { cantidad: resto } : { cantidad: 0, estado: 'consumido', fecha_fin: todayISO() }, resto > 0.001 ? `Quedan ${fmtNum(resto, resto % 1 ? 1 : 0)}` : `${x.nombre}: gastado ✓`); },
  'dsp-fin': async el => { const x = dspById(el.dataset.id); if (!x) return; await dspGuardar(x.id, { estado: 'consumido', fecha_fin: todayISO() }, `${x.nombre}: aprovechado ✓`); },
  'dsp-tirar': async el => {
    const x = dspById(el.dataset.id); if (!x) return; const c = num(x.cantidad);
    const confirmar = async n => { const r = await withSaving(null, () => tirarDsp(x, n)); if (r !== FAIL) { toast(r > 0 ? `Apuntado: ${fmtEUR(r)} a la basura 😕` : 'Apuntado como tirado', 'warn', 3500); render(); } };
    if (c <= 1) return confirmar(c || 1);
    elegirUnidades(x, 'tirar', confirmar);
  },
  'dsp-gastar': el => { const x = dspById(el.dataset.id); if (x) elegirUnidades(x, 'gastar', n => gastarDsp(x, n)); },
  'dsp-mas': el => {
    const x = dspById(el.dataset.id); if (!x) return; const e = estadoCaducidad(x), est = estimarProducto(x.nombre);
    const mov = x.movimiento_id ? (S.movimientos || []).find(mm => mm.id === x.movimiento_id) : null;
    const m = modal(`<h3>${est.emoji} ${esc(x.nombre)}</h3>
      <p class="small muted">${e.txt}${x.caduca ? ` (${x.caduca_estimada === false ? '' : '≈ '}${fmtDate(x.caduca)})` : ''}${x.precio != null ? ` · ${fmtEUR(num(x.precio))}${num(x.cantidad_inicial) > 1 ? ` las ${fmtNum(num(x.cantidad_inicial), 0)}` : ''}` : ''}${x.original && x.original !== x.nombre ? `<br>En el ticket: ${esc(x.original)}` : ''}${mov ? `<br>Compra: ${esc(mov.concepto || '')} del ${fmtDate(mov.fecha)}` : ''}</p>
      <div class="dsp-mas">
        ${x.ubicacion !== 'congelador' ? '<button class="btn" data-o="congelar">❄️ Congelar (≈ 3 meses más)</button>' : '<button class="btn" data-o="descongelar">🧊 Descongelar a la nevera (1-2 días)</button>'}
        <button class="btn" data-o="d2">⏳ Aguanta 2 días más</button>
        <button class="btn" data-o="edit">✎ Editar</button>
        <button class="btn ghost" data-o="del">🗑 Borrar (apuntado por error)</button>
      </div>`);
    m.el.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-o]'); if (!b) return; const o = b.dataset.o; m.close();
      if (o === 'congelar') return dspGuardar(x.id, { ubicacion: 'congelador', caduca: addDiasDsp(todayISO(), 90), caduca_estimada: true }, `${x.nombre} al congelador ❄️`);
      if (o === 'descongelar') return dspGuardar(x.id, { ubicacion: 'nevera', caduca: addDiasDsp(todayISO(), 2), caduca_estimada: true }, `${x.nombre} a la nevera: cómelo en 1-2 días`);
      if (o === 'd2') return dspGuardar(x.id, { caduca: addDiasDsp(x.caduca && x.caduca > todayISO() ? x.caduca : todayISO(), 2), caduca_estimada: true }, 'Fecha cambiada ✓');
      if (o === 'edit') return Actions['dsp-edit']({ dataset: { id: x.id } });
      if (o === 'del' && await confirmDlg(`¿Borrar <b>${esc(x.nombre)}</b>? No cuenta como tirado: es para lo que se apuntó por error.`, 'Borrar')) {
        await withSaving(null, async () => { await DB.remove('despensa', x.id); await reloadTable('despensa'); }, 'Borrado'); render();
      }
    });
  },
  'dsp-recetas': async () => {
    const urg = dspActivos().filter(x => ['caducado', 'hoy', 'pronto'].includes(estadoCaducidad(x).k)).map(x => `${x.nombre} (${estadoCaducidad(x).txt.toLowerCase()})`);
    const resto = dspActivos().filter(x => !['caducado', 'hoy', 'pronto'].includes(estadoCaducidad(x).k)).map(x => x.nombre).slice(0, 60);
    const prompt = `Tengo en casa estos productos que caducan pronto:\n- ${urg.join('\n- ')}\n\nY además: ${resto.join(', ') || 'lo básico de despensa'}.\n\nDame 3 ideas de comidas fáciles (30 min como mucho), de estilo mediterráneo, para aprovechar primero lo que caduca. Para cada una: ingredientes que uso de mi lista, lo que me faltaría y los pasos en pocas líneas.`;
    if (!claudeCfg().key) {
      try { await navigator.clipboard.writeText(prompt); toast('Copiado ✓ Pégalo en Claude para que te dé ideas', 'ok', 5000); }
      catch (e) { const m = modal(`<h3>Pregúntale a Claude</h3><p class="small muted">Copia esto y pégalo en Claude:</p><textarea rows="10" style="width:100%">${esc(prompt)}</textarea>`); m.el.querySelector('textarea').select(); }
      return;
    }
    const m = modal(`<h3>🍳 ¿Qué cocino?</h3><div id="dsp-rec" class="dsp-rec"><span class="spin"></span> Pensando recetas con lo que caduca…</div>`);
    try { const t = await preguntarClaude([{ type: 'text', text: prompt }], 1500); const box = m.el.querySelector('#dsp-rec'); if (box) box.innerHTML = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); }
    catch (e) { const box = m.el.querySelector('#dsp-rec'); if (box) box.textContent = e.message || String(e); }
  }
});

/* =====================================================================
   FOTO DE CADA PRODUCTO (de internet, gratis)
   Se busca en Open Food Facts, la base de datos abierta de alimentos,
   que tiene fotos de muchos productos de Mercadona (Hacendado…) y de
   otros súper. Primero entre los productos de la tienda del ticket y,
   si no, en todos. Se guarda en el dispositivo para no buscar dos veces.
   Tocar la foto la amplía y deja buscar el producto en la web de Mercadona.
   ===================================================================== */
const FOTO_KEY = 'pf_dsp_fotos';
let _fotos = null;
const fotosCache = () => _fotos || (_fotos = (() => { try { return JSON.parse(localStorage.getItem(FOTO_KEY) || '{}'); } catch (e) { return {}; } })());
const guardarFotos = () => { try { const c = fotosCache(), ks = Object.keys(c); if (ks.length > 500) ks.slice(0, ks.length - 500).forEach(k => delete c[k]); localStorage.setItem(FOTO_KEY, JSON.stringify(c)); } catch (e) { /* sin almacenamiento */ } };
const claveFoto = x => dspNorm(x.nombre || x.original || '');
const tiendaDe = x => dspNorm(x.tienda || (x.ticket || '').split('|')[0] || 'mercadona').split(' ')[0] || 'mercadona';

async function buscarEnOFF(q, tienda) {
  const u = new URL('https://es.openfoodfacts.org/cgi/search.pl');
  const p = { search_terms: q, search_simple: 1, action: 'process', json: 1, page_size: 6, fields: 'product_name,image_front_small_url,image_front_url,code,brands,stores' };
  if (tienda) Object.assign(p, { tagtype_0: 'stores', tag_contains_0: 'contains', tag_0: tienda });
  for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v);
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(u, { signal: ctl.signal }); if (!r.ok) return null;
    const j = await r.json(), hit = (j.products || []).find(x => x.image_front_small_url || x.image_front_url);
    return hit ? { img: hit.image_front_small_url || hit.image_front_url, big: hit.image_front_url || hit.image_front_small_url, n: hit.product_name || q, marca: hit.brands || '', url: `https://es.openfoodfacts.org/producto/${hit.code}` } : null;
  } catch (e) { return null; } finally { clearTimeout(t); }
}
const _fPend = {};
function cargarFoto(x) {
  const k = claveFoto(x), c = fotosCache();
  if (!k) return Promise.resolve(null);
  if (k in c) return Promise.resolve(c[k] || null);
  if (_fPend[k]) return _fPend[k];
  const tienda = tiendaDe(x), q = String(x.nombre || x.original).trim();
  return (_fPend[k] = (async () => {
    let f = await buscarEnOFF(q, tienda);
    if (!f && x.original && x.original !== q) f = await buscarEnOFF(x.original, tienda);
    if (!f) f = await buscarEnOFF(q, null);
    c[k] = f || false; guardarFotos(); delete _fPend[k];
    return f;
  })());
}
/** Hueco de la foto: sale el emoji y, cuando llega la foto, la foto. */
function fotoHTML(x, emo, grande) {
  const f = fotosCache()[claveFoto(x)];
  return `<button type="button" class="dsp-foto ${grande ? 'g' : ''}" data-action="dsp-foto" data-n="${esc(x.nombre || '')}" data-o="${esc(x.original || '')}" data-t="${esc(x.tienda || '')}" aria-label="Ver foto">${f ? `<img src="${esc(f.img)}" alt="" loading="lazy">` : `<span>${emo || '🛒'}</span>`}</button>`;
}
/** Busca, de una en una, las fotos que falten en lo que se ve. */
let _fCola = Promise.resolve();
function pintarFotos(root) {
  const c = fotosCache();
  (root || document).querySelectorAll('.dsp-foto').forEach(el => {
    const x = { nombre: el.dataset.n, original: el.dataset.o, tienda: el.dataset.t }, k = claveFoto(x);
    if (k in c || el.dataset.busca) return;
    el.dataset.busca = '1'; el.classList.add('cargando');
    _fCola = _fCola.then(() => cargarFoto(x)).then(f => {
      document.querySelectorAll('.dsp-foto').forEach(e2 => { if (claveFoto({ nombre: e2.dataset.n, original: e2.dataset.o }) === k) { e2.classList.remove('cargando'); if (f) e2.innerHTML = `<img src="${esc(f.img)}" alt="" loading="lazy">`; } });
    });
  });
}
Actions['dsp-foto'] = async el => {
  const x = { nombre: el.dataset.n, original: el.dataset.o, tienda: el.dataset.t };
  const f = await cargarFoto(x), q = encodeURIComponent(x.nombre || x.original);
  const m = modal(`<h3>${esc(x.nombre || x.original)}</h3>${x.original && x.original !== x.nombre ? `<div class="small muted">En el ticket: ${esc(x.original)}</div>` : ''}
    ${f ? `<div class="dsp-foto-big"><img src="${esc(f.big)}" alt=""></div><div class="small muted">Foto de referencia: <b>${esc(f.n)}</b>${f.marca ? ` · ${esc(f.marca)}` : ''} (Open Food Facts). Puede no ser exactamente el mismo envase.</div>`
      : '<div class="empty">No he encontrado foto de este producto.</div>'}
    <div class="actions"><a class="btn" href="https://tienda.mercadona.es/search-results?query=${q}" target="_blank" rel="noopener">Buscar en Mercadona</a>${f ? `<a class="btn ghost" href="${esc(f.url)}" target="_blank" rel="noopener">Ficha</a>` : ''}<button class="btn primary" data-close>Cerrar</button></div>`);
  m.el.querySelector('[data-close]').addEventListener('click', m.close);
};

/* =====================================================================
   GASTAR O TIRAR UNIDADES
   «Gastar» pregunta cuántas unidades: de 6 yogures gastas 2 y quedan 4.
   Si el producto entró como 1 (un pack), se puede decir cuántas unidades
   trae el envase y se reparte el precio entre ellas.
   ===================================================================== */
const fmtU = n => fmtNum(n, n % 1 ? 1 : 0);
async function gastarDsp(x, n) {
  const resto = round2(num(x.cantidad) - n);
  await dspGuardar(x.id, resto > 0.001 ? { cantidad: resto } : { cantidad: 0, estado: 'consumido', fecha_fin: todayISO() },
    resto > 0.001 ? `${x.nombre}: gastad${n === 1 ? 'a 1' : `as ${fmtU(n)}`} · quedan ${fmtU(resto)}` : `${x.nombre}: gastado ✓`);
}
function elegirUnidades(x, modo, alElegir) {
  const tirar = modo === 'tirar';
  let total = num(x.cantidad) || 1, n = tirar ? 1 : Math.min(1, total);
  const m = modal(`<h3>${tirar ? '¿Cuántas tiras?' : '¿Cuántas has gastado?'}</h3>
    <div class="dsp-u-p">${fotoHTML(x, estimarProducto(x.nombre).emoji, true)}<div><b>${esc(x.nombre)}</b><small id="du-q"></small></div></div>
    <div class="dsp-u-st"><button type="button" class="dsp-u-b" data-d="-1" aria-label="Menos">−</button><div class="dsp-u-n"><b id="du-n"></b><small>unidades</small></div><button type="button" class="dsp-u-b" data-d="1" aria-label="Más">+</button></div>
    <div class="dsp-u-ch" id="du-ch"></div>
    <div id="du-res" class="small muted dsp-u-res"></div>
    <details class="dsp-u-env"><summary>¿El envase trae varias unidades?</summary>
      <p class="small muted">Si entró como ${fmtU(total)} y en realidad ${total === 1 ? 'es un pack' : 'son packs'} (por ejemplo, 6 yogures), dime cuántas unidades trae cada envase.</p>
      <div class="dsp-u-envf"><label>Unidades por envase <input type="number" id="du-env" min="2" max="48" inputmode="numeric" placeholder="6"></label><button type="button" class="btn sm" id="du-env-ok">Aplicar</button></div></details>
    <div class="actions"><button class="btn ghost" data-close>Cancelar</button><button class="btn ${tirar ? 'danger' : 'primary'}" id="du-ok"></button></div>`);
  m.el.classList.add('dsp-modal');
  const pinta = () => {
    n = Math.max(1, Math.min(total, n));
    m.el.querySelector('#du-n').textContent = fmtU(n);
    m.el.querySelector('#du-q').textContent = `Quedan ${fmtU(total)} · ${DSP_UBI[x.ubicacion] ? DSP_UBI[x.ubicacion][1] : ''}`;
    const r = round2(total - n);
    m.el.querySelector('#du-res').innerHTML = r > 0.001 ? `Después quedarán <b>${fmtU(r)}</b>` : `${tirar ? 'Se tira' : 'Se gasta'} <b>todo</b> y sale de la lista`;
    const op = [...new Set([1, 2, 3, 4, 6].filter(k => k < total).concat([total]))];
    m.el.querySelector('#du-ch').innerHTML = op.map(k => `<button type="button" class="${k === n ? 'on' : ''}" data-k="${k}">${k === total ? `Todo (${fmtU(k)})` : fmtU(k)}</button>`).join('');
    m.el.querySelector('#du-ok').textContent = `${tirar ? 'Tirar' : 'Gastar'} ${fmtU(n)}`;
    m.el.querySelectorAll('.dsp-u-b').forEach(b => { b.disabled = (+b.dataset.d < 0 && n <= 1) || (+b.dataset.d > 0 && n >= total); });
  };
  m.el.addEventListener('click', async e => {
    const b = e.target.closest('.dsp-u-b'); if (b) { n += +b.dataset.d; pinta(); return; }
    const k = e.target.closest('[data-k]'); if (k) { n = num(k.dataset.k); pinta(); return; }
    if (e.target.closest('[data-close]')) { m.close(); return; }
    if (e.target.id === 'du-env-ok') {
      const u = Math.round(num(m.el.querySelector('#du-env').value));
      if (!(u >= 2 && u <= 48)) { toast('Pon entre 2 y 48 unidades', 'warn'); return; }
      const nuevo = round2(total * u), ini = round2((num(x.cantidad_inicial) || total) * u);
      const r = await withSaving(e.target, async () => { await DB.update('despensa', x.id, { cantidad: nuevo, cantidad_inicial: ini }); await reloadTable('despensa'); }, `Ahora hay ${fmtU(nuevo)} unidades`);
      if (r !== FAIL) { x = dspById(x.id) || x; total = nuevo; m.el.querySelector('.dsp-u-env').open = false; pinta(); render(); }
      return;
    }
    if (e.target.id === 'du-ok') { m.close(); alElegir(n); }
  });
  pinta(); pintarFotos(m.el);
}
