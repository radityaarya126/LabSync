import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LabColors } from '@/constants/labsyncTheme';
import { LabSyncProvider, useLabSync } from '@/context/LabSyncContext';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { currentUser, authLoading } = useLabSync();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (authLoading) return;
    const inAuthGroup = segments[0] === '(auth)';

    if (!currentUser && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (currentUser && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [authLoading, currentUser, segments, router]);

  if (authLoading) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={LabColors.primary} />
        <Text style={styles.loadingText}>Memuat sesi LabSync...</Text>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: LabColors.surface },
        headerTintColor: LabColors.textPrimary,
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: LabColors.background },
      }}>
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="session/[id]"
        options={{
          title: 'Detail Sesi Praktikum',
          headerBackTitle: 'Kembali',
        }}
      />
      <Stack.Screen
        name="checkin/[id]"
        options={{
          title: 'Presensi Praktikum',
          headerBackTitle: 'Kembali',
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <SafeAreaProvider>
      <LabSyncProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </LabSyncProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: LabColors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: LabColors.textSecondary,
    fontWeight: '600',
  },
});
