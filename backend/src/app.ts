import * as http from 'node:http';
import { URL } from 'node:url';
import { db } from './db/in-memory-db.ts';
import { AuthService } from './modules/auth/auth.service.ts';
import { BookingService } from './modules/bookings/booking.service.ts';
import { GeospatialService } from './modules/providers/geospatial.service.ts';
import { ReviewService } from './modules/reviews/review.service.ts';
import { StorageService } from './modules/storage/storage.service.ts';
import { AdminService } from './modules/admin/admin.service.ts';
import { MessageService } from './modules/messages/message.service.ts';
import { PricingService } from './modules/pricing/pricing.service.ts';
import { QuoteService } from './modules/quotes/quote.service.ts';
import { SubscriptionService } from './modules/subscriptions/subscription.service.ts';
import { DisputeService } from './modules/disputes/dispute.service.ts';
import { RatingAggregationService } from './modules/reviews/rating-aggregation.service.ts';
import { ExpoPushService } from './modules/notifications/push.service.ts';
import { SocketHub } from './modules/realtime/socket.hub.ts';
import { CityService } from './modules/cities/city.service.ts';
import { PromotionsService } from './modules/promotions/promotions.service.ts';
import { BusinessService } from './modules/business/business.service.ts';
import { LeadCreditsService } from './modules/credits/lead-credits.service.ts';
import { InsuranceService } from './modules/insurance/insurance.service.ts';
import { AnalyticsService } from './modules/analytics/analytics.service.ts';
import { geoCache, GeoCacheService } from './modules/cache/geo-cache.service.ts';
import { LiveWebSocketServer } from './modules/realtime/ws-server.ts';
import { PostgresPersistence } from './db/pg-persistence.ts';
import type { JwtPayload, ProviderProfile } from '../../../types/src/index.ts';

export class RadiusApp {
  public server: http.Server;
  public wsServer = new LiveWebSocketServer();
  private bookingService = new BookingService();
  private pricingService = new PricingService();
  private quoteService = new QuoteService(this.bookingService, this.pricingService);

  constructor() {
    this.server = http.createServer(this.handleRequest.bind(this));
    this.wsServer.attach(this.server);
  }

  private async parseJsonBody(req: http.IncomingMessage): Promise<any> {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
        if (body.length > 5 * 1024 * 1024) {
          reject(new Error('Payload too large'));
        }
      });
      req.on('end', () => {
        if (!body) return resolve({});
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          reject(new Error('Invalid JSON'));
        }
      });
      req.on('error', reject);
    });
  }

  private sendJson(res: http.ServerResponse, statusCode: number, data: any, persistMutation = false) {
    if (persistMutation && statusCode >= 200 && statusCode < 300) {
      PostgresPersistence.scheduleSave();
    }
    res.writeHead(statusCode, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end(JSON.stringify(data));
  }

  private async parseRawBody(req: http.IncomingMessage, maxBytes = 10 * 1024 * 1024): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      let total = 0;
      req.on('data', (chunk: Buffer) => {
        total += chunk.length;
        if (total > maxBytes) {
          reject(new Error('File exceeds 10 MB limit'));
          return;
        }
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }

  private authenticate(req: http.IncomingMessage): JwtPayload | null {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    const token = authHeader.substring(7);
    try {
      return AuthService.verifyToken(token);
    } catch {
      return null;
    }
  }

  public async handleRequest(req: http.IncomingMessage, res: http.ServerResponse) {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      });
      res.end();
      return;
    }

    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    const method = req.method;

    try {
      if (pathname === '/health' && method === 'GET') {
        return this.sendJson(res, 200, {
          status: 'ok',
          service: 'radius-backend',
          storage: PostgresPersistence.isConnected() ? 'postgres' : 'memory',
          wsClients: this.wsServer.getConnectedClientsCount(),
          timestamp: new Date().toISOString(),
        });
      }

      // --- SIGNED FILE STORAGE UPLOAD / DOWNLOAD ---
      if (pathname === '/api/v1/storage/upload' && method === 'PUT') {
        const key = parsedUrl.searchParams.get('key') || '';
        const expires = parseInt(parsedUrl.searchParams.get('expires') || '0', 10);
        const sig = parsedUrl.searchParams.get('sig') || '';
        if (!key || !StorageService.verifySignedUrl('PUT', key, expires, sig)) {
          return this.sendJson(res, 403, { error: 'Invalid or expired signed upload URL' });
        }
        const raw = await this.parseRawBody(req);
        const saved = StorageService.saveFile(key, raw);
        return this.sendJson(res, 200, { uploaded: true, ...saved });
      }

      if (pathname === '/api/v1/storage/download' && method === 'GET') {
        const key = parsedUrl.searchParams.get('key') || '';
        const expires = parseInt(parsedUrl.searchParams.get('expires') || '0', 10);
        const sig = parsedUrl.searchParams.get('sig') || '';
        if (!key || !StorageService.verifySignedUrl('GET', key, expires, sig)) {
          return this.sendJson(res, 403, { error: 'Invalid or expired signed download URL' });
        }
        const file = StorageService.readFile(key);
        if (!file) {
          return this.sendJson(res, 404, { error: 'Document not found' });
        }
        res.writeHead(200, {
          'Content-Type': file.contentType,
          'Access-Control-Allow-Origin': '*',
        });
        res.end(file.data);
        return;
      }

      // --- AUTH ENDPOINTS ---
      if (pathname === '/api/v1/auth/otp/send' && method === 'POST') {
        const body = await this.parseJsonBody(req);
        if (!body.destination) {
          return this.sendJson(res, 400, { error: 'destination is required' });
        }
        const result = AuthService.sendOtp(body.destination);
        return this.sendJson(res, 200, result);
      }

      if (pathname === '/api/v1/auth/otp/verify' && method === 'POST') {
        const body = await this.parseJsonBody(req);
        if (!body.destination || !body.code) {
          return this.sendJson(res, 400, { error: 'destination and code are required' });
        }
        const tokens = AuthService.verifyOtp(body.destination, body.code, body.name, body.role);
        return this.sendJson(res, 200, tokens);
      }

      if (pathname === '/api/v1/auth/register' && method === 'POST') {
        const body = await this.parseJsonBody(req);
        if (!body.email || !body.password) {
          return this.sendJson(res, 400, { error: 'email and password are required' });
        }
        const tokens = AuthService.registerWithPassword({
          name: body.name || '',
          email: body.email,
          phone: body.phone,
          password: body.password,
          role: body.role || 'REQUESTER',
          primaryCategory: body.primaryCategory,
        });
        return this.sendJson(res, 201, tokens, true);
      }

      if (pathname === '/api/v1/auth/login' && method === 'POST') {
        const body = await this.parseJsonBody(req);
        if (!body.email || !body.password) {
          return this.sendJson(res, 400, { error: 'email and password are required' });
        }
        const tokens = AuthService.loginWithPassword({
          email: body.email,
          password: body.password,
        });
        return this.sendJson(res, 200, tokens);
      }

      if (pathname === '/api/v1/auth/forgot-password' && method === 'POST') {
        const body = await this.parseJsonBody(req);
        if (!body.destination) {
          return this.sendJson(res, 400, { error: 'email destination is required' });
        }
        const result = await AuthService.requestPasswordReset(body.destination);
        return this.sendJson(res, 200, result);
      }

      if (pathname === '/api/v1/auth/reset-password' && method === 'POST') {
        const body = await this.parseJsonBody(req);
        if (!body.destination || !body.code || !body.newPassword) {
          return this.sendJson(res, 400, { error: 'destination, code, and newPassword are required' });
        }
        const result = AuthService.resetPassword({
          destination: body.destination,
          code: body.code,
          newPassword: body.newPassword,
        });
        return this.sendJson(res, 200, result, true);
      }

      if (pathname === '/api/v1/auth/refresh' && method === 'POST') {
        const body = await this.parseJsonBody(req);
        if (!body.refreshToken) {
          return this.sendJson(res, 400, { error: 'refreshToken is required' });
        }
        const result = AuthService.refreshAccessToken(body.refreshToken);
        return this.sendJson(res, 200, result);
      }

      if (pathname === '/api/v1/auth/me' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });
        const user = db.users.get(userPayload.sub);
        if (!user) return this.sendJson(res, 404, { error: 'User not found' });
        return this.sendJson(res, 200, { user });
      }

      if (pathname === '/api/v1/users/push-token' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });
        const body = await this.parseJsonBody(req);
        const user = db.users.get(userPayload.sub);
        if (user && body.expoPushToken) {
          user.expoPushToken = body.expoPushToken;
          db.users.set(user.id, user);
        }
        return this.sendJson(res, 200, { success: true });
      }

      // --- CATEGORIES ---
      if (pathname === '/api/v1/categories' && method === 'GET') {
        const uniqueCategories = Array.from(new Set(db.categories.values()));
        return this.sendJson(res, 200, { categories: uniqueCategories });
      }

      // --- PROVIDER DISCOVERY & SEARCH ---
      if (pathname === '/api/v1/providers/me' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const profile = Array.from(db.providerProfiles.values()).find((p) => p.userId === userPayload.sub);
        if (!profile) {
          return this.sendJson(res, 200, { profile: null });
        }
        const providerUser = db.users.get(profile.userId);
        return this.sendJson(res, 200, {
          profile: {
            ...profile,
            availabilityStatus: profile.availabilityStatus || 'AVAILABLE_NOW',
            nextAvailableSlot: profile.nextAvailableSlot || 'Available Now',
            user: providerUser,
          },
        });
      }

      if (pathname === '/api/v1/providers/availability' && method === 'PUT') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });
        if (userPayload.role !== 'PROVIDER' && userPayload.role !== 'ADMIN') {
          return this.sendJson(res, 403, { error: 'Only service providers can update availability' });
        }

        const body = await this.parseJsonBody(req);
        const allowedStatuses = ['AVAILABLE_NOW', 'BUSY', 'OFFLINE'];
        if (!allowedStatuses.includes(body.availabilityStatus)) {
          return this.sendJson(res, 400, { error: 'Invalid availabilityStatus' });
        }

        let profile = Array.from(db.providerProfiles.values()).find((p) => p.userId === userPayload.sub);
        if (!profile) {
          profile = {
            id: `prov-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            userId: userPayload.sub,
            bio: 'Verified local service professional.',
            categories: ['general'],
            serviceRadiusKm: 20,
            citySlug: 'san-francisco',
            workingHours: {},
            licenses: [],
            verificationStatus: 'PENDING',
            ratingAvg: 0,
            ratingCount: 0,
            location: { latitude: 37.7749, longitude: -122.4194 },
            approxZone: GeospatialService.computeApproximateZone({ latitude: 37.7749, longitude: -122.4194 }),
          };
        }

        profile.availabilityStatus = body.availabilityStatus;
        profile.nextAvailableSlot =
          typeof body.nextAvailableSlot === 'string' && body.nextAvailableSlot.trim()
            ? body.nextAvailableSlot.trim()
            : body.availabilityStatus === 'AVAILABLE_NOW'
              ? 'Available Now (~15 min)'
              : body.availabilityStatus === 'BUSY'
                ? 'Next slot: Today 4:00 PM'
                : 'Currently Offline';
        if (typeof body.responseTimeMinutes === 'number') {
          profile.responseTimeMinutes = body.responseTimeMinutes;
        }
        profile.availabilityUpdatedAt = new Date().toISOString();
        db.providerProfiles.set(profile.id, profile);
        geoCache.clear();

        return this.sendJson(res, 200, { profile }, true);
      }

      if (pathname === '/api/v1/providers/profile' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const body = await this.parseJsonBody(req);
        const existing = Array.from(db.providerProfiles.values()).find((p) => p.userId === userPayload.sub);

        const profile: ProviderProfile = {
          id: existing?.id || `prov-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          userId: userPayload.sub,
          bio: body.bio || '',
          categories: body.categories || [],
          serviceRadiusKm: body.serviceRadiusKm || 10,
          citySlug: existing?.citySlug || 'san-francisco',
          workingHours: body.workingHours || existing?.workingHours || {},
          licenses: body.licenses || existing?.licenses || [],
          verificationStatus: existing?.verificationStatus || 'PENDING',
          ratingAvg: existing?.ratingAvg || 0.0,
          ratingCount: existing?.ratingCount || 0,
          isFeatured: existing?.isFeatured || false,
          subscriptionPlan: existing?.subscriptionPlan || 'PRO_BASIC',
          availabilityStatus: body.availabilityStatus || existing?.availabilityStatus || 'AVAILABLE_NOW',
          nextAvailableSlot: body.nextAvailableSlot || existing?.nextAvailableSlot || 'Available Now (~15 min)',
          responseTimeMinutes: existing?.responseTimeMinutes || 12,
          hourlyRateCents: body.hourlyRateCents || existing?.hourlyRateCents || 8500,
          location: body.location || existing?.location || { latitude: 37.7749, longitude: -122.4194 },
          approxZone: GeospatialService.computeApproximateZone(
            body.location || existing?.location || { latitude: 37.7749, longitude: -122.4194 }
          ),
        };

        db.providerProfiles.set(profile.id, profile);
        geoCache.clear();
        return this.sendJson(res, 200, { profile }, true);
      }

      if (pathname === '/api/v1/providers/search' && method === 'GET') {
        const lat = parseFloat(parsedUrl.searchParams.get('lat') || '0');
        const lng = parseFloat(parsedUrl.searchParams.get('lng') || '0');
        const radiusKm = Math.min(50, Math.max(1, parseFloat(parsedUrl.searchParams.get('radiusKm') || '10')));
        const categorySlug = parsedUrl.searchParams.get('category') || undefined;
        const verifiedOnly = parsedUrl.searchParams.get('verifiedOnly') !== 'false';
        const minRating = parsedUrl.searchParams.get('minRating')
          ? parseFloat(parsedUrl.searchParams.get('minRating')!)
          : undefined;
        const availableNow = parsedUrl.searchParams.get('availableNow') === 'true';
        const query = parsedUrl.searchParams.get('q') || undefined;
        const sortParam = parsedUrl.searchParams.get('sort');
        const sort: 'recommended' | 'nearest' | 'rating' =
          sortParam === 'nearest' || sortParam === 'rating' ? sortParam : 'recommended';

        const useCache = !query && !availableNow && sort === 'recommended';
        const cacheKey = GeoCacheService.makeKey({
          latitude: lat,
          longitude: lng,
          radiusKm,
          categorySlug,
          verifiedOnly,
          minRating,
        });

        let results = useCache
          ? geoCache.get<Array<{ provider: ProviderProfile; distanceKm: number; searchRankScore: number }>>(cacheKey)
          : null;

        if (!results) {
          results = db.findProvidersInRadius({
            latitude: lat,
            longitude: lng,
            radiusKm,
            categorySlug,
            verifiedOnly,
            minRating,
            availableNow,
            query,
            sort,
          });
          if (useCache) {
            geoCache.set(cacheKey, results);
          }
        }

        const withPromotions =
          sort === 'recommended' && !query
            ? PromotionsService.injectPromotedListings(results, { categorySlug })
            : results.map((r) => ({ ...r, isSponsored: false }));

        const maskedResults = withPromotions.map((r) => {
          const providerUser = db.users.get(r.provider.userId);
          const sanitizedProvider = GeospatialService.maskProviderForSearch(
            {
              ...r.provider,
              availabilityStatus: r.provider.availabilityStatus || 'AVAILABLE_NOW',
              nextAvailableSlot: r.provider.nextAvailableSlot || 'Available Now (~15 min)',
              responseTimeMinutes: r.provider.responseTimeMinutes || 15,
              user: providerUser,
            },
            false
          );
          return {
            provider: sanitizedProvider,
            distanceKm: r.distanceKm,
            searchRankScore: r.searchRankScore,
            isSponsored: r.isSponsored || false,
          };
        });

        return this.sendJson(res, 200, { results: maskedResults });
      }

      if (pathname.startsWith('/api/v1/providers/') && method === 'GET') {
        const providerId = pathname.replace('/api/v1/providers/', '');
        const provider = db.providerProfiles.get(providerId);
        if (!provider) return this.sendJson(res, 404, { error: 'Provider not found' });

        const userPayload = this.authenticate(req);
        let isConfirmed = false;
        if (userPayload) {
          if (userPayload.role === 'ADMIN' || provider.userId === userPayload.sub) {
            isConfirmed = true;
          } else {
            for (const b of db.bookings.values()) {
              if (
                b.providerId === provider.id &&
                b.requesterId === userPayload.sub &&
                ['BOOKED', 'IN_PROGRESS', 'COMPLETED', 'PAID_OUT'].includes(b.status)
              ) {
                isConfirmed = true;
                break;
              }
            }
          }
        }

        const providerUser = db.users.get(provider.userId);
        const masked = GeospatialService.maskProviderForSearch(
          { ...provider, user: providerUser },
          isConfirmed
        );

        return this.sendJson(res, 200, { provider: masked });
      }

      if (pathname === '/api/v1/providers/license/upload-url' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const presigned = StorageService.getPresignedUploadUrl(userPayload.sub, 'LICENSE');
        return this.sendJson(res, 200, presigned);
      }

      // --- JOB REQUESTS & QUOTING ---
      if (pathname === '/api/v1/jobs' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const body = await this.parseJsonBody(req);
        const isUrgent = Boolean(body.isUrgent);

        const job = {
          id: `job-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          requesterId: userPayload.sub,
          categoryId: body.categoryId,
          description: body.description,
          photos: body.photos || [],
          location: body.location || { latitude: 37.7749, longitude: -122.4194 },
          exactAddress: body.exactAddress || '123 Market St',
          preferredTime: body.preferredTime,
          isUrgent,
          status: 'REQUESTED' as const,
          quotesCount: 0,
          createdAt: new Date().toISOString(),
        };

        db.jobRequests.set(job.id, job);

        // Notify nearby providers via push with urgent prioritization
        const category = db.categories.get(job.categoryId);
        const providersInRadius = db.findProvidersInRadius({
          latitude: job.location.latitude,
          longitude: job.location.longitude,
          radiusKm: 25,
          categorySlug: category?.slug,
          verifiedOnly: true,
        });

        for (const p of providersInRadius) {
          const pUser = db.users.get(p.provider.userId);
          if (pUser?.expoPushToken) {
            ExpoPushService.sendPushNotification({
              to: pUser.expoPushToken,
              title: isUrgent ? '🚨 URGENT: New Service Request Nearby' : 'New Job Request Nearby',
              body: `${category?.name || 'Service'}: ${job.description.substring(0, 60)}... (${p.distanceKm} km away)`,
              priority: isUrgent ? 'high' : 'normal',
              data: { jobRequestId: job.id, isUrgent },
            });
          }
        }

        // Real-time WebSocket broadcast to all connected Service Providers
        SocketHub.broadcastToProviders('job:new_request', {
          jobRequestId: job.id,
          categoryId: job.categoryId,
          categoryName: category?.name || job.categoryId,
          description: job.description,
          isUrgent,
          approxZone: `~${Math.round(job.location.latitude * 100) / 100}, ${Math.round(job.location.longitude * 100) / 100}`,
          matchedProvidersCount: providersInRadius.length,
        });

        return this.sendJson(res, 201, { job, jobRequest: job }, true);
      }

      if (pathname === '/api/v1/quotes' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const body = await this.parseJsonBody(req);
        const provider = Array.from(db.providerProfiles.values()).find((p) => p.userId === userPayload.sub);
        if (!provider) return this.sendJson(res, 403, { error: 'Only registered providers can quote' });

        const quote = this.quoteService.submitQuote({
          jobRequestId: body.jobRequestId,
          providerId: provider.id,
          amount: body.amount,
          currency: body.currency,
          note: body.note,
        });

        return this.sendJson(res, 201, { quote });
      }

      if (pathname.match(/^\/api\/v1\/jobs\/[^/]+\/quotes$/) && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const jobRequestId = pathname.split('/')[4];
        const quotes = this.quoteService.getQuotesForJob(jobRequestId, userPayload.sub);
        return this.sendJson(res, 200, { quotes });
      }

      if (pathname.match(/^\/api\/v1\/quotes\/[^/]+\/accept$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const quoteId = pathname.split('/')[4];
        const body = await this.parseJsonBody(req);
        const result = this.quoteService.acceptQuote({
          quoteId,
          requesterId: userPayload.sub,
          scheduledAt: body.scheduledAt,
        });

        return this.sendJson(res, 200, result);
      }

      // --- SUBSCRIPTIONS & STRIPE BILLING ---
      if (pathname === '/api/v1/subscriptions' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const body = await this.parseJsonBody(req);
        const sub = SubscriptionService.setSubscription({
          userId: userPayload.sub,
          plan: body.plan, // 'RADIUS_PLUS' or 'PRO_PLUS'
          status: 'ACTIVE',
        });
        return this.sendJson(res, 200, { subscription: sub });
      }

      if (pathname === '/api/v1/subscriptions/me' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const sub = SubscriptionService.getSubscription(userPayload.sub);
        return this.sendJson(res, 200, { subscription: sub || null });
      }

      if (pathname === '/api/v1/webhooks/stripe' && method === 'POST') {
        const event = await this.parseJsonBody(req);
        const result = SubscriptionService.handleStripeWebhook(event);
        return this.sendJson(res, 200, result);
      }

      // --- SMALL ADVERTS ---
      if (pathname === '/api/v1/adverts' && method === 'GET') {
        const category = parsedUrl.searchParams.get('category') || undefined;
        const adverts = Array.from(db.smallAdverts.values())
          .filter((ad) => ad.active && (!category || category === 'all' || !ad.categorySlug || ad.categorySlug === category))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return this.sendJson(res, 200, { adverts });
      }

      if (pathname === '/api/v1/adverts' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const body = await this.parseJsonBody(req);
        const businessName = String(body.businessName || '').trim();
        const headline = String(body.headline || '').trim();
        const tagline = String(body.tagline || '').trim();

        if (!businessName || !headline) {
          return this.sendJson(res, 400, { error: 'businessName and headline are required' });
        }

        const advert = {
          id: `ad-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          createdByUserId: userPayload.sub,
          businessName: businessName.slice(0, 36),
          headline: headline.slice(0, 48),
          tagline: (tagline || 'Local service offer on Radius').slice(0, 80),
          categorySlug: body.categorySlug || undefined,
          ctaLabel: String(body.ctaLabel || 'View Offer').trim().slice(0, 18),
          contactOrLink: body.contactOrLink ? String(body.contactOrLink).trim().slice(0, 60) : undefined,
          badgeText: String(body.badgeText || 'LOCAL AD').trim().slice(0, 12).toUpperCase(),
          accentColor: body.accentColor || '#0284c7',
          active: true,
          createdAt: new Date().toISOString(),
        };

        db.smallAdverts.set(advert.id, advert);
        return this.sendJson(res, 201, { advert }, true);
      }

      // --- BOOKINGS & ESCROW ---
      if (pathname === '/api/v1/bookings/instant' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const body = await this.parseJsonBody(req);
        const { booking, payment } = this.bookingService.createInstantBooking({
          jobRequestId: body.jobRequestId,
          providerId: body.providerId,
          requesterId: userPayload.sub,
          agreedAmount: body.agreedAmount,
          currency: body.currency,
          scheduledAt: body.scheduledAt,
          isUrgent: body.isUrgent,
          isUrgentEligible: body.isUrgentEligible,
        });

        const providerProfile = db.providerProfiles.get(booking.providerId);
        const requesterUser = db.users.get(booking.requesterId);
        SocketHub.broadcastToProviders('booking:new', {
          bookingId: booking.id,
          providerId: booking.providerId,
          providerUserId: providerProfile?.userId,
          requesterName: requesterUser?.name || 'Customer',
          agreedAmount: booking.agreedAmount,
          currency: booking.currency,
          status: booking.status,
        });

        return this.sendJson(res, 201, { booking, payment }, true);
      }

      if (pathname === '/api/v1/bookings' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const userBookings: any[] = [];
        for (const b of db.bookings.values()) {
          const provider = db.providerProfiles.get(b.providerId);
          if (
            b.requesterId === userPayload.sub ||
            provider?.userId === userPayload.sub ||
            userPayload.role === 'ADMIN'
          ) {
            const payment = this.bookingService.getBookingPayment(b.id);
            const providerUser = provider ? db.users.get(provider.userId) : undefined;
            const requesterUser = db.users.get(b.requesterId);
            const jobRequest = db.jobRequests.get(b.jobRequestId);
            userBookings.push({
              ...b,
              payment,
              jobRequest,
              providerName: providerUser?.name || 'Verified Pro',
              providerCategory: provider?.categories?.[0] || jobRequest?.categoryId || 'service',
              requesterName: requesterUser?.name || 'Customer',
            });
          }
        }
        userBookings.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return this.sendJson(res, 200, { bookings: userBookings });
      }

      if (pathname.startsWith('/api/v1/bookings/') && method === 'GET') {
        const bookingId = pathname.replace('/api/v1/bookings/', '');
        const booking = db.bookings.get(bookingId);
        if (!booking) return this.sendJson(res, 404, { error: 'Booking not found' });

        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const provider = db.providerProfiles.get(booking.providerId);
        const isAuthorized =
          booking.requesterId === userPayload.sub ||
          provider?.userId === userPayload.sub ||
          userPayload.role === 'ADMIN';

        if (!isAuthorized) {
          return this.sendJson(res, 403, { error: 'Forbidden' });
        }

        const payment = this.bookingService.getBookingPayment(booking.id);
        const requesterUser = db.users.get(booking.requesterId);
        const providerUser = provider ? db.users.get(provider.userId) : undefined;

        return this.sendJson(res, 200, {
          booking: {
            ...booking,
            payment,
            requester: requesterUser,
            provider: {
              ...provider,
              user: providerUser,
            },
          },
        });
      }

      if (pathname.match(/^\/api\/v1\/bookings\/[^/]+\/start$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const bookingId = pathname.split('/')[4];
        const updated = this.bookingService.transitionBooking(bookingId, 'IN_PROGRESS', {
          actorId: userPayload.sub,
          actorRole: userPayload.role,
        });
        return this.sendJson(res, 200, { booking: updated });
      }

      if (pathname.match(/^\/api\/v1\/bookings\/[^/]+\/complete$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const bookingId = pathname.split('/')[4];
        const updated = this.bookingService.transitionBooking(bookingId, 'COMPLETED', {
          actorId: userPayload.sub,
          actorRole: userPayload.role,
        });
        return this.sendJson(res, 200, { booking: updated });
      }

      if (pathname.match(/^\/api\/v1\/bookings\/[^/]+\/confirm$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const bookingId = pathname.split('/')[4];
        const updated = this.bookingService.transitionBooking(bookingId, 'PAID_OUT', {
          actorId: userPayload.sub,
          actorRole: userPayload.role,
        });
        return this.sendJson(res, 200, { booking: updated });
      }

      if (pathname.match(/^\/api\/v1\/bookings\/[^/]+\/cancel$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const bookingId = pathname.split('/')[4];
        const body = await this.parseJsonBody(req);
        const updated = this.bookingService.transitionBooking(bookingId, 'CANCELLED', {
          actorId: userPayload.sub,
          actorRole: userPayload.role,
          reason: body.reason,
        });
        return this.sendJson(res, 200, { booking: updated });
      }

      if (pathname.match(/^\/api\/v1\/bookings\/[^/]+\/dispute$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const bookingId = pathname.split('/')[4];
        const body = await this.parseJsonBody(req);
        const dispute = DisputeService.openDispute({
          bookingId,
          openedBy: userPayload.sub,
          reason: body.reason || 'POOR_QUALITY',
          evidence: body.evidence,
        });
        return this.sendJson(res, 201, { dispute });
      }

      if (pathname.match(/^\/api\/v1\/disputes\/[^/]+\/evidence$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const disputeId = pathname.split('/')[4];
        const body = await this.parseJsonBody(req);
        const evidence = DisputeService.addEvidence({
          disputeId,
          uploaderId: userPayload.sub,
          fileKey: body.fileKey,
          fileUrl: body.fileUrl,
          description: body.description,
        });
        return this.sendJson(res, 201, { evidence });
      }

      // --- REVIEWS & ANTI-SPAM AGGREGATION ---
      if (pathname === '/api/v1/reviews' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const body = await this.parseJsonBody(req);
        const review = ReviewService.createReview({
          bookingId: body.bookingId,
          reviewerId: userPayload.sub,
          targetUserId: body.targetUserId,
          rating: body.rating,
          comment: body.comment,
        });

        // Run anti-spam aggregation job
        RatingAggregationService.runAggregationJob();

        return this.sendJson(res, 201, { review });
      }

      if (pathname === '/api/v1/admin/ratings/aggregate' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const result = RatingAggregationService.runAggregationJob();
        return this.sendJson(res, 200, result);
      }

      // --- CHAT & REALTIME SYNC ---
      if (pathname === '/api/v1/messages' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const body = await this.parseJsonBody(req);
        const message = MessageService.sendMessage({
          bookingId: body.bookingId,
          senderId: userPayload.sub,
          body: body.body,
        });
        return this.sendJson(res, 201, { message });
      }

      if (pathname.startsWith('/api/v1/messages/') && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const bookingId = pathname.replace('/api/v1/messages/', '');
        const since = parsedUrl.searchParams.get('since') || undefined;
        const messages = MessageService.getBookingMessages(bookingId, userPayload.sub, since);
        return this.sendJson(res, 200, { messages });
      }

      // --- ADMIN DASHBOARD ENDPOINTS ---
      if (pathname === '/api/v1/admin/verifications' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const queue = AdminService.getVerificationQueue();
        return this.sendJson(res, 200, { queue });
      }

      if (pathname.match(/^\/api\/v1\/admin\/verifications\/[^/]+\/approve$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const providerId = pathname.split('/')[5];
        const approved = AdminService.approveProvider(providerId, userPayload.sub);
        return this.sendJson(res, 200, { provider: approved });
      }

      if (pathname.match(/^\/api\/v1\/admin\/verifications\/[^/]+\/reject$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const providerId = pathname.split('/')[5];
        const body = await this.parseJsonBody(req);
        const rejected = AdminService.rejectProvider(providerId, userPayload.sub, body.reason || 'Verification rejected');
        return this.sendJson(res, 200, { provider: rejected });
      }

      if (pathname === '/api/v1/admin/disputes' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const disputesWithSla = DisputeService.getDisputesWithSla();
        const disputes = disputesWithSla.map((dispute) => {
          const booking = db.bookings.get(dispute.bookingId);
          const payment = Array.from(db.payments.values()).find((p) => p.bookingId === dispute.bookingId);
          return { dispute, booking, payment };
        });
        return this.sendJson(res, 200, { disputes });
      }

      if (pathname.match(/^\/api\/v1\/admin\/disputes\/[^/]+\/resolve$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const disputeId = pathname.split('/')[5];
        const body = await this.parseJsonBody(req);
        const resolved = DisputeService.resolveDispute({
          disputeId,
          adminId: userPayload.sub,
          resolution: body.resolution,
          notes: body.notes || 'Admin dispute resolution',
        });
        return this.sendJson(res, 200, { dispute: resolved });
      }

      if (pathname === '/api/v1/admin/stats' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const stats = AdminService.getStats();
        return this.sendJson(res, 200, { stats });
      }

      // --- MULTI-CITY REGISTRY ---
      if (pathname === '/api/v1/cities' && method === 'GET') {
        const cities = CityService.listCities();
        return this.sendJson(res, 200, { cities });
      }

      if (pathname === '/api/v1/admin/cities' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const body = await this.parseJsonBody(req);
        const city = CityService.registerCity(body);
        return this.sendJson(res, 201, { city });
      }

      // --- PROMOTED LISTINGS (SPONSORED SEARCH ADS) ---
      if (pathname === '/api/v1/promotions' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'PROVIDER') return this.sendJson(res, 403, { error: 'Providers only' });

        const body = await this.parseJsonBody(req);
        const provider = Array.from(db.providerProfiles.values()).find((p) => p.userId === userPayload.sub);
        if (!provider) return this.sendJson(res, 404, { error: 'Provider profile not found' });

        const campaign = PromotionsService.createCampaign({
          providerId: provider.id,
          citySlug: body.citySlug || 'san-francisco',
          categorySlug: body.categorySlug,
          bidCpcCents: body.bidCpcCents || 150,
          dailyBudgetCents: body.dailyBudgetCents || 2000,
        });
        return this.sendJson(res, 201, { campaign });
      }

      if (pathname.match(/^\/api\/v1\/promotions\/[^/]+\/click$/) && method === 'POST') {
        const campaignId = pathname.split('/')[4];
        const record = PromotionsService.recordClick(campaignId);
        return this.sendJson(res, 200, { record });
      }

      if (pathname === '/api/v1/admin/promotions/billing' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const records = PromotionsService.getBillingRecords();
        return this.sendJson(res, 200, { records });
      }

      // --- BUSINESS ACCOUNTS & RECURRING JOBS ---
      if (pathname === '/api/v1/business' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const body = await this.parseJsonBody(req);
        const account = BusinessService.createBusinessAccount({
          companyName: body.companyName,
          ownerUserId: userPayload.sub,
          billingEmail: body.billingEmail || userPayload.email || 'billing@example.com',
          taxId: body.taxId,
        });
        return this.sendJson(res, 201, { account });
      }

      if (pathname.match(/^\/api\/v1\/business\/[^/]+\/members$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const businessAccountId = pathname.split('/')[4];
        const body = await this.parseJsonBody(req);
        const member = BusinessService.addMember({
          businessAccountId,
          name: body.name,
          email: body.email,
          role: body.role || 'MEMBER',
          requesterUserId: userPayload.sub,
        });
        return this.sendJson(res, 201, { member });
      }

      if (pathname.match(/^\/api\/v1\/business\/[^/]+\/recurring-templates$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const businessAccountId = pathname.split('/')[4];
        const body = await this.parseJsonBody(req);
        const template = BusinessService.createRecurringTemplate({
          businessAccountId,
          categoryId: body.categoryId,
          title: body.title,
          description: body.description,
          frequency: body.frequency || 'MONTHLY',
          location: body.location,
          exactAddress: body.exactAddress,
          budgetCapCents: body.budgetCapCents || 50000,
          preferredProviderId: body.preferredProviderId,
          requesterUserId: userPayload.sub,
        });
        return this.sendJson(res, 201, { template });
      }

      if (pathname.match(/^\/api\/v1\/business\/[^/]+\/invoices$/) && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const businessAccountId = pathname.split('/')[4];
        const invoices = BusinessService.getInvoices(businessAccountId);
        return this.sendJson(res, 200, { invoices });
      }

      if (pathname.match(/^\/api\/v1\/business\/[^/]+\/invoices\/generate$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const businessAccountId = pathname.split('/')[4];
        const body = await this.parseJsonBody(req);
        const invoice = BusinessService.generateMonthlyInvoice({
          businessAccountId,
          periodStart: body.periodStart || new Date(Date.now() - 30 * 86400000).toISOString(),
          periodEnd: body.periodEnd || new Date().toISOString(),
          currency: body.currency || 'USD',
        });
        return this.sendJson(res, 201, { invoice });
      }

      // --- LEAD CREDITS MARKETPLACE ---
      if (pathname === '/api/v1/credits/packages' && method === 'GET') {
        return this.sendJson(res, 200, {
          packages: LeadCreditsService.PACKAGES,
          enabled: LeadCreditsService.isEnabled(),
        });
      }

      if (pathname === '/api/v1/credits/purchase' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'PROVIDER') return this.sendJson(res, 403, { error: 'Providers only' });

        const body = await this.parseJsonBody(req);
        const provider = Array.from(db.providerProfiles.values()).find((p) => p.userId === userPayload.sub);
        if (!provider) return this.sendJson(res, 404, { error: 'Provider profile not found' });

        const transaction = LeadCreditsService.purchasePackage(provider.id, body.packageId);
        return this.sendJson(res, 200, { transaction });
      }

      if (pathname === '/api/v1/credits/unlock' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'PROVIDER') return this.sendJson(res, 403, { error: 'Providers only' });

        const body = await this.parseJsonBody(req);
        const provider = Array.from(db.providerProfiles.values()).find((p) => p.userId === userPayload.sub);
        if (!provider) return this.sendJson(res, 404, { error: 'Provider profile not found' });

        const transaction = LeadCreditsService.unlockJob(provider.id, body.jobRequestId, body.costCredits || 2);
        return this.sendJson(res, 200, { transaction });
      }

      // --- INSURANCE & DAMAGE PROTECTION ---
      if (pathname === '/api/v1/insurance/plan' && method === 'GET') {
        const plan = InsuranceService.getPlan();
        return this.sendJson(res, 200, { plan });
      }

      if (pathname === '/api/v1/insurance/claims' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload) return this.sendJson(res, 401, { error: 'Unauthorized' });

        const body = await this.parseJsonBody(req);
        const claim = InsuranceService.fileClaim({
          bookingId: body.bookingId,
          claimantId: userPayload.sub,
          amountRequestedCents: body.amountRequestedCents,
          description: body.description,
          photos: body.photos || [],
        });
        return this.sendJson(res, 201, { claim });
      }

      if (pathname === '/api/v1/admin/insurance/claims' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const claims = InsuranceService.listClaims();
        return this.sendJson(res, 200, { claims });
      }

      if (pathname.match(/^\/api\/v1\/admin\/insurance\/claims\/[^/]+\/resolve$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const claimId = pathname.split('/')[5];
        const body = await this.parseJsonBody(req);
        const claim = InsuranceService.reviewClaim({
          claimId,
          adminUserId: userPayload.sub,
          status: body.status,
          amountApprovedCents: body.amountApprovedCents,
          resolutionNotes: body.resolutionNotes,
        });
        return this.sendJson(res, 200, { claim });
      }

      // --- ANALYTICS & FINANCIAL RECONCILIATION ---
      if (pathname === '/api/v1/admin/analytics/funnel' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const funnel = AnalyticsService.getFunnelMetrics();
        return this.sendJson(res, 200, { funnel });
      }

      if (pathname === '/api/v1/admin/analytics/liquidity' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const citySlug = parsedUrl.searchParams.get('city') || undefined;
        const liquidity = AnalyticsService.getZoneLiquidity(citySlug);
        return this.sendJson(res, 200, { liquidity });
      }

      if (pathname === '/api/v1/admin/analytics/reconciliation' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const reconciliation = AnalyticsService.reconcileFinancials();
        return this.sendJson(res, 200, { reconciliation });
      }

      if (pathname === '/api/v1/admin/promotions' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const campaigns = Array.from(PromotionsService.campaigns.values()).map((c) => {
          const provider = db.providerProfiles.get(c.providerId);
          const user = provider ? db.users.get(provider.userId) : undefined;
          return { ...c, providerName: user?.name || c.providerId };
        });
        return this.sendJson(res, 200, { campaigns, billingRecords: PromotionsService.getBillingRecords() });
      }

      if (pathname === '/api/v1/admin/business' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const accounts = Array.from(BusinessService.businessAccounts.values()).map((acc) => {
          const templates = Array.from(BusinessService.recurringTemplates.values()).filter(
            (t) => t.businessAccountId === acc.id
          );
          const invoices = BusinessService.getInvoices(acc.id);
          return { ...acc, recurringTemplatesCount: templates.length, invoices };
        });
        return this.sendJson(res, 200, { accounts });
      }

      if (pathname === '/api/v1/admin/subscriptions' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const subscriptions = Array.from(db.subscriptions.values()).map((s) => ({
          ...s,
          user: db.users.get(s.userId),
        }));
        const activeRadiusPlus = subscriptions.filter((s) => s.status === 'ACTIVE' && s.plan === 'RADIUS_PLUS').length;
        const activeProPlus = subscriptions.filter((s) => s.status === 'ACTIVE' && s.plan === 'PRO_PLUS').length;
        const mrrCents = activeRadiusPlus * 1999 + activeProPlus * 4900;
        return this.sendJson(res, 200, {
          subscriptions,
          summary: { activeRadiusPlus, activeProPlus, mrrCents },
        });
      }

      if (pathname === '/api/v1/admin/subscriptions/assign' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const body = await this.parseJsonBody(req);
        const sub = AdminService.assignSubscription(body.userId, body.plan, body.status || 'ACTIVE', userPayload.sub);
        return this.sendJson(res, 200, { subscription: sub }, true);
      }

      // --- ADMIN: USERS DIRECTORY ---
      if (pathname === '/api/v1/admin/users' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        return this.sendJson(res, 200, { users: AdminService.listUsers() });
      }

      if (pathname === '/api/v1/admin/users' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const body = await this.parseJsonBody(req);
        const user = AdminService.createUser(userPayload.sub, body);
        return this.sendJson(res, 201, { user }, true);
      }

      if (pathname.match(/^\/api\/v1\/admin\/users\/[^/]+$/) && method === 'PUT') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const userId = pathname.split('/')[5];
        const body = await this.parseJsonBody(req);
        const user = AdminService.updateUser(userId, userPayload.sub, body);
        return this.sendJson(res, 200, { user }, true);
      }

      // --- ADMIN: PROVIDERS DIRECTORY ---
      if (pathname === '/api/v1/admin/providers' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        return this.sendJson(res, 200, { providers: AdminService.listAllProviders() });
      }

      if (pathname.match(/^\/api\/v1\/admin\/providers\/[^/]+$/) && method === 'PUT') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const providerId = pathname.split('/')[5];
        const body = await this.parseJsonBody(req);
        const provider = AdminService.updateProvider(providerId, userPayload.sub, body);
        return this.sendJson(res, 200, { provider }, true);
      }

      // --- ADMIN: BOOKINGS & ESCROW PAYMENTS ---
      if (pathname === '/api/v1/admin/bookings' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        return this.sendJson(res, 200, { bookings: AdminService.listAllBookings() });
      }

      if (pathname.match(/^\/api\/v1\/admin\/bookings\/[^/]+\/transition$/) && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const bookingId = pathname.split('/')[5];
        const body = await this.parseJsonBody(req);
        const updated = this.bookingService.transitionBooking(bookingId, body.targetStatus, {
          actorId: userPayload.sub,
          actorRole: 'ADMIN',
          reason: body.reason || 'Administrative override',
        });
        return this.sendJson(res, 200, { booking: updated }, true);
      }

      if (pathname === '/api/v1/admin/payments' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        return this.sendJson(res, 200, { payments: AdminService.listAllPayments() });
      }

      // --- ADMIN: SERVICE CATEGORIES CRUD ---
      if (pathname === '/api/v1/admin/categories' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        return this.sendJson(res, 200, { categories: AdminService.listCategories() });
      }

      if (pathname === '/api/v1/admin/categories' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const body = await this.parseJsonBody(req);
        const category = AdminService.createCategory(userPayload.sub, body);
        return this.sendJson(res, 201, { category }, true);
      }

      if (pathname.match(/^\/api\/v1\/admin\/categories\/[^/]+$/) && method === 'PUT') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const slug = decodeURIComponent(pathname.split('/')[5]);
        const body = await this.parseJsonBody(req);
        const category = AdminService.updateCategory(slug, userPayload.sub, body);
        return this.sendJson(res, 200, { category }, true);
      }

      if (pathname.match(/^\/api\/v1\/admin\/categories\/[^/]+$/) && method === 'DELETE') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const slug = decodeURIComponent(pathname.split('/')[5]);
        AdminService.deleteCategory(slug, userPayload.sub);
        return this.sendJson(res, 200, { deleted: true }, true);
      }

      // --- ADMIN: CITIES UPDATE & DELETE ---
      if (pathname.match(/^\/api\/v1\/admin\/cities\/[^/]+$/) && method === 'PUT') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const slug = decodeURIComponent(pathname.split('/')[5]);
        const body = await this.parseJsonBody(req);
        const city = CityService.updateCity(slug, body);
        db.logAudit('CITY_UPDATED', 'CITY', slug, userPayload.sub, body);
        return this.sendJson(res, 200, { city }, true);
      }

      if (pathname.match(/^\/api\/v1\/admin\/cities\/[^/]+$/) && method === 'DELETE') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const slug = decodeURIComponent(pathname.split('/')[5]);
        CityService.deleteCity(slug);
        db.logAudit('CITY_DELETED', 'CITY', slug, userPayload.sub, {});
        return this.sendJson(res, 200, { deleted: true }, true);
      }

      // --- ADMIN: PROMOTIONS CONTROL ---
      if (pathname.match(/^\/api\/v1\/admin\/promotions\/[^/]+$/) && method === 'PUT') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const campaignId = pathname.split('/')[5];
        const body = await this.parseJsonBody(req);
        const campaign = PromotionsService.updateCampaign(campaignId, body, userPayload.sub);
        return this.sendJson(res, 200, { campaign }, true);
      }

      // --- ADMIN: SMALL ADVERTS MODERATION ---
      if (pathname === '/api/v1/admin/adverts' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        return this.sendJson(res, 200, { adverts: AdminService.listAdverts() });
      }

      if (pathname.match(/^\/api\/v1\/admin\/adverts\/[^/]+$/) && method === 'PUT') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const advertId = pathname.split('/')[5];
        const body = await this.parseJsonBody(req);
        const advert = AdminService.toggleAdvert(advertId, Boolean(body.active), userPayload.sub);
        return this.sendJson(res, 200, { advert }, true);
      }

      if (pathname.match(/^\/api\/v1\/admin\/adverts\/[^/]+$/) && method === 'DELETE') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const advertId = pathname.split('/')[5];
        AdminService.deleteAdvert(advertId, userPayload.sub);
        return this.sendJson(res, 200, { deleted: true }, true);
      }

      // --- ADMIN: REVIEWS MODERATION ---
      if (pathname === '/api/v1/admin/reviews' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        return this.sendJson(res, 200, { reviews: AdminService.listReviews() });
      }

      if (pathname.match(/^\/api\/v1\/admin\/reviews\/[^/]+\/moderate$/) && method === 'PUT') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const reviewId = pathname.split('/')[5];
        const body = await this.parseJsonBody(req);
        const review = AdminService.moderateReview(reviewId, userPayload.sub, {
          isFlaggedSpam: Boolean(body.isFlaggedSpam),
          spamReason: body.spamReason,
        });
        return this.sendJson(res, 200, { review }, true);
      }

      if (pathname.match(/^\/api\/v1\/admin\/reviews\/[^/]+$/) && method === 'DELETE') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const reviewId = pathname.split('/')[5];
        AdminService.deleteReview(reviewId, userPayload.sub);
        return this.sendJson(res, 200, { deleted: true }, true);
      }

      // --- ADMIN: BUSINESS INVOICE STATUS ---
      if (pathname.match(/^\/api\/v1\/admin\/business\/invoices\/[^/]+$/) && method === 'PUT') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const invoiceId = pathname.split('/')[6];
        const body = await this.parseJsonBody(req);
        const invoice = BusinessService.updateInvoiceStatus(invoiceId, body.status, userPayload.sub);
        return this.sendJson(res, 200, { invoice }, true);
      }

      // --- ADMIN: LEAD CREDITS ---
      if (pathname === '/api/v1/admin/credits' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const balances = Array.from(db.providerProfiles.values()).map((p) => ({
          providerId: p.id,
          providerName: db.users.get(p.userId)?.name || p.userId,
          balance: p.leadCreditsBalance || 0,
          verificationStatus: p.verificationStatus,
        }));
        return this.sendJson(res, 200, {
          enabled: LeadCreditsService.isEnabled(),
          packages: LeadCreditsService.PACKAGES,
          balances,
          transactions: LeadCreditsService.getTransactions(),
        });
      }

      if (pathname === '/api/v1/admin/credits/adjust' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const body = await this.parseJsonBody(req);
        const tx = LeadCreditsService.adjustCredits(
          body.providerId,
          parseInt(body.deltaCredits, 10) || 0,
          body.reason || 'Admin adjustment',
          userPayload.sub
        );
        return this.sendJson(res, 200, { transaction: tx }, true);
      }

      // --- ADMIN: PLATFORM SETTINGS & PRICING ---
      if (pathname === '/api/v1/admin/settings' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        return this.sendJson(res, 200, {
          settings: AdminService.getPlatformSettings(),
          pricing: this.pricingService.getConfig(),
        });
      }

      if (pathname === '/api/v1/admin/settings' && method === 'PUT') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const body = await this.parseJsonBody(req);
        if (body.pricing) {
          this.pricingService.updateConfig(body.pricing);
          db.logAudit('PRICING_CONFIG_UPDATED', 'SYSTEM', 'pricing-config', userPayload.sub, body.pricing);
        }
        const settings = body.settings
          ? AdminService.updatePlatformSettings(userPayload.sub, body.settings)
          : AdminService.getPlatformSettings();

        return this.sendJson(res, 200, {
          settings,
          pricing: this.pricingService.getConfig(),
        }, true);
      }

      // --- ADMIN: BROADCASTS ---
      if (pathname === '/api/v1/admin/broadcasts' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        return this.sendJson(res, 200, { broadcasts: AdminService.listBroadcasts() });
      }

      if (pathname === '/api/v1/admin/broadcasts' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const body = await this.parseJsonBody(req);
        const broadcast = AdminService.sendBroadcast(userPayload.sub, body);
        return this.sendJson(res, 201, { broadcast }, true);
      }

      // --- ADMIN: AUDIT LOGS & SYSTEM MAINTENANCE ---
      if (pathname === '/api/v1/admin/audit-logs' && method === 'GET') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        const entityType = parsedUrl.searchParams.get('entityType') || undefined;
        const search = parsedUrl.searchParams.get('search') || undefined;
        const limit = parsedUrl.searchParams.get('limit') ? parseInt(parsedUrl.searchParams.get('limit')!, 10) : 200;
        return this.sendJson(res, 200, { logs: AdminService.listAuditLogs({ entityType, search, limit }) });
      }

      if (pathname === '/api/v1/admin/cache/clear' && method === 'POST') {
        const userPayload = this.authenticate(req);
        if (!userPayload || userPayload.role !== 'ADMIN') return this.sendJson(res, 403, { error: 'Admin only' });

        geoCache.clear();
        db.logAudit('GEO_CACHE_CLEARED', 'SYSTEM', 'geo-cache', userPayload.sub, {});
        return this.sendJson(res, 200, { cleared: true });
      }

      return this.sendJson(res, 404, { error: 'Endpoint not found', path: pathname });
    } catch (err: any) {
      console.error('Unhandled request error:', err);
      return this.sendJson(res, 400, { error: err.message || 'Bad Request' });
    }
  }

  public listen(port: number, callback?: () => void): http.Server {
    return this.server.listen(port, callback);
  }

  public close(): Promise<void> {
    return new Promise((resolve) => this.server.close(() => resolve()));
  }
}
