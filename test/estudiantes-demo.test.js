// Las cuentas de estudiante de demostración (seed.js → estudiantes) entran con Estudiante2026, no se duplican,
// se agregan a una base de demostración que ya existía y el README las nombra.
process.env.DB_FILE = ':memory:'; delete process.env.NODE_ENV;
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const app = require('../server'), seed = require('../seed'); seed(app.db);
const db = app.db, readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
const { esMatriculaEstudiante } = require('../matricula');

test('crea 3 cuentas de estudiante con matrícula válida, en el padrón, y no las duplica', () => {
  assert.equal(seed.estudiantes(db), 3); assert.equal(seed.estudiantes(db), 0, 'la segunda vez no crea nada');
  for (const [m, n] of seed.ESTUDIANTES_DEMO) {
    assert.ok(esMatriculaEstudiante(m), m);
    assert.equal(db.prepare("SELECT rol FROM users WHERE matricula=?").get(m).rol, 'estudiante');
    assert.equal(db.prepare('SELECT nombre FROM padron WHERE matricula=?').get(m).nombre, n);
    assert.ok(readme.includes('`' + m + '`') && readme.includes(n), 'el README nombra ' + m);
  }
  assert.ok(readme.includes('`Estudiante2026`'));
});

test('las cuentas entran con Estudiante2026 y ven el catálogo de docentes', async () => {
  const srv = app.listen(0); await new Promise(r => srv.once('listening', r));
  try {
    const base = `http://127.0.0.1:${srv.address().port}/api`;
    const r = await fetch(base + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ matricula: '24105425', password: 'Estudiante2026' }) });
    assert.equal(r.status, 200); const cookie = r.headers.get('set-cookie').split(';')[0];
    const me = await (await fetch(base + '/me', { headers: { cookie } })).json(); assert.equal(me.user.rol, 'estudiante'); assert.equal(me.user.nombre, 'Valeria Gómez Ibarra');
    assert.equal((await fetch(base + '/docentes', { headers: { cookie } })).status, 200);
  } finally { srv.close(); }
});
