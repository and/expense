import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSplits } from '@/hooks/useSplits';
import { SplitCard } from '@/components/SplitCard';

export default function SplitsScreen() {
  const { splits, loading } = useSplits();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.heading}>Splits</Text>
        <TouchableOpacity
          style={styles.newBtn}
          onPress={() => router.push('/split/new')}
        >
          <Text style={styles.newBtnText}>+ New Split</Text>
        </TouchableOpacity>
      </View>

      {!loading && splits.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No splits yet</Text>
          <Text style={styles.emptySubtitle}>
            Tap "+ New Split" to split an expense with friends.
          </Text>
        </View>
      ) : (
        <FlatList
          data={splits}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <SplitCard
              split={item}
              onPress={() => router.push(`/split/${item.id}`)}
            />
          )}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + 16 },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  heading: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
  },
  newBtn: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  newBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },
  list: {
    paddingTop: 12,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
  },
});
