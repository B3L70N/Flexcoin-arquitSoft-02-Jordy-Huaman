import { getAddress, type Address } from "viem";
import { config } from "../../config.js";
import { HttpError } from "../../shared/http-error.js";

export const polygonChainIds = [137, 80002] as const;
export type PolygonChainId = (typeof polygonChainIds)[number];

export const polygonMainnetUsdcAddress = getAddress(
  "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
);

export function isPolygonChainId(chainId: number): chainId is PolygonChainId {
  return polygonChainIds.some((supportedChainId) => supportedChainId === chainId);
}

export function requirePolygonChainId(chainId: number): PolygonChainId {
  if (!isPolygonChainId(chainId)) {
    throw new HttpError(400, "UNSUPPORTED_CHAIN", "La red Polygon solicitada no está habilitada");
  }

  return chainId;
}

export function getUsdcContractAddress(chainId: number): Address {
  const polygonChainId = requirePolygonChainId(chainId);

  if (polygonChainId === 137) {
    return polygonMainnetUsdcAddress;
  }

  if (config.polygonAmoyUsdcAddress) {
    return getAddress(config.polygonAmoyUsdcAddress);
  }

  throw new HttpError(
    409,
    "USDC_CONTRACT_NOT_CONFIGURED",
    "El contrato USDC de prueba para Polygon Amoy no está configurado",
  );
}
