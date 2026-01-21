import { estadoGlobal, guardarRamosEnGenerador } from './estado.js';
import { cargarRamosEnGenerador } from './generador.js';
import { actualizarEstadosRamos } from './seleccion.js';

// Función para validar que los ramos seleccionados del semestre actual cumplan sus requisitos
const validarRamosDelSemestre = async () => {
    const ramosDelSemestreActual = estadoGlobal.ramosEnGenerador.filter(r => r.semestre === estadoGlobal.semestreActual);
    
    if (ramosDelSemestreActual.length === 0) return;
    
    try {
        const ramosAprobados = estadoGlobal.ramosEnGenerador
            .filter(r => r.semestre < estadoGlobal.semestreActual)
            .map(r => r.codigo);
        
        let creditos = 0;
        ramosAprobados.forEach(codigo => {
            const ramoDiv = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
            if (ramoDiv && ramoDiv.dataset.creditos) {
                creditos += parseInt(ramoDiv.dataset.creditos) || 0;
            }
        });
        
        const estado = {
            ramos_aprobados: ramosAprobados,
            creditos: creditos
        };
        
        // Obtener todos los ramos del DOM
        const todosLosRamos = [];
        document.querySelectorAll(".ramo-bloque").forEach(ramoDiv => {
            todosLosRamos.push({
                codigo: ramoDiv.dataset.codigo,
                nombre: ramoDiv.dataset.nombre,
                requisitos: ramoDiv.dataset.requisitos || ""
            });
        });
        
        // Verificar disponibilidad con el servidor
        const response = await fetch("/api/verificar-requisitos", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                ramos_aprobados: estado.ramos_aprobados,
                creditos: estado.creditos,
                todos_los_ramos: todosLosRamos
            })
        });
        
        const datos = await response.json();
        const bloqueados = datos.bloqueados;
        
        // Deseleccionar ramos que ahora están bloqueados
        ramosDelSemestreActual.forEach(ramo => {
            if (bloqueados.includes(ramo.codigo)) {
                estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== ramo.codigo);
                estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== ramo.codigo);
                const ramoMalla = document.querySelector(`.ramo-bloque[data-codigo="${ramo.codigo}"]`);
                if (ramoMalla) ramoMalla.classList.remove("seleccionado");
            }
        });
        
        guardarRamosEnGenerador();
        
    } catch (error) {
        console.error("Error al validar ramos del semestre:", error);
    }
};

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
    await validarRamosDelSemestre();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();
};

export const anteriorSemestre = async () => {
    if (estadoGlobal.semestreActual <= 1) {
        return;
    }
    estadoGlobal.semestreActual--;
    actualizarTextoSemestre();
    await validarRamosDelSemestre();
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
function mostrarModalSemestres() {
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

document.addEventListener("DOMContentLoaded", () => {
    const btnSeleccionarSemestre = document.getElementById("seleccionar-semestre");
    const modal = document.getElementById("modal-semestres");
    const btnCerrarModal = document.getElementById("cerrar-modal-semestres");
    if (btnSeleccionarSemestre) {
        btnSeleccionarSemestre.addEventListener("click", mostrarModalSemestres);
    }
    if (btnCerrarModal) {
        btnCerrarModal.addEventListener("click", () => {
            modal.classList.add("oculto");
        });
    }
});
