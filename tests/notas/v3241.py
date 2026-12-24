# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.24.1 (puntos 1 a 5 de la auditoría de la 3.24): cuadernos y Wikipedia se fusionan elemento a elemento; un subrayado
# alargado o repintado sigue con su fecha, su orden y su sitio en el resumen; la nota que se escribe se guarda antes de repintar
# (Notas, panel del libro y cuadernos); «Todos» y pregunta al borrar muchos.
#   python3 -m http.server 8123 &   y   python3 tests/notas/v3241.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/"); EP = "tests/datos/prueba.epub"; fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m, flush=True)
    if not c: fallos.append(m)
def nuevo(b, vp=(393, 852), movil=True):
    c = b.new_context(bypass_csp=True, viewport={"width": vp[0], "height": vp[1]}, is_mobile=movil, has_touch=movil, locale="es-ES")
    pg = c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); pg.goto(URL); pg.wait_for_timeout(800)
    pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.visto-ayuda',1)}"); return c, pg
def mete(pg, f):
    n = pg.evaluate("LIBROS.length"); pg.set_input_files("#f-libro", f); pg.wait_for_function("n=>LIBROS.length>n", arg=n, timeout=15000); pg.wait_for_timeout(400)
def lee(pg, i):
    pg.evaluate("i=>{location.hash='#leer/'+i}", i); pg.wait_for_function("i=>L&&L.id===i&&lector&&lector.tok&&!lector.cargando", arg=i, timeout=15000); pg.wait_for_timeout(300)
MARCAS = """async(n)=>{const id=LIBROS[0].id,ms=[];for(let i=0;i<n;i++)ms.push({id:'t'+i,libro:id,cap:1,ini:40*i,fin:40*i+20,texto:'Frase de prueba número '+i,color:'amarillo',fecha:Date.now()-i*1000,nota:''});await DB.cambiarMarcas(ms,[],true);await renderBiblio()}"""
with sync_playwright() as p:
    b = p.chromium.launch(); c, pg = nuevo(b)
    mete(pg, EP); lid = pg.evaluate("LIBROS[0].id")

    print("1 · Cuadernos: fusión elemento a elemento")
    r = pg.evaluate("""()=>{
      const it=(id,a,x)=>({k:'n',id,a,x}),t=Date.now();
      const base={id:'c1',t:'Tema',d:'',it:[it('i0',FUS_ERA-9e7,'base')],f:FUS_ERA-9e7,mod:t-60000};
      // iPad (aquí), sin conexión: añade A y escribe en «base»; el iPhone, después y sin haberlo recibido, añade B
      const ipad=JSON.parse(JSON.stringify(base));ipad.it[0]={...ipad.it[0],x:'base, con algo escrito en el iPad',u:t-30000};ipad.it.push(it('iA',t-30000,'del iPad'));ipad.mod=t-30000;
      const iphone=JSON.parse(JSON.stringify(base));iphone.it.push(it('iB',t-10000,'del iPhone'));iphone.mod=t-10000;
      store.set('bib.cuad',[ipad]);const n=cdFusiona([iphone],{});const a=cdTodos()[0];
      // y al revés, en el iPhone
      store.set('bib.cuad',[iphone]);cdFusiona([ipad],{});const z=cdTodos()[0];
      store.set('bib.cuad',[a]);const otra=cdFusiona([z],{});
      return {n,ids:a.it.map(x=>x.id),base:a.it[0].x,mod:a.mod>iphone.mod,igual:canonJ(a)===canonJ(z),otra}}""")
    ok(sorted(r["ids"]) == ["i0", "iA", "iB"], f"lo añadido en los dos dispositivos se conserva ({r['ids']})")
    ok("iPad" in r["base"], "lo escrito en el iPad no lo pisa el cambio posterior del iPhone")
    ok(r["mod"] and r["igual"] and r["otra"] == 0, f"los dos dispositivos acaban con lo mismo y no hay más que fusionar ({r})")
    r = pg.evaluate("""()=>{
      const t=Date.now(),it=(id,a,x)=>({k:'n',id,a,x});
      const base={id:'c2',t:'Otro',d:'',it:[it('j0',t-9e5,'uno'),it('j1',t-9e5,'dos')],f:t-9e5,mod:t-60000};
      // aquí se quita «dos» (queda apuntado); llega después un cambio del otro, que aún lo tiene
      store.set('bib.cuad',[base]);cdAbrirDesde&&0;
      const aqui=JSON.parse(JSON.stringify(base));aqui.it=aqui.it.filter(x=>x.id!=='j1');aqui.q={j1:t-30000};aqui.mod=t-30000;
      const otro=JSON.parse(JSON.stringify(base));otro.t='Otro título';otro.tu=t-10000;otro.mod=t-10000;
      store.set('bib.cuad',[aqui]);cdFusiona([otro],{});const a=cdTodos()[0];
      // un dispositivo que llevaba meses sin abrirse trae un elemento viejo que aquí ya no está (quitado antes de apuntar lo quitado)
      const viejo=JSON.parse(JSON.stringify(a));viejo.it.push(it('jv',FUS_ERA-9e8,'quitado hace meses'));viejo.mod=a.mod-5e5;delete viejo.q;
      cdFusiona([viejo],{});const b=cdTodos()[0];
      return {ids:a.it.map(x=>x.id),t:a.t,despues:b.it.map(x=>x.id)}}""")
    ok(r["ids"] == ["j0"] and r["t"] == "Otro título", f"lo quitado aquí no vuelve, y el título cambiado allí llega ({r['ids']}, {r['t']})")
    ok(r["despues"] == ["j0"], f"un dispositivo sin abrir desde hace meses no devuelve lo quitado ({r['despues']})")
    # con la app: quitar apunta, Deshacer lo recupera de verdad, y lo escrito se guarda antes de mover
    pg.evaluate("""()=>{const t=Date.now();store.set('bib.cuad',[{id:'c3',t:'De la app',d:'',it:[{k:'n',id:'n1',a:t,x:'primera'},{k:'n',id:'n2',a:t,x:'segunda'}],f:t,mod:t}]);cdAbrirDesde('c3')}""")
    pg.wait_for_selector("#cdx-n1"); pg.wait_for_timeout(300)
    pg.focus("#cdx-n1"); pg.keyboard.press("End"); pg.keyboard.type(" y lo último", delay=10)
    pg.evaluate("()=>document.querySelector('[data-iid=n1] [data-cdmov=\"1\"]').click()"); pg.wait_for_timeout(700)
    ok(pg.evaluate("document.querySelector('#cdx-n1').value") == "primera y lo último" and pg.evaluate("cdDe('c3').it.find(x=>x.id==='n1').x") == "primera y lo último", "cuaderno: lo escrito justo antes de mover se ve y se guarda")
    ok(pg.evaluate("cdDe('c3').it.find(x=>x.id==='n1').u>0"), "cada elemento apunta cuándo cambió")
    pg.evaluate("()=>document.querySelector('[data-iid=n2] [data-cdquita]').click()"); pg.wait_for_timeout(300)
    ok(pg.evaluate("(()=>{const c=cdDe('c3');return c.it.length===1&&c.q&&c.q.n2>0})()"), "quitar un elemento lo apunta en el cuaderno")
    pg.click("#toast button"); pg.wait_for_timeout(300)
    r = pg.evaluate("""()=>{const c=cdDe('c3'),sin=JSON.parse(JSON.stringify(c));sin.it=sin.it.filter(x=>x.id!=='n2');sin.q={n2:Date.now()-2000};sin.mod=c.mod-1000;
      cdFusiona([sin],{});const d=cdDe('c3');return [c.it.length,!(c.q&&c.q.n2),d.it.some(x=>x.id==='n2')]}""")
    ok(r == [2, True, True], f"Deshacer lo devuelve y sigue ahí aunque otro dispositivo lo diera por quitado ({r})")

    print("2 · Wikipedia: los subrayados de un artículo se fusionan uno a uno")
    r = pg.evaluate("""()=>{
      const t=Date.now(),w=(mod,refs,rq)=>({id:'w:es:kant',l:'es',t:'Kant',x:'Filósofo.',u:'https://es.wikipedia.org/wiki/Kant',fecha:t-9e5,mod,refs,...(rq?{rq}:{})});
      store.set('bib.wiki',[w(t-30000,[{libro:'a',mid:'m1',t:t-30000}])]);wkIdx=null;
      const n=wkFusiona([w(t-10000,[{libro:'b',mid:'m2',t:t-10000}])],{});const a=wkTodas()[0].refs.map(r=>r.mid).sort();
      // quitado aquí después: no vuelve aunque el otro aún lo tenga
      wkQuitaDeMarca('m1');const q=wkTodas()[0];wkFusiona([w(t-5000,[{libro:'a',mid:'m1',t:t-30000},{libro:'b',mid:'m2',t:t-10000}])],{});
      return {n,a,rq:!!(q.rq&&q.rq.m1),fin:wkTodas()[0].refs.map(r=>r.mid)}}""")
    ok(r["a"] == ["m1", "m2"], f"dos consultas del mismo artículo en dos dispositivos: se quedan las dos ({r['a']})")
    ok(r["rq"] and r["fin"] == ["m2"], f"un subrayado quitado del artículo no vuelve ({r['fin']})")

    print("3 · Un subrayado alargado o repintado sigue siendo el mismo")
    lee(pg, lid); pg.evaluate("()=>{lector.sig();lector.sig()}"); pg.wait_for_timeout(600); cap = pg.evaluate("lector.cap")
    r = pg.evaluate("""async(cap)=>{
      const ver=()=>(MARC.get(cap)||[]).map(m=>({ini:m.ini,fin:m.fin,color:m.color,nota:m.nota,anio:new Date(m.fecha).getFullYear(),incluir:m.incluir,textoRes:m.textoRes||'',ord:m.ord}));
      await aplicarMarca(cap,100,160,'amarillo',{silencio:true});
      const m=MARC.get(cap)[0],viejo={...m,fecha:new Date(2019,4,3).getTime(),nota:'nota de 2019',incluir:false,textoRes:'Cita retocada',ord:3};
      await DB.cambiarMarcas([viejo],[]);MARC.set(cap,[viejo]);
      await aplicarMarca(cap,viejo.ini,viejo.fin,'verde',{silencio:true});const repintado=ver();
      await aplicarMarca(cap,150,190,'verde',{silencio:true});const alargado=ver();
      await aplicarMarca(cap,400,440,'azul',{silencio:true});const otro=ver().find(x=>x.color==='azul');
      return {repintado,alargado,otro,hoy:new Date().getFullYear()}}""", cap)
    x = r["repintado"][0]
    ok(len(r["repintado"]) == 1 and x["color"] == "verde" and x["anio"] == 2019 and x["incluir"] is False and x["ord"] == 3 and x["textoRes"] == "Cita retocada" and x["nota"] == "nota de 2019", f"repintado de otro color: misma fecha, orden, resumen y cita retocada ({x})")
    x = r["alargado"][0]
    ok(x["anio"] == 2019 and x["incluir"] is False and x["ord"] == 3 and x["textoRes"] == "" and x["fin"] > 160, f"alargado: misma fecha y orden; la cita retocada se suelta porque el texto cambia ({x})")
    ok(r["otro"]["anio"] == r["hoy"] and r["otro"]["incluir"] is True, "un subrayado nuevo lleva la fecha de hoy")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(600)

    print("4 · La nota que se escribe se guarda antes de repintar")
    pg.evaluate(MARCAS, 30); pg.evaluate("()=>{NG.pest='res';irVista('notas')}"); pg.wait_for_selector("#estante .nt-l"); pg.wait_for_timeout(500)
    pg.evaluate("()=>document.querySelector('#estante [data-ngm]').click()"); pg.wait_for_timeout(300); mid = pg.evaluate("NG.abierto")
    pg.focus("#ng-nota"); pg.keyboard.type("Primera parte", delay=10); pg.wait_for_timeout(700); pg.keyboard.type(" y el final", delay=10)
    pg.evaluate("()=>document.querySelector('#estante [data-ngcol=azul]').click()"); pg.wait_for_timeout(500)
    ok(pg.evaluate("document.querySelector('#ng-nota').value") == "Primera parte y el final", "Notas: tras tocar un color, la nota sigue entera en pantalla")
    r = pg.evaluate("i=>DB.get('marcas',i).then(m=>[m.nota,m.color])", mid)
    ok(r == ["Primera parte y el final", "azul"], f"Notas: se guardan la nota entera y el color ({r})")
    pg.evaluate("()=>{NG.abierto=null;location.hash=''}")
    lee(pg, lid); pg.evaluate("()=>abrirPanel('notas')"); pg.wait_for_selector("#sheet [data-ntm]"); pg.wait_for_timeout(300)
    pg.evaluate("()=>document.querySelector('#sheet [data-ntm]').click()"); pg.wait_for_timeout(300); mid = pg.evaluate("NT.abierto")
    pg.focus("#nt-nota"); pg.keyboard.press("Control+a"); pg.keyboard.type("Del panel", delay=10); pg.wait_for_timeout(700); pg.keyboard.type(" hasta el final", delay=10)
    pg.evaluate("()=>document.querySelector('#sheet [data-ntcol=rosa]').click()"); pg.wait_for_timeout(500)
    r = pg.evaluate("i=>DB.get('marcas',i).then(m=>[m.nota,m.color])", mid)
    ok(pg.evaluate("document.querySelector('#nt-nota').value") == "Del panel hasta el final" and r == ["Del panel hasta el final", "rosa"], f"panel del libro: lo mismo ({r})")

    print("5 · «Todos» y pregunta al borrar muchos")
    pg.evaluate("()=>document.querySelector('#sheet [data-ntm]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("()=>{if(!document.querySelector('#sheet [data-ntsel]'))document.querySelector('#sheet [data-ntmas]').click()}"); pg.wait_for_timeout(200)
    pg.evaluate("()=>document.querySelector('#sheet [data-ntsel]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("()=>document.querySelector('#sheet [data-ntall]').click()"); pg.wait_for_timeout(200)
    n0 = pg.evaluate("NT.sel.size"); pg.evaluate("()=>document.querySelector('#sheet [data-ntbdel]').click()"); pg.wait_for_timeout(300)
    ok(n0 >= 20 and "Toca otra vez" in pg.evaluate("document.querySelector('#sheet [data-ntbdel]').textContent") and pg.evaluate("[...MARC.values()].flat().length") == n0, f"panel del libro: al borrar {n0}, el botón pregunta antes")
    pg.evaluate("()=>{cerrarHoja(true);location.hash=''}"); pg.wait_for_timeout(500)
    pg.evaluate("()=>{NG.pest='res';NG.max=10;irVista('notas')}"); pg.wait_for_selector("#estante .nt-l"); pg.wait_for_timeout(500)
    pg.evaluate("()=>document.querySelector('#estante [data-ngsel]').click()"); pg.wait_for_timeout(200)
    txt = pg.evaluate("document.querySelector('#estante [data-ngball]').textContent.replace(/\\s+/g,' ').trim()")
    ok(txt.startswith("Todos") and "se ven" not in txt, f"el botón dice «{txt}», no «Todos los que se ven»")
    pg.evaluate("()=>document.querySelector('#estante [data-ngball]').click()"); pg.wait_for_timeout(200); n = pg.evaluate("NG.sel.size")
    pg.evaluate("()=>document.querySelector('#estante [data-ngbdel]').click()"); pg.wait_for_timeout(400)
    ok(n >= 20 and pg.evaluate("!document.querySelector('#sheet').hidden&&/Borrar/.test(document.querySelector('#sh-t').textContent)") and pg.evaluate("NGD.length") == n, f"Notas: al borrar {n}, pregunta antes y no borra nada todavía")
    pg.evaluate("()=>document.querySelector('#sheet .xbtn').click()"); pg.wait_for_timeout(300)
    ok(pg.evaluate("NGD.length") == n and pg.evaluate("NG.sel.size") == n, "Cancelar no borra nada y deja los elegidos")
    pg.evaluate("()=>document.querySelector('#estante [data-ngbdel]').click()"); pg.wait_for_timeout(300)
    pg.evaluate("()=>document.querySelector('#sheet [data-si]').click()"); pg.wait_for_timeout(800)
    ok(pg.evaluate("NGD.length") == 0 and pg.evaluate("PAPEL.n") >= n, "al confirmar se borran y quedan en la Papelera")
    pg.click("#toast button"); pg.wait_for_selector("#estante .nt-l"); pg.wait_for_timeout(500)
    pg.evaluate("()=>{if(!NG.sel)document.querySelector('#estante [data-ngsel]').click()}"); pg.wait_for_timeout(200)
    pg.evaluate("()=>{[...document.querySelectorAll('#estante [data-ngk]')].slice(0,3).forEach(k=>k.click())}"); pg.wait_for_timeout(300)
    pg.evaluate("()=>document.querySelector('#estante [data-ngbdel]').click()"); pg.wait_for_timeout(600)
    ok(pg.evaluate("document.querySelector('#sheet').hidden") and pg.evaluate("NGD.length") == n - 3, "con pocos (3) no pregunta: borra y ofrece Deshacer, como antes")
    ok(not pg.errs, f"sin errores de JavaScript ({pg.errs[:3]})")
    b.close()
print("TODO BIEN" if not fallos else f"FALLOS: {len(fallos)}")
sys.exit(1 if fallos else 0)
