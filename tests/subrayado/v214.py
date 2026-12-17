# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Biblioteca 2.14: mapa del libro (panel de notas y barra de abajo), resumen por capítulos y Apple Pencil.
#   python3 tests/hacer_epub.py tests/datos/prueba.epub ; python3 -m http.server 8123 &   y luego   python3 tests/subrayado/v214.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, nombre):
    pg.add_script_tag(path=AXE) if not pg.evaluate("()=>!!window.axe") else None
    r = pg.evaluate("()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    ok(not r, f"axe sin avisos en {nombre}" + ("" if not r else " → " + "; ".join(r)))
# Pencil: eventos de puntero sintéticos con pointerType "pen" sobre la página
LAPIZ = """async([i0,i1,tipo])=>{const f=lector.fichas(),a=f[i0].r[0],z=f[i1].r[0],v=document.querySelector('#lt-view');
  const ev=(t,x,y)=>v.dispatchEvent(new PointerEvent(t,{pointerId:7,pointerType:tipo,isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:y,button:t==='pointermove'?-1:0}));
  const ax=a.left+3,ay=(a.top+a.bottom)/2,zx=(z.left+z.right)/2,zy=(z.top+z.bottom)/2;
  ev('pointerdown',ax,ay);for(let k=1;k<=6;k++){ev('pointermove',ax+(zx-ax)*k/6,ay+(zy-ay)*k/6);await new Promise(r=>setTimeout(r,16))}
  ev('pointerup',zx,zy);await new Promise(r=>setTimeout(r,350));return [...MARC.values()].flat().length}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, vp, movil in (("iPad", {"width": 820, "height": 1180}, True), ("Mac", {"width": 1440, "height": 900}, False)):
        print(nombre)
        ctx = b.new_context(bypass_csp=True, viewport=vp, device_scale_factor=2, is_mobile=movil, has_touch=movil, locale="es-ES")
        pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(500)
        pg.evaluate("()=>irVista('todo')"); pg.set_input_files("#f-libro", EPUB); pg.wait_for_selector(".lib", timeout=20000)
        pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(700)
        pg.evaluate("()=>lector.irACap(2,'ini')"); pg.wait_for_timeout(500)
        if nombre == "iPad":
            n0 = pg.evaluate("()=>[...MARC.values()].flat().length")
            n1 = pg.evaluate(LAPIZ, [2, 9, "pen"])
            ok(n1 == n0 + 1, f"el Pencil subraya al arrastrar sin mantener ni entrar en Subrayar ({n0} → {n1})")
            ok(pg.evaluate("()=>lector.modo") == "off", "el lector sigue en modo lectura")
            n2 = pg.evaluate(LAPIZ, [12, 18, "mouse"])
            ok(n2 == n1, "con el ratón (o el dedo) arrastrar sin mantener no subraya")
            pg.evaluate("()=>lector.irACap(2,'ini')"); pg.wait_for_timeout(500)   # (arrastrar con el ratón puede pasar la página)
            pg.evaluate("()=>{const s=normSub(PREF.lector.sub);s.lapiz='borrar';PREF.lector.sub=s;lector.setSub(s)}")
            n3 = pg.evaluate(LAPIZ, [2, 9, "pen"])
            ok(n3 == n0, f"con «Borra», el Pencil quita el subrayado ({n1} → {n3})")
            pg.evaluate("()=>{const s=normSub(PREF.lector.sub);s.lapiz='dedo';PREF.lector.sub=s;lector.setSub(s)}")
            n4 = pg.evaluate(LAPIZ, [2, 9, "pen"])
            ok(n4 == n3, "con «Como el dedo», el Pencil no subraya al arrastrar")
            pg.evaluate("()=>{const s=normSub(PREF.lector.sub);s.lapiz='sub';PREF.lector.sub=s;lector.setSub(s)}")
            ok(pg.evaluate("()=>normSub({lapiz:'x'}).lapiz") == "sub", "un valor raro del Pencil vuelve a «Subraya»")
            pg.evaluate("()=>{abrirTexto();document.querySelectorAll('#sheet details').forEach(d=>d.open=true)}"); pg.wait_for_timeout(400)
            ok(pg.locator("[data-sl]").count() == 3, "Aa › Subrayado tiene la opción del Apple Pencil")
            pg.locator("[data-sl=borrar]").click(); pg.wait_for_timeout(100)
            ok(pg.evaluate("()=>PREF.lector.sub.lapiz") == "borrar", "elegir «Borra» se guarda en los ajustes del subrayado")
            pg.locator("[data-sl=sub]").click(); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        # subrayados de prueba en varios capítulos
        pg.evaluate("""async()=>{for(const [c,a,z] of [[1,2,8],[1,20,30],[3,4,9],[3,15,22],[3,40,50]]){await lector.irACap(c,'ini');const T=lector.tok;await aplicarMarca(c,T.s[a],T.e[z],'amarillo',{silencio:true})}await lector.irACap(3,'ini')}""")
        pg.wait_for_timeout(500)
        nt = pg.evaluate("()=>document.querySelectorAll('#lt-mapa i').length")
        ok(nt >= 2 and pg.evaluate("()=>!document.querySelector('#lt-mapa').hidden"), f"la barra de abajo enseña rayitas donde hay subrayados ({nt})")
        pg.evaluate("()=>abrirPanel('marcas')"); pg.wait_for_timeout(400)
        pg.evaluate("()=>{const a=document.querySelector('#nt-acc[hidden]');if(a)document.querySelector('[data-ntmas]').click()}"); pg.locator("[data-ntmapa]").click(); pg.wait_for_timeout(300)
        ok(pg.locator(".mp-tira i").count() >= 2, "el Mapa tiene la franja del libro")
        filas = pg.evaluate("()=>[...document.querySelectorAll('.mp-f')].map(b=>b.getAttribute('aria-label'))")
        ok(len(filas) >= 3 and any("sin subrayados" in f for f in filas) and any("3 subrayados" in f for f in filas), "el Mapa dice cuántos subrayados tiene cada apartado (también los que no tienen)")
        ok("Donde más has subrayado" in pg.inner_text(".mp"), "el Mapa dice dónde has subrayado más")
        axe(pg, f"Mapa del libro ({nombre})")
        pg.evaluate("()=>document.documentElement.dataset.t='oscuro'"); axe(pg, f"Mapa en oscuro ({nombre})"); pg.evaluate("()=>delete document.documentElement.dataset.t")
        pg.evaluate("()=>lector.irACap(0,'ini')"); pg.wait_for_timeout(400)
        pg.evaluate("()=>{const b=[...document.querySelectorAll('.mp-f:not([disabled])')].find(b=>b.getAttribute('aria-label').includes('3 subrayados'));b.click()}"); pg.wait_for_timeout(900)
        ok(pg.evaluate("()=>lector.cap") == 3, "tocar un apartado del Mapa lleva a su primer subrayado")
        # resumen por capítulos
        pg.evaluate("()=>{location.hash='#resumen/'+L.id}"); pg.wait_for_selector("#resumen:not([hidden])"); pg.wait_for_timeout(500)
        tas = pg.locator("textarea[data-rcap]")
        ok(tas.count() >= 2, f"el resumen tiene un cuadro de resumen propio por capítulo ({tas.count()})")
        tas.first.fill("Idea principal del primer capítulo."); pg.wait_for_timeout(700)
        pg.check("#o-idx"); pg.check("#o-saltos"); pg.wait_for_timeout(700)
        md = pg.evaluate("()=>RESUMEN.aMd(modeloR(false))")
        ok("**Resumen del apartado:** Idea principal del primer capítulo." in md, "el resumen del capítulo sale en el Markdown bajo su título")
        ok("## Índice" in md and md.count("(3)") >= 1, "con «Índice de capítulos», el Markdown empieza con el índice y sus citas")
        html = pg.evaluate("()=>RESUMEN.aHtml(modeloR(false))")
        ok("rd-c" in html and "rd-idx" in html, "el PDF (imprimir) lleva el resumen del capítulo y el índice")
        dx = pg.evaluate("async()=>{const z=await JSZip.loadAsync(await RESUMEN.aDocx(modeloR(false)));return await z.file('word/document.xml').async('string')}")
        ok("Idea principal del primer capítulo." in dx and 'w:val="Indice"' in dx, "el Word lleva el resumen del capítulo y el índice")
        guard = pg.evaluate("async()=>{await new Promise(r=>setTimeout(r,700));const m=await DB.get('libros',R.meta.id);return m.resumen}")
        ok(guard.get("indice") and guard.get("saltos") and any("Idea principal" in v for v in guard.get("caps", {}).values()), "las opciones y el resumen del capítulo se guardan con el libro")
        axe(pg, f"Resumen con resúmenes de capítulo ({nombre})")
        ok(not errs, "sin errores de JavaScript" + ("" if not errs else ": " + "; ".join(errs[:3])))
        ctx.close()
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLO(S)"))
sys.exit(1 if fallos else 0)
