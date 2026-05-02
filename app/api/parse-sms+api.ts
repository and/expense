import { PARSE_PROMPT } from '@/lib/claude';

export async function POST(request: Request): Promise<Response> {
  const { smsBody } = await request.json() as { smsBody: string };

  if (!smsBody || typeof smsBody !== 'string') {
    return new Response(JSON.stringify({ error: 'smsBody required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const prompt = PARSE_PROMPT.replace('{{SMS_BODY}}', smsBody);

  const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!anthropicRes.ok) {
    const err = await anthropicRes.text();
    return new Response(JSON.stringify({ error: err }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const data = await anthropicRes.json() as {
    content: Array<{ type: string; text: string }>;
  };

  const text = data.content.find((c) => c.type === 'text')?.text ?? '{}';

  try {
    const parsed = JSON.parse(text);
    return new Response(JSON.stringify(parsed), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(
      JSON.stringify({ type: 'unknown', confidence: 'low' }),
      { headers: { 'Content-Type': 'application/json' } },
    );
  }
}
