import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';

export default function LoginScreen() {
  const { login, isConfigured } = useLabSync();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }

    setSubmitting(true);
    const result = await login(email, password);
    setSubmitting(false);

    if (!result.ok) {
      setErrorMsg(result.message);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={styles.brandSection}>
            <View style={styles.logoBox}>
              <Ionicons name="flask" size={32} color="#FFFFFF" />
            </View>
            <Text style={styles.title}>LabSync</Text>
            <Text style={styles.subtitle}>
              Laboratory Synchronization System • Sprint 2
            </Text>
          </View>

          {!isConfigured && (
            <View style={styles.warningCard}>
              <Ionicons name="warning-outline" size={20} color={LabColors.warning} />
              <Text style={styles.warningText}>
                Firebase belum dikonfigurasi. Salin file <Text style={styles.bold}>.env.example</Text> menjadi <Text style={styles.bold}>.env</Text> lalu isi kredensial Firebase Anda.
              </Text>
            </View>
          )}

          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Masuk ke Akun</Text>
            <Text style={styles.formDesc}>
              Gunakan akun Asisten atau Praktikan yang sudah terdaftar.
            </Text>

            {errorMsg && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color={LabColors.danger} />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="nama@student.ub.ac.id"
                placeholderTextColor={LabColors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Kata Sandi</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="Minimal 6 karakter"
                placeholderTextColor={LabColors.textMuted}
                style={styles.input}
              />
            </View>

            <Pressable
              onPress={handleLogin}
              disabled={submitting}
              style={({ pressed }) => [
                styles.submitBtn,
                submitting && styles.disabledBtn,
                pressed && styles.pressed,
              ]}>
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Masuk</Text>
              )}
            </Pressable>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Belum memiliki akun?</Text>
              <Link href="/(auth)/register" asChild>
                <Pressable>
                  <Text style={styles.linkText}>Daftar Sekarang</Text>
                </Pressable>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: LabColors.background,
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    gap: 16,
  },
  brandSection: {
    alignItems: 'center',
    gap: 6,
  },
  logoBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: LabColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: LabColors.textSecondary,
    textAlign: 'center',
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: LabColors.warningBg,
    borderRadius: 12,
    padding: 12,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    color: LabColors.warning,
    lineHeight: 18,
  },
  bold: {
    fontWeight: '800',
  },
  formCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 14,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  formDesc: {
    fontSize: 13,
    color: LabColors.textSecondary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: LabColors.dangerBg,
    padding: 11,
    borderRadius: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: LabColors.danger,
  },
  inputGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: LabColors.textPrimary,
    backgroundColor: LabColors.background,
  },
  submitBtn: {
    backgroundColor: LabColors.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  disabledBtn: {
    opacity: 0.7,
  },
  pressed: {
    opacity: 0.85,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  footerText: {
    fontSize: 13,
    color: LabColors.textSecondary,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '800',
    color: LabColors.primary,
  },
});
