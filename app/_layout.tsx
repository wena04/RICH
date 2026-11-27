import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack, router, useRootNavigationState } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { CurrencyProvider } from '@/components/currency/CurrencyContext';
import { AppLockGate } from '@/components/security/AppLockGate';
import { StartupError } from '@/components/rich/StartupError';
import { CARD_BACKGROUND } from '@/constants/Colors';
import { initDb } from '@/src/db';
import { getDb } from '@/src/db/db';
import { runRecurringRules } from '@/src/db/repo/recurring';
import { notifyDataChanged } from '@/src/platform/dataEvents';
import { isoDateToday } from '@/src/utils/date';
import { installReminderHandling, syncDailyReminder, useReminderTaps } from '@/src/platform/reminders';
import { installWebAlert } from '@/src/platform/webAlert';

// Browser preview only: give Alert.alert real dialogs (React Native Web leaves it empty).
installWebAlert();
// 记账提醒: show it as a banner while the app is open, too.
installReminderHandling();

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

/** 周期记账: make every record that's due through today (once each, however often this runs). */
function makeDueRecurringRecords(): Promise<void> {
  return getDb()
    .then((db) => runRecurringRules(db, isoDateToday()))
    // Screens already showing records reload (coming back to the foreground has no focus event).
    .then((made) => {
      if (made > 0) notifyDataChanged();
    })
    .catch((e) => console.error('Recurring records failed:', e));
}

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    // Rounded bold numerals from the original app (subset; see assets/fonts/RichRounded-LICENSE.txt).
    RichRounded: require('../assets/fonts/RichRounded-Bold.ttf'),
  });
  const [dbState, setDbState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [dbAttempt, setDbAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    let cancelled = false;
    initDb()
      // 周期记账: make the records that came due while the app was closed, before Home first reads.
      .then(() => makeDueRecurringRecords())
      .then(() => {
        if (!cancelled) setDbState('ready');
        // Re-schedule (or clear) the daily reminder if a restore or reinstall left it out of step.
        syncDailyReminder().catch((e) => console.error('Reminder sync failed:', e));
      })
      .catch((e) => {
        console.error('Database startup failed:', e);
        if (!cancelled) setDbState('error');
      })
      .finally(() => {
        if (!cancelled) setRetrying(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dbAttempt]);

  useEffect(() => {
    // Hide the splash once there is something to show: the app, or a recoverable error.
    if (loaded && dbState !== 'loading') {
      SplashScreen.hideAsync();
    }
  }, [loaded, dbState]);

  if (!loaded || dbState === 'loading') {
    return null;
  }

  if (dbState === 'error') {
    return (
      <StartupError
        retrying={retrying}
        onRetry={() => {
          setRetrying(true);
          if (Platform.OS === 'web') {
            // expo-sqlite's web worker keeps a failed WebAssembly module; only a reload recovers.
            window.location.reload();
            return;
          }
          setDbAttempt((attempt) => attempt + 1);
        }}
      />
    );
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  // The web preview shows a phone-width column on a desktop window; narrower windows (a phone, or
  // an iPhone Duo-sized test viewport) use their full width as the device would.
  const { width } = useWindowDimensions();
  const desktopPreview = Platform.OS === 'web' && width > 700;
  // Tapping the 记账提醒 opens 记一笔, once the navigator can take it.
  const navReady = !!useRootNavigationState()?.key;
  // A day can pass while the app waits in the background: catch up when it comes back.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void makeDueRecurringRecords();
    });
    return () => subscription.remove();
  }, []);
  const openComposer = useCallback(() => router.push('/transaction/new'), []);
  useReminderTaps(openComposer, navReady);
  return (
    <GestureHandlerRootView style={styles.previewShell}>
      <View style={[styles.appFrame, desktopPreview && styles.appFrameDesktop]}>
        <ThemeProvider value={DefaultTheme}>
          <CurrencyProvider>
          <AppLockGate>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="trends" options={{ headerShown: false }} />
            <Stack.Screen name="accounts" options={{ headerShown: false }} />
            <Stack.Screen name="accounts/goal" options={{ headerShown: false }} />
            <Stack.Screen name="accounts/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="accounts/add" options={{ headerShown: false }} />
            <Stack.Screen name="accounts/balance" options={{ headerShown: false }} />
            <Stack.Screen name="import-export" options={{ headerShown: false }} />
            <Stack.Screen name="about" options={{ headerShown: false }} />
            <Stack.Screen name="more" options={{ headerShown: false }} />
            <Stack.Screen name="settings" options={{ headerShown: false }} />
            <Stack.Screen name="reminder" options={{ headerShown: false }} />
            <Stack.Screen name="currency" options={{ headerShown: false }} />
            <Stack.Screen name="search" options={{ headerShown: false }} />
            <Stack.Screen name="recurring" options={{ headerShown: false }} />
            <Stack.Screen name="security" options={{ headerShown: false }} />
            <Stack.Screen name="annual" options={{ headerShown: false }} />
            <Stack.Screen name="recurring-edit" options={{ headerShown: false }} />
            <Stack.Screen name="currency-rate" options={{ headerShown: false }} />
            <Stack.Screen name="privacy" options={{ headerShown: false }} />
            <Stack.Screen name="transaction/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="transaction/edit/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="transaction/adjust" options={{ headerShown: false }} />
            <Stack.Screen name="transaction/transfer" options={{ headerShown: false }} />
            <Stack.Screen name="categories" options={{ headerShown: false }} />
            <Stack.Screen name="categories/add" options={{ headerShown: false }} />
            <Stack.Screen name="budget/create" options={{ headerShown: false }} />
            <Stack.Screen name="budget/create-name" options={{ headerShown: false }} />
            <Stack.Screen name="budget/create-amount" options={{ headerShown: false }} />
            <Stack.Screen name="budget/envelope" options={{ headerShown: false }} />
            <Stack.Screen name="budget/detail" options={{ headerShown: false }} />
            <Stack.Screen name="records" options={{ headerShown: false }} />
            <Stack.Screen name="budget/help" options={{ headerShown: false }} />
            <Stack.Screen name="budget/plans" options={{ headerShown: false }} />
            <Stack.Screen name="budget/plan" options={{ headerShown: false }} />
            <Stack.Screen name="budget/archived" options={{ headerShown: false }} />
            <Stack.Screen name="budget/balance" options={{ headerShown: false }} />
            <Stack.Screen
              name="transaction/new"
              options={{ presentation: 'modal', headerShown: false }}
            />
          </Stack>
          </AppLockGate>
          </CurrencyProvider>
        </ThemeProvider>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  previewShell: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: Platform.OS === 'web' ? '#EEF2F0' : CARD_BACKGROUND,
  },
  appFrame: {
    flex: 1,
    width: '100%',
    backgroundColor: CARD_BACKGROUND,
    ...(Platform.OS === 'web'
      ? {
          shadowColor: '#101A17',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.12,
          shadowRadius: 24,
        }
      : null),
  },
  appFrameDesktop: { maxWidth: 430 },

});
