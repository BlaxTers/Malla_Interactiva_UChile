// Módulo para mostrar información detallada de los ramos

import { pintarCodigos, urlHistorial, expandirRamosAprobadosConPlantillasEspeciales } from './utils.js';
import { requisitosFueraDeMalla } from './requisitos.js';
import { notaRequisitosFuera } from './avisos.js';

let modoInfoActivo = false;

const TEXTO_ACTIVAR = "Ver detalles de ramos";
const TEXTO_SALIR = "Salir de ver detalles";

export const nombreDeCodigo = (codigo) =>
    window.datosCarrera?.ramos?.[codigo]?.nombre || window.datosCarrera?.catalogo?.[codigo]?.nombre;

// Comentario cuando el ramo pide algo que hay que elegir aparte
const comentarioRequisitos = (requisitos) => {
    const enMalla = [...document.querySelectorAll(".ramo-bloque")].map(ramo => ramo.dataset.codigo);
    const codigos = expandirRamosAprobadosConPlantillasEspeciales(enMalla, {}, window.datosCarrera);
    return notaRequisitosFuera(requisitosFueraDeMalla(requisitos, codigos, window.datosCarrera), nombreDeCodigo);
};

// Inicializa el módulo de información de ramos
export const initRamoInfo = () => {
    crearModalInfo();
    agregarSimbolosARamos();
    
    const btnToggleInfo = document.querySelector("#toggle-ramo-info");
    if (btnToggleInfo) {
        // Establecer texto inicial basado en el estado
        btnToggleInfo.textContent = modoInfoActivo ? TEXTO_SALIR : TEXTO_ACTIVAR;
        btnToggleInfo.addEventListener("click", toggleModoInfo);
    }
};

// Función exportada para agregar símbolos y listeners a un ramo específico (útil para bloques dinámicos)
export const agregarInfoARamo = (ramo) => {
    agregarSimbolosAUnRamo(ramo);

    // Si el modo info está activo, agregar el listener
    if (modoInfoActivo) {
        ramo.classList.add("modo-info");
        ramo.addEventListener("click", mostrarInfoRamo);
    }
};

// Función exportada para actualizar símbolos cuando cambian los datos del ramo
export const actualizarSimbolosDeRamo = (ramo) => {
    // Eliminar símbolos anteriores
    const simbolosAnteriores = ramo.querySelector(".ramo-simbolos");
    if (simbolosAnteriores) {
        simbolosAnteriores.remove();
    }
    // Agregar nuevos símbolos basados en los datos actuales
    agregarSimbolosAUnRamo(ramo);
};

// Función exportada para saber si el modo info está activo (bloquea selección)
export const isModoInfoActivo = () => modoInfoActivo;

export const mostrarInfoRamoDesdeDatos = (datos = {}) => {
    if (!document.querySelector("#modal-info-ramo")) {
        crearModalInfo();
    }

    mostrarInfoConDatos({
        nombre: datos.nombre || "Sin nombre",
        codigo: datos.codigo || "",
        creditos: datos.creditos || "0",
        requisitos: datos.requisitos || "",
        equivalencias: datos.equivalencias || "",
        urlPrograma: datos.urlPrograma || datos.url_programa || "",
        ultimoAnio: datos.ultimoAnio || datos.ultimo_anio || 0,
        estaciones: datos.estaciones || [],
        nota: datos.nota || ""
    });
};

// Alterna el modo de información
const toggleModoInfo = () => {
    modoInfoActivo = !modoInfoActivo;
    const btn = document.querySelector("#toggle-ramo-info");
    
    if (modoInfoActivo) {
        btn.textContent = TEXTO_SALIR;
        btn.classList.add("activo");
        document.querySelectorAll(".ramo-bloque").forEach(ramo => {
            ramo.classList.add("modo-info");
            ramo.addEventListener("click", mostrarInfoRamo);
        });
        document.querySelectorAll(".pool-item").forEach((item) => {
            item.classList.add("modo-info");
        });
    } else {
        btn.textContent = TEXTO_ACTIVAR;
        btn.classList.remove("activo");
        document.querySelectorAll(".ramo-bloque").forEach(ramo => {
            ramo.classList.remove("modo-info");
            ramo.removeEventListener("click", mostrarInfoRamo);
        });
        document.querySelectorAll(".pool-item").forEach((item) => {
            item.classList.remove("modo-info");
        });
    }
};

// Crea el modal para mostrar información del ramo
const crearModalInfo = () => {
    const modal = document.createElement("div");
    modal.id = "modal-info-ramo";
    modal.className = "modal-overlay modal-info-overlay";
    modal.style.display = "none";
    modal.innerHTML = `
        <div class="modal-contenido modal-info-contenido">
            <div class="modal-header">
                <h3 id="modal-info-nombre"></h3>
                <button class="modal-cerrar" id="cerrar-modal-info">×</button>
            </div>
            <div class="modal-info-body">
                <div class="info-fila">
                    <span class="info-label">Código:</span>
                    <span id="modal-info-codigo" class="info-valor"></span>
                </div>
                <div class="info-fila">
                    <span class="info-label">Créditos:</span>
                    <span id="modal-info-creditos" class="info-valor"></span>
                </div>
                <div class="info-fila" id="fila-requisitos">
                    <span class="info-label">Requisitos:</span>
                    <span id="modal-info-requisitos" class="info-valor"></span>
                </div>
                <div class="info-fila" id="fila-equivalencias">
                    <span class="info-label">Equivalencias:</span>
                    <span id="modal-info-equivalencias" class="info-valor"></span>
                </div>
                <div class="info-fila" id="fila-programa">
                    <span class="info-label">Programa:</span>
                    <a id="modal-info-url" class="info-valor info-link" href="#" target="_blank">Ver programa</a>
                </div>
                <div class="info-fila" id="fila-historial">
                    <span class="info-label">Historial:</span>
                    <a id="modal-info-historial" class="info-valor info-link" href="#" target="_blank" rel="noopener noreferrer" title="Semestres en que se ha dictado. Necesitas tu cuenta de U-Cursos.">Ver en U-Cursos (con tu cuenta)</a>
                </div>
                <div class="info-fila" id="fila-ultimo-anio">
                    <span class="info-label">Último año dictado:</span>
                    <span id="modal-info-ultimo-anio" class="info-valor"></span>
                </div>
                <div class="info-fila" id="fila-estaciones">
                    <span class="info-label">Se dicta en:</span>
                    <span id="modal-info-estaciones" class="info-valor"></span>
                </div>
                <div class="info-fila" id="fila-nota">
                    <span class="info-label">Nota:</span>
                    <span id="modal-info-nota" class="info-valor"></span>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    
    // Cerrar modal al hacer clic en X o fuera del contenido
    document.querySelector("#cerrar-modal-info").addEventListener("click", cerrarModalInfo);
    modal.addEventListener("click", (e) => {
        if (e.target === modal) cerrarModalInfo();
    });
};

// Muestra la información de un ramo en el modal
const mostrarInfoRamo = (e) => {
    // Evitar que el evento se propague si se clickea el botón de electivo
    if (e.target.classList.contains("btn-config-electivo")) return;
    
    e.stopPropagation();
    
    const ramo = e.currentTarget;
    mostrarInfoConDatos({
        nombre: ramo.dataset.nombre || "Sin nombre",
        codigo: ramo.dataset.codigo || "",
        creditos: ramo.dataset.creditos || "0",
        requisitos: ramo.dataset.requisitos || "",
        equivalencias: ramo.dataset.equivalencias || "",
        urlPrograma: ramo.dataset.urlPrograma || "",
        ultimoAnio: parseInt(ramo.dataset.ultimoAnio) || 0,
        estaciones: ramo.dataset.estaciones ? ramo.dataset.estaciones.split(",") : [],
        nota: ramo.dataset.nota || ""
    });
};

const mostrarInfoConDatos = (datos) => {
    const modal = document.querySelector("#modal-info-ramo");
    if (!modal) return;

    const nombre = datos.nombre || "Sin nombre";
    const codigo = datos.codigo || "";
    const creditos = datos.creditos || "0";
    const requisitos = datos.requisitos || "";
    const equivalencias = datos.equivalencias || "";
    const urlPrograma = datos.urlPrograma || "";
    const ultimoAnio = parseInt(datos.ultimoAnio) || 0;
    const estacionesEntrada = Array.isArray(datos.estaciones) ? datos.estaciones : String(datos.estaciones || "").split(",");
    const estaciones = estacionesEntrada.map(estacion => String(estacion).trim()).filter(Boolean);
    const nota = [comentarioRequisitos(requisitos), datos.nota].filter(Boolean).join(" ");

    document.querySelector("#modal-info-nombre").textContent = nombre;
    document.querySelector("#modal-info-codigo").textContent = codigo;
    document.querySelector("#modal-info-creditos").textContent = `${creditos} créditos`;

    const filaRequisitos = document.querySelector("#fila-requisitos");
    if (requisitos) {
        filaRequisitos.style.display = "flex";
        pintarCodigos(document.querySelector("#modal-info-requisitos"), requisitos, nombreDeCodigo);
    } else {
        filaRequisitos.style.display = "none";
    }

    const filaEquivalencias = document.querySelector("#fila-equivalencias");
    if (equivalencias) {
        filaEquivalencias.style.display = "flex";
        pintarCodigos(document.querySelector("#modal-info-equivalencias"), equivalencias, nombreDeCodigo);
    } else {
        filaEquivalencias.style.display = "none";
    }

    const filaPrograma = document.querySelector("#fila-programa");
    if (urlPrograma) {
        filaPrograma.style.display = "flex";
        document.querySelector("#modal-info-url").href = urlPrograma;
    } else {
        filaPrograma.style.display = "none";
    }

    const historial = urlHistorial(codigo);
    document.querySelector("#fila-historial").style.display = historial ? "flex" : "none";
    document.querySelector("#modal-info-historial").href = historial || "#";

    const filaUltimoAnio = document.querySelector("#fila-ultimo-anio");
    if (ultimoAnio > 0) {
        filaUltimoAnio.style.display = "flex";
        document.querySelector("#modal-info-ultimo-anio").textContent = ultimoAnio.toString();
    } else {
        filaUltimoAnio.style.display = "none";
    }

    const filaEstaciones = document.querySelector("#fila-estaciones");
    const valorEstaciones = document.querySelector("#modal-info-estaciones");
    if (estaciones.length > 0) {
        filaEstaciones.style.display = "flex";
        valorEstaciones.textContent = estaciones.join(", ");
    } else {
        filaEstaciones.style.display = "none";
        valorEstaciones.textContent = "";
    }

    const filaNota = document.querySelector("#fila-nota");
    if (nota) {
        filaNota.style.display = "flex";
        document.querySelector("#modal-info-nota").textContent = nota;
    } else {
        filaNota.style.display = "none";
    }

    modal.style.display = "flex";
};

// Cierra el modal de información
const cerrarModalInfo = () => {
    document.querySelector("#modal-info-ramo").style.display = "none";
};

// Agrega símbolos a un único ramo (usado para bloques dinámicos)
const agregarSimbolosAUnRamo = (ramo) => {
    // Si ya tiene símbolos, no duplicar
    if (ramo.querySelector(".ramo-simbolos")) return;
    
    const requisitos = ramo.dataset.requisitos || "";
    const estaciones = ramo.dataset.estaciones ? ramo.dataset.estaciones.split(",").map(e => e.trim()) : [];
    
    // Crear contenedor de símbolos
    const contenedorSimbolos = document.createElement("div");
    contenedorSimbolos.className = "ramo-simbolos";
    
    // Verificar requisitos especiales (AUTOR y/o créditos)
    const tieneAUTOR = requisitos.includes("AUTOR");
    const matchCreditos = requisitos.match(/CR(\d+)/);
    const creditosRequeridos = matchCreditos ? parseInt(matchCreditos[1]) : 0;
    
    if (tieneAUTOR || creditosRequeridos > 0) {
        const simboloEspecial = document.createElement("span");
        simboloEspecial.className = "simbolo simbolo-especial";
        simboloEspecial.textContent = "⭐";
        
        // Crear tooltip
        let tooltipTexto = [];
        if (tieneAUTOR) tooltipTexto.push("Tiene requisito de AUTOR");
        if (creditosRequeridos > 0) tooltipTexto.push(`Requiere ${creditosRequeridos} créditos`);
        simboloEspecial.title = tooltipTexto.join(" | ");
        
        contenedorSimbolos.appendChild(simboloEspecial);
    }
    
    // Verificar estaciones (solo si es exclusivo de Otoño o Primavera)
    const tieneOtonio = estaciones.includes("Otoño");
    const tienePrimavera = estaciones.includes("Primavera");
    const tieneVerano = estaciones.includes("Verano");
    
    // Solo mostrar O o P si es exclusivo (no si se da en ambas)
    if (tieneOtonio && !tienePrimavera) {
        const simboloOtonio = document.createElement("span");
        simboloOtonio.className = "simbolo simbolo-estacion simbolo-otonio";
        simboloOtonio.textContent = "O";
        simboloOtonio.title = "Solo se dicta en Otoño";
        contenedorSimbolos.appendChild(simboloOtonio);
    } else if (tienePrimavera && !tieneOtonio) {
        const simboloPrimavera = document.createElement("span");
        simboloPrimavera.className = "simbolo simbolo-estacion simbolo-primavera";
        simboloPrimavera.textContent = "P";
        simboloPrimavera.title = "Solo se dicta en Primavera";
        contenedorSimbolos.appendChild(simboloPrimavera);
    }
    
    // Mostrar V si se da en Verano
    if (tieneVerano) {
        const simboloVerano = document.createElement("span");
        simboloVerano.className = "simbolo simbolo-estacion simbolo-verano";
        simboloVerano.textContent = "V";
        simboloVerano.title = "Se dicta en Verano";
        contenedorSimbolos.appendChild(simboloVerano);
    }
    
    // Verificar si el ramo podría estar descontinuado
    const ultimoAnio = parseInt(ramo.dataset.ultimoAnio) || 0;
    const anioActual = new Date().getFullYear();
    const sinDatosRecientes = ultimoAnio === 0 || (anioActual - ultimoAnio > 2);
    const codigo = ramo.dataset.codigo || "";
    const plantillaCodigo = ramo.dataset.plantillaCodigo || "";
    const esPlantillla = codigo !== "" && codigo === plantillaCodigo;
    
    if (sinDatosRecientes && !esPlantillla) {
        const simboloDescontinuado = document.createElement("span");
        simboloDescontinuado.className = "simbolo simbolo-descontinuado";
        simboloDescontinuado.textContent = ultimoAnio === 0 ? "❓" : "☠️";
        simboloDescontinuado.title = ultimoAnio === 0 
            ? "El ramo es un curso validado o no se encuentran datos recientes y podría estar descontinuado."
            : `Última dictación: ${ultimoAnio}. Podría estar descontinuado.`;
        contenedorSimbolos.appendChild(simboloDescontinuado);
    }
    
    // Solo agregar si hay símbolos
    if (contenedorSimbolos.children.length > 0) {
        ramo.appendChild(contenedorSimbolos);
    }
};

// Agrega los símbolos indicadores a cada ramo
const agregarSimbolosARamos = () => {
    document.querySelectorAll(".ramo-bloque").forEach(ramo => {
        agregarSimbolosAUnRamo(ramo);
    });
};
