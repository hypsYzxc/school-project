// Cloudflare Worker: принимает результат теста «Правда или фейк?» и отправляет в Telegram.
// Секреты (Settings → Variables and Secrets): TG_TOKEN, TG_CHAT, ALLOWED_ORIGIN (адрес сайта, например https://mysite.pages.dev)
export default {
  async fetch(req, env) {
    const origin = env.ALLOWED_ORIGIN || '*';
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    const reply = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return reply({ ok: false }, 405);
    if (env.ALLOWED_ORIGIN && req.headers.get('Origin') !== env.ALLOWED_ORIGIN) return reply({ ok: false }, 403);

    let d;
    try { d = await req.json(); } catch { return reply({ ok: false }, 400); }

    const total = Number(d.total);
    const score = Number(d.score);
    const answers = Array.isArray(d.answers) ? d.answers.slice(0, 30).map(Boolean) : [];
    if (!Number.isInteger(total) || total < 1 || total > 30 || !Number.isInteger(score) || score < 0 || score > total) {
      return reply({ ok: false }, 400);
    }

    const line = answers.map((a, i) => `${i + 1}${a ? '✅' : '❌'}`).join(' ');
    const text = `Новый результат теста «Правда или фейк?»\nРезультат: ${score} из ${total}\n${line}`;

    if (!env.TG_TOKEN || !env.TG_CHAT) return reply({ ok: false }, 500);
    const r = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TG_CHAT, text }),
    });
    return reply({ ok: r.ok }, r.ok ? 200 : 502);
  },
};
