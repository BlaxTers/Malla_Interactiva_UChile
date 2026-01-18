# Documentación

## Qué es:
Una app Flask que muestra la malla de una carrera y te deja armar, semestre por semestre, qué ramos quieres tomar.
## Cómo se usa:
En la portada eliges una carrera. La app te muestra su malla como un grid; haces click en los ramos para seleccionarlos y los ves en el “Generador de Malla” del semestre actual. Puedes avanzar/retroceder de semestre con los botones.
## Qué pasa por detrás:
- Backend (Flask): Dos rutas. "/" muestra la portada con las carreras. "/malla" recibe ?carrera=<codigo>, valida, carga los ramos, los agrupa por semestre y renderiza la malla.
- Datos: Se obtienen con get_ramos_de_carrera(codigo, selector). Con selector=0 se lee desde archivos locales (carreras.py y RamosYElectivos). Con selector=1 se puede leer desde una BD (db.py), esta última aún no está implementada.
- Agrupación: agrupar_y_ordenar(items, 'semestre') convierte el semestre a número y ordena según el código para que el grid quede prolijo.
- Plantillas: malla.html lleva cada ramo como un bloque .ramo-bloque con atributos data-* (semestre, nombre, código, créditos y requisitos). El filtro a_romano dibuja los encabezados de semestres en números romanos.
- Frontend (lo que hace cada archivo JS):
    - malla.js: Arranca todo al cargar la página (posicionar ramos, leer selección guardada, habilitar clicks y botones).
    - ramosGrid.js: Pone cada ramo en su columna según el data-semestre.
    - seleccion.js: Al hacer click, marca/desmarca un ramo y sincroniza el estado con el navegador; al pasar el mouse, puede resaltar sus requisitos si están definidos en data-requisitos.
    - generador.js: Muestra los ramos seleccionados del semestre actual y deja eliminarlos (también los desmarca en la malla).
    - botones.js: Cambia el semestre actual, actualiza el texto y recarga el generador.
    - Tu progreso: Se guarda en localStorage del navegador (ramos seleccionados y los del generador), para que al volver no pierdas lo armado.
## Extracción y BD (opcional):
- extraccion_ramos.py: Scraper con Firefox/Selenium + BeautifulSoup para sacar ramos desde UCampus (pide manualmente el semestre de cada ramo). El ramo queda como un diccionario con el siguiente formato:
```python
ramo = {'codigo': ..., 'nombre': ..., 'creditos': ..., 'url_programa': ..., 'semestre': ..., 'requisitos': ..., 'equivalencias': ..., 'estaciones': ...}
```

Si se usara alguna BD, se debe documentar y conectar db.py al esquema y cambiar el selector en get_ramos_de_carrera en 1.

Además, planeo usar POO para poder modelar los ramos y el estado actual de la selección, además de facilitar las interacciones entre ellos

## La lógica en requisitos


## Cómo correrla en Windows (PowerShell):
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:FLASK_APP = "app.py"
flask run
```

# Lista de cosas que revisar

- Recordar que los ramos que todos los ramos que son equivalentes, deben aparecer como ya tomados (aprobados) en la malla interactiva
- debo hacer funcional el botón de seleccionar semestre
- Debo generalizar el script generar_config_electivos.py para cualquier carrera, además del resto de scripts extractores correctamente
- Hay que deconstruir data como sigue: data/categoria_carrera/codigo_carrera/archivo_datos.py
- Adaptar todo al formato anterior descrito
- Cambiar el argumento de la página al seleccionar un ramo a malla/?categoria_carrera=XXX&num_carrera=XXX. Donde num_carrera es el número que aparece de argumento al ingresar a una de las mallas de carreras en Ucampus (esto es porque al generar el codigo de carrera, puede que alguno se repita por como está formado, para evitar confusiones mejor lo cambio). Verificar el uso de este argumento en los scripts de JS, en particular, electivos.js lo usa.
- Poner la página principal como selección de categoría de carrera, y luego la carrera en sí (por ello, son dos )
- Hacer que los electivos en su info muestren a la categoría más baja a la que corresponden (como los electivos de otras especialidades, que a pesar de ser electivos de especialización, su categoría más baja es la de otras especialidades). Además, mostrar todas los niveles a los que corresponde.
- También, poner como nota los ramos que tienen categorías o condiciones especiales (se debe ver cómo hacer eso aún)
- Dejar de mostrar el código de los ramos plantilla al querer ver la info de esos ramos

EN CUANTO A LOS DATOS DE LAS CARRERAS:
- Revisar los semestres de los ramos de: DFI, DAS, DGL, DCC, DII, DIM, DIMIN (aquí agregar como electivo uno de los ramos de optimización), DIMEC (lo mismo que DIMIN), DIQBM-Q (sobre todo los ramos de Diseño de Reactores, Operaciones de Transferencia de Masa y Separación y Trabajo de Título), los DIC (lo mismo que DIMIN) y los DGEO (lo mismo que DIMIN y además, con Proba DIM y el General)
- Ver si realmente es necesario poner los ramos llamados Memoria de Título y Examen de Suficiencia en Inglés I/II

# ERRRORES A CORREGIR