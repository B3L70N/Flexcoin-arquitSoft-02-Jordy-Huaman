# Historias de usuario

## Objetivo

Describir las necesidades del producto no custodial y distinguir las funciones actuales de `TST` de las funciones on-chain previstas.

## Listado de historias de usuario

| ID | Historia de usuario |
|---|---|
| HU01 | Como usuario, quiero registrarme e iniciar sesión, para acceder a las funciones de mi cuenta de QuillaCoin. |
| HU02 | Como usuario autenticado, quiero vincular mi wallet firmando un desafío de un solo uso, para demostrar que controlo la dirección sin entregar mi clave privada. |
| HU03 | Como usuario, quiero consultar el saldo USDC de mi wallet en Polygon, para conocer el estado leído de la red. |
| HU04 | Como usuario, quiero mostrar mi dirección pública y su QR, para recibir activos directamente en mi wallet. |
| HU05 | Como usuario, quiero enviar USDC y aprobar la transacción desde mi wallet, para conservar el control de cada firma y pago de gas. |
| HU06 | Como usuario, quiero guardar direcciones externas con una etiqueta, para reutilizarlas al preparar un envío. |
| HU07 | Como usuario, quiero consultar operaciones on-chain con su red y estado, para verificar su progreso en el explorador correspondiente. |
| HU08 | Como usuario, quiero acceder a una guía o enlace de marketplace P2P, para conocer opciones externas de compra/venta en PEN sin confundirlas con una función integrada. |
| HU09 | Como administrador, quiero gestionar las cuentas de QuillaCoin, para mantener el control del acceso al servicio sin custodiar wallets. |
| HU10 | Como usuario, quiero consultar el activo simulado `TST` en el entorno local, para probar la funcionalidad heredada sin confundirla con USDC. |
| HU11 | Como usuario, quiero preguntar al asistente cómo usar QuillaCoin, para recibir ayuda sin delegar firmas ni operaciones financieras al chat. |
| HU12 | Como administrador autorizado, quiero revisar alertas futuras de riesgo, para investigar actividad inusual sin delegar decisiones al modelo. |

## Clasificación por actor

| Actor | Historias asociadas |
|---|---|
| Usuario | HU01–HU08, HU10–HU11 |
| Administrador | HU09, HU12 |

## Agrupación por funcionalidad

| Funcionalidad | Historias |
|---|---|
| Autenticación | HU01 |
| Vinculación de wallets | HU02 |
| Lectura on-chain | HU03, HU07 |
| Recepción y envío no custodial | HU04–HU05 |
| Direcciones guardadas | HU06 |
| Acceso a P2P externo | HU08 |
| Administración | HU09 |
| Simulación heredada | HU10 |
| Asistencia y análisis futuro | HU11–HU12 |

## Alcance

Las historias HU02–HU12 no se consideran completas por estar documentadas. La vinculación de wallet, los flujos on-chain, P2P y el asistente tienen implementación parcial o completa según sus requisitos y pruebas. La revisión administrativa de señales y la evaluación de efectividad de IA siguen pendientes. El saldo `TST` es independiente de USDC.
