"""Banco conectado: los movimientos que deja la tarea diaria se clasifican y pasan a la app sin duplicar."""


def test_banco_importa_clasifica_y_no_duplica(app):
    a = app
    a.ev("""(() => {
      __T.banco_cuentas.push({uid:'u1', banco:'Unicaja Banco', iban:'ES12...1234', nombre:'Cuenta Unicaja', cuenta_id:null, desde:null, saldo:1234.56, created_at:'2026-11-01'});
      const hoy = todayISO();   // con fecha de hoy: lo de ayer puede quedar antes de «desde» si el último movimiento de prueba es de ayer
      const existente = S.movimientos.filter(m => m.cuenta_id === 'a').sort((x, y) => x.fecha < y.fecha ? 1 : -1)[0];
      __T.banco_mov.push(
        {id:'u1:1', cuenta_uid:'u1', fecha: hoy, importe:-62.40, concepto:'/TXT/COMPRA MERCADONA GRANADA', estado:'nuevo'},
        {id:'u1:2', cuenta_uid:'u1', fecha: hoy, importe:-12.99, concepto:'NETFLIX.COM', estado:'nuevo'},
        {id:'u1:3', cuenta_uid:'u1', fecha: existente.fecha, importe: num(existente.importe), concepto: existente.concepto, estado:'nuevo'},
        {id:'u1:4', cuenta_uid:'u1', fecha:'2020-01-01', importe:-5, concepto:'ANTIGUO', estado:'nuevo'});
    })()""")
    a.ir('ajustes'); a.ev("cargarBanco().then(render)"); a.page.wait_for_timeout(300)
    assert 'Cuenta Unicaja' in a.texto('.bk-card')
    n0 = a.ev("S.movimientos.length")
    a.page.select_option('select[data-bk="u1"]', 'a'); a.page.wait_for_timeout(900)
    nuevos = a.ev("S.movimientos.filter(m => (m.hash_import || '').startsWith('banco|')).map(m => [m.concepto, m.categoria_id, m.importe])")
    assert len(nuevos) == 2, nuevos                    # el duplicado y el anterior a «desde» no entran
    assert all(c for _, c, _ in nuevos)                # Mercadona y Netflix salen ya con categoría por vuestras reglas
    assert 'COMPRA MERCADONA GRANADA' in [c for c, _, _ in nuevos]   # sin el «/TXT/» de Enable Banking
    assert a.ev("S.movimientos.length") == n0 + 2
    est = a.ev("Object.fromEntries(__T.banco_mov.map(m => [m.id, m.estado]))")
    assert est['u1:1'] == 'importado' and est['u1:3'] == 'duplicado' and est['u1:4'] == 'anterior'
    # Segunda pasada: nada nuevo
    a.ev("cargarBanco()"); a.page.wait_for_timeout(200)
    assert a.ev("procesarBanco({silencioso:true})") is not None
    a.page.wait_for_timeout(300)
    assert a.ev("S.movimientos.length") == n0 + 2


def test_banco_no_duplica_transferencia_ya_apuntada(app):
    """La transferencia a Trade Republic ya está apuntada (06/11); el banco la trae fechada dos días después: no se duplica."""
    a = app
    a.ev("""(() => {
      __T.banco_cuentas.push({uid:'u9', banco:'Unicaja Banco', iban:'ES..9', nombre:'Unicaja', cuenta_id:'a', desde:'2026-11-01', saldo:1, created_at:'2026-11-01'});
      __T.banco_mov.push({id:'u9:1', cuenta_uid:'u9', fecha:'2026-11-08', importe:-200, concepto:'TRANSFERENCIA TRADE REPUBLIC', estado:'nuevo'});
    })()""")
    sa, sd = a.ev("Calc.saldo(cuentaById('a'))"), a.ev("Calc.saldo(cuentaById('d'))")
    a.ev("cargarBanco().then(() => procesarBanco({silencioso:true}))"); a.page.wait_for_timeout(600)
    assert a.ev("Calc.saldo(cuentaById('a'))") == sa and a.ev("Calc.saldo(cuentaById('d'))") == sd
    assert a.ev("__T.banco_mov.find(m => m.id === 'u9:1').estado") == 'duplicado'
    assert a.ev("__T.movimientos.find(m => m.id === 'm4').hash_import") == 'banco|u9:1'


def test_pata_destino_se_enlaza_en_vez_de_duplicar(app):
    """Si la cuenta de destino ya trajo el dinero como ingreso importado, se convierte en la pata de la transferencia."""
    a = app
    r = a.ev("""(() => {
      const ing = {id:'ib1', cuenta_id:'b', fecha:'2026-11-12', importe:300, tipo:'ingreso', origen:'import', categoria_id:'i1', concepto:'TRASPASO'};
      const mem = [...S.movimientos, ing];
      const ex = pataParaEnlazar(mem, 'b', 300, '2026-11-11', 'a');
      return ex && ex.id;
    })()""")
    assert r == 'ib1'


def test_transferencia_manual_ya_apuntada_avisa(app):
    a = app
    n0 = a.ev("S.movimientos.length")
    a.ev("(() => { window._err = null; guardarMovimiento({tipo:'transferencia', cuenta_id:'a', cuenta_contraria_id:'d', importe:-200, fecha:'2026-11-07', concepto:'Aport TR'}).catch(e => window._err = e.message); })()")
    a.page.wait_for_timeout(200)
    assert 'ya está apuntada' in a.texto('.modal')
    a.page.click('.modal [data-c="cancelar"]'); a.page.wait_for_timeout(200)
    assert a.ev("S.movimientos.length") == n0 and a.ev("window._err")
    # Transferencia a Efectivo cuando Efectivo ya tiene ese ingreso suelto: se enlaza
    a.ev("""(async () => { const [m] = await DB.insert('movimientos', [{id:'ef1', cuenta_id:'c', fecha:'2026-11-20', importe:50, tipo:'ingreso', origen:'import', concepto:'x'}]); await reloadTable('movimientos'); })()""")
    a.page.wait_for_timeout(200)
    n1 = a.ev("S.movimientos.length"); sc = a.ev("Calc.saldo(cuentaById('c'))")
    a.ev("(() => { guardarMovimiento({tipo:'transferencia', cuenta_id:'a', cuenta_contraria_id:'c', importe:-50, fecha:'2026-11-20', concepto:'Cajero'}); })()")
    a.page.wait_for_timeout(200)
    a.page.click('.modal [data-c="enlazar"]'); a.page.wait_for_timeout(300)
    assert a.ev("S.movimientos.length") == n1 + 1          # solo la salida de la cuenta principal
    assert a.ev("Calc.saldo(cuentaById('c'))") == sc         # el efectivo no se duplica
    assert a.ev("S.movimientos.find(m => m.id === 'ef1').tipo") == 'transferencia'


def test_conceptos_del_banco_sin_txt(app):
    """Los movimientos ya importados con «/TXT/» delante se corrigen solos al abrir la app (una vez), y las reglas aprendidas también."""
    a = app
    a.ev("""(async () => {
      const m = { id: 'bk1', cuenta_id: 'a', fecha: '2026-11-10', mes_imputacion: '2026-11-01', concepto: '/TXT/PAGO MOVIL EN FARMACIA LUNA', importe: -8.5, tipo: 'gasto', hash_import: 'banco|u9:1', origen: 'import' };
      await DB.insert('movimientos', [m]); S.movimientos.push(m);
      S.reglas_categoria.push({ id: 'rg1', patron: 'txt farmacia luna', tipo_mov: 'gasto', categoria_id: 'g3', activa: true });
      S._conceptosBanco = false; for (const f of AfterLoad) { try { await f(); } catch (e) {} }
    })()""")
    a.page.wait_for_timeout(300)
    assert a.ev("S.movimientos.find(m => m.id === 'bk1').concepto") == 'PAGO MOVIL EN FARMACIA LUNA'
    assert a.ev("S.reglas_categoria.find(r => r.id === 'rg1').patron") == 'farmacia luna'
    assert a.ev("limpiarConceptoBanco('/TXT/Bizum de Ana')") == 'Bizum de Ana' and a.ev("limpiarConceptoBanco('Recibo 3/4 luz')") == 'Recibo 3/4 luz'


def test_lo_pulsable_muestra_la_mano(app):
    a = app
    a.ir('dashboard')
    for sel in ('.an-mini', '.fe-card', '.kpi.clickable'):
        if a.page.locator(sel).count():
            assert a.ev(f"getComputedStyle(document.querySelector('{sel}')).cursor") == 'pointer', sel


def test_banco_no_reimporta_movimiento_dividido(app):
    """Mercadona −120,50 dividido en 90,50 + 30: cuando el banco trae el cargo entero (aunque sea con otra referencia
    o con la fecha movida un par de días), se reconoce por la suma de las partes y no se vuelve a importar."""
    a = app
    a.ev("""(async () => {
      const m = S.movimientos.find(x => x.id === 'm3');
      await dividirMovimiento(m, [{ importe: -90.5, categoria_id: 'g4' }, { importe: -30, categoria_id: 'gR' }], null);
      __T.banco_cuentas.push({uid:'u7', banco:'Unicaja Banco', iban:'ES..7', nombre:'Unicaja', cuenta_id:'a', desde:'2026-11-01', saldo:1, created_at:'2026-11-01'});
      __T.banco_mov.push({id:'u7:1', cuenta_uid:'u7', fecha:'2026-11-06', importe:-120.5, concepto:'COMPRA MERCADONA', estado:'nuevo'});
    })()""")
    a.page.wait_for_timeout(300)
    partes = a.ev("S.movimientos.filter(m => m.concepto === 'Mercadona' && m.fecha === '2026-11-05').map(m => m.hash_import)")
    assert len(partes) == 2 and all(partes) and any(h.endswith('~parte2') for h in partes)   # las dos partes comparten marca
    n0 = a.ev("S.movimientos.length")
    a.ev("cargarBanco().then(() => procesarBanco({silencioso:true}))"); a.page.wait_for_timeout(800)
    assert a.ev("S.movimientos.length") == n0
    assert a.ev("__T.banco_mov.find(m => m.id === 'u7:1').estado") == 'duplicado'


def test_cargo_dividido_reimportado_sale_como_raro(app):
    """Si ya se coló (100 € junto a sus partes 70 + 30), «Cargos raros» lo marca como duplicado para borrarlo."""
    a = app
    a.ev("""(async () => {
      const m = S.movimientos.find(x => x.id === 'm3');
      await dividirMovimiento(m, [{ importe: -90.5, categoria_id: 'g4' }, { importe: -30, categoria_id: 'gR' }], null);
      const dup = { id: 'dupx', cuenta_id: 'a', fecha: '2026-11-05', mes_imputacion: '2026-11-01', concepto: 'COMPRA MERCADONA', importe: -120.5, tipo: 'gasto', categoria_id: 'g4', hash_import: 'banco|u7:9', origen: 'import' };
      await DB.insert('movimientos', [dup]); await reloadTable('movimientos');
    })()""")
    a.page.wait_for_timeout(300)
    r = a.ev("(motivosRaro(S.movimientos.find(m => m.id === 'dupx')) || []).map(x => x.txt())")
    assert any('ya lo dividiste' in t for t in r), r
    partes = a.ev("S.movimientos.filter(m => m.concepto === 'Mercadona' && m.fecha === '2026-11-05').map(m => (motivosRaro(m) || []).some(x => x.txt().includes('dividiste')))")
    assert partes == [False, False]
