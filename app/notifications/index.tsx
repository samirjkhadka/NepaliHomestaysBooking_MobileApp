import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth-context';
import { useTranslation } from '@/lib/i18n';
import { api, type AppNotification } from '@/lib/api';
import { colors, spacing, radius } from '@/constants/theme';
import { parseServerDateTime } from '@/lib/format';

/** Where tapping a notification goes. Hosts manage bookings from their dashboard; guests open the booking itself. */
function pathFor(n: AppNotification, role: string | undefined): string | null {
  if (!n.related_id) return null;
  if (n.related_type === 'listing') return `/listing/${n.related_id}`;
  if (n.related_type === 'booking') {
    if (n.type === 'message') return `/messages/${n.related_id}`;
    return role === 'guest' || role === 'host' ? `/booking/${n.related_id}` : '/(tabs)/dashboard';
  }
  return null;
}

function when(iso: string): string {
  const d = parseServerDateTime(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return d.toLocaleDateString();
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { token, user } = useAuth();
  const { t } = useTranslation();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getNotifications(token);
      setItems(res.notifications ?? []);
      setError(false);
      // Opening the inbox counts as reading it (unread ones stay highlighted until the next visit), like the web bell.
      if ((res.notifications ?? []).some((n) => !n.read_at)) api.markAllNotificationsRead(token).catch(() => {});
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (!token) {
    return (
      <View style={styles.centered}>
        <Text style={styles.empty}>{t('notifications_signin')}</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.accent[500]} />
      </View>
    );
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => String(item.id)}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.accentAlt[500]} />
      }
      ListEmptyComponent={<Text style={styles.empty}>{error ? t('notifications_load_error') : t('notifications_empty')}</Text>}
      renderItem={({ item }) => {
        const path = pathFor(item, user?.role);
        return (
          <Pressable
            style={[styles.card, !item.read_at && styles.unread]}
            disabled={!path}
            onPress={() => path && router.push(path as never)}
            accessibilityRole={path ? 'button' : 'text'}
            accessibilityLabel={`${item.read_at ? '' : 'Unread. '}${item.title}. ${item.body ?? ''}`}
          >
            {!item.read_at && <View style={styles.dot} />}
            <View style={styles.cardContent}>
              <Text style={styles.title}>{item.title}</Text>
              {item.body ? <Text style={styles.body}>{item.body}</Text> : null}
              <Text style={styles.meta}>{when(item.created_at)}</Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background, padding: spacing.lg },
  empty: { color: colors.text.muted, textAlign: 'center', marginTop: spacing.xl },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unread: { borderColor: colors.accent[500] },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent[500], marginTop: 6, marginRight: spacing.sm },
  cardContent: { flex: 1, minWidth: 0 },
  title: { color: colors.text.primary, fontWeight: '600', fontSize: 16, marginBottom: 4 },
  body: { color: colors.text.secondary, fontSize: 14, marginBottom: 6 },
  meta: { color: colors.text.muted, fontSize: 12 },
});
