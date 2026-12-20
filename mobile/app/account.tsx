import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter, Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { useLocation } from '../src/context/LocationContext';
import { SmallAdvertsStrip } from '../src/components/SmallAdvertsStrip';

export default function ConsumerAccountScreen() {
  const { user, isAuthenticated, activeRole, logout } = useAuth();
  const { manualLocationName, searchRadiusKm, requestPermission, isLocating } = useLocation();
  const router = useRouter();

  if (!isAuthenticated) return <Redirect href="/auth/login" />;
  if (activeRole === 'PROVIDER') return <Redirect href="/provider/onboarding" />;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 28 }}>
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.name || 'C').slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{user?.name || 'Radius Customer'}</Text>
          <Text style={styles.email}>{user?.email || 'customer@radius.local'}</Text>
          <View style={styles.roleTag}>
            <Text style={styles.roleTagText}>🔍 Customer Account</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Location &amp; Preferences</Text>
        <TouchableOpacity style={styles.menuRow} onPress={requestPermission}>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuTitle}>📍 Current Search Area</Text>
            <Text style={styles.menuSub}>
              {isLocating ? 'Refreshing GPS...' : `${manualLocationName} • ${searchRadiusKm} km radius`}
            </Text>
          </View>
          <Text style={styles.menuAction}>Update</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/bookings')}>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuTitle}>📅 My Bookings &amp; Receipts</Text>
            <Text style={styles.menuSub}>View active jobs, chats &amp; past invoices</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/subscription')}>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuTitle}>⭐ Radius Plus Membership</Text>
            <Text style={styles.menuSub}>Waive booking fees &amp; get priority dispatch</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
      </View>

      <SmallAdvertsStrip compactHeader="Community Small Adverts" />

      <View style={styles.section}>
        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={() => {
            logout();
            router.replace('/auth/login');
          }}
        >
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#0f172a',
    margin: 16,
    padding: 18,
    borderRadius: 16,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
  },
  name: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  email: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  roleTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#38bdf8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginTop: 6,
  },
  roleTagText: {
    color: '#38bdf8',
    fontSize: 10,
    fontWeight: '800',
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  menuSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  menuAction: {
    color: '#0284c7',
    fontSize: 12,
    fontWeight: '800',
  },
  chevron: {
    fontSize: 20,
    color: '#94a3b8',
    fontWeight: '700',
  },
  signOutBtn: {
    backgroundColor: '#fee2e2',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  signOutText: {
    color: '#991b1b',
    fontSize: 14,
    fontWeight: '800',
  },
});
