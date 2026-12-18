# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 3.15.1: al recuperar el permiso de la carpeta conectada, por cualquier camino, se vuelven a unir los
# libros sin archivo y se suben a tu nube; y lo que se une mientras ya está subiendo va en otra tanda al terminar.
# (El 18-12-2026 se recuperó el permiso sin pasar por «Dar permiso» y 274 libros se quedaron sin unir.)
# Uso: python3 tests/hacer_epub.py tests/datos/prueba.epub ; python3 -m http.server 8123 & ; python3 tests/sincronizar/v3151.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
# Carpeta del navegador (OPFS) envuelta para poder decidir qué contesta el permiso (window._perm)
PREPARA = """async()=>{
  const raiz=await navigator.storage.getDirectory();
  try{await raiz.removeEntry('Biblioteca',{recursive:true})}catch(e){}
  const bib=await raiz.getDirectoryHandle('Biblioteca',{create:true});
  const d=await bib.getDirectoryHandle('Libros',{create:true});
  const w=await (await d.getFileHandle('prueba.epub',{create:true})).createWritable();
  await w.write(await (await fetch('tests/datos/prueba.epub')).arrayBuffer());await w.close();
  window._perm='prompt';
  window._carp={name:'Biblioteca',kind:'directory',entries:()=>bib.entries(),
    getDirectoryHandle:(n,o)=>bib.getDirectoryHandle(n,o),getFileHandle:(n,o)=>bib.getFileHandle(n,o),removeEntry:(n,o)=>bib.removeEntry(n,o),
    queryPermission:async()=>window._perm,requestPermission:async()=>window._perm};
  return true}"""
# deja el libro sin archivo y la carpeta conectada pero sin permiso; cuenta las veces que se pide subir a tu nube
SIN_PERMISO = """async id=>{await quitarArchivo(id);store.set('bib.carp-idx',{});
  CARP.h=window._carp;CARP.nombre='Biblioteca';CARP.lista=null;CARP.permiso='prompt';window._perm='prompt';
  window._subidas=0;window.lnSubirTodo=()=>{window._subidas++;return Promise.resolve(0)};
  return (await DB.get('libros',id)).sinArchivo}"""
UNIDO = "id=>Promise.all([DB.get('libros',id),DB.get('archivos',id)]).then(([m,b])=>!m.sinArchivo&&!!b)"

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(bypass_csp=True, viewport={"width": 1280, "height": 900}).new_page()
    pg.on("pageerror", lambda e: ok(False, f"error de página: {e}"))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    lib = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
    pg.evaluate("async m=>{await DB.cambiarMarcas([m],[])}", dict(id="A", libro=lib, cap=1, ini=10, fin=20, texto="frase subrayada", color="amarillo", nota="mi nota", fecha=1000, incluir=True))
    pg.evaluate(PREPARA)
    pg.evaluate("()=>{window._lnSubirTodo=window.lnSubirTodo}")

    print("  -- el navegador da el permiso solo (al volver a la app) --")
    ok(pg.evaluate(SIN_PERMISO, lib), "el libro queda sin archivo y la carpeta sin permiso")
    pg.evaluate("()=>{CARP.repasando=null;return carpRepasar(false)}")
    ok(not pg.evaluate(UNIDO, lib), "sin permiso no se une")
    pg.evaluate("()=>{window._perm='granted';window.dispatchEvent(new Event('focus'))}")
    pg.wait_for_function("id=>DB.get('libros',id).then(m=>!m.sinArchivo)", arg=lib, timeout=10000); pg.wait_for_timeout(300)
    ok(pg.evaluate(UNIDO, lib), "al volver a la app con permiso, el libro se une solo a su archivo")
    ok(pg.evaluate("()=>window._subidas") >= 1, "y se pide subirlo a tu nube")
    ok(pg.evaluate("()=>DB.todos('marcas').then(m=>m.length===1&&m[0].nota==='mi nota')"), "el subrayado y su nota siguen igual")

    print("  -- el permiso se da desde «Ver los libros de la carpeta» --")
    ok(pg.evaluate(SIN_PERMISO, lib), "otra vez sin archivo y sin permiso")
    pg.evaluate("()=>{window._perm='granted';carpVer()}")
    pg.wait_for_function("id=>DB.get('libros',id).then(m=>!m.sinArchivo)", arg=lib, timeout=10000); pg.wait_for_timeout(300)
    ok(pg.evaluate(UNIDO, lib), "al dar el permiso desde «Ver los libros», el libro también se une")
    pg.evaluate("()=>cerrarHoja(true)")

    print("  -- con «Subir solos» apagado no se sube --")
    pg.evaluate(SIN_PERMISO, lib); pg.evaluate("()=>store.set('bib.ln-subir',0)")
    pg.evaluate("()=>{window._perm='granted';document.dispatchEvent(new Event('visibilitychange'))}")
    pg.wait_for_function("id=>DB.get('libros',id).then(m=>!m.sinArchivo)", arg=lib, timeout=10000); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>window._subidas") == 0, "se une, pero no se sube si «Subir solos los libros que añadas» está apagado")
    pg.evaluate("()=>store.set('bib.ln-subir',1)")

    print("  -- lo que se pide mientras sube va en otra tanda --")
    r = pg.evaluate("""async()=>{window.lnSubirTodo=window._lnSubirTodo;
      window.nubeConectada=()=>true;LN.llave={};LN.fp='x';LN.sinR2=false;LN.listaT=Date.now();LN.parar=false;LN.sube=null;LN.otra=false;
      let tandas=0;window.lnPendientes=async()=>{tandas++;return tandas===1?[{id:'a'.repeat(24),titulo:'Uno'}]:tandas===2?[{id:'b'.repeat(24),titulo:'Dos'}]:[]};
      const subidos=[];window.lnSubeUno=async id=>{await new Promise(r=>setTimeout(r,300));subidos.push(id);return true};
      const p1=lnSubirTodo();await new Promise(r=>setTimeout(r,50));const p2=lnSubirTodo();
      await p1;await new Promise(r=>setTimeout(r,50));if(LN.sube)await LN.sube;
      return {mismo:p1===p2,tandas,subidos:subidos.length}}""")
    ok(r["mismo"], "mientras sube, otra petición no lanza una subida a la vez")
    ok(r["tandas"] == 2 and r["subidos"] == 2, f"al terminar, hace otra tanda con lo nuevo ({r})")
    b.close()

print("\n" + ("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)))
sys.exit(1 if fallos else 0)
