import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';

import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';

export default function TabsLayout() {
  const { currentUser, leaveRequests, fines } = useLabSync();
  const isAslab = currentUser?.role === 'aslab';
  const isAsprak = currentUser?.role === 'asprak';
  const isStaff = isAslab || isAsprak;
  const isStudent = currentUser?.role === 'praktikan';

  const activeColor = isAslab
    ? '#6D28D9'
    : isAsprak
    ? LabColors.assistantAccent
    : LabColors.studentAccent;

  const pendingLeavesCount = leaveRequests.filter(
    (item) => item.status === 'menunggu'
  ).length;

  const unpaidFinesCount = fines.filter((f) => f.status !== 'paid').length;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: activeColor,
        tabBarInactiveTintColor: LabColors.textMuted,
        tabBarStyle: {
          backgroundColor: LabColors.surface,
          borderTopColor: LabColors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Jadwal',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'calendar' : 'calendar-outline'}
              size={21}
              color={typeof color === 'string' ? color : activeColor}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          href: isAslab ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'stats-chart' : 'stats-chart-outline'}
              size={21}
              color={typeof color === 'string' ? color : activeColor}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="lab-manage"
        options={{
          title: 'Kelola Lab',
          href: isAslab ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'business' : 'business-outline'}
              size={21}
              color={typeof color === 'string' ? color : activeColor}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="maps"
        options={{
          title: 'Peta Lab',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'map' : 'map-outline'}
              size={21}
              color={typeof color === 'string' ? color : activeColor}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: isStaff ? 'Rekap' : 'Kehadiran',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'clipboard' : 'clipboard-outline'}
              size={21}
              color={typeof color === 'string' ? color : activeColor}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="leaves"
        options={{
          title: 'Izin',
          tabBarBadge:
            isStaff && pendingLeavesCount > 0 ? pendingLeavesCount : undefined,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'document-text' : 'document-text-outline'}
              size={21}
              color={typeof color === 'string' ? color : activeColor}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="fines"
        options={{
          title: 'Denda',
          href: isStudent ? undefined : null,
          tabBarBadge:
            isStudent && unpaidFinesCount > 0 ? unpaidFinesCount : undefined,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'wallet' : 'wallet-outline'}
              size={21}
              color={typeof color === 'string' ? color : activeColor}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Akun',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              size={21}
              color={typeof color === 'string' ? color : activeColor}
            />
          ),
        }}
      />
    </Tabs>
  );
}
