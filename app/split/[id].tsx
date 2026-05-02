import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import { Split, settleSplit } from '@/hooks/useSplits';

function formatAmount(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export default function SplitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const uid = auth().currentUser?.uid;

  const [split, setSplit] = useState<Split | null>(null);
  const [loading, setLoading] = useState(true);
  const [settling, setSettling] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    const unsub = firestore()
      .collection('splits')
      .doc(id)
      .onSnapshot((snap) => {
        if (snap.exists) {
          setSplit({ id: snap.id, ...snap.data() } as Split);
        }
        setLoading(false);
      });

    return unsub;
  }, [id]);

  async function handleSettle(phone: string, name: string) {
    Alert.alert('Settle up', `Mark ${name} as settled?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Settle',
        onPress: async () => {
          setSettling(phone);
          try {
            await settleSplit(id, phone);
          } catch (e: unknown) {
            const message = e instanceof Error ? e.message : 'Error';
            Alert.alert('Error', message);
          } finally {
            setSettling(null);
          }
        },
      },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!split) {
    return (
      <View style={styles.centered}>
        <Text style={styles.notFound}>Split not found.</Text>
      </View>
    );
  }

  const isCreator = split.createdBy === uid;
  const date = split.date.toDate().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.navBar}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.navBack}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>Split Detail</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={styles.hero}>
          <Text style={styles.heroDesc}>{split.description}</Text>
          <Text style={styles.heroAmount}>{formatAmount(split.totalAmount)}</Text>
          <Text style={styles.heroDate}>{date}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Participants</Text>
          {split.participants.map((p, idx) => (
            <View key={idx} style={styles.participantRow}>
              <View style={styles.participantInfo}>
                <Text style={styles.participantName}>
                  {p.name || p.phone}
                  {p.uid === uid ? ' (You)' : ''}
                </Text>
                <Text style={styles.participantPhone}>{p.phone}</Text>
              </View>
              <View style={styles.participantRight}>
                <Text style={styles.participantShare}>{formatAmount(p.share)}</Text>
                {p.settled ? (
                  <Text style={styles.settledBadge}>✓ Settled</Text>
                ) : isCreator && p.uid !== uid ? (
                  <TouchableOpacity
                    style={styles.settleBtn}
                    onPress={() => handleSettle(p.phone, p.name || p.phone)}
                    disabled={settling === p.phone}
                  >
                    {settling === p.phone ? (
                      <ActivityIndicator size="small" color="#2563eb" />
                    ) : (
                      <Text style={styles.settleBtnText}>Settle</Text>
                    )}
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.pendingBadge}>Pending</Text>
                )}
              </View>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total</Text>
            <Text style={styles.summaryValue}>{formatAmount(split.totalAmount)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Settled</Text>
            <Text style={[styles.summaryValue, { color: '#16a34a' }]}>
              {formatAmount(
                split.participants
                  .filter((p) => p.settled)
                  .reduce((s, p) => s + p.share, 0),
              )}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Remaining</Text>
            <Text style={[styles.summaryValue, { color: '#dc2626' }]}>
              {formatAmount(
                split.participants
                  .filter((p) => !p.settled)
                  .reduce((s, p) => s + p.share, 0),
              )}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notFound: { fontSize: 16, color: '#6b7280' },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  navBack: { fontSize: 15, color: '#2563eb', fontWeight: '600' },
  navTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  hero: {
    backgroundColor: '#fff',
    padding: 24,
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  heroDesc: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 8, textAlign: 'center' },
  heroAmount: { fontSize: 32, fontWeight: '900', color: '#1d4ed8', marginBottom: 4 },
  heroDate: { fontSize: 13, color: '#6b7280' },
  section: { backgroundColor: '#fff', marginTop: 12, paddingHorizontal: 16, paddingVertical: 8 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingVertical: 8,
  },
  participantRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e7eb',
  },
  participantInfo: { flex: 1 },
  participantName: { fontSize: 15, fontWeight: '600', color: '#111827' },
  participantPhone: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  participantRight: { alignItems: 'flex-end', gap: 4 },
  participantShare: { fontSize: 15, fontWeight: '700', color: '#374151' },
  settledBadge: { fontSize: 12, color: '#16a34a', fontWeight: '600' },
  pendingBadge: { fontSize: 12, color: '#f59e0b', fontWeight: '600' },
  settleBtn: {
    borderWidth: 1,
    borderColor: '#2563eb',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  settleBtnText: { fontSize: 12, color: '#2563eb', fontWeight: '600' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e7eb',
  },
  summaryLabel: { fontSize: 14, color: '#6b7280' },
  summaryValue: { fontSize: 14, fontWeight: '700', color: '#111827' },
});
