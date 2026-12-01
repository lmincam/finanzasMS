'use strict';
/* =====================================================================
   GRÁFICOS
   ---------------------------------------------------------------------
   Configuración común de Chart.js y registro de gráficos activos.
   Depende de: utilidades.js
   ===================================================================== */

const Charts = {};
function setupChartDefaults() {
  if (!window.Chart) return;
  Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
  Chart.defaults.color = '#475569';
  Chart.defaults.plugins.legend.labels.boxWidth = 12;
  Chart.defaults.plugins.tooltip.callbacks.label = ctx => {
    const v = typeof ctx.parsed === 'number' ? ctx.parsed : (ctx.chart.options.indexAxis === 'y' ? ctx.parsed.x : ctx.parsed.y);
    return ` ${ctx.dataset.label && ctx.chart.config.type !== 'doughnut' ? ctx.dataset.label : ctx.label}: ${fmtEUR(v)}`;
  };
}
function destroyCharts() { for (const k of Object.keys(Charts)) { try { Charts[k].destroy(); } catch (e) { /* noop */ } delete Charts[k]; } }
function mkChart(id, cfg) {
  const el = document.getElementById(id); if (!el || !window.Chart) return;
  if (Charts[id]) Charts[id].destroy();
  if (PRIV.on && !PRIV.pausa) ocultarCifrasGrafico(cfg);
  Charts[id] = new Chart(el, cfg);
}
/** Modo «ocultar números»: sin cifras en los ejes de valores ni en las etiquetas emergentes (se ven las formas, no los importes). */
function ocultarCifrasGrafico(cfg) {
  const o = cfg.options || (cfg.options = {}), tipo = cfg.type, horiz = o.indexAxis === 'y';
  if (tipo !== 'doughnut' && tipo !== 'pie') {
    o.scales = o.scales || {};
    const ejes = new Set([...Object.keys(o.scales), horiz ? 'x' : 'y']);
    for (const k of ejes) { const sc = o.scales[k] || (o.scales[k] = {}); const valores = sc.type ? sc.type !== 'category' && sc.type !== 'time' : (horiz ? k.startsWith('x') : k.startsWith('y'));
      if (valores) sc.ticks = { ...(sc.ticks || {}), display: false }; }
  }
  o.plugins = o.plugins || {}; o.plugins.tooltip = { ...(o.plugins.tooltip || {}), callbacks: { ...((o.plugins.tooltip || {}).callbacks || {}), label: ctx => ` ${(tipo === 'doughnut' || tipo === 'pie') ? ctx.label : (ctx.dataset.label || ctx.label || '')}` } };
}
const euroAxis = { ticks: { callback: v => fmtNum(v, 0) + ' €' }, grid: { color: () => Tema.rejilla() } };
