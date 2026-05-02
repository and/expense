import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import * as Contacts from 'expo-contacts';
import { createSplit, Participant } from '@/hooks/useSplits';
import { PhoneInput } from '@/components/PhoneInput';
import { normalizePhone } from '@/lib/balances';

type SplitMode = 'equal' | 'custom' | 'percentage';

interface ParticipantDraft {
  phone: string;
  name: string;
  share: number;
}

export default function NewSplitScreen() {
  const { txnId } = useLocalSearchParams<{ txnId?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const uid = auth().currentUser?.uid ?? '';

  const [description, setDescription] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [mode, setMode] = useState<SplitMode>('equal');
  const [participants, setParticipants] = useState<ParticipantDraft[]>([
    { phone: '', name: '', share: 0 },
  ]);
  const [saving, setSaving] = useState(false);

  const total = parseFloat(totalAmount) || 0;

  function computedShares(): number[] {
    const n = participants.length + 1; // +1 for self
    if (mode === 'equal') {
      const each = Math.round((total / n) * 100) / 100;
      return participants.map(() => each);
    }
    return participants.map((p) =>
      mode === 'percentage'
        ? Math.round((p.share / 100) * total * 100) / 100
        : p.share,
    );
  }

  async function pickFromContacts(idx: number) {
    const { status } = await Contacts.requestPermissionsAsync();
    if (status !== 'granted') return;

    const { data } = await Contacts.getContactsAsync({
      fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
    });

    if (!data.length) return;

    // For simplicity just pick first contact with a phone number
    Alert.alert('Pick Contact', 'Feature: show contact list picker', [
      { text: 'OK' },
    ]);
  }

  function updateParticipant(idx: number, field: keyof ParticipantDraft, value: string | number) {
    setParticipants((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [field]: value } : p)),
    );
  }

  function addParticipant() {
    setParticipants((prev) => [...prev, { phone: '', name: '', share: 0 }]);
  }

  function removeParticipant(idx: number) {
    setParticipants((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSave() {
    if (!description.trim()) {
      Alert.alert('Missing description', 'Please enter a description.');
      return;
    }
    if (total <= 0) {
      Alert.alert('Invalid amount', 'Please enter the total amount.');
      return;
    }

    const shares = computedShares();
    const myShare = total - shares.reduce((a, b) => a + b, 0);

    setSaving(true);
    try {
      // Resolve participant UIDs by phone
      const resolvedParticipants: Participant[] = await Promise.all(
        participants.map(async (p, idx) => {
          const normalizedPhone = normalizePhone(p.phone);
          const snap = await firestore()
            .collection('users')
            .where('phone', '==', normalizedPhone)
            .limit(1)
            .get();

          const friendUid = snap.empty ? null : snap.docs[0].id;

          return {
            uid: friendUid,
            phone: normalizedPhone,
            name: p.name || snap.docs[0]?.data()?.name || normalizedPhone,
            share: shares[idx],
            settled: false,
            settledAt: null,
          };
        }),
      );

      // Add self as participant
      const myDoc = await firestore().collection('users').doc(uid).get();
      const selfParticipant: Participant = {
        uid,
        phone: myDoc.data()?.phone ?? '',
        name: myDoc.data()?.name ?? 'You',
        share: myShare,
        settled: true,
        settledAt: firestore.Timestamp.now(),
      };

      const splitId = await createSplit({
        createdBy: uid,
        description: description.trim(),
        totalAmount: total,
        date: firestore.Timestamp.now(),
        participants: [selfParticipant, ...resolvedParticipants],
      });

      // If created from a transaction, link them
      if (txnId) {
        await firestore().collection('transactions').doc(txnId).update({ splitId });
      }

      // Send SMS invite to participants not on the app
      for (const p of resolvedParticipants) {
        if (!p.uid) {
          // They're not on the app — send SMS invite
          try {
            const { sendSMSAsync } = await import('expo-sms');
            await sendSMSAsync(
              [p.phone],
              `Hi! ${selfParticipant.name} added you to a split "${description}" for ₹${p.share.toFixed(2)} on Finance Tracker. Download the app: https://financetracker.app/invite/${splitId}`,
            );
          } catch {
            // SMS sending is optional, don't block
          }
        }
      }

      router.replace(`/split/${splitId}`);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Error saving split';
      Alert.alert('Error', message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.navBar}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.navBack}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.navTitle}>New Split</Text>
          <TouchableOpacity onPress={handleSave} disabled={saving}>
            {saving ? (
              <ActivityIndicator size="small" color="#2563eb" />
            ) : (
              <Text style={styles.navSave}>Save</Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.section}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={styles.input}
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. Dinner at Zomato"
              placeholderTextColor="#9ca3af"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Total Amount (₹)</Text>
            <TextInput
              style={styles.input}
              value={totalAmount}
              onChangeText={setTotalAmount}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor="#9ca3af"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Split Mode</Text>
            <View style={styles.modeRow}>
              {(['equal', 'custom', 'percentage'] as SplitMode[]).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.modeBtn, mode === m && styles.modeBtnActive]}
                  onPress={() => setMode(m)}
                >
                  <Text style={[styles.modeBtnText, mode === m && styles.modeBtnTextActive]}>
                    {m.charAt(0).toUpperCase() + m.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Participants</Text>
            {participants.map((p, idx) => (
              <View key={idx} style={styles.participantRow}>
                <View style={styles.participantPhone}>
                  <PhoneInput
                    value={p.phone}
                    onChangeText={(v) => updateParticipant(idx, 'phone', v)}
                    placeholder="Phone"
                  />
                </View>
                {mode !== 'equal' && (
                  <TextInput
                    style={styles.shareInput}
                    value={p.share ? String(p.share) : ''}
                    onChangeText={(v) => updateParticipant(idx, 'share', parseFloat(v) || 0)}
                    keyboardType="decimal-pad"
                    placeholder={mode === 'percentage' ? '%' : '₹'}
                    placeholderTextColor="#9ca3af"
                  />
                )}
                {participants.length > 1 && (
                  <TouchableOpacity
                    onPress={() => removeParticipant(idx)}
                    style={styles.removeBtn}
                  >
                    <Text style={styles.removeBtnText}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <TouchableOpacity style={styles.addParticipantBtn} onPress={addParticipant}>
              <Text style={styles.addParticipantText}>+ Add participant</Text>
            </TouchableOpacity>
          </View>

          {mode === 'equal' && total > 0 && (
            <View style={styles.preview}>
              <Text style={styles.previewText}>
                Each person pays ₹{(total / (participants.length + 1)).toFixed(2)}
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#f9fafb' },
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
  navBack: { fontSize: 15, color: '#6b7280' },
  navTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  navSave: { fontSize: 15, fontWeight: '700', color: '#2563eb' },
  scroll: { flex: 1 },
  section: {
    backgroundColor: '#fff',
    padding: 16,
    marginTop: 12,
    gap: 8,
  },
  label: { fontSize: 13, fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
    backgroundColor: '#f9fafb',
  },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  modeBtnActive: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  modeBtnText: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
  modeBtnTextActive: { color: '#2563eb' },
  participantRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  participantPhone: { flex: 1 },
  shareInput: {
    width: 64,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 12,
    fontSize: 15,
    color: '#111827',
    textAlign: 'center',
    backgroundColor: '#f9fafb',
  },
  removeBtn: { padding: 8 },
  removeBtnText: { fontSize: 16, color: '#9ca3af' },
  addParticipantBtn: {
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    borderStyle: 'dashed',
  },
  addParticipantText: { fontSize: 14, fontWeight: '600', color: '#2563eb' },
  preview: {
    margin: 16,
    padding: 14,
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    alignItems: 'center',
  },
  previewText: { fontSize: 14, fontWeight: '600', color: '#1d4ed8' },
});
