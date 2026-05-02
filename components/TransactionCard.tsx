import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Transaction } from '@/hooks/useTransactions';

interface Props {
  transaction: Transaction;
  onPress: () => void;
}

function formatAmount(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function TransactionCard({ transaction, onPress }: Props) {
  const isCredit = transaction.type === 'credit';
  const amountColor = isCredit ? '#16a34a' : '#dc2626';
  const amountPrefix = isCredit ? '+' : '-';

  const merchant = transaction.merchant ?? 'Unknown';
  const date = transaction.date.toDate();
  const timeStr = date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.iconWrapper}>
        <View style={[styles.iconDot, { backgroundColor: isCredit ? '#dcfce7' : '#fee2e2' }]}>
          <Text style={styles.iconText}>{isCredit ? '↓' : '↑'}</Text>
        </View>
      </View>
      <View style={styles.details}>
        <Text style={styles.merchant} numberOfLines={1}>{merchant}</Text>
        <Text style={styles.time}>{timeStr}</Text>
      </View>
      <Text style={[styles.amount, { color: amountColor }]}>
        {amountPrefix}{formatAmount(transaction.amount)}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  iconWrapper: {
    marginRight: 12,
  },
  iconDot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    fontSize: 18,
    fontWeight: '700',
  },
  details: {
    flex: 1,
  },
  merchant: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  time: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
  },
});
