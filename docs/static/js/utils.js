/**
 * utils.js - Funciones de utilidad portadas desde utils.py
 */

import { getOpciones } from './opciones.js?v=af02b3c1';

function cumpleReglaPlantillaCorta(cantidadRamos) {
    const opciones = getOpciones();
    if (!opciones.autoAprobarPlantillasCortas) {
        return false;
    }
    const umbral = Number(opciones.maxRamosAutoAprobadosPlantilla || 3);
    return cantidadRamos >= 2 && cantidadRamos <= umbral;
}

/**
 * Elimina tildes/acentos de un string unicode
 * @param {string} s - String a normalizar
 * @returns {string} String sin tildes
 */
export function quitarTildes(s) {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Agrupa una lista de diccionarios por una clave específica y los ordena
 * @param {Array} items - Lista de objetos a agrupar
 * @param {string} clave - Clave por la cual agrupar
 * @returns {Array} Array de tuplas [clave, lista_de_items] ordenadas
 */
export function agruparYOrdenar(items, clave) {
    const grupos = {};
    
    for (const item of items) {
        let key = item[clave];
        // Convertir semestre a int si es string numérico
        if (typeof key === 'string' && /^\d+$/.test(key)) {
            key = parseInt(key);
        }
        
        if (!grupos[key]) {
            grupos[key] = [];
        }
        grupos[key].push(item);
    }
    
    // Devolver lista de tuplas [clave, lista] ordenadas por clave
    return Object.entries(grupos)
        .sort(([a], [b]) => {
            const numA = parseInt(a);
            const numB = parseInt(b);
            return numA - numB;
        });
}

/**
 * Convierte un número entero a romano
 * @param {number} num - Número a convertir (1-3999)
 * @returns {string} Número en romano o mensaje de error
 */
export function aRomano(num) {
    if (num < 1 || num > 3999) {
        return "Número fuera de rango";
    }
    
    const valores = [
        [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"],
        [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
        [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]
    ];
    
    let resultado = "";
    let i = 0;
    
    while (num > 0) {
        const [valor, simbolo] = valores[i];
        if (num >= valor) {
            resultado += simbolo;
            num -= valor;
        } else {
            i++;
        }
    }
    
    return resultado;
}

/**
 * Construye un diccionario donde la clave es el código de ramo y el valor 
 * es una lista de todos sus equivalentes (sin sí mismo), considerando transitividad.
 * @param {Object} ramosDict - Diccionario {codigo: {equivalencias: ...}}
 * @returns {Object} Diccionario {codigo: [equivalentes]}
 */
export function construirCatalogoEquivalencias(ramosDict) {
    // Paso 1: Inicializar union-find
    const parent = {};
    
    function find(x) {
        while (parent[x] !== x) {
            parent[x] = parent[parent[x]]; // compresión de caminos
            x = parent[x];
        }
        return x;
    }
    
    function union(x, y) {
        const px = find(x);
        const py = find(y);
        if (px !== py) {
            parent[py] = px;
        }
    }
    
    // Inicializar cada ramo como su propio padre
    for (const codigo in ramosDict) {
        parent[codigo] = codigo;
    }
    
    // Paso 2: Unir equivalentes
    for (const codigo in ramosDict) {
        const datos = ramosDict[codigo];
        if (datos.equivalencias) {
            const equivalentes = datos.equivalencias
                .replace(/\//g, ',')
                .split(',')
                .map(e => e.trim())
                .filter(e => e);
            
            for (const eq of equivalentes) {
                if (eq in parent) {
                    union(codigo, eq);
                }
            }
        }
    }
    
    // Paso 3: Agrupar por raíz
    const grupos = {};
    for (const codigo in parent) {
        const raiz = find(codigo);
        if (!grupos[raiz]) {
            grupos[raiz] = new Set();
        }
        grupos[raiz].add(codigo);
    }
    
    // Paso 4: Construir catálogo final
    const catalogo = {};
    for (const grupo of Object.values(grupos)) {
        const listaGrupo = Array.from(grupo);
        for (const codigo of listaGrupo) {
            catalogo[codigo] = listaGrupo.filter(c => c !== codigo).sort();
        }
    }
    
    return catalogo;
}

/**
 * Expande ramos aprobados con códigos de plantillas especiales
 * (Termo/Proba/Opti) cuando la plantilla está seleccionada.
 * @param {Array<string>} ramosAprobados - Lista de códigos aprobados
 * @param {Object} ramosElectivos - Estado de electivos con ramos seleccionados por bloque
 * @param {Object} datosCarrera - datos de la carrera (configElectivos/electivos)
 * @returns {Array<string>} Lista expandida
 */
export function expandirRamosAprobadosConPlantillasEspeciales(ramosAprobados, ramosElectivos, datosCarrera) {
    const configElectivos = datosCarrera?.configElectivos || {};
    const electivos = datosCarrera?.electivos || {};
    const salida = new Set(ramosAprobados);

    for (const codigoPlantilla of ramosAprobados) {
        const config = configElectivos[codigoPlantilla];
        if (!config) continue;

        const bloqueId = config.bloque_id;
        const bloque = electivos[bloqueId];
        const ramosValidos = (bloque?.ramos_validos || [])
            .map(r => r.codigo)
            .filter(Boolean);

        if (!cumpleReglaPlantillaCorta(ramosValidos.length)) continue;

        // Solo expandir si NO hay un ramo individual seleccionado en este bloque
        const hayRamoIndividual = ramosElectivos?.[bloqueId]?.[codigoPlantilla]?.length > 0;
        if (hayRamoIndividual) continue;

        ramosValidos.forEach(cod => salida.add(cod));
    }

    return Array.from(salida);
}

/**
 * Encuentra todas las plantillas que contienen un código de ramo en sus ramos válidos.
 * Solo considera plantillas con 2-3 ramos y sin ramo individual seleccionado.
 * @param {string} codigoRamo - Código del ramo a buscar
 * @param {Object} ramosElectivos - Estado de electivos con ramos seleccionados
 * @param {Object} datosCarrera - Datos de la carrera
 * @returns {Array<string>} Lista de códigos de plantillas que contienen el ramo
 */
export function encontrarPlantillasConRamo(codigoRamo, ramosElectivos, datosCarrera) {
    const configElectivos = datosCarrera?.configElectivos || {};
    const electivos = datosCarrera?.electivos || {};
    const plantillasEncontradas = [];

    for (const [codigoPlantilla, config] of Object.entries(configElectivos)) {
        const bloqueId = config.bloque_id;
        const bloque = electivos[bloqueId];
        const ramosValidos = (bloque?.ramos_validos || [])
            .map(r => r.codigo)
            .filter(Boolean);

        if (!cumpleReglaPlantillaCorta(ramosValidos.length)) continue;

        // Solo considerar si NO hay ramo individual seleccionado
        const hayRamoIndividual = ramosElectivos?.[bloqueId]?.[codigoPlantilla]?.length > 0;
        if (hayRamoIndividual) continue;

        // Verificar si el código está en los ramos válidos
        if (ramosValidos.includes(codigoRamo)) {
            plantillasEncontradas.push(codigoPlantilla);
        }
    }

    return plantillasEncontradas;
}
