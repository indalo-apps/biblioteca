# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Biblioteca 2.16: «Dónde está el archivo». El ordenador con la carpeta conectada la apunta sola; se puede escribir a mano
# (y entonces la carpeta no la pisa); viaja en la copia/sincronización (gana la más reciente) y sale en el libro sin archivo.
#   python3 tests/hacer_epub.py tests/datos/prueba.epub ; python3 -m http.server 8123 &   y luego   python3 tests/biblioteca/ubicacion.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, nombre):
    if not pg.evaluate("()=>!!window.axe"): pg.add_script_tag(path=AXE)
    r = pg.evaluate("()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    ok(not r, f"axe sin avisos en {nombre}" + ("" if not r else " → " + "; ".join(r)))
PREPARA = """async()=>{const raiz=await navigator.storage.getDirectory();try{await raiz.removeEntry('Biblioteca',{recursive:true})}catch(e){}
  const bib=await raiz.getDirectoryHandle('Biblioteca',{create:true});let d=bib;for(const p of ['Libros','Ensayo'])d=await d.getDirectoryHandle(p,{create:true});
  const w=await (await d.getFileHandle('prueba.epub',{create:true})).createWritable();await w.write(await (await fetch('tests/datos/prueba.epub')).arrayBuffer());await w.close();window._bib=bib;return true}"""
U = "id=>DB.get('libros',id).then(m=>[m.ubic||'',!!m.ubicA,m.ubicT||0])"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(bypass_csp=True, viewport={"width": 1280, "height": 900}).new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    lib = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
    pg.evaluate(PREPARA); pg.evaluate("()=>carpUsar(window._bib)"); pg.wait_for_timeout(800)
    u = pg.evaluate(U, lib)
    ok(u[0] == "Biblioteca › Libros › Ensayo" and u[1], f"la carpeta conectada apunta sola dónde está el archivo ({u[0]})")
    ok(any(x["ubic"] == u[0] for x in pg.evaluate("()=>datosCopia().then(j=>j.libros)")), "la nota va en la copia y la sincronización")
    # a mano, desde las opciones del libro
    pg.evaluate("id=>opcionesLibro(id)", lib); pg.wait_for_timeout(400)
    ok("Biblioteca › Libros › Ensayo" in pg.text_content("#sheet") and "prueba.epub" in pg.text_content("#sheet"), "las opciones del libro dicen dónde está y cómo se llama el archivo")
    axe(pg, "opciones del libro con la nota")
    pg.click(".ubic-ed summary"); pg.fill("#ubic-i", "Disco externo › Lecturas"); pg.click("[data-ubic=guardar]"); pg.wait_for_timeout(300)
    u2 = pg.evaluate(U, lib)
    ok(u2[0] == "Disco externo › Lecturas" and not u2[1], "la nota escrita a mano se guarda")
    pg.evaluate("()=>cerrarHoja(true)"); pg.evaluate("()=>{store.set('bib.carp-idx',{});return carpRepasar(false)}"); pg.wait_for_timeout(600)
    ok(pg.evaluate(U, lib)[0] == "Disco externo › Lecturas", "la carpeta no pisa una nota escrita a mano")
    # fusión: gana la más reciente; una más vieja no cambia nada
    pg.evaluate("([id,t])=>fusionarDatos({marcas:[],libros:[{id,ubic:'Vieja',ubicA:false,ubicT:t-100000}]})", [lib, u2[2]]); pg.wait_for_timeout(200)
    ok(pg.evaluate(U, lib)[0] == "Disco externo › Lecturas", "una nota más vieja de otro dispositivo no pisa la de aquí")
    pg.evaluate("([id,t])=>fusionarDatos({marcas:[],libros:[{id,ubic:'iCloud Drive › Biblioteca › Libros › Historia',ubicA:false,ubicT:t+100000}]})", [lib, u2[2]]); pg.wait_for_timeout(200)
    ok(pg.evaluate(U, lib)[0] == "iCloud Drive › Biblioteca › Libros › Historia", "la nota más reciente de otro dispositivo llega aquí")
    # libro sin archivo (como en el iPad): la hoja lo dice
    pg.evaluate("async id=>{await quitarArchivo(id);await renderBiblio()}", lib); pg.wait_for_timeout(600)
    pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(200)
    ok(pg.evaluate(U, lib)[0].endswith("Historia"), "al quitar el archivo de este dispositivo, la nota se queda en la ficha")
    pg.evaluate("id=>hojaSinArchivo(id)", lib); pg.wait_for_timeout(400)
    t = pg.text_content("#sheet")
    ok("Dónde está el archivo" in t and "Historia" in t and "prueba.epub" in t, "el libro en gris enseña dónde buscar el archivo y cómo se llama")
    axe(pg, "libro sin archivo con la nota")
    ok(pg.evaluate("()=>fichaDe({id:'x',titulo:'t',ubic:'A › B',ubicT:5}).ubic") == "A › B", "una ficha nueva llegada de otro dispositivo trae la nota")
    ok(not errs, "sin errores de JavaScript" + ("" if not errs else ": " + "; ".join(errs[:3])))
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLO(S)"))
sys.exit(1 if fallos else 0)
