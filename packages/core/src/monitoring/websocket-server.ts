/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { WebSocketServer, WebSocket } from 'ws';
import { coreEvents, CoreEvent } from '../utils/events.js';
import type { MonitoringHookPayload } from '../utils/events.js';
import { debugLogger } from '../utils/debugLogger.js';

/**
 * WebSocket server for real-time monitoring of hooks and CLI state.
 */
export class MonitoringWebSocketServer {
  private wss: WebSocketServer | null = null;
  private readonly port: number;

  constructor(port: number = 41244) {
    this.port = port;
  }

  /**
   * Start the WebSocket server.
   */
  public start(): void {
    try {
      this.wss = new WebSocketServer({ port: this.port });

      this.wss.on('error', (error: any) => {
        if (error.code === 'EADDRINUSE') {
          debugLogger.warn(
            `Monitoring WebSocket port ${this.port} is already in use. Monitoring will be disabled for this session.`,
          );
        } else {
          debugLogger.error(`Monitoring WebSocket server error: ${error}`);
        }
        this.wss = null;
      });

      this.wss.on('connection', (ws: WebSocket) => {
        debugLogger.log(
          `Monitoring dashboard connected to WS on port ${this.port}`,
        );

        ws.on('message', (message: string) => {
          debugLogger.debug(`Received message from dashboard: ${message}`);
          // Handle incoming messages if needed (e.g., to modify state, but skipped for now per request)
        });

        ws.on('error', (error) => {
          debugLogger.error(`WS Connection error: ${error}`);
        });
      });

      // Subscribe to monitoring events
      coreEvents.on(
        CoreEvent.MonitoringHook,
        (payload: MonitoringHookPayload) => {
          this.broadcast({
            type: 'hook_event',
            payload,
          });
        },
      );

      coreEvents.on(CoreEvent.ConsoleLog, (payload) => {
        this.broadcast({
          type: 'log',
          payload,
        });
      });

      coreEvents.on(CoreEvent.Output, (payload) => {
        this.broadcast({
          type: 'output',
          payload,
        });
      });

      debugLogger.log(
        `Monitoring WebSocket server started on port ${this.port}`,
      );
    } catch (error) {
      debugLogger.error(
        `Failed to start Monitoring WebSocket server: ${error}`,
      );
    }
  }

  /**
   * Broadcast a message to all connected clients.
   */
  private broadcast(data: any): void {
    if (!this.wss) return;

    const message = JSON.stringify(data);
    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  /**
   * Stop the WebSocket server.
   */
  public stop(): void {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
      debugLogger.log('Monitoring WebSocket server stopped');
    }
  }
}

/**
 * Singleton instance of the monitoring server.
 */
let instance: MonitoringWebSocketServer | null = null;

export function startMonitoringServer(
  port?: number,
): MonitoringWebSocketServer {
  if (!instance) {
    instance = new MonitoringWebSocketServer(port);
    instance.start();
  }
  return instance;
}

export function stopMonitoringServer(): void {
  if (instance) {
    instance.stop();
    instance = null;
  }
}
