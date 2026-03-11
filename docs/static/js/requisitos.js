/**
 * requisitos.js - Lógica de verificación de requisitos portada desde requisitos.py
 */

import { getOpciones } from './opciones.js?v=af02b3c1';

function split(texto, separador) {
    const partes = [];
    let nivel = 0;
    let actual = "";
    
    for (const char of texto) {
        if (char === "(") {
            nivel++;
        } else if (char === ")") {
            nivel--;
        }
        
        if (char === separador && nivel === 0) {
            partes.push(actual);
            actual = "";
        } else {
            actual += char;
        }
    }
    
    if (actual) {
        partes.push(actual);
    }
    
    return partes;
}

function buscarParentesis(texto) {
    if (!texto.startsWith("(")) {
        throw new Error("El texto debe comenzar con un paréntesis de apertura.");
    }
    
    let nivel = 0;
    for (let i = 0; i < texto.length; i++) {
        const char = texto[i];
        if (char === "(") {
            nivel++;
        } else if (char === ")") {
            nivel--;
            if (nivel === 0) {
                return i;
            }
        }
    }
    
    throw new Error("No se encontró un paréntesis de cierre correspondiente.");
}

function buscarOperadorPrincipal(texto) {
    let nivel = 0;
    for (const char of texto) {
        if (char === "(") {
            nivel++;
        } else if (char === ")") {
            nivel--;
        } else if (nivel === 0 && (char === "/" || char === ",")) {
            return char;
        }
    }
    return null;
}

export function cumpleRequisito(texto, estado, contexto = null) {
    if (!texto) {
        return true; // Sin requisitos = requisito cumplido
    }
    
    texto = texto.replace(/\s/g, "").trim(); // Eliminar espacios
    
    const abrePar = (texto.match(/\(/g) || []).length;
    const cierrePar = (texto.match(/\)/g) || []).length;
    
    if (abrePar !== cierrePar) {
        throw new Error("Los paréntesis no están balanceados en el texto de los requisitos.");
    }
    
    if (texto.startsWith("(")) {
        // Buscamos el paréntesis de cierre
        const index = buscarParentesis(texto);
        
        // Si el paréntesis cierra al final, quitamos los paréntesis y recursamos
        if (index === texto.length - 1) {
            return cumpleRequisito(texto.substring(1, texto.length - 1), estado);
        }
        
        // Si hay contenido después del paréntesis, necesitamos un operador
        const operacionChar = texto[index + 1];
        if (operacionChar !== "/" && operacionChar !== ",") {
            throw new Error(`Operación no reconocida después de los paréntesis: '${operacionChar}'`);
        }
        
        // Splitear todo el texto por el operador encontrado
        const separador = operacionChar;
        const partes = split(texto, separador);
        
        // Aplicar lógica según el operador
        if (separador === ",") {
            return partes.every(p => cumpleRequisito(p, estado, 'and'));
        } else { // separador === "/"
            return partes.some(p => cumpleRequisito(p, estado, 'or'));
        }
    }
    
    // Primero intentamos partir por "/" (disyunción, 'any')
    else if (buscarOperadorPrincipal(texto) === "/") {
        const partes = split(texto, "/");
        return partes.some(p => cumpleRequisito(p, estado, 'or'));
    }
    
    // Luego por "," (conjunción, 'all')
    else if (buscarOperadorPrincipal(texto) === ",") {
        const partes = split(texto, ",");
        return partes.every(p => cumpleRequisito(p, estado, 'and'));
    }
    
    // De aquí en adelante, asumimos que ya no hay más listas anidadas
    if (texto.startsWith("CR")) {
        const creditos = parseInt(texto.substring(2));
        return estado.creditos >= creditos;
    }
    
    // Un solo ramo, puede ser AUTOR o un código de ramo
    else if (texto === "AUTOR") {
        const opciones = getOpciones();
        if (!opciones.ignorarAutorEnRequisitos) {
            return true;
        }

        if (contexto === 'and') {
            return true;
        }

        if (contexto === 'or') {
            return false;
        }

        return true;
    }
    // Si es un ramo
    else {
        return estado.ramos_aprobados.has(texto);
    }
}

export function verificarRequisitos(ramosAprobados, creditos, todosLosRamos, catalogoEquivalentes) {
    const opciones = getOpciones();
    const catalogoAplicado = opciones.considerarEquivalentesAprobados ? (catalogoEquivalentes || {}) : {};

    // Expandir ramos_aprobados con equivalentes transitivos
    const ramosAprobadosExpandidos = new Set(ramosAprobados);
    for (const codigo of ramosAprobados) {
        const equivalentes = catalogoAplicado[codigo] || [];
        equivalentes.forEach(eq => ramosAprobadosExpandidos.add(eq));
    }
    
    const estado = {
        ramos_aprobados: ramosAprobadosExpandidos,
        creditos: creditos
    };
    
    const disponibles = [];
    const bloqueados = [];
    
    for (const codigo in todosLosRamos) {
        const ramo = todosLosRamos[codigo];
        const requisitos = ramo.requisitos || "";
        
        // Revisar equivalentes transitivos
        const equivalentes = new Set([codigo]);
        const eqList = catalogoAplicado[codigo] || [];
        eqList.forEach(eq => equivalentes.add(eq));
        
        // No verificar ramos ya aprobados ni equivalentes
        let yaAprobado = false;
        for (const eq of equivalentes) {
            if (ramosAprobadosExpandidos.has(eq)) {
                yaAprobado = true;
                break;
            }
        }
        if (yaAprobado) {
            continue;
        }
        
        // Verificar si cumple requisitos
        if (cumpleRequisito(requisitos, estado)) {
            disponibles.push(codigo);
        } else {
            bloqueados.push(codigo);
        }
    }
    
    return {
        disponibles: disponibles,
        bloqueados: bloqueados
    };
}
