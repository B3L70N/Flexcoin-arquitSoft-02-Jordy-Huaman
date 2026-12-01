import { initializeWalletUi } from "./wallet/ui.js";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api/v1").replace(/\/+$/, "");

const loginView = document.querySelector("#login-view");
const registerView = document.querySelector("#register-view");
const accountView = document.querySelector("#account-view");
const accountWorkspace = document.querySelector("#account-workspace");
const walletLinkGate = document.querySelector("#wallet-link-gate");
const walletGateTitle = document.querySelector("#wallet-gate-title");
const walletGateMessage = document.querySelector("#wallet-gate-message");
const walletGateAddress = document.querySelector("#wallet-gate-address");
const walletGateLinkButton = document.querySelector("#wallet-gate-link");
const walletGateLinkAnotherButton = document.querySelector("#wallet-gate-link-another");
const walletGateRetryButton = document.querySelector("#wallet-gate-retry");
const walletGateSwitchButton = document.querySelector("#wallet-gate-switch");
const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const registerNameInput = document.querySelector("#register-name");
const registerEmailInput = document.querySelector("#register-email");
const registerPasswordInput = document.querySelector("#register-password");
const submitButton = document.querySelector("#submit-button");
const registerSubmitButton = document.querySelector("#register-submit-button");
const passwordToggle = document.querySelector("#password-toggle");
const notice = document.querySelector("#notice");
const registerNotice = document.querySelector("#register-notice");
const accountNotice = document.querySelector("#account-notice");
const accountEmail = document.querySelector("#account-email");
const balanceContent = document.querySelector("#balance-content");
const logoutButton = document.querySelector("#logout-button");
const refreshBalanceButton = document.querySelector("#refresh-balance");
const demoCard = document.querySelector("#demo-card");
const tstBalanceCard = document.querySelector("#tst-balance-card");
const pageShell = document.querySelector(".page-shell");
const tstDemoEnabled = import.meta.env.VITE_ENABLE_TST_DEMO === "true";
const notificationToggle = document.querySelector("#notification-toggle");
const notificationPanel = document.querySelector("#notification-panel");
const notificationCount = document.querySelector("#notification-count");
const notificationsList = document.querySelector("#notifications-list");
const assistantToggle = document.querySelector("#assistant-toggle");
const assistantPanel = document.querySelector("#assistant-panel");
const assistantForm = document.querySelector("#assistant-form");
const assistantInput = document.querySelector("#assistant-input");
const assistantMessages = document.querySelector("#assistant-messages");
const assistantNotice = document.querySelector("#assistant-notice");
const themeToggle = document.querySelector("#theme-toggle");
const notificationDetailDialog = document.querySelector("#notification-detail-dialog");
const notificationDetailTitle = document.querySelector("#notification-detail-title");
const notificationDetailDescription = document.querySelector("#notification-detail-description");
const notificationDetailFields = document.querySelector("#notification-detail-fields");

let accessToken = null;
let signedInEmail = "";
let signedInName = "";
let walletUi = null;
let notificationTimer;

function applyTheme(theme, persist = false) {
  const selectedTheme = theme === "light" ? "light" : "night";
  document.documentElement.dataset.theme = selectedTheme;
  const isNight = selectedTheme === "night";
  themeToggle.textContent = isNight ? "Modo Claro" : "Modo Noche (Quilla)";
  themeToggle.setAttribute("aria-label", isNight ? "Cambiar a modo claro" : "Cambiar a modo noche de Quilla");
  themeToggle.setAttribute("aria-pressed", String(isNight));
  document.querySelector('meta[name="theme-color"]').content = isNight ? "#080c18" : "#f4f6fb";
  if (persist) {
    try { localStorage.setItem("quillacoin-theme", selectedTheme); } catch { /* El tema sigue activo hasta recargar. */ }
  }
}

applyTheme(document.documentElement.dataset.theme);
themeToggle.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "night" ? "light" : "night", true);
});

function handleWalletAccessState({ status, address = "", chainId, selectedChainId = chainId, linkedChainId }) {
  const wasRestricted = accountWorkspace.hidden;
  const requiresWalletLink = ["checking", "unlinked", "wrong-network", "foreign", "error"].includes(status);
  accountWorkspace.hidden = requiresWalletLink;
  walletLinkGate.hidden = !requiresWalletLink;
  notificationToggle.hidden = requiresWalletLink;
  assistantToggle.hidden = requiresWalletLink;
  walletGateAddress.textContent = requiresWalletLink ? address : "";
  walletGateLinkButton.hidden = status !== "unlinked";
  walletGateLinkAnotherButton.hidden = status !== "wrong-network" || selectedChainId === linkedChainId;
  if (status === "wrong-network") {
    walletGateLinkAnotherButton.textContent = selectedChainId === 137
      ? "Vincular también en Polygon PoS"
      : "Vincular también en Polygon Amoy";
  }
  walletGateRetryButton.hidden = status !== "error";
  const unsupportedNetwork = status === "unlinked" && ![137, 80002].includes(chainId);
  const targetChainId = [137, 80002].includes(linkedChainId) ? linkedChainId : 80002;
  const requiresNetworkSwitch = status === "wrong-network" || unsupportedNetwork;
  walletGateSwitchButton.hidden = !requiresNetworkSwitch;
  walletGateSwitchButton.dataset.chainId = String(targetChainId);
  walletGateSwitchButton.textContent = targetChainId === 137 ? "Cambiar a Polygon PoS" : "Cambiar a Polygon Amoy";

  const messages = {
    checking: ["Comprobando vinculación", "Estamos verificando que la dirección activa pertenezca a tu cuenta."],
    unlinked: ["Vincula tu wallet", unsupportedNetwork
      ? "Detectamos esta dirección, pero está en una red no compatible. Cámbiala a Polygon Amoy para comprobar la vinculación."
      : "Detectamos esta dirección en tu navegador. Vincúlala a tu cuenta para mostrar tus saldos y habilitar las operaciones."],
    "wrong-network": ["Wallet vinculada en otra red", `Esta dirección ya está vinculada a tu cuenta en ${targetChainId === 137 ? "Polygon PoS" : "Polygon Amoy"}. Puedes cambiar a esa red o vincular la misma dirección también en ${selectedChainId === 137 ? "Polygon PoS" : "Polygon Amoy"}.`],
    foreign: ["Wallet vinculada a otra cuenta", "Esta dirección ya pertenece a otra cuenta. Inicia sesión con la cuenta a la que está vinculada."],
    error: ["No pudimos comprobar la vinculación", "No fue posible confirmar si esta dirección está vinculada a tu cuenta. Inténtalo de nuevo."],
  };

  if (requiresWalletLink) {
    const [title, message] = messages[status];
    walletGateTitle.textContent = title;
    walletGateMessage.textContent = message;
    notificationPanel.hidden = true;
    notificationToggle.setAttribute("aria-expanded", "false");
    assistantPanel.hidden = true;
    assistantToggle.setAttribute("aria-expanded", "false");
    if (notificationTimer !== undefined) {
      window.clearInterval(notificationTimer);
      notificationTimer = undefined;
    }
    return;
  }

  if (!wasRestricted) return;
  if (tstDemoEnabled) void refreshBalances();
  void loadNotifications();
  if (notificationTimer === undefined) {
    notificationTimer = window.setInterval(() => void loadNotifications(), 30_000);
  }
}

demoCard.hidden = !tstDemoEnabled;
tstBalanceCard.hidden = !tstDemoEnabled;
refreshBalanceButton.hidden = !tstDemoEnabled;

class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

function showNotice(element, message, tone = "error") {
  element.textContent = message;
  element.dataset.tone = tone;
  element.hidden = false;
}

function clearNotice(element) {
  element.textContent = "";
  element.hidden = true;
  delete element.dataset.tone;
}

function messageForError(error) {
  if (error instanceof ApiError) {
    if (error.code === "INVALID_REQUEST") {
      return "Revisa tu nombre, correo y contraseña. La contraseña debe tener entre 12 y 128 caracteres.";
    }
    if (error.code === "INVALID_CREDENTIALS") {
      return "El correo o la contraseña no coinciden. Revisa tus datos e inténtalo de nuevo.";
    }
    if (error.code === "INVALID_BODY") {
      return "Revisa el formato del correo y que tu contraseña tenga al menos 12 caracteres.";
    }
    if (error.code === "ORIGIN_NOT_ALLOWED") {
      if (import.meta.env.DEV) {
        console.error("QuillaCoin rechazó el origen de la solicitud:", error);
      }
      return "No pudimos validar el acceso en este momento. Recarga la página e inténtalo de nuevo.";
    }
    if (error.status === 429) {
      return "Se alcanzó el límite de intentos. Espera unos minutos antes de volver a intentarlo.";
    }
    if (error.status >= 500) {
      return "El servicio no está disponible en este momento. Inténtalo nuevamente en unos minutos.";
    }
  }

  if (error instanceof TypeError) {
    if (import.meta.env.DEV) {
      console.error("No se pudo establecer comunicación con el servidor de QuillaCoin:", error.cause ?? error);
    }
    return "No pudimos conectar con el servidor en este momento. Si es la primera carga, espera unos segundos e inténtalo de nuevo.";
  }

  return "No se pudo completar la solicitud. Inténtalo nuevamente.";
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...options.headers,
      },
    });
  } catch (error) {
    throw new TypeError("No se pudo establecer conexión con la API", { cause: error });
  }

  if (response.status === 204) {
    if (!response.ok) {
      throw new ApiError(response.status, "REQUEST_FAILED");
    }
    return null;
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error("La API devolvió una respuesta inesperada.");
  }

  const payload = await response.json();
  if (!response.ok) {
    throw new ApiError(response.status, payload?.error?.code ?? "REQUEST_FAILED");
  }
  return payload;
}

function setBusy(isBusy) {
  submitButton.disabled = isBusy;
  loginForm.setAttribute("aria-busy", String(isBusy));
  submitButton.querySelector(".button-label").textContent = isBusy
    ? "Verificando acceso…"
    : "Entrar a mi cuenta";
}

function setRegisterBusy(isBusy) {
  registerSubmitButton.disabled = isBusy;
  registerForm.setAttribute("aria-busy", String(isBusy));
  registerSubmitButton.querySelector(".button-label").textContent = isBusy
    ? "Creando cuenta…"
    : "Crear cuenta";
}

function showLogin(message = "", tone = "error") {
  accessToken = null;
  signedInEmail = "";
  signedInName = "";
  pageShell.classList.remove("is-dashboard");
  walletUi?.deactivate();
  accountWorkspace.hidden = true;
  walletLinkGate.hidden = true;
  walletGateAddress.textContent = "";
  notificationToggle.hidden = false;
  assistantToggle.hidden = false;
  if (notificationTimer !== undefined) {
    window.clearInterval(notificationTimer);
    notificationTimer = undefined;
  }
  notificationPanel.hidden = true;
  assistantPanel.hidden = true;
  notificationToggle.setAttribute("aria-expanded", "false");
  assistantToggle.setAttribute("aria-expanded", "false");
  loginView.hidden = false;
  registerView.hidden = true;
  accountView.hidden = true;
  if (message) {
    showNotice(notice, message, tone);
  } else {
    clearNotice(notice);
  }
  clearNotice(accountNotice);
  emailInput.focus();
}

function showRegister() {
  pageShell.classList.remove("is-dashboard");
  loginView.hidden = true;
  registerView.hidden = false;
  accountView.hidden = true;
  accountWorkspace.hidden = true;
  walletLinkGate.hidden = true;
  clearNotice(notice);
  clearNotice(registerNotice);
  registerNameInput.focus();
}

function showAccount(email = "", name = "") {
  pageShell.classList.add("is-dashboard");
  loginView.hidden = true;
  registerView.hidden = true;
  accountView.hidden = false;
  accountEmail.textContent = name
    ? `${name} · ${email}`
    : email || "Tu sesión está activa";
  clearNotice(notice);
  clearNotice(accountNotice);
  handleWalletAccessState({ status: "checking" });
  walletUi?.activate();
}

function formatNotificationAmount(units, decimals) {
  if (typeof units !== "string" || !/^\d+$/.test(units) || !Number.isInteger(Number(decimals))) return "";
  const precision = Number(decimals);
  if (precision < 0 || precision > 36) return "";
  const value = BigInt(units);
  if (precision === 0) return value.toString();
  const scale = 10n ** BigInt(precision);
  const whole = value / scale;
  const fraction = (value % scale).toString().padStart(precision, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

function addNotificationDetailField(label, value) {
  if (!value) return;
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  if (value instanceof Node) description.append(value);
  else description.textContent = String(value);
  notificationDetailFields.append(term, description);
}

async function openNotificationDetail(item) {
  const token = accessToken;
  if (!item.readAt && token) {
    try {
      await request(`/notifications/${encodeURIComponent(item.id)}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
        credentials: "omit",
      });
      item = { ...item, readAt: new Date().toISOString() };
      await loadNotifications();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        showLogin("Tu sesión expiró. Inicia sesión para continuar.", "info");
        return;
      }
    }
  }

  const details = item.details ?? item.data ?? {};
  notificationDetailTitle.textContent = item.title;
  notificationDetailDescription.textContent = item.body;
  notificationDetailFields.replaceChildren();
  if (details.chainId) {
    addNotificationDetailField("Red", Number(details.chainId) === 137 ? "Polygon PoS" : "Polygon Amoy");
  }
  const amount = formatNotificationAmount(details.amountBaseUnits, details.decimals);
  if (amount) addNotificationDetailField("Monto", `${amount} USDC`);
  if (details.direction) addNotificationDetailField("Tipo", details.direction === "receive" || details.direction === "RECEIVE" ? "Recibido" : "Enviado");
  if (details.status) addNotificationDetailField("Estado observado", {
    pending: "Pendiente",
    confirmed: "Confirmado",
    failed: "Fallido",
  }[String(details.status).toLowerCase()] ?? details.status);
  if (details.fromAddress) addNotificationDetailField("Dirección origen", details.fromAddress);
  if (details.toAddress) addNotificationDetailField("Dirección destino", details.toAddress);
  if (details.txHash) {
    const explorer = document.createElement("a");
    explorer.href = `${Number(details.chainId) === 137 ? "https://polygonscan.com/tx/" : "https://amoy.polygonscan.com/tx/"}${encodeURIComponent(details.txHash)}`;
    explorer.target = "_blank";
    explorer.rel = "noopener noreferrer";
    explorer.textContent = details.txHash;
    addNotificationDetailField("Hash de transacción", explorer);
  }
  if (details.transactionCreatedAt) {
    const transactionTimestamp = new Date(details.transactionCreatedAt);
    if (!Number.isNaN(transactionTimestamp.valueOf())) {
      addNotificationDetailField("Fecha y hora del movimiento", new Intl.DateTimeFormat("es-PE", {
        dateStyle: "full", timeStyle: "medium", timeZoneName: "short",
      }).format(transactionTimestamp));
    }
  }
  const timestamp = new Date(item.createdAt);
  if (!Number.isNaN(timestamp.valueOf())) {
    addNotificationDetailField("Fecha y hora", new Intl.DateTimeFormat("es-PE", {
      dateStyle: "full", timeStyle: "medium", timeZoneName: "short",
    }).format(timestamp));
  }
  if (item.type === "RISK_ADVISORY" || item.data?.nonBinding === true) {
    addNotificationDetailField("Alcance", "Evaluación informativa no vinculante");
  }
  notificationDetailDialog.showModal();
}

function renderNotifications(items) {
  notificationsList.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "muted-copy";
    empty.textContent = "No hay notificaciones recientes.";
    notificationsList.append(empty);
    return;
  }
  for (const item of items) {
    const card = document.createElement("article");
    card.className = "notification-item";
    if (!item.readAt) card.classList.add("is-unread");
    const open = document.createElement("button");
    open.type = "button";
    open.className = "notification-open";
    open.addEventListener("click", () => void openNotificationDetail(item));
    const title = document.createElement("strong");
    title.textContent = item.title;
    const body = document.createElement("p");
    body.textContent = item.body;
    const state = document.createElement("span");
    state.className = "notification-state";
    state.textContent = item.readAt ? "Leída" : "Nueva";
    open.append(title, body, state);
    if (item.type === "RISK_ADVISORY" || item.data?.nonBinding === true) {
      const label = document.createElement("span");
      label.className = "nonbinding-label";
      label.textContent = "Sugerencia automática no vinculante";
      open.append(label);
    }
    card.append(open);
    notificationsList.append(card);
  }
}

async function loadNotifications() {
  const token = accessToken;
  if (!token) return;
  try {
    const result = await request("/notifications?limit=30", {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "omit",
    });
    if (accessToken !== token) return;
    if (!Array.isArray(result?.notifications)) return;
    notificationCount.textContent = String(result.unreadCount ?? 0);
    notificationCount.hidden = !(result.unreadCount > 0);
    renderNotifications(result.notifications);
  } catch (error) {
    if (accessToken !== token) return;
    if (error instanceof ApiError && error.status === 401) showLogin("Tu sesión expiró. Inicia sesión para continuar.", "info");
  }
}

function appendAssistantMessage(text, role) {
  const message = document.createElement("p");
  message.className = `assistant-message ${role === "user" ? "is-user" : ""}`;
  message.textContent = text;
  assistantMessages.append(message);
  assistantMessages.scrollTop = assistantMessages.scrollHeight;
}

function formatUnits(units, decimals) {
  if (typeof units !== "string" || !/^\d+$/.test(units)) {
    throw new Error("La API devolvió un saldo con formato inválido.");
  }
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
    throw new Error("La API devolvió una precisión de activo inválida.");
  }

  const scale = 10n ** BigInt(decimals);
  const value = BigInt(units);
  const whole = value / scale;
  const fraction = value % scale;
  const formattedWhole = new Intl.NumberFormat("es-PE", {
    maximumFractionDigits: 0,
  }).format(whole);

  if (decimals === 0 || fraction === 0n) {
    return formattedWhole;
  }

  const formattedFraction = fraction
    .toString()
    .padStart(decimals, "0")
    .replace(/0+$/, "");
  return `${formattedWhole}.${formattedFraction}`;
}

function renderBalanceRows(balances) {
  balanceContent.classList.remove("is-message");
  balanceContent.replaceChildren();

  if (balances.length === 0) {
    balanceContent.classList.add("is-message");
    balanceContent.textContent = "Aún no hay saldos disponibles para esta cuenta.";
    return;
  }

  const list = document.createElement("div");
  list.className = "balance-list";
  for (const balance of balances) {
    const row = document.createElement("div");
    row.className = "balance-row";
    const amount = document.createElement("strong");
    const asset = document.createElement("span");
    amount.textContent = formatUnits(balance.availableUnits, balance.decimals);
    asset.textContent = balance.asset;
    row.append(amount, asset);
    list.append(row);
  }
  balanceContent.append(list);
}

async function refreshBalances() {
  const token = accessToken;
  if (!token) {
    return;
  }

  refreshBalanceButton.disabled = true;
  balanceContent.classList.add("is-message");
  balanceContent.replaceChildren();
  const loader = document.createElement("span");
  loader.className = "balance-loader";
  loader.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.textContent = "Consultando saldo…";
  balanceContent.append(loader, label);

  try {
    const result = await request("/saldos", {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "omit",
    });
    if (accessToken !== token) return;
    if (!result || !Array.isArray(result.balances)) {
      throw new Error("La API devolvió una lista de saldos inválida.");
    }
    renderBalanceRows(result.balances);
    clearNotice(accountNotice);
  } catch (error) {
    if (accessToken !== token) return;
    if (error instanceof ApiError && error.status === 401) {
      showLogin("Tu sesión expiró. Inicia sesión para continuar.", "info");
      return;
    }
    balanceContent.classList.add("is-message");
    balanceContent.textContent = "No se pudo consultar el saldo. Puedes intentarlo de nuevo.";
    showNotice(accountNotice, messageForError(error));
  } finally {
    refreshBalanceButton.disabled = false;
  }
}

async function restoreSession() {
  try {
    const session = await request("/auth/refresh", {
      method: "POST",
      credentials: "include",
    });
    if (typeof session?.accessToken !== "string") {
      throw new Error("La API no devolvió un token de acceso válido.");
    }

    accessToken = session.accessToken;
    const profile = await request("/auth/me", {
      headers: { Authorization: `Bearer ${accessToken}` },
      credentials: "omit",
    });
    signedInEmail = profile?.user?.email ?? "";
    signedInName = profile?.user?.name ?? "";
    showAccount(signedInEmail, signedInName);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return;
    }
    if (error instanceof ApiError && error.code === "ORIGIN_NOT_ALLOWED") {
      showNotice(notice, messageForError(error));
      return;
    }
    if (error instanceof TypeError) {
      showNotice(notice, messageForError(error), "info");
      return;
    }
    if (accessToken) {
      showAccount(signedInEmail);
      showNotice(accountNotice, messageForError(error), "info");
      return;
    }
    showNotice(notice, messageForError(error), "info");
  }
}

walletUi = initializeWalletUi({
  request,
  getAccessToken: () => accessToken,
  showSessionExpired: () => showLogin("Tu sesión expiró. Inicia sesión para continuar.", "info"),
  messageForError,
  onWalletAccessState: handleWalletAccessState,
});


loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearNotice(notice);

  if (!loginForm.reportValidity()) {
    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  setBusy(true);

  try {
    const session = await request("/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (typeof session?.accessToken !== "string") {
      throw new Error("La API no devolvió un token de acceso válido.");
    }

    accessToken = session.accessToken;
    signedInEmail = session.user?.email ?? email;
    signedInName = session.user?.name ?? "";
    passwordInput.value = "";
    showAccount(signedInEmail, signedInName);
  } catch (error) {
    showNotice(notice, messageForError(error));
  } finally {
    setBusy(false);
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearNotice(registerNotice);

  if (!registerForm.reportValidity()) {
    return;
  }

  const name = registerNameInput.value.trim();
  const email = registerEmailInput.value.trim();
  const password = registerPasswordInput.value;
  setRegisterBusy(true);

  try {
    const body = JSON.stringify({ name, email, password });
    await request("/auth/register", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body,
    });

    const session = await request("/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (typeof session?.accessToken !== "string") {
      throw new Error("La API no devolvió un token de acceso válido.");
    }

    accessToken = session.accessToken;
    signedInEmail = session.user?.email ?? email;
    signedInName = session.user?.name ?? name;
    registerPasswordInput.value = "";
    showAccount(signedInEmail, signedInName);
  } catch (error) {
    showNotice(registerNotice, messageForError(error));
  } finally {
    setRegisterBusy(false);
  }
});

document.querySelector("#show-register").addEventListener("click", showRegister);
document.querySelector("#show-login").addEventListener("click", () => showLogin());

notificationToggle.addEventListener("click", () => {
  notificationPanel.hidden = !notificationPanel.hidden;
  notificationToggle.setAttribute("aria-expanded", String(!notificationPanel.hidden));
  if (!notificationPanel.hidden) void loadNotifications();
});
document.querySelector("#refresh-notifications").addEventListener("click", loadNotifications);
document.querySelector("#notification-detail-close").addEventListener("click", () => notificationDetailDialog.close());
notificationDetailDialog.addEventListener("click", (event) => {
  if (event.target === notificationDetailDialog) notificationDetailDialog.close();
});
assistantToggle.addEventListener("click", () => {
  assistantPanel.hidden = !assistantPanel.hidden;
  assistantToggle.setAttribute("aria-expanded", String(!assistantPanel.hidden));
  if (!assistantPanel.hidden) assistantInput.focus();
});
document.querySelector("#assistant-close").addEventListener("click", () => {
  assistantPanel.hidden = true;
  assistantToggle.setAttribute("aria-expanded", "false");
});
assistantForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!accessToken || !assistantForm.reportValidity()) return;
  const mensaje = assistantInput.value.trim();
  if (!mensaje) return;
  assistantInput.value = "";
  appendAssistantMessage(mensaje, "user");
  const submit = assistantForm.querySelector("button[type='submit']");
  submit.disabled = true;
  clearNotice(assistantNotice);
  try {
    const result = await request("/asistente/mensajes", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      credentials: "omit",
      body: JSON.stringify({ mensaje }),
    });
    if (typeof result?.respuesta !== "string") throw new Error("Respuesta del asistente inválida");
    appendAssistantMessage(result.respuesta, "assistant");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      showLogin("Tu sesión expiró. Inicia sesión para continuar.", "info");
    } else if (error instanceof ApiError && error.status === 429) {
      showNotice(assistantNotice, "Alcanzaste el límite temporal del asistente. Espera un momento e inténtalo de nuevo.", "info");
    } else {
      showNotice(assistantNotice, "El asistente no está disponible en este momento.", "info");
    }
  } finally {
    submit.disabled = false;
  }
});

passwordToggle.addEventListener("click", () => {
  const willShow = passwordInput.type === "password";
  passwordInput.type = willShow ? "text" : "password";
  passwordToggle.textContent = willShow ? "Ocultar" : "Mostrar";
  passwordToggle.setAttribute("aria-label", willShow ? "Ocultar contraseña" : "Mostrar contraseña");
  passwordToggle.setAttribute("aria-pressed", String(willShow));
  passwordInput.focus();
});

refreshBalanceButton.addEventListener("click", refreshBalances);

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  showNotice(accountNotice, "Cerrando sesión…", "info");
  try {
    await request("/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    passwordInput.value = "";
    showLogin("Has cerrado sesión correctamente.", "info");
  } catch (error) {
    showNotice(accountNotice, messageForError(error));
  } finally {
    logoutButton.disabled = false;
  }
});

restoreSession();
