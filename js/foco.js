/* Temporizador de foco. Guarda la hora de término, así sigue aunque recargues o cierres la app. */
window.Mi = window.Mi || {};

Mi.foco = (() => {
  const { datos, led, ui } = Mi;
  const { $, crear, avisar, cambiar, llenar } = ui;
  const CLAVE = 'mi2027:foco';
  const DURACION = 25 * 60 * 1000;

  // null = sin empezar · { fin } = corriendo · { resta } = en pausa
  let t = leer();
  let sinGuardar = false;
  let reloj = null;
  let audio = null;

  function leer() {
    try {
      const x = JSON.parse(localStorage.getItem(CLAVE));
      if (Number.isFinite(x?.fin) && x.fin <= Date.now() + DURACION) return { fin: x.fin };
      if (x?.resta > 0 && x.resta <= DURACION) return { resta: x.resta };
    } catch { /* se empieza de cero */ }
    return null;
  }
  function poner(nuevo) {
    t = nuevo;
    try {
      if (t) localStorage.setItem(CLAVE, JSON.stringify(t));
      else localStorage.removeItem(CLAVE);
      sinGuardar = false;
    } catch { sinGuardar = true; }
    avanzar();
  }

  function prepararSonido() {
    try {
      audio = audio || new AudioContext();
      audio.resume();
    } catch { /* sin sonido */ }
  }
  function sonar() {
    if (!audio) return;
    [523, 659, 784].forEach((frecuencia, i) => {
      const inicio = audio.currentTime + i * 0.28;
      const nota = audio.createOscillator();
      const volumen = audio.createGain();
      nota.frequency.value = frecuencia;
      volumen.gain.setValueAtTime(0.0001, inicio);
      volumen.gain.exponentialRampToValueAtTime(0.2, inicio + 0.03);
      volumen.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.9);
      nota.connect(volumen).connect(audio.destination);
      nota.start(inicio);
      nota.stop(inicio + 1);
    });
  }

  /* ---------- Para no perderse el final ---------- */
  const CLAVE_AJUSTES = 'mi2027:foco-ajustes';
  let encendida = true;
  try { encendida = JSON.parse(localStorage.getItem(CLAVE_AJUSTES))?.pantalla !== false; } catch { /* valor inicial */ }
  let bloqueo = null; // mantiene la pantalla encendida mientras corre el bloque
  let pidiendo = false;
  async function cuidarPantalla() {
    if (!('wakeLock' in navigator)) return;
    const hace = () => encendida && Boolean(t?.fin) && !document.hidden;
    if (hace() && !bloqueo && !pidiendo) {
      pidiendo = true;
      try {
        const nuevo = await navigator.wakeLock.request('screen');
        bloqueo = nuevo;
        nuevo.addEventListener('release', () => { if (bloqueo === nuevo) bloqueo = null; });
      } catch { /* sin batería o sin permiso: sigue igual */ }
      pidiendo = false;
    }
    if (!hace() && bloqueo) { const b = bloqueo; bloqueo = null; b.release().catch(() => {}); }
  }
  $('#foco-pantalla').checked = encendida;
  $('#foco-pantalla').closest('label').hidden = !('wakeLock' in navigator);
  $('#foco-pantalla').addEventListener('change', (ev) => {
    encendida = ev.target.checked;
    try { localStorage.setItem(CLAVE_AJUSTES, JSON.stringify({ pantalla: encendida })); } catch { /* se usa solo ahora */ }
    cuidarPantalla();
  });

  const hayAvisos = 'Notification' in window && 'serviceWorker' in navigator && location.protocol !== 'file:';
  function pintarAvisos() {
    const permiso = hayAvisos ? Notification.permission : 'no';
    $('#foco-avisos').hidden = permiso !== 'default';
    $('#foco-nota').textContent = permiso === 'granted' ? 'Te avisaré si estás en otra ventana. Con el celular bloqueado, el aviso puede llegar tarde.'
      : permiso === 'denied' ? 'Los avisos están bloqueados en el navegador.' : '';
  }
  $('#foco-avisos').addEventListener('click', async () => {
    await Notification.requestPermission();
    pintarAvisos();
  });
  pintarAvisos();
  async function notificar() {
    if (!document.hidden || !hayAvisos || Notification.permission !== 'granted') return;
    try {
      const sw = await navigator.serviceWorker.ready;
      await sw.showNotification('¡Bloque de foco completado!', { body: 'Tómate un descanso.', icon: 'iconos/icono-192.png', tag: 'foco', lang: 'es' });
    } catch { /* queda el sonido */ }
  }

  /* ---------- Qué materia estudias ---------- */
  const CLAVE_MATERIA = 'mi2027:foco-materia';
  function materiaElegida() {
    let id = '';
    try { id = localStorage.getItem(CLAVE_MATERIA) || ''; } catch { /* ninguna */ }
    return datos.estado.universidad.materias.some((m) => m.id === id) ? id : '';
  }
  $('#foco-materia').addEventListener('change', (ev) => {
    try { localStorage.setItem(CLAVE_MATERIA, ev.target.value); } catch { /* vale solo por ahora */ }
  });
  function pintarMaterias() {
    const { materias } = datos.estado.universidad;
    $('#caja-foco-materia').hidden = !materias.length;
    if (document.activeElement === $('#foco-materia')) return; // no se cierra mientras eliges
    $('#foco-materia').replaceChildren(crear('option', { value: '' }, 'Otra cosa'), ...materias.map((m) => crear('option', { value: m.id }, m.nombre)));
    $('#foco-materia').value = materiaElegida();
  }
  // Suma o resta un bloque del día y, si hay una elegida, de su materia.
  function sumarBloque(dia, n) {
    dia.foco = Math.min(50, Math.max(0, (dia.foco || 0) + n));
    const de = { ...dia.focoMateria };
    const total = () => Object.values(de).reduce((a, b) => a + b, 0);
    const id = materiaElegida();
    if (n > 0 && id && total() < dia.foco) de[id] = (de[id] || 0) + 1;
    while (total() > dia.foco) { // nunca hay más bloques por materia que en el día
      const k = de[id] ? id : Object.keys(de)[0];
      if (--de[k] < 1) delete de[k];
    }
    if (Object.keys(de).length) dia.focoMateria = de;
    else delete dia.focoMateria;
  }

  function terminar() {
    const { fin } = t;
    // Con dos pestañas abiertas, solo la primera que llega cuenta el bloque.
    const guardado = leer();
    if (!sinGuardar && guardado?.fin !== fin) { t = guardado; return; }
    t = null;
    try { localStorage.removeItem(CLAVE); } catch { /* nada que borrar */ }
    // El bloque cuenta para el día en que terminó.
    const clave = datos.clave(datos.fechaDelDia(new Date(fin)));
    sonar();
    navigator.vibrate?.([200, 100, 200]);
    notificar();
    avisar('¡Bloque de foco completado! Tómate un descanso.');
    Mi.medallas.celebrar(() => cambiar((e) => {
      const dia = e.dias[clave] = e.dias[clave] || {};
      sumarBloque(dia, 1);
    }));
    Mi.hoy.pintar();
    Mi.universidad.pintar();
  }

  function avanzar() {
    if (t?.fin && Date.now() >= t.fin) terminar();
    pintar();
    const corriendo = Boolean(t?.fin);
    if (corriendo && !reloj) reloj = setInterval(avanzar, 250);
    if (!corriendo && reloj) { clearInterval(reloj); reloj = null; }
    cuidarPantalla();
  }

  function pintar() {
    const corriendo = Boolean(t?.fin);
    const resta = !t ? DURACION : corriendo ? Math.max(0, t.fin - Date.now()) : t.resta;
    const s = Math.ceil(resta / 1000);
    const texto = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    if ($('#led-foco').dataset.texto !== texto) {
      $('#led-foco').dataset.texto = texto;
      led.pintar($('#led-foco'), texto, `Quedan ${texto}`);
    }
    llenar($('#foco-barra'), 1 - resta / DURACION);
    $('#foco-empezar').textContent = corriendo ? 'Pausar' : t ? 'Continuar' : 'Empezar';
    $('#foco-reiniciar').disabled = !t;

    const titulo = document.title.replace(/^\d\d:\d\d · /, '');
    document.title = corriendo ? `${texto} · ${titulo}` : titulo;

    const hechos = datos.dia(datos.claveVista()).foco || 0;
    const meta = datos.estado.metas.bloquesFoco;
    $('#foco-estado').textContent = hechos >= meta ? `¡Meta de foco cumplida! ${hechos} de ${meta} bloques` : `${hechos} de ${meta} bloques ${datos.viendoHoy() ? 'hoy' : 'ese día'}`;
    $('#foco-menos').disabled = hechos === 0;
    const cuadros = $('#foco-bloques');
    if (cuadros.dataset.estado !== `${hechos}/${meta}`) {
      cuadros.dataset.estado = `${hechos}/${meta}`;
      cuadros.replaceChildren(...Array.from({ length: meta }, (_, i) => crear('i', { class: i < hechos ? 'hecho' : '' })));
    }
  }

  $('#foco-empezar').addEventListener('click', () => {
    if (t?.fin) {
      const resta = t.fin - Date.now();
      if (resta > 0) poner({ resta });
      else avanzar();
    } else {
      prepararSonido();
      poner({ fin: Date.now() + (t ? t.resta : DURACION) });
    }
  });
  $('#foco-reiniciar').addEventListener('click', () => poner(null));
  // En un día pasado no hay temporizador: los bloques se corrigen a mano.
  const corregir = (n) => ui.cambiarDia((d) => sumarBloque(d, n));
  $('#foco-menos').addEventListener('click', () => corregir(-1));
  $('#foco-mas').addEventListener('click', () => corregir(1));
  document.addEventListener('visibilitychange', () => { if (document.hidden) cuidarPantalla(); else avanzar(); });

  // Minutos de foco de una materia: en los últimos 7 días y en total.
  function tiempoDe(id) {
    const f = datos.fechaDelDia();
    const desde = datos.clave(new Date(f.getFullYear(), f.getMonth(), f.getDate() - 6));
    let semana = 0;
    let total = 0;
    for (const [clave, d] of Object.entries(datos.estado.dias)) {
      const n = d.focoMateria?.[id] || 0;
      total += n;
      if (clave >= desde) semana += n;
    }
    return { semana: semana * 25, total: total * 25 };
  }

  return {
    pintar,
    pintarMaterias,
    tiempoDe,
    arrancar: avanzar,
    recargar() { t = leer(); avanzar(); }, // cambió en otra pestaña
  };
})();
