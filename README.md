# Malla Interactiva UChile

Proyecto personal universitario para planificar los ramos de las mallas de la FCFM (Universidad de Chile).

**Página:** https://blaxters.github.io/Malla_Interactiva_UChile/

No es una página oficial. Los datos salen del catálogo público de U-Campus y los horarios son de años anteriores, así que siempre hay que confirmar en U-Campus antes de inscribir ramos.

## Secciones

- **Malla:** ver una malla completa, armar cada semestre, elegir electivos y revisar los requisitos de cada ramo.
- **Multimalla:** combinar dos mallas en un solo plan, por ejemplo un título con un magíster o con un minor.
- **Horario:** armar un horario tentativo con las secciones que ha tenido cada ramo desde 2023.
- **Avance:** ver un plan completo por semestres e ir tachando los ramos aprobados.

Incluye licenciaturas, títulos profesionales, magísteres y minors. En algunos magísteres hay ramos en "Sin semestre", porque no se encontró un plan oficial que diga en cuál van.

Los planes se guardan solo en el navegador de cada persona. Se pueden descargar y volver a cargar como archivo.

## Historia del proyecto

Partió como un reto personal para la malla que estoy cursando, Ingeniería Civil Eléctrica, y después lo extendí a las demás mallas de la Facultad.

La primera versión la hice con Flask, que armaba las páginas con plantillas de Jinja2, a partir de lo que aprendí en un curso de desarrollo web. Luego le saqué Flask y quedó solo en HTML y JavaScript, y finalmente la pasé a SvelteKit, que permite publicarla como página estática en GitHub Pages y que funcione de forma más fluida. Cada versión quedó guardada en su rama:

| Rama | Versión |
|---|---|
| `flask` | Flask con plantillas de Jinja2, la original |
| `static` | Solo HTML y JavaScript, sin Flask |
| `main` | SvelteKit, la actual |

### Uso de IA

- **Al comienzo** trabajé prácticamente sin IA. De esa etapa viene el núcleo del proyecto: la lógica que evalúa los requisitos, la configuración de los electivos y la forma en que se relacionan los ramos. En los requisitos, GitHub Copilot me ayudó a entender un error con los paréntesis.
- **Después** usé GitHub Copilot para el diseño, para avanzar más rápido en algunas funciones, varias de ellas extensiones de lo que ya tenía, y para pasar el proyecto de una versión a otra.
- **En la última etapa** usé Claude para agregar funciones sobre lo que ya estaba construido, como Horario, Avance y los magísteres y minors que faltaban.

Gran parte de lo que se ve hoy en la página se hizo con ayuda de IA. Sin ella me habría demorado mucho más, y hay errores que quizás no habría sabido resolver.

En general, yo definía lo que quería y revisaba que lo hiciera bien. Lo de la última etapa es lo que menos he revisado, y hay partes que aún no reviso. Lo estoy haciendo durante enero de 2027.

Si todo está bien, no debería haber muchos más cambios de mi parte: el catálogo y los horarios se actualizan solos cada semana. Lo que sí habría que hacer a mano es agregar mallas nuevas o corregir las que cambien.

## Instalación local

Se necesita [Node.js](https://nodejs.org/) 20 o superior.

```powershell
npm install
npm run dev
```

Luego ingresar a http://localhost:5173

Para verla desde el celular en la misma red: `npm run dev -- --host`

## Publicación

Al hacer push a `main`, GitHub Actions construye la página y la publica en GitHub Pages.

Para construirla a mano:

```powershell
$env:BASE_PATH=''
npm run build
```

El sitio queda en `docs/`, con una copia de `data/`. Esa carpeta no se sube al repositorio. Conviene cerrar antes `npm run dev`.

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/routes/` | Las páginas (SvelteKit) |
| `static/js/` | La lógica de cada sección |
| `static/css/` | Los estilos |
| `data/` | Las mallas, el catálogo y los horarios, en JSON |
| `utils/` | Los scripts de Python que sacan los datos |
| `.github/workflows/` | La publicación y la actualización automática |

## Actualización de los datos

El catálogo y los horarios se actualizan solos todos los lunes con la acción **Actualizar catálogo**, que también se puede correr a mano desde GitHub. Solo guarda cambios si algo es distinto.

Para correr los scripts en el computador se necesita Python 3.11:

```powershell
pip install -r requirements.txt
```

| Script | Uso |
|---|---|
| `python utils/extraer_catalogo.py` | Actualiza el catálogo y los ramos de cada malla |
| `python utils/extraer_horarios.py` | Actualiza los horarios |
| `python utils/extraer_carreras.py` | Actualiza la lista de mallas |
| `python utils/extraer_mallas.py` | Agrega las mallas de la lista que todavía no tienen datos |

U-Campus no dice en qué semestre va cada ramo. Los semestres que se conocen de los magísteres están en `utils/apoyo/semestres_mallas.json`, con su fuente.

`utils/` tiene además dos carpetas:

- `apoyo/`: lo que usan los otros scripts. No se corre.
- `antiguos/`: los scripts con los que se hicieron las primeras mallas, que van preguntando los datos uno por uno: `extraccion_ramos.py`, `extraer_electivos.py` y `generar_config_electivos.py`. Los dos primeros necesitan Firefox.

## Ideas pendientes

- Dejar de mostrar el código de los ramos plantilla al ver su información (puede que quede así).
- Agregar la descripción de los ramos de cada malla (aún por decidir).
