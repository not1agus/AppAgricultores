# Guías guiadas sobre la pantalla — diseño (aprobado el 15/12)

**Por qué:** el usuario pidió tutoriales de «cómo hacer X». Las guías de texto de Ayuda no bastan para quien se maneja poco con el móvil: hay que llevarle de la mano por la app real.

**Qué:**
- Desde Ayuda, el botón «Hazlo conmigo» arranca una guía que va por las pantallas reales. La pantalla se oscurece salvo el botón que toca pulsar, y una burbuja dice qué hacer («Paso 2 de 5»).
- El usuario pulsa el botón de verdad. La guía pasa sola al paso siguiente cuando aparece lo que viene después.
- En los pasos de rellenar o de mirar hay un botón «Siguiente». Siempre se puede salir con «Salir de la guía».
- Si el usuario se va a otra pantalla, la guía se pausa y dice adónde volver. Si el botón está fuera de la vista, pide bajar.

**Guías guiadas:**
1. apuntar un tratamiento;
2. pasar un ticket al cuaderno;
3. conectar la finca con la Junta;
4. enviar a la Junta.

Las otras guías siguen solo como texto.

**Enfoques:**
- una librería de «coach marks» (más dependencias y dudas de que funcione en la versión web);
- diapositivas, que no llevan a la pantalla real;
- **hacerlo con lo que trae React Native** (`measureInWindow`, que funciona en móvil y en web). Elegido: sin dependencias nuevas.

**Cómo:**
- `PuntoGuia`: un envoltorio que marca un elemento con un id y avisa de su posición. Solo cuenta si su pantalla está delante: la pila de navegación deja montadas las de atrás.
- `useGuiaStore`: la guía activa y el paso.
- `GuiaOverlay`: se dibuja encima de todo. Son cuatro rectángulos oscuros alrededor del hueco, que deja pasar los toques al botón, más la burbuja. Mide la posición cada 300 ms, así que sigue al botón aunque se haga scroll.

**No objetivos:** guiar los formularios campo a campo; guardar en qué paso se quedó al cerrar la app.

**Lo que se deja al constructor:** los textos exactos de cada paso (cortos y sin jerga) y la posición de la burbuja (encima o debajo del hueco, según quepa).
