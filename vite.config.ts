import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function loadEnvLocalIntoProcess(): void {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function localApiMiddlewarePlugin(): Plugin {
  return {
    name: 'briefready-local-api',
    configureServer(server: ViteDevServer) {
      loadEnvLocalIntoProcess();

      server.middlewares.use(
        '/api',
        async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
          const urlObj = new URL(req.url || '/', 'http://localhost');
          const routeName = urlObj.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
          if (!routeName || routeName.includes('/') || routeName.startsWith('_')) {
            next();
            return;
          }

          const apiFile = path.resolve(process.cwd(), 'api', `${routeName}.ts`);
          if (!fs.existsSync(apiFile)) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: `API route /api/${routeName} not found` }));
            return;
          }

          try {
            const query: Record<string, string | string[]> = {};
            urlObj.searchParams.forEach((value, key) => {
              const existing = query[key];
              if (existing === undefined) {
                query[key] = value;
              } else if (Array.isArray(existing)) {
                existing.push(value);
              } else {
                query[key] = [existing, value];
              }
            });

            const body =
              req.method === 'GET' || req.method === 'HEAD'
                ? undefined
                : await readJsonBody(req);

            const vReq = Object.assign(req, { query, body });

            const vRes = {
              statusCode: 200,
              setHeader(name: string, value: string | number | readonly string[]) {
                res.setHeader(name, value as string);
                return this;
              },
              status(code: number) {
                res.statusCode = code;
                return this;
              },
              json(payload: unknown) {
                if (!res.headersSent) {
                  res.setHeader('Content-Type', 'application/json');
                }
                res.end(JSON.stringify(payload));
                return this;
              },
              send(payload: unknown) {
                if (typeof payload === 'object' && payload !== null) {
                  return this.json(payload);
                }
                res.end(String(payload ?? ''));
                return this;
              },
              end(payload?: unknown) {
                res.end(payload as string | undefined);
                return this;
              },
            };

            const mod = await server.ssrLoadModule(`/api/${routeName}.ts`);
            if (typeof mod.default !== 'function') {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: `Invalid handler in /api/${routeName}.ts` }));
              return;
            }
            await mod.default(vReq, vRes);
          } catch (err) {
            if (!res.headersSent) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: err instanceof Error ? err.message : 'Internal Server Error',
                }),
              );
            }
          }
        },
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApiMiddlewarePlugin()],
});
