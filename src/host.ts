import { createServer, type IncomingMessage } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { GameError, type Input } from './session.ts';

const LOCAL_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/;
const LINK_OPS = new Set(['link.stat', 'ingest', 'checkout', 'confirm', 'adopt']);
const LINK_POST_ROUTES: Record<string, string> = {
  '/api/ingest': 'ingest',
  '/api/checkout': 'checkout',
  '/api/adopt': 'adopt',
  '/api/confirm': 'confirm',
  '/api/statdata': 'link.stat',
};
const GET_API_ROUTES: Record<string, string> = {
  '/api/statdata': 'link.stat',
  '/api/cities': 'cities',
};

async function readInput(request: IncomingMessage, limit:number): Promise<{ value: Input; length: number }> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length <= limit) chunks.push(chunk);
  }
  // 等待本次上传结束后返回原因。提前退出异步迭代会销毁连接，客户端只读到断线。
  if (length > limit) throw new GameError('request_too_large', 413);
  const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new GameError('invalid_request');
  return { value: value as Input, length };
}

type Service={libraryId:string;handle(input:Input):unknown;close():void};
type FileTable=Pick<Map<string,string>,'get'>;

export async function serve(game:Service,port:number,files:FileTable,resource:(url:string)=>string,
    guestError?:(error:unknown)=>boolean) {
  let url = '';
  const server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      if ('http://' + request.headers.host !== url) {
        throw new GameError('invalid_origin', 403);
      }
      const origin = request.headers.origin;
      const crossLocal = !!origin && origin !== url;
      if (crossLocal) {
        if (!LOCAL_ORIGIN.test(origin)) throw new GameError('invalid_origin', 403);
        response.setHeader('Access-Control-Allow-Origin', origin);
        response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        response.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Soul-Library');
        response.setHeader('Vary', 'Origin');
      }
      const rawUrl = request.url ?? '';
      const queryAt = rawUrl.indexOf('?');
      const route = queryAt >= 0 ? rawUrl.slice(0, queryAt) : rawUrl;
      const query = queryAt >= 0 ? new URLSearchParams(rawUrl.slice(queryAt + 1)) : null;
      if (request.method === 'OPTIONS') {
        if (!crossLocal) throw new GameError('not_found', 404);
        if (route !== '/api' && !(route in LINK_POST_ROUTES) && !(route in GET_API_ROUTES)) {
          throw new GameError('invalid_origin', 403);
        }
        response.statusCode = 204;
        response.end();
        return;
      }
      const mime = files.get(route);
      if (request.method === 'GET' && mime) {
        if (crossLocal) throw new GameError('invalid_origin', 403);
        const rel = resource(route);
        if (!rel || rel.includes('..')) throw new GameError('missing_resource', 404);
        const data = await readFile(new URL('../'+rel,import.meta.url))
          .catch(error => {
            if (error.code === 'ENOENT') throw new GameError('missing_resource', 404);
            throw error;
          });
        response.setHeader('Content-Type', mime);
        // Chromium 的 frame-ancestors 语法拒绝 IPv6 字面量。IPv6 酒馆在独立窗口握手，
        // 仍走同一套本机来源校验与一次性票据，不能放宽为所有 http 来源。
        response.setHeader('Content-Security-Policy',
          "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'self' http://localhost:* http://127.0.0.1:*");
        response.end(route === '/' ? data.toString('utf8').replace('__SOUL_LIBRARY__',game.libraryId) : data);
        return;
      }
      const getOp = request.method === 'GET' ? GET_API_ROUTES[route] : undefined;
      if (getOp) {
        const library = request.headers['x-soul-library'];
        if (library !== undefined && library !== game.libraryId) throw new GameError('changed_library', 409);
        const data: Input = { op: getOp };
        if (query) {
          for (const [k, v] of query.entries()) {
            if (k !== 'op' && k !== '__proto__' && k !== 'prototype' && k !== 'constructor') data[k] = v;
          }
        }
        const result = await game.handle(data);
        response.end(JSON.stringify(result));
        return;
      }
      const linkRouteOp = LINK_POST_ROUTES[route];
      const isGuestRoute = !!guestError && route === '/guests';
      if (request.method !== 'POST' || (route!=='/api' && !linkRouteOp && !isGuestRoute)) throw new GameError('not_found', 404);
      if (crossLocal && isGuestRoute) throw new GameError('invalid_origin', 403);
      const library = request.headers['x-soul-library'];
      if (library !== undefined && library !== game.libraryId) throw new GameError('changed_library',409);
      const contentType = request.headers['content-type']?.split(';')[0]?.trim().toLowerCase();
      const plainText = contentType === 'text/plain' && !isGuestRoute;
      if (contentType !== 'application/json' && !plainText) throw new GameError('json_required', 415);
      const { value: data, length } = await readInput(request, isGuestRoute ? 24*1024*1024 : 262144);
      if (linkRouteOp) {
        if (data.op !== undefined && data.op !== linkRouteOp) throw new GameError('invalid_action');
        data.op = linkRouteOp;
      }
      const isLinkOp = typeof data.op === 'string' && LINK_OPS.has(data.op) && (data.op !== 'confirm' || typeof data.chatKey === 'string');
      if (crossLocal && !isLinkOp) throw new GameError('invalid_origin', 403);
      if (plainText && !isLinkOp) throw new GameError('json_required', 415);
      if (!isGuestRoute && !isLinkOp && length > 65536) throw new GameError('request_too_large', 413);
      if (isGuestRoute && data.op!=='guestSave' && data.op!=='guestPreview') throw new GameError('invalid_action');
      const result = await game.handle(data);
      response.end(JSON.stringify(result));
    } catch (error) {
      const problem = error instanceof GameError ? error
        : error instanceof Error && guestError?.(error) ? new GameError(error.message)
        : error instanceof SyntaxError || error instanceof TypeError ? new GameError('invalid_request')
        : new GameError('storage_error', 500);
      response.statusCode = problem.status;
      response.end(JSON.stringify({ error: problem.message }));
    }
  });
  server.listen(port, '127.0.0.1');
  try {
    await once(server, 'listening');
  } catch (error) {
    game.close();
    throw error;
  }
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('未取得端口');
  url = 'http://127.0.0.1:' + address.port;
  return {
    url,
    async close() {
      const done = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await done;
      game.close();
    },
  };
}
