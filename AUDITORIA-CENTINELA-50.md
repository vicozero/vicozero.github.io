# Centinela Seguridad · Auditoría de navegación y ayuda

**Sierra Madre · 19 de diciembre de 2026 · Edición 50**

Se revisaron los menús, formularios, reglas de visualización y puntos de acceso a la ayuda de la versión publicada en la revisión 93d4578. Las pruebas utilizaron Chrome con la interfaz del repositorio y un servicio local de datos ficticios. No se utilizaron datos de personal ni se enviaron operaciones a Firebase.

## Inventario revisado

| Área | Vistas o funciones | Qué comprobar durante el uso |
| --- | --- | --- |
| Trabajo diario | Centro de control, Formatos del supervisor, Programa mensual y Seguimiento de acciones | Periodo, alcance, estado del folio y verificación de cierre |
| Administración y consulta | Reporte de avances, Responsables y metas, Avisos y observaciones, Usuarios y permisos y Departamentos | Unidad, nivel KPI, asignación, destinatarios y vigencia |
| Gestión avanzada | Centro ejecutivo, Supervisión avanzada, Hallazgos y acciones, Reportes y calendario | Filtros, comprobación de evidencias y fechas |
| Operación crítica | Controles críticos, Incidentes y casi accidentes, Permisos de trabajo, Contratistas, Alertas y Tablero de operación crítica | Alcance de la cuenta, autorización explícita, historial y cobertura de las fuentes |
| Consulta y formación | Biblioteca normativa y Pláticas | Estado de la versión, programación y asistencia |
| Operación en campo | Mapa de riesgos, QR, Vigencias, Calendario y Estadísticas | Alcance y vigencia de los datos |
| Gestión preventiva | IDS individual y por unidad, Tareas y tareo, Ubicaciones, Flash Report y Reportes de gestión | Mes, agrupación y registros de origen |
| Herramientas complementarias | Inicio, Vista, búsqueda, favoritos, entrega de turno, sesiones, reasignación, Centro de mando y exportaciones | Permisos, persistencia de preferencias y fechas incluidas |

Los 17 formatos del selector tienen fichas propias. Cada ficha incluye la pantalla de referencia, tres pasos y una comprobación o indicación para resolver dudas.

## Hallazgos y decisiones

1. **Los perfiles de lectura y los permisos son independientes.** El sistema distingue administrador, supervisor, operador y usuario operativo. Gerencia es una selección editorial de consulta. La selección en el manual no cambia ninguna cuenta. Las guías son públicas como el resto de archivos estáticos de GitHub Pages.
2. **El editor real puede guardar automáticamente.** La práctica utiliza campos separados dentro del manual, conserva el ejemplo en memoria y lo descarta al salir. El recorrido resalta controles sin pulsarlos. Para ver un recorrido específico hay que abrir primero la pantalla correspondiente.
3. **El porcentaje y el estado de una acción son diferentes.** El avance de 100 % puede pasar a Por verificar. El cierre del editor exige verificador y fecha. Se incorporó un ejercicio específico.
4. **Hay dos rutas de consulta de normativa.** La ayuda se integró en el módulo interno y en la página independiente.
5. **Las consultas parciales afectan la interpretación de indicadores.** La guía de Gerencia incluye un caso con datos incompletos. Se recomienda verificar la cobertura antes de presentar cada corte.
6. **La lectura depende del dispositivo.** Las voces en español y los lectores de PDF dependen del navegador. El tutorial mantiene la versión escrita y las imágenes ampliables.

## Alcance de validación

La revisión cubre navegación y funcionamiento de la ayuda. No certifica la calidad de los datos históricos, la autorización de trabajos, el funcionamiento de cada transacción en producción ni el cumplimiento normativo. Se recomienda una prueba de aceptación con supervisores que utilicen lentes y los teléfonos reales de la unidad, comprobando tamaño, contraste y lectura en exteriores.

## Resultados comprobados

- [Prueba principal](https://github.com/vicozero/vicozero.github.io/actions/runs/50489642862). Los tres perfiles de lectura, el cambio de contraste, la ampliación, la búsqueda, los recorridos de menú, la práctica con respuestas correctas e incorrectas y la recuperación del borrador en memoria funcionaron en Chrome. Se decodificaron las 68 capturas. Sin desbordamiento horizontal del manual a 320, 390, 768 y 1366 píxeles en la vista probada.
- [Prueba complementaria](https://github.com/vicozero/vicozero.github.io/actions/runs/50489837449). Se comprobó el recorrido del tablero, las 11 herramientas complementarias y la biblioteca independiente. Las cuentas de prueba de supervisor y usuario operativo conservaron sus permisos después de consultar la guía administrativa.
- Se comprobaron los archivos de 57 páginas para supervisión, 71 para administración, 37 para gerencia y 2 para consulta rápida. Se verificaron los enlaces internos de los índices y el renderizado de las páginas.
- Ninguna escritura al servicio de datos durante los escenarios de práctica. No se probó una sesión real con contraseña ni se realizaron altas, cierres o transferencias de administración en producción.
