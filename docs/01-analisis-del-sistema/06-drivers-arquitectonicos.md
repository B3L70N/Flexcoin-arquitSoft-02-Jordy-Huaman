# Drivers arquitectónicos

## Objetivo

Integrar los elementos identificados y determinar cuáles influyen significativamente en las decisiones de arquitectura.

---

## Drivers arquitectónicos identificados

| ID | Driver arquitectónico | Origen | ¿Por qué influye en la arquitectura? |
|----|-----------------------|--------|--------------------------------------|
| DA01 | El ledger de prueba `TST` debe controlar concurrencia y evitar movimientos inconsistentes. | AC02 (Consistencia) | Condiciona únicamente el ejemplo interno de doble partida; USDC usa estado on-chain. |
| DA02 | El sistema debe mantener tiempos de respuesta adecuados ante solicitudes concurrentes. | AC01 (Rendimiento) | Influye en el procesamiento y la comunicación entre componentes. |
| DA03 | El sistema debe proteger los datos de los usuarios y las operaciones. | AC05 (Seguridad) | Condiciona los mecanismos de autenticación y autorización. |
| DA04 | El sistema debe interoperar con wallets y RPC externos manteniendo la firma bajo control del usuario. | RC04 (Wallet y red externas) | Condiciona la conexión, fallback, verificación de firmas y manejo de indisponibilidad. |
| DA05 | El sistema debe utilizar una API REST para la comunicación entre frontend y backend. | RC03 (API REST) | Define el mecanismo de comunicación entre las capas del sistema. |
| DA06 | El sistema debe permitir modificar funcionalidades sin afectar innecesariamente otros módulos. | AC06 (Mantenibilidad) | Favorece una arquitectura en capas con bajo acoplamiento y responsabilidades bien definidas. |
| DA07 | Los saldos y liquidaciones de USDC deben reflejar la red Polygon; el ledger local `TST` debe permanecer aislado. | RC08 (Modelo no custodial) | Define que PostgreSQL mantiene metadatos, no balances USDC, y que la wallet firma cada operación. |
| DA08 | El análisis de riesgo debe ejecutarse fuera de la ruta crítica mediante eventos durables y procesamiento asíncrono. | AC07 (Resiliencia asíncrona) | Evita que la latencia o falla del modelo afecte el resultado contable ya confirmado y requiere entrega/reintentos confiables. |
| DA09 | El chat y el análisis de riesgo deben proteger los datos y limitar la autoridad de la IA. | AC08, AC09 (Privacidad, supervisión y transparencia) | Exige autorización por usuario, minimización de datos, trazabilidad y revisión humana; el modelo no puede ejecutar movimientos ni bloqueos. |
| DA10 | La calidad del análisis de riesgo debe medirse y revisarse antes de utilizarlo como señal operativa. | AC10 (Efectividad evaluable) | Evita presentar resultados no validados como detección de fraude y requiere pruebas con datos etiquetados y control de cambios. |

---

## Clasificación de drivers

| Categoría | Drivers |
|-----------|---------|
| Atributos de calidad | DA01, DA02, DA03, DA06, DA08, DA09, DA10 |
| Restricciones | DA04, DA05, DA07 |

---

## Influencia de los drivers en la arquitectura

| Driver | Decisión arquitectónica asociada |
|--------|----------------------------------|
| DA01 Consistencia de saldos | Uso de transacciones controladas y mecanismos de bloqueo o serialización en las operaciones que modifican saldos. |
| DA02 Rendimiento | Diseño de componentes desacoplados, uso de caché para consultas de saldos y procesamiento asíncrono cuando sea posible. |
| DA03 Seguridad | Autenticación centralizada, autorización por roles y cifrado de datos sensibles. |
| DA04 Wallet y red externas | Wallet EVM del usuario, RPC configurable con fallback y marketplace P2P externo; no integrar pagos/custodia en QuillaCoin. |
| DA05 API REST | Definición de contratos REST entre frontend y backend, con endpoints claros para cada operación. |
| DA06 Mantenibilidad | Separación por capas y componentes con responsabilidades bien definidas, facilitando cambios sin afectar otras funcionalidades. |
| DA07 Autoridad on-chain | Consultar USDC en la red y conservar solo metadatos locales; no usar `TST` como saldo cripto ni hacer que PostgreSQL autorice envíos. |
| DA08 Análisis asíncrono | Registrar eventos con el movimiento en el outbox transaccional y analizarlos en segundo plano con reintentos, deduplicación y aislamiento de fallos. |
| DA09 Uso responsable de IA | Tratar las respuestas y puntuaciones como asistencia/sugerencias; aplicar controles deterministas y decisiones humanas autorizadas para medidas sobre cuentas. Minimizar y proteger el contexto enviado a terceros. |
| DA10 Calidad del análisis | Medir precisión/recall y falsos positivos/negativos sobre datos etiquetados representativos; definir umbrales antes del uso operativo y reevaluar cambios o deriva. |

---

## Relación con las decisiones futuras

Los drivers identificados orientan las decisiones de arquitectura hacia un diseño por capas y componentes, con especial énfasis en la consistencia del libro, las integraciones externas, la privacidad y el procesamiento asíncrono supervisado de IA, además de la mantenibilidad. Durante el diseño técnico podrán precisarse metas de disponibilidad y escalabilidad.