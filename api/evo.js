// Servidor ClikMe: repassa os pedidos do CRM para a Evolution API.
// A URL e a API key ficam só nas variáveis de ambiente da Vercel e nunca vão para o navegador.
// Variáveis: EVOLUTION_URL, EVOLUTION_API_KEY, CRM_SENHA (senha da equipe) e, opcional, CRM_ORIGEM.
import { timingSafeEqual } from 'node:crypto';

const ROTAS = /^\/(instance|message|webhook|chat|group)\/[A-Za-z0-9_\-./?=&%]*$/;

function senhaConfere(recebida, certa) {
  const a = Buffer.from(String(recebida || ''));
  const b = Buffer.from(String(certa || ''));
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.CRM_ORIGEM || '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, x-crm-senha');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const base = (process.env.EVOLUTION_URL || '').replace(/\/$/, '');
  const chave = process.env.EVOLUTION_API_KEY || '';
  const senha = process.env.CRM_SENHA || '';
  const path = String(req.query.path || '');

  if (!path) {
    return res.status(200).json({ ok: true, configurado: Boolean(base && chave && senha) });
  }
  if (!base || !chave || !senha) {
    return res.status(503).json({ message: 'Servidor sem configuração. Defina EVOLUTION_URL, EVOLUTION_API_KEY e CRM_SENHA nas variáveis de ambiente da Vercel.' });
  }
  if (!senhaConfere(req.headers['x-crm-senha'], senha)) {
    return res.status(401).json({ message: 'Senha da equipe incorreta.' });
  }
  if (!ROTAS.test(path) || path.includes('..')) {
    return res.status(400).json({ message: 'Rota não permitida.' });
  }
  try {
    const temCorpo = !['GET', 'HEAD', 'DELETE'].includes(req.method);
    const r = await fetch(base + path, {
      method: req.method,
      headers: { apikey: chave, 'content-type': 'application/json' },
      body: temCorpo ? JSON.stringify(req.body || {}) : undefined,
    });
    const texto = await r.text();
    res.status(r.status);
    res.setHeader('content-type', r.headers.get('content-type') || 'application/json');
    return res.send(texto);
  } catch (e) {
    return res.status(502).json({ message: 'Não foi possível falar com a Evolution API. Confira EVOLUTION_URL e se o servidor está no ar.' });
  }
}
