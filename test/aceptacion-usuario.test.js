// Pruebas automatizadas de Aceptación de Usuario (UAT - Actividad 1.4.3 del EDT)
process.env.DB_FILE = ':memory:';
const test = require('node:test'), assert = require('node:assert');
const correo = require('../pruebas-ayuda/correo')();
const app = require('../server'); require('../seed')(app.db);
let srv, base; const jar = {};
const call = async (who, url, method = 'GET', body) => {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', cookie: jar[who] || '' }, body: body && JSON.stringify(body) });
  const c = r.headers.get('set-cookie'); if (c) jar[who] = c.split(';')[0];
  return { status: r.status, json: await r.json() };
};
const callRaw = async (who, url, method = 'GET', body) => {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', cookie: jar[who] || '' }, body: body && JSON.stringify(body) });
  const c = r.headers.get('set-cookie'); if (c) jar[who] = c.split(';')[0];
  const buf = Buffer.from(await r.arrayBuffer());
  return { status: r.status, text: buf.toString('utf8'), buffer: buf, headers: r.headers };
};

test.before(() => new Promise(ok => { srv = app.listen(0, () => { base = 'http://localhost:' + srv.address().port; ok(); }); }));
test.after(() => srv.close());

test('1.4.3 UAT Estudiante: registro, catálogo, agendar con duda y cancelación', async () => {
  // UAT-EST-01: Registro con matrícula del padrón
  await correo.registrar((url, b) => call('est1', url, 'POST', b), { matricula: '24100001', email: 'ana@uan.edu.mx', password: 'segura1234' });
  const me = (await call('est1', '/api/me')).json;
  assert.equal(me.user.rol, 'estudiante');
  assert.equal(me.user.matricula, '24100001');

  // UAT-EST-02: Búsqueda reactiva en catálogo y filtrado por materia
  const docentes = (await call('est1', '/api/docentes?q=Estad')).json;
  assert.ok(docentes.length >= 1);
  const doc = docentes[0];
  assert.ok(doc.materias.includes('Estadística'));
  assert.ok(doc.cubiculo.length > 0);

  // UAT-EST-03: Agendamiento indicando duda específica
  const hs = (await call('est1', `/api/docentes/${doc.id}/horarios`)).json;
  assert.ok(hs.length > 0);
  const cita = await call('est1', '/api/asesorias', 'POST', {
    horario_id: hs[0].id,
    materia: 'Estadística',
    duda: 'Duda sobre cálculo de varianza y covarianza muestral'
  });
  assert.equal(cita.status, 200);
  const citaId = cita.json.id;

  // UAT-EST-04: Consulta de historial propio y cancelación voluntaria
  const historial = (await call('est1', '/api/asesorias')).json;
  const enHistorial = historial.find(a => a.id === citaId);
  assert.ok(enHistorial);
  assert.equal(enHistorial.estado, 'pendiente');

  // Cancelar la cita voluntariamente
  const cancel = await call('est1', `/api/asesorias/${citaId}`, 'PATCH', { estado: 'cancelada' });
  assert.equal(cancel.status, 200);

  // El horario vuelve a estar libre
  const hsDespues = (await call('est1', `/api/docentes/${doc.id}/horarios`)).json;
  assert.ok(hsDespues.some(h => h.id === hs[0].id));
});

test('1.4.3 UAT Docente: gestión de disponibilidad, confirmación y cierre de asesorías', async () => {
  // Iniciar sesión como docente
  await call('doc', '/api/login', 'POST', { matricula: 'DOC001', password: 'Docente2026' });

  // UAT-DOC-01: Publicación de horarios y consulta de su agenda
  const misHorarios = (await call('doc', '/api/mis-horarios')).json;
  assert.ok(misHorarios.length > 0);
  const primerHorario = misHorarios.find(h => h.libre);
  assert.ok(primerHorario);

  // Estudiante 2 agenda con ese horario
  await correo.registrar((url, b) => call('est2', url, 'POST', b), { matricula: '24100002', email: 'diego@uan.edu.mx', password: 'segura1234' });
  const reserva = await call('est2', '/api/asesorias', 'POST', {
    horario_id: primerHorario.id,
    materia: 'Microeconomía',
    duda: 'Función de producción Cobb-Douglas'
  });
  assert.equal(reserva.status, 200);
  const asId = reserva.json.id;

  // UAT-DOC-02: Confirmación de asesoría
  const conf = await call('doc', `/api/asesorias/${asId}`, 'PATCH', { estado: 'confirmada' });
  assert.equal(conf.status, 200);

  // UAT-DOC-03: Conclusión y marcado de realizada
  const realizada = await call('doc', `/api/asesorias/${asId}`, 'PATCH', { estado: 'realizada' });
  assert.equal(realizada.status, 200);

  // UAT-DOC-04: El docente consulta su reporte de asesorías
  const rep = (await call('doc', '/api/reporte?desde=2026-01-01&hasta=2026-12-31')).json;
  assert.ok(rep.totales.realizadas >= 1);
  assert.equal(rep.totales.inasistencias, 0);
  assert.equal(rep.totales.tasaInasistencia, 0);
});

test('1.4.3 UAT Secretaría: supervisión institucional, administración y exportación', async () => {
  // Iniciar sesión como secretaría
  await call('sec', '/api/login', 'POST', { matricula: 'SEC001', password: 'Secretaria2026' });

  // UAT-SEC-01: Administración de padrón con verificación de duplicados
  const nuevoPadron = await call('sec', '/api/admin/padron', 'POST', {
    matricula: '24100088',
    nombre: 'Alumno Evaluador UAT',
    email: 'evaluador@uan.edu.mx'
  });
  assert.equal(nuevoPadron.status, 200);

  // UAT-SEC-02: Bitácora de notificaciones supervisable
  const notifs = (await call('sec', '/api/notificaciones')).json;
  assert.ok(Array.isArray(notifs));
  assert.ok(notifs.length > 0);

  // UAT-SEC-03: Exportación de reporte de inasistencias en CSV con codificación UTF-8 y BOM
  const csv = await callRaw('sec', '/api/reporte/inasistencias.csv?desde=2026-01-01&hasta=2026-12-31');
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  assert.equal(csv.buffer[0], 0xEF, 'primer byte del BOM UTF-8');
  assert.equal(csv.buffer[1], 0xBB, 'segundo byte del BOM UTF-8');
  assert.equal(csv.buffer[2], 0xBF, 'tercer byte del BOM UTF-8');

  // UAT-SEC-04: Auditoría de eventos administrativos
  const auditoria = (await call('sec', '/api/admin/actividad')).json;
  assert.ok(Array.isArray(auditoria));
  assert.ok(auditoria.some(a => a.accion.includes('padrón: alta')));
});
