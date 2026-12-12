import { getApiBaseUrl } from './client';

export interface LiveServiceAlert {
  id: string;
  event: 'job:new_request' | 'booking:new';
  title: string;
  body: string;
  bookingId?: string;
  jobRequestId?: string;
  isUrgent?: boolean;
  timestamp: string;
}

type AlertListener = (alert: LiveServiceAlert) => void;

class MobileRealtimeClient {
  private ws: WebSocket | null = null;
  private listeners: Set<AlertListener> = new Set();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private currentToken: string | null = null;
  private currentRole: string | null = null;
  private isConnected = false;

  public subscribe(listener: AlertListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getStatus(): boolean {
    return this.isConnected;
  }

  public connect(token: string, role: 'REQUESTER' | 'PROVIDER'): void {
    this.currentToken = token;
    this.currentRole = role;
    this.disconnect(false);

    const httpBase = getApiBaseUrl();
    const wsBase = httpBase.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
    const url = `${wsBase}/socket.io/?token=${encodeURIComponent(token)}&role=${encodeURIComponent(role)}`;

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.isConnected = true;
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data));
          if (data.event === 'job:new_request') {
            this.emit({
              id: data.jobRequestId || `alert-${Date.now()}`,
              event: 'job:new_request',
              title: data.isUrgent
                ? `🚨 URGENT ${data.categoryName || 'Service'} Request`
                : `🔔 New ${data.categoryName || 'Service'} Request`,
              body: data.description || 'A customer nearby needs your service.',
              jobRequestId: data.jobRequestId,
              isUrgent: Boolean(data.isUrgent),
              timestamp: data.timestamp || new Date().toISOString(),
            });
          } else if (data.event === 'booking:new') {
            const amount = data.agreedAmount ? `$${(data.agreedAmount / 100).toFixed(2)}` : '';
            this.emit({
              id: data.bookingId || `bkg-${Date.now()}`,
              event: 'booking:new',
              title: `✅ New Confirmed Booking ${amount}`,
              body: `${data.requesterName || 'Customer'} booked you. Funds held in escrow.`,
              bookingId: data.bookingId,
              timestamp: data.timestamp || new Date().toISOString(),
            });
          }
        } catch {
          // ignore non-JSON frames
        }
      };

      socket.onclose = () => {
        this.isConnected = false;
        if (this.currentToken && this.currentRole) {
          this.reconnectTimer = setTimeout(() => {
            if (this.currentToken && this.currentRole) {
              this.connect(this.currentToken, this.currentRole as 'REQUESTER' | 'PROVIDER');
            }
          }, 4000);
        }
      };

      socket.onerror = () => {
        this.isConnected = false;
      };
    } catch {
      this.isConnected = false;
    }
  }

  public disconnect(clearCredentials = true): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (clearCredentials) {
      this.currentToken = null;
      this.currentRole = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.isConnected = false;
  }

  private emit(alert: LiveServiceAlert): void {
    for (const fn of this.listeners) {
      fn(alert);
    }
  }
}

export const realtimeClient = new MobileRealtimeClient();
