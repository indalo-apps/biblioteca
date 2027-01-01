
import sys;from playwright.sync_api import sync_playwright
exec(open("tests/general/v323.py").read().split("with sync_playwright")[0])
with sync_playwright() as p:
  b=p.chromium.launch()
  for w,h in((390,844),(375,667)):
    pg=b.new_context(bypass_csp=True,viewport={"width":w,"height":h}).new_page();pg.goto("http://localhost:8123/");pg.wait_for_timeout(800);pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.visto-ayuda',1)}")
    pg.set_input_files("#f-libro","tests/datos/prueba.epub");pg.wait_for_function("()=>LIBROS.length>0");pg.wait_for_timeout(800);pg.evaluate(PREP);pg.wait_for_timeout(600)
    pg.evaluate("()=>irVista('inicio')");pg.wait_for_timeout(600)
    print(w,"ANCHO",pg.evaluate(ANCHO),pg.evaluate("()=>{const W=document.documentElement.clientWidth;return [W,document.documentElement.scrollWidth,...[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>W+.5&&!e.closest('.fila-h>*,.est-cal')).slice(0,14).map(e=>e.tagName+'.'+e.className+'#'+e.id+' '+e.getBoundingClientRect().right+' '+getComputedStyle(e).position)]}"))
    print("textos",pg.evaluate("()=>{const W=innerWidth,w=document.createTreeWalker(document.body,4),o=[];let n;while(n=w.nextNode()){const r=document.createRange();r.selectNodeContents(n);const b=r.getBoundingClientRect();if(b.right>W&&b.width&&!n.parentElement.closest('.fila-h'))o.push([n.data.slice(0,30),b.right])}return o.slice(0,9)}"),pg.evaluate("()=>{const r=[];for(const q of ['.fila-h','.ini-rep','.obj','#ini-extra','.ini-h','#pestanas']){document.querySelectorAll(q).forEach(e=>{const d=e.style.display;e.style.display='none';r.push([q,document.documentElement.scrollWidth-innerWidth]);e.style.display=d})}return r}"))
    pg.evaluate("()=>{PREF.fsApp='xg';aplicaTema();irVista('todo')}");pg.wait_for_timeout(300);print("titulo",pg.evaluate("()=>{const h=$('#v-titulo'),c=getComputedStyle(h);return [h.offsetHeight,c.lineHeight,c.fontFamily,h.offsetWidth]}"))
    pg.evaluate("()=>{PREF.fsApp='m';aplicaTema()}");pg.click(".lib-p");pg.wait_for_timeout(1500)
    print("letra",pg.evaluate("()=>{const p=(document.querySelector('#lt-cols p')||document.querySelector('#lt-cols')),cs=getComputedStyle(p),c=document.createElement('canvas').getContext('2d');const t='La lectura es a la mente lo que el ejercicio es al cuerpo, decía Addison, y conviene no olvidarlo.';c.font=cs.fontSize+' '+cs.fontFamily;const a=c.measureText(t).width/t.length,f=c.font;const s=document.createElement('span');s.textContent=t;s.style.whiteSpace='nowrap';s.style.position='absolute';p.append(s);const r=s.getBoundingClientRect().width/t.length;s.remove();return {canvas:a,real:r,app:lector.anchoLetra(),W:lector.W,f,fam:cs.fontFamily}}"))
