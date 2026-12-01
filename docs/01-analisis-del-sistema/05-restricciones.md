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
| RC04 | Wallet y red externas | La conexión de wallets y las lecturas/transacciones on-chain usan proveedores externos; la compra/venta P2P ocurre fuera de QuillaCoin. |
| RC05 | Recursos disponibles | El desarrollo debe ajustarse al presupuesto y a la infraestructura disponibles. |
| RC06 | Ámbito geográfico | El alcance inicial considera usuarios en Perú. P2P en PEN, disponibilidad de medios de pago y requisitos aplicables dependen del marketplace y deben validarse; QuillaCoin no procesa esos pagos. |
| RC07 | Separación de entornos | Desarrollo y validación deben usar datos aislados y proveedores sandbox/simulados. El objetivo de producto incluye un piloto de producción con fondos reales, habilitado solo tras completar las validaciones y controles requeridos. |
| RC08 | Modelo no custodial | El usuario controla las claves y firma en su wallet. QuillaCoin no mantiene balances internos de USDC. Polygon Amoy es el entorno inicial; habilitar Polygon mainnet y USDC requiere aprobación y validación separadas. `TST` queda aislado como simulación. |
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
| RC04 Wallet y red externas | Requiere soporte de wallet, RPC configurable/fallback y tratamiento explícito de fallos; la app no procesa pagos P2P. |
| RC05 Recursos disponibles | Limita las tecnologías, el hosting y el nivel de infraestructura a utilizar. |
| RC06 Ámbito geográfico | Limita el alcance inicial a Perú y requiere revisar términos del marketplace y requisitos aplicables, sin prometer métodos de pago. |
| RC07 Separación de entornos | Mantiene los datos y proveedores sandbox fuera de producción; el piloto de producción procesará fondos reales solo después de superar las puertas de salida definidas. |
| RC08 Modelo no custodial | La red y la wallet del usuario son autoridad sobre fondos. Requiere firma explícita, verificación de red/destino y una salida de Amoy/mainnet controlada; `TST` no se mezcla con USDC. |
| RC09 Despliegue y persistencia | Separa Cloudflare como capa perimetral del hosting de Node.js y PostgreSQL; exige seleccionar servicios compatibles y preservar las garantías del libro. |
| RC10 Automatización | Requiere pipeline CI/CD con verificaciones automatizadas y una promoción a producción aprobada, auditable y protegida por controles de despliegue. |
| RC11 Uso de IA | Requiere un adaptador sustituible, revisión de condiciones de tratamiento/retención del proveedor y separación entre sugerencias del modelo y decisiones administrativas. |
