import { estadoGlobal, guardarRamosSeleccionados, guardarRamosEnGenerador } from './estado.js';
import { actualizarEstadosRamos } from './seleccion.js';
import { limpiarYReordenarGenerador } from './botones.js';

// Crea un ramo en el generador
export const crearRamoGenerador = (nombre, codigo, onEliminar) => {
    const contenedor = document.createElement("div");
    contenedor.classList.add("ramo-en-generador-contenido");

    const ramo = document.createElement("div");
    ramo.classList.add("ramo-en-generador");
    ramo.dataset.nombre = nombre;
    ramo.dataset.codigo = codigo;
    ramo.textContent = nombre;
    ramo.addEventListener("click", onEliminar);

    contenedor.append(ramo);
    return contenedor;
};

export const cargarUnRamoEnGenerador = (nombre, codigo, semestre) => {
    let semestreDiv = document.querySelector(`.s-${semestre}`);
    if (!semestreDiv) {
        semestreDiv = document.createElement("div");
        semestreDiv.classList.add("ramos-en-generador", `s-${semestre}`);
        document.querySelector(".semestre-ramos").appendChild(semestreDiv);
    }

    const ramoContenido = crearRamoGenerador(nombre, codigo, () => {
        // Prevenir eliminación si el ramo es de un semestre anterior (tomado)
        const ramoEnGenerador = estadoGlobal.ramosEnGenerador.find(r => r.codigo === codigo);
        if (ramoEnGenerador && ramoEnGenerador.semestre < estadoGlobal.semestreActual) {
            // Si se elimina un ramo de un semestre anterior, limpiar y reordenar generador
            estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== codigo);
            estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== codigo);
            guardarRamosSeleccionados();
            guardarRamosEnGenerador();
            limpiarYReordenarGenerador();
            return;
        }

        const ramoMalla = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
        if (ramoMalla) ramoMalla.classList.remove("seleccionado");

        estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== codigo);
        estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== codigo);
        guardarRamosSeleccionados();
        guardarRamosEnGenerador(); // Revisar esta dependencia circular media extraña, seguramente con await se soluciona pero quiero evitarlo
        actualizarEstadosRamos();
        ramoContenido.remove();
    });

    semestreDiv.appendChild(ramoContenido);
};

// Carga los ramos en el generador
export const cargarRamosEnGenerador = () => {
    const semestreRamos = document.querySelector(".semestre-ramos");
    semestreRamos.innerHTML = '';
    // Recargar el estado por si se cambió de carrera (por ejemplo, al navegar)
    // Esto asegura que si el usuario navega entre carreras, se actualiza el generador
    const { ramosEnGenerador, semestreActual } = estadoGlobal;
    ramosEnGenerador
        .filter(r => r.semestre == semestreActual)
        .forEach(r => cargarUnRamoEnGenerador(r.nombre, r.codigo, r.semestre));
};
