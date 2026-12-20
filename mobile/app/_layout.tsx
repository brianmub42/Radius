import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { I18nProvider, useTranslation } from '../src/i18n';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { LocationProvider } from '../src/context/LocationContext';
import { RoleTabBar } from '../src/components/RoleTabBar';

function HeaderRight() {
  const { activeRole, isAuthenticated, logout } = useAuth();
  const router = useRouter();

  if (!isAuthenticated) return null;

  const isProvider = activeRole === 'PROVIDER';

  return (
    <View style={styles.headerRightContainer}>
      <View style={[styles.rolePill, isProvider ? styles.rolePillPro : styles.rolePillCustomer]}>
        <Text style={[styles.rolePillText, isProvider ? styles.rolePillTextPro : styles.rolePillTextCustomer]}>
          {isProvider ? '🛠️ Service Pro' : '🔍 Customer'}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.logoutBtn}
        onPress={() => {
          logout();
          router.replace('/auth/login');
        }}
      >
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

function LiveProviderAlertBanner() {
  const { activeRole, liveAlerts, dismissAlert } = useAuth();
  const router = useRouter();

  if (activeRole !== 'PROVIDER' || liveAlerts.length === 0) return null;
  const latest = liveAlerts[0];

  return (
    <View style={[styles.alertBanner, latest.isUrgent && styles.alertBannerUrgent]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.alertTitle}>{latest.title}</Text>
        <Text style={styles.alertBody} numberOfLines={2}>
          {latest.body}
        </Text>
      </View>
      <TouchableOpacity
        style={styles.alertActionBtn}
        onPress={() => {
          dismissAlert(latest.id);
          router.push('/provider/inbox');
        }}
      >
        <Text style={styles.alertActionText}>View</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.alertCloseBtn} onPress={() => dismissAlert(latest.id)}>
        <Text style={styles.alertCloseText}>✕</Text>
      </TouchableOpacity>
    </View>
  );
}

function RootNavigation() {
  const { t } = useTranslation();
  const { activeRole } = useAuth();

  return (
    <View style={{ flex: 1, backgroundColor: '#f8fafc' }}>
      <StatusBar style="dark" />
      <LiveProviderAlertBanner />
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: '#ffffff' },
            headerTintColor: '#0f172a',
            headerTitleStyle: { fontWeight: '800' },
            headerShadowVisible: false,
            headerRight: () => <HeaderRight />,
          }}
        >
          <Stack.Screen name="auth/login" options={{ headerShown: false }} />
          <Stack.Screen name="auth/register" options={{ headerShown: false }} />
          <Stack.Screen name="auth/forgot-password" options={{ headerShown: false }} />
          <Stack.Screen
            name="index"
            options={{
              title: activeRole === 'PROVIDER' ? 'Radius Pro' : t('appName'),
            }}
          />
          <Stack.Screen
            name="bookings"
            options={{
              title: 'My Bookings',
            }}
          />
          <Stack.Screen
            name="account"
            options={{
              title: 'My Account',
            }}
          />
          <Stack.Screen
            name="provider/[id]"
            options={{
              title: 'Provider Profile',
            }}
          />
          <Stack.Screen
            name="booking/new"
            options={{
              title: t('bookingSummary'),
            }}
          />
          <Stack.Screen
            name="booking/[id]"
            options={{
              title: 'Job Tracking',
            }}
          />
          <Stack.Screen
            name="chat/[bookingId]"
            options={{
              title: t('chatTitle'),
            }}
          />
          <Stack.Screen
            name="review/[bookingId]"
            options={{
              title: t('leaveReviewTitle'),
            }}
          />
          <Stack.Screen
            name="provider/onboarding"
            options={{
              title: 'Pro Profile & Verification',
            }}
          />
          <Stack.Screen
            name="provider/inbox"
            options={{
              title: 'Pro Job Inbox',
            }}
          />
          <Stack.Screen
            name="provider/earnings"
            options={{
              title: t('proEarningsTitle'),
            }}
          />
          <Stack.Screen
            name="subscription/index"
            options={{
              title: 'Radius Plus & Pro Plans',
            }}
          />
          <Stack.Screen
            name="job/[id]/quotes"
            options={{
              title: 'Compare Quotes',
            }}
          />
        </Stack>
      </View>
      <RoleTabBar />
    </View>
  );
}

export default function Layout() {
  return (
    <I18nProvider>
      <AuthProvider>
        <LocationProvider>
          <RootNavigation />
        </LocationProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

const styles = StyleSheet.create({
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rolePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  rolePillCustomer: {
    backgroundColor: '#e0f2fe',
    borderColor: '#7dd3fc',
  },
  rolePillPro: {
    backgroundColor: '#d1fae5',
    borderColor: '#6ee7b7',
  },
  rolePillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  rolePillTextCustomer: {
    color: '#0369a1',
  },
  rolePillTextPro: {
    color: '#047857',
  },
  logoutBtn: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  logoutText: {
    color: '#991b1b',
    fontSize: 11,
    fontWeight: '700',
  },
  alertBanner: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  alertBannerUrgent: {
    backgroundColor: '#991b1b',
  },
  alertTitle: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  alertBody: {
    color: '#e2e8f0',
    fontSize: 12,
    marginTop: 2,
  },
  alertActionBtn: {
    backgroundColor: '#38bdf8',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  alertActionText: {
    color: '#0f172a',
    fontWeight: '800',
    fontSize: 12,
  },
  alertCloseBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  alertCloseText: {
    color: '#cbd5e1',
    fontWeight: '700',
    fontSize: 14,
  },
});
