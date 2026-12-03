// Datos iniciales de DEMOSTRACIÓN. Sustituir el padrón y los docentes por los reales de la UA de Economía.
const bcrypt = require('bcryptjs');
// Contraseñas de las cuentas de demostración. Las PÚBLICAS (están en este archivo) sirven solo en tu computadora.
// Para una demostración en línea define DEMO_PASS_SECRETARIA, DEMO_PASS_DOCENTE y DEMO_PASS_ESTUDIANTE: así las contraseñas
// solo las conoce el equipo y no están en el repositorio (con NODE_ENV=production el servidor las exige; ver server.js).
const PASS_PUBLICAS = { secretaria: 'Secretaria2026', docente: 'Docente2026', estudiante: 'Estudiante2026' };
const VARIABLE = { secretaria: 'DEMO_PASS_SECRETARIA', docente: 'DEMO_PASS_DOCENTE', estudiante: 'DEMO_PASS_ESTUDIANTE' };
const passDemo = rol => process.env[VARIABLE[rol]] || PASS_PUBLICAS[rol];
const pista = rol => process.env[VARIABLE[rol]] ? `contraseña privada de ${VARIABLE[rol]}` : `contraseña ${PASS_PUBLICAS[rol]}`;   // nunca imprime una privada
module.exports = db => {
  if (db.prepare('SELECT COUNT(*) n FROM users').get().n) return;
  const run = (s, ...p) => db.prepare(s).run(...p), h = p => bcrypt.hashSync(p, 10);
  [['24100001', 'Ana Lucía Torres'], ['24100002', 'Diego Ramos Ortiz'], ['24100003', 'Marisol Pérez Cruz']].forEach(p => run('INSERT INTO padron(matricula,nombre) VALUES(?,?)', ...p));
  run("INSERT INTO users(matricula,nombre,email,rol,pass_hash) VALUES('SEC001','Secretaría de Economía','secretaria@uan.edu.mx','secretaria',?)", h(passDemo('secretaria')));
  const docs = [['DOC001', 'Dr. Héctor Salazar', 'Microeconomía, Economía Matemática', 'Cubículo 4'],
    ['DOC002', 'Mtra. Patricia Lugo', 'Contabilidad, Finanzas Corporativas', 'Cubículo 7'], ['DOC003', 'Dr. Ramón Villaseñor', 'Estadística, Econometría', 'Cubículo 2']];
  const hoy = new Date(), hashDocente = h(passDemo('docente'));
  docs.forEach(([m, n, mat, cub], i) => {
    const u = run("INSERT INTO users(matricula,nombre,email,rol,pass_hash) VALUES(?,?,?,'docente',?)", m, n, `${m.toLowerCase()}@uan.edu.mx`, hashDocente);
    const d = run('INSERT INTO docentes(user_id,materias,cubiculo) VALUES(?,?,?)', u.lastInsertRowid, mat, cub);
    for (let k = 1; k <= 14; k++) { const f = new Date(hoy.getTime() + k * 864e5); if ([0, 6].includes(f.getDay())) continue;
      for (const hr of ['10:00', '12:00', '16:00'].slice(0, 2 + (i % 2))) run('INSERT INTO horarios(docente_id,fecha,hora) VALUES(?,?,?)', d.lastInsertRowid, f.toISOString().slice(0, 10), hr); }
  });
  console.log(`Base inicializada con datos de demostración: secretaría SEC001 (${pista('secretaria')}); docentes DOC001, DOC002 y DOC003 (${pista('docente')}).`);
};

// Cuentas de ESTUDIANTE listas para entrar (solo demostración; contraseña Estudiante2026 o la de DEMO_PASS_ESTUDIANTE). Van aparte de los datos de arriba
// para que las pruebas que registran a 24100001-24100003 no cambien, y se agregan también a una base de demostración que ya
// existía: si la matrícula ya tiene cuenta, no se toca.
const ESTUDIANTES_DEMO = [['24105425', 'Valeria Gómez Ibarra', 'valeria.gomez@uan.edu.mx'], ['23104118', 'Luis Fernando Castañeda Ruiz', 'luis.castaneda@uan.edu.mx'],
  ['25100733', 'Karen Itzel Morales Díaz', 'karen.morales@uan.edu.mx']];
module.exports.ESTUDIANTES_DEMO = ESTUDIANTES_DEMO; module.exports.PASS_PUBLICAS = PASS_PUBLICAS; module.exports.VARIABLE = VARIABLE;
module.exports.estudiantes = db => {
  let nuevas = 0; const hash = bcrypt.hashSync(passDemo('estudiante'), 10);
  for (const [m, n, e] of ESTUDIANTES_DEMO) {
    db.prepare('INSERT OR IGNORE INTO padron(matricula,nombre,email) VALUES(?,?,?)').run(m, n, e);
    if (db.prepare('SELECT 1 FROM users WHERE matricula=? COLLATE NOCASE OR email=? COLLATE NOCASE').get(m, e)) continue;
    db.prepare("INSERT INTO users(matricula,nombre,email,rol,pass_hash) VALUES(?,?,?,'estudiante',?)").run(m, n, e, hash); nuevas++;
  }
  if (nuevas) console.log(`Cuentas de estudiante de demostración: ${nuevas}, ${ESTUDIANTES_DEMO.map(e => e[0]).join(', ')} (${pista('estudiante')}).`);
  return nuevas;
};

