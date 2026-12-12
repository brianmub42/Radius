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
import { useAuth } from '../../src/context/AuthContext';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { requestPasswordReset, resetPassword } = useAuth();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [destination, setDestination] = useState('customer@radius.local');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSendResetCode = async () => {
    if (!destination.trim()) {
      Alert.alert('Required', 'Enter your registered email or phone number.');
      return;
    }
    setLoading(true);
    try {
      const res = await requestPasswordReset(destination.trim());
      if (res.mockCode) {
        setCode(res.mockCode);
      }
      setStep('reset');
      Alert.alert(
        'Reset Code Sent',
        res.mockCode
          ? `Your 6-digit reset code is ${res.mockCode} (staging test mode).`
          : 'Check your email or SMS for your 6-digit password reset code.'
      );
    } catch (err: any) {
      Alert.alert('Request Failed', err.message || 'Account not found');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!code.trim() || !newPassword) {
      Alert.alert('Missing Fields', 'Please enter the reset code and your new password.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Weak Password', 'New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Password Mismatch', 'New passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(destination.trim(), code.trim(), newPassword);
      Alert.alert(
        'Password Updated',
        'Your password has been reset successfully. You can now sign in with your new password.',
        [{ text: 'Back to Sign In', onPress: () => router.replace('/auth/login') }]
      );
    } catch (err: any) {
      Alert.alert('Reset Failed', err.message || 'Invalid or expired reset code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Reset Your Password</Text>
        <Text style={styles.subtitle}>
          {step === 'request'
            ? 'Enter the email or phone number associated with your account to receive a 6-digit verification code.'
            : `Enter the 6-digit reset code sent to ${destination} and choose a new password.`}
        </Text>

        {step === 'request' ? (
          <>
            <Text style={styles.label}>Email or Phone</Text>
            <TextInput
              style={styles.input}
              value={destination}
              onChangeText={setDestination}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@example.com"
              placeholderTextColor="#94a3b8"
            />
            <TouchableOpacity
              style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
              onPress={handleSendResetCode}
              disabled={loading}
            >
              <Text style={styles.primaryBtnText}>
                {loading ? 'Sending Code...' : 'Send Reset Code'}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.label}>6-Digit Reset Code</Text>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              placeholder="123456"
              placeholderTextColor="#94a3b8"
            />

            <Text style={styles.label}>New Password</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={styles.passwordInput}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showNew}
                placeholder="Enter new password"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.showBtn} onPress={() => setShowNew((p) => !p)}>
                <Text style={styles.showBtnText}>{showNew ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Confirm New Password</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={styles.passwordInput}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirm}
                placeholder="Confirm new password"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.showBtn} onPress={() => setShowConfirm((p) => !p)}>
                <Text style={styles.showBtnText}>{showConfirm ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
              onPress={handleResetPassword}
              disabled={loading}
            >
              <Text style={styles.primaryBtnText}>
                {loading ? 'Updating Password...' : 'Reset Password'}
              </Text>
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity style={styles.backLink} onPress={() => router.replace('/auth/login')}>
          <Text style={styles.backLinkText}>← Back to Sign In</Text>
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
    marginTop: 6,
    marginBottom: 18,
    lineHeight: 19,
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
    marginBottom: 14,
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
  primaryBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  backLink: {
    marginTop: 18,
    alignItems: 'center',
  },
  backLinkText: {
    color: '#0284c7',
    fontWeight: '700',
    fontSize: 14,
  },
});
