# Validación de Firebase y permisos

**Fecha:** 4 de diciembre de 2026
**Proyecto:** `sierra-madre-seguridad`
**Firestore:** base `nam5`
**Storage:** sin bucket; `403 accountDisabled`; descartado por decisión del propietario
**Clasificación:** reglas y permisos **validados en emulador**; **no desplegados** en producción en esta ronda.

---

## 1. Identidad y sesión real del propietario

La validación navegada autenticada se realizó el **23-11-2026** con la cuenta real del propietario, sin cuentas QA ni simulación:

| Dato | Valor observado |
|---|---|
| UID | `Kgwk4gK0yxYJQMZZaggIyl2xtnh2` |
| Correo | `vicozero559@gmail.com` |
| Rol | `admin` |
| Estado | `active: true` |
| Permisos | 15/15 en `true` |
| Pantalla de acceso | oculta |
| `body.dataset.role` | `admin` |

Alcance de esa sesión: verificación de lectura y navegación. **No se modificaron datos, permisos ni contraseñas.**

---

## 2. Modelo de autorización

### 2.1 Capas

1. **Firebase Auth** identifica al usuario.
2. **`profiles/{uid}`** define rol, estado, unidad y permisos.
3. **`firestore.rules`** es la autoridad final; el portal y el modo local no pueden saltarse las reglas.
4. **La interfaz** oculta acciones no permitidas, pero no es una barrera de seguridad.

### 2.2 Funciones de reglas relevantes

| Función | Qué exige |
|---|---|
| `administrator()` | Encargado principal o perfil administrativo activo |
| `activeOperator()` | Perfil activo con rol `member`, `operator` o `supervisor` |
| `suiteMember()` | Perfil activo para las colecciones de la suite |
| `allowedUnit(data)` | Unidad/departamento dentro de `allowedUnits` / `allowedUnitIds` |
| `canViewAll()` | Permiso explícito `view_all` |
| `owns(data)` | `ownerAccountId` o `assignedAccountId` igual al UID |
| `opsRead(data)` | Administrador o miembro de suite con unidad permitida y propietario o `view_all` |
| `opsWrite(old,new)` | `ops_critical` explícito o administrador, unidad válida, propietario conservado y revisión incrementada |

### 2.3 Permisos nuevos

- `ops_critical` **no existe por defecto** en ningún rol.
- No se hereda de `canEdit()`; se exige con `suitePermission('ops_critical')`.
- La interfaz de usuarios ya incluye la casilla **«Operación crítica: operar registros»**. Al abrir un usuario nuevo aparece **desmarcada**.
- En producción actual la casilla todavía no está publicada; hasta publicar, la concesión requiere edición manual del perfil o un cambio autorizado.
- **No se concedió `ops_critical` a ninguna cuenta real.**

---

## 3. Matriz de acceso a las colecciones nuevas

| Colección | Administrador | Miembro con `ops_critical` | Miembro sin `ops_critical` | Cuenta inactiva |
|---|---|---|---|---|
| `criticalControls` | Leer / escribir | Leer propia o de su unidad / escribir | Solo lectura si es propietario o tiene `view_all` | Sin acceso |
| `incidents` | Leer / escribir | Leer propia o de su unidad / escribir | Solo lectura si es propietario o tiene `view_all` | Sin acceso |
| `workPermits` | Leer / escribir | Leer propia o de su unidad / escribir | Solo lectura si es propietario o tiene `view_all` | Sin acceso |
| `contractors` | Leer / escribir | Leer propia o de su unidad / escribir | Solo lectura si es propietario o tiene `view_all` | Sin acceso |
| `maintenanceHandoffs` | Leer / escribir | Leer propia o de su unidad / escribir | Solo lectura si es propietario o tiene `view_all` | Sin acceso |
| `recurrenceConfirmations` | Leer / escribir | Leer / escribir confirmaciones | Solo lectura si es propietario o tiene `view_all` | Sin acceso |
| `opsAlertReads/{uid}` | Leer cualquiera | Leer y escribir **solo la propia** | Leer y escribir **solo la propia** | Sin acceso |

Reglas adicionales:

- **Listar** las colecciones operativas exige `view_all` o administrador. Un usuario sin `view_all` solo puede leer documentos concretos que le pertenezcan.
- **Borrar** está denegado en las siete colecciones.
- La actualización exige `revision` consecutiva y conserva propietario, creador y fecha de creación.
- `opsAlertReads` solo admite `{items, updatedAt}` y el UID del documento debe coincidir con el autenticado.

---

## 4. Pruebas de reglas con usuarios sintéticos

`test-safety-ops-rules.mjs` se ejecutó contra el emulador de Firestore con tres perfiles:

| Perfil | Rol / permiso | Uso |
|---|---|---|
| `admin` | Administrador | Acceso total esperado |
| `ops-op` | Operador con `ops_critical` | Escritura permitida en su unidad |
| `limited` | Operador sin `ops_critical` | Escritura denegada, lectura propia permitida |

Resultado: **OK** en las siete colecciones y en el enum de auditoría.

Aserciones clave:

- Crear y actualizar con `ops_critical` → **permitido**.
- Crear y actualizar sin `ops_critical` → **denegado**.
- Borrar → **denegado** en todas.
- Confirmar una reincidencia → **permitido** solo con permiso; borrarla → **denegado**.
- Leer o escribir la lectura de alertas de otro UID → **denegado**.
- `auditTrail` con colección desconocida → **denegado**; con `recurrenceConfirmations` → **permitido**.
- Cambiar propietario, creador o fecha de creación → **denegado**.

Los mensajes `PERMISSION_DENIED` que imprime el emulador son las aserciones negativas esperadas; el proceso termina con código 0.

---

## 5. Estado de despliegue

| Elemento | Producción | Esta ronda |
|---|---|---|
| Reglas históricas | Desplegadas previamente | Sin cambios |
| Reglas de operación crítica | **No desplegadas** | Validadas en emulador |
| Índices de operación crítica | **No desplegados** | Incluidos en `firestore.indexes.json` |
| `ops_critical` en perfiles reales | No concedido | Sin cambios |
| Storage | Sin bucket | Descartado por el propietario |
| Functions | No desplegadas | Sin cambios |

> Importante: mientras las reglas nuevas no se desplieguen, las colecciones nuevas **no deben usarse en producción**. La interfaz nueva tampoco está publicada.

---

## 6. Procedimiento para conceder `ops_critical`

Solo después de publicar la interfaz y con autorización del propietario:

1. Entrar como administrador.
2. Abrir **Usuarios y permisos**.
3. Editar la cuenta que operará los módulos críticos.
4. Marcar **«Operación crítica: operar registros»**.
5. Verificar que la cuenta tenga la unidad/departamento correcto y, si debe ver todo, `view_all`.
6. Guardar y revisar el registro de auditoría.
7. Probar con esa cuenta: crear un control, leer una alerta y confirmar que no puede borrar.

Alternativa manual (solo si la interfaz aún no está publicada): actualizar `profiles/{uid}.permissions.ops_critical = true` con un administrador autorizado, dejando evidencia del cambio.

**Nunca** se debe conceder este permiso de forma masiva, automática ni por defecto.

---

## 7. Riesgos y observaciones

| Riesgo | Nivel | Comentario |
|---|---|---|
| Reglas nuevas sin desplegar | Alto | No operar las colecciones nuevas hasta el deploy autorizado |
| Administrador con acceso total | Medio | Es el comportamiento esperado; requiere custodia de la cuenta principal |
| `view_all` amplía lectura | Medio | Conceder solo a supervisión/administración |
| Concesión manual de `ops_critical` | Medio | Debe quedar registrada y revisarse periódicamente |
| Sin staging formal | Medio | La validación posterior será directamente en producción publicada |
| Storage ausente | Bajo | No es dependencia; no se usan adjuntos nuevos |

---

## 8. Conclusión

- **Autenticación real:** validada previamente con la cuenta del propietario, sin cambios.
- **Reglas nuevas:** completas y probadas en emulador.
- **Permisos reales:** intactos; `ops_critical` no se concedió a nadie.
- **Producción:** sin reglas, índices ni módulos nuevos.
- **Siguiente paso:** autorización expresa para publicar y desplegar, según `PLAN_PUBLICACION_SEGURA.md`.
