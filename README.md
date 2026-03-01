# Malla Interactiva UChile

Proyecto personal universitario para mostrar la información de los ramos de cada carrera con mayor facilidad, así como también los electivos que se deben dar.

Actualmente se encuentra en desarrollo, pero la malla es funcional y permite armar tu propia malla dependiendo de la situación en la que el usuario se encuentre.

En un futuro, se planea implementar una "Multi-malla", que facilitaría también poder hacer la doble titulación con carrera + magíster o carrera + carrera. Se podría ver fácilmente electivos que sirvan para ambos planes y covalidaciones entre ramos.

Solo se encuentra disponible las licenciaturas, el MDS y los títulos profesionales, los demás magísters se agregarán más adelante.

# ¿Cómo correr la página localmente?

Se debe correr en la terminal:

``` powershell
python -m http.server 8000
```

Y se debe ingresar a http://localhost:8000 para ver la página web

# Lista de cosas que revisar o corregir

- Dejar de mostrar el código de los ramos plantilla al querer ver la info de esos ramos (puede ser que lo deje así)
- Hacer que al cambiar un ramo electivo de un solo bloque, se cambie también en el generador si es que se cambia por un ramo con los suficientes créditos como para no necesitar crear algun bloque extra (o sea, mientras no sea necesario o no hayan bloques extras, poder cambiar así los electivos por facilidad).
- Agregar las descripciones de los ramos que estén en cada malla para lectura (aún decidiendo si hacerlo)
- Agregar un botón para agregar ramos que no se encuentran en la malla normal
- Agregar la funcionalidad de multi-malla
- Agregar un botón de configuración en la malla y en la multimalla para cambiar algunas opciones como:
    - No considerar los requisitos de autor a la hora de verificar los requisitos
    - No considerar los ramos equivalentes como aprobados.
    - Mostrar los ramos que abre un ramo en particular de la misma forma que mostramos los ramos que pide
    - Mostrar flechas hacia los ramos que se piden como requisitos y los que abre
    - Tomar como aprobado todos los ramos de la lista de una plantilla de electivos al seleccionarla si es que la lista es menor a x cantidad de ramos (donde x es personalizable).
    - Permitir seleccionar ramos no disponibles por requisitos
- Agregar una leyenda que indique que significa cada simbolo y color
- Agregar un botón que permita agregar ramos que no están en la malla (o que no se ocupan) pero que ya se dieron (permitir también que se agreguen ramos que en el semestre si así lo desea la persona)
- Agregar un botón de multimalla en la malla interactiva en el caso de que la persona quiera que con esa configuración de semestres y ramos vaya a multimalla con otro plan

# Multimalla
- Debe crearse un nuevo menú de inicio (cambiarle el nombre al index.html actual y crear otro index.html), en la que te pregunte si deseas usar la malla interactiva o la multi-malla
- Al seleccionar malla interactiva, te debe dejar ir a la que ya tenemos actualmente.
- Al seleccionar la multimalla, debe aparecerse un visual que nuevamente contenga el listado de carreras, pero que en alguna parte (aun no decido donde) se muestre las dos carreras que seleccionarás para la multi-malla.
- Debe haber una manera de mostrar las carreras que seleccionaste de primero y la de segundo, dejando dos huecos para ambos para poder ser rellenados, puedes clickar las selecciones para deseleccionarlos y al inicio, cuando selecciones una carrera, debe dejarte seleccionar la otra sin necesidad de tener que ir clickando los huecos faltantes para seleccionar las carreras.
- Debe haber un botón que te permita continuar a la siguiente sección y eso (no sé si mostrar un minidisplay de las carreras mostrando una breve descripción).
- Ya en la siguiente sección, se debe mostrar ya la multi-malla, que corresponde a dos secciones partidas en dos, donde la subdivisión se puede poner de un lado a otro. En cada sección debe mostrar la malla como tal de cada carrera alineadas por el semestre, donde ahora los ramos deben estar organizados en filas donde cada fila representa el semestre al que corresponde tomarlos. Luego, más a la derecha, debe estar ubicado el seleccionador de malla (lo que llamabamos generador de malla).
- Agregar una forma de guardar la configuración hecha en multimalla cuando se termine de hacerla (algo así como un botón de guardar y que luego en el menu inicial de multimalla salga un botón para cargar multimallas creadas)
- Esto podría verse bien si se achica un poco los cuadros de las mallas, así queda bien todo (y tal vez se vea mejor que la normal, si es así lo cambiaré).

- Agregar un botón de basura al lado de cada configuración de multimalla guardada en el menú de cargar.
- Agregar algún indicador visual de que se guardó correctamente la multimalla
- Configurar los electivos
- Hacer que en la malla interactiva se indique esa mini-leyenda sobre los íconos de los ramos

# ERRRORES A CORREGIR