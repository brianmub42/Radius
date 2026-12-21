import type {
  Booking,
  Dispute,
  JobRequest,
  Payment,
  ProviderProfile,
  SmallAdvert,
  Subscription,
  User,
} from '../../../types/src/index.ts';
import { db } from './in-memory-db.ts';
import { PromotionsService } from '../modules/promotions/promotions.service.ts';
import { BusinessService } from '../modules/business/business.service.ts';
import { InsuranceService } from '../modules/insurance/insurance.service.ts';
import { AuthService } from '../modules/auth/auth.service.ts';

/**
 * Populates realistic staging/demo data on server boot when the store is empty.
 * Never invoked automatically inside unit tests.
 */
export function seedDemoData(): void {
  if (db.users.size > 0) return;

  const now = new Date();
  const iso = (offsetHours = 0) => new Date(now.getTime() + offsetHours * 3600000).toISOString();

  // 1. Core Users
  const users: User[] = [
    {
      id: 'usr-admin-01',
      role: 'ADMIN',
      name: 'Radius Operations Admin',
      phone: '+14155550100',
      email: 'admin@radius.local',
      locale: 'en',
      createdAt: iso(-720),
    },
    {
      id: 'usr-cust-01',
      role: 'REQUESTER',
      name: 'Alex Rivera',
      phone: '+14155550199',
      email: 'customer@radius.local',
      locale: 'en',
      createdAt: iso(-480),
    },
    {
      id: 'usr-biz-owner',
      role: 'REQUESTER',
      name: 'Sarah Connor',
      phone: '+14155550190',
      email: 'sarah@skynetproperties.com',
      locale: 'en',
      createdAt: iso(-400),
    },
    {
      id: 'usr-pro-01',
      role: 'PROVIDER',
      name: 'Dave Vance',
      phone: '+14155550142',
      email: 'pro@radius.local',
      locale: 'en',
      createdAt: iso(-600),
    },
    {
      id: 'usr-pro-02',
      role: 'PROVIDER',
      name: 'Carlos Mendez',
      phone: '+14155550143',
      email: 'carlos.plumbing@radius.local',
      locale: 'en',
      createdAt: iso(-550),
    },
    {
      id: 'usr-pro-03',
      role: 'PROVIDER',
      name: 'Sam Miller',
      phone: '+14155550144',
      email: 'sam.locksmith@radius.local',
      locale: 'en',
      createdAt: iso(-500),
    },
    {
      id: 'usr-pro-04',
      role: 'PROVIDER',
      name: 'Oak & Pine Arborists',
      phone: '+14155550145',
      email: 'oakpine@radius.local',
      locale: 'en',
      createdAt: iso(-450),
    },
    {
      id: 'usr-pro-05',
      role: 'PROVIDER',
      name: 'Tunde Okafor (IronWorks Welding)',
      phone: '+14155550146',
      email: 'tunde.welding@radius.local',
      locale: 'en',
      createdAt: iso(-420),
    },
    {
      id: 'usr-pro-pending-1',
      role: 'PROVIDER',
      name: 'Marcus Vance',
      phone: '+14155550161',
      email: 'marcus.v@example.com',
      locale: 'en',
      createdAt: iso(-12),
    },
    {
      id: 'usr-pro-pending-2',
      role: 'PROVIDER',
      name: 'Elena Rostova',
      phone: '+14155550162',
      email: 'elena.trees@example.com',
      locale: 'en',
      createdAt: iso(-6),
    },
  ];

  const defaultPasswordHash = AuthService.hash('Radius2026!');
  for (const u of users) db.users.set(u.id, { ...u, passwordHash: defaultPasswordHash });

  // 2. Provider Profiles (4 Verified + 2 Pending for Admin Queue)
  const providers: ProviderProfile[] = [
    {
      id: 'prov-01',
      userId: 'usr-pro-01',
      bio: 'Master Electrician. EV chargers, panel upgrades, and 24/7 emergency troubleshooting.',
      categories: ['electrical'],
      serviceRadiusKm: 25,
      workingHours: { mon: '07:00-19:00', tue: '07:00-19:00', wed: '07:00-19:00', thu: '07:00-19:00', fri: '07:00-19:00' },
      licenses: [
        { categorySlug: 'electrical', licenseNumber: 'CA-ELEC-88412', documentUrl: 'licenses/usr-pro-01/ca-elec.pdf', verified: true },
      ],
      verificationStatus: 'VERIFIED',
      ratingAvg: 4.9,
      ratingCount: 38,
      isFeatured: true,
      subscriptionPlan: 'PRO_PLUS',
      leadCreditsBalance: 25,
      availabilityStatus: 'AVAILABLE_NOW',
      nextAvailableSlot: 'Available Now (~15 min)',
      responseTimeMinutes: 8,
      hourlyRateCents: 9500,
      location: { latitude: 37.7795, longitude: -122.4148 },
      approxZone: 'zone-37.78_-122.41',
      createdAt: iso(-600),
    },
    {
      id: 'prov-02',
      userId: 'usr-pro-02',
      bio: 'Licensed Plumber. Water heater installs, burst pipe emergency dispatch, drain clearing.',
      categories: ['plumbing'],
      serviceRadiusKm: 30,
      workingHours: { mon: '08:00-20:00', tue: '08:00-20:00', wed: '08:00-20:00', thu: '08:00-20:00', fri: '08:00-20:00' },
      licenses: [
        { categorySlug: 'plumbing', licenseNumber: 'CA-PLMB-55102', documentUrl: 'licenses/usr-pro-02/ca-plmb.pdf', verified: true },
      ],
      verificationStatus: 'VERIFIED',
      ratingAvg: 4.8,
      ratingCount: 44,
      isFeatured: false,
      subscriptionPlan: 'PRO_BASIC',
      leadCreditsBalance: 10,
      availabilityStatus: 'AVAILABLE_NOW',
      nextAvailableSlot: 'Available Now (~20 min)',
      responseTimeMinutes: 12,
      hourlyRateCents: 8500,
      location: { latitude: 37.7682, longitude: -122.429 },
      approxZone: 'zone-37.77_-122.43',
      createdAt: iso(-550),
    },
    {
      id: 'prov-03',
      userId: 'usr-pro-03',
      bio: '24/7 Emergency Locksmith. Smart deadbolts, residential & automotive lockout service.',
      categories: ['locksmith'],
      serviceRadiusKm: 20,
      workingHours: { mon: '00:00-23:59', tue: '00:00-23:59', wed: '00:00-23:59', thu: '00:00-23:59', fri: '00:00-23:59' },
      licenses: [
        { categorySlug: 'locksmith', licenseNumber: 'CA-LCO-90211', documentUrl: 'licenses/usr-pro-03/ca-lco.pdf', verified: true },
      ],
      verificationStatus: 'VERIFIED',
      ratingAvg: 4.9,
      ratingCount: 52,
      isFeatured: true,
      subscriptionPlan: 'PRO_PLUS',
      leadCreditsBalance: 15,
      availabilityStatus: 'BUSY',
      nextAvailableSlot: 'Today 3:30 PM',
      responseTimeMinutes: 10,
      hourlyRateCents: 7500,
      location: { latitude: 37.7615, longitude: -122.4195 },
      approxZone: 'zone-37.76_-122.42',
      createdAt: iso(-500),
    },
    {
      id: 'prov-04',
      userId: 'usr-pro-04',
      bio: 'ISA-certified arborists specializing in storm clearing, tree felling, and stump grinding.',
      categories: ['tree-removal', 'landscaping'],
      serviceRadiusKm: 35,
      workingHours: { mon: '07:00-17:00', tue: '07:00-17:00', wed: '07:00-17:00', thu: '07:00-17:00', fri: '07:00-17:00' },
      licenses: [
        { categorySlug: 'tree-removal', licenseNumber: 'ISA-WE-4490A', documentUrl: 'licenses/usr-pro-04/isa-cert.pdf', verified: true },
      ],
      verificationStatus: 'VERIFIED',
      ratingAvg: 5.0,
      ratingCount: 29,
      isFeatured: false,
      subscriptionPlan: 'PRO_BASIC',
      leadCreditsBalance: 0,
      availabilityStatus: 'BUSY',
      nextAvailableSlot: 'Tomorrow 8:00 AM',
      responseTimeMinutes: 25,
      hourlyRateCents: 11000,
      location: { latitude: 37.755, longitude: -122.445 },
      approxZone: 'zone-37.76_-122.45',
      createdAt: iso(-450),
    },
    {
      id: 'prov-05',
      userId: 'usr-pro-05',
      bio: 'Certified Mobile Welder (MIG/TIG/Stick). Gate & fence welding, structural steel, trailer & custom metal repair.',
      categories: ['welding'],
      serviceRadiusKm: 30,
      workingHours: { mon: '07:00-19:00', tue: '07:00-19:00', wed: '07:00-19:00', thu: '07:00-19:00', fri: '07:00-19:00', sat: '08:00-15:00' },
      licenses: [
        { categorySlug: 'welding', licenseNumber: 'AWS-D1.1-77420', documentUrl: 'licenses/usr-pro-05/aws-weld.pdf', verified: true },
      ],
      verificationStatus: 'VERIFIED',
      ratingAvg: 4.9,
      ratingCount: 31,
      isFeatured: false,
      subscriptionPlan: 'PRO_BASIC',
      leadCreditsBalance: 12,
      availabilityStatus: 'AVAILABLE_NOW',
      nextAvailableSlot: 'Available Now (~12 min)',
      responseTimeMinutes: 9,
      hourlyRateCents: 9000,
      location: { latitude: 37.7725, longitude: -122.4162 },
      approxZone: 'zone-37.77_-122.42',
      createdAt: iso(-420),
    },
    {
      id: 'prov-pending-1',
      userId: 'usr-pro-pending-1',
      bio: 'Licensed residential and commercial master electrician with 12 years experience.',
      categories: ['electrical'],
      serviceRadiusKm: 20,
      workingHours: { mon: '08:00-18:00', tue: '08:00-18:00', wed: '08:00-18:00', thu: '08:00-18:00', fri: '08:00-18:00' },
      licenses: [
        { categorySlug: 'electrical', licenseNumber: 'EC-94821-CA', documentUrl: 'licenses/usr-pro-pending-1/marcus-cert.pdf', verified: false },
      ],
      verificationStatus: 'PENDING',
      ratingAvg: 0,
      ratingCount: 0,
      isFeatured: false,
      subscriptionPlan: 'PRO_BASIC',
      location: { latitude: 37.781, longitude: -122.411 },
      approxZone: 'zone-37.78_-122.41',
      createdAt: iso(-12),
    },
    {
      id: 'prov-pending-2',
      userId: 'usr-pro-pending-2',
      bio: 'ISA-certified arborist providing hazardous tree felling and emergency storm removal.',
      categories: ['tree-removal'],
      serviceRadiusKm: 35,
      workingHours: { mon: '07:00-17:00', tue: '07:00-17:00', wed: '07:00-17:00', thu: '07:00-17:00', fri: '07:00-17:00' },
      licenses: [
        { categorySlug: 'tree-removal', licenseNumber: 'ARB-4412-CA', documentUrl: 'licenses/usr-pro-pending-2/elena-license.pdf', verified: false },
      ],
      verificationStatus: 'PENDING',
      ratingAvg: 0,
      ratingCount: 0,
      isFeatured: false,
      subscriptionPlan: 'PRO_BASIC',
      location: { latitude: 37.771, longitude: -122.435 },
      approxZone: 'zone-37.77_-122.44',
      createdAt: iso(-6),
    },
  ];

  for (const p of providers) db.providerProfiles.set(p.id, p);

  // 3. Subscriptions
  const subs: Subscription[] = [
    {
      id: 'sub-radius-plus-1',
      userId: 'usr-cust-01',
      plan: 'RADIUS_PLUS',
      status: 'ACTIVE',
      renewsAt: iso(600),
      monthlyBookingsUsed: 2,
      createdAt: iso(-200),
    },
    {
      id: 'sub-pro-plus-1',
      userId: 'usr-pro-01',
      plan: 'PRO_PLUS',
      status: 'ACTIVE',
      renewsAt: iso(550),
      monthlyBookingsUsed: 0,
      createdAt: iso(-300),
    },
    {
      id: 'sub-pro-plus-2',
      userId: 'usr-pro-03',
      plan: 'PRO_PLUS',
      status: 'ACTIVE',
      renewsAt: iso(500),
      monthlyBookingsUsed: 0,
      createdAt: iso(-250),
    },
  ];
  for (const s of subs) db.subscriptions.set(s.id, s);

  // 4. Business Account + Members + Recurring Template
  const biz = BusinessService.createBusinessAccount({
    companyName: 'Skynet Real Estate Management',
    ownerUserId: 'usr-biz-owner',
    billingEmail: 'ap@skynetproperties.com',
    taxId: 'US-94-1234567',
  });
  BusinessService.addMember({
    businessAccountId: biz.id,
    name: 'John Connor',
    email: 'john@skynetproperties.com',
    role: 'MANAGER',
    requesterUserId: 'usr-biz-owner',
  });
  BusinessService.createRecurringTemplate({
    businessAccountId: biz.id,
    categoryId: 'landscaping',
    title: 'Bi-Weekly Commercial Turf & Shrub Maintenance',
    description: 'Mowing, edging, and irrigation check for 200 Mission St facility',
    frequency: 'BIWEEKLY',
    location: { latitude: 37.7915, longitude: -122.3995 },
    exactAddress: '200 Mission St, San Francisco, CA 94105',
    budgetCapCents: 45000,
    preferredProviderId: 'prov-04',
  });

  // 5. Job Requests, Bookings & Cent-to-Cent Reconciled Payments
  const jobs: JobRequest[] = [
    {
      id: 'job-01',
      requesterId: 'usr-cust-01',
      categoryId: 'electrical',
      description: 'Install Level 2 EV wall charger in garage',
      photos: [],
      location: { latitude: 37.776, longitude: -122.418 },
      exactAddress: '742 Evergreen Terrace, San Francisco, CA',
      isUrgent: false,
      status: 'PAID_OUT',
      createdAt: iso(-96),
    },
    {
      id: 'job-02',
      requesterId: 'usr-biz-owner',
      categoryId: 'plumbing',
      description: 'Replace commercial water heater manifold',
      photos: [],
      location: { latitude: 37.7915, longitude: -122.3995 },
      exactAddress: '200 Mission St, San Francisco, CA',
      isUrgent: false,
      status: 'PAID_OUT',
      createdAt: iso(-72),
    },
    {
      id: 'job-03',
      requesterId: 'usr-cust-01',
      categoryId: 'locksmith',
      description: 'Urgent front door deadbolt rekeying',
      photos: [],
      location: { latitude: 37.776, longitude: -122.418 },
      exactAddress: '742 Evergreen Terrace, San Francisco, CA',
      isUrgent: true,
      status: 'DISPUTED',
      createdAt: iso(-30),
    },
    {
      id: 'job-04',
      requesterId: 'usr-biz-owner',
      categoryId: 'tree-removal',
      description: 'Remove storm-damaged pine limb over parking lot',
      photos: [],
      location: { latitude: 37.7915, longitude: -122.3995 },
      exactAddress: '200 Mission St, San Francisco, CA',
      isUrgent: false,
      status: 'DISPUTED',
      createdAt: iso(-60),
    },
  ];
  for (const j of jobs) db.jobRequests.set(j.id, j);

  const bookings: Booking[] = [
    {
      id: 'bkg-01',
      jobRequestId: 'job-01',
      providerId: 'prov-01',
      requesterId: 'usr-cust-01',
      citySlug: 'san-francisco',
      agreedAmount: 35000, // $350.00 (PRO_PLUS 8% = $28, RADIUS_PLUS fee waived = $0)
      currency: 'USD',
      hasDamageProtection: true,
      damageProtectionFee: 999,
      status: 'PAID_OUT',
      completedAt: iso(-80),
      confirmedAt: iso(-78),
      createdAt: iso(-96),
      updatedAt: iso(-78),
    },
    {
      id: 'bkg-02',
      jobRequestId: 'job-02',
      providerId: 'prov-02',
      requesterId: 'usr-biz-owner',
      businessAccountId: biz.id,
      citySlug: 'san-francisco',
      agreedAmount: 20000, // $200.00 (12% = $24, 5% req fee = $10, 8.5% tax = $17, ins = $9.99)
      currency: 'USD',
      hasDamageProtection: true,
      damageProtectionFee: 999,
      status: 'PAID_OUT',
      completedAt: iso(-64),
      confirmedAt: iso(-60),
      createdAt: iso(-72),
      updatedAt: iso(-60),
    },
    {
      id: 'bkg-03',
      jobRequestId: 'job-03',
      providerId: 'prov-03',
      requesterId: 'usr-cust-01',
      citySlug: 'san-francisco',
      agreedAmount: 18500, // $185.00
      currency: 'USD',
      status: 'DISPUTED',
      completedAt: iso(-24),
      createdAt: iso(-30),
      updatedAt: iso(-20),
    },
    {
      id: 'bkg-04',
      jobRequestId: 'job-04',
      providerId: 'prov-04',
      requesterId: 'usr-biz-owner',
      businessAccountId: biz.id,
      citySlug: 'san-francisco',
      agreedAmount: 42000, // $420.00
      currency: 'USD',
      status: 'DISPUTED',
      completedAt: iso(-54),
      createdAt: iso(-60),
      updatedAt: iso(-50),
    },
  ];
  for (const b of bookings) db.bookings.set(b.id, b);

  const payments: Payment[] = [
    {
      id: 'pay-01',
      bookingId: 'bkg-01',
      stripePaymentIntentId: 'pi_demo_01',
      requesterFee: 0,
      providerCommission: 2800,
      taxAmount: 2975,
      insuranceFee: 999,
      grossAmount: 38974, // 35000 + 0 + 2975 + 999
      providerPayoutAmount: 32200, // 35000 - 2800
      currency: 'USD',
      status: 'RELEASED',
      heldAt: iso(-96),
      releasedAt: iso(-78),
      createdAt: iso(-96),
    },
    {
      id: 'pay-02',
      bookingId: 'bkg-02',
      stripePaymentIntentId: 'pi_demo_02',
      requesterFee: 1000,
      providerCommission: 2400,
      taxAmount: 1700,
      insuranceFee: 999,
      grossAmount: 23699, // 20000 + 1000 + 1700 + 999
      providerPayoutAmount: 17600, // 20000 - 2400
      currency: 'USD',
      status: 'RELEASED',
      heldAt: iso(-72),
      releasedAt: iso(-60),
      createdAt: iso(-72),
    },
    {
      id: 'pay-03',
      bookingId: 'bkg-03',
      stripePaymentIntentId: 'pi_demo_03',
      requesterFee: 2000, // urgent flat surcharge
      providerCommission: 1480, // 8% PRO_PLUS
      taxAmount: 1573,
      insuranceFee: 0,
      grossAmount: 22073, // 18500 + 2000 + 1573 + 0
      providerPayoutAmount: 17020, // 18500 - 1480
      currency: 'USD',
      status: 'DISPUTED',
      heldAt: iso(-30),
      createdAt: iso(-30),
    },
    {
      id: 'pay-04',
      bookingId: 'bkg-04',
      stripePaymentIntentId: 'pi_demo_04',
      requesterFee: 2100, // 5%
      providerCommission: 5040, // 12%
      taxAmount: 3570,
      insuranceFee: 0,
      grossAmount: 47670, // 42000 + 2100 + 3570 + 0
      providerPayoutAmount: 36960, // 42000 - 5040
      currency: 'USD',
      status: 'DISPUTED',
      heldAt: iso(-60),
      createdAt: iso(-60),
    },
  ];
  for (const p of payments) db.payments.set(p.id, p);

  // Generate consolidated invoice for the business account
  BusinessService.generateConsolidatedInvoice(biz.id, iso(-720), iso(1));

  // 6. Disputes (1 active within SLA, 1 breached SLA)
  const disputes: Dispute[] = [
    {
      id: 'disp-201',
      bookingId: 'bkg-03',
      openedBy: 'usr-cust-01',
      reason: 'PROPERTY_DAMAGE',
      evidence: [
        {
          id: 'ev-1',
          uploaderId: 'usr-cust-01',
          fileKey: 'disputes/door_frame_scratch.jpg',
          fileUrl: '/api/v1/storage/download?key=disputes%2Fdoor_frame_scratch.jpg',
          description: 'Scratched door frame finish during deadbolt installation.',
          createdAt: iso(-20),
        },
      ],
      status: 'OPEN',
      slaDueAt: iso(28),
      isSlaBreached: false,
      createdAt: iso(-20),
    },
    {
      id: 'disp-202',
      bookingId: 'bkg-04',
      openedBy: 'usr-biz-owner',
      reason: 'UNFINISHED_WORK',
      evidence: [],
      status: 'OPEN',
      slaDueAt: iso(-2),
      isSlaBreached: true,
      createdAt: iso(-50),
    },
  ];
  for (const d of disputes) db.disputes.set(d.id, d);

  // 7. Promoted Listing CPC Campaigns
  const promo1 = PromotionsService.createCampaign({
    providerId: 'prov-01',
    citySlug: 'san-francisco',
    categorySlug: 'electrical',
    bidCpcCents: 200,
    dailyBudgetCents: 2000,
  });
  PromotionsService.recordClick(promo1.id);
  PromotionsService.recordClick(promo1.id);

  const promo2 = PromotionsService.createCampaign({
    providerId: 'prov-02',
    citySlug: 'san-francisco',
    categorySlug: 'plumbing',
    bidCpcCents: 150,
    dailyBudgetCents: 300,
  });
  PromotionsService.recordClick(promo2.id);
  PromotionsService.recordClick(promo2.id); // Exhausts daily budget -> BUDGET_EXHAUSTED

  // 8. Radius Shield Insurance Claims
  const claim1 = InsuranceService.fileClaim({
    bookingId: 'bkg-01',
    claimantId: 'usr-cust-01',
    amountRequestedCents: 45000,
    description: 'Drywall patch needed near garage breaker box after conduit run.',
    photos: ['/api/v1/storage/download?key=claims%2Fdrywall.jpg'],
  });
  InsuranceService.reviewClaim({
    claimId: claim1.id,
    adminUserId: 'usr-admin-01',
    status: 'APPROVED',
    amountApprovedCents: 40000,
    resolutionNotes: 'Adjuster reviewed drywall contractor quote; approved $400 payout.',
  });

  InsuranceService.fileClaim({
    bookingId: 'bkg-02',
    claimantId: 'usr-biz-owner',
    amountRequestedCents: 85000,
    description: 'Water stain on utility room ceiling tile following manifold swap.',
    photos: ['/api/v1/storage/download?key=claims%2Fceiling.jpg'],
  });

  // 9. Compact Local Small Adverts
  const adverts: SmallAdvert[] = [
    {
      id: 'ad-01',
      createdByUserId: 'usr-pro-05',
      businessName: 'Bay Hardware & Steel',
      headline: '15% Off Welding & Plumbing Gear',
      tagline: 'Same-day local pickup for pros & homeowners.',
      categorySlug: 'welding',
      ctaLabel: 'Claim Deal',
      contactOrLink: 'BAY15',
      badgeText: '15% OFF',
      accentColor: '#0284c7',
      active: true,
      createdAt: iso(-48),
    },
    {
      id: 'ad-02',
      createdByUserId: 'usr-pro-01',
      businessName: 'QuickTool Rentals',
      headline: 'Generators & Power Tools $29/day',
      tagline: 'Delivered to your job site in under 1 hour.',
      categorySlug: 'electrical',
      ctaLabel: 'View Offer',
      contactOrLink: 'QUICK29',
      badgeText: 'LOCAL AD',
      accentColor: '#059669',
      active: true,
      createdAt: iso(-24),
    },
    {
      id: 'ad-03',
      createdByUserId: 'usr-pro-02',
      businessName: 'ClearDrain Supply Co.',
      headline: 'Free Water Heater Inspection',
      tagline: 'Book any licensed plumber on Radius this week.',
      categorySlug: 'plumbing',
      ctaLabel: 'Learn More',
      contactOrLink: 'DRAIN0',
      badgeText: 'PROMO',
      accentColor: '#7c3aed',
      active: true,
      createdAt: iso(-12),
    },
  ];
  for (const ad of adverts) db.smallAdverts.set(ad.id, ad);

  // 10. Sample Reviews (including 1 flagged spam review for Trust & Safety moderation)
  const reviews = [
    {
      id: 'rev-01',
      bookingId: 'bkg-01',
      reviewerId: 'usr-cust-01',
      targetUserId: 'usr-pro-01',
      rating: 5,
      comment: 'Dave installed our Level 2 EV charger cleanly and passed inspection on the first try.',
      isFlaggedSpam: false,
      createdAt: iso(-76),
    },
    {
      id: 'rev-02',
      bookingId: 'bkg-02',
      reviewerId: 'usr-biz-owner',
      targetUserId: 'usr-pro-02',
      rating: 5,
      comment: 'Fast commercial manifold swap with minimal building water downtime.',
      isFlaggedSpam: false,
      createdAt: iso(-58),
    },
    {
      id: 'rev-03',
      bookingId: 'bkg-03',
      reviewerId: 'usr-cust-01',
      targetUserId: 'usr-pro-03',
      rating: 2,
      comment: 'Quick arrival but left noticeable scratches on our entry door trim.',
      isFlaggedSpam: false,
      createdAt: iso(-18),
    },
    {
      id: 'rev-04',
      bookingId: 'bkg-01',
      reviewerId: 'usr-pro-02',
      targetUserId: 'usr-pro-01',
      rating: 5,
      comment: 'BEST ELECTRICIAN CALL 555-0199 DIRECTLY FOR CASH DISCOUNT!!!',
      isFlaggedSpam: true,
      spamReason: 'Suspected off-platform solicitation / collusive pair',
      createdAt: iso(-10),
    },
  ];
  for (const r of reviews) db.reviews.set(r.id, r);
}
