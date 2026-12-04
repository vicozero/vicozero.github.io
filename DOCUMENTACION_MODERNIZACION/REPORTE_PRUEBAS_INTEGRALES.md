# Reporte de pruebas integrales

**Fecha de ejecución:** 4 de diciembre de 2026
**Entorno:** Windows, Node.js v24.15.0, Firebase Emulator Suite, Java JBR (`C:\Program Files\Android\Android Studio\jbr`).
**Clasificación:** **validación local**. No se ejecutaron pruebas contra producción.

---

## 1. Resumen de comandos

| Comando | Resultado | Evidencia |
|---|---|---|
| `npm.cmd run check` | **exit 0** | Sintaxis de todos los módulos, `sw.js`, importadores y pruebas |
| `npm.cmd test` | **exit 0**, 27/27 suites | DOM, PDF, PWA, portal, reglas, formatos y módulos nuevos |
| `npm.cmd run test:rules` | **exit 0**, 7/7 suites | Emuladores Firestore y Storage |
| `npm.cmd run sync` | **exit 0** | 61 archivos web → 128 copias en `docs/` y `public/` |
| Verificación SHA-256 | **128/128 iguales** | Sin discrepancias entre raíz, `docs/` y `public/` |
| `node --check safety-ops-*.js` | **exit 0** | Núcleo, UI y exportadores |

---

## 2. Suites de `npm.cmd test` (27/27)

| # | Suite | Área | Resultado |
|---|---|---|---|
| 1 | `test-admin-users-ui.mjs` | Administración de usuarios | PASS |
| 2 | `test-advanced-core.mjs` | Núcleo avanzado, KPIs, auditoría | PASS |
| 3 | `test-advanced-navigation-conflict.mjs` | Navegación avanzada vs. histórica | PASS |
| 4 | `test-advanced-pdf.mjs` | PDF avanzado | PASS |
| 5 | `test-advanced-ui.mjs` | UI avanzada | PASS |
| 6 | `test-advanced-ui-auth-gate.mjs` | Puerta `sm:auth` sin `/api/` | PASS |
| 7 | `test-all-forms.mjs` | 17 formatos históricos | PASS |
| 8 | `test-auth-theme.mjs` | Autenticación y tema | PASS |
| 9 | `test-backup-page.mjs` | Página de respaldo | PASS |
| 10 | `test-cloud-session-ui.mjs` | Sesiones y transferencia administrativa | PASS |
| 11 | `test-departments.mjs` | Catálogo de departamentos | PASS |
| 12 | `test-dom.mjs` | Shell y DOM | PASS |
| 13 | `test-migration-backup.mjs` | Respaldo de migración | PASS |
| 14 | `test-normative-library.mjs` | Biblioteca normativa | PASS |
| 15 | `test-operational-forms.mjs` | VEO / INC / TRN | PASS |
| 16 | `test-operational-pdf.mjs` | PDF operativo | PASS |
| 17 | `test-page-shell.mjs` | Portada y accesibilidad | PASS |
| 18 | `test-pwa.mjs` | PWA, caché v18, sin API en caché | PASS |
| 19 | `test-regulatory-training.mjs` | Cumplimiento y capacitación | PASS |
| 20 | `test-safety-ops-core.mjs` | **Nuevo:** núcleo de operación crítica | PASS |
| 21 | `test-safety-ops-export.mjs` | **Nuevo:** 7 PDF y Excel | PASS |
| 22 | `test-safety-ops-ui.mjs` | **Nuevo:** 6 vistas aditivas | PASS |
| 23 | `test-session-clock.mjs` | Reloj de sesión | PASS |
| 24 | `test-training-suite.mjs` | Suite de capacitación | PASS |
| 25 | `test-ui-accounts.mjs` | Cuentas e interfaz | PASS |
| 26 | `test-workspace.mjs` | Espacio de trabajo y KPI | PASS |
| 27 | `test-workspace-linking.mjs` | Vinculación de registros | PASS |

---

## 3. Suites de `npm.cmd run test:rules` (7/7)

| # | Suite | Cobertura | Resultado |
|---|---|---|---|
| 1 | `test-firestore-rules.mjs` | Reglas históricas, perfiles, unidades, auditoría, Storage | PASS |
| 2 | `test-cloud-portal.mjs` | Portal real contra emulador, `/api/ops`, conflictos, permisos | PASS |
| 3 | `test-departments-portal.mjs` | Departamentos en portal | PASS |
| 4 | `test-phase1-admin-report-security.mjs` | Reporte administrativo y seguridad | PASS |
| 5 | `test-phase1-storage.mjs` | Reglas de Storage (emulador) | PASS |
| 6 | `test-safety-ops-rules.mjs` | **Nuevo:** 7 colecciones operativas | PASS |
| 7 | `test-suite-store.mjs` | Persistencia de la suite | PASS |

> Los mensajes `PERMISSION_DENIED` que imprime el emulador durante `test:rules` son **esperados**: corresponden a las aserciones negativas (`assertFails`). El proceso termina con código 0 y cada suite reporta `OK`.

---

## 4. Detalle de las suites nuevas

### 4.1 `test-safety-ops-core.mjs`

Verifica, con datos sintéticos y sin red:

- 14 categorías de control crítico y sus checklists.
- Creación, escalamiento y verificación documentada de controles.
- Incidentes: 6 tipos, separación de datos sensibles, 5 porqués, árbol causal, acciones y eficacia.
- Permisos de trabajo: borrador, revisión, autorización por personal competente, suspensión, vencimiento y cierre.
- Contratistas y alertas de vigencias.
- Reincidencias: ventana de 90 días, similitud mínima 0.6, estado `Sospechosa` y confirmación humana.
- Adaptador GMAO en estado `preparado`, sin sincronización simulada.
- 14 KPI, 8 gráficos y 12 tipos de alerta.
- Escenarios sintéticos **A–E** completos.

### 4.2 `test-safety-ops-ui.mjs`

Verifica con JSDOM:

- Sin sesión (`sm:auth` ausente) **no** se llama a `/api/`.
- Con sesión se carga `GET /api/ops` una vez.
- Seis vistas: `opsControls`, `opsIncidents`, `opsPermits`, `opsContractors`, `opsAlerts`, `opsDashboard`.
- Solo una vista visible a la vez; sin errores de consola.
- Control incumplido → alerta visible → verificación documentada → cierre.
- Incidente sin datos médicos en el registro principal, con 5 porqués.
- Permiso de trabajo sin autorizadores por defecto.
- Tablero con 14 KPI y 8 gráficos.

### 4.3 `test-safety-ops-export.mjs`

Verifica con `pdf-lib` real:

- 7 PDF tamaño carta válidos: controles críticos, incidente, permiso autorizado, permiso suspendido, permiso vencido, ejecutivo y contratistas.
- Cabecera `%PDF-`, contenido legible y 14 fórmulas KPI en el ejecutivo.
- Redacción de datos sensibles.
- Excel con 5 hojas: controles críticos, incidentes, permisos, contratistas y alertas.

### 4.4 `test-safety-ops-rules.mjs`

Verifica contra el emulador de Firestore, con usuarios sintéticos administrador, operador con `ops_critical` y operador limitado:

- `criticalControls`, `incidents`, `workPermits`, `contractors`, `maintenanceHandoffs`: alta y actualización permitidas solo con permiso explícito, unidad válida y revisión correcta.
- Lectura por propietario/unidad; listado restringido a `canViewAll()` o administrador.
- Borrado denegado en todas las colecciones operativas.
- `recurrenceConfirmations`: confirmación humana persistida, sin borrado.
- `opsAlertReads`: solo el propio UID puede leer y escribir su estado.
- `auditTrail`: enum ampliado y colección desconocida denegada.

---

## 5. Correcciones de pruebas sin pérdida de cobertura

| Prueba | Problema | Corrección | ¿Se debilitó? |
|---|---|---|---|
| `test-all-forms.mjs` | Fecha fija de noviembre; el filtro mensual ocultaba formatos al cambiar de mes | Fecha de ejecución | No |
| `test-operational-forms.mjs` | Misma dependencia de calendario | Fecha de ejecución | No |
| `test-cloud-session-ui.mjs` | Comparación por identidad de dos `Date` generados por `serverTimestamp()` | Se verifica UID y que el valor sea `Date` | No; se conserva la intención |
| `test-pwa.mjs` | Esperaba caché v17 | Se actualizó a v18 y se añadieron los tres módulos nuevos | No; se amplió |

No se eliminaron aserciones de seguridad ni se desactivaron suites para obtener un resultado positivo.

---

## 6. Advertencias conocidas y no bloqueantes

1. **`MODULE_TYPELESS_PACKAGE_JSON`**: Node avisa que algunos `.js` con sintaxis ESM se reinterpretan. Es una advertencia de rendimiento, no un fallo; no se cambió `package.json` para no alterar el arranque del navegador.
2. **Mensajes `PERMISSION_DENIED` del emulador**: son parte de las pruebas negativas.
3. **Service worker**: la caché es estática. `/api/` se excluye y no existe sincronización offline implícita; esto es una limitación documentada, no un defecto oculto.

---

## 7. Qué no cubren estas pruebas

- No sustituyen una prueba en navegador real contra producción.
- No validan reglas e índices desplegados, porque **no se desplegaron** en esta ronda.
- No validan envío de correo/push, porque no están activos.
- No validan sincronización GMAO, porque es un adaptador sin proveedor autorizado.
- No validan permisos reales de terceros: `ops_critical` no se concedió a ninguna cuenta real.

---

## 8. Conclusión

**Validado localmente:** código, reglas, UI, exportaciones y espejos.
**No validado en staging:** no existe un staging formal.
**No validado en producción:** los módulos nuevos no se publicaron.

La siguiente validación obligatoria es el recorrido autenticado posterior a la publicación, descrito en `PLAN_PUBLICACION_SEGURA.md`.
