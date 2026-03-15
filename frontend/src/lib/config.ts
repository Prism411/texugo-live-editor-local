/** URL base da API backend — configurável via variável de ambiente em build time. */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/** URL do WebSocket — derivada da API_URL trocando http→ws / https→wss. */
export const WS_URL = API_URL.replace(/^http/, "ws");
