# Auditoría final de seguridad — Centinela / Sierra Madre

**Fecha:** 4 de diciembre de 2026
**Alcance:** revisión local del código, reglas, pruebas y estado de publicación de la plataforma de Seguridad Industrial Sierra Madre.
**Clasificación honesta:** **validado localmente**. No se modificó producción, no se desplegó y no se publicó nada en esta ronda.

---

## 1. Conclusión ejecutiva

La línea base histórica se conserva y funciona. En esta ronda se corrigieron defectos reales de integración y de reglas, se agregó el módulo aditivo **OPERACIÓN CRÍTICA** y se amplió la cobertura de pruebas:

| Comprobación | Resultado |
|---|---|
| `npm.cmd run check` | **exit 0** |
| `npm.cmd test` | **27/27 suites OK** |
| `npm.cmd run test:rules` | **7/7 suites OK** (Firestore y Storage en emulador) |
| Espejos `docs/` y `public/` | **128/128 archivos con SHA-256 idéntico** |
| Cambios en producción | **ninguno** |
| Publicación / despliegue | **no ejecutados**; requieren autorización expresa |

No quedan bloqueos técnicos internos conocidos para publicar. Los bloqueos restantes son **de autorización y de operación**, no de código.

---

## 2. Método y límites

1. **Auditoría de código local**, no de comportamiento en producción. Se revisaron autenticación, portal, reglas, índices, service worker, formatos históricos y módulos nuevos.
2. **Pruebas con emuladores** de Firestore y Storage, con usuarios sintéticos. No se usaron cuentas QA reales ni se escribieron datos de producción.
3. **Validación autenticada previa** con la sesión real del propietario (23-11-2026), usada solo para verificar lectura y navegación; no se modificaron datos.
4. **Sin servicios de pago**: Storage se descartó por decisión del propietario; no se activó facturación, Functions ni envíos externos.
5. **Límite explícito:** que una prueba unitaria pase no demuestra por sí sola el funcionamiento en producción. La distinción se mantiene en todo el informe.

---

## 3. Defectos reales corregidos en esta ronda

| ID | Área | Síntoma / riesgo | Corrección | Evidencia |
|---|---|---|---|---|
| A-01 | `cloud-portal.js` | La deduplicación de hallazgos podía leer una colección dentro de una transacción, lo que Firestore rechaza o vuelve inconsistente | Búsqueda previa fuera de la transacción e ID determinista por contenido | `test-cloud-portal.mjs` |
| A-02 | `cloud-live.js` | Los watchers podían mostrar registros fuera de `allowedUnitIds` / `allowedUnits` | Filtro de unidad aplicado antes de publicar datos en la vista | Suite de reglas y portal |
| A-03 | `safety-ops-core.js` | Los IDs incluían una secuencia en memoria; al recargar o reintentar cambiaban y rompían el dedupe | `shortId()` determinista basado en contenido | `test-safety-ops-core.mjs` |
| A-04 | `safety-ops-ui.js` | Una reincidencia confirmada o descartada podía reaparecer como sospechosa | Se persisten las decisiones y se excluyen del cálculo las ya decididas | `test-safety-ops-ui.mjs` |
| A-05 | Alertas | No existía soporte para recordar qué alertas había leído cada cuenta | Colección `opsAlertReads` con lectura/escritura solo del propio UID | `test-safety-ops-rules.mjs` |
| A-06 | `firestore.rules` | La actualización de un registro operativo exigía propiedad incluso al administrador | `opsWrite()` permite al administrador actualizar sin cambiar propietario ni revisión | Suite de reglas |
| A-07 | `firestore.rules` | El enum de `auditTrail` no admitía `recurrenceConfirmations` y bloqueaba la auditoría de confirmaciones | Enum ampliado; colecciones desconocidas siguen denegadas | `test-safety-ops-rules.mjs` |
| A-08 | Alertas de capacitación | Una capacitación vencida se etiquetaba como documento vencido | Tipos separados `capacitacionVencida` / `capacitacionPorVencer` | Suite de núcleo |
| A-09 | Alertas operativas | Faltaban alertas de hallazgo crítico, acción asignada, solicitud de verificación y supervisión atrasada | `buildAlerts()` cubre los tipos definidos, incluidas vigencias de documentos y capacitaciones | Escenarios sintéticos A–E |

También se corrigieron dos defectos de **pruebas**, sin debilitar aserciones:

- `test-all-forms.mjs` y `test-operational-forms.mjs` usaban una fecha fija de noviembre; al cambiar el mes la lista de formatos se filtraba y fallaba sin defecto real. Ahora usan la fecha de ejecución.
- `test-cloud-session-ui.mjs` comparaba dos `Date` de `serverTimestamp()` por identidad; se cambió por aserciones de contenido y tipo, manteniendo la verificación de que se usa `serverTimestamp`.

---

## 4. Postura de seguridad

### 4.1 Autorización en capas

- **Firestore es la autoridad final.** `/api/ops` y el modo local son adaptadores, no la última barrera.
- Las cinco colecciones operativas nuevas usan `opsRead()` / `opsWrite()`; la confirmación de reincidencias usa las mismas reglas; `opsAlertReads` solo permite el propio UID.
- Los permisos nuevos **no heredan** valores por defecto. `ops_critical` y los permisos `edit_*`/`nom_*`/`training_*` requieren concesión explícita.
- Ninguna regla concede permisos a cuentas reales. **No se modificó ningún perfil real.**
- El permiso `ops_critical` no existe todavía en los perfiles reales; solo el administrador puede operar hasta que se conceda deliberadamente.

### 4.2 Integridad y trazabilidad

- Los registros operativos son **inmutables en su borrado**: `allow delete: if false`.
- Cada escritura crea una entrada en `auditTrail` con actor, evento, colección, ID, antes/después y fecha de servidor.
- La actualización exige `revision = revision anterior + 1`, evita pérdidas por edición concurrente y conserva `ownerAccountId`, `createdBy` y `createdAt`.
- La verificación de controles e incidentes exige **constancia documentada**; no se generan firmas electrónicas simuladas.

### 4.3 Datos sensibles

- `safety-ops-core.js` separa campos médicos/personales del registro principal y solo deja una referencia restringida.
- Los exportadores aplican redacción y no reproducen datos sensibles.
- El portal y las pruebas no exponen correos, UID ni permisos a cuentas no autorizadas más allá de lo que ya permitían las reglas históricas.

### 4.4 Almacenamiento

- **Storage no es dependencia.** El bucket no existe y Firebase respondió `403 accountDisabled`; el propietario descartó facturación.
- No se activó Storage, Functions ni ningún servicio de pago.

---

## 5. Evidencia de validación local

| Evidencia | Valor |
|---|---|
| Rama de trabajo | `fase1-validada-2026-11-17` |
| HEAD local | `5e7d713b006347a03301581d5c3c36df9f4e3e52` |
| `public-pages/main` | `5e7d713b006347a03301581d5c3c36df9f4e3e52` (igual a HEAD antes de esta ronda) |
| `origin/main` | `76ef8c864c02bf30488a3493e1e379b6210eb262` (intacto) |
| Site en vivo | `https://vicozero.github.io/` con caché **v17**; los módulos nuevos aún no están publicados |
| Módulos nuevos | `safety-ops-core.js`, `safety-ops-export.js`, `safety-ops-ui.js` |
| Service worker local | `sm-seguridad-v18`, con los tres módulos en `APP_SHELL` |
| Suite principal | 27 suites, todas en verde |
| Suite de reglas | 7 suites, todas en verde |
| Espejos | 128/128 SHA-256 iguales |

Los detalles completos, incluyendo nombres de suites y comandos, están en `REPORTE_PRUEBAS_INTEGRALES.md`.

---

## 6. Riesgos residuales y bloqueos

| Prioridad | Riesgo / bloqueo | Estado | Mitigación |
|---|---|---|---|
| P0 | Reglas e índices nuevos **no desplegados** en producción | Bloqueado por autorización | Desplegar solo tras aprobación; verificar compilación y reglas negativas |
| P0 | Módulos nuevos no están en el sitio en vivo | Pendiente de publicación | Push fast-forward a `public-pages/main` y verificación posterior |
| P1 | `ops_critical` no está concedido a usuarios no administradores | Decisión operativa | Conceder manualmente, cuenta por cuenta, con registro |
| P1 | GMAO es solo un adaptador preparado | Limitación declarada | No simula sincronización; requiere proveedor y credenciales autorizadas |
| P1 | Sin notificaciones externas (correo/push) | Limitación declarada | Las alertas son internas y persistentes; no se promete envío |
| P2 | Service worker cachea shell, no escrituras | Limitación de diseño | `/api/` se excluye; no hay sincronización offline implícita |
| P2 | Pruebas en emulador no sustituyen validación en navegador real | Limitación metodológica | Repetir el recorrido autenticado después de publicar |

---

## 7. Estado por entorno

| Entorno | Estado de los módulos nuevos | Qué se validó |
|---|---|---|
| **Local** | Implementados | Código, reglas, UI, PDF/Excel, pruebas y espejos |
| **Staging** | No existe un staging formal | No se declara validación en staging |
| **Producción** | **No publicados** | Solo la versión histórica v17; sin cambios en esta ronda |

---

## 8. Autorización requerida

Para convertir este resultado local en una publicación real se requiere autorización expresa del propietario. El procedimiento, las verificaciones y la reversión están en `PLAN_PUBLICACION_SEGURA.md`.

**No se hará push, deploy, cambio de reglas, cambio de índices ni modificación de permisos reales sin esa autorización.**
