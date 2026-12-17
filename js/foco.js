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
    avisar('¡Bloque de foco completado! Tómate un descanso.');
    Mi.medallas.celebrar(() => cambiar((e) => {
      const dia = e.dias[clave] = e.dias[clave] || {};
      dia.foco = Math.min(50, (dia.foco || 0) + 1);
    }));
    Mi.hoy.pintar();
  }

  function avanzar() {
    if (t?.fin && Date.now() >= t.fin) terminar();
    pintar();
    const corriendo = Boolean(t?.fin);
    if (corriendo && !reloj) reloj = setInterval(avanzar, 250);
    if (!corriendo && reloj) { clearInterval(reloj); reloj = null; }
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
  const corregir = (n) => ui.cambiarDia((d) => { d.foco = Math.min(50, Math.max(0, (d.foco || 0) + n)); });
  $('#foco-menos').addEventListener('click', () => corregir(-1));
  $('#foco-mas').addEventListener('click', () => corregir(1));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) avanzar(); });

  return {
    pintar,
    arrancar: avanzar,
    recargar() { t = leer(); avanzar(); }, // cambió en otra pestaña
  };
})();
