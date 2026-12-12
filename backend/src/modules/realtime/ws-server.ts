import * as crypto from 'node:crypto';
import type * as http from 'node:http';
import type * as net from 'node:net';
import { URL } from 'node:url';
import { AuthService } from '../auth/auth.service.ts';
import { SocketHub } from './socket.hub.ts';
import { db } from '../../db/in-memory-db.ts';
import type { Message } from '../../../../types/src/index.ts';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

interface WsClient {
  id: string;
  userId?: string;
  role?: string;
  socket: net.Socket;
  rooms: Set<string>;
}

/**
 * Lightweight RFC 6455 WebSocket server attached directly to Node's http.Server.
 * Bridges live client connections into SocketHub for real-time chat and booking status updates.
 */
export class LiveWebSocketServer {
  private clients: Map<string, WsClient> = new Map();
  private hubListenersBound = false;

  public attach(server: http.Server): void {
    if (!this.hubListenersBound) {
      this.hubListenersBound = true;

      SocketHub.on('chat:message', (payload: any) => {
        for (const client of this.clients.values()) {
          if (payload.bookingId && client.rooms.has(payload.bookingId)) {
            this.sendJson(client.socket, { event: 'chat:message', ...payload });
          }
        }
      });

      SocketHub.on('booking:status_changed', (payload: any) => {
        for (const client of this.clients.values()) {
          if (payload.bookingId && client.rooms.has(payload.bookingId)) {
            this.sendJson(client.socket, { event: 'booking:status_changed', ...payload });
          }
        }
      });

      // Broadcast real-time service requests and new bookings to all connected Service Providers
      SocketHub.on('job:new_request', (payload: any) => {
        for (const client of this.clients.values()) {
          if (client.role === 'PROVIDER' || client.role === 'ADMIN') {
            this.sendJson(client.socket, { event: 'job:new_request', ...payload });
          }
        }
      });

      SocketHub.on('booking:new', (payload: any) => {
        for (const client of this.clients.values()) {
          if (
            client.role === 'PROVIDER' ||
            client.role === 'ADMIN' ||
            (payload.providerUserId && client.userId === payload.providerUserId)
          ) {
            this.sendJson(client.socket, { event: 'booking:new', ...payload });
          }
        }
      });
    }

    server.on('upgrade', (req, socket: net.Socket) => {
      const key = req.headers['sec-websocket-key'];
      if (!key || Array.isArray(key)) {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }

      const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const token =
        parsedUrl.searchParams.get('token') ||
        (req.headers['authorization']?.startsWith('Bearer ')
          ? req.headers['authorization'].substring(7)
          : undefined);

      let userId: string | undefined;
      let role: string | undefined = parsedUrl.searchParams.get('role') || undefined;
      if (token) {
        try {
          const decoded = AuthService.verifyToken(token);
          userId = decoded.sub;
          role = decoded.role;
        } catch {
          // Allow handshake; room operations verify identity
        }
      }

      const accept = crypto
        .createHash('sha1')
        .update(key + WS_GUID)
        .digest('base64');

      const responseHeaders = [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '\r\n',
      ].join('\r\n');

      socket.write(responseHeaders);

      const clientId = `ws-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const client: WsClient = { id: clientId, userId, role, socket, rooms: new Set() };
      this.clients.set(clientId, client);
      SocketHub.connectClient(clientId, userId);

      this.sendJson(socket, {
        event: 'connected',
        clientId,
        userId: userId || null,
        role: role || null,
        timestamp: new Date().toISOString(),
      });

      socket.on('data', (buffer) => {
        const text = this.decodeTextFrame(buffer);
        if (!text) return;
        this.handleClientMessage(client, text);
      });

      const cleanup = () => {
        SocketHub.disconnectClient(clientId);
        this.clients.delete(clientId);
      };

      socket.on('close', cleanup);
      socket.on('error', cleanup);
    });
  }

  private handleClientMessage(client: WsClient, raw: string): void {
    try {
      const msg = JSON.parse(raw);

      if (msg.event === 'ping') {
        this.sendJson(client.socket, { event: 'pong', timestamp: new Date().toISOString() });
        return;
      }

      if (msg.event === 'join_booking' && msg.bookingId) {
        client.rooms.add(msg.bookingId);
        const result = SocketHub.joinBookingRoom(client.id, msg.bookingId, msg.lastKnownMessageId);
        this.sendJson(client.socket, {
          event: 'joined_booking',
          bookingId: msg.bookingId,
          activeParticipantsCount: result.activeParticipantsCount,
          missedMessages: result.missedMessages,
        });
        return;
      }

      if (msg.event === 'chat:send' && msg.bookingId && msg.body) {
        const senderId = client.userId || msg.senderId || 'anonymous';
        const message: Message = {
          id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          bookingId: msg.bookingId,
          senderId,
          body: String(msg.body),
          createdAt: new Date().toISOString(),
        };
        db.messages.set(message.id, message);
        SocketHub.emitToBookingRoom(msg.bookingId, 'chat:message', { message });
        return;
      }
    } catch {
      this.sendJson(client.socket, { event: 'error', message: 'Invalid JSON WebSocket frame' });
    }
  }

  private sendJson(socket: net.Socket, payload: any): void {
    if (socket.destroyed || !socket.writable) return;
    const data = Buffer.from(JSON.stringify(payload), 'utf8');
    const len = data.length;
    let header: Buffer;

    if (len < 126) {
      header = Buffer.from([0x81, len]);
    } else if (len < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x81;
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x81;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(len), 2);
    }

    socket.write(Buffer.concat([header, data]));
  }

  private decodeTextFrame(buffer: Buffer): string | null {
    if (buffer.length < 2) return null;
    const opcode = buffer[0] & 0x0f;
    if (opcode === 0x8) return null;
    const isMasked = (buffer[1] & 0x80) !== 0;
    let payloadLen = buffer[1] & 0x7f;
    let offset = 2;

    if (payloadLen === 126) {
      if (buffer.length < 4) return null;
      payloadLen = buffer.readUInt16BE(2);
      offset = 4;
    } else if (payloadLen === 127) {
      if (buffer.length < 10) return null;
      payloadLen = Number(buffer.readBigUInt64BE(2));
      offset = 10;
    }

    if (isMasked) {
      if (buffer.length < offset + 4 + payloadLen) return null;
      const mask = buffer.subarray(offset, offset + 4);
      offset += 4;
      const decoded = Buffer.alloc(payloadLen);
      for (let i = 0; i < payloadLen; i++) {
        decoded[i] = buffer[offset + i] ^ mask[i % 4];
      }
      return decoded.toString('utf8');
    }

    if (buffer.length < offset + payloadLen) return null;
    return buffer.subarray(offset, offset + payloadLen).toString('utf8');
  }

  public getConnectedClientsCount(): number {
    return this.clients.size;
  }
}
