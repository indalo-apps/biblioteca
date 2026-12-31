# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.31: ordenar colecciones (unir, mover, borrar, deshacer) y «Sin colección» con su repaso.
#   AXE=/ruta/a/axe.min.js python3 tests/biblioteca/v331.py      (con «python3 -m http.server 8123» en marcha)
import os, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
FOTOS = os.environ.get("FOTOS")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def espera(pg, js, t=30):
    fin = time.time() + t
    while time.time() < fin:
        if pg.evaluate(js): return True
        pg.wait_for_timeout(100)
    raise TimeoutError("espera: " + js)
EST = """async()=>({libros:Object.fromEntries((await DB.todos('libros')).map(m=>[m.titulo,(m.colecciones||[]).slice().sort()])),
  cols:coleccionesDe(),vista:vistas().map(v=>v.f.col),orden:colOrden().l})"""
PON = """async()=>{const m=(await DB.todos('libros'))[0];await DB.borrarLibro(m.id,true);
  const L={Uno:['Thinking'],Dos:['Smarter','Leídos en 2020'],Tres:['Derecho › Civil'],Cuatro:['Derecho','Thinking'],Cinco:['Leídos en 2021'],Seis:[],Siete:['Leyes']};
  for(const [t,c] of Object.entries(L))await DB.put('libros',{...m,id:'x'+t,titulo:t,autor:t==='Cinco'||t==='Uno'?'Ana Ruiz':'Otro '+t,colecciones:c});
  store.set('bib.colecciones',['Thinking','Smarter','Derecho','Derecho › Civil','Leyes','Vacía','Leídos en 2020','Leídos en 2021']);
  store.set('bib.col-orden',{l:['Thinking','Derecho','Derecho › Civil'],t:1});guardaVista({id:'v1',n:'V',f:normF({col:'Smarter'})});await renderBiblio();irVista('todo','')}"""
AX = "async()=>{const r=await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']});return r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))}"

def marca(pg, *cs):
    for c in cs: pg.check(f"#oc-l [data-c='{c}']")
def hace(pg):
    pg.click("[data-oc=hacer]"); espera(pg, "()=>!!document.querySelector('#oc-l')")
def deshace(pg):
    pg.evaluate("()=>{window.VIEJO=document.querySelector('#oc-l')}"); pg.click("[data-oc=deshacer]"); espera(pg, "()=>document.querySelector('#oc-l')!==window.VIEJO")

with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, w, hh, esq in (("ordenador", 1180, 820, "light"), ("iPhone", 390, 844, "dark")):
        print("==", nombre)
        ctx = b.new_context(bypass_csp=True, viewport={"width": w, "height": hh}, color_scheme=esq, reduced_motion="reduce"); pg = ctx.new_page(); errores = []
        pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(900); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", EPUB); espera(pg, "()=>LIBROS.length>0"); pg.wait_for_timeout(500)
        pg.evaluate("()=>cerrarHoja(true)"); pg.evaluate(PON); pg.wait_for_timeout(300); pg.add_script_tag(path=AXE)
        ini = pg.evaluate(EST)
        if nombre == "iPhone": pg.click("#b-vista"); pg.click("[data-vx2=cols]")
        else: pg.click("#lat-ord")
        ok(pg.locator("#oc-l label").count() == 8, "la lista enseña las 8 colecciones")
        ok(pg.locator("#oc-pie [data-oc=unir]").is_disabled(), "sin elegir nada no se puede unir")
        ok(pg.evaluate(AX) == [], "axe: lista"); FOTOS and pg.screenshot(path=f"{FOTOS}/{nombre}-lista.png")

        marca(pg, "Thinking", "Smarter"); pg.click("[data-oc=unir]")
        ok(pg.input_value("#oc-d") == "Thinking", "propone la que tiene más libros")
        pg.select_option("#oc-d", "+"); ok(pg.locator("[data-oc=hacer]").is_disabled(), "con una nueva sin nombre no deja")
        pg.fill("#oc-nn", "Pensar"); ok("«Pensar» se queda con 3 libros" in pg.inner_text("#oc-r"), pg.inner_text("#oc-r"))
        ok(pg.evaluate(AX) == [], "axe: unir"); FOTOS and pg.screenshot(path=f"{FOTOS}/{nombre}-unir.png")
        hace(pg); e = pg.evaluate(EST)
        ok(e["libros"]["Uno"] == ["Pensar"] and e["libros"]["Dos"] == ["Leídos en 2020", "Pensar"] and e["libros"]["Cuatro"] == ["Derecho", "Pensar"], "unidas en la nueva, sin tocar las demás")
        ok("Thinking" not in e["cols"] and "Smarter" not in e["cols"] and e["cols"][0] == "Pensar" and e["vista"] == ["Pensar"], "las viejas se van; conserva el sitio y la vista guardada la sigue")
        deshace(pg); e = pg.evaluate(EST)
        ok(e == ini, f"Deshacer lo deja igual que estaba")

        marca(pg, "Derecho", "Derecho › Civil"); pg.click("[data-oc=unir]"); pg.select_option("#oc-d", "Leyes"); hace(pg); e = pg.evaluate(EST)
        ok(e["libros"]["Tres"] == ["Leyes"] and e["libros"]["Cuatro"] == ["Leyes", "Thinking"] and not [c for c in e["cols"] if c.startswith("Derecho")], "unir una con la de dentro")
        marca(pg, "Smarter", "Thinking"); pg.click("[data-oc=mover]"); pg.select_option("#oc-d", "Leyes"); hace(pg); e = pg.evaluate(EST)
        ok(e["libros"]["Dos"] == ["Leyes › Smarter", "Leídos en 2020"] and "Leyes › Thinking" in e["cols"], "meter dos dentro de otra")
        deshace(pg); deshace(pg); ok(pg.evaluate(EST) == ini, "se deshacen dos cambios seguidos")

        marca(pg, "Derecho"); pg.click("[data-oc=mover]"); ok("Derecho › Civil" not in pg.evaluate("()=>[...document.querySelectorAll('#oc-d option')].map(o=>o.value)"), "no se puede meter dentro de sí misma")
        pg.select_option("#oc-d", "Leyes"); hace(pg); ok(pg.evaluate(EST)["libros"]["Tres"] == ["Leyes › Derecho › Civil"], "las de dentro van con ella"); deshace(pg)
        marca(pg, "Derecho", "Vacía"); pg.click("[data-oc=borrar]")
        ok("Se borran 3 colecciones (1 de dentro)" in pg.inner_text("#oc-r") and "2 libros" in pg.inner_text("#oc-r"), pg.inner_text("#oc-r"))
        hace(pg); e = pg.evaluate(EST); ok(len(e["libros"]) == 7 and e["libros"]["Tres"] == [], "borrar no quita ningún libro"); deshace(pg)
        ok(pg.evaluate(EST) == ini, "y se deshace")
        # otro dispositivo que aún tiene lo de antes no devuelve lo unido, y lo deshecho sí vuelve
        ok(pg.evaluate("""async()=>{const viejo=JSON.parse(JSON.stringify(LIBROS.find(m=>m.id==='xUno')));const r=await colCambia(COLMAPA.unir(['Thinking'],'Leyes'));
          const a=await DB.get('libros','xUno');colUne(a,viejo);const uno=a.colecciones.join();const unido=JSON.parse(JSON.stringify(await DB.get('libros','xUno')));await new Promise(r=>setTimeout(r,5));await r.deshaz();
          const c=await DB.get('libros','xUno');colUne(c,unido);return uno==='Leyes'&&c.colecciones.join()==='Thinking'}"""), "al fusionar con una copia vieja gana el último cambio")
        pg.click("[data-oc=pocas]"); ok(pg.locator("#oc-l input:checked").count() == 6 and pg.locator("#oc-l label").first.inner_text().startswith("Vacía"), "elegir las de dos libros o menos, sin las de año")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200); pg.evaluate("()=>cerrarHoja(true)")

        print("  -- nombre repetido --")
        pg.evaluate("()=>{irVista('col','Smarter');hojaMoverColeccion('Smarter')}"); pg.fill("#col-r", "Leyes"); pg.click("#sheet [data-x=ok]")
        ok("Ya tienes «Leyes»" in pg.inner_text("#col-av") and pg.evaluate(EST) == ini, "avisa antes de unir")
        pg.click("#sheet [data-x=ok]"); espera(pg, "()=>LIBROS.find(m=>m.id==='xDos').colecciones.includes('Leyes')")
        ok(pg.evaluate("()=>FILTRO.col") == "Leyes", "al seguir, se unen y se ve la que queda")
        pg.click("#toast .toast-act"); espera(pg, "()=>LIBROS.find(m=>m.id==='xDos').colecciones.includes('Smarter')"); ok(pg.evaluate(EST) == ini, "Deshacer del aviso")

        print("  -- sin colección --")
        pg.evaluate("()=>irVista('todo','')"); pg.click("#lat-sin" if nombre == "ordenador" else "#b-cols [data-v=sin-col]")
        ok(pg.locator("#estante .lib").count() == 2, "salen Cinco (solo tiene año) y Seis")
        pg.evaluate("()=>{FILTRO.orden='titulo';pintaEstante()}"); ok(pg.evaluate(AX) == [], "axe: vista"); FOTOS and pg.screenshot(path=f"{FOTOS}/{nombre}-sincol.png")
        pg.click("[data-fx=repasar]"); ok(pg.inner_text("#rc-t") == "Cinco" and "1 de 2" in pg.inner_text("#rc"), "empieza por el primero de la lista")
        ok(pg.locator("[aria-labelledby=rc-a] [data-rcc='Thinking']").count() == 1, "propone las del mismo autor")
        ok(pg.inner_text("[data-rc=sig]") == "Saltar", "sin elegir, el botón dice Saltar"); pg.click("[data-rcc='Thinking']")
        ok(pg.inner_text("[data-rc=sig]") == "Siguiente", "al elegir, Siguiente"); ok(pg.evaluate(AX) == [], "axe: repaso"); FOTOS and pg.screenshot(path=f"{FOTOS}/{nombre}-repaso.png")
        med = pg.evaluate("()=>[...document.querySelectorAll('#sheet button,#sheet input')].filter(x=>x.getClientRects().length&&x.getBoundingClientRect().height<43.5).map(x=>x.outerHTML.slice(0,80))"); ok(not med, f"todo mide 44 {med}")
        ok(pg.evaluate("()=>{const s=document.querySelector('#sheet .sheet');return s.scrollWidth<=s.clientWidth+1}"), "nada se sale por la derecha")
        pg.click("[data-rc=sig]"); pg.fill("#rc-n", "Novela"); pg.press("#rc-n", "Enter"); pg.click("[data-rc=ant]")
        ok(pg.get_attribute("[data-rcc='Thinking']", "aria-pressed") == "true", "Anterior enseña lo elegido"); pg.click("[data-rc=sig]"); pg.click("[data-rc=sig]")
        ok("2 libros ya tienen colección" in pg.inner_text("#rc"), pg.inner_text("#rc").replace("\n", " ")); pg.click("[data-rc=sig]"); pg.wait_for_timeout(400)
        e = pg.evaluate(EST); ok(e["libros"]["Cinco"] == ["Leídos en 2021", "Thinking"] and e["libros"]["Seis"] == ["Novela"], "guardado, y el año sigue")
        ok("Todos tus libros están" in pg.inner_text("#estante"), "la vista se vacía")
        ok(not errores, f"sin errores {errores[:3]}"); ctx.close()
    b.close()
print("FALLAN" if fallos else "TODO BIEN", fallos); raise SystemExit(1 if fallos else 0)
