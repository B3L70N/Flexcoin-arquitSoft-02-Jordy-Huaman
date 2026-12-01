import QRCode from "qrcode";
import { signMessage } from "@wagmi/core";
import {
  changeWalletNetwork,
  connectInjectedWallet,
  disconnectWallet,
  estimateUsdcTransfer,
  formatUnits,
  getConnectedWallet,
  getNetworkLabel,
  normalizeWalletAddress,
  readTransactionReceipt,
  readWalletBalances,
  submitUsdcTransfer,
  waitForTransaction,
  walletNetworks,
  watchConnectedWallet,
} from "./client.js";
import { wagmiConfig } from "./config.js";

const supportedChainIds = walletNetworks.map(({ chain }) => chain.id);

function getElement(selector) {
  const element = document.querySelector(selector);
  if (!element) {
    throw new Error(`No se encontró el elemento requerido: ${selector}`);
  }
  return element;
}

function formatExact(value) {
  const [whole, fraction = ""] = String(value).split(".");
  const groupedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction ? `${groupedWhole}.${fraction}` : groupedWhole;
}

function isSupportedChain(chainId) {
  return supportedChainIds.includes(chainId);
}

function explorerUrl(chainId, hash) {
  const baseUrl = chainId === 137
    ? "https://polygonscan.com/tx/"
    : "https://amoy.polygonscan.com/tx/";
  return `${baseUrl}${encodeURIComponent(hash)}`;
}

function isRejectedByWallet(error) {
  return error?.code === 4001 ||
    error?.cause?.code === 4001 ||
    error?.name === "UserRejectedRequestError";
}

const knownErrors = new Set([
  "Ingresa una dirección EVM válida.",
  "La dirección tiene un checksum EVM inválido.",
  "Configura el contrato USDC de prueba para Polygon Amoy antes de enviar.",
  "El saldo USDC es insuficiente para este envío.",
  "El saldo POL no alcanza para cubrir el gas estimado y su margen.",
  "Ingresa un monto USDC mayor que cero y con formato válido.",
  "No hay un cliente RPC disponible para esta red.",
  "No se encontró una billetera EVM inyectada.",
]);

const apiErrorMessages = {
  ADDRESS_ALREADY_SAVED: "Esta dirección ya está guardada para esa red.",
  INVALID_WALLET_ADDRESS: "La dirección EVM no es válida.",
  INVALID_USDC_CONTRACT: "El contrato no coincide con USDC para la red seleccionada.",
  SAVED_ADDRESS_NOT_FOUND: "La dirección guardada ya no existe.",
  TRANSACTION_ALREADY_REGISTERED: "El hash ya está registrado en otra cuenta.",
  TRANSACTION_METADATA_MISMATCH: "El hash ya está guardado con datos distintos.",
  UNSUPPORTED_CHAIN: "Selecciona Polygon Amoy o Polygon PoS.",
  USDC_CONTRACT_NOT_CONFIGURED: "Configura el contrato USDC de prueba de Amoy en frontend y backend.",
  WALLET_ALREADY_LINKED: "Esta wallet ya está vinculada a otra cuenta. Inicia sesión con la cuenta a la que está vinculada.",
  WALLET_NOT_LINKED: "Vincula esta wallet a tu cuenta antes de guardar envíos.",
};

function errorText(error, messageForError) {
  if (isRejectedByWallet(error)) {
    return "Cancelaste la solicitud en tu billetera.";
  }
  if (error?.code && apiErrorMessages[error.code]) {
    return apiErrorMessages[error.code];
  }
  if (error instanceof Error && knownErrors.has(error.message)) {
    return error.message;
  }
  if (error?.status === 401) {
    return "Tu sesión expiró. Inicia sesión nuevamente.";
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return messageForError(error);
}

function setNotice(element, message, tone = "error") {
  element.textContent = message;
  element.dataset.tone = tone;
  element.hidden = false;
}

function clearNotice(element) {
  element.textContent = "";
  element.hidden = true;
  delete element.dataset.tone;
}

export function initializeWalletUi({
  request,
  getAccessToken,
  showSessionExpired,
  messageForError,
  onWalletAccessState,
}) {
  const elements = {
    accountNotice: getElement("#account-notice"),
    addressForm: getElement("#saved-address-form"),
    addressList: getElement("#saved-addresses-list"),
    addressNotice: getElement("#address-notice"),
    addressNetworkName: getElement("#address-network-name"),
    amount: getElement("#send-amount"),
    connectButton: getElement("#connect-wallet-button"),
    copyAddressButton: getElement("#copy-wallet-address"),
    copyReceiveButton: getElement("#copy-receive-address"),
    currentAddress: getElement("#wallet-address"),
    disconnectButton: getElement("#disconnect-wallet-button"),
    estimateButton: getElement("#estimate-send-button"),
    historyList: getElement("#transactions-list"),
    historyNotice: getElement("#history-notice"),
    historyAddressExplorer: getElement("#connected-address-explorer"),
    linkButton: getElement("#link-wallet-button"),
    networkSelect: getElement("#network-select"),
    networkStatus: getElement("#network-status"),
    polBalance: getElement("#pol-balance"),
    qrCanvas: getElement("#receive-qr"),
    receiveAddress: getElement("#receive-address"),
    receiveNetworkLabel: getElement("#receive-network-label"),
    refreshChainButton: getElement("#refresh-chain-data"),
    refreshHistoryButton: getElement("#refresh-history-button"),
    recipient: getElement("#send-recipient"),
    savedAddress: getElement("#saved-address-value"),
    savedAddressLabel: getElement("#saved-address-label"),
    savedRecipientSelect: getElement("#saved-recipient-select"),
    sendEstimate: getElement("#send-estimate"),
    sendForm: getElement("#send-form"),
    sendNetworkConfirm: getElement("#send-network-confirm"),
    sendNetworkName: getElement("#send-network-name"),
    sendNotice: getElement("#send-notice"),
    submitSendButton: getElement("#submit-send-button"),
    switchNetworkButton: getElement("#switch-network-button"),
    tabs: [...document.querySelectorAll("[data-wallet-tab]")],
    tabPanels: [...document.querySelectorAll("[data-wallet-panel]")],
    transactionRetryButton: getElement("#retry-transaction-record-button"),
    usdcBalance: getElement("#usdc-balance"),
    usdcBalanceNote: getElement("#usdc-balance-note"),
    walletInfo: getElement("#wallet-info"),
    linkAnotherNetworkButton: getElement("#wallet-link-another-network"),
    walletGateLinkButton: getElement("#wallet-gate-link"),
    walletGateLinkAnotherButton: getElement("#wallet-gate-link-another"),
    walletGateRetryButton: getElement("#wallet-gate-retry"),
    walletLinkBadge: getElement("#wallet-link-badge"),
  };

  let active = false;
  let connectListenerBound = false;
  let accountWatcher;
  let balanceTimer;
  let linkedWallets = [];
  let walletListLoaded = false;
  let walletCheckFailed = false;
  let walletCheckSequence = 0;
  let linkConflict = false;
  let savedAddresses = [];
  let connectedAddress = "";
  let connectedChainId;
  let currentEstimate;
  let transactionToRecord;

  function accessToken() {
    return getAccessToken();
  }

  async function api(path, options = {}) {
    const token = accessToken();
    if (!token) {
      throw new Error("Inicia sesión para continuar.");
    }

    try {
      return await request(path, {
        ...options,
        credentials: "omit",
        headers: {
          ...options.headers,
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error) {
      if (error?.status === 401) {
        showSessionExpired();
      }
      throw error;
    }
  }

  function showError(element, error, tone = "error") {
    setNotice(element, errorText(error, messageForError), tone);
  }

  function showMetaMaskInstallNotice() {
    clearNotice(elements.accountNotice);
    elements.accountNotice.append(
      document.createTextNode("No se detectó una wallet compatible. "),
    );
    const link = document.createElement("a");
    link.href = "https://metamask.io/download/";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Instalar MetaMask";
    elements.accountNotice.append(link);
    elements.accountNotice.dataset.tone = "error";
    elements.accountNotice.hidden = false;
  }

  function selectedChainId() {
    return Number(elements.networkSelect.value);
  }

  function linkedWalletForCurrentAccount() {
    return Boolean(
      connectedAddress &&
      Number.isInteger(connectedChainId) &&
      linkedWallets.some(
        (wallet) =>
          wallet.chainId === connectedChainId &&
          wallet.address.toLowerCase() === connectedAddress.toLowerCase(),
      ),
    );
  }

  function linkedWalletForAddress() {
    return connectedAddress
      ? linkedWallets.find((wallet) => wallet.address.toLowerCase() === connectedAddress.toLowerCase())
      : undefined;
  }

  function walletStateIsCurrent(sequence, address, chainId, token) {
    return active &&
      sequence === walletCheckSequence &&
      token === accessToken() &&
      address.toLowerCase() === connectedAddress.toLowerCase() &&
      chainId === connectedChainId &&
      linkedWalletForCurrentAccount();
  }

  function notifyWalletAccessState() {
    if (!onWalletAccessState) return;
    const status = !connectedAddress
      ? "none"
      : linkConflict
        ? "foreign"
        : !walletListLoaded
          ? walletCheckFailed ? "error" : "checking"
          : linkedWalletForCurrentAccount()
            ? "linked"
            : linkedWalletForAddress() ? "wrong-network" : "unlinked";
    onWalletAccessState({
      status,
      address: connectedAddress,
      chainId: connectedChainId,
      selectedChainId: selectedChainId(),
      linkedChainId: linkedWalletForAddress()?.chainId,
    });
  }

  function updateNetworkLabels() {
    const label = getNetworkLabel(selectedChainId());
    elements.sendNetworkName.textContent = label;
    elements.addressNetworkName.textContent = label;
  }

  function updateWalletControls() {
    const connected = Boolean(connectedAddress);
    const chainIsSupported = isSupportedChain(connectedChainId);
    const isLinked = linkedWalletForCurrentAccount();
    const selectedChainIsSupported = isSupportedChain(selectedChainId());
    const selectedNetworkAlreadyLinked = connected && accountHasLinkedWallet(selectedChainId(), connectedAddress);
    const addressLinkedOnAnotherNetwork = connected && Boolean(linkedWalletForAddress()) && !selectedNetworkAlreadyLinked;
    elements.connectButton.hidden = connected;
    elements.walletInfo.hidden = !connected;
    elements.currentAddress.textContent = connectedAddress || "";
    elements.historyAddressExplorer.hidden = !connectedAddress || !isSupportedChain(connectedChainId);
    if (connectedAddress && isSupportedChain(connectedChainId)) {
      const explorerBase = connectedChainId === 137
        ? "https://polygonscan.com/address/"
        : "https://amoy.polygonscan.com/address/";
      elements.historyAddressExplorer.href = `${explorerBase}${encodeURIComponent(connectedAddress)}`;
      elements.historyAddressExplorer.textContent = connectedChainId === 137
        ? "Ver mi dirección en Polygonscan"
        : "Ver mi dirección en Amoy Polygonscan";
    }
    elements.walletLinkBadge.textContent = !connected
      ? "NO CONECTADA"
      : isLinked
        ? "VINCULADA"
        : "CONECTADA";
    elements.linkButton.hidden = !connected || isLinked || !chainIsSupported;
    elements.linkButton.disabled = !active;
    elements.linkAnotherNetworkButton.hidden = !addressLinkedOnAnotherNetwork || !selectedChainIsSupported;
    elements.linkAnotherNetworkButton.textContent = selectedChainId() === 137
      ? "Vincular también en Polygon PoS"
      : "Vincular también en Polygon Amoy";
    elements.linkAnotherNetworkButton.disabled = !active || !walletListLoaded || selectedNetworkAlreadyLinked;
    elements.walletGateLinkButton.disabled = !active || !connected || !chainIsSupported || !walletListLoaded || isLinked;
    elements.walletGateLinkAnotherButton.disabled = !active || !connected || !selectedChainIsSupported || !walletListLoaded || selectedNetworkAlreadyLinked;
    elements.walletGateRetryButton.disabled = !active;
    elements.switchNetworkButton.disabled =
      !connected || selectedChainId() === connectedChainId;
    elements.networkSelect.disabled = !active;
    elements.disconnectButton.disabled = !active;
    elements.copyAddressButton.disabled = !connected;
    updateNetworkLabels();
    notifyWalletAccessState();

    if (!connected) {
      elements.networkStatus.textContent = "Conecta una billetera para consultar Polygon.";
      elements.networkStatus.dataset.tone = "";
      return;
    }
    if (!chainIsSupported) {
      elements.networkStatus.textContent =
        "La billetera está en una red no compatible. Elige Polygon Amoy o Polygon PoS y pulsa «Cambiar red».";
      elements.networkStatus.dataset.tone = "error";
      return;
    }
    if (connectedChainId !== selectedChainId()) {
      elements.networkStatus.textContent =
        `La billetera está en ${getNetworkLabel(connectedChainId)}. Pulsa «Cambiar red» para usar ${getNetworkLabel(selectedChainId())}.`;
      elements.networkStatus.dataset.tone = "error";
      return;
    }
    elements.networkStatus.textContent = `${getNetworkLabel(connectedChainId)} seleccionada.`;
    elements.networkStatus.dataset.tone = "";
  }

  function setBalance(element, status, asset) {
    element.classList.remove("is-message");
    if (!connectedAddress) {
      element.textContent = "Conecta tu wallet";
      element.classList.add("is-message");
      return;
    }
    if (!isSupportedChain(connectedChainId)) {
      element.textContent = "Red no compatible";
      element.classList.add("is-message");
      return;
    }
    if (status.status === "unconfigured") {
      element.textContent = "Contrato de prueba no configurado";
      element.classList.add("is-message");
      return;
    }
    if (status.status !== "available" || status.value === null) {
      element.textContent = "RPC no disponible; saldo desconocido";
      element.classList.add("is-message");
      return;
    }
    element.textContent = `${formatExact(status.value)} ${asset}`;
  }

  async function refreshChainData() {
    if (!active) {
      return;
    }
    if (connectedAddress && !linkedWalletForCurrentAccount()) {
      return;
    }
    if (!connectedAddress) {
      setBalance(elements.usdcBalance, { status: "loading" }, "USDC");
      setBalance(elements.polBalance, { status: "loading" }, "POL");
      elements.usdcBalanceNote.textContent = "Conecta una wallet para consultar el saldo.";
      updateWalletControls();
      return;
    }
    if (!isSupportedChain(connectedChainId)) {
      setBalance(elements.usdcBalance, { status: "unsupported" }, "USDC");
      setBalance(elements.polBalance, { status: "unsupported" }, "POL");
      elements.usdcBalanceNote.textContent = "La red conectada no está habilitada.";
      updateWalletControls();
      return;
    }
    if (connectedChainId !== selectedChainId()) {
      updateWalletControls();
      return;
    }

    const sequence = walletCheckSequence;
    const address = connectedAddress;
    const chainId = connectedChainId;
    const token = accessToken();

    elements.usdcBalance.textContent = "Consultando saldo…";
    elements.polBalance.textContent = "Consultando saldo…";
    elements.usdcBalance.classList.add("is-message");
    elements.polBalance.classList.add("is-message");
    elements.networkStatus.textContent = `Consultando RPC de ${getNetworkLabel(connectedChainId)}…`;
    elements.networkStatus.dataset.tone = "";

    try {
      const balances = await readWalletBalances(address, chainId);
      if (!walletStateIsCurrent(sequence, address, chainId, token)) return;
      setBalance(elements.usdcBalance, balances.usdc, "USDC");
      setBalance(elements.polBalance, balances.pol, "POL");

      if (balances.usdc.status === "unconfigured") {
        elements.usdcBalanceNote.textContent =
          "Configura VITE_POLYGON_AMOY_USDC_ADDRESS; el contrato de mainnet no se usa en Amoy.";
      } else {
        elements.usdcBalanceNote.textContent =
          "Saldo leído directamente del contrato configurado en la red seleccionada.";
      }

      const rpcHealthy =
        balances.pol.status === "available" ||
        balances.usdc.status === "available" ||
        balances.usdc.status === "unconfigured";
      elements.networkStatus.textContent = rpcHealthy
        ? `RPC disponible en ${getNetworkLabel(connectedChainId)}.`
        : `RPC no disponible en ${getNetworkLabel(connectedChainId)}; los saldos aparecen como desconocidos, no como cero.`;
      elements.networkStatus.dataset.tone = rpcHealthy ? "success" : "error";
    } catch {
      if (!walletStateIsCurrent(sequence, address, chainId, token)) return;
      setBalance(elements.usdcBalance, { status: "unknown" }, "USDC");
      setBalance(elements.polBalance, { status: "unknown" }, "POL");
      elements.usdcBalanceNote.textContent = "No se pudo consultar el RPC configurado.";
      elements.networkStatus.textContent =
        `RPC no disponible en ${getNetworkLabel(connectedChainId)}; los saldos son desconocidos.`;
      elements.networkStatus.dataset.tone = "error";
    }
  }

  function clearQr() {
    const context = elements.qrCanvas.getContext("2d");
    context?.clearRect(0, 0, elements.qrCanvas.width, elements.qrCanvas.height);
    elements.receiveAddress.textContent = "—";
    elements.receiveNetworkLabel.textContent = "Conecta tu wallet";
    elements.copyReceiveButton.disabled = true;
  }

  async function updateReceiveView() {
    if (!connectedAddress || !isSupportedChain(connectedChainId) || !linkedWalletForCurrentAccount()) {
      clearQr();
      return;
    }
    elements.receiveAddress.textContent = connectedAddress;
    elements.receiveNetworkLabel.textContent = getNetworkLabel(connectedChainId);
    elements.copyReceiveButton.disabled = false;
    try {
      await QRCode.toCanvas(elements.qrCanvas, connectedAddress, {
        width: 220,
        margin: 1,
        errorCorrectionLevel: "M",
        color: { dark: "#202943", light: "#ffffff" },
      });
    } catch {
      const context = elements.qrCanvas.getContext("2d");
      context?.clearRect(0, 0, elements.qrCanvas.width, elements.qrCanvas.height);
      setNotice(elements.accountNotice, "No se pudo generar el código QR. Puedes copiar la dirección pública.", "error");
    }
  }

  async function copyAddress(value, successMessage) {
    if (!value) {
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setNotice(elements.accountNotice, successMessage, "success");
    } catch (error) {
      showError(elements.accountNotice, error);
    }
  }

  async function loadLinkedWallets(sequence = walletCheckSequence) {
    if (!accessToken()) {
      linkedWallets = [];
      walletListLoaded = false;
      updateWalletControls();
      return false;
    }
    try {
      const result = await api("/wallets");
      if (!Array.isArray(result?.wallets)) {
        throw new Error("La API devolvió una lista de wallets inválida.");
      }
      if (!active || sequence !== walletCheckSequence) return false;
      linkedWallets = result.wallets;
      walletListLoaded = true;
      walletCheckFailed = false;
      linkConflict = false;
      updateWalletControls();
      return true;
    } catch (error) {
      if (!active || sequence !== walletCheckSequence) return false;
      walletListLoaded = false;
      walletCheckFailed = true;
      updateWalletControls();
      if (error?.status !== 401) {
        showError(elements.accountNotice, error);
      }
      return false;
    }
  }

  async function loadSavedAddresses() {
    if (!accessToken() || (connectedAddress && !linkedWalletForCurrentAccount())) {
      return;
    }
    const sequence = walletCheckSequence;
    const token = accessToken();
    const chainId = selectedChainId();
    try {
      const result = await api(`/saved-addresses?chainId=${chainId}`);
      if (sequence !== walletCheckSequence || token !== accessToken() || (connectedAddress && !linkedWalletForCurrentAccount())) return;
      if (!Array.isArray(result?.addresses)) {
        throw new Error("La API devolvió una libreta de direcciones inválida.");
      }
      savedAddresses = result.addresses;
      renderSavedAddresses();
    } catch (error) {
      if (sequence !== walletCheckSequence || token !== accessToken()) return;
      if (error?.status !== 401) {
        showError(elements.addressNotice, error);
      }
    }
  }

  function renderSavedAddresses() {
    elements.addressList.replaceChildren();
    elements.savedRecipientSelect.replaceChildren();
    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "Elegir contacto (opcional)";
    elements.savedRecipientSelect.append(defaultOption);

    for (const savedAddress of savedAddresses) {
      const option = document.createElement("option");
      option.value = savedAddress.id;
      option.textContent = `${savedAddress.label} · ${savedAddress.address.slice(0, 8)}…`;
      elements.savedRecipientSelect.append(option);

      const item = document.createElement("article");
      item.className = "saved-address-item";
      const details = document.createElement("div");
      details.className = "saved-address-details";
      const label = document.createElement("strong");
      label.textContent = savedAddress.label;
      const address = document.createElement("code");
      address.textContent = savedAddress.address;
      const network = document.createElement("span");
      network.className = "transaction-meta";
      network.textContent = getNetworkLabel(savedAddress.chainId);
      details.append(label, address, network);

      const actions = document.createElement("div");
      actions.className = "saved-address-actions";
      const copyButton = document.createElement("button");
      copyButton.className = "secondary-button";
      copyButton.type = "button";
      copyButton.textContent = "Copiar";
      copyButton.addEventListener("click", () =>
        copyAddress(savedAddress.address, "Dirección copiada."),
      );
      const deleteButton = document.createElement("button");
      deleteButton.className = "secondary-button";
      deleteButton.type = "button";
      deleteButton.textContent = "Eliminar";
      deleteButton.dataset.deleteAddress = savedAddress.id;
      actions.append(copyButton, deleteButton);
      item.append(details, actions);
      elements.addressList.append(item);
    }

    if (savedAddresses.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted-copy";
      empty.textContent = "No tienes direcciones guardadas para esta red.";
      elements.addressList.append(empty);
    }
  }

  async function handleAddressSubmit(event) {
    event.preventDefault();
    clearNotice(elements.addressNotice);
    if (!elements.addressForm.reportValidity()) {
      return;
    }
    if (!getElement("#saved-address-network-confirm").checked) {
      setNotice(elements.addressNotice, "Confirma la red antes de guardar la dirección.");
      return;
    }

    let address;
    try {
      address = normalizeWalletAddress(elements.savedAddress.value.trim());
    } catch (error) {
      showError(elements.addressNotice, error);
      return;
    }

    const button = elements.addressForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await api("/saved-addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: elements.savedAddressLabel.value.trim(),
          address,
          chainId: selectedChainId(),
        }),
      });
      elements.addressForm.reset();
      updateNetworkLabels();
      setNotice(elements.addressNotice, "Dirección guardada para la red seleccionada.", "success");
      await loadSavedAddresses();
    } catch (error) {
      if (error?.status !== 401) {
        showError(elements.addressNotice, error);
      }
    } finally {
      button.disabled = false;
    }
  }

  async function handleAddressListClick(event) {
    const button = event.target.closest("[data-delete-address]");
    if (!button) {
      return;
    }
    button.disabled = true;
    try {
      await api(`/saved-addresses/${encodeURIComponent(button.dataset.deleteAddress)}`, {
        method: "DELETE",
      });
      setNotice(elements.addressNotice, "Dirección eliminada.", "success");
      await loadSavedAddresses();
    } catch (error) {
      if (error?.status !== 401) {
        showError(elements.addressNotice, error);
      }
    } finally {
      button.disabled = false;
    }
  }

  async function refreshHistory() {
    if (!active || !accessToken() || !connectedAddress || !linkedWalletForCurrentAccount()) {
      return;
    }
    const sequence = walletCheckSequence;
    const address = connectedAddress;
    const chainId = connectedChainId;
    const token = accessToken();
    clearNotice(elements.historyNotice);
    try {
      const result = await api(
        `/onchain-transactions?chainId=${chainId}&limit=30`,
      );
      if (!walletStateIsCurrent(sequence, address, chainId, token)) return;
      if (!Array.isArray(result?.transactions)) {
        throw new Error("La API devolvió un historial de transacciones inválido.");
      }
      let rpcCheckFailed = false;
      const pendingTransactions = result.transactions
        .filter((transaction) => transaction.status === "pending")
        .slice(0, 5);

      for (const transaction of pendingTransactions) {
        try {
          if (!walletStateIsCurrent(sequence, address, chainId, token)) return;
          const receipt = await readTransactionReceipt(
            transaction.chainId,
            transaction.txHash,
          );
          const status = receipt.status === "success" ? "confirmed" : "failed";
          if (!walletStateIsCurrent(sequence, address, chainId, token)) return;
          await api("/onchain-transactions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...transaction, status }),
          });
        } catch (error) {
          if (
            error?.name !== "TransactionReceiptNotFoundError" &&
            error?.name !== "TransactionNotFoundError"
          ) {
            rpcCheckFailed = true;
          }
        }
      }

      const refreshed = pendingTransactions.length
        ? await api(`/onchain-transactions?chainId=${chainId}&limit=30`)
        : result;
      if (!walletStateIsCurrent(sequence, address, chainId, token)) return;
      renderTransactions(refreshed.transactions);
      if (rpcCheckFailed) {
        setNotice(
          elements.historyNotice,
          "No se pudo comprobar el estado de algunas transacciones por el RPC; se conserva el último estado conocido.",
          "info",
        );
      }
    } catch (error) {
      if (!walletStateIsCurrent(sequence, address, chainId, token)) return;
      if (error?.status !== 401) {
        showError(elements.historyNotice, error);
      }
    }
  }

  function renderTransactions(transactions) {
    elements.historyList.replaceChildren();
    if (transactions.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted-copy";
      empty.textContent = "Todavía no hay transacciones USDC registradas para esta red.";
      elements.historyList.append(empty);
      return;
    }

    for (const transaction of transactions) {
      const item = document.createElement("article");
      item.className = "transaction-item";
      const details = document.createElement("div");
      details.className = "transaction-details";
      const title = document.createElement("strong");
      const amount = formatExact(
        formatUnits(BigInt(transaction.amountBaseUnits), transaction.decimals),
      );
      title.textContent = `${transaction.direction === "send" ? "Enviado" : "Recibido"} · ${amount} USDC`;
      const meta = document.createElement("div");
      meta.className = "transaction-meta";
      const network = document.createElement("span");
      network.textContent = getNetworkLabel(transaction.chainId);
      const hashLink = document.createElement("a");
      hashLink.className = "transaction-link";
      hashLink.href = explorerUrl(transaction.chainId, transaction.txHash);
      hashLink.target = "_blank";
      hashLink.rel = "noopener noreferrer";
      hashLink.textContent = `${transaction.txHash.slice(0, 10)}…${transaction.txHash.slice(-6)}`;
      const status = document.createElement("span");
      status.className = "transaction-status";
      status.dataset.status = transaction.status;
      status.textContent = {
        pending: "Pendiente",
        confirmed: "Confirmada",
        failed: "Fallida",
      }[transaction.status] ?? "Desconocida";
      meta.append(network, hashLink);
      details.append(title, meta);
      item.append(details, status);
      elements.historyList.append(item);
    }
  }

  function accountHasLinkedWallet(chainId, address) {
    return linkedWallets.some(
      (wallet) =>
        wallet.chainId === chainId &&
        wallet.address.toLowerCase() === address.toLowerCase(),
    );
  }

  async function handleConnect() {
    elements.connectButton.disabled = true;
    try {
      if (!window.ethereum) {
        showMetaMaskInstallNotice();
        return;
      }

      const result = await connectInjectedWallet();
      const account = getConnectedWallet();
      if (account.isConnected && account.address) {
        await handleWalletChange(account);
      } else if (result.accounts?.[0]) {
        await handleWalletChange({
          isConnected: true,
          address: result.accounts[0],
          chainId: result.chainId,
        });
      }
    } catch (error) {
      const message = error instanceof Error && error.message
        ? error.message
        : String(error);
      setNotice(elements.accountNotice, message);
    } finally {
      elements.connectButton.disabled = false;
    }
  }

  async function handleLinkWallet(targetChainId = selectedChainId()) {
    if (!connectedAddress || !isSupportedChain(connectedChainId) || !isSupportedChain(targetChainId)) {
      setNotice(elements.accountNotice, "Conecta la wallet a Polygon Amoy o Polygon PoS antes de vincularla.");
      return;
    }
    elements.linkButton.disabled = true;
    elements.linkAnotherNetworkButton.disabled = true;
    elements.walletGateLinkButton.disabled = true;
    elements.walletGateLinkAnotherButton.disabled = true;
    setNotice(
      elements.accountNotice,
      "Se solicitará una firma de mensaje, no una transacción. Lee el mensaje en tu billetera antes de aprobar.",
      "info",
    );
    try {
      const challenge = await api("/wallets/nonce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: connectedAddress,
          chainId: targetChainId,
        }),
      });
      if (typeof challenge?.message !== "string" || typeof challenge?.challengeId !== "string") {
        throw new Error("La API devolvió un desafío de vinculación inválido.");
      }
      const signature = await signMessage(wagmiConfig, {
        message: challenge.message,
      });
      await api("/wallets/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId: challenge.challengeId,
          signature,
        }),
      });
      setNotice(elements.accountNotice, "Wallet vinculada a tu cuenta.", "success");
      const loaded = await loadLinkedWallets(walletCheckSequence);
      if (loaded && linkedWalletForCurrentAccount()) {
        linkConflict = false;
        updateWalletControls();
        await updateReceiveView();
        await refreshChainData();
        await refreshHistory();
        await loadSavedAddresses();
      }
    } catch (error) {
      if (error?.code === "WALLET_ALREADY_LINKED") {
        linkConflict = true;
        updateWalletControls();
        return;
      }
      if (error?.status !== 401) {
        showError(elements.accountNotice, error);
      }
    } finally {
      elements.linkButton.disabled = false;
      elements.linkAnotherNetworkButton.disabled = false;
      elements.walletGateLinkButton.disabled = false;
      elements.walletGateLinkAnotherButton.disabled = false;
      updateWalletControls();
    }
  }

  async function handleSwitchNetwork() {
    if (!connectedAddress) {
      return;
    }
    const chainId = selectedChainId();
    elements.switchNetworkButton.disabled = true;
    setNotice(elements.accountNotice, `Solicitando el cambio a ${getNetworkLabel(chainId)}…`, "info");
    try {
      await changeWalletNetwork(chainId);
      const account = getConnectedWallet();
      await handleWalletChange(account);
    } catch (error) {
      setNotice(
        elements.accountNotice,
        isRejectedByWallet(error)
          ? "Cancelaste el cambio de red en tu billetera."
          : "La billetera no pudo cambiar de red. Comprueba que Polygon esté habilitada e inténtalo otra vez.",
      );
    } finally {
      updateWalletControls();
    }
  }

  async function handleWalletChange(account) {
    if (!active) {
      return;
    }
    if (account?.isConnected && account.address) {
      const accountChanged = connectedAddress.toLowerCase() !== account.address.toLowerCase() || connectedChainId !== account.chainId;
      connectedAddress = account.address;
      connectedChainId = account.chainId;
      if (accountChanged) linkConflict = false;
      if (isSupportedChain(connectedChainId)) {
        elements.networkSelect.value = String(connectedChainId);
      }
    } else {
      connectedAddress = "";
      connectedChainId = undefined;
      linkedWallets = [];
      walletListLoaded = false;
      walletCheckFailed = false;
      linkConflict = false;
    }
    const sequence = ++walletCheckSequence;
    currentEstimate = undefined;
    elements.submitSendButton.disabled = true;
    updateWalletControls();
    if (accessToken() && !walletListLoaded) await loadLinkedWallets(sequence);
    if (!active || sequence !== walletCheckSequence) return;
    updateWalletControls();
    if (connectedAddress && !linkedWalletForCurrentAccount()) {
      clearQr();
      return;
    }
    await updateReceiveView();
    await refreshChainData();
    if (accessToken()) {
      await refreshHistory();
      await loadSavedAddresses();
    }
  }

  async function retryWalletCheck() {
    if (!active || !connectedAddress) return;
    walletListLoaded = false;
    walletCheckFailed = false;
    linkedWallets = [];
    linkConflict = false;
    await handleWalletChange(getConnectedWallet());
  }

  function switchToPolygon(chainId = 80002) {
    if (!isSupportedChain(chainId)) return;
    elements.networkSelect.value = String(chainId);
    updateNetworkLabels();
    return handleSwitchNetwork();
  }

  function renderEstimate(estimate, chainId) {
    elements.sendEstimate.textContent =
      `Monto: ${formatExact(formatUnits(estimate.amountBaseUnits, estimate.decimals))} USDC · ` +
      `Gas estimado con margen del 20%: ${formatExact(estimate.estimatedGasCostText)} POL · ` +
      `Red: ${getNetworkLabel(chainId)}. La wallet volverá a solicitar tu aprobación.`;
    elements.sendEstimate.hidden = false;
  }

  async function handleEstimate(event) {
    event.preventDefault();
    clearNotice(elements.sendNotice);
    elements.submitSendButton.disabled = true;
    currentEstimate = undefined;
    if (!elements.sendForm.reportValidity()) {
      return;
    }
    if (!elements.sendNetworkConfirm.checked) {
      setNotice(elements.sendNotice, "Confirma la red de destino antes de estimar el envío.");
      return;
    }
    const account = getConnectedWallet();
    const chainId = selectedChainId();
    if (!account.isConnected || !account.address) {
      setNotice(elements.sendNotice, "Conecta una wallet antes de preparar el envío.");
      return;
    }
    if (account.chainId !== chainId || connectedChainId !== chainId) {
      setNotice(elements.sendNotice, "Cambia la wallet a la red seleccionada antes de continuar.");
      return;
    }
    if (!accountHasLinkedWallet(chainId, account.address)) {
      setNotice(elements.sendNotice, "Vincula esta wallet a tu cuenta antes de preparar el envío.");
      return;
    }

    elements.estimateButton.disabled = true;
    elements.estimateButton.textContent = "Consultando saldo y gas…";
    try {
      const estimate = await estimateUsdcTransfer({
        address: account.address,
        chainId,
        recipient: elements.recipient.value.trim(),
        amount: elements.amount.value.trim(),
      });
      currentEstimate = {
        ...estimate,
        chainId,
        amountInput: elements.amount.value.trim(),
      };
      renderEstimate(estimate, chainId);
      elements.submitSendButton.disabled = false;
    } catch (error) {
      showError(elements.sendNotice, error);
    } finally {
      elements.estimateButton.disabled = false;
      elements.estimateButton.textContent = "Estimar saldo y gas";
    }
  }

  function renderSendNotice(message, tone, chainId, hash) {
    elements.sendNotice.replaceChildren();
    elements.sendNotice.dataset.tone = tone;
    elements.sendNotice.hidden = false;
    elements.sendNotice.append(document.createTextNode(message));
    if (hash) {
      const link = document.createElement("a");
      link.className = "transaction-link";
      link.href = explorerUrl(chainId, hash);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = " Ver en Polygonscan";
      elements.sendNotice.append(link);
    }
  }

  async function saveTransactionRecord() {
    if (!transactionToRecord) {
      return;
    }
    await api("/onchain-transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(transactionToRecord),
    });
    elements.transactionRetryButton.hidden = true;
  }

  async function handleSend() {
    if (!currentEstimate) {
      setNotice(elements.sendNotice, "Primero estima el saldo y el gas.");
      return;
    }
    const account = getConnectedWallet();
    const chainId = selectedChainId();
    if (
      !account.isConnected ||
      account.chainId !== chainId ||
      account.address?.toLowerCase() !== currentEstimate.address.toLowerCase()
    ) {
      setNotice(elements.sendNotice, "La wallet o la red cambió. Vuelve a estimar antes de enviar.");
      elements.submitSendButton.disabled = true;
      return;
    }
    if (!elements.sendNetworkConfirm.checked) {
      setNotice(elements.sendNotice, "Confirma la red de destino antes de enviar.");
      return;
    }

    elements.submitSendButton.disabled = true;
    elements.estimateButton.disabled = true;
    try {
      const estimate = await estimateUsdcTransfer({
        address: account.address,
        chainId,
        recipient: elements.recipient.value.trim(),
        amount: elements.amount.value.trim(),
      });
      currentEstimate = {
        ...estimate,
        chainId,
        amountInput: elements.amount.value.trim(),
      };
      renderEstimate(estimate, chainId);
      const hash = await submitUsdcTransfer({ chainId, estimate });
      transactionToRecord = {
        chainId,
        txHash: hash,
        direction: "send",
        tokenContract: estimate.tokenContract,
        fromAddress: estimate.address,
        toAddress: estimate.recipient,
        amountBaseUnits: estimate.amountBaseUnitsText,
        decimals: estimate.decimals,
        status: "pending",
      };
      elements.transactionRetryButton.hidden = false;
      renderSendNotice(
        "Transacción enviada a la red. No repitas el envío; se está guardando el hash y esperando confirmación.",
        "info",
        chainId,
        hash,
      );

      try {
        await saveTransactionRecord();
      } catch (error) {
        if (error?.status !== 401) {
          renderSendNotice(
            `La transacción ya fue enviada, pero no se pudo guardar en el historial: ${errorText(error, messageForError)}`,
            "error",
            chainId,
            hash,
          );
        }
      }

      try {
        const receipt = await waitForTransaction(chainId, hash);
        transactionToRecord.status = receipt.status === "success" ? "confirmed" : "failed";
        try {
          await saveTransactionRecord();
          renderSendNotice(
            receipt.status === "success"
              ? "Transacción confirmada en la red."
              : "La red marcó la transacción como fallida. Revisa el explorador antes de actuar.",
            receipt.status === "success" ? "success" : "error",
            chainId,
            hash,
          );
        } catch (error) {
          if (error?.status !== 401) {
            renderSendNotice(
              `La transacción tiene estado ${transactionToRecord.status}, pero no se pudo actualizar el historial: ${errorText(error, messageForError)}`,
              "error",
              chainId,
              hash,
            );
            elements.transactionRetryButton.hidden = false;
          }
        }
      } catch {
        renderSendNotice(
          "La transacción fue enviada y permanece pendiente. El RPC no pudo confirmar el recibo; actualiza el historial más tarde.",
          "info",
          chainId,
          hash,
        );
      }
      currentEstimate = undefined;
      elements.submitSendButton.disabled = true;
      await refreshChainData();
      await refreshHistory();
    } catch (error) {
      showError(elements.sendNotice, error);
      elements.submitSendButton.disabled = false;
    } finally {
      elements.estimateButton.disabled = false;
    }
  }

  function invalidateEstimate() {
    currentEstimate = undefined;
    elements.submitSendButton.disabled = true;
    elements.sendEstimate.hidden = true;
    clearNotice(elements.sendNotice);
  }

  function selectTab(tabName, moveFocus = false) {
    for (const tab of elements.tabs) {
      const selected = tab.dataset.walletTab === tabName;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && moveFocus) {
        tab.focus();
      }
    }
    for (const panel of elements.tabPanels) {
      panel.hidden = panel.dataset.walletPanel !== tabName;
    }
    if (tabName === "history") {
      refreshHistory();
    }
    if (tabName === "addresses") {
      loadSavedAddresses();
    }
    if (tabName === "receive") {
      updateReceiveView();
    }
  }

  elements.linkButton.addEventListener("click", handleLinkWallet);
  elements.linkAnotherNetworkButton.addEventListener("click", () => handleLinkWallet(selectedChainId()));
  elements.walletGateLinkButton.addEventListener("click", handleLinkWallet);
  elements.walletGateLinkAnotherButton.addEventListener("click", () => handleLinkWallet(selectedChainId()));
  elements.walletGateRetryButton.addEventListener("click", () => void retryWalletCheck());
  getElement("#wallet-gate-switch").addEventListener("click", (event) =>
    void switchToPolygon(Number(event.currentTarget.dataset.chainId)),
  );
  elements.switchNetworkButton.addEventListener("click", handleSwitchNetwork);
  elements.disconnectButton.addEventListener("click", async () => {
    try {
      await disconnectWallet();
      await handleWalletChange(getConnectedWallet());
    } catch (error) {
      showError(elements.accountNotice, error);
    }
  });
  elements.copyAddressButton.addEventListener("click", () =>
    copyAddress(connectedAddress, "Dirección copiada."),
  );
  elements.copyReceiveButton.addEventListener("click", () =>
    copyAddress(connectedAddress, "Dirección pública copiada."),
  );
  elements.networkSelect.addEventListener("change", () => {
    updateNetworkLabels();
    updateWalletControls();
    invalidateEstimate();
    loadSavedAddresses();
    refreshHistory();
    if (connectedAddress && connectedChainId === selectedChainId()) {
      refreshChainData();
    }
  });
  elements.refreshChainButton.addEventListener("click", refreshChainData);
  elements.refreshHistoryButton.addEventListener("click", refreshHistory);
  elements.addressForm.addEventListener("submit", handleAddressSubmit);
  elements.addressList.addEventListener("click", handleAddressListClick);
  elements.savedRecipientSelect.addEventListener("change", () => {
    const selected = savedAddresses.find(
      (address) => address.id === elements.savedRecipientSelect.value,
    );
    if (selected) {
      elements.recipient.value = selected.address;
      invalidateEstimate();
    }
  });
  elements.sendForm.addEventListener("submit", handleEstimate);
  elements.submitSendButton.addEventListener("click", handleSend);
  elements.transactionRetryButton.addEventListener("click", async () => {
    elements.transactionRetryButton.disabled = true;
    try {
      await saveTransactionRecord();
      setNotice(elements.sendNotice, "Transacción guardada en el historial.", "success");
      await refreshHistory();
    } catch (error) {
      showError(elements.sendNotice, error);
    } finally {
      elements.transactionRetryButton.disabled = false;
    }
  });
  for (const input of [
    elements.recipient,
    elements.amount,
    elements.sendNetworkConfirm,
  ]) {
    input.addEventListener("input", invalidateEstimate);
    input.addEventListener("change", invalidateEstimate);
  }
  for (const tab of elements.tabs) {
    tab.addEventListener("click", () => selectTab(tab.dataset.walletTab));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
        return;
      }
      event.preventDefault();
      const currentIndex = elements.tabs.indexOf(tab);
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex = (currentIndex + direction + elements.tabs.length) % elements.tabs.length;
      const nextTab = elements.tabs[nextIndex];
      selectTab(nextTab.dataset.walletTab, true);
    });
  }

  return {
    activate() {
      if (active) {
        return;
      }
      active = true;
      linkedWallets = [];
      walletListLoaded = false;
      walletCheckFailed = false;
      linkConflict = false;
      if (!connectListenerBound) {
        elements.connectButton.addEventListener("click", handleConnect);
        connectListenerBound = true;
      }
      updateNetworkLabels();
      accountWatcher = watchConnectedWallet(handleWalletChange);
      void handleWalletChange(getConnectedWallet());
      balanceTimer = window.setInterval(() => {
        if (connectedAddress) {
          void refreshChainData();
        }
      }, 30_000);
    },
    deactivate() {
      active = false;
      walletCheckSequence += 1;
      if (accountWatcher) {
        accountWatcher();
        accountWatcher = undefined;
      }
      if (balanceTimer !== undefined) {
        window.clearInterval(balanceTimer);
        balanceTimer = undefined;
      }
      connectedAddress = "";
      connectedChainId = undefined;
      linkedWallets = [];
      walletListLoaded = false;
      walletCheckFailed = false;
      linkConflict = false;
      savedAddresses = [];
      currentEstimate = undefined;
      transactionToRecord = undefined;
      elements.walletInfo.hidden = true;
      elements.connectButton.hidden = false;
      elements.currentAddress.textContent = "";
      elements.walletLinkBadge.textContent = "NO CONECTADA";
      elements.submitSendButton.disabled = true;
      elements.transactionRetryButton.hidden = true;
      elements.addressList.replaceChildren();
      clearQr();
      setBalance(elements.usdcBalance, { status: "loading" }, "USDC");
      setBalance(elements.polBalance, { status: "loading" }, "POL");
    },
    linkCurrentWallet: handleLinkWallet,
    retryWalletCheck,
    switchToPolygon,
  };
}
