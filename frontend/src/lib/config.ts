/**
 * URL base da API backend — derivada em runtime de window.location.hostname.
 *
 * FIX CRITICO para LAN: em build-time NEXT_PUBLIC_API_URL ficava hard-coded
 * como "localhost", impossibilitando acesso de outro PC na rede.
 * Agora usa o hostname atual do browser (funciona em localhost E LAN).
 *
 * Fallback para env var em SSR (onde window não existe).
 */

function getApiUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL;

  // SSR/build-time: usa env var
  if (typeof window === "undefined") {
    return envUrl || "http://localhost:8500";
  }

  // Extrai a porta da env var (ou usa 8500 como fallback)
  const envPort = envUrl ? new URL(envUrl).port || "8500" : "8500";

  // Runtime: se env var aponta para host remoto (não localhost), respeitar
  if (envUrl && !envUrl.includes("localhost") && !envUrl.includes("127.0.0.1")) {
    return envUrl;
  }

  // Derivar do hostname atual do browser (funciona em LAN),
  // mas usa a porta da env var para respeitar config de dev vs prod
  const proto = window.location.protocol;
  const host = window.location.hostname;
  return `${proto}//${host}:${envPort}`;
}

export const API_URL = getApiUrl();

/** URL do WebSocket — derivada da API_URL trocando http→ws / https→wss. */
export const WS_URL = API_URL.replace(/^http/, "ws");
