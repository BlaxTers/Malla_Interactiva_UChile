import { posicionarRamosPorSemestre } from './ramosGrid.js';
import { initRamoInfo } from './ramoInfo.js';
import { agregarListenersDeRamo, actualizarEstadosRamos } from './seleccion.js';
import { cargarRamosEnGenerador } from './generador.js';
import { actualizarTextoSemestre, siguienteSemestre, anteriorSemestre, toggleGenerador } from './botones.js';
import { initElectivos } from './electivos.js';

document.addEventListener("DOMContentLoaded", () => {
    posicionarRamosPorSemestre();
    actualizarEstadosRamos();
    agregarListenersDeRamo();
    cargarRamosEnGenerador();
    actualizarTextoSemestre();
    initElectivos();
    initRamoInfo();

    document.querySelector("#siguiente-semestre").addEventListener("click", siguienteSemestre);
    document.querySelector("#anterior-semestre").addEventListener("click", anteriorSemestre);
    document.querySelector("#toggle-generador").addEventListener("click", toggleGenerador);
});
