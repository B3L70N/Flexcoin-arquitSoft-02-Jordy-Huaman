# Restricciones

## Objetivo

Identificar las restricciones que condicionan las decisiones de diseño y arquitectura del sistema.

---

## Restricciones identificadas

| ID | Restricción | Descripción |
|----|-------------|-------------|
| RC01 | Aplicación web | El sistema debe ser accesible mediante un navegador web. |
| RC02 | Control de versiones | El código fuente debe gestionarse mediante Git y GitHub. |
| RC03 | API REST | La comunicación entre el frontend y el backend debe realizarse mediante una API REST. |
| RC04 | Servicios externos | El sistema debe integrarse con una pasarela de pagos y un proveedor de criptomonedas. |
| RC05 | Recursos disponibles | El desarrollo debe ajustarse al presupuesto y a la infraestructura disponibles. |
| RC06 | Ámbito geográfico | El alcance inicial se limita a usuarios y medios de pago disponibles en Perú; los pagos se expresan en soles peruanos (PEN). |
| RC07 | Separación de entornos | Desarrollo y validación deben usar datos aislados y proveedores sandbox/simulados. El objetivo de producto incluye un piloto de producción con fondos reales, habilitado solo tras completar las validaciones y controles requeridos. |
| RC08 | Modelo de saldos y custodia | QuillaCoin mantiene el libro interno y el modelo objetivo agrupa los fondos reales bajo un proveedor custodial. El proveedor, sus condiciones, la conciliación y la viabilidad operativa y regulatoria en Perú deben validarse antes del piloto. |
| RC09 | Despliegue y persistencia | Cloudflare es el objetivo para DNS/CDN y protección perimetral. El hosting del backend y de PostgreSQL, así como el caché, quedan por definir considerando costos, operación y garantías transaccionales. PostgreSQL ya está seleccionado como motor. |
| RC10 | Automatización | CI/CD debe automatizar verificaciones y despliegues separados por entorno. La promoción a producción requiere aprobaciones, secretos y controles de cambio definidos antes del piloto. |
| RC11 | Uso de IA | El proveedor de IA es opcional y debe integrarse desde el backend mediante contratos. Se minimizan y autorizan los datos enviados; el modelo no puede ejecutar operaciones financieras ni suspender cuentas. |

---

## Clasificación de restricciones

| Tipo | Restricciones |
|------|---------------|
| Técnicas | RC01, RC03, RC09, RC10, RC11 |
| De integración | RC04, RC08 |
| De alcance y operación | RC06, RC07, RC08 |
| De gestión del proyecto | RC02, RC05 |

---

## Impacto de las restricciones en el diseño

| Restricción | Impacto principal |
|-------------|-------------------|
| RC01 Aplicación web | Define el tipo de cliente y condiciona la capa de presentación. |
| RC02 Control de versiones | Obliga a mantener el código en un repositorio remoto compartido. |
| RC03 API REST | Define el estilo de comunicación entre frontend y backend. |
| RC04 Servicios externos | Obliga a diseñar adaptadores para la pasarela de pagos y el proveedor de criptomonedas. |
| RC05 Recursos disponibles | Limita las tecnologías, el hosting y el nivel de infraestructura a utilizar. |
| RC06 Ámbito geográfico | Limita el primer alcance a Perú y requiere evaluar medios de pago locales en PEN. |
| RC07 Separación de entornos | Mantiene los datos y proveedores sandbox fuera de producción; el piloto de producción procesará fondos reales solo después de superar las puertas de salida definidas. |
| RC08 Modelo de saldos y custodia | Requiere libro interno consistente, integración y conciliación con el proveedor custodial, y validación de custodia agrupada, operación y requisitos aplicables en Perú antes de habilitar fondos reales. |
| RC09 Despliegue y persistencia | Separa Cloudflare como capa perimetral del hosting de Node.js y PostgreSQL; exige seleccionar servicios compatibles y preservar las garantías del libro. |
| RC10 Automatización | Requiere pipeline CI/CD con verificaciones automatizadas y una promoción a producción aprobada, auditable y protegida por controles de despliegue. |
| RC11 Uso de IA | Requiere un adaptador sustituible, revisión de condiciones de tratamiento/retención del proveedor y separación entre sugerencias del modelo y decisiones administrativas. |
