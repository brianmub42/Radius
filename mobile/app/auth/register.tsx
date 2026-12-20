import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth, type UserRole } from '../../src/context/AuthContext';

const TRADES = [
  { id: 'welding', label: '🔥 Welding' },
  { id: 'plumbing', label: '🔧 Plumbing' },
  { id: 'electrical', label: '⚡ Electrical' },
  { id: 'locksmith', label: '🔑 Locksmith' },
  { id: 'carpentry', label: '🪚 Carpentry' },
  { id: 'mechanics', label: '🚗 Mechanics' },
  { id: 'landscaping', label: '🌿 Landscaping' },
  { id: 'tree-removal', label: '🌲 Tree Care' },
  { id: 'appliance-repair', label: '🧊 Appliance' },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getPasswordStrength(pw: string): { label: string; color: string; width: `${number}%` } {
  if (!pw) return { label: '', color: '#cbd5e1', width: '0%' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: 'Weak', color: '#dc2626', width: '30%' };
  if (score === 2) return { label: 'Fair', color: '#d97706', width: '60%' };
  return { label: 'Strong', color: '#16a34a', width: '100%' };
}

export default function RegisterScreen() {
  const router = useRouter();
  const { registerWithPassword, isAuthenticating } = useAuth();

  const [role, setRole] = useState<UserRole>('REQUESTER');
  const [primaryCategory, setPrimaryCategory] = useState<string>('welding');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const strength = getPasswordStrength(password);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const handleRegister = async () => {
    setErrorMsg(null);
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address (e.g. you@example.com).');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please check and try again.');
      return;
    }

    try {
      await registerWithPassword({
        name: cleanName,
        email: cleanEmail,
        phone: phone.trim() || undefined,
        password,
        role,
        primaryCategory: role === 'PROVIDER' ? primaryCategory : undefined,
      });
      if (role === 'PROVIDER') {
        router.replace('/provider/onboarding');
      } else {
        router.replace('/');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not create your account. Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#0f172a' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.title}>Create Your Radius Account</Text>
          <Text style={styles.subtitle}>Choose your account type to get started:</Text>

          <View style={styles.roleRow}>
            <TouchableOpacity
              style={[styles.roleCard, role === 'REQUESTER' && styles.roleCardActive]}
              onPress={() => {
                setRole('REQUESTER');
                setErrorMsg(null);
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.roleTitle, role === 'REQUESTER' && styles.roleTitleActive]}>
                🔍 Customer
              </Text>
              <Text style={[styles.roleDesc, role === 'REQUESTER' && styles.roleDescActive]}>
                Search nearby pros, see availability &amp; book
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.roleCard, role === 'PROVIDER' && styles.roleCardActive]}
              onPress={() => {
                setRole('PROVIDER');
                setErrorMsg(null);
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.roleTitle, role === 'PROVIDER' && styles.roleTitleActive]}>
                🛠️ Service Provider
              </Text>
              <Text style={[styles.roleDesc, role === 'PROVIDER' && styles.roleDescActive]}>
                Welder, plumber, electrician &amp; more
              </Text>
            </TouchableOpacity>
          </View>

          {role === 'PROVIDER' && (
            <View style={styles.tradeBox}>
              <Text style={styles.label}>Primary Trade / Specialty</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
              >
                {TRADES.map((tr) => {
                  const active = primaryCategory === tr.id;
                  return (
                    <TouchableOpacity
                      key={tr.id}
                      style={[styles.tradeChip, active && styles.tradeChipActive]}
                      onPress={() => setPrimaryCategory(tr.id)}
                    >
                      <Text style={[styles.tradeChipText, active && styles.tradeChipTextActive]}>
                        {tr.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {errorMsg && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>⚠️ {errorMsg}</Text>
            </View>
          )}

          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="e.g. Jordan Taylor"
            placeholderTextColor="#94a3b8"
            autoComplete="name"
            textContentType="name"
          />

          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (errorMsg) setErrorMsg(null);
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="you@example.com"
            placeholderTextColor="#94a3b8"
            autoComplete="email"
            textContentType="emailAddress"
          />

          <Text style={styles.label}>Phone Number (Optional)</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+1 415 555 0199"
            placeholderTextColor="#94a3b8"
            autoComplete="tel"
            textContentType="telephoneNumber"
          />

          <Text style={styles.label}>Password (min 6 characters)</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={styles.passwordInput}
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                if (errorMsg) setErrorMsg(null);
              }}
              secureTextEntry={!showPassword}
              placeholder="Create a strong password"
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="newPassword"
            />
            <TouchableOpacity
              style={styles.showBtn}
              onPress={() => setShowPassword((p) => !p)}
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            >
              <Text style={styles.showBtnText}>
                {showPassword ? '🙈 Hide' : '👁️ Show'}
              </Text>
            </TouchableOpacity>
          </View>

          {password.length > 0 && (
            <View style={styles.strengthRow}>
              <View style={styles.strengthTrack}>
                <View
                  style={[
                    styles.strengthFill,
                    { width: strength.width, backgroundColor: strength.color },
                  ]}
                />
              </View>
              <Text style={[styles.strengthLabel, { color: strength.color }]}>
                {strength.label}
              </Text>
            </View>
          )}

          <Text style={styles.label}>Confirm Password</Text>
          <View
            style={[
              styles.passwordRow,
              passwordsMismatch && styles.passwordRowError,
              passwordsMatch && styles.passwordRowOk,
            ]}
          >
            <TextInput
              style={styles.passwordInput}
              value={confirmPassword}
              onChangeText={(v) => {
                setConfirmPassword(v);
                if (errorMsg) setErrorMsg(null);
              }}
              secureTextEntry={!showConfirm}
              placeholder="Re-enter your password"
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="newPassword"
            />
            <TouchableOpacity
              style={styles.showBtn}
              onPress={() => setShowConfirm((p) => !p)}
              accessibilityLabel={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
            >
              <Text style={styles.showBtnText}>
                {showConfirm ? '🙈 Hide' : '👁️ Show'}
              </Text>
            </TouchableOpacity>
          </View>

          {passwordsMatch && (
            <Text style={styles.matchOkText}>✓ Passwords match</Text>
          )}
          {passwordsMismatch && (
            <Text style={styles.matchErrText}>✕ Passwords do not match</Text>
          )}

          <TouchableOpacity
            style={[styles.primaryBtn, isAuthenticating && { opacity: 0.7 }]}
            onPress={handleRegister}
            disabled={isAuthenticating}
            activeOpacity={0.85}
          >
            {isAuthenticating ? (
              <View style={styles.btnLoadingRow}>
                <ActivityIndicator size="small" color="#ffffff" />
                <Text style={styles.primaryBtnText}>Creating Account...</Text>
              </View>
            ) : (
              <Text style={styles.primaryBtnText}>
                {role === 'PROVIDER' ? 'Create Provider Account' : 'Create Customer Account'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.backLink} onPress={() => router.replace('/auth/login')}>
            <Text style={styles.backLinkText}>
              Already have an account? <Text style={styles.linkBold}>Sign In</Text>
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
    padding: 20,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
    marginBottom: 14,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  roleCard: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#f8fafc',
  },
  roleCardActive: {
    borderColor: '#0284c7',
    backgroundColor: '#e0f2fe',
  },
  roleTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  roleTitleActive: {
    color: '#0369a1',
  },
  roleDesc: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 15,
  },
  roleDescActive: {
    color: '#0284c7',
  },
  tradeBox: {
    marginBottom: 12,
  },
  tradeChip: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tradeChipActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  tradeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  tradeChipTextActive: {
    color: '#ffffff',
  },
  errorBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorBannerText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '700',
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
    marginBottom: 12,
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
  passwordRowError: {
    borderColor: '#dc2626',
  },
  passwordRowOk: {
    borderColor: '#16a34a',
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: '#0f172a',
  },
  showBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  showBtnText: {
    color: '#0284c7',
    fontWeight: '700',
    fontSize: 12,
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  strengthTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
  },
  strengthFill: {
    height: 5,
    borderRadius: 3,
  },
  strengthLabel: {
    fontSize: 11,
    fontWeight: '800',
    minWidth: 42,
    textAlign: 'right',
  },
  matchOkText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#16a34a',
    marginBottom: 10,
  },
  matchErrText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#dc2626',
    marginBottom: 10,
  },
  primaryBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  btnLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  backLink: {
    marginTop: 16,
    alignItems: 'center',
  },
  backLinkText: {
    color: '#475569',
    fontSize: 14,
  },
  linkBold: {
    color: '#0284c7',
    fontWeight: '800',
  },
});
