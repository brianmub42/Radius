import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from '../../src/i18n';
import { apiRequest } from '../../src/api/client';

interface ProviderDetail {
  id: string;
  name: string;
  category: string;
  bio: string;
  serviceRadiusKm: number;
  ratingAvg: number;
  ratingCount: number;
  approxZone: string;
  workingHours: string;
  verified: boolean;
  availabilityStatus: 'AVAILABLE_NOW' | 'BUSY' | 'OFFLINE';
  nextAvailableSlot: string;
  responseTimeMinutes: number;
  hourlyRateCents?: number;
}

const DEFAULT_PROVIDER: ProviderDetail = {
  id: 'prov-05',
  name: 'Tunde Okafor (IronWorks Welding)',
  category: 'welding',
  bio: 'Certified Mobile Welder (MIG/TIG/Stick). Gate & fence welding, structural steel, trailer & custom metal repair.',
  serviceRadiusKm: 30,
  ratingAvg: 4.9,
  ratingCount: 31,
  approxZone: 'Mission / SoMa (~750m zone)',
  workingHours: 'Mon - Sat: 7:00 AM - 7:00 PM',
  verified: true,
  availabilityStatus: 'AVAILABLE_NOW',
  nextAvailableSlot: 'Available Now (~12 min)',
  responseTimeMinutes: 9,
  hourlyRateCents: 9000,
};

export default function ProviderProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();

  const [provider, setProvider] = useState<ProviderDetail>({
    ...DEFAULT_PROVIDER,
    id: params.id || DEFAULT_PROVIDER.id,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params.id) {
      setLoading(false);
      return;
    }
    apiRequest<{ provider: any }>(`/api/v1/providers/${params.id}`)
      .then((res) => {
        if (res.provider) {
          const p = res.provider;
          const wh = p.workingHours && typeof p.workingHours === 'object'
            ? Object.entries(p.workingHours)
                .map(([day, val]) => `${day.toUpperCase()}: ${typeof val === 'string' ? val : '08:00-18:00'}`)
                .join('  •  ')
            : 'Mon - Sat: 8:00 AM - 6:00 PM';
          setProvider({
            id: p.id,
            name: p.user?.name || 'Verified Pro',
            category: p.categories?.[0] || 'general',
            bio: p.bio || DEFAULT_PROVIDER.bio,
            serviceRadiusKm: p.serviceRadiusKm || 20,
            ratingAvg: p.ratingAvg || 4.8,
            ratingCount: p.ratingCount || 12,
            approxZone:
              typeof p.approxZone === 'object'
                ? p.approxZone.label || 'Approximate Area (~750m zone)'
                : `${p.approxZone || 'Local'} (~750m zone)`,
            workingHours: wh || 'Mon - Sat: 8:00 AM - 6:00 PM',
            verified: p.verificationStatus === 'VERIFIED',
            availabilityStatus: p.availabilityStatus || 'AVAILABLE_NOW',
            nextAvailableSlot: p.nextAvailableSlot || 'Available Now (~15 min)',
            responseTimeMinutes: p.responseTimeMinutes || 12,
            hourlyRateCents: p.hourlyRateCents,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.id]);

  const reviews = [
    {
      id: 'rev-1',
      reviewerName: 'Marcus T.',
      rating: 5,
      comment: 'Arrived quickly, diagnosed the issue immediately, and completed clean professional work at a fair price.',
      date: '3 days ago',
    },
    {
      id: 'rev-2',
      reviewerName: 'Emily K.',
      rating: 5,
      comment: 'Very communicative and punctual. Would definitely book again on Radius.',
      date: '1 week ago',
    },
  ];

  const isAvail = provider.availabilityStatus === 'AVAILABLE_NOW';
  const isBusy = provider.availabilityStatus === 'BUSY';

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 28 }}>
      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#0284c7" />
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.providerName}>{provider.name}</Text>
            <Text style={styles.categoryBadge}>
              {provider.category.replace(/-/g, ' ').toUpperCase()} • {provider.serviceRadiusKm} km radius
            </Text>
          </View>
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingText}>★ {provider.ratingAvg.toFixed(1)}</Text>
            <Text style={styles.ratingCount}>({provider.ratingCount})</Text>
          </View>
        </View>

        {/* Live Availability Highlight */}
        <View
          style={[
            styles.availBanner,
            isAvail ? styles.availBannerGreen : isBusy ? styles.availBannerAmber : styles.availBannerGray,
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.availBannerTitle}>
              {isAvail ? '🟢 Available Now' : isBusy ? '🟡 Currently Busy' : '⚪ Offline'}
            </Text>
            <Text style={styles.availBannerSub}>
              {provider.nextAvailableSlot} • Typically responds in ~{provider.responseTimeMinutes} min
            </Text>
          </View>
          {provider.hourlyRateCents ? (
            <View style={styles.rateBox}>
              <Text style={styles.rateLabel}>From</Text>
              <Text style={styles.rateValue}>${(provider.hourlyRateCents / 100).toFixed(0)}/hr</Text>
            </View>
          ) : null}
        </View>

        {provider.verified && (
          <View style={styles.verifiedRow}>
            <Text style={styles.verifiedBadge}>✓ Verified License &amp; Background Check</Text>
          </View>
        )}

        {/* Approximate Zone Notice */}
        <View style={styles.zoneCard}>
          <Text style={styles.zoneTitle}>{t('approximateZone')}</Text>
          <Text style={styles.zoneLabel}>{provider.approxZone}</Text>
          <Text style={styles.zoneNotice}>{t('exactAddressRevealedOnBooking')}</Text>
        </View>

        <Text style={styles.sectionTitle}>About the Professional</Text>
        <Text style={styles.bioText}>{provider.bio}</Text>

        <Text style={styles.sectionTitle}>Working Hours</Text>
        <Text style={styles.hoursText}>{provider.workingHours}</Text>

        <TouchableOpacity
          style={styles.bookBtn}
          onPress={() =>
            router.push({
              pathname: '/booking/new',
              params: {
                providerId: provider.id,
                providerName: provider.name,
                category: provider.category.toLowerCase(),
              },
            })
          }
        >
          <Text style={styles.bookBtnText}>
            {isAvail ? 'Book Now (Instant Dispatch)' : 'Schedule Booking'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Customer Reviews Section */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Customer Reviews ({reviews.length})</Text>
        {reviews.map((rev) => (
          <View key={rev.id} style={styles.reviewItem}>
            <View style={styles.reviewHeader}>
              <Text style={styles.reviewerName}>{rev.reviewerName}</Text>
              <Text style={styles.reviewRating}>{'★'.repeat(rev.rating)}</Text>
            </View>
            <Text style={styles.reviewComment}>{rev.comment}</Text>
            <Text style={styles.reviewDate}>{rev.date}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    padding: 16,
  },
  loadingBox: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 8,
  },
  providerName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  categoryBadge: {
    color: '#0284c7',
    fontWeight: '700',
    fontSize: 12,
    marginTop: 2,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  ratingText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#b45309',
  },
  ratingCount: {
    fontSize: 12,
    color: '#b45309',
  },
  availBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  availBannerGreen: {
    backgroundColor: '#dcfce7',
    borderColor: '#86efac',
  },
  availBannerAmber: {
    backgroundColor: '#fef3c7',
    borderColor: '#fcd34d',
  },
  availBannerGray: {
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
  },
  availBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  availBannerSub: {
    fontSize: 12,
    color: '#334155',
    marginTop: 2,
  },
  rateBox: {
    alignItems: 'flex-end',
    marginLeft: 10,
  },
  rateLabel: {
    fontSize: 10,
    color: '#475569',
    fontWeight: '600',
  },
  rateValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  verifiedRow: {
    marginVertical: 6,
  },
  verifiedBadge: {
    color: '#059669',
    fontWeight: '700',
    fontSize: 12,
  },
  zoneCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    marginVertical: 10,
  },
  zoneTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  zoneLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0284c7',
    marginTop: 2,
  },
  zoneNotice: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 12,
    marginBottom: 6,
  },
  bioText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 20,
  },
  hoursText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
  },
  bookBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  bookBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  reviewItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  reviewerName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  reviewRating: {
    color: '#f59e0b',
    fontSize: 12,
  },
  reviewComment: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
  reviewDate: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 4,
  },
});
