# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.5: la barra de abajo del lector por capítulos (nombre y «Capítulo N de M», trozos rellenos hasta donde
# vas), con una rayita de color por los subrayados, lo que queda del capítulo y del libro, y el globo al arrastrar.
#   python3 -m http.server 8123 &   y   python3 tests/lector/v350.py
import os, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, sel, donde):
    if not os.path.exists(AXE): print("  (sin axe)"); return
    pg.wait_for_timeout(400); pg.add_script_tag(path=AXE)
    v = pg.evaluate("s=>axe.run(s).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))", sel)
    ok(not v, f"axe sin avisos en {donde} {v}")
with sync_playwright() as p:
    b = p.chromium.launch()
    for esq in ["light", "dark"]:
        ctx = b.new_context(bypass_csp=True, viewport={"width": 834, "height": 1112}, has_touch=True, color_scheme=esq)
        pg = ctx.new_page(); errores = []; pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_timeout(3000)
        i = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
        pg.evaluate("""id=>Promise.all([['amarillo',2],['azul',3],['linea',4]].map(([c,k],n)=>DB.put('marcas',{id:'m'+n,libro:id,cap:k,ini:5,fin:30,texto:'texto '+n,color:c,nota:'',fecha:Date.now(),incluir:true})))""", i)
        pg.evaluate("id=>{location.hash='#leer/'+id}", i); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1500)
        pg.evaluate("()=>irA(3,0)"); pg.wait_for_timeout(800)
        pg.evaluate("()=>document.getElementById('lector').classList.add('chrome')"); pg.wait_for_timeout(300)
        r = pg.evaluate("()=>({n:$('#lt-cap-n').textContent,i:$('#lt-cap-i').textContent,q:$('#lt-cap-q').textContent,t:$('#lt-prog-t').textContent,segs:document.querySelectorAll('#lt-segs span').length,nav:capitulosNav().length,aqui:[...document.querySelectorAll('#lt-segs span')].findIndex(s=>s.classList.contains('aqui')),llenos:[...document.querySelectorAll('#lt-segs i')].map(i=>parseFloat(i.style.width))})")
        ok(r["segs"] == r["nav"] and r["segs"] >= 2, f"la barra va partida en sus capítulos ({r['segs']})")
        cur = r["aqui"]
        ok(r["i"] == f"Índice: {cur+1} de {r['nav']}" and r["n"], f"arriba, el capítulo y «Índice: N de M» ({r['n']} · {r['i']})")
        ok(all(x == 100 for x in r["llenos"][:cur]) and all(x == 0 for x in r["llenos"][cur+1:]), f"los capítulos de antes llenos y los de después vacíos {r['llenos']}")
        ok("capítulo" in r["q"].lower() and "del libro" in r["t"], f"abajo, lo que queda del capítulo y del libro ({r['q']} | {r['t']})")
        cols = pg.evaluate("()=>[...document.querySelectorAll('#lt-mapa i')].map(i=>i.style.getPropertyValue('--c'))")
        ok(len(cols) == 3 and len(set(cols)) == 3 and all(cols), f"una rayita por subrayado, cada una con su color {cols}")
        pg.evaluate("()=>{const r=document.getElementById('lt-prog');r.value=900;r.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(200)
        g = pg.evaluate("()=>({h:$('#lt-globo').hidden,t:$('#lt-globo').textContent})")
        ok(not g["h"] and "pág." in g["t"], f"al arrastrar, el globo dice el capítulo y la página ({g['t']})")
        pg.evaluate("()=>{const r=document.getElementById('lt-prog');r.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>$('#lt-globo').hidden"), "al soltar, el globo se quita")
        ok(pg.evaluate("()=>{const t=document.getElementById('lt-prog-t');return t.scrollWidth<=t.clientWidth+1}"), "el texto de la derecha no se corta")
        axe(pg, "#lt-bot", f"la barra de abajo ({esq})")
        ok(not errores, f"sin errores {errores[:2]}")
        ctx.close()
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)))
raise SystemExit(1 if fallos else 0)
