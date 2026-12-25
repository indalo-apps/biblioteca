# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 3.26 (auditoría de usabilidad al leer): márgenes, zonas, tiradores, notas al pie, aviso del subrayado, Volver, Aa,
# barras, oscuro, barra de abajo, tabla, Buscar, total de páginas, enlaces a webs y actualización. Uso:
#   python3 -m http.server 8123 &   (desde la carpeta de la app)   y   python3 tests/lector/v326.py
import os, sys, tempfile, zipfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(AQUI, ".."))
import hacer_epub as h
URL = os.environ.get("URL", "http://localhost:8123/"); FOTOS = os.environ.get("FOTOS")
# el tercer capítulo, largo, con una nota y una tabla ancha en medio
def cap3():
    fila = lambda t, xs: "<tr>" + "".join(f"<{t}>{x}</{t}>" for x in xs) + "</tr>"
    tabla = "<table>" + fila("th", ["Responsabilidad", "Extracontractual", "Desproporcionada", "Reconocimiento", "Interpretación", "Observaciones"]) + fila("td", ["1.000.000"] * 6) + "</table>"
    ps = [f"<p>{p}</p>" for p in h.parrafos(60)]; ps.insert(20, tabla)
    ps.insert(4, '<p>Una llamada en mitad de una frase cualquiera del texto<sup><a href="notas.xhtml#n1" epub:type="noteref">7</a></sup> que sigue con más palabras y termina mucho después de la llamada.</p>')
    return h.xhtml("Capítulo 3", '<section><h1 id="c3">Capítulo tercero</h1>' + "".join(ps) + "</section>")
h.cap3 = cap3
LIBRO = os.path.join(tempfile.gettempdir(), "biblioteca_v326.epub"); h.hacer(LIBRO)
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
MOVIL = dict(viewport={"width": 393, "height": 852}, has_touch=True, is_mobile=True)
def abre(b, **o):
    ctx = b.new_context(bypass_csp=True, service_workers="block", **o); pg = ctx.new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(500); pg.evaluate("()=>{store.set('bib.visto-ayuda',1);irVista('todo')}"); pg.wait_for_timeout(200)
    pg.set_input_files("#f-libro", LIBRO); pg.wait_for_selector(".lib", timeout=20000); pg.wait_for_timeout(300)
    pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(700)
    return ctx, pg, ctx.new_cdp_session(pg)
def ir(pg, cap=3, pag=0): pg.evaluate("([c,p])=>lector.irACap(c,'ini').then(()=>{lector.pag=p;lector.mover(false);lector.emitir();quitaVolver();$('#lector').classList.remove('chrome')})", [cap, pag]); pg.wait_for_timeout(400)
P = lambda pg: pg.evaluate("()=>[lector.cap,lector.pag]")
barras = lambda pg: pg.evaluate("()=>$('#lector').classList.contains('chrome')")
aviso = lambda pg: pg.evaluate("()=>$('#toast').classList.contains('on')?$('#toast').textContent:''")
def tap(pg, x, y, ms=420): pg.touchscreen.tap(x, y); pg.wait_for_timeout(ms)
def dedo(c, t, x=0, y=0): c.send("Input.dispatchTouchEvent", {"type": t, "touchPoints": [] if t == "touchEnd" else [{"x": x, "y": y, "id": 1}]})
def arrastra(pg, c, x0, y0, x1, y1, espera=0):
    dedo(c, "touchStart", x0, y0); pg.wait_for_timeout(espera)
    for i in range(1, 11): dedo(c, "touchMove", x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); pg.wait_for_timeout(20)
    dedo(c, "touchEnd"); pg.wait_for_timeout(400)
def lineas(pg):
    f = pg.evaluate("()=>{lector.pt=null;return lector.fichas().map(f=>f.r[0]).filter(r=>r.left>=0&&r.left<innerWidth).map(r=>[r.left+r.width/2,r.top+r.height/2])}")
    ys = sorted({round(y) for _, y in f}); return [[p for p in f if round(p[1]) == y] for y in ys]
def subraya(pg, c, a, z): arrastra(pg, c, a[0], a[1], z[0], z[1], 520)
def foto(pg, n):
    if FOTOS: pg.screenshot(path=os.path.join(FOTOS, n + ".png"))
R = "q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}"

with sync_playwright() as p:
    b = p.chromium.launch()
    print("  -- márgenes y zonas --")
    for n, vp, dos in [("iPhone", (393, 852), True), ("iPad vertical", (834, 1194), True), ("iPad horizontal, dos páginas", (1194, 834), True), ("iPad horizontal, una página", (1194, 834), False)]:
        ctx, pg, c = abre(b, viewport={"width": vp[0], "height": vp[1]}, has_touch=True); w, al = vp
        pg.evaluate("d=>{PREF.lector.dos=d;aplicaPrefLector(true)}", dos); pg.wait_for_timeout(300)
        r = []
        for x in (w - 4, 4):
            ir(pg, 3, 2); tap(pg, x, al / 2); r.append(P(pg)[1])
        ok(r == [3, 1], f"{n}: tocar en el borde de la pantalla pasa página ({r})")
        v = pg.evaluate(R, "#lt-view"); ir(pg, 3, 2); tap(pg, v[2] - 8, al / 2); ok(P(pg)[1] == 3, f"{n}: tocar en el borde del texto pasa página")
        ir(pg, 3, 2); tap(pg, w / 2, 20); ok(P(pg)[1] == 2 and barras(pg), f"{n}: el centro saca las barras, también arriba del texto")
        pg.evaluate("()=>{PREF.lector.continuo=true;aplicaPrefLector(true)}"); pg.wait_for_timeout(400)
        g = pg.evaluate("()=>{const c=lector.cols.getBoundingClientRect();return [c.left,innerWidth-c.right,lector.view.clientWidth]}")
        ok(abs(g[0] - g[1]) < 3 and g[0] >= 14 and g[2] >= w - 1, f"{n}, continuo: la caja ocupa todo el ancho y el texto sigue centrado ({g})")
        m = []
        for x in (6, w / 2, w - 6):
            pg.evaluate("()=>{$('#lector').classList.add('chrome');lector.view.scrollTop=600}"); pg.wait_for_timeout(250)
            arrastra(pg, c, x, al * .7, x, al * .4); pg.wait_for_timeout(500); m.append(round(pg.evaluate("()=>lector.view.scrollTop") - 600))
        ok(min(m) > 150, f"{n}, continuo: el texto se mueve deslizando en los márgenes ({m})")
        ok(not barras(pg), f"{n}, continuo: al deslizar se quitan las barras")
        tap(pg, 6, al / 2); ok(barras(pg), f"{n}, continuo: un toque en el margen saca las barras")
        ctx.close()

    print("  -- subrayar y seguir --")
    ctx, pg, c = abre(b, **MOVIL)
    t0 = pg.evaluate("()=>pagTotal()"); ir(pg, 3, 3); t1 = pg.evaluate("()=>pagTotal()")
    ok(abs(t1 - t0) / t1 < .3, f"el total de páginas de la portada se parece al de después ({t0} → {t1})")
    N = "()=>[...MARC.values()].flat().length"
    L = lineas(pg); subraya(pg, c, L[2][1], L[3][-2])
    ok("Importante" in aviso(pg) and not pg.evaluate("()=>$('#toast').classList.contains('alto')"), "subrayar arriba: el aviso sale abajo")
    p0 = P(pg)[1]; tap(pg, 375, 400); ok(P(pg)[1] == p0 + 1 and not aviso(pg), "el primer toque tras subrayar pasa página y quita el aviso")
    ir(pg, 3, p0); L = lineas(pg); subraya(pg, c, L[-3][1], L[-2][-2])
    t = pg.evaluate("()=>{const t=$('#toast');return [t.offsetTop,t.offsetTop+t.offsetHeight]}"); asa = pg.evaluate("()=>{const e=document.querySelector('.asa-fin').getBoundingClientRect();const x=document.elementFromPoint(e.left+22,e.top+e.height/2);return !!x&&x.classList.contains('asa')}")
    ok(t[1] < L[-3][0][1] and asa, f"subrayar abajo: el aviso sale arriba y el tirador se puede coger ({t})"); foto(pg, "aviso-arriba")
    n = pg.evaluate(N); pg.click("#toast .toast-act"); pg.wait_for_timeout(350); a = aviso(pg); n1 = pg.evaluate(N)
    pg.click("#toast .toast-act"); pg.wait_for_timeout(350); ok("deshecho" in a and n1 == n - 1 and pg.evaluate(N) == n, "«Deshacer» lo dice y se puede «Rehacer»")
    pg.evaluate("()=>{lector.quitaAsas();modoSubrayar(true)}"); pg.wait_for_timeout(300); L = lineas(pg)
    pg.evaluate("()=>$('#toast').classList.remove('on')"); arrastra(pg, c, *L[1][1], *L[1][-1]); n = pg.evaluate(N)
    alto = pg.evaluate("()=>$('#toast').offsetHeight"); ok(alto < 60 and pg.locator("#toast [data-tc]").count() == 0 and "Deshacer" in aviso(pg), f"modo Subrayar: aviso de una línea, sin repetir los colores ({alto} px)")
    pg.evaluate("()=>modoSubrayar(false)"); pg.wait_for_timeout(300); pg.evaluate("()=>{lector.quitaAsas();$('#toast').classList.remove('on')}")

    print("  -- notas al pie, enlaces y tabla --")
    ir(pg, 3, 0); q = None
    for _ in range(12):
        q = pg.evaluate("()=>{const r=[...lector.cols.querySelectorAll('a')].filter(a=>a.textContent==='7').map(a=>a.getBoundingClientRect()).find(r=>r.left>=0&&r.left<innerWidth);return r?[r.left+r.width/2,r.top+r.height/2]:null}")
        if q: break
        tap(pg, 380, 400, 300)
    for dx, dy, t in [(0, 0, "encima"), (14, 0, "14 px al lado"), (0, 16, "16 px por debajo")]:
        tap(pg, q[0] + dx, q[1] + dy, 500); ok("nota número uno" in pg.inner_text("#sheet"), f"nota al pie: se abre tocando {t}"); pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(150)
    for _ in range(20):
        tb = pg.evaluate("()=>{const r=lector.cols.querySelector('table').getBoundingClientRect();return r.left>=0&&r.left<innerWidth?[r.top,getComputedStyle(lector.cols.querySelector('table'),'::before').content]:null}")
        if tb: break
        tap(pg, 380, 300, 280)
    ok(tb and "tócala" in tb[1], f"la tabla ancha avisa arriba de que se puede tocar ({tb})"); foto(pg, "tabla")
    ir(pg, 1, 0)
    for _ in range(12):
        q = pg.evaluate("()=>{const r=[...lector.cols.querySelectorAll('a')].filter(a=>a.dataset.ext).map(a=>a.getClientRects()[0]).find(r=>r.left>=0&&r.left<innerWidth);return r?[r.left+r.width/2,r.top+r.height/2]:null}")
        if q: break
        tap(pg, 380, 500, 300)
    tap(pg, *q, 500); e = pg.locator("#sheet a[data-x=abrir]")
    ok(e.count() == 1 and e.get_attribute("href") == "https://example.com/x" and "noopener" in e.get_attribute("rel") and "https://example.com/x" in pg.inner_text("#sheet"), "un enlace a una web enseña la dirección, con Abrir y Copiar"); foto(pg, "enlace")
    pg.evaluate("()=>{cerrarHoja(true);hojaEnlace('javascript:alert(1)')}"); ok(pg.locator("#sheet a").count() == 0, "un enlace que no es http no se puede abrir"); pg.evaluate("()=>cerrarHoja(true)")

    print("  -- barras, Volver y Buscar --")
    ir(pg, 3, 2); tap(pg, 196, 400); b0 = barras(pg)
    q = pg.evaluate("()=>{const q=$('#lt-cap-q');return [q.textContent,q.scrollWidth<=q.clientWidth,$('#lt-prog-t').textContent]}"); ok("min" in q[0] and q[1], f"lo que queda del capítulo cabe entero ({q})"); foto(pg, "barras")
    tap(pg, 380, 400); ok(b0 and not barras(pg) and P(pg)[1] == 3, "pasar página quita las barras")
    pg.evaluate("()=>irA(3,0)"); pg.wait_for_timeout(500); v = pg.evaluate(R, "#lt-volver"); tx = pg.evaluate(R, "#lt-view")
    ok(v[1] >= tx[3] and v[3] <= 852 and v[3] - v[1] >= 42, f"«Volver» no pisa el texto (texto hasta {tx[3]}, botón {v[1]}–{v[3]})"); foto(pg, "volver")
    vis = lambda: pg.is_visible("#lt-volver")
    for _ in range(4): tap(pg, 380, 400, 280)
    a = vis(); [tap(pg, 380, 400, 280) for _ in range(2)]; ok(a and not vis(), "«Volver» sigue unas páginas y luego se quita solo")
    ir(pg, 3, 5); desde = P(pg); pg.evaluate("()=>abrirBuscar()"); pg.wait_for_timeout(200); pg.fill("#bq", "contrato"); pg.wait_for_timeout(1500)
    pg.click("#bq-r [data-k='9']"); pg.wait_for_timeout(600); ok(pg.inner_text("#vv-n").startswith("10/"), f"tras elegir un resultado, dice cuál es ({pg.inner_text('#vv-n')})"); foto(pg, "buscar-nav")
    v = pg.evaluate(R, "#lt-volver"); f = [pg.evaluate(R, "#lt-capant"), pg.evaluate(R, "#lt-capsig")]; ok(v[0] >= f[0][2] - 1 and v[2] <= f[1][0] + 1, f"y cabe entre las flechas de capítulo ({v[0]}–{v[2]})")
    pg.click("[data-a=res-sig]"); pg.wait_for_timeout(500); ok(pg.inner_text("#vv-n").startswith("11/") and pg.evaluate("()=>lector.busca.ini===BUSQ.res[10].ini"), "la flecha lleva al siguiente y lo señala")
    pg.evaluate("()=>abrirBuscar()"); pg.wait_for_timeout(400)
    ok(pg.evaluate("()=>{const e=$('#bq-r [aria-current]');if(!e)return false;const r=e.getBoundingClientRect();return e.dataset.k==='10'&&e.textContent.includes('último visto')&&r.top>0&&r.bottom<innerHeight}"), "al volver a Buscar, el último visto sale marcado y a la vista"); foto(pg, "buscar-lista")
    pg.evaluate("()=>cerrarHoja(true)"); pg.click("#lt-volver [data-a=volver]"); pg.wait_for_timeout(500); ok(P(pg) == desde and not vis(), "«Volver» regresa a donde estabas antes de buscar")

    print("  -- Aa --")
    pg.evaluate("()=>abrirTexto()"); pg.wait_for_timeout(400); s = pg.evaluate(R, "#sheet .sheet")
    ok(s[1] > 400 and pg.evaluate("()=>getComputedStyle($('#sheet .sheet-bg')).backgroundColor") == "rgba(0, 0, 0, 0)", f"Aa deja ver media página, sin velo (empieza en {s[1]})")
    h0 = pg.evaluate("()=>getComputedStyle(lector.cols).fontSize"); pg.click("#sheet [data-fs='1']"); pg.wait_for_timeout(300); ok(pg.evaluate("()=>getComputedStyle(lector.cols).fontSize") != h0, "y el texto cambia detrás"); foto(pg, "aa")
    pg.evaluate("()=>cerrarHoja(true)")

    print("  -- la app no se recarga leyendo --")
    ok(not pg.evaluate("()=>seguroRecargar()"), "con un libro abierto, espera")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(700); ok(pg.evaluate("()=>seguroRecargar()"), "al salir del libro, ya puede"); ctx.close()

    print("  -- subrayados en oscuro --")
    ctx, pg, c = abre(b, color_scheme="dark", **MOVIL); ir(pg, 3, 3)
    M = """()=>{const out=[],nu=v=>(v.match(/[\\d.]+/g)||[]).map(Number);for(const cl of [{},COLS_CLARIDAD])for(const t of ['original','silencio','papel','negrita','calma','enfocado'])for(const d of ['oscuro','claro']){
      if(d==='claro'&&t!=='silencio')continue;PREF.lector.sub.cols=cl;lector.setSub(PREF.lector.sub);const l=$('#lector');l.dataset.lt=t;l.dataset.ld=d;const cs=getComputedStyle(l),bg=nu(cs.backgroundColor).slice(0,3),fg=nu(cs.color).slice(0,3),filos=[];
      for(const c of ['amarillo','rosa','verde','azul','linea']){const e=document.createElement('div');e.className='hm hm-'+c;$('#lt-cols').append(e);const q=getComputedStyle(e),f=nu(q.backgroundColor),r=mezcla(f.slice(0,3),bg,f[3]==null?1:f[3]),b=c==='linea'?r:nu(q.boxShadow).slice(0,3);e.remove();
        out.push([t,d,c,contr(b,bg),c==='linea'?9:contr(fg,r)]);if(c!=='linea')filos.push(lumR(b))}
      out.push([t,d,'orden',filos.every((v,i)=>!i||v<=filos[i-1]+.01)?9:0,9])}return out}"""
    r = pg.evaluate(M); mal = [x for x in r if x[3] < 3 or x[4] < 4.4]
    ok(not mal, f"en los temas oscuros, filo con 3 o más de contraste, de más claro a más oscuro, y letra legible {mal[:4]}")
    pg.evaluate("()=>{PREF.lector.sub.cols={};lector.setSub(PREF.lector.sub);aplicaPrefLector(true)}"); L = lineas(pg)
    for k, i in [("amarillo", 1), ("rosa", 4), ("verde", 7), ("azul", 10), ("linea", 13)]:
        pg.evaluate("k=>{lector.color=k}", k); subraya(pg, c, L[i][0], L[i + 1][-1]); pg.evaluate("()=>{lector.quitaAsas();$('#toast').classList.remove('on')}"); pg.wait_for_timeout(250)
    foto(pg, "oscuro"); ctx.close(); b.close()

    # el motor de Safari (en GitHub está instalado; si no, no se pasa): aquí no hay arrastre de dedo, solo toques y medidas
    # con perfil en disco: en el modo privado, WebKit no deja guardar archivos en IndexedDB y no se puede añadir un libro
    try: b = p.webkit.launch_persistent_context(tempfile.mkdtemp(), bypass_csp=True, viewport={"width": 834, "height": 1194}, has_touch=True, color_scheme="dark")
    except Exception: b = None; print("  (WebKit no está instalado: no se pasa)")
    if b:
        print("  -- WebKit --")
        pg = b.new_page()
        pg.on("pageerror", lambda e: ok(False, "WebKit: error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>{store.set('bib.visto-ayuda',1);irVista('todo')}"); pg.wait_for_timeout(300)
        pg.set_input_files("#f-libro", LIBRO); 
        try: pg.wait_for_selector(".lib", timeout=30000)
        except Exception: print("    aviso:", pg.inner_text("#toast"), "|", pg.evaluate("()=>DB.todos('libros').then(l=>l.length+' libros').catch(e=>String(e))")); raise
        pg.wait_for_timeout(500)
        pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1200)
        r = []
        for x in (830, 4): ir(pg, 3, 2); tap(pg, x, 600, 700); r.append(P(pg)[1])
        ok(r == [3, 1], f"WebKit: tocar en el borde de la pantalla pasa página ({r})")
        pg.evaluate("()=>{PREF.lector.continuo=true;aplicaPrefLector(true)}"); pg.wait_for_timeout(600)
        g = pg.evaluate("()=>{const c=lector.cols.getBoundingClientRect(),v=lector.view;v.scrollTop=600;return [c.left,innerWidth-c.right,v.clientWidth,v.scrollTop,v.scrollWidth]}")
        ok(abs(g[0] - g[1]) < 20 and g[2] >= 810 and g[3] == 600 and g[4] <= g[2] + 1, f"WebKit, continuo: la caja que se desplaza ocupa todo el ancho y el texto sigue centrado ({g})")
        n = pg.evaluate("()=>{const e=document.createElement('div');e.className='hm hm-azul';$('#lt-cols').append(e);const q=getComputedStyle(e);const r=[q.boxShadow,q.backgroundColor];e.remove();return r}")
        ok("inset" in n[0], f"WebKit: en oscuro, el subrayado lleva su filo ({n})"); b.close()
print("FALLAN" if fallos else "TODO BIEN", len(fallos)); sys.exit(1 if fallos else 0)
