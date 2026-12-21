// Powered by OnSpace.AI
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StyleSheet, Text, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/theme';

export default function NotFoundScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={[Colors.background, Colors.surfaceElevated, Colors.background]}
        style={StyleSheet.absoluteFillObject}
      />

      <View style={styles.content}>
        <View style={styles.iconWrap}>
          <Ionicons name="planet-outline" size={64} color={Colors.primaryLight} />
        </View>
        <Text style={styles.title}>Страница не найдена</Text>
        <Text style={styles.message}>
          Похоже, этот экран не существует или ссылка устарела.
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Вернуться на главную"
          style={({ pressed }) => [styles.homeButton, pressed && { opacity: 0.85 }]}
          onPress={() => router.replace('/')}
        >
          <LinearGradient
            colors={[Colors.primary, Colors.accent]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.homeButtonGradient}
          >
            <Text style={styles.homeButtonText}>Вернуться в чаты</Text>
          </LinearGradient>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  iconWrap: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: Colors.primary + '22',
    borderWidth: 1,
    borderColor: Colors.primary + '44',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.xxl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  message: {
    fontSize: Typography.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    lineHeight: Typography.md * 1.5,
  },
  homeButton: {
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  homeButtonGradient: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  homeButtonText: {
    color: '#fff',
    fontWeight: Typography.semiBold,
    fontSize: Typography.md,
  },
});
