/* Menú, saludo, ajustes y respaldo. */
(() => {
  const { datos, led } = Mi;
  const { $, $$, avisar } = Mi.ui;

  /* ---------- Menú ---------- */
  const vistas = $$('[data-vista]');
  function navegar(mover = true) {
    const pedida = location.hash.slice(1).replace(/^yo$/, 'perfil'); // dirección antigua
    const actual = vistas.find((v) => v.dataset.vista === pedida) || vistas[0];
    const sentido = Mi.menu.elegir(actual.dataset.vista); // mide el menú antes de cambiar la página
    for (const v of vistas) v.hidden = v !== actual;
    if (actual.dataset.vista !== 'hoy') datos.verDia(null); // al volver a Hoy se empieza en hoy
    Mi[actual.dataset.vista]?.pintar(); // las pantallas ocultas se dibujan al abrirlas
    Mi.menu.actualizar();
    const titulo = actual.dataset.vista === 'hoy' ? 'Hoy' : actual.querySelector('h1').textContent;
    document.title = `${titulo} · Mi 2027`;
    if (mover) {
      scrollTo(0, 0);
      actual.querySelector('h1').focus({ preventScroll: true });
    }
    Mi.animacion.entrar(actual, sentido);
  }
  window.addEventListener('hashchange', () => navegar());

  /* ---------- Saludo, hora y fecha ---------- */
  const formatoFecha = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const formatoDia = new Intl.DateTimeFormat('es', { weekday: 'long' });

  function pintarPortada() {
    const ahora = new Date();
    const h = ahora.getHours();
    const saludo = h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 20 ? 'Buenas tardes' : 'Buenas noches';
    const { nombre } = datos.estado.perfil;
    $('#saludo').textContent = nombre ? `${saludo}, ${nombre}` : saludo;
    $('#fecha').textContent = formatoFecha.format(ahora);

    const dia = datos.fechaDelDia(ahora);
    const sigueAyer = dia.getDate() !== ahora.getDate();
    $('#aviso-dia').hidden = !sigueAyer;
    if (sigueAyer) $('#aviso-dia').textContent = `Lo que marques ahora cuenta para el ${formatoDia.format(dia)}.`;

    const hora = `${String(h).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
    led.pintar($('#reloj'), hora, `Hora: ${hora}`);
  }
  // Se actualiza justo al cambiar el minuto.
  function latir() {
    pintarPortada();
    Mi.hoy.revisarDia();
    Mi.menu.actualizar();
    setTimeout(latir, 60000 - (Date.now() % 60000) + 50);
  }
  let escondidaDesde = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { escondidaDesde = Date.now(); return; }
    pintarPortada();
    Mi.hoy.revisarDia();
    // Si vuelves después de un rato, se anota en hoy y no en el día que estabas corrigiendo.
    if (!datos.viendoHoy() && Date.now() - escondidaDesde > 10 * 60000) { datos.verDia(null); Mi.hoy.pintar(); }
  });

  /* ---------- Pantalla completa ---------- */
  if (document.fullscreenEnabled) {
    for (const b of $$('[data-accion="pantalla"]')) {
      b.addEventListener('click', async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch {
          avisar('Este navegador no permitió la pantalla completa.');
        }
      });
    }
    document.addEventListener('fullscreenchange', () => {
      for (const t of $$('[data-texto-pantalla]')) {
        t.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
      }
    });
  } else {
    for (const e of $$('[data-accion="pantalla"], [data-bloque-pantalla]')) e.hidden = true;
  }

  /* ---------- Arranque ---------- */
  Mi.pintarTodo = pintarTodo;
  function pintarTodo() {
    pintarPortada();
    Mi.perfil.pintar();
    Mi.hoy.pintar();
    Mi.actividad.refrescarEdicion();
    Mi.listas.refrescar();
    Mi.notas.pintar();
    Mi.metas.pintar();
    Mi.universidad.pintar();
    Mi.menu.actualizar();
  }
  // Si la app está abierta en dos pestañas, ambas muestran lo mismo.
  window.addEventListener('storage', () => { datos.recargar(); pintarTodo(); Mi.foco.recargar(); });

  pintarTodo();
  latir();
  navegar(false);
  Mi.foco.arrancar();
  if (datos.aviso) avisar(datos.aviso);

  $('#bienvenida').addEventListener('close', () => Mi.perfil.ponerNombre($('#nombre-inicial').value));
  if (!datos.estado.perfil.bienvenida && !datos.aviso) $('#bienvenida').showModal();
})();
