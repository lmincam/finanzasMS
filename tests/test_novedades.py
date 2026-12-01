"""v5.46: etiquetas, comparar periodos, inflación personal frente al IPC y coste por km de cada vehículo."""
import json
import os
import pathlib
import subprocess

RAIZ = pathlib.Path(__file__).resolve().parent.parent


def test_ipc_del_ine_encadena_bases_y_grupos():
    """scripts/ipc.mjs: tasa anual nacional por grupo, base 2021 + base 2025 (nombres nuevos), sin series regionales."""
    e = {**os.environ, 'SUPABASE_URL': 'https://x.supabase.co', 'SUPABASE_SERVICE_ROLE_KEY': 'sb_secret_prueba'}
    r = subprocess.run(['node', '--import', str(RAIZ / 'tests' / 'stub' / 'ipc_mock.mjs'), str(RAIZ / 'scripts' / 'ipc.mjs')],
                       capture_output=True, text=True, env=e, timeout=60)
    assert r.returncode == 0, r.stderr
    v = json.loads(r.stdout.split('IPC:', 1)[1])
    s = v['series']
    assert v['ultimo'] == '2026-10'
    g = s['general']
    assert g['2025-11'] == 3.0 and g['2025-12'] == 2.9 and g['2026-01'] == 2.4 and g['2026-10'] == 3.1   # sin Andalucía ni índices
    assert 9.9 not in g.values()                                   # la tabla de medias anuales se ignora
    assert s['alimentos'] == {'2025-12': 2.6, '2026-10': 4.2}
    assert s['hogar'] == {'2025-12': 0.5, '2026-10': 0.8}
    assert s['restaurantes']['2026-10'] == 4.5 and s['seguros']['2026-10'] == 6.0 and s['alcohol']['2025-12'] == 1.1
    assert 'sb_secret_prueba' not in r.stdout + r.stderr


def test_etiquetas_recuadro_en_inicio_y_edicion(app):
    a = app
    a.ev("S.period = { mode: 'mes', ref: '2026-11', from: '2026-09', to: '2026-11' }; S.tab = 'dashboard'; render()")
    a.page.wait_for_timeout(150)
    t = a.texto('.etq-card')
    assert '#cumple ana' in t and '265,00' in t and '#coche' in t
    # Otro mes sin etiquetas: no sale el recuadro
    a.ev("S.period.ref = '2026-10'; render()"); a.page.wait_for_timeout(100)
    assert a.page.locator('.etq-card').count() == 0
    a.ev("S.period.ref = '2026-11'; render()"); a.page.wait_for_timeout(100)
    a.page.click('.etq-card [data-t="coche"]'); a.page.wait_for_timeout(150)
    assert 'Repsol' in a.texto('.modal') and '65,00' in a.texto('.modal')
    a.page.click('.modal [data-close]')
    # Editar un movimiento: las etiquetas usadas salen para tocar y se guardan limpias
    a.ev("openMovEdit(S.movimientos.find(m => m.id === 'm3'))"); a.page.wait_for_timeout(150)
    a.page.click('.modal .etq-chip[data-t="cumple ana"]')
    assert a.page.input_value('.modal input[name="etiquetas"]') == 'cumple ana'
    a.page.fill('.modal input[name="etiquetas"]', 'cumple ana, #Súper Mensual ,cumple ana')
    a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(300)
    assert a.ev("S.movimientos.find(m => m.id === 'm3').etiquetas") == ['cumple ana', 'súper mensual']
    assert a.ev("parseEtiquetas('#a, b;  B ,c')") == ['a', 'b', 'c']
    # Buscar por etiqueta en Movimientos
    a.ev("S.tab = 'cuentas'; S.movFilter.mes = ''; S.movFilter.q = '#cumple'; render()"); a.page.wait_for_timeout(150)
    assert a.ev("filteredMovs().map(m => m.id).sort().join(',')") == 'gas1,m3,tasca'


def test_comparar_periodos(app):
    a = app
    a.ev("S.anSec = 'comparar'; S.cmp = { g: 'mes', vs: 'anio', ref: '2026-11' }; S.tab = 'analisis'; render()")
    a.page.wait_for_timeout(150)
    t = a.texto('#tab-analisis')
    assert 'noviembre 2026' in t.lower() and 'noviembre 2025' in t.lower() and 'Alimentación' in t
    P = a.ev("periodosComparar({ g: 'tri', vs: 'prev', ref: '2026-11' })")
    assert P['A'][0] == '2026-10' and P['B'][0] == '2026-07'
    P = a.ev("periodosComparar({ g: 'tri', vs: 'anio', ref: '2026-05' })")
    assert P['A'] == ['2026-04', '2026-05', '2026-06'] and P['B'] == ['2025-04', '2025-05', '2025-06']
    # Alimentación: noviembre 2025 = 100 € de súper
    assert a.ev("gastoPorCategoria(['2025-11']).get('g3')") == 100
    a.page.click('.cmp-row[data-id="g3"]'); a.page.wait_for_timeout(120)
    assert 'Supermercado' in a.texto('.cmp-list')
    for g in ('tri', 'anio'):
        a.page.click(f'[data-action="cmp-g"][data-k="{g}"]'); a.page.wait_for_timeout(120)
        assert 'NaN' not in a.texto('#tab-analisis')


def test_inflacion_personal(app):
    a = app
    assert a.ev("grupoIPC(catById('g4'))") == 'alimentos'
    assert a.ev("grupoIPC(catById('gR'))") == 'restaurantes'
    assert a.ev("grupoIPC(catById('g2'))") is None          # hipoteca: no es consumo
    a.ev("S.anSec = 'inflacion'; S.tab = 'analisis'; render()"); a.page.wait_for_timeout(200)
    t = a.texto('#tab-analisis')
    assert 'Vuestra inflación' in t and 'IPC oficial' in t and '3,1 %' in t and 'NaN' not in t
    I = a.ev("(() => { const I = inflacionPersonal(); return { p: I.personal, g: I.general, n: I.serie.length }; })()")
    assert I['g'] == 3.1 and I['p'] is not None and I['n'] == 3
    # Sin datos del INE: se puede escribir a mano
    a.ev("S.ajustesRows = S.ajustesRows.filter(r => r.clave !== 'ipc'); render()"); a.page.wait_for_timeout(150)
    assert 'Falta el IPC' in a.texto('#tab-analisis')


def test_coste_por_km(app):
    a = app
    C = a.ev("(() => { const C = costeVehiculo(S.vehiculos.find(v => v.id === 'v1')); return { km: C.km, p: C.partes, t: C.total, k: C.porKm }; })()")
    assert C['km'] == 6000
    assert C['p']['combustible'] == 65 and C['p']['taller'] == 189.9 and C['p']['itv'] == 45
    assert 120 < C['p']['impuesto'] < 145                  # 120 €/año prorrateado en ~13,5 meses
    assert abs(C['k'] - C['t'] / 6000) < 1e-9
    assert a.ev("tipoCosteMov({ concepto: 'REPSOL E.S. 1234', categoria_id: null })") == 'combustible'
    a.ir('vehiculos')
    t = a.texto('#tab-vehiculos')
    assert 'Coste por km' in t and 'por km' in t and 'Combustible' in t
    # La autocaravana no tiene km: explica qué falta
    assert 'kilómetros actuales' in t
    # Actualizar km desde la tarjeta guarda la fecha de la lectura
    a.page.click('[data-action="veh-km"][data-id="v1"]'); a.page.wait_for_timeout(150)
    a.page.fill('.modal input[name="km"]', '64000'); a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(300)
    v = a.ev("S.vehiculos.find(v => v.id === 'v1')")
    assert v['km'] == 64000 and v['fecha_km']


def test_novedades_en_movil(movil):
    a = movil
    for sec in ('comparar', 'inflacion'):
        a.ev(f"S.anSec = '{sec}'; S.tab = 'analisis'; render()"); a.page.wait_for_timeout(200)
        assert a.ev("document.documentElement.scrollWidth <= window.innerWidth + 1"), sec
    a.ir('vehiculos')
    assert a.ev("document.documentElement.scrollWidth <= window.innerWidth + 1")
