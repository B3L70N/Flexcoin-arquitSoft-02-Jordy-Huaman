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

## Ejecución realizada el 28 de noviembre de 2026

El perfil tuvo un máximo configurado de 2000 usuarios virtuales. La serie de métricas reportó un pico observado de 1998 VUs; por tanto, no se afirma que 2000 VUs estuvieran activos simultáneamente.

| Métrica | Resultado |
|---|---:|
| Máximo de VUs configurado | 2000 |
| Pico de VUs observado | 1998 |
| Solicitudes HTTP | 258178 |
| Solicitudes por segundo | 536.76 |
| Solicitudes fallidas | 0.00 % |
| Iteraciones | 258177 |
| Duración promedio HTTP | 143.1 ms |
| Duración mediana HTTP | 36.93 ms |
| Percentil 95 HTTP | 658.66 ms |
| Duración máxima HTTP | 1.24 s |
| Comprobaciones aprobadas | 100 % |

**Resultado de esta ejecución:** no hubo errores HTTP ni fallaron las
comprobaciones, pero el percentil 95 fue de 658.66 ms y superó el umbral
exploratorio de 500 ms configurado en el script. Ese umbral no es todavía un
criterio de aceptación aprobado para EQ-02; la medida documentada para ese
escenario sigue pendiente de aprobación. La ejecución terminó con código 99
porque k6 detectó el umbral de latencia excedido, no por una caída del proceso.
El resultado solo describe las solicitudes de consulta de saldos en este
entorno local; no demuestra consistencia de transferencias ni disponibilidad
de producción.

La evidencia resumida de esta ejecución se conserva en esta sección. El archivo
JSON de resultados es una salida de muestras por evento y puede crecer mucho;
no se debe versionar sin filtrarlo o convertirlo a un resumen.
