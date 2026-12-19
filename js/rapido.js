/* Botón +: anotar algo desde cualquier pantalla. Todo lo que se anota aquí es de hoy. */
window.Mi = window.Mi || {};

Mi.rapido = (() => {
  const { datos, ui } = Mi;
  const { $, crear, cambiar, reclamar } = ui;
  const ventana = $('#rapido');
  const campo = $('#rapido-texto');

  // Si estabas corrigiendo otro día, vuelve a hoy antes de anotar.
  function enHoy() {
    if (datos.viendoHoy()) return;
    datos.verDia(null);
    Mi.hoy.pintar();
  }

  const ACCIONES = {
    tarea(texto) {
      if (!texto) { reclamar(campo, 'Escribe la tarea.'); return false; }
      if (datos.estado.listas.tareas.length >= datos.TOPES_LISTA.tareas) { ui.avisar('Tu lista de tareas está llena. Quita las hechas primero.'); return false; }
      const id = datos.nuevoId();
      const ok = cambiar((e) => { e.listas.tareas.push({ id, texto }); });
      Mi.listas.refrescar();
      if (ok) {
        ui.avisar('Tarea anotada', () => {
          cambiar((e) => { e.listas.tareas = e.listas.tareas.filter((t) => t.id !== id); });
          Mi.listas.refrescar();
        });
      }
      return true;
    },
    evento(texto) { Mi.semana.abrir({ fecha: datos.claveHoy(), hora: '', texto }); },
    nota(texto) { Mi.notas.nueva(texto); },
    entrega(texto) { Mi.universidad.nuevaEntrega(texto); },
    vaso() { beber(1, 'Un vaso más'); },
    botella() { beber(2, 'Una botella más'); },
  };
  function beber(n, texto) {
    enHoy();
    const llevas = (datos.dia(datos.claveHoy()).agua || []).reduce((a, b) => a + b, 0) + n;
    // Primero el aviso: si con esto ganas una medalla, se ve el de la medalla.
    ui.avisar(`${texto}: ${llevas} de ${datos.estado.metas.vasos}`, () => { enHoy(); Mi.hoy.deshacerAgua(); });
    if (!Mi.hoy.beber(n)) ui.avisar('Ya anotaste el máximo de agua por hoy.');
  }

  function hacer(accion) {
    const texto = campo.value.trim();
    // Las ventanas para completar datos se abren cuando esta ya se cerró.
    const seQueda = ['evento', 'nota', 'entrega'].includes(accion);
    if (seQueda) ventana.close();
    if (ACCIONES[accion](texto) === false) return;
    if (!seQueda) ventana.close();
  }

  $('#rapido-abrir').addEventListener('click', () => {
    campo.value = '';
    // Las mismas caras de la tarjeta de ánimo.
    $('#rapido-caras').replaceChildren(...Mi.hoy.ANIMOS.map((nombre, i) => {
      const b = crear('button', { type: 'button', class: 'cara', 'aria-pressed': datos.dia(datos.claveHoy()).animo === i + 1 });
      b.append(document.querySelector(`#caras [data-animo="${i + 1}"] svg`).cloneNode(true), crear('span', {}, nombre));
      b.addEventListener('click', () => {
        enHoy();
        Mi.hoy.ponerAnimo(i + 1);
        ventana.close();
        ui.avisar(`Ánimo de hoy: ${nombre.toLowerCase()}`);
      });
      return b;
    }));
    ventana.showModal();
    // En el celular no se abre el teclado hasta que lo pidas.
    if (matchMedia('(pointer: coarse)').matches) $('#t-rapido').focus();
    else campo.focus();
  });
  for (const b of $('#rapido-tipos').children) b.addEventListener('click', () => hacer(b.value));
  ventana.querySelector('form').addEventListener('submit', (ev) => {
    if (ev.submitter?.value === 'cancelar') return;
    ev.preventDefault();
    hacer('tarea'); // Enter anota una tarea
  });

  return { hacer };
})();
