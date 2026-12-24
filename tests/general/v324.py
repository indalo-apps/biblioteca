# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.24 (auditoría de la 3.23.3), sin servidor: colecciones, en vivo, deshacer, recolorear, conexión cortada, dos ventanas,
# sin sitio, archivo perdido, objetivo, copia en partes, EPUB difíciles (DRM, Latin-1, UTF-16, guiones blandos, tablas, fórmulas),
# cuadrícula a tandas, textos, un solo aviso, colores por claridad y Notas con el párrafo al lado.
#   python3 -m http.server 8123 &   y   python3 tests/general/v324.py
import os, sys, zipfile, tempfile, json
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/"); AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
D = tempfile.mkdtemp(); EP = "tests/datos/prueba.epub"; fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m, flush=True)
    if not c: fallos.append(m)
def mk(nom, caps, enc="utf-8", extra=None):
    z = zipfile.ZipFile(f"{D}/{nom}.epub", "w", zipfile.ZIP_DEFLATED); z.writestr("mimetype", "application/epub+zip")
    z.writestr("META-INF/container.xml", '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    n = range(len(caps))
    z.writestr("c.opf", f'<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>{nom}</dc:title><dc:creator>Ana Prueba</dc:creator><dc:language>es</dc:language></metadata><manifest>' + "".join(f'<item id="c{i}" href="c{i}.xhtml" media-type="application/xhtml+xml"/>' for i in n) + '</manifest><spine>' + "".join(f'<itemref idref="c{i}"/>' for i in n) + '</spine></package>')
    for i, c in enumerate(caps):
        t = c if isinstance(c, bytes) else f'<?xml version="1.0" encoding="{enc}"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body>{c}</body></html>'.encode(enc)
        z.writestr(f"c{i}.xhtml", t)
    for k, v in (extra or {}).items(): z.writestr(k, v)
    z.close()
P = "<p>" + "La luz de la tarde entraba por la ventana y dibujaba un rectángulo dorado. " * 6 + "</p>"
mk("blandos", ["<h1>Uno</h1><p>El de\u00adre\u00adcho ci\u00advil regula la responsa\u00adbilidad entre particulares.</p>" + P * 12])
mk("latin", ["<h1>Capítulo</h1><p>Año, corazón y ñandú.</p>" + P * 3], "iso-8859-1")
mk("utf16", ["<h1>Capítulo</h1><p>Año, corazón y ñandú.</p>" + P * 3], "utf-16")
def enc(alg, uri): return f'<?xml version="1.0"?><encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><EncryptedData xmlns="http://www.w3.org/2001/04/xmlenc#"><EncryptionMethod Algorithm="{alg}"/><CipherData><CipherReference URI="{uri}"/></CipherData></EncryptedData></encryption>'
mk("drm", [os.urandom(5000)], extra={"META-INF/encryption.xml": enc("http://www.w3.org/2001/04/xmlenc#aes128-cbc", "c0.xhtml")})
mk("letras", ["<h1>Uno</h1>" + P * 3], extra={"META-INF/encryption.xml": enc("http://www.idpf.org/2008/embedding", "f.otf")})
mk("mates", ['<h1>Uno</h1><p>La ecuación <math xmlns="http://www.w3.org/1998/Math/MathML"><msup><mi>x</mi><mn>2</mn></msup><mo>=</mo><mfrac><mn>1</mn><mn>4</mn></mfrac></math> es simple.</p><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"><script>window.MAL=1</script><text x="5" y="20">Esquema</text><rect width="50" height="20"/></svg>' + P * 3])
mk("tabla", ["<h1>Tabla</h1><table>" + "".join("<tr>" + "".join(f"<td>Columna{c}larguísima</td>" for c in range(9)) + "</tr>" for _ in range(5)) + "</table>" + P * 14])
def nuevo(b, vp=(393, 852), movil=True, ctx=None):
    c = ctx or b.new_context(bypass_csp=True, viewport={"width": vp[0], "height": vp[1]}, is_mobile=movil, has_touch=movil, locale="es-ES")
    c.add_init_script("window.__dbs=[];const o=IDBFactory.prototype.open;IDBFactory.prototype.open=function(...a){const r=o.apply(this,a);r.addEventListener('success',()=>__dbs.push(r.result));return r}")
    pg = c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); pg.goto(URL); pg.wait_for_timeout(800)
    pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.visto-ayuda',1)}"); return c, pg
def mete(pg, f):
    n = pg.evaluate("LIBROS.length"); pg.set_input_files("#f-libro", f); pg.wait_for_function("n=>LIBROS.length>n", arg=n, timeout=15000); pg.wait_for_timeout(400)
def lee(pg, i, cap=None):
    pg.evaluate("i=>{location.hash='#leer/'+i}", i); pg.wait_for_function("i=>L&&L.id===i&&lector&&lector.tok&&!lector.cargando", arg=i, timeout=15000); pg.wait_for_timeout(300)
    if cap is not None: pg.evaluate("async c=>{await irA(c,0,true)}", cap); pg.wait_for_timeout(300)
SUB = "async([a,b,c])=>{const f=lector.tok;await aplicarMarca(lector.cap,f.s[a],f.e[b],c)}"
with sync_playwright() as p:
    b = p.chromium.launch()
    print("== datos"); c, pg = nuevo(b); mete(pg, EP); i = pg.evaluate("LIBROS[0].id")
    r = pg.evaluate("""async i=>{const g=async()=>(await DB.get('libros',i)).colecciones.slice().sort().join();const pon=async l=>{const m=await DB.get('libros',i);m.colecciones=l;await DB.put('libros',m);await sleep(3)};
      ['Derecho','Arte'].forEach(colAlta);await pon(['Derecho']);const viejo=JSON.parse(JSON.stringify(await datosCopia()));await pon([]);await fusionarDatos(viejo);const a=await g();
      const mio=JSON.parse(JSON.stringify(await datosCopia()));await pon(['Arte']);const otro=JSON.parse(JSON.stringify(mio));otro.libros[0].colecciones=['Derecho'];otro.libros[0].colM={Derecho:Date.now()+5};await fusionarDatos(otro);const d=await g();
      const leg=JSON.parse(JSON.stringify(viejo));delete leg.libros[0].colM;await pon([]);await fusionarDatos(leg);const e=await g();return [a,d,e]}""", i)
    ok(r[0] == "", f"1 · un libro quitado de una colección no vuelve al fusionar ({r[0]!r})"); ok(r[1] == "Arte,Derecho", f"1 · lo añadido a la vez en dos sitios se suma ({r[1]})"); ok(r[2] == "", "1 · tampoco vuelve con una copia de una versión anterior")
    ok(pg.evaluate("()=>{store.set('bib.objetivo',{min:5,libros:5,t:1});return datosCopia().then(async j=>{j.objetivo={min:45,libros:30,t:2};await fusionarDatos(j);return store.get('bib.objetivo').min})}") == 45, "10 · el objetivo de lectura más reciente gana")
    lee(pg, i, 1)
    r = pg.evaluate("""async i=>{const j=JSON.parse(JSON.stringify(await datosCopia())),f=lector.tok,n=()=>document.querySelectorAll('#lt-cols .hm-rosa').length;
      j.marcas.push({id:'mrem',libro:i,cap:1,ini:f.s[5],fin:f.e[12],texto:lector.sacar(f.s[5],f.e[12]),color:'rosa',nota:'',fecha:Date.now(),mod:Date.now(),incluir:true});await fusionarDatos(j);const a=n();
      const k=JSON.parse(JSON.stringify(await datosCopia()));k.marcas=[];k.borradas={mrem:Date.now()+1000};await fusionarDatos(k);return [a,n()]}""", i)
    ok(r[0] > 0 and r[1] == 0, f"3 · lo que llega (y lo que se borra) en otro dispositivo se ve al momento ({r})")
    r = pg.evaluate("""async i=>{store.set('bib.borradas',{});const f=lector.tok;await aplicarMarca(1,f.s[20],f.e[25],'amarillo');const j=JSON.parse(JSON.stringify(await datosCopia()));
      j.marcas.push({id:'mrem2',libro:i,cap:1,ini:f.s[5],fin:f.e[12],texto:lector.sacar(f.s[5],f.e[12]),color:'rosa',nota:'n',fecha:Date.now(),mod:Date.now(),incluir:true});
      await fusionarDatos(j);await restaurar.ult?.();[...document.querySelectorAll('#toast .toast-act')].forEach(b=>b.click());await sleep(500);return (await DB.crudo('marcas')).map(m=>m.id)}""", i)
    ok(r == ["mrem2"], f"4 · «Deshacer» quita lo mío y deja lo del otro dispositivo ({r})")
    r = pg.evaluate("""async()=>{await fijarMarcas(1,[]);const f=lector.tok;await aplicarMarca(1,f.s[12],f.e[20],'amarillo');let l=MARC.get(1).map(m=>({...m,nota:'mi nota',etiq:['clave'],fija:true}));const id=l[0].id;await fijarMarcas(1,l);lector.setMarcas(l);
      await aplicarMarca(1,f.s[12],f.e[22],'verde');const m=MARC.get(1);const x=[m.length,m[0].id===id,m[0].nota,(m[0].etiq||[])[0],m[0].fija,m[0].color];document.querySelector('#toast .toast-act').click();await sleep(400);const y=MARC.get(1)[0];
      await aplicarMarca(1,f.s[14],f.e[16],'azul');return {x,y:[y.color,y.nota,MARC.get(1).length]}}""")
    ok(r["x"] == [1, True, "mi nota", "clave", True, "verde"], f"5 · encima con otro color: conserva nota, etiquetas y esencial ({r['x']})"); ok(r["y"] == ["amarillo", "mi nota", 3], f"5 · y se puede deshacer; un trozo de dentro lo sigue partiendo ({r['y']})")
    ok(pg.inner_text("#toast .toast-nom") == " · Dato" or "Dato" in pg.inner_text("#toast .toast-nom"), "22 · el aviso dice el nombre del color")
    pg.click("#toast [data-tc=rosa]"); pg.wait_for_timeout(300); ok("Duda" in pg.inner_text("#toast .toast-nom"), "22 · y cambia al tocar otro")
    r = pg.evaluate("""async()=>{await fijarMarcas(1,[]);__dbs.forEach(d=>d.close());const f=lector.tok;await aplicarMarca(1,f.s[40],f.e[45],'verde');const t=document.querySelector('#toast').textContent;await lector.sig();guardarPos(true);await sleep(400);
      return [t.includes('Subrayado guardado'),(await DB.crudo('marcas')).length,(await DB.get('libros',L.id)).pos.off===L.pos.off,(await PAPEL.todas()).length>=0,(await segLista()).length>=0]}""")
    ok(r == [True, 1, True, True, True], f"6 · con la conexión cortada, se recupera sola ({r})")
    r = pg.evaluate("""async()=>{let k=0;for(const n of [1e6,1e4,100,1]){try{for(;;)localStorage.setItem('zz'+(k++),'x'.repeat(n))}catch(e){}};const a=store.set('bib.vocab',[{id:'v:'+'y'.repeat(500)}]);await sleep(120);const v=[a,document.querySelector('#toast').textContent.includes('No queda sitio'),!document.querySelector('#aviso-guardado').hidden];
      for(let i=0;i<k;i++)localStorage.removeItem('zz'+i);const s='x'.repeat(4000);localStorage.setItem('bib.ln-lista',JSON.stringify(s));for(const n of [1e6,1e4,100,1]){try{for(;;)localStorage.setItem('zz'+(k++),'x'.repeat(n))}catch(e){}};const b=store.set('bib.vocab',[{id:'v:'+'y'.repeat(500)}]);for(let i=0;i<k;i++)localStorage.removeItem('zz'+i);document.querySelector('#aviso-guardado').hidden=true;store.set('bib.vocab',[]);return [...v,b]}""")
    ok(r == [False, True, True, True], f"8 · sin sitio: avisa, y antes tira lo que sabe rehacer ({r})")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(700)
    pg.evaluate("i=>DB.del('archivos',i)", i); pg.evaluate("i=>{location.hash='#leer/'+i}", i); pg.wait_for_timeout(1200)
    ok("su archivo no está en este dispositivo" in pg.inner_text("#sheet"), "9 · si falta el archivo, sale la hoja para ponerlo")
    pg.evaluate("()=>cerrarHoja(true)"); pg.set_input_files("#f-libro", EP); pg.wait_for_timeout(1500); ok(pg.evaluate("async i=>!!(await DB.get('archivos',i))&&!(await DB.get('libros',i)).sinArchivo", i), "9 · y añadirlo otra vez lo arregla")
    r = pg.evaluate("""async i=>{await DB.parche(i,m=>{m.terminado=Date.now()});await abrirCuaderno(i,null,{cierre:true});await sleep(300);const f=document.querySelector('#cua-fin'),c=()=>f.dispatchEvent(new Event('change',{bubbles:true}));f.value='2026-01-15';c();c();document.querySelector('[data-cv="4"]').click();await sleep(500);cerrarHoja(true);await sleep(200);const m=await DB.get('libros',i);return [new Date(m.terminado).getMonth(),m.cua.v]}""", i)
    ok(r == [0, 4], f"ficha de cierre: dos cambios muy seguidos no se pisan ({r})")
    r = pg.evaluate("()=>{COPIA_PARTE.v=1000;return exportarCopia(true).then(()=>document.querySelector('#sheet').innerText)}"); ok("Copia" in r or r == "", "11 · con un libro no se parte")
    pg.evaluate("()=>{cerrarHoja(true);COPIA_PARTE.v=0}")
    ok(not pg.errs, f"sin errores ({pg.errs})"); c.close()

    print("== dos ventanas"); c, A = nuevo(b, (1280, 800), False); mete(A, EP); i = A.evaluate("LIBROS[0].id"); _, B = nuevo(b, ctx=c)
    for q in (A, B): q.bring_to_front(); lee(q, i, 1); q.wait_for_timeout(900)
    A.bring_to_front(); A.evaluate("()=>alternarMarcador()"); A.wait_for_timeout(500); B.bring_to_front(); ok(B.evaluate("()=>L.marcadores.length") == 1, "7 · el marcador puesto en una ventana llega a la otra")
    B.evaluate("()=>lector.sig()"); B.wait_for_timeout(1200); ok(A.evaluate("async i=>(await DB.get('libros',i)).marcadores.length", i) == 1, "7 · y no se pierde al pasar página en la otra")
    A.evaluate(SUB, [12, 20, "amarillo"]); A.wait_for_timeout(300); B.evaluate("async()=>{await irA(1,0,true)}"); B.evaluate(SUB, [14, 24, "verde"]); B.wait_for_timeout(300)
    r = B.evaluate("async()=>(await DB.crudo('marcas')).sort((a,b)=>a.ini-b.ini).map(m=>[m.ini,m.fin])"); ok(len(r) == 2 and r[0][1] <= r[1][0], f"7 · los subrayados de las dos no quedan uno encima de otro ({r})")
    B.evaluate("()=>alternarMarcador()"); B.wait_for_timeout(300); n = B.evaluate("async i=>(await DB.get('libros',i)).marcadores.length", i); B.evaluate("()=>alternarMarcador()"); B.wait_for_timeout(300); ok(n != B.evaluate("async i=>(await DB.get('libros',i)).marcadores.length", i), "7 · poner y quitar un marcador sigue funcionando")
    ok(not A.errs + B.errs, f"sin errores ({A.errs + B.errs})"); c.close()

    print("== EPUB difíciles"); c, pg = nuevo(b)
    pg.set_input_files("#f-libro", f"{D}/drm.epub"); pg.wait_for_timeout(1200); ok("DRM" in pg.inner_text("#sheet") and pg.evaluate("LIBROS.length") == 0, "12 · un libro con DRM no entra y se dice por qué"); pg.evaluate("()=>cerrarHoja(true)")
    for n in ["letras", "latin", "utf16", "blandos", "mates", "tabla"]: mete(pg, f"{D}/{n}.epub")
    ids = pg.evaluate("()=>Object.fromEntries(LIBROS.map(l=>[l.titulo,l.id]))"); ok("letras" in ids, "12 · los que solo protegen sus letras sí entran")
    for n in ["latin", "utf16"]: lee(pg, ids[n]); ok("Año, corazón y ñandú" in pg.evaluate("()=>lector.texto()"), f"13 · {n}: se lee con sus tildes")
    ok(pg.evaluate("""()=>{const t=lector.texto(),a=t.indexOf('Año, corazón');const bueno=t.slice(a,a+20),roto=bueno.replace(/[^\\x20-\\x7e]./g,'\\uFFFD');lector.setMarcas([{id:'r',ini:a+7,fin:a+20,texto:roto,color:'verde'}]);const m=lector.marcas[0];return m._i!=null&&Math.abs(m._i-a)<3}"""), "13 · un subrayado guardado con letras rotas encuentra su sitio")
    lee(pg, ids["blandos"])
    r = pg.evaluate("""async()=>{abrirBuscar();const h=document.querySelector('#sheet .sheet');await buscar(h,'derecho civil');const a=BUSQ.res.length,q=BUSQ.res[0];await buscar(h,'ventana');const n=BUSQ.res.length;cerrarHoja(true);const t=lector.texto(),i=t.indexOf('de\\u00ad');await aplicarMarca(0,i,i+18,'amarillo');const m=MARC.get(0)[0];lector.setMarcas(MARC.get(0));return [a,n>5,q.ini===i,m.texto,lector.marcas[0]._i===m.ini]}""")
    ok(r[0] == 1 and r[1] and r[2] and "\u00ad" not in r[3] and r[3].startswith("derecho civil") and r[4], f"14 · con guiones blandos se busca y se subraya sin ellos ({r})")
    ok(pg.evaluate("""async i=>{await DB.cambiarMarcas([{id:'vieja',libro:i,cap:0,ini:0,fin:3,texto:'de\\u00adre\\u00adcho',color:'verde',fecha:1}],[]);store.set('bib.blandos-v',0);await migrarBlandos();return (await DB.get('marcas','vieja')).texto}""", ids["blandos"]) == "derecho", "14 · los subrayados de antes se limpian")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500); pg.evaluate("()=>irVista('buscar')"); pg.fill("#b-buscar", "derecho civil"); pg.wait_for_function("()=>BT.ult&&BT.ult.q==='derecho civil'", timeout=15000); ok(pg.locator("#bt-texto .bt-libro").count() == 1, "14 · también en «Dentro de los libros»")
    lee(pg, ids["mates"]); r = pg.evaluate("()=>({t:lector.texto().includes('x2=14'),m:!!document.querySelector('#lt-cols math mfrac'),s:[...document.querySelectorAll('#lt-cols img.svg')].map(i=>[i.alt,i.naturalWidth>0]),mal:window.MAL||0})")
    ok(r == {"t": True, "m": True, "s": [["Esquema", True]], "mal": 0}, f"16 · fórmulas con su forma y dibujos como imagen, con el mismo texto ({r})")
    lee(pg, ids["tabla"]); r = pg.evaluate("()=>{const t=document.querySelector('#lt-cols table'),n=lector.npag;return [t.classList.contains('ancha'),t.getBoundingClientRect().width<=lector.W+1,lector.col(3),n]}"); ok(r[0] and r[1] and r[2] == 0, f"15 · la tabla ancha no se sale de la página ({r})")
    q = pg.evaluate("()=>{const r=document.querySelector('#lt-cols table').getBoundingClientRect();return [innerWidth/2,r.top+30]}"); pg.touchscreen.tap(*q); pg.wait_for_timeout(600)
    ok(pg.evaluate("()=>{const v=document.querySelector('.tabla-v');return !!v&&v.scrollWidth>v.clientWidth+50}"), "15 · al tocarla se ve entera, deslizando")
    if os.path.exists(AXE):
        pg.add_script_tag(path=AXE); v = pg.evaluate("()=>axe.run(document).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))"); ok(not v, f"axe sin avisos en la hoja de la tabla {v}")
    pg.evaluate("()=>cerrarHoja(true)"); r = pg.evaluate("async()=>{const n=lector.npag,o=[];for(let i=0;i<n;i++){lector.pag=i;lector.mover(false);o.push(lector.offActual())}return o.every((x,i)=>!i||x>o[i-1])}"); ok(r, "15 · la posición avanza en cada página")
    r = pg.evaluate("async()=>{COPIA_PARTE.v=3000;const j=await datosCopia(),t=await copiaTrozos(j.libros);await exportarCopia(true);const n=document.querySelectorAll('[data-parte]').length;const z=await JSZip.loadAsync(await copiaZip(j,new Set(t[1].ids)));cerrarHoja(true);COPIA_PARTE.v=0;return [t.length>1,n===t.length+1,Object.keys(z.files).filter(x=>/^libros\\/./.test(x)).length===t[1].ids.length,!!z.file('biblioteca.json')]}"); ok(r == [True] * 4, f"11 · la copia grande sale en partes ({r})")
    ok(not pg.errs, f"sin errores ({pg.errs})")

    print("== textos y avisos"); pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
    r = pg.evaluate("""()=>{NUBE.conf={url:'http://localhost:1',token:'a'.repeat(64),v:1,lc:1};const g=()=>nubeAjustesHTML();LN.llave=null;const a=g();LN.llave={};const x=g();NUBE.conf=null;LN.llave=null;return [/no se suben/i.test(a+x),x.includes('están en «Libros en tu nube»'),a.includes('Libros en tu nube')]}"""); ok(r == [False, True, True], f"19 · Sincronizar ya no dice que los libros no se suben ({r})")
    pg.evaluate("()=>{abrirAjustes();document.querySelector('[data-x=privacidad]').click()}"); t = pg.inner_text("#sheet"); ok(all(x in t for x in ["Buscar en Google", "Imágenes", "Mapa", "WordReference", "Diccionario jurídico"]) and "Nada más de ese subrayado" not in t, "20 · Privacidad nombra todas las consultas"); pg.evaluate("()=>cerrarHoja(true)")
    r = pg.evaluate("""async()=>{store.set('bib.inst-oculto',0);irVista('inicio');const n=()=>['aviso-nube','aviso-arch','aviso-inst','aviso-copia'].filter(i=>{const e=document.getElementById(i);return !e.hidden&&e.firstElementChild&&e.offsetHeight});
      document.getElementById('aviso-copia').innerHTML='<div class=aviso>c</div>';document.getElementById('aviso-arch').innerHTML='<div class=aviso>a</div>';await sleep(50);const a=n();document.getElementById('aviso-copia').innerHTML='';await sleep(50);const b=n();irVista('notas');await sleep(50);const c=n();irVista('todo');await sleep(50);const d=n();document.getElementById('aviso-arch').innerHTML='';store.set('bib.inst-oculto',1);return [a,b,c,d]}"""); ok(r == [["aviso-copia"], ["aviso-arch"], [], ["aviso-arch"]], f"21 · un solo aviso cada vez, y ninguno en Notas ({r})")
    r = pg.evaluate("""()=>{const s=normSub(PREF.lector.sub);s.cols={...COLS_CLARIDAD};subColores(s);const L=h=>{const n=parseInt(h.slice(1),16),f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return 116*Math.cbrt(.2126*f(n>>16&255)+.7152*f(n>>8&255)+.0722*f(n&255))-16};
      const o=['amarillo','rosa','verde','azul'].map(k=>L(COLORES.find(c=>c.id===k).css)),pdf=COLORES[0].fondo;subColores(normSub(null));return [o.map(Math.round),o.every((x,i)=>!i||o[i-1]-x>=10),pdf!==COLORES[0].fondo]}"""); ok(r[1] and r[2], f"22 · «Colores por claridad», separados (y también en PDF) ({r[0]})")
    c.close()

    print("== muchos libros y Notas en pantalla ancha"); c, pg = nuevo(b, (1440, 900), False); mete(pg, EP)
    pg.evaluate("""async()=>{const l=(await DB.crudo('libros'))[0],d=__dbs.find(x=>x.name==='biblioteca'),t=d.transaction(['libros','marcas'],'readwrite');for(let i=0;i<400;i++)t.objectStore('libros').put({...l,id:'z'+i,titulo:'Libro '+i,ultimo:1e12-i,colecciones:[]});
      for(let i=0;i<30;i++)t.objectStore('marcas').put({id:'k'+i,libro:l.id,cap:1,ini:i*40,fin:i*40+30,texto:'x',color:'verde',fecha:Date.now(),nota:i?'':'Mi nota',incluir:true});await new Promise(o=>t.oncomplete=o);DB.olvidaMarcas();await renderBiblio()}""")
    r = pg.evaluate("async()=>{irVista('todo');const a=document.querySelectorAll('#estante .lib').length;await sleep(1500);const l=[...document.querySelectorAll('#estante .lib')].map(e=>e.dataset.id);return [a,l.length,new Set(l).size]}"); ok(r[0] < 100 and r[1] == r[2] == 401, f"18 · la cuadrícula sale al momento y se completa a tandas ({r})")
    r = pg.evaluate("async()=>{irVista('todo');await sleep(3);irVista('para-leer');await sleep(400);return document.querySelectorAll('#estante .lib').length}"); ok(r == 0, "18 · al cambiar de sección a medias no se mezclan")
    pg.evaluate("()=>irVista('notas')"); pg.wait_for_function("()=>document.querySelector('#ng-lado .par-t,#ng-lado .hint')", timeout=8000); pg.wait_for_timeout(400)
    r = pg.evaluate("()=>{const a=document.querySelector('.ng-lado').getBoundingClientRect(),l=document.querySelector('.nt-l').getBoundingClientRect();return [a.left>=l.right,a.right<=innerWidth,document.querySelector('#ng-lado').innerText.includes('Mi nota'),document.documentElement.scrollWidth<=innerWidth]}"); ok(r == [True] * 4, f"23 · el párrafo, al lado de la lista ({r})")
    pg.hover('.nt.ng[data-id=k3]'); pg.wait_for_timeout(700); ok(pg.evaluate("()=>document.querySelector('#ng-lado').dataset.id") == "k3", "23 · y cambia con el ratón")
    if os.path.exists(AXE):
        pg.add_script_tag(path=AXE); v = pg.evaluate("()=>axe.run(document).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))"); ok(not v, f"axe sin avisos en Notas {v}")
    r = pg.evaluate("async()=>{const j=await datosCopia(),a=npPartir(j),b=await npPartirA(j);return a.size===b.size&&[...a].every(([k,t])=>b.get(k)===t)}"); ok(r, "17 · los paquetes hechos a ratos son iguales")
    ok(not pg.errs, f"sin errores ({pg.errs})"); c.close(); b.close()
print("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)); sys.exit(1 if fallos else 0)
