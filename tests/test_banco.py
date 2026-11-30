"""Banco conectado: los movimientos que deja la tarea diaria se clasifican y pasan a la app sin duplicar."""


def test_banco_importa_clasifica_y_no_duplica(app):
    a = app
    a.ev("""(() => {
      __T.banco_cuentas.push({uid:'u1', banco:'Unicaja Banco', iban:'ES12...1234', nombre:'Cuenta Unicaja', cuenta_id:null, desde:null, saldo:1234.56, created_at:'2026-11-01'});
      const hoy = todayISO(), ayer = addDias(hoy, -1);
      const existente = S.movimientos.filter(m => m.cuenta_id === 'a').sort((x, y) => x.fecha < y.fecha ? 1 : -1)[0];
      __T.banco_mov.push(
        {id:'u1:1', cuenta_uid:'u1', fecha: ayer, importe:-62.40, concepto:'COMPRA MERCADONA GRANADA', estado:'nuevo'},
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
    assert a.ev("S.movimientos.length") == n0 + 2
    est = a.ev("Object.fromEntries(__T.banco_mov.map(m => [m.id, m.estado]))")
    assert est['u1:1'] == 'importado' and est['u1:3'] == 'duplicado' and est['u1:4'] == 'anterior'
    # Segunda pasada: nada nuevo
    a.ev("cargarBanco()"); a.page.wait_for_timeout(200)
    assert a.ev("procesarBanco({silencioso:true})") is not None
    a.page.wait_for_timeout(300)
    assert a.ev("S.movimientos.length") == n0 + 2
