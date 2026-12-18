# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 3.16: portadas en tu nube. A tiene el libro y sube una miniatura pequeña de su portada, cifrada; B, que no tiene
# el libro, la baja y la enseña sin guardar el libro. Al bajar el libro, la portada buena sale del archivo. Nada de lo del
# usuario (subrayados, notas, página) cambia.
# Uso (como tests/sincronizar/librosnube.py, con un servidor local vacío en el 8787):
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &
#   (cd servidor && npx wrangler dev --port 8787 --var PERMITIR_SUBIR:1 --persist-to /tmp/nube-316) &
#   AXE=/ruta/a/axe.min.js python3 tests/sincronizar/v316.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
NUBE = os.environ.get("NUBE", "http://127.0.0.1:8787")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
CLAVE = "clave de las portadas en la nube"
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
MARCAS = "()=>DB.todos('marcas').then(m=>JSON.stringify(m.map(x=>({id:x.id,t:x.texto,n:x.nota,c:x.color})).sort((a,b)=>a.id<b.id?-1:1)))"
def conectar(pg, primera=False):
    pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400)
    pg.evaluate("u=>{document.querySelector('#n-url').value=u}", NUBE)
    pg.fill("#n-clave", CLAVE); pg.click("[data-x=n-conectar]"); pg.wait_for_timeout(900)
    if primera: pg.click("[data-x=n-nueva]")
    pg.wait_for_function("()=>!NUBE.corre&&nubeConectada()", timeout=30000); pg.wait_for_timeout(300)
    pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch()
    A = b.new_context(bypass_csp=True, viewport={"width": 1280, "height": 900}).new_page()
    B = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    for pg, n in ((A, "A"), (B, "B")):
        pg.on("pageerror", lambda e, n=n: ok(False, f"error de página en {n}: {e}"))
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate("()=>store.set('bib.inst-oculto',1)")

    print("  -- A: el libro con su portada; sube una miniatura pequeña, cifrada --")
    A.set_input_files("#f-libro", EPUB); A.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); A.wait_for_timeout(500)
    lib = A.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
    ok(A.evaluate("id=>PORT.listo().then(()=>PORT.mapa.has(id))", lib), "A tiene la portada del libro")
    A.evaluate("async id=>{await DB.cambiarMarcas([{id:'M1',libro:id,cap:1,ini:5,fin:20,texto:'algo',color:'amarillo',nota:'una nota',fecha:1,incluir:true}],[]);const m=await DB.get('libros',id);m.pos={cap:2,off:10};await DB.put('libros',m)}", lib)
    marcas0 = A.evaluate(MARCAS)
    conectar(A, primera=True)
    A.wait_for_function("id=>typeof lpLista==='function'&&lpLista()[id]&&lpLista()[id].ll===LN.fp", arg=lib, timeout=40000)
    ok(True, "tras sincronizar, A sube sola la portada a tu nube")
    srv = A.evaluate("async id=>{const r=await nubePide('/portadas/lote?ids='+id);const u=new Uint8Array(await r.arrayBuffer());const lc=new DataView(u.buffer).getUint32(0);const c=JSON.parse(new TextDecoder().decode(u.subarray(4,4+lc)));const d=u.subarray(4+lc);return {n:c[0].n,jpg:d[0]===0xFF&&d[1]===0xD8,jpg12:d[12]===0xFF&&d[13]===0xD8,png:d[13]===0x50}}", lib)
    ok(srv["n"] < 20000, f"ocupa poco en tu servidor ({srv['n']} bytes)")
    ok(not srv["jpg"] and not srv["jpg12"] and not srv["png"], "y está cifrada: no se reconoce la imagen")
    ok(A.evaluate("()=>lpSubir()") == 0, "no se vuelve a subir si ya está")

    print("  -- B: sin el libro, ve su portada --")
    conectar(B)
    B.wait_for_function("id=>DB.crudo1(id).then(m=>m&&m.sinArchivo)", arg=lib, timeout=30000)
    B.wait_for_function("id=>PORT.mapa.has(id)", arg=lib, timeout=40000)
    ok(True, "B baja la portada del libro que no tiene")
    ok(B.evaluate("id=>DB.get('archivos',id).then(x=>!x)", lib), "pero no el libro")
    tam_b = B.evaluate("id=>PORT.mapa.get(id).size", lib)
    ok(tam_b < 20000, f"la miniatura guardada en B es pequeña ({tam_b} bytes)")
    dims = B.evaluate("id=>createImageBitmap(PORT.mapa.get(id)).then(i=>[i.width,i.height])", lib)
    ok(dims[0] <= 200 and dims[1] <= 300 and dims[0] > 50, f"como mucho 200 × 300 ({dims[0]} × {dims[1]})")
    B.evaluate("()=>{cerrarHoja(true);location.hash=''}"); B.wait_for_timeout(500); B.evaluate("()=>renderBiblio()"); B.wait_for_timeout(800)
    sel = f".lib-p[data-abrir='{lib}']"
    ok(B.evaluate(f"()=>{{const i=document.querySelector(\"{sel} img\");return !!(i&&i.src&&i.complete&&i.naturalWidth>0)}}"), "en la biblioteca sale la portada de verdad, no la de título y autor")
    ok(not B.evaluate(f"()=>!!document.querySelector(\"{sel} .falsa\")"), "sin la portada falsa")
    ok(B.evaluate(MARCAS) == marcas0, "los subrayados y notas, iguales")
    ok(B.evaluate("()=>lpSubir()") == 0, "B no sube nada: no tiene el libro")

    print("  -- B baja el libro: la portada buena sale del archivo --")
    B.evaluate("id=>lnTrae(id)", lib); B.wait_for_timeout(800)
    ok(B.evaluate("id=>DB.get('archivos',id).then(x=>!!x)", lib), "el libro ya está en B")
    tam_b2 = B.evaluate("id=>PORT.mapa.get(id).size", lib)
    dims2 = B.evaluate("id=>createImageBitmap(PORT.mapa.get(id)).then(i=>[i.width,i.height])", lib)
    ok(dims2[0] > 200, f"y su portada es la del archivo, más grande ({dims2[0]} × {dims2[1]}, {tam_b2} bytes)")
    ok(B.evaluate(MARCAS) == marcas0, "los subrayados y notas no cambian")
    ok(B.evaluate("id=>DB.get('libros',id).then(m=>m.pos.cap===2)", lib), "ni la página")

    print("  -- portada elegida a mano y libros quitados --")
    A.evaluate("async id=>{const m=await DB.get('libros',id);m.ed={t:Date.now(),f:{},o:{},p:'data:image/jpeg;base64,/9j/'};await DB.put('libros',m)}", lib)
    A.evaluate("id=>nubePide('/portadas/'+id,{metodo:'DELETE'})", lib); A.evaluate("()=>lpRefresca()")
    ok(A.evaluate("()=>lpSubir()") == 0, "una portada elegida a mano no se sube (ya viaja con la sincronización)")
    A.evaluate("async id=>{const m=await DB.get('libros',id);delete m.ed;await DB.put('libros',m)}", lib)
    A.evaluate("()=>lpSubir()")
    ok(A.evaluate("id=>!!lpLista()[id]", lib), "sin ella, se vuelve a subir la del libro")
    A.evaluate("id=>DB.get('libros',id).then(m=>quitarLibroYa(m,false))", lib)
    A.evaluate("()=>{LN.listaT=0}"); A.evaluate("()=>lnRefresca()"); A.evaluate("()=>lnLimpiaQuitados()")
    ok(A.evaluate("id=>!!lpLista()[id]", lib), "recién quitado, su portada sigue en tu nube (30 días)")
    A.evaluate("id=>{const f=store.get('bib.fuera',{});f[id]=Date.now()-31*864e5;store.set('bib.fuera',f)}", lib)
    A.evaluate("()=>lnLimpiaQuitados()")
    ok(A.evaluate("id=>!lpLista()[id]", lib), "pasados 30 días se borra también la portada")
    ok(A.evaluate("()=>nubePide('/portadas').then(r=>r.json()).then(j=>j.portadas.length)") == 0, "y el servidor ya no la tiene")
    b.close()

print(("FALLAN %d" % len(fallos)) if fallos else "TODO BIEN")
sys.exit(1 if fallos else 0)
