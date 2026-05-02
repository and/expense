import React, { useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  Platform,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Transaction, useTransactions } from '@/hooks/useTransactions';
import { TransactionCard } from '@/components/TransactionCard';
import { requestSmsPermission } from '@/lib/sms';

type Section = { title: string; data: Transaction[] };

function dateLabel(date: Date): string {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function TransactionsScreen() {
  const { transactions, loading, syncing, syncSms } = useTransactions();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const sections: Section[] = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const txn of transactions) {
      const d = txn.date.toDate();
      const label = dateLabel(d);
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(txn);
    }
    return Array.from(map.entries()).map(([title, data]) => ({ title, data }));
  }, [transactions]);

  const flatData = useMemo(() => {
    const items: Array<{ type: 'header'; title: string } | { type: 'item'; txn: Transaction }> = [];
    for (const section of sections) {
      items.push({ type: 'header', title: section.title });
      for (const txn of section.data) {
        items.push({ type: 'item', txn });
      }
    }
    return items;
  }, [sections]);

  const handleRefresh = useCallback(async () => {
    if (Platform.OS === 'android') {
      const ok = await requestSmsPermission();
      if (!ok) {
        Alert.alert('Permission denied', 'SMS permission is required to auto-detect transactions.');
        return;
      }
    }
    await syncSms();
  }, [syncSms]);

  const renderItem = useCallback(
    ({ item }: { item: typeof flatData[number] }) => {
      if (item.type === 'header') {
        return <Text style={styles.sectionHeader}>{item.title}</Text>;
      }
      return (
        <TransactionCard
          transaction={item.txn}
          onPress={() => router.push(`/split/new?txnId=${item.txn.id}`)}
        />
      );
    },
    [router],
  );

  const keyExtractor = useCallback(
    (item: typeof flatData[number], idx: number) =>
      item.type === 'header' ? `header-${item.title}` : `txn-${item.txn.id}-${idx}`,
    [],
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.heading}>Transactions</Text>
        <TouchableOpacity onPress={handleRefresh} disabled={syncing}>
          <Text style={[styles.syncBtn, syncing && styles.syncBtnDisabled]}>
            {syncing ? 'Syncing…' : 'Sync SMS'}
          </Text>
        </TouchableOpacity>
      </View>

      {!loading && transactions.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No transactions yet</Text>
          <Text style={styles.emptySubtitle}>
            {Platform.OS === 'android'
              ? 'Tap "Sync SMS" to import your bank messages.'
              : 'Use the manual add button to log a transaction.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={flatData}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl refreshing={syncing} onRefresh={handleRefresh} />
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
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
  syncBtn: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2563eb',
  },
  syncBtnDisabled: {
    color: '#93c5fd',
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6b7280',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
