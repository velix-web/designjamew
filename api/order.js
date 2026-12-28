// Webhook disimpan di Vercel: Settings > Environment Variables > DISCORD_WEBHOOK
const RANGE = { 'Mainworld / Hangout': [10000, 250000], 'BFG / Storage': [7000, 50000], 'Pixel Art': [10000, 150000], Casino: [7000, 100000], 'Vend Shop': [7000, 75000], Custom: [10000, 250000] };
// Parkour: 10-50 stage, harga lama + 1,5x harga lama tiap 10 stage
const STAGES = Array.from({ length: 5 }, (_, i) => Math.round(7000 * 2.5 ** i));
const FIELDS = ['Nama', 'Discord', 'Layanan', 'Ukuran', 'Teks', 'Warna', 'Deadline'];

function image(url) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(url || '');
  const buf = m && Buffer.from(m[1], 'base64');
  return buf && buf.length < 1.5e6 && buf[0] === 0xff && buf[1] === 0xd8 ? new Blob([buf], { type: 'image/jpeg' }) : null;
}

// ponytail: tanpa rate limit; tambah kalau mulai kena spam
module.exports = async (req, res) => {
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== 'POST') return fail(405, 'Metode salah');
  const d = req.body || {};
  const range = RANGE[d.Layanan];
  const budget = Number(d.Budget);
  const stage = d.Layanan === 'Parkour' ? (STAGES.indexOf(budget) + 1) * 10 : 0;
  const valid = stage || (range && Number.isInteger(budget) && budget >= range[0] && budget <= range[1]);
  if (!valid) return fail(400, 'Budget atau jenis tidak valid');
  if (!FIELDS.every(k => typeof d[k] === 'string' && d[k].trim() && d[k].length <= 200)) return fail(400, 'Isian belum lengkap');
  const proof = image(d.bukti);
  if (!proof) return fail(400, 'Bukti bayar harus gambar');
  if (!process.env.DISCORD_WEBHOOK) return fail(500, 'Server belum disetel');

  const content = ['**ORDER BARU** (cek mutasi sebelum dikerjakan)', ...FIELDS.map(k => `> ${k}: ${d[k].trim()}`),
    ...(stage ? [`> Stage: ${stage}`] : []),
    `> Budget: Rp${budget.toLocaleString('id-ID')}`, `> DP 50%: Rp${Math.ceil(budget / 2).toLocaleString('id-ID')}`].join('\n').slice(0, 2000);
  const form = new FormData();
  form.append('payload_json', JSON.stringify({ content, allowed_mentions: { parse: [] } }));
  form.append('files[0]', proof, 'bukti.jpg');
  const ref = image(d.ref);
  if (ref) form.append('files[1]', ref, 'referensi.jpg');
  try {
    const r = await fetch(process.env.DISCORD_WEBHOOK, { method: 'POST', body: form });
    if (!r.ok) return fail(502, 'Discord menolak, coba lagi');
  } catch {
    return fail(502, 'Gagal mengirim, coba lagi');
  }
  res.status(200).json({ ok: true });
};
