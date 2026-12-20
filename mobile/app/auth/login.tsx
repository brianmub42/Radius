import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const { loginWithPassword, isAuthenticating } = useAuth();

  const [email, setEmail] = useState(params.email || 'customer@radius.local');
  const [password, setPassword] = useState(params.email ? '' : 'Radius2026!');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing Fields', 'Please enter your email and password.');
      return;
    }
    try {
      await loginWithPassword(email.trim(), password);
      router.replace('/');
    } catch (err: any) {
      Alert.alert('Sign In Failed', err.message || 'Invalid email or password');
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#0f172a' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.brandHeader}>
          <View style={styles.logoRing}>
            <Text style={styles.logoLetter}>R</Text>
          </View>
          <Text style={styles.brandTitle}>Radius</Text>
          <Text style={styles.brandSub}>Verified Local Services &amp; Pro Dispatch</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sign In</Text>

          <Text style={styles.label}>Email or Phone</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@example.com"
            placeholderTextColor="#94a3b8"
          />

          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={styles.passwordInput}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              placeholder="Enter your password"
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={styles.showBtn}
              onPress={() => setShowPassword((prev) => !prev)}
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            >
              <Text style={styles.showBtnText}>
                {showPassword ? '🙈 Hide' : '👁️ Show'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.forgotLink}
            onPress={() => router.push('/auth/forgot-password')}
          >
            <Text style={styles.forgotLinkText}>Forgot Password?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryBtn, isAuthenticating && { opacity: 0.7 }]}
            onPress={handleLogin}
            disabled={isAuthenticating}
          >
            <Text style={styles.primaryBtnText}>
              {isAuthenticating ? 'Signing In...' : 'Sign In'}
            </Text>
          </TouchableOpacity>

          <View style={styles.quickDemoBox}>
            <Text style={styles.quickDemoTitle}>Quick QA Role Fill (Password: Radius2026!)</Text>
            <View style={styles.quickDemoRow}>
              <TouchableOpacity
                style={styles.demoChip}
                onPress={() => {
                  setEmail('customer@radius.local');
                  setPassword('Radius2026!');
                }}
              >
                <Text style={styles.demoChipText}>🔍 Customer Account</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.demoChip}
                onPress={() => {
                  setEmail('pro@radius.local');
                  setPassword('Radius2026!');
                }}
              >
                <Text style={styles.demoChipText}>🛠️ Pro Account</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={styles.secondaryLink}
            onPress={() => router.push('/auth/register')}
          >
            <Text style={styles.secondaryLinkText}>
              Don&apos;t have an account? <Text style={styles.linkBold}>Create Account</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#0f172a',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    borderColor: '#38bdf8',
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  logoLetter: {
    color: '#ffffff',
    fontSize: 30,
    fontWeight: '900',
  },
  brandTitle: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: '800',
  },
  brandSub: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 2,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: '#0f172a',
    marginBottom: 14,
    backgroundColor: '#f8fafc',
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    marginBottom: 8,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: '#0f172a',
  },
  showBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  showBtnText: {
    color: '#0284c7',
    fontWeight: '700',
    fontSize: 13,
  },
  forgotLink: {
    alignSelf: 'flex-end',
    marginBottom: 16,
  },
  forgotLinkText: {
    color: '#0284c7',
    fontWeight: '700',
    fontSize: 13,
  },
  primaryBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  quickDemoBox: {
    marginTop: 18,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
  },
  quickDemoTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 8,
    textAlign: 'center',
  },
  quickDemoRow: {
    flexDirection: 'row',
    gap: 8,
  },
  demoChip: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  demoChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  secondaryLink: {
    marginTop: 18,
    alignItems: 'center',
  },
  secondaryLinkText: {
    color: '#475569',
    fontSize: 14,
  },
  linkBold: {
    color: '#0284c7',
    fontWeight: '800',
  },
});
