# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 2.9: libros sin archivo. Los libros no se suben al servidor; en el otro dispositivo el libro entra como ficha
# (en gris) con sus subrayados, marcadores y página, y al elegir su archivo sigue donde se dejó. Lo que importa: no se pierde nada.
# Uso (con el servidor local vacío, como tests/sincronizar/nube.py):
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &
#   (cd servidor && npx wrangler dev --port 8787 --persist-to /tmp/nube-sa) &
#   AXE=/ruta/a/axe.min.js python3 tests/sincronizar/sinarchivo.py
import os, sys, zipfile, shutil, tempfile
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
NUBE = os.environ.get("NUBE", "http://127.0.0.1:8787")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
# otra «edición»: el mismo libro con un archivo de más dentro, así su huella es distinta
OTRA = os.path.join(tempfile.mkdtemp(), "otra edición.epub")
shutil.copy(EPUB, OTRA)
with zipfile.ZipFile(OTRA, "a") as z: z.writestr("OEBPS/nota-de-la-edicion.txt", "segunda edición")
CLAVE = "clave de los libros sin archivo"
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
MARCAS = "()=>DB.todos('marcas').then(m=>Object.fromEntries(m.map(x=>[x.id,x])))"
SINC = "()=>nubeSincronizar(true).then(c=>c&&({...c}))"
LIB = "id=>DB.get('libros',id).then(m=>m&&({sin:!!m.sinArchivo,cap:m.pos.cap,off:m.pos.off,mk:(m.marcadores||[]).map(x=>x.id).sort(),nCap:m.nCap,toc:(m.toc||[]).length,titulo:m.titulo,archivo:m.archivo}))"
ARCH = "id=>DB.get('archivos',id).then(b=>!!b)"
def axe(pg, nombre):
    if not pg.evaluate("()=>!!window.axe"): pg.add_script_tag(path=AXE)
    r = pg.evaluate("()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    ok(not r, f"axe sin avisos en {nombre}" + ("" if not r else " → " + "; ".join(r)))
def conectar(pg, primera=False):
    pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400)
    pg.evaluate("u=>{document.querySelector('#n-url').value=u}", NUBE)
    pg.fill("#n-clave", CLAVE); pg.click("[data-x=n-conectar]"); pg.wait_for_timeout(900)
    if primera: pg.click("[data-x=n-nueva]")
    pg.wait_for_function("()=>!NUBE.corre&&nubeConectada()", timeout=30000); pg.wait_for_timeout(300)
    pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(300)
def biblio(pg):
    pg.evaluate("()=>{cerrarHoja(true);if(location.hash)location.hash=''}"); pg.wait_for_timeout(500)
    pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch()
    A = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    B = b.new_context(bypass_csp=True, viewport={"width": 1280, "height": 900}).new_page()
    for pg, n in ((A, "A"), (B, "B")):
        pg.on("pageerror", lambda e, n=n: ok(False, f"error de página en {n}: {e}"))
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.ln-subir',0)}")   # 3.15: sin subir los libros a la nube, para probar los libros sin archivo

    print("  -- A tiene el libro; B no --")
    A.set_input_files("#f-libro", EPUB); A.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); A.wait_for_timeout(500)
    lib = A.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
    ok(A.evaluate(LIB, lib)["archivo"] == "prueba.epub", "se guarda el nombre del archivo")
    mk = lambda i, **k: dict(dict(id=i, libro=lib, cap=1, ini=10 * (ord(i) - 64), fin=10 * (ord(i) - 64) + 5, texto="texto " + i, color="amarillo", nota="", fecha=1000, incluir=True), **k)
    A.evaluate("async m=>{await DB.cambiarMarcas(m,[])}", [mk("A", nota="nota de A"), mk("B")])
    A.evaluate("async id=>{const m=await DB.get('libros',id);m.marcadores=[{id:'mk1',cap:1,off:0,fecha:Date.now()}];m.pos={cap:2,off:40};m.prog=40;m.ultimo=Date.now();m.colecciones=['Ensayo'];await DB.put('libros',m)}", lib)
    conectar(A, primera=True); conectar(B)
    ok(A.evaluate("()=>nubePide('/info').then(r=>r.json()).then(j=>j.libros.length)") == 0, "el libro no se sube al servidor")
    f = B.evaluate(LIB, lib)
    ok(f and f["sin"] and not B.evaluate(ARCH, lib), "en B el libro entra sin archivo")
    ok(f and f["cap"] == 2 and f["off"] == 40 and f["mk"] == ["mk1"], "con su página y su marcador")
    ok(f and f["nCap"] >= 3 and f["toc"] >= 3 and f["titulo"], f"y con título, capítulos e índice ({f and f['nCap']}, {f and f['toc']})")
    ok(set(B.evaluate(MARCAS)) == {"A", "B"}, "sus subrayados llegan a B")
    ok(B.evaluate("id=>DB.get('libros',id).then(m=>m.colecciones.includes('Ensayo'))", lib), "y su colección")

    print("  -- la biblioteca de B --")
    biblio(B)
    ok(B.locator(".lib-p.sin-arch").count() == 1 and B.locator(".lib-p.sin-arch .nube-b").count() == 1, "sale en gris, con la nube")
    ok("No está en este dispositivo" in (B.get_attribute(".lib-p.sin-arch", "aria-label") or ""), "el lector de pantalla dice que no está aquí")
    ok("no tiene el archivo" in (B.text_content("#aviso-arch") or ""), "un aviso arriba lo explica")
    ok(B.evaluate("()=>HUERF") == 0, "sus subrayados no cuentan como «de libros que ya no están»")
    axe(B, "biblioteca con un libro sin archivo (Mac)")
    B.locator(".lib-p.sin-arch").click(); B.wait_for_timeout(500)
    t = B.text_content("#sheet")
    ok("su archivo no está en este dispositivo" in t and "prueba.epub" in t and "2 subrayados" in t, "al tocarlo, explica qué pasa y cómo se llama el archivo")
    ok(B.evaluate("()=>location.hash") == "", "y no intenta abrir el lector")
    axe(B, "hoja del libro sin archivo (Mac)")

    print("  -- elegir otro archivo y luego el bueno --")
    B.set_input_files("#f-este", OTRA); B.wait_for_timeout(1200)
    ok("no es este libro" in B.text_content("#sheet"), "otra edición: avisa de que no es el mismo libro")
    ok(B.evaluate(LIB, lib)["sin"], "y no lo une")
    axe(B, "aviso de otro archivo (Mac)")
    B.set_input_files("#f-otro", EPUB); B.wait_for_function("id=>DB.get('archivos',id).then(b=>!!b)", arg=lib, timeout=20000); B.wait_for_timeout(1500)
    f = B.evaluate(LIB, lib)
    ok(not f["sin"] and f["cap"] == 2 and f["mk"] == ["mk1"], f"con el archivo bueno se une: sigue en su página y con su marcador ({f})")
    ok(set(B.evaluate(MARCAS)) == {"A", "B"} and B.evaluate(MARCAS)["A"]["nota"] == "nota de A", "y con sus subrayados y notas")
    ok(B.evaluate("()=>location.hash").startswith("#leer/"), "y se abre para leer")
    ok(B.evaluate("()=>DB.todos('libros').then(l=>l.length)") == 1, "sin duplicar el libro")

    print("  -- quitar solo de un dispositivo --")
    biblio(A)
    A.locator(f"[data-mas='{lib}']").first.click(); A.wait_for_timeout(400)
    (A.evaluate("()=>{const d=document.querySelector('#sheet details.quitar-d');if(d)d.open=true}"), A.click("[data-x=sin-arch]")); A.wait_for_timeout(300)
    ok("sigue en tu biblioteca" in A.text_content("#sheet"), "explica que el libro sigue en la biblioteca")
    axe(A, "quitar solo de este dispositivo (móvil)")
    A.click("[data-x=si]"); A.wait_for_timeout(600)
    f = A.evaluate(LIB, lib)
    ok(f["sin"] and not A.evaluate(ARCH, lib) and f["cap"] == 2 and set(A.evaluate(MARCAS)) == {"A", "B"}, "A se queda sin archivo, pero con todo lo demás")
    A.evaluate(SINC); B.evaluate(SINC)
    ok(B.evaluate(ARCH, lib) and not B.evaluate(LIB, lib)["sin"], "en B no cambia nada")

    print("  -- B sigue leyendo y subrayando; A sin archivo lo recibe --")
    B.evaluate("async m=>{await DB.cambiarMarcas([m],[])}", mk("C"))
    B.evaluate("async id=>{const m=await DB.get('libros',id);m.pos={cap:3,off:5};m.prog=70;m.ultimo=Date.now()+1000;m.marcadores.push({id:'mk2',cap:3,off:0,fecha:Date.now()});await DB.put('libros',m)}", lib)
    B.evaluate(SINC); A.evaluate(SINC)
    f = A.evaluate(LIB, lib)
    ok("C" in A.evaluate(MARCAS) and f["cap"] == 3 and f["mk"] == ["mk1", "mk2"], "A, sin archivo, recibe el subrayado, la página y el marcador nuevos")
    biblio(A)
    A.set_input_files("#f-arch", EPUB); A.wait_for_function("id=>DB.get('archivos',id).then(b=>!!b)", arg=lib, timeout=20000); A.wait_for_timeout(800)
    f = A.evaluate(LIB, lib)
    ok(not f["sin"] and f["cap"] == 3 and f["mk"] == ["mk1", "mk2"] and set(A.evaluate(MARCAS)) == {"A", "B", "C"}, "al elegir el archivo desde el aviso, sigue en la página de B, con todo")

    print("  -- de una versión anterior --")
    q = {"x1": {"titulo": "Libro guardado en la 2.8", "pos": {"cap": 1, "off": 3}, "prog": 20, "marcadores": [], "colecciones": [], "fecha": 5},
         "x2": {"titulo": "Quitado a propósito", "pos": {"cap": 0, "off": 0}, "fecha": 5, "quitado": 1}}
    A.evaluate("q=>{store.set('bib.quitados',q);store.set('bib.fichas-v',0)}", q); A.reload(); A.wait_for_timeout(1800)
    ok(A.evaluate(LIB, "x1") and A.evaluate(LIB, "x1")["sin"] and A.evaluate(LIB, "x1")["cap"] == 1, "una ficha guardada en la 2.8 pasa a ser un libro sin archivo")
    ok(not A.evaluate(LIB, "x2") and "x2" in A.evaluate("()=>store.get('bib.quitados',{})"), "un libro quitado a propósito no vuelve")
    j = A.evaluate("()=>datosCopia()")
    j["libros"] = []; j["quitados"] = {"x3": {"titulo": "Ficha de un dispositivo con la 2.8", "pos": {"cap": 0, "off": 9}, "fecha": 7}}
    r = A.evaluate("j=>fusionarDatos(j).then(f=>f.fichas)", j)
    ok(r >= 1 and A.evaluate(LIB, "x3") and A.evaluate(LIB, "x3")["sin"], "las fichas que manda un dispositivo con la 2.8 también entran")
    ok(A.evaluate(LIB, lib) is not None and not A.evaluate(LIB, lib)["sin"], "y una copia sin libros no quita nada")

    print("  -- un enlace a un libro sin archivo --")
    A.evaluate("()=>{location.hash='#leer/x1'}"); A.wait_for_timeout(1200)
    ok(A.evaluate("()=>location.hash") == "" and "su archivo no está" in (A.text_content("#sheet") or ""), "abre la hoja para elegir el archivo, no un lector vacío")

    print("  -- quitar de la biblioteca --")
    A.evaluate("()=>cerrarHoja(true)"); biblio(A)
    A.evaluate(SINC); B.evaluate(SINC)
    ok(B.evaluate(LIB, "x1") and B.evaluate(LIB, "x1")["sin"], "las fichas viajan a B")
    A.evaluate("async()=>{ponFuera('x1');await DB.borrarLibro('x1',false)}"); A.evaluate(SINC); B.evaluate(SINC)
    ok(not B.evaluate(LIB, "x1"), "un libro quitado de la biblioteca en A se quita en B")
    B.evaluate("()=>{PREF.tema='oscuro';aplicaTema()}"); biblio(B)
    A.evaluate("async id=>{await quitarArchivo(id)}", lib); A.evaluate(SINC); B.evaluate(SINC)
    B.evaluate(f"async()=>{{await quitarArchivo('{lib}');await renderBiblio()}}"); B.wait_for_timeout(300)
    axe(B, "biblioteca con libros sin archivo (Mac, oscuro)")
    b.close()

print("\nTODO BIEN" if not fallos else f"\nFALLAN {len(fallos)}: " + "; ".join(fallos))
sys.exit(1 if fallos else 0)
