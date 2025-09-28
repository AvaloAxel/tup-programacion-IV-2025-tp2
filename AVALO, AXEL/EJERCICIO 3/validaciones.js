// validaciones.js
export const nombreNoVacio = (s) => typeof s === "string" && s.trim().length > 0;
export const idValido = (v) => Number.isInteger(Number(v)) && Number(v) > 0;

// Para INT 0..10 (tu tabla usa INT)
export const notaEnteraValida = (n) => {
  const x = Number(n);
  return Number.isInteger(x) && x >= 0 && x <= 10;
};
export const validarNotas = (n1, n2, n3) =>
  notaEnteraValida(n1) && notaEnteraValida(n2) && notaEnteraValida(n3);
