// Simula Supabase y la API del INE para probar scripts/ipc.mjs sin conexión (lo usa tests/test_novedades.py).
const db = { ajustes: [] };
const serie2 = (nombre, datos) => ({ Nombre: nombre, Data: datos.map(([anyo, m, v]) => ({ NombrePeriodo: `${anyo}M${String(m).padStart(2, '0')}`, Valor: v })) });
const serie = (nombre, datos) => ({ Nombre: nombre, Data: datos.map(([anyo, m, v]) => ({ Anyo: anyo, T3_Periodo: `M${String(m).padStart(2, '0')}`, Fecha: `${anyo}-${String(m).padStart(2, '0')}-01T00:00:00.000+01:00`, Valor: v })) });
// 50913 (base 2021, ECOICOP v1): histórico hasta dic-2025, con series regionales que no deben colarse
const t50913 = [
  serie('Nacional. Índice general. Índice.', [[2025, 11, 119], [2025, 12, 120]]),
  serie('Nacional. Índice general. Variación anual.', [[2025, 7, 2.7], [2025, 8, 2.7], [2025, 9, 3.0], [2025, 10, 3.1], [2025, 11, 3.0], [2025, 12, 2.9]]),
  serie('Nacional. Alimentos y bebidas no alcohólicas. Variación anual.', [[2025, 12, 2.6]]),
  serie('Nacional. Bebidas alcohólicas y tabaco. Variación anual.', [[2025, 12, 1.1]]),
  serie('Nacional. Muebles, artículos del hogar y artículos para el mantenimiento corriente del hogar. Variación anual.', [[2025, 12, 0.5]]),
  serie('Andalucía. Índice general. Variación anual.', [[2025, 12, 9.9]])
];
// 78824 (base 2025, ECOICOP v2): desde ene-2026, formato real «01 Grupo, Variación anual», sin «Nacional.» (tabla solo nacional)
const t78824 = [
  serie2('Índice general, Variación anual', [[2026, 1, 2.4], [2026, 2, 2.3], [2026, 3, 2.5], [2026, 4, 2.6], [2026, 5, 2.8], [2026, 10, 3.1]]),
  serie2('01 Alimentos y bebidas no alcohólicas, Variación anual', [[2026, 10, 4.2]]),
  serie2('05 Mobiliario, equipamiento del hogar y mantenimiento rutinario del hogar, Variación anual', [[2026, 10, 0.8]]),
  serie2('11 Restaurantes y servicios de alojamiento, Variación anual', [[2026, 10, 4.5]]),
  serie2('12 Servicios de seguros y financieros, Variación anual', [[2026, 10, 6.0]]),
  serie2('Índice general, Índice', [[2026, 10, 103.1]])
];
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(url); const ok = b => ({ ok: true, status: 200, text: async () => JSON.stringify(b), json: async () => b });
  if (u.host === 'x.supabase.co') {
    if (opts.method === 'POST') { for (const r of JSON.parse(opts.body)) { db.ajustes = db.ajustes.filter(x => x.clave !== r.clave); db.ajustes.push(r); } return { ok: true, status: 201, text: async () => '' }; }
    return ok(db.ajustes.filter(a => a.clave === u.searchParams.get('clave').slice(3)));
  }
  if (u.host === 'servicios.ine.es' && u.pathname.includes('TABLAS_OPERACION')) return ok([
    { Id: 50913, Nombre: 'Índices nacionales: general y de grupos ECOICOP', Ultima_Modificacion: 1736900000000 },
    { Id: 99999, Nombre: 'Índices nacionales: general y de grupos ECOICOP. IPCA', Ultima_Modificacion: 1790000000000 },
    { Id: 78824, Nombre: 'Índices nacionales: general y de grupos ECOICOP', Ultima_Modificacion: 1789000000000 },
    { Id: 11111, Nombre: 'Índices nacionales de subgrupos', Ultima_Modificacion: 1789000000000 },
    { Id: 76144, Nombre: 'Índices nacionales: general y de grupos ECOICOP ver.2', Ultima_Modificacion: 1789500000000 }]);
  if (u.host === 'servicios.ine.es' && u.pathname.endsWith('/76144')) return ok([serie2('Índice general, Variación anual', [[2024, 1, 9.9], [2025, 1, 9.9]])]);
  if (u.host === 'servicios.ine.es') return ok(u.pathname.endsWith('/50913') ? t50913 : u.pathname.endsWith('/78824') ? t78824 : []);
  return { ok: false, status: 404, text: async () => 'nf', json: async () => ({}) };
};
process.on('exit', () => { const a = db.ajustes.find(x => x.clave === 'ipc'); console.log('IPC:', JSON.stringify(a ? a.valor : null)); });
