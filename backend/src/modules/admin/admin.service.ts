import type {
  AuditLog,
  BroadcastAnnouncement,
  Category,
  Dispute,
  PlatformSettings,
  ProviderProfile,
  Review,
  SmallAdvert,
  SubscriptionPlan,
  User,
  UserRole,
  UserStatus,
} from '../../../../types/src/index.ts';
import { db } from '../../db/in-memory-db.ts';
import { AuthService } from '../auth/auth.service.ts';
import { geoCache } from '../cache/geo-cache.service.ts';
import { LeadCreditsService } from '../credits/lead-credits.service.ts';
import { ExpoPushService } from '../notifications/push.service.ts';
import { SocketHub } from '../realtime/socket.hub.ts';
import { RatingAggregationService } from '../reviews/rating-aggregation.service.ts';
import { StorageService } from '../storage/storage.service.ts';
import { SubscriptionService } from '../subscriptions/subscription.service.ts';

export interface PendingProviderItem {
  provider: ProviderProfile;
  licenseUrls: Array<{
    categorySlug: string;
    licenseNumber: string;
    signedDownloadUrl: string;
  }>;
}

export class AdminService {
  // --- VERIFICATIONS & PROVIDERS ---
  public static getVerificationQueue(): PendingProviderItem[] {
    const queue: PendingProviderItem[] = [];

    for (const provider of db.providerProfiles.values()) {
      if (provider.verificationStatus === 'PENDING') {
        const user = db.users.get(provider.userId);
        const licenseUrls = (provider.licenses || []).map((lic) => ({
          categorySlug: lic.categorySlug,
          licenseNumber: lic.licenseNumber,
          signedDownloadUrl: StorageService.getPresignedDownloadUrl(lic.documentUrl),
        }));

        queue.push({
          provider: {
            ...provider,
            user,
          },
          licenseUrls,
        });
      }
    }

    return queue;
  }

  public static listAllProviders(): Array<
    ProviderProfile & {
      user?: Partial<User>;
      bookingsCount: number;
      completedCount: number;
      licenseUrls: Array<{ categorySlug: string; licenseNumber: string; signedDownloadUrl: string }>;
    }
  > {
    const list: Array<any> = [];
    const bookingsByProvider = new Map<string, { total: number; completed: number }>();

    for (const b of db.bookings.values()) {
      const cur = bookingsByProvider.get(b.providerId) || { total: 0, completed: 0 };
      cur.total += 1;
      if (b.status === 'COMPLETED' || b.status === 'PAID_OUT') cur.completed += 1;
      bookingsByProvider.set(b.providerId, cur);
    }

    for (const provider of db.providerProfiles.values()) {
      const user = db.users.get(provider.userId);
      const stats = bookingsByProvider.get(provider.id) || { total: 0, completed: 0 };
      const licenseUrls = (provider.licenses || []).map((lic) => ({
        categorySlug: lic.categorySlug,
        licenseNumber: lic.licenseNumber,
        signedDownloadUrl: StorageService.getPresignedDownloadUrl(lic.documentUrl),
      }));
      const safeUser = user ? { ...user, passwordHash: undefined } : undefined;
      list.push({
        ...provider,
        user: safeUser,
        bookingsCount: stats.total,
        completedCount: stats.completed,
        licenseUrls,
      });
    }

    return list.sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0));
  }

  public static approveProvider(providerId: string, adminId: string): ProviderProfile {
    const provider = db.providerProfiles.get(providerId);
    if (!provider) {
      throw new Error(`Provider ${providerId} not found`);
    }

    provider.verificationStatus = 'VERIFIED';
    provider.rejectionReason = undefined;
    provider.updatedAt = new Date().toISOString();
    db.providerProfiles.set(provider.id, provider);
    geoCache.clear();

    db.logAudit('PROVIDER_VERIFIED', 'PROVIDER', provider.id, adminId, {
      status: 'VERIFIED',
    });

    return provider;
  }

  public static rejectProvider(
    providerId: string,
    adminId: string,
    reason: string
  ): ProviderProfile {
    const provider = db.providerProfiles.get(providerId);
    if (!provider) {
      throw new Error(`Provider ${providerId} not found`);
    }

    provider.verificationStatus = 'REJECTED';
    provider.rejectionReason = reason;
    provider.updatedAt = new Date().toISOString();
    db.providerProfiles.set(provider.id, provider);
    geoCache.clear();

    db.logAudit('PROVIDER_REJECTED', 'PROVIDER', provider.id, adminId, {
      status: 'REJECTED',
      reason,
    });

    return provider;
  }

  public static updateProvider(
    providerId: string,
    adminId: string,
    patch: {
      isSuspended?: boolean;
      suspensionReason?: string;
      isFeatured?: boolean;
      serviceRadiusKm?: number;
      verificationStatus?: 'PENDING' | 'VERIFIED' | 'REJECTED';
    }
  ): ProviderProfile {
    const provider = db.providerProfiles.get(providerId);
    if (!provider) {
      throw new Error(`Provider ${providerId} not found`);
    }

    if (typeof patch.isSuspended === 'boolean') {
      provider.isSuspended = patch.isSuspended;
      provider.suspensionReason = patch.isSuspended ? patch.suspensionReason || 'Suspended by admin' : undefined;
    }
    if (typeof patch.isFeatured === 'boolean') {
      provider.isFeatured = patch.isFeatured;
    }
    if (typeof patch.serviceRadiusKm === 'number' && patch.serviceRadiusKm > 0) {
      provider.serviceRadiusKm = patch.serviceRadiusKm;
    }
    if (patch.verificationStatus) {
      provider.verificationStatus = patch.verificationStatus;
    }
    provider.updatedAt = new Date().toISOString();
    db.providerProfiles.set(provider.id, provider);
    geoCache.clear();

    db.logAudit('PROVIDER_UPDATED', 'PROVIDER', provider.id, adminId, patch);
    return provider;
  }

  // --- USERS DIRECTORY ---
  public static listUsers(): Array<
    Omit<User, 'passwordHash'> & {
      bookingsCount: number;
      subscriptionPlanActive?: SubscriptionPlan;
      providerId?: string;
      providerStatus?: string;
    }
  > {
    const bookingsByUser = new Map<string, number>();
    for (const b of db.bookings.values()) {
      bookingsByUser.set(b.requesterId, (bookingsByUser.get(b.requesterId) || 0) + 1);
    }

    const providerByUser = new Map<string, ProviderProfile>();
    for (const p of db.providerProfiles.values()) {
      providerByUser.set(p.userId, p);
    }

    const subByUser = new Map<string, SubscriptionPlan>();
    for (const s of db.subscriptions.values()) {
      if (s.status === 'ACTIVE') {
        subByUser.set(s.userId, s.plan);
      }
    }

    return Array.from(db.users.values())
      .map((u) => {
        const { passwordHash: _ph, ...safe } = u;
        const prov = providerByUser.get(u.id);
        return {
          ...safe,
          status: u.status || 'ACTIVE',
          bookingsCount: bookingsByUser.get(u.id) || 0,
          subscriptionPlanActive: subByUser.get(u.id) || u.subscriptionPlan,
          providerId: prov?.id,
          providerStatus: prov?.verificationStatus,
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public static createUser(
    adminId: string,
    params: { name: string; email: string; phone?: string; role: UserRole; password?: string; citySlug?: string }
  ): Omit<User, 'passwordHash'> {
    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail || !params.name?.trim()) {
      throw new Error('name and email are required');
    }
    for (const existing of db.users.values()) {
      if (existing.email.toLowerCase() === cleanEmail) {
        throw new Error(`A user with email ${cleanEmail} already exists`);
      }
    }

    const user: User = {
      id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      role: params.role || 'REQUESTER',
      status: 'ACTIVE',
      name: params.name.trim(),
      email: cleanEmail,
      phone: params.phone?.trim() || '+15550000000',
      passwordHash: AuthService.hash(params.password || 'Radius2026!'),
      locale: 'en',
      citySlug: params.citySlug || 'san-francisco',
      createdAt: new Date().toISOString(),
    };
    db.users.set(user.id, user);

    db.logAudit('USER_CREATED_BY_ADMIN', 'USER', user.id, adminId, {
      email: user.email,
      role: user.role,
    });

    const { passwordHash: _ph, ...safe } = user;
    return safe;
  }

  public static updateUser(
    userId: string,
    adminId: string,
    patch: {
      role?: UserRole;
      status?: UserStatus;
      suspendedReason?: string;
      name?: string;
      phone?: string;
      citySlug?: string;
    }
  ): Omit<User, 'passwordHash'> {
    const user = db.users.get(userId);
    if (!user) {
      throw new Error(`User ${userId} not found`);
    }

    if (patch.role) user.role = patch.role;
    if (patch.name?.trim()) user.name = patch.name.trim();
    if (typeof patch.phone === 'string') user.phone = patch.phone.trim();
    if (patch.citySlug) user.citySlug = patch.citySlug;
    if (patch.status) {
      user.status = patch.status;
      if (patch.status === 'SUSPENDED') {
        user.suspendedReason = patch.suspendedReason || 'Suspended by administrator';
        user.suspendedAt = new Date().toISOString();
      } else {
        user.suspendedReason = undefined;
        user.suspendedAt = undefined;
      }
      geoCache.clear();
    }
    user.updatedAt = new Date().toISOString();
    db.users.set(user.id, user);

    db.logAudit('USER_UPDATED_BY_ADMIN', 'USER', user.id, adminId, patch);
    const { passwordHash: _ph, ...safe } = user;
    return safe;
  }

  // --- SERVICE CATEGORIES CRUD ---
  public static listCategories(): Category[] {
    const unique = new Map<string, Category>();
    for (const cat of db.categories.values()) {
      unique.set(cat.slug, cat);
    }
    return Array.from(unique.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  public static createCategory(
    adminId: string,
    params: {
      slug: string;
      name: string;
      description?: string;
      requiresLicense?: boolean;
      isUrgentEligible?: boolean;
      iconName?: string;
    }
  ): Category {
    const slug = params.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
    if (!slug || !params.name?.trim()) {
      throw new Error('slug and name are required');
    }
    if (db.categories.has(slug)) {
      throw new Error(`Category "${slug}" already exists`);
    }
    const category: Category = {
      id: `cat-${slug}-${Date.now().toString(36)}`,
      slug,
      name: params.name.trim(),
      description: params.description?.trim() || '',
      requiresLicense: Boolean(params.requiresLicense),
      isUrgentEligible: Boolean(params.isUrgentEligible),
      iconName: params.iconName?.trim() || 'wrench',
    };
    db.categories.set(category.slug, category);
    db.categories.set(category.id, category);

    db.logAudit('CATEGORY_CREATED', 'CATEGORY', category.id, adminId, category);
    return category;
  }

  public static updateCategory(
    slugOrId: string,
    adminId: string,
    patch: Partial<Omit<Category, 'id' | 'slug'>>
  ): Category {
    const existing = db.categories.get(slugOrId);
    if (!existing) {
      throw new Error(`Category "${slugOrId}" not found`);
    }
    const updated: Category = {
      ...existing,
      ...patch,
      id: existing.id,
      slug: existing.slug,
    };
    db.categories.set(updated.slug, updated);
    db.categories.set(updated.id, updated);

    db.logAudit('CATEGORY_UPDATED', 'CATEGORY', updated.id, adminId, patch);
    return updated;
  }

  public static deleteCategory(slugOrId: string, adminId: string): boolean {
    const existing = db.categories.get(slugOrId);
    if (!existing) {
      throw new Error(`Category "${slugOrId}" not found`);
    }
    db.categories.delete(existing.slug);
    db.categories.delete(existing.id);

    db.logAudit('CATEGORY_DELETED', 'CATEGORY', existing.id, adminId, { slug: existing.slug });
    return true;
  }

  // --- BOOKINGS, JOBS & ESCROW PAYMENTS ---
  public static listAllBookings(): any[] {
    const list: any[] = [];
    for (const b of db.bookings.values()) {
      const provider = db.providerProfiles.get(b.providerId);
      const providerUser = provider ? db.users.get(provider.userId) : undefined;
      const requester = db.users.get(b.requesterId);
      const payment = Array.from(db.payments.values()).find((p) => p.bookingId === b.id);
      const jobRequest = db.jobRequests.get(b.jobRequestId);
      list.push({
        ...b,
        providerName: providerUser?.name || b.providerId,
        requesterName: requester?.name || b.requesterId,
        requesterEmail: requester?.email,
        categoryId: jobRequest?.categoryId || provider?.categories?.[0] || 'general',
        description: jobRequest?.description || '',
        exactAddress: jobRequest?.exactAddress || '',
        payment,
      });
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public static listAllPayments(): any[] {
    return Array.from(db.payments.values())
      .map((p) => {
        const booking = db.bookings.get(p.bookingId);
        const requester = booking ? db.users.get(booking.requesterId) : undefined;
        const provider = booking ? db.providerProfiles.get(booking.providerId) : undefined;
        const providerUser = provider ? db.users.get(provider.userId) : undefined;
        return {
          ...p,
          bookingStatus: booking?.status,
          citySlug: booking?.citySlug || 'san-francisco',
          requesterName: requester?.name || booking?.requesterId || '—',
          providerName: providerUser?.name || booking?.providerId || '—',
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // --- REVIEWS MODERATION ---
  public static listReviews(): Array<Review & { reviewerName: string; targetName: string }> {
    return Array.from(db.reviews.values())
      .map((r) => ({
        ...r,
        reviewerName: db.users.get(r.reviewerId)?.name || r.reviewerId,
        targetName: db.users.get(r.targetUserId)?.name || r.targetUserId,
      }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public static moderateReview(
    reviewId: string,
    adminId: string,
    patch: { isFlaggedSpam: boolean; spamReason?: string }
  ): Review {
    const review = db.reviews.get(reviewId);
    if (!review) {
      throw new Error(`Review ${reviewId} not found`);
    }
    review.isFlaggedSpam = patch.isFlaggedSpam;
    review.spamReason = patch.isFlaggedSpam ? patch.spamReason || 'Flagged by moderator' : undefined;
    db.reviews.set(review.id, review);
    RatingAggregationService.runAggregationJob();

    db.logAudit('REVIEW_MODERATED', 'REVIEW', review.id, adminId, patch);
    return review;
  }

  public static deleteReview(reviewId: string, adminId: string): boolean {
    const review = db.reviews.get(reviewId);
    if (!review) {
      throw new Error(`Review ${reviewId} not found`);
    }
    db.reviews.delete(reviewId);
    RatingAggregationService.runAggregationJob();

    db.logAudit('REVIEW_DELETED', 'REVIEW', reviewId, adminId, {
      bookingId: review.bookingId,
      targetUserId: review.targetUserId,
    });
    return true;
  }

  // --- LOCAL SMALL ADVERTS MODERATION ---
  public static listAdverts(): SmallAdvert[] {
    return Array.from(db.smallAdverts.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public static toggleAdvert(advertId: string, active: boolean, adminId: string): SmallAdvert {
    const ad = db.smallAdverts.get(advertId);
    if (!ad) {
      throw new Error(`Advert ${advertId} not found`);
    }
    ad.active = active;
    db.smallAdverts.set(ad.id, ad);
    db.logAudit('ADVERT_TOGGLED', 'ADVERT', ad.id, adminId, { active });
    return ad;
  }

  public static deleteAdvert(advertId: string, adminId: string): boolean {
    const ad = db.smallAdverts.get(advertId);
    if (!ad) {
      throw new Error(`Advert ${advertId} not found`);
    }
    db.smallAdverts.delete(advertId);
    db.logAudit('ADVERT_DELETED', 'ADVERT', advertId, adminId, { businessName: ad.businessName });
    return true;
  }

  // --- SUBSCRIPTIONS MANAGEMENT ---
  public static assignSubscription(
    userId: string,
    plan: SubscriptionPlan,
    status: 'ACTIVE' | 'CANCELLED' | 'EXPIRED',
    adminId: string
  ) {
    const user = db.users.get(userId);
    if (!user) {
      throw new Error(`User ${userId} not found`);
    }
    const sub = SubscriptionService.setSubscription({ userId, plan, status });
    db.logAudit('SUBSCRIPTION_ADMIN_UPDATED', 'SUBSCRIPTION', sub.id, adminId, { userId, plan, status });
    return sub;
  }

  // --- PLATFORM SETTINGS & FEATURE FLAGS ---
  public static getPlatformSettings(): PlatformSettings {
    return {
      ...db.platformSettings,
      featureFlags: {
        ...db.platformSettings.featureFlags,
        enableLeadCredits: LeadCreditsService.isEnabled(),
      },
    };
  }

  public static updatePlatformSettings(
    adminId: string,
    patch: Partial<PlatformSettings>
  ): PlatformSettings {
    const current = db.platformSettings;
    const nextFlags = {
      ...current.featureFlags,
      ...(patch.featureFlags || {}),
    };

    if (typeof nextFlags.enableLeadCredits === 'boolean') {
      LeadCreditsService.setFeatureFlag(nextFlags.enableLeadCredits);
    }

    db.platformSettings = {
      ...current,
      ...patch,
      featureFlags: nextFlags,
      updatedAt: new Date().toISOString(),
      updatedBy: adminId,
    };

    db.logAudit('PLATFORM_SETTINGS_UPDATED', 'SYSTEM', 'platform-settings', adminId, patch);
    return db.platformSettings;
  }

  // --- BROADCAST NOTIFICATIONS ---
  public static sendBroadcast(
    adminId: string,
    params: {
      title: string;
      message: string;
      audience: 'ALL' | 'REQUESTERS' | 'PROVIDERS' | 'CITY';
      citySlug?: string;
      priority?: 'normal' | 'high';
    }
  ): BroadcastAnnouncement {
    if (!params.title?.trim() || !params.message?.trim()) {
      throw new Error('title and message are required');
    }

    const recipients = Array.from(db.users.values()).filter((u) => {
      if (u.status === 'SUSPENDED') return false;
      if (params.audience === 'REQUESTERS') return u.role === 'REQUESTER';
      if (params.audience === 'PROVIDERS') return u.role === 'PROVIDER';
      if (params.audience === 'CITY' && params.citySlug) return (u.citySlug || 'san-francisco') === params.citySlug;
      return true;
    });

    for (const u of recipients) {
      if (u.expoPushToken) {
        ExpoPushService.sendPushNotification({
          to: u.expoPushToken,
          title: params.title.trim(),
          body: params.message.trim(),
          priority: params.priority || 'normal',
          data: { type: 'BROADCAST', audience: params.audience },
        });
      }
    }

    if (params.audience === 'ALL' || params.audience === 'PROVIDERS') {
      SocketHub.broadcastToProviders('system:broadcast', {
        title: params.title.trim(),
        message: params.message.trim(),
        priority: params.priority || 'normal',
      });
    }

    const announcement: BroadcastAnnouncement = {
      id: `bcast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: params.title.trim(),
      message: params.message.trim(),
      audience: params.audience,
      citySlug: params.citySlug,
      priority: params.priority || 'normal',
      recipientCount: recipients.length,
      sentBy: adminId,
      createdAt: new Date().toISOString(),
    };

    db.broadcasts.unshift(announcement);
    db.logAudit('BROADCAST_SENT', 'BROADCAST', announcement.id, adminId, {
      title: announcement.title,
      audience: announcement.audience,
      recipientCount: announcement.recipientCount,
    });

    return announcement;
  }

  public static listBroadcasts(): BroadcastAnnouncement[] {
    return [...db.broadcasts];
  }

  // --- AUDIT LOGS ---
  public static listAuditLogs(filters?: { entityType?: string; search?: string; limit?: number }): AuditLog[] {
    let logs = [...db.auditLogs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    if (filters?.entityType && filters.entityType !== 'ALL') {
      logs = logs.filter((l) => l.entityType === filters.entityType);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      logs = logs.filter(
        (l) =>
          l.eventType.toLowerCase().includes(q) ||
          l.entityId.toLowerCase().includes(q) ||
          l.actorId.toLowerCase().includes(q) ||
          JSON.stringify(l.payload).toLowerCase().includes(q)
      );
    }
    const limit = Math.min(500, Math.max(10, filters?.limit || 200));
    return logs.slice(0, limit);
  }

  // --- DISPUTES & STATS ---
  public static getDisputesQueue(): Array<{ dispute: Dispute; booking: any; payment: any }> {
    const list: Array<{ dispute: Dispute; booking: any; payment: any }> = [];

    for (const dispute of db.disputes.values()) {
      const booking = db.bookings.get(dispute.bookingId);
      const payment = booking ? db.payments.get(booking.id) : undefined;

      list.push({
        dispute,
        booking,
        payment,
      });
    }

    return list.sort(
      (a, b) => new Date(b.dispute.createdAt).getTime() - new Date(a.dispute.createdAt).getTime()
    );
  }

  public static getStats() {
    let totalGrossCents = 0;
    let totalPlatformRevenueCents = 0;
    let pendingVerificationsCount = 0;
    let openDisputesCount = 0;
    let flaggedReviewsCount = 0;
    let suspendedUsersCount = 0;

    for (const p of db.providerProfiles.values()) {
      if (p.verificationStatus === 'PENDING') {
        pendingVerificationsCount++;
      }
    }

    for (const d of db.disputes.values()) {
      if (d.status === 'OPEN') {
        openDisputesCount++;
      }
    }

    for (const r of db.reviews.values()) {
      if (r.isFlaggedSpam) {
        flaggedReviewsCount++;
      }
    }

    for (const u of db.users.values()) {
      if (u.status === 'SUSPENDED') {
        suspendedUsersCount++;
      }
    }

    for (const pay of db.payments.values()) {
      if (pay.status === 'RELEASED') {
        totalGrossCents += pay.grossAmount;
        totalPlatformRevenueCents += pay.requesterFee + pay.providerCommission;
      }
    }

    return {
      pendingVerificationsCount,
      openDisputesCount,
      flaggedReviewsCount,
      suspendedUsersCount,
      totalGrossVolume: (totalGrossCents / 100).toFixed(2),
      totalPlatformRevenue: (totalPlatformRevenueCents / 100).toFixed(2),
      totalBookingsCount: db.bookings.size,
      totalUsersCount: db.users.size,
      totalProvidersCount: db.providerProfiles.size,
      totalCategoriesCount: AdminService.listCategories().length,
      totalAuditLogsCount: db.auditLogs.length,
    };
  }
}
