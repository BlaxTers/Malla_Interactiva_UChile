import { renderizarMalla } from './mallaRenderer.js?v=af02b3c1';
import { posicionarRamosPorSemestre } from './ramosGrid.js?v=af02b3c1';
import { initRamoInfo } from './ramoInfo.js?v=af02b3c1';
import { agregarListenersDeRamo, actualizarEstadosRamos } from './seleccion.js?v=af02b3c1';
import { cargarRamosEnGenerador } from './generador.js?v=af02b3c1';
import { actualizarTextoSemestre, siguienteSemestre, anteriorSemestre, toggleGenerador } from './botones.js?v=af02b3c1';
import { initElectivos } from './electivos.js?v=af02b3c1';
import { initMenuOpciones } from './opciones.js?v=af02b3c1';

async function inicializarMalla() {
    initMenuOpciones();

    // Primero renderizar la malla (carga datos y crea DOM)
    const exito = await renderizarMalla();
    
    if (!exito) {
        console.error('No se pudo renderizar la malla');
        return;
    }
    
    // Luego inicializar la interactividad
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

    window.addEventListener('app-opciones-cambiadas', async () => {
        await actualizarEstadosRamos();
        cargarRamosEnGenerador();
        actualizarTextoSemestre();
    });
}

document.addEventListener("DOMContentLoaded", inicializarMalla);
