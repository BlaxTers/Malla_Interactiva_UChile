/**
 * portada.js - Renderiza la página de portada cargando y mostrando las carreras
 */

import { cargarCarrerasPorCategoria } from './dataLoader.js';

/**
 * Renderiza las carreras agrupadas por categoría en el contenedor
 */
async function renderizarPortada() {
    try {
        const carreras = await cargarCarrerasPorCategoria();
        const contenedor = document.getElementById('carreras-contenedor');
        
        if (!contenedor) {
            console.error('No se encontró el contenedor de carreras');
            return;
        }
        
        // Limpiar contenido previo
        contenedor.innerHTML = '';
        
        // Renderizar cada categoría
        for (const categoria in carreras) {
            const carrerasCategoria = carreras[categoria];
            
            // Crear sección de categoría
            const h2 = document.createElement('h2');
            h2.textContent = categoria;
            contenedor.appendChild(h2);
            
            // Crear contenedor de carreras
            const divCarreras = document.createElement('div');
            divCarreras.className = 'carreras';
            
            // Crear botón para cada carrera
            for (const carrera of carrerasCategoria) {
                const a = document.createElement('a');
                a.className = 'carrera-btn';
                a.href = `malla.html?carrera=${carrera.carr_codigo}`;
                a.textContent = carrera.nombre;
                divCarreras.appendChild(a);
            }
            
            contenedor.appendChild(divCarreras);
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
