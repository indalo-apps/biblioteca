# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.32: el aviso «Subrayado guardado · Deshacer» trae los cuadraditos de los colores; al tocar uno cambia de color
# lo recién subrayado (y solo eso), el aviso sigue a la vista, «Deshacer» lo deja como antes del gesto, y al borrar no salen.
#   python3 tests/subrayado/v232.py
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
    for nombre, vp, tema in (("iPhone claro", {"width": 393, "height": 852}, "light"), ("iPhone oscuro", {"width": 393, "height": 852}, "dark"), ("iPad", {"width": 1024, "height": 1366}, "light")):
        print("  --", nombre, "--")
        pg = b.new_context(bypass_csp=True, viewport=vp, color_scheme=tema, has_touch=True).new_page()
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>VERSION") >= "2.32", "versión 2.32 o posterior")
        pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
        pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(500)
        pg.evaluate("()=>{const c=capitulosNav()[2];return irA(c.cap,c.off,true)}"); pg.wait_for_timeout(700)
        # un subrayado azul que ya estaba (palabras 30-40) y otro amarillo nuevo que le pisa el principio (palabras 20-32)
        pg.evaluate("""async()=>{const i=lector.primeroEn(lector.pag)+20,s=lector.tok.s,e=lector.tok.e;
            await aplicarMarca(lector.cap,s[i+10],e[i+20],'azul');window.__i=i;await aplicarMarca(lector.cap,s[i],e[i+12],'amarillo')}""")
        pg.wait_for_timeout(350)
        ok(pg.evaluate("()=>document.querySelector('#toast').classList.contains('on')&&document.querySelector('#toast').textContent.startsWith('Subrayado guardado')"), "sale el aviso «Subrayado guardado»")
        n = pg.evaluate("()=>document.querySelectorAll('#toast .toast-col').length")
        ok(n == pg.evaluate("()=>COLORES.length"), f"un cuadradito por color ({n})")
        ok(pg.evaluate("()=>!!document.querySelector('#toast .toast-act')&&document.querySelector('#toast .toast-act').textContent==='Deshacer'"), "sigue el botón Deshacer")
        ok(pg.evaluate("()=>document.querySelector('#toast .toast-col[aria-checked=true]').dataset.tc") == "amarillo", "el color puesto está marcado")
        t = pg.evaluate("()=>[...document.querySelectorAll('#toast .toast-col')].map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height]})")
        ok(all(w >= 44 and h >= 44 for w, h in t), "cada cuadradito tiene 44 pt para el dedo")
        r = pg.evaluate("()=>{const r=document.querySelector('#toast').getBoundingClientRect();return [r.left,r.right,innerWidth]}")
        ok(r[0] >= 0 and r[1] <= r[2], f"el aviso cabe en la pantalla ({r})")
        ok(pg.evaluate("()=>[...document.querySelectorAll('#toast .toast-col')].filter(b=>b.dataset.tc!=='linea').every(b=>b.textContent.trim().length===0)"), "3.18: los cuadraditos van sin forma (solo el color; nombre en aria-label)")
        axe(pg, nombre)
        # tocar «Idea» (verde): cambia el recién hecho y no el azul recortado
        pg.locator("#toast .toast-col[data-tc=verde]").tap(); pg.wait_for_timeout(350)
        m = pg.evaluate("()=>(MARC.get(lector.cap)||[]).map(x=>x.color)")
        ok(sorted(m) == ["azul", "verde"], f"el nuevo pasa a verde y el otro sigue azul ({m})")
        ok(pg.evaluate("()=>DB.todos('marcas').then(l=>l.map(x=>x.color).sort().join())") == "azul,verde", "queda guardado en la base de datos")
        ok(pg.evaluate("()=>document.querySelector('#toast').classList.contains('on')&&document.querySelector('#toast .toast-col[aria-checked=true]').dataset.tc==='verde'"), "el aviso sigue a la vista con el nuevo color marcado")
        # otro color después
        pg.locator("#toast .toast-col[data-tc=linea]").tap(); pg.wait_for_timeout(300)
        ok(sorted(pg.evaluate("()=>(MARC.get(lector.cap)||[]).map(x=>x.color)")) == ["azul", "linea"], "se puede cambiar otra vez (a Subrayado)")
        # Deshacer: como antes del gesto (solo el azul, entero)
        pg.locator("#toast .toast-act").tap(); pg.wait_for_timeout(400)
        d = pg.evaluate("()=>{const i=window.__i,m=MARC.get(lector.cap)||[];return m.length===1&&m[0].color==='azul'&&m[0].ini===lector.tok.s[i+10]}")
        ok(d, "Deshacer deja solo el subrayado azul, entero")
        # alargar un subrayado del mismo color: se cambia el subrayado entero
        pg.evaluate("async()=>{const i=window.__i,s=lector.tok.s,e=lector.tok.e;await aplicarMarca(lector.cap,s[i+18],e[i+24],'azul')}"); pg.wait_for_timeout(300)
        pg.locator("#toast .toast-col[data-tc=rosa]").tap(); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>(MARC.get(lector.cap)||[]).map(x=>x.color).join()") == "rosa", "al alargar uno del mismo color, cambia entero")
        # al borrar no salen cuadraditos
        pg.evaluate("async()=>{const m=MARC.get(lector.cap)[0];await aplicarMarca(lector.cap,m.ini,m.fin,null)}"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>document.querySelector('#toast').textContent.startsWith('Subrayado borrado')&&!document.querySelector('#toast .toast-col')&&!document.querySelector('#toast').classList.contains('con-col')"), "al borrar, el aviso va sin cuadraditos")
        # con el dedo (aviso del lector): también salen
        pg.evaluate("()=>{const i=window.__i,s=lector.tok.s,e=lector.tok.e,cap=lector.cap,vieja=(MARC.get(cap)||[]).map(m=>({...m}));return aplicarMarca(cap,s[i],e[i+3],'amarillo',{silencio:true}).then(()=>lector.cb.aviso([{cap,vieja}],false))}"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>document.querySelectorAll('#toast .toast-col').length")  >= 5, "subrayando con el dedo también salen")
        pg.screenshot(path=f"/tmp/v232_{nombre.replace(' ','_')}.png")
        pg.context.close()
    b.close()
print("FALLOS: " + str(len(fallos)) if fallos else "Todo bien")
sys.exit(1 if fallos else 0)
