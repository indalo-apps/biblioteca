# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la fusión de copias entre dispositivos (2.2). Uso:
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &        (desde la carpeta de la app)
#   python3 tests/sincronizar/fusion.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)

# Importa una copia (objeto) como si viniera de otro dispositivo y devuelve el aviso que sale
IMPORTA = """async j=>{await importarCopia(new File([JSON.stringify(j)],'c.json',{type:'application/json'}));
  await new Promise(r=>setTimeout(r,400));return document.querySelector('#toast').textContent}"""
MARCAS = "()=>DB.todos('marcas').then(m=>Object.fromEntries(m.map(x=>[x.id,x])))"

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(800)
    pg.set_input_files("#f-libro", EPUB); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    lib = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
    mk = lambda i, t, **k: dict(dict(id=i, libro=lib, cap=0, ini=10 * (ord(i) - 64), fin=10 * (ord(i) - 64) + 5, texto=t, color="amarillo", nota="", fecha=1000, incluir=True), **k)
    pg.evaluate("""async([a,b,c])=>{await DB.cambiarMarcas([a,b,c],[])}""", [mk("A", "texto a"), mk("B", "texto b"), mk("C", "texto c")])
    ahora = pg.evaluate("()=>Date.now()")
    copia = lambda: pg.evaluate("()=>datosCopia()")

    print("  -- editar en el otro dispositivo --")
    j = copia(); [m.update(nota="nota nueva", mod=ahora + 5000) for m in j["marcas"] if m["id"] == "A"]
    t = pg.evaluate(IMPORTA, j); M = pg.evaluate(MARCAS)
    ok(M["A"]["nota"] == "nota nueva", "una nota editada más tarde en la copia sustituye a la de aquí")
    ok("1 puesto al día" in t and "nuevo" not in t, f"el aviso cuenta lo fusionado («{t}»)")
    ok(M["A"]["mod"] == ahora + 5000, "conserva la fecha de edición de la copia (no se vuelve a sellar)")

    print("  -- copia más vieja --")
    j = copia(); [m.update(nota="vieja", mod=1) for m in j["marcas"] if m["id"] == "A"]
    t = pg.evaluate(IMPORTA, j); M = pg.evaluate(MARCAS)
    ok(M["A"]["nota"] == "nota nueva", "una copia más vieja no pisa lo de aquí")
    ok("al día" in t, f"y lo dice («{t}»)")

    print("  -- subrayado nuevo --")
    j = copia(); j["marcas"].append(mk("D", "texto d", fecha=ahora))
    t = pg.evaluate(IMPORTA, j); M = pg.evaluate(MARCAS)
    ok("D" in M and "1 subrayado nuevo" in t, f"los subrayados nuevos se añaden («{t}»)")

    print("  -- borrados --")
    j = copia(); j["borradas"] = {"B": ahora + 6000}
    t = pg.evaluate(IMPORTA, j); M = pg.evaluate(MARCAS)
    ok("B" not in M and "1 borrado" in t, f"lo borrado en el otro dispositivo se borra aquí («{t}»)")
    ok(pg.evaluate("()=>store.get('bib.borradas',{}).B") == ahora + 6000, "y se recuerda para no volver a traerlo")
    j = copia(); j["marcas"].append(mk("B", "texto b"))
    pg.evaluate(IMPORTA, j); M = pg.evaluate(MARCAS)
    ok("B" not in M, "una copia vieja con ese subrayado no lo resucita")
    pg.evaluate("()=>DB.cambiarMarcas([],['C'])"); j = copia(); j["marcas"].append(mk("C", "texto c"))
    pg.evaluate(IMPORTA, j); M = pg.evaluate(MARCAS)
    ok("C" not in M, "lo que borras aquí tampoco vuelve desde una copia anterior")
    pg.evaluate("()=>DB.cambiarMarcas([{id:'D',libro:DB_L,cap:0,ini:40,fin:45,texto:'texto d',color:'amarillo',nota:'retocada',fecha:1,incluir:true}],[])".replace("DB_L", repr(lib)))
    j = copia(); j["borradas"] = {"D": ahora + 1}
    pg.evaluate(IMPORTA, j); M = pg.evaluate(MARCAS)
    ok("D" in M, "si la editaste aquí después de que se borrara allí, se conserva")
    pg.evaluate("()=>DB.cambiarMarcas([],['D'])"); pg.evaluate("()=>DB.cambiarMarcas([{id:'D',libro:'%s',cap:0,ini:40,fin:45,texto:'d',color:'amarillo',nota:'',fecha:1,incluir:true}],[])" % lib)
    ok(pg.evaluate("()=>!store.get('bib.borradas',{}).D"), "deshacer un borrado quita su anotación de borrado")

    print("  -- posición de lectura --")
    j = copia(); l = j["libros"][0]; l["ultimo"] = ahora + 9e6; l["pos"] = {"cap": 3, "off": 77}; l["prog"] = 0.5
    pg.evaluate(IMPORTA, j); L = pg.evaluate("()=>DB.todos('libros').then(l=>l[0])")
    ok(L["pos"]["cap"] == 3 and L["prog"] == 0.5, "se queda con la posición de lectura más reciente")
    j = copia(); l = j["libros"][0]; l["ultimo"] = 5; l["pos"] = {"cap": 0, "off": 0}; l["prog"] = 0.01
    pg.evaluate(IMPORTA, j); L = pg.evaluate("()=>DB.todos('libros').then(l=>l[0])")
    ok(L["pos"]["cap"] == 3, "y no la pisa con una más vieja")

    print("  -- copia de la 2.1 (sin «mod» ni «borradas») --")
    j = copia(); j.pop("borradas"); [m.pop("mod", None) for m in j["marcas"]]; j["marcas"] = [dict(m, nota="x") for m in j["marcas"] if m["id"] == "A"]
    t = pg.evaluate(IMPORTA, j); M = pg.evaluate(MARCAS)
    ok(M["A"]["nota"] == "nota nueva", "una copia antigua no pisa lo editado aquí")

    print("  -- marcadores y resumen (2.3.1) --")
    pg.evaluate("async id=>{const m=await DB.get('libros',id);m.marcadores=[{id:'k1',cap:1,off:0,fecha:1}];await DB.put('libros',m)}", lib)
    j = copia()
    pg.evaluate("async id=>{const m=await DB.get('libros',id);m.marcadores=[];await DB.put('libros',m);apuntaBorrado('k1')}", lib)
    pg.evaluate(IMPORTA, j)
    ok(not pg.evaluate("id=>DB.get('libros',id)", lib)["marcadores"], "un marcador quitado aquí no vuelve desde una copia anterior")
    j = copia(); j["libros"][0]["marcadores"] = [{"id": "k2", "cap": 1, "off": 0, "fecha": 1}]; j["borradas"]["k2"] = ahora
    pg.evaluate("async id=>{const m=await DB.get('libros',id);m.marcadores=[{id:'k2',cap:1,off:0,fecha:1}];await DB.put('libros',m)}", lib)
    pg.evaluate(IMPORTA, j)
    ok(not pg.evaluate("id=>DB.get('libros',id)", lib)["marcadores"], "y uno quitado en el otro dispositivo se quita también aquí")
    j = copia(); j["libros"][0]["resumen"] = {"intro": "intro vieja", "agrupar": "capitulos", "notas": True, "mod": 5}
    pg.evaluate("async id=>{const m=await DB.get('libros',id);m.resumen={intro:'',agrupar:'colores',notas:false,mod:Date.now()};await DB.put('libros',m)}", lib)
    pg.evaluate(IMPORTA, j); r = pg.evaluate("id=>DB.get('libros',id)", lib)["resumen"]
    ok(r["agrupar"] == "colores" and not r["intro"], "los ajustes del resumen cambiados aquí más tarde no se pisan")

    print("  -- copia solo de subrayados en un móvil nuevo --")
    pg.evaluate("async id=>{const m=await DB.get('libros',id);m.pos={cap:2,off:50};m.prog=40;m.ultimo=Date.now();m.marcadores=[{id:'k3',cap:1,off:0,fecha:1}];m.colecciones=['Derecho'];m.resumen={intro:'Mi intro',agrupar:'capitulos',notas:true,mod:Date.now()};await DB.put('libros',m)}", lib)
    j = copia(); b2 = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page(); b2.goto(URL); b2.wait_for_timeout(800)
    b2.evaluate(IMPORTA, j)
    b2.set_input_files("#f-libro", EPUB); b2.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); b2.wait_for_timeout(500)
    L2 = b2.evaluate("()=>DB.todos('libros').then(l=>l[0])")
    ok(L2["pos"]["cap"] == 2 and L2["prog"] == 40, "al añadir el libro vuelve la página por la que ibas")
    ok(len(L2["marcadores"]) == 1 and L2["colecciones"] == ["Derecho"] and L2["resumen"]["intro"] == "Mi intro", "y sus marcadores, colecciones e introducción del resumen")
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLOS")); sys.exit(1 if fallos else 0)
