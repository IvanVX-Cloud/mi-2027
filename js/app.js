/* Menú, saludo, ajustes y respaldo. */
(() => {
  const { datos, led } = Mi;
  const { $, $$, avisar } = Mi.ui;

  /* ---------- Menú ---------- */
  const vistas = $$('[data-vista]');
  function navegar(mover = true) {
    const pedida = location.hash.slice(1).replace(/^yo$/, 'perfil'); // dirección antigua
    const actual = vistas.find((v) => v.dataset.vista === pedida) || vistas[0];
    for (const v of vistas) v.hidden = v !== actual;
    for (const a of $$('.menu a')) {
      if (a.hash === `#${actual.dataset.vista}`) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    Mi[actual.dataset.vista]?.pintar(); // las pantallas ocultas se dibujan al abrirlas
    const titulo = actual.dataset.vista === 'hoy' ? 'Hoy' : actual.querySelector('h1').textContent;
    document.title = `${titulo} · Mi 2027`;
    if (mover) {
      scrollTo(0, 0);
      actual.querySelector('h1').focus({ preventScroll: true });
    }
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
    setTimeout(latir, 60000 - (Date.now() % 60000) + 50);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { pintarPortada(); Mi.hoy.revisarDia(); } });

  /* ---------- Respaldo ---------- */
  $('#exportar').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([datos.exportar()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `mi-2027-respaldo-${datos.clave(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    avisar('Respaldo creado. Búscalo en tus descargas.');
  });

  $('#importar').addEventListener('click', () => $('#archivo').click());
  $('#archivo').addEventListener('change', async (ev) => {
    const archivo = ev.target.files[0];
    if (!archivo) return;
    let respaldo;
    try {
      respaldo = datos.revisar(await archivo.text());
    } catch (error) {
      avisar(error.message);
      return;
    } finally {
      ev.target.value = ''; // permite elegir el mismo archivo otra vez
    }
    const fecha = new Date(respaldo.exportado);
    const cuando = Number.isNaN(fecha.getTime()) ? '' : ` del ${formatoFecha.format(fecha)}`;
    const si = await Mi.ui.confirmar({
      titulo: '¿Reemplazar tus datos?',
      detalle: `El respaldo${cuando} reemplazará todo lo que tienes ahora en este navegador. No se puede deshacer.`,
      aceptar: 'Reemplazar',
    });
    if (!si) return;
    const ok = datos.reemplazar(respaldo.datos);
    pintarTodo();
    avisar(ok ? 'Respaldo importado' : 'No se pudo guardar el respaldo. Tus datos siguen igual.');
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
