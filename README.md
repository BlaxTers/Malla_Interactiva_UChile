# Malla Interactiva UChile

Proyecto personal universitario para mostrar la información de los ramos de cada carrera con mayor facilidad, así como también los electivos que se deben dar.

Actualmente se encuentra en desarrollo, pero la malla es funcional y permite armar tu propia malla dependiendo de la situación en la que el usuario se encuentre.

En un futuro, se planea implementar una "Multi-malla", que facilitaría también poder hacer la doble titulación con carrera + magíster o carrera + carrera. Se podría ver fácilmente electivos que sirvan para ambos planes y covalidaciones entre ramos.

Solo se encuentra disponible las licenciaturas y los títulos profesionales, los magísters se agregaran más adelante.

# ¿Cómo correr la página localmente?

Se debe correr en la terminal:

``` powershell
python -m http.server 8000
```

Y se debe ingresar a http://localhost:8000 para ver la página web

# Lista de cosas que revisar o corregir

- Dejar de mostrar el código de los ramos plantilla al querer ver la info de esos ramos (puede ser que lo deje así)
- Poner la cantidad total de créditos del semestre
- Hacer que se pueda clickar un semestre de la malla para agregar todos a la malla personalizada
- Hacer que al elegir un electivo que solo tiene dos o tres ramos, al seleccionar la plantilla, se da como por tomado ambos ramos (hay ramos que piden cualquiera de los dos y para facilitar, que se pueda hacer eso) NOTA2: en realidad es mejor que solo ocurra con termo, proba y opti, los demás dan igual ya que son los trabajos de titulo y esos van al final, aunque no suponen ningún inconveniente, al ser a veces 3 puede hacer que algunos electivos que sean para elegir nucleo de especialidad se vayan a la shit, pero seguiré pensando en esto.
(lo que sigue da un poco igual)
- Hacer que al cambiar un ramo electivo de un solo bloque, se cambie también en el generador si es que se cambia por un ramo con los suficientes créditos como para no necesitar crear algun bloque extra (o sea, mientras no sea necesario o no hayan bloques extras, poder cambiar así los electivos por facilidad).
- Agregar las descripciones de los ramos que estén en cada malla para lectura (aún decidiendo si hacerlo)

# ERRRORES A CORREGIR