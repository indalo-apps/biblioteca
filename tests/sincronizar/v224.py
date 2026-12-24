# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 2.24 (punto 5 de la auditoría técnica de la 2.19): el estado de la sincronización, partido en paquetes.
# Dos «dispositivos» contra un servidor local vacío:
#  · un servidor con el estado de antes (un solo documento) pasa a paquetes con el primer dispositivo de la 2.24, sin perder nada;
#    desde entonces, un dispositivo sin actualizar no puede guardar con la forma de antes;
#  · solo se sube y se baja el paquete que cambia; dos dispositivos con lo mismo escriben lo mismo (no se suben paquetes de más);
#  · más de lo que cabía antes (más de 1,9 MB comprimido) se sincroniza;
#  · «Recuperar lo perdido» lee las versiones partidas del historial; sin la copia local de los paquetes, se pide todo y no se pierde nada.
# Uso: como tests/sincronizar/nube.py (servidor local vacío en el puerto 8787).
import os, sys, json
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
NUBE = os.environ.get("NUBE", "http://127.0.0.1:8787")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
CLAVE = "una clave de prueba larga"
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
NMARCAS = "()=>DB.todos('marcas').then(m=>m.length)"
IDS = "()=>DB.todos('marcas').then(m=>m.map(x=>x.id).sort().join())"
SINC = "()=>nubeSincronizar(true).then(c=>!!c)"
def leer_puts(pg):
    # cabeceras de los PUT /partes (qué paquetes se suben)
    l = []
    def mira(rq):
        if rq.method == "PUT" and "/partes" in rq.url:
            b = rq.post_data_buffer; n = int.from_bytes(b[:4], "big"); l.append(json.loads(b[4:4 + n].decode()))
    pg.on("request", mira); return l
with sync_playwright() as p:
    br = p.chromium.launch()
    A = br.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    B = br.new_context(bypass_csp=True, viewport={"width": 1280, "height": 900}).new_page()
    for pg, n in ((A, "A"), (B, "B")):
        pg.on("pageerror", lambda e, n=n: ok(False, f"error de página en {n}: {e}"))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", EPUB); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    lib = A.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
    MK = """([lib,n,pre])=>DB.cambiarMarcas(Array.from({length:n},(_,i)=>({id:pre+i,libro:lib,cap:1,ini:i*20,fin:i*20+10,texto:'texto '+pre+i,color:'amarillo',nota:i%3?'':'nota '+i,fecha:Date.now(),incluir:true})),[])"""
    A.evaluate(MK, [lib, 30, "a"])
    putsA, putsB = leer_puts(A), leer_puts(B)

    print("  -- un servidor con el estado de antes pasa a paquetes --")
    tok = A.evaluate("()=>nubeToken(arguments[0])".replace("arguments[0]", json.dumps(CLAVE)))
    r = A.evaluate("""async([u,t])=>{let r=await fetch(u+'/info',{headers:{Authorization:'Bearer '+t,'X-Nueva':'1'}});
      const j=await datosCopia();r=await fetch(u+'/estado?v=0',{method:'PUT',headers:{Authorization:'Bearer '+t},body:JSON.stringify(j)});return r.status}""", [NUBE, tok])
    ok(r == 200, "un dispositivo «de antes» deja el estado de un solo documento en el servidor (v1)")
    A.evaluate("([u,t])=>{NUBE.conf={url:u,token:t,v:0,lc:1};nubeGuarda();store.set('bib.nube-url',u)}", [NUBE, tok])
    ok(A.evaluate(SINC), "A, con la 2.24, sincroniza")
    info = A.evaluate("()=>nubePide('/info').then(r=>r.json())")
    ok(info["partes"] and info["pv"] == 2 and info["v"] == 1, f"y el servidor queda partido (pv {info['pv']}, sigue a la v{info['v']} de antes)")
    ok(len(putsA) == 1 and len(putsA[0]["poner"]) >= 3, f"al partir se suben todos los paquetes ({[x['k'] for x in putsA[0]['poner']] if putsA else []})")
    ok(A.evaluate("()=>segLista().then(l=>l.some(c=>c.motivo==='antes'))"), "antes de partir se guarda una copia automática")
    st = A.evaluate("""async([u,t])=>{const r=await fetch(u+'/estado?v=1',{method:'PUT',headers:{Authorization:'Bearer '+t},body:'{}'});return [r.status,(await r.json()).error]}""", [NUBE, tok])
    ok(st == [410, "actualiza"], "desde entonces, un dispositivo sin actualizar no puede guardar con la forma de antes (410)")

    print("  -- otro dispositivo --")
    B.click("#b-ajustes"); B.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); B.wait_for_timeout(400); B.evaluate("u=>{document.querySelector('#n-url').value=u}", NUBE)
    B.fill("#n-clave", CLAVE); B.click("[data-x=n-conectar]")
    B.wait_for_function("()=>!NUBE.corre&&nubeConectada()", timeout=30000); B.wait_for_timeout(500); B.evaluate("()=>cerrarHoja(true)")
    ok(B.evaluate(NMARCAS) == 30 and B.evaluate(IDS) == A.evaluate(IDS), "B se conecta y recibe los 30 subrayados")
    # 3.24: la primera vez, cada dispositivo apunta que ya usa la huella nueva de la clave (una subida de «base»)
    B.evaluate(SINC); A.evaluate(SINC); B.evaluate(SINC)
    n0 = len(putsB)
    B.evaluate("()=>{NUBE.sucio=true}"); B.evaluate(SINC)
    ok(len(putsB) == n0, f"B tiene lo mismo que el servidor: aunque tenga «cambios», no sube ningún paquete ({putsB[n0:] if len(putsB) > n0 else 'ninguno'})")

    print("  -- solo viaja el paquete que cambia --")
    A.evaluate(MK, [lib, 1, "nueva"]); n0 = len(putsA); A.evaluate(SINC)
    k = A.evaluate("id=>npD(id)", lib)
    sub = [x["k"] for x in putsA[n0]["poner"]] if len(putsA) > n0 else []
    ok(sub == [k] and not putsA[n0]["quitar"], f"A añade un subrayado: sube solo el paquete de ese libro ({sub})")
    resp = []
    B.on("response", lambda r: resp.append(r) if "/partes?desde=" in r.url else None)
    B.evaluate(SINC)
    ok(B.evaluate(NMARCAS) == 31, "B lo recibe")
    if resp:
        u = resp[-1].body(); n = int.from_bytes(u[:4], "big"); cab = json.loads(u[4:4 + n].decode())
        ok(not cab["completo"] and [x["k"] for x in cab["partes"]] == [k], f"y B solo baja ese paquete ({[x['k'] for x in cab['partes']]})")
    else: ok(False, "B no pidió los paquetes")
    B.evaluate("()=>DB.todos('marcas').then(m=>DB.cambiarMarcas([],[m.find(x=>x.id==='a3').id]))"); B.evaluate(SINC); A.evaluate(SINC)
    ok(A.evaluate(NMARCAS) == 30 and "a3" not in A.evaluate(IDS), "un subrayado borrado en B desaparece en A")
    A.evaluate("id=>DB.get('libros',id).then(l=>{l.pos={cap:2,off:40};l.prog=33;return DB.put('libros',l)})", lib); n0 = len(putsA); A.evaluate(SINC)
    sub = [x["k"] for x in putsA[n0]["poner"]] if len(putsA) > n0 else []
    ok(sub == [k], f"pasar página sube solo la ficha del libro, sin su índice ({sub})")
    B.evaluate(SINC); ok(B.evaluate("id=>DB.get('libros',id).then(l=>l.pos&&l.pos.cap===2&&l.prog===33)", lib), "y B se pone en la misma página")

    print("  -- más de lo que cabía antes --")
    B.evaluate("""async lib=>{const pal=[];for(let i=0;i<4000;i++)pal.push(Math.random().toString(36).slice(2,2+3+(i%6)));
      const fr=n=>Array.from({length:n},()=>pal[Math.floor(Math.random()*pal.length)]).join(' ');
      const l=[];for(let i=0;i<14000;i++)l.push({id:'g'+i,libro:i%5?'f'+(i%300).toString(16).padStart(3,'0'):lib,cap:i%5,ini:i,fin:i+9,texto:fr(45),color:'azul',nota:i%4?'':fr(20),fecha:Date.now(),incluir:true});
      await DB.cambiarMarcas(l,[])}""", lib)
    gz = B.evaluate("async()=>(await nubeComprime(JSON.stringify(await datosCopia()))).length")
    ok(gz > 1_900_000, f"el estado de B, comprimido de una vez, ocupa {gz/1e6:.1f} MB (antes el tope era 1,9 MB)")
    ok(B.evaluate(SINC) and not B.evaluate("()=>store.get('bib.nube-fallo',null)"), "y se sincroniza sin error")
    A.evaluate(SINC); ok(A.evaluate(NMARCAS) == 14030, f"A recibe los 14.030 subrayados ({A.evaluate(NMARCAS)})")

    print("  -- historial y copia local de los paquetes --")
    vs = A.evaluate("()=>nubeHistorial()")
    ok(vs and vs[0].get("partes") == 1 and any(v["v"] == 1 and v["partes"] == 0 for v in vs), "el historial tiene las versiones partidas y la de antes")
    j = A.evaluate("v=>nubeEstadoDe(v).then(r=>({m:r.j.marcas.length,l:r.j.libros.length,app:r.j.app}))", vs[0]["v"])
    ok(j["m"] == 14030 and j["l"] >= 1 and j["app"] == "biblioteca", f"«Recuperar lo perdido» lee la última versión partida entera ({j})")
    j1 = A.evaluate("()=>nubeEstadoDe(1).then(r=>r.j.marcas.length)")
    ok(j1 == 30, "y la de antes de partir, también")
    if os.environ.get("DEPURA"):
        print(A.evaluate("""async()=>{const loc=npPartir(await datosCopia()),c=(await NPC.todo()).m,o=[];
          for(const [k,t] of loc){const s=c.get(k);if(s===t)continue;const A=JSON.parse(t),S=JSON.parse(s||'{}');
            for(const id of Object.keys(A.libros||A)){const x=(A.libros||A)[id],y=((S.libros||S)||{})[id]||{};for(const q of new Set([...Object.keys(x),...Object.keys(y)]))if(JSON.stringify(x[q])!==JSON.stringify(y[q]))o.push(k+' '+id.slice(0,6)+' '+q+': '+JSON.stringify(x[q]).slice(0,80)+' | '+JSON.stringify(y[q]).slice(0,80))}
            if(JSON.stringify(A.marcas)!==JSON.stringify(S.marcas))o.push(k+' marcas distintas')}return o}"""))
    A.evaluate("()=>NPC.vacia()"); n0 = len(putsA); A.evaluate("()=>{NUBE.sucio=true}")
    s1 = A.evaluate(SINC); nm = A.evaluate(NMARCAS)
    ok(s1 and nm == 14030 and len(putsA) == n0, f"sin la copia local de los paquetes: lo pide todo, no pierde nada y no sube nada ({nm}; subidos: {[ [x['k'] for x in q['poner']] for q in putsA[n0:]]})")
    br.close()
print("\nTODO BIEN" if not fallos else f"\nFALLAN {len(fallos)}: " + "; ".join(fallos)); sys.exit(1 if fallos else 0)
