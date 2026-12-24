# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.24 con servidor local vacío (wrangler, puerto 8787): lo subrayado sube mientras se lee, las colecciones, lo que llega a la
# página abierta y el paso a la huella nueva de la clave (con la de antes valiendo mientras tanto).
import os, sys, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/"); SRV = "http://127.0.0.1:8787"; EP = "tests/datos/prueba.epub"; CLAVE = "gato negro sobre libros"; fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m, flush=True)
    if not c: fallos.append(m)
def nuevo(b):
    c = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True, locale="es-ES"); pg = c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.visto-ayuda',1)}")
    pg.set_input_files("#f-libro", EP); pg.wait_for_function("()=>LIBROS.length>0", timeout=15000); return pg
def conecta(pg, clave=CLAVE):
    pg.evaluate("()=>abrirAjustes()"); pg.evaluate("()=>document.querySelectorAll('#sheet details').forEach(d=>d.open=true)"); pg.fill("#n-url", SRV); pg.fill("#n-clave", clave); pg.click("[data-x=n-conectar]"); pg.wait_for_timeout(2500)
    if pg.query_selector("[data-x=n-nueva]"): pg.click("[data-x=n-nueva]"); pg.wait_for_timeout(3000)
    pg.wait_for_function("()=>!NUBE.corre", timeout=20000); pg.evaluate("()=>cerrarHoja(true)")
S = "async()=>{while(NUBE.corre)await NUBE.corre;NUBE.sucio=true;await nubeSincronizar(true);await sleep(150)}"
INFO = "async t=>(await fetch('" + SRV + "/info',{headers:{Authorization:'Bearer '+t}})).status"
with sync_playwright() as p:
    b = p.chromium.launch(); A = nuevo(b); i = A.evaluate("LIBROS[0].id")
    # una biblioteca de antes de la 3.24: conectada con la huella vieja
    A.evaluate("""async([u,c])=>{NUBE.conf={url:u,token:await nubeToken(c),v:0,lc:1};nubeGuarda();await nubePide('/info',{cabeceras:{'X-Nueva':'1'}})}""", [SRV, CLAVE]); A.evaluate(S)
    vieja = A.evaluate("c=>nubeToken(c)", CLAVE); ok(A.evaluate("()=>NUBE.conf.tk||0") == 0, "24 · sin la llave, sigue con la huella de antes")
    A.evaluate("c=>lnLlaveDeClave(c)", CLAVE); A.evaluate(S); nueva = A.evaluate("()=>NUBE.conf.token")
    ok(A.evaluate("()=>NUBE.conf.tk") == 2 and nueva != vieja and nueva == A.evaluate("c=>nubeTokenDe(c)", CLAVE), "24 · con la llave, pasa sola a la huella nueva")
    ok(A.evaluate(INFO, vieja) == 200 and A.evaluate(INFO, nueva) == 200, "24 · mientras tanto valen las dos")
    B = nuevo(b); conecta(B); ok(B.evaluate("()=>NUBE.conf&&NUBE.conf.token") == nueva, "24 · un dispositivo nuevo entra con la nueva"); A.evaluate(S); B.evaluate(S); A.evaluate(S)
    ok(A.evaluate(INFO, vieja) == 200, "24 · la de antes no se retira en seguida")
    A.evaluate("async()=>{NUBE.conf.tkT=Date.now()-15*864e5;NUBE.sucio=true;await nubeSincronizar(true)}"); ok(A.evaluate(INFO, vieja) == 401 and B.evaluate(INFO, nueva) == 200, "24 · cuando todos la tienen, la de antes deja de valer")
    B.evaluate(S); ok("✓" in B.evaluate("()=>NUBE.estado"), "24 · y los dos siguen sincronizando")
    C = nuevo(b); conecta(C, "otra clave distinta"); ok(not C.evaluate("()=>!!NUBE.conf"), "24 · una clave equivocada no entra"); C.context.close()
    # colecciones
    A.evaluate("async i=>{colAlta('Derecho');store.set('bib.colecciones',['Derecho']);await DB.parche(i,m=>{m.colecciones=['Derecho']})}", i); A.evaluate(S); B.evaluate(S); col = "async i=>(await DB.get('libros',i)).colecciones"
    ok(B.evaluate(col, i) == ["Derecho"], "1 · la colección llega"); A.evaluate("async i=>{await DB.parche(i,m=>{m.colecciones=[]})}", i); A.evaluate(S); B.evaluate(S); ok(B.evaluate(col, i) == [], "1 · quitarlo de ella también")
    B.evaluate("async i=>{await DB.parche(i,m=>{m.paraLeer=true;m.estT=Date.now()})}", i); B.evaluate(S); A.evaluate(S); ok(A.evaluate(col, i) == [], "1 · y no vuelve")
    # leyendo
    for q in (A, B): q.evaluate("i=>{location.hash='#leer/'+i}", i); q.wait_for_timeout(1500); q.evaluate("async()=>{await irA(1,0,true)}"); q.wait_for_timeout(900)
    A.evaluate(S); B.evaluate(S); sube = []; A.on("request", lambda r: sube.append(time.time()) if r.method == "PUT" and "/partes" in r.url else None)
    A.wait_for_timeout(16500); t0 = time.time(); A.evaluate("async()=>{const f=lector.tok;await aplicarMarca(1,f.s[5],f.e[14],'rosa')}")
    for k in range(8):
        A.wait_for_timeout(5000); A.evaluate("()=>{lector.pag?lector.ant():lector.sig()}")
        if any(x > t0 for x in sube): break
    d = [round(x - t0) for x in sube if x > t0]; ok(d and d[0] <= 32, f"2 · leyendo, lo subrayado sube en medio minuto como mucho ({d})")
    B.evaluate(S); B.wait_for_timeout(400); ok(B.evaluate("()=>document.querySelectorAll('#lt-cols .hm-rosa').length") > 0, "3 · y sale en la página abierta del otro")
    sube.clear(); A.evaluate(S); sube.clear(); A.evaluate("()=>lector.sig()"); A.wait_for_timeout(18000); r = A.evaluate("()=>[NUBE.prox-Date.now(),NUBE.desde,NUBE.sucio,NUBE.estado]"); ok(not sube and 0 < r[0] <= 180000, f"2 · pasar página no sube a cada momento, pero queda programado ({len(sube)}, {r})")
    A.evaluate("()=>{location.hash=''}"); A.wait_for_timeout(500); A.evaluate("()=>{LN.lista={l:{x:{ll:LN.fp,cif:1,tam:1,p:1}},total:1};nubeVerLibros()}"); A.wait_for_timeout(1200); t = A.inner_text("#sheet"); ok("antes de la 2.9" in t and "son otra cosa" in t, "19 · los libros antiguos y los de la nube no se confunden")
    ok(not A.errs + B.errs, f"sin errores ({A.errs + B.errs})"); b.close()
print("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)); sys.exit(1 if fallos else 0)
