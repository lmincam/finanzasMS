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
  tab: 'dashboard', connected: false, loaded: false,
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
  ['dashboard', 'Resumen'], ['calendario', 'Calendario'], ['cierre', 'Cierre de mes'], ['despensa', 'Frigorífico'], ['cuentas', 'Movimientos'], ['pendientes', 'Te deben'], ['simuladores', 'Calculadoras'], ['planificacion', 'Metas y previsión'], ['patrimonio', 'Resumen'],
  ['inversiones', 'Inversiones'], ['inmuebles', 'Inmuebles'], ['vehiculos', 'Vehículos'], ['pertenencias', 'Pertenencias'], ['prestados', 'Os deben'], ['notas', 'Notas'], ['deudas', 'Deudas'], ['seguros', 'Seguros'], ['vencimientos', 'Vencimientos'], ['analisis', 'Análisis'],
  ['futuro', 'Proyección'], ['renta', 'Renta'], ['auditoria', 'Evolución'],
  ['categorias', 'Presupuestos'], ['ajustes', 'Ajustes']
];
/** Navegación en 5 secciones (barra inferior en el móvil, superior en el ordenador). Cada sección agrupa pestañas. */
const SECCIONES = [
  // Cada sección responde a UNA pregunta; dentro, sus pestañas siempre visibles
  { k: 'inicio', l: 'Inicio', i: 'home', q: '¿Cómo vamos?', tabs: ['dashboard', 'analisis', 'cierre', 'despensa'], extra: ['calendario'] },
  { k: 'movimientos', l: 'Movimientos', i: 'arrows', q: '¿Qué ha pasado?', tabs: ['cuentas', 'categorias', 'pendientes'] },
  // Patrimonio: el Resumen enseña todo y cada fila abre su apartado, así que en el móvil sus pestañas no van en el menú de arriba (en el menú lateral del ordenador, sí)
  { k: 'patrimonio', l: 'Patrimonio', i: 'wallet', q: '¿Qué tenemos?', tabs: ['patrimonio'], extra: ['inversiones', 'inmuebles', 'vehiculos', 'deudas', 'seguros', 'pertenencias', 'prestados', 'auditoria'] },
  { k: 'planificar', l: 'Futuro', i: 'target', q: '¿Qué viene?', tabs: ['vencimientos', 'planificacion', 'futuro', 'renta', 'simuladores', 'notas'] },
  { k: 'ajustes', l: 'Ajustes', i: 'sliders', tabs: ['ajustes'] }
];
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
