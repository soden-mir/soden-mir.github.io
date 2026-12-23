'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_PORT = Number(process.env.PORT) || 8792;
const AUTO_OPEN = !process.argv.includes('--no-open');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.wasm': 'application/wasm',
};

function getMime(filePath) {
    return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function sendFile(res, statusCode, filePath) {
    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('500 Internal Server Error');
            return;
        }
        res.writeHead(statusCode, {
            'Content-Type': getMime(filePath),
            'Cache-Control': 'no-store',
        });
        res.end(data);
    });
}

function send404(res) {
    const custom404 = path.join(ROOT, '404.html');
    if (fs.existsSync(custom404)) {
        sendFile(res, 404, custom404);
    } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
    }
}

function createServer() {
    return http.createServer((req, res) => {
        let pathname;
        try {
            const url = new URL(req.url, 'http://127.0.0.1');
            pathname = decodeURIComponent(url.pathname);
        } catch {
            res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('400 Bad Request');
            return;
        }

        const safeRel = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
        const targetPath = path.resolve(ROOT, '.' + path.sep + safeRel);

        if (targetPath !== ROOT && !targetPath.startsWith(ROOT + path.sep)) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('403 Forbidden');
            return;
        }

        fs.stat(targetPath, (err, stat) => {
            if (err) {
                send404(res);
                return;
            }
            if (stat.isDirectory()) {
                if (!pathname.endsWith('/')) {
                    res.writeHead(301, { Location: encodeURI(pathname + '/') });
                    res.end();
                    return;
                }
                const indexPath = path.join(targetPath, 'index.html');
                if (fs.existsSync(indexPath)) {
                    sendFile(res, 200, indexPath);
                } else {
                    send404(res);
                }
                return;
            }
            sendFile(res, 200, targetPath);
        });
    });
}

function openBrowser(url) {
    if (process.platform === 'win32') {
        spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
        spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
        spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
}

function listenWithFallback(port, attemptsLeft = 20) {
    const server = createServer();
    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
            listenWithFallback(port + 1, attemptsLeft - 1);
            return;
        }
        console.error('[serve] サーバー起動に失敗しました:', err.message);
        process.exit(1);
    });
    server.listen(port, '127.0.0.1', () => {
        const url = `http://127.0.0.1:${port}/`;
        console.log('========================================');
        console.log(' SODENMIR_novo ローカルプレビュー起動中');
        console.log(` URL : ${url}`);
        console.log(` DIR : ${ROOT}`);
        console.log(' 停止: Ctrl + C またはこのウィンドウを閉じる');
        console.log('========================================');
        if (AUTO_OPEN) {
            openBrowser(url);
        }
    });
}

listenWithFallback(DEFAULT_PORT);
