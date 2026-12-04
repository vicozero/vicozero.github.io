# Matriz de módulos y estados

**Fecha:** 4 de diciembre de 2026
**Criterio:** inventario aditivo. Nada de lo histórico se eliminó ni se sustituyó.

---

## 1. Leyenda de estados

| Estado | Significado |
|---|---|
| **Implementado** | El código existe y pasa `node --check` |
| **Probado local** | Tiene suite automatizada en verde |
| **Validado en navegador** | Se recorrió con la sesión real del propietario (solo lectura) |
| **Publicado** | Está en `public-pages/main` y en el sitio en vivo |
| **Pendiente de autorización** | Listo localmente, sin publicar ni desplegar |

> Un módulo puede estar **probado local** y **no publicado**. Es el caso de todo el bloque de operación crítica.

---

## 2. Módulos históricos conservados

| Módulo / archivo | Función | Estado actual |
|---|---|---|
| `index.html`, `app.js` | Shell, navegación y portada | Implementado · validado en navegador · publicado |
| `formats.js` | 17 formatos históricos | Implementado · probado local · validado en navegador · publicado |
| `supervisor.js` | Navegación, programa mensual, equipo | Implementado · probado local · publicado |
| `workspace.js` | Espacio de trabajo, registros y vínculos | Implementado · probado local · publicado |
| `progress-core.js` | Avances y métricas KPI 1 / KPI 2 | Implementado · probado local · publicado |
| `report-pdf.js`, `workspace-pdf.js` | PDF históricos | Implementado · probado local · publicado |
| `accounts-ui.js` | Usuarios, permisos y asignaciones | Implementado · probado local · validado en navegador · publicado |
| `departments.js`, `departments-ui.js` | Catálogo de departamentos e IDs | Implementado · probado local · publicado |
| `normative-library.js`, `library-page.js` | Biblioteca normativa | Implementado · probado local · publicado |
| `regulatory-core.js`, `training-core.js`, `training-suite.js` | Cumplimiento y capacitación | Implementado · probado local · publicado |
| `advanced-core.js`, `advanced-pdf.js`, `advanced-ui.js` | Gestión avanzada (Fases 3–9) | Implementado · probado local · publicado |
| `cloud-portal.js`, `cloud-live.js`, `cloud-sessions.js`, `firebase-auth.js` | Portal, sesión y Firestore | Implementado · probado local · publicado |
| `firestore.rules`, `firestore.indexes.json` | Autoridad de acceso y consultas | Reglas históricas publicadas; **ampliación nueva sin desplegar** |
| `sw.js`, `manifest.webmanifest` | PWA | Publicado en v17; **v18 local sin publicar** |

**No se eliminaron módulos, registros históricos, fotografías ni documentos.**

---

## 3. Módulos nuevos de operación crítica

| Archivo | Contenido | Estado | Evidencia |
|---|---|---|---|
| `safety-ops-core.js` | Núcleo puro: 14 categorías, controles, incidentes, permisos, contratistas, reincidencias, GMAO, 14 KPI, 8 gráficos, 12 tipos de alerta, Excel | Implementado · probado local | `test-safety-ops-core.mjs` |
| `safety-ops-ui.js` | 6 vistas aditivas, formularios, alertas, tablero, navegación `OPERACIÓN CRÍTICA` | Implementado · probado local | `test-safety-ops-ui.mjs` |
| `safety-ops-export.js` | 7 PDF carta, Excel de 5 hojas, redacción de datos sensibles | Implementado · probado local | `test-safety-ops-export.mjs` |
| `test-safety-ops-rules.mjs` | Reglas de las 7 colecciones nuevas | Probado local en emulador | `npm.cmd run test:rules` |

### 3.1 Vistas nuevas

| Vista | Qué permite |
|---|---|
| `opsControls` | Controles críticos por categoría, checklist, evidencias, alerta por incumplimiento y verificación documentada |
| `opsIncidents` | Incidentes y casi accidentes, datos sensibles separados, 5 porqués, árbol causal, acciones y eficacia |
| `opsPermits` | Permisos de trabajo con revisión, autorización por personal competente, suspensión, vencimiento y cierre |
| `opsContractors` | Contratistas, documentos, capacitaciones y vigencias |
| `opsAlerts` | Alertas reales con prioridad, destinatario y estado de lectura |
| `opsDashboard` | 14 KPI y 8 gráficos calculados con los datos del servicio |

### 3.2 Límites deliberados

- No genera firmas electrónicas simuladas; usa **constancias de revisión**.
- Las reincidencias se marcan como `Sospechosa` y **requieren confirmación humana**.
- GMAO es un **adaptador preparado**; no simula sincronización.
- No hay notificaciones externas por correo o push.
- No se usan datos simulados en la interfaz: todo proviene de `/api/ops`.

---

## 4. Colecciones de datos

### 4.1 Colecciones operativas nuevas

| Colección | Uso | Lectura | Escritura | Borrado |
|---|---|---|---|---|
| `criticalControls` | Controles críticos | `opsRead()` | `opsWrite()` + `ops_critical` o administrador | Denegado |
| `incidents` | Incidentes y casi accidentes | `opsRead()` | `opsWrite()` | Denegado |
| `workPermits` | Permisos de trabajo | `opsRead()` | `opsWrite()` | Denegado |
| `contractors` | Contratistas y vigencias | `opsRead()` | `opsWrite()` | Denegado |
| `maintenanceHandoffs` | Entregas a mantenimiento | `opsRead()` | `opsWrite()` | Denegado |
| `recurrenceConfirmations` | Confirmación humana de reincidencias | `opsRead()` | `opsWrite()` | Denegado |
| `opsAlertReads/{uid}` | Alertas leídas por cuenta | Solo el propio UID o administrador | Solo el propio UID | Denegado |

`opsRead()` exige miembro activo de la suite, unidad permitida y ser propietario/asignado o tener `view_all`.
`opsWrite()` exige además `ops_critical` explícito, salvo administrador.

### 4.2 Colecciones históricas relacionadas

`reports`, `actions`, `plans`, `findings`, `inspectionTemplates`, `advanceAlerts`, `auditTrail`, `profiles`, `departments`, `migrationBackups`.

La nueva funcionalidad **lee** hallazgos, acciones, planes y formatos históricos para KPIs y alertas; no los reescribe ni los migra.

### 4.3 Índices

Se agregaron índices para:

- `criticalControls`: departamento + estado + fecha.
- `incidents`: departamento + estado + fecha.
- `workPermits`: departamento + estado + vigencia.
- `contractors`: departamento + estado + fecha.

Los índices de `findings`, `advanceAlerts` y `auditTrail` ya existían. La lista completa está en `firestore.indexes.json`.

---

## 5. Flujos operativos

| Flujo | Entrada | Regla de negocio | Salida |
|---|---|---|---|
| Control crítico | Checklist por categoría | Si `No cumple`, se escala y exige verificación documentada | Registro cerrado + alerta + auditoría |
| Incidente | Reporte del evento | Datos médicos separados; 5 porqués y árbol causal; acciones con eficacia verificada | Investigación y cierre |
| Permiso de trabajo | Actividad y peligros | Autorización solo por personal competente designado; revisión documentada | Permiso autorizado, suspendido, vencido o cerrado |
| Contratista | Expediente y vigencias | Alertas por documentos o capacitaciones próximos a vencer | Alerta interna |
| Reincidencia | Dos registros similares en 90 días | Similitud ≥ 0.6; estado `Sospechosa`; confirmación humana | Confirmada o descartada |
| Alerta | Cálculo del núcleo | Deduplicación por `dedupeKey`; persistencia de lectura por cuenta | Alerta visible y marcada como leída |
| Tablero | Datos reales del servicio | 14 KPI y 8 gráficos; sin valores inventados | Vista ejecutiva |

---

## 6. Integración con la aplicación

| Punto | Cambio |
|---|---|
| `index.html` | Carga de los tres scripts nuevos |
| `firebase-auth.js` | Carga dinámica, puerta `sm:auth`, modo local de `/api/ops` |
| `cloud-portal.js` | Ruta `/api/ops` en la nube, GET agregado y POST por colección |
| `cloud-live.js` | Watchers con alcance de unidad |
| `firestore.rules` | 7 colecciones y enum de auditoría |
| `firestore.indexes.json` | 4 índices nuevos |
| `sw.js` | Caché `sm-seguridad-v18` con los tres módulos |
| `package.json` | `check`, `test` y `test:rules` incluyen las suites nuevas |
| `sync-copies.mjs` | Los tres módulos se copian a `docs/` y `public/` |

---

## 7. Pendientes reales

| Pendiente | Tipo | No se hizo porque |
|---|---|---|
| Publicar commit y push a `public-pages/main` | Publicación | Requiere autorización expresa |
| Desplegar reglas e índices nuevos | Infraestructura | Requiere autorización expresa |
| Conceder `ops_critical` a usuarios no administradores | Operación | Requiere decisión y registro del propietario |
| Validar en navegador real después de publicar | Validación | Depende de la publicación |
| Integración GMAO real | Externa | Falta proveedor y credenciales autorizadas |
| Notificaciones externas | Externa | No se contrataron servicios ni se activó envío |

---

## 8. Estado global

| Dimensión | Estado |
|---|---|
| Código | Completo y probado localmente |
| Reglas | Completas y probadas en emulador; **no desplegadas** |
| UI | Completa y probada en JSDOM; **no publicada** |
| Exportaciones | Completas y probadas; **no publicadas** |
| Producción | Sin cambios en esta ronda |
| Autorización | **Pendiente para publicar** |
