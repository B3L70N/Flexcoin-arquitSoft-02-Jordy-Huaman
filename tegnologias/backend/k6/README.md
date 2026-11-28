# Prueba de carga de k6

Esta prueba usa solo solicitudes de lectura al endpoint `/api/v1/saldos`.
No modifica transferencias, saldos, usuarios ni activos.

## Ejecución

Desde `tegnologias/backend`:

```powershell
& "C:\Program Files\k6\k6.exe" run `
  --out json=k6/results/balances-load.json `
  k6/balances-load.js
```

La prueba aumenta progresivamente la concurrencia: 10, 50, 100, 250, 500,
1000 y 2000 usuarios virtuales. Usa como credenciales al usuario
`jordy@test.com` creado en el entorno local.

Para usar otro usuario:

```powershell
$env:TEST_EMAIL="usuario@test.com"
$env:TEST_PASSWORD="Password123!"
& "C:\Program Files\k6\k6.exe" run k6/balances-load.js
```

## Resultado

El resumen muestra:

- `http_req_failed`: porcentaje de solicitudes con error.
- `http_req_duration`: tiempo de respuesta de las solicitudes.
- `http_req_duration{endpoint:balances}`: latencia específica del endpoint.
- `vus_max`: máxima concurrencia alcanzada.
- `iterations`: cantidad de ciclos completados.
- `checks`: porcentaje de comprobaciones exitosas.

En esta prueba se considera aprobado si menos del 1 % falla y el percentil
95 de la duración HTTP es menor de 500 ms. Además deben revisarse CPU,
memoria, PostgreSQL y los logs del backend durante la ejecución.
