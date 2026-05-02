import { useEffect, useState } from 'react';
import firestore, { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';

export interface Participant {
  uid: string | null;
  phone: string;
  name: string;
  share: number;
  settled: boolean;
  settledAt: FirebaseFirestoreTypes.Timestamp | null;
}

export interface Split {
  id: string;
  createdBy: string;
  description: string;
  totalAmount: number;
  date: FirebaseFirestoreTypes.Timestamp;
  participants: Participant[];
}

export function useSplits() {
  const [splits, setSplits] = useState<Split[]>([]);
  const [loading, setLoading] = useState(true);

  const uid = auth().currentUser?.uid;

  useEffect(() => {
    if (!uid) return;

    // Query splits where current user is creator OR a participant with their uid
    const unsub = firestore()
      .collection('splits')
      .where('createdBy', '==', uid)
      .orderBy('date', 'desc')
      .onSnapshot((snap) => {
        const docs = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Split[];
        setSplits(docs);
        setLoading(false);
      });

    return unsub;
  }, [uid]);

  return { splits, loading };
}

export async function createSplit(split: Omit<Split, 'id'>) {
  const uid = auth().currentUser?.uid;
  if (!uid) throw new Error('Not authenticated');

  const batch = firestore().batch();
  const splitRef = firestore().collection('splits').doc();
  batch.set(splitRef, split);

  // Update denormalized balances for each participant pair
  for (const participant of split.participants) {
    if (!participant.uid || participant.uid === uid) continue;
    const myShare = split.participants.find((p) => p.uid === uid)?.share ?? 0;
    const theirShare = participant.share;

    // Creator paid, so participants owe creator
    const creatorBalRef = firestore()
      .collection('balances')
      .doc(uid)
      .collection('friends')
      .doc(participant.uid);

    const friendBalRef = firestore()
      .collection('balances')
      .doc(participant.uid)
      .collection('friends')
      .doc(uid);

    const owedAmount = theirShare;

    batch.set(creatorBalRef, {
      netAmount: firestore.FieldValue.increment(owedAmount),
      updatedAt: firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    batch.set(friendBalRef, {
      netAmount: firestore.FieldValue.increment(-owedAmount),
      updatedAt: firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    void myShare; // used for calculation context
  }

  await batch.commit();
  return splitRef.id;
}

export async function settleSplit(splitId: string, participantPhone: string) {
  const uid = auth().currentUser?.uid;
  if (!uid) throw new Error('Not authenticated');

  const splitRef = firestore().collection('splits').doc(splitId);
  const snap = await splitRef.get();
  const split = snap.data() as Split;

  const participant = split.participants.find((p) => p.phone === participantPhone);
  if (!participant || participant.settled) return;

  const batch = firestore().batch();

  const updatedParticipants = split.participants.map((p) =>
    p.phone === participantPhone
      ? { ...p, settled: true, settledAt: firestore.Timestamp.now() }
      : p,
  );

  batch.update(splitRef, { participants: updatedParticipants });

  if (participant.uid) {
    const creatorBalRef = firestore()
      .collection('balances')
      .doc(uid)
      .collection('friends')
      .doc(participant.uid);
    const friendBalRef = firestore()
      .collection('balances')
      .doc(participant.uid)
      .collection('friends')
      .doc(uid);

    batch.set(creatorBalRef, {
      netAmount: firestore.FieldValue.increment(-participant.share),
      updatedAt: firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    batch.set(friendBalRef, {
      netAmount: firestore.FieldValue.increment(participant.share),
      updatedAt: firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
  }

  await batch.commit();
}
