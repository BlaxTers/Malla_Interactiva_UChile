import { estadoGlobal, guardarRamosElectivos, guardarRamosSeleccionados, guardarRamosEnGenerador, guardarSemestreActual, guardarRamosFueraMalla, guardarSemestresVeranoActivos, copiarPlan, reemplazarPlanGuardado } from './estado.js';
import { cargarRamosEnGenerador, anotarPlanSinAvisar } from './generador.js';
import { actualizarEstadosRamos, calcularEstadoAlumno, obtenerTodosLosRamos } from './seleccion.js';
import { restaurarTodasLasPlantillas, restaurarElectivosGuardados } from './electivos.js';
import { crearEstadoAlumno } from './requisitos.js';
import { avisarRamosQuitados, mostrarAviso } from './avisos.js';
import { descargarPlan, elegirPlan } from './archivoPlan.js';
import { guardarAprobados, leerAprobados, verAvance } from './aprobados.js';
import { getCarreraCodigoActual } from './carreraActual.js';
import { limpiarPlan } from './limpieza.js';
import { getOpciones } from './opciones.js';
import { actualizarBarra } from './celular.js';
import { verHorarioDelSemestre } from './irAHorario.js';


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
    actualizarBarra(formatearSemestreEtiqueta(estadoGlobal.semestreActual), total);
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

export function formatearSemestreEtiqueta(semestre) {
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

    const actual = Number(estadoGlobal.semestreActual || 1);
    boton.textContent = esSemestreVerano(actual) ? 'Quitar semestre de verano' : 'Agregar semestre de verano';
    const habilitado = esSemestreParRegular(actual) || esSemestreVerano(actual);
    boton.disabled = !habilitado;
}

function manejarSemestreVerano() {
    const actual = Number(estadoGlobal.semestreActual || 1);
    if (esSemestreVerano(actual)) {
        const copia = copiarPlan();
        const codigosVeranoActual = estadoGlobal.ramosEnGenerador
            .filter((item) => Number(item.semestre || 0) === actual)
            .map((item) => item.codigo);

        quitarSemestreVeranoActivo(actual);
        estadoGlobal.semestreActual = obtenerSemestreSiguiente(actual);
        guardarSemestreActual();
        quitarRamosDelPlan(codigosVeranoActual, copia);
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


const descargarPlanDeMalla = () => {
    descargarPlan({
        tipo: 'malla',
        titulo: window.datosCarrera?.carrera?.nombre || 'Malla',
        plan: { carrera: getCarreraCodigoActual(), ...JSON.parse(copiarPlan()) },
        aprobados: leerAprobados(`malla:${getCarreraCodigoActual()}`)
    });
};

const cargarPlanDeMalla = () => elegirPlan({
    tipo: 'malla',
    alFallar: (texto) => mostrarAviso({ texto }),
    alLeer: async ({ titulo, plan, aprobados }) => {
        const esEstaMalla = plan.carrera === getCarreraCodigoActual();
        if (!esEstaMalla) {
            const mallas = await fetch(new URL('../data/carreras.json', import.meta.url)).then((r) => r.json());
            if (!Object.values(mallas).flat().some((malla) => String(malla.carr_codigo) === plan.carrera)) {
                throw new Error('Este plan es de una malla que no está en la página.');
            }
        }

        const pregunta = esEstaMalla
            ? '¿Cargar el plan del archivo? Reemplaza lo que tienes ahora en esta malla.'
            : `Este plan es de ${titulo}. ¿Abrir esa malla con el plan del archivo? Reemplaza lo que tengas guardado en ella.`;
        const pisaAlgo = !esEstaMalla || estadoGlobal.ramosEnGenerador.length || estadoGlobal.ramosFueraMalla.length;
        if (pisaAlgo && !confirm(pregunta)) {
            return;
        }

        reemplazarPlanGuardado(plan.carrera, plan);
        if (aprobados) {
            guardarAprobados(`malla:${plan.carrera}`, aprobados);
        }
        if (esEstaMalla) {
            window.location.reload();
        } else {
            window.location.href = new URL(`../malla/${plan.carrera}`, import.meta.url).href;
        }
    }
});

export const resetearGenerador = () => {
    if (confirm("¿Seguro que quieres resetear tu malla? Se eliminarán todos los ramos seleccionados.")) {
        estadoGlobal.ramosEnGenerador = [];
        estadoGlobal.ramosSeleccionados = [];
        estadoGlobal.ramosElectivos = {};
        estadoGlobal.ramosFueraMalla = [];
        estadoGlobal.semestresVeranoActivos = [];
        estadoGlobal.semestreActual = 1;
        restaurarTodasLasPlantillas();
        guardarRamosSeleccionados();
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

export const quitarRamosDelPlan = (codigos, copia = copiarPlan()) =>
    actualizarPlan(estadoGlobal.ramosEnGenerador.filter(r => !codigos.includes(r.codigo)), copia);

// Reemplaza el plan. Si salió algún ramo, salen también los de semestres siguientes que lo necesitaban.
// Con "Permitir seleccionar ramos bloqueados" activo no se arrastra nada: los requisitos no mandan.
// Todo lo que elimina ramos del generador pasa por acá.
// `copia` es el plan antes de empezar el cambio: si ya se tocó otra parte (electivos, verano), hay que pasarla.
export const actualizarPlan = (despues, copia = copiarPlan()) => {
    const antes = estadoGlobal.ramosEnGenerador;
    const ramos = obtenerTodosLosRamos();
    (estadoGlobal.ramosFueraMalla || []).forEach(({ codigo, nombre, requisitos, equivalencias }) => {
        ramos[codigo] = { nombre, requisitos, equivalencias };
    });

    const resultado = getOpciones().permitirSeleccionarBloqueados ? despues : limpiarPlan({
        antes,
        despues,
        semestreActual: estadoGlobal.semestreActual,
        requisitosDe: (codigo) => ramos[codigo]?.requisitos || '',
        calcularEstado: (previos) => {
            const estado = calcularEstadoAlumno(previos);
            return crearEstadoAlumno(estado.ramos_aprobados, estado.creditos, window.datosCarrera?.catalogoEquivalentes);
        }
    });
    estadoGlobal.ramosEnGenerador = resultado;

    const codigosEnPlan = new Set(resultado.map(r => r.codigo));
    estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => codigosEnPlan.has(r.codigo));
    guardarRamosSeleccionados();
    guardarRamosEnGenerador();
    actualizarTextoSemestre();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();

    avisarRamosQuitados({ antes, despues, resultado, deshacer: () => restaurarPlan(copia) });
};

// Vuelve a dejar todo como en la copia, incluidos los electivos que se ven en la malla
function restaurarPlan(copia) {
    document.querySelector('.modal-electivos-overlay')?.remove();
    Object.assign(estadoGlobal, JSON.parse(copia));
    anotarPlanSinAvisar();
    guardarRamosSeleccionados();
    guardarRamosElectivos();
    guardarRamosFueraMalla();
    guardarSemestreActual();
    guardarSemestresVeranoActivos();
    guardarRamosEnGenerador();
    restaurarTodasLasPlantillas();
    restaurarElectivosGuardados();
    actualizarTextoSemestre();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();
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
    document.getElementById('ver-horario')?.addEventListener('click', () => {
        const { ramosEnGenerador, semestreActual } = estadoGlobal;
        verHorarioDelSemestre(ramosEnGenerador.filter((r) => r.semestre == semestreActual).map((r) => r.codigo), semestreActual);
    });
    document.getElementById('ver-avance')?.addEventListener('click', () => {
        if (!estadoGlobal.ramosEnGenerador.length) {
            mostrarAviso({ texto: 'Primero agrega ramos a tu plan', discreto: true });
            return;
        }
        verAvance(`malla:${getCarreraCodigoActual()}`);
    });
    document.getElementById('descargar-plan')?.addEventListener('click', descargarPlanDeMalla);
    document.getElementById('pasar-a-multimalla')?.addEventListener('click', () => {
        window.location.href = new URL(`../multimalla?desde=${getCarreraCodigoActual()}`, import.meta.url).href;
    });
    document.getElementById('cargar-plan')?.addEventListener('click', cargarPlanDeMalla);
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
