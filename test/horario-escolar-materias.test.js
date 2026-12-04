// Las asesorías solo se ofrecen en horario de la escuela (07:00 a 20:00) y se piden de una materia que el docente sí imparte.
process.env.DB_FILE = ':memory:'; process.env.MAX_ASESORIAS_ACTIVAS = '50'; delete process.env.NODE_ENV; delete process.env.ZONA_HORARIA;
const test = require('node:test'), assert = require('node:assert');
const correo = require('../pruebas-ayuda/correo')();
const app = require('../server'); require('../seed')(app.db);
const db = app.db, AHORA = Date.UTC(2026, 10, 16, 15, 0);                 // lunes 2026-11-16, 08:00 en Nayarit (UTC-7)
let srv, base;
const cliente = () => { const c = { cookie: '' };
  c.call = async (url, method = 'GET', body) => { const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', cookie: c.cookie }, body: body && JSON.stringify(body) });
    const k = r.headers.get('set-cookie'); if (k) c.cookie = k.split(';')[0]; return { status: r.status, json: await r.json() }; }; return c; };
let doc, ana, docId;
test.before(async () => { test.mock.method(Date, 'now', () => AHORA); await new Promise(ok => { srv = app.listen(0, () => { base = 'http://localhost:' + srv.address().port; ok(); }); });
  doc = cliente(); assert.equal((await doc.call('/api/login', 'POST', { matricula: 'DOC001', password: 'Docente2026' })).status, 200);
  docId = db.prepare("SELECT d.id FROM docentes d JOIN users u ON u.id=d.user_id WHERE u.matricula='DOC001'").get().id;   // Microeconomía, Economía Matemática
  ana = cliente(); await correo.registrar((u, b) => ana.call(u, 'POST', b), { matricula: '24100001', email: '24100001@uan.edu.mx', password: 'segura1234' }); });
test.after(() => { test.mock.restoreAll(); srv.close(); });
test.beforeEach(() => { db.exec('DELETE FROM asesorias; DELETE FROM horarios; DELETE FROM series;'); });

const suelto = hora => doc.call('/api/horarios', 'POST', { fecha: '2026-11-18', hora });
const serie = (inicio, fin) => doc.call('/api/series', 'POST', { dias: [3], inicio, fin, duracion: 60, desde: '2026-11-18', hasta: '2026-11-18' });

test('horario suelto: solo si empieza entre las 07:00 y las 19:30', async () => {
  for (const h of ['07:00', '12:15', '19:30']) assert.equal((await suelto(h)).status, 200, h);
  for (const h of ['00:00', '06:59', '19:31', '20:00', '23:00']) {
    const r = await suelto(h); assert.equal(r.status, 400, h); assert.match(r.json.error, /horario de la escuela/);
  }
  assert.deepEqual(db.prepare('SELECT hora FROM horarios ORDER BY hora').all().map(x => x.hora), ['07:00', '12:15', '19:30'], 'solo se guardaron los válidos');
});

test('serie semanal: debe empezar a las 07:00 o después y terminar a las 20:00 o antes', async () => {
  const r = await serie('07:00', '20:00'); assert.equal(r.status, 200); assert.equal(r.json.creados, 13, 'de 07:00 a 19:00, bloques de 60 min');
  for (const [i, f] of [['06:00', '09:00'], ['18:00', '21:00'], ['23:00', '23:59'], ['00:00', '02:00']]) {
    const x = await serie(i, f); assert.equal(x.status, 400, `${i}-${f}`); assert.match(x.json.error, /07:00 a 20:00/);
  }
});

test('la materia debe ser una de las del docente; se guarda con su escritura oficial', async () => {
  const hid = id => db.prepare('SELECT id FROM horarios WHERE docente_id=? AND hora=?').get(docId, id).id;
  await suelto('10:00'); await suelto('11:00');
  const mala = await ana.call('/api/asesorias', 'POST', { horario_id: hid('10:00'), materia: 'Educación Física', duda: 'D' });
  assert.equal(mala.status, 400); assert.match(mala.json.error, /no imparte/); assert.match(mala.json.error, /Microeconomía, Economía Matemática/);
  assert.equal(db.prepare('SELECT libre FROM horarios WHERE id=?').get(hid('10:00')).libre, 1, 'el horario no se consume');
  const buena = await ana.call('/api/asesorias', 'POST', { horario_id: hid('11:00'), materia: '  economía   matemática ', duda: 'D' });
  assert.equal(buena.status, 200);
  assert.equal(db.prepare('SELECT materia FROM asesorias').get().materia, 'Economía Matemática');
});
