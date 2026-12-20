export type Model = { url: string; model: string; key?: string };
export async function complete(model: Model, prompt: string, signal: AbortSignal) {
  const response = await fetch(model.url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(model.key ? { authorization: 'Bearer ' + model.key } : {}),
    },
    body: JSON.stringify({ model: model.model, messages: [{ role: 'user', content: prompt }], stream: false }),
    redirect: 'error', signal,
  });
  if (!response.ok) throw new Error('模型不可用');
  const data = await response.json() as {
    choices?: { message?: { content?: string } }[]; usage?: { total_tokens?: number }
  };
  const text = data.choices?.[0]?.message?.content;
  const tokens = data.usage?.total_tokens;
  if (typeof text !== 'string' || !text.trim() || text.length > 12000) throw new Error('模型未返回正文');
  return { text: text.trim(), ...(tokens !== undefined && Number.isSafeInteger(tokens) && tokens >= 0 ? { tokens } : {}) };
}
