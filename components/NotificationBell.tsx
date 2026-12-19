import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth-context';
import { useTranslation } from '@/lib/i18n';
import { api } from '@/lib/api';
import { colors, spacing } from '@/constants/theme';

/** Header bell with the unread count. Refreshes when the screen regains focus and every minute (as on the web). */
export default function NotificationBell() {
  const router = useRouter();
  const { token } = useAuth();
  const { t } = useTranslation();
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    if (!token) { setCount(0); return; }
    api.getUnreadNotificationCount(token).then((r) => setCount(r.count ?? 0)).catch(() => {});
  }, [token]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  useEffect(() => {
    const id = setInterval(refresh, 60000);
    return () => clearInterval(id);
  }, [refresh]);

  if (!token) return null;
  const label = count > 0 ? `${t('nav_notifications')}, ${count} unread` : t('nav_notifications');
  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      style={styles.button}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <FontAwesome name="bell" size={20} color={colors.text.onAccent} />
      {count > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  badge: {
    position: 'absolute',
    top: -2,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.accent[500],
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
});
