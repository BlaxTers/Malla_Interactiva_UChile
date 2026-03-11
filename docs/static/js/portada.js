/**
 * portada.js - Renderiza la página de portada cargando y mostrando las carreras
 */

import { cargarCarrerasPorCategoria } from './dataLoader.js?v=af02b3c1';
import { precalentarFiltroCarrerasConRamos } from './dataLoader.js?v=af02b3c1';
import { initMenuOpciones } from './opciones.js?v=af02b3c1';

function renderizarCategorias(contenedor, carreras) {
    contenedor.innerHTML = '';

    for (const categoria in carreras) {
        const carrerasCategoria = carreras[categoria];

        const h2 = document.createElement('h2');
        h2.textContent = categoria;
        contenedor.appendChild(h2);

        const divCarreras = document.createElement('div');
        divCarreras.className = 'carreras';

        for (const carrera of carrerasCategoria) {
            const a = document.createElement('a');
            a.className = 'carrera-btn';
            a.href = `malla.html?carrera=${carrera.carr_codigo}`;
            a.textContent = carrera.nombre;
            divCarreras.appendChild(a);
        }

        contenedor.appendChild(divCarreras);
    }
}

/**
 * Renderiza las carreras agrupadas por categoría en el contenedor
 */
async function renderizarPortada() {
    try {
        initMenuOpciones();
        const carreras = await cargarCarrerasPorCategoria();
        const contenedor = document.getElementById('carreras-contenedor');
        
        if (!contenedor) {
            console.error('No se encontró el contenedor de carreras');
            return;
        }
        
        renderizarCategorias(contenedor, carreras);

        const actualizoFiltro = await precalentarFiltroCarrerasConRamos();
        if (actualizoFiltro) {
            const filtradas = await cargarCarrerasPorCategoria({ forceRefresh: true });
            renderizarCategorias(contenedor, filtradas);
        }
    } catch (error) {
        console.error('Error al cargar las carreras:', error);
        const contenedor = document.getElementById('carreras-contenedor');
        if (contenedor) {
            contenedor.innerHTML = '<p style="color: red;">Error al cargar las carreras. Por favor, recarga la página.</p>';
        }
    }
}

// Ejecutar cuando el DOM esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderizarPortada);
} else {
    renderizarPortada();
}
