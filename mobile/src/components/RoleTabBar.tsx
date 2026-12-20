import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useAuth } from '../context/AuthContext';

interface TabItem {
  label: string;
  icon: string;
  path: string;
  badgeCount?: number;
}

const MAIN_PATHS = [
  '/',
  '/bookings',
  '/account',
  '/provider/inbox',
  '/provider/earnings',
  '/provider/onboarding',
];

export function RoleTabBar() {
  const { activeRole, isAuthenticated, liveAlerts } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  if (!isAuthenticated) return null;
  if (!MAIN_PATHS.includes(pathname)) return null;

  const tabs: TabItem[] =
    activeRole === 'PROVIDER'
      ? [
          { label: 'Dashboard', icon: '📊', path: '/' },
          { label: 'Job Inbox', icon: '📥', path: '/provider/inbox', badgeCount: liveAlerts.length },
          { label: 'Earnings', icon: '💰', path: '/provider/earnings' },
          { label: 'Pro Profile', icon: '🛠️', path: '/provider/onboarding' },
        ]
      : [
          { label: 'Explore', icon: '🔍', path: '/' },
          { label: 'My Bookings', icon: '📅', path: '/bookings' },
          { label: 'Account', icon: '👤', path: '/account' },
        ];

  return (
    <View style={styles.bar}>
      {tabs.map((tab) => {
        const isActive = pathname === tab.path;
        return (
          <TouchableOpacity
            key={tab.path}
            style={[styles.tabItem, isActive && styles.tabItemActive]}
            onPress={() => {
              if (!isActive) router.replace(tab.path as any);
            }}
            activeOpacity={0.75}
          >
            <View style={styles.iconWrap}>
              <Text style={styles.icon}>{tab.icon}</Text>
              {tab.badgeCount && tab.badgeCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{tab.badgeCount > 9 ? '9+' : tab.badgeCount}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]} numberOfLines={1}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
    paddingBottom: 12,
    paddingHorizontal: 8,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    borderRadius: 10,
  },
  tabItemActive: {
    backgroundColor: '#f0f9ff',
  },
  iconWrap: {
    position: 'relative',
  },
  icon: {
    fontSize: 19,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    backgroundColor: '#dc2626',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 2,
  },
  labelActive: {
    color: '#0284c7',
    fontWeight: '800',
  },
});
