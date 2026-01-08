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
ramo = {'codigo': ..., 'nombre': ..., 'creditos': ..., 'url_programa': ..., 'semestre': ..., 'requisitos': ...}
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
- Pensar si ordenar los ramos de cada semestre por su código o dejarlo como viene
- Revisar si usar el escape para los templates
- Debo dejar de mostrar disponible los ramos que se seleccionaron para un semestre posterior al actualmente elegido en el generador
- Debo mostrar los ramos como ya dados para los ramos que se encuentran antes del semestre actual
- Debo cambiar los alert en los botones sig. semestre y ant. semestre
- Debo hacer que al poner el cursor encima de un ramo se muestre los ramos que pide para darlo
- Necesito también funciones para el botón para ver la info de los ramos (al clickarlo, permite clickear en los ramos para ver su info y al clickear de nuevo se selecciona como se hace normalmente)


- Obtener los ramos de cada carrera cruzando datos entre los ramos que hay en catalogo_ramos_sintetizado.json y los que aparecen en ramos.py
- Recordar que los ramos que todos los ramos que son equivalentes, deben aparecer como ya tomados (aprobados) en la malla interactiva

# ERRRORES A CORREGIR