import { guardarRamosSeleccionados, guardarRamosEnGenerador, estadoGlobal } from './estado.js';

// Función para obtener lista de todos los ramos desde el DOM
const obtenerTodosLosRamos = () => {
    const ramos = [];
    document.querySelectorAll(".ramo-bloque").forEach(ramoDiv => {
        ramos.push({
            codigo: ramoDiv.dataset.codigo,
            nombre: ramoDiv.dataset.nombre,
            requisitos: ramoDiv.dataset.requisitos || ""
        });
    });
    return ramos;
};

// Función para calcular estado del alumno (ramos aprobados y créditos)
const calcularEstadoAlumno = () => {
    const ramosAprobados = estadoGlobal.ramosEnGenerador
        .filter(r => r.semestre < estadoGlobal.semestreActual)
        .map(r => r.codigo);
    
    let creditos = 0; // Aquí debo ver si tomo los créditos desde el DOM o si sigo de esta forma
    ramosAprobados.forEach(codigo => {
        const ramoDiv = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
        if (ramoDiv && ramoDiv.dataset.creditos) {
            creditos += parseInt(ramoDiv.dataset.creditos) || 0;
        }
    });
    
    return {
        ramos_aprobados: ramosAprobados,
        creditos: creditos
    };
};

// Función para verificar disponibilidad de ramos con el servidor
const verificarDisponibilidadRamos = async () => {
    try {
        const estado = calcularEstadoAlumno();
        const todosLosRamos = obtenerTodosLosRamos();
        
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
        return datos;
    } catch (error) {
        console.error("Error al verificar requisitos:", error);
        return { disponibles: [], bloqueados: [] };
    }
};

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
            // Extraer número de créditos
            const creditos = parseInt(elem.substring(2));
            if (!isNaN(creditos)) {
                creditosRequeridos = creditos; // No debería haber más de un CR, a menos que esté bug la página de Ucampus y lo muestre mal
            }
        } else if (elem.length > 0) {
            // Es un código de ramo
            ramos.push(elem);
        }
    });

    return { ramos, tieneAUTOR, creditosRequeridos };
};

// Función para actualizar los estados visuales de todos los ramos
export const actualizarEstadosRamos = async () => {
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

    // Obtener disponibles y bloqueados desde el servidor
    const { disponibles, bloqueados } = await verificarDisponibilidadRamos();
    
    // Marcar ramos disponibles y bloqueados
    disponibles.forEach(codigo => {
        const ramos = document.querySelectorAll(`.ramo-bloque[data-codigo="${codigo}"]`);
        ramos.forEach(ramo => {
            if (!ramo.classList.contains("seleccionado") && !ramo.classList.contains("tomado")) {
                ramo.classList.add("disponible");
            }
        });
    });
    
    bloqueados.forEach(codigo => {
        const ramos = document.querySelectorAll(`.ramo-bloque[data-codigo="${codigo}"]`);
        ramos.forEach(ramo => {
            if (!ramo.classList.contains("seleccionado") && !ramo.classList.contains("tomado")) {
                ramo.classList.add("bloqueado");
            }
        });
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
