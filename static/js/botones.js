import { estadoGlobal, guardarRamosElectivos, guardarRamosEnGenerador } from './estado.js';
import { cargarRamosEnGenerador } from './generador.js';
import { actualizarEstadosRamos } from './seleccion.js';


// Función para englobar la lógica de posicionamiento de ramos por semestre
export const actualizarTextoSemestre = () => {
    const texto = `Seleccione los ramos del semestre ${estadoGlobal.semestreActual}:`;
    document.querySelector("#semestre-actual").textContent = texto;
};

// Botones
export const siguienteSemestre = async () => {
    if (estadoGlobal.semestreActual >= 99) {
        return;
    }
    estadoGlobal.semestreActual++;
    actualizarTextoSemestre();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();
};

export const anteriorSemestre = async () => {
    if (estadoGlobal.semestreActual <= 1) {
        return;
    }
    estadoGlobal.semestreActual--;
    actualizarTextoSemestre();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();
};


// Toggle para mostrar/ocultar el generador
export const toggleGenerador = () => {
    const generador = document.querySelector(".generador-malla");
    const boton = document.querySelector("#toggle-generador");
    if (generador.classList.contains("oculto")) {
        generador.classList.remove("oculto");
        boton.textContent = ">";
    } else {
        generador.classList.add("oculto");
        boton.textContent = "<";
    }
};

// --- Modal de selección de semestre ---
export const mostrarModalSemestres = () => {
    const modal = document.getElementById("modal-semestres");
    const lista = document.getElementById("lista-semestres");
    lista.innerHTML = "";
    // Obtener los semestres únicos con ramos en el generador
    const semestres = [...new Set(estadoGlobal.ramosEnGenerador.map(r => r.semestre))].sort((a,b) => a-b);
    if (semestres.length === 0) {
        lista.innerHTML = "<p>No hay semestres con ramos.</p>";
    } else {
        semestres.forEach(sem => {
            const btn = document.createElement("button");
            btn.textContent = `Semestre ${sem}`;
            btn.onclick = () => {
                estadoGlobal.semestreActual = sem;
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


// --- Resetear generador ---
export const resetearGenerador = () => {
    if (confirm("¿Seguro que quieres resetear el generador? Se eliminarán todos los ramos seleccionados.")) {
        estadoGlobal.ramosEnGenerador = [];
        estadoGlobal.ramosSeleccionados = [];
        estadoGlobal.ramosElectivos = {};
        estadoGlobal.semestreActual = 1;
        guardarRamosEnGenerador();
        actualizarTextoSemestre();
        cargarRamosEnGenerador();
        actualizarEstadosRamos();
        guardarRamosElectivos();
    }
}

// --- Limpiar y reordenar semestres si hay dependencias rotas ---
export const limpiarYReordenarGenerador = () => {
    // 1. Eliminar ramos que ya no cumplen requisitos
    // 2. Reordenar los semestres para que no haya "huecos"
    // 3. Si el semestre actual queda vacío, saltar al siguiente con ramos
    // (esto se debe llamar después de eliminar un ramo de un semestre anterior)
    const ramos = [...estadoGlobal.ramosEnGenerador];
    let cambios = false;
    // Paso 1: Eliminar ramos que no cumplen requisitos
    let ramosAprobados = ramos.filter(r => r.semestre <= estadoGlobal.semestreActual).map(r => r.codigo);
    let creditos = 0;
    ramosAprobados.forEach(codigo => {
        const ramoDiv = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
        if (ramoDiv && ramoDiv.dataset.creditos) {
            creditos += parseInt(ramoDiv.dataset.creditos) || 0;
        }
    });
    // Obtener todos los ramos del DOM
    const todosLosRamos = {};
    document.querySelectorAll(".ramo-bloque").forEach(ramoDiv => {
        todosLosRamos[ramoDiv.dataset.codigo] = {
            nombre: ramoDiv.dataset.nombre,
            requisitos: ramoDiv.dataset.requisitos || ""
        };
    });
    // Verificar con el backend
    fetch("/api/verificar-requisitos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            ramos_aprobados: ramosAprobados,
            creditos: creditos,
            todos_los_ramos: todosLosRamos
        })
    })
    .then(resp => resp.json())
    .then(datos => {
        const bloqueados = datos.bloqueados || [];
        // Eliminar ramos bloqueados SOLO de semestres posteriores al actual
        let nuevosRamos = ramos.filter(r => {
            if (r.semestre > estadoGlobal.semestreActual && bloqueados.includes(r.codigo)) {
                return false; // eliminar si está bloqueado y es de semestre posterior
            }
            return true; // mantener si es del semestre actual o anterior, o no está bloqueado
        });
        // Paso 2: Reordenar semestres (sin huecos)
        const semestresConRamos = [...new Set(nuevosRamos.map(r => r.semestre))].sort((a,b) => a-b);
        let mapSemestres = {};
        semestresConRamos.forEach((sem, idx) => { mapSemestres[sem] = idx+1; });
        nuevosRamos = nuevosRamos.map(r => ({ ...r, semestre: mapSemestres[r.semestre] }));
        // Paso 3: Si el semestre actual queda vacío, saltar al siguiente con ramos
        if (!nuevosRamos.some(r => r.semestre === estadoGlobal.semestreActual)) {
            const siguiente = semestresConRamos.find(sem => sem > estadoGlobal.semestreActual);
            if (siguiente) {
                estadoGlobal.semestreActual = mapSemestres[siguiente];
            } else if (semestresConRamos.length > 0) {
                estadoGlobal.semestreActual = 1;
            } else {
                estadoGlobal.semestreActual = 1;
            }
        }
        estadoGlobal.ramosEnGenerador = nuevosRamos;
        estadoGlobal.ramosSeleccionados = nuevosRamos.filter(r => r.semestre === estadoGlobal.semestreActual).map(r => ({ nombre: r.nombre, codigo: r.codigo }));
        guardarRamosEnGenerador();
        actualizarTextoSemestre();
        cargarRamosEnGenerador();
        actualizarEstadosRamos();
    });
}

document.addEventListener("DOMContentLoaded", () => {
    const btnSeleccionarSemestre = document.getElementById("seleccionar-semestre");
    const modal = document.getElementById("modal-semestres");
    const btnCerrarModal = document.getElementById("cerrar-modal-semestres");
    const btnResetear = document.getElementById("resetear-generador");
    if (btnSeleccionarSemestre) {
        btnSeleccionarSemestre.addEventListener("click", mostrarModalSemestres);
    }
    if (btnCerrarModal) {
        btnCerrarModal.addEventListener("click", () => {
            modal.classList.add("oculto");
        });
    }
    if (btnResetear) {
        btnResetear.addEventListener("click", resetearGenerador);
    }
});
