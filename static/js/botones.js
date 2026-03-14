import { estadoGlobal, guardarRamosElectivos, guardarRamosEnGenerador, guardarSemestreActual, guardarRamosFueraMalla, guardarSemestresVeranoActivos } from './estado.js';
import { cargarRamosEnGenerador } from './generador.js';
import { actualizarEstadosRamos } from './seleccion.js';
import { verificarRequisitos } from './requisitos.js';
import { expandirRamosAprobadosConPlantillasEspeciales } from './utils.js';


export const actualizarTextoSemestre = () => {
    const texto = `Seleccione los ramos del semestre ${formatearSemestreEtiqueta(estadoGlobal.semestreActual)}:`;
    document.querySelector("#semestre-actual").textContent = texto;
    actualizarCreditosSemestre();
    actualizarBotonVerano();
};

export const actualizarCreditosSemestre = () => {
    const creditosEl = document.querySelector("#creditos-semestre-actual");
    if (!creditosEl) return;

    const total = estadoGlobal.ramosEnGenerador
        .filter(r => r.semestre === estadoGlobal.semestreActual)
        .reduce((acc, r) => {
            const ramoDiv = document.querySelector(`.ramo-bloque[data-codigo="${r.codigo}"]`);
            const creditos = ramoDiv?.dataset?.creditos;
            const creditosPool = estadoGlobal.ramosFueraMalla?.find((item) => item.codigo === r.codigo)?.creditos;
            return acc + (parseInt(creditos, 10) || parseInt(r.creditos, 10) || parseInt(creditosPool, 10) || 0);
        }, 0);

    creditosEl.textContent = `Créditos del semestre: ${total}`;
};

export const siguienteSemestre = async () => {
    estadoGlobal.semestreActual = obtenerSemestreSiguiente(estadoGlobal.semestreActual);
    guardarSemestreActual();
    actualizarTextoSemestre();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();
    actualizarCreditosSemestre();
};

export const anteriorSemestre = async () => {
    if (estadoGlobal.semestreActual <= 1) {
        return;
    }
    estadoGlobal.semestreActual = obtenerSemestreAnterior(estadoGlobal.semestreActual);
    guardarSemestreActual();
    actualizarTextoSemestre();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();
    actualizarCreditosSemestre();
};


// Toggle para mostrar/ocultar el generador
export const toggleGenerador = () => {
    const generador = document.querySelector(".generador-malla");
    const boton = document.querySelector("#toggle-generador");
    if (generador.classList.contains("oculto")) {
        generador.classList.remove("oculto");
        boton.textContent = "<";
    } else {
        generador.classList.add("oculto");
        boton.textContent = ">";
    }
};

export const mostrarModalSemestres = () => {
    const modal = document.getElementById("modal-semestres");
    const lista = document.getElementById("lista-semestres");
    lista.innerHTML = "";
    // Obtener los semestres únicos con ramos en el generador
    const semestres = [...new Set([
        ...estadoGlobal.ramosEnGenerador.map(r => Number(r.semestre || 0)),
        ...(estadoGlobal.semestresVeranoActivos || []),
        Number(estadoGlobal.semestreActual || 1)
    ])]
        .filter((semestre) => Number.isFinite(semestre) && semestre >= 1)
        .sort((a,b) => a-b);
    if (semestres.length === 0) {
        lista.innerHTML = "<p>No hay semestres con ramos.</p>";
    } else {
        semestres.forEach(sem => {
            const btn = document.createElement("button");
            btn.textContent = `Semestre ${formatearSemestreEtiqueta(sem)}`;
            btn.onclick = () => {
                estadoGlobal.semestreActual = sem;
                guardarSemestreActual();
                actualizarTextoSemestre();
                cargarRamosEnGenerador();
                actualizarEstadosRamos();
                modal.classList.add("oculto");
            };
            lista.appendChild(btn);
        });
    }
    modal.classList.remove("oculto");
}

function esSemestreVerano(semestre) {
    const valor = Number(semestre || 0);
    return Number.isFinite(valor) && Math.abs((valor % 1) - 0.5) < 0.001;
}

function obtenerSemestreBase(semestre) {
    const valor = Number(semestre || 1);
    return Math.max(1, Math.floor(valor));
}

function formatearSemestreEtiqueta(semestre) {
    if (esSemestreVerano(semestre)) {
        return `${obtenerSemestreBase(semestre)}-V`;
    }
    return String(Math.max(1, Number(semestre || 1)));
}

function esSemestreParRegular(semestre) {
    const base = obtenerSemestreBase(semestre);
    return !esSemestreVerano(semestre) && base % 2 === 0;
}

function normalizarSemestresVeranoActivos(lista = []) {
    const vistos = new Set();
    for (const valor of lista) {
        const semestre = Number(valor || 0);
        if (esSemestreVerano(semestre)) {
            vistos.add(Number(semestre.toFixed(1)));
        }
    }
    return [...vistos].sort((a, b) => a - b);
}

function tieneSemestreVeranoActivo(baseSemestre) {
    const objetivo = Number(baseSemestre || 0) + 0.5;
    return (estadoGlobal.semestresVeranoActivos || []).some((sem) => Math.abs(Number(sem || 0) - objetivo) < 0.001);
}

function agregarSemestreVeranoActivo(semestreVerano) {
    const lista = [...(estadoGlobal.semestresVeranoActivos || []), Number(semestreVerano || 0)];
    estadoGlobal.semestresVeranoActivos = normalizarSemestresVeranoActivos(lista);
    guardarSemestresVeranoActivos();
}

function quitarSemestreVeranoActivo(semestreVerano) {
    const objetivo = Number(semestreVerano || 0);
    estadoGlobal.semestresVeranoActivos = normalizarSemestresVeranoActivos(
        (estadoGlobal.semestresVeranoActivos || []).filter((sem) => Math.abs(Number(sem || 0) - objetivo) >= 0.001)
    );
    guardarSemestresVeranoActivos();
}

function obtenerSemestreSiguiente(semestreActual) {
    const actual = Number(semestreActual || 1);
    if (esSemestreVerano(actual)) {
        return obtenerSemestreBase(actual) + 1;
    }
    if (esSemestreParRegular(actual) && tieneSemestreVeranoActivo(actual)) {
        return actual + 0.5;
    }
    return actual + 1;
}

function obtenerSemestreAnterior(semestreActual) {
    const actual = Number(semestreActual || 1);
    if (esSemestreVerano(actual)) {
        return obtenerSemestreBase(actual);
    }
    const previo = Math.max(1, actual - 1);
    if (esSemestreParRegular(previo) && tieneSemestreVeranoActivo(previo)) {
        return previo + 0.5;
    }
    return previo;
}

function actualizarBotonVerano() {
    const boton = document.getElementById('agregar-verano');
    if (!boton) return;

    boton.textContent = 'Agregar semestre de verano';
    const actual = Number(estadoGlobal.semestreActual || 1);
    const habilitado = esSemestreParRegular(actual) || esSemestreVerano(actual);
    boton.disabled = !habilitado;
}

function manejarSemestreVerano() {
    const actual = Number(estadoGlobal.semestreActual || 1);
    if (esSemestreVerano(actual)) {
        const codigosVeranoActual = estadoGlobal.ramosEnGenerador
            .filter((item) => Number(item.semestre || 0) === actual)
            .map((item) => item.codigo);

        if (codigosVeranoActual.length) {
            estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador
                .filter((item) => Number(item.semestre || 0) !== actual);
            estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados
                .filter((item) => !codigosVeranoActual.includes(item.codigo));
        }

        quitarSemestreVeranoActivo(actual);
        estadoGlobal.semestreActual = obtenerSemestreSiguiente(actual);
        guardarSemestreActual();
        guardarRamosEnGenerador();
        actualizarTextoSemestre();
        actualizarEstadosRamos();
        return;
    }

    if (!esSemestreParRegular(actual)) {
        return;
    }

    const semestreVerano = actual + 0.5;
    agregarSemestreVeranoActivo(semestreVerano);
    estadoGlobal.semestreActual = semestreVerano;
    guardarSemestreActual();
    actualizarTextoSemestre();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();
}


export const resetearGenerador = () => {
    if (confirm("¿Seguro que quieres resetear el generador? Se eliminarán todos los ramos seleccionados.")) {
        estadoGlobal.ramosEnGenerador = [];
        estadoGlobal.ramosSeleccionados = [];
        estadoGlobal.ramosElectivos = {};
        estadoGlobal.ramosFueraMalla = [];
        estadoGlobal.semestresVeranoActivos = [];
        estadoGlobal.semestreActual = 1;
        guardarSemestreActual();
        guardarSemestresVeranoActivos();
        guardarRamosEnGenerador();
        guardarRamosFueraMalla();
        actualizarTextoSemestre();
        cargarRamosEnGenerador();
        actualizarEstadosRamos();
        guardarRamosElectivos();
    }
}

export const limpiarYReordenarGenerador = () => {
    // 1. Eliminar ramos que ya no cumplen requisitos
    // 2. Reordenar los semestres para que no haya "huecos"
    // 3. Si el semestre actual queda vacío, saltar al siguiente con ramos
    // (esto se debe llamar después de eliminar un ramo de un semestre anterior)
    const ramos = [...estadoGlobal.ramosEnGenerador];
    let cambios = false;
    // Paso 1: Eliminar ramos que no cumplen requisitos
    let ramosAprobados = ramos.filter(r => r.semestre <= estadoGlobal.semestreActual).map(r => r.codigo);
    ramosAprobados = expandirRamosAprobadosConPlantillasEspeciales(
        ramosAprobados,
        estadoGlobal.ramosElectivos,
        window.datosCarrera
    );
    let creditos = 0;
    ramosAprobados.forEach(codigo => {
        const ramoDiv = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
        const creditosDom = ramoDiv?.dataset?.creditos;
        const creditosGenerador = estadoGlobal.ramosEnGenerador.find((r) => r.codigo === codigo)?.creditos;
        const creditosPool = estadoGlobal.ramosFueraMalla?.find((r) => r.codigo === codigo)?.creditos;
        creditos += parseInt(creditosDom, 10) || parseInt(creditosGenerador, 10) || parseInt(creditosPool, 10) || 0;
    });
    // Obtener todos los ramos del DOM
    const todosLosRamos = {};
    document.querySelectorAll(".ramo-bloque").forEach(ramoDiv => {
        todosLosRamos[ramoDiv.dataset.codigo] = {
            nombre: ramoDiv.dataset.nombre,
            requisitos: ramoDiv.dataset.requisitos || ""
        };
    });
    
    // Verificar localmente en vez de con el backend
    const catalogoEquivalentes = window.datosCarrera?.catalogoEquivalentes || {};
    const datos = verificarRequisitos(ramosAprobados, creditos, todosLosRamos, catalogoEquivalentes);
    
    {
        const bloqueados = datos.bloqueados || [];
        // Eliminar ramos bloqueados SOLO de semestres posteriores al actual
        let nuevosRamos = ramos.filter(r => {
            if (r.semestre > estadoGlobal.semestreActual && bloqueados.includes(r.codigo)) {
                return false; // eliminar si está bloqueado y es de semestre posterior
            }
            return true; // mantener si es del semestre actual o anterior, o no está bloqueado
        });
        // Paso 2: Reordenar semestres (sin huecos) SOLO para semestres posteriores al actual
        // Los semestres <= semestreActual mantienen su número original
        const ramosAnterioresOActuales = nuevosRamos.filter(r => r.semestre <= estadoGlobal.semestreActual);
        const ramosPosteriores = nuevosRamos.filter(r => r.semestre > estadoGlobal.semestreActual);
        
        // Reordenar solo los semestres posteriores, comenzando desde (semestreActual + 1)
        const semestresPosteriores = [...new Set(ramosPosteriores.map(r => Number(r.semestre || 0)))].sort((a,b) => a-b);
        let mapSemestresPosteriores = {};
        let semestreObjetivo = Number(estadoGlobal.semestreActual || 1);
        semestresPosteriores.forEach((sem) => {
            semestreObjetivo = obtenerSemestreSiguiente(semestreObjetivo);
            mapSemestresPosteriores[sem] = semestreObjetivo;
        });
        
        // Aplicar el mapeo solo a los ramos posteriores
        const ramosPosterioresReordenados = ramosPosteriores.map(r => ({ 
            ...r, 
            semestre: mapSemestresPosteriores[r.semestre] 
        }));
        
        nuevosRamos = [...ramosAnterioresOActuales, ...ramosPosterioresReordenados];
        
        // El semestre actual permanece fijo, no cambia aunque quede vacío
        estadoGlobal.ramosEnGenerador = nuevosRamos;
        estadoGlobal.ramosSeleccionados = nuevosRamos.filter(r => r.semestre === estadoGlobal.semestreActual).map(r => ({ nombre: r.nombre, codigo: r.codigo }));
        guardarRamosEnGenerador();
        actualizarTextoSemestre();
        cargarRamosEnGenerador();
        actualizarEstadosRamos();
    }
}

export function initBotonesMalla() {
    if (document.body?.dataset?.botonesMallaInit === 'true') {
        actualizarBotonVerano();
        return;
    }

    if (document.body) {
        document.body.dataset.botonesMallaInit = 'true';
    }

    const btnSeleccionarSemestre = document.getElementById("seleccionar-semestre");
    const modal = document.getElementById("modal-semestres");
    const btnCerrarModal = document.getElementById("cerrar-modal-semestres");
    const btnResetear = document.getElementById("resetear-generador");
    const btnVerano = document.getElementById('agregar-verano');
    if (btnSeleccionarSemestre) {
        btnSeleccionarSemestre.addEventListener("click", mostrarModalSemestres);
    }
    if (btnCerrarModal) {
        btnCerrarModal.addEventListener("click", () => {
            modal.classList.add("oculto");
        });
    }
    if (modal) {
        modal.addEventListener("click", (e) => {
            if (e.target === modal) {
                modal.classList.add("oculto");
            }
        });
    }
    if (btnResetear) {
        btnResetear.addEventListener("click", resetearGenerador);
    }
    if (btnVerano) {
        btnVerano.addEventListener('click', manejarSemestreVerano);
    }

    const btnAgregarFuera = document.getElementById('agregar-ramo-fuera');
    if (btnAgregarFuera) {
        btnAgregarFuera.addEventListener('click', async () => {
            const { abrirModalAgregarRamoFueraMalla } = await import('./generador.js');
            abrirModalAgregarRamoFueraMalla();
        });
    }

    actualizarBotonVerano();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBotonesMalla);
} else {
    initBotonesMalla();
}
