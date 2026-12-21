# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 3.22.1 (desplazamiento continuo en el iPad y color de la franja de arriba). Uso:
#   python3 -m http.server 8123 &   (desde la carpeta de la app)   y   python3 tests/lector/v3221.py
import os, sys, subprocess, tempfile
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
        st = pg.evaluate("""()=>{const v=document.getElementById('lt-view'),cs=getComputedStyle(v),c=getComputedStyle(document.getElementById('lt-cols')),
          a=getComputedStyle(document.getElementById('lt-stage'),'::before'),r=v.getBoundingClientRect();
          return {mask:cs.webkitMaskImage||cs.maskImage,wc:c.willChange,tr:c.transform,ancho:r.width,izq:r.left,pseudo:a.content,
            cols:document.getElementById('lt-cols').getBoundingClientRect().left,lec:lector.izq,altoS:v.scrollHeight,alto:v.clientHeight}}""")
        ok(st["mask"] in ("none", None, ""), "la caja que se desplaza no lleva máscara")
        ok(st["wc"] == "auto" and st["tr"] == "none", "el texto no es una capa aparte (will-change/transform)")
        ok(st["pseudo"] != "none", "los degradados de arriba y abajo siguen ahí")
        ok(st["izq"] == 0 and abs(st["ancho"] - vp["width"]) <= 1, f"la caja ocupa todo el ancho ({st['izq']}, {st['ancho']})")
        ok(abs(st["cols"] - st["lec"]) <= 1, "el texto conserva su margen")
        ok(st["altoS"] > st["alto"] * 3, "el capítulo largo se desplaza")
        # deslizar desde el margen izquierdo (o desde el borde) baja el texto
        x = 4 if vp["width"] < 600 else max(4, st["cols"] // 2)
        en = pg.evaluate(f"()=>!!document.elementFromPoint({x},{vp['height']//2}).closest('#lt-view')")
        ok(en, "el margen es parte de la caja que se desplaza")
        # sin touchmove que cancela
        cdp = ctx.new_cdp_session(pg)
        obj = cdp.send("Runtime.evaluate", {"expression": "document.getElementById('lt-view')"})["result"]["objectId"]
        ls = cdp.send("DOMDebugger.getEventListeners", {"objectId": obj})["listeners"]
        ok(not [l for l in ls if l["type"] == "touchstart" and not l["passive"]], "sin touchstart que haga esperar al desplazamiento")
        ok([l for l in ls if l["type"] == "touchmove" and not l["passive"]], "con el touchmove que frena a Safari mientras se subraya")
        t = pg.evaluate("""()=>{const v=document.getElementById('lt-view');v.scrollTop+=200;lector.pt=null;
          const r=v.getBoundingClientRect();const ev=new PointerEvent('pointerdown',{pointerId:7,pointerType:'touch',clientX:r.left+r.width/2,clientY:r.top+200,bubbles:true,cancelable:true});
          lector.movido=0;const t0=performance.now();v.dispatchEvent(ev);const t=performance.now()-t0;const sin=lector.pt===null;
          v.dispatchEvent(new PointerEvent('pointercancel',{pointerId:7,pointerType:'touch',bubbles:true}));return sin}""")
        ok(t, "al poner el dedo en continuo no se miden las palabras")
        pg.wait_for_timeout(400)
        # al mantener el dedo y subrayar, la caja no se desplaza; al soltar, vuelve
        # la cola de la inercia (fracciones de píxel) no cuenta como «el texto se mueve»
        pg.evaluate("()=>{const v=document.getElementById('lt-view');lector.movido=0;v.scrollTop+=0.4}"); pg.wait_for_timeout(60)
        pg.evaluate("()=>{const v=document.getElementById('lt-view');v.scrollTop+=0.4}"); pg.wait_for_timeout(30)
        ok(pg.evaluate("()=>Date.now()-(lector.movido||0)>1000"), "los movimientos de fracciones de píxel no cuentan como texto en marcha")
        pg.evaluate("()=>{const v=document.getElementById('lt-view');v.scrollTop+=0;v.scrollTop+=0}")
        pos = pg.evaluate("""()=>{const v=document.getElementById('lt-view');lector.pt=null;const f=lector.fichas()[20];const r=lector.rangoTok(f.i).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2+9]}""")
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": pos[0], "y": pos[1]}]})
        pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>!!(lector.g&&lector.g.m==='sub'&&lector.g.a!=null)"), "manteniendo el dedo, empieza a subrayar")
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": pos[0] + 60, "y": pos[1]}]}); pg.wait_for_timeout(150)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>document.getElementById('lt-view').style.overflowY") == "", "la caja se sigue pudiendo desplazar")
        ok(pg.evaluate("()=>(MARC.get(lector.cap)||[]).length") >= 1, "el subrayado se ha guardado")
        # en páginas, todo como antes
        pg.evaluate("()=>{PREF.lector.continuo=false;aplicaPrefLector(true)}"); pg.wait_for_timeout(500)
        st2 = pg.evaluate("()=>{const r=document.getElementById('lt-view').getBoundingClientRect();return {izq:r.left,ancho:r.width,ml:document.getElementById('lt-cols').style.marginLeft,W:lector.VW}}")
        ok(st2["izq"] > 0 and abs(st2["ancho"] - st2["W"]) <= 1 and st2["ml"] == "", "pasando páginas, la caja vuelve a ser la del texto")
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(800)
        ok(pg.evaluate(TC) == "#f6f4ef", "al cerrar el libro, la franja vuelve a la de la app")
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
