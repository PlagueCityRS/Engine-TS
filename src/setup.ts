import { spawn } from 'child_process';
import http, { type IncomingMessage, type ServerResponse } from 'http';
import { Readable } from 'stream';
import type { ReadableStream as NodeReadableStream } from 'stream/web';

import ejs from 'ejs';
import { register } from 'prom-client';

import Environment from '#/util/Environment.js';
import { createDefaultWorldConfig, loadWorldConfig, normalizeWorldConfig, saveWorldConfig } from '#/util/WorldConfig.js';
import { printException, printInfo } from '#/util/Logger.js';
import kleur from 'kleur';
import { createMikroOrmConfig } from '#/db/DatabaseConfig.js';
import { MikroORM } from '@mikro-orm/core';

type NodeRequestInit = RequestInit & {
    duplex?: 'half';
};

function jsonResponse(value: unknown, status: number = 200): Response {
    return new Response(JSON.stringify(value, null, 2), {
        status,
        headers: {
            'Content-Type': 'application/json'
        }
    });
}

function getProcessMemorySnapshot() {
    const usage = process.memoryUsage();

    return {
        timestamp: Date.now(),
        runtime: {
            pid: process.pid,
            platform: process.platform,
            node: process.versions.node ?? null
        },
        memory: {
            rss: usage.rss,
            heapTotal: usage.heapTotal,
            heapUsed: usage.heapUsed,
            external: usage.external,
            arrayBuffers: usage.arrayBuffers
        }
    };
}

async function runSetupMigration(backend: string): Promise<void> {
    const ormConfig = createMikroOrmConfig();

    printInfo(`Running ${backend === 'sqlite' ? 'sqlite' : 'mysql'} migrations...`);

    const orm = await MikroORM.init(ormConfig);
    try {
        await orm.schema.ensureDatabase();

        const applied = await orm.migrator.up();
        printInfo(applied.length > 0 ? `Applied ${applied.length} migration(s). Database ready!` : 'Database already up to date!');
    } finally {
        await orm.close(true);
    }
}

async function handleManagementRequest(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const method = req.method ?? 'GET';

    if (method === 'GET' && url.pathname === '/setup') {
        return new Response(await ejs.renderFile('view/setup.ejs'), {
            headers: {
                'Content-Type': 'text/html'
            }
        });
    }

    if (url.pathname === '/setup/config') {
        if (method === 'GET') {
            return jsonResponse({
                config: loadWorldConfig(),
                defaults: createDefaultWorldConfig(),
                path: 'data/config/world.json'
            });
        }

        if (method === 'PUT') {
            let payload: unknown;
            try {
                payload = await req.json();
            } catch {
                return jsonResponse({ error: 'Invalid JSON payload' }, 400);
            }

            const config = normalizeWorldConfig(payload);
            saveWorldConfig(config);

            const hasSupportServer = config.login.enabled || config.friend.enabled || config.logger.enabled;
            const shouldRunMigration = hasSupportServer && config.db.host.trim().toLowerCase() === 'localhost';
            if (shouldRunMigration) {
                try {
                    await runSetupMigration(config.db.backend);
                } catch (error) {
                    const message = error instanceof Error ? error.message : 'Migration failed after saving configuration.';
                    return jsonResponse(
                        {
                            error: message,
                            config,
                            restartRequired: true
                        },
                        500
                    );
                }
            }

            return jsonResponse({
                config,
                restartRequired: true
            });
        }

        return new Response(null, {
            status: 405,
            headers: {
                Allow: 'GET, PUT'
            }
        });
    }

    if (url.pathname === '/prometheus') {
        return new Response(await register.metrics(), {
            headers: {
                'Content-Type': register.contentType
            }
        });
    }

    if (url.pathname === '/memory') {
        return jsonResponse(getProcessMemorySnapshot());
    }

    return new Response(null, { status: 404 });
}

function createNodeRequest(req: IncomingMessage, fallbackPort: number): Request {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? `localhost:${fallbackPort}`}`);
    const headers = new Headers();

    for (const [key, value] of Object.entries(req.headers)) {
        if (typeof value === 'undefined') {
            continue;
        }

        if (Array.isArray(value)) {
            for (const item of value) {
                headers.append(key, item);
            }
        } else {
            headers.set(key, value);
        }
    }

    if (method === 'GET' || method === 'HEAD') {
        return new Request(url, { method, headers });
    }

    const init: NodeRequestInit = {
        method,
        headers,
        body: Readable.toWeb(req) as ReadableStream,
        duplex: 'half'
    };

    return new Request(url, init);
}

async function writeResponse(res: ServerResponse, response: Response): Promise<void> {
    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
        res.setHeader(key, value);
    });

    if (!response.body) {
        res.end();
        return;
    }

    await new Promise<void>((resolve, reject) => {
        Readable.fromWeb(response.body as unknown as NodeReadableStream).pipe(res);
        res.on('finish', resolve);
        res.on('error', reject);
    });
}

async function startManagementWeb(): Promise<void> {
    const server = http.createServer(async (req, res) => {
        try {
            const response = await handleManagementRequest(createNodeRequest(req, Environment.web.managementPort));
            await writeResponse(res, response);
        } catch (err) {
            printException('Failed to handle setup request', err);
            res.statusCode = 500;
            res.end();
        }
    });

    await new Promise<void>(resolve => {
        server.listen(Environment.web.managementPort, '0.0.0.0', () => resolve());
    });
}

function tryOpenBrowser(url: string): void {
    let openCmd = 'xdg-open';
    if (process.platform === 'darwin') {
        openCmd = 'open';
    } else if (process.platform === 'win32') {
        openCmd = 'start';
    }

    const command = process.platform === 'win32' ? `cmd /c ${openCmd} "" "${url}"` : `${openCmd} "${url}"`;

    try {
        const child = spawn(command, {
            detached: true,
            shell: true,
            stdio: 'ignore'
        });
        child.on('error', () => {
            printInfo(`Unable to open browser automatically. Open this URL manually: ${url}`);
        });
        child.unref();
    } catch {
        printInfo(`Unable to open browser automatically. Open this URL manually: ${url}`);
    }
}

await startManagementWeb();

const setupUrl = `http://localhost:${Environment.web.managementPort}/setup`;
tryOpenBrowser(setupUrl);

console.log(kleur.green().bold('Continue setup') + kleur.white().bold(`: Visit ${setupUrl}`));
