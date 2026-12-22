# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 3.22.1 a la 3.22.5 (color de la franja de arriba; en continuo se subraya con el dedo y el subrayado se ve). Uso:
#   python3 -m http.server 8123 &   (desde la carpeta de la app)   y   python3 tests/lector/v3221.py
import os, sys, subprocess, tempfile, io
from PIL import Image
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AQUI = os.path.dirname(os.path.abspath(__file__))
LARGO = os.path.join(tempfile.gettempdir(), "biblioteca_largo.epub")
subprocess.run([sys.executable, os.path.join(AQUI, "..", "hacer_epub_largo.py"), LARGO], check=True, stdout=subprocess.DEVNULL)
PDF = os.path.join(AQUI, "..", "datos", "prueba.pdf")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
TC = "()=>document.querySelector('meta[name=theme-color]').content"
def hexrgb(pg, sel):
    return pg.evaluate("s=>hexDe(getComputedStyle(document.querySelector(s)).backgroundColor)", sel)
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, vp in [("iPad horizontal", {"width": 1366, "height": 1024}), ("iPhone", {"width": 390, "height": 844})]:
        print(f"  -- {nombre} --")
        ctx = b.new_context(bypass_csp=True, viewport=vp, has_touch=True)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(500); pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(200)
        ok(pg.evaluate(TC) == "#f6f4ef", "en la biblioteca, la franja de arriba es la de la app")
        pg.set_input_files("#f-libro", LARGO); pg.wait_for_selector(".lib", timeout=20000); pg.wait_for_timeout(300)
        pg.evaluate("()=>{PREF.lector.tema='calma';PREF.lector.continuo=true;guardaPref()}")
        pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(900)
        pg.evaluate("()=>{aplicaTema();aplicaPrefLector(true)}"); pg.wait_for_timeout(500)
        ok(pg.evaluate(TC) == "#f7ecd6", "leyendo en «Calma», la franja de arriba es sepia: " + pg.evaluate(TC))
        ok(hexrgb(pg, "html") == "#f7ecd6" and hexrgb(pg, "body") == "#f7ecd6", "y el fondo de html y body también (Safari 26)")
        pg.evaluate("()=>{PREF.lector.tema='original';PREF.lector.apariencia='oscuro';aplicaTema()}"); pg.wait_for_timeout(200)
        ok(pg.evaluate(TC) == "#000000", "en «Original» oscuro, negra: " + pg.evaluate(TC))
        pg.evaluate("()=>{PREF.lector.tema='calma';PREF.lector.apariencia='auto';aplicaTema()}"); pg.wait_for_timeout(200)
        pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(600)
        # 3.22.5: el dedo en continuo, como en la 3.21, y los subrayados SE VEN (se mira la pantalla, no solo lo guardado)
        st = pg.evaluate("""()=>{const c=getComputedStyle(document.getElementById('lt-cols'));return {iso:c.isolation,tr:c.transform}}""")
        ok(st["iso"] == "isolate" or st["tr"] != "none", "el texto es su propio contexto de apilamiento (los subrayados no caen detrás del fondo)")
        cdp = ctx.new_cdp_session(pg)
        obj = cdp.send("Runtime.evaluate", {"expression": "document.getElementById('lt-view')"})["result"]["objectId"]
        ls = cdp.send("DOMDebugger.getEventListeners", {"objectId": obj})["listeners"]
        ok([l for l in ls if l["type"] == "touchmove" and not l["passive"]], "con el touchmove que frena a Safari mientras se subraya")
        for modo, cont in (("continuo", True), ("páginas", False)):
            pg.evaluate("c=>{PREF.lector.continuo=c;aplicaPrefLector(true)}", cont); pg.wait_for_timeout(500)
            if cont: pg.evaluate("()=>{document.getElementById('lt-view').scrollTop+=600}"); pg.wait_for_timeout(500)
            antes = pg.evaluate("()=>(MARC.get(lector.cap)||[]).length")
            pos = pg.evaluate("""()=>{lector.pt=null;const f=lector.fichas()[cont_i];const r=lector.rangoTok(f.i).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2+9,r.left,r.top,r.width,r.height]}""".replace("cont_i", "30" if cont else "12"))
            cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": pos[0], "y": pos[1]}]})
            pg.wait_for_timeout(700)
            ok(pg.evaluate("()=>!!(lector.g&&lector.g.m==='sub'&&lector.g.a!=null)"), f"{modo}: manteniendo el dedo, empieza a subrayar")
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": pos[0] + 60, "y": pos[1]}]}); pg.wait_for_timeout(150)
            cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(600)
            ok(pg.evaluate("()=>(MARC.get(lector.cap)||[]).length") == antes + 1, f"{modo}: el subrayado se ha guardado")
            im = Image.open(io.BytesIO(pg.screenshot(clip={"x": max(0, pos[2] - 4), "y": pos[3] - 4, "width": pos[4] + 70, "height": pos[5] + 8}))).convert("RGB")
            px = im.load(); am = sum(1 for x in range(im.size[0]) for y in range(im.size[1]) if px[x, y][0] > 225 and px[x, y][1] > 180 and px[x, y][2] < 175)
            ok(am > 0.2 * im.size[0] * im.size[1], f"{modo}: el subrayado se ve en la pantalla ({am} píxeles de color de {im.size[0] * im.size[1]})")
            pg.touchscreen.tap(5, vp["height"] - 5); pg.wait_for_timeout(200)
        # 3.22.7: el gesto que empuja contra el borde en el que ya está el texto se anula; el que se aleja, no
        pg.evaluate("()=>{PREF.lector.continuo=true;aplicaPrefLector(true)}"); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>getComputedStyle(document.getElementById('lt-view')).overscrollBehaviorY") == "none", "la caja del texto no rebota en los bordes")
        pg.evaluate("()=>{window._tm=[];document.addEventListener('touchmove',e=>{window._tm.push(e.defaultPrevented)},{passive:true})}")
        cx, cy = vp["width"] / 2, vp["height"] / 2
        def gesto(dy, pasos=5):
            pg.evaluate("()=>{window._tm=[]}")
            cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": cx, "y": cy}]}); pg.wait_for_timeout(40)
            for k in range(1, pasos + 1):
                cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": cx, "y": cy + dy * k / pasos}]}); pg.wait_for_timeout(20)
            cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(600)
            return pg.evaluate("()=>window._tm")
        TOP = "()=>document.getElementById('lt-view').scrollTop"
        pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(700)
        tm = gesto(+200)
        ok(len(tm) > 0 and all(tm) and pg.evaluate(TOP) == 0, f"en el principio, tirar hacia abajo se anula ({tm})")
        tm = gesto(-200)
        ok(tm and not tm[0] and pg.evaluate(TOP) > 50, f"en el principio, deslizar para bajar funciona ({pg.evaluate(TOP)})")
        pg.evaluate("()=>{const v=document.getElementById('lt-view');v.scrollTop=v.scrollHeight}"); pg.wait_for_timeout(500)
        fin = pg.evaluate(TOP)
        tm = gesto(-200)
        ok(len(tm) > 0 and all(tm) and abs(pg.evaluate(TOP) - fin) < 1, f"en el final, tirar hacia arriba se anula ({tm})")
        tm = gesto(+200)
        ok(tm and not tm[0] and pg.evaluate(TOP) < fin - 50, f"en el final, deslizar para subir funciona ({fin} → {pg.evaluate(TOP)})")
        # 3.23.1: un gesto que empieza contra el borde y luego cambia de sentido mueve el texto (antes se anulaba entero)
        def camino(pasos, ms=20, suelta=700):
            y = cy; cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": cx, "y": y}]}); pg.wait_for_timeout(20)
            for d in pasos:
                y += d; cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": cx, "y": y}]}); pg.wait_for_timeout(ms)
            antes = pg.evaluate(TOP); cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(suelta); return antes
        pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(600)
        t0 = camino([1] + [-30] * 6); t1 = pg.evaluate(TOP)
        ok(t0 > 150, f"en el principio, un píxel hacia abajo y luego hacia arriba: el texto sigue al dedo ({t0:.0f})")
        ok(t1 > t0 + 20, f"y al soltar sigue con inercia ({t0:.0f} → {t1:.0f})")
        pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(600)
        t0 = camino([40, 40, 40] + [-30] * 5); ok(t0 > 100, f"tirar contra el principio y volver sin levantar el dedo: baja en cuanto cambia ({t0:.0f})")
        pg.evaluate("()=>{const v=document.getElementById('lt-view');v.scrollTop=v.scrollHeight}"); pg.wait_for_timeout(400); fin = pg.evaluate(TOP)
        t0 = camino([-1] + [30] * 6); ok(t0 < fin - 150, f"lo mismo en el final ({fin:.0f} → {t0:.0f})")
        # Safari no responde (se imita dejando la caja sin desplazamiento del navegador): lo lleva la app, en los dos sentidos
        pg.evaluate("()=>{const v=document.getElementById('lt-view');v.style.overflowY='hidden';v.scrollTop=1000}"); pg.wait_for_timeout(300)
        t0 = camino([-20] * 12); ok(t0 > 1150, f"si el navegador no mueve el texto, lo mueve la app ({t0:.0f})")
        pg.evaluate("()=>{document.getElementById('lt-view').scrollTop=1000}"); t0 = camino([20] * 12); ok(t0 < 850, f"y hacia el otro lado ({t0:.0f})")
        pg.evaluate("()=>{lector.irACap(3,'ini')}"); pg.wait_for_timeout(600)
        camino([-60, -60], 5); t0 = pg.evaluate(TOP); ok(t0 > 100, f"también con un deslizamiento muy rápido ({t0:.0f})")
        m0 = pg.evaluate("()=>(MARC.get(lector.cap)||[]).length"); camino([-20] * 10); ok(pg.evaluate("()=>(MARC.get(lector.cap)||[]).length") == m0, "sin subrayar nada")
        pg.evaluate("()=>{document.getElementById('lt-view').style.overflowY='';document.getElementById('lt-view').scrollTop=3000}"); pg.wait_for_timeout(300)
        # en medio, el navegador responde: la app no se mete
        pg.evaluate("()=>{window._ll=0;const f=lector.llevaEmpieza;lector.llevaEmpieza=function(...a){window._ll++;return f.apply(this,a)}}")
        camino([-25] * 10); camino([25] * 10); camino([-3] * 40); ok(pg.evaluate("()=>window._ll") == 0, "si el navegador responde, la app no interviene")
        pg.evaluate("()=>{document.getElementById('lt-view').scrollTop=3000}"); pg.wait_for_timeout(400)
        tm = gesto(+200); tm2 = gesto(-200)
        ok(tm and tm2 and not any(tm) and not any(tm2), "en medio del capítulo no se anula ningún gesto")
        pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(700)
        pg.evaluate("()=>{store.set('bib.diag',[]);document.getElementById('lt-view').style.overflowY='hidden'}")
        cx, cy = vp["width"] / 2, vp["height"] / 2
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": cx, "y": cy + 150}]}); pg.wait_for_timeout(40)
        for k in range(1, 6):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": cx, "y": cy + 150 - 50 * k}]}); pg.wait_for_timeout(20)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(300)
        d = pg.evaluate("()=>{document.getElementById('lt-view').style.overflowY='';return store.get('bib.diag',[])}")
        ok(len(d) == 1 and d[0].get("tipo") == "dedo" and d[0].get("que", "").startswith("lo mueve la app") and "(principio)" in d[0].get("que", ""), f"un deslizamiento que no mueve el texto queda apuntado ({d})")
        q = d[0].get("que", "") if d else ""
        ok(all(x in q for x in ("sin pan", "movs 5", "sobre ", "página 0 de 0", "se movió: nada", "capítulo cargado hace", "pan-y/")), f"con los datos nuevos ({q})")
        ok(pg.evaluate("()=>[getComputedStyle(document.body).position,getComputedStyle(document.documentElement).overflowY]") == ["fixed", "hidden"], "mientras se lee, la página de detrás está fija")
        ok("deslizar sin respuesta" in pg.evaluate("()=>diagTexto()"), "y sale en el Registro de parones")
        pg.evaluate("()=>store.set('bib.diag',[])")
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": cx, "y": cy + 150}]}); pg.wait_for_timeout(40)
        for k in range(1, 6):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": cx, "y": cy + 150 - 50 * k}]}); pg.wait_for_timeout(20)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(700)
        d2 = pg.evaluate("()=>store.get('bib.diag',[])")
        ok(pg.evaluate(TOP) > 80 and len(d2) == 1 and d2[0].get("tipo") == "dedo-ok", f"tras un fallo, el primer deslizamiento que responde se apunta para comparar ({d2})")
        pg.evaluate("()=>{document.getElementById('lt-view').scrollTop=2000;store.set('bib.diag',[])}"); pg.wait_for_timeout(300)
        gesto(-200)
        ok(not pg.evaluate("()=>store.get('bib.diag',[]).length"), "y los siguientes que responden ya no se apuntan")
        pg.evaluate("()=>{PREF.lector.continuo=false;aplicaPrefLector(true)}"); pg.wait_for_timeout(500)
        st2 = pg.evaluate("()=>{const r=document.getElementById('lt-view').getBoundingClientRect();return {ancho:r.width,W:lector.VW}}")
        ok(abs(st2["ancho"] - st2["W"]) <= 1, "la caja del texto mide lo que el texto")
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(800)
        ok(pg.evaluate(TC) == "#f6f4ef", "al cerrar el libro, la franja vuelve a la de la app")
        ok(pg.evaluate("()=>getComputedStyle(document.body).position") == "static", "y la página vuelve a poder desplazarse")
        ok(hexrgb(pg, "html") in ("#f6f4ef", "#000000") and hexrgb(pg, "body") == "#f6f4ef", "y html y body vuelven al fondo de la app")
        # PDF
        pg.set_input_files("#f-libro", PDF); pg.wait_for_timeout(2500)
        pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(300)
        libs = pg.query_selector_all(".lib-p")
        for l in libs:
            l.click(); pg.wait_for_timeout(1500)
            if pg.evaluate("()=>{const s=document.getElementById('visor-pdf');return !!s&&!s.hidden}"): break
            pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(600)
        if pg.evaluate("()=>{const s=document.getElementById('visor-pdf');return !!s&&!s.hidden}"):
            pg.wait_for_timeout(300)
            con = pg.evaluate("()=>document.getElementById('visor-pdf').classList.contains('chrome')")
            esp = hexrgb(pg, "#vp-top" if con else "#visor-pdf")
            ok(pg.evaluate(TC) == esp, f"en el PDF, la franja es la del visor ({pg.evaluate(TC)} / {esp})")
            pg.evaluate("()=>document.getElementById('visor-pdf').classList.toggle('chrome')"); pg.wait_for_timeout(200)
            con = pg.evaluate("()=>document.getElementById('visor-pdf').classList.contains('chrome')")
            esp = hexrgb(pg, "#vp-top" if con else "#visor-pdf")
            ok(pg.evaluate(TC) == esp, "y sigue al sacar o esconder las barras")
        else:
            ok(False, "no se abre el PDF")
        ctx.close()
    b.close()
print("FALLOS:", len(fallos))
sys.exit(1 if fallos else 0)
