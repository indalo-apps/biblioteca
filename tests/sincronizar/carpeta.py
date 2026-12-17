# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 2.10: carpeta conectada (Chrome y Edge de ordenador). Se usa una carpeta privada del navegador (OPFS) con la
# misma forma que iCloud Drive › Biblioteca: Libros (con subcarpetas) y Revistas.
# Comprueba: une sola los libros sin archivo leyendo solo los candidatos, escribe y pone al día «_subrayados» (.md y .json),
# deja ver y añadir libros de la carpeta, el aviso de permiso, y que Safari (sin la función) no ve nada de esto.
# Uso: python3 tests/hacer_epub.py tests/datos/prueba.epub ; python3 -m http.server 8123 & ; AXE=… python3 tests/sincronizar/carpeta.py
import os, sys, json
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
MARCAS = "()=>DB.todos('marcas').then(m=>m.length)"
# La carpeta de prueba: Biblioteca/Libros/Ensayo/prueba.epub, Biblioteca/Libros/Otros/otra edición.epub, Biblioteca/Revistas/revista.pdf
PREPARA = """async()=>{
  const raiz=await navigator.storage.getDirectory();
  try{await raiz.removeEntry('Biblioteca',{recursive:true})}catch(e){}
  const bib=await raiz.getDirectoryHandle('Biblioteca',{create:true});
  const sub=async(d,ps)=>{for(const p of ps)d=await d.getDirectoryHandle(p,{create:true});return d};
  const pon=async(d,n,datos)=>{const w=await (await d.getFileHandle(n,{create:true})).createWritable();await w.write(datos);await w.close()};
  const epub=await (await fetch('tests/datos/prueba.epub')).arrayBuffer();
  await pon(await sub(bib,['Libros','Ensayo']),'prueba.epub',epub);
  const otra=new Uint8Array(epub.byteLength+7);otra.set(new Uint8Array(epub));await pon(await sub(bib,['Libros','Otros']),'otra edición.epub',otra);
  await pon(await sub(bib,['Revistas']),'revista.pdf',new TextEncoder().encode('%PDF-1.4 prueba'));
  window._bib=bib;return true}"""
LEE = """async n=>{const d=await window._bib.getDirectoryHandle('_subrayados');const f=await (await d.getFileHandle(n)).getFile();return await f.text()}"""
LISTA_SUB = """async()=>{try{const d=await window._bib.getDirectoryHandle('_subrayados');const o=[];for await(const [n] of d.entries())o.push(n);return o.sort()}catch(e){return []}}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(bypass_csp=True, viewport={"width": 1280, "height": 900}).new_page()
    pg.on("pageerror", lambda e: ok(False, f"error de página: {e}"))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    lib = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
    titulo = pg.evaluate("id=>DB.get('libros',id).then(m=>m.titulo)", lib)
    ok(pg.evaluate("id=>DB.get('libros',id).then(m=>m.tam>1000)", lib), "se guarda el tamaño del archivo")
    mk = lambda i, **k: dict(dict(id=i, libro=lib, cap=1, ini=10 * (ord(i) - 64), fin=10 * (ord(i) - 64) + 5, texto="frase subrayada " + i, color="amarillo", nota="", fecha=1000, incluir=True), **k)
    pg.evaluate("async m=>{await DB.cambiarMarcas(m,[])}", [mk("A", nota="mi nota de A"), mk("B", incluir=False)])
    pg.evaluate("async id=>{const m=await DB.get('libros',id);m.marcadores=[{id:'mk1',cap:1,off:0,fecha:Date.now()}];await DB.put('libros',m)}", lib)
    pg.evaluate(PREPARA)

    print("  -- conectar la carpeta --")
    pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400)
    ok("Conectar la carpeta" in pg.text_content("#sheet"), "Ajustes ofrece conectar la carpeta")
    axe(pg, "Ajustes sin carpeta")
    pg.evaluate("()=>cerrarHoja(true)")
    pg.evaluate("()=>carpUsar(window._bib)"); pg.wait_for_timeout(500)
    sub = pg.evaluate(LISTA_SUB)
    ok(sub == sorted([titulo + ".md", titulo + ".json"]), f"escribe «_subrayados» con el .md y el .json del libro ({sub})")
    md = pg.evaluate(LEE, titulo + ".md")
    ok("frase subrayada A" in md and "mi nota de A" in md and "frase subrayada B" in md, "el .md lleva los subrayados y las notas, también los que no van al resumen")
    js = json.loads(pg.evaluate(LEE, titulo + ".json"))
    ok(len(js["marcas"]) == 2 and js["libro"]["id"] == lib and js["marcadores"][0]["id"] == "mk1", "el .json lleva todo: subrayados, libro y marcadores")
    ok(pg.evaluate("()=>carpEscribir()") == 0, "si nada cambia, no reescribe")
    pg.evaluate("async m=>{await DB.cambiarMarcas([m],[])}", mk("C", texto="frase nueva C"))
    ok(pg.evaluate("()=>carpEscribir()") == 1 and "frase nueva C" in pg.evaluate(LEE, titulo + ".md"), "un subrayado nuevo se añade al .md")

    print("  -- un libro sin archivo se une solo --")
    pg.evaluate("async id=>{await quitarArchivo(id);store.set('bib.carp-idx',{})}", lib)
    ok(pg.evaluate("id=>DB.get('libros',id).then(m=>m.sinArchivo)", lib), "quitado el archivo, queda sin archivo")
    pg.evaluate("()=>{CARP.lista=null;return carpRepasar(false)}"); pg.wait_for_timeout(500)
    ok(pg.evaluate("id=>Promise.all([DB.get('libros',id),DB.get('archivos',id)]).then(([m,b])=>!m.sinArchivo&&!!b)", lib), "al repasar la carpeta, se une solo a su archivo")
    ok(pg.evaluate(MARCAS) == 3 and pg.evaluate("id=>DB.get('libros',id).then(m=>m.marcadores.length)", lib) == 1, "con sus subrayados y marcadores")
    idx = pg.evaluate("()=>Object.keys(store.get('bib.carp-idx',{}))")
    ok(len(idx) == 1 and "Ensayo/prueba.epub" in idx[0], f"solo ha leído el archivo candidato, no los demás ({idx})")

    print("  -- ver y añadir desde la carpeta --")
    pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400)
    t = pg.text_content("#sheet")
    ok("Conectada" in t and "Biblioteca" in t and "2 libros EPUB y 1 PDF" in t, f"Ajustes dice qué carpeta está conectada y qué hay")
    axe(pg, "Ajustes con carpeta")
    pg.click("[data-carp=ver]"); pg.wait_for_timeout(800)
    t = pg.text_content("#sheet")
    ok("Libros › Ensayo" in t and "Libros › Otros" in t and "Revistas" in t, "agrupa por subcarpetas")
    ok("En tu biblioteca" in t and "Los PDF llegan más adelante" not in t and pg.locator("[data-cadd]").count() == 2, "marca lo que ya está y lo que se puede añadir (3.0: también los PDF)")
    pg.evaluate("()=>document.querySelectorAll('.carp-g').forEach(g=>g.open=true)")
    axe(pg, "libros de la carpeta")
    pg.fill("#carp-q", "otra"); pg.wait_for_timeout(200)
    ok(pg.locator(".carp-f:not([hidden])").count() == 1, "buscar filtra la lista")
    pg.click("[data-cadd]"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===2)", timeout=20000)
    ok(True, "«Añadir» mete el libro en la biblioteca")

    print("  -- permiso y cambios de título --")
    pg.evaluate("()=>{cerrarHoja(true);CARP.permiso='prompt';avisoSinArchivo()}"); pg.wait_for_timeout(200)
    ok("necesita permiso" in pg.text_content("#aviso-arch") and pg.locator("#aviso-arch [data-carp=permiso]").count() == 1, "si el navegador pide permiso otra vez, lo avisa con «Dar permiso»")
    axe(pg, "aviso de permiso")
    pg.click("#aviso-arch [data-carp=permiso]"); pg.wait_for_timeout(600)
    ok(pg.evaluate("()=>CARP.permiso") == "granted" and "necesita permiso" not in (pg.text_content("#aviso-arch") or ""), "«Dar permiso» lo arregla")
    pg.evaluate("async id=>{const m=await DB.get('libros',id);m.titulo='Título cambiado';await DB.put('libros',m)}", lib)
    pg.evaluate("()=>carpEscribir()")
    sub = pg.evaluate(LISTA_SUB)
    ok("Título cambiado.md" in sub and titulo + ".md" not in sub, f"si cambia el título, el archivo viejo que escribió la app se quita ({sub})")

    print("  -- al volver a abrir --")
    pg.evaluate("async m=>{await DB.cambiarMarcas([m],[])}", mk("D", texto="frase de antes de cerrar"))
    pg.reload(); pg.wait_for_timeout(2500)
    ok(pg.evaluate("()=>!!CARP.h&&CARP.permiso==='granted'"), "la carpeta sigue conectada")
    ok("frase de antes de cerrar" in pg.evaluate("async()=>{const r=await navigator.storage.getDirectory();window._bib=await r.getDirectoryHandle('Biblioteca');return ''}") + pg.evaluate(LEE, "Título cambiado.md"), "al abrir, pone al día «_subrayados»")
    pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400); pg.click("[data-carp=quitar]"); pg.wait_for_timeout(400)
    ok(not pg.evaluate("()=>!!CARP.h") and "Título cambiado.md" in pg.evaluate(LISTA_SUB), "desconectar no borra los archivos")
    pg.evaluate("()=>{PREF.tema='oscuro';aplicaTema()}"); pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400)
    axe(pg, "Ajustes en oscuro")

    print("  -- Safari (sin carpetas) --")
    s = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    s.add_init_script("delete window.showDirectoryPicker")
    s.goto(URL); s.wait_for_timeout(800); s.evaluate("()=>store.set('bib.inst-oculto',1)")
    s.click("#b-ajustes"); s.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); s.wait_for_timeout(400)
    t = s.text_content("#sheet")
    ok("Chrome o Edge" in t and s.locator("[data-carp]").count() == 0, "en Safari solo explica que es para el ordenador")
    b.close()

print("\nTODO BIEN" if not fallos else f"\nFALLAN {len(fallos)}: " + "; ".join(fallos))
sys.exit(1 if fallos else 0)
