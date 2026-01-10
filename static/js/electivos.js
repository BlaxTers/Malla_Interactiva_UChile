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
      // Guardar el código original de la plantilla para poder restaurar
      if (bloqueEl && bloqueEl.dataset.esElectivo === 'true' && !bloqueEl.dataset.codigoPlantilla) {
        bloqueEl.dataset.codigoPlantilla = bloqueEl.dataset.codigo || '';
      }
      const bloqueId = bloqueEl.dataset.bloqueId;
      const plantillaNombre = bloqueEl.dataset.plantillaNombre;
      const plantillaCreditos = bloqueEl.dataset.plantillaCreditos;

      abrirModalElectivo(carreraCodigo, bloqueEl, bloqueId, plantillaNombre, parseInt(plantillaCreditos));
    });
  });
}

function abrirModalElectivo(carreraCodigo, bloqueEl, bloqueId, plantillaNombre, plantillaCreditos) {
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
        restaurarPlantilla(bloqueEl, plantillaNombre, plantillaCreditos);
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
  
  modal.querySelector('.modal-cerrar').addEventListener('click', () => cerrarModal(modal));
  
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

function restaurarPlantilla(bloqueEl, plantillaNombre, plantillaCreditos) {
  // Restaurar data-attributes
  bloqueEl.dataset.ramoSeleccionado = '';
  // Volver al código de plantilla para habilitar disponibilidad
  bloqueEl.dataset.codigo = bloqueEl.dataset.codigoPlantilla || '';
  bloqueEl.dataset.nombre = plantillaNombre;
  bloqueEl.dataset.creditos = plantillaCreditos;
  bloqueEl.dataset.requisitos = '';
  bloqueEl.dataset.equivalencias = '';
  bloqueEl.dataset.urlPrograma = '';

  // Actualizar vista
  // No mostrar el código de plantilla
  bloqueEl.querySelector('.codigo').textContent = '';
  bloqueEl.querySelector('.nombre').textContent = plantillaNombre;
  bloqueEl.querySelector('.creditos').textContent = plantillaCreditos + ' créditos';
}

function cerrarModal(modal) {
  const overlay = document.querySelector('.modal-overlay');
  if (overlay) overlay.remove();
}
