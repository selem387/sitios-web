# Tendencias de efectos para imágenes y video

Se repasa cada mes con una tarea programada (día 2 de cada mes, 8:43 hora de Ciudad de México). Cada repaso agrega una sección nueva arriba con fecha, lo que cambió y qué se propuso en el código (pull request para aprobar).

## Repaso enero 2027 (2-ene-2027, 8:43 hora de Ciudad de México)

### Hallazgos
- **Nada nuevo en CSS llegó a los 3 navegadores este mes.** Scroll-driven sigue Baseline desde el 27-oct-2026. View Transitions entre páginas funcionan en Chrome 126+ y Safari 18.2+, pero en Firefox solo en versiones de prueba. `corner-shape` (esquinas tipo "squircle") está en Chrome 139+ y Safari 27.3 beta. Fuente: https://webdesignerhut.com/web-design-trends-2027/ (26-nov-2026)
- **`timeline-trigger` / `animation-trigger` sigue solo en Chrome.** Está propuesto para Interop 2027, sin aceptar todavía, y Safari y Firefox aún no dan postura. No conviene migrar todavía los revelados que usan IntersectionObserver. Fuente: https://github.com/web-platform-tests/interop/issues/1433
- **Qué dejar de usar (9-dic-2026):** el fundido de entrada en la foto de portada (retrasa el LCP varios segundos), el scroll-jacking, las intros y preloaders largos, el cursor personalizado, el paralaje que ignora "reducir movimiento" y el video o WebGL de fondo en páginas clave. Lo que se recomienda: scroll en CSS puro, solo con transform/opacity, y un movimiento que explique algo. Fuente: https://agency.abect.com/en/blog/web-design-uiux/web-design-trends-2027
- **Más foto real e imperfecta y menos stock.** Lo que se recomienda: secciones que aparecen en secuencia, titulares que se mueven con el scroll, AVIF y video corto con subtítulos. Las librerías pesadas de JS dejan paso a CSS nativo. WebGL y cursores quedan en sitios de concurso. Fuentes: https://graphicdesignjunction.com/2026/12/website-design-trends-2027/ (23-dic-2026), https://www.maxcf.es/tendencias-diseno-web/ (15-dic-2026), https://blog.abeha.mx/tendencias-diseno-web-2027/ (15-dic-2026)
- **Estilo según el giro (21-dic-2026):** para negocio chico, una versión ligera del estilo "inmersivo": foto grande, letra grande y scroll suave. Para consultorios y despachos, un estilo mínimo con movimiento sutil. Para panaderías, restaurantes y florerías, imágenes "hechas a mano": collage, bordes de papel rasgado y garabatos alrededor de fotos reales. Fuente: https://www.rebel.com/blog/website-design-styles-8-looks-trending-now-and-who-they-suit/
- **Codrops y Awwwards (dic-2026):** casi todo es WebGPU/Three.js o GSAP, por ejemplo shaders de textura de tinta, tipografía cinética con GSAP y revelados de imagen por píxeles en canvas. Queda fuera de nuestras reglas. Fuentes: https://tympanus.net/codrops/category/tutorials/ y https://www.awwwards.com/websites/transitions/

### Qué cambió respecto a diciembre
- No hubo cambios de soporte que abran efectos nuevos. `timeline-trigger` y View Transitions en Firefox siguen pendientes.
- Se afianza una regla que ya cumplimos: la foto 1 aparece sin fundido ni video.
- Aparece un estilo nuevo por giro, el de bordes "hechos a mano" (papel rasgado, collage) para comida y flores. Cabe en un `clip-path` estático, pero pediría decidir por giro y no por propuesta.

### Propuesta para los presets (sin cambios de código este mes)
- **Primero aprobar o descartar el PR de diciembre:** https://github.com/selem387/sitios-web/pull/110 (`fx-marco` en E y F). Sigue abierto y se puede unir sin conflictos. Un PR encima de ese chocaría en `PRESETS_FX`.
- **Agregar (a futuro, se necesita decidir):** `fx-rasgado`, un borde irregular tipo papel con `clip-path: polygon()` fijo, sin animación ni JS. Serviría solo en giros de comida, flores y arte, y se asignaría por giro y no por letra.
- **Retirar:** sigue pendiente borrar del CSS `fx-cortina`, `fx-grano` y `fx-color`, que están apagados desde el 6-nov (unos 2 KB menos en cada sitio).
- **Siguiente mes:** revisar si Interop 2027 incluye scroll-triggered animations y si Firefox ya activa View Transitions entre páginas.

## Repaso diciembre 2026 (2-dic-2026, hora de Ciudad de México)

### Hallazgos
- **Animaciones ligadas al scroll con CSS ya son Baseline** (27-oct-2026): Chrome/Edge 115, Safari 26 y Firefox 159 activado por defecto. Detalles: en Firefox hay que dar duración distinta de 0 (`1ms`) y declarar `animation-timeline` aparte; `overflow:hidden` crea un contenedor de scroll que confunde la línea de tiempo (usar `overflow:clip`). Fuente: https://dev.to/richicodes/scroll-driven-animations-are-baseline-at-last-3c8g
- **Animaciones disparadas por scroll (`timeline-trigger` / `animation-trigger`)**: revelado que se reproduce una vez sin IntersectionObserver; solo Chrome 146 por ahora. Esperar a Safari/Firefox antes de migrar los revelados. Fuentes: https://developer.chrome.com/blog/scroll-triggered-animations y https://dev.to/leobaniak/scroll-triggered-animations-land-in-css-timeline-trigger-is-not-animation-timeline-86g
- **Lo que pierde fuerza en sitios de negocio**: sliders de portada, video de fondo a pantalla completa, paralaje que "secuestra" el scroll, vidrio/relieve exagerados, texto dentro de imágenes. Ganan fotos reales del negocio y titulares grandes. Fuente: https://nerade.com/blog/tendencias-de-diseno-web/ (act. 18-nov-2026)
- **Datos de 137 sitios (oct-2026)**: en sitios premiados GSAP 79 %, WebGL en portada 57 %, Lenis 66 %, cursor personalizado 43 %; en sitios de negocio casi nada de eso. Librerías de revelado (scrollreveal, ScrollMagic, Slick, OWL) en caída; recomiendan CSS nativo para efectos decorativos. Solo 38 % de premiados respeta reducir movimiento. Fuente: https://webyansh.com/post/top-web-design-trends
- **Tendencias 2027 (designmodo, 25-nov-2026)**: scroll-driven CSS, View Transitions entre páginas, tipografía cinética con fuentes variables (peso/ancho), revelados al leer; evitar video en autoplay y revelados que solo funcionan con cursor (no existen en celular). Fuente: https://designmodo.com/web-design-trends/
- **Video de portada y LCP**: el póster es siempre el LCP (WebP, `fetchpriority="high"`), video `preload="none"` y se carga al acercarse; <15 s, <5 MB, `+faststart`, AV1 con respaldo H.264; etiqueta `<video>` nativa. Fuente: https://mintec.co/blog/video-lcp-hero-performance-2026/
- Otras referencias: CSS moderno solo anima barato con transform/opacity (https://www.smashingmagazine.com/2026/11/modern-css-might-make-your-front-end-more-complex/); motion en video corto y tipografía cinética (https://blog.mean.ceo/motion-design-trends-november-2026/); Codrops sigue en shaders/WebGL y texturas tipo papel/halftone, fuera de reglas para portada (https://tympanus.net/codrops/all-posts/).

### Qué cambió respecto a noviembre
- Scroll-driven pasó de "con detalles en Safari" a Baseline en los 3 motores: ya se puede usar sin JS para revelados decorativos.
- Más fuentes señalan el slider de portada y el video de fondo como cansados en sitios de negocio (nosotros ya tenemos clips suspendidos; el slider sigue).
- Aparece `timeline-trigger` (solo Chrome): candidato para retirar IntersectionObserver en 2027.

### Propuesta para los presets (PR https://github.com/selem387/sitios-web/pull/110)
- **Agregar `fx-marco`**: la foto entra enmarcada con esquinas redondeadas y se abre a tamaño completo conforme se baja. Solo `clip-path` ligado al scroll, sin JS; sin soporte o con reducir movimiento, la foto se ve normal. Lighthouse móvil en prueba local: E 100, F 100; accesibilidad 100; sin errores de JS.
- **Cambiar**: E = acercamiento + marco + profundidad + cursor; F = acercamiento + marco + texto en secuencia + cursor (antes F usaba máscara, que queda en B). `fx-paralaje` con `1ms` para que funcione en Firefox.
- **Retirar (pendiente de aprobar)**: borrar del CSS `fx-cortina`, `fx-grano` y `fx-color` (apagados desde 6-nov) para aligerar; valorar que el slider tenga máximo 3 fotos o una sola foto fuerte en giros donde no aporte.
- **Siguiente mes**: revisar soporte de `timeline-trigger` y de View Transitions entre páginas (menú → página del menú).

## Hallazgos (6-nov-2026)
- Animaciones ligadas al scroll con CSS (scroll-driven, `animation-timeline: view()`): ya funcionan en Chrome 115+, Firefox 133+ y Safari 18.2+; reemplazan JavaScript de scroll. Safari tiene detalles con `animation-range`.
- Revelados al hacer scroll y máscaras (clip-path, formas orgánicas) siguen en tendencia para contenedores de fotos.
- Transiciones fluidas entre escenas (acercamientos continuos, "match cuts", morphing) en motion design.
- Texturas táctiles: grano, tipografía con textura, "cyberbrutalismo" controlado; vidrio esmerilado usado con mesura.
- Tipografía cinética: titulares que cambian o entran en secuencia para presentar varios beneficios.
- Profundidad espacial: paralaje y transformaciones 3D al pasar el cursor, con mesura en celular.
- 3D interactivo y WebGL: solo como punto focal y con carga diferida (no se adopta por peso).
- Precauciones: backdrop-filter y paralaje complejo afectan Core Web Vitals en Android; video de portada sin optimizar retrasa el LCP; siempre alternativa con prefers-reduced-motion.

## Aplicado en las propuestas (commit b529c07, archivo backend/src/generador/movimiento.js)
Combinación distinta por propuesta (efectosDe):
- A: transición con acercamiento + grano + revelado con máscara
- B: transición cortina + aparición con acercamiento + color al pasar el cursor
- C: transición con acercamiento + profundidad al hacer scroll + texto en secuencia
- D: transición cortina + revelado con máscara + texto en secuencia
- E: transición con acercamiento + grano + profundidad + color al pasar el cursor
- F: transición cortina + aparición con acercamiento + texto en secuencia
Lighthouse móvil en prueba: 97 (A) y 99 (B); accesibilidad 100.

## Descartado por ahora
- 3D/WebGL en portada (peso y LCP), backdrop-filter amplio, scroll-jacking.

## Fuentes
- https://studiomeyer.io/en/blog/webdesign-trends-2026
- https://store.muz.li/articles/landing-page-design-trends-2026
- https://lummi.ai/blog/animation-trends-2026
- https://line25.com/articles/web-design-trends-2026/
- https://blog.codercops.com/blog/css-view-transitions-scroll-animations-2026
- https://www.jacobtyler.com/blog/tag/page-speed/
