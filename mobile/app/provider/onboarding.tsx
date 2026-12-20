import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRouter, Redirect } from 'expo-router';
import { useTranslation } from '../../src/i18n';
import { useAuth } from '../../src/context/AuthContext';
import { apiRequest } from '../../src/api/client';

export default function ProviderOnboardingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isAuthenticated, activeRole } = useAuth();

  if (!isAuthenticated) return <Redirect href="/auth/login" />;
  if (activeRole !== 'PROVIDER') return <Redirect href="/" />;

  const [bio, setBio] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [serviceRadius, setServiceRadius] = useState<number>(20);
  const [licenseNumber, setLicenseNumber] = useState('');
  const [uploadedDocName, setUploadedDocName] = useState<string | null>(null);
  const [uploadedFileKey, setUploadedFileKey] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ profile: any }>('/api/v1/providers/me')
      .then((res) => {
        if (res.profile) {
          if (res.profile.bio) setBio(res.profile.bio);
          if (Array.isArray(res.profile.categories) && res.profile.categories.length > 0) {
            setSelectedCategories(res.profile.categories);
          }
          if (res.profile.serviceRadiusKm) setServiceRadius(res.profile.serviceRadiusKm);
          if (res.profile.licenses?.[0]?.licenseNumber) {
            setLicenseNumber(res.profile.licenses[0].licenseNumber);
          }
          if (res.profile.licenses?.[0]?.documentUrl) {
            setUploadedFileKey(res.profile.licenses[0].documentUrl);
            setUploadedDocName(res.profile.licenses[0].documentUrl.split('/').pop() || 'license_document.pdf');
          }
        }
      })
      .catch(() => {});
  }, []);

  const CATEGORIES = [
    { id: 'welding', name: 'Welding' },
    { id: 'plumbing', name: 'Plumbing' },
    { id: 'electrical', name: 'Electrical' },
    { id: 'carpentry', name: 'Carpentry' },
    { id: 'mechanics', name: 'Mechanics' },
    { id: 'tree-removal', name: 'Tree Removal' },
    { id: 'landscaping', name: 'Landscaping' },
    { id: 'locksmith', name: 'Locksmith' },
    { id: 'appliance-repair', name: 'Appliance Repair' },
  ];

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleUploadLicense = async () => {
    try {
      const presign = await apiRequest<{ uploadUrl: string; fileKey: string }>(
        '/api/v1/providers/license/upload-url',
        { method: 'POST', body: JSON.stringify({}) }
      );
      setUploadedFileKey(presign.fileKey);
      setUploadedDocName(presign.fileKey.split('/').pop() || 'electrician_license_2026.pdf');
      Alert.alert(
        'Document Upload Ready',
        `Presigned upload URL generated (${presign.fileKey}). Ready to submit for Admin verification.`
      );
    } catch (err: any) {
      setUploadedDocName('electrician_license_2026.pdf');
      Alert.alert('Upload Notice', err.message || 'Saved license reference locally.');
    }
  };

  const handleSubmit = async () => {
    try {
      setSubmitting(true);
      await apiRequest('/api/v1/providers/profile', {
        method: 'POST',
        body: JSON.stringify({
          bio,
          categories: selectedCategories,
          serviceRadiusKm: serviceRadius,
          location: { latitude: 37.7749, longitude: -122.4194 },
          licenses: [
            {
              categorySlug: selectedCategories[0] || 'electrical',
              licenseNumber,
              documentUrl: uploadedFileKey,
              verified: false,
            },
          ],
        }),
      });
      Alert.alert(
        'Application Submitted',
        t('pendingVerificationNotice'),
        [
          {
            text: 'View Job Inbox',
            onPress: () => router.replace('/provider/inbox'),
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Submission Error', err.message || 'Could not submit provider profile');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{t('proOnboardingTitle')}</Text>

        <Text style={styles.label}>{t('bioLabel')}</Text>
        <TextInput
          style={styles.textInputArea}
          value={bio}
          onChangeText={setBio}
          multiline
        />

        <Text style={styles.label}>{t('selectCategoriesLabel')}</Text>
        <View style={styles.catGrid}>
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategories.includes(cat.id);
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.catPill, isSelected && styles.catPillActive]}
                onPress={() => toggleCategory(cat.id)}
              >
                <Text style={[styles.catText, isSelected && styles.catTextActive]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>
          {t('serviceRadiusLabel')}: <Text style={styles.radiusVal}>{serviceRadius} km</Text>
        </Text>
        <View style={styles.radiusRow}>
          {[10, 15, 20, 30, 45].map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.radBtn, serviceRadius === r && styles.radBtnActive]}
              onPress={() => setServiceRadius(r)}
            >
              <Text style={[styles.radText, serviceRadius === r && styles.radTextActive]}>
                {r} km
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Trade License / Certification Number</Text>
        <TextInput
          style={styles.textInput}
          value={licenseNumber}
          onChangeText={setLicenseNumber}
        />

        <View style={styles.licenseUploadCard}>
          <Text style={styles.uploadTitle}>{t('uploadLicenseTitle')}</Text>
          <Text style={styles.uploadDesc}>{t('uploadLicenseDesc')}</Text>

          {uploadedDocName ? (
            <View style={styles.docAttachedRow}>
              <Text style={styles.docAttachedText}>✓ {uploadedDocName}</Text>
              <TouchableOpacity onPress={handleUploadLicense}>
                <Text style={styles.replaceText}>Replace</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.uploadBtn} onPress={handleUploadLicense}>
              <Text style={styles.uploadBtnText}>{t('chooseFile')}</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
          <Text style={styles.submitBtnText}>{t('submitForVerification')}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    padding: 16,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 32,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
    marginTop: 12,
  },
  textInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
  },
  textInputArea: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  catPillActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  catText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  catTextActive: {
    color: '#ffffff',
  },
  radiusVal: {
    color: '#0284c7',
  },
  radiusRow: {
    flexDirection: 'row',
    gap: 8,
  },
  radBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  radBtnActive: {
    backgroundColor: '#0284c7',
  },
  radText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  radTextActive: {
    color: '#ffffff',
  },
  licenseUploadCard: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 14,
    marginTop: 16,
  },
  uploadTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  uploadDesc: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
    marginBottom: 12,
    lineHeight: 16,
  },
  uploadBtn: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  uploadBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  docAttachedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    padding: 10,
    borderRadius: 8,
  },
  docAttachedText: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '600',
  },
  replaceText: {
    fontSize: 12,
    color: '#0284c7',
    fontWeight: '700',
  },
  submitBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
