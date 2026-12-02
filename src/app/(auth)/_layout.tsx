import { Stack } from 'expo-router';
import React from 'react';

import { LabColors } from '@/constants/labsyncTheme';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: LabColors.background },
      }}
    />
  );
}
