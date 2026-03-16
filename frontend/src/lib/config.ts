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
  // SSR/build-time: usa env var
  if (typeof window === "undefined") {
    return process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  }

  // Runtime: se env var foi definida E não é localhost, respeitar
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  if (envUrl && !envUrl.includes("localhost") && !envUrl.includes("127.0.0.1")) {
    return envUrl;
  }

  // Derivar do hostname atual do browser (funciona em LAN)
  const proto = window.location.protocol;
  const host = window.location.hostname;
  const port = "8000"; // backend sempre em 8000
  return `${proto}//${host}:${port}`;
}

export const API_URL = getApiUrl();

/** URL do WebSocket — derivada da API_URL trocando http→ws / https→wss. */
export const WS_URL = API_URL.replace(/^http/, "ws");
