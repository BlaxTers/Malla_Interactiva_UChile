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

- Hacer que los electivos en su info muestren a la categoría más baja a la que corresponden (como los electivos de otras especialidades, que a pesar de ser electivos de especialización, su categoría más baja es la de otras especialidades). Además, mostrar todas los niveles a los que corresponde.
- También, poner como nota los ramos que tienen categorías o condiciones especiales (se debe ver cómo hacer eso aún), esto pasa solo en eléctrica por lo que he visto de momento, ya he verificado en dcc, dic y dim
- Dejar de mostrar el código de los ramos plantilla al querer ver la info de esos ramos
- Hacer que al elegir un electivo que solo tiene dos o tres ramos, al seleccionar la plantilla, se da como por tomado ambos ramos (hay ramos que piden cualquiera de los dos y para facilitar, que se pueda hacer eso) NOTA2: en realidad es mejor que solo ocurra con termo, proba y opti, los demás dan igual ya que son los trabajos de titulo y esos van al final, aunque no suponen ningún inconveniente, al ser a veces 3 puede hacer que algunos electivos que sean para elegir nucleo de especialidad se vayan a la shit, pero seguiré pensando en esto.
- Hacer que al cambiar un ramo electivo de un solo bloque, se cambie también en el generador si es que se cambia por un ramo con los suficientes créditos como para no necesitar crear algun bloque extra (o sea, mientras no sea necesario o no hayan bloques extras, poder cambiar así los electivos por facilidad).
- Agregar las descripciones de los ramos que estén en cada malla para lectura (aún decidiendo si hacerlo)

EN CUANTO A LOS DATOS DE LAS CARRERAS:
- Revisar los semestres de los ramos de: DFI, DAS (DFI y DAS deben marcarse como dados la plantilla de termo ya que lo pide un ramo), DGL, DCC, DII, DIM, DIMIN (aquí agregar como electivo uno de los ramos de optimización), DIMEC (lo mismo que DIMIN), DIQBM-Q (sobre todo los ramos de Diseño de Reactores, Operaciones de Transferencia de Masa y Separación y Trabajo de Título), los DIC (lo mismo que DIMIN) y los DGEO (lo mismo que DIMIN y además, con Proba DIM y el General)
- Agregar en la malla los Examenes de Inglés I y II (no sé cuáles faltan, hay que revisar)

# ERRRORES A CORREGIR