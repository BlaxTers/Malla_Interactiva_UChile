import { posicionarRamosPorSemestre } from './ramosGrid.js';
import { cargarRamosSeleccionados, agregarListenersDeRamo } from './seleccion.js';
import { cargarRamosEnGenerador } from './generador.js';
import { actualizarTextoSemestre, siguienteSemestre, anteriorSemestre } from './botones.js';

document.addEventListener("DOMContentLoaded", () => {
    posicionarRamosPorSemestre();
    cargarRamosSeleccionados();
    agregarListenersDeRamo();
    cargarRamosEnGenerador();
    actualizarTextoSemestre();

    document.querySelector("#siguiente-semestre").addEventListener("click", siguienteSemestre);
    document.querySelector("#anterior-semestre").addEventListener("click", anteriorSemestre);
});
