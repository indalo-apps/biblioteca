# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Biblioteca · Aa › Subrayado (2.7): intensidad, forma, esquinas, grosor, velocidad y colores propios; se guardan y se sincronizan.
#   python3 -m http.server 8123 &   y luego   python3 tests/subrayado/subrayado.py
import os, sys, json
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
def c(r): return ((r[0]+r[2])/2, (r[1]+r[3])/2)
CAJA = "()=>{const e=document.querySelector('#lt-cols .hm-amarillo');if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {h:r.height,bg:s.backgroundColor,rad:s.borderTopLeftRadius,cls:e.className}}"
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="es-ES")
    pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(500)
    pg.evaluate("()=>irVista('todo')"); pg.set_input_files("#f-libro", EPUB); pg.wait_for_selector(".lib", timeout=20000)
    pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(700)
    cdp = ctx.new_cdp_session(pg)
    pg.evaluate("()=>lector.irACap(3,'ini')"); pg.evaluate("()=>document.querySelectorAll('.toast').forEach(t=>t.classList.remove('on'))"); pg.wait_for_timeout(400)
    pg.evaluate("""()=>{const T=lector.tok;lector.marcas=[{_i:T.s[3],_f:T.e[20],color:'amarillo'},{_i:T.s[30],_f:T.e[34],color:'linea'}];lector.pintar()}""")
    base = pg.evaluate(CAJA); ok(base is not None, "hay un subrayado de prueba pintado")
    # abrir Aa
    pg.evaluate("()=>{abrirTexto();document.querySelectorAll('#sheet details').forEach(d=>d.open=true)}"); pg.wait_for_timeout(400)
    ok(pg.locator("#aa-subr").count() == 1 and pg.locator("#aa-sub-m span").count() == 5, "Aa tiene el apartado Subrayado con la muestra de los 5 tipos")
    axe(pg, "Aa con Subrayado")
    # intensidad
    pg.evaluate("()=>{const r=document.querySelector('#aa-sint');r.value=4;r.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(150)
    fuerte = pg.evaluate(CAJA)
    pg.evaluate("()=>{const r=document.querySelector('#aa-sint');r.value=0;r.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(150)
    suave = pg.evaluate(CAJA)
    alfa = lambda s: float(s.split(",")[-1].strip(" )"))
    ok(alfa(fuerte["bg"]) > alfa(base["bg"]) > alfa(suave["bg"]), f"la intensidad cambia el color ({alfa(suave['bg'])} < {alfa(base['bg'])} < {alfa(fuerte['bg'])})")
    # forma
    pg.click("[data-sf=media]"); pg.wait_for_timeout(150); media = pg.evaluate(CAJA)
    ok(media["h"] < base["h"] * 0.75, f"«Media franja» pinta la mitad baja ({round(media['h'])} px frente a {round(base['h'])})")
    pg.click("[data-sf=linea]"); pg.wait_for_timeout(150); lin = pg.evaluate(CAJA)
    ok("hm-l" in lin["cls"] and lin["h"] < 6, f"«Solo línea» pinta una raya del color ({round(lin['h'],1)} px)")
    pg.click("[data-sg='2']"); pg.wait_for_timeout(150); gru = pg.evaluate(CAJA)
    ok(gru["h"] > lin["h"], f"la línea gruesa es más gruesa ({round(lin['h'],1)} → {round(gru['h'],1)} px)")
    pg.click("[data-sf=franja]"); pg.wait_for_timeout(150)
    pg.click("[data-se=recta]"); pg.wait_for_timeout(150); rec = pg.evaluate(CAJA)
    ok(rec["rad"] == "1px", f"«Rectas» quita el redondeo ({rec['rad']})")
    ok(pg.get_attribute("[data-se=recta]", "aria-pressed") == "true", "el botón elegido queda marcado")
    # colores propios
    pg.evaluate("()=>{const i=document.querySelector('[data-scol=amarillo]');i.value='#2266ee';i.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(150)
    ok(pg.evaluate(CAJA)["bg"].startswith("rgba(34, 102, 238"), "un color propio cambia el subrayado de la página")
    ok("34, 102, 238" in pg.evaluate("()=>getComputedStyle(document.querySelector('#aa-sub-m span')).backgroundColor"), "y la muestra de Aa")
    ok(pg.evaluate("()=>colorInfo('amarillo').css") == "#2266ee", "y los botones de color de toda la app")
    pg.evaluate("()=>{const i=document.querySelector('[data-scol=linea]');i.value='#118833';i.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(150)
    ok(pg.evaluate("()=>getComputedStyle(document.documentElement).getPropertyValue('--c-linea').trim()") == "#118833", "el color de «Subrayado» (línea) también se puede cambiar")
    axe(pg, "Aa con ajustes cambiados")
    # velocidad
    pg.click("[data-sv=pausada]"); pg.wait_for_timeout(100)
    ok(pg.evaluate("()=>SUB_VEL[lector.sub.vel].largo") == 600, "«Pausada» pide mantener el dedo más tiempo")
    pg.click("[data-sv=rapida]"); pg.wait_for_timeout(100)
    pg.evaluate("()=>cerrarHoja()"); pg.wait_for_timeout(500)
    n0 = pg.evaluate("()=>(MARC.get(3)||[]).length")
    ft = pg.evaluate("()=>lector.fichas().map(x=>x.r.map(r=>[r.left,r.top,r.right,r.bottom]))")
    a = c(ft[40][0]); z = c(ft[44][0])
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": a[0], "y": a[1]}]}); pg.wait_for_timeout(320)
    for k in range(1, 5): cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": a[0]+(z[0]-a[0])*k/4, "y": a[1]+(z[1]-a[1])*k/4}]})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(400)
    ok(pg.evaluate("()=>(MARC.get(3)||[]).length") == n0 + 1, "con «Rápida», 0,3 s de dedo bastan para subrayar")
    # se guarda y vuelve
    S = pg.evaluate("()=>PREF.lector.sub")
    ok(S["forma"] == "franja" and S["esq"] == "recta" and S["grosor"] == 2 and S["vel"] == "rapida" and S["cols"].get("amarillo") == "#2266ee" and S["t"] > 0, f"los ajustes quedan guardados {S}")
    pg.reload(); pg.wait_for_timeout(800)
    ok(pg.evaluate("()=>colorInfo('amarillo').css") == "#2266ee" and pg.evaluate("()=>PREF.lector.sub.esq") == "recta", "al volver a abrir la app siguen ahí")
    # sincronización: la copia los lleva y gana el más reciente
    j = pg.evaluate("()=>datosCopia()")
    ok(j.get("subrayado", {}).get("esq") == "recta", "la copia y la sincronización llevan los ajustes del subrayado")
    viejo = dict(j["subrayado"]); viejo.update({"esq": "redonda", "t": viejo["t"] - 1000})
    pg.evaluate("j=>fusionarDatos(j)", {"marcas": [], "libros": [], "subrayado": viejo}); pg.wait_for_timeout(200)
    ok(pg.evaluate("()=>PREF.lector.sub.esq") == "recta", "un ajuste más antiguo de otro dispositivo no pisa el de aquí")
    nuevo = dict(j["subrayado"]); nuevo.update({"forma": "media", "cols": {}, "t": nuevo["t"] + 1000})
    pg.evaluate("j=>fusionarDatos(j)", {"marcas": [], "libros": [], "subrayado": nuevo}); pg.wait_for_timeout(200)
    ok(pg.evaluate("()=>PREF.lector.sub.forma") == "media" and pg.evaluate("()=>colorInfo('amarillo').css") == "#ffd54a", "uno más reciente de otro dispositivo se aplica aquí")
    ok(pg.evaluate("()=>normSub({int:9,forma:'x',cols:{amarillo:'rojo',verde:'#00FF00'}})") == {"int": 4, "forma": "franja", "esq": "redonda", "grosor": 1, "vel": "normal", "lapiz": "sub", "cols": {"verde": "#00ff00"}, "t": 0}, "los ajustes raros se corrigen")
    ok(not errs, "sin errores en la consola" + ("" if not errs else " → " + "; ".join(errs[:2])))
    b.close()
print("\nTODO BIEN" if not fallos else f"\nFALLAN {len(fallos)}"); sys.exit(1 if fallos else 0)
