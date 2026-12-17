# Datos que Biblioteca carga solo cuando hacen falta (3.14)

Se guardan en su propia caché del navegador («biblioteca-datos»), que no se borra al actualizar la app.

## pistas-en-1.json · pistas de palabras en los libros en inglés

Unas 21.000 palabras inglesas poco corrientes. Para cada una: su frecuencia (Zipf × 10), el sentido más corriente (sustantivo, verbo o adjetivo) y, para cada sentido, una traducción corta al español y un sinónimo inglés más corriente. Formato: `{"palabra":[frecuencia, "n|v|a", {"n":["español","inglés"], …}]}`. Hecho de forma automática, así que alguna pista será imprecisa.

- Frecuencias: [wordfreq](https://github.com/rspeer/wordfreq) de Robyn Speer (datos con licencia CC BY-SA 4.0).
- Sentidos y sinónimos: [WordNet 3.0](https://wordnet.princeton.edu/) de la Universidad de Princeton (licencia de WordNet).
- Traducciones: Multilingual Central Repository ([MCR](http://adimen.si.ehu.es/web/MCR/)), a través de Open Multilingual Wordnet (licencia CC BY 3.0).

Este archivo se distribuye con licencia **CC BY-SA 4.0**.

## readability.js

[Readability.js](https://github.com/mozilla/readability) de Mozilla, sin cambios (licencia Apache 2.0, ver `LICENSE-readability.md`). Saca el texto de un artículo de una página web.
