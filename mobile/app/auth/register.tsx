import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth, type UserRole } from '../../src/context/AuthContext';

export default function RegisterScreen() {
  const router = useRouter();
  const { registerWithPassword, isAuthenticating } = useAuth();

  const [role, setRole] = useState<UserRole>('REQUESTER');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password) {
      Alert.alert('Missing Information', 'Please complete name, email, and password.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Password Mismatch', 'Passwords do not match.');
      return;
    }

    try {
      await registerWithPassword({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        role,
      });
      if (role === 'PROVIDER') {
        router.replace('/provider/onboarding');
      } else {
        router.replace('/');
      }
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message || 'Could not create account');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Create Your Radius Account</Text>
        <Text style={styles.subtitle}>Select how you want to use Radius:</Text>

        <View style={styles.roleRow}>
          <TouchableOpacity
            style={[styles.roleCard, role === 'REQUESTER' && styles.roleCardActive]}
            onPress={() => setRole('REQUESTER')}
          >
            <Text style={[styles.roleTitle, role === 'REQUESTER' && styles.roleTitleActive]}>
              🔍 Find a Service
            </Text>
            <Text style={[styles.roleDesc, role === 'REQUESTER' && styles.roleDescActive]}>
              Discover, book &amp; pay verified local pros
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.roleCard, role === 'PROVIDER' && styles.roleCardActive]}
            onPress={() => setRole('PROVIDER')}
          >
            <Text style={[styles.roleTitle, role === 'PROVIDER' && styles.roleTitleActive]}>
              🛠️ Service Provider
            </Text>
            <Text style={[styles.roleDesc, role === 'PROVIDER' && styles.roleDescActive]}>
              Receive live job alerts &amp; get paid
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="e.g. Jordan Taylor"
          placeholderTextColor="#94a3b8"
        />

        <Text style={styles.label}>Email Address</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@example.com"
          placeholderTextColor="#94a3b8"
        />

        <Text style={styles.label}>Phone Number</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="+1 415 555 0199"
          placeholderTextColor="#94a3b8"
        />

        <Text style={styles.label}>Password (min 6 characters)</Text>
        <View style={styles.passwordRow}>
          <TextInput
            style={styles.passwordInput}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            placeholder="Create password"
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
          />
          <TouchableOpacity style={styles.showBtn} onPress={() => setShowPassword((p) => !p)}>
            <Text style={styles.showBtnText}>{showPassword ? 'Hide' : 'Show'}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Confirm Password</Text>
        <View style={styles.passwordRow}>
          <TextInput
            style={styles.passwordInput}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showConfirm}
            placeholder="Re-enter password"
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
          />
          <TouchableOpacity style={styles.showBtn} onPress={() => setShowConfirm((p) => !p)}>
            <Text style={styles.showBtnText}>{showConfirm ? 'Hide' : 'Show'}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, isAuthenticating && { opacity: 0.7 }]}
          onPress={handleRegister}
          disabled={isAuthenticating}
        >
          <Text style={styles.primaryBtnText}>
            {isAuthenticating ? 'Creating Account...' : 'Create Account'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.backLink} onPress={() => router.back()}>
          <Text style={styles.backLinkText}>
            Already have an account? <Text style={styles.linkBold}>Sign In</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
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
    borderRadius: 16,
    padding: 20,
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
    marginBottom: 14,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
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
  },
  roleDescActive: {
    color: '#0284c7',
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
    paddingVertical: 10,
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
    marginBottom: 12,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
  primaryBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 16,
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
