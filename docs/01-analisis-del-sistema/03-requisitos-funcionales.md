# Requisitos funcionales

## Objetivo

Definir las capacidades requeridas para la interfaz no custodial de QuillaCoin. El activo simulado `TST` se conserva como flujo de demostración separado.

## Requisitos

| ID | Requisito funcional |
|---|---|
| RF01 | El sistema debe registrar usuarios e iniciar sesión con correo y contraseña, usando Argon2id, JWT de acceso de vida corta y refresh token rotatorio en cookie protegida. |
| RF02 | El backend debe permitir que un usuario autenticado solicite un desafío de vinculación ligado a su identidad, wallet, red, dominio y expiración. |
| RF03 | El backend debe verificar la firma del desafío, consumirlo una sola vez y vincular la dirección al usuario JWT sin aceptar un ID de usuario del cliente ni almacenar claves privadas. |
| RF04 | El sistema debe listar las wallets vinculadas al usuario autenticado y evitar que una dirección de una misma red quede vinculada a otra cuenta. |
| RF05 | El frontend debe permitir conectar una wallet externa y mostrar la dirección pública para recibir, sin registrar un depósito en un libro interno. |
| RF06 | El frontend debe leer el saldo USDC desde el contrato de la red activa y mostrar claramente la red; la lectura no debe confundirse con el saldo legado `TST`. |
| RF07 | El frontend debe preparar envíos USDC para que la wallet del usuario muestre y firme la transacción. QuillaCoin no debe custodiar claves, firmar ni prometer reversión de transacciones. |
| RF08 | El sistema debe permitir guardar direcciones públicas con etiquetas, restringidas al usuario y red correspondiente. |
| RF09 | El sistema debe mostrar transacciones on-chain e indicar red, hash, monto y estado observado, sin tratar metadatos locales como autoridad de liquidación. |
| RF10 | El sistema puede presentar enlaces o instrucciones a marketplaces P2P de terceros. La negociación, pagos PEN, custodia, tarifas, verificación y disputas ocurren fuera de QuillaCoin. |
| RF11 | El flujo legado `TST` puede consultar saldos y ejecutar transferencias simuladas en entornos aislados; no representa USDC ni habilita fondos reales. |
| RF12 | El backend debe aplicar autenticación, autorización, límites de solicitud y validación de entrada a las funciones privadas. |
| RF13 | El sistema puede enviar notificaciones sobre cambios de estado; una notificación no sustituye la confirmación on-chain. |
| RF14 | El asistente responde consultas acotadas sin firmar ni ejecutar transacciones ni cambios de seguridad. |
| RF15 | El análisis asíncrono puede generar señales no vinculantes; la IA no bloquea wallets ni mueve fondos. |

RF13, RF14 y RF15 se implementan como capacidades informativas. El worker usa el outbox existente; sus alertas no toman decisiones ni reemplazan la confirmación de Polygon.

## Relación con historias

| Historia | Requisitos |
|---|---|
| HU01 | RF01 |
| HU02 | RF02–RF04 |
| HU03 | RF06 |
| HU04 | RF05 |
| HU05 | RF07 |
| HU06 | RF08 |
| HU07 | RF09 |
| HU08 | RF10 |
| HU09 | RF12 |
| HU10 | RF11 |
| HU11–HU12 | RF14–RF15 |

## Estado en el backend actual

| Requisitos | Estado |
|---|---|
| RF01 | Parcial: registro, login, refresh rotatorio, logout y perfil disponibles; faltan controles de producción. |
| RF02–RF04 | Implementados y probados con PostgreSQL `_test`: nonce autenticado, verificación `viem.verifyMessage`, consumo único, vínculo y listado de wallet. |
| RF05–RF09 | Implementados en el frontend para conexión, recepción, lectura de saldos, envío firmado, direcciones guardadas e historial. Se reportan pruebas en Amoy y lectura de saldo mainnet. El backend no verifica independientemente recibos on-chain. |
| RF10 | Enlaces a marketplaces P2P externos disponibles. La operación ocurre fuera de QuillaCoin. |
| RF11 | Implementado únicamente para el activo local simulado `TST`. |
| RF12 | Implementado parcialmente; se requieren controles adicionales antes de un piloto productivo. |
| RF13 | Implementado: avisos en la aplicación, consulta autenticada y marcado como leído. El worker publica cambios de estado desde el outbox. |
| RF14 | Implementado: endpoint autenticado, limitado por frecuencia y acotado a ayuda general. No consulta datos de cuenta. |
| RF15 | Implementado en su flujo base: worker con leases y reintentos, evaluaciones trazables y sugerencias no vinculantes. La evaluación de efectividad AC10 y un flujo de revisión administrativa siguen pendientes. |

El backend no firma transacciones ni verifica independientemente sus recibos. La consulta de saldo y el envío firmado se realizan desde el navegador mediante la wallet del usuario. El contrato de USDC mainnet no se usa en Amoy.
