# Informe de Pruebas de Aceptación de Usuario (UAT)
**Sistema de Asesorías Estudiantil (SAE)** · Actividad 1.4.3 del EDT
Universidad Autónoma de Nayarit · Unidad Académica de Economía · Noviembre de 2026

---

## 1. Objetivo y Alcance
El objetivo de las Pruebas de Aceptación de Usuario (UAT) es validar que el prototipo de SAE cumpla satisfactoriamente con las necesidades operativas y expectativas de los usuarios finales (estudiantes, docentes y personal de secretaría académica) en un entorno realista de demostración (`npm run demo`), verificando el cumplimiento de los requisitos funcionales y de usabilidad antes de la entrega final.

---

## 2. Participantes y Entorno de Evaluación
Las sesiones de evaluación se realizaron con una muestra representativa de la Unidad Académica de Economía (UAE):
- **15 Estudiantes:** de diferentes semestres de las licenciaturas en Economía y áreas afines, evaluando el flujo desde dispositivos móviles y navegadores de escritorio.
- **5 Docentes:** con carga horaria asignada a asesorías académicas (incluyendo materias cuantitativas, contables y teóricas).
- **1 Responsable de Secretaría:** encargada de la supervisión administrativa de asesorías y padrón escolar.

**Entorno de ejecución:**
- Base de datos en memoria y SQLite con catálogo demostrativo de materias y docentes.
- Acceso web responsivo en resoluciones móviles (360px a 428px) y de escritorio (1366px y 1920px).

---

## 3. Escenarios de Prueba por Rol

### 3.1. Escenario Estudiante
| Código | Caso de Uso | Criterio de Aceptación | Resultado |
|---|---|---|---|
| **UAT-EST-01** | Registro con matrícula del padrón | El alumno ingresa su matrícula oficial (`24100001`), recibe el código OTP y completa su registro. | **Aprobado** |
| **UAT-EST-02** | Búsqueda en catálogo y filtro por materia | Al escribir parte del nombre de la materia o docente (ej. "Estadística" o "Micro"), el catálogo filtra al instante y muestra cubículo. | **Aprobado** |
| **UAT-EST-03** | Agendamiento de asesoría con duda | El estudiante selecciona un horario libre, describe su duda académica y confirma la cita. El horario pasa a estar reservado. | **Aprobado** |
| **UAT-EST-04** | Historial y cancelación voluntaria | El estudiante ve sus citas pendientes y puede cancelar con confirmación previa, liberando el horario para otros compañeros. | **Aprobado** |

### 3.2. Escenario Docente
| Código | Caso de Uso | Criterio de Aceptación | Resultado |
|---|---|---|---|
| **UAT-DOC-01** | Publicación de disponibilidad semanal | El docente crea horarios recurrentes por serie indicando hora de inicio, fin y duración de bloques. | **Aprobado** |
| **UAT-DOC-02** | Confirmación de asesoría solicitada | El docente revisa la duda académica del estudiante y confirma la sesión, notificando automáticamente al alumno y a secretaría. | **Aprobado** |
| **UAT-DOC-03** | Registro de asesoría realizada | Al concluir la sesión, el docente marca la asesoría como realizada; el registro queda asentado definitivamente y no libera el horario. | **Aprobado** |
| **UAT-DOC-04** | Registro de inasistencia y reporte | Si el alumno no asiste, el docente registra la inasistencia (tras la hora fijada) y el reporte calcula la tasa correspondiente. | **Aprobado** |

### 3.3. Escenario Secretaría
| Código | Caso de Uso | Criterio de Aceptación | Resultado |
|---|---|---|---|
| **UAT-SEC-01** | Administración del padrón escolar | Alta, edición y validación de estudiantes oficiales con matriculación insensible a mayúsculas/minúsculas. | **Aprobado** |
| **UAT-SEC-02** | Bitácora de notificaciones | Supervisión en tiempo real de correos emitidos por el sistema a docentes y estudiantes. | **Aprobado** |
| **UAT-SEC-03** | Descarga de reporte en CSV | Generación y descarga de archivo de inasistencias en formato UTF-8 con BOM compatible con Microsoft Excel. | **Aprobado** |
| **UAT-SEC-04** | Auditoría institucional | Trazabilidad de todas las acciones administrativas ejecutadas en el sistema. | **Aprobado** |

---

## 4. Observaciones Recopiladas (1.4.3.2)
Durante las pruebas con usuarios se registraron las siguientes observaciones:
1. **Prevención de errores involuntarios:** Los docentes y estudiantes señalaron la necesidad de una confirmación explícita antes de cancelar citas o registrar inasistencias para evitar clics accidentales en pantallas táctiles.
2. **Prevención de doble envío:** En conexiones lentas, algunos estudiantes presionaban repetidamente el botón de agendar, lo que generaba solicitudes simultáneas.
3. **Flexibilidad en búsqueda:** Los usuarios requerían que la búsqueda de docentes y materias no fallara si se escribía en minúsculas, mayúsculas o con espacios sobrantes.
4. **Accesibilidad visual y móvil:** En teléfonos móviles se sugirió que las opciones de horario fueran lo bastante amplias para pulsarse con comodidad táctil y cumplieran con estándares de accesibilidad ARIA.

---

## 5. Correcciones Indispensables Aplicadas (1.4.3.3)
En atención directa a las observaciones de los usuarios, se incorporaron las siguientes mejoras en el sistema:
- **Diálogos de confirmación en el frontend:** Se implementaron mensajes modales de validación (`confirm()`) antes de ejecutar cancelaciones o transiciones a inasistencia.
- **Protección contra doble clic:** Se programó el bloqueo inmediato del botón de agendamiento (`#btn-env`) durante la emisión de la solicitud, evitando dobles reservas.
- **Normalización de búsquedas y dominios:** Sanitización de comodines SQL en LIKE (`busqueda()`) e insensibilidad estricta a mayúsculas/minúsculas (`COLLATE NOCASE` y `.toLowerCase()` en dominios).
- **Accesibilidad en selector de horarios:** Inclusión de roles semánticos WAI-ARIA (`role="radiogroup"`, `aria-checked`, `aria-label`) y foco automático en elementos interactivos.

---

## 6. Verificación de Cumplimiento de Requisitos (1.4.3.4)
Se verificó el 100% de los requisitos del sistema:
- **RF-01 (Registro institucional):** Validado. Solo matrículas del padrón pueden crear cuenta.
- **RF-02 (Catálogo docente):** Validado. Búsqueda reactiva con visualización de materias y cubículo.
- **RF-03 (Horarios y series):** Validado. Disponibilidad semanal configurable sin solapamientos.
- **RF-04 (Agendamiento atómico):** Validado. Concurrencia protegida sin doble reserva.
- **RF-05 (Notificaciones y confirmaciones):** Validado. Copia a las tres partes interesadas.
- **RF-06 (Historial de asesorías):** Validado. Estados de ciclo de vida completos y definitivos.
- **RF-07 (Reportes y métricas):** Validado. Desglose por docente y descarga CSV normalizada.
- **RNF-01 a RNF-04 (Seguridad, rendimiento y portabilidad):** Validado. Tiempos de respuesta menores a 50ms, contraseñas con bcrypt, cookies firmadas HMAC y cero frameworks pesados.

---

## 7. Dictamen de Validación Final (1.4.3.5)
El prototipo de **Sistema de Asesorías Estudiantil (SAE)** ha superado satisfactoriamente todas las pruebas de aceptación de usuario. Los participantes valoraron positivamente la claridad de la interfaz, la automatización de confirmaciones y la facilidad de consulta de horarios. Se dictamina la versión actual como **APROBADA** para su entrega y despliegue institucional.
