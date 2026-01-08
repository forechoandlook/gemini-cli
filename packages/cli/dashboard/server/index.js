/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dashboardPort = 41246;

const server = http.createServer((req, res) => {
  const filePath = req.url === '/' ? '../public/index.html' : req.url;
  const fullPath = path.join(__dirname, filePath);

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const ext = path.extname(fullPath);
    let contentType = 'text/plain';
    if (ext === '.html') contentType = 'text/html';
    if (ext === '.css') contentType = 'text/css';
    if (ext === '.js') contentType = 'text/javascript';

    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

server.listen(dashboardPort, () => {
  console.log(
    `Monitoring dashboard available at http://localhost:${dashboardPort}`,
  );
});

const wss = new WebSocketServer({ server });

// Connect to the CLI's WebSocket server
let cliWs = null;

function connectToCli() {
  cliWs = new WebSocket('ws://localhost:41244');

  cliWs.on('open', () => {
    console.log('Connected to CLI WebSocket server');
  });

  cliWs.on('message', (data) => {
    // Forward message to all dashboard clients as string
    const message = data.toString();
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  });

  cliWs.on('close', () => {
    console.log('CLI WebSocket server closed. Retrying in 5 seconds...');
    setTimeout(connectToCli, 5000);
  });

  cliWs.on('error', (err) => {
    console.error('CLI WebSocket connection failure. Retrying...');
  });
}

connectToCli();

wss.on('connection', (ws) => {
  console.log('Dashboard client connected');
});
