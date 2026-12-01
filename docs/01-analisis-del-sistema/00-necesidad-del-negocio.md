# Necesidad del Negocio

## Objetivo

Describir el problema y el alcance de QuillaCoin como interfaz no custodial para administrar USDC en Polygon.

## Contexto

QuillaCoin se orienta inicialmente a usuarios ubicados en Perú y a un piloto acotado de aproximadamente dos meses. El usuario conecta una wallet EVM externa y conserva el control exclusivo de sus claves y firmas. QuillaCoin no custodia criptoactivos, no mantiene saldos de USDC en un libro interno y no firma ni envía transacciones en nombre del usuario.

Las pruebas reportadas cubren Polygon Amoy (chain ID `80002`) y Polygon PoS mainnet (chain ID `137`). En Amoy se configuró MetaMask, se obtuvieron 1 POL y 20 USDC de prueba desde faucets oficiales y se verificaron la conexión y la lectura de saldos desde QuillaCoin. En mainnet se transfirieron 2.859047 USDC desde Bybit a la wallet vinculada. QuillaCoin se conectó mediante Alchemy, leyó el contrato oficial de USDC nativo (`0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`) y mostró 2.859047 USDC y 0 POL. El activo local simulado `TST` y su libro legado se conservan para pruebas; no representan USDC ni fondos reales.

## Problema a resolver

La aplicación busca permitir al usuario:

- Iniciar sesión en QuillaCoin y vincular una wallet externa mediante un desafío de firma de un solo uso.
- Consultar USDC asociado a su wallet directamente en la red.
- Mostrar su dirección pública para recibir USDC y firmar desde su wallet las operaciones de envío.
- Guardar direcciones externas, como destinos de exchanges, para reutilizarlas al enviar.
- Acceder a información y enlaces de compra/venta P2P ofrecidos por terceros. La negociación, pago en PEN y liquidación ocurren fuera de QuillaCoin; no se promete disponibilidad de medios de pago, tarifa cero ni compatibilidad universal.
- Consultar el historial on-chain sin tratar la base de datos de QuillaCoin como fuente autoritativa del saldo.

QuillaCoin no procesa pagos en PEN, no ejecuta compras/ventas, no acredita depósitos en un ledger propio y no ofrece transferencias internas de USDC. Las transacciones cripto se firman en la wallet del usuario y se liquidan on-chain; siguen aplicando gas, comisiones de red y condiciones de terceros.

## Necesidad arquitectónica

La arquitectura debe:

- Separar autenticación de QuillaCoin y propiedad/control de la wallet.
- Exigir autenticación JWT y verificar una firma sobre un mensaje ligado al usuario, dirección, red, dominio y expiración; el desafío se consume una sola vez.
- Mantener las claves privadas fuera del frontend de QuillaCoin y del backend.
- Consultar y enviar transacciones mediante la wallet del usuario y RPC configurables con fallback; los saldos on-chain no se derivan de `TST`.
- Distinguir explícitamente Polygon Amoy de Polygon mainnet y no presentar el contrato mainnet de USDC como token de Amoy.
- Registrar solo metadatos necesarios de wallets, direcciones guardadas y transacciones. El estado local no sustituye la confirmación de la red.
- Mantener `TST` claramente identificado como simulación heredada y aislarlo de USDC.
- Proteger autenticación, datos personales, configuración RPC y operaciones, y revisar los requisitos legales y regulatorios aplicables en Perú antes de un piloto.

## Justificación del proyecto

QuillaCoin busca ofrecer una interfaz sencilla para que el usuario opere con una wallet que controla directamente, sin que la aplicación retenga sus criptoactivos o claves. La conexión no custodial reduce el alcance de custodia técnica, pero no elimina riesgos de red, fraude P2P, errores de dirección, obligaciones legales ni la necesidad de controles y soporte. El antecedente de Flexcoin motiva mantener explícitas las fronteras entre el saldo de prueba `TST`, los datos de la aplicación y los activos on-chain.

## Estado

Las pruebas funcionales reportadas incluyen conexión de wallet, lectura de saldos en Amoy y lectura de saldo real en Polygon mainnet. El frontend también incluye recepción, envío firmado, libreta de direcciones e historial on-chain. El backend registra los estados informados por el cliente y no verifica de forma independiente los recibos de la red. Las transferencias de prueba y la lectura en mainnet no implican custodia de fondos ni constituyen una autorización para operar como servicio financiero.

El chatbot ofrece ayuda general sin acceso a información de cuenta. El worker procesa eventos del outbox y genera evaluaciones no vinculantes. Las notificaciones se limitan al centro dentro de la aplicación. No hay acciones automáticas, decisiones de seguridad basadas en IA ni revisión administrativa desde una interfaz. La efectividad del análisis requiere evaluación posterior con datos etiquetados.
