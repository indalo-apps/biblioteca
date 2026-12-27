# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 3.28: Ajustes en tarjetas, con iconos, lo pendiente señalado y cada fila en un renglón. Uso:
#   python3 -m http.server 8123 &   (desde la carpeta de la app)   y   python3 tests/general/v328.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/"); FOTOS = os.environ.get("FOTOS"); AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, que):
    if not os.path.exists(AXE): return
    pg.add_script_tag(path=AXE)
    v = pg.evaluate("()=>axe.run('#sheet').then(r=>r.violations.map(v=>v.id+': '+v.nodes.map(n=>n.target).join(' ')))"); ok(not v, f"axe sin avisos en {que} {v}")
def foto(pg, n):
    if FOTOS: pg.screenshot(path=os.path.join(FOTOS, n + ".png"))
# las filas de Ajustes: nombre, estado, si está pendiente y si caben en un renglón
FILAS = """()=>[...document.querySelectorAll('#sheet .aj-lista>.aj-d')].map(d=>{const t=d.querySelector('.aj-t'),e=d.querySelector('.aj-e'),r=t.getBoundingClientRect(),q=e.getBoundingClientRect();
  return {t:t.textContent,e:e.textContent,p:e.classList.contains('aj-pend'),i:!!d.querySelector('.aj-i svg *'),una:r.height<32&&(!e.textContent||(q.height<32&&Math.abs(r.top+r.height/2-q.top-q.height/2)<4)),alto:d.querySelector('summary').offsetHeight}})"""
# conectado, con cambios por subir y libros por revisar (sin servidor: solo se simula lo que dicen los estados)
SIMULA = """()=>{window.nubeConectada=()=>true;nubeConectada=window.nubeConectada;store.set('bib.nube-ultima',Date.now()-6e4);window.limpEstado=()=>'13 por revisar';limpEstado=window.limpEstado;window.lnEstadoCorto=()=>'575 libros';lnEstadoCorto=window.lnEstadoCorto;
  window.__r={k:'pend',t:'Cambios de este iPhone por subir'};nubeResumen=()=>window.__r;store.set('bib.ultima-copia',Date.now()-864e5);store.set('bib.diag',Array(40).fill({t:1}))}"""
with sync_playwright() as p:
    b = p.chromium.launch(); errores = []
    for ancho, alto, tema, fs in [(375, 812, "claro", "m"), (390, 844, "claro", "m"), (390, 844, "oscuro", "m"), (320, 640, "claro", "xg"), (1180, 820, "claro", "m")]:
        q = f"{ancho} {tema} {fs}"; print("  --", q, "--")
        ctx = b.new_context(bypass_csp=True, viewport={"width": ancho, "height": alto}, device_scale_factor=2); pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(900); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.evaluate("([t,f])=>{PREF.tema=t;PREF.fsApp=f;aplicaTema()}", [tema, fs])
        pg.evaluate("()=>abrirAjustes()"); pg.wait_for_timeout(500); f = {x["t"]: x for x in pg.evaluate(FILAS)}
        ok(f["Copia de seguridad"]["e"] == "Aún sin copia" and f["Copia de seguridad"]["p"] and not f["Sincronizar"]["p"], "sin copia: pendiente; sin conectar: no")
        ok(f["Papelera"]["e"] == "Vacía", "la Papelera dice que está vacía")
        pg.evaluate("()=>cerrarHoja(true)"); pg.evaluate(SIMULA); pg.evaluate("()=>abrirAjustes()"); pg.wait_for_timeout(500)
        l = pg.evaluate(FILAS); f = {x["t"]: x for x in l}
        ok(all(x["i"] for x in l) and len(l) == 13, f"cada apartado lleva su icono ({len(l)})")
        ok(pg.locator("#sheet .aj-lista").count() == 4, "cuatro tarjetas")
        ok(f["Sincronizar"]["e"] == "Cambios por subir" and f["Sincronizar"]["p"] and f["Limpiar la biblioteca"]["p"] and not f["Libros en tu nube"]["p"], "lo pendiente va señalado")
        ok(int(pg.evaluate("()=>getComputedStyle(document.querySelector('.aj-pend')).fontWeight")) >= 700 and pg.evaluate("()=>getComputedStyle(document.querySelector('.aj-pend'),'::before').width!=='auto'"), "con letra gruesa y un punto, no solo color")
        if fs == "m": ok(all(x["una"] for x in l), f"cada fila, en un renglón {[x['t'] for x in l if not x['una']]}")
        ok(all(x["alto"] >= 44 for x in l) and pg.evaluate("()=>{const r=document.querySelector('#sheet .xbtn').getBoundingClientRect();return r.width>=44&&r.height>=44}"), "filas y aspa de 44 o más")
        ok(pg.evaluate("()=>{const s=document.querySelector('#sheet .sheet');return s.scrollWidth<=s.clientWidth}"), "nada se sale por los lados")
        axe(pg, "Ajustes"); foto(pg, f"aj-{ancho}-{tema}-{fs}")
        pg.evaluate("()=>{document.querySelector('#sheet .sheet').scrollTop=9999}"); pg.wait_for_timeout(100); foto(pg, f"aj-{ancho}-{tema}-{fs}-fin")
        pg.evaluate("()=>{window.__r={k:'al-dia',t:'Sincronizado hace un momento'};nubeChips()}")
        ok(pg.evaluate("()=>{const e=[...document.querySelectorAll('#sheet .aj-d')].find(d=>d.querySelector('.aj-t').textContent==='Sincronizar').querySelector('.aj-e');return e.textContent==='Al día'&&!e.classList.contains('aj-pend')}"), "al terminar de subir, pasa a «Al día» sin cerrar")
        pg.evaluate("()=>document.querySelectorAll('#sheet .aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(300); axe(pg, "Ajustes desplegado")
        if fs == "m" and FOTOS:
            pg.evaluate("()=>{const s=document.querySelector('#sheet .sheet');s.style.maxHeight='none';s.scrollTop=0}"); pg.set_viewport_size({"width": ancho, "height": 5200}); pg.wait_for_timeout(300); foto(pg, f"aj-{ancho}-{tema}-abierto"); pg.set_viewport_size({"width": ancho, "height": alto})
        pg.evaluate("()=>document.querySelector('[data-tema=oscuro]').click()"); ok(pg.evaluate("()=>document.querySelector('#sheet .aj-e').textContent.startsWith('Oscura')"), "al cambiar la apariencia, su estado cambia")
        pg.evaluate("()=>{cerrarHoja(true);abrirAjustesNube()}"); pg.wait_for_timeout(300); ok(pg.evaluate("()=>[...document.querySelectorAll('#sheet .aj-d[open]')].map(d=>d.querySelector('.aj-t').textContent).join()") == "Sincronizar", "el aviso de sincronización abre su apartado")
        ctx.close()
    ok(not errores, f"sin errores de JS {errores}")
    b.close()
print("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}"); sys.exit(1 if fallos else 0)
