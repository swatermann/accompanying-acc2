import { CORS_HEADERS, jsonRes, type Env } from './api/_lib/env';
import { onRequest as adminOnRequest } from './api/admin';
import { onRequestGet as authApproveGet } from './api/auth/approve';
import { onRequestPost as authRequestPost } from './api/auth/request';
import { onRequestGet as authVerifyGet } from './api/auth/verify';
import { onRequestPost as haActionPost } from './api/ha/action';
import { onRequestGet as leaderboardGet, onRequestPost as leaderboardPost } from './api/leaderboard';
import { onRequestGet as moduleGet, onRequestPost as modulePost } from './api/module';
import { onRequestGet as syncHistoryGet, onRequestPost as syncHistoryPost } from './api/sync/history';
import { onRequestGet as syncGet, onRequestPost as syncPost } from './api/sync/index';
import { onRequestGet as ttsGet } from './api/tts';

type ApiHandler = PagesFunction<Env>;

interface RouteEntry {
  ALL?: ApiHandler;
  GET?: ApiHandler;
  POST?: ApiHandler;
}

const API_ROUTES: Record<string, RouteEntry> = {
  '/api/admin': { ALL: adminOnRequest },
  '/api/auth/approve': { GET: authApproveGet },
  '/api/auth/request': { POST: authRequestPost },
  '/api/auth/verify': { GET: authVerifyGet },
  '/api/ha/action': { POST: haActionPost },
  '/api/leaderboard': { GET: leaderboardGet, POST: leaderboardPost },
  '/api/module': { GET: moduleGet, POST: modulePost },
  '/api/sync/history': { GET: syncHistoryGet, POST: syncHistoryPost },
  '/api/sync': { GET: syncGet, POST: syncPost },
  '/api/tts': { GET: ttsGet },
};

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    if (!headers.has(k)) headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname.length > 1 && url.pathname.endsWith('/')
      ? url.pathname.slice(0, -1)
      : url.pathname;

    if (pathname.startsWith('/api/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      const route = API_ROUTES[pathname];
      if (!route) {
        return jsonRes({ error: 'Not Found' }, 404);
      }

      const method = request.method.toUpperCase();
      const handler =
        route.ALL ||
        (method === 'GET' ? route.GET : method === 'POST' ? route.POST : undefined);

      if (!handler) {
        return jsonRes({ error: 'Method Not Allowed' }, 405);
      }

      try {
        const context = {
          request: request as unknown as Request<unknown, IncomingRequestCfProperties<unknown>>,
          functionPath: pathname,
          waitUntil: (promise: Promise<unknown>) => ctx.waitUntil(promise),
          passThroughOnException: () => ctx.passThroughOnException(),
          next: async () =>
            env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not Found', { status: 404 }),
          env: {
            ...env,
            ASSETS: env.ASSETS ?? {
              fetch: async () => new Response('Not Found', { status: 404 }),
            },
          },
          params: {},
          data: {},
        } as unknown as EventContext<Env, string, Record<string, unknown>>;
        const response = await handler(context);
        return withCors(response);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Internal server error';
        return jsonRes({ error: message }, 500);
      }
    }

    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      const headers = new Headers(assetRes.headers);
      const ancestors = (env.FRAME_ANCESTORS || "'self'").trim();
      headers.set('Content-Security-Policy', `frame-ancestors ${ancestors}`);
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }
    return new Response('Not Found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
