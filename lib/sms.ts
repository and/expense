import { Platform, PermissionsAndroid } from 'react-native';
import * as Crypto from 'expo-crypto';

export interface RawSms {
  id: string;
  address: string;
  body: string;
  date: number;
}

// DLT sender pattern used by Indian banks (e.g. VM-HDFCBK, AX-ICICIB)
const BANK_SENDER_PATTERN = /^[A-Z]{2}-[A-Z]{5,6}$/;

// Six months ago in ms
function sixMonthsAgo(): number {
  const d = new Date();
  d.setMonth(d.getMonth() - 6);
  return d.getTime();
}

export async function requestSmsPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.READ_SMS,
    {
      title: 'SMS Permission',
      message: 'Finance Tracker needs to read your SMS to auto-detect bank transactions.',
      buttonPositive: 'Allow',
      buttonNegative: 'Deny',
    },
  );
  return granted === PermissionsAndroid.RESULTS.GRANTED;
}

/**
 * Reads Android SMS inbox via the native SmsAndroid module (injected by the
 * expo-sms / react-native-get-sms-android community package).  Falls back to
 * an empty array on iOS or if the permission was denied.
 */
export async function readBankSms(): Promise<RawSms[]> {
  if (Platform.OS !== 'android') return [];

  const hasPermission = await requestSmsPermission();
  if (!hasPermission) return [];

  return new Promise((resolve) => {
    // react-native-get-sms-android is a common community package for this.
    // We access it via the global NativeModules bridge.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const SmsAndroid = require('react-native-get-sms-android').default;

    const filter = {
      box: 'inbox',
      minDate: sixMonthsAgo(),
      indexFrom: 0,
      maxCount: 1000,
    };

    SmsAndroid.list(
      JSON.stringify(filter),
      (fail: string) => {
        console.error('SMS read failed', fail);
        resolve([]);
      },
      (_count: number, smsList: string) => {
        const all: RawSms[] = JSON.parse(smsList);
        const filtered = all.filter((sms) =>
          BANK_SENDER_PATTERN.test((sms.address ?? '').trim().toUpperCase()),
        );
        resolve(filtered);
      },
    );
  });
}

export async function hashSms(sms: RawSms): Promise<string> {
  const raw = `${sms.date}::${sms.body}`;
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
}
