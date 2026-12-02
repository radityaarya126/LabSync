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
import { UserRole } from '@/types/labsync';

export default function RegisterScreen() {
  const { register } = useLabSync();
  const [role, setRole] = useState<UserRole>('praktikan');
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    setErrorMsg(null);
    if (!name.trim() || !identifier.trim() || !email.trim() || !password) {
      setErrorMsg('Semua kolom wajib diisi.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }

    setSubmitting(true);
    const result = await register({
      email,
      password,
      name,
      identifier,
      role,
    });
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
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Registrasi Akun LabSync</Text>
            <Text style={styles.formDesc}>
              Pilih peran Anda untuk mengakses fitur praktikum secara real-time.
            </Text>

            {errorMsg && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color={LabColors.danger} />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Peran Pengguna</Text>
              <View style={styles.roleRow}>
                <Pressable
                  onPress={() => setRole('praktikan')}
                  style={[
                    styles.roleBtn,
                    role === 'praktikan' && styles.roleBtnStudentActive,
                  ]}>
                  <Ionicons
                    name="school"
                    size={15}
                    color={role === 'praktikan' ? '#FFFFFF' : LabColors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.roleBtnText,
                      role === 'praktikan' && styles.roleBtnTextActive,
                    ]}>
                    Praktikan
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setRole('asprak')}
                  style={[
                    styles.roleBtn,
                    role === 'asprak' && styles.roleBtnAssistantActive,
                  ]}>
                  <Ionicons
                    name="shield-checkmark"
                    size={15}
                    color={role === 'asprak' ? '#FFFFFF' : LabColors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.roleBtnText,
                      role === 'asprak' && styles.roleBtnTextActive,
                    ]}>
                    Asprak
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setRole('aslab')}
                  style={[
                    styles.roleBtn,
                    role === 'aslab' && styles.roleBtnAslabActive,
                  ]}>
                  <Ionicons
                    name="business"
                    size={15}
                    color={role === 'aslab' ? '#FFFFFF' : LabColors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.roleBtnText,
                      role === 'aslab' && styles.roleBtnTextActive,
                    ]}>
                    Aslab
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nama Lengkap</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Contoh: Budi Santoso"
                placeholderTextColor={LabColors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                {role === 'praktikan'
                  ? 'NIM'
                  : role === 'asprak'
                  ? 'Kode Asprak'
                  : 'Kode Aslab'}
              </Text>
              <TextInput
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="characters"
                placeholder={
                  role === 'praktikan'
                    ? '235150201111001'
                    : role === 'asprak'
                    ? 'ASP-01'
                    : 'ASL-01'
                }
                placeholderTextColor={LabColors.textMuted}
                style={styles.input}
              />
            </View>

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
              onPress={handleRegister}
              disabled={submitting}
              style={({ pressed }) => [
                styles.submitBtn,
                submitting && styles.disabledBtn,
                pressed && styles.pressed,
              ]}>
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Daftar & Masuk</Text>
              )}
            </Pressable>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Sudah punya akun?</Text>
              <Link href="/(auth)/login" asChild>
                <Pressable>
                  <Text style={styles.linkText}>Masuk</Text>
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
  },
  formCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 12,
  },
  formTitle: {
    fontSize: 20,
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
  roleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LabColors.border,
    backgroundColor: LabColors.background,
  },
  roleBtnStudentActive: {
    backgroundColor: LabColors.studentAccent,
    borderColor: LabColors.studentAccent,
  },
  roleBtnAssistantActive: {
    backgroundColor: LabColors.assistantAccent,
    borderColor: LabColors.assistantAccent,
  },
  roleBtnAslabActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#7C3AED',
  },
  roleBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  roleBtnTextActive: {
    color: '#FFFFFF',
  },
  input: {
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: LabColors.textPrimary,
    backgroundColor: LabColors.background,
  },
  submitBtn: {
    backgroundColor: LabColors.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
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
