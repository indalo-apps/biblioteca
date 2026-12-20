# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.18: leer a pantalla completa (Aa › Pantalla), tipos de subrayado sin forma y Wikipedia, RAE e inglés
# en el aviso «Subrayado guardado».
#   python3 tests/hacer_epub.py tests/datos/prueba.epub ; python3 -m http.server 8123 &   y luego   python3 tests/subrayado/v318.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, donde):
    if not os.path.exists(AXE): print("  (sin axe: " + AXE + ")"); return
    pg.add_script_tag(path=AXE)
    v = pg.evaluate("()=>axe.run('#toast').then(r=>r.violations.map(v=>v.id+': '+v.nodes.length))")
    ok(not v, f"axe sin avisos en el aviso ({donde}) {v}")
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, vp, tema in (("iPhone oscuro", {"width": 393, "height": 852}, "dark"), ("Mac", {"width": 1280, "height": 860}, "light")):
        print("  --", nombre, "--")
        ctx = b.new_context(bypass_csp=True, viewport=vp, color_scheme=tema, has_touch=True)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        abiertas = []; ctx.on("page", lambda q: abiertas.append(q))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>VERSION") >= "3.18", "versión 3.18 o posterior")
        ok(pg.evaluate("()=>COLORES.every(c=>!c.sim)"), "los tipos de subrayado no llevan forma")
        pg.evaluate("()=>{PREF.lector.completa=true;guardaPref();DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})}")
        pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(500)
        if not pg.evaluate("()=>compActiva()"):
            pg.mouse.click(vp["width"] / 2, vp["height"] / 2); pg.wait_for_timeout(600)
        ok(pg.evaluate("()=>compActiva()"), "con «Leer a pantalla completa», el libro se lee a pantalla completa")
        pg.evaluate("()=>document.querySelector('#lector').classList.remove('chrome')"); pg.wait_for_timeout(300)
        h1 = pg.evaluate("()=>lector.H")
        pg.evaluate("()=>{PREF.lector.completa=false;aplicaPrefLector(true)}"); pg.wait_for_timeout(300)
        h0 = pg.evaluate("()=>lector.H")
        pg.evaluate("()=>{PREF.lector.completa=true;aplicaPrefLector(true)}"); pg.wait_for_timeout(300)
        ok(h1 - h0 >= 50, f"3.18.2: a pantalla completa la página es más alta ({h0} → {h1} px)")
        ok(pg.evaluate("()=>document.querySelector('#lector').classList.contains('completa')&&getComputedStyle(document.querySelector('#lt-run-top')).opacity==='0'&&getComputedStyle(document.querySelector('#lt-run-bot')).opacity==='0'"), "3.18.1: sin el capítulo de arriba ni la página de abajo")
        pg.evaluate("()=>document.querySelector('#lector').classList.add('chrome')"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>getComputedStyle(document.querySelector('#lt-run-top')).opacity!=='0'"), "con las barras a la vista vuelven")
        pg.evaluate("()=>document.querySelector('#lector').classList.remove('chrome')")
        pg.evaluate("()=>{PREF.lector.hora=true;pintaPantalla()}")
        ok(pg.evaluate("()=>document.querySelector('#lt-hora').hidden"), "a pantalla completa no sale la hora de la app")
        pg.evaluate("()=>{PREF.lector.hora=false;pintaPantalla()}")
        pg.evaluate("()=>{const c=capitulosNav()[2];return irA(c.cap,c.off,true)}"); pg.wait_for_timeout(700)
        # una palabra suelta
        pg.evaluate("""async()=>{const i=lector.primeroEn(lector.pag)+20,s=lector.tok.s,e=lector.tok.e;window.__i=i;await aplicarMarca(lector.cap,s[i],e[i],'amarillo')}""")
        pg.wait_for_timeout(350)
        ok(pg.evaluate("()=>document.querySelector('#toast').classList.contains('on')"), "sale el aviso «Subrayado guardado»")
        q = pg.evaluate("()=>[...document.querySelectorAll('#toast .toast-con')].map(b=>b.dataset.tq).join()")
        ok(q == "wiki,rae,trad", f"el aviso trae Wikipedia, RAE y el Traductor de Google ({q})")
        ok(pg.evaluate("()=>document.querySelectorAll('#toast .toast-col').length") == pg.evaluate("()=>COLORES.length"), "siguen los cuadraditos de los colores")
        t = pg.evaluate("()=>[...document.querySelectorAll('#toast .toast-con,#toast .toast-col')].map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height]})")
        ok(all(w >= 44 and h >= 44 for w, h in t), "cada botón del aviso tiene 44 pt")
        r = pg.evaluate("()=>{const r=document.querySelector('#toast').getBoundingClientRect();return [r.left,r.right,innerWidth]}")
        ok(r[0] >= 0 and r[1] <= r[2], f"el aviso cabe en la pantalla ({r})")
        pal = pg.evaluate("()=>{const m=MARC.get(lector.cap)[0];return wikiTermino(m.texto).replace(/^[^\\p{L}]+|[^\\p{L}]+$/gu,'').toLowerCase()}")
        h = pg.evaluate("()=>document.querySelector('#toast [data-tq=rae]').href")
        ok(h == "https://dle.rae.es/" + pal or h.endswith("/" + pg.evaluate("(w)=>encodeURIComponent(w)", pal)), f"RAE busca la palabra ({h})")
        ok("translate.google.com" in pg.evaluate("()=>document.querySelector('#toast [data-tq=trad]').href"), "el botón del traductor abre el Traductor de Google (3.19.1)")
        axe(pg, nombre)
        pg.screenshot(path=f"/tmp/v318_{nombre.replace(' ','_')}.png")
        # RAE: abre su web y guarda la palabra en Vocabulario
        pg.route("https://dle.rae.es/**", lambda rt: rt.fulfill(body="ok")); pg.route("https://*.wikipedia.org/**", lambda rt: rt.fulfill(json={"query":{"pages":{"1":{"index":1,"title":"Prueba","extract":"Un artículo.","fullurl":"https://es.wikipedia.org/wiki/Prueba"}}}}))
        pg.locator("#toast [data-tq=rae]").click(); pg.wait_for_timeout(500)
        ok(pg.evaluate("(w)=>vocTodas().some(v=>v.w.toLowerCase()===w)", pal), "la palabra queda en Vocabulario")
        # Wikipedia: abre la hoja del subrayado y busca allí
        pg.evaluate("""async()=>{const i=window.__i+30,s=lector.tok.s,e=lector.tok.e;await aplicarMarca(lector.cap,s[i],e[i+1],'verde')}"""); pg.wait_for_timeout(350)
        pg.locator("#toast [data-tq=wiki]").click(); pg.wait_for_timeout(800)
        ok(pg.evaluate("()=>!document.querySelector('#sheet').hidden&&/Prueba/.test(document.querySelector('#sheet .wiki-r').textContent)"), "Wikipedia abre la hoja del subrayado con el artículo")
        ok(pg.evaluate("()=>wkTodas().some(w=>w.t==='Prueba')"), "y lo guarda en Notas › Wikipedia")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        # al cerrar el libro se sale de la pantalla completa
        pg.evaluate("()=>{location.hash='#biblioteca'}"); pg.wait_for_timeout(700)
        ok(not pg.evaluate("()=>compActiva()"), "al cerrar el libro se sale de la pantalla completa")
        ctx.close()
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}:\n  " + "\n  ".join(fallos)))
sys.exit(1 if fallos else 0)
