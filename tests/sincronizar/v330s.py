# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.30 con servidor local (wrangler, puerto 8787). El servidor empieza con un estado de antes de la 2.24, como el de verdad:
# con uno recién creado la app sube siempre y no se ve si un cambio se queda sin subir.
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/"); SRV = "http://127.0.0.1:8787"; EP = "tests/datos/prueba.epub"; CLAVE = "gato negro sobre libros"; fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m, flush=True)
    if not c: fallos.append(m)
def nuevo(b):
    pg = b.new_context(bypass_csp=True, service_workers="block", viewport={"width": 393, "height": 852}, locale="es-ES").new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.visto-ayuda',1)}"); return pg
CON = "async([u,c,p])=>{NUBE.conf={url:u,token:await nubeTokenDe(c),v:0,lc:1,tk:2,tkT:Date.now()};nubeGuarda();await nubePide('/info',{cabeceras:p?{'X-Nueva':'1'}:{}});if(p){const r=await nubePide('/estado?v=0',{metodo:'PUT',cuerpo:await nubeComprime(JSON.stringify(await datosCopia()))});if(!r.ok)throw new Error('estado '+r.status)}await nubeSincronizar(true)}"
S = "async()=>{while(NUBE.corre)await NUBE.corre;await nubeSincronizar(true);await sleep(150)}"
M = "i=>DB.get('marcas',i).then(m=>m?[m.nota,m.color]:null)"
LIMPIO = "()=>!NUBE.sucio&&!store.get('bib.nube-sucio',0)"
with sync_playwright() as p:
    b = p.chromium.launch(); A = nuevo(b); A.set_input_files("#f-libro", EP); A.wait_for_function("()=>LIBROS.length>0", timeout=20000); i = A.evaluate("LIBROS[0].id")
    A.evaluate("async l=>{await DB.cambiarMarcas([1,2,3].map(k=>({id:'m'+k,libro:l,cap:1,ini:k*60,fin:k*60+40,texto:'Subrayado '+k,color:'amarillo',nota:'',fecha:1e12,incluir:true})),[])}", i)
    A.evaluate(CON, [SRV, CLAVE, True]); B = nuevo(b); B.evaluate(CON, [SRV, CLAVE, False]); B.evaluate(S); A.evaluate(S); B.evaluate(S)
    ok(A.evaluate("()=>NUBE.conf.v") > 0 and B.evaluate("()=>LIBROS.length") == 1, "el servidor ya estaba usado y el libro llega")
    # 5 · mientras se fusiona
    B.evaluate("async()=>DB.cambiarMarcas([{...(await DB.get('marcas','m2')),nota:'de B'}],[])"); B.evaluate(S); ok(A.evaluate(LIMPIO), "5 · A no tiene nada pendiente")
    A.evaluate("async()=>{const f=fusionarDatos;fusionarDatos=async j=>{const r=await f(j);window.__pend=NUBE.sucio;return r};await nubeSincronizar();fusionarDatos=f}"); ok(A.evaluate(M, "m2") == ["de B", "amarillo"] and A.evaluate("()=>window.__pend") is False and A.evaluate(LIMPIO), "5 · una fusión sola no deja nada por subir")
    B.evaluate("async l=>{await DB.cambiarMarcas([{...(await DB.get('marcas','m2')),nota:'de B 2'}],[]);await DB.parche(l,r=>{r.paraLeer=true;r.estT=Date.now()})}", i); B.evaluate(S)
    A.evaluate("async l=>{const f=fusionarDatos;fusionarDatos=async j=>{const r=await f(j);await DB.cambiarMarcas([{id:'durante',libro:l,cap:1,ini:400,fin:430,texto:'Hecho mientras fusiona',color:'azul',nota:'',fecha:Date.now()}],[]);return r};await nubeSincronizar();fusionarDatos=f}", i)
    r = A.evaluate("()=>[NUBE.sucio,nubeResumen().k,NUBE.prox-Date.now()]"); ok(r[0] and r[1] == "pend" and 0 < r[2] <= 15000, f"5 · lo hecho mientras fusiona queda por subir, y en seguida {r}")
    A.evaluate(S); B.evaluate(S); ok(B.evaluate(M, "durante") == ["", "azul"], "5 · y llega al otro")
    # 2 · resumen abierto
    A.evaluate("l=>{location.hash='#resumen/'+l}", i); A.wait_for_selector("#o-intro")
    B.evaluate("async l=>{colAlta('Ensayo');store.set('bib.colecciones',['Ensayo']);await anPonCol(l,'Ensayo');await DB.cambiarMarcas([{...(await DB.get('marcas','m1')),nota:'escrita en B',color:'verde'}],[])}", i); B.evaluate(S); A.evaluate(S); A.wait_for_timeout(400)
    ok("escrita en B" in A.evaluate("()=>[...document.querySelectorAll('#resumen textarea')].map(t=>t.value).join()"), "2 · lo que llega se ve en el resumen abierto")
    A.fill("#o-intro", "Mi introducción"); A.uncheck("[data-inc=m1]"); A.wait_for_timeout(900); A.evaluate(S); B.evaluate(S)
    for n, q in (("A", A), ("B", B)): ok(q.evaluate(M, "m1") == ["escrita en B", "verde"] and q.evaluate("l=>DB.get('libros',l).then(m=>[m.colecciones,m.resumen.intro])", i) == [["Ensayo"], "Mi introducción"], f"2 · en {n} queda lo de los dos")
    A.evaluate("()=>{location.hash=''}"); A.wait_for_timeout(400)
    # 4 · la letra
    A.evaluate("()=>{const P=PREF.lector;P.fuente='u-mia';P.fuenteN='Mía';P.fuenteT=Date.now();guardaPref();avisaCambio()}"); A.evaluate(S); B.evaluate(S); B.reload(); B.wait_for_timeout(1000)
    ok(B.evaluate("()=>[PREF.lector.fuente,PREF.lector.fuenteN]") == ["u-mia", "Mía"], "4 · la letra elegida se queda en el otro dispositivo"); B.evaluate("()=>avisaCambio()"); B.evaluate(S)
    C = nuevo(b); C.evaluate(CON, [SRV, CLAVE, False]); C.evaluate(S); ok(C.evaluate("()=>PREF.lector.fuente") == "u-mia", "4 · y sigue en el servidor para un tercero"); C.context.close()
    # 3 · quitar el libro con sus subrayados
    A.evaluate("async l=>{await quitarLibroYa(await DB.get('libros',l),true);await renderBiblio()}", i); A.evaluate(S); B.evaluate(S); n = "()=>DB.todos('marcas').then(m=>[m.length,LIBROS.length])"
    ok(B.evaluate(n) == [0, 0], "3 · se quitan también en el otro"); B.evaluate("()=>avisaCambio()"); B.evaluate(S); A.evaluate(S); ok(A.evaluate(n) == [0, 0], "3 · y no vuelven")
    A.evaluate("async()=>{await PAPEL.recupera(await PAPEL.todas())}"); A.evaluate(S); B.evaluate(S); ok(B.evaluate(n)[0] == 4, "3 · desde la Papelera se recuperan, y llegan al otro")
    ok(A.evaluate(LIMPIO) and B.evaluate(LIMPIO), "al final no queda nada por subir"); b.close()
print("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)); sys.exit(1 if fallos else 0)
