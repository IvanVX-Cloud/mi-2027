/* Instalar la app y abrirla sin internet. */
(() => {
  const { $, avisar } = Mi.ui;
  const boton = $('#instalar');
  const estado = $('#estado-instalar');
  const abiertaComoApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const esApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let invitacion = null; // la da el navegador cuando la app se puede instalar
  let copiaLista = false;
  let instalada = abiertaComoApp;

  function pintar() {
    boton.hidden = !invitacion || instalada;
    let texto;
    if (instalada) texto = abiertaComoApp ? 'Ya la estás usando como app.' : 'Ya está instalada. Ábrela desde su ícono.';
    else if (invitacion) texto = 'Tendrá su propio ícono y su propia ventana.';
    else if (!window.isSecureContext || location.protocol === 'file:') texto = 'Desde esta dirección no se puede instalar.';
    else if (esApple) texto = 'En Safari, toca Compartir y luego «Agregar a inicio».';
    else texto = 'Ábrela en Chrome o Edge y busca «Instalar» en el menú del navegador.';
    if (copiaLista) texto += ' Funciona sin internet.';
    estado.textContent = texto;
  }

  // Pide al navegador que no borre los datos para liberar espacio.
  function cuidarDatos() {
    navigator.storage?.persist?.().catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    invitacion = ev;
    pintar();
  });
  window.addEventListener('appinstalled', () => {
    instalada = true;
    invitacion = null;
    cuidarDatos();
    pintar();
    avisar('Mi 2027 quedó instalada');
  });
  boton.addEventListener('click', async () => {
    const actual = invitacion;
    if (!actual) return;
    invitacion = null; // cada invitación sirve una sola vez
    await actual.prompt();
    await actual.userChoice;
    pintar();
  });

  if (abiertaComoApp) cuidarDatos();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.ready.then(() => { copiaLista = true; pintar(); });
  }
  pintar();
})();
