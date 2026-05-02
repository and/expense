import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import { useBalances, FriendBalance } from '@/hooks/useBalances';
import { BalancePill } from '@/components/BalancePill';

function formatAmount(amount: number): string {
  return `₹${Math.abs(amount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function BalanceRow({ balance }: { balance: FriendBalance }) {
  const uid = auth().currentUser?.uid;

  async function handleSettle() {
    Alert.alert(
      'Settle up',
      `Mark balance with ${balance.friendName || balance.friendPhone} as settled?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Settle',
          onPress: async () => {
            if (!uid) return;
            const batch = firestore().batch();
            const myRef = firestore()
              .collection('balances')
              .doc(uid)
              .collection('friends')
              .doc(balance.friendUid);
            const theirRef = firestore()
              .collection('balances')
              .doc(balance.friendUid)
              .collection('friends')
              .doc(uid);

            batch.set(myRef, { netAmount: 0, updatedAt: firestore.FieldValue.serverTimestamp() }, { merge: true });
            batch.set(theirRef, { netAmount: 0, updatedAt: firestore.FieldValue.serverTimestamp() }, { merge: true });
            await batch.commit();
          },
        },
      ],
    );
  }

  const name = balance.friendName || balance.friendPhone;
  const owes = balance.netAmount > 0;

  return (
    <View style={styles.row}>
      <View style={styles.rowLeft}>
        <Text style={styles.rowName}>{name}</Text>
        <BalancePill name={name} amount={balance.netAmount} />
      </View>
      <TouchableOpacity style={styles.settleBtn} onPress={handleSettle}>
        <Text style={styles.settleBtnText}>Settle up</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function BalancesScreen() {
  const { balances, loading } = useBalances();
  const insets = useSafeAreaInsets();

  const totalOwedToYou = balances
    .filter((b) => b.netAmount > 0)
    .reduce((sum, b) => sum + b.netAmount, 0);

  const totalYouOwe = balances
    .filter((b) => b.netAmount < 0)
    .reduce((sum, b) => sum + Math.abs(b.netAmount), 0);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.heading}>Balances</Text>
      </View>

      {!loading && (
        <View style={styles.summary}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>You are owed</Text>
            <Text style={[styles.summaryAmount, { color: '#16a34a' }]}>
              {formatAmount(totalOwedToYou)}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>You owe</Text>
            <Text style={[styles.summaryAmount, { color: '#dc2626' }]}>
              {formatAmount(totalYouOwe)}
            </Text>
          </View>
        </View>
      )}

      {!loading && balances.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>All settled up!</Text>
          <Text style={styles.emptySubtitle}>No outstanding balances with friends.</Text>
        </View>
      ) : (
        <FlatList
          data={balances}
          keyExtractor={(item) => item.friendUid}
          renderItem={({ item }) => <BalanceRow balance={item} />}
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
  summary: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  summaryAmount: {
    fontSize: 20,
    fontWeight: '800',
  },
  summaryDivider: {
    width: 1,
    backgroundColor: '#e5e7eb',
    marginVertical: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  rowLeft: {
    flex: 1,
    gap: 6,
  },
  rowName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  settleBtn: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 12,
  },
  settleBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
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
  },
});
