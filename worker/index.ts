/**
 * Cloudflare Worker — front door do Blue World.
 *
 * Serve os assets estáticos gerados pelo Vite (`dist/`) e encaminha
 * `/api/*` e `/socket.io/*` para o servidor Express no Render, que continua
 * a ser a fonte de verdade: SQLite, contas, carteiras, pagamentos, economia
 * e multiplayer.
 *
 * Vantagens:
 *  • um único domínio público (sem CORS no browser);
 *  • CDN e cache de assets na Cloudflare;
 *  • o backend e os webhooks do PayPal continuam no Render.
 *
 * O destino da API pode ser trocado com a variável `API_ORIGIN`
 * (por exemplo, um domínio próprio do servidor).
 */

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Ex.: https://blue-world.onrender.com (sem barra final). */
  API_ORIGIN?: string;
}

const DEFAULT_API_ORIGIN = 'https://blue-world.onrender.com';
const PROXY_PREFIXES = ['/api/', '/socket.io/'];
const PROXY_EXACT = new Set(['/api', '/socket.io', '/health', '/metrics']);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const shouldProxy =
      PROXY_EXACT.has(url.pathname) ||
      PROXY_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));

    if (!shouldProxy) {
      return env.ASSETS.fetch(request);
    }

    const origin = (env.API_ORIGIN || DEFAULT_API_ORIGIN).replace(/\/+$/, '');
    const target = new URL(url.pathname + url.search, origin);
    const headers = new Headers(request.headers);
    headers.delete('host');
    headers.set('x-forwarded-host', url.host);
    headers.set('x-forwarded-proto', url.protocol.replace(':', ''));

    const init: RequestInit = {
      method: request.method,
      headers,
      redirect: 'manual',
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body;
    }

    try {
      const upstream = await fetch(target.toString(), init);

      // WebSocket (Socket.IO): o upgrade tem de passar intacto.
      if (upstream.status === 101) return upstream;

      const responseHeaders = new Headers(upstream.headers);
      responseHeaders.set('x-blue-world-proxy', 'render');
      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders,
      });
    } catch {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'O servidor Blue World está indisponível. Tenta novamente dentro de momentos.',
        }),
        {
          status: 502,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        }
      );
    }
  },
};
