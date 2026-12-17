# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.28: notas del libro y valoración (hoja, guardado, copia y fusión, resumen, orden), ficha de cierre
# al terminar un libro y copiar cita con referencia (corta, completa, solo el texto; ajuste que viaja en la copia).
#   AXE=/ruta/a/axe.min.js python3 tests/biblioteca/v228.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(', ')))"
with sync_playwright() as p:
    b = p.chromium.launch()
    for tema in ("claro", "oscuro"):
        print("  --", tema, "en iPhone --")
        pg = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}).new_page()
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate("t=>{store.set('bib.inst-oculto',1);PREF.tema=t;aplicaTema()}", tema)
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(600)
        ok(pg.evaluate("()=>VERSION") >= "2.28", "versión 2.28 o posterior")
        ID = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
        # --- hoja del libro → notas del libro
        pg.evaluate("id=>opcionesLibro(id)", ID); pg.wait_for_timeout(400)
        ok(pg.locator("#sheet [data-x=cua]").count() == 1, "la hoja del libro tiene «Notas del libro y valoración»")
        pg.click("#sheet [data-x=cua]"); pg.wait_for_timeout(400)
        ok(pg.locator("#sheet [data-cv]").count() == 5 and pg.locator("#sheet #cua-n").count() == 1 and pg.locator("#sheet #cua-idea").count() == 1, "la hoja tiene cinco estrellas, idea general y notas")
        ok(pg.locator("#sheet #cua-fin").count() == 0, "sin terminar no pide la fecha de fin")
        chicos = pg.evaluate("()=>[...document.querySelectorAll('#sheet [data-cv], #sheet [data-cx]')].filter(e=>e.getBoundingClientRect().height<44).length")
        ok(chicos == 0, f"botones de 44 px o más ({chicos} pequeños)")
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE); v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Notas del libro {v}")
        pg.click("#sheet [data-cv='4']"); pg.fill("#sheet #cua-n", "Para releer en verano.\nSe lo recomendaría a Ana."); pg.fill("#sheet #cua-idea", "La idea del libro."); pg.wait_for_timeout(900)
        m = pg.evaluate("id=>DB.get('libros',id)", ID)
        ok(m.get("cua", {}).get("v") == 4 and "releer" in m["cua"]["n"] and m["cua"]["t"] > 0, "valoración y notas guardadas en la ficha")
        ok(m["resumen"]["intro"] == "La idea del libro." and m["resumen"].get("mod", 0) > 0, "la idea general es la introducción del resumen")
        ok(pg.evaluate("()=>[...document.querySelectorAll('#sheet [data-cv]')].map(b=>b.querySelector('.cua-e').textContent).join('')") == "★★★★☆" and pg.get_attribute("#sheet [data-cv='4']", "aria-checked") == "true", "las estrellas se ven rellenas hasta la elegida (forma, no solo color)")
        pg.click("#sheet [data-cv='4']"); pg.wait_for_timeout(300)
        ok(pg.evaluate("id=>DB.get('libros',id).then(m=>m.cua.v)", ID) == 0, "tocar la misma estrella quita la valoración")
        pg.click("#sheet [data-cv='5']"); pg.wait_for_timeout(300)
        pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(300)
        # --- copia y fusión
        j = pg.evaluate("()=>datosCopia()")
        ok(j["libros"][0]["cua"]["v"] == 5 and j.get("cita", "x") is None, "la copia lleva las notas del libro")
        r = pg.evaluate("""async id=>{const j=await datosCopia();
            j.libros[0].cua={t:j.libros[0].cua.t-1000,v:1,n:'vieja'};await fusionarDatos(j);const a=(await DB.get('libros',id)).cua;
            j.libros[0].cua={t:Date.now()+5000,v:2,n:'nueva'.repeat(9000),x:'sobra'};j.cita={f:'completa',t:Date.now()+5000};await fusionarDatos(j);const c=(await DB.get('libros',id)).cua;
            return [a.v,a.n.slice(0,5),c.v,c.n.length,'x' in c,citaForma()]}""", ID)
        ok(r[0] == 5 and r[1] == "Para ", "una ficha más vieja no pisa la de aquí")
        ok(r[2] == 2 and r[3] == 20000 and r[4] is False, "una más nueva sí, acotada y sin campos de más")
        ok(r[5] == "completa", "la forma de citar llega con la copia (gana la más reciente)")
        f = pg.evaluate("id=>DB.get('libros',id).then(m=>fichaDe(m).cua.v)", ID)
        ok(f == 2, "la ficha de un libro sin archivo conserva las notas")
        pg.evaluate("id=>DB.get('libros',id).then(m=>{m.cua={t:Date.now()+9000,v:4,n:'Para releer.'};return DB.put('libros',m)})", ID)
        # --- citas
        c = pg.evaluate("""()=>{const m={texto:'Hola mundo',nota:' ojo '},meta={titulo:'El libro',autor:'Ana Pérez Gil',autorOrden:'Pérez Gil, Ana',editorial:'Alba',anio:1999};
            return [citaTexto(m,meta,7,'Capítulo 2','corta'),citaTexto(m,meta,7,'Capítulo 2','completa'),citaTexto(m,meta,7,'Capítulo 2','texto'),citaTexto(m,{titulo:'Solo'},3,'','completa')]}""")
        ok(c[0] == "«Hola mundo»\n— El libro, Ana Pérez Gil, pág. 7 (Capítulo 2)\nNota: ojo", f"cita corta, como hasta ahora ({c[0]!r})")
        ok(c[1] == "«Hola mundo»\n— Pérez Gil, Ana: El libro. Alba, 1999. Capítulo 2, pág. 7.\nNota: ojo", f"cita completa ({c[1]!r})")
        ok(c[2] == "Hola mundo", "solo el texto")
        ok(c[3] == "«Hola mundo»\n— Solo. pág. 3.\nNota: ojo", f"completa sin autor ni editorial ({c[3]!r})")
        pg.evaluate("()=>store.set('bib.cita',null)")
        pg.click("#b-ajustes"); pg.wait_for_timeout(300)
        d = pg.locator("#sheet details.aj-d", has=pg.locator("[data-citaf]"))
        ok(d.count() == 1 and d.locator(".aj-e").inner_text() == "Referencia corta", "Ajustes › «Al copiar una cita», con su estado")
        d.locator("summary").click(); pg.wait_for_timeout(200)
        pg.click("#sheet [data-citaf=completa]"); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>citaForma()") == "completa" and "Apellido, Nombre: Título del libro. Editorial, 2020." in pg.inner_text("#cita-ej") and d.locator(".aj-e").inner_text() == "Referencia completa", "elegir «Referencia completa» cambia el ejemplo y el estado")
        if os.path.exists(AXE):
            v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Ajustes con la cita abierta {v}")
        pg.evaluate("()=>{cerrarHoja(true);store.set('bib.cita',null)}")
        # --- terminar el libro → ficha de cierre
        pg.evaluate("id=>opcionesLibro(id)", ID); pg.wait_for_timeout(300)
        ok("★★★★☆" in pg.inner_text("#sheet [data-x=cua]"), "la hoja del libro enseña la valoración")
        pg.click("#sheet [data-x=terminado]"); pg.wait_for_timeout(500)
        ok(pg.locator("#toast .toast-act").inner_text() == "Ficha de cierre", "al marcarlo como terminado, el aviso ofrece la ficha de cierre")
        pg.click("#toast .toast-act"); pg.wait_for_timeout(400)
        ok(pg.inner_text("#sh-t") == "Ficha de cierre" and pg.locator("#sheet #cua-fin").count() == 1, "la ficha de cierre pide también la fecha de fin")
        pg.fill("#sheet #cua-fin", "2026-01-15"); pg.dispatch_event("#sheet #cua-fin", "change"); pg.wait_for_timeout(400)
        m = pg.evaluate("id=>DB.get('libros',id)", ID)
        ok(pg.evaluate("t=>{const d=new Date(t);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}", m["terminado"]) == "2026-1-15" and m["estT"] > m["terminado"], "se puede cambiar la fecha en que se terminó")
        if os.path.exists(AXE):
            v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en la ficha de cierre {v}")
        pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(200)
        # --- orden por valoración
        pg.evaluate("()=>menuVista()"); pg.wait_for_timeout(300)
        ok("Tu valoración" in pg.inner_text("#sheet"), "«Ordenar y ver» tiene «Tu valoración»")
        pg.evaluate("()=>cerrarHoja(true)")
        # --- resumen: la ficha sale en todos los formatos
        pg.evaluate("""async id=>{const m=await DB.get('libros',id);await DB.cambiarMarcas([{id:'t228',libro:id,cap:0,ini:0,fin:2,color:'amarillo',texto:'Texto de prueba',nota:'',fecha:Date.now(),mod:Date.now()}],[]);location.hash='#resumen/'+id}""", ID)
        pg.wait_for_selector("#resumen #o-ficha", timeout=8000); pg.wait_for_timeout(300)
        ok(pg.is_checked("#o-ficha") and pg.locator("#resumen [data-r=cua]").count() == 1, "el resumen tiene la casilla y el botón de las notas del libro")
        t = pg.evaluate("()=>{const M=modeloR(false);return [RESUMEN.aMd(M),RESUMEN.aTexto(M),RESUMEN.aHtml(M)]}")
        ok("**Valoración:** ★★★★☆ (4 de 5)" in t[0] and "**Terminado el** 15 de enero de 2026" in t[0] and "## Notas del libro" in t[0] and "Para releer." in t[0], "Markdown con valoración, fecha y notas del libro")
        ok("Valoración: ★★★★☆ (4 de 5)" in t[1] and "NOTAS DEL LIBRO" in t[1], "texto con la ficha")
        ok('class="rd-fi"' in t[2] and "Notas del libro</h2>" in t[2], "vista previa con la ficha")
        n = pg.evaluate("()=>RESUMEN.aDocx(modeloR(false)).then(b=>b.arrayBuffer()).then(a=>JSZip.loadAsync(a)).then(z=>z.file('word/document.xml').async('string')).then(x=>[x.includes('Valoración: '),x.includes('Notas del libro'),x.includes('Para releer.')])")
        ok(all(n), "Word con la ficha")
        pg.click("#resumen [data-r=cua]"); pg.wait_for_timeout(400)
        pg.fill("#sheet #cua-idea", "Idea cambiada desde el resumen."); pg.wait_for_timeout(700)
        pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(1000)
        ok(pg.input_value("#o-intro") == "Idea cambiada desde el resumen.", "lo escrito en la ficha se ve en el resumen al cerrar")
        pg.fill("#o-intro", "Y cambiada otra vez."); pg.wait_for_timeout(800)
        m = pg.evaluate("id=>DB.get('libros',id)", ID)
        ok(m["resumen"]["intro"] == "Y cambiada otra vez." and m["cua"]["v"] == 4, "y el resumen no pisa las notas del libro")
        pg.uncheck("#o-ficha"); pg.wait_for_timeout(200)
        ok("Valoración" not in pg.evaluate("()=>RESUMEN.aMd(modeloR(false))"), "sin la casilla, la ficha no sale en el resumen")
        if os.path.exists(AXE):
            v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en el resumen {v}")
        # --- lector: Copiar cita y Notas del libro desde el panel; el libro abierto no pisa la ficha
        pg.evaluate("id=>{location.hash='#leer/'+id}", ID); pg.wait_for_function("()=>typeof L!=='undefined'&&L&&lector&&lector.tok", timeout=15000); pg.wait_for_timeout(800)
        cd = pg.evaluate("()=>{const m=todasMarcas()[0];return m?citaDe(m):''}")
        ok(cd.startswith("«Texto de prueba»\n— ") and "pág." in cd, f"en el lector la cita lleva su referencia ({cd!r})")
        pg.evaluate("()=>abrirCuaderno(L.id)"); pg.wait_for_timeout(400)
        pg.fill("#sheet #cua-n", "Escrito con el libro abierto."); pg.wait_for_timeout(700)
        pg.evaluate("()=>{cerrarHoja(true);guardarPos(true)}"); pg.wait_for_timeout(500)
        m = pg.evaluate("id=>DB.get('libros',id)", ID)
        ok(m["cua"]["n"] == "Escrito con el libro abierto." and pg.evaluate("()=>L.cua.n") == m["cua"]["n"], "el lector, al guardar la página, no pisa las notas del libro")
        pg.context.close()
    b.close()
print("FALLOS: " + str(len(fallos)) if fallos else "Todo bien")
sys.exit(1 if fallos else 0)
