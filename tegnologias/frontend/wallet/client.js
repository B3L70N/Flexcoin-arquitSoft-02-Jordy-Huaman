import {
  connect,
  disconnect,
  getAccount,
  getPublicClient,
  readContract,
  switchChain,
  watchAccount,
  writeContract,
} from "@wagmi/core";
import {
  formatEther,
  formatUnits,
  getAddress,
  isAddress,
  parseUnits,
} from "viem";
import { polygon, polygonAmoy } from "viem/chains";
import {
  injectedWalletConnector,
  wagmiConfig,
  usdcContracts,
} from "./config.js";

const erc20Abi = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "value", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
];

export const walletNetworks = [
  { chain: polygonAmoy, label: "Polygon Amoy (testnet)" },
  { chain: polygon, label: "Polygon PoS (mainnet)" },
];

export function normalizeWalletAddress(value) {
  if (!isAddress(value, { strict: false })) {
    throw new Error("Ingresa una dirección EVM válida.");
  }
  try {
    return getAddress(value);
  } catch {
    throw new Error("La dirección tiene un checksum EVM inválido.");
  }
}

function publicClientFor(chainId) {
  const client = getPublicClient(wagmiConfig, { chainId });
  if (!client) {
    throw new Error("No hay un cliente RPC disponible para esta red.");
  }
  return client;
}

export async function connectInjectedWallet() {
  return connect(wagmiConfig, { connector: injectedWalletConnector });
}

export async function disconnectWallet() {
  await disconnect(wagmiConfig);
}

export function getConnectedWallet() {
  return getAccount(wagmiConfig);
}

export function watchConnectedWallet(onChange) {
  return watchAccount(wagmiConfig, { onChange });
}

export async function changeWalletNetwork(chainId) {
  return switchChain(wagmiConfig, { chainId });
}

export function getUsdcContract(chainId) {
  return usdcContracts[chainId];
}

export function getNetworkLabel(chainId) {
  return walletNetworks.find(({ chain }) => chain.id === chainId)?.label ?? "Red no compatible";
}

export async function readWalletBalances(addressInput, chainId) {
  const address = normalizeWalletAddress(addressInput);
  const client = publicClientFor(chainId);
  const result = {
    pol: { status: "loading", value: null },
    usdc: { status: "loading", value: null },
  };

  try {
    const balance = await client.getBalance({ address });
    result.pol = { status: "available", value: formatEther(balance) };
  } catch (error) {
    result.pol = { status: "unknown", error };
  }

  const contractAddress = getUsdcContract(chainId);
  if (!contractAddress) {
    result.usdc = { status: "unconfigured", value: null };
    return result;
  }

  try {
    const [decimals, balance] = await Promise.all([
      readContract(wagmiConfig, {
        chainId,
        address: contractAddress,
        abi: erc20Abi,
        functionName: "decimals",
      }),
      readContract(wagmiConfig, {
        chainId,
        address: contractAddress,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [address],
      }),
    ]);
    result.usdc = { status: "available", value: formatUnits(balance, decimals) };
  } catch (error) {
    result.usdc = { status: "unknown", error };
  }

  return result;
}

export async function estimateUsdcTransfer({
  address: addressInput,
  chainId,
  recipient: recipientInput,
  amount,
}) {
  const address = normalizeWalletAddress(addressInput);
  const recipient = normalizeWalletAddress(recipientInput);
  const tokenContract = getUsdcContract(chainId);
  if (!tokenContract) {
    throw new Error("Configura el contrato USDC de prueba para Polygon Amoy antes de enviar.");
  }
  if (!/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(amount)) {
    throw new Error("Ingresa un monto USDC mayor que cero y con formato válido.");
  }

  const client = publicClientFor(chainId);
  const decimals = await readContract(wagmiConfig, {
    chainId,
    address: tokenContract,
    abi: erc20Abi,
    functionName: "decimals",
  });
  const amountBaseUnits = parseUnits(amount, decimals);
  if (amountBaseUnits <= 0n) {
    throw new Error("Ingresa un monto USDC mayor que cero y con formato válido.");
  }
  const [usdcBalance, polBalance] = await Promise.all([
    readContract(wagmiConfig, {
      chainId,
      address: tokenContract,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [address],
    }),
    client.getBalance({ address }),
  ]);

  if (usdcBalance < amountBaseUnits) {
    throw new Error("El saldo USDC es insuficiente para este envío.");
  }

  const gasLimit = await client.estimateContractGas({
    account: address,
    address: tokenContract,
    abi: erc20Abi,
    functionName: "transfer",
    args: [recipient, amountBaseUnits],
  });
  const gasPrice = await client.getGasPrice();
  const estimatedGasCost = (gasLimit * gasPrice * 120n) / 100n;
  if (polBalance < estimatedGasCost) {
    throw new Error("El saldo POL no alcanza para cubrir el gas estimado y su margen.");
  }

  return {
    address,
    recipient,
    tokenContract,
    amountBaseUnits,
    amountBaseUnitsText: amountBaseUnits.toString(),
    decimals,
    gasLimit,
    estimatedGasCost,
    estimatedGasCostText: formatEther(estimatedGasCost),
  };
}

export async function submitUsdcTransfer({ chainId, estimate }) {
  return writeContract(wagmiConfig, {
    chainId,
    account: estimate.address,
    address: estimate.tokenContract,
    abi: erc20Abi,
    functionName: "transfer",
    args: [estimate.recipient, estimate.amountBaseUnits],
  });
}

export async function waitForTransaction(chainId, hash, timeout = 120_000) {
  return publicClientFor(chainId).waitForTransactionReceipt({ hash, timeout });
}

export async function readTransactionReceipt(chainId, hash) {
  return publicClientFor(chainId).getTransactionReceipt({ hash });
}

export { formatUnits };
