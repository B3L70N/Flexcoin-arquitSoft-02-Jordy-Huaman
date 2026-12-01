# Frontend QuillaCoin

Interfaz web de QuillaCoin para crear una cuenta e iniciar sesión, y utilizar una wallet EVM externa en Polygon. La wallet del usuario firma las operaciones; la aplicación nunca solicita ni guarda claves privadas.

## Requisitos

- Node.js 22 o superior
- npm
- Backend QuillaCoin iniciado en `http://localhost:3000`
- `APP_ORIGIN=http://localhost:5173` en la configuración local del backend

## Inicio local

En una terminal, inicia el backend siguiendo las instrucciones de [backend/README.md](../backend/README.md). En otra terminal, desde esta carpeta:

```powershell
npm ci
npm run dev
```

Abre `http://localhost:5173`. Usa `localhost` (no `127.0.0.1`) para que el origen coincida con `APP_ORIGIN`.

Para cambiar la URL del backend, copia `.env.example` a `.env.local` y configura `VITE_API_BASE_URL`. Esta variable se publica en el bundle y no debe contener secretos.

## Funcionalidad

- Inicio de sesión conectado a `POST /api/v1/auth/login`.
- Registro con nombre, correo y contraseña mediante `POST /api/v1/auth/register`; al finalizar, la interfaz inicia sesión automáticamente.
- Restauración de sesión con `POST /api/v1/auth/refresh`.
- Consulta de perfil y saldo autenticados con `/api/v1/auth/me` y `/api/v1/saldos`.
- Cierre de sesión mediante `POST /api/v1/auth/logout`.
- Mensajes claros para credenciales incorrectas, límite de intentos y problemas de conexión.
- Conexión de wallets Web3 inyectadas en el navegador (MetaMask, Bybit Wallet extensión/Web3, Rabby, Trust Wallet, Coinbase Wallet o Brave Wallet cuando expongan un proveedor EVM) y vinculación por nonce/firma a la cuenta JWT. No se integra WalletConnect por QR externo. El QR de recepción solo codifica la dirección pública.
- Lectura de USDC y POL en Polygon Amoy o Polygon PoS mainnet, con estado RPC desconocido cuando falla la consulta.
- Recepción con código QR, envío ERC-20 con comprobación de saldo y estimación de gas, libreta de direcciones e historial on-chain. Se necesita POL en la wallet para cubrir el gas de transacciones en Polygon PoS.
- Enlaces externos a Binance P2P y Bybit P2P con avisos de que QuillaCoin no interviene en esas operaciones.
- Centro de notificaciones dentro de la aplicación para cambios de estado y sugerencias de riesgo rotuladas como no vinculantes.
- Asistente informativo sobre QuillaCoin, Polygon y P2P externo. No consulta datos de cuenta ni firma transacciones.
- Enlace a la dirección conectada en el explorador correspondiente desde Historial.

El token de acceso se conserva solo en memoria del navegador; no se guarda en `localStorage` ni en `sessionStorage`. La cookie de refresh la gestiona el backend con sus atributos HttpOnly y SameSite. El activo simulado `TST` se oculta por defecto; `VITE_ENABLE_TST_DEMO=true` lo habilita únicamente para demostraciones locales. El backend conserva el esquema y las rutas de `TST`, pero este activo no es USDC ni transferible on-chain.

La aplicación inicia en Polygon Amoy (`chainId 80002`) y permite cambiar a Polygon PoS mainnet (`chainId 137`). El contrato de USDC nativo `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` se usa solo en mainnet. Para Amoy, configura el contrato de prueba en `VITE_POLYGON_AMOY_USDC_ADDRESS` y en `POLYGON_AMOY_USDC_ADDRESS` del backend; no se sustituye por el contrato de mainnet. Copia `.env.example` a `.env.local` para personalizar los RPC por red. El frontend intenta primero los RPC configurados y luego los públicos de fallback. Los valores `VITE_*` se publican en el navegador; restringe las claves RPC por origen/cuota y no incluyas secretos privados.

El backend registra las transacciones y estados observados por el navegador, pero no verifica sus recibos de forma independiente. La disponibilidad de métodos de pago y ofertas P2P depende de las plataformas externas; no se garantiza que Yape, Plin, BCP o Interbank estén disponibles para cada operación. La integración técnica no constituye autorización para manejar fondos reales.

El centro de notificaciones consulta el backend periódicamente mientras hay sesión activa. Para procesar el outbox, inicia también el worker del backend con `npm run start:worker`. La API de IA usa `FakeAiAdapter` por defecto en desarrollo; en despliegues con Groq, configura la clave únicamente en el backend, nunca en variables `VITE_*`.
