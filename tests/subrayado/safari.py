# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Biblioteca · el subrayado se VE en Safari (iPhone, iPad, Mac). WebKit no dibuja ::highlight en texto con
# user-select:none, así que allí se pinta con cajas. Se prueba en Chromium con el agente de usuario de Safari.
#   python3 -m http.server 8123 &   y luego   python3 tests/subrayado/safari.py
import os, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
URL = os.environ.get("URL", "http://localhost:8123/")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []; PG = [None]
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def touch(cdp, pts, quieto=0):
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": pts[0][0], "y": pts[0][1]}]})
    if quieto: PG[0].wait_for_timeout(int(quieto * 1000))
    for x, y in pts[1:]: cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y}]})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
def fichas(pg): return pg.evaluate("()=>lector.fichas().map(x=>({i:x.i,r:x.r.map(r=>[r.left,r.top,r.right,r.bottom])}))")
def c(r): return ((r[0]+r[2])/2, (r[1]+r[3])/2)
CAJAS = "()=>[...document.querySelectorAll('#lt-cols .hm')].filter(e=>!/borrar|busca/.test(e.className)).map(e=>{const r=e.getBoundingClientRect();return [e.className,r.left,r.top,r.width,r.height]})"
UAS = {"iPhone Safari": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
       "iPhone Chrome": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1"}
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, ua in UAS.items():
        print(f"\n== {nombre} ==")
        ctx = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="es-ES", user_agent=ua)
        pg = ctx.new_page(); PG[0] = pg; errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(500)
        pg.evaluate("()=>irVista('todo')"); pg.set_input_files("#f-libro", EPUB); pg.wait_for_selector(".lib", timeout=20000)
        pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(700)
        cdp = ctx.new_cdp_session(pg)
        pg.evaluate("()=>lector.irACap(3,'ini')"); pg.evaluate("()=>document.querySelectorAll('.toast').forEach(t=>t.classList.remove('on'))"); pg.wait_for_timeout(400)
        ok(pg.evaluate("()=>lector.simple") is True, "se pinta con cajas")
        # pulsación larga y arrastrar (sin entrar en el modo)
        ft = fichas(pg); a = c(ft[5]["r"][0]); z = c(ft[9]["r"][0])
        touch(cdp, [a] + [(a[0] + (z[0] - a[0]) * k / 4, a[1] + (z[1] - a[1]) * k / 4) for k in range(1, 5)], quieto=0.65); pg.wait_for_timeout(400)
        cj = pg.evaluate(CAJAS); ok(len(cj) >= 1 and all(x[3] > 2 and x[4] > 5 for x in cj), f"mantener el dedo y arrastrar deja el subrayado VISIBLE ({len(cj)} cajas)")
        r5 = ft[5]["r"][0]; ok(any(abs(x[1]-r5[0]) < 6 and abs(x[2]-r5[1]) < 6 for x in cj), "la caja cae encima de la primera palabra subrayada")
        ok(pg.evaluate("()=>getSelection().isCollapsed"), "no hay selección del sistema (ni menú)")
        # el texto se sigue viendo por encima de la caja
        ok(pg.evaluate("()=>{const e=document.querySelector('#lt-cols .hm');if(!e)return false;const r=e.getBoundingClientRect();const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!t&&!t.classList.contains('hm')}"), "la caja queda detrás del texto")
        pg.screenshot(path=f"/tmp/safari-{nombre.split()[1]}.png")
        # modo Subrayar con otro color
        pg.evaluate("()=>document.getElementById('lector').classList.add('chrome')"); pg.click("[data-a=subrayar]"); pg.wait_for_timeout(200); pg.click("[data-c=verde]"); pg.wait_for_timeout(200)
        ft = fichas(pg); touch(cdp, [c(ft[20]["r"][0])] + [(c(ft[20]["r"][0])[0] + (c(ft[28]["r"][0])[0] - c(ft[20]["r"][0])[0]) * k / 5, c(ft[20]["r"][0])[1] + (c(ft[28]["r"][0])[1] - c(ft[20]["r"][0])[1]) * k / 5) for k in range(1, 6)]); pg.wait_for_timeout(400)
        ok(any("hm-verde" in x[0] for x in pg.evaluate(CAJAS)), "con el lápiz, el subrayado verde se ve")
        # pasar de página y volver: sigue pintado
        pg.evaluate("()=>lector.sig()"); pg.wait_for_timeout(500); pg.evaluate("()=>lector.ant()"); pg.wait_for_timeout(500)
        ok(len(pg.evaluate(CAJAS)) >= 2, "al pasar de página y volver, los subrayados siguen ahí")
        # desplazamiento continuo (2.5): también se ve, y sigue al bajar
        pg.evaluate("()=>{PREF.lector.continuo=true;aplicaPrefLector(true)}"); pg.wait_for_timeout(600)
        pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(600)
        def encima():
            return pg.evaluate("()=>{const f=lector.fichas().map(x=>x.r[0]);return [...document.querySelectorAll('#lt-cols .hm')].filter(e=>{const r=e.getBoundingClientRect();return f.some(q=>Math.abs(q.left-r.left)<3&&Math.abs(q.top-r.top)<8)}).length}")
        ok(len(pg.evaluate(CAJAS)) >= 2 and encima() >= 1, f"en continuo los subrayados se ven encima de sus palabras ({encima()})")
        pg.evaluate("()=>{const v=document.getElementById('lt-view');v.scrollTop+=120;v.dispatchEvent(new Event('scroll'))}"); pg.wait_for_timeout(400)
        ok(encima() >= 1, "al bajar en continuo, las cajas se mueven con el texto")
        pg.screenshot(path=f"/tmp/safari-continuo-{nombre.split()[1]}.png")

        pg.evaluate("()=>{const l=document.getElementById('lector');l.classList.add('chrome')}")
        ok(not errs, "sin errores en la consola" + ("" if not errs else " → " + "; ".join(errs[:2])))
        ctx.close()
    b.close()
print("\nTODO BIEN" if not fallos else f"\nFALLAN {len(fallos)}"); sys.exit(1 if fallos else 0)
