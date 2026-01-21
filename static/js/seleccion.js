import { guardarRamosSeleccionados, guardarRamosEnGenerador, estadoGlobal } from './estado.js';
import { isModoInfoActivo } from './ramoInfo.js';
import { limpiarYReordenarGenerador } from './botones.js';

// --- Catálogo de equivalencias transitivas (se carga una vez) ---
let catalogoEquivalentes = null;

// Función para cargar el catálogo de equivalencias transitivas
const cargarCatalogoEquivalentes = async () => {
    if (catalogoEquivalentes) return catalogoEquivalentes;
    try {
        const resp = await fetch("/api/catalogo-equivalentes");
        catalogoEquivalentes = await resp.json();
        return catalogoEquivalentes;
    } catch (e) {
        console.error("No se pudo cargar el catálogo de equivalentes", e);
        catalogoEquivalentes = {};
        return catalogoEquivalentes;
    }
};

// Función para obtener lista de todos los ramos desde el DOM
const obtenerTodosLosRamos = () => {
    const ramos = {};
    document.querySelectorAll(".ramo-bloque").forEach(ramoDiv => {
        ramos[ramoDiv.dataset.codigo] = {
            nombre: ramoDiv.dataset.nombre,
            requisitos: ramoDiv.dataset.requisitos || "",
            equivalencias: ramoDiv.dataset.equivalencias || ""
        };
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

// Función para parsear requisitos desde texto y extraer información (usa equivalencias transitivas)
const parsearRequisitos = async (textoRequisitos) => {
    if (!textoRequisitos || textoRequisitos.trim() === "") {
        return [];
    }

    // Remover paréntesis
    let texto = textoRequisitos.replace(/[()]/g, "");

    // Separar por , o /
    const elementos = texto.split(/[,/]/).map(e => e.trim()).filter(e => e !== "");

    // Filtrar solo códigos de ramos (no AUTOR ni CR...)
    const codigosRequisito = elementos.filter(elem => (elem !== "AUTOR" && !elem.startsWith("CR") && elem.length > 0));

    // Cargar catálogo de equivalentes
    const catalogo = await cargarCatalogoEquivalentes();

    // Para cada código de requisito, obtener su grupo de equivalentes (incluyéndose a sí mismo)
    const resultado = codigosRequisito.map(codigo => {
        const grupo = [codigo, ...(catalogo[codigo] || [])];
        // Filtrar duplicados y vacíos
        return Array.from(new Set(grupo)).filter(c => c.length > 0);
    });
    return resultado;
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

// Función para agregar listeners a los ramos para permitir la selección
export const agregarListenerAElementoRamo = (ramo) => {
    // Evitar duplicar listeners: marcar si ya se añadió
    if (ramo.dataset.listenerAdjunto === 'true') return;
    ramo.dataset.listenerAdjunto = 'true';

    ramo.addEventListener("click", () => {
        // Prevenir acción si el modo info está activo
        if (isModoInfoActivo()) {
            return;
        }
        
        // Prevenir acción en ramos tomados o bloqueados
        if (ramo.classList.contains("tomado") || ramo.classList.contains("bloqueado")) {
            return;
        }

        const nombre = ramo.dataset.nombre;
        const codigo = ramo.dataset.codigo;
        const yaSeleccionado = ramo.classList.contains("seleccionado");

        const ramoEnGenerador = estadoGlobal.ramosEnGenerador.find(r => r.codigo === codigo);
        if (!yaSeleccionado) {
            // Seleccionar el ramo
            if (!estadoGlobal.ramosSeleccionados.some(r => r.codigo === codigo)) {
                estadoGlobal.ramosSeleccionados.push({ nombre, codigo });
            }
            if (!ramoEnGenerador) {
                estadoGlobal.ramosEnGenerador.push({ nombre, codigo, semestre: estadoGlobal.semestreActual });
            }
            else if (ramoEnGenerador.semestre > estadoGlobal.semestreActual) {
                // Actualizar semestre si estaba en un semestre futuro
                ramoEnGenerador.semestre = estadoGlobal.semestreActual;
            }
        } else {
            // Deseleccionar el ramo (solo si estamos en el semestre actual)
            if (ramoEnGenerador && ramoEnGenerador.semestre === estadoGlobal.semestreActual) {
                estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== codigo);
                estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== codigo);
                guardarRamosSeleccionados();
                guardarRamosEnGenerador();
                // Solo limpiar y reordenar si existen ramos en semestres posteriores
                const hayPosteriores = estadoGlobal.ramosEnGenerador.some(r => r.semestre > estadoGlobal.semestreActual);
                if (hayPosteriores) {
                    limpiarYReordenarGenerador();
                } else {
                    actualizarEstadosRamos();
                }
                return;
            }
        }

        guardarRamosSeleccionados();
        guardarRamosEnGenerador();
        actualizarEstadosRamos();
    });

    ramo.addEventListener("mouseover", async () => {
        // Parsear requisitos desde texto (ahora asíncrono)
        const textoRequisitos = ramo.dataset.requisitos;
        const grupos = await parsearRequisitos(textoRequisitos);

        // Marcar ramos requeridos de forma eficiente
        grupos.forEach(grupo => {
            grupo.forEach(codigo => {
                const ramoDiv = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
                if (ramoDiv) {
                    ramoDiv.classList.add("requerido");
                }
            });
        });
    });
    
    ramo.addEventListener("mouseout", () => {
        // Limpiar la clase "requerido" de todos los ramos
        document.querySelectorAll(".ramo-bloque.requerido").forEach(ramoRequerido => {
            ramoRequerido.classList.remove("requerido");
        });
    });
};

export const agregarListenersDeRamo = () => {
    document.querySelectorAll(".ramo-bloque").forEach(ramo => {
        agregarListenerAElementoRamo(ramo);
    });
};
