import { useEffect, useState } from 'react';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import { simplifyDebts, Balance } from '@/lib/balances';

export interface FriendBalance {
  friendUid: string;
  friendName: string;
  friendPhone: string;
  netAmount: number; // positive = friend owes you, negative = you owe friend
}

export function useBalances() {
  const [balances, setBalances] = useState<FriendBalance[]>([]);
  const [simplified, setSimplified] = useState<Balance[]>([]);
  const [loading, setLoading] = useState(true);

  const uid = auth().currentUser?.uid;

  useEffect(() => {
    if (!uid) return;

    const unsub = firestore()
      .collection('balances')
      .doc(uid)
      .collection('friends')
      .onSnapshot(async (snap) => {
        const raw = snap.docs.map((d) => ({
          friendUid: d.id,
          netAmount: (d.data().netAmount as number) ?? 0,
          friendName: '',
          friendPhone: '',
        }));

        // Enrich with user names/phones
        const enriched = await Promise.all(
          raw.map(async (b) => {
            try {
              const userSnap = await firestore()
                .collection('users')
                .doc(b.friendUid)
                .get();
              const data = userSnap.data();
              return {
                ...b,
                friendName: (data?.name as string) ?? '',
                friendPhone: (data?.phone as string) ?? '',
              };
            } catch {
              return b;
            }
          }),
        );

        setBalances(enriched.filter((b) => Math.abs(b.netAmount) > 0.005));

        // Build simplified debts across the full graph
        const allDebts: Balance[] = enriched
          .filter((b) => b.netAmount < -0.005)
          .map((b) => ({
            fromUid: uid,
            toUid: b.friendUid,
            amount: Math.abs(b.netAmount),
          }));

        setSimplified(simplifyDebts(allDebts));
        setLoading(false);
      });

    return unsub;
  }, [uid]);

  return { balances, simplified, loading };
}
