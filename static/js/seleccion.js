import { guardarRamosSeleccionados, guardarRamosEnGenerador, estadoGlobal } from './estado.js';

// Función para parsear requisitos desde texto y extraer información
const parsearRequisitos = (textoRequisitos) => {
    if (!textoRequisitos || textoRequisitos.trim() === "") {
        return { ramos: [], tieneAUTOR: false, creditosRequeridos: 0 };
    }

    // Remover paréntesis
    let texto = textoRequisitos.replace(/[()]/g, "");
    
    // Separar por , o /
    const elementos = texto.split(/[,/]/).map(e => e.trim()).filter(e => e !== "");
    
    const ramos = [];
    let tieneAUTOR = false;
    let creditosRequeridos = 0;

    elementos.forEach(elem => {
        if (elem === "AUTOR") {
            tieneAUTOR = true;
        } else if (elem.startsWith("CR")) {
            // Extraer número de créditos (ej: CR300 → 300)
            const creditos = parseInt(elem.substring(2));
            if (!isNaN(creditos)) {
                creditosRequeridos = Math.max(creditosRequeridos, creditos);
            }
        } else if (elem.length > 0) {
            // Es un código de ramo
            ramos.push(elem);
        }
    });

    return { ramos, tieneAUTOR, creditosRequeridos };
};

// Función para actualizar los estados visuales de todos los ramos
export const actualizarEstadosRamos = () => {
    // Primero, limpiar todas las clases de estado
    document.querySelectorAll(".ramo-bloque").forEach(ramo => {
        ramo.classList.remove("seleccionado", "tomado", "disponible", "bloqueado");
    });

    // Marcar ramos tomados (de semestres anteriores)
    estadoGlobal.ramosEnGenerador
        .filter(r => r.semestre < estadoGlobal.semestreActual)
        .forEach(({codigo}) => {
            const ramo = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
            if (ramo) ramo.classList.add("tomado");
        });

    // Marcar ramos seleccionados (del semestre actual)
    estadoGlobal.ramosEnGenerador
        .filter(r => r.semestre === estadoGlobal.semestreActual)
        .forEach(({codigo}) => {
            const ramo = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
            if (ramo) ramo.classList.add("seleccionado");
        });

    // TODO: Marcar ramos disponibles o bloqueados según requisitos
    // Por ahora todos los no tomados/no seleccionados son disponibles
    document.querySelectorAll(".ramo-bloque:not(.tomado):not(.seleccionado)").forEach(ramo => {
        const requisitos = ramo.dataset.requisitos;
        ramo.classList.add("disponible");
    });
};

// Función para cargar los ramos seleccionados en el localStorage (compatibilidad)
export const cargarRamosSeleccionados = () => {
    actualizarEstadosRamos();
}

// Función para agregar listeners a los ramos para permitir la selección (luego haré que al poner el cursor encima de un ramo se muestre los ramos que pide para darlo)
export const agregarListenersDeRamo = () => {
    document.querySelectorAll(".ramo-bloque").forEach(ramo => {
        ramo.addEventListener("click", () => {
            // Prevenir acción en ramos tomados o bloqueados
            if (ramo.classList.contains("tomado") || ramo.classList.contains("bloqueado")) {
                return;
            }

            const nombre = ramo.dataset.nombre;
            const codigo = ramo.dataset.codigo;
            const yaSeleccionado = ramo.classList.contains("seleccionado");

            if (!yaSeleccionado) {
                // Seleccionar el ramo
                if (!estadoGlobal.ramosSeleccionados.some(r => r.codigo === codigo)) {
                    estadoGlobal.ramosSeleccionados.push({ nombre, codigo });
                }
                if (!estadoGlobal.ramosEnGenerador.some(r => r.codigo === codigo)) {
                    estadoGlobal.ramosEnGenerador.push({ nombre, codigo, semestre: estadoGlobal.semestreActual });
                }
            } else {
                // Deseleccionar el ramo (solo del semestre actual)
                const ramoEnGenerador = estadoGlobal.ramosEnGenerador.find(r => r.codigo === codigo);
                if (ramoEnGenerador && ramoEnGenerador.semestre === estadoGlobal.semestreActual) {
                    estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== codigo);
                    estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== codigo);
                }
            }

            guardarRamosSeleccionados();
            guardarRamosEnGenerador();
            actualizarEstadosRamos();
        });
        ramo.addEventListener("mouseover", () => {
            // Parsear requisitos desde texto
            const textoRequisitos = ramo.dataset.requisitos;
            const { ramos, tieneAUTOR, creditosRequeridos } = parsearRequisitos(textoRequisitos);
            
            // Marcar ramos requeridos
            ramos.forEach(codigoRamo => {
                const ramoRequerido = document.querySelector(`.ramo-bloque[data-codigo="${codigoRamo.trim()}"]`);
                if (ramoRequerido) {
                    ramoRequerido.classList.add("requerido");
                }
            });

            // Crear y mostrar avisos si es necesario
            if (tieneAUTOR || creditosRequeridos > 0) {
                let mensaje = "Requisitos especiales: ";
                const requisitos = [];
                if (tieneAUTOR) requisitos.push("Requiere AUTOR");
                if (creditosRequeridos > 0) requisitos.push(`${creditosRequeridos} créditos mínimos`);
                mensaje += requisitos.join(" y ");
                
                // Mostrar en consola por ahora (puedes cambiar a un popup o tooltip después)
                console.log(`${ramo.dataset.codigo} - ${mensaje}`);
            }
        });
        
        ramo.addEventListener("mouseout", () => {
            // Limpiar la clase "requerido" de todos los ramos
            document.querySelectorAll(".ramo-bloque.requerido").forEach(ramoRequerido => {
                ramoRequerido.classList.remove("requerido");
            });
        });
    });
};
