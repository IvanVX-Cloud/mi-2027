/* Pantalla Notas: buscador, colores y notas fijadas. Se guardan mientras escribes. */
window.Mi = window.Mi || {};

Mi.notas = (() => {
  const { datos, ui } = Mi;
  const { $, $$, crear, cambiar } = ui;
  const fechaCorta = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });
  // Para buscar sin que importen mayúsculas ni tildes.
  const simple = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  let abierta = null; // copia de la nota que se está editando
  let espera = null;

  const materias = () => datos.estado.universidad.materias;
  const materiaDe = (n) => materias().find((m) => m.id === n.materia);
  let filtro = ''; // materia cuyos apuntes se ven; '' = todas
  function pintarFiltro() {
    if (!materias().some((m) => m.id === filtro)) filtro = '';
    $('#notas-filtro').hidden = !materias().length;
    const boton = (id, nombre, color) => {
      const b = crear('button', { type: 'button', class: 'pastilla', 'aria-pressed': filtro === id, 'data-color': color }, nombre);
      b.addEventListener('click', () => {
        filtro = id;
        pintar();
        $('#notas-filtro [aria-pressed="true"]').focus({ preventScroll: true });
      });
      return b;
    };
    $('#notas-filtro').replaceChildren(boton('', 'Todas', ''), ...materias().map((m) => boton(m.id, m.nombre, m.color)));
  }

  function pintar() {
    if ($('[data-vista="notas"]').hidden) return;
    pintarFiltro();
    const todas = datos.estado.notas.filter((n) => !filtro || n.materia === filtro);
    const busca = simple($('#buscar').value.trim());
    const notas = todas.filter((n) => !busca || simple(`${n.titulo} ${n.texto} ${materiaDe(n)?.nombre || ''}`).includes(busca))
      .sort((a, b) => b.fijada - a.fijada || b.editada - a.editada);

    $('#notas-vacio').hidden = notas.length > 0;
    $('#notas-vacio').textContent = todas.length ? 'No hay notas que coincidan con tu búsqueda.' : filtro ? 'Aún no tienes apuntes de esta materia. Toca Nueva nota para escribir el primero.' : 'Aún no tienes notas. Toca Nueva nota para escribir la primera.';
    $('#nota-nueva').disabled = datos.estado.notas.length >= datos.TOPE_NOTAS;
    $('#lista-notas').replaceChildren(...notas.map((n) => {
      const b = crear('button', { type: 'button', class: 'nota-tarjeta', 'data-color': n.color });
      if (n.titulo) b.append(crear('strong', {}, n.titulo));
      if (n.texto) b.append(crear('span', { class: 'nota-texto' }, n.texto.slice(0, 400)));
      b.append(crear('span', { class: 'nota-pie' }, [n.fijada && 'Fijada', !filtro && materiaDe(n)?.nombre, fechaCorta.format(n.editada)].filter(Boolean).join(' · ')));
      b.addEventListener('click', () => abrir(n));
      return crear('li', {}, b);
    }));
  }

  const ventana = $('#editor-nota');
  function abrir(nota) {
    abierta = { ...nota };
    $('#nota-titulo').value = nota.titulo;
    $('#nota-texto').value = nota.texto;
    for (const r of $$('[name="color-nota"]')) r.checked = r.value === nota.color;
    ventana.dataset.color = nota.color;
    $('#caja-nota-materia').hidden = !materias().length;
    $('#nota-materia').replaceChildren(crear('option', { value: '' }, 'Sin materia'), ...materias().map((m) => crear('option', { value: m.id }, m.nombre)));
    $('#nota-materia').value = nota.materia;
    $('#nota-fijar').setAttribute('aria-pressed', nota.fijada);
    $('#nota-fijar').textContent = nota.fijada ? 'Fijada' : 'Fijar';
    ventana.showModal();
    $(nota.titulo || nota.texto ? '#nota-texto' : '#nota-titulo').focus();
  }

  function guardar() {
    clearTimeout(espera);
    espera = null;
    if (!abierta) return;
    const copia = { ...abierta };
    const vacia = !copia.titulo.trim() && !copia.texto.trim();
    cambiar((e) => {
      const i = e.notas.findIndex((n) => n.id === copia.id);
      if (vacia) { if (i >= 0) e.notas.splice(i, 1); } // una nota vacía no se guarda
      else if (i >= 0) e.notas[i] = copia;
      else e.notas.push(copia);
    });
  }
  function editar(cambios, esTexto) {
    Object.assign(abierta, cambios);
    if (esTexto) abierta.editada = Date.now();
    clearTimeout(espera);
    espera = setTimeout(guardar, 400);
  }

  function nueva(texto = '') {
    const color = materias().find((m) => m.id === filtro)?.color;
    abrir({ id: datos.nuevoId(), titulo: '', texto, color: datos.COLORES_NOTA.includes(color) ? color : 'violeta', fijada: false, editada: Date.now(), materia: filtro });
  }
  $('#nota-nueva').addEventListener('click', () => nueva());
  $('#nota-materia').addEventListener('change', (ev) => editar({ materia: ev.target.value }));
  $('#buscar').addEventListener('input', pintar);
  $('#nota-titulo').addEventListener('input', (ev) => editar({ titulo: ev.target.value }, true));
  $('#nota-texto').addEventListener('input', (ev) => editar({ texto: ev.target.value }, true));
  $('#nota-titulo').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); $('#nota-texto').focus(); }
  });
  for (const r of $$('[name="color-nota"]')) {
    r.addEventListener('change', () => { ventana.dataset.color = r.value; editar({ color: r.value }); });
  }
  $('#nota-fijar').addEventListener('click', () => {
    const si = !abierta.fijada;
    editar({ fijada: si });
    $('#nota-fijar').setAttribute('aria-pressed', si);
    $('#nota-fijar').textContent = si ? 'Fijada' : 'Fijar';
  });
  $('#nota-eliminar').addEventListener('click', async () => {
    const { id, titulo, texto } = abierta;
    if (titulo.trim() || texto.trim()) {
      const si = await ui.confirmar({ titulo: '¿Eliminar esta nota?', detalle: 'No se puede deshacer.', aceptar: 'Eliminar' });
      if (!si) return;
    }
    clearTimeout(espera);
    abierta = null;
    cambiar((e) => { e.notas = e.notas.filter((n) => n.id !== id); });
    ventana.close();
  });
  function terminar() {
    guardar();
    abierta = null;
    pintar();
  }
  // Se guarda al tocar Listo, sin esperar el aviso de cierre, que llega un instante después.
  ventana.querySelector('form').addEventListener('submit', terminar);
  ventana.addEventListener('close', () => { if (!ventana.open) terminar(); });
  // Si cierras la app mientras escribes, no se pierde lo último.
  window.addEventListener('pagehide', () => { if (espera) guardar(); });

  return { pintar, filtrar(id) { filtro = id; },
    // Desde el botón +: la nota no hereda la materia que estabas viendo.
    nueva(texto) {
      if (datos.estado.notas.length >= datos.TOPE_NOTAS) { ui.avisar('Llegaste al máximo de notas.'); return; }
      if ($('[data-vista="notas"]').hidden) filtro = '';
      nueva(texto);
    },
  };
})();
