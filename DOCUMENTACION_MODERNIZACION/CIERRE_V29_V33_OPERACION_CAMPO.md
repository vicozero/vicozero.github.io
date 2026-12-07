# Centinela v29–v33 — Operación en campo

Actualización aditiva, usando el almacenamiento y reglas Firestore actuales. No se crean colecciones, cuentas, credenciales, registros de demostración ni servicios de pago. Las pruebas utilizan datos aislados QA.

## Accesos
Centro de control → Prevención, control y seguimiento:
- **v29 Mapa de riesgos:** tarjetas por departamento y área registrada, prioridad documentada, compromisos vencidos, controles no conformes, incidentes y hallazgos abiertos. La agrupación de señales no equivale a una evaluación IPER, plano topográfico, conteo de eventos únicos ni autorización de acceso. Los departamentos sin señales se muestran como no registrados, no verdes.
- **v30 Inspecciones QR:** selecciona un departamento permitido, genera SVG o PDF Carta (1 o 4 etiquetas). El enlace solo contiene la URL de Centinela y un identificador de catálogo. Tras autenticación se ofrece abrir el formato original Hallazgos de inspección con el área prellenada. No hay envío ni guardado sin acción del usuario. El formulario y sus permisos permanecen vigentes. No se requiere escáner en el portal: la cámara del teléfono interpreta el enlace.
- **v31 Vigencias:** capacitación formal finalizada, constancia y aprobación declaradas; vencimiento por meses de calendario (último día válido), última recertificación identificada por nómina/curso. Documentos, capacitaciones y personal de contratistas, permisos de trabajo y fechas declaradas; sin evidencia o plazo se indica revisión. Los usuarios autorizados de operación crítica pueden actualizar solo una fecha de un documento de contratista con referencia y auditoría, controlando su revisión. No concede competencia, permiso ni autorización automática.
- **v32 Calendario:** 42 celdas lunes–domingo por mes; fecha de formatos, compromisos activos, vencimientos y pláticas realmente programadas. Filtro y detalle por día, exportación CSV, acceso al módulo de pláticas y creación de compromiso con fecha prellenada. Las metas mensuales sin fecha no son distribuidas arbitrariamente. Consulta de pláticas solo al acceder o actualizar.
- **v33 Incidentes:** evolución anual por mes, tipo, severidad, área/departamento; registros de Operación crítica y formatos históricos finalizados separados, sin sumarlos. No estima tasas sin horas-persona. Exportación CSV con fuentes, corte y alcance.

## Seguridad y pruebas
- Puerta de sesión y permisos, filtro de cuenta y supervisor, restricción departamental, estados de fuente parcial/denegada, escape HTML y CSV no ejecutable. Las proyecciones reutilizan los datos ya cargados; las pláticas se consultan al abrir su calendario. Los cambios de vigencia usan `/api/ops`, la transacción existente y su auditoría; se rechaza una revisión no coincidente.
- QRCode for JavaScript (Kazuhiko Arase, MIT) se incluye de forma local; ver `assets/qr-license.txt`.
- `npm run check`, `npm test` (30 suites), pruebas de QR con lector zbar sobre matriz y 4 recortes renderizados de PDF carta. Sin datos reales modificados durante QA. Las reglas de Firestore permanecen intactas.
- El caché de la PWA cambia a `sm-seguridad-v33` y los activos se replican a docs/public.
