# Propuestas: panel de administración, tickets de soporte y almazaras

Puntos 13 a 16 de la lista de pruebas (15/12/2026). Son propuestas para decidir más adelante; no hay nada programado.

**Punto de partida (lo que ya existe):**
- El rol `superadmin` y el campo `is_blocked` en los usuarios. Ninguna pantalla ni ruta los usa.
- Los registros de Railway (`logger.info/warn/error`, sin datos personales).
- Los paneles de Supabase (base de datos, usuarios, almacenamiento) y de Railway (despliegues, logs).
- Las tablas de envíos a la Junta (`cue_envios`, `cue_partes`), con su estado y los errores que devuelve la Junta.

---

## 1. Panel de administración (punto 13)

### Qué tiene que dejar ver y hacer

| Área | Ver | Hacer |
|---|---|---|
| Cuentas | Altas por día, último acceso, rol, fincas y explotaciones de cada uno | Bloquear o desbloquear, cambiar el rol, borrar a petición del usuario |
| Errores | Errores de la app y del servidor agrupados, con la pantalla y la versión | Marcarlos como resueltos |
| Junta | Envíos rechazados por código de error, explotaciones sin conectar, permisos de productor caducados | Reintentar un envío concreto (uno, nunca en bucle) |
| Lectura de tickets e IA | Cuántas lecturas y consultas a la IA se hacen por usuario y día, y cuánto tardan | Ajustar los topes por usuario |
| Soporte | Los tickets de soporte (sección 2) | Responder y cerrarlos |
| Salud | Si el servidor, el OCR y Gemini responden | — |

### Opciones

| Opción | Qué es | A favor | En contra |
|---|---|---|---|
| **A. Herramientas existentes + Sentry** | Paneles de Supabase y Railway, más Sentry para los errores de la app y del servidor | Casi sin programar; Sentry gratis hasta 5.000 errores al mes; en días está listo | Repartido en tres sitios; para bloquear o cambiar un rol hay que tocar la base de datos a mano |
| **B. Web aparte, `admin.campolivo.es`** | Web pequeña (por ejemplo con Expo web o React) que solo puede usar un `superadmin`, sobre rutas `/api/admin/*` | Todo junto y a medida; las acciones quedan registradas | Hay que programarla y mantenerla; es otra cosa que proteger |
| **C. Dentro de la app** | Pantallas ocultas para el `superadmin` | Reutiliza lo que ya hay | Mezcla administración con la app del agricultor; un fallo de permisos expone datos de todos; más pesada en el móvil |

### Recomendación

**A ya, y B por partes cuando haya usuarios reales.** La C no la haría.

- **Fase 1 (antes de abrir al público, unos 2 días):**
  - Sentry en la app y en el servidor, sin datos personales: se quitan correos, NIF y tokens antes de enviar;
  - un aviso por correo si el servidor deja de responder (el monitor de Railway o uno gratuito tipo UptimeRobot);
  - consultas SQL guardadas en Supabase para «envíos rechazados», «altas de la semana» y «uso de IA y OCR».
- **Fase 2 (con los primeros usuarios, 1 o 2 semanas):** rutas `/api/admin/*` protegidas con `superadmin` y con doble factor obligatorio, y la web `admin.campolivo.es` con:
  - cuentas (ver, bloquear, cambiar el rol);
  - envíos a la Junta rechazados;
  - tickets de soporte.
- **Fase 3:** métricas de uso y topes por usuario.

### Seguridad (requisitos de la fase 2)

- Solo `superadmin`, con doble factor (está en la lista de pendientes de seguridad) y sesión corta.
- Cada acción (bloquear, cambiar el rol, reintentar) queda en una tabla `admin_registro`: quién, qué, cuándo y sobre quién.
- El panel no muestra NIF completos ni fotos de tickets salvo que haga falta para un caso concreto.
- No hay acción de «entrar como el usuario».

---

## 2. Tickets de soporte (punto 14)

### Opciones

| Opción | A favor | En contra |
|---|---|---|
| **A. Formulario en la app** («Ayuda → Escríbenos») que guarda en `soporte_tickets` y te avisa por correo | El agricultor no sale de la app; se adjunta solo la versión, el móvil y la pantalla; las respuestas salen en la propia app | Hay que hacer una pantalla y el panel para responder |
| **B. Servicio externo** (Crisp, Freshdesk, Zendesk; todos tienen planes gratis o baratos) | Bandeja de entrada, respuestas por correo y chat ya hechos | Los datos del agricultor van a otra empresa (contrato de encargado del tratamiento); otra herramienta más |
| **C. Formulario en la web de Omeya Labs** | Rápido si la web ya existe | El agricultor sale de la app y no se sabe desde qué pantalla escribe; para quien no se maneja bien es un paso más |

### Recomendación: A, en dos pasos

1. **Ya está hecho lo mínimo:** en «Ayuda» hay un botón que abre un correo a `team.omeyalabs@gmail.com`.
2. **Formulario en la app:**
   - tipo («algo no funciona», «me falta algo», «una duda»), texto y una foto opcional (una captura);
   - se adjuntan solos la versión de la app, el modelo del móvil, la pantalla de origen y la finca, nunca datos del cuaderno;
   - estado: abierto, respondido o cerrado;
   - el agricultor ve las respuestas en «Ayuda → Mis consultas»;
   - te llega un correo con cada ticket nuevo, y se responde desde el panel (fase 2 de la sección 1).

   Unos 3 o 4 días.

**Tabla propuesta:** `soporte_tickets` (id, user_id, tipo, texto, foto_url, contexto jsonb, estado, created_at) y `soporte_mensajes` (ticket_id, autor, texto, created_at), con RLS: cada usuario ve solo los suyos y el `superadmin`, todos.

**Atajo útil:** si una anotación la rechaza la Junta con un error que no se entiende, un botón «Pedir ayuda con esto» abre el ticket con el error ya puesto.

---

## 3. Almazaras (puntos 15 y 16)

Solo tiene sentido con una almazara que quiera colaborar. Mi propuesta es empezar por **una almazara piloto**.

### Lo que más valor da: la integración (punto 16)

Que la almazara nos mande las **entregas** (fecha, kg, rendimiento, nº de albarán y parcela) en vez de leer la foto del ticket.

- **Se acaban los errores de lectura**, que hoy son el punto débil de los tickets.
- La venta y la cosecha del cuaderno se rellenan solas, con el mismo flujo que ya existe para los tickets: el agricultor solo confirma.
- Más adelante, también las **liquidaciones** (precio y total), para la rentabilidad.

**Cómo, de más fácil a más trabajado:**
1. **Un fichero** (CSV o Excel) que la almazara exporta de su programa y sube a un panel suyo, o nos manda. Vale para casi cualquier programa de báscula.
2. **Una API** de Campolivo a la que el programa de la almazara envía cada entrega. Requiere que su proveedor de software la programe.
3. **Leer de su sistema**, si su proveedor tiene API. Depende del proveedor.

Empezaría por la 1. Antes hay que saber qué programa usa la almazara piloto.

### Avisos de la almazara (punto 15)

La almazara publica avisos a sus socios: horario de recepción, cierre de báscula, días festivos, precios orientativos, recordatorios de documentación. Al agricultor le llegan como notificación en la app y en una lista dentro de la finca.

- **Necesita:**
  - un rol nuevo, «almazara», con su propio acceso, sin ver los cuadernos;
  - que el agricultor elija a qué almazara lleva su aceituna;
  - notificaciones push, que hacen falta para la app publicada.
- Unos 4 o 5 días cuando la integración esté encaminada.

### Requisitos legales antes de empezar

- **Consentimiento del agricultor:** que la almazara nos pase sus entregas lo tiene que aceptar él, en la app, y lo puede quitar.
- **Contrato con la almazara:** quién es responsable de qué datos y para qué se usan.
- Lo que la almazara ve de Campolivo: solo lo que el agricultor le autorice; por defecto, nada del cuaderno.

### Orden propuesto

1. Hablar con una almazara: si le interesa y qué programa usa.
2. Importar las entregas desde un fichero.
3. Avisos.
4. Liquidaciones.

---

## Resumen del orden

| Cuándo | Qué |
|---|---|
| Antes de abrir al público | Panel fase 1 (Sentry, avisos, consultas guardadas) y formulario de soporte en la app |
| Con los primeros usuarios | Panel fase 2 (web de administración con doble factor) |
| Cuando haya una almazara interesada | Importar sus entregas desde un fichero; después, avisos y liquidaciones |

**Decisiones pendientes:**
1. Si usamos Sentry (u otro servicio de errores) o algo propio.
2. Si los tickets de soporte se quedan en la app o van a un servicio externo.
3. Qué almazara podría ser la piloto.
