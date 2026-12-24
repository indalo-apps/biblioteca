# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.23 (puntos 6, 7 y 8 de la auditoría técnica de la 2.19):
#  6. las portadas van aparte, en miniatura; las de antes (dentro de la ficha) se pasan solas; una miniatura vieja en memoria no pisa la nueva;
#  7. buscar dentro de los libros: el texto sin tildes se guarda una vez; los textos guardados antes (solo «t») siguen valiendo;
#     la normalización nueva da lo mismo que la de antes, letra por letra;
#  8. clave de 12 caracteres o más para una biblioteca nueva, mensaje de «demasiados intentos» y «Cambiar la clave» (servidor simulado).
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/general/v223.py
import os, sys, io, json, base64
from playwright.sync_api import sync_playwright
from PIL import Image
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))"
# portada grande (1200 × 1800) para la ficha «de antes»
b = io.BytesIO(); Image.new("RGB", (1200, 1800), (120, 40, 30)).save(b, "PNG"); GRANDE = base64.b64encode(b.getvalue()).decode()
MINI = """()=>new Promise(ok=>{const r=indexedDB.open('biblioteca-portadas');r.onsuccess=()=>{const q=r.result.transaction('p').objectStore('p').getAll();q.onsuccess=()=>ok(q.result.map(x=>({id:x.id,n:x.b.byteLength,t:x.t})))}})"""
CRUDO = "()=>DB.crudo('libros').then(l=>l.map(r=>({id:r.id,b:!!r.portadaB,p:r.portada instanceof Blob})))"
DIM = """async id=>{const b=PORT.mapa.get(id);if(!b)return null;const i=await createImageBitmap(b);return [i.width,i.height]}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(bypass_csp=True, viewport={"width": 390, "height": 844}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    print("== 6 · portadas ==")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===1)", timeout=20000); pg.wait_for_timeout(800)
    cr = pg.evaluate(CRUDO); mi = pg.evaluate(MINI); lid = cr[0]["id"]
    ok(not cr[0]["b"] and not cr[0]["p"], "un libro nuevo se guarda sin portada dentro de la ficha")
    ok(len(mi) == 1 and mi[0]["id"] == lid and mi[0]["n"] > 0, f"su portada está aparte, en miniatura ({mi[0]['n'] if mi else 0} bytes)")
    VISTA = "()=>[...document.querySelectorAll('img[data-por]')].some(i=>i.complete&&i.naturalWidth>0)"
    ok(pg.evaluate(VISTA), "y se ve en la biblioteca")
    # ficha «de antes» (hasta la 2.21): la portada grande dentro, sin miniatura
    pg.evaluate("""async([id,g])=>{const b=Uint8Array.from(atob(g),c=>c.charCodeAt(0)).buffer;const r=await DB.crudo1(id);r.portadaB=b;r.portadaT='image/png';
      const d=await new Promise(ok=>{const q=indexedDB.open('biblioteca');q.onsuccess=()=>ok(q.result)});const t=d.transaction('libros','readwrite');t.objectStore('libros').put(r);await new Promise(ok=>t.oncomplete=ok);
      await PORT.quitar(id);store.set('bib.portadas-v',1)}""", [lid, GRANDE])
    sucio0 = pg.evaluate("()=>!!store.get('bib.nube-sucio',0)")
    pg.reload(); pg.wait_for_timeout(2500)
    cr = pg.evaluate(CRUDO); mi = pg.evaluate(MINI); dim = pg.evaluate(DIM, lid)
    ok(not cr[0]["b"] and not cr[0]["p"], "al abrir la app, la portada de antes sale de la ficha")
    ok(len(mi) == 1 and dim and dim[0] <= 420 and dim[1] <= 630, f"y queda como miniatura ({dim}, {mi[0]['n'] if mi else 0} bytes; la original, 1200 × 1800)")
    ok(pg.evaluate("()=>store.get('bib.portadas-v',0)") == 2, "la conversión se apunta como hecha")
    ok(pg.evaluate("()=>!!store.get('bib.nube-sucio',0)") == sucio0, "la conversión no manda nada a sincronizar")
    ok(pg.evaluate(VISTA), "la portada se sigue viendo")
    # una miniatura vieja en memoria no pisa la nueva
    n1 = mi[0]["n"]
    pg.evaluate("""async id=>{const vieja=(await DB.get('libros',id));window.__vieja=vieja;
      const c=document.createElement('canvas');c.width=300;c.height=450;const x=c.getContext('2d');x.fillStyle='#123';x.fillRect(0,0,300,450);
      const nb=await new Promise(ok=>c.toBlob(ok,'image/png'));const r=await DB.get('libros',id);r.portada=nb;await DB.put('libros',r)}""", lid)
    n2 = pg.evaluate(MINI)[0]["n"]
    pg.evaluate("async()=>{window.__vieja.pos={cap:1,off:3};await DB.put('libros',window.__vieja)}")
    n3 = pg.evaluate(MINI)[0]["n"]
    ok(n2 != n1 and n3 == n2, "una portada nueva sustituye a la miniatura, y guardar una ficha que tenía la miniatura anterior no la vuelve a poner")
    # libro quitado del todo: su miniatura se borra al abrir la app
    pg.evaluate("async id=>{await DB.borrarLibro(id,true)}", lid); pg.reload(); pg.wait_for_timeout(1500)
    ok(pg.evaluate(MINI) == [], "la miniatura de un libro quitado se borra al abrir la app")
    print("== 7 · buscar dentro de los libros ==")
    ok(pg.evaluate("""()=>{function viejo(s){s=String(s||"");let o="";for(let i=0;i<s.length;i++){const c=s[i],b=(c.normalize("NFD")[0]||c).toLowerCase();o+=b.length===1?b:c}return o}
      let mal=0;for(let i=0;i<65536;i++){const c=String.fromCharCode(i);if(viejo(c)!==plano(c))mal++}
      let t="";for(let i=0;i<50000;i++)t+=String.fromCharCode((i*2654435761>>>0)%65536);t+="Ñandú ÁRBOL Straße İstanbul 😀 ﬁn \\ufeffcafé";
      return mal===0&&viejo(t)===plano(t)&&plano(t).length===t.length}"""), "plano() da lo mismo que antes en las 65.536 letras y en un texto mezclado, con la misma longitud")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===1)", timeout=20000); pg.wait_for_timeout(600)
    lid = pg.evaluate("()=>LIBROS[0].id")
    def buscar(q):
        pg.evaluate("q=>{irVista('buscar');const i=document.getElementById('b-buscar');i.value=q;i.dispatchEvent(new Event('input',{bubbles:true}))}", q)
        pg.wait_for_timeout(500)
        pg.wait_for_function("()=>{const c=document.getElementById('bt-texto');return c&&!c.querySelector('.bt-est')&&!/Buscando/.test(c.textContent)}", timeout=30000)
        return pg.evaluate("()=>({t:document.getElementById('bt-texto').textContent,n:document.querySelectorAll('#bt-texto [data-btt]').length,m:[...document.querySelectorAll('#bt-texto mark')].map(x=>x.textContent)})")
    r = buscar("rectangulo dorado")
    ok(r["n"] >= 1 and all(m.lower().startswith("rectángulo") for m in r["m"]), f"«rectangulo dorado» encuentra «rectángulo dorado», con sus tildes en el trozo ({r['m'][:1]})")
    guard = pg.evaluate("async id=>{const t=await TXTDB.get(id),p=await TXTDB.get(id,'p');return {t:!!t,p:!!p,igual:!!(t&&p)&&t.caps.length===p.ps.length&&t.caps.every((c,i)=>plano(c)===p.ps[i])}}", lid)
    ok(guard["t"] and guard["p"] and guard["igual"], "se guarda el texto y, aparte, el mismo sin tildes, capítulo a capítulo")
    # texto guardado por la 2.19-2.21 (solo «t»): sigue valiendo y se completa
    pg.evaluate("async id=>{const d=await TXTDB.abre();const t=d.transaction('p','readwrite');t.objectStore('p').delete(id);await new Promise(o=>t.oncomplete=o);BT.p.clear();BT.tam=0;BT.ult=null}", lid)
    r2 = buscar("RECTÁNGULO")
    ok(r2["n"] == r["n"] and pg.evaluate("id=>TXTDB.get(id,'p').then(x=>!!x)", lid), "con un texto guardado por una versión anterior (sin la parte sin tildes) da lo mismo y la completa")
    # sin nada en memoria: se lee de la base de datos y da lo mismo
    pg.evaluate("()=>{BT.p.clear();BT.tam=0;BT.ult=null}")
    r3 = buscar("rectangulo dorado"); ok(r3["n"] == r["n"] and r3["m"] == r["m"], "sin nada en memoria, lee lo guardado y da los mismos resultados")
    r4 = buscar("nadie sabia"); ok(r4["n"] >= 1, "«nadie sabia» encuentra «Nadie sabía»")
    ok(pg.evaluate("()=>document.querySelector('[data-btt]')!==null"), "los resultados siguen llevando al sitio del libro")
    print("== 8 · clave ==")
    FALSO = "https://nube.prueba.example"
    estado = {"clave": None, "put": None}
    def ruta(route):
        rq = route.request; u = rq.url
        if rq.method == "OPTIONS": return route.fulfill(status=204, headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET, PUT"})
        h = {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}
        if u.endswith("/clave") and rq.method == "PUT":
            estado["put"] = json.loads(rq.post_data); return route.fulfill(status=200, headers=h, body='{"ok":true}')
        if estado["clave"] == "demasiados": return route.fulfill(status=429, headers=h, body=json.dumps({"error": "demasiados", "texto": "Demasiados intentos con una clave equivocada. Espera 12 minutos y vuelve a probar."}))
        if estado["clave"] is None: return route.fulfill(status=401, headers=h, body='{"error":"sin-clave","texto":"Esta biblioteca aún no tiene clave."}')
        return route.fulfill(status=200, headers=h, body='{"v":0,"fecha":0,"libros":[]}')
    pg.route(FALSO + "/**", ruta)
    def ajustes():
        pg.evaluate("()=>{cerrarHoja(true);abrirAjustes();document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)}"); pg.wait_for_timeout(300)
        pg.evaluate("u=>{const d=document.querySelector('#n-url');if(d)d.value=u}", FALSO)
    def est(): return pg.evaluate("()=>(document.getElementById('n-est')||{}).textContent||''")
    ajustes(); pg.fill("#n-clave", "corta123"); pg.click("[data-x=n-conectar]"); pg.wait_for_timeout(600)
    ok("12 caracteres" in est() and pg.locator("[data-x=n-nueva]").count() == 0, "biblioteca nueva con una clave de 8: pide 12 o más y no la deja poner")
    pg.fill("#n-clave", "gato negro sobre libros"); pg.click("[data-x=n-conectar]"); pg.wait_for_timeout(600)
    ok(pg.locator("[data-x=n-nueva]").count() == 1, "con una de 12 o más: pregunta si usarla para la biblioteca")
    estado["clave"] = "demasiados"; pg.click("[data-x=n-nueva]"); pg.wait_for_timeout(600)
    ok("Demasiados intentos" in est(), "si el servidor dice «demasiados intentos», se ve su mensaje")
    estado["clave"] = "ok"; pg.click("[data-x=n-nueva]"); pg.wait_for_timeout(1500)
    conf = pg.evaluate("()=>store.get('bib.nube',null)")
    ok(conf and conf.get("lc") == 1, "conectado; se apunta que la clave es larga")
    ajustes()
    ok(pg.locator("details.nube-av summary", has_text="Cambiar la clave").count() == 1 and pg.locator("text=Tu clave tiene menos").count() == 0, "en Ajustes: «Cambiar la clave», sin aviso de clave corta")
    pg.evaluate("()=>{const c=store.get('bib.nube');c.lc=0;store.set('bib.nube',c);NUBE.conf=c}"); ajustes()
    ok(pg.locator("text=Tu clave tiene menos de 12 caracteres").count() == 1 and pg.evaluate("()=>[...document.querySelectorAll('details.nube-av')].some(d=>d.open&&/Cambiar la clave/.test(d.textContent))"), "con una clave corta: aviso y la sección abierta")
    pg.evaluate("()=>{const c=store.get('bib.nube');delete c.lc;store.set('bib.nube',c);NUBE.conf=c}"); ajustes()
    ok(pg.locator("text=Si tu clave tiene menos de 12 caracteres").count() == 1, "conectado antes de la 2.23 (no se sabe): recomendación sin más")
    pg.add_script_tag(path=AXE)
    pg.evaluate("()=>document.querySelectorAll('details.nube-av').forEach(d=>d.open=true)")
    for tema in ("claro", "oscuro"):
        pg.evaluate("t=>{document.documentElement.dataset.t=t}", tema); v = pg.evaluate(AXEJS)
        ok(not v, f"axe sin avisos en Ajustes › Sincronizar ({tema})" + ("" if not v else " → " + "; ".join(v)))
    pg.fill("#n-clave1", "corta"); pg.fill("#n-clave2", "corta"); pg.click("[data-x=n-clave-cambia]"); pg.wait_for_timeout(300)
    ok("al menos 12" in pg.evaluate("()=>document.getElementById('n-est2').textContent"), "la clave nueva tiene que tener 12 o más")
    pg.fill("#n-clave1", "una frase bastante larga"); pg.fill("#n-clave2", "una frase bastante largo"); pg.click("[data-x=n-clave-cambia]"); pg.wait_for_timeout(300)
    ok("no coinciden" in pg.evaluate("()=>document.getElementById('n-est2').textContent"), "las dos tienen que coincidir")
    viejo = pg.evaluate("()=>NUBE.conf.token")
    pg.fill("#n-clave2", "una frase bastante larga"); pg.click("[data-x=n-clave-cambia]"); pg.wait_for_timeout(1200)
    nuevo = pg.evaluate("()=>nubeTokenDe('una frase bastante larga')")
    conf = pg.evaluate("()=>store.get('bib.nube',null)")
    ok(estado["put"] and estado["put"].get("nuevo") == nuevo and conf["token"] == nuevo and conf["token"] != viejo and conf.get("lc") == 1, "cambia la clave en el servidor y en este dispositivo")
    ok(not errs, "sin errores de JavaScript" + ("" if not errs else " → " + "; ".join(errs[:3])))
    br.close()
print("TODO BIEN" if not fallos else "FALLOS: " + "; ".join(fallos)); sys.exit(1 if fallos else 0)
