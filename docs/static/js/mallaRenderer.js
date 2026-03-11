/**
 * mallaRenderer.js - Renderiza la página de malla curricular
 */

import { cargarDatosCarrera } from './dataLoader.js?v=af02b3c1';
import { agruparYOrdenar, aRomano } from './utils.js?v=af02b3c1';
import { toggleSeleccionSemestre } from './seleccion.js?v=af02b3c1';

/**
 * Renderiza la malla curricular completa
 * @returns {Promise<boolean>} True si se renderizó correctamente
 */
export async function renderizarMalla() {
    try {
        // Obtener parámetro carrera de la URL
        const params = new URLSearchParams(window.location.search);
        const carrCodigo = params.get('carrera');
        
        if (!carrCodigo) {
            mostrarError('Debe especificar una carrera válida');
            return false;
        }
        
        // Cargar datos de la carrera
        const { carrera, ramos, electivos, configElectivos, catalogo, catalogoEquivalentes } = 
            await cargarDatosCarrera(carrCodigo);
        
        // Actualizar título de la página
        document.title = `Malla Interactiva: ${carrera.nombre}`;
        const h1 = document.querySelector('h1');
        if (h1) {
            h1.textContent = `Malla Interactiva de ${carrera.nombre}`;
        }
        
        // Convertir diccionario de ramos a lista
        const ramosLista = Object.values(ramos);
        
        // Obtener plantillas de electivos
        const plantillas = obtenerPlantillasElectivos(configElectivos);

        if (Object.keys(ramos || {}).length === 0 && plantillas.length === 0) {
            mostrarError('No hay una malla disponible para esta carrera en este momento.');
            return false;
        }
        
        // Combinar ramos obligatorios + plantillas de electivos
        const todosRamos = [...ramosLista, ...plantillas];
        
        // Agrupar y ordenar ramos por semestre
        const ramosAgrupados = agruparYOrdenar(todosRamos, 'semestre');
        
        // Renderizar el grid de la malla
        renderizarGrid(ramosAgrupados);
        
        // Guardar datos globales para otros módulos
        window.datosCarrera = {
            carrera,
            ramos,
            electivos,
            configElectivos,
            catalogo,
            catalogoEquivalentes
        };
        
        return true;
        
    } catch (error) {
        console.error('Error al cargar la malla:', error);
        mostrarError(`Error al cargar la malla: ${error.message}`);
        return false;
    }
}

/**
 * Obtiene las plantillas de electivos desde la configuración
 * @param {Object} configElectivos - Configuración de electivos
 * @returns {Array} Array de plantillas de electivos
 */
function obtenerPlantillasElectivos(configElectivos) {
    const plantillas = [];
    const validacionesEspeciales = configElectivos._validaciones_especiales || {};
    const idsEsp = new Set();
    
    if (validacionesEspeciales) {
        const bloquePrincipal = validacionesEspeciales.bloque_principal;
        if (bloquePrincipal) idsEsp.add(bloquePrincipal);
        
        const bloqueOtras = validacionesEspeciales.bloque_otras;
        if (bloqueOtras) idsEsp.add(bloqueOtras);
    }
    
    for (const codigoPlantilla in configElectivos) {
        if (!codigoPlantilla.startsWith('_')) {
            const info = configElectivos[codigoPlantilla];
            const esEspecial = idsEsp.has(info.bloque_id);
            const nota = esEspecial && validacionesEspeciales.nota ? validacionesEspeciales.nota : '';
            
            plantillas.push({
                codigo: codigoPlantilla,
                nombre: info.nombre_alt || info.nombre,
                creditos: info.creditos,
                semestre: String(info.semestre),
                bloque_id: info.bloque_id,
                requisitos: null,
                equivalencias: null,
                url_programa: null,
                estaciones: [],
                ultimo_anio: null,
                es_electivo: true,
                nota: nota
            });
        }
    }
    
    return plantillas;
}

/**
 * Renderiza el grid de la malla con sus encabezados y ramos
 * @param {Array} ramosAgrupados - Array de tuplas [semestre, ramos[]]
 */
function renderizarGrid(ramosAgrupados) {
    const mallaContainer = document.querySelector('.malla-container');
    if (!mallaContainer) {
        console.error('No se encontró .malla-container');
        return;
    }
    
    // Limpiar contenido previo
    mallaContainer.innerHTML = '';
    
    const numCols = ramosAgrupados.length;
    
    // Crear fila de encabezados
    const headerDiv = document.createElement('div');
    headerDiv.className = 'malla-header';
    headerDiv.style.setProperty('--num-cols', numCols);
    
    for (const [semestre, _] of ramosAgrupados) {
        const headerItem = document.createElement('div');
        headerItem.className = 'semestre-header';
        headerItem.textContent = aRomano(parseInt(semestre));
        headerItem.dataset.semestre = semestre;
        headerItem.title = 'Seleccionar/deseleccionar ramos de este semestre';
        headerItem.addEventListener('click', () => toggleSeleccionSemestre(semestre));
        headerDiv.appendChild(headerItem);
    }
    
    mallaContainer.appendChild(headerDiv);
    
    // Crear grid de ramos
    const gridDiv = document.createElement('div');
    gridDiv.className = 'malla-grid';
    gridDiv.style.setProperty('--num-cols', numCols);
    
    for (const [semestre, ramosSem] of ramosAgrupados) {
        for (const ramo of ramosSem) {
            const ramoDiv = crearElementoRamo(ramo, semestre);
            gridDiv.appendChild(ramoDiv);
        }
    }
    
    mallaContainer.appendChild(gridDiv);
}

/**
 * Crea un elemento HTML para un ramo
 * @param {Object} ramo - Datos del ramo
 * @param {string|number} semestre - Número de semestre
 * @returns {HTMLElement} Elemento div del ramo
 */
function crearElementoRamo(ramo, semestre) {
    const div = document.createElement('div');
    div.className = 'ramo-bloque';
    
    // Establecer atributos data-*
    div.dataset.semestre = semestre;
    div.dataset.nombre = ramo.nombre;
    div.dataset.codigo = ramo.codigo;
    div.dataset.creditos = ramo.creditos;
    div.dataset.requisitos = ramo.requisitos || '';
    div.dataset.equivalencias = ramo.equivalencias || '';
    div.dataset.urlPrograma = ramo.url_programa || '';
    div.dataset.estaciones = Array.isArray(ramo.estaciones) ? ramo.estaciones.join(',') : '';
    div.dataset.ultimoAnio = ramo.ultimo_anio || '';
    
    if (ramo.es_electivo) {
        div.dataset.esElectivo = 'true';
        div.dataset.bloqueId = ramo.bloque_id;
        div.dataset.plantillaCodigo = ramo.codigo;
        div.dataset.plantillaNombre = ramo.nombre;
        div.dataset.plantillaCreditos = ramo.creditos;
        div.dataset.ramoSeleccionado = '';
        div.dataset.nota = ramo.nota || '';
    }
    
    // Crear elementos internos
    const codigoDiv = document.createElement('div');
    codigoDiv.className = 'codigo';
    codigoDiv.textContent = ramo.es_electivo ? '' : ramo.codigo;
    codigoDiv.title = ramo.es_electivo ? '' : ramo.codigo;
    
    const nombreDiv = document.createElement('div');
    nombreDiv.className = 'nombre';
    nombreDiv.textContent = ramo.nombre;
    nombreDiv.title = ramo.nombre;
    
    const creditosDiv = document.createElement('div');
    creditosDiv.className = 'creditos';
    creditosDiv.textContent = `${ramo.creditos} créditos`;
    creditosDiv.title = `${ramo.creditos} créditos`;
    
    div.appendChild(codigoDiv);
    div.appendChild(nombreDiv);
    div.appendChild(creditosDiv);
    
    // Si es electivo, agregar botón de configuración
    if (ramo.es_electivo) {
        const btnConfig = document.createElement('button');
        btnConfig.className = 'btn-config-electivo';
        btnConfig.title = 'Configurar electivo';
        btnConfig.setAttribute('aria-label', 'Configurar electivo');
        btnConfig.textContent = '⚙';
        div.appendChild(btnConfig);
    }
    
    return div;
}

/**
 * Muestra un mensaje de error en la página
 * @param {string} mensaje - Mensaje de error a mostrar
 */
function mostrarError(mensaje) {
    const mallaContainer = document.querySelector('.malla-container');
    if (mallaContainer) {
        mallaContainer.innerHTML = `<p style="color: red; padding: 20px;">${mensaje}</p>`;
    }
}
