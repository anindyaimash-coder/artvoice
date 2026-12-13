export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const targetEmail = process.env.SUPPORT_EMAIL || 'anindyaimash@gmail.com';
  const resendApiKey = process.env.RESEND_API_KEY;
  const formspreeEndpoint = process.env.FORMSPREE_ENDPOINT;

  const subject = body.subject || '[BUG ARTVOICE] Laporan Kendala';
  const category = body.category || '-';
  const sender = body.sender || 'Pengguna ArtVoice (Anonim)';
  const desc = body.desc || '-';
  const activeView = body.activeView || '-';
  const screenInfo = body.screenInfo || '-';
  const ua = body.ua || '-';
  const timestamp = body.timestamp || new Date().toISOString();

  // 1. Jalur Utama: Resend API (anti-blokir Cloudflare, 100% privat di server Vercel)
  if (resendApiKey) {
    try {
      const fromAddress = process.env.RESEND_FROM || 'ArtVoice Support <onboarding@resend.dev>';
      const textBody = [
        `Kategori: ${category}`,
        `Pelapor: ${sender}`,
        `Halaman Aktif: ${activeView}`,
        `Perangkat/Layar: ${screenInfo}`,
        `Browser: ${ua}`,
        `Waktu: ${timestamp}`,
        '',
        'Detail Kendala:',
        desc
      ].join('\n');

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [targetEmail],
          subject,
          text: textBody
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return res.status(502).json({ ok: false, provider: 'resend', status: response.status, data });
      }
      return res.status(200).json({ ok: true, provider: 'resend', id: data.id || null });
    } catch (err) {
      return res.status(502).json({ ok: false, provider: 'resend', error: err.message });
    }
  }

  // 2. Jalur Alternatif: Formspree (jika FORMSPREE_ENDPOINT diset di Vercel Env)
  if (formspreeEndpoint) {
    try {
      const response = await fetch(formspreeEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          _subject: subject,
          Kategori: category,
          Pelapor: sender,
          Detail_Kendala: desc,
          Halaman_Aktif: activeView,
          Perangkat_Layar: screenInfo,
          Browser: ua,
          Waktu: timestamp
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return res.status(502).json({ ok: false, provider: 'formspree', status: response.status, data });
      }
      return res.status(200).json({ ok: true, provider: 'formspree', data });
    } catch (err) {
      return res.status(502).json({ ok: false, provider: 'formspree', error: err.message });
    }
  }

  // Belum ada RESEND_API_KEY / FORMSPREE_ENDPOINT di Vercel Environment Variables
  return res.status(503).json({
    ok: false,
    configured: false,
    error: 'Email provider not configured. Add RESEND_API_KEY in Vercel Environment Variables.'
  });
}
