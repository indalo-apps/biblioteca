/* Biblioteca · lógica de la app. © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
const VERSION=document.querySelector('meta[name="app-version"]').content;
const NOVEDADES=[
  ["3.32",["📊 En enero, Inicio te ofrece «Tu año leyendo» del año que acaba de terminar, y «Estadísticas» ya no se abre en un año vacío.","🔤 Notas › Vocabulario encuentra las palabras sueltas que tienes entre tus subrayados y te las enseña en una lista: eliges cuáles pasan al vocabulario, con su frase del libro. Para repasar entran diez al día.","🗂️ En el iPhone, las colecciones salen en una lista con buscador (botón «Colecciones»), en vez de en una fila muy larga.","🔎 Registro de fallos (en Ajustes › Mantenimiento): además de los parones, apunta los errores de la app, para poder copiarlos y arreglarlos."]],
  ["3.31",["🗂️ «Ordenar colecciones»: todas en una lista, con sus libros. Elige varias y únelas, mételas dentro de otra o bórralas. Antes de hacerlo te dice qué va a pasar, y se puede deshacer. En la barra lateral o, en el iPhone, en ··· › «Colecciones».","📚 «Sin colección»: los libros que aún no están en ninguna (las de «Leídos en…» no cuentan). Con «Repasar uno a uno» sale cada libro, tocas sus colecciones y pasas al siguiente.","⚠️ Si cambias el nombre de una colección por el de otra que ya existe, la app avisa antes de unirlas. Cambiar, mover y borrar una colección también tiene «Deshacer»."]],
  ["3.30",["🖍 Repaso: la nota que escribes se guarda siempre en su subrayado, aunque pases en seguida al siguiente o cierres la ventana. Antes podía acabar en el siguiente y borrar la suya.","🔄 Sincronizar: con el Resumen abierto ya no se deshace lo que llega de otro dispositivo; lo que subrayas mientras la app se pone al día se sube en seguida, y la letra que eliges se queda en todos.","🗑️ Al quitar un libro con sus subrayados, estos pasan a la Papelera 30 días y no vuelven solos desde otro dispositivo.","🛟 «Recuperar lo perdido» enseña también cuadernos, vocabulario, Wikipedia, notas del libro, resúmenes de capítulo, colecciones, etiquetas y vistas, y eliges qué recuperar.","📄 Los PDF, los textos y los cómics de la carpeta conectada también dicen dónde están y salen en sus colecciones.","⌨️ Con el teclado, «Añadir libro» se alcanza con el tabulador, y este ya no se sale de las ventanas."]],
  ["3.29",["🗂️ Arrastra un libro hasta una colección de la barra lateral (en el iPad, manteniendo el dedo) y se añade a ella, sin salir de las que ya tenía. Con varios elegidos, van todos juntos. Siempre con «Deshacer».","📱 En el iPhone, como hasta ahora: ··· del libro › «Colecciones»."]],
  ["3.28",["⚙️ Ajustes, más claro a la vista: cada grupo en su tarjeta, un icono por apartado, letra más ligera y el estado en un solo renglón.","👉 Lo que está pendiente (cambios por subir, libros por revisar, sin copia) se señala con un punto y letra más gruesa.","🔄 «Sincronizar entre dispositivos» se llama ahora «Sincronizar» y va el primero de su grupo. La Papelera dice cuánto tiene."]],
  ["3.27",["📚 Añadir muchos libros de una vez: una sola ventana con el progreso y, al final, qué ha pasado con cada uno. En ··· › «Añadir carpeta» entra una carpeta entera, y cada subcarpeta puede ser una colección. En el ordenador, suelta archivos o carpetas en cualquier pantalla. Si estás dentro de una colección, entran en ella.","🏷️ Notas › ··· › «Etiquetas»: cuántos subrayados tiene cada una, cambiarle el nombre, unir dos o borrarla, siempre con «Deshacer».","📄 Los PDF, más cómodos: el aviso de subrayado no tapa lo que acabas de marcar y se quita al seguir, las barras se esconden al pasar página, «Volver» va en el renglón de la página, pasas de un resultado de búsqueda a otro y, con los colores invertidos, los subrayados se distinguen de más claro a más oscuro.","🔢 El total de páginas ya no baila: se mide con varios capítulos la primera vez y no cambia mientras no cambies la letra.","⌨️ Atajos de teclado en el Mac y el PC: F busca, M pone el marcador, C abre el contenido, S subraya y del 1 al 5 eliges el color. Con «?» los ves todos.","⚡ Los libros con capítulos enormes pasan de página sin atascarse.","💾 Vocabulario, Wikipedia y cuadernos se guardan ahora en la base de datos, donde caben muchos más. Y avisos más claros cuando un archivo no se puede abrir."]],
  ["3.26",["👆 Toda la pantalla responde al dedo: también los márgenes pasan página, sacan las barras y, en desplazamiento continuo, mueven el texto. En el iPad en horizontal con una sola página, tocar a los lados ya pasa página.","🖍 Después de subrayar, el primer toque a un lado pasa página. El aviso se quita al tocar el texto, sale arriba si abajo taparía lo que acabas de subrayar, y «Deshacer» se puede «Rehacer».","📌 Las llamadas a notas al pie se abren aunque toques un poco al lado. Los enlaces a webs enseñan la dirección y se pueden abrir o copiar.","↩️ «Volver a donde estaba» va en el renglón del número de página, sin tapar texto, y se quita solo al seguir leyendo. Las barras también se quitan al pasar página.","🔎 Al buscar en el libro, pasas de un resultado a otro sin volver a la lista, y la lista recuerda el último que viste.","🌙 En oscuro los subrayados se ven mucho mejor, con un filo que va de más claro a más oscuro según el tipo.","🔤 En el iPhone, Aa es una hoja baja: ves cambiar el texto mientras eliges.","⏳ La app ya no se recarga sola con un libro abierto: espera a que salgas de él."]],
  ["3.25",["📚 «Datos del libro» encuentra los datos correctos, no solo la portada: título, autor, año, editorial e idioma. Pregunta también a la Biblioteca Nacional de España (con la sincronización conectada) y aprovecha todo lo que da Apple Books.","🔎 Si el libro no trae el ISBN en su ficha, la app lo busca en la página de créditos: con él sale tu edición exacta.","✅ Al tocar un resultado ves «Ahora» y «Propuesto», campo a campo y con su fuente. Marcas lo que quieras cambiar y tocas Guardar.","👤 Si el autor está al revés («Baker, Joanne»), un botón lo pone como se lee y deja la otra forma para ordenar."]],
  ["3.24.1",["📓 Cuadernos: lo que añades o escribes en un dispositivo sin conexión ya no se pierde cuando otro cambia después el mismo cuaderno. Cada fragmento, apartado y comentario se fusiona por separado. Lo mismo con los subrayados de cada artículo de Wikipedia.","🖍 Alargar un subrayado antiguo o repintarlo de otro color ya no le cambia la fecha: sigue con la suya, con su orden y con su sitio en el resumen.","✏️ En Notas, en el panel del libro y en los cuadernos, lo que estás escribiendo se guarda antes de cualquier otro toque (un color, Esencial, subir o bajar): ya no se pierde el final.","🗑 Al elegir varios, el botón dice «Todos» con su número, y borrar veinte subrayados o más pregunta antes. Siguen quedando 30 días en la Papelera."]],
  ["3.24",["🔄 Sincronización: lo que subrayas sube en medio minuto como mucho, también mientras lees; lo que llega de otro dispositivo se ve al momento en la página abierta; un libro quitado de una colección ya no vuelve a ella; y el objetivo de lectura es el mismo en todos.","🖍 Subrayar encima con otro color conserva la nota, las etiquetas y «esencial». «Deshacer» solo deshace lo tuyo. El aviso dice el nombre del color, y en Aa › Subrayado hay «Colores por claridad», que se distinguen de más claro a más oscuro. Los colores propios valen ya también en los PDF.","🛟 Más difícil perder nada: si el iPhone o el iPad cortan la conexión con los datos, la app la recupera sola; dos ventanas abiertas ya no se pisan; si no queda sitio, avisa; y un libro sin su archivo se puede volver a poner.","📖 Libros que antes fallaban: los EPUB antiguos se leen con sus tildes, los que tienen protección (DRM) avisan en vez de salir con símbolos, las fórmulas y los dibujos se ven bien, la búsqueda encuentra palabras con guiones ocultos y las tablas anchas se ven enteras al tocarlas.","📝 Notas, en pantallas anchas, enseña al lado el párrafo de cada subrayado. Un solo aviso cada vez en Inicio y Biblioteca.","💾 La copia completa con muchos libros se guarda en partes."]],
  ["3.23.3",["🖍 Subrayar hasta el final de un párrafo ya no se pasa al siguiente: el blanco que queda a la derecha del último renglón cuenta como ese renglón. Para seguir en el párrafo de abajo, mete el dedo en él; rozarlo no basta. También con los tiradores, el Apple Pencil y, en los PDF, en el blanco de la derecha."]],
  ["3.23.2",["📚 Portadas en su sitio en el iPad, el iPhone y Safari: las más altas ya no se salen por arriba ni tapan los botones o los datos de la fila anterior. Se ven enteras, un poco más estrechas, y todas alineadas."]],
  ["3.23.1",["📜 Desplazamiento continuo en el iPad: en el principio y en el final del capítulo el texto vuelve a seguir al dedo. Si al apoyarlo se movía un poco hacia el lado que no era, la app anulaba el gesto entero. Y si el iPad no mueve el texto, ahora lo mueve la propia app."]],
  ["3.23",["📍 Al cerrar un libro vuelves al mismo sitio de la lista, en Biblioteca, Notas, Inicio y Buscar; antes volvía siempre arriba. También al cambiar de sección y volver; si tocas la sección en la que ya estás, sube arriba.","🏠 Inicio ya no se puede arrastrar de lado.","👤 Autores bien ordenados por apellido: Taleb en la T, Harari en la H, Thoreau en la T, Sergio del Molino en la M. Si alguno no te cuadra, cámbialo en ··· › Datos del libro › «Autor para ordenar» y vale para todos sus libros.","🔎 Buscar, sin nada escrito, enseña tus búsquedas recientes y atajos: el libro que lees, tus dudas, los subrayados con nota y los esenciales.","📝 Notas empieza antes: «Temas» y «Cifras» están ahora en ···, y el aviso de copia solo sale en Inicio y Biblioteca.","✨ Retoques: portadas a la misma altura, «Ordenar y ver» más claro, letra legible en Estadísticas, títulos enteros con la letra muy grande, el filtro elegido siempre a la vista, y en el lector el primer aviso ya no tapa el título y «Índice: 2 de 5» no se confunde con la página."]],
  ["3.22.8",["📜 Desplazamiento continuo en el iPad: mientras lees, la página de detrás queda fija del todo, para que no pueda quedarse con el gesto del dedo y dejar el texto sin responder.","🔎 El «Registro de parones» apunta más datos de cada deslizamiento que no mueve el texto."]],
  ["3.22.7",["📜 Desplazamiento continuo en el iPad: el texto ya no se queda bloqueado en el principio ni en el final del capítulo. Tirar del texto contra el borde hacía rebotar la página entera y, mientras rebotaba, el texto no respondía. Ahora ese gesto no hace nada y el texto no rebota en los bordes."]],
  ["3.22.6",["📜 Desplazamiento continuo en el iPad: al subir hasta el principio del capítulo, el texto ya no debería quedarse unos segundos sin bajar (lo mismo al llegar al final).","🔎 Si deslizas y el texto no se mueve, queda apuntado en Ajustes › Mantenimiento › «Registro de parones», para poder encontrar la causa."]],
  ["3.22.5",["🖍 Desplazamiento continuo: los subrayados vuelven a verse. Desde la 3.22.1 se guardaban, pero quedaban pintados detrás del fondo de la página y parecía que no se subrayaba. El dedo vuelve a funcionar exactamente como en la 3.21; se quedan la franja de arriba con el color del tema y el arreglo de la página guardada."]],
  ["3.22.4",["🖍 Desplazamiento continuo en el iPad: vuelve a subrayarse manteniendo el dedo después de bajar el texto. La app creía que el texto seguía moviéndose (el iPad lo mueve fracciones de píxel durante un rato después de pararse) y tomaba el dedo por un toque para pararlo."]],
  ["3.22.3",["📜 Desplazamiento continuo en el iPad: vuelve a subrayarse manteniendo el dedo (la 3.22.1 lo estropeó y salía la lupa de seleccionar), y el texto empieza a moverse en cuanto deslizas: al poner el dedo la app ya no se para a medir las palabras de la pantalla."]],
  ["3.22.2",["🎨 La franja de arriba (hora y batería) toma ya de verdad el color del tema de lectura en el iPad y el iPhone con iOS 26, que ya no usa el método de la 3.22.1."]],
  ["3.22.1",["📜 Desplazamiento continuo en el iPad: el texto baja más suave y sin tirones, y responde al primer deslizamiento (la app ya no hace esperar al iPad antes de cada movimiento). También se puede bajar deslizando por los márgenes, no solo sobre el texto.","🎨 La franja de arriba, la de la hora y la batería, toma el color del tema de lectura (sepia, oscuro…) en vez de salir blanca."]],
  ["3.22",["📖 Pasando páginas, la app ya guarda la página que estás leyendo: antes apuntaba la anterior, y al cerrar y volver a abrir el libro, al girar el móvil, al cambiar la letra o al entrar en Subrayar retrocedías una página.","📜 Desplazamiento continuo: si cierras el libro o sales de la app con el texto aún moviéndose, se guarda dónde estás; al principio de cada capítulo, «‹ Capítulo anterior» te lleva al final del anterior; un toque para parar el texto ya no saca las barras; en el ordenador la barra de desplazamiento no tapa el final de los renglones, las teclas seguidas ya no se pisan y ↓, ↑, Inicio y Fin también sirven; y va más ligero con muchos subrayados.","📄 PDF seguido y «Leer como texto»: al cerrar y abrir o al girar vuelves al mismo sitio de la página, no a su principio."]],
  ["3.21.1",["🅰️ En Aa › Personalizar texto, cada botón de tipo de letra se ve ya con su propia letra (New York, Literata, Georgia, Palatino…), y «La del tema» con la del tema elegido, para ver cómo es antes de elegirla. Lo mismo en el «Aa» de cada tema y en «Tus letras».","👆 Los avisos que salen abajo sin botones ya no tapan lo que hay debajo: por ejemplo, «Siguiente» en el repaso se puede tocar aunque esté el aviso."]],
  ["3.21",["🔎 Lo que consultas desde un subrayado (Buscar en Google, Imágenes, Mapa, los diccionarios o el traductor) se queda guardado con él, como Wikipedia. Al tocar el subrayado lo ves en «Consultado», con la fecha, y lo vuelves a abrir con un toque; en Subrayados y en Notas sale una señal con lo consultado.","La hoja del subrayado tiene ahora siempre «Buscar en Google»."]],
  ["3.20",["🔘 Tú eliges los botones del aviso que sale al subrayar (Aa › «Consultas al subrayar»): hasta cinco y en el orden que quieras. Además de Wikipedia, la RAE y el Traductor de Google, ahora hay Buscar en tu biblioteca, Escuchar (lo lee en voz alta, sin internet), el Diccionario jurídico de la RAE, Dudas (DPD), Sinónimos, Mapa, Imágenes y Buscar en Google. La elección viaja a tus otros dispositivos."]],
  ["3.19.1",["🌐 En el aviso que sale al subrayar, el botón del diccionario de inglés pasa a ser el Traductor de Google: traduce lo subrayado al castellano (o al inglés, si el libro está en castellano)."]],
  ["3.19",["🖍 La hoja del subrayado, nueva y más ligera, igual en los EPUB y en los PDF: arriba, la palabra o la frase subrayada en grande y con su color; los colores en círculos, con el nombre debajo; la nota plegada en «Añadir nota» (se abre sola si ya tienes una); Diccionario, Traducir y Wikipedia como una lista de consultas; Copiar cita, Tarjeta y Cuaderno en una sola fila, y «Borrar subrayado» aparte y discreto. En los PDF, esencial, etiquetas y enlaces van plegados debajo."]],
  ["3.18.2",["⛶ A pantalla completa, el texto ocupa también el sitio del capítulo de arriba y de la página de abajo: caben más líneas, sobre todo en el iPhone."]],
  ["3.18.1",["⛶ «Leer a pantalla completa» ya funciona también en el iPhone: deja solo el texto, sin el capítulo de arriba ni la página de abajo (salen al tocar en el centro). En el iPad y el ordenador esconde además la hora, la batería y las barras del sistema."]],
  ["3.18",["⛶ Leer a pantalla completa (Aa › Pantalla): al abrir un libro desaparecen la hora, la batería y las barras del sistema y del navegador; al cerrarlo vuelven. En el iPad y el ordenador; en el iPhone Safari no lo deja (en horizontal se esconden solas).","🎨 Los tipos de subrayado van solo con su color: sin ★ ◆ ? #. El nombre sigue en la barra y en las listas.","🔎 En el aviso «Subrayado guardado», tras los colores: W (Wikipedia: busca el artículo y lo guarda, como en la hoja del subrayado), RAE y EN (diccionario de inglés Oxford Learner's). Una palabra suelta se guarda además en Vocabulario. También en los PDF."]],
  ["3.17",["🔁 Repaso con memoria: en Inicio, «Repaso de hoy» (en lugar de las citas) te trae cinco subrayados al día, primero los que nunca has visto. Se repasan uno a uno, a pantalla completa, y desde cada uno puedes marcarlo como esencial, ponerle etiqueta o nota, llevarlo a un cuaderno o verlo en su párrafo. La app recuerda cuántas veces has visto cada uno, también en tus otros dispositivos.","Otras formas de repasar: al azar, tal día como hoy, un libro de principio a fin, un autor, una colección, un tipo, una etiqueta, tus esenciales o lo que estés viendo en Notas.","◎ Las «fijadas» se llaman ahora esenciales: lo imprescindible de cada libro. En Notas, con «Esenciales» y agrupando por libro, tienes cada libro en una pantalla.","📖 Leer lo subrayado: los subrayados de un libro seguidos, por capítulos y con la letra del lector (en Subrayados y notas, o con «Leer» junto a cada libro en Notas).","¶ «En su párrafo»: el texto de alrededor de un subrayado, sin abrir el libro.","Notas: los filtros se combinan (por ejemplo, Idea + con nota + #derecho) y hay más: libro, autor y colección con buscador, año, sin etiqueta, sin repasar y libros terminados. Guarda la combinación como una vista con nombre. Agrupa por libro, autor, colección, etiqueta o mes, con grupos que se pliegan.","«Elegir» en Notas: etiqueta, cambia el tipo, marca como esenciales, lleva a un cuaderno, repasa, exporta, copia o borra muchos a la vez.","Buscar por palabras en cualquier orden; \"entre comillas\" para la frase exacta y -palabra para dejarla fuera.","Temas: los nombres y las palabras que más se repiten en lo que ves, cada uno con sus subrayados. Cifras: tus subrayados por año, tipo, libro, autor y etiqueta, y los libros con más subrayados por cada 100 páginas; cada cifra abre su lista.","Cuaderno con esto: copia lo que ves en Notas a un cuaderno o haz uno que se rellene solo con ese filtro."]],
  ["3.16.1",["☁︎ Nuevo distintivo en la portada de los libros que no están en este dispositivo: un círculo claro con una nube de línea, como los demás iconos de la app. Nube con flecha: está en tu nube y se baja al tocarlo. Nube tachada: no está ni aquí ni en tu nube. Se distinguen por la forma, no por el color, y se ven igual sobre cualquier portada."]],
  ["3.16",["🖼 Las portadas de tus libros se ven en todos tus dispositivos, aunque el libro no esté en ese: cada dispositivo sube a tu nube una miniatura pequeña de la portada de los libros que tiene (cifrada con tu clave, como los libros) y los demás la bajan. Ocupan muy poco: unos 10 KB cada una, y solo se guardan las de los libros que no tienes.","Cuando bajas el libro, su portada buena sale del propio archivo. Tus subrayados, notas y página no cambian."]],
  ["3.15.1",["📁 Cuando vuelves a dar permiso a tu carpeta de libros en el ordenador (con el botón, desde «Ver los libros de la carpeta» o porque el navegador lo da solo al volver a la app), Biblioteca une en seguida los libros que te faltaban y los sube a tu nube.","☁︎ Los libros que se unen mientras ya está subiendo ya no se quedan fuera: van en otra tanda al terminar."]],
  ["3.15",["☁︎ Libros en tu nube: los archivos de tus libros se guardan también en tu servidor, cifrados en el dispositivo con tu clave (Cloudflare no puede leerlos). Un libro que no tengas en el iPad o el iPhone sale con la nube y la flecha en la portada y se baja solo al tocarlo, con una barrita.","Para activarlo, escribe tu clave una vez en cada dispositivo: Ajustes › Libros en tu nube. Desde ahí, «Subir lo que falta» sube los que ya tienes (el ordenador con tu carpeta conectada los tiene todos).","Si quieres ahorrar sitio, elige en Ajustes cuántos libros guarda cada dispositivo; los demás se quitan solo de ahí cuando tu servidor confirma que los tiene enteros, y se vuelven a bajar al tocarlos. «Tener siempre en este dispositivo», en las opciones de cada libro, los deja fijos.","Tus subrayados, notas, marcadores y página no cambian: siguen yendo por la sincronización de siempre y nunca se tocan al subir, bajar o quitar un archivo."]],
  ["3.14",["🔤 Aa › Personalizar texto: espacio entre letras y espacio entre palabras («Normal», «Algo más», «Más»), como en Libros. También en «Leer como texto» de los PDF.","🩻 X-Ray, como en Kindle: los personajes, lugares y términos que más salen en el libro, con cuántas veces y dónde aparecen (una franja de todo el libro) y la lista de cada aparición para ir a ella. Por defecto solo cuenta hasta donde vas, para no destripar nada. Si la app se equivoca, cambia el tipo o quita el nombre; se recuerda en tus otros dispositivos. En el panel del libro (pestaña «X-Ray») y, en el iPad y el ordenador, con su botón arriba.","💬 Pistas de palabras (libros en inglés), como Word Wise de Kindle: encima de las palabras poco corrientes sale en pequeño lo que significan, en español o en un inglés más sencillo. En Aa › Pistas de palabras: pocas, normal o muchas.","🌐 Artículos de la web como libros: en «Ordenar y ver» › «Añadir un artículo de la web», pega la dirección y la app guarda el texto del artículo (sin anuncios ni menús) como un libro más, en la colección «Artículos», para leerlo, subrayarlo y tenerlo sin conexión. Lo trae tu servidor de sincronización. Si no se puede, pega el texto."]],
  ["3.13",["↕️ Tus colecciones se ordenan a tu gusto, como en Libros del Mac: en el iPad y el ordenador, arrástralas en la barra lateral (en el iPad, mantén el dedo y arrastra). También desde «Ordenar y ver» › «Subir» y «Bajar» dentro de cada colección, que sirve igual en el iPhone. El orden se copia en las copias de seguridad y pasa a tus otros dispositivos al sincronizar. Las colecciones nuevas van al final."]],
  ["3.12",["⚙️ Ajustes más ordenados, en cuatro bloques: Lectura y aspecto; Tus libros y tus dispositivos (carpeta, sincronizar y copia de seguridad juntos); Mantenimiento (Limpiar la biblioteca, Papelera, Registro de parones y, ya hecha la importación, Importar de Libros de Apple); y Acerca de.","📚 En el iPad y el ordenador, los grupos de la barra lateral se pliegan y se quedan como los dejes: Tus colecciones, Por año (todas las «Leídos en…» juntas), Tus vistas y Carpeta de libros, que van al final. Por año y Carpeta de libros empiezan plegados.","📖 En el lector, Buscar, Subrayar, Aa y Resumen van en el mismo orden en los EPUB y en los PDF, y los PDF tienen también arriba el botón Resumen en el iPad y el ordenador."]],
  ["3.11.1",["✏️ Los mismos nombres en todas partes: la hoja del subrayado es igual en los EPUB y en los PDF («Copiar cita», «Borrar subrayado», «Listo»), el botón de abajo del lector se llama «Subrayados», «Tus colecciones», «Tu valoración» (ahora en el grupo «Lo que has hecho» de «Ordenar y ver»), «Libros terminados este año» y el color de la línea roja se llama «Línea».","✍️ En los PDF valen ya la velocidad al subrayar y el Apple Pencil de Aa › Subrayado. Aa explica qué ajustes del subrayado no se ven en los PDF.","🧭 «Ir al último libro» enseña la biblioteca si a ese libro le falta el archivo en este dispositivo, como dice Ajustes (antes abría otro).","🔒 Copia de seguridad ya no dice que los libros se suben al servidor (no se suben desde la 2.9), y Privacidad cuenta también lo que envía «Limpiar la biblioteca» al buscar portadas."]],
  ["3.11",["📓 Cuadernos (Notas › Cuadernos): reúne subrayados de varios libros sobre un tema, ordénalos, añade apartados, notas propias y un comentario a cada fragmento, y vuelve a la página exacta de cada uno. Se exportan a Word, Markdown, texto o PDF. Desde un subrayado: «A un cuaderno».","↔ Enlaces entre libros: una nota puede enlazarse con la de otro libro («Enlazar con una nota de cualquier libro…»), en los dos sentidos, y el enlace te lleva allí.","🔎 Buscar enseña todos los resultados, en grupos que se abren y se cierran: libros, autores, cuadernos, subrayados, notas y dentro de los libros.","✓ El estado de la sincronización, a la vista (al final de Inicio y en la barra lateral): cuándo fue la última vez, si queda algo por subir y con qué dispositivos. En Ajustes, la lista de dispositivos y el nombre de este.","⚡ Mucho más rápida con muchos libros: con 1.000 libros, Inicio pasa de unos 2 s a 0,15 s y Buscar en todo, de 7 s a 0,2 s."]],
  ["3.10",["✨ Iconos de línea en lugar de emojis en toda la app, todos con el mismo trazo.","🖍 La hoja del subrayado, más ordenada: diccionario, traducir y Wikipedia del mismo ancho; abajo, «Copiar cita» y «Tarjeta» a la par y «Borrar subrayado» aparte.","📝 En toda la app se dice «Subrayados» (antes, en algunos sitios, «Resaltados»).","↔ Las filas de botones que no caben se desvanecen por el borde también en el panel de Notas del lector: se ve que hay más.","🏠 En Inicio, el título del libro ocupa todo el ancho; «···» pasa a la fila de abajo.","Aa Entre los botones de tamaño se ve el tamaño de la letra.","💡 El aviso de la primera vez en el lector sale arriba y ya no tapa la barra de abajo."]],
  ["3.9",["🌐 Lo que consultas en Wikipedia se guarda: en Notas hay una pestaña nueva, «Wikipedia», con todos los artículos por libro, un buscador y «Ir al subrayado».","📌 El subrayado recuerda su artículo: al volver a tocarlo sale ya, aunque no tengas conexión, con «Otro artículo» y «Quitar». En las listas de subrayados, los que tienen artículo llevan una W.","🔎 Si hay varios artículos posibles («Mercurio»: el planeta, el dios, el metal), salen los tres primeros con su foto y eliges el bueno.","📖 Glosario de cada libro: en el panel del lector (Contenido, Marcadores, Notas y ahora Glosario; en los PDF, en «Subrayados y marcadores») y al final del resumen en Word, Markdown, texto e impreso (se quita con una casilla).","☁️ Las consultas viajan con la copia de seguridad y la sincronización."]],
  ["3.8",["📊 Estadísticas: en Inicio, junto a «Ajustar», tu año de lectura: horas, días leídos (un punto por día que crece con los minutos), la racha más larga, libros terminados, subrayados por mes, los libros más subrayados y los autores del año. Puedes ir a años anteriores.","🖼 «Tu año leyendo»: una imagen con todo eso y las portadas de lo terminado, para guardarla o compartirla.","🌐 Wikipedia: en los subrayados cortos (un nombre, un lugar), un botón busca el artículo y te enseña el principio, con «Añadir a la nota».","📚 En la Biblioteca salen el título y el autor bajo cada portada («Con títulos», en «Ordenar y ver»; «Solo portadas» sigue ahí).","📄 Los PDF cuya primera página es solo texto llevan una portada con el título y el autor en vez de la página en miniatura.","📖 La portada del libro ya no se amplía con un toque: un toque saca las barras y dos toques la amplían.","➖ Abajo, el capítulo dice lo mismo que arriba («Parte I › Capítulo primero») y, con las barras a la vista, ya no se lee medio renglón cortado.","🏠 Inicio: si no tienes ningún libro empezado, primero lo que hay para leer y los objetivos en una fila."]],
  ["3.7.2",["📜 Desplazamiento continuo en el iPhone: el texto vuelve a bajar con el dedo. Al poner el dedo ya no cambia nada en la pantalla hasta pasado un momento, y el desplazamiento solo se frena cuando de verdad estás subrayando."]],
  ["3.7.1",["🔍 Fuera la lupa: al subrayar ya no sale el recuadro con el texto en grande encima del dedo (en los EPUB ni en los PDF). Lo demás de la 3.7 sigue igual."]],
  ["3.7",["🖍 Subrayar va más fluido: mientras arrastras solo se pinta lo nuevo, así que no va a saltos aunque el capítulo tenga cientos de subrayados (antes, con 300, cada movimiento tardaba unos 22 ms; ahora, menos de 1).","🔍 Lupa: encima del dedo se ven en grande la palabra que tapas y las de alrededor, con lo subrayado en su color.","👆 La palabra se coge un poco por encima del dedo: la que ves, no la que queda debajo de la yema.","⏳ Al mantener el dedo, la palabra se va coloreando: sabes que va a empezar a subrayar. Y al empezar, un toque de vibración (también en el iPhone).","↔️ Tiradores: al soltar, el subrayado lleva dos asas en sus extremos; arrástralas para alargarlo o acortarlo sin rehacerlo (se queda con su nota). Tocar fuera las quita.","➡️ Al llegar al borde se pasa de página algo antes, y una barra en ese lado se va llenando para que lo veas venir.","📄 Todo esto, también en los PDF y en «Leer como texto»."]],
  ["3.6",["📄 Los PDF tienen la barra de abajo nueva, como los EPUB: el capítulo, la barra partida en capítulos, tus subrayados en color, lo que queda y el globo al arrastrar.","🔎 «Leer como texto» en los PDF: lo que buscas sale señalado en el texto, y ya no se repiten en cada página las cabeceras y los pies (el título del libro, el del capítulo…).","🌐 Traducir: en los libros en otro idioma, al tocar un subrayado sale «Traducir». La traducción aparece debajo y puedes añadirla a la nota con un toque.","📱 En el iPhone, la primera vez que abres un PDF con letra pequeña se ofrece leerlo como texto.","✨ Retoques: arriba de la barra se ve «4 de 5» (ya no «Capítulo 4 de 5», que no casaba cuando el libro tiene portada o prólogo); los avisos largos ya no se salen de la pantalla; y el renglón medio tapado por las barras se funde con ellas."]],
  ["3.5",["📊 Nueva barra de abajo en el lector: el nombre del capítulo y «Capítulo N de M» encima; la barra, partida en capítulos y rellena hasta donde vas; encima, una rayita por tus subrayados con su color; y debajo, lo que queda del capítulo y del libro. Al arrastrar, un globo dice a qué capítulo y página vas."]],
  ["3.4",["🏠 Inicio más claro en el iPhone: «Seguir leyendo» es una tarjeta ancha con la portada, por dónde vas, la barra de lo leído, lo que queda y el botón «Seguir»; los objetivos de lectura, uno debajo de otro, con las portadas de los libros del año.","📖 «La última vez…»: si vuelves a un libro tras tres días o más, verás las últimas líneas que leíste y tus últimos subrayados (se quita al pasar página; se apaga en Ajustes › «Al abrir la app»).","📝 Libros de texto (TXT y Markdown) y cómics (CBZ): se añaden como los EPUB y los PDF. El texto se lee con tu letra y tu tema y se subraya igual; los cómics, página a página como un PDF.","🖥 En el ordenador, con Biblioteca instalada en Chrome o Edge: abre los libros con doble clic o con «Abrir con › Biblioteca». Al mantener el icono, accesos directos a Seguir leyendo, Notas y Buscar.","✨ «Nuevo» más discreto en las portadas y las pestañas de la biblioteca avisan de que hay más deslizando."]],
  ["3.3",["✂️ Los PDF se ven más grandes en el iPhone: la app quita sola los márgenes blancos de alrededor del texto, igual en todas las páginas (se puede quitar en Aa › «Recortar los márgenes blancos»).","🤏 Pellizca con dos dedos para ampliar o reducir la página del PDF (en el ordenador, Ctrl + rueda o el pellizco del panel táctil).","📃 «Leer como texto» (Aa del PDF): el texto del PDF sin las páginas, con tu letra, tu tamaño y tu tema, como un libro EPUB. Se subraya igual y los subrayados son los mismos en las dos vistas. «Pág. N» encima de cada página la enseña como está en el PDF (para las tablas y las imágenes).","🖍 «PDF con tus subrayados» (en «Subrayados y marcadores»): una copia del PDF con tus subrayados y tus notas dentro, para verlos en Vista Previa, GoodReader o Adobe, o para mandárselo a alguien."]],
  ["3.2",["📄 Los PDF, como los EPUB: «Volver a donde estaba» tras un salto, flechas « » para saltar de capítulo y lo que te queda del capítulo y del libro abajo; pantalla siempre encendida, más oscuro que el brillo mínimo y la hora (en Aa › Pantalla); y, al tocar un subrayado, diccionario y vocabulario, etiquetas, fijar, enlazar con otra nota y la tarjeta con la cita. En «Subrayados y marcadores», las notas del libro y el resumen.","📖 En Aa del PDF: dos páginas una al lado de otra con el iPad o el ordenador en horizontal, y desplazamiento continuo (todas las páginas seguidas, de arriba abajo).","🔎 «Buscar en todo» mira también dentro de los PDF y lleva a la página, con lo encontrado señalado.","🖨 PDF escaneados: la app avisa de que no tienen texto y explica cómo pasarles el reconocimiento de texto en el ordenador; después, «Elegir el PDF con texto…» cambia el archivo y sigues donde ibas, con tus marcadores, colecciones y notas.","✈️ Los PDF se abren sin conexión también justo después de actualizar la app."]],
  ["3.1",["🖍 Subrayar en los PDF: toca el lápiz de arriba, elige el color y arrastra el dedo sobre el texto; o, sin entrar en el modo, mantén el dedo sobre una palabra y arrastra. «Borrar» quita lo que arrastras.","📝 Toca un subrayado para cambiarle el color, escribirle una nota, copiar la cita o borrarlo (va a la papelera). Están en «Subrayados y marcadores» del propio PDF, en Notas con los de todos tus libros, en el resumen (con su página) y en tus otros dispositivos.","Si el PDF es un escaneo sin texto, no se puede subrayar."]],
  ["3.0",["📄 Libros en PDF: añádelos como los EPUB (con «Añadir libro», desde tu carpeta o eligiendo su archivo cuando salen en gris). Llevan su portada, su título y su autor, y una marca «PDF» en la biblioteca.","📖 Al leer un PDF: pasa página tocando a los lados, deslizando o con las flechas; índice del PDF y miniaturas de las páginas; marcadores; buscar en el texto (lo encontrado se resalta); tamaño (página entera, al ancho, más grande) y colores invertidos para leer de noche. Recuerda la página en todos tus dispositivos.","Subrayar en los PDF llega en la próxima entrega."]],
  ["2.38",["⚡ Más rápida con muchos libros: la biblioteca pone las portadas a medida que bajas, en vez de todas a la vez, y Notas abre y busca varias veces más deprisa aunque tengas miles de subrayados.","🧹 Limpiar la biblioteca (en Ajustes y en «Ordenar y ver»): libros repetidos, libros sin portada (busca las portadas en Open Library y Apple Books y pones solo las que marques), autores escritos de varias maneras para unirlos en una, y libros sin archivo en este dispositivo agrupados por carpeta."]],
  ["2.37",["📱 Con el iPhone en horizontal, el texto ocupa todo el ancho de la pantalla: ya no quedan grandes huecos a los lados y caben más palabras en cada página."]],
  ["2.36.2",["🛟 Si al publicar una versión nueva algún archivo llega vacío, la app no se instala a medias: sigue con la versión anterior y vuelve a intentarlo."]],
  ["2.36.1",["🛟 Arreglo: un libro que habías quitado de la biblioteca y luego traías con «Importar de Libros de Apple» se volvía a quitar solo al sincronizar. Ya no pasa. Si te falta alguno, vuelve a añadir su archivo: recupera sus subrayados y sus colecciones."]],
  ["2.36",["🗑 Papelera: lo que borras (subrayados y notas) se guarda 30 días. Está en Notas, al final de la lista, y en Ajustes: puedes recuperar uno, varios o todos, y vuelven a su sitio en el libro y en tus otros dispositivos.","💬 Citas para hoy, en Inicio: cada día, tres de tus subrayados antiguos para releerlos. Toca una para ir a su página, o «Otras tres» para cambiarlas.","📏 Líneas más cómodas en el iPad y el Mac: la columna se queda en unas 65 letras por línea, lo más cómodo para leer. En Aa › Personalizar texto › «Ancho de la línea» puedes elegir Cómoda, Media (como antes) o Ancha.","✍️ Los autores que venían con el año pegado («Pankaj Garg 2019») salen ahora sin él. Lo que cambiaste a mano en «Datos del libro» no se toca."]],
  ["2.35",["🖍 En cada libro, la cifra de subrayados lleva ahora un icono de subrayador (antes era un lápiz) y, en el ordenador, al pasar el ratón por encima dice «998 subrayados»."]],
  ["2.34.1",["🗂️ Importar de Libros de Apple trae también tus colecciones de Libros, con el mismo nombre, y marca como «Para leer» los que tenías allí. Si ya has importado, «Repasar también los ya importados» las añade sin duplicar nada."]],
  ["2.34",["🍎 Importar de Libros de Apple (en Ajustes): trae los libros que tenías en Libros del Mac con sus subrayados en su sitio y en su color, los marcadores y la página por la que ibas. Usa el archivo «libros-de-apple.json» y los EPUB de tu carpeta Biblioteca (la carpeta conectada, la carpeta entera o los libros que elijas).","📅 Cada libro importado lleva como fecha de adición la de tu primer subrayado, y entra en la colección de su año («Leídos en 2022»…): así puedes ordenarlos por cuándo los leíste.","🔎 Si un subrayado no está donde decía Libros (otra edición), se busca su texto en el libro; lo que no aparece se guarda en «Notas del libro». Se puede parar y seguir otro día, y volver a importar no duplica nada."]],
  ["2.33",["🖼 Más portadas: «Datos del libro» (en el botón ··· de cada libro) busca ahora también en Apple Books. Si a Open Library le falta la portada de tu libro, toca una de las de Apple Books: trae solo la portada y deja los demás datos como están. La revisas antes de guardar."]],
  ["2.32",["🎨 Al subrayar, junto a «Subrayado guardado · Deshacer» salen los cuadraditos de tus colores: toca uno y el subrayado que acabas de hacer cambia de color al momento, sin abrir nada. Cada cuadradito lleva su forma (★ ◆ ? #) y el elegido queda marcado con ✓ y un aro."]],
  ["2.31",["🖍 Dos subrayados seguidos ya no se funden en una sola franja: entre uno y otro queda un hueco, y cada uno empieza y acaba con su esquina. Así se ve dónde acaba una frase subrayada y empieza la siguiente, aunque sean del mismo color."]],
  ["2.30.1",["🖍 El subrayado sale al momento al soltar el dedo, sin esperar a que se guarde.","🔎 Registro de parones: si la app se queda parada unos segundos, se apunta cuánto y qué estaba haciendo. Está en Ajustes › Acerca de y versión, con un botón para copiarlo. Solo se guarda en este dispositivo."]],
  ["2.30",["🖍 El subrayado ya no se queda con la coma, el punto y coma ni los dos puntos del final: si arrastras hasta «…de la tarde,», se subraya «…de la tarde». El punto, la interrogación y la exclamación se quedan, porque cierran la frase. Los subrayados que ya tenías no cambian."]],
  ["2.29",["⏩ Saltar de capítulo: mientras lees, a los lados del número de página hay dos flechas. » va al capítulo siguiente; « vuelve al principio del capítulo en el que estás y, si ya estás al principio, al anterior. Después de saltar sale «Volver a donde estaba».","Si prefieres la página sin nada, quítalas en Aa › Pantalla › «Flechas para saltar de capítulo»."]],
  ["2.28",["📓 Notas del libro y valoración: en la hoja de cada libro (y en el lector, en Subrayados y notas › «···») puedes apuntar lo que quieras del libro entero, sin atarlo a un subrayado, y ponerle de 1 a 5 estrellas. Van en el resumen, en la copia y en tus otros dispositivos.","🏁 Ficha de cierre: al terminar un libro, el aviso trae un botón para valorarlo, escribir la idea general, cambiar la fecha en que lo terminaste y dejar tus notas. En «Ordenar y ver» hay un orden nuevo: «Mi valoración».","❝ Copiar cita con su referencia: en Ajustes › «Al copiar una cita» eliges entre referencia corta (título, autor y página), completa (autor por apellido, título, editorial, año, capítulo y página) o solo el texto. El botón de cada subrayado ahora es «Copiar cita»."]],
  ["2.27",["⚙️ Ajustes en apartados que se abren y se cierran, cada uno con su estado en una línea («Sincronizar · Conectado», «Copia de seguridad · Última: 11 dic.»). Y el botón de Ajustes ahora es una rueda dentada.","📚 La cabecera de Biblioteca cabe en una sola fila en el iPhone («Elegir varios libros» pasa a «Ordenar y ver»). En Buscar, Filtrar y Ordenar solo salen cuando buscas algo. La pestaña se llama Biblioteca también arriba.","🖼️ En «Ordenar y ver»: tamaño de las portadas (pequeñas, medianas o grandes). En el iPad vertical caben más portadas por fila, y la barra de Elegir ya no se sale por la derecha.","📝 Notas: libro y orden quedan detrás de «···», la fecha es corta y la página va junto a ella. Los filtros llevan la forma ★ ◆ ? # más grande.","📖 La hoja de cada libro pone Resumen, Para leer, Terminado y Colecciones en una fila, y un solo «Quitar…» al final.","🏠 Inicio más compacto, con «Últimos subrayados» y «Repasar palabras de hoy».","🎨 Iconos de línea en vez de emojis, «NUEVO» y los enlaces en burdeos (nada de azul suelto), portadas algo más suaves en oscuro, y una política de seguridad de contenido como segunda barrera para los libros."]],
  ["2.26",["💾 Si tienes la carpeta de tus libros conectada en el ordenador, lo que se guarda en «_subrayados» ya cuenta como copia de seguridad: el aviso de «Hacer copia» deja de salir, también en el iPhone y el iPad si sincronizas.","✏️ El aviso ya no dice «Ahora solo están en este móvil» cuando tus subrayados están también en tu servidor de sincronización."]],
  ["2.25",["🅰️ Literata ya viene dentro de la app: elígela en Aa › Personalizar texto, en todos tus dispositivos (también en Windows), con su cursiva y su negrita de verdad. Es la letra que hizo Google para leer libros en pantalla.","Si la habías añadido tú como letra propia, ya no te hace falta: puedes quitarla en «Tus letras»."]],
  ["2.24",["🔄 Sincronizar ya no tiene tope: tus subrayados y notas viajan en paquetes, y solo se sube y se baja el de lo que ha cambiado (por ejemplo, el del libro que estás leyendo). Antes se subía todo en cada cambio y, con muchísimos subrayados, podía dejar de caber.","📱 Para que todo siga sincronizando, actualiza Biblioteca en todos tus dispositivos (basta con cerrarla del todo y volver a abrirla). Uno sin actualizar avisa de que tiene que hacerlo y no pierde nada: lo suyo se sube en cuanto se actualiza."]],
  ["2.23",["⚡ Más ligera con muchos libros: las portadas se guardan aparte y en pequeño, así que volver a la biblioteca, pasar página, sincronizar y hacer la copia automática ya no cargan con todas las portadas. Los libros que ya tenías se pasan solos la primera vez.","🔍 «Dentro de los libros» busca mucho más deprisa: cada libro se prepara una sola vez y la búsqueda solo compara.","🔑 Tu servidor de sincronización ya no deja probar claves sin freno: tras diez claves equivocadas seguidas desde un mismo sitio, espera 15 minutos. La clave de una biblioteca nueva tiene que tener 12 caracteres o más, y en Ajustes › Sincronizar entre dispositivos puedes cambiar la tuya."]],
  ["2.22",["🅰️ Tus letras con cursiva y negrita de verdad: en Aa › Personalizar texto › «Añadir letra…» puedes elegir a la vez varios archivos de la misma letra (por ejemplo Literata-Regular, Italic, Bold y BoldItalic, o sus dos «VariableFont»). Se juntan en una sola letra y el libro usa su cursiva y su negrita en vez de imitarlas.","Si ya habías añadido una letra, sigue ahí con su nombre corto (Literata en vez de Literata-Regular): solo tienes que añadirle sus otros archivos."]],
  ["2.21.1",["🔄 Arreglado: si la sincronización fallaba justo al subir (sin cobertura, o al cerrar la app), lo último que habías subrayado o leído no llegaba a tus otros dispositivos hasta que hacías otro cambio. Ahora se queda pendiente y se sube en cuanto se puede.","🖍 Arreglado: en el iPhone, la barra de colores de Subrayar tapaba la última línea de la página.","⚠ Si la sincronización lleva más de un día fallando, o este dispositivo se ha desconectado, sale un aviso en la biblioteca (antes solo se veía en Ajustes)."]],
  ["2.21",["🔤 Vocabulario: cada palabra que buscas en el diccionario desde un libro se guarda en Notas › Vocabulario, en dos listas, Castellano e Inglés, con la frase del libro donde salió. Escribe tu definición o tu traducción (en inglés trae sola la definición), repasa con tarjetas y exporta a Word, Markdown o Anki.","🔆 Al leer, en Aa › Pantalla: la pantalla ya no se apaga sola mientras lees, puedes poner la página más oscura que el brillo mínimo (con tono cálido) y ver la hora en una esquina.","🔍 Toca una imagen del libro (un mapa, un gráfico) para verla en grande: amplía con dos dedos y cierra con ✕ o deslizando hacia abajo.","📱 Si en otro dispositivo ibas por otra página, al abrir el libro te lo dice («Ibas por la p. 120 en el iPad») y eliges si ir o quedarte.","🅰️ Tu propia letra: en Aa › Personalizar texto › «Añadir letra…» elige un archivo .ttf u .otf. La letra elegida pasa a tus otros dispositivos.","📖 En Ajustes › Al abrir la app puedes elegir ir directamente al último libro, por donde ibas."]],
  ["2.20",["✏️ Datos del libro: en el botón ··· de cada libro, «Datos del libro» deja cambiar el título, el autor, la serie y su número, el año, la editorial, el idioma y la portada (con una imagen tuya o sin portada). Se ve igual en todos tus dispositivos.","📚 «Buscar en Open Library»: con el ISBN (si el libro lo trae, ya sale puesto) o con el título y el autor, trae los datos y la portada; los revisas antes de guardar. «Volver a los datos del archivo» deshace todo."]],
  ["2.19",["🔎 «Buscar» busca en todo: además del título y el autor, en tus subrayados y notas de todos los libros y en el texto de dentro de tus libros. Toca un resultado para ir a esa página, o «Ver todas en el libro». La primera vez que busca dentro de un libro tarda un poco más.","👤 Autores y Series se hacen solos con los datos de cada libro: en la barra lateral (o arriba, en el iPhone) ves todos tus autores y tus series, y dentro de una serie los libros van en su orden.","✓ Arreglado: «Para leer» y «Terminado» ya no vuelven solos desde otro dispositivo. Gana el último cambio que hiciste."]],
  ["2.18",["🗂️ Colecciones dentro de colecciones: crea «Civil» dentro de «Derecho» (o mueve una colección dentro de otra con «Cambiar el nombre o el lugar»). Un libro de «Civil» sale también en «Derecho».","📁 Tu carpeta Libros de iCloud Drive, con sus subcarpetas, sale sola como colecciones en «Carpeta de libros». Se rellena con lo que apunta el ordenador con la carpeta conectada.","☑️ «Elegir»: marca varios libros a la vez y mételos en una colección, en «Para leer», márcalos como terminados o quítalos.","🔎 «Filtrar»: combina estado, colección, carpeta, idioma y si tiene subrayados, y guarda la combinación como una vista con nombre.","🔀 Segundo orden en «Ordenar y ver»: por ejemplo, por autor y, dentro de cada autor, por año."]],
  ["2.17",["🖍 La barra de subrayar es más bonita: colores redondos con su forma siempre visible, el elegido se marca con un aro, y en el iPad y el ordenador todo va en una sola franja centrada."]],
  ["2.16",["📍 Cada libro guarda dónde está su archivo. El ordenador con la carpeta conectada lo apunta solo (por ejemplo, «Biblioteca › Libros › Historia») y se ve en el iPad y el iPhone al tocar un libro en gris, junto con el nombre del archivo. También puedes escribirlo tú en las opciones del libro (···)."]],
  ["2.15",["🔔 El aviso «Subrayado guardado · Deshacer» sale abajo, más pequeño, dura menos y ya no se queda encima al cambiar de pantalla.","★ Cada tipo de subrayado lleva además una forma (★ Importante, ◆ Idea, ? Duda, # Dato) y los nombres de la barra de colores son más grandes y caben enteros.","🗂️ Subrayados y notas: arriba solo el buscador y los filtros; ordenar, mapa, elegir y exportar salen con el botón «···». La página va junto a la fecha.","🅰️ Aa más corta: tamaño, temas y apariencia a la vista; «Personalizar texto» y «Subrayado» se abren aparte (recuerda cuáles dejas abiertos). En el ordenador solo salen los tipos de letra que tiene.","✕ Las hojas se cierran con el aspa de arriba, sin botón repetido abajo. La hoja de Contenido, Marcadores y Notas lleva el título del libro.","🎨 «Añadir libro» solo donde se ven los libros; el Resumen exporta con botones iguales y con icono; en el iPad la barra lateral usa los colores de la app.","🔎 Detalles: letra algo mayor en la barra del lector, botones de arriba de 44 pt, «Recientes primero / Antiguos primero», «Volver» con texto en el Resumen y nada de «última página del capítulo» en la portada."]],
  ["2.14.1",["⬅️ Arreglado: en algunos libros, Aa › Alineación › «Izquierda» no hacía nada porque el propio libro pedía el texto justificado. Ahora manda lo que eliges en Aa; lo que el libro centra sigue centrado."]],
  ["2.14",["🗺️ Mapa del libro: en Subrayados y notas, botón «Mapa». Ves en una franja dónde has subrayado a lo largo del libro y, por apartados del índice, cuántos subrayados y notas tiene cada uno. Toca un apartado para ir a su primer subrayado. En la barra de abajo del libro también salen unas rayitas donde hay subrayados.","📑 Resumen por capítulos: en el resumen puedes escribir tu propio resumen de cada capítulo, que sale bajo su título en Word, Markdown y PDF. Además, si quieres, un índice de capítulos al principio y cada capítulo en una página nueva.","✏️ Apple Pencil en el iPad: al pasar el Pencil por el texto se subraya al momento con el último color, sin mantener ni entrar en Subrayar. Con el dedo todo sigue igual. En Aa › Subrayado puedes elegir que el Pencil subraye, borre o funcione como el dedo."]],
  ["2.13",["➖ En Aa › Guiones puedes elegir «Sin guiones»: las palabras ya no se parten al final de la línea. Con el texto justificado, los espacios entre palabras pueden salir algo más anchos; con «Izquierda» no."]],
  ["2.12",["🔠 Cada libro puede tener su propio tamaño de letra: en Aa, marca «Solo en este libro» y cambia el tamaño. Los demás libros siguen con el tamaño general. Quitando la marca, el libro vuelve al general."]],
  ["2.11",["🧹 En Ajustes › Sincronizar entre dispositivos, «Libros que aún guarda tu servidor»: ves qué libros quedaron subidos y los borras para liberar sitio. Solo deja borrar los que ya tienes en este dispositivo, comprobados uno a uno, y puedes guardar antes una copia del archivo."]],
  ["2.10",["📁 En el ordenador, con Chrome o Edge: en Ajustes, «Conectar la carpeta» de tus libros (por ejemplo, iCloud Drive › Biblioteca). La app une sola los libros que te faltan y te deja añadir libros desde la carpeta.","📝 Tus subrayados, también en tu carpeta: la app guarda en «_subrayados» un resumen de cada libro (.md, se abre con cualquier programa) y una copia completa (.json), y los pone al día sola."]],
  ["2.9",["☁︎ Los libros ya no se suben a tu servidor: cada dispositivo usa el archivo que tú le das, por ejemplo de tu carpeta de libros de iCloud Drive. Solo viajan los subrayados, las notas, los marcadores y la página.","📚 Un libro que tienes en otro dispositivo sale aquí en gris, con todo lo suyo. Tócalo y elige su archivo: se une solo y sigues donde lo dejaste. Puedes elegir varios a la vez.","🧹 En el botón ··· de cada libro, «Quitar solo de este dispositivo» libera sitio sin perder nada, y el libro sigue en tus otros dispositivos."]],
  ["2.8.1",["📖 Más texto en cada página: al leer, el texto llega hasta justo encima del número de página. Solo en el modo Subrayar la página se acorta un poco, para que la barra de colores no tape nada."]],
  ["2.8",["🛟 Red de seguridad para tus subrayados: la app guarda sola una copia al día, otra cada vez que se actualiza y otra antes de recuperar o fusionar. Tu servidor de sincronización guarda además las versiones anteriores.","↩️ En Ajustes › Copia de seguridad, «Recuperar lo perdido»: eliges una copia de antes, ves qué falta (subrayados, notas, marcadores, la página por la que ibas) y recuperas solo eso, sin tocar lo que tienes ahora."]],
  ["2.7",["🖍️ Ajustes del subrayado en Aa › Subrayado: intensidad del color, forma (franja entera, media franja como un rotulador o solo una línea), esquinas redondeadas o rectas, grosor de la línea, velocidad al subrayar y tus propios colores. Se ve una muestra al momento y se sincroniza con tus otros dispositivos."]],
  ["2.6",["🔀 Muchas más formas de ordenar tus libros en «Ordenar y ver»: por fecha en que los añadiste, lo leído, el tiempo que queda, la longitud, la fecha en que los terminaste o los que tienes abandonados.","✍️ También por lo que has hecho en cada libro (subrayados y notas, el último subrayado o el tiempo que llevas leyéndolo) y por sus datos: año, editorial, idioma, serie o colección.","🔤 El título se ordena sin el artículo («El nombre de la rosa» va en la N) y el autor por el apellido. Cada orden se puede poner al revés, y bajo cada libro se ve el dato por el que está ordenado."]],
  ["2.5.3",["✨ En el iPhone, el iPad y Safari del Mac el subrayado es más suave: una sola franja por renglón con las esquinas redondeadas, sin cortes ni zonas más oscuras, y crece con suavidad mientras arrastras el dedo. En oscuro, colores más apagados."]],
  ["2.5.2",["🖍️ Arreglado: en el iPhone, el iPad y Safari del Mac el subrayado se guardaba pero no se veía en la página. Ahora se pinta al momento, mientras arrastras el dedo."]],
  ["2.5.1",["☁️ Los libros de más de 25 MB ya se sincronizan: el servidor los guarda en partes. Ahora el límite es de 95 MB por libro."]],
  ["2.5",["📜 Desplazamiento continuo, como en Libros: en Aa › «Al leer» elige «Desplazamiento continuo» y el capítulo se lee bajando con el dedo, sin pasar páginas. Al final de cada capítulo, un botón te lleva al siguiente. Se subraya igual: mantén el dedo sobre una palabra y arrastra, o con «Subrayar»."]],
  ["2.4.1",["🖼️ Arreglado: en el iPhone, alguna portada salía rota (con un «?») después de sincronizar. Ahora las portadas se guardan de otra forma y las que estaban rotas se rehacen solas desde el libro."]],
  ["2.4",["☁️ Sincronizar entre dispositivos: en Ajustes conecta tu iPhone, tu iPad y tu Mac con la misma clave y tendrás en todos los mismos libros, subrayados, notas y la página por la que vas. Se guarda solo, en tu propio servidor.","🤝 No se pisa nada: si cambias algo en dos dispositivos a la vez, se juntan los cambios, gana la nota más reciente y lo que borras se borra en todos. Si quitas un libro, se quita también en los demás."]],
  ["2.3.3",["🛟 «Recuperar o fusionar una copia» ya no da «no es una copia» si al elegirla escoges la carpeta descomprimida, o si el iPhone o el Mac le han cambiado el nombre. Si eliges un libro EPUB por error, lo añade a tu biblioteca."]],
  ["2.3.2",["🔄 Al recuperar una copia en un móvil nuevo y añadir después el libro, vuelven también la página por la que ibas, los marcadores, las colecciones y la introducción del resumen.","🔖 Un marcador quitado ya no vuelve a aparecer al fusionar una copia de otro dispositivo, y los ajustes del resumen se quedan con el cambio más reciente."]],
  ["2.3.1",["🐈‍⬛ Icono nuevo: un gato dormido sobre una pila de libros, en negro sobre fondo ocre. El icono instalado no cambia solo. Si quieres el nuevo, antes guarda una copia completa en Ajustes, porque al quitar la app se borran sus libros. Después quítala de la pantalla de inicio o del Dock, vuelve a añadirla y recupera la copia."]],
  ["2.3",["📖 El texto se parece más al de Libros: justificado, con los títulos centrados, las sangrías, las versalitas y los tamaños que puso el editor (se puede quitar en Aa › «Respetar el estilo del libro»).","🖥️ En el ordenador las barras se esconden y salen al mover el ratón; mientras lees solo se ve el título del libro arriba y el número de página abajo. La barra de abajo ya no corta el texto.","📌 Las llamadas a notas al pie salen pequeñas, elevadas y de color. En Aa: interlineado «Muy junto» y columna «Ancha».","🔢 Si el EPUB trae la numeración de la edición impresa, abajo sale ese número de página."]],
  ["2.2",["🔄 Varios dispositivos: «Recuperar o fusionar una copia» ya no pisa nada. Suma los libros y subrayados nuevos, se queda con la versión más reciente de cada nota y respeta lo que borraste. Así puedes llevar la copia completa por iCloud Drive entre tu iPhone, iPad y Mac.","📍 También se queda con la posición de lectura más reciente de cada libro, y al terminar te dice qué ha fusionado."]],
  ["2.1",["📝 Nueva sección «Notas» con los subrayados y las notas de todos tus libros: busca, filtra por color, etiqueta o libro, y toca una nota para abrirla en su página.","🏷️ Notas con más funciones: etiquetas, fijar las importantes arriba, enlazar una nota con otra y ordenarlas a tu manera con Subir y Bajar.","🖼️ Tarjeta de cita: convierte un subrayado en una imagen con el libro, el autor y la página, para compartirla (cuadrada, vertical o de historia).","⏱️ Tiempo que queda: abajo del libro y en «Seguir leyendo» se ve cuánto falta para acabar el capítulo y el libro, según tu ritmo de lectura."]],
  ["2.0",["📚 Nueva biblioteca como la de Libros: Inicio con «Seguir leyendo» y objetivos de lectura, y en el ordenador o el iPad una barra lateral con Todo, Para leer, Terminados y tus colecciones. Portadas en cuadrícula o en lista.","🎨 Temas de lectura Original, Silencio, Papel, Negrita, Calma y Enfocado, en claro u oscuro, con los tipos de letra del iPhone (Charter, Georgia, Iowan, Palatino, New York…). En pantallas anchas, dos páginas.","🗂️ Contenido, Marcadores y Subrayados y notas como en Libros, con número de página.","📝 Subrayados y notas con más funciones: buscar, filtrar por color o por las que tienen nota, ordenar por página o por fecha, editar la nota y el color sin salir, y elegir varios para copiarlos, cambiarles el color o borrarlos."]],
  ["1.1",["✍️ Subraya sin entrar en el modo: mantén el dedo sobre una palabra y arrastra. Y ahora se puede subrayar de un capítulo al siguiente.","📌 Notas al pie en una ventanita, botón «Volver a donde estaba», marcapáginas, búsqueda en el libro y una barra para moverte por todo el libro. La página sigue al dedo al pasarla.","📝 Resumen: retocar el texto de una cita, indicar dónde está cada una y elegir qué tipos de subrayado entran.","📚 Biblioteca: buscar, ordenar y colecciones; al quitar un libro puedes guardar sus subrayados; copia completa con los libros y recordatorio de copia.","📖 Botón de diccionario al tocar una palabra subrayada; y los subrayados se ven también en móviles con iOS antiguo."]],
  ["1.0.1",["🖥️ En pantallas anchas, el aviso de biblioteca vacía ocupa todo el ancho.","📱 En móviles pequeños, la barra de colores ya no tapa las últimas líneas de la página."]],
  ["1.0",["📚 Primera versión: biblioteca de tus libros EPUB, con portadas y «seguir leyendo».","✍️ Subrayar con el dedo, sin menús: pasa el dedo sobre el texto y queda marcado. Cinco estilos y una goma.","📝 Notas en cada subrayado y resumen del libro, ordenado por capítulos, para Word, Markdown, copiar o imprimir."]]
];
/* ===================== UTILIDADES ===================== */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store={get(k,d){try{const v=typeof GRANDE!=="undefined"&&GRANDE.lleva(k)?GRANDE.get(k):localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{const j=JSON.stringify(v);if(typeof GRANDE!=="undefined"&&GRANDE.lleva(k))return GRANDE.set(k,j);if(localStorage.getItem(k)===j)return true;localStorage.setItem(k,j);return true}catch(e){return storeLleno(k,v)}}};
/* 3.24: sin sitio para los datos pequeños (vocabulario, cuadernos, Wikipedia, colecciones…). Antes se perdía el cambio sin decir nada.
   Se tira lo que la app sabe rehacer (listas de la nube, índice de la carpeta, búsquedas recientes, registro de fallos) y se prueba
   otra vez; si aun así no cabe, se avisa y quien guardaba recibe «false». */
const STORE_REHACE=["bib.ln-lista","bib.lp-lista","bib.carp-idx","bib.buscadas","bib.diag","bib.err"];
function storeLleno(k,v){
  let j;try{j=JSON.stringify(v)}catch(e){return false}
  for(const x of STORE_REHACE){if(x===k)continue;try{if(localStorage.getItem(x)==null)continue;localStorage.removeItem(x);localStorage.setItem(k,j);return true}catch(e){}}
  if(!STORE_REHACE.includes(k)){clearTimeout(storeLleno.t);storeLleno.t=setTimeout(()=>avisoNoGuarda("No queda sitio en este dispositivo y lo último no se ha guardado."),40)}
  return false;
}
function avisoNoGuarda(t){const a=document.getElementById("aviso-guardado");if(a){a.textContent="⚠ "+t+" Haz una copia en Ajustes › Copia de seguridad y libera sitio.";a.hidden=false}try{toast("⚠ "+t);toast.dura(6000)}catch(e){}}
/* 3.24: conexiones con las bases de datos. Safari las corta a veces (sobre todo tras un rato en segundo plano) y la app se quedaba con la
   conexión muerta: ni subrayados ni página se guardaban hasta cerrarla. Ahora se comprueba cada vez que se usa y, si está cortada, se abre otra. */
const IDB_CON=new Map();
function idbAbre(nombre,ver,sube){
  const c=IDB_CON.get(nombre);
  if(c){if(!c.db)return c.p;
    try{c.db.transaction(c.db.objectStoreNames[0]);return Promise.resolve(c.db)}catch(e){IDB_CON.delete(nombre)}}
  const n={db:null},fuera=()=>{if(IDB_CON.get(nombre)===n)IDB_CON.delete(nombre)};
  n.p=new Promise((ok,no)=>{
    if(!window.indexedDB){no(new Error("sin indexedDB"));return}
    const r=indexedDB.open(nombre,ver);r.onupgradeneeded=()=>sube(r.result);
    r.onsuccess=()=>{const d=r.result;n.db=d;d.onclose=fuera;d.onversionchange=()=>{d.close();fuera()};ok(d)};
    r.onerror=()=>{fuera();no(r.error)}});
  IDB_CON.set(nombre,n);n.p.catch(fuera);return n.p;
}
const idbCortada=e=>/^(InvalidStateError|UnknownError|AbortError|TransactionInactiveError)$/.test(e&&e.name||"");
// repite una vez, con una conexión nueva, lo que falla porque la conexión se ha cortado
const idbReintenta=(nombre,f)=>async(...a)=>{try{return await f(...a)}catch(e){if(!idbCortada(e))throw e;IDB_CON.delete(nombre);return f(...a)}};
function verCmp(a,b){const x=String(a).split(".").map(Number),y=String(b).split(".").map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0}
const nuevoId=()=>"m"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const IC={esencial:'<circle cx="12" cy="9" r="5.5"/><path d="M8.6 13.4L7 21l5-2.6 5 2.6-1.6-7.6"/>',repaso:'<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 21v-5h-5"/>',parrafo:'<path d="M11 4v16M16 4v16M19 4h-9a4.5 4.5 0 0 0 0 9h1"/>',leer:'<path d="M3 5.5c2.5-1.3 5.8-1.3 9 .8 3.2-2.1 6.5-2.1 9-.8v13c-2.5-1.3-5.8-1.3-9 .8-3.2-2.1-6.5-2.1-9-.8z"/><path d="M12 6.3v13.5M6 9.5h3M6 12.5h3M15 9.5h3M15 12.5h3"/>',vista:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',xray:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.8-5.2 5.5-5.2 1.3 0 2.5.4 3.4 1.2"/><circle cx="17" cy="15" r="3"/><path d="M19.2 17.2L22 20"/>',web:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',dic:'<path d="M2 5.5c2.5-1.3 6.5-1.5 10 1 3.5-2.5 7.5-2.3 10-1v13c-2.5-1.3-6.5-1.5-10 1-3.5-2.5-7.5-2.3-10-1z"/><path d="M12 6.5v13"/>',imagen:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 9"/>',traducir:'<path d="M4 5h8M8 3v2M5.5 5c.8 3 3 5.4 6 6.5M10.5 5c-.8 3.3-3 6-6.5 7.5"/><path d="M13 21l4-9 4 9M14.5 18h5"/>',chincheta:'<path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z"/><path d="M12 14v7"/>',ubic:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',disco:'<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',grafica:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',wiki:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
  mas:'<path d="M12 5v14M5 12h14"/>',ajustes:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  atras:'<path d="M15 5l-7 7 7 7"/>',adelante:'<path d="M9 5l7 7-7 7"/>',externo:'<path d="M7 17L17 7M9 7h8v8"/>',altavoz:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',arriba:'<path d="M5 15l7-7 7 7"/>',abajo:'<path d="M5 9l7 7 7-7"/>',lista:'<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  lapiz:'<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',aa:'<path d="M3 18L8 6l5 12M5 14h6M15 18l3-7 3 7M16 16h4"/>',
  resumen:'<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',
  mapa:'<path d="M4 20V12M9 20V6M14 20v-9M19 20V9"/>',
  persona:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/>',serie:'<rect x="3.5" y="4" width="4" height="16" rx="1"/><rect x="9.5" y="4" width="4" height="16" rx="1"/><path d="M15.5 5.5l3.5-1 2.5 15-3.5 1z"/>',
  lupa:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',marcador:'<path d="M7 3h10v18l-5-4-5 4z"/>',
  inicio:'<path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
  libros:'<path d="M4 5h4v15H4zM10 5h4v15h-4z"/><path d="M15.6 6.3l3.6-1 3.3 14.1-3.6 1z"/>',
  paraleer:'<circle cx="12" cy="12" r="8.5"/><path d="M10.5 8.5L14 12l-3.5 3.5"/>',terminado:'<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.5 2.5 4.9-5.3"/>',
  coleccion:'<path d="M5 7h14M5 12h14M5 17h14"/>',filtro:'<path d="M4 6h16M7 12h10M10 18h4"/>',carpeta:'<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',cerrar:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  panelmarc:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M13.5 5v8.5l2-1.6 2 1.6V5"/>',
  notas:'<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  compartir:'<path d="M12 3v12M8 7l4-4 4 4"/><path d="M7.5 10H6a1 1 0 0 0-1 1v9h14v-9a1 1 0 0 0-1-1h-1.5"/>',
  rejilla:'<rect x="4" y="4" width="7" height="7" rx="1.3"/><rect x="13" y="4" width="7" height="7" rx="1.3"/><rect x="4" y="13" width="7" height="7" rx="1.3"/><rect x="13" y="13" width="7" height="7" rx="1.3"/>',
  copiar:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  imprimir:'<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
  md:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M6.5 15V9l2.5 3 2.5-3v6M16.5 9v6M14.5 13l2 2 2-2"/>',
  vlista:'<rect x="4" y="5" width="4" height="5" rx="1"/><rect x="4" y="14" width="4" height="5" rx="1"/><path d="M11 7.5h9M11 16.5h9"/>',
  engranaje:'<path d="M10.3 3.5h3.4l.5 2.3 1.6.7 2-1.3 2.4 2.4-1.3 2 .7 1.6 2.3.5v3.4l-2.3.5-.7 1.6 1.3 2-2.4 2.4-2-1.3-1.6.7-.5 2.3h-3.4l-.5-2.3-1.6-.7-2 1.3-2.4-2.4 1.3-2-.7-1.6-2.3-.5v-3.4l2.3-.5.7-1.6-1.3-2 2.4-2.4 2 1.3 1.6-.7z"/><circle cx="12" cy="12" r="3"/>',
  movil:'<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  salvavidas:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M6 6l3.5 3.5M18 6l-3.5 3.5M6 18l3.5-3.5M18 18l-3.5-3.5"/>',
  sobre:'<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>',
  candado:'<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  actualizar:'<path d="M19 8a7.5 7.5 0 0 0-13.2-1.5M5 3.5v3.2h3.2M5 16a7.5 7.5 0 0 0 13.2 1.5M19 20.5v-3.2h-3.2"/>',
  escoba:'<path d="M14.5 3.5l-4 8M7 12.5l7.5 3.5-2 4.5H4.5zM9.5 13.5l-1.5 7M12 14.7l-1 5.8"/>',
  papelera:'<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  subrayador:'<path d="M14 4l6 6-7.5 7.5H9L7 15.5V12z"/><path d="M7 15.5L4 19h4.5L10 17.5"/><path d="M11 6.5l6.5 6.5"/>',
  cuaderno:'<path d="M7 3.5h10.5a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7z"/><path d="M7 3.5H5.5M7 20.5H5.5M4 7.5h3M4 12h3M4 16.5h3M10.5 8h5M10.5 11.5h5"/>',
  enlace:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
  nube:'<path d="M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6 1.6A3.4 3.4 0 0 0 7 18.5z"/>',
  nubebaja:'<path d="M9.3 18H7a3.4 3.4 0 0 1-.5-6.8 6 6 0 0 1 11.6-1.6 4.2 4.2 0 0 1-.4 8.4h-3"/><path d="M12 11.5v9.5M8.8 17.8l3.2 3.2 3.2-3.2"/>',
  nubeno:'<path d="M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6 1.6A3.4 3.4 0 0 0 7 18.5z"/><path d="M4 4l16 16"/>',
  comillas:'<path d="M10 7H6a1.5 1.5 0 0 0-1.5 1.5V12A1.5 1.5 0 0 0 6 13.5h4zM10 13.5c0 2.3-1.2 3.6-3.2 4M19.5 7h-4A1.5 1.5 0 0 0 14 8.5V12a1.5 1.5 0 0 0 1.5 1.5h4zM19.5 13.5c0 2.3-1.2 3.6-3.2 4"/>',
  escudo:'<path d="M12 3.5l7 2.5v5.5c0 4.3-2.8 7.3-7 9-4.2-1.700-7-4.700-7-9V6z"/><path d="M9 11.8l2.2 2.2 3.9-4.2"/>',
  importar:'<path d="M12 4v11M8 11l4 4 4-4"/><path d="M4.5 15.5V18a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2.5"/>',
  pulso:'<path d="M3 12.5h4l2.5-7 4.5 13 2.5-6H21"/>',
  info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.700v.1"/>',
  sincro:'<path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v4h-4M6 21v-4h4"/>'
};
// texto sin tildes ni mayúsculas y con la MISMA longitud (para buscar y luego señalar lo encontrado en el texto original)
/* Texto sin tildes y en minúsculas, con la misma longitud (cada letra se cambia por una sola: así las posiciones valen para el
   texto original). Desde la 2.23, con una tabla de las 65.536 letras hecha la primera vez: da lo mismo que antes, letra por
   letra, y es unas diez veces más rápido en textos largos (buscar dentro de los libros). */
let PLANO_T=null;
function plano(s){s=String(s||"");
  if(!PLANO_T){PLANO_T=new Uint16Array(65536);for(let i=0;i<65536;i++){const c=String.fromCharCode(i),d=(c.normalize("NFD")[0]||c).toLowerCase();PLANO_T[i]=d.length===1?d.charCodeAt(0):i}}
  const n=s.length,u=new Uint16Array(n);for(let i=0;i<n;i++)u[i]=PLANO_T[s.charCodeAt(i)];
  let o="";for(let i=0;i<n;i+=8192)o+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return o}
function iconos(raiz){(raiz||document).querySelectorAll("[data-i]").forEach(e=>{if(!e.firstChild)e.innerHTML=`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[e.dataset.i]||""}</svg>`})}
const icono=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
// extra (2.32): una pieza más dentro del aviso, antes del botón (los cuadraditos de color al subrayar)
function toast(msg,act,extra){const t=$("#toast");t.textContent=msg;t.classList.remove("act","con-col","arriba","sub-av","alto");
  if(extra){t.append(extra);t.classList.add("con-col")}
  if(act){const b=document.createElement("button");b.className="toast-act";b.textContent=act.label;b.addEventListener("click",()=>{t.classList.remove("on");act.fn()});t.append(b);t.classList.add("act")}
  t.classList.add("on");toast._h=location.hash;toast.dura(act?(extra?6500:4500):2600)}
toast.dura=ms=>{clearTimeout(toast._t);toast._t=setTimeout(()=>$("#toast").classList.remove("on"),ms)};
// 2.15: el aviso no sigue encima al cambiar de pantalla (lector, resumen, biblioteca)
addEventListener("hashchange",()=>{if(toast._h!==location.hash)$("#toast").classList.remove("on")});
const anuncia=m=>{const a=$("#anuncio");if(a)a.textContent=m};

/* ===================== PREFERENCIAS Y TEMA ===================== */
const PREF=Object.assign({tema:"auto",fsApp:"m",lector:{}},store.get("bib.pref",{}));
PREF.lector=Object.assign({fs:20,fsLibro:{},guiones:true,fuente:"tema",lh:1,margen:1,tema:"original",apariencia:"auto",justificar:true,negrita:false,dos:true,continuo:false,color:"amarillo",estilo:"libro",ancho:0,v:3,le:0,pe:0,pistas:0,pistasEn:false},PREF.lector);   // 3.14: le/pe espacio entre letras y palabras; pistas de palabras
if(!PREF.lector.v||PREF.lector.v<3){PREF.lector.v=3;PREF.lector.justificar=true;PREF.lector.estilo="libro"}   // 2.3: texto justificado y estilo del libro, como Libros (se pueden volver a cambiar en Aa)
if(!PREF.lector.fsLibro||typeof PREF.lector.fsLibro!=="object")PREF.lector.fsLibro={};   // 2.12: tamaño de letra propio de cada libro (en este dispositivo)
PREF.lector.sub=normSub(PREF.lector.sub);subColores(PREF.lector.sub);   // 2.7: ajustes del subrayado (Aa › Subrayado)
(()=>{ // de los fondos de la 1.x a los temas de la 2.0
  const MIG={auto:["original","auto"],blanco:["original","claro"],sepia:["calma","claro"],gris:["silencio","auto"],noche:["original","oscuro"]},P=PREF.lector;
  if(MIG[P.tema]){[P.tema,P.apariencia]=MIG[P.tema]}
  if(P.fuente==="serif")P.fuente="tema";else if(P.fuente==="sans")P.fuente="sf";
})();
// Temas como los de Libros: cada uno con su fondo, su letra y su versión oscura (colores en css/lector.css)
const TEMAS=[
  {id:"original",nombre:"Original",fuente:"newyork"},
  {id:"silencio",nombre:"Silencio",fuente:"newyork"},
  {id:"papel",nombre:"Papel",fuente:"charter"},
  {id:"negrita",nombre:"Negrita",fuente:"sf",negrita:true},
  {id:"calma",nombre:"Calma",fuente:"palatino"},
  {id:"enfocado",nombre:"Enfocado",fuente:"sf"}
];
const temaDe=id=>TEMAS.find(t=>t.id===id)||TEMAS[0];
const guardaPref=()=>store.set("bib.pref",PREF);
const mqOscuro=matchMedia("(prefers-color-scheme: dark)");
const esOscuro=()=>PREF.tema==="oscuro"||(PREF.tema==="auto"&&mqOscuro.matches);
const lectorOscuro=()=>PREF.lector.apariencia==="oscuro"||(PREF.lector.apariencia!=="claro"&&esOscuro());
function aplicaTema(){
  document.documentElement.dataset.t=esOscuro()?"oscuro":"claro";
  document.documentElement.dataset.fs=PREF.fsApp;
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.removeAttribute("media"));
  const tcs=[...document.querySelectorAll('meta[name="theme-color"]')];tcs.forEach((m,i)=>{if(i>0)m.remove()});
  const lt=$("#lector");lt.dataset.lt=temaDe(PREF.lector.tema).id;lt.dataset.ld=lectorOscuro()?"oscuro":"claro";
  colorBarra();
}
mqOscuro.addEventListener("change",aplicaTema);
/* 3.22.1: la franja de arriba del iPhone y el iPad (hora y batería) toma el color de lo que hay debajo: el de la página del
   tema de lectura (blanco, sepia, oscuro…) al leer un EPUB, el del visor al leer un PDF y el de la app en lo demás.
   Antes era siempre el de la app y, leyendo en sepia o en oscuro, salía una franja blanca arriba. */
function hexDe(css){try{const c=hexDe.c||(hexDe.c=document.createElement("canvas").getContext("2d",{willReadFrequently:true}));
  c.clearRect(0,0,1,1);c.fillStyle="#000";c.fillStyle=css;c.fillRect(0,0,1,1);const d=c.getImageData(0,0,1,1).data;
  return "#"+[d[0],d[1],d[2]].map(x=>x.toString(16).padStart(2,"0")).join("")}catch(_){return null}}
function colorBarra(){
  const m=document.querySelector('meta[name="theme-color"]');if(!m)return;
  const fondo=el=>el?getComputedStyle(el).backgroundColor:"";
  const lt=document.getElementById("lector"),vp=document.getElementById("visor-pdf");
  let c="";
  if(vp&&!vp.hidden)c=fondo(vp.classList.contains("chrome")?document.getElementById("vp-top"):vp);
  else if(lt&&!lt.hidden)c=fondo(document.getElementById("lt-stage"));
  const h=(c&&hexDe(c))||(esOscuro()?"#121214":"#f6f4ef");
  if(m.content!==h)m.content=h;
  // 3.22.2: Safari 26 (iOS y iPadOS 26) ya no hace caso de «theme-color»: tiñe la franja con el fondo de <html> y <body>.
  // Mientras se lee, los dos toman el color de la página; fuera del lector vuelven a los de la app (var(--bg) de base.css)
  const leyendo=!!c,fx=leyendo?h:"";
  document.documentElement.style.backgroundColor=fx;document.body.style.backgroundColor=fx;
}
// se vuelve a mirar al abrir o cerrar un lector, al cambiar de tema y al sacar o esconder las barras del PDF
new MutationObserver(ms=>{if(colorBarra.r)return;if(!ms.some(x=>x.target.id==="lector"||x.target.id==="visor-pdf"))return;
  colorBarra.r=requestAnimationFrame(()=>{colorBarra.r=0;colorBarra()})})
  .observe(document.body,{attributes:true,subtree:true,attributeFilter:["hidden","class","data-lt","data-ld"]});

/* ===================== BASE DE DATOS (en este dispositivo) ===================== */
// Cada cambio guardado se avisa a la sincronización (nube.js), que lo sube al rato si está conectada
// lento (3.24): solo ha cambiado por dónde vas o los minutos leídos; sube, pero sin prisa y sin retrasar lo demás
/* 3.24.1: las fusiones de cuadernos y de Wikipedia van elemento a elemento. Lo que solo tiene un dispositivo se conserva si es
   posterior a FUS_ERA (antes no se apuntaba lo quitado y no se sabría si es nuevo o si el otro lo quitó). canonJ: el mismo texto
   para lo mismo, con las claves ordenadas. marcaPorSubir: tras fusionar, aquí queda algo que el otro no tenía. */
const FUS_ERA=Date.UTC(2026,11,24,19);
const canonJ=o=>JSON.stringify(o,(k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.keys(v).sort().reduce((r,x)=>(r[x]=v[x],r),{}):v);
function marcaPorSubir(){try{if(typeof NUBE!=="undefined"&&typeof nubeConectada==="function"&&nubeConectada()){NUBE.sucio=true;store.set("bib.nube-sucio",1)}}catch(e){}}
function avisaCambio(lento){if(typeof APIMP!=="undefined"&&APIMP.ocupado){APIMP.pend=true;return}if(typeof nubeCambio==="function")nubeCambio(lento===true);if(lento!==true&&typeof carpCambio==="function")carpCambio()}
/* 3.24: dos ventanas de la app en el mismo ordenador se cuentan lo que guardan, para que ninguna trabaje con datos viejos */
const CANAL=typeof BroadcastChannel==="function"?new BroadcastChannel("biblioteca"):null;
const canalDice=m=>{if(CANAL)try{CANAL.postMessage(m)}catch(e){}};
if(CANAL)CANAL.onmessage=async e=>{const m=e.data||{};
  try{
    if(m.t==="grande"){await GRANDE.relee(m.k);if(m.k==="bib.wiki")wkIdx=null;if(m.k==="bib.rep"&&!repT)REPM=null}   // 3.27
    else if(m.t==="marcas"){DB.olvidaMarcas();const toca=id=>!m.libros||m.libros.includes(id);
      if(L&&toca(L.id))await recargaMarcasLector();if(typeof VP!=="undefined"&&VP.id&&toca(VP.id))await vpRecargaMarcas();if(R&&toca(R.meta.id))await recargaResumen()}
    else if(m.t==="libro"&&R&&R.meta.id===m.id)await recargaResumen();
    else if(m.t==="libro"&&L&&L.id===m.id){const r=await DB.get("libros",m.id);if(r&&L&&L.id===m.id){L.marcadores=r.marcadores||[];if(L._f)L._f.marcadores=JSON.stringify(L.marcadores);if(lector&&lector.tok)pintaCinta()}}
  }catch(_){}};
/* 3.24: en qué colecciones está cada libro. «colM» = {colección: cuándo}, con el número en negativo si se quitó. Al fusionar gana el
   último cambio de cada colección: antes solo se sumaban, y un libro quitado de una volvía a ella. Se apunta solo, al guardar la ficha. */
function colSella(antes,v){
  const a=new Set(antes&&antes.colecciones||[]),n=new Set(v.colecciones||[]),m=colMUne(antes&&antes.colM,v.colM),t=Date.now();
  for(const c of n)if(!a.has(c))m[c]=t;for(const c of a)if(!n.has(c))m[c]=-t;
  if(Object.keys(m).length)v.colM=m;
}
function colMUne(a,b){const m={};for(const x of [a,b])if(x&&typeof x==="object"&&!Array.isArray(x))for(const [c,t] of Object.entries(x))if(Number.isFinite(+t)&&Math.abs(+t)>Math.abs(m[c]||0))m[c]=+t;return m}
function colUne(m,l){
  const u=colMUne(m.colM,l.colM),en=new Set([...(m.colecciones||[]),...(l.colecciones||[])]);
  m.colecciones=[...new Set([...en,...Object.keys(u)])].filter(c=>u[c]?u[c]>0:en.has(c)).filter(colViva);
  if(Object.keys(u).length)m.colM=u;
}
/* ---------- Miniaturas de portada (2.23) ----------
   Hasta la 2.21 la portada iba entera dentro de la ficha de cada libro, y la ficha se lee y se guarda a cada momento (cada
   página, cada sincronización, cada copia automática). Ahora va aparte, en la base «biblioteca-portadas», y reducida a una
   miniatura (como mucho 420 × 630, JPEG): unos 40 KB. Se guarda como bytes, no como Blob (en el iPhone, un Blob leído de
   IndexedDB y vuelto a guardar puede quedar roto). Al abrir la app se leen todas una vez y quedan en memoria (PORT.mapa).
   Si la miniatura no se puede hacer (imagen que el navegador no sabe dibujar), se guarda la imagen tal cual. */
const PORT=(()=>{
  let carga=null;const mapa=new Map(),minis=new WeakSet();   // minis: toda miniatura que ha salido de aquí (la de ahora o una anterior)
  const abre=()=>idbAbre("biblioteca-portadas",1,d=>d.createObjectStore("p",{keyPath:"id"}));
  const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const hecho=t=>new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)});
  async function miniatura(blob){
    const url=URL.createObjectURL(blob);
    try{
      const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error("imagen"));i.src=url});
      if(!img.naturalWidth||!img.naturalHeight)throw new Error("imagen");
      const k=Math.min(1,630/img.naturalHeight,420/img.naturalWidth);
      // ya es pequeña y es JPEG: se deja como está
      if(k===1&&/jpe?g/i.test(blob.type)&&blob.size<120000)return {b:await blob.arrayBuffer(),t:blob.type};
      const w=Math.max(1,Math.round(img.naturalWidth*k)),h=Math.max(1,Math.round(img.naturalHeight*k));
      const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
      const j=await new Promise(ok=>c.toBlob(ok,"image/jpeg",.8));if(!j||!j.size)throw new Error("jpeg");
      return {b:await j.arrayBuffer(),t:"image/jpeg"};
    }catch(e){return {b:await blob.arrayBuffer(),t:blob.type||"image/jpeg"}}
    finally{URL.revokeObjectURL(url)}
  }
  const olvida=id=>{mapa.delete(id);if(typeof portadas!=="undefined"){const u=portadas.get(id);if(u){URL.revokeObjectURL(u);portadas.delete(id)}}};
  return {mapa,miniatura,esMini:b=>minis.has(b),
    // lee todas las miniaturas una vez (la primera vez que se piden las fichas)
    listo(){if(!carga)carga=(async()=>{try{const d=await abre();for(const r of await req(d.transaction("p").objectStore("p").getAll()))if(r&&r.b&&r.b.byteLength){const b=new Blob([r.b],{type:r.t||"image/jpeg"});minis.add(b);mapa.set(r.id,b)}}catch(e){}})();return carga},
    // guarda la miniatura de una portada (Blob original); devuelve el Blob de la miniatura
    async poner(id,blob){
      if(!(blob instanceof Blob)||!blob.size)return null;
      const m=await miniatura(blob);if(!m.b||!m.b.byteLength)return null;
      const d=await abre(),t=d.transaction("p","readwrite");t.objectStore("p").put({id,b:m.b,t:m.t});await hecho(t);
      olvida(id);const nb=new Blob([m.b],{type:m.t});minis.add(nb);mapa.set(id,nb);return nb;
    },
    async quitar(id){olvida(id);try{const d=await abre(),t=d.transaction("p","readwrite");t.objectStore("p").delete(id);await hecho(t)}catch(e){}},
    async ids(){try{const d=await abre();return await req(d.transaction("p").objectStore("p").getAllKeys())}catch(e){return []}}
  };
})();

const DB=(()=>{
  const abre=()=>idbAbre("biblioteca",1,d=>{d.createObjectStore("libros",{keyPath:"id"});d.createObjectStore("archivos");const m=d.createObjectStore("marcas",{keyPath:"id"});m.createIndex("libro","libro")});
  const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  /* Portadas (2.23): la ficha ya no las lleva. Al leer, «portada» es la miniatura de PORT (en memoria); si la ficha aún trae
     la portada de antes («portadaB», hasta la 2.21) y no hay miniatura, se usa esa. Al guardar, una portada que no sea la
     miniatura que ya hay (portada nueva del EPUB, rehecha, o la de antes) se pasa a miniatura, y la ficha se guarda sin ella. */
  const conPortada=r=>{if(!r)return r;const p=PORT.mapa.get(r.id);
    if(p)r.portada=p;else if(r.portadaB&&!(r.portada instanceof Blob))r.portada=new Blob([r.portadaB],{type:r.portadaT||"image/jpeg"});return r};
  const sinPortadaBlob=async v=>{if(!v)return v;const c=Object.assign({},v);
    // una miniatura (aunque sea una anterior, de una ficha que se quedó en memoria) no se vuelve a guardar: pisaría la nueva
    if(c.portada instanceof Blob&&!PORT.esMini(c.portada)){try{await PORT.poner(c.id,c.portada)}catch(e){}}
    delete c.portada;delete c.portadaB;delete c.portadaT;delete c._f;return c};
  // guarda una ficha apuntando qué ha cambiado en sus colecciones («_fus»: viene de una fusión, que ya trae sus fechas)
  const ponLibro=(s,v)=>{const q=s.get(v.id);q.onsuccess=()=>{if(v._fus)delete v._fus;else colSella(q.result,v);s.put(v)}};
  const hecho=t=>new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)});
  /* 3.11: todos los subrayados, en memoria. Con 1.000 libros y 30.000 subrayados, leerlos de la base de datos tardaba unos
     2 s cada vez (Inicio, Notas, Buscar, Cuadernos). Ahora se leen una vez y cada cambio de este archivo (put, del,
     cambiarMarcas, borrarLibro) se aplica también aquí. Se entregan copias, para que nadie cambie la memoria sin guardar.
     Al volver a la app se vuelven a leer, por si otra pestaña cambió algo. */
  const MC={m:null,arr:null,carga:null,gen:0};
  const copiaM=m=>{const c={...m};if(Array.isArray(c.etiq))c.etiq=[...c.etiq];if(Array.isArray(c.rel))c.rel=[...c.rel];if(Array.isArray(c.cons))c.cons=c.cons.map(x=>({...x}));return c};
  const mcPon=m=>{MC.gen++;if(MC.m&&m&&m.id){MC.m.set(m.id,copiaM(m));MC.arr=null}};
  const mcQuita=k=>{MC.gen++;if(MC.m&&MC.m.delete(k))MC.arr=null};
  async function mcTodas(){
    if(!MC.m){if(!MC.carga)MC.carga=(async()=>{const d=await abre();let r,g;
      do{g=MC.gen;r=await req(d.transaction("marcas").objectStore("marcas").getAll())}while(g!==MC.gen);   // si algo se guardó mientras se leía, se vuelve a leer
      MC.m=new Map(r.map(m=>[m.id,m]));MC.arr=null;MC.carga=null})().catch(e=>{MC.carga=null;throw e});await MC.carga}
    if(!MC.arr)MC.arr=[...MC.m.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    return MC.arr.map(copiaM);
  }
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&!MC.carga){MC.m=null;MC.arr=null}});
  const api={
    async todos(n){if(n==="marcas")return mcTodas();if(n==="libros")await PORT.listo();const d=await abre();const r=await req(d.transaction(n).objectStore(n).getAll());return n==="libros"?r.map(conPortada):r},
    olvidaMarcas(){MC.m=null;MC.arr=null},
    async get(n,k){if(n==="libros")await PORT.listo();const d=await abre();const r=await req(d.transaction(n).objectStore(n).get(k));return n==="libros"?conPortada(r):r},
    async crudo(n){const d=await abre();return req(d.transaction(n).objectStore(n).getAll())},
    async crudo1(k){const d=await abre();return req(d.transaction("libros").objectStore("libros").get(k))},
    async put(n,v,k){const callado=n==="libros"&&!!v._fus;if(n==="libros")v=await sinPortadaBlob(v);const d=await abre();const t=d.transaction(n,"readwrite");n==="libros"?ponLibro(t.objectStore(n),v):k===undefined?t.objectStore(n).put(v):t.objectStore(n).put(v,k);await hecho(t);if(n==="marcas")mcPon(v);if(n==="libros"){if(!callado)avisaCambio();canalDice({t:"libro",id:v.id})}},
    /* 3.24: cambia solo unos datos de una ficha, sobre lo que hay guardado en ese momento. Antes se guardaba la ficha entera que
       tenía en memoria quien fuera, y con dos ventanas abiertas una pisaba los marcadores que había puesto la otra. */
    async parche(id,fn,lento){const d=await abre(),t=d.transaction("libros","readwrite"),s=t.objectStore("libros");let r=null;
      const q=s.get(id);q.onsuccess=()=>{r=q.result;if(!r)return;const antes={colecciones:r.colecciones,colM:r.colM};fn(r);colSella(antes,r);s.put(r)};
      await hecho(t);if(r){avisaCambio(lento);if(!lento)canalDice({t:"libro",id})}return r||null},
    // guardar una ficha sin avisar a la sincronización (cambios que no viajan, como sacar la portada de la ficha)
    async putCallado(v){v=await sinPortadaBlob(v);const d=await abre();const t=d.transaction("libros","readwrite");t.objectStore("libros").put(v);await hecho(t)},
    async del(n,k){const d=await abre();const t=d.transaction(n,"readwrite");t.objectStore(n).delete(k);await hecho(t);if(n==="marcas")mcQuita(k)},
    async marcasDe(libro){const d=await abre();return req(d.transaction("marcas").objectStore("marcas").index("libro").getAll(libro))},
    /* Cada cambio sella la marca con «mod» (cuándo se tocó por última vez) y cada borrado se apunta en «bib.borradas»:
       así, al fusionar copias de dos dispositivos se sabe qué versión es más reciente y qué se borró a propósito.
       «fusion» (la usa importarCopia) guarda las marcas tal cual vienen, sin sellar de nuevo. */
    /* 2.36: lo borrado a propósito pasa a la Papelera (30 días). «papel»: qué ids de «dels» van a la papelera (de serie, todos);
       no van los trozos que solo se rehacen al juntar o recortar subrayados. */
    async cambiarMarcas(puts,dels,fusion,papel){const d=await abre();const t=d.transaction("marcas","readwrite");const s=t.objectStore("marcas");
      const ahora=Date.now(),viejas=[];
      if(!fusion&&dels.length&&typeof PAPEL!=="undefined"){const q=new Set(papel||dels);dels.forEach(k=>{if(!q.has(k))return;const r=s.get(k);r.onsuccess=()=>{if(r.result)viejas.push(r.result)}})}
      if(!fusion){puts.forEach(m=>{m.mod=ahora});
        if(dels.length||puts.length){const b=store.get("bib.borradas",{});let c=false;
          dels.forEach(k=>{b[k]=ahora;c=true});puts.forEach(m=>{if(b[m.id]){delete b[m.id];c=true}});
          if(c){for(const k of Object.keys(b))if(ahora-b[k]>730*864e5)delete b[k];store.set("bib.borradas",b)}}}
      puts.forEach(m=>s.put(m));dels.forEach(k=>s.delete(k));await hecho(t);puts.forEach(mcPon);dels.forEach(mcQuita);if(!fusion)avisaCambio();if(puts.length||dels.length)canalDice({t:"marcas",libros:dels.length?null:[...new Set(puts.map(m=>m.libro))]});
      if(viejas.length)try{await PAPEL.guarda(viejas)}catch(e){}},
    /* 3.30: los subrayados que se quitan con el libro se borran como los demás: pasan a la Papelera y se apunta su borrado, para que otro
       dispositivo no los devuelva. «callado»: lo pide una fusión, no la persona. */
    async borrarLibro(id,conMarcas=true,callado){if(conMarcas){const l=await api.marcasDe(id);if(l.length)await api.cambiarMarcas([],l.map(m=>m.id))}
      if(!callado)avisaCambio();const d=await abre();const t=d.transaction(["libros","archivos","marcas"],"readwrite");t.objectStore("libros").delete(id);t.objectStore("archivos").delete(id);
      if(!conMarcas)return hecho(t);
      const ix=t.objectStore("marcas").index("libro"),c=ix.openKeyCursor(IDBKeyRange.only(id));
      c.onsuccess=()=>{const cur=c.result;if(cur){t.objectStore("marcas").delete(cur.primaryKey);mcQuita(cur.primaryKey);cur.continue()}};return hecho(t)},
    async prueba(){try{await abre();return true}catch(e){return false}}
  };
  for(const k of ["todos","get","crudo","crudo1","put","parche","putCallado","del","marcasDe","cambiarMarcas","borrarLibro"])api[k]=idbReintenta("biblioteca",api[k]);
  return api;
})();
async function hashDe(buf){
  try{const h=await crypto.subtle.digest("SHA-256",buf);return [...new Uint8Array(h)].slice(0,12).map(b=>b.toString(16).padStart(2,"0")).join("")}
  catch(e){let h=2166136261;const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=7){h^=u[i];h=Math.imul(h,16777619)}return "f"+(h>>>0).toString(16)+u.length.toString(16)}
}

/* ===================== HOJAS (VENTANAS) ===================== */
let ultimoFoco=null,alCerrarHoja=null,hojaT0=0;
// o.ancla: en pantallas anchas la hoja sale como ventanita junto a ese botón (como en Libros del Mac y del iPad)
function abrirHoja(titulo,cuerpo,pie,alCerrar,o){
  o=o||{};
  if(!$("#sheet").hidden)cerrarHoja(true);
  ultimoFoco=document.activeElement;alCerrarHoja=alCerrar||null;
  const s=$("#sheet"),pop=!!(o.ancla&&document.contains(o.ancla)&&innerWidth>=760&&o.ancla.getBoundingClientRect().width);
  s.innerHTML=`<div class="sheet-bg${pop?" pop-bg":""}" data-cerrar="1">${pop?'<i class="pop-f" aria-hidden="true"></i>':""}<div class="sheet${pop?" pop":""}${o.clase?" "+o.clase:""}" role="dialog" aria-modal="true" aria-labelledby="sh-t">${pop?"":'<div class="grab" aria-hidden="true"></div>'}
    <button class="xbtn" data-cerrar="1" aria-label="Cerrar">✕</button><h2 id="sh-t">${titulo}</h2>${cuerpo}${pie===null?"":`<div class="sheet-pie">${pie||`<button class="btn primario block" data-cerrar="1">Entendido</button>`}</div>`}</div></div>`;
  // 2.15: un solo cierre por hoja, el aspa de arriba (como en Libros): fuera los botones de abajo que solo cierran
  s.querySelectorAll(".sheet-pie [data-cerrar]").forEach(b=>{if(/^(Cerrar|Listo|Entendido)$/.test(b.textContent.trim()))b.remove()});
  s.querySelectorAll(".sheet-pie").forEach(p=>{if(!p.querySelector("button,a,input,label,select")&&!p.textContent.trim())p.remove();else p.querySelectorAll(".fila").forEach(f=>{if(!f.children.length)f.remove()})});
  $("#toast").classList.remove("on");   // 2.15: el aviso de antes no se queda encima de la hoja
  s.hidden=false;iconos(s);hojaT0=Date.now();
  const sh=s.querySelector(".sheet");
  if(pop){
    const r=o.ancla.getBoundingClientRect(),w=sh.offsetWidth,cx=r.left+r.width/2;
    const left=Math.max(8,Math.min(innerWidth-w-8,cx-w/2)),top=r.bottom+12;
    sh.style.left=left+"px";sh.style.top=top+"px";sh.style.maxHeight=Math.max(240,innerHeight-top-14)+"px";
    const f=s.querySelector(".pop-f");f.style.left=(cx-8)+"px";f.style.top=(top-7)+"px";
  }
  setTimeout(()=>{const b=s.querySelector(".xbtn");b&&b.focus({preventScroll:true})},30);
  return sh;
}
function cerrarHoja(sinFoco){
  const s=$("#sheet");if(s.hidden)return;
  const cb=alCerrarHoja;alCerrarHoja=null;
  s.hidden=true;s.innerHTML="";
  if(cb)try{cb()}catch(e){}
  if(!sinFoco&&ultimoFoco&&document.contains(ultimoFoco))try{ultimoFoco.focus({preventScroll:true})}catch(e){}
}
/* 3.30: con una ventana abierta, el tabulador da la vuelta dentro de ella (y pasa por el botón del aviso, si lo hay) */
function focoDe(raiz){
  const cerrado=x=>{for(let d=x.closest("details:not([open])");d;d=d.parentElement&&d.parentElement.closest("details:not([open])"))if(!(x.tagName==="SUMMARY"&&x.parentNode===d))return true;return false};
  const l=[...raiz.querySelectorAll("a[href],button,input,select,textarea,summary,[tabindex]")].filter(x=>!x.disabled&&x.tabIndex>=0&&x.getClientRects().length&&getComputedStyle(x).visibility!=="hidden"&&!cerrado(x));
  // de un grupo de opciones, el tabulador solo para en la elegida (o en la primera)
  return l.filter(x=>{if(x.type!=="radio"||!x.name)return true;const g=l.filter(y=>y.type==="radio"&&y.name===x.name);return x===(g.find(y=>y.checked)||g[0])});
}
document.addEventListener("keydown",e=>{
  if(e.key!=="Tab"||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented||$("#sheet").hidden)return;
  const z=$("#zoom");if(z&&!z.hidden)return;
  const h=$("#sheet .sheet");if(!h)return;const t=$("#toast"),d=focoDe(h),l=t.classList.contains("on")?[...d,...focoDe(t)]:d;if(!l.length){e.preventDefault();return}
  const i=l.indexOf(document.activeElement),dentro=h.contains(document.activeElement),k=e.shiftKey?-1:1,n=(i+k+l.length)%l.length;
  if(i<0){if(!dentro){e.preventDefault();l[e.shiftKey?l.length-1:0].focus()}return}
  // dentro de la ventana, el navegador; solo se ayuda al dar la vuelta y al ir o volver del aviso
  if(i+k<0||i+k>=l.length||i>=d.length||n>=d.length){e.preventDefault();l[n].focus()}
});
$("#sheet").addEventListener("click",e=>{
  if(Date.now()-hojaT0<450)return; // el «clic fantasma» del dedo que acaba de abrir la hoja no la cierra
  if(e.target.dataset&&e.target.dataset.cerrar)return cerrarHoja();
  if(e.target.closest("button[data-cerrar]"))return cerrarHoja();
});

