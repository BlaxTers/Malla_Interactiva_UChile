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
    - Permitir seleccionar ramos no disponibles por requisitos (solo esos, los que ya están tomados debería seguir pudiendose no seleccionarse NUNCA)
- Agregar una leyenda que indique que significa cada simbolo y color
- Agregar un botón que permita agregar ramos que no están en la malla (o que no se ocupan) pero que ya se dieron (permitir también que se agreguen ramos que en el semestre si así lo desea la persona)
- Agregar un botón de multimalla en la malla interactiva en el caso de que la persona quiera que con esa configuración de semestres y ramos vaya a multimalla con otro plan

# Multimalla
- Agregar una forma de guardar la configuración hecha en multimalla cuando se termine de hacerla (algo así como un botón de guardar y que luego en el menu inicial de multimalla salga un botón para cargar multimallas creadas)

- Agregar un botón de basura al lado de cada configuración de multimalla guardada en el menú de cargar.
- Agregar algún indicador visual de que se guardó correctamente la multimalla
- Agregar algún indicador visual de que reseteó la multimalla como en malla interactiva.
- Corregir un poco donde está centrada la multimalla (la malla derecha choca con el borde en vez de tener el espacio que tiene a la izquierda)
- Configurar los electivos

# ERRRORES A CORREGIR