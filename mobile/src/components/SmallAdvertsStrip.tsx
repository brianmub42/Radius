import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { apiRequest } from '../api/client';

export interface SmallAdvertItem {
  id: string;
  businessName: string;
  headline: string;
  tagline: string;
  categorySlug?: string;
  ctaLabel: string;
  contactOrLink?: string;
  badgeText?: string;
  accentColor?: string;
}

const FALLBACK_ADVERTS: SmallAdvertItem[] = [
  {
    id: 'ad-local-1',
    businessName: 'Bay Hardware & Steel',
    headline: '15% Off Welding & Plumbing Gear',
    tagline: 'Same-day local pickup for pros & homeowners.',
    ctaLabel: 'Claim Deal',
    contactOrLink: 'BAY15',
    badgeText: '15% OFF',
    accentColor: '#0284c7',
  },
  {
    id: 'ad-local-2',
    businessName: 'QuickTool Rentals',
    headline: 'Generators & Power Tools $29/day',
    tagline: 'Delivered to your site in under 1 hour.',
    ctaLabel: 'View Offer',
    contactOrLink: 'QUICK29',
    badgeText: 'LOCAL AD',
    accentColor: '#059669',
  },
];

interface SmallAdvertsStripProps {
  categoryFilter?: string;
  compactHeader?: string;
}

export function SmallAdvertsStrip({
  categoryFilter,
  compactHeader = 'Local Adverts',
}: SmallAdvertsStripProps) {
  const [adverts, setAdverts] = useState<SmallAdvertItem[]>(FALLBACK_ADVERTS);
  const [modalVisible, setModalVisible] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [headline, setHeadline] = useState('');
  const [tagline, setTagline] = useState('');
  const [contactOrLink, setContactOrLink] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAdverts = () => {
    const query = categoryFilter && categoryFilter !== 'all' ? `?category=${encodeURIComponent(categoryFilter)}` : '';
    apiRequest<{ adverts: SmallAdvertItem[] }>(`/api/v1/adverts${query}`)
      .then((res) => {
        if (Array.isArray(res.adverts) && res.adverts.length > 0) {
          setAdverts(res.adverts);
        }
      })
      .catch(() => {
        // Keep fallback adverts when offline
      });
  };

  useEffect(() => {
    loadAdverts();
  }, [categoryFilter]);

  const handlePlaceAdvert = async () => {
    if (!businessName.trim() || !headline.trim()) {
      Alert.alert('Missing Details', 'Please enter a business name and short headline.');
      return;
    }
    try {
      setSubmitting(true);
      const res = await apiRequest<{ advert: SmallAdvertItem }>('/api/v1/adverts', {
        method: 'POST',
        body: JSON.stringify({
          businessName: businessName.trim(),
          headline: headline.trim(),
          tagline: tagline.trim() || 'Verified local offer on Radius.',
          contactOrLink: contactOrLink.trim() || undefined,
          ctaLabel: 'View Offer',
          badgeText: 'LOCAL AD',
        }),
      });
      if (res.advert) {
        setAdverts((prev) => [res.advert, ...prev]);
      }
      setBusinessName('');
      setHeadline('');
      setTagline('');
      setContactOrLink('');
      setModalVisible(false);
      Alert.alert('Advert Live', 'Your compact advert is now live in the Local Adverts strip.');
    } catch (err: any) {
      Alert.alert('Could Not Post Advert', err.message || 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.adTag}>
            <Text style={styles.adTagText}>AD</Text>
          </View>
          <Text style={styles.headerTitle}>{compactHeader}</Text>
        </View>
        <TouchableOpacity
          style={styles.placeAdBtn}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.placeAdBtnText}>+ Place Ad</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {adverts.slice(0, 6).map((ad) => (
          <TouchableOpacity
            key={ad.id}
            style={[styles.adCard, { borderLeftColor: ad.accentColor || '#0284c7' }]}
            activeOpacity={0.85}
            onPress={() =>
              Alert.alert(
                ad.businessName,
                `${ad.headline}\n\n${ad.tagline}${ad.contactOrLink ? `\n\nCode / Contact: ${ad.contactOrLink}` : ''}`
              )
            }
          >
            <View style={styles.adTopRow}>
              <Text style={styles.adBusiness} numberOfLines={1}>
                {ad.businessName}
              </Text>
              <View style={[styles.badge, { backgroundColor: `${ad.accentColor || '#0284c7'}18` }]}>
                <Text style={[styles.badgeText, { color: ad.accentColor || '#0284c7' }]}>
                  {ad.badgeText || 'AD'}
                </Text>
              </View>
            </View>
            <Text style={styles.adHeadline} numberOfLines={1}>
              {ad.headline}
            </Text>
            <Text style={styles.adTagline} numberOfLines={1}>
              {ad.tagline}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Place a Small Advert</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Reach local customers &amp; pros with a compact spotlight card.
            </Text>

            <Text style={styles.inputLabel}>Business / Service Name</Text>
            <TextInput
              style={styles.input}
              value={businessName}
              onChangeText={setBusinessName}
              placeholder="e.g. IronWorks Mobile Welding"
              placeholderTextColor="#94a3b8"
              maxLength={36}
            />

            <Text style={styles.inputLabel}>Short Headline (max 48 chars)</Text>
            <TextInput
              style={styles.input}
              value={headline}
              onChangeText={setHeadline}
              placeholder="e.g. Same-Day Gate & Steel Repairs"
              placeholderTextColor="#94a3b8"
              maxLength={48}
            />

            <Text style={styles.inputLabel}>One-Line Offer / Tagline</Text>
            <TextInput
              style={styles.input}
              value={tagline}
              onChangeText={setTagline}
              placeholder="e.g. Free on-site estimate within 10 km"
              placeholderTextColor="#94a3b8"
              maxLength={80}
            />

            <Text style={styles.inputLabel}>Promo Code or Contact (optional)</Text>
            <TextInput
              style={styles.input}
              value={contactOrLink}
              onChangeText={setContactOrLink}
              placeholder="e.g. WELD10 or +1 415 555 0146"
              placeholderTextColor="#94a3b8"
              maxLength={60}
            />

            <TouchableOpacity
              style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
              onPress={handlePlaceAdvert}
              disabled={submitting}
            >
              <Text style={styles.submitBtnText}>
                {submitting ? 'Publishing...' : 'Publish Small Advert'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 8,
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  adTag: {
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#f59e0b',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  adTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#b45309',
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  placeAdBtn: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  placeAdBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0369a1',
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  adCard: {
    width: 224,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderLeftWidth: 3,
  },
  adTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  adBusiness: {
    flex: 1,
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  badge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  adHeadline: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  adTagline: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalClose: {
    fontSize: 18,
    fontWeight: '700',
    color: '#64748b',
    padding: 4,
  },
  modalSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    marginBottom: 12,
  },
  submitBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});
