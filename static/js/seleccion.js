import { guardarRamosSeleccionados, guardarRamosEnGenerador, estadoGlobal } from './estado.js';

// Función para cargar los ramos seleccionados en el localStorage
export const cargarRamosSeleccionados = () => {
    // Se limpian los ramos seleccionados primero
    document.querySelectorAll(".ramo-bloque.seleccionado").forEach(ramo => {
        ramo.classList.remove("seleccionado");
    });
    estadoGlobal.ramosSeleccionados.forEach(({_, codigo}) => {
        const selector = `.ramo-bloque[data-codigo="${codigo}"]`;
        const ramo = document.querySelector(selector);
        if (ramo) ramo.classList.add("seleccionado");
    });
}

// Función para agregar listeners a los ramos para permitir la selección (luego haré que al poner el cursor encima de un ramo se muestre los ramos que pide para darlo)
export const agregarListenersDeRamo = () => {
    document.querySelectorAll(".ramo-bloque").forEach(ramo => {
        ramo.addEventListener("click", () => {
            const nombre = ramo.dataset.nombre;
            const codigo = ramo.dataset.codigo;
            const yaSeleccionado = ramo.classList.toggle("seleccionado");

            if (yaSeleccionado) {
                // Solo se agrega si aún no existe en el array
                if (!estadoGlobal.ramosSeleccionados.some(r => r.codigo === codigo)) {
                    estadoGlobal.ramosSeleccionados.push({ nombre, codigo });
                }
                if (!estadoGlobal.ramosEnGenerador.some(r => r.codigo === codigo)) {
                    estadoGlobal.ramosEnGenerador.push({ nombre, codigo, semestre: estadoGlobal.semestreActual });
                }
            } else {
                estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== codigo);
                estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== codigo);
            }

            guardarRamosSeleccionados();
            guardarRamosEnGenerador();
        });
        ramo.addEventListener("mouseover", () => {
            // Aquí debería buscar los ramos que pide para darlo y mostrarlos agrengandole la clase "requerido"
            // Deberíamos implementar una función que tome los requisitos de un ramo, los lea y los muestre
            // Debe considerar que algunos ramos pueden intercambiarse entre sí (cuando hay un ó lógico en la lectura de los requisitos)
            // Y que se puede pedir que se de más de un ramo para dar otro, considerando también indicar cuando el ramo tiene requisito de autor y/o requisito de créditos
            requisitos = ramo.dataset.requisitos ? ramo.dataset.requisitos.split(",") : [];
            requisitos.forEach(req => {
                const ramoRequerido = document.querySelector(`.ramo-bloque[data-codigo="${req.trim()}"]`);
                if (ramoRequerido) {
                    ramoRequerido.classList.add("requerido");
                }
            });
        })
    });
};
