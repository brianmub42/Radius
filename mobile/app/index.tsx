import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter, Redirect } from 'expo-router';
import { useTranslation } from '../src/i18n';
import { useLocation } from '../src/context/LocationContext';
import { useAuth } from '../src/context/AuthContext';
import { apiRequest } from '../src/api/client';
import { SmallAdvertsStrip } from '../src/components/SmallAdvertsStrip';

type AvailabilityStatus = 'AVAILABLE_NOW' | 'BUSY' | 'OFFLINE';

interface ProviderCardData {
  id: string;
  name: string;
  category: string;
  distanceKm: number;
  ratingAvg: number;
  ratingCount: number;
  bio: string;
  approxZoneLabel: string;
  isSponsored?: boolean;
  availabilityStatus: AvailabilityStatus;
  nextAvailableSlot: string;
  responseTimeMinutes: number;
  hourlyRateCents?: number;
}

const CATEGORIES = [
  { id: 'all', icon: '✨', name: 'All' },
  { id: 'welding', icon: '🔥', name: 'Welding' },
  { id: 'plumbing', icon: '🔧', name: 'Plumbing' },
  { id: 'electrical', icon: '⚡', name: 'Electrical' },
  { id: 'locksmith', icon: '🔑', name: 'Locksmith' },
  { id: 'carpentry', icon: '🪚', name: 'Carpentry' },
  { id: 'mechanics', icon: '🚗', name: 'Mechanics' },
  { id: 'tree-removal', icon: '🌲', name: 'Tree Care' },
  { id: 'landscaping', icon: '🌿', name: 'Landscaping' },
  { id: 'appliance-repair', icon: '🧊', name: 'Appliance' },
];

const FALLBACK_PROVIDERS: ProviderCardData[] = [
  {
    id: 'prov-05',
    name: 'Tunde Okafor (IronWorks Welding)',
    category: 'welding',
    distanceKm: 0.9,
    ratingAvg: 4.9,
    ratingCount: 31,
    bio: 'Certified Mobile Welder (MIG/TIG/Stick). Gate & fence welding, structural steel, trailer & custom metal repair.',
    approxZoneLabel: 'Mission / SoMa (~750m zone)',
    availabilityStatus: 'AVAILABLE_NOW',
    nextAvailableSlot: 'Available Now (~12 min)',
    responseTimeMinutes: 9,
    hourlyRateCents: 9000,
  },
  {
    id: 'prov-01',
    name: 'Dave Vance',
    category: 'electrical',
    distanceKm: 1.4,
    ratingAvg: 4.9,
    ratingCount: 38,
    bio: 'Master Electrician. EV chargers, panel upgrades, and 24/7 emergency troubleshooting.',
    approxZoneLabel: 'Downtown (~750m zone)',
    isSponsored: true,
    availabilityStatus: 'AVAILABLE_NOW',
    nextAvailableSlot: 'Available Now (~15 min)',
    responseTimeMinutes: 8,
    hourlyRateCents: 9500,
  },
  {
    id: 'prov-02',
    name: 'Carlos Mendez',
    category: 'plumbing',
    distanceKm: 2.3,
    ratingAvg: 4.8,
    ratingCount: 44,
    bio: 'Licensed Plumber. Water heater installs, burst pipe emergency dispatch, drain clearing.',
    approxZoneLabel: 'Castro / Mission (~750m zone)',
    availabilityStatus: 'AVAILABLE_NOW',
    nextAvailableSlot: 'Available Now (~20 min)',
    responseTimeMinutes: 12,
    hourlyRateCents: 8500,
  },
  {
    id: 'prov-03',
    name: 'Sam Miller',
    category: 'locksmith',
    distanceKm: 3.1,
    ratingAvg: 4.9,
    ratingCount: 52,
    bio: '24/7 Emergency Locksmith. Smart deadbolts, residential & automotive lockout service.',
    approxZoneLabel: 'Mission District (~750m zone)',
    availabilityStatus: 'BUSY',
    nextAvailableSlot: 'Today 3:30 PM',
    responseTimeMinutes: 10,
    hourlyRateCents: 7500,
  },
  {
    id: 'prov-04',
    name: 'Oak & Pine Arborists',
    category: 'tree-removal',
    distanceKm: 5.2,
    ratingAvg: 5.0,
    ratingCount: 29,
    bio: 'ISA-certified arborists specializing in storm clearing, tree felling, and stump grinding.',
    approxZoneLabel: 'Sunset (~750m zone)',
    availabilityStatus: 'BUSY',
    nextAvailableSlot: 'Tomorrow 8:00 AM',
    responseTimeMinutes: 25,
    hourlyRateCents: 11000,
  },
];

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function formatCategoryLabel(slug: string) {
  const match = CATEGORIES.find((c) => c.id === slug);
  return match ? `${match.icon} ${match.name}` : slug.replace(/-/g, ' ');
}

function AvailabilityBadge({ status, slot }: { status: AvailabilityStatus; slot: string }) {
  const config =
    status === 'AVAILABLE_NOW'
      ? { bg: '#dcfce7', border: '#86efac', dot: '#16a34a', text: '#166534', label: slot || 'Available Now' }
      : status === 'BUSY'
        ? { bg: '#fef3c7', border: '#fcd34d', dot: '#d97706', text: '#92400e', label: `Next: ${slot || 'Later Today'}` }
        : { bg: '#f1f5f9', border: '#cbd5e1', dot: '#94a3b8', text: '#475569', label: 'Offline' };

  return (
    <View style={[styles.availPill, { backgroundColor: config.bg, borderColor: config.border }]}>
      <View style={[styles.availDot, { backgroundColor: config.dot }]} />
      <Text style={[styles.availText, { color: config.text }]} numberOfLines={1}>
        {config.label}
      </Text>
    </View>
  );
}

function ProviderDashboard() {
  const { user, liveAlerts } = useAuth();
  const router = useRouter();
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>('AVAILABLE_NOW');
  const [nextSlot, setNextSlot] = useState('Available Now (~15 min)');
  const [savingAvail, setSavingAvail] = useState(false);
  const [proStats, setProStats] = useState({
    verificationStatus: 'VERIFIED',
    ratingAvg: 4.9,
    ratingCount: 38,
    categories: ['electrical'],
    serviceRadiusKm: 25,
  });

  useEffect(() => {
    apiRequest<{ profile: any }>('/api/v1/providers/me')
      .then((res) => {
        if (res.profile) {
          setAvailabilityStatus(res.profile.availabilityStatus || 'AVAILABLE_NOW');
          setNextSlot(res.profile.nextAvailableSlot || 'Available Now (~15 min)');
          setProStats({
            verificationStatus: res.profile.verificationStatus || 'PENDING',
            ratingAvg: res.profile.ratingAvg || 0,
            ratingCount: res.profile.ratingCount || 0,
            categories: res.profile.categories || [],
            serviceRadiusKm: res.profile.serviceRadiusKm || 20,
          });
        }
      })
      .catch(() => {});
  }, []);

  const updateAvailability = async (nextStatus: AvailabilityStatus) => {
    const defaultSlot =
      nextStatus === 'AVAILABLE_NOW'
        ? 'Available Now (~15 min)'
        : nextStatus === 'BUSY'
          ? 'Today 4:00 PM'
          : 'Currently Offline';
    setAvailabilityStatus(nextStatus);
    setNextSlot(defaultSlot);
    setSavingAvail(true);
    try {
      await apiRequest('/api/v1/providers/availability', {
        method: 'PUT',
        body: JSON.stringify({
          availabilityStatus: nextStatus,
          nextAvailableSlot: defaultSlot,
        }),
      });
    } catch (err: any) {
      Alert.alert('Availability Update', err.message || 'Updated locally (offline mode).');
    } finally {
      setSavingAvail(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 28 }}>
      {/* Provider Welcome & Live Status Header */}
      <View style={styles.proHero}>
        <View style={styles.proHeroTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.proGreeting}>Welcome back,</Text>
            <Text style={styles.proName}>{user?.name || 'Service Professional'}</Text>
            <Text style={styles.proMeta}>
              {proStats.categories.length > 0
                ? proStats.categories.map((c) => c.toUpperCase()).join(' • ')
                : 'SET YOUR TRADES'}{' '}
              • {proStats.serviceRadiusKm} km radius
            </Text>
          </View>
          <View style={styles.proStatusChip}>
            <Text style={styles.proStatusChipText}>
              {proStats.verificationStatus === 'VERIFIED' ? '✓ VERIFIED' : '⏳ PENDING'}
            </Text>
          </View>
        </View>

        {/* Live Availability Switcher */}
        <View style={styles.availControlBox}>
          <View style={styles.availControlHeader}>
            <Text style={styles.availControlTitle}>Live Availability</Text>
            <Text style={styles.availControlSub}>
              {savingAvail ? 'Syncing...' : nextSlot}
            </Text>
          </View>
          <View style={styles.availBtnRow}>
            {(
              [
                { id: 'AVAILABLE_NOW', label: '🟢 Available Now' },
                { id: 'BUSY', label: '🟡 Busy' },
                { id: 'OFFLINE', label: '⚪ Offline' },
              ] as const
            ).map((opt) => {
              const active = availabilityStatus === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.availToggleBtn, active && styles.availToggleBtnActive]}
                  onPress={() => updateAvailability(opt.id)}
                >
                  <Text style={[styles.availToggleText, active && styles.availToggleTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      {/* Quick KPI Strip */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>★ {proStats.ratingAvg ? proStats.ratingAvg.toFixed(1) : 'New'}</Text>
          <Text style={styles.kpiLabel}>{proStats.ratingCount} Reviews</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{liveAlerts.length}</Text>
          <Text style={styles.kpiLabel}>Live Alerts</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{proStats.serviceRadiusKm} km</Text>
          <Text style={styles.kpiLabel}>Service Zone</Text>
        </View>
      </View>

      {/* Live Incoming Requests */}
      {liveAlerts.length > 0 && (
        <View style={styles.sectionPad}>
          <View style={styles.liveAlertsCard}>
            <Text style={styles.liveAlertsHeader}>🔔 Live Incoming Requests ({liveAlerts.length})</Text>
            {liveAlerts.slice(0, 3).map((alert) => (
              <TouchableOpacity
                key={alert.id}
                style={styles.liveAlertRow}
                onPress={() => router.push('/provider/inbox')}
              >
                <Text style={styles.liveAlertTitle}>{alert.title}</Text>
                <Text style={styles.liveAlertBody}>{alert.body}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Provider-Only Menu Cards */}
      <View style={styles.sectionPad}>
        <Text style={styles.sectionHeading}>Provider Tools</Text>

        <TouchableOpacity style={styles.proCard} onPress={() => router.push('/provider/inbox')}>
          <View style={styles.proCardIconBox}>
            <Text style={styles.proCardIcon}>📥</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.proCardTitle}>Job Inbox &amp; Live Bookings</Text>
            <Text style={styles.proCardDesc}>
              Accept incoming customer jobs, chat, start work &amp; mark complete.
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.proCard} onPress={() => router.push('/provider/onboarding')}>
          <View style={styles.proCardIconBox}>
            <Text style={styles.proCardIcon}>🪪</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.proCardTitle}>Trade Profile &amp; License Verification</Text>
            <Text style={styles.proCardDesc}>
              Set your trade (Welder, Plumber, Electrician…), radius &amp; upload licenses.
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.proCard} onPress={() => router.push('/provider/earnings')}>
          <View style={styles.proCardIconBox}>
            <Text style={styles.proCardIcon}>💰</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.proCardTitle}>Earnings &amp; Escrow Payouts</Text>
            <Text style={styles.proCardDesc}>
              Track gross revenue, Stripe payouts &amp; commission breakdowns.
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.proCard} onPress={() => router.push('/subscription')}>
          <View style={styles.proCardIconBox}>
            <Text style={styles.proCardIcon}>🚀</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.proCardTitle}>Pro Plus &amp; Priority Placement</Text>
            <Text style={styles.proCardDesc}>
              Lower commission to 8% and get top placement in nearby searches.
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Compact Small Adverts Strip (Providers can also place small local ads) */}
      <SmallAdvertsStrip compactHeader="Promote Your Service (Small Ads)" />
    </ScrollView>
  );
}

function ConsumerExplore() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const {
    coords,
    searchRadiusKm,
    setSearchRadiusKm,
    manualLocationName,
    isLocating,
    requestPermission,
  } = useLocation();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [availableOnly, setAvailableOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'nearest' | 'recommended' | 'rating'>('nearest');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [selectedMapProviderId, setSelectedMapProviderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [liveProviders, setLiveProviders] = useState<ProviderCardData[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const query = new URLSearchParams({
      lat: String(coords.latitude),
      lng: String(coords.longitude),
      radiusKm: String(searchRadiusKm),
      verifiedOnly: 'true',
      sort: sortBy,
      ...(selectedCategory !== 'all' ? { category: selectedCategory } : {}),
      ...(availableOnly ? { availableNow: 'true' } : {}),
      ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
    });

    apiRequest<{ results: any[] }>(`/api/v1/providers/search?${query.toString()}`)
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.results)) {
          setLiveProviders(
            res.results.map((r) => ({
              id: r.provider.id,
              name: r.provider.user?.name || 'Verified Pro',
              category: r.provider.categories?.[0] || 'general',
              distanceKm: Math.round((r.distanceKm || 0) * 10) / 10,
              ratingAvg: r.provider.ratingAvg || 4.8,
              ratingCount: r.provider.ratingCount || 1,
              bio: r.provider.bio || '',
              approxZoneLabel:
                typeof r.provider.approxZone === 'object'
                  ? r.provider.approxZone?.label || 'Local (~750m zone)'
                  : `${r.provider.approxZone || 'Local'} (~750m zone)`,
              isSponsored: Boolean(r.isSponsored),
              availabilityStatus: r.provider.availabilityStatus || 'AVAILABLE_NOW',
              nextAvailableSlot: r.provider.nextAvailableSlot || 'Available Now (~15 min)',
              responseTimeMinutes: r.provider.responseTimeMinutes || 12,
              hourlyRateCents: r.provider.hourlyRateCents,
            }))
          );
        }
      })
      .catch(() => {
        if (!cancelled) setLiveProviders(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [coords.latitude, coords.longitude, selectedCategory, searchRadiusKm, availableOnly, sortBy, searchQuery]);

  const providers = useMemo(() => {
    if (liveProviders !== null) return liveProviders;
    const q = searchQuery.trim().toLowerCase();
    const list = FALLBACK_PROVIDERS.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (p.distanceKm > searchRadiusKm) return false;
      if (availableOnly && p.availabilityStatus !== 'AVAILABLE_NOW') return false;
      if (q && !`${p.name} ${p.category} ${p.bio}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sortBy === 'nearest') return [...list].sort((a, b) => a.distanceKm - b.distanceKm);
    if (sortBy === 'rating') return [...list].sort((a, b) => b.ratingAvg - a.ratingAvg);
    return list;
  }, [liveProviders, searchQuery, selectedCategory, searchRadiusKm, availableOnly, sortBy]);

  const nearestAvailablePro = useMemo(() => {
    const avail = providers
      .filter((p) => p.availabilityStatus === 'AVAILABLE_NOW')
      .sort((a, b) => a.distanceKm - b.distanceKm);
    return avail[0] || providers[0] || null;
  }, [providers]);

  const selectedMapProvider =
    providers.find((p) => p.id === selectedMapProviderId) || nearestAvailablePro;

  const goBook = (provider: ProviderCardData) => {
    router.push({
      pathname: '/booking/new',
      params: {
        providerId: provider.id,
        providerName: provider.name,
        category: provider.category,
      },
    });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 28 }}>
      {/* Hero Location & Search Header */}
      <View style={styles.consumerHero}>
        <View style={styles.locationRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroGreeting}>
              Hi {user?.name?.split(' ')[0] || 'there'} 👋 — Need a pro nearby?
            </Text>
            <TouchableOpacity style={styles.locationChip} onPress={requestPermission}>
              <Text style={styles.locationChipText}>
                📍 {isLocating ? 'Locating...' : manualLocationName} • {searchRadiusKm} km
              </Text>
              <Text style={styles.gpsAction}>Refresh GPS</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Instant Search Input */}
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search welder, plumber, electrician, lock..."
            placeholderTextColor="#94a3b8"
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Radius Quick Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.radiusScroll}>
          {[5, 10, 15, 25, 50].map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.radiusPill, searchRadiusKm === r && styles.radiusPillActive]}
              onPress={() => setSearchRadiusKm(r)}
            >
              <Text style={[styles.radiusPillText, searchRadiusKm === r && styles.radiusPillTextActive]}>
                Within {r} km
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Trade Categories */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryScroll}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      >
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <TouchableOpacity
              key={cat.id}
              style={[styles.categoryPill, active && styles.categoryPillActive]}
              onPress={() => setSelectedCategory(cat.id)}
            >
              <Text style={styles.categoryIcon}>{cat.icon}</Text>
              <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                {cat.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Availability Filter + Sort + List/Map Bar */}
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <TouchableOpacity
            style={[styles.filterChip, availableOnly && styles.filterChipGreen]}
            onPress={() => setAvailableOnly((v) => !v)}
          >
            <Text style={[styles.filterChipText, availableOnly && styles.filterChipTextGreen]}>
              🟢 Available Now
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, sortBy === 'nearest' && styles.filterChipActive]}
            onPress={() => setSortBy('nearest')}
          >
            <Text style={[styles.filterChipText, sortBy === 'nearest' && styles.filterChipTextActive]}>
              📍 Nearest
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, sortBy === 'rating' && styles.filterChipActive]}
            onPress={() => setSortBy('rating')}
          >
            <Text style={[styles.filterChipText, sortBy === 'rating' && styles.filterChipTextActive]}>
              ⭐ Top Rated
            </Text>
          </TouchableOpacity>
        </ScrollView>

        <View style={styles.viewToggleContainer}>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'list' && styles.toggleBtnActive]}
            onPress={() => setViewMode('list')}
          >
            <Text style={[styles.toggleText, viewMode === 'list' && styles.toggleTextActive]}>
              List
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'map' && styles.toggleBtnActive]}
            onPress={() => setViewMode('map')}
          >
            <Text style={[styles.toggleText, viewMode === 'map' && styles.toggleTextActive]}>
              Map
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Nearest Available Provider Spotlight */}
      {nearestAvailablePro && (
        <View style={styles.nearestSpotlightWrap}>
          <View style={styles.nearestCard}>
            <View style={styles.nearestTopRow}>
              <View style={styles.nearestBadge}>
                <Text style={styles.nearestBadgeText}>⚡ NEAREST SERVICE PROVIDER</Text>
              </View>
              <Text style={styles.nearestDistText}>
                {nearestAvailablePro.distanceKm} km away
              </Text>
            </View>

            <View style={styles.nearestBody}>
              <View style={styles.nearestAvatar}>
                <Text style={styles.nearestAvatarText}>{getInitials(nearestAvailablePro.name)}</Text>
                <View
                  style={[
                    styles.avatarOnlineDot,
                    {
                      backgroundColor:
                        nearestAvailablePro.availabilityStatus === 'AVAILABLE_NOW'
                          ? '#22c55e'
                          : '#f59e0b',
                    },
                  ]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.nearestName} numberOfLines={1}>
                  {nearestAvailablePro.name}
                </Text>
                <Text style={styles.nearestTrade}>
                  {formatCategoryLabel(nearestAvailablePro.category)} • ★{' '}
                  {nearestAvailablePro.ratingAvg.toFixed(1)} ({nearestAvailablePro.ratingCount})
                </Text>
                <View style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <AvailabilityBadge
                    status={nearestAvailablePro.availabilityStatus}
                    slot={nearestAvailablePro.nextAvailableSlot}
                  />
                  {nearestAvailablePro.hourlyRateCents ? (
                    <Text style={styles.nearestRate}>
                      From ${(nearestAvailablePro.hourlyRateCents / 100).toFixed(0)}/hr
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>

            <View style={styles.nearestActions}>
              <TouchableOpacity
                style={styles.nearestProfileBtn}
                onPress={() => router.push(`/provider/${nearestAvailablePro.id}`)}
              >
                <Text style={styles.nearestProfileBtnText}>View Profile</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.nearestBookBtn}
                onPress={() => goBook(nearestAvailablePro)}
              >
                <Text style={styles.nearestBookBtnText}>Book Nearest Pro</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Compact Small Adverts Section */}
      <SmallAdvertsStrip categoryFilter={selectedCategory} compactHeader="Local Adverts" />

      {/* Interactive Proximity Map View */}
      {viewMode === 'map' && (
        <View style={styles.mapCard}>
          <View style={styles.mapHeader}>
            <Text style={styles.mapTitle}>Nearby Pros Radar ({searchRadiusKm} km)</Text>
            <Text style={styles.mapCount}>{providers.length} verified</Text>
          </View>

          <View style={styles.radarArea}>
            <View style={styles.radarRingOuter} />
            <View style={styles.radarRingInner} />
            <View style={styles.userCenterPin}>
              <Text style={styles.userCenterPinText}>YOU</Text>
            </View>

            {providers.slice(0, 6).map((p, idx) => {
              const angle = (idx / Math.max(1, Math.min(providers.length, 6))) * Math.PI * 2 + 0.5;
              const ratio = Math.min(0.85, Math.max(0.28, p.distanceKm / Math.max(searchRadiusKm, 1)));
              const leftPct = 50 + Math.cos(angle) * ratio * 40;
              const topPct = 50 + Math.sin(angle) * ratio * 38;
              const isSelected = selectedMapProvider?.id === p.id;
              const isAvail = p.availabilityStatus === 'AVAILABLE_NOW';

              return (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    styles.mapPin,
                    {
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      backgroundColor: isAvail ? '#16a34a' : '#d97706',
                      borderColor: isSelected ? '#0f172a' : '#ffffff',
                      transform: [{ translateX: -28 }, { translateY: -14 }],
                    },
                  ]}
                  onPress={() => setSelectedMapProviderId(p.id)}
                >
                  <Text style={styles.mapPinText} numberOfLines={1}>
                    {p.distanceKm}km
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {selectedMapProvider && (
            <TouchableOpacity
              style={styles.mapPreviewBar}
              onPress={() => router.push(`/provider/${selectedMapProvider.id}`)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.mapPreviewName}>{selectedMapProvider.name}</Text>
                <Text style={styles.mapPreviewSub}>
                  {selectedMapProvider.distanceKm} km • {selectedMapProvider.nextAvailableSlot}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.bookBtn}
                onPress={() => goBook(selectedMapProvider)}
              >
                <Text style={styles.bookBtnText}>Book</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Provider Results List */}
      <View style={styles.resultsContainer}>
        <View style={styles.resultsHeaderRow}>
          <Text style={styles.resultsHeading}>
            {providers.length} Service {providers.length === 1 ? 'Provider' : 'Providers'} Near You
          </Text>
          {loading && <ActivityIndicator size="small" color="#0284c7" />}
        </View>

        {providers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🔎</Text>
            <Text style={styles.emptyTitle}>No providers matched</Text>
            <Text style={styles.emptyText}>
              Try widening your search radius beyond {searchRadiusKm} km or clearing filters.
            </Text>
            <TouchableOpacity
              style={styles.resetFiltersBtn}
              onPress={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setAvailableOnly(false);
                setSearchRadiusKm(25);
              }}
            >
              <Text style={styles.resetFiltersText}>Reset Filters</Text>
            </TouchableOpacity>
          </View>
        ) : (
          providers.map((provider) => (
            <TouchableOpacity
              key={provider.id}
              style={styles.providerCard}
              activeOpacity={0.9}
              onPress={() => router.push(`/provider/${provider.id}`)}
            >
              <View style={styles.cardTopRow}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{getInitials(provider.name)}</Text>
                  <View
                    style={[
                      styles.avatarOnlineDot,
                      {
                        backgroundColor:
                          provider.availabilityStatus === 'AVAILABLE_NOW'
                            ? '#22c55e'
                            : provider.availabilityStatus === 'BUSY'
                              ? '#f59e0b'
                              : '#94a3b8',
                      },
                    ]}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.providerName} numberOfLines={1}>
                      {provider.name}
                    </Text>
                    {provider.isSponsored && (
                      <View style={styles.sponsoredBadge}>
                        <Text style={styles.sponsoredText}>{t('sponsored')}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.categorySubtext}>
                    {formatCategoryLabel(provider.category)} • {provider.distanceKm} km away
                  </Text>
                </View>

                <View style={styles.ratingBadge}>
                  <Text style={styles.ratingText}>★ {provider.ratingAvg.toFixed(1)}</Text>
                  <Text style={styles.ratingCount}>({provider.ratingCount})</Text>
                </View>
              </View>

              <View style={styles.metaPillRow}>
                <AvailabilityBadge
                  status={provider.availabilityStatus}
                  slot={provider.nextAvailableSlot}
                />
                <View style={styles.replyPill}>
                  <Text style={styles.replyText}>⚡ ~{provider.responseTimeMinutes}m reply</Text>
                </View>
                {provider.hourlyRateCents ? (
                  <View style={styles.ratePill}>
                    <Text style={styles.rateText}>
                      ${(provider.hourlyRateCents / 100).toFixed(0)}/hr
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.bioText} numberOfLines={2}>
                {provider.bio}
              </Text>

              <View style={styles.cardFooter}>
                <View style={styles.approxZoneBadge}>
                  <Text style={styles.approxZoneText} numberOfLines={1}>
                    🔒 {provider.approxZoneLabel}
                  </Text>
                </View>
                <TouchableOpacity style={styles.bookBtn} onPress={() => goBook(provider)}>
                  <Text style={styles.bookBtnText}>{t('bookNow')}</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
}

export default function HomeScreen() {
  const { activeRole, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Redirect href="/auth/login" />;
  }

  return activeRole === 'PROVIDER' ? <ProviderDashboard /> : <ConsumerExplore />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  // --- PROVIDER DASHBOARD STYLES ---
  proHero: {
    backgroundColor: '#0f172a',
    padding: 18,
    paddingBottom: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  proHeroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  proGreeting: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  proName: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  proMeta: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  proStatusChip: {
    backgroundColor: '#065f46',
    borderWidth: 1,
    borderColor: '#10b981',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  proStatusChipText: {
    color: '#d1fae5',
    fontSize: 10,
    fontWeight: '800',
  },
  availControlBox: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  availControlHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  availControlTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  availControlSub: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '600',
  },
  availBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  availToggleBtn: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  availToggleBtnActive: {
    backgroundColor: '#0284c7',
    borderColor: '#38bdf8',
  },
  availToggleText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '700',
  },
  availToggleTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginTop: 14,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  kpiValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  kpiLabel: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '600',
  },
  sectionPad: {
    paddingHorizontal: 16,
    marginTop: 16,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 10,
  },
  liveAlertsCard: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#38bdf8',
    borderRadius: 14,
    padding: 12,
  },
  liveAlertsHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0369a1',
    marginBottom: 8,
  },
  liveAlertRow: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  liveAlertTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  liveAlertBody: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  proCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  proCardIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#f0f9ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proCardIcon: {
    fontSize: 20,
  },
  proCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  proCardDesc: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    lineHeight: 16,
  },
  chevron: {
    fontSize: 22,
    color: '#94a3b8',
    fontWeight: '700',
  },

  // --- CONSUMER EXPLORE STYLES ---
  consumerHero: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  heroGreeting: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  locationChipText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
  },
  gpsAction: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '800',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    fontSize: 15,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
  },
  clearBtn: {
    padding: 4,
  },
  clearBtnText: {
    color: '#64748b',
    fontWeight: '700',
    fontSize: 14,
  },
  radiusScroll: {
    marginTop: 10,
  },
  radiusPill: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 16,
    marginRight: 7,
    borderWidth: 1,
    borderColor: '#334155',
  },
  radiusPillActive: {
    backgroundColor: '#0284c7',
    borderColor: '#38bdf8',
  },
  radiusPillText: {
    fontSize: 11,
    color: '#cbd5e1',
    fontWeight: '700',
  },
  radiusPillTextActive: {
    color: '#ffffff',
  },
  categoryScroll: {
    paddingVertical: 12,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  categoryPillActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  categoryIcon: {
    fontSize: 13,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  categoryTextActive: {
    color: '#ffffff',
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 10,
    gap: 8,
  },
  filterChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  filterChipActive: {
    backgroundColor: '#e0f2fe',
    borderColor: '#0284c7',
  },
  filterChipGreen: {
    backgroundColor: '#dcfce7',
    borderColor: '#16a34a',
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#0369a1',
  },
  filterChipTextGreen: {
    color: '#166534',
  },
  viewToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    padding: 2,
  },
  toggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  toggleBtnActive: {
    backgroundColor: '#0284c7',
  },
  toggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  toggleTextActive: {
    color: '#ffffff',
  },

  // Nearest Spotlight Card
  nearestSpotlightWrap: {
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  nearestCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#38bdf8',
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  nearestTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  nearestBadge: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  nearestBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0369a1',
    letterSpacing: 0.4,
  },
  nearestDistText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0284c7',
  },
  nearestBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nearestAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  nearestAvatarText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  nearestName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  nearestTrade: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
    marginTop: 2,
  },
  nearestRate: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  nearestActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  nearestProfileBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  nearestProfileBtnText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  nearestBookBtn: {
    flex: 1.4,
    backgroundColor: '#0284c7',
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  nearestBookBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },

  // Availability Badge
  availPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  availDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  availText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Interactive Radar Map
  mapCard: {
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 8,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  mapTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0369a1',
  },
  mapCount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  radarArea: {
    height: 190,
    backgroundColor: '#f0f9ff',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarRingOuter: {
    position: 'absolute',
    width: 164,
    height: 164,
    borderRadius: 82,
    borderWidth: 1,
    borderColor: '#7dd3fc',
    borderStyle: 'dashed',
  },
  radarRingInner: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  userCenterPin: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  userCenterPinText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  mapPin: {
    position: 'absolute',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 2,
  },
  mapPinText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  mapPreviewBar: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  mapPreviewName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  mapPreviewSub: {
    fontSize: 11,
    color: '#475569',
    marginTop: 2,
  },

  // Results List
  resultsContainer: {
    paddingHorizontal: 16,
    paddingTop: 6,
    gap: 12,
  },
  resultsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resultsHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  providerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarText: {
    color: '#0369a1',
    fontSize: 15,
    fontWeight: '800',
  },
  avatarOnlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  providerName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    flexShrink: 1,
  },
  sponsoredBadge: {
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#f59e0b',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  sponsoredText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#b45309',
  },
  categorySubtext: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '600',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#b45309',
  },
  ratingCount: {
    fontSize: 10,
    color: '#b45309',
  },
  metaPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  replyPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  replyText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  ratePill: {
    backgroundColor: '#f0f9ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  rateText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0369a1',
  },
  bioText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
    gap: 8,
  },
  approxZoneBadge: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  approxZoneText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  bookBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  bookBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  emptyContainer: {
    padding: 28,
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptyText: {
    textAlign: 'center',
    color: '#64748b',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 12,
  },
  resetFiltersBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  resetFiltersText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12,
  },
});
