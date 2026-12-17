# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de las portadas (2.4.1; puesta al día en la 2.23): la ficha no lleva portada, va aparte en miniatura (bytes);
# las de antes (Blob o bytes dentro de la ficha) se pasan solas, y una rota se rehace desde el EPUB. Uso:
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &        (desde la carpeta de la app)
#   python3 tests/biblioteca/portadas.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
# ficha (no debe llevar portada) y miniatura aparte (2.23)
CRUDO = """()=>DB.crudo('libros').then(async l=>{const m=await new Promise(ok=>{const q=indexedDB.open('biblioteca-portadas');q.onsuccess=()=>{const g=q.result.transaction('p').objectStore('p').getAll();g.onsuccess=()=>ok(g.result)}});
  return l.map(r=>{const x=m.find(y=>y.id===r.id);return {blob:r.portada instanceof Blob,enFicha:r.portadaB?r.portadaB.byteLength:0,bytes:x?x.b.byteLength:0,tipo:x?x.t:''}})})"""
# Pone a mano un registro «como antes» (portada como Blob) o con una portada rota, saltándose DB.put
PON = """async([tipo])=>{const r=(await DB.crudo('libros'))[0];delete r.portadaB;delete r.portadaT;
  if(tipo==='vieja'){const p=await DB.get('libros',r.id);r.portada=new Blob([await p.portada.arrayBuffer()],{type:'image/png'});await PORT.quitar(r.id)}
  else if(tipo==='vacia'){r.portada=new Blob([],{type:'image/png'});await PORT.quitar(r.id)}
  else{   // miniatura que no se puede pintar
    await new Promise(ok=>{const q=indexedDB.open('biblioteca-portadas');q.onsuccess=()=>{const t=q.result.transaction('p','readwrite');t.objectStore('p').put({id:r.id,b:new Uint8Array([1,2,3,4]).buffer,t:'image/png'});t.oncomplete=ok}});
    PORT.mapa.set(r.id,new Blob([new Uint8Array([1,2,3,4])],{type:'image/png'}))}
  await new Promise((ok,no)=>{const q=indexedDB.open('biblioteca',1);q.onsuccess=()=>{const t=q.result.transaction('libros','readwrite');t.objectStore('libros').put(r);t.oncomplete=ok;t.onerror=no}});
  store.set('bib.portadas-v',0)}"""
def imagen_bien(pg):
    return pg.evaluate("()=>[...document.querySelectorAll('.lib-p img')].some(i=>i.complete&&i.naturalWidth>0)")

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(800)
    pg.set_input_files("#f-libro", EPUB); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(600)
    c = pg.evaluate(CRUDO)[0]
    ok(not c["blob"] and not c["enFicha"] and c["bytes"] > 100 and c["tipo"] in ("image/png", "image/jpeg"), f"un libro nuevo guarda la portada aparte, como bytes ({c})")
    ok(pg.evaluate("()=>DB.todos('libros').then(l=>l[0].portada instanceof Blob)"), "y al leerla vuelve como imagen")
    pg.evaluate("()=>{location.hash='';renderBiblio()}"); pg.wait_for_timeout(500)
    ok(imagen_bien(pg), "la portada se pinta")

    pg.evaluate(PON, ["vieja"]); pg.reload(); pg.wait_for_timeout(1500)
    c = pg.evaluate(CRUDO)[0]
    ok(not c["blob"] and not c["enFicha"] and c["bytes"] > 100, f"una portada guardada como antes (Blob en la ficha) se pasa a miniatura al abrir la app ({c})")
    ok(imagen_bien(pg), "y se sigue viendo")

    pg.evaluate(PON, ["vacia"]); pg.reload(); pg.wait_for_timeout(2000)
    c = pg.evaluate(CRUDO)[0]
    ok(c["bytes"] > 100 and not c["blob"], f"una portada rota se rehace desde el EPUB ({c})")
    ok(imagen_bien(pg), "y se vuelve a ver")

    pg.evaluate(PON, ["mala"]); pg.evaluate("()=>{portadas.clear();PORT_INTENTO.clear();renderBiblio()}"); pg.wait_for_timeout(2000)
    c = pg.evaluate(CRUDO)[0]
    ok(c["bytes"] > 100, f"una imagen que no se puede pintar se rehace sola ({c})")
    ok(imagen_bien(pg) and not pg.locator(".lib-p img[src='']").count(), "y no queda ninguna imagen rota a la vista")

    print("  -- la fusión no vuelve a guardar lo que no cambia --")
    n = pg.evaluate("""async()=>{let n=0;const p=DB.put;DB.put=async(a,b,c)=>{if(a==='libros')n++;return p.call(DB,a,b,c)};
      const j=await datosCopia();await fusionarDatos(j);DB.put=p;return n}""")
    ok(n == 0, f"fusionar una copia igual no reescribe los libros ({n})")
    b.close()
print("\nTODO BIEN" if not fallos else f"\nFALLAN {len(fallos)}: " + "; ".join(fallos))
sys.exit(1 if fallos else 0)
