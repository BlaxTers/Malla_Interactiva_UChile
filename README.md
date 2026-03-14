# Malla Interactiva UChile

Proyecto personal universitario para mostrar la información de los ramos de cada carrera con mayor facilidad, así como también los electivos que se deben dar.

Actualmente se encuentra en desarrollo, pero la malla es funcional y permite armar tu propia malla dependiendo de la situación en la que el usuario se encuentre.

En un futuro, se planea implementar una "Multi-malla", que facilitaría también poder hacer la doble titulación con carrera + magíster o carrera + carrera. Se podría ver fácilmente electivos que sirvan para ambos planes y covalidaciones entre ramos.

Solo se encuentra disponible las licenciaturas, el MDS y los títulos profesionales, los demás magísters se agregarán más adelante.

# ¿Cómo correr la página localmente?

Se debe correr en la terminal:

```powershell
npm install
npm run dev
```

Luego ingresar a http://localhost:5173

# ¿Cómo construir para GitHub Pages?

```powershell
$env:BASE_PATH=''
npm run build
```

El build genera el sitio estático en la carpeta `docs/`.
La carpeta `data/` se copia automáticamente a `docs/data/`, excluyendo `data_bundle.json`.

# ¿Cómo actualizar estilos ahora?

Los estilos fuente viven en `static/css/`.

- En desarrollo (`npm run dev`): los cambios en `static/css/*.css` se reflejan al recargar.
- En producción (`npm run build`): SvelteKit copia `static/` a `docs/`, así que `docs/css/*.css` queda actualizado automáticamente.

# Lista de cosas que revisar o corregir

- Dejar de mostrar el código de los ramos plantilla al querer ver la info de esos ramos (puede ser que lo deje así)
- Agregar las descripciones de los ramos que estén en cada malla para lectura (aún decidiendo si hacerlo)
- Agregar una leyenda que indique que significa cada simbolo y color
- Agregar un botón de multimalla en la malla interactiva en el caso de que la persona quiera que con esa configuración de semestres y ramos vaya a multimalla con otro plan

# ERRRORES A CORREGIR