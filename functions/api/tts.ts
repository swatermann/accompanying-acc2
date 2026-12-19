import { CORS_HEADERS, jsonRes, type Env } from './_lib/env';

export const onRequestGet: PagesFunction<Env> = async ({ request }) => {
  const url = new URL(request.url);
  const text = (url.searchParams.get('text') || '').trim().slice(0, 300);
  const rawLang = (url.searchParams.get('lang') || 'de').trim();
  const targetLang = rawLang.toLowerCase().startsWith('zh') ? 'zh-CN' : 'de';
  if (!text) {
    return jsonRes({ error: 'Empty text' }, 400);
  }

  const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${encodeURIComponent(targetLang)}&client=tw-ob`;
  try {
    const audioRes = await fetch(ttsUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Referer: 'https://translate.google.com/',
      },
      cf: { cacheTtl: 86400, cacheEverything: true },
    });
    if (!audioRes.ok) {
      return new Response('TTS upstream error', { status: 502, headers: CORS_HEADERS });
    }
    return new Response(audioRes.body, {
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    return new Response('TTS fetch failed', { status: 500, headers: CORS_HEADERS });
  }
};
