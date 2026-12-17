# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# 3.11: cuánto tarda la app con muchos libros (100, 1.000 y, si se pide, 5.000) y muchos subrayados, con la CPU ×4 más lenta
# (más o menos un iPhone). Mide abrir Inicio, Todo, Notas, Buscar en todo, Cuadernos (elegir subrayados) y Ajustes.
#   python3 -m http.server 8123 &   y   python3 tests/general/rendimiento.py            (100 y 1.000)
#   TAMANOS=100,1000,5000 python3 tests/general/rendimiento.py                         (también 5.000)
# Falla si algo pasa de los límites de LIMITE (en ms, para 1.000 libros), que dejan mucho margen: sirve para ver si algo empeora.
import os, json
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
PERFIL = os.environ.get("PERFIL", "")
TAM = [int(x) for x in os.environ.get("TAMANOS", "100,1000").split(",")]
LIMITE = {"inicio": 2500, "todo": 2500, "notas": 3500, "buscar": 3500, "elegir": 3500, "ajustes": 1500}
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)

PREP = """async([NL,NM])=>{const l=(await DB.todos('libros'))[0];
  const c=document.createElement('canvas');c.width=60;c.height=90;const x=c.getContext('2d');
  for(let i=0;i<NL;i++){x.fillStyle='hsl('+(i*37%360)+',50%,40%)';x.fillRect(0,0,60,90);
    const bl=await new Promise(o=>c.toBlob(o,'image/jpeg',.7));const id='z'+i;await PORT.poner(id,bl);
    await DB.put('libros',{...l,id,titulo:'Libro número '+i,autor:'Autora '+(i%97),portada:undefined,ed:undefined,ultimo:Date.now()-i*36e5,abierto:i%5===0,terminado:i%7===0?Date.now()-i*864e5:0,colecciones:i%4?[]:['Ensayo']});}
  const ms=[],cols=['amarillo','verde','azul','rosa','linea'];
  for(let i=0;i<NM;i++)ms.push({id:'m'+i,libro:'z'+(i%NL),cap:i%8,ini:i%5000,fin:i%5000+20,texto:(i%17?'una frase cualquiera del libro ':'la incertidumbre manda ')+i,color:cols[i%5],fecha:Date.now()-i*6e4,nota:i%9?'':'nota '+i,etiq:i%23?[]:['tema'+(i%4)]});
  for(let k=0;k<ms.length;k+=2000)await DB.cambiarMarcas(ms.slice(k,k+2000),[],true);
  store.set('bib.cuad',[{id:'c1',t:'Prueba',d:'',it:ms.slice(0,40).map((m,j)=>({k:'m',id:'i'+j,a:1,m:m.id,l:m.libro,cap:m.cap,ini:m.ini,fin:m.fin,x:m.texto,c:m.color,p:''})),f:1,mod:1}]);
  await PORT.carga?.();location.reload()}"""
MIDE = {
  "inicio": "async()=>{const t=performance.now();irVista('inicio');await new Promise(r=>setTimeout(r,0));await inicioExtras(document.querySelector('#inicio'));return performance.now()-t}",
  "todo": "async()=>{const t=performance.now();irVista('todo');await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));return performance.now()-t}",
  "notas": "async()=>{NG.pest='res';irVista('todo');document.querySelector('#estante').innerHTML='';const t=performance.now();irVista('notas');for(let i=0;i<400&&!document.querySelector('#estante .nt-l');i++)await new Promise(r=>setTimeout(r,10));return performance.now()-t}",
  "buscar": "async()=>{irVista('buscar');const q=document.getElementById('b-buscar');FILTRO.q='incertidumbre';q.value='incertidumbre';document.querySelector('#estante').innerHTML='';const t=performance.now();pintaEstante();for(let i=0;i<400&&!document.querySelector('#bt-t');i++)await new Promise(r=>setTimeout(r,10));return performance.now()-t}",
  "elegir": "async()=>{NG.pest='cua';CD.abierto='c1';irVista('notas');for(let i=0;i<400&&!document.querySelector('[data-cdadd=m]');i++)await new Promise(r=>setTimeout(r,10));const t=performance.now();document.querySelector('[data-cdadd=m]').click();for(let i=0;i<400&&!document.querySelector('#cde-lista li');i++)await new Promise(r=>setTimeout(r,10));const d=performance.now()-t;cerrarHoja(true);return d}",
  "ajustes": "async()=>{const t=performance.now();abrirAjustes();await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));const d=performance.now()-t;cerrarHoja(true);return d}",
}
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for n in TAM:
        print(f"-- {n} libros, {n*30} subrayados --")
        ctx = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True)
        pg = ctx.new_page(); errores = []; pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.copia-pospuesta',Date.now())}")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        try: pg.evaluate(PREP, [n, n * 30])
        except Exception: pass
        pg.wait_for_load_state("load"); pg.wait_for_function(f"()=>typeof LIBROS!=='undefined'&&LIBROS.length>={n}", timeout=240000); pg.wait_for_timeout(1500)
        cdp = ctx.new_cdp_session(pg); cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        r = {}
        for k, js in MIDE.items():
            pg.evaluate(js)   # la primera vez calienta (índices, texto sin tildes)
            pg.wait_for_timeout(300)
            r[k] = round(pg.evaluate(js))
            pg.wait_for_timeout(300)
        res[n] = r
        print("  " + "  ".join(f"{k}: {v} ms" for k, v in r.items()))
        if n == 1000:
            for k, v in r.items(): ok(v <= LIMITE[k], f"{k} con 1.000 libros: {v} ms (límite {LIMITE[k]})")
        ok(not errores, f"sin errores de JavaScript {errores[:2]}")
        ctx.close()
    b.close()
print(json.dumps(res))
print("\nTodo bien." if not fallos else f"\n{len(fallos)} FALLOS")
exit(1 if fallos else 0)
