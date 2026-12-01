# Actores del sistema

## Objetivo

Identificar quiénes interactúan con QuillaCoin y qué responsabilidades conserva cada parte en el modelo no custodial.

## Actores identificados

| Actor | ¿Qué necesita realizar? |
|---|---|
| Usuario en Perú | Iniciar sesión, vincular una wallet externa, consultar información de USDC, recibir en su dirección, firmar envíos y guardar direcciones de destino. |
| Administrador | Administrar cuentas y supervisar el servicio; no puede acceder a claves privadas ni firmar por los usuarios. |
| Wallet EVM del usuario | Mantener las claves y solicitar confirmación explícita del usuario para firmar mensajes y transacciones. |
| RPC de Polygon | Proporcionar acceso de lectura y envío a Polygon Amoy; en una fase separada, a Polygon PoS mainnet. No es fuente de custodia. |
| Red Polygon | Validar y registrar transacciones firmadas por la wallet del usuario. |
| Marketplace P2P externo | Facilitar, bajo sus propios términos y controles, la compraventa entre usuarios. QuillaCoin solo ofrece orientación/enlaces y no procesa el pago ni garantiza tarifas o medios disponibles. |
| Servicio de notificaciones | Enviar avisos si se incorpora; no confirma por sí solo el estado final de una operación on-chain. |
| Proveedor de IA | Generar respuestas informativas y señales de riesgo no vinculantes; no firma ni ejecuta operaciones. |

## Clasificación de actores

| Tipo | Actores |
|---|---|
| Usuarios humanos | Usuario, Administrador |
| Sistemas externos | Wallet EVM, RPC de Polygon, red Polygon, marketplace P2P, servicio de notificaciones y proveedor de IA opcional |

## Descripción breve por actor

**Usuario.** Persona que controla su wallet y aprueba cada firma. QuillaCoin no puede recuperar claves, revertir transacciones confirmadas ni garantizar la recuperación de fondos enviados a una dirección equivocada.

**Administrador.** Gestiona la cuenta de QuillaCoin y sus funciones operativas autorizadas. No tiene acceso a secretos de wallet ni capacidad para mover fondos del usuario.

**Wallet EVM.** Proveedor de firma del lado del usuario (por ejemplo, una extensión compatible). En la primera integración se valida firma EOA mediante `viem.verifyMessage`; wallets de contrato que requieran EIP-1271 quedan fuera hasta implementar y probar esa validación.

**RPC y red Polygon.** El RPC comunica al navegador con la red y puede ser sustituido por fallback. La red es la autoridad para el estado y la liquidación de las transacciones; no se asume disponibilidad ilimitada ni ausencia de tarifas.

**Marketplace P2P externo.** Sitio de terceros al que el usuario puede acudir para negociar compra o venta en PEN. La cuenta, verificación, cotización, pagos y disputa se rigen fuera de QuillaCoin por el marketplace y el usuario.

## Nota

La conexión a una wallet, el envío de una transacción y una operación P2P son flujos distintos. No se debe presentar una wallet vinculada como prueba de identidad legal, ni un enlace P2P como compra integrada o recomendación financiera.
