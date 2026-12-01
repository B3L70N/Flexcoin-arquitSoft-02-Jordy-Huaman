import { injected } from "@wagmi/connectors";
import { createConfig } from "@wagmi/core";
import { fallback, getAddress, http, isAddress } from "viem";
import { polygon, polygonAmoy } from "viem/chains";

const publicRpcFallbacks = {
  [polygonAmoy.id]: [
  "https://rpc-amoy.polygon.technology",
  "https://polygon-amoy-bor-rpc.publicnode.com",
  ],
  [polygon.id]: [
    "https://polygon-bor-rpc.publicnode.com",
    "https://polygon-rpc.com",
  ],
};

function rpcUrls(configured, publicUrls, fallbackUrls) {
  const configuredUrls = [
    ...configured,
    ...(publicUrls ?? "").split(","),
  ]
    .filter((url) => typeof url === "string" && url.trim() !== "")
    .map((url) => url.trim());
  return [...new Set([...configuredUrls, ...fallbackUrls])];
}

function optionalAddress(value, variableName) {
  const address = value?.trim();
  if (!address) {
    return undefined;
  }
  if (!isAddress(address, { strict: false })) {
    throw new Error(`${variableName} debe ser una dirección EVM válida.`);
  }
  try {
    return getAddress(address);
  } catch {
    throw new Error(`${variableName} debe usar una suma de comprobación EVM válida.`);
  }
}

const amoyRpcUrls = rpcUrls([
  import.meta.env.VITE_POLYGON_AMOY_ALCHEMY_RPC_URL,
  import.meta.env.VITE_POLYGON_AMOY_INFURA_RPC_URL,
], import.meta.env.VITE_POLYGON_AMOY_PUBLIC_RPC_URLS, publicRpcFallbacks[polygonAmoy.id]);
const mainnetRpcUrls = rpcUrls([
  import.meta.env.VITE_POLYGON_MAINNET_ALCHEMY_RPC_URL,
  import.meta.env.VITE_POLYGON_MAINNET_INFURA_RPC_URL,
], import.meta.env.VITE_POLYGON_MAINNET_PUBLIC_RPC_URLS, publicRpcFallbacks[polygon.id]);
const testUsdcAddress = optionalAddress(
  import.meta.env.VITE_POLYGON_AMOY_USDC_ADDRESS,
  "VITE_POLYGON_AMOY_USDC_ADDRESS",
);

export const injectedWalletConnector = injected();

export const polygonMainnetUsdcAddress = getAddress(
  "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
);

export const usdcContracts = {
  [polygon.id]: polygonMainnetUsdcAddress,
  [polygonAmoy.id]: testUsdcAddress ? getAddress(testUsdcAddress) : undefined,
};

export const activeChain = polygonAmoy;

export const wagmiConfig = createConfig({
  chains: [polygonAmoy, polygon],
  connectors: [injectedWalletConnector],
  transports: {
    [polygonAmoy.id]: fallback(
      amoyRpcUrls.map((url) => http(url, { timeout: 8_000, retryCount: 0 })),
    ),
    [polygon.id]: fallback(
      mainnetRpcUrls.map((url) => http(url, { timeout: 8_000, retryCount: 0 })),
    ),
  },
});
