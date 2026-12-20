# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.21: lo consultado en la web desde un subrayado (Google, Imágenes…) se guarda con él,
# se ve en su hoja («Consultado el…») y como señal en Subrayados y en Notas; sobrevive a juntar subrayados.
#   python3 tests/hacer_epub.py tests/datos/prueba.epub ; python3 -m http.server 8123 &   y luego   python3 tests/subrayado/v321.py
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
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, vp, tema in (("iPhone oscuro", {"width": 393, "height": 852}, "dark"), ("Mac", {"width": 1280, "height": 860}, "light")):
        print("  --", nombre, "--")
        ctx = b.new_context(bypass_csp=True, viewport=vp, color_scheme=tema, has_touch=True)
        ctx.route("https://www.google.com/**", lambda r: r.fulfill(status=200, body="google"))
        ctx.route("https://maps.apple.com/**", lambda r: r.fulfill(status=200, body="mapa"))
        pg = ctx.new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>VERSION") >= "3.21", "versión 3.21 o posterior")
        pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
        pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(500)
        pg.evaluate("()=>{const c=capitulosNav()[2];return irA(c.cap,c.off,true)}"); pg.wait_for_timeout(700)
        pg.evaluate("()=>consGuarda(['wiki','web','img'])")
        pg.evaluate("""async()=>{const i=lector.primeroEn(lector.pag)+20,s=lector.tok.s,e=lector.tok.e;await aplicarMarca(lector.cap,s[i],e[i+1],'amarillo')}""")
        pg.wait_for_timeout(350)
        with ctx.expect_page() as nueva: pg.click("#toast [data-tq=web]")
        nueva.value.close(); pg.wait_for_timeout(500)
        m = pg.evaluate("()=>MARC.get(lector.cap)[0]")
        ok([c["k"] for c in (m.get("cons") or [])] == ["web"], f"«Buscar en Google» del aviso queda guardado en el subrayado ({m.get('cons')})")
        ok(pg.evaluate("()=>DB.get('marcas',MARC.get(lector.cap)[0].id).then(x=>(x.cons||[]).length===1&&x.mod>0)"), "y en la base de datos, con su fecha de cambio (viaja al sincronizar)")
        # la hoja
        pg.evaluate("()=>{const m=MARC.get(lector.cap)[0];editarMarca({cap:lector.cap,id:m.id})}"); pg.wait_for_timeout(400)
        g = pg.inner_text("#sheet .cq [data-cq=web]")
        ok("Buscar en Google" in g and "Consultado el" in g, f"la hoja dice «Consultado el…» ({g!r})")
        ok("google.com/search" in pg.evaluate("()=>document.querySelector('#sheet [data-cq=web]').href"), "y lo vuelve a abrir")
        with ctx.expect_page() as nueva: pg.click("#sheet [data-cq=web]")
        nueva.value.close(); pg.wait_for_timeout(400)
        hs = pg.evaluate("()=>[...document.querySelectorAll('#sheet .cq [data-cq]')].map(a=>[a.getBoundingClientRect().height,a.dataset.cq])")
        ok(all(h >= 44 for h, _ in hs), f"filas de 44 pt o más ({hs})")
        if FOTOS: pg.screenshot(path=f"{FOTOS}/v321-hoja-{nombre.split()[0]}.png")
        axe(pg, "#sheet", f"hoja del subrayado ({nombre})")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        # la señal en Subrayados
        pg.evaluate("()=>abrirPanel('marcas')"); pg.wait_for_timeout(500)
        ok("Buscar en Google" in pg.inner_text("#sheet .cq-m"), "Subrayados y notas enseña lo consultado")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        # juntar con otro subrayado del mismo color no lo pierde; la otra consulta se suma
        pg.evaluate("""async()=>{const cap=lector.cap,m=MARC.get(cap)[0];const l=MARC.get(cap).map(x=>({...x}));
          const s=lector.tok.s,e=lector.tok.e,i=lector.primeroEn(lector.pag)+24;l.push({id:'otro',libro:m.libro,cap,ini:s[i],fin:e[i],texto:'x',color:'amarillo',nota:'',fecha:Date.now(),incluir:true,cons:[{k:'mapa',t:Date.now()}]});
          await fijarMarcas(cap,l);await aplicarMarca(cap,m.ini,e[i],'amarillo')}""")
        pg.wait_for_timeout(300)
        ks = pg.evaluate("()=>MARC.get(lector.cap).map(m=>(m.cons||[]).map(c=>c.k).sort().join())")
        ok("mapa,web" in ks, f"al juntar dos subrayados se quedan las consultas de los dos ({ks})")
        ctx.close()
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)))
sys.exit(1 if fallos else 0)
