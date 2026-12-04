# Plan de publicación segura

**Fecha:** 4 de diciembre de 2026
**Estado:** **plan no ejecutado**. Nada de este documento se aplicó a producción.
**Regla de oro:** publicar solo con autorización expresa del propietario, solo a `public-pages/main`, **nunca** a `origin` y **nunca** con `--force`.

---

## 1. Punto de partida

| Dato | Valor |
|---|---|
| Rama de trabajo | `fase1-validada-2026-11-17` |
| HEAD local | `5e7d713b006347a03301581d5c3c36df9f4e3e52` |
| `public-pages/main` | `5e7d713b006347a03301581d5c3c36df9f4e3e52` |
| `origin/main` | `76ef8c864c02bf30488a3493e1e379b6210eb262` |
| Sitio en vivo | `https://vicozero.github.io/` con `sm-seguridad-v17` |
| Cambios locales | Sin commit; incluyen los módulos nuevos y las correcciones |
| Artefactos históricos sin versionar | 7, deben **seguir sin versionar** |

> La publicación es un **fast-forward** posible porque `public-pages/main` coincide con el HEAD actual. Cualquier commit nuevo debe conservar esa relación.

---

## 2. Precondiciones obligatorias

No iniciar la publicación si alguna falla:

- [ ] Autorización expresa y por escrito del propietario.
- [ ] `npm.cmd run check` → exit 0.
- [ ] `npm.cmd test` → 27/27 suites en verde.
- [ ] `npm.cmd run test:rules` → 7/7 suites en verde.
- [ ] `npm.cmd run sync` → 128/128 espejos con SHA-256 igual.
- [ ] `git diff --check` sin errores de espacio.
- [ ] Revisión visual del diff completo.
- [ ] Respaldo verificable del árbol de trabajo.
- [ ] Confirmación de que `public-pages/main` sigue en `5e7d713`.
- [ ] Confirmación de que `origin/main` no se tocará.
- [ ] Ventana de mantenimiento acordada (opcional si es solo lectura).

---

## 3. Fase 0 — Congelamiento y respaldo

1. Avisar que no se editarán archivos durante la publicación.
2. Verificar el estado:

```powershell
git status --short
git rev-parse HEAD
git rev-parse public-pages/main
git rev-parse origin/main
```

3. Crear un respaldo del árbol de trabajo que incluya los cambios sin commitear (el bundle de Git no los contiene). Excluir `node_modules`, `.git`, `.qa`, `dist` y `output`.
4. Calcular SHA-256 del respaldo y registrarlo.
5. Verificar que los 7 artefactos históricos siguen sin versionar:

`archive-verified-backup.mjs`, `download-nom-pdfs.mjs`, `enrich_talks.py`, `extract_nom_meta.py`, `extract_nom_meta2.py`, `verify_noms.py`, `verify_noms2.py`.

---

## 4. Fase 1 — Validación final local

```powershell
npm.cmd run check
npm.cmd test
$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
$env:PATH="$env:JAVA_HOME\bin;$env:PATH"
npm.cmd run test:rules
npm.cmd run sync
```

Después del `sync`, verificar hashes de raíz contra `docs/` y `public/`. Si hay una sola diferencia, **detener**.

---

## 5. Fase 2 — Commit controlado

**No usar `git add .` ni `git add -A`**: eso incorporaría los 7 artefactos históricos. Agregar solo los archivos previstos.

Grupos esperados:

- **Núcleo nuevo:** `safety-ops-core.js`, `safety-ops-export.js`, `safety-ops-ui.js`.
- **Pruebas nuevas:** `test-safety-ops-core.mjs`, `test-safety-ops-export.mjs`, `test-safety-ops-rules.mjs`, `test-safety-ops-ui.mjs`.
- **Integración:** `index.html`, `firebase-auth.js`, `cloud-portal.js`, `cloud-live.js`, `firestore.rules`, `firestore.indexes.json`, `sw.js`, `sync-copies.mjs`, `package.json`, `accounts-ui.js`.
- **Pruebas ajustadas:** `test-all-forms.mjs`, `test-operational-forms.mjs`, `test-cloud-session-ui.mjs`, `test-cloud-portal.mjs`, `test-pwa.mjs`, `test-workspace-linking.mjs`.
- **Espejos:** `docs/` y `public/` correspondientes.
- **Documentación:** los seis documentos de cierre.

Verificar antes de confirmar:

```powershell
git diff --cached --stat
git diff --cached --check
git status --short
```

Mensaje sugerido:

```text
feat: operacion critica aditiva con reglas, UI, exportaciones y cierre documental
```

---

## 6. Fase 3 — Publicación del sitio

Verificar que el push será fast-forward:

```powershell
git merge-base --is-ancestor public-pages/main HEAD
if ($LASTEXITCODE -ne 0) { throw 'No es fast-forward: detener' }
```

Publicar **solo** a `public-pages`:

```powershell
git push public-pages HEAD:main
```

Condiciones:

- **Nunca** `git push origin ...`.
- **Nunca** `--force` ni `--force-with-lease`.
- Si el push es rechazado por no ser fast-forward: **detener**, no forzar, revisar y volver a planear.

---

## 7. Fase 4 — Despliegue de reglas e índices

Esto requiere autorización separada o explícita dentro de la misma aprobación. No se ejecutó en esta ronda.

```powershell
firebase deploy --only firestore:rules,firestore:indexes --project sierra-madre-seguridad
```

Condiciones:

- **No** desplegar `functions`, `storage` ni hosting si no está autorizado.
- Verificar que las reglas compilen antes del deploy.
- Confirmar que los índices nuevos quedaron creados.
- Si falla un índice, no desplegar la interfaz nueva hasta resolverlo.

---

## 8. Fase 5 — Verificación posterior

### 8.1 Verificación técnica del sitio

| Comprobación | Resultado esperado |
|---|---|
| `https://vicozero.github.io/sw.js` | `CACHE_NAME = 'sm-seguridad-v18'` |
| `safety-ops-core.js` | HTTP 200 |
| `safety-ops-export.js` | HTTP 200 |
| `safety-ops-ui.js` | HTTP 200 |
| `index.html` | Incluye los tres scripts nuevos |
| Portada sin sesión | **0** llamadas a `/api/` |
| Consola del navegador | 0 errores |
| Caché | `Cache-Control: max-age=600` o el valor vigente del CDN |

Usar un parámetro de caché para evitar falsos negativos:

```powershell
Invoke-WebRequest 'https://vicozero.github.io/sw.js?verify=20261204' -UseBasicParsing
```

### 8.2 Verificación funcional autenticada

Con la cuenta real del propietario, **sin crear registros de prueba en producción**:

1. Iniciar sesión.
2. Confirmar que la pantalla de acceso se oculta y el rol es correcto.
3. Abrir las seis vistas de **OPERACIÓN CRÍTICA**.
4. Verificar que el tablero muestra 14 KPI y 8 gráficos sin errores.
5. Abrir los formularios y validar campos, sin enviar.
6. Confirmar que no aparecen datos inventados ni alertas simuladas.
7. Revisar la consola: 0 errores.
8. Verificar que las vistas históricas siguen funcionando.

> No crear registros de prueba en producción: el borrado está denegado por diseño. Si se requiere una prueba de escritura real, debe autorizarla el propietario, usar una cuenta/unidad designada y documentar el registro creado.

### 8.3 Verificación de permisos

- Administrador: puede leer y escribir.
- Operador sin `ops_critical`: no puede escribir; no ve datos de otras unidades.
- Operador con `ops_critical`: escribe solo en su unidad.
- Ningún usuario puede borrar registros operativos.
- El estado de lectura de alertas es privado por cuenta.

---

## 9. Reversión

### 9.1 Sitio

Si la interfaz publicada falla:

1. No usar `--force`.
2. Crear un commit de reversión:

```powershell
git revert --no-edit <commit-publicado>
git push public-pages HEAD:main
```

Esto mantiene el historial y vuelve a un estado anterior de forma fast-forward.

### 9.2 Reglas e índices

1. Recuperar `firestore.rules` del commit anterior (`5e7d713`).
2. Desplegar solo reglas:

```powershell
firebase deploy --only firestore:rules --project sierra-madre-seguridad
```

3. Los índices son aditivos y no borran datos; si un índice nuevo causa un problema, se puede eliminar desde la consola con autorización.
4. Si se hubiera usado alguna colección nueva, exportar antes de revertir. En esta ronda **no hay datos nuevos en producción**.

### 9.3 Datos

- No hubo migración ni escritura en producción.
- Las colecciones nuevas estarán vacías hasta que se usen.
- El respaldo del árbol de trabajo permite recuperar el estado exacto previo a la publicación.

---

## 10. Prohibiciones expresas

- ❌ Publicar sin autorización.
- ❌ Hacer push a `origin`.
- ❌ Usar `--force`.
- ❌ Modificar contraseñas, permisos o datos reales sin autorización.
- ❌ Desplegar Storage, Functions o servicios de pago.
- ❌ Activar envíos externos.
- ❌ Eliminar los 7 artefactos sin versionar.
- ❌ Declarar “producción validada” antes de la verificación posterior.

---

## 11. Registro de autorización (plantilla)

```text
Autorización: ______________________________________
Fecha y hora: ______________________________________
Alcance autorizado:
  [ ] Commit local
  [ ] Push a public-pages/main
  [ ] Deploy de reglas Firestore
  [ ] Deploy de índices Firestore
  [ ] Concesión de ops_critical a: __________________
  [ ] Otro: _________________________________________
Responsable: ______________________________________
```

Sin este registro, el plan permanece **detenido** en la Fase 0.
