# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.4: Inicio en el iPhone («Seguir leyendo» ancho, objetivos uno debajo de otro, «Nuevo» discreto, pestañas
# que avisan de que hay más), «La última vez…» (EPUB y PDF), libros de texto (TXT, Markdown, Windows-1252) y cómics CBZ,
# la copia con el formato, el manifest (abrir con doble clic y accesos directos) y axe en claro y oscuro.
#   python3 -m http.server 8123 &   y   python3 tests/biblioteca/v340.py
import os, time, json, hashlib
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = "tests/datos/prueba.epub"
PDF = "tests/datos/prueba.pdf"
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, sel, donde):
    if not os.path.exists(AXE): print("  (sin axe: " + AXE + ")"); return
    pg.wait_for_timeout(450)
    pg.add_script_tag(path=AXE)
    v = pg.evaluate("s=>axe.run(s).then(r=>r.violations.map(v=>v.id+': '+v.nodes.length+' '+v.nodes.slice(0,2).map(n=>n.target.join(' ')+' '+(n.any[0]||{}).message).join(' | ')))", sel)
    ok(not v, f"axe sin avisos en {donde} {v}")
def espera(pg, js, t=30, arg=None):
    fin = time.time() + t
    while time.time() < fin:
        if pg.evaluate(js, arg): return True
        pg.wait_for_timeout(200)
    raise TimeoutError("espera: " + js)
def abre(pg, id):
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(300)
    pg.evaluate("id=>{location.hash='#leer/'+id}", id); espera(pg, "id=>L&&L.id===id&&lector&&lector.raiz&&lector.T&&lector.T.total>10", arg=id)
def h12(b): return hashlib.sha256(b).hexdigest()[:24]

os.makedirs("/tmp/v340", exist_ok=True)
TXT = "/tmp/v340/Diario_de_viaje.txt"
open(TXT, "w", encoding="utf-8").write("Capítulo 1\n\nEra una mañana fría de enero y el tren salía tarde.\nLa estación estaba vacía.\n\nSegundo párrafo del primer capítulo, con una canción.\n\nCapítulo 2\n\n" + ("Texto del segundo capítulo que sigue y sigue. " * 40) + "\n\nÚltimo párrafo.\n")
MD = "/tmp/v340/notas.md"
open(MD, "w", encoding="utf-8").write("# El arte de leer\n\nIntroducción con **negrita** y *cursiva*.\n\n## Primera parte\n\nUn párrafo con un [enlace](https://example.com) y `código`.\n\n- uno\n- dos\n\n## Segunda parte\n\n> Una cita.\n\nFin del texto.\n")
W1252 = "/tmp/v340/cancion.txt"
open(W1252, "wb").write("La canción del pirata\n\nCon diez cañones por banda, viento en popa a toda vela.\n".encode("cp1252"))
BIN = "/tmp/v340/libro.mobi"
open(BIN, "wb").write(b"\x00" * 60 + b"BOOKMOBI" + bytes(range(256)) * 4)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True, accept_downloads=True)
    pg = ctx.new_page()
    errores = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")

    print("Manifest")
    man = json.load(open("manifest.webmanifest"))
    acc = man["file_handlers"][0]["accept"]
    ok(all(x in sum(acc.values(), []) for x in [".epub", ".pdf", ".txt", ".md", ".cbz"]), "file_handlers abre EPUB, PDF, TXT, Markdown y CBZ")
    ok([s["url"] for s in man["shortcuts"]] == ["./?ver=seguir", "./?ver=notas", "./?ver=buscar"], "accesos directos: Seguir leyendo, Notas y Buscar")
    ok(man["theme_color"].lower() == "#f6f4ef", "el color del tema es el de la página")
    ok(pg.evaluate("()=>typeof abrirConArchivos==='function'"), "hay quien atiende «Abrir con» (launchQueue)")

    print("Libros de texto")
    pg.set_input_files("#f-libro", [EPUB, PDF, TXT, MD, W1252]); pg.wait_for_timeout(5000)
    libros = pg.evaluate("()=>DB.todos('libros').then(l=>l.map(x=>({id:x.id,t:x.titulo,a:x.autor,f:x.fmt||'',tipo:x.tipo||'',n:x.nCap,toc:(x.toc||[]).map(t=>t.label),i:x.idioma,arch:x.archivo})))")
    tx = next((l for l in libros if l["arch"] == "Diario_de_viaje.txt"), None)
    md = next((l for l in libros if l["arch"] == "notas.md"), None)
    w = next((l for l in libros if l["arch"] == "cancion.txt"), None)
    ok(tx and tx["f"] == "txt" and tx["t"] == "Diario de viaje", f"TXT añadido con el título del nombre del archivo {tx}")
    ok(tx and tx["n"] == 2 and tx["toc"] == ["Capítulo 1", "Capítulo 2"], "TXT partido en sus capítulos, con índice")
    ok(tx and tx["id"] == h12(open(TXT, "rb").read()), "la huella del TXT es la del archivo original (se une igual desde iCloud o la carpeta)")
    ok(md and md["f"] == "md" and md["t"] == "El arte de leer", f"Markdown con el título del # {md}")
    ok(md and md["toc"] == ["El arte de leer", "Primera parte", "Segunda parte"] and md["n"] == 3, "Markdown partido por los ## con índice")
    ok(w and w["f"] == "txt", "TXT en Windows-1252 añadido")
    ok(pg.evaluate("()=>DB.get('archivos',%s).then(b=>b.text()).then(t=>t.startsWith('Cap'))" % json.dumps(tx["id"])), "se guarda el archivo original")
    # abrir el TXT
    abre(pg, tx["id"])
    ok("Era una mañana fría de enero" in pg.evaluate("()=>document.querySelector('#lt-cols').textContent"), "el TXT se lee en el lector: «Era una mañana fría…»")
    ok("La estación estaba vacía" in pg.evaluate("()=>lector.texto()") and "enero y el tren salía tarde. La estación" in pg.evaluate("()=>lector.texto().replace(/\\s+/g,' ')"), "las líneas cortadas se unen en un párrafo")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
    abre(pg, md["id"])
    ok(pg.evaluate("()=>!!document.querySelector('#lt-cols strong')&&!!document.querySelector('#lt-cols em')"), "Markdown: negrita y cursiva")
    pg.evaluate("()=>lector.irACap(1,{off:0})"); pg.wait_for_timeout(600)
    ok(pg.evaluate("()=>!!document.querySelector('#lt-cols li')&&!!document.querySelector('#lt-cols a[data-ext]')&&/con un enlace y código/.test(lector.texto())"), "Markdown: listas, enlaces y código")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
    abre(pg, w["id"])
    ok("Con diez cañones por banda" in pg.evaluate("()=>lector.texto()"), "Windows-1252: «cañones» sale bien")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
    # un archivo que no se puede leer
    pg.set_input_files("#f-libro", BIN); pg.wait_for_timeout(1500)
    ok(pg.evaluate("()=>!$('#sheet').hidden&&/Kindle/.test($('#sheet').textContent)"), "un MOBI no se añade y se explica por qué")
    pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>DB.todos('libros').then(l=>l.length)") == 5, "el MOBI no ha entrado en la biblioteca")

    print("Cómic CBZ")
    cbz = pg.evaluate("""async()=>{const z=new JSZip();const col=['#c33','#3a3','#33c'];
      for(let i=0;i<3;i++){const c=document.createElement('canvas');c.width=400;c.height=600;const x=c.getContext('2d');x.fillStyle=col[i];x.fillRect(0,0,400,600);x.fillStyle='#fff';x.font='80px sans-serif';x.fillText(String(i+1),170,320);
        const bl=await new Promise(r=>c.toBlob(r,i===1?'image/jpeg':'image/png'));z.file('pag'+(i===0?'10':'0'+(i+1))+(i===1?'.jpg':'.png'),bl)}
      z.file('ComicInfo.xml','<?xml version="1.0"?><ComicInfo><Series>Aventuras</Series><Number>3</Number><Writer>Ana Prueba</Writer></ComicInfo>');
      const u=await z.generateAsync({type:'uint8array'});return Array.from(u)}""")
    open("/tmp/v340/Aventuras_3.cbz", "wb").write(bytes(cbz))
    pg.set_input_files("#f-libro", "/tmp/v340/Aventuras_3.cbz"); pg.wait_for_timeout(5000)
    c = pg.evaluate("()=>DB.todos('libros').then(l=>l.find(x=>x.fmt==='cbz')).then(x=>x&&({id:x.id,t:x.titulo,a:x.autor,tipo:x.tipo,n:x.nPag}))")
    ok(c and c["tipo"] == "pdf" and c["n"] == 3, f"CBZ añadido como cómic de 3 páginas {c}")
    ok(c and c["t"] == "Aventuras 3" and c["a"] == "Ana Prueba", "título y autor del ComicInfo.xml")
    ok(c and c["id"] == h12(bytes(cbz)), "la huella del CBZ es la del archivo original")
    pg.click("#pestanas [data-nav=todo]"); pg.wait_for_timeout(600)
    ok(pg.evaluate("()=>[...document.querySelectorAll('.lib-pdf')].map(e=>e.dataset.f).sort().join(',')") == "CBZ,MD,PDF,TXT,TXT", "etiquetas de formato en las portadas (PDF, TXT, MD, CBZ)")
    pg.evaluate("()=>{const p=vpPref();p.texto=true;vpGuardaPref(p)}")   # aunque «Leer como texto» esté puesto, un cómic se ve en páginas
    pg.evaluate("id=>{location.hash='#pdf/'+id}", c["id"]); espera(pg, "()=>VP.doc&&document.querySelector('#vp-hoja canvas')")
    pg.wait_for_timeout(800)
    ok(pg.evaluate("()=>VP.vista!=='texto'&&VP.n===3"), "el cómic se abre en páginas (no como texto)")
    px = pg.evaluate("()=>{const c=document.querySelector('#vp-hoja canvas');const x=c.getContext('2d').getImageData(Math.floor(c.width/4),Math.floor(c.height/4),1,1).data;return [x[0],x[1],x[2]]}")
    ok(px[1] > 150 and px[0] < 120, f"primera página: pag02 (verde), en orden natural (pag10 va la última) {px}")
    pg.evaluate("()=>vpHojaVer()"); pg.wait_for_timeout(400)
    ok(pg.evaluate("()=>!document.querySelector('#vp-texto')"), "en un cómic no se ofrece «Leer como texto»")
    pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(200)
    pg.evaluate("()=>{const p=vpPref();p.texto=false;vpGuardaPref(p)}")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
    copia = pg.evaluate("()=>datosCopia().then(j=>j.libros.map(l=>(l.fmt||'')+'/'+(l.tipo||'')).sort().join(' '))")
    ok("cbz/pdf" in copia and "md/" in copia and " /pdf" in copia, f"la copia lleva el formato de cada libro {copia}")

    print("Inicio en el iPhone")
    ep = next(l for l in libros if l["arch"] == "prueba.epub")
    pg.evaluate("id=>DB.get('libros',id).then(m=>{m.pos={cap:2,off:30};m.prog=12;m.abierto=true;m.ultimo=Date.now();return DB.put('libros',m)})", ep["id"])
    pg.evaluate("()=>renderBiblio()"); pg.click("#pestanas [data-nav=inicio]"); pg.wait_for_timeout(800)
    ok(pg.evaluate("()=>document.querySelectorAll('.ini-sl').length>=1&&document.querySelector('.ini-sl [data-abrir]').dataset.abrir===%s" % json.dumps(ep["id"])), "«Seguir leyendo» son tarjetas anchas, la primera la del último libro")
    sl = pg.evaluate("()=>{const r=document.querySelector('.ini-sl').getBoundingClientRect();return {w:r.width,b:!!document.querySelector('.ini-sl-b'),bar:document.querySelector('.ini-sl .barra-p').getBoundingClientRect().height,d:(document.querySelector('.ini-sl-d')||{}).textContent||''}}")
    ok(sl["w"] > 320 and sl["b"] and sl["bar"] >= 6, f"tarjeta a lo ancho, con «Seguir» y barra visible {sl}")
    ok(sl["d"] != "", f"dice por dónde vas: «{sl['d']}»")
    pg.click(".ini-sl-b"); espera(pg, "()=>!$('#lector').hidden&&lector&&lector.T")
    ok(pg.evaluate("()=>lector.cap") == 2, "«Seguir» abre el libro por donde ibas")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(600)
    obj = pg.evaluate("""()=>{const c=[...document.querySelectorAll('.obj-c')].map(e=>e.getBoundingClientRect());const p=document.querySelector('.obj-c p'),lh=parseFloat(getComputedStyle(p).lineHeight)||20;
      return {apiladas:c[1].top>=c[0].bottom-1,lineas:Math.round(p.getBoundingClientRect().height/lh),casillas:getComputedStyle(document.querySelector('.obj-l')).display!=='none'}}""")
    ok(obj["apiladas"], "los objetivos van uno debajo de otro")
    ok(obj["lineas"] <= 1, f"«0 de 5 minutos» cabe en un renglón {obj}")
    ok(obj["casillas"], "se ven las casillas de los libros del año")
    nv = pg.evaluate("()=>{const e=document.querySelector('.nuevo');if(!e)return null;const s=getComputedStyle(e);return {bg:s.backgroundColor,t:e.textContent}}")
    ok(nv and nv["bg"] in ("rgba(0, 0, 0, 0)", "transparent") and nv["t"] == "Nuevo", f"«Nuevo» discreto, sin fondo {nv}")
    pg.click("#pestanas [data-nav=todo]"); pg.wait_for_timeout(700)
    ch = pg.evaluate("()=>{const c=document.querySelector('#b-cols');return {cabe:c.scrollWidth<=c.clientWidth,corta:c.classList.contains('corta')}}")
    ok(ch["cabe"] or ch["corta"], f"si las pestañas no caben, se desvanecen por la derecha {ch}")
    if not ch["cabe"]:
        pg.evaluate("()=>{const c=document.querySelector('#b-cols');c.scrollLeft=c.scrollWidth}"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>{const c=document.querySelector('#b-cols');return !c.classList.contains('corta')&&c.classList.contains('corta-i')}"), "al final, se desvanecen por la izquierda")
    pg.click("#pestanas [data-nav=inicio]"); pg.wait_for_timeout(600)
    axe(pg, "#biblio", "Inicio (claro)")

    print("La última vez…")
    hace = "Date.now()-5*864e5"
    pg.evaluate("id=>DB.get('libros',id).then(m=>{m.ultimo=%s;return DB.put('libros',m)})" % hace, ep["id"])
    marca = pg.evaluate("id=>({id:'uv1',libro:id,cap:2,ini:0,fin:20,texto:'Subrayado de prueba para la última vez',color:'amarillo',nota:'',fecha:Date.now()-6*864e5,incluir:true})", ep["id"])
    pg.evaluate("m=>DB.put('marcas',m)", marca)
    pg.evaluate("id=>{location.hash='#leer/'+id}", ep["id"]); espera(pg, "()=>!!document.querySelector('#ultvez')", 15)
    uv = pg.evaluate("()=>{const d=document.querySelector('#ultvez');return {t:d.querySelector('h2').textContent,x:(d.querySelector('.uv-x')||{}).textContent||'',s:d.querySelectorAll('[data-uvs]').length}}")
    ok("hace 5 días" in uv["t"], f"sale «La última vez · hace 5 días» {uv['t']}")
    ok(len(uv["x"]) > 20, f"con las últimas líneas leídas «{uv['x'][:60]}…»")
    ok(uv["s"] == 1, "y el último subrayado")
    axe(pg, "#ultvez", "«La última vez» (claro)")
    pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(900)
    ok(pg.evaluate("()=>!document.querySelector('#ultvez')"), "se quita al pasar página")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
    pg.evaluate("id=>{location.hash='#leer/'+id}", ep["id"]); espera(pg, "()=>lector&&lector.T"); pg.wait_for_timeout(800)
    ok(pg.evaluate("()=>!document.querySelector('#ultvez')"), "si lo leíste hace poco, no sale")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
    # tocar el subrayado lleva a él
    pg.evaluate("id=>DB.get('libros',id).then(m=>{m.ultimo=%s;m.pos={cap:3,off:0};return DB.put('libros',m)})" % hace, ep["id"])
    pg.evaluate("id=>{location.hash='#leer/'+id}", ep["id"]); espera(pg, "()=>!!document.querySelector('#ultvez [data-uvs]')", 15)
    pg.click("#ultvez [data-uvs]"); pg.wait_for_timeout(900)
    ok(pg.evaluate("()=>lector.cap===2&&!document.querySelector('#ultvez')&&!$('#lt-volver').hidden"), "tocar el subrayado lleva a él, con «Volver a donde estaba»")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
    # PDF
    pd = next(l for l in libros if l["arch"] == "prueba.pdf")
    pg.evaluate("id=>DB.get('libros',id).then(m=>{m.ultimo=Date.now()-10*864e5;m.pos={cap:0,off:2};m.prog=10;m.abierto=true;return DB.put('libros',m)})", pd["id"])
    pg.evaluate("id=>{location.hash='#pdf/'+id}", pd["id"]); espera(pg, "()=>!!document.querySelector('#ultvez')", 20)
    uvp = pg.evaluate("()=>{const d=document.querySelector('#ultvez');return {d:(d.querySelector('.uv-d')||{}).textContent||'',x:(d.querySelector('.uv-x')||{}).textContent||''}}")
    ok("Página 3" in uvp["d"] and "hace" in pg.evaluate("()=>document.querySelector('#ultvez h2').textContent"), f"en el PDF también, con la página {uvp['d']}")
    ok("página 2" in uvp["x"].lower() or "Línea" in uvp["x"], f"con el final de la página anterior «{uvp['x'][:50]}»")
    pg.click("#ultvez [data-uv=nunca]"); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>PREF.ultVez===false&&!document.querySelector('#ultvez')"), "«No enseñarlo más» la apaga")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
    pg.click("#b-ajustes"); pg.wait_for_timeout(400)
    pg.evaluate("()=>document.querySelectorAll('#sheet details').forEach(d=>d.open=true)")
    abierto = pg.evaluate("()=>{const b=[...document.querySelectorAll('#sheet button, #sheet [role=button]')].find(x=>/Al abrir la app/.test(x.textContent));if(b)b.click();return !!b}")
    pg.wait_for_timeout(400)
    ok(pg.evaluate("()=>!!document.querySelector('#aj-ultvez')&&!document.querySelector('#aj-ultvez').checked"), "en Ajustes › «Al abrir la app» se puede volver a poner")
    pg.evaluate("()=>{const c=document.querySelector('#aj-ultvez');c.click()}")
    ok(pg.evaluate("()=>PREF.ultVez===true"), "y se vuelve a poner")
    pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(300)

    print("Accesos directos")
    pg.goto(URL + "?ver=notas"); pg.wait_for_timeout(1200)
    ok(pg.evaluate("()=>$('#v-titulo').textContent") == "Notas" and "ver=" not in pg.url, "?ver=notas abre Notas (y se quita de la dirección)")
    pg.goto(URL + "?ver=seguir"); pg.wait_for_timeout(2500)
    ok(pg.evaluate("()=>!$('#lector').hidden||!($('#visor-pdf')||{hidden:true}).hidden"), "?ver=seguir abre el último libro")
    pg.goto(URL); pg.wait_for_timeout(1000)

    print("Oscuro")
    pg.emulate_media(color_scheme="dark"); pg.evaluate("()=>{PREF.tema='oscuro';guardaPref();aplicaTema()}"); pg.wait_for_timeout(400)
    pg.click("#pestanas [data-nav=inicio]"); pg.wait_for_timeout(600)
    axe(pg, "#biblio", "Inicio (oscuro)")
    pg.evaluate("id=>DB.get('libros',id).then(m=>{m.ultimo=%s;return DB.put('libros',m)})" % hace, ep["id"])
    pg.evaluate("id=>{location.hash='#leer/'+id}", ep["id"]); espera(pg, "()=>!!document.querySelector('#ultvez')", 15)
    axe(pg, "#ultvez", "«La última vez» (oscuro)")

    ok(not errores, f"sin errores de JavaScript {errores[:3]}")
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)))
raise SystemExit(1 if fallos else 0)
