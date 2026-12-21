# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 3.22 (desplazamiento al leer). Uso:
#   python3 -m http.server 8123 &   (desde la carpeta de la app)   y   python3 tests/lector/v322.py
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
V = "document.getElementById('lt-view')"
PRIM = "()=>{lector.cc.fill(-2);lector.pt=null;return lector.fichas().slice(0,5).map(x=>lector.sacar(lector.tok.s[x.i],lector.tok.e[x.i])).join(' ')}"
def abre(b, vp, touch, archivo, args=None):
    ctx = b.new_context(bypass_csp=True, viewport=vp, has_touch=touch)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(500); pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(200)
    pg.set_input_files("#f-libro", archivo); pg.wait_for_selector(".lib", timeout=20000); pg.wait_for_timeout(300)
    return ctx, pg
def abreLibro(pg):
    pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(800)
def cierraYAbre(pg):
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(800); pg.reload(); pg.wait_for_timeout(800)
    pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(300); abreLibro(pg)
def cont(pg): pg.evaluate("()=>{PREF.lector.continuo=true;aplicaPrefLector(true)}"); pg.wait_for_timeout(400)

with sync_playwright() as p:
    b = p.chromium.launch()
    # --- 1: pasando páginas, la posición guardada es la de la página que se ve ---
    for nombre, vp, touch in [("iPhone", {"width": 390, "height": 844}, True), ("Mac", {"width": 1440, "height": 900}, False)]:
        print(f"  -- páginas, {nombre} --")
        ctx, pg = abre(b, vp, touch, LARGO); abreLibro(pg)
        pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(600)
        malas = 0
        for k in range(8):
            if touch: pg.touchscreen.tap(vp["width"] - 30, 400)
            else: pg.keyboard.press("ArrowRight")
            pg.wait_for_timeout(450)
            r = pg.evaluate("()=>[lector.pag,L.pos.off]")
            if pg.evaluate("o=>{lector.cc.fill(-2);return lector.paginaDe(o)}", r[1]) != r[0]: malas += 1
        ok(malas == 0, f"al pasar página se guarda la página que se ve ({malas} de 8 mal)")
        pg.touchscreen.tap(195, 400) if touch else None
        pg.wait_for_timeout(300)
        pg.evaluate("()=>document.getElementById('lector').classList.remove('chrome')")
        t0 = pg.evaluate(PRIM); p0 = pg.evaluate("()=>lector.pag")
        pg.evaluate("()=>lector.setBarra(true)"); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>lector.pag") >= p0, f"entrar en Subrayar no hace retroceder la página ({p0} → {pg.evaluate('()=>lector.pag')})")
        pg.evaluate("()=>lector.setBarra(false)"); pg.wait_for_timeout(200)
        pg.evaluate("()=>lector.aplicarPref({},true)"); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>lector.pag") == p0, "volver a maquetar (girar, Aa) deja la misma página")
        cierraYAbre(pg)
        ok(pg.evaluate("()=>lector.pag") == p0 and pg.evaluate(PRIM) == t0, f"cerrar y abrir: la misma página ({p0} → {pg.evaluate('()=>lector.pag')})")
        if touch:
            pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(500)
            pg.touchscreen.tap(360, 400); pg.wait_for_timeout(60); pg.evaluate("()=>lector.fichas()"); pg.wait_for_timeout(500)
            r = pg.evaluate("()=>{const a=lector.fichas()[0].r[0].left;lector.pt=null;const b=lector.fichas()[0].r[0].left;return [a,b]}")
            ok(abs(r[0] - r[1]) < 2, f"las palabras medidas durante la animación se vuelven a medir al acabar ({r})")
        ctx.close()

    # --- continuo ---
    print("  -- continuo, iPhone --")
    ctx, pg = abre(b, {"width": 390, "height": 844}, True, LARGO); abreLibro(pg)
    pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(500); cont(pg)
    # 2: cerrar con el texto aún moviéndose
    pg.evaluate(f"()=>{{{V}.scrollTop=5000}}"); pg.wait_for_timeout(500)
    pg.evaluate(f"()=>{{{V}.scrollTop=45000}}"); pg.wait_for_timeout(40)
    real = pg.evaluate("()=>lector.offActual()")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(1000)
    g = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].pos.off)")
    ok(g == real, f"cerrar con el texto moviéndose guarda dónde estás ({real} / {g})")
    abreLibro(pg)
    pg.evaluate(f"()=>{{{V}.scrollTop=70000}}"); pg.wait_for_timeout(40); real = pg.evaluate("()=>lector.offActual()")
    pg.evaluate("()=>guardarPos(true)"); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>DB.todos('libros').then(l=>l[0].pos.off)") == real, "pasar a segundo plano con el texto moviéndose guarda dónde estás")
    # abrir y cerrar no corre el sitio; primer renglón por debajo del degradado
    pg.evaluate(f"()=>{{{V}.scrollTop=12345}}"); pg.wait_for_timeout(500)
    o0 = pg.evaluate("()=>lector.offActual()")
    for k in range(3):
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(700); abreLibro(pg)
    ok(pg.evaluate("()=>lector.offActual()") == o0, "abrir y cerrar tres veces deja el mismo sitio")
    y = pg.evaluate(f"()=>{{const f=lector.fichas().find(x=>x.r[0].top>={V}.getBoundingClientRect().top-2);return f.r[0].top-{V}.getBoundingClientRect().top}}")
    ok(y >= 14, f"el primer renglón queda por debajo del degradado ({y:.0f} px)")
    # 7: al pararse no se repintan los subrayados
    pg.evaluate("()=>{lector._np=0;const f=lector.pintar;lector.pintar=function(...a){lector._np++;return f.apply(this,a)}}")
    pg.evaluate(f"()=>{{{V}.scrollTop+=700}}"); pg.wait_for_timeout(400)
    ok(pg.evaluate("()=>lector._np") == 0, "al pararse el texto no se repintan los subrayados")
    pg.evaluate("()=>{delete lector.pintar}")
    # 10: un toque mientras el texto se mueve solo lo para
    pg.evaluate("()=>document.getElementById('lector').classList.remove('chrome')")
    # (3.22.4: el texto tiene que ir deprisa de verdad: varios saltos seguidos, como la inercia)
    for _ in range(4): pg.evaluate(f"()=>{{{V}.scrollTop+=25}}"); pg.wait_for_timeout(16)
    pg.touchscreen.tap(195, 420); pg.wait_for_timeout(300)
    ok(not pg.evaluate("()=>document.getElementById('lector').classList.contains('chrome')"), "un toque para parar el texto no saca las barras")
    pg.wait_for_timeout(300); pg.touchscreen.tap(195, 420); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>document.getElementById('lector').classList.contains('chrome')"), "con el texto quieto, un toque saca las barras")
    pg.evaluate("()=>document.getElementById('lector').classList.remove('chrome')")
    # 5: botón «‹ Capítulo anterior» al principio, que abre el anterior por el final
    pg.evaluate(f"()=>{{{V}.scrollTop=0}}"); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>!!document.querySelector('#lt-cols .lt-antcap')"), "al principio del capítulo hay «‹ Capítulo anterior»")
    r = pg.evaluate("()=>{const q=document.querySelector('.lt-antcap').getBoundingClientRect();return [q.left+q.width/2,q.top+q.height/2]}")
    pg.touchscreen.tap(r[0], r[1]); pg.wait_for_timeout(800)
    ok(pg.evaluate("()=>lector.cap") == 2 and pg.evaluate("()=>lector.alFinal()"), "«‹ Capítulo anterior» abre el anterior por el final")
    pg.evaluate("()=>lector.irACap(0,'ini')"); pg.wait_for_timeout(400)
    ok(not pg.evaluate("()=>!!document.querySelector('#lt-cols .lt-antcap')"), "en el primer capítulo no sale")
    pg.evaluate("()=>{PREF.lector.continuo=false;aplicaPrefLector(true)}"); pg.wait_for_timeout(300)
    ok(not pg.evaluate("()=>!!document.querySelector('#lt-cols .lt-inicap,#lt-cols .lt-fincap')"), "pasando páginas no salen los botones del continuo")
    ctx.close()

    print("  -- continuo, ordenador --")
    b2 = p.chromium.launch(ignore_default_args=["--hide-scrollbars"])
    ctx, pg = abre(b2, {"width": 1440, "height": 900}, False, LARGO); abreLibro(pg)
    pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(500); cont(pg)
    # 3: la barra de desplazamiento no tapa texto
    r = pg.evaluate(f"()=>{{const v={V},vr=v.getBoundingClientRect();let mx=0;for(const x of lector.fichas())for(const q of x.r)mx=Math.max(mx,q.right);return [mx-vr.left,v.clientWidth]}}")
    ok(r[0] <= r[1] + 0.5, f"la barra de desplazamiento no tapa el final de los renglones (texto hasta {r[0]:.0f}, visible {r[1]})")
    # 6: teclas seguidas
    H = pg.evaluate("()=>Math.round(lector.H*0.9)")
    s0 = pg.evaluate(f"()=>{V}.scrollTop")
    for k in range(4): pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(90)
    pg.wait_for_timeout(1200); s1 = pg.evaluate(f"()=>{V}.scrollTop")
    ok(abs((s1 - s0) - 4 * H) < 6, f"cuatro pulsaciones seguidas bajan cuatro pasos ({s1 - s0} de {4 * H})")
    s0 = s1; pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(700)
    ok(pg.evaluate(f"()=>{V}.scrollTop") > s0, "↓ baja unos renglones")
    pg.keyboard.press("End"); pg.wait_for_timeout(1200)
    ok(pg.evaluate("()=>lector.alFinal()"), "Fin va al final del capítulo")
    pg.keyboard.press("Home"); pg.wait_for_timeout(1200)
    ok(pg.evaluate(f"()=>{V}.scrollTop") == 0, "Inicio va al principio del capítulo")
    ctx.close(); b2.close()

    # --- 4: PDF continuo y «leer como texto»: el sitio exacto ---
    for vista in ("cont", "texto"):
        print(f"  -- PDF, vista {vista} --")
        ctx = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844})
        pg = ctx.new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(500); pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(200)
        pg.set_input_files("#f-libro", PDF); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.some(x=>x.tipo==='pdf'))", timeout=20000); pg.wait_for_timeout(500)
        pid = pg.evaluate("()=>LIBROS.find(x=>x.tipo==='pdf').id")
        pg.evaluate("v=>{const q=Object.assign({},store.get('bib.pdf-vista',{}));q.cont=v==='cont';q.texto=v==='texto';store.set('bib.pdf-vista',q)}", vista)
        pg.evaluate(f"()=>{{location.hash='#pdf/{pid}'}}"); pg.wait_for_selector("#visor-pdf:not([hidden])"); pg.wait_for_timeout(1500)
        pg.mouse.move(195, 420)
        for k in range(14): pg.mouse.wheel(0, 170); pg.wait_for_timeout(120)
        pg.wait_for_timeout(1500)
        a = pg.evaluate("()=>vpAncla()")
        pg.set_viewport_size({"width": 844, "height": 390}); pg.wait_for_timeout(1500)
        pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(1500)
        g = pg.evaluate("()=>vpAncla()")
        ok(g["p"] == a["p"] and abs(g["fr"] - a["fr"]) < 0.08, f"girar y volver deja el mismo sitio ({a} → {g})")
        pg.wait_for_timeout(800); a = pg.evaluate("()=>vpAncla()")
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(900)
        pg.evaluate(f"()=>{{location.hash='#pdf/{pid}'}}"); pg.wait_for_selector("#visor-pdf:not([hidden])"); pg.wait_for_timeout(2000)
        c = pg.evaluate("()=>vpAncla()")
        ok(c["p"] == a["p"] and abs(c["fr"] - a["fr"]) < 0.03, f"cerrar y abrir deja el mismo sitio ({a} → {c})")
        ctx.close()
    b.close()

print("BIEN" if not fallos else f"FALLAN {len(fallos)}")
sys.exit(1 if fallos else 0)
