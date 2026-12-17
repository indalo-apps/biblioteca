# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de «Recuperar o fusionar una copia» con archivos que el iPhone o el Mac han tocado (2.3.3). Uso:
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &        (desde la carpeta de la app)
#   python3 tests/sincronizar/recuperar.py
import os, sys, io, zipfile, json, tempfile
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)

TMP = tempfile.mkdtemp()
def pagina_nueva(b):
    pg = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(800)
    return pg

def recupera(pg, ruta):
    pg.evaluate("()=>{const t=document.querySelector('#toast');if(t)t.textContent=''}")
    # Se usa la misma función que el botón de Ajustes
    datos = open(ruta, "rb").read()
    nombre = os.path.basename(ruta)
    pg.evaluate("""async([b64,n])=>{const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      await importarCopia(new File([bin],n,{type:''}))}""", [__import__("base64").b64encode(datos).decode(), nombre])
    pg.wait_for_timeout(900)
    return pg.evaluate("()=>document.querySelector('#toast').textContent")

with sync_playwright() as p:
    b = p.chromium.launch()
    # 1) Dispositivo de origen: un libro con un subrayado y la copia completa tal como la hace la app
    pg = pagina_nueva(b)
    pg.set_input_files("#f-libro", EPUB); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    lib = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
    pg.evaluate("""async l=>{await DB.cambiarMarcas([{id:'A',libro:l,cap:0,ini:10,fin:15,texto:'texto a',color:'amarillo',nota:'mi nota',fecha:1000,incluir:true}],[])}""", lib)
    b64 = pg.evaluate("""async()=>{const j=await datosCopia();const z=new JSZip();z.file('biblioteca.json',JSON.stringify(j));
      for(const l of j.libros){const b=await DB.get('archivos',l.id);if(b)z.file('libros/'+l.id+'.epub',b)}
      const u=await z.generateAsync({type:'base64',compression:'STORE'});return u}""")
    import base64
    original = base64.b64decode(b64)
    normal = os.path.join(TMP, "Biblioteca copia completa 2026-12-09.zip"); open(normal, "wb").write(original)
    # Copia sin extensión (el nombre se ha perdido por el camino)
    sinext = os.path.join(TMP, "Biblioteca copia completa 2026-12-09"); open(sinext, "wb").write(original)
    # Carpeta descomprimida y vuelta a comprimir por el iPhone: todo dentro de una carpeta, con basura de macOS
    carpeta = os.path.join(TMP, "Biblioteca copia completa 2026-12-09 carpeta.zip")
    with zipfile.ZipFile(io.BytesIO(original)) as zi, zipfile.ZipFile(carpeta, "w") as zo:
        for n in zi.namelist():
            zo.writestr("Biblioteca copia completa 2026-12-09/" + n, zi.read(n))
        zo.writestr("__MACOSX/Biblioteca copia completa 2026-12-09/._biblioteca.json", b"basura")
    # Un archivo que no es nada
    malo = os.path.join(TMP, "notas.txt"); open(malo, "w").write("hola")
    zipmalo = os.path.join(TMP, "fotos.zip")
    with zipfile.ZipFile(zipmalo, "w") as zo: zo.writestr("foto.txt", "x")

    def comprueba(ruta, que):
        q = pagina_nueva(b)
        t = recupera(q, ruta)
        libros = q.evaluate("()=>DB.todos('libros').then(l=>l.length)")
        marcas = q.evaluate("()=>DB.todos('marcas').then(m=>m.map(x=>x.nota))")
        ok(libros == 1 and marcas == ["mi nota"], f"{que}: vuelven el libro y el subrayado («{t}»)")
        q.context.close()

    print("  -- copias que deben recuperarse --")
    comprueba(normal, "copia completa normal")
    comprueba(sinext, "copia completa sin «.zip» en el nombre")
    comprueba(carpeta, "carpeta descomprimida vuelta a comprimir")

    print("  -- archivos que no son copias --")
    q = pagina_nueva(b)
    t = recupera(q, EPUB)
    ok("era un libro" in t and q.evaluate("()=>DB.todos('libros').then(l=>l.length)") == 1, f"un EPUB elegido por error se añade como libro («{t}»)")
    t = recupera(q, malo)
    ok("no es una copia" in t and "copia completa" in t, f"un archivo cualquiera da un aviso que dice qué elegir («{t}»)")
    t = recupera(q, zipmalo)
    ok("no es una copia" in t, f"un zip que no es copia también («{t}»)")
    b.close()

print("\nTODO BIEN" if not fallos else f"\n{len(fallos)} FALLOS")
sys.exit(1 if fallos else 0)
