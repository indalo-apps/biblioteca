# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.34: importar de Libros de Apple. Con el EPUB de prueba y un «libros-de-apple.json» hecho aquí:
# CFI exactos (rango dentro de un texto, entre varios nodos, dentro de <section>, con el capítulo por su id), búsqueda por
# texto si el CFI no cuadra, lo que no aparece va a las notas del libro, colores, fecha de adición, colección del año,
# terminado, marcadores, página, libro que no parece el mismo, dudosos y sin archivo, volver a importar sin duplicar,
# borrados que no vuelven, la sincronización espera, y la pantalla (axe en claro y oscuro).
#   AXE=/ruta/a/axe.min.js python3 tests/biblioteca/v234.py
import os, sys, json, re, zipfile, html, tempfile
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = "tests/datos/prueba.epub"
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(', ')))"

z = zipfile.ZipFile(EPUB)
def parrafos(cap):
    t = z.read("OEBPS/" + cap).decode("utf8")
    return [html.unescape(re.sub("<[^>]+>", "", p)) for p in re.findall(r"<p>(.*?)</p>", t, re.S)]
c2 = parrafos("cap2.xhtml"); c3 = parrafos("cap3.xhtml")
P2 = c2[0]; P3 = c3[1]
S = lambda cfi, texto, color, f, u: {"cfi": cfi, "texto": texto, "color": color, "creado": f, "mod": f, "uuid": u}
subs = [
    S("epubcfi(/6/4[c1]!/4/2/1,:0,:9)", "Capítulo", "amarillo", "2021-03-05T10:00:00Z", "U-A"),           # rango en un texto
    S("epubcfi(/6/4[c1]!/4/14,/2/1:0,/3:10)", "Una nota al margen", "verde", "2021-03-06T10:00:00Z", "U-B"),  # entre nodos
    S("epubcfi(/6/6[c2]!/4/6/1,:4,:60)", P2[4:60], "azul", "2021-03-07T10:00:00Z", "U-C"),
    S("epubcfi(/6/8[c3]!/4/2/30/1,:0,:40)", P3[10:70], "morado", "2021-03-08T10:00:00Z", "U-D"),           # CFI que no cuadra
    S("epubcfi(/6/40[c2]!/4/6/1,:0,:30)", P2[0:30], "linea", "2021-03-09T10:00:00Z", "U-E"),               # índice mal, id bien
    S("epubcfi(/6/8[c3]!/4/2/2/1,:0,:9)", "Capítulo", "azul", "2021-03-10T10:00:00Z", "U-F"),              # dentro de <section>
    S("epubcfi(/6/8[c3]!/4/2/6/1,:0,:30)", "Este texto no está en ningún sitio del libro de prueba", "amarillo", "2021-03-11T10:00:00Z", "U-G"),
]
libro = {"idApple": "AP1", "titulo": "El método de ver", "autor": "Ana Prueba", "archivoBiblioteca": "Libros/- de Apple Books -/prueba.epub", "emparejado": "empaquetado",
         "anadido": "2021-03-05T10:00:00Z", "ultimaVez": "2022-01-02T10:00:00Z", "terminado": True, "terminadoEl": "2021-04-01T10:00:00Z", "progreso": .5,
         "coleccionAnio": "Leídos en 2021", "colecciones": ["Thinking", "— READING —", "Ciencias/Física"], "paraLeer": True, "posicion": "epubcfi(/6/8[c3]!/4/2/4/1:0)", "marcadores": [{"cfi": "epubcfi(/6/6[c2]!/4/6/1:0)", "creado": "2021-03-07T11:00:00Z"}], "subrayados": subs}
otro = {"idApple": "AP2", "titulo": "Otro libro", "autor": "X", "archivoBiblioteca": "prueba.epub", "emparejado": "nombre", "anadido": "2020-01-01T00:00:00Z",
        "subrayados": [S("epubcfi(/6/4[c1]!/4/4/1,:0,:20)", "Frase inventada número %d que no sale en el libro" % i, "amarillo", "2020-01-01T00:00:00Z", "O-%d" % i) for i in range(6)]}
dudoso = {"idApple": "AP3", "titulo": "Dudoso", "archivoBiblioteca": "prueba.epub", "emparejado": "dudoso", "subrayados": [S("x", "y", "amarillo", "", "D-1")]}
falta = {"idApple": "AP4", "titulo": "Sin archivo aquí", "archivoBiblioteca": "Libros/no-existe.epub", "emparejado": "nombre", "subrayados": [S("x", "algo de texto", "amarillo", "", "F-1")]}
J = {"formato": "libros-de-apple-1", "creado": "2026-12-13T10:00:00Z", "libros": [libro, otro, dudoso, falta]}
tmp = tempfile.mkdtemp(); JP = os.path.join(tmp, "libros-de-apple.json"); json.dump(J, open(JP, "w"), ensure_ascii=False)

with sync_playwright() as p:
    b = p.chromium.launch()
    for tema in ("claro", "oscuro"):
        print("  --", tema, "--")
        pg = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}).new_page()
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate("t=>{store.set('bib.inst-oculto',1);PREF.tema=t;aplicaTema()}", tema)
        ok(pg.evaluate("()=>VERSION") >= "2.34", "versión 2.34 o posterior")
        if tema == "claro":
            # --- piezas sueltas: CFI
            r = pg.evaluate("""()=>{const a=appleCfi('epubcfi(/6/16[id62]!/4[cap]/2/170/1,:590,:898)'),b=appleCfi('epubcfi(/6/4[c1]!/4/14,/2/1:0,/3:10)'),c=appleCfi('epubcfi(/6/8!/4/2/4/1:7)');
              return [a.spine.n,a.spine.id,a.ini.pasos.map(x=>x.n).join('/'),a.ini.off,a.fin.off,b.ini.pasos.map(x=>x.n).join('/'),b.fin.pasos.map(x=>x.n).join('/'),b.fin.off,c.spine.id,c.ini.off,c.fin]}""")
            ok(r[:5] == [16, "id62", "4/2/170/1", 590, 898], f"lee un CFI de rango ({r[:5]})")
            ok(r[5:8] == ["4/14/2/1", "4/14/3", 10], f"rango con caminos distintos al principio y al final ({r[5:8]})")
            ok(r[8:] == ["", 7, None], "CFI de un punto, sin id del capítulo")
            ok(pg.evaluate("()=>appleN(' «Hola»   mun­do ')") == '"hola" mundo', "compara sin espacios repetidos, guiones blandos ni comillas distintas")
            # 2.34: Libros pone un salto de línea donde el libro tiene <br> (en el texto limpio no hay nada)
            r = pg.evaluate("""()=>{const c={texto:'Todo lo que escuchamos es una opinión,no un hecho. Fin.'};const q='lo que escuchamos es una opinión,\\nno un hecho';
              const h=appleBusca(c,q,null);return [appleCoincide(c,5,50,q),h&&c.texto.slice(h.ini,h.fin)]}""")
            ok(r == [True, "lo que escuchamos es una opinión,no un hecho"], f"saltos de línea de <br>: coincide y se encuentra ({r})")
        # --- la pantalla
        pg.evaluate("()=>abrirAjustes()"); pg.wait_for_timeout(300)
        ok(pg.locator("#sheet [data-x=apple]").count() == 1, "Ajustes tiene «Importar de Libros de Apple…»")
        pg.evaluate("()=>document.querySelectorAll('#sheet details').forEach(d=>d.open=true)")
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE); v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Ajustes {v}")
        pg.click("#sheet [data-x=apple]"); pg.wait_for_timeout(300)
        pg.set_input_files("#ap-json", JP); pg.wait_for_timeout(400)
        t = pg.inner_text("#ap-2")
        ok("4 libros" in t.replace("\n", " ") and "importar 3" in t and "1 con dudas" in t, f"cuenta lo que hay en el archivo ({t[:140]!r})")
        chicos = pg.evaluate("()=>[...document.querySelectorAll('#sheet .btn')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).length")
        ok(chicos == 0, f"botones de 44 px o más ({chicos} pequeños)")
        if os.path.exists(AXE):
            v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en la hoja de importar {v}")
        pg.evaluate("()=>{window._nube=0;window.nubeCambio=()=>{window._nube++}}")
        pg.set_input_files("#ap-fs", EPUB)
        pg.wait_for_function("()=>/Importación terminada/.test(document.querySelector('#sheet')?.textContent||'')", timeout=60000)
        t = pg.inner_text("#sheet")
        ok("1 libro importado" in t and "6 subrayados colocados" in t, f"informe: 1 libro y 6 subrayados ({t[:300]!r})")
        ok("1 no se han encontrado" in t, "informe: 1 sin encontrar, a las notas del libro")
        ok(re.search(r"Libros cuyo archivo no he encontrado\s*\(1\)", t) and "(no se han añadido) (1)" in t, "informe: un libro sin archivo y uno que no parece el mismo")
        ok(pg.evaluate("()=>window._nube") == 1 and pg.evaluate("()=>APIMP.ocupado") is False, f"la sincronización espera a que acabe ({pg.evaluate('()=>window._nube')} aviso al final)")
        if os.path.exists(AXE):
            pg.evaluate("()=>document.querySelectorAll('#sheet details').forEach(d=>d.open=true)")
            v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en el informe {v}")
        ID = pg.evaluate("()=>DB.todos('libros').then(l=>l.length===1?l[0].id:null)")
        ok(ID is not None, "solo se ha añadido el libro bueno (ni el «otro» ni el dudoso)")
        ms = pg.evaluate("id=>DB.marcasDe(id).then(l=>l.map(m=>({id:m.id,cap:m.cap,ini:m.ini,fin:m.fin,texto:m.texto,color:m.color,fecha:m.fecha})))", ID)
        por = {m["id"]: m for m in ms}
        ok(len(ms) == 6, f"6 subrayados guardados ({len(ms)})")
        A, B, C, D, E, F = (por.get("ap-U-" + k, {}) for k in "ABCDEF")
        ok(A.get("cap") == 1 and A.get("texto") == "Capítulo" and A.get("ini") == 0 and A.get("color") == "amarillo", f"rango en un texto, sin el espacio final ({A})")
        ok(B.get("cap") == 1 and B.get("texto") == "Una nota al margen" and B.get("color") == "verde", f"rango entre dos nodos ({B.get('texto')!r})")
        ok(C.get("cap") == 2 and C.get("texto") == P2[4:60].strip() and C.get("color") == "azul", f"párrafo del capítulo 2 ({C.get('texto')!r})")
        ok(D.get("cap") == 3 and D.get("texto") == P3[10:70].strip() and D.get("color") == "rosa", "CFI que no cuadra: encontrado por su texto, y el morado como rosa")
        ok(E.get("cap") == 2 and E.get("ini") == C.get("ini") - 4 and E.get("color") == "linea", "capítulo por su id aunque el número no cuadre; subrayado en línea")
        ok(F.get("cap") == 3 and F.get("texto") == "Capítulo", "dentro de <section>, el «Capítulo» del capítulo 3")
        ok(A.get("fecha") == 1614938400000, "cada subrayado con su fecha de Libros")
        # los textos guardados son los del lector
        bien = pg.evaluate("""async id=>{const m=await DB.get('libros',id),buf=await (await DB.get('archivos',id)).arrayBuffer(),l=await EPUB.abrir(buf),ms=await DB.marcasDe(id);let n=0;
            for(const x of ms){const {raiz}=await EPUB.capitulo(l,x.cap,false);if(EPUB.textoNodos(raiz).texto().slice(x.ini,x.fin)===x.texto)n++}return n}""", ID)
        ok(bien == 6, f"cada subrayado coincide con el texto del capítulo en el lector ({bien} de 6)")
        m = pg.evaluate("id=>DB.get('libros',id).then(m=>({anadido:m.anadido,ultimo:m.ultimo,terminado:m.terminado,col:m.colecciones,mk:m.marcadores,pos:m.pos,prog:m.prog,n:(m.cua||{}).n||'',apple:m.apple}))", ID)
        ok(m["anadido"] == 1614938400000, "fecha de adición: la del primer subrayado")
        ok(m["ultimo"] == 1641117600000 and m["terminado"] == 1617271200000, "última vez abierto y terminado, con la fecha de Libros")
        ok("Leídos en 2021" in m["col"] and "Leídos en 2021" in pg.evaluate("()=>store.get('bib.colecciones',[])"), "en la colección «Leídos en 2021»")
        cs = pg.evaluate("()=>store.get('bib.colecciones',[])")
        ok(all(x in m["col"] and x in cs for x in ["Thinking", "— READING —", "Ciencias Física"]), f"en sus colecciones de Libros, con el mismo nombre ({m['col']})")
        ok(pg.evaluate("id=>DB.get('libros',id).then(m=>!!m.paraLeer)", ID) is False, "terminado: no se marca «Para leer» aunque lo estuviera en Libros")
        ok(len(m["mk"]) == 1 and m["mk"][0]["cap"] == 2 and m["mk"][0]["off"] == C["ini"] - 4, f"el marcador, en su sitio ({m['mk']})")
        ok(m["pos"]["cap"] == 3 and m["prog"] > 0, f"la página por la que ibas ({m['pos']}, {m['prog']} %)")
        ok("no he encontrado" in m["n"] and "«Este texto no está en ningún sitio del libro de prueba»" in m["n"], "lo que no aparece, en las notas del libro")
        ok(m["apple"]["id"] == "AP1", "la ficha apunta de qué libro de Libros viene")
        if tema == "claro":
            # --- volver a importar: no duplica; un subrayado borrado no vuelve; la nota no se repite
            pg.evaluate("()=>DB.cambiarMarcas([],['ap-U-B'])")
            jj = json.dumps(J, ensure_ascii=False)
            r = pg.evaluate("""async ([id,j])=>{const J=JSON.parse(j),f=new File([await (await fetch('tests/datos/prueba.epub')).arrayBuffer()],'prueba.epub');
                const r1=await appleImportar(J,appleFuenteArchivos([f]),null,false);
                const r2=await appleImportar(J,appleFuenteArchivos([f]),null,true);
                const ms=await DB.marcasDe(id),m=await DB.get('libros',id);
                return [r1.total,r2.libros,r2.nuevos,r2.yaEstaban,ms.length,ms.some(x=>x.id==='ap-U-B'),(m.cua.n.match(/ningún sitio/g)||[]).length,m.marcadores.length,(await DB.todos('libros')).length]}""", [ID, jj])
            ok(r[0] == 2, f"sin «repasar», solo se vuelven a probar los que no entraron ({r[0]})")
            ok(r[1] == 1 and r[2] == 0 and r[3] == 5, f"repasando: no se duplica nada ({r[2]} nuevos, {r[3]} ya estaban)")
            ok(r[4] == 5 and not r[5], "el subrayado borrado después de importar no vuelve")
            ok(r[6] == 1 and r[7] == 1 and r[8] == 1, "ni la nota, ni el marcador, ni el libro se repiten")
            # --- un libro que ya estaba en Biblioteca, con su fecha y su página
            r = pg.evaluate("""async ([id,j])=>{const m=await DB.get('libros',id);m.anadido=1500000000000;m.pos={cap:1,off:3};m.prog=7;await DB.put('libros',m);
                const J=JSON.parse(j),b=J.libros[0];b.subrayados=b.subrayados.map(s=>({...s,uuid:s.uuid+'-2'}));
                const f=new File([await (await fetch('tests/datos/prueba.epub')).arrayBuffer()],'prueba.epub');
                await appleImportar(J,appleFuenteArchivos([f]),null,true);const n=await DB.get('libros',id);return [n.anadido,n.pos.cap,n.prog]}""", [ID, jj])
            ok(r == [1500000000000, 1, 7], f"en un libro que ya tenías no se cambia una fecha de adición anterior ni la página ({r})")
            # --- desde una carpeta elegida (por la ruta, aunque haya otro archivo con el mismo nombre)
            r = pg.evaluate("""async ()=>{const buf=await (await fetch('tests/datos/prueba.epub')).arrayBuffer();
                const a=new File([buf],'prueba.epub'),b=new File([new Uint8Array(3)],'prueba.epub');
                Object.defineProperty(a,'webkitRelativePath',{value:'Biblioteca/Libros/- de Apple Books -/prueba.epub'});Object.defineProperty(b,'webkitRelativePath',{value:'Biblioteca/Otra/prueba.epub'});
                const f=appleFuenteArchivos([b,a]);const x=await f({archivoBiblioteca:'Libros/- de Apple Books -/prueba.epub'}),y=await f({archivoBiblioteca:'Libros/Nada/prueba.epub'}),z=await f({archivoBiblioteca:'Libros/no.epub'});
                return [x.size===buf.byteLength,!!y,z]}""")
            ok(r == [True, True, None], "con una carpeta elegida, se busca por la ruta y, si no, por el nombre")
        pg.close()
    b.close()
print("FALLOS:", len(fallos)) if fallos else print("TODO BIEN")
sys.exit(1 if fallos else 0)
