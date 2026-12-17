/* Números de puntos (LED) dibujados con SVG. */
window.Mi = window.Mi || {};

Mi.led = (() => {
  const LETRAS = {
    '0': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['10001', '10001', '10001', '11111', '00001', '00001', '00001'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '00100', '00100', '00100'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
    ':': ['0', '0', '1', '0', '1', '0', '0'],
    ',': ['00', '00', '00', '00', '00', '01', '10'],
    '-': ['000', '000', '000', '111', '000', '000', '000'],
    ' ': ['000', '000', '000', '000', '000', '000', '000'],
  };
  const NS = 'http://www.w3.org/2000/svg';

  // Dibuja `texto` dentro de `caja`. Si el tamaño no cambia, solo enciende o apaga puntos.
  function pintar(caja, texto, descripcion = texto) {
    dibujar(caja, Array.from({ length: 7 }, (_, f) =>
      [...texto].map((c) => (LETRAS[c] || LETRAS[' '])[f]).join('0')), descripcion);
  }

  // Dibuja cualquier figura: una fila de texto por línea, con 1 = punto encendido.
  function dibujar(caja, filas, descripcion) {
    const columnas = filas[0].length;

    let svg = caja.querySelector('svg');
    if (!svg || Number(svg.dataset.columnas) !== columnas) {
      svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'led');
      svg.setAttribute('role', 'img');
      svg.setAttribute('viewBox', `0 0 ${columnas} ${filas.length}`);
      svg.dataset.columnas = columnas;
      for (let f = 0; f < filas.length; f++) {
        for (let c = 0; c < columnas; c++) {
          const punto = document.createElementNS(NS, 'circle');
          punto.setAttribute('cx', c + 0.5);
          punto.setAttribute('cy', f + 0.5);
          punto.setAttribute('r', 0.39);
          svg.append(punto);
        }
      }
      caja.replaceChildren(svg);
    }
    svg.setAttribute('aria-label', descripcion);
    const encendidos = filas.join('');
    [...svg.children].forEach((p, i) => p.classList.toggle('on', encendidos[i] === '1'));
  }

  return { pintar, dibujar };
})();
