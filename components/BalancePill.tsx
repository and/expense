import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface Props {
  name: string;
  amount: number; // positive = they owe you, negative = you owe them
}

function formatAmount(amount: number): string {
  return `₹${Math.abs(amount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function BalancePill({ name, amount }: Props) {
  const owes = amount > 0;
  const color = owes ? '#16a34a' : '#dc2626';
  const bg = owes ? '#dcfce7' : '#fee2e2';
  const label = owes
    ? `${name} owes you ${formatAmount(amount)}`
    : `You owe ${name} ${formatAmount(amount)}`;

  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
  },
});
