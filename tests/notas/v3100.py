# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.10: iconos de línea en vez de emojis, hoja del subrayado ordenada, «Subrayados» en Notas,
# título a todo el ancho en Inicio, tamaño de letra visible en Aa y primer aviso del lector arriba.
#   python3 -m http.server 8123 &   y   python3 tests/notas/v3100.py
import os, re
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
CAP = os.environ.get("CAP", "")
fallos = []
EMOJI = re.compile("[\U0001F300-\U0001FAFF]")
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, sel, donde):
    if not os.path.exists(AXE): print("  (sin axe)"); return
    pg.wait_for_timeout(400); pg.add_script_tag(path=AXE)
    v = pg.evaluate("s=>axe.run(s).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))", sel)
    ok(not v, f"axe sin avisos en {donde} {v}")
def foto(pg, n):
    if CAP: pg.screenshot(path=os.path.join(CAP, n + ".png"))
with sync_playwright() as p:
    b = p.chromium.launch()
    for esq in ["light", "dark"]:
        print(f"-- {esq} --")
        ctx = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True, color_scheme=esq)
        pg = ctx.new_page(); errores = []; pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", ["tests/datos/prueba.epub"]); pg.wait_for_timeout(3000)
        # Inicio: el título usa todo el ancho de la tarjeta y «···» va en la fila de abajo
        r = pg.evaluate("()=>{const c=document.querySelector('#inicio .ini-c');if(!c)return null;const t=c.querySelector('.ini-m div').getBoundingClientRect(),w=c.getBoundingClientRect(),m=c.querySelector('.btn.mas'),b=c.querySelector('.ini-m b');return {tw:t.width,cw:w.width,masAbajo:m.getBoundingClientRect().top>b.getBoundingClientRect().bottom-2,lin:Math.round(b.getBoundingClientRect().height/parseFloat(getComputedStyle(b).lineHeight))}}")
        ok(r and r["tw"] >= r["cw"] - 1 and r["masAbajo"], f"Inicio: título a todo el ancho y «···» debajo ({r})")
        foto(pg, f"v3100-inicio-{esq}")
        # Notas: pestaña «Subrayados»
        pg.locator("[data-nav='notas']:visible").first.click(); pg.wait_for_timeout(600)
        ok(pg.locator("[data-ngpest='res']").inner_text().strip() == "Subrayados", "la pestaña de Notas se llama «Subrayados»")
        # lector: primer aviso arriba
        i = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
        pg.evaluate("""id=>Promise.all([['amarillo',2,'Mercurio'],['azul',2,'Guadalquivir'],['verde',2,'el río']].map(([c,k,t],n)=>DB.put('marcas',{id:'m'+n,libro:id,cap:k,ini:5+n*60,fin:5+n*60+t.length,texto:t,color:c,nota:'',fecha:Date.now(),incluir:true,fija:n===0})))""", i)
        pg.evaluate("id=>{location.hash='#leer/'+id}", i); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1500)
        t = pg.evaluate("()=>{const t=document.getElementById('toast');const r=t.getBoundingClientRect();return {on:t.classList.contains('on'),arriba:t.classList.contains('arriba'),bottom:r.bottom,h:innerHeight}}")
        ok(t["on"] and t["arriba"] and t["bottom"] < t["h"] / 2, f"el primer aviso del lector sale arriba ({t})")
        ok(pg.evaluate("()=>getComputedStyle(document.getElementById('toast')).pointerEvents")=="none", "el aviso de arriba deja subrayar debajo (no recoge el dedo)")
        foto(pg, f"v3100-aviso-{esq}")
        pg.evaluate("()=>{toast('otro aviso')}"); pg.wait_for_timeout(100)
        ok(not pg.evaluate("()=>document.getElementById('toast').classList.contains('arriba')"), "los demás avisos siguen saliendo abajo")
        pg.evaluate("()=>lector.irACap(2,'ini')"); pg.wait_for_timeout(700)
        # hoja del subrayado
        pg.evaluate("()=>editarMarca({id:'m0',cap:2})"); pg.wait_for_timeout(700)
        h = pg.locator("#sheet .sheet")
        ok(h.evaluate("e=>e.classList.contains('h-sub')"), "la hoja del subrayado lleva su orden (h-sub)")
        ok(not EMOJI.search(h.inner_text()), "sin emojis en la hoja del subrayado")
        ok(h.locator(".dic .hs-fila svg.ic").count() >= 1 and h.locator("[data-x=tarjeta] svg.ic").count() == 1, "diccionario y Tarjeta con icono de línea")
        pie = pg.evaluate("()=>{const g=s=>document.querySelector('#sheet '+s).getBoundingClientRect();const c=g('[data-x=copiar]'),t=g('[data-x=tarjeta]'),b=g('[data-x=borrar]'),f=g('.sheet-pie');return {par:Math.abs(c.top-t.top)<2&&Math.abs(c.width-t.width)<2,borrar:b.top>c.bottom-1}}")
        ok(pie["par"] and pie["borrar"], f"Copiar cita y Tarjeta a la par, Borrar aparte (3.19: debajo, discreto) ({pie})")
        an = pg.evaluate("()=>[...document.querySelectorAll('#sheet .dic .hs-fila,#sheet .wiki>.fila .hs-fila')].map(b=>Math.round(b.getBoundingClientRect().width))")
        ok(len(an) >= 2 and max(an) - min(an) <= 2, f"diccionario y Wikipedia del mismo ancho ({an})")
        foto(pg, f"v3100-hoja-{esq}")
        axe(pg, "#sheet", f"hoja del subrayado ({esq})")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        # Aa: el tamaño se ve
        pg.evaluate("()=>abrePanel&&abrePanel('aa')") if pg.evaluate("()=>typeof abrePanel==='function'") else None
        if not pg.locator("#v-fs").count():
            pg.mouse.click(196, 430); pg.wait_for_timeout(500); pg.locator("#lt-bot").get_by_text("Aa", exact=True).first.click(); pg.wait_for_timeout(700)
        v = pg.locator("#v-fs")
        ok(v.is_visible() and re.match(r"^\d+ px$", v.inner_text().strip()) is not None, f"Aa enseña el tamaño ({v.inner_text() if v.count() else '—'})")
        antes = v.inner_text(); pg.locator("[data-fs='1']").click(); pg.wait_for_timeout(300)
        ok(v.inner_text() != antes, "y cambia al tocar la A grande")
        foto(pg, f"v3100-aa-{esq}")
        axe(pg, "#sheet", f"Aa ({esq})")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        # panel de Notas del lector: icono de fijada, sin emojis, y «Subrayados y notas»
        pg.evaluate("()=>document.querySelector('[data-a=p-notas]').click()"); pg.wait_for_timeout(800)
        ok("Subrayados y notas" in pg.locator("#sheet").inner_text() or pg.locator("[aria-label='Subrayados y notas']").count() > 0, "el panel se llama «Subrayados y notas»")
        ok(not EMOJI.search(pg.locator("#sheet").inner_text()), "sin emojis en el panel de Notas del lector")
        foto(pg, f"v3100-panel-{esq}")
        ok(not errores, f"sin errores de JavaScript {errores}")
        ctx.close()
    b.close()
print("\nFALLOS:" if fallos else "\nTodo bien.", *fallos, sep="\n  ")
exit(1 if fallos else 0)
