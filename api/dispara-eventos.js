// O CRM busca aqui as mensagens e status que chegaram pelo webhook da dispara.dev.
// GET /api/dispara-eventos?desde=<carimbo r do último evento lido>
import { cors, barrarSemSenha, temBanco, redis } from '../lib/comum.js';

const CHAVE = 'clikme:dispara:eventos';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (barrarSemSenha(req, res)) return;
  if (!temBanco()) return res.status(200).json({ banco: false, eventos: [] });
  const desde = Number(req.query.desde || 0);
  try {
    const [r] = await redis([['LRANGE', CHAVE, '0', '1999']]);
    const eventos = (r?.result || [])
      .map((s) => { try { return JSON.parse(s); } catch { return null; } })
      .filter((e) => e && e.r > desde)
      .reverse();
    return res.status(200).json({ banco: true, eventos });
  } catch (e) {
    return res.status(500).json({ message: 'Não foi possível ler os eventos.' });
  }
}
