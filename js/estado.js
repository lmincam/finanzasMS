'use strict';
/* =====================================================================
   ESTADO GLOBAL Y REGISTROS
   ---------------------------------------------------------------------
   Estado de la app (S), constantes de negocio y registros donde cada
   módulo da de alta su vista (Views), sus botones (Actions) y sus campos (Changes).
   Depende de: utilidades.js
   ===================================================================== */

const S = {
  cuentas: [], categorias: [], movimientos: [], inmuebles: [], vehiculos: [], deudas: [], snapshots: [],
  valoraciones: [], tablaValoraciones: true,
  // Tablas de la migración v4 (opcionales: si faltan, la app sigue funcionando y avisa)
  despensa: [], seguros: [], amortizaciones: [], amortizaciones_plan: [], aportaciones_periodicas: [], posiciones: [], precios_m2: [], reglas_categoria: [], patrimonio_mensual: [], partidas_previstas: [], metas: [], precios: [], prevH: 6, prevMetas: true,
  missing: new Set(), v4: true,
  deudaSel: null, invSel: null, deudaVista: { modo: 'plazo', anual: false, conPlan: true },
  ajustes: { nomina_dias: 5, nomina_umbral: 300, extra_umbral: 300, fondo_meses: 6 },
  period: { mode: 'mes', ref: ymOf(todayISO()), from: addMonths(ymOf(todayISO()), -2), to: ymOf(todayISO()) },
  movFilter: { mes: ymOf(todayISO()), cuenta: '', tipo: '', q: '' },
  movLimit: 150,
  tab: 'hub', connected: false, loaded: false,
  importCuenta: null, importData: null
};
const TIPO_CUENTA = { corriente: 'Corriente', ahorro: 'Ahorro', efectivo: 'Efectivo', inversion: 'Inversión' };
const SUBTIPO = { liquidez: 'Reajuste de liquidez', ahorro: 'Aportación a ahorro', inversion: 'Aportación a inversión' };
const TIPO_MOV = { gasto: 'Gasto', ingreso: 'Ingreso', transferencia: 'Transferencia interna' };
const VEH_ICON = { coche: '🚗', moto: '🏍️', autocaravana: '🚐', otro: '🚙' };
const TIPO_DEUDA = { hipoteca: 'Hipoteca', prestamo_personal: 'Préstamo personal', prestamo_vehiculo: 'Préstamo vehículo', otro: 'Otro' };
const TIPO_SEGURO = { vehiculo: '🚗 Vehículo', hogar: '🏠 Hogar', salud: '🩺 Salud', vida: '❤️ Vida', mascota: '🐾 Mascota', decesos: '🕯️ Decesos',
  responsabilidad_civil: '⚖️ Responsabilidad civil', accidentes: '🩹 Accidentes', viaje: '✈️ Viaje', otro: '📄 Otro' };
const FREQ_PAGO = { anual: 1, semestral: 2, trimestral: 4, mensual: 12 };
const TIPO_ACTIVO = { fondo: 'Fondo de inversión', etf: 'ETF', accion: 'Acción', bono: 'Bono / Letra', plan_pensiones: 'Plan de pensiones', monetario: 'Fondo monetario', cripto: 'Cripto', liquidez: 'Liquidez', otro: 'Otro' };
const CLASE_ACTIVO = { renta_variable: 'Renta variable', renta_fija: 'Renta fija', monetario: 'Monetario', liquidez: 'Liquidez', inmobiliario: 'Inmobiliario', materias_primas: 'Materias primas / oro', cripto: 'Cripto', otro: 'Otro' };
const PALETTE = ['#1e3a8a', '#0891b2', '#16a34a', '#ca8a04', '#dc2626', '#7c3aed', '#db2777', '#ea580c', '#0d9488', '#64748b'];
const TABS = [
  ['hub', 'MISAN'], ['misan-ajustes', 'Ajustes de MISAN'], ['ali-ajustes', 'Ajustes'], ['bebe', 'Bebé'], ['casa', 'Casa'], ['documentos', 'Documentos'], ['personal', 'Personal'],
  ['dashboard', 'Resumen'], ['calendario', 'Calendario'], ['cierre', 'Cierre de mes'], ['frigo', 'Frigorífico'], ['congela', 'Congelador'], ['despensa', 'Despensa'], ['menu', 'Menú'], ['compra', 'Compra'], ['recetas', 'Recetas'], ['ac-rutas', 'Rutas'], ['ac-hist', 'Histórico'], ['ac-inv', 'Inventario'], ['ac-ajustes', 'Ajustes'], ['hoy', 'Hoy'], ['cuentas', 'Movimientos'], ['pendientes', 'Te deben'], ['simuladores', 'Calculadoras'], ['planificacion', 'Metas y previsión'], ['patrimonio', 'Resumen'],
  ['inversiones', 'Inversiones'], ['inmuebles', 'Inmuebles'], ['vehiculos', 'Vehículos'], ['pertenencias', 'Pertenencias'], ['prestados', 'Os deben'], ['notas', 'Notas'], ['deudas', 'Deudas'], ['seguros', 'Seguros'], ['vencimientos', 'Vencimientos'], ['analisis', 'Análisis'],
  ['futuro', 'Proyección'], ['renta', 'Renta'], ['auditoria', 'Evolución'],
  ['categorias', 'Presupuestos'], ['ajustes', 'Ajustes']
];
/** Navegación en 5 secciones (barra inferior en el móvil, superior en el ordenador). Cada sección agrupa pestañas. */
const SECCIONES = [
  // Cada sección responde a UNA pregunta; dentro, sus pestañas siempre visibles
  { k: 'inicio', l: 'Inicio', i: 'home', q: '¿Cómo vamos?', tabs: ['dashboard', 'analisis', 'cierre'], extra: ['calendario'] },
  { k: 'movimientos', l: 'Movimientos', i: 'arrows', q: '¿Qué ha pasado?', tabs: ['cuentas', 'categorias', 'pendientes'] },
  // Patrimonio: el Resumen enseña todo y cada fila abre su apartado, así que en el móvil sus pestañas no van en el menú de arriba (en el menú lateral del ordenador, sí)
  { k: 'patrimonio', l: 'Patrimonio', i: 'wallet', q: '¿Qué tenemos?', tabs: ['patrimonio'], extra: ['inversiones', 'inmuebles', 'vehiculos', 'deudas', 'seguros', 'pertenencias', 'prestados', 'auditoria'] },
  { k: 'planificar', l: 'Futuro', i: 'target', q: '¿Qué viene?', tabs: ['vencimientos', 'planificacion', 'futuro', 'renta', 'simuladores', 'notas'] },
  { k: 'ajustes', l: 'Ajustes', i: 'sliders', tabs: ['ajustes'] }
];
/** MISAN: la app de la familia. El hub (inicio) da paso a cada aplicación; Finanzas es una de ellas.
    Cada app tiene sus pestañas; las que no se listan aquí son de Finanzas (las de SECCIONES). */
const APPS = [
  { k: 'finanzas', n: 'Finanzas', d: 'Cuentas, patrimonio y futuro', i: 'wallet', c1: '#34d399', c2: '#047857', tabs: ['dashboard'], ajustes: 'ajustes' },
  { k: 'alimentacion', n: 'Alimentación', d: 'Frigo, despensa, compra y menú', i: 'apple', c1: '#fbbf24', c2: '#ea580c', tabs: ['frigo', 'congela', 'despensa', 'menu', 'compra', 'recetas', 'ali-ajustes'], ajustes: 'ali-ajustes',
    // 4 pestañas grandes; «En casa» agrupa frigorífico, congelador y despensa
    barra: [['casa', 'En casa', ['frigo', 'congela', 'despensa'], 'home'], ['menu', 'Menú', null, 'calendar'], ['compra', 'Compra', null, 'cesta'], ['recetas', 'Recetas', null, 'chef']] },
  { k: 'bebe', n: 'Bebé', d: 'Pediatra, vacunas y crecimiento', i: 'baby', c1: '#f9a8d4', c2: '#db2777', tabs: ['bebe'], esqueleto: true },
  { k: 'casa', n: 'Casa', d: 'Tareas, mantenimiento y consumos', i: 'home', c1: '#7dd3fc', c2: '#0369a1', tabs: ['casa'], esqueleto: true },
  { k: 'documentos', n: 'Documentos', d: 'DNI, pasaportes, garantías y papeles', i: 'folder', c1: '#c4b5fd', c2: '#6d28d9', tabs: ['documentos'], esqueleto: true },
  { k: 'autocaravana', n: 'Autocaravana', d: 'Rutas y lo que llevamos', i: 'van', c1: '#5eead4', c2: '#0f766e', tabs: ['ac-rutas', 'ac-hist', 'ac-inv', 'ac-ajustes'], ajustes: 'ac-ajustes', barra: [['ac-rutas', 'Rutas', null, 'ruta'], ['ac-hist', 'Histórico', null, 'clock'], ['ac-inv', 'Inventario', null, 'caja']] },
  { k: 'personal', n: 'Personal', d: 'Objetivos, deporte y hábitos', i: 'run', c1: '#fca5a5', c2: '#b91c1c', tabs: ['personal'], esqueleto: true }
];
/** Aplicación de una pestaña; el hub y los ajustes de MISAN no son de ninguna (null). */
const appDe = tab => tab === 'hub' || tab === 'misan-ajustes' || tab === 'hoy' ? null : (APPS.find(a => a.k !== 'finanzas' && a.tabs.includes(tab)) || APPS[0]);
const seccionDe = tab => SECCIONES.find(s => s.tabs.includes(tab) || (s.extra || []).includes(tab)) || SECCIONES[0];

/* ---------- Registros de módulos ----------
   Views:   pestaña → función que la pinta          (Views.deudas = renderDeudas)
   Actions: data-action del botón → manejador        (Object.assign(Actions, {...}))
   Changes: id del campo → manejador del evento change
   Inputs:  id del campo → manejador del evento input (con debounce)
   ChangeFilters: funciones que pueden capturar un change por atributo (devuelven true si lo gestionan) */
const Views = {};
const Actions = {};
const Changes = {};
const Inputs = {};
const ChangeFilters = [];
/** Tareas que se ejecutan tras cada carga completa de datos (p. ej. generar aportaciones periódicas). */
const AfterLoad = [];
