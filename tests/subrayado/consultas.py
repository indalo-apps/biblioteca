# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.20: elegir los botones del aviso al subrayar (Aa › Consultas al subrayar): hasta cinco, en orden,
# y que el aviso salga con ellos; «Buscar en tu biblioteca» y «Escuchar».
#   python3 tests/hacer_epub.py tests/datos/prueba.epub ; python3 -m http.server 8123 &   y luego   python3 tests/subrayado/consultas.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
FOTOS = os.environ.get("FOTOS", "")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, sel, donde):
    if not os.path.exists(AXE): print("  (sin axe: " + AXE + ")"); return
    pg.add_script_tag(path=AXE)
    v = pg.evaluate(f"()=>axe.run('{sel}').then(r=>r.violations.map(v=>v.id+': '+v.nodes.length))")
    ok(not v, f"axe sin avisos ({donde}) {v}")
toast = "()=>[...document.querySelectorAll('#toast .toast-con')].map(b=>b.dataset.tq).join()"
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, vp, tema in (("iPhone oscuro", {"width": 393, "height": 852}, "dark"), ("Mac", {"width": 1280, "height": 860}, "light")):
        print("  --", nombre, "--")
        ctx = b.new_context(bypass_csp=True, viewport=vp, color_scheme=tema, has_touch=True)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>VERSION") >= "3.20", "versión 3.20 o posterior")
        pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
        pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(500)
        pg.evaluate("()=>{const c=capitulosNav()[2];return irA(c.cap,c.off,true)}"); pg.wait_for_timeout(700)
        # Aa
        pg.evaluate("()=>abrirTexto()"); pg.wait_for_timeout(400)
        pg.evaluate("()=>{document.querySelector('#sheet details[data-sec=cons]').open=true}"); pg.wait_for_timeout(200)
        ok(pg.locator("#aa-cons [data-cons]").count() == 11, "Aa tiene «Consultas al subrayar» con las once")
        ok(pg.evaluate("()=>[...document.querySelectorAll('#aa-cons .cons-f.on [data-cons]')].map(x=>x.dataset.cons).join()") == "wiki,rae,trad", "de entrada: W, RAE y traductor")
        pg.check("#aa-cons [data-cons=bib]"); pg.check("#aa-cons [data-cons=oir]")
        ok(pg.evaluate("()=>consActivas().join()") == "wiki,rae,trad,bib,oir", "se añaden Buscar en tu biblioteca y Escuchar")
        ok(pg.locator("#aa-cons [data-cons=dpej]").is_disabled(), "con cinco no se puede elegir otra")
        pg.uncheck("#aa-cons [data-cons=rae]"); pg.check("#aa-cons [data-cons=dpej]")
        pg.click("#aa-cons [data-consmv='-1'][data-id=bib]"); pg.click("#aa-cons [data-consmv='-1'][data-id=bib]")
        l = pg.evaluate("()=>consActivas().join()")
        ok(l == "bib,wiki,trad,oir,dpej", f"se quitan, se añaden y se ordenan ({l})")
        ok("JUR" in pg.inner_text("#sheet [data-sec=cons] summary small"), "el resumen de la sección dice cuáles van")
        ok(pg.evaluate("()=>(store.get('bib.consultas',{}).t||0)>0"), "se guarda con su fecha (para la sincronización)")
        if FOTOS: pg.screenshot(path=f"{FOTOS}/consultas-aa-{nombre.split()[0]}.png")
        axe(pg, "#sheet", f"Aa › Consultas ({nombre})")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        # el aviso
        pg.evaluate("""async()=>{const i=lector.primeroEn(lector.pag)+20,s=lector.tok.s,e=lector.tok.e;await aplicarMarca(lector.cap,s[i],e[i],'amarillo')}""")
        pg.wait_for_timeout(350)
        ok(pg.evaluate(toast) == "bib,wiki,trad,oir,dpej", f"el aviso sale con los elegidos, en su orden ({pg.evaluate(toast)})")
        ok("dpej.rae.es/lema/" in pg.evaluate("()=>document.querySelector('#toast [data-tq=dpej]').href"), "el jurídico abre el DPEJ")
        t = pg.evaluate("()=>[...document.querySelectorAll('#toast .toast-con')].map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height]})")
        r = pg.evaluate("()=>{const r=document.querySelector('#toast').getBoundingClientRect();return [r.left,r.right,innerWidth]}")
        ok(all(w >= 44 and h >= 44 for w, h in t) and r[0] >= 0 and r[1] <= r[2], f"botones de 44 pt y el aviso cabe ({r})")
        if FOTOS: pg.screenshot(path=f"{FOTOS}/consultas-aviso-{nombre.split()[0]}.png")
        axe(pg, "#toast", f"aviso ({nombre})")
        pg.evaluate("()=>{window.__dicho=null;speechSynthesis.speak=u=>{window.__dicho=u.text}}")
        pg.click("#toast [data-tq=oir]"); pg.wait_for_timeout(200)
        ok(bool(pg.evaluate("()=>window.__dicho")) and pg.evaluate("()=>document.querySelector('#toast').classList.contains('on')"), "Escuchar lo lee en voz alta y el aviso se queda")
        pal = pg.evaluate("()=>wikiTermino(MARC.get(lector.cap)[0].texto)")
        pg.click("#toast [data-tq=bib]"); pg.wait_for_timeout(1200)
        ok(pg.evaluate("()=>FILTRO.vista") == "buscar" and pg.input_value("#b-buscar") == pal and pg.evaluate("()=>document.querySelector('#lector').hidden"), f"«Buscar en tu biblioteca» cierra el libro y busca «{pal}»")
        # volver a lo de siempre
        pg.evaluate("()=>{consGuarda(CONS_DEF)}")
        ok(pg.evaluate("()=>consActivas().join()") == "wiki,rae,trad", "se puede volver a W, RAE y traductor")
        # fusión: gana el cambio más reciente
        pg.evaluate("()=>consFusiona({l:['img','mapa'],t:1})")
        ok(pg.evaluate("()=>consActivas().join()") == "wiki,rae,trad", "un cambio más viejo de otro dispositivo no pisa")
        pg.evaluate("()=>consFusiona({l:['img','mapa'],t:Date.now()+1000})")
        ok(pg.evaluate("()=>consActivas().join()") == "img,mapa", "uno más nuevo sí")
        ctx.close()
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)))
sys.exit(1 if fallos else 0)
