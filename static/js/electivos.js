import { estadoGlobal, guardarRamosElectivos } from './estado.js';

export function initElectivos() {
  // Leer código de carrera directo de la URL
  const params = new URLSearchParams(window.location.search);
  const carreraCodigo = params.get('carrera');

  if (!carreraCodigo) {
    console.warn('No se encontró parámetro carrera en la URL');
    return;
  }

  // Listener para botones de engranaje
  document.querySelectorAll('.btn-config-electivo').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const bloqueEl = btn.closest('.ramo-bloque');
      const bloqueId = bloqueEl.dataset.bloqueId;
      const plantillaNombre = bloqueEl.dataset.plantillaNombre;
      const plantillaCreditos = bloqueEl.dataset.plantillaCreditos;
      const plantillaCodigo = bloqueEl.dataset.plantillaCodigo;

      abrirModalElectivo(carreraCodigo, bloqueEl, bloqueId, plantillaNombre, parseInt(plantillaCreditos), plantillaCodigo);
    });
  });

  // Restaurar electivos guardados al cargar la página
  restaurarElectivosGuardados();
}

function abrirModalElectivo(carreraCodigo, bloqueEl, bloqueId, plantillaNombre, plantillaCreditos, plantillaCodigo) {
  // Crear modal
  const modal = crearModal(plantillaNombre, plantillaCreditos);
  document.body.appendChild(modal);

  // Cargar ramos válidos
  fetch(`/api/electivos/${carreraCodigo}/${bloqueId}/ramos-validos`)
    .then(res => res.json())
    .then(data => {
      const ramos = data.ramos || [];
      const listaCont = modal.querySelector('.electivos-lista');
      
      // Opción "Sin selección"
      const sinSeleccion = document.createElement('div');
      sinSeleccion.className = 'electivo-item sin-seleccion';
      sinSeleccion.innerHTML = '<strong>Sin selección</strong><p>Restaurar a plantilla</p>';
      sinSeleccion.addEventListener('click', () => {
        restaurarPlantilla(bloqueEl);
        actualizarElectivos(plantillaCodigo, null);
        guardarRamosElectivos();
        cerrarModal(modal);
      });
      listaCont.appendChild(sinSeleccion);

      // Agregar ramos a lista
      ramos.forEach(ramo => {
        const item = document.createElement('div');
        item.className = 'electivo-item';
        item.innerHTML = `
          <strong>${ramo.codigo}</strong>
          <p>${ramo.nombre}</p>
          <span class="creditos">${ramo.creditos} cr</span>
        `;
        item.addEventListener('click', () => {
          seleccionarRamo(bloqueEl, ramo);
          actualizarElectivos(plantillaCodigo, ramo);
          guardarRamosElectivos();
          cerrarModal(modal);
        });
        listaCont.appendChild(item);
      });

      // Búsqueda en tiempo real (código Y nombre)
      const inputBusca = modal.querySelector('.electivos-busca');
      inputBusca.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const items = listaCont.querySelectorAll('.electivo-item');
        
        items.forEach(item => {
          const codigo = item.querySelector('strong')?.textContent.toLowerCase() || '';
          const nombre = item.querySelector('p')?.textContent.toLowerCase() || '';
          const match = codigo.includes(query) || nombre.includes(query);
          item.style.display = match ? 'block' : 'none';
        });
      });
    })
    .catch(err => {
      console.error('Error cargando electivos:', err);
      cerrarModal(modal);
    });

  // Cerrar modal: click fuera o Escape
  modal.addEventListener('click', (e) => {
    if (e.target === modal) cerrarModal(modal);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cerrarModal(modal);
  });
}

function crearModal(plantillaNombre, plantillaCreditos) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal-contenido">
      <div class="modal-header">
        <h3>${plantillaNombre}</h3>
        <span class="modal-creditos">${plantillaCreditos} créditos</span>
        <button class="modal-cerrar" aria-label="Cerrar">✕</button>
      </div>
      <input type="text" class="electivos-busca" placeholder="Busca por código o nombre...">
      <div class="electivos-lista"></div>
    </div>
  `;
  
  modal.querySelector('.modal-cerrar').addEventListener('click', () => cerrarModal());
  
  return modal;
}

function seleccionarRamo(bloqueEl, ramo) {
  // Actualizar data-attributes del bloque
  bloqueEl.dataset.ramoSeleccionado = ramo.codigo;
  bloqueEl.dataset.codigo = ramo.codigo;
  bloqueEl.dataset.nombre = ramo.nombre;
  bloqueEl.dataset.creditos = ramo.creditos;
  bloqueEl.dataset.requisitos = ramo.requisitos || '';
  bloqueEl.dataset.equivalencias = ramo.equivalencias || '';
  bloqueEl.dataset.urlPrograma = ramo.url_programa || '';

  // Actualizar vista
  bloqueEl.querySelector('.codigo').textContent = ramo.codigo;
  bloqueEl.querySelector('.nombre').textContent = ramo.nombre;
  bloqueEl.querySelector('.creditos').textContent = ramo.creditos + ' créditos';
}

function restaurarPlantilla(bloqueEl) {
  // Restaurar data-attributes
  bloqueEl.dataset.ramoSeleccionado = '';
  // Volver al código de plantilla para habilitar disponibilidad
  bloqueEl.dataset.codigo = bloqueEl.dataset.plantillaCodigo;
  bloqueEl.dataset.nombre = bloqueEl.dataset.plantillaNombre;
  bloqueEl.dataset.creditos = bloqueEl.dataset.plantillaCreditos;
  bloqueEl.dataset.requisitos = '';
  bloqueEl.dataset.equivalencias = '';
  bloqueEl.dataset.urlPrograma = '';

  // Actualizar vista
  // No mostrar el código de plantilla
  bloqueEl.querySelector('.codigo').textContent = '';
  bloqueEl.querySelector('.nombre').textContent = bloqueEl.dataset.plantillaNombre;
  bloqueEl.querySelector('.creditos').textContent = bloqueEl.dataset.plantillaCreditos + ' créditos';
}

function actualizarElectivos(plantillaCodigo, ramo) {
  const ramosElectivos = estadoGlobal.ramosElectivos;
  const indice = ramosElectivos.findIndex(r => r.plantilla_codigo === plantillaCodigo);

  if (ramo === null) {
    // Eliminar selección (restaurar a plantilla)
    if (indice >= 0) {
      ramosElectivos.splice(indice, 1);
    }
  } else {
    const datoElectivo = {
      plantilla_codigo: plantillaCodigo,
      codigo: ramo.codigo,
      nombre: ramo.nombre,
      creditos: ramo.creditos,
      requisitos: ramo.requisitos || '',
      equivalencias: ramo.equivalencias || '',
      url_programa: ramo.url_programa || ''
    };

    if (indice >= 0) {
      // Actualizar selección existente
      ramosElectivos[indice] = datoElectivo;
    } else {
      // Agregar nueva selección
      ramosElectivos.push(datoElectivo);
    }
  }
}

function cerrarModal() {
  const overlay = document.querySelector('.modal-overlay');
  if (overlay) overlay.remove();
}

function restaurarElectivosGuardados() {
  // Restaurar electivos desde localStorage al cargar la página
  const ramosElectivos = estadoGlobal.ramosElectivos || [];
  
  ramosElectivos.forEach(electivo => {
    // Si no hay código, no hay nada que restaurar
    if (!electivo.codigo) return;

    // Buscar el bloque por código de plantilla
    const bloqueEl = document.querySelector(`.ramo-bloque[data-plantilla-codigo="${electivo.plantilla_codigo}"]`);
    if (!bloqueEl) return;

    // Actualizar data-attributes del bloque
    bloqueEl.dataset.ramoSeleccionado = electivo.codigo;
    bloqueEl.dataset.codigo = electivo.codigo;
    bloqueEl.dataset.nombre = electivo.nombre;
    bloqueEl.dataset.creditos = electivo.creditos;
    bloqueEl.dataset.requisitos = electivo.requisitos || '';
    bloqueEl.dataset.equivalencias = electivo.equivalencias || '';
    bloqueEl.dataset.urlPrograma = electivo.url_programa || '';
    
    // Actualizar vista
    bloqueEl.querySelector('.codigo').textContent = electivo.codigo;
    bloqueEl.querySelector('.nombre').textContent = electivo.nombre;
    bloqueEl.querySelector('.creditos').textContent = electivo.creditos + ' créditos';
  });
}
