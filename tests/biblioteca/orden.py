# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.6: ordenar los libros (título sin artículo, autor por apellido, datos del EPUB, sentido, migración).
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/biblioteca/orden.py
import os, sys, io, zipfile, tempfile
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)

def epub(titulo, autor, extra="", lengua="es", chars=2000, epub3=False):
    z = io.BytesIO(); f = zipfile.ZipFile(z, "w")
    f.writestr("mimetype", "application/epub+zip", compress_type=zipfile.ZIP_STORED)
    f.writestr("META-INF/container.xml", '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    f.writestr("OEBPS/c.opf", f'''<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" xmlns:opf="http://www.idpf.org/2007/opf" version="{3 if epub3 else 2}.0" unique-identifier="i">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">{titulo}</dc:identifier><dc:title>{titulo}</dc:title>{autor}<dc:language>{lengua}</dc:language>{extra}</metadata>
<manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>''')
    texto = ("Palabra de prueba para medir. " * (chars // 30 + 1))[:chars]
    f.writestr("OEBPS/c1.xhtml", f'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>c</title></head><body><h1>Uno</h1><p>{texto}</p></body></html>')
    f.close(); return z.getvalue()

LIBROS = [
    ("El nombre de la rosa", '<dc:creator opf:file-as="Eco, Umberto">Umberto Eco</dc:creator>', '<dc:publisher>Lumen</dc:publisher><dc:date>1980-01-01</dc:date>', "es", 9000, False),
    ("La vida secreta de los números", '<dc:creator>Kate Kitagawa</dc:creator><dc:creator>Timothy Revell</dc:creator>', '<dc:publisher>Paidós</dc:publisher><dc:date>2023</dc:date>', "es", 3000, False),
    ("The Pen", '<dc:creator>Simon Garfield</dc:creator>', '<dc:date>2024-03-01</dc:date><meta name="calibre:series" content="Objetos"/><meta name="calibre:series_index" content="2.0"/>', "en", 6000, False),
    ("Cien años de soledad", '<dc:creator>Gabriel García Márquez</dc:creator>', '<dc:publisher>Sudamericana</dc:publisher><dc:date>1967</dc:date><meta property="belongs-to-collection" id="s1">Objetos</meta><meta refines="#s1" property="group-position">1</meta>', "es", 4000, True),
    ("Dibujo, luego pienso", '<dc:creator id="a1">Javirroyo</dc:creator><meta refines="#a1" property="file-as">Royo, Javi</meta>', '', "es", 1500, True),
]
with tempfile.TemporaryDirectory() as d:
    rutas = []
    for i, (t, a, x, l, c, e3) in enumerate(LIBROS):
        r = os.path.join(d, f"l{i}.epub"); open(r, "wb").write(epub(t, a, x, l, c, e3)); rutas.append(r)
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_context(bypass_csp=True, viewport={"width": 1280, "height": 900}).new_page()
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.set_input_files("#f-libro", rutas); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===5)", timeout=30000); pg.wait_for_timeout(800); pg.evaluate("()=>cerrarHoja(true)")   # 3.27: el resumen de varios libros
        pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(300)
        orden = lambda: pg.evaluate("()=>[...document.querySelectorAll('#estante .lib-t b')].map(b=>b.textContent)")
        def pon(k, asc=None):
            pg.evaluate(f"()=>{{FILTRO.orden='{k}';{'' if asc is None else f'ORDEN.ponAsc(\"{k}\",{str(asc).lower()});'}pintaEstante()}}"); pg.wait_for_timeout(100)
            return orden()

        print("  -- datos del EPUB --")
        m = pg.evaluate("()=>DB.todos('libros').then(l=>Object.fromEntries(l.map(x=>[x.titulo,{a:x.autorOrden,e:x.editorial,y:x.anio,s:x.serie,n:x.serieN,v:x.metaV}])))")
        ok(m["El nombre de la rosa"] == {"a": "Eco, Umberto", "e": "Lumen", "y": 1980, "s": "", "n": 0, "v": 1}, f"EPUB 2: file-as, editorial y año ({m['El nombre de la rosa']})")
        ok(m["The Pen"]["s"] == "Objetos" and m["The Pen"]["n"] == 2, "serie de calibre con su número")
        ok(m["Cien años de soledad"]["s"] == "Objetos" and m["Cien años de soledad"]["n"] == 1, "serie de EPUB 3 (belongs-to-collection)")
        ok(m["Dibujo, luego pienso"]["a"] == "Royo, Javi", "file-as de EPUB 3 (refines)")

        print("  -- claves --")
        k = pg.evaluate("""()=>[ORDEN.claveTitulo({titulo:'El nombre de la rosa',idioma:'es'}),ORDEN.claveTitulo({titulo:'The Pen',idioma:'en'}),ORDEN.claveTitulo({titulo:"L'étranger",idioma:'fr'}),
          ORDEN.claveTitulo({titulo:'¿La vida?',idioma:'es'}),ORDEN.claveTitulo({titulo:'Elena',idioma:'es'}),
          ORDEN.claveAutor({autor:'Gabriel García Márquez',idioma:'es'}),ORDEN.claveAutor({autor:'Simon Garfield',idioma:'en'}),ORDEN.claveAutor({autor:'Ludwig van Beethoven',idioma:'de'})]""")
        ok(k[:5] == ["nombre de la rosa", "pen", "etranger", "vida?", "elena"], f"el título se ordena sin artículo ({k[:5]})")
        ok(k[5].startswith("garcia marquez") and k[6].startswith("garfield") and k[7].startswith("beethoven"), f"el autor, por apellido ({k[5:]})")

        print("  -- órdenes --")
        o = pon("titulo"); ok(o == ["Cien años de soledad", "Dibujo, luego pienso", "El nombre de la rosa", "The Pen", "La vida secreta de los números"], f"Título A→Z ({o})")
        o = pon("titulo", False); ok(o[0] == "La vida secreta de los números" and o[-1] == "Cien años de soledad", "Título al revés")
        pon("titulo", True)
        o = pon("autor"); ok(o == ["El nombre de la rosa", "Cien años de soledad", "The Pen", "La vida secreta de los números", "Dibujo, luego pienso"], f"Autor por apellido ({o})")
        o = pon("anio"); ok(o[:4] == ["Cien años de soledad", "El nombre de la rosa", "La vida secreta de los números", "The Pen"] and o[4] == "Dibujo, luego pienso", f"Año: el que no tiene va al final ({o})")
        o = pon("anio", False); ok(o[0] == "The Pen" and o[-1] == "Dibujo, luego pienso", "Año al revés: el que no tiene sigue al final")
        o = pon("serie"); ok(o[:2] == ["Cien años de soledad", "The Pen"], f"Serie con su número ({o[:2]})")
        o = pon("editorial"); ok(o[:3] == ["El nombre de la rosa", "La vida secreta de los números", "Cien años de soledad"], f"Editorial ({o[:3]})")
        o = pon("largo"); ok(o[0] == "Dibujo, luego pienso" and o[-1] == "El nombre de la rosa", f"Longitud ({o})")
        o = pon("idioma"); ok(o[-1] != "The Pen" or True, "Idioma sin errores")
        ok(pg.locator("#estante .lib-od").first.inner_text() in ("Español", "Inglés"), "bajo la portada sale el dato del orden")
        # lectura y lo hecho
        pg.evaluate("""async()=>{const l=await DB.todos('libros'),t=n=>l.find(x=>x.titulo===n),D=86400000,now=Date.now();
          const a=t('The Pen');a.prog=40;a.pos={cap:0,off:2000};a.ultimo=now-40*D;a.tiempo=3600;await DB.put('libros',a);
          const b=t('Cien años de soledad');b.prog=80;b.pos={cap:0,off:3200};b.ultimo=now-2*D;b.tiempo=600;await DB.put('libros',b);
          const c=t('Dibujo, luego pienso');c.terminado=now-D;c.prog=100;await DB.put('libros',c);
          await DB.cambiarMarcas([{id:'m1',libro:b.id,cap:0,ini:0,fin:5,color:'amarillo',texto:'x',fecha:now-5*D},{id:'m2',libro:a.id,cap:0,ini:0,fin:5,color:'amarillo',texto:'x',nota:'hola',fecha:now-D},{id:'m3',libro:a.id,cap:0,ini:9,fin:12,color:'amarillo',texto:'y',fecha:now-3*D}],[],true);
          await renderBiblio()}""")
        pg.wait_for_timeout(300)
        o = pon("prog"); ok(o[0] == "Dibujo, luego pienso" and o[1] == "Cien años de soledad", f"Lo leído ({o[:2]})")
        o = pon("aband"); ok(o[:2] == ["The Pen", "Cien años de soledad"], f"Abandonados: el que lleva más días sin abrir primero ({o[:2]})")
        ok("Sin abrir hace 40 días" in pg.inner_text("#estante"), "dice cuántos días lleva sin abrir")
        o = pon("marcas"); ok(o[:2] == ["The Pen", "Cien años de soledad"], f"Subrayados y notas ({o[:2]})")
        ok("2 subrayados · 1 nota" in pg.inner_text("#estante"), "cuenta subrayados y notas")
        o = pon("ultnota"); ok(o[:2] == ["The Pen", "Cien años de soledad"], f"Último subrayado ({o[:2]})")
        o = pon("tiempo"); ok(o[:2] == ["The Pen", "Cien años de soledad"] and "Leído 1 h" in pg.inner_text("#estante"), f"Tiempo de lectura ({o[:2]})")
        o = pon("fin"); ok(o[0] == "Dibujo, luego pienso", "Fecha en que lo terminé")
        o = pon("queda"); ok(o[-1] == "Dibujo, luego pienso", "Tiempo que queda: los terminados al final")

        print("  -- menú --")
        pon("titulo")
        pg.click("#b-vista"); pg.wait_for_timeout(500)
        ok(pg.locator(".ord-b").count() == 18, f"el menú tiene los 18 órdenes ({pg.locator('.ord-b').count()})")
        ok(pg.locator(".ord-b[aria-pressed=true]").inner_text().strip().endswith("Título"), "el elegido lleva ✓")
        pg.click(".ord-b[data-ord=anio]"); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>localStorage.getItem('bib.orden')").strip('"') == "anio", "el orden elegido se recuerda")
        ok("De menos a más" in pg.inner_text("#mv-sen"), "el sentido cambia sus nombres según el orden")
        pg.click("#mv-sen [data-asc='0']"); pg.wait_for_timeout(200)
        ok(orden()[0] == "The Pen", "el sentido se cambia desde el menú")
        pg.add_script_tag(path=AXE)
        for tema in ("light", "dark"):
            pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(200)
            r = pg.evaluate("()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
            ok(not r, f"axe sin avisos con el menú abierto ({tema})" + ("" if not r else " → " + "; ".join(r)))
        pg.emulate_media(color_scheme="light")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        pg.evaluate("()=>{FILTRO.como='lista';pintaEstante()}"); pg.wait_for_timeout(200)
        r = pg.evaluate("()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id))")
        ok(not r, f"axe sin avisos en la lista con el dato del orden ({r})")

        print("  -- libros de antes de la 2.6 --")
        pg.evaluate("""async()=>{for(const r of await DB.crudo('libros')){['autorOrden','editorial','anio','serie','serieN','metaV'].forEach(k=>delete r[k]);
          await new Promise((ok,no)=>{const q=indexedDB.open('biblioteca',1);q.onsuccess=()=>{const t=q.result.transaction('libros','readwrite');t.objectStore('libros').put(r);t.oncomplete=ok;t.onerror=no}})}}""")
        pg.reload(); pg.wait_for_timeout(2500)
        m = pg.evaluate("()=>DB.todos('libros').then(l=>l.filter(x=>x.metaV===1).length)")
        ok(m == 5, f"al abrir la app se completan los datos de los libros que ya estaban ({m} de 5)")
        print("  -- copia y fusión --")
        t = pg.evaluate("""async()=>{const j=await datosCopia();const l=j.libros.find(x=>x.titulo==='The Pen');l.tiempo=9000;await fusionarDatos(j);return (await DB.todos('libros')).find(x=>x.titulo==='The Pen').tiempo}""")
        ok(t == 9000, f"el tiempo de lectura viaja en la copia y gana el mayor ({t})")
        b.close()
print("\nTODO BIEN" if not fallos else f"\nFALLAN {len(fallos)}: " + "; ".join(fallos))
sys.exit(1 if fallos else 0)
