// La regla de las matrículas y claves de docente, en un solo lugar (la usan el servidor, el panel de administración y los scripts).
// Letras, números, punto, guion bajo y guion; de 3 a 40 caracteres, sin espacios. Al compararlas NO se distingue entre mayúsculas y minúsculas
// ("doc001" entra a la cuenta DOC001), y en todo lo demás se usa la forma tal como quedó guardada.
const MATRICULA_RE = /^[A-Za-z0-9._-]{3,40}$/;
const MENSAJE_MATRICULA = 'de 3 a 40 caracteres: letras, números, punto, guion o guion bajo (sin espacios)';
// Matrícula de ESTUDIANTE (padrón y registro): 8 dígitos; los 2 primeros son el año de ingreso (24105425 → ingresó en 2024).
// No puede ser de un año que todavía no llega. Las claves de docentes y secretaría siguen con la regla general de arriba.
const ESTUDIANTE_RE = /^\d{8}$/;
const MENSAJE_ESTUDIANTE = 'de 8 dígitos, y los 2 primeros son el año de ingreso (por ejemplo, 24105425)';
const anioIngreso = m => typeof m === 'string' && ESTUDIANTE_RE.test(m) ? 2000 + Number(m.slice(0, 2)) : null;
const esMatriculaEstudiante = (m, hoy = new Date()) => { const a = anioIngreso(m); return a !== null && a <= hoy.getFullYear(); };
module.exports = { MATRICULA_RE, MENSAJE_MATRICULA, esMatricula: m => typeof m === 'string' && MATRICULA_RE.test(m),
  ESTUDIANTE_RE, MENSAJE_ESTUDIANTE, anioIngreso, esMatriculaEstudiante };
