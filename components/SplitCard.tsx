import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Split } from '@/hooks/useSplits';
import auth from '@react-native-firebase/auth';

interface Props {
  split: Split;
  onPress: () => void;
}

function formatAmount(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function SplitCard({ split, onPress }: Props) {
  const uid = auth().currentUser?.uid;
  const myParticipant = split.participants.find((p) => p.uid === uid);
  const myShare = myParticipant?.share ?? 0;
  const settled = myParticipant?.settled ?? false;
  const unsettledCount = split.participants.filter((p) => !p.settled && p.uid !== split.createdBy).length;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.top}>
        <Text style={styles.description} numberOfLines={1}>{split.description}</Text>
        <Text style={styles.total}>{formatAmount(split.totalAmount)}</Text>
      </View>
      <View style={styles.bottom}>
        <Text style={styles.meta}>
          {split.participants.length} people · {unsettledCount} pending
        </Text>
        {myShare > 0 && (
          <View style={[styles.badge, settled ? styles.badgeGreen : styles.badgeRed]}>
            <Text style={[styles.badgeText, settled ? styles.badgeTextGreen : styles.badgeTextRed]}>
              {settled ? 'Settled' : `Your share: ${formatAmount(myShare)}`}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  description: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
    marginRight: 8,
  },
  total: {
    fontSize: 15,
    fontWeight: '700',
    color: '#374151',
  },
  bottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  meta: {
    fontSize: 12,
    color: '#6b7280',
  },
  badge: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeGreen: {
    backgroundColor: '#dcfce7',
  },
  badgeRed: {
    backgroundColor: '#fee2e2',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  badgeTextGreen: {
    color: '#16a34a',
  },
  badgeTextRed: {
    color: '#dc2626',
  },
});
