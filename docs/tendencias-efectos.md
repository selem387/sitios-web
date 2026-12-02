# Tendencias de efectos para imágenes y video

Se repasa cada mes con una tarea programada (día 2 de cada mes, 8:43 hora de Ciudad de México). Cada repaso agrega una sección nueva arriba con fecha, lo que cambió y qué se propuso en el código (pull request para aprobar).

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

### Propuesta para los presets (PR tendencias-2026-12)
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
