// Pruebas del servidor: en una terminal «npx wrangler dev --port 8787 --var PERMITIR_SUBIR:1» (2.38: sin esa variable no se suben libros), y en otra «node pruebas.mjs» (con un servidor local vacío).
const B="http://127.0.0.1:8787",crypto=globalThis.crypto;
const sha=async t=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,"0")).join("");
const tk=await sha("biblioteca·clave-de-prueba"),mala=await sha("otra");
const H=(t,x={})=>({Authorization:"Bearer "+t,Origin:"http://localhost:8123",...x});
let n=0,f=0;const ok=(c,m)=>{n++;if(!c)f++;console.log((c?"  ✓ ":"  ✗ ")+m)};
let r=await fetch(B+"/info",{headers:H(tk)});ok(r.status===401&&(await r.json()).error==="sin-clave","sin clave puesta: 401 sin-clave");
r=await fetch(B+"/info",{headers:H(tk,{"X-Nueva":"1"})});ok(r.status===200,"el primer dispositivo pone la clave");
let j=await r.json();ok(j.v===0&&j.libros.length===0,"estado vacío al empezar");
r=await fetch(B+"/info",{headers:H(mala,{"X-Nueva":"1"})});ok(r.status===401,"otra clave no entra, ni con X-Nueva");
r=await fetch(B+"/info",{headers:{Origin:"http://localhost:8123"}});ok(r.status===401,"sin clave no entra");
ok(r.headers.get("access-control-allow-origin")==="http://localhost:8123","CORS para el origen de la app");
r=await fetch(B+"/info",{headers:{...H(tk),Origin:"https://malo.example"}});ok(!r.headers.get("access-control-allow-origin"),"CORS no para otros orígenes");
r=await fetch(B+"/estado",{headers:H(tk)});ok(r.status===204,"sin estado: 204");
const d1=new TextEncoder().encode(JSON.stringify({a:1}));
r=await fetch(B+"/estado?v=0",{method:"PUT",headers:H(tk),body:d1});j=await r.json();ok(r.status===200&&j.v===1,"guarda el primer estado (v1)");
r=await fetch(B+"/estado?v=0",{method:"PUT",headers:H(tk),body:d1});ok(r.status===409,"con versión vieja: 409");
r=await fetch(B+"/estado?v=1",{method:"PUT",headers:H(tk),body:new TextEncoder().encode('{"a":2}')});j=await r.json();ok(j.v===2,"con la versión buena sube a v2");
r=await fetch(B+"/estado",{headers:H(tk)});ok(r.headers.get("x-version")==="2"&&(await r.text())==='{"a":2}',"lee el estado y su versión");
// historial (2.8): cada versión queda guardada y se puede leer entera
r=await fetch(B+"/historial",{headers:H(tk)});j=await r.json();ok(r.status===200&&j.versiones.map(x=>x.v).join()==="2,1","el historial tiene v2 y v1, la más nueva primero");
r=await fetch(B+"/historial/1",{headers:H(tk)});ok(r.headers.get("x-version")==="1"&&(await r.text())==='{"a":1}',"lee la v1 entera del historial");
r=await fetch(B+"/historial/1",{headers:H(mala)});ok(r.status===401,"el historial pide la clave");
r=await fetch(B+"/historial/99",{headers:H(tk)});ok(r.status===404,"una versión que no está: 404");
r=await fetch(B+"/estado?v=1",{method:"PUT",headers:H(tk),body:d1});r=await fetch(B+"/historial",{headers:H(tk)});j=await r.json();ok(j.versiones.length===2,"un 409 no añade nada al historial");
for(let i=2;i<40;i++){r=await fetch(B+"/estado?v="+i,{method:"PUT",headers:H(tk),body:new TextEncoder().encode('{"a":'+(i+1)+'}')})}
r=await fetch(B+"/historial",{headers:H(tk)});j=await r.json();ok(j.versiones.length===30&&j.versiones[0].v===40&&j.versiones[29].v===11,"se quedan las 30 últimas (40 a 11)");
r=await fetch(B+"/estado",{headers:H(tk)});ok(r.headers.get("x-version")==="40"&&(await r.text())==='{"a":40}',"el estado sigue siendo el último (v40)");
const epub=new Uint8Array(300000).map((_,i)=>i%251);
r=await fetch(B+"/libro/0123456789abcdef01234567",{method:"PUT",headers:H(tk),body:epub});ok(r.status===200,"sube un libro");
r=await fetch(B+"/libro/../x",{method:"PUT",headers:H(tk),body:epub});ok(r.status!==200,"rechaza ids raros");
r=await fetch(B+"/info",{headers:H(tk)});j=await r.json();ok(j.v===40&&j.libros.length===1&&j.libros[0].tam===300000,"info lista el libro con su tamaño");
r=await fetch(B+"/libro/0123456789abcdef01234567",{headers:H(tk)});ok(r.status===410,"3.3: ya no se bajan libros");
r=await fetch(B+"/libro/0123456789abcdef01234567",{method:"DELETE",headers:H(tk)});ok(r.status===200,"borra el libro");

r=await fetch(B+"/info",{headers:H(tk)});j=await r.json();ok(j.libros.length===0,"ni en la lista");
// 3.14: traer artículos: solo con la clave y solo páginas web públicas
r=await fetch(B+"/articulo?u="+encodeURIComponent("https://ejemplo.org/"),{headers:{Origin:"http://localhost:8123"}});ok(r.status===401,"artículo sin clave: 401");
r=await fetch(B+"/articulo?u="+encodeURIComponent("http://localhost/x"),{headers:H(tk)});ok(r.status===400,"artículo de una dirección local: 400");
r=await fetch(B+"/articulo?u="+encodeURIComponent("http://192.168.1.10/"),{headers:H(tk)});ok(r.status===400,"artículo de una red privada: 400");
r=await fetch(B+"/articulo?u=ftp%3A%2F%2Fejemplo.org",{headers:H(tk)});ok(r.status===400,"artículo que no es http(s): 400");
r=await fetch(B+"/bne?isbn=9788430628452",{headers:{Origin:"http://localhost:8123"}});ok(r.status===401,"Biblioteca Nacional sin clave: 401");
r=await fetch(B+"/bne?isbn=123",{headers:H(tk)});ok(r.status===400,"Biblioteca Nacional sin ISBN bueno ni título: 400");
r=await fetch(B+"/articulo?u=hola",{headers:H(tk)});ok(r.status===400,"dirección no válida: 400");
r=await fetch(B+"/info",{method:"OPTIONS",headers:{Origin:"https://indalo-apps.github.io","Access-Control-Request-Method":"GET"}});ok(r.status===204&&/X-Nueva/.test(r.headers.get("access-control-allow-headers")),"preflight");
// 2.22: límite de intentos por IP y cambio de clave
{const ipA={"CF-Connecting-IP":"203.0.113.7"},ipB={"CF-Connecting-IP":"203.0.113.8"};
 for(let i=0;i<10;i++){r=await fetch(B+"/info",{headers:H(mala,ipA)});await r.text()}
 ok(r.status===401,"diez claves equivocadas seguidas: 401 cada una");
 r=await fetch(B+"/info",{headers:H(mala,ipA)});j=await r.json();ok(r.status===429&&j.error==="demasiados"&&+r.headers.get("retry-after")>0,"la undécima: 429, sin mirar la clave, con Retry-After");
 r=await fetch(B+"/info",{headers:H(tk,ipA)});ok(r.status===429,"bloqueada, esa IP no entra ni con la clave buena (no se puede saber si acierta)");
 r=await fetch(B+"/info",{headers:H(tk,ipB)});ok(r.status===200,"otra IP con la clave buena entra");
 for(let i=0;i<5;i++){r=await fetch(B+"/info",{headers:H(mala,ipB)});await r.text()}
 r=await fetch(B+"/info",{headers:H(tk,ipB)});ok(r.status===200,"tras unos fallos, la clave buena entra");
 for(let i=0;i<9;i++){r=await fetch(B+"/info",{headers:H(mala,ipB)});await r.text()}
 r=await fetch(B+"/info",{headers:H(tk,ipB)});ok(r.status===200,"y la cuenta vuelve a cero (otros nueve fallos no la bloquean)");
 // 3.24: huella nueva de la misma clave, sin quitar la de antes
 {const nv=await sha("huella nueva"),ot=await sha("huella de otro");
  r=await fetch(B+"/clave2",{method:"PUT",headers:H(mala,ipB),body:JSON.stringify({nuevo:nv})});ok(r.status===401,"apuntar la huella nueva pide la clave");
  r=await fetch(B+"/clave2",{method:"PUT",headers:H(tk),body:JSON.stringify({nuevo:"x"})});ok(r.status===400,"y tiene que ser una huella");
  j=await(await fetch(B+"/info",{headers:H(tk)})).json();ok(j.clave2===0,"info: aún sin huella nueva");
  r=await fetch(B+"/clave2",{method:"PUT",headers:H(tk),body:JSON.stringify({nuevo:nv})});const r2=await fetch(B+"/info",{headers:H(nv)}),r3=await fetch(B+"/info",{headers:H(tk)});ok(r.status===200&&r2.status===200&&r3.status===200&&(await r2.json()).clave2===1,"valen la nueva y la de antes");
  r=await fetch(B+"/clave2",{method:"PUT",headers:H(tk),body:JSON.stringify({nuevo:nv})});ok(r.status===200,"repetirla no pasa nada");
  r=await fetch(B+"/clave2",{method:"PUT",headers:H(tk),body:JSON.stringify({nuevo:ot})});ok(r.status===409,"otra distinta no la sustituye")}
 const tk2=await sha("biblioteca·una frase bastante larga");
 r=await fetch(B+"/clave",{method:"PUT",headers:H(mala,ipB),body:JSON.stringify({nuevo:tk2})});ok(r.status===401,"cambiar la clave pide la de ahora");
 r=await fetch(B+"/clave",{method:"PUT",headers:H(tk),body:JSON.stringify({nuevo:"corta"})});ok(r.status===400,"la clave nueva tiene que ser una huella válida");
 r=await fetch(B+"/clave",{method:"PUT",headers:H(tk),body:JSON.stringify({nuevo:tk2})});ok(r.status===200,"cambia la clave");
 r=await fetch(B+"/info",{headers:H(tk)});ok(r.status===401&&(await r.json()).error==="clave","la clave vieja ya no entra");
 r=await fetch(B+"/info",{headers:H(await sha("huella nueva"))});ok(r.status===401,"ni la huella nueva de la clave vieja");
 r=await fetch(B+"/estado",{headers:H(tk2)});ok(r.headers.get("x-version")==="40","la nueva entra y el estado sigue ahí");
 r=await fetch(B+"/clave",{method:"PUT",headers:H(tk2),body:JSON.stringify({nuevo:tk})});ok(r.status===200,"se vuelve a la de antes");
 r=await fetch(B+"/info",{method:"OPTIONS",headers:{Origin:"http://localhost:8123","Access-Control-Request-Method":"PUT"}});ok(/PUT/.test(r.headers.get("access-control-allow-methods")),"preflight de PUT");}
// 2.24: estado partido en paquetes
{const te=new TextEncoder(),td=new TextDecoder();
 const empaqueta=(cab,trozos)=>{const c=te.encode(JSON.stringify(cab)),tot=4+c.length+trozos.reduce((s,t)=>s+t.length,0),o=new Uint8Array(tot);new DataView(o.buffer).setUint32(0,c.length);o.set(c,4);let p=4+c.length;for(const t of trozos){o.set(t,p);p+=t.length}return o};
 const lee=async r=>{const u=new Uint8Array(await r.arrayBuffer()),n=new DataView(u.buffer).getUint32(0),cab=JSON.parse(td.decode(u.subarray(4,4+n)));let p=4+n;const m={};for(const x of cab.partes){if(x.n<0)m[x.k]=null;else{m[x.k]=td.decode(u.subarray(p,p+x.n));p+=x.n}}return {cab,m}};
 const pon=(v,ponr,quit=[],extra="")=>{const tr=Object.entries(ponr).map(([k,t])=>te.encode(t));return fetch(B+"/partes?v="+v+extra,{method:"PUT",headers:H(tk),body:empaqueta({poner:Object.keys(ponr).map((k,i)=>({k,n:tr[i].length})),quitar:quit},tr)})};
 r=await fetch(B+"/info",{headers:H(tk)});j=await r.json();ok(j.partes===false&&j.pv===0&&j.v===40,"antes de partir: partes=false, pv=0 y el estado de antes (v40)");
 r=await fetch(B+"/partes?desde=0",{headers:H(tk)});ok(r.status===404,"sin partir: GET /partes da 404");
 r=await pon(0,{base:'{"a":1}'},[],"&legado=39");ok(r.status===409,"partir con una versión de antes que no es la de ahora: 409");
 r=await pon(0,{base:'{"a":1}',"d:00":'{"libros":{}}',"i:0":'{"x":1}'},[],"&legado=40");j=await r.json();ok(r.status===200&&j.v===41,"el primer dispositivo con la 2.24 parte el estado: versión 41 (sigue a la 40)");
 r=await pon(0,{base:'{"a":2}'},[],"&legado=40");ok(r.status===409,"un segundo intento de partir: 409");
 r=await fetch(B+"/info",{headers:H(tk)});j=await r.json();ok(j.partes===true&&j.pv===41&&j.v===40,"/info: partes=true, pv=41; el estado de antes se queda en v40");
 r=await fetch(B+"/estado?v=40",{method:"PUT",headers:H(tk),body:new TextEncoder().encode('{"a":9}')});j=await r.json();ok(r.status===410&&j.error==="actualiza","un dispositivo sin actualizar no puede guardar con la forma de antes (410, actualiza)");
 r=await fetch(B+"/partes?desde=0",{headers:H(tk)});let x=await lee(r);ok(x.cab.v===41&&x.cab.completo&&x.m.base==='{"a":1}'&&x.m["d:00"]&&x.m["i:0"]&&r.headers.get("x-formato")==="partes","GET /partes?desde=0: todos los paquetes");
 r=await pon(41,{base:'{"a":3}'},["i:0"]);j=await r.json();ok(j.v===42,"sube solo «base» y quita «i:0»: v42");
 r=await pon(41,{base:'{"a":4}'});ok(r.status===409,"con la versión vieja: 409");
 r=await fetch(B+"/partes?desde=41",{headers:H(tk)});x=await lee(r);ok(!x.cab.completo&&x.cab.v===42&&Object.keys(x.m).sort().join()==="base,i:0"&&x.m.base==='{"a":3}'&&x.m["i:0"]===null,"GET desde=41: solo lo cambiado (base) y lo quitado (i:0 = null)");
 r=await fetch(B+"/partes?desde=42",{headers:H(tk)});x=await lee(r);ok(!x.cab.completo&&Object.keys(x.m).length===0,"GET desde la versión de ahora: nada");
 r=await fetch(B+"/partes?desde=0",{headers:H(tk)});x=await lee(r);ok(Object.keys(x.m).sort().join()==="base,d:00","completo: sin los quitados");
 r=await pon(42,{"x:1":"{}"});ok(r.status===400,"un nombre de paquete no válido: 400");
 r=await fetch(B+"/partes?v=42",{method:"PUT",headers:H(tk),body:empaqueta({poner:[{k:"base",n:99}],quitar:[]},[te.encode("{}")])});ok(r.status===400,"un paquete que no ocupa lo que dice: 400");
 r=await pon(42,{base:"x".repeat(1_900_001)});ok(r.status===413,"un paquete de más de 1,9 MB: 413");
 r=await fetch(B+"/historial",{headers:H(tk)});j=await r.json();ok(j.versiones[0].v===42&&j.versiones[0].partes===1&&j.versiones.some(v=>v.v===40&&v.partes===0),"el historial tiene las versiones partidas (42, 41) y las de antes (40…)");
 r=await fetch(B+"/historial/41",{headers:H(tk)});x=await lee(r);ok(r.headers.get("x-formato")==="partes"&&x.m.base==='{"a":1}'&&x.m["i:0"]==='{"x":1}',"la versión 41 del historial, entera y como era");
 r=await fetch(B+"/historial/40",{headers:H(tk)});ok(!r.headers.get("x-formato")&&(await r.text())==='{"a":40}',"la versión 40 (de antes) sigue como estaba");
 // muchas versiones: limpieza; las que se conservan se pueden rehacer enteras
 let v=42;for(let i=0;i<40;i++){r=await pon(v,{base:'{"a":'+(100+i)+'}',...(i%7===0?{"d:01":'{"n":'+i+'}'}:{})});v=(await r.json()).v}
 r=await fetch(B+"/historial",{headers:H(tk)});j=await r.json();const vp=j.versiones.filter(x=>x.partes===1);
 ok(vp.length>=30&&vp.length<42&&vp[0].v===82,`tras 40 versiones más se conservan ${vp.length} partidas (las 30 últimas y la última del día)`);
 let bien=true;for(const q of vp){r=await fetch(B+"/historial/"+q.v,{headers:H(tk)});x=await lee(r);const i=q.v-43;if(x.m.base!==(q.v===42?'{"a":3}':'{"a":'+(100+i)+'}')||!x.m["d:00"]||(q.v>=43&&x.m["d:01"]!=='{"n":'+(Math.floor(i/7)*7)+'}'))bien=false}
 ok(bien,"cada versión que se conserva se rehace entera y como era (también los paquetes que no cambiaban)");
 r=await fetch(B+"/partes?desde=50",{headers:H(tk)});x=await lee(r);ok(x.cab.completo,"desde una versión que ya no se conserva: completo");
 r=await fetch(B+"/partes?desde=0",{headers:H(tk)});x=await lee(r);ok(x.cab.v===82&&x.m.base==='{"a":139}'&&x.m["d:01"]==='{"n":35}'&&x.m["d:00"]==='{"libros":{}}',"el estado de ahora sigue entero");}
// 3.15: libros cifrados en R2 (aquí el servidor solo ve bytes: el cifrado lo hace la app)
{const id="aabbccddeeff00112233aabb",ll="0123456789abcdef",ll2="fedcba9876543210";
 const t0=new Uint8Array(1000).map((_,i)=>i%7),t1=new Uint8Array(500).map((_,i)=>i%5);
 r=await fetch(B+"/nube",{headers:{Origin:"http://localhost:8123"}});ok(r.status===401,"libros en la nube: sin clave, 401");
 r=await fetch(B+"/nube",{headers:H(tk)});j=await r.json();ok(r.status===200&&j.libros.length===0&&j.total===0,"al empezar no hay libros en la nube");
 r=await fetch(B+"/nube/"+id+"/0?partes=2&ll="+ll,{method:"PUT",headers:H(tk),body:t0});ok(r.status===200,"sube el trozo 0");
 r=await fetch(B+"/nube/"+id+"?partes=2&tam=1400&ll="+ll,{method:"PUT",headers:H(tk)});ok(r.status===409,"«listo» con un trozo que falta: 409");
 r=await fetch(B+"/nube",{headers:H(tk)});j=await r.json();ok(j.libros.length===0,"a medias no sale en la lista");
 r=await fetch(B+"/nube/"+id+"/1?partes=2&ll="+ll,{method:"PUT",headers:H(tk),body:t1});ok(r.status===200,"sube el trozo 1");
 r=await fetch(B+"/nube/"+id+"?partes=2&tam=1400&ll="+ll,{method:"PUT",headers:H(tk)});j=await r.json();ok(r.status===200&&j.cif===1500,"«listo»: entero (1.500 bytes cifrados)");
 r=await fetch(B+"/nube",{headers:H(tk)});j=await r.json();ok(j.libros.length===1&&j.libros[0].id===id&&j.libros[0].tam===1400&&j.libros[0].ll===ll&&j.total===1500,"sale en la lista con su tamaño y su llave");
 r=await fetch(B+"/nube/"+id+"/1",{headers:H(tk)});let u=new Uint8Array(await r.arrayBuffer());ok(r.status===200&&u.length===500&&u[7]===t1[7]&&r.headers.get("x-partes")==="2","baja el trozo 1 tal cual");
 r=await fetch(B+"/nube/"+id+"/2",{headers:H(tk)});ok(r.status===404,"un trozo que no existe: 404");
 r=await fetch(B+"/nube/"+id+"/0",{headers:H(mala)});ok(r.status===401,"bajar pide la clave");
 r=await fetch(B+"/nube/zz/0?partes=1&ll="+ll,{method:"PUT",headers:H(tk),body:t0});ok(r.status===400,"id raro: 400");
 r=await fetch(B+"/nube/"+id+"/0?partes=1&ll=xx",{method:"PUT",headers:H(tk),body:t0});ok(r.status===400,"sin huella de llave: 400");
 r=await fetch(B+"/nube/"+id+"/0?partes=1&ll="+ll,{method:"PUT",headers:H(tk),body:new Uint8Array(8*1024*1024+100)});ok(r.status===413,"un trozo de más de 8 MiB: 413");
 // otra llave (clave cambiada): se sube de nuevo, en un trozo; al darlo por listo se borran los de antes
 r=await fetch(B+"/nube/"+id+"/0?partes=1&ll="+ll2,{method:"PUT",headers:H(tk),body:t1});
 r=await fetch(B+"/nube/"+id+"/0",{headers:H(tk)});u=new Uint8Array(await r.arrayBuffer());ok(u.length===1000,"mientras se sube con otra llave, se sigue bajando el de antes");
 r=await fetch(B+"/nube/"+id+"?partes=1&tam=1400&ll="+ll2,{method:"PUT",headers:H(tk)});j=await r.json();ok(r.status===200&&j.ll===ll2&&j.partes===1,"listo con la llave nueva");
 r=await fetch(B+"/nube/"+id+"/0",{headers:H(tk)});u=new Uint8Array(await r.arrayBuffer());ok(u.length===500&&r.headers.get("x-llave")===ll2,"ya se baja el de la llave nueva");
 r=await fetch(B+"/nube/"+id,{headers:H(tk)});j=await r.json();ok(j.partes===1&&j.ll===ll2,"GET /nube/:id da sus datos");
 r=await fetch(B+"/nube/"+id,{method:"DELETE",headers:H(tk)});ok(r.status===200,"borra el libro");
 r=await fetch(B+"/nube/"+id,{headers:H(tk)});ok(r.status===404,"ya no está");
 r=await fetch(B+"/nube",{headers:H(tk)});j=await r.json();ok(j.libros.length===0&&j.total===0,"la lista queda vacía");
 r=await fetch(B+"/nube",{method:"OPTIONS",headers:{Origin:"http://localhost:8123","Access-Control-Request-Method":"DELETE"}});ok(/DELETE/.test(r.headers.get("access-control-allow-methods")),"preflight de DELETE");}
// 3.16: portadas cifradas en D1
{const a="aabbccddeeff00112233aab1",b="aabbccddeeff00112233aab2",ll="0123456789abcdef";
 const pa=new Uint8Array(3000).map((_,i)=>i%11),pb=new Uint8Array(1200).map((_,i)=>i%3);
 r=await fetch(B+"/portadas",{headers:{Origin:"http://localhost:8123"}});ok(r.status===401,"portadas: sin clave, 401");
 r=await fetch(B+"/portadas",{headers:H(tk)});j=await r.json();ok(r.status===200&&j.portadas.length===0,"al empezar no hay portadas");
 r=await fetch(B+"/portadas/"+a+"?ll="+ll,{method:"PUT",headers:H(tk),body:pa});ok(r.status===200,"sube una portada");
 r=await fetch(B+"/portadas/"+b+"?ll="+ll,{method:"PUT",headers:H(tk),body:pb});ok(r.status===200,"sube otra");
 r=await fetch(B+"/portadas/"+a+"?ll=xx",{method:"PUT",headers:H(tk),body:pa});ok(r.status===400,"portada sin huella de llave: 400");
 r=await fetch(B+"/portadas/zz?ll="+ll,{method:"PUT",headers:H(tk),body:pa});ok(r.status===400,"portada con id raro: 400");
 r=await fetch(B+"/portadas/"+a+"?ll="+ll,{method:"PUT",headers:H(tk),body:new Uint8Array(70000)});ok(r.status===413,"portada de más de 64 KB: 413");
 r=await fetch(B+"/portadas",{headers:H(tk)});j=await r.json();ok(j.portadas.length===2&&j.portadas.find(x=>x.id===a).tam===3000&&j.portadas.every(x=>x.ll===ll),"lista con tamaño y llave");
 r=await fetch(B+"/portadas/lote?ids="+a+","+b+",aabbccddeeff00112233aab9",{headers:H(tk)});const u=new Uint8Array(await r.arrayBuffer());
 const lc=new DataView(u.buffer).getUint32(0),cab=JSON.parse(new TextDecoder().decode(u.subarray(4,4+lc)));let o=4+lc;const got={};for(const c of cab){got[c.id]=u.subarray(o,o+c.n);o+=c.n}
 ok(cab.length===2&&got[a].length===3000&&got[a][5]===pa[5]&&got[b].length===1200&&got[b][7]===pb[7],"baja las dos en una tanda, tal cual (la que no existe no sale)");
 r=await fetch(B+"/portadas/lote?ids="+a,{headers:H(mala)});ok(r.status===401,"bajar portadas pide la clave");
 r=await fetch(B+"/portadas/"+a,{method:"DELETE",headers:H(tk)});ok(r.status===200,"borra una portada");
 r=await fetch(B+"/portadas",{headers:H(tk)});j=await r.json();ok(j.portadas.length===1&&j.portadas[0].id===b,"queda la otra");}
console.log(f?`FALLAN ${f} de ${n}`:`Todo bien (${n})`);process.exit(f?1:0);
