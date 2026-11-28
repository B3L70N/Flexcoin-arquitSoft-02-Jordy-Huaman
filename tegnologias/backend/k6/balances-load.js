import http from "k6/http";
import { check, sleep } from "k6";

const baseUrl = __ENV.BASE_URL || "http://localhost:3000";
const email = __ENV.TEST_EMAIL || "jordy@test.com";
const password = __ENV.TEST_PASSWORD || "Password123!";

export const options = {
  stages: [
    { duration: "30s", target: 10 },
    { duration: "1m", target: 50 },
    { duration: "1m", target: 100 },
    { duration: "1m", target: 250 },
    { duration: "1m", target: 500 },
    { duration: "1m", target: 1000 },
    { duration: "2m", target: 2000 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
  },
};

export function setup() {
  const response = http.post(
    `${baseUrl}/api/v1/auth/login`,
    JSON.stringify({ email, password }),
    {
      headers: { "Content-Type": "application/json" },
    },
  );

  check(response, {
    "login status is 200": (result) => result.status === 200,
  });

  if (response.status !== 200) {
    throw new Error(`Login falló con HTTP ${response.status}: ${response.body}`);
  }

  return { accessToken: response.json("accessToken") };
}

export default function (data) {
  const response = http.get(`${baseUrl}/api/v1/saldos`, {
    headers: {
      Authorization: `Bearer ${data.accessToken}`,
    },
    tags: { endpoint: "balances" },
  });

  check(response, {
    "balances status is 200": (result) => result.status === 200,
    "balances payload is valid": (result) => {
      try {
        return Array.from(Object.keys(result.json())).includes("balances");
      } catch {
        return false;
      }
    },
  });

  sleep(1);
}
