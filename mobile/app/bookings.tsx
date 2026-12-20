import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useRouter, Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { apiRequest } from '../src/api/client';

interface BookingItem {
  id: string;
  providerId: string;
  providerName?: string;
  providerCategory?: string;
  agreedAmount: number;
  status: string;
  createdAt: string;
  jobRequest?: {
    description?: string;
    categoryId?: string;
  };
}

const STATUS_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  BOOKED: { bg: '#e0f2fe', text: '#0369a1', label: 'Booked' },
  IN_PROGRESS: { bg: '#fef3c7', text: '#b45309', label: 'In Progress' },
  COMPLETED: { bg: '#dcfce7', text: '#166534', label: 'Completed' },
  PAID_OUT: { bg: '#d1fae5', text: '#047857', label: 'Paid & Done' },
  DISPUTED: { bg: '#fee2e2', text: '#991b1b', label: 'In Review' },
  CANCELLED: { bg: '#f1f5f9', text: '#64748b', label: 'Cancelled' },
};

export default function ConsumerBookingsScreen() {
  const { isAuthenticated, activeRole } = useAuth();
  const router = useRouter();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  if (!isAuthenticated) return <Redirect href="/auth/login" />;
  if (activeRole === 'PROVIDER') return <Redirect href="/provider/inbox" />;

  const loadBookings = useCallback(() => {
    setRefreshing(true);
    apiRequest<{ bookings: BookingItem[] }>('/api/v1/bookings')
      .then((res) => {
        if (Array.isArray(res.bookings)) {
          setBookings(res.bookings);
        }
      })
      .catch(() => {})
      .finally(() => setRefreshing(false));
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadBookings} />}
    >
      <Text style={styles.title}>Your Service Bookings</Text>
      <Text style={styles.subtitle}>
        Track active jobs, message your provider, and review completed work.
      </Text>

      {bookings.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>📅</Text>
          <Text style={styles.emptyTitle}>No bookings yet</Text>
          <Text style={styles.emptyDesc}>
            Search for a verified welder, plumber, or electrician nearby to book your first service.
          </Text>
          <TouchableOpacity style={styles.exploreBtn} onPress={() => router.replace('/')}>
            <Text style={styles.exploreBtnText}>Find a Service Nearby</Text>
          </TouchableOpacity>
        </View>
      ) : (
        bookings.map((b) => {
          const st = STATUS_STYLE[b.status] || {
            bg: '#f1f5f9',
            text: '#334155',
            label: b.status,
          };
          return (
            <TouchableOpacity
              key={b.id}
              style={styles.card}
              onPress={() => router.push(`/booking/${b.id}`)}
            >
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.providerName}>{b.providerName || 'Verified Service Pro'}</Text>
                  <Text style={styles.categoryText}>
                    {(b.providerCategory || 'Service').toUpperCase()}
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                  <Text style={[styles.statusText, { color: st.text }]}>{st.label}</Text>
                </View>
              </View>

              {b.jobRequest?.description ? (
                <Text style={styles.descText} numberOfLines={2}>
                  {b.jobRequest.description}
                </Text>
              ) : null}

              <View style={styles.cardFooter}>
                <Text style={styles.amountText}>${((b.agreedAmount || 0) / 100).toFixed(2)}</Text>
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.chatBtn}
                    onPress={() => router.push(`/chat/${b.id}`)}
                  >
                    <Text style={styles.chatBtnText}>💬 Chat</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.trackBtn}
                    onPress={() => router.push(`/booking/${b.id}`)}
                  >
                    <Text style={styles.trackBtnText}>Track Job</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    padding: 16,
    paddingBottom: 28,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
    marginBottom: 16,
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyIcon: {
    fontSize: 34,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 19,
  },
  exploreBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  exploreBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  providerName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284c7',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  descText: {
    fontSize: 13,
    color: '#475569',
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
  },
  amountText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chatBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
  },
  chatBtnText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  trackBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  trackBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
});
