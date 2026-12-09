# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de Biblioteca con Playwright (Chromium). Uso:
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &        (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/prueba.py
import os, sys, json, subprocess
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = os.path.join(os.path.dirname(__file__), "datos", "prueba.epub")
fallos = []
def espera_hoja(pg):
    pg.wait_for_timeout(500)
def ok(cond, msg):
    print(("  ✓ " if cond else "  ✗ ") + msg)
    if not cond: fallos.append(msg)
def touch(cdp, pts):
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": pts[0][0], "y": pts[0][1]}]})
    for x, y in pts[1:]:
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y}]})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
def fichas(pg):
    return pg.evaluate("()=>lector.fichas().map(x=>({i:x.i,r:x.r.map(r=>[r.left,r.top,r.right,r.bottom])}))")
def arrastra(pg, cdp, i0, i1):
    ft = fichas(pg); a = ft[i0]["r"][0]; z = ft[i1]["r"][0]
    pts = [(a[0] + 3, (a[1] + a[3]) / 2)]
    for k in range(1, 6): pts.append((a[0] + (z[2] - a[0]) * k / 6, (a[1] + a[3]) / 2 + (z[1] - a[1]) * k / 6))
    pts.append(((z[0] + z[2]) / 2, (z[1] + z[3]) / 2)); touch(cdp, pts); pg.wait_for_timeout(300)
def axe(pg, nombre):
    pg.add_script_tag(path=AXE) if not pg.evaluate("()=>!!window.axe") else None
    r = pg.evaluate("()=>axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    ok(not r, f"axe sin avisos en {nombre}" + ("" if not r else " → " + "; ".join(r)))

def centro(r): return ((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)
def pulsa_largo(pg, cdp, a, z=None):
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": a[0], "y": a[1]}]})
    pg.wait_for_timeout(650)
    if z:
        for k in range(1, 5): cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": a[0] + (z[0] - a[0]) * k / 4, "y": a[1] + (z[1] - a[1]) * k / 4}]})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(400)
def nmarc(pg, cap): return pg.evaluate(f"()=>(MARC.get({cap})||[]).length")

def nuevas_11(pg, cdp, ctx, vp):
    print("  -- 1.1 --")
    # ---------- resumen ----------
    pg.click("[data-tab=editar]") if pg.locator("[data-tab=editar]").count() else None
    pg.check("#o-ubic"); pg.wait_for_timeout(200)
    pg.click("[data-tab=ver]"); pg.wait_for_timeout(200)
    ok(pg.locator(".doc .rd-d").count() > 0 and "%" in pg.inner_text(".doc .rd-d >> nth=0"), "con «dónde está» cada cita lleva su %")
    pg.click("[data-tab=editar]"); pg.wait_for_timeout(200)
    pg.click("[data-r=todos-no]"); pg.wait_for_timeout(300); ok(pg.inner_text("#r-cuenta").startswith("0 de"), "«Quitar todos» deja el resumen vacío")
    pg.click("[data-r=todos-si]"); pg.wait_for_timeout(300); ok(not pg.inner_text("#r-cuenta").startswith("0 de"), "«Incluir todos» los vuelve a meter")
    c0 = pg.inner_text("#r-cuenta")
    ok(pg.locator("[data-tipo]").count() >= 2, "salen los tipos de subrayado usados")
    pg.locator("[data-tipo]").first.uncheck(); pg.wait_for_timeout(200)
    ok(pg.inner_text("#r-cuenta") != c0, f"quitar un tipo de subrayado cambia lo que entra en el resumen ({c0} → {pg.inner_text('#r-cuenta')[:12]})")
    pg.locator("[data-tipo]").first.check(); pg.wait_for_timeout(200)
    pg.locator("[data-ret-b]").first.click(); pg.wait_for_timeout(200)
    ok(pg.locator("textarea.ret").count() == 1, "«Retocar texto» abre el texto de la cita")
    pg.fill("textarea.ret", "Texto retocado de prueba"); pg.wait_for_timeout(600)
    axe(pg, "resumen con opciones y cita en edición")
    pg.locator("[data-ret-b]").first.click(); pg.wait_for_timeout(300)
    pg.click("[data-tab=ver]"); pg.wait_for_timeout(200)
    ok("Texto retocado de prueba" in pg.inner_text(".doc"), "el resumen usa el texto retocado")
    pg.click("[data-tab=editar]"); pg.wait_for_timeout(200)
    pg.locator("[data-orig]").first.click(); pg.wait_for_timeout(300)
    ok(pg.locator("[data-orig]").count() == 0, "«Volver al original» quita el retoque")
    pg.uncheck("#o-ubic")
    # ---------- lector ----------
    pg.evaluate("()=>{location.hash='#leer/'+R.meta.id}"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(800)
    ok(pg.inner_text("#lt-titulo") == "El método de ver", "la barra de arriba muestra el título del libro")
    pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(400)
    rb = pg.inner_text("#lt-run-bot"); ok("quedan" in rb and "%" in rb, f"abajo dice cuántas páginas quedan en el capítulo («{rb}»)")
    # deslizador
    cap0 = pg.evaluate("()=>lector.cap")
    pg.evaluate("()=>{const r=document.getElementById('lt-prog');r.value=380;r.dispatchEvent(new Event('input'));r.dispatchEvent(new Event('change'))}"); pg.wait_for_timeout(700)
    ok(pg.evaluate("()=>lector.cap") != cap0, "la barra de progreso lleva a otra parte del libro")
    ok(pg.is_visible("#lt-volver"), "tras saltar aparece «Volver a donde estaba»")
    pg.click("#lt-volver [data-a=volver]"); pg.wait_for_timeout(700)
    ok(pg.evaluate("()=>lector.cap") == cap0 and not pg.is_visible("#lt-volver"), "«Volver» regresa a la página de antes")
    # página que sigue al dedo
    p0 = pg.evaluate("()=>lector.pag"); y = vp["height"] / 2
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 300, "y": y}]})
    for x in (280, 240, 200, 160):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y}]}); pg.wait_for_timeout(16)
    sigue = pg.evaluate("()=>document.getElementById('lt-cols').style.transform")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(500)
    ok(sigue.startswith("translateX(-") and pg.evaluate("()=>lector.pag") == p0 + 1, f"la página sigue al dedo ({sigue}) y pasa al soltar")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 200, "y": y}]})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 215, "y": y}]}); pg.wait_for_timeout(300)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 225, "y": y}]})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(500)
    ok(pg.evaluate("()=>lector.pag") == p0 + 1, "un arrastre corto y lento no pasa de página")
    # pulsación larga: subrayar sin entrar en el modo
    pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(400)
    n0 = nmarc(pg, 3); ft = fichas(pg)
    pulsa_largo(pg, cdp, centro(ft[5]["r"][0]), centro(ft[9]["r"][0]))
    ms = pg.evaluate("()=>(MARC.get(3)||[]).map(m=>[m.color,m.texto])")
    ok(len(ms) == n0 + 1 and pg.evaluate("()=>lector.modo") == "off", f"mantener el dedo y arrastrar subraya sin entrar en el modo ({ms[-1] if ms else ''})")
    ok(pg.evaluate("()=>lector.pag") == 0, "y no pasa de página")
    pulsa_largo(pg, cdp, centro(ft[20]["r"][0]))
    una = pg.evaluate("()=>(MARC.get(3)||[]).find(m=>!/\\s/.test(m.texto))")
    ok(bool(una), "una pulsación larga sin mover subraya una palabra")
    touch(cdp, [centro(ft[20]["r"][0])]); pg.wait_for_timeout(500)
    ok(pg.locator("#sheet a[href*='dle.rae.es']").count() == 1, "la hoja de una palabra subrayada trae el botón del diccionario (RAE)")
    pg.click("#sheet .btn.primario"); pg.wait_for_timeout(200)
    # subrayar de un capítulo al siguiente
    pg.evaluate("()=>lector.irACap(2,'fin')"); pg.wait_for_timeout(400)
    pg.evaluate("()=>{document.getElementById('lector').classList.add('chrome')}"); pg.click("[data-a=subrayar]"); pg.wait_for_timeout(200); pg.click("[data-c=rosa]")
    ft = fichas(pg); a = centro(ft[-6]["r"][0])
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": a[0], "y": a[1]}]})
    for k in range(1, 4): cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": a[0] + (vp["width"] - 12 - a[0]) * k / 3, "y": a[1]}]})
    pg.wait_for_timeout(1250)
    ok(pg.evaluate("()=>lector.cap") == 3, "subrayando, el borde de la última página lleva al capítulo siguiente")
    ft = fichas(pg); z = centro(ft[6]["r"][0])
    cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": z[0], "y": z[1]}]}); pg.wait_for_timeout(100)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(500)
    r2 = pg.evaluate("()=>(MARC.get(2)||[]).filter(m=>m.color=='rosa').length"); r3 = pg.evaluate("()=>(MARC.get(3)||[]).filter(m=>m.color=='rosa'&&m.ini<5).length")
    ok(r2 == 1 and r3 == 1, f"el subrayado queda en los dos capítulos ({r2}+{r3})")
    pg.click(".toast-act"); pg.wait_for_timeout(500)
    r2 = pg.evaluate("()=>(MARC.get(2)||[]).filter(m=>m.color=='rosa').length"); r3 = pg.evaluate("()=>(MARC.get(3)||[]).filter(m=>m.color=='rosa').length")
    ok(r2 == 0 and r3 == 0, "Deshacer lo quita de los dos capítulos")
    pg.click("[data-a=listo]"); pg.wait_for_timeout(200)
    # nota al pie
    pg.evaluate("()=>lector.irACap(1,'ini')"); pg.wait_for_timeout(400)
    pg.evaluate("()=>{const a=document.querySelector('#lt-cols a[data-frag=n1]');const k=lector.T.nodos.findIndex(n=>a.contains(n));lector.irAOff(lector.T.ini[k])}"); pg.wait_for_timeout(400)
    r = pg.evaluate("()=>{const q=document.querySelector('#lt-cols a[data-frag=n1]').getBoundingClientRect();return [q.left,q.top,q.right,q.bottom]}")
    touch(cdp, [centro(r)]); pg.wait_for_timeout(500)
    ok(pg.locator(".nota-t").count() == 1 and "nota número uno" in pg.inner_text(".nota-t"), "tocar la llamada de una nota la abre en una ventanita")
    axe(pg, "nota al pie")
    pg.click("#sheet [data-x=ir]"); pg.wait_for_timeout(600)
    ok(pg.evaluate("()=>lector.cap") == 4 and pg.is_visible("#lt-volver"), "«Ir a la nota» lleva a las notas, con botón Volver")
    axe(pg, "lector con Volver")
    pg.click("#lt-volver [data-a=volver]"); pg.wait_for_timeout(600)
    ok(pg.evaluate("()=>lector.cap") == 1, "y Volver regresa al texto")
    # marcapáginas
    pg.evaluate("()=>accionLector('marcador')"); pg.wait_for_timeout(200)
    ok(pg.evaluate("()=>L.marcadores.length") == 1 and pg.is_visible("#lt-cinta"), "el marcapáginas se pone y se ve la cinta")
    pg.evaluate("()=>document.getElementById('lector').classList.add('chrome')"); pg.wait_for_timeout(200)
    ok(pg.get_attribute("[data-a=marcador]", "aria-pressed") == "true", "el botón del marcapáginas sale pulsado")
    axe(pg, "lector con barra de progreso")
    pg.click("[data-a=indice]"); espera_hoja(pg); pg.click("[data-tab=marcadores]"); pg.wait_for_timeout(200)
    ok(pg.locator("[data-mp]").count() == 1, "la pestaña Marcapáginas lo lista"); axe(pg, "Contenido · Marcapáginas")
    pg.click("[data-tab=indice]"); pg.click("#sheet .btn.block"); pg.wait_for_timeout(200)
    # buscar
    pg.evaluate("()=>document.getElementById('lector').classList.add('chrome')"); pg.click("[data-a=buscar]"); espera_hoja(pg)
    pg.fill("#bq", "MALETA pesáda"); pg.wait_for_timeout(1500)
    n = pg.locator("#bq-r [data-k]").count(); ok(n > 0, f"buscar encuentra la frase sin mirar tildes ni mayúsculas ({n})")
    axe(pg, "Buscar")
    pg.locator("#bq-r [data-k]").first.click(); pg.wait_for_timeout(700)
    ok(pg.evaluate("()=>!!lector.busca&&!!CSS.highlights.get('m-busca')"), "el resultado se señala en la página")
    # subrayados sin la API de resaltado (iOS antiguo)
    k = pg.evaluate("()=>{lector.simple=true;lector.pintar();const n=document.querySelectorAll('#lt-cols .hm').length;lector.limpiarPintura();lector.simple=false;lector.pintar();return n}")
    ok(k > 0, f"sin la API de resaltado, los subrayados se pintan con cajas ({k})")
    # ---------- biblioteca ----------
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(700)
    ok("subrayado" in pg.inner_text(".lib-i"), "la tarjeta del libro dice cuántos subrayados tiene")
    pg.click("[data-mas]"); espera_hoja(pg); pg.click("[data-x=cols]"); espera_hoja(pg)
    pg.fill("#col-n", "Derecho"); pg.press("#col-n", "Enter"); pg.wait_for_timeout(300)
    ok(pg.is_checked("#col-l input[data-c=Derecho]"), "se crea una colección y el libro entra en ella"); axe(pg, "Colecciones")
    pg.click("#sheet .btn.primario"); pg.wait_for_timeout(300)
    ok(pg.is_visible("#b-cols") and "Derecho" in pg.inner_text("#b-cols"), "la colección sale arriba para filtrar")
    pg.click("#b-cols [data-col=Derecho]"); pg.wait_for_timeout(200); ok(pg.locator(".lib").count() == 1, "filtrar por colección")
    pg.click("#b-cols [data-col='']")
    ok(pg.evaluate("()=>{FILTRO.q='zzzz';pintaEstante();const n=document.querySelectorAll('.lib').length;FILTRO.q='';pintaEstante();return n}") == 0, "buscar en la biblioteca filtra los libros")
    pg.evaluate("()=>{store.set('bib.ultima-copia',Date.now()-40*864e5);store.set('bib.copia-pospuesta',0);return renderBiblio()}"); pg.wait_for_timeout(300)
    ok(pg.locator("#aviso-copia .aviso").count() == 1, "si la última copia es vieja, sale el recordatorio"); axe(pg, "biblioteca con recordatorio")
    pg.click("#aviso-copia [data-x=luego]"); pg.wait_for_timeout(300); ok(pg.locator("#aviso-copia .aviso").count() == 0, "y se puede posponer")
    # quitar guardando los subrayados y volver a añadirlo
    nm = pg.evaluate("()=>DB.todos('marcas').then(m=>m.length)")
    pg.click("[data-mas]"); espera_hoja(pg); pg.click("[data-x=quitar]"); espera_hoja(pg); axe(pg, "quitar libro"); pg.click("[data-borrar=libro]"); pg.wait_for_timeout(500)
    ok(pg.locator(".lib").count() == 0 and pg.evaluate("()=>DB.todos('marcas').then(m=>m.length)") == nm, "quitar el libro guardando los subrayados")
    pg.set_input_files("#f-libro", EPUB); pg.wait_for_selector(".lib", timeout=20000); pg.wait_for_timeout(300)
    t = pg.inner_text("#toast"); ok("recuperado" in t, f"al añadirlo otra vez se recuperan («{t}»)")
    ok(pg.evaluate("()=>DB.todos('libros').then(l=>l[0].marcadores.length===1&&l[0].colecciones[0]==='Derecho')"), "con su marcapáginas y su colección")
    # copia completa con los libros
    pg.click("#b-ajustes"); espera_hoja(pg); axe(pg, "Ajustes 1.1")
    with pg.expect_download() as d: pg.click("[data-x=exportar-todo]")
    import zipfile
    zr = "/tmp/copia-completa.zip"; d.value.save_as(zr); zz = zipfile.ZipFile(zr).namelist()
    ok("biblioteca.json" in zz and any(x.startswith("libros/") and x.endswith(".epub") for x in zz), "la copia completa lleva los libros")
    pg.wait_for_timeout(300)
    pg.click("[data-mas]"); espera_hoja(pg); pg.click("[data-x=quitar]"); espera_hoja(pg); pg.click("[data-borrar=todo]"); pg.wait_for_timeout(500)
    pg.click("#b-ajustes"); espera_hoja(pg); pg.set_input_files("#f-copia", zr); pg.wait_for_selector(".lib", timeout=20000); pg.wait_for_timeout(600)
    ok(pg.evaluate("()=>DB.todos('marcas').then(m=>m.length)") == nm, "recuperar la copia completa devuelve el libro y sus subrayados")

with sync_playwright() as p:
    b = p.chromium.launch()
    for vp, nombre in (({"width": 390, "height": 844}, "iPhone 390"), ({"width": 375, "height": 667}, "iPhone SE 375")):
        print(f"\n== {nombre} ==")
        ctx = b.new_context(viewport=vp, device_scale_factor=2, is_mobile=True, has_touch=True, locale="es-ES", accept_downloads=True)
        pg = ctx.new_page(); logs = []
        pg.on("console", lambda m: logs.append(m.text) if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: logs.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(500)
        axe(pg, "biblioteca vacía")
        pg.set_input_files("#f-libro", EPUB); pg.wait_for_selector(".lib", timeout=20000)
        ok(pg.locator(".lib").count() == 1, "el libro se añade y sale en la estantería")
        pg.set_input_files("#f-libro", EPUB); pg.wait_for_timeout(1200)
        ok(pg.locator(".lib").count() == 1, "el mismo libro no se añade dos veces")
        axe(pg, "biblioteca con libro")
        pg.click("#b-ajustes"); pg.wait_for_timeout(300); axe(pg, "Ajustes"); (espera_hoja(pg), pg.click("#sheet .xbtn"))
        pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(700)
        cdp = ctx.new_cdp_session(pg)
        # contenido sin estilos del editor
        pg.evaluate("()=>lector.irACap(1,'ini')"); pg.wait_for_timeout(400)
        ok(pg.evaluate("()=>!document.querySelector('#lt-cols script,#lt-cols style,#lt-cols link')"), "se quitan scripts y estilos del editor")
        ok(pg.evaluate("()=>getComputedStyle(document.querySelector('#lt-cols p')).color!=='rgb(255, 0, 0)'"), "no se aplica el color rojo del CSS del libro")
        n = pg.evaluate("()=>lector.npag"); ok(n > 3, f"el capítulo se reparte en páginas ({n})")
        # nada se sale de la pantalla
        ok(pg.evaluate("()=>{const r=document.getElementById('lt-view').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}"), "la página cabe en la pantalla")
        # no hay selección nativa ni menú
        touch(cdp, [(195, 300)]); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>getSelection().isCollapsed"), "no queda texto seleccionado por el sistema")
        pg.evaluate("()=>document.getElementById('lector').classList.contains('chrome')||document.getElementById('lector').classList.add('chrome')")
        axe(pg, "lector con barras")
        pg.click("[data-a=subrayar]"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>lector.modo")=="sub", "el modo Subrayar se activa")
        axe(pg, "lector subrayando")
        for min_ in pg.evaluate("()=>[...document.querySelectorAll('#lt-bot button')].filter(b=>b.offsetParent).map(b=>{const r=b.getBoundingClientRect();return [b.textContent.trim(),r.width,r.height]})"):
            ok(min_[2] >= 44 and min_[1] >= 44, f"botón «{min_[0]}» mide al menos 44 px ({round(min_[1])}×{round(min_[2])})")
        ok(pg.evaluate("()=>[...document.querySelectorAll('#lt-bot button')].filter(b=>b.offsetParent).every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})"), "los botones de la barra no se salen por los lados")
        # subrayar
        arrastra(pg, cdp, 8, 16)
        ms = pg.evaluate("()=>MARC.get(lector.cap)||[]"); ok(len(ms) == 1 and ms[0]["texto"].startswith("medir"), f"el dedo subraya palabras enteras → «{ms[0]['texto'] if ms else ''}»")
        ok(pg.evaluate("()=>!!(CSS.highlights.get('m-amarillo'))"), "el subrayado se pinta")
        ok(pg.evaluate("()=>getSelection().isCollapsed"), "sigue sin haber selección nativa")
        # solapar con otro color recorta
        pg.click("[data-c=verde]"); arrastra(pg, cdp, 12, 22)
        ms = pg.evaluate("()=>(MARC.get(lector.cap)||[]).map(m=>[m.color,m.texto])")
        ok(len(ms) == 2 and ms[0][0] == "amarillo" and ms[1][0] == "verde", f"un subrayado de otro color recorta el anterior {ms}")
        # misma color se funde
        pg.click("[data-c=verde]"); arrastra(pg, cdp, 20, 26)
        ms = pg.evaluate("()=>(MARC.get(lector.cap)||[]).filter(m=>m.color=='verde').length"); ok(ms == 1, "dos subrayados del mismo color que se tocan se funden")
        # goma
        pg.click("[data-modo=borrar]"); arrastra(pg, cdp, 13, 15)
        ms = pg.evaluate("()=>(MARC.get(lector.cap)||[]).map(m=>[m.color,m.texto])"); ok(len(ms) >= 2, f"la goma parte el subrayado {ms}")
        # deshacer
        pg.click(".toast-act"); pg.wait_for_timeout(400)
        ms2 = pg.evaluate("()=>(MARC.get(lector.cap)||[]).map(m=>[m.color,m.texto])"); ok(ms2 != ms, "Deshacer devuelve el subrayado")
        # texto entre bloques lleva espacio
        pg.click("[data-c=azul]")
        # ir al final de la página 0 hacia la siguiente con arrastre al borde (cambio de página mientras se arrastra)
        ft = fichas(pg); last = ft[-1]["r"][0]; first = ft[len(ft) - 12]["r"][0]
        antes = pg.evaluate("()=>lector.pag")
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": first[0] + 3, "y": (first[1] + first[3]) / 2}]})
        for k in range(1, 5): cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": first[0] + (vp["width"] - 20 - first[0]) * k / 4, "y": (last[1] + last[3]) / 2}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": vp["width"] - 12, "y": (last[1] + last[3]) / 2}]})
        pg.wait_for_timeout(1500)
        despues = pg.evaluate("()=>lector.pag"); ok(despues >= antes + 1, f"mantener el dedo en el borde pasa de página al subrayar ({antes}→{despues})")
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 150, "y": 200}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(400)
        t = pg.evaluate("()=>(MARC.get(lector.cap)||[]).filter(m=>m.color=='azul').map(m=>m.texto)")
        ok(len(t) == 1 and len(t[0]) > 100, f"se puede subrayar a través de dos páginas ({len(t[0]) if t else 0} caracteres)")
        pg.click("[data-a=listo]")
        # cambiar tamaño de letra conserva el sitio
        pg.evaluate("()=>lector.irACap(1,{off:2200})"); pg.wait_for_timeout(500)
        off0 = pg.evaluate("()=>lector.offActual()")
        pg.evaluate("()=>{PREF.lector.fs=28;aplicaPrefLector(true)}"); pg.wait_for_timeout(400)
        off1 = pg.evaluate("()=>lector.offActual()")
        ok(pg.evaluate("(o)=>lector.paginaDe(o)===lector.pag",off0), f"al agrandar la letra la página sigue conteniendo el mismo texto ({off0}→{off1})")
        pg.evaluate("()=>{PREF.lector.fs=20;aplicaPrefLector(true)}")
        # índice
        pg.evaluate("()=>document.getElementById('lector').classList.add('chrome')"); pg.click("[data-a=indice]"); pg.wait_for_timeout(300)
        axe(pg, "Contenido"); ok(pg.locator("[data-ir]").count() >= 6, "el índice muestra los apartados (con niveles)")
        (espera_hoja(pg), pg.click("[data-tab=marcas]")); ok(pg.locator("[data-m]").count() >= 2, "la pestaña Subrayados lista lo subrayado")
        (espera_hoja(pg), pg.click("#sheet .btn.block")); pg.wait_for_timeout(200)
        pg.click("[data-a=aa]"); pg.wait_for_timeout(300); axe(pg, "Texto y página"); (espera_hoja(pg), pg.click("#sheet .btn.primario")); pg.wait_for_timeout(200)
        # tocar un subrayado abre la hoja con nota
        pg.evaluate("()=>{const m=MARC.get(lector.cap)[0];return lector.irACap(lector.cap,{off:m.ini})}"); pg.wait_for_timeout(400)
        ft = fichas(pg); marca = pg.evaluate("()=>lector.marcas.find(m=>m._i!=null)")
        idx = pg.evaluate("(o)=>lector.fichas().findIndex(f=>lector.tok.s[f.i]>=o)", marca["_i"])
        r = ft[idx]["r"][0]; touch(cdp, [((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)]); pg.wait_for_timeout(400)
        ok(pg.locator("#nota-m").count() == 1, "tocar un subrayado abre su hoja con nota")
        pg.fill("#nota-m", "Nota de prueba\nsegunda línea"); pg.wait_for_timeout(700); axe(pg, "hoja de subrayado")
        (espera_hoja(pg), pg.click("#sheet .btn.primario"))
        # recargar: persiste todo
        n_antes = pg.evaluate("()=>(MARC.get(lector.cap)||[]).length"); cap = pg.evaluate("()=>lector.cap")
        pg.reload(); pg.wait_for_timeout(1500)
        ok(pg.evaluate("()=>!document.getElementById('lector').hidden&&lector.cap")==cap, "al recargar vuelve al libro y al capítulo")
        ok(pg.evaluate("()=>(MARC.get(lector.cap)||[]).length")==n_antes, "los subrayados siguen ahí tras recargar")
        ok(pg.evaluate("()=>!!CSS.highlights.get('m-amarillo')||!!CSS.highlights.get('m-verde')"), "y se vuelven a pintar")
        # resumen
        pg.evaluate("()=>{location.hash='#resumen/'+L.id}"); pg.wait_for_selector("#resumen:not([hidden]) .cita"); pg.wait_for_timeout(300)
        axe(pg, "resumen (editar)")
        ok(pg.locator(".res-sec").count() >= 2, "el resumen agrupa por apartados del índice")
        pg.fill("#o-intro", "Idea general del libro."); pg.click("[data-tab=ver]"); pg.wait_for_timeout(300)
        ok("Idea general del libro." in pg.inner_text(".doc"), "la vista previa lleva la introducción"); axe(pg, "resumen (vista previa)")
        pg.click("[data-tab=editar]")
        with pg.expect_download() as d: pg.click("[data-r=docx]")
        ruta = "/tmp/resumen-prueba.docx"; d.value.save_as(ruta)
        try:
            import docx
            doc = docx.Document(ruta); estilos = [x.style.name for x in doc.paragraphs]
            ok("Title" in estilos and "Heading 1" in estilos and "Cita" in estilos, "el .docx se abre y lleva título, apartados y citas")
            ok(abs(doc.sections[0].page_width.cm - 21.0) < 0.1, "el .docx es A4")
            ok(not any("Segunda secciónConviene" in x.text for x in doc.paragraphs), "no se pegan palabras al unir párrafos")
        except ImportError:
            print("  (python-docx no está instalado: no se abre el .docx)")
        with pg.expect_download() as d2: pg.click("[data-r=md]")
        md = open(d2.value.path()).read(); ok(md.startswith("# ") and "> «" in md, "el Markdown sale con título y citas")
        # quitar uno del resumen
        pg.click("[data-tab=editar]") if pg.locator("[data-tab=editar]").count() else None
        c = pg.locator("[data-inc]").first; c.uncheck(); pg.wait_for_timeout(200)
        ok("0" != pg.inner_text("#r-cuenta")[:1] and "de" in pg.inner_text("#r-cuenta"), "se puede quitar un subrayado del resumen")
        if vp["width"] == 390: nuevas_11(pg, cdp, ctx, vp)
        # copia de seguridad
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(600)
        pg.click("#b-ajustes"); pg.wait_for_timeout(200)
        with pg.expect_download() as d3: (espera_hoja(pg), pg.click("[data-x=exportar]"))
        j = json.load(open(d3.value.path())); ok(j["app"] == "biblioteca" and len(j["marcas"]) >= 3, "la copia de seguridad guarda los subrayados")
        (espera_hoja(pg), pg.click("#sheet .btn.primario"))
        # quitar el libro
        pg.click("[data-mas]"); espera_hoja(pg); pg.click("[data-x=quitar]"); espera_hoja(pg); pg.click("[data-borrar=todo]"); pg.wait_for_timeout(500)
        ok(pg.locator(".lib").count() == 0, "quitar el libro lo borra de la biblioteca")
        ok(pg.evaluate("()=>DB.todos('marcas').then(m=>m.length)") == 0, "y borra también sus subrayados")
        ok(not [l for l in logs if "favicon" not in l], "sin errores en la consola" + ("" if not logs else " → " + str(logs[:3])))
        ctx.close()
    # tema oscuro
    print("\n== oscuro ==")
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="es-ES", color_scheme="dark")
    pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(500); axe(pg, "biblioteca en oscuro")
    pg.click("#b-ajustes"); pg.wait_for_timeout(200); axe(pg, "Ajustes en oscuro")
    ctx.close()
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLOS:\n- " + "\n- ".join(fallos)))
sys.exit(1 if fallos else 0)
