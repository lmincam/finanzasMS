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
    app.ev("S.assetOpen = new Proxy({}, { get: () => true })")   # tarjetas desplegadas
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
    assert 'km actuales' in t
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


# ---------------- v5.47 ----------------
RAROS = """S.movimientos = [...S.movimientos,
  {id:'r1',cuenta_id:'a',fecha:'2026-11-06',mes_imputacion:'2026-11-01',concepto:'Mercadona',importe:-120.5,tipo:'gasto',categoria_id:'g4'},
  {id:'r2',cuenta_id:'a',fecha:'2026-11-20',mes_imputacion:'2026-11-01',concepto:'Mercadona',importe:-900,tipo:'gasto',categoria_id:'g4'},
  {id:'r3',cuenta_id:'a',fecha:'2026-11-21',mes_imputacion:'2026-11-01',concepto:'COMISION MANTENIMIENTO',importe:-15,tipo:'gasto',categoria_id:'g1'}]; render();"""


def test_cargos_raros(app):
    a = app
    a.ev(RAROS); a.page.wait_for_timeout(150)
    k = lambda i: a.ev(f"(motivosRaro(S.movimientos.find(m => m.id === '{i}')) || []).map(x => x.k)")
    assert 'dup' in k('r1') and 'inusual' in k('r2') and 'comision' in k('r3')
    assert k('m3') == []                                # el primero de los dos iguales no es el duplicado
    assert 'sincat' in k('x1')                          # 1.200 € sin categoría
    # Filtro en Movimientos e insignia
    a.ev("S.tab = 'cuentas'; S.movFilter.mes = ''; S.movFilter.tipo = 'raro'; render()"); a.page.wait_for_timeout(150)
    ids = a.ev("filteredMovs().map(m => m.id)")
    assert {'r1', 'r2', 'r3', 'x1'} <= set(ids) and 'm3' not in ids
    assert a.page.locator('#mov-list .badge.raro').count() >= 4
    # Editar → cargo raro → explicación → «Es normal» lo quita para siempre
    a.ev("openMovEdit(S.movimientos.find(m => m.id === 'r1'))"); a.page.wait_for_timeout(100)
    a.page.click('.me [data-me-act="mov-raro"]'); a.page.wait_for_timeout(150)
    assert 'Posible cargo duplicado' in a.texto('.modal')
    a.page.click('.modal [data-r="ok"]'); a.page.wait_for_timeout(300)
    assert k('r1') == [] and 'r1' in a.ev("anCfg('raros_ok', [])")
    # Aviso en Inicio
    a.ev("S.period = { mode: 'mes', ref: '2026-11', from: '2026-09', to: '2026-11' }; S.tab = 'dashboard'; render()"); a.page.wait_for_timeout(150)
    assert 'raro' in a.texto('#tab-dashboard')


def test_modo_ocultar_numeros(app):
    import re
    a = app
    a.ev("S.period = { mode: 'mes', ref: '2026-11', from: '2026-09', to: '2026-11' }; S.tab = 'dashboard'; render()"); a.page.wait_for_timeout(150)
    assert re.search(r'\d,\d\d €', a.texto('#tab-dashboard'))
    a.page.click('#btn-privado'); a.page.wait_for_timeout(250)
    assert a.ev("document.body.classList.contains('privado')") and a.ev("localStorage.getItem('pf_privado')") == '1'
    for tab in ('dashboard', 'cuentas', 'patrimonio', 'inversiones', 'deudas', 'vehiculos', 'futuro', 'categorias'):
        a.ir(tab)
        t = a.texto('#tab-' + tab)
        assert not re.search(r'\d[\d.]*(,\d+)?\s?(€|%)', t), (tab, re.findall(r'.{0,30}\d[\d.]*(?:,\d+)?\s?(?:€|%).{0,10}', t)[:3])
    # Lo que se descarga lleva las cifras reales
    assert re.search(r'\d,\d\d €|\d+ €', a.ev("informeClaude()"))
    assert a.ev("PRIV.pausa") == 0 and a.ev("fmtEUR(12)") == '••• €'
    # Los campos numéricos de los formularios se tapan, pero guardan su valor
    a.ev("openMovEdit(S.movimientos.find(m => m.id === 'm3'))"); a.page.wait_for_timeout(150)
    assert a.page.input_value('.modal input[name="importe"]') == '120,5' and a.page.locator('.me-signo').inner_text() == '−'
    a.page.click('.modal-x')
    a.page.click('#btn-privado'); a.page.wait_for_timeout(250)
    assert a.ev("fmtEUR(12)") == '12,00 €' and not a.ev("document.body.classList.contains('privado')")


def test_nombre_de_la_app_en_movil(movil):
    a = movil
    caja = a.ev("(() => { const r = e => document.querySelector(e).getBoundingClientRect(); return { b1: r('.topbar .b1'), b2: r('.topbar .b2'), bar: r('.topbar'), ojo: r('#btn-privado') }; })()")
    # «Miñán Sánchez» en una sola línea, debajo de «Patrimonio», y todo cabe en la cabecera
    assert caja['b2']['height'] < 26 and caja['b2']['top'] > caja['b1']['top']
    assert caja['ojo']['right'] <= 390 and a.ev("document.querySelector('.topbar').scrollWidth <= document.querySelector('.topbar').clientWidth + 1")
    assert a.ev("getComputedStyle(document.querySelector('.topbar .b2')).whiteSpace") == 'nowrap'


# ---------------- v5.48 ----------------
def test_estadisticas_dia_semana_mes_anio(app):
    a = app
    assert a.ev("lunesDe('2026-12-03')") == '2026-11-30' and a.ev("lunesDe('2026-11-30')") == '2026-11-30'
    a.ev("S.anSec = 'estadisticas'; S.est = { g: 'mes', ref: '2026-11' }; S.tab = 'analisis'; render()"); a.page.wait_for_timeout(200)
    t = a.texto('#tab-analisis')
    assert 'Noviembre 2026' in t and 'frente al mes anterior' in t and 'Gasto por categoría' in t and 'Mayores gastos' in t
    T = a.ev("(() => { const T = totalesEst('semana'); const o = T.get('2026-11-02'); return o ? [o.gas, o.ing] : null; })()")
    assert T is not None and T[0] > 0                       # semana del lunes 2 al domingo 8 de noviembre
    for g in ('dia', 'semana', 'anio'):
        a.page.click(f'[data-action="est-g"][data-k="{g}"]'); a.page.wait_for_timeout(150)
        t = a.texto('#tab-analisis'); assert 'NaN' not in t and 'undefined' not in t
    a.ev("S.est = { g: 'semana', ref: '2026-11-02' }; render()"); a.page.wait_for_timeout(150)
    assert 'Semana del 02/11 al 08/11' in a.texto('#tab-analisis')
    a.page.click('[data-action="est-shift"][data-d="1"]'); a.page.wait_for_timeout(150)
    assert a.ev("S.est.ref") == '2026-11-09'


def test_calculadoras(app):
    a = app
    a.ir('simuladores')
    assert a.ev("TABS.find(t => t[0] === 'simuladores')[1]") == 'Calculadoras'
    ks = a.ev("CALCS.map(c => c.k)")
    assert a.page.locator('.calc-card').count() == len(ks) >= 18
    for k in ks:
        a.ev(f"S.calc = '{k}'; render()"); a.page.wait_for_timeout(120)
        t = a.texto('#tab-simuladores')
        assert 'NaN' not in t and 'Infinity' not in t and 'undefined' not in t, k
    # Hipoteca: 150.000 € al 2,5 % a 25 años → 672,93 €/mes
    a.ev("S.calc = 'hipoteca'; render()"); a.page.wait_for_timeout(120)
    assert '672,93' in a.texto('#calc-res')
    a.page.fill('#c-h-cap', '100000'); a.page.wait_for_timeout(150)
    assert '448,62' in a.texto('#calc-res')
    assert a.ev("JSON.parse(localStorage.getItem('pf_calc'))['h-cap']") == '100000'
    # Financiar: 1.200 € en 12 cuotas de 105 € → TAE ≈ 9,4 %
    assert abs(a.ev("taeDe(tirMensual(1200, 105, 12))") - 0.0938) < 0.003
    # Volver y el préstamo con su simulador
    a.page.click('[data-action="calc-volver"]'); a.page.wait_for_timeout(100)
    a.page.click('.calc-card[data-k="prestamo"]'); a.page.wait_for_timeout(150)
    a.page.fill('#sim-imp', '5000'); a.page.click('[data-action="deu-sim"]'); a.page.wait_for_timeout(200)
    assert 'Ahorro neto en intereses' in a.texto('#tab-simuladores')
    # Interés compuesto con su pantalla de siempre y «volver» a Calculadoras
    a.ev("S.calc = 'interes'; render()"); a.page.wait_for_timeout(150)
    assert a.page.locator('#tab-simuladores [data-action="calc-volver"]').count() == 1 and a.page.locator('#sic-res').count() == 1
    # Al salir de la pestaña y volver, se ve el panel
    a.ev("Actions.tab({ dataset: { tab: 'dashboard' } })"); a.ev("Actions.tab({ dataset: { tab: 'simuladores' } })"); a.page.wait_for_timeout(150)
    assert a.page.locator('.calc-card').count() == len(ks)


def test_revisar_movimientos_nuevos(app):
    a = app
    a.ev("""(() => { const now = new Date().toISOString(); S.movimientos.filter(m => m.tipo === 'gasto').slice(-3)
        .forEach((m, i) => { m.hash_import = 'banco|t' + i; m.created_at = now; }); S.tab = 'cuentas'; render(); })()""")
    assert a.ev("colaRevision().length") == 3
    assert 'Revisar 3 nuevos' in a.texto('.chip-rev')
    a.page.click('.chip-rev'); a.page.wait_for_timeout(200)
    assert '1 de 3' in a.texto('.rv-n')
    for _ in range(3):
        a.page.click('[data-rv="ok"]'); a.page.wait_for_timeout(150)
    assert 'Todo revisado' in a.texto('.rv-fin')
    a.page.click('[data-rv="cerrar"]'); a.page.wait_for_timeout(300)
    assert a.ev("colaRevision().length") == 0 and a.page.locator('.chip-rev').count() == 0


def test_mes_cerrado_pide_confirmacion(app):
    a = app
    a.ir('ajustes')
    a.page.locator('[data-action="cierre-anio"]').first.click(); a.page.wait_for_timeout(200)
    a.page.click('.modal [data-c="1"]'); a.page.wait_for_timeout(500)
    ym = a.ev("Object.keys(cierres()).filter(k => cierres()[k].cerrado).sort().pop()")
    assert ym and a.page.locator('.cm-m.on').count() >= 1
    mid = a.ev(f"S.movimientos.find(m => m.tipo === 'gasto' && mesDe(m) === '{ym}').id")
    antes = a.ev(f"S.movimientos.find(m => m.id === '{mid}').importe")
    a.ev(f"openMovEdit(S.movimientos.find(m => m.id === '{mid}'))"); a.page.wait_for_timeout(200)
    assert 'mes cerrado' in a.texto('.me-mesinfo')
    a.page.fill('.me-imp input', '77'); a.page.click('.me [type=submit]'); a.page.wait_for_timeout(300)
    assert 'está cerrado' in a.texto('.modal-back:last-child')
    a.page.click('.modal-back:last-child [data-c="0"]'); a.page.wait_for_timeout(300)
    assert a.ev(f"S.movimientos.find(m => m.id === '{mid}').importe") == antes
    a.page.click('.me [type=submit]'); a.page.wait_for_timeout(300)
    a.page.click('.modal-back:last-child [data-c="1"]'); a.page.wait_for_timeout(600)
    assert float(a.ev(f"S.movimientos.find(m => m.id === '{mid}').importe")) == -77
    assert a.ev(f"!!cierres()['{ym}'].cambiado")


def test_atajo_del_iphone_en_ajustes(app):
    a = app
    a.ir('ajustes')
    assert 'Atajo del iPhone' in a.texto('details[data-aj="atajo"]')
    a.page.click('[data-action="atajo-activar"]'); a.page.wait_for_timeout(600)
    h = a.ev("ajV('atajo').hash")
    assert h and len(h) == 64
    clave = a.ev("localStorage.getItem('pf_atajo_clave')")
    assert a.ev(f"sha256Hex('{clave}')") == h
    t = a.ev("document.querySelector('.at-guia').textContent")
    assert 'rpc/atajo_gasto' in t and 'p_subcategoria' in t


def test_revision_de_cada_usuario(app):
    a = app
    # Julia ya aceptó dos y cambió la categoría de uno; a mí me siguen saliendo, con el aviso
    a.ev("""(() => { const now = new Date().toISOString(), xs = S.movimientos.filter(m => m.tipo === 'gasto').slice(-2);
        xs.forEach((m, i) => { m.hash_import = 'banco|u' + i; m.created_at = now; });
        const por = { [xs[0].id]: [{ e: 'julia.sanchez@x.es', f: now }], [xs[1].id]: [{ e: 'julia.sanchez@x.es', f: now, c: xs[1].categoria_id, de: null }] };
        S.ajustesRows = S.ajustesRows.filter(r => r.clave !== 'revision').concat([{ clave: 'revision', valor: { u: { 'julia.sanchez@x.es': { desde: now, ok: [] } }, por } }]);
        S.tab = 'cuentas'; render(); })()""")
    assert a.ev("colaRevision().length") == 2
    assert 'ya aceptados por Julia' in a.ev("textoRevision(resumenRevision())")
    a.page.click('.chip-rev'); a.page.wait_for_timeout(200)
    t = a.texto('.rv')
    assert '2 movimientos nuevos, ya aceptados por Julia' in t and 'Julia ya lo aceptó' in t
    a.page.click('[data-rv="todos"]'); a.page.wait_for_timeout(300)
    assert 'Todo revisado' in a.texto('.rv-fin')
    a.page.click('[data-rv="cerrar"]'); a.page.wait_for_timeout(300)
    assert a.ev("colaRevision().length") == 0
    v = a.ev("ajV('revision')")
    assert miE in v['u'] if (miE := a.ev("miEmail()")) else False
    assert 'julia.sanchez@x.es' in v['u'] and len(v['por'][list(v['por'])[0]]) == 2


def test_vigilar_presupuestos(app):
    a = app
    a.ir('dashboard')
    assert 'Presupuestos que vigilas' in a.texto('.vg-card')
    a.page.locator('[data-action="vg-elegir"]').first.click(); a.page.wait_for_timeout(200)
    a.page.locator('.vg-list input').nth(1).check()
    a.page.click('.vg-save'); a.page.wait_for_timeout(500)
    assert a.page.locator('.vg-t').count() == 1
    assert len(a.ev("ajV('bud_vigilar')")) == 1


def test_aviso_nuevos_y_cambio_puntual(app):
    a = app
    a.ev("""(() => { const now = new Date().toISOString(); const m = S.movimientos.filter(x => x.tipo === 'gasto').slice(-1)[0];
        m.hash_import = 'banco|n1'; m.created_at = now; m.notas = 'MERCADONA 123';
        S.reglas_categoria.push({ id: 'rg1', patron: 'mercadona', tipo_mov: 'gasto', categoria_id: m.categoria_id, activa: true }); avisarNuevos(); })()""")
    a.page.wait_for_timeout(300)
    assert '1 movimiento nuevo' in a.texto('.nv-aviso')
    a.page.click('.nv-aviso .nv-ok'); a.page.wait_for_timeout(300)
    # Cambiar la categoría de algo con regla: por defecto es solo para este movimiento
    a.ev("(s => { s.value = [...s.options].map(o => o.value).find(v => v && v !== s.value); s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.rv-c1'))")
    a.page.wait_for_timeout(150)
    assert 'Cambiar también la regla' in a.texto('.rv-rec') and not a.page.is_checked('.rv-rec input')
    antes = a.ev("S.reglas_categoria.find(r => r.id === 'rg1').categoria_id")
    a.page.click('[data-rv="ok"]'); a.page.wait_for_timeout(400)
    assert a.ev("S.reglas_categoria.find(r => r.id === 'rg1').categoria_id") == antes


def test_inmuebles_principal_y_real_estate(app):
    a = app
    a.ir('inmuebles')
    assert 'Vivienda principal' in a.texto('.re-seg') and a.page.locator('.inm-card').count() == 1
    a.ev("""(async () => { S.inmuebles.push({ id: 'inv1', nombre: 'Piso Zaidín', valor_mercado: 150000, precio_compra: 120000, renta_mensual: 750 });
      const ym = addMonths(ymOf(todayISO()), -1);
      S.movimientos.push({ id: 'alq1', cuenta_id: S.cuentas[0].id, fecha: ym + '-03', mes_imputacion: ym + '-01', concepto: 'ALQUILER ZAIDIN', importe: 750, tipo: 'ingreso' });
      await anGuardar('inm_alquiler', { inv1: { inquilino: 'Pedro', renta: 750, dia: 5, desde: addMonths(ym, -2) + '-01', patron: 'alquiler zaidin' } });
      S.inmSec = 'inversion'; render(); })()""")
    a.page.wait_for_timeout(400)
    t = a.texto('#tab-inmuebles')
    assert 'Piso Zaidín' in t and 'Vivienda habitual' not in t and 'Alquilado' in t
    assert a.page.locator('.re-m.ok').count() == 1
    a.ev("S.inmSec = 'principal'; render()"); a.page.wait_for_timeout(200)
    assert 'Piso Zaidín' not in a.texto('#tab-inmuebles')


def test_menu_cuenta_y_vehiculos(app):
    a = app
    a.ir('cuentas')
    a.page.locator('.acc-card').first.click(); a.page.wait_for_timeout(300)
    assert a.page.locator('.am-op').count() == 4 and 'Conciliar saldo' in a.texto('.am')
    a.page.keyboard.press('Escape')
    a.ir('vehiculos')
    assert a.page.locator('.vh-top .vh-k').count() == 3 and a.page.locator('.vh-strip').count() == len(a.ev('S.vehiculos'))


def test_exportar_categorias(app):
    a = app
    a.ir('categorias')
    a.page.click('[data-action="cat-exportar"]'); a.page.wait_for_timeout(200)
    t = a.ev("informeCategorias()")
    assert '## Gastos' in t and '## Ingresos' in t and '  - Supermercado' in t and 'Media real' not in t
    assert a.ev("S.categorias.every(c => informeCategorias().includes(c.nombre))")
