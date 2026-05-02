import { useEffect, useState, useCallback } from 'react';
import firestore, { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readBankSms, hashSms, RawSms } from '@/lib/sms';
import { parseSmsWithClaude, ParsedTransaction } from '@/lib/claude';

export interface Transaction {
  id: string;
  uid: string;
  type: 'debit' | 'credit' | 'unknown';
  amount: number;
  merchant: string | null;
  date: FirebaseFirestoreTypes.Timestamp;
  rawSms: string;
  parsed: ParsedTransaction;
  splitId: string | null;
  syncedAt: FirebaseFirestoreTypes.Timestamp;
}

const LAST_SYNC_KEY = 'lastSmsSync';

export function useTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const uid = auth().currentUser?.uid;

  useEffect(() => {
    if (!uid) return;

    const unsub = firestore()
      .collection('transactions')
      .where('uid', '==', uid)
      .orderBy('date', 'desc')
      .onSnapshot((snap) => {
        const docs = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Transaction[];
        setTransactions(docs);
        setLoading(false);
      });

    return unsub;
  }, [uid]);

  const syncSms = useCallback(async () => {
    if (!uid || syncing) return;
    setSyncing(true);

    try {
      const smsList = await readBankSms();
      const lastSync = await AsyncStorage.getItem(LAST_SYNC_KEY);
      const lastSyncTime = lastSync ? parseInt(lastSync, 10) : 0;

      const newSms = smsList.filter((s) => s.date > lastSyncTime);
      if (newSms.length === 0) return;

      // Fetch already-seen hashes from Firestore to avoid re-parsing
      const seenSnap = await firestore()
        .collection('transactions')
        .where('uid', '==', uid)
        .select('id')
        .get();
      const seenIds = new Set(seenSnap.docs.map((d) => d.id));

      const batch = firestore().batch();
      let wrote = 0;

      for (const sms of newSms) {
        const hash = await hashSms(sms);
        if (seenIds.has(hash)) continue;

        let parsed: ParsedTransaction;
        try {
          parsed = await parseSmsWithClaude(sms.body);
        } catch {
          parsed = { type: 'unknown', amount: 0, currency: 'INR', merchant: null, account_last4: null, upi_ref: null, balance_after: null, date_in_sms: null, confidence: 'low' };
        }

        if (parsed.type === 'unknown') continue;

        const ref = firestore().collection('transactions').doc(hash);
        batch.set(ref, {
          uid,
          type: parsed.type,
          amount: parsed.amount,
          merchant: parsed.merchant,
          date: firestore.Timestamp.fromMillis(sms.date),
          rawSms: sms.body,
          parsed,
          splitId: null,
          syncedAt: firestore.FieldValue.serverTimestamp(),
        });
        wrote++;

        // Firestore batches are capped at 500 operations
        if (wrote % 499 === 0) {
          await batch.commit();
        }
      }

      if (wrote % 499 !== 0) await batch.commit();

      await AsyncStorage.setItem(LAST_SYNC_KEY, Date.now().toString());
    } finally {
      setSyncing(false);
    }
  }, [uid, syncing]);

  return { transactions, loading, syncing, syncSms };
}
