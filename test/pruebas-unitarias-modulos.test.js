// Pruebas unitarias para los módulos desarrollados en el EDT (Actividad 1.4.1)
process.env.DB_FILE = ':memory:';
const test = require('node:test'), assert = require('node:assert');
const app = require('../server');
const {
  secretoUsable, secretoFuerte, ahoraLocal, yaPaso, huella, iguales, enmascarar,
  dominioPermitido, sign, verify, diasRecordar, versionPass, periodoReporte,
  TRANSICIONES, horasRecordatorio, minutosHasta
} = app._internos;

test('1.4.1 Módulo Registro y Acceso: validación unitaria de funciones criptográficas y de dominio', () => {
  // Dominio institucional
  assert.strictEqual(dominioPermitido('alumno@uan.edu.mx'), true);
  assert.strictEqual(dominioPermitido('profesor@economia.uan.edu.mx'), true);
  assert.strictEqual(dominioPermitido('USUARIO@UAN.EDU.MX'), true, 'debe ser insensible a mayúsculas');
  assert.strictEqual(dominioPermitido('infiltrado@gmail.com'), false);
  assert.strictEqual(dominioPermitido('sin-arroba'), false);
  assert.strictEqual(dominioPermitido(null), false);
  assert.strictEqual(dominioPermitido(undefined), false);

  // Enmascaramiento de correo
  assert.strictEqual(enmascarar('diego@uan.edu.mx'), 'd***@uan.edu.mx');
  assert.strictEqual(enmascarar('a@uan.edu.mx'), 'a***@uan.edu.mx');
  assert.strictEqual(enmascarar('invalido'), '');
  assert.strictEqual(enmascarar(123), '');

  // Comparación en tiempo constante (timing safe)
  assert.strictEqual(iguales('secreto123', 'secreto123'), true);
  assert.strictEqual(iguales('secreto123', 'secreto124'), false);
  assert.strictEqual(iguales('secreto123', 'corto'), false);
  assert.strictEqual(iguales(null, 'test'), false);
  assert.strictEqual(iguales('test', undefined), false);

  // Huella HMAC
  const h1 = huella('registro', '24100001', '123456');
  const h2 = huella('registro', '24100001', '123456');
  const h3 = huella('registro', '24100001', '654321');
  assert.strictEqual(h1, h2);
  assert.notStrictEqual(h1, h3);

  // Firma y verificación de sesión con expiración
  const ahora = Date.now();
  const sesion = { uid: 10, exp: ahora + 3600e3, v: 'abc123def4567890' };
  const token = sign(sesion);
  assert.ok(typeof token === 'string' && token.includes('.'));
  const verif = verify(token);
  assert.strictEqual(verif.uid, 10);
  assert.strictEqual(verif.v, 'abc123def4567890');

  // Token expirado o sin fecha de expiración
  const expirado = sign({ uid: 10, exp: ahora - 1000, v: 'abc' });
  assert.strictEqual(verify(expirado), null, 'sesión vencida no debe pasar');
  const sinExp = sign({ uid: 10, v: 'abc' });
  assert.strictEqual(verify(sinExp), null, 'sesión sin exp no debe pasar');

  // Detección de alteraciones en el token
  const [payload, sig] = token.split('.');
  const alterado = payload + '.' + sig.slice(0, -2) + 'aa';
  assert.strictEqual(verify(alterado), null);
  assert.strictEqual(verify('invalido'), null);

  // Días de recordar sesión
  assert.strictEqual(diasRecordar(), 30);

  // Detección de secretos seguros
  assert.strictEqual(secretoUsable('pon-aqui-tu-secreto'), false);
  assert.strictEqual(secretoUsable('cambia-este-token'), false);
  assert.strictEqual(secretoUsable('   '), false);
  assert.strictEqual(secretoUsable('un-secreto-valido-y-propio'), true);
  assert.strictEqual(secretoFuerte('corto'), false);
  assert.strictEqual(secretoFuerte('12345678901234567890123456789012'), true);
});

test('1.4.1 Módulo Catálogo de Docentes y Administración: parámetros e integridad', () => {
  // Versión de hash para invalidar sesiones ante cambio de contraseña
  const hashA = '$2a$10$abcdefghijklmnopqrstuvwxyz1234567890';
  const v1 = versionPass(hashA);
  const v2 = versionPass(hashA);
  assert.strictEqual(v1, v2);
  assert.strictEqual(typeof v1, 'string');
  assert.strictEqual(v1.length, 16);
});

test('1.4.1 Módulo Agendamiento de Asesorías: cálculo de horarios y máquina de estados', () => {
  // Matriz de estados y transiciones permitidas
  assert.deepStrictEqual(TRANSICIONES.confirmada, ['pendiente']);
  assert.deepStrictEqual(TRANSICIONES.realizada, ['confirmada']);
  assert.deepStrictEqual(TRANSICIONES.inasistencia, ['confirmada']);
  assert.deepStrictEqual(TRANSICIONES.cancelada, ['pendiente', 'confirmada']);

  // Ningún estado definitivo puede transicionar a otro
  assert.strictEqual(TRANSICIONES.confirmada.includes('realizada'), false);
  assert.strictEqual(TRANSICIONES.confirmada.includes('cancelada'), false);
  assert.strictEqual(TRANSICIONES.confirmada.includes('inasistencia'), false);

  // Verificación de horario pasado
  const hoy = ahoraLocal();
  assert.strictEqual(yaPaso('2000-01-01', '08:00'), true);
  assert.strictEqual(yaPaso('2099-12-31', '23:59'), false);
  assert.strictEqual(yaPaso(hoy.fecha, '00:00'), true);
});

test('1.4.1 Módulo Confirmaciones Automáticas: lógica de tiempos de recordatorio', () => {
  assert.strictEqual(horasRecordatorio(), 24);

  // minutosHasta calcula la diferencia correcta hacia el futuro y pasado
  const minPasado = minutosHasta('2020-01-01', '10:00');
  assert.ok(minPasado < 0, 'debe ser negativo para fechas pasadas');
  const minFuturo = minutosHasta('2099-01-01', '10:00');
  assert.ok(minFuturo > 0, 'debe ser positivo para fechas futuras');
});

test('1.4.1 Módulo Historial de Asesorías: validación de periodos y límites', () => {
  // Periodo por defecto (últimos 30 días)
  const def = periodoReporte({});
  assert.ok(!def.error);
  assert.ok(def.desde <= def.hasta);

  // Periodo con fechas explícitas válidas
  const pValido = periodoReporte({ desde: '2026-01-01', hasta: '2026-01-15' });
  assert.strictEqual(pValido.desde, '2026-01-01');
  assert.strictEqual(pValido.hasta, '2026-01-15');

  // Error si fecha inicial es posterior a final
  const pInvertido = periodoReporte({ desde: '2026-02-01', hasta: '2026-01-01' });
  assert.ok(pInvertido.error);

  // Error si formato de fecha es inválido
  const pInvalido = periodoReporte({ desde: 'no-es-fecha', hasta: '2026-01-01' });
  assert.ok(pInvalido.error);

  // Error si excede el rango máximo de 400 días
  const pExcesivo = periodoReporte({ desde: '2024-01-01', hasta: '2026-01-01' });
  assert.ok(pExcesivo.error);
});
