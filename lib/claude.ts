export interface ParsedTransaction {
  type: 'debit' | 'credit' | 'unknown';
  amount: number;
  currency: 'INR';
  merchant: string | null;
  account_last4: string | null;
  upi_ref: string | null;
  balance_after: number | null;
  date_in_sms: string | null;
  confidence: 'high' | 'medium' | 'low';
}

const PARSE_PROMPT = `Extract transaction details from this Indian bank/UPI SMS.
Return ONLY valid JSON, no markdown, no explanation.

Schema:
{
  "type": "debit" | "credit" | "unknown",
  "amount": number,
  "currency": "INR",
  "merchant": string | null,
  "account_last4": string | null,
  "upi_ref": string | null,
  "balance_after": number | null,
  "date_in_sms": string | null,
  "confidence": "high" | "medium" | "low"
}

If not a transaction SMS, return: { "type": "unknown", "confidence": "low" }

SMS: {{SMS_BODY}}`;

/**
 * Calls the Claude API via an Expo API route (server-side) to keep the
 * ANTHROPIC_API_KEY off the client bundle.
 */
export async function parseSmsWithClaude(
  smsBody: string,
): Promise<ParsedTransaction> {
  const response = await fetch('/api/parse-sms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ smsBody }),
  });

  if (!response.ok) {
    throw new Error(`parse-sms API error: ${response.status}`);
  }

  return response.json() as Promise<ParsedTransaction>;
}

// Exported so the Expo API route can reuse the prompt template.
export { PARSE_PROMPT };
