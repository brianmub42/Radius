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
import { useAuth } from '../../src/context/AuthContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { requestPasswordReset, resetPassword } = useAuth();

  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const handleSendResetCode = async () => {
    setErrorMsg(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg('Please enter the valid email address linked to your account.');
      return;
    }

    setLoading(true);
    try {
      const res = await requestPasswordReset(cleanEmail);
      if (res.mockCode) {
        setCode(res.mockCode);
        setInfoBanner(
          `Staging mode: Email delivery is not configured on this server yet. Use verification code ${res.mockCode} below.`
        );
      } else {
        setInfoBanner(
          `We sent a 6-digit password reset code to ${res.destination || cleanEmail}. Please check your inbox (and spam folder).`
        );
      }
      setStep('reset');
    } catch (err: any) {
      setErrorMsg(err.message || 'No account found with that email address.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg(null);
    if (!code.trim() || code.trim().length < 6) {
      setErrorMsg('Please enter the 6-digit verification code from your email.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(email.trim().toLowerCase(), code.trim(), newPassword);
      setStep('done');
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid or expired reset code.');
    } finally {
      setLoading(false);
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
          {step === 'done' ? (
            <View style={styles.doneBox}>
              <Text style={styles.doneIcon}>✅</Text>
              <Text style={styles.title}>Password Updated!</Text>
              <Text style={styles.doneSub}>
                Your password for {email.trim().toLowerCase()} has been reset. You can now sign in with your new password.
              </Text>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() =>
                  router.replace({
                    pathname: '/auth/login',
                    params: { email: email.trim().toLowerCase() },
                  })
                }
              >
                <Text style={styles.primaryBtnText}>Sign In Now</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.title}>Reset Your Password</Text>
              <Text style={styles.subtitle}>
                {step === 'request'
                  ? 'Enter your account email address and we will send you a 6-digit verification code.'
                  : `Enter the 6-digit code sent to ${email.trim().toLowerCase()} and choose a new password.`}
              </Text>

              {errorMsg && (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorBannerText}>⚠️ {errorMsg}</Text>
                </View>
              )}

              {infoBanner && step === 'reset' && (
                <View style={styles.infoBanner}>
                  <Text style={styles.infoBannerText}>📧 {infoBanner}</Text>
                </View>
              )}

              {step === 'request' ? (
                <>
                  <Text style={styles.label}>Account Email Address</Text>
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
                  <TouchableOpacity
                    style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
                    onPress={handleSendResetCode}
                    disabled={loading}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Send Reset Code to Email</Text>
                    )}
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <View style={styles.codeHeaderRow}>
                    <Text style={styles.label}>6-Digit Email Code</Text>
                    <TouchableOpacity onPress={handleSendResetCode} disabled={loading}>
                      <Text style={styles.resendText}>Resend Code</Text>
                    </TouchableOpacity>
                  </View>
                  <TextInput
                    style={styles.input}
                    value={code}
                    onChangeText={(v) => {
                      setCode(v);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="Enter 6-digit code"
                    placeholderTextColor="#94a3b8"
                  />

                  <Text style={styles.label}>New Password (min 6 characters)</Text>
                  <View style={styles.passwordRow}>
                    <TextInput
                      style={styles.passwordInput}
                      value={newPassword}
                      onChangeText={(v) => {
                        setNewPassword(v);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      secureTextEntry={!showNew}
                      placeholder="Enter new password"
                      placeholderTextColor="#94a3b8"
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="newPassword"
                    />
                    <TouchableOpacity
                      style={styles.showBtn}
                      onPress={() => setShowNew((p) => !p)}
                    >
                      <Text style={styles.showBtnText}>
                        {showNew ? '🙈 Hide' : '👁️ Show'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.label}>Confirm New Password</Text>
                  <View style={styles.passwordRow}>
                    <TextInput
                      style={styles.passwordInput}
                      value={confirmPassword}
                      onChangeText={(v) => {
                        setConfirmPassword(v);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      secureTextEntry={!showConfirm}
                      placeholder="Confirm new password"
                      placeholderTextColor="#94a3b8"
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="newPassword"
                    />
                    <TouchableOpacity
                      style={styles.showBtn}
                      onPress={() => setShowConfirm((p) => !p)}
                    >
                      <Text style={styles.showBtnText}>
                        {showConfirm ? '🙈 Hide' : '👁️ Show'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {confirmPassword.length > 0 && (
                    <Text
                      style={
                        newPassword === confirmPassword
                          ? styles.matchOkText
                          : styles.matchErrText
                      }
                    >
                      {newPassword === confirmPassword
                        ? '✓ Passwords match'
                        : '✕ Passwords do not match'}
                    </Text>
                  )}

                  <TouchableOpacity
                    style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
                    onPress={handleResetPassword}
                    disabled={loading}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Reset Password</Text>
                    )}
                  </TouchableOpacity>
                </>
              )}

              <TouchableOpacity
                style={styles.backLink}
                onPress={() => router.replace('/auth/login')}
              >
                <Text style={styles.backLinkText}>← Back to Sign In</Text>
              </TouchableOpacity>
            </>
          )}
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
  doneBox: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  doneIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  doneSub: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 18,
    lineHeight: 19,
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
    marginBottom: 16,
    lineHeight: 19,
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
  infoBanner: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  infoBannerText: {
    color: '#0369a1',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  codeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  resendText: {
    color: '#0284c7',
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
    marginBottom: 12,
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
    paddingHorizontal: 20,
    alignItems: 'center',
    marginTop: 4,
    width: '100%',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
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
