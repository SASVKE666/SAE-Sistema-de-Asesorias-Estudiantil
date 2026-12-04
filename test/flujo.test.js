// Prueba integral del flujo completo (actividad 1.4.2 del EDT) con una BD temporal en memoria.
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
  return { status: r.status, text: await r.text(), headers: r.headers };
};
test.before(() => new Promise(ok => { srv = app.listen(0, () => { base = 'http://localhost:' + srv.address().port; ok(); }); }));
test.after(() => srv.close());

test('matrícula fuera del padrón es rechazada', async () =>
  assert.equal((await call('x', '/api/registro', 'POST', { matricula: '99999999', email: 'a@b.mx', password: '12345678' })).status, 403));
test('flujo: registro, agendar, doble reserva, confirmar, cancelar', async () => {
  await correo.registrar((url, b) => call('est', url, 'POST', b), { matricula: '24100001', email: 'ana@uan.edu.mx', password: 'segura1234' });
  const docs = (await call('est', '/api/docentes?q=Estad')).json; assert.equal(docs.length, 1);
  const hs = (await call('est', `/api/docentes/${docs[0].id}/horarios`)).json;
  const r1 = await call('est', '/api/asesorias', 'POST', { horario_id: hs[0].id, materia: 'Estadística', duda: 'Intervalos de confianza' });
  assert.equal(r1.status, 200);
  assert.equal((await call('est', '/api/asesorias', 'POST', { horario_id: hs[0].id, materia: 'Estadística', duda: 'y' })).status, 409, 'no debe permitir doble reserva');
  await call('doc', '/api/login', 'POST', { matricula: 'DOC003', password: 'Docente2026' });
  assert.equal((await call('doc', `/api/asesorias/${r1.json.id}`, 'PATCH', { estado: 'confirmada' })).status, 200);
  assert.equal((await call('est', `/api/asesorias/${r1.json.id}`, 'PATCH', { estado: 'confirmada' })).status, 400, 'el estudiante no confirma');
  await call('sec', '/api/login', 'POST', { matricula: 'SEC001', password: 'Secretaria2026' });
  assert.ok((await call('sec', '/api/notificaciones')).json.length >= 6, 'estudiante, docente y secretaría reciben copia');
  assert.equal((await call('est', `/api/asesorias/${r1.json.id}`, 'PATCH', { estado: 'cancelada' })).status, 200);
  assert.equal((await call('est', `/api/docentes/${docs[0].id}/horarios`)).json.length, hs.length, 'el horario se libera');
});
test('rutas protegidas', async () => assert.equal((await call('anon', '/api/asesorias')).status, 401));

test('1.4.2 Flujo integral: ciclo completo de asesoría realizada, histórico y reporte', async () => {
  await correo.registrar((url, b) => call('diego', url, 'POST', b), { matricula: '24100002', email: 'diego@uan.edu.mx', password: 'segura1234' });
  await call('doc1', '/api/login', 'POST', { matricula: 'DOC001', password: 'Docente2026' });

  // Diego busca a docente de Microeconomía y agenda
  const docs = (await call('diego', '/api/docentes?q=Micro')).json;
  assert.equal(docs.length, 1);
  const hs = (await call('diego', `/api/docentes/${docs[0].id}/horarios`)).json;
  assert.ok(hs.length > 0);
  const hId = hs[0].id;

  const res = await call('diego', '/api/asesorias', 'POST', { horario_id: hId, materia: 'Microeconomía', duda: 'Equilibrio de mercado' });
  assert.equal(res.status, 200);
  const asId = res.json.id;

  // Docente confirma y luego marca realizada
  assert.equal((await call('doc1', `/api/asesorias/${asId}`, 'PATCH', { estado: 'confirmada' })).status, 200);
  assert.equal((await call('doc1', `/api/asesorias/${asId}`, 'PATCH', { estado: 'realizada' })).status, 200);

  // Historial del alumno y docente refleja realizada
  const misDiego = (await call('diego', '/api/asesorias')).json;
  const asDiego = misDiego.find(a => a.id === asId);
  assert.equal(asDiego.estado, 'realizada');

  // El horario NO se libera (se preserva la integridad del historial)
  const hsDespues = (await call('diego', `/api/docentes/${docs[0].id}/horarios`)).json;
  assert.equal(hsDespues.some(h => h.id === hId), false, 'el horario realizado no vuelve a estar libre');

  // Reporte refleja 1 realizada, 0 inasistencias, 0% de tasa
  const rep = (await call('doc1', '/api/reporte?desde=2026-01-01&hasta=2026-12-31')).json;
  assert.equal(rep.totales.realizadas >= 1, true);
  assert.equal(rep.totales.inasistencias, 0);
  assert.equal(rep.totales.tasaInasistencia, 0);
});

test('1.4.2 Flujo integral: ciclo de inasistencia, reporte y exportación CSV', async () => {
  await correo.registrar((url, b) => call('marisol', url, 'POST', b), { matricula: '24100003', email: 'marisol@uan.edu.mx', password: 'segura1234' });
  await call('doc2', '/api/login', 'POST', { matricula: 'DOC002', password: 'Docente2026' });

  // Marisol agenda con docente 2 (Finanzas)
  const docs = (await call('marisol', '/api/docentes?q=Finanzas')).json;
  assert.equal(docs.length, 1);
  const hs = (await call('marisol', `/api/docentes/${docs[0].id}/horarios`)).json;
  const res = await call('marisol', '/api/asesorias', 'POST', { horario_id: hs[0].id, materia: 'Finanzas Corporativas', duda: 'VPN y TIR' });
  assert.equal(res.status, 200);
  const asId = res.json.id;

  // Confirmar la asesoría
  assert.equal((await call('doc2', `/api/asesorias/${asId}`, 'PATCH', { estado: 'confirmada' })).status, 200);

  // Simular que la asesoría ya empezó modificando su fecha/hora a una pasada
  app.db.prepare('UPDATE horarios SET fecha=?, hora=? WHERE id=?').run('2026-01-01', '08:00', hs[0].id);

  // Registrar inasistencia
  assert.equal((await call('doc2', `/api/asesorias/${asId}`, 'PATCH', { estado: 'inasistencia' })).status, 200);

  // Reporte refleja la inasistencia para el docente y secretaría
  const repDoc = (await call('doc2', '/api/reporte?desde=2026-01-01&hasta=2026-12-31')).json;
  assert.equal(repDoc.totales.inasistencias, 1);
  const estEnRep = repDoc.estudiantes.find(e => e.matricula === '24100003');
  assert.ok(estEnRep);
  assert.equal(estEnRep.inasistencias, 1);

  // Descarga de CSV por secretaría
  const csvRes = await callRaw('sec', '/api/reporte/inasistencias.csv?desde=2026-01-01&hasta=2026-12-31');
  assert.equal(csvRes.status, 200);
  assert.match(csvRes.headers.get('content-type'), /text\/csv/);
  assert.ok(csvRes.text.includes('24100003'), 'CSV debe contener la matrícula de la estudiante');
  assert.ok(csvRes.text.includes('Finanzas Corporativas'), 'CSV debe contener la materia');
});

test('1.4.2 Comunicación entre módulos y aislamiento de permisos', async () => {
  // Docente 1 no puede modificar la asesoría de Docente 2
  const misDoc2 = (await call('doc2', '/api/asesorias')).json;
  assert.ok(misDoc2.length > 0);
  const asDoc2 = misDoc2[0];
  const intentoDoc1 = await call('doc1', `/api/asesorias/${asDoc2.id}`, 'PATCH', { estado: 'cancelada' });
  assert.equal(intentoDoc1.status, 403, 'docente ajeno no puede modificar la asesoría');

  // Estudiante Diego no puede cancelar asesoría de Ana
  const misAna = (await call('est', '/api/asesorias')).json;
  if (misAna.length > 0) {
    const intentoDiego = await call('diego', `/api/asesorias/${misAna[0].id}`, 'PATCH', { estado: 'cancelada' });
    assert.equal(intentoDiego.status, 403, 'estudiante ajeno no puede cancelar la asesoría');
  }

  // Estudiante no puede acceder a reportes ni notificaciones globales
  assert.equal((await call('diego', '/api/reporte')).status, 403);
  assert.equal((await call('diego', '/api/notificaciones')).status, 403);
});

test('1.4.2 Integración padrón escolar <-> secretaría <-> registro', async () => {
  // Secretaría da de alta nueva matrícula en el padrón
  const alta = await call('sec', '/api/admin/padron', 'POST', { matricula: '24100099', nombre: 'Laura Medina', email: 'laura@uan.edu.mx' });
  assert.equal(alta.status, 200);

  // Laura se registra exitosamente
  await correo.registrar((url, b) => call('laura', url, 'POST', b), { matricula: '24100099', email: 'laura@uan.edu.mx', password: 'segura1234' });
  const perfil = (await call('laura', '/api/me')).json;
  assert.equal(perfil.user.nombre, 'Laura Medina');

  // Secretaría intenta dar de baja la matrícula pero la API lo rechaza con 409 porque ya tiene cuenta
  const baja = await call('sec', '/api/admin/padron/24100099', 'DELETE');
  assert.equal(baja.status, 409);
});
