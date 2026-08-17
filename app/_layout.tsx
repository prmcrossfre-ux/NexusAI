// Powered by OnSpace.AI
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AlertProvider } from '@/template/ui';
import { RoleProvider } from '@/contexts/RoleContext';
import { ChatProvider } from '@/contexts/ChatContext';
import { TTSProvider } from '@/contexts/TTSContext';

export default function RootLayout() {
  return (
    <AlertProvider>
      <SafeAreaProvider>
        <TTSProvider>
          <RoleProvider>
            <ChatProvider>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen
                  name="create-role"
                  options={{
                    headerShown: false,
                    presentation: 'modal',
                  }}
                />
              </Stack>
            </ChatProvider>
          </RoleProvider>
        </TTSProvider>
      </SafeAreaProvider>
    </AlertProvider>
  );
}
