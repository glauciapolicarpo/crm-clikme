// Servidor ClikMe: repassa os pedidos do CRM para a API oficial do WhatsApp da dispara.dev.
// A chave fica só na variável de ambiente DISPARA_KEY e nunca vai para o navegador.
import { cors, barrarSemSenha } from '../lib/comum.js';

const BASE = 'https://api.dispara.dev/v1';
// Só as rotas documentadas: mensagens, mídia, templates, sincronização e dados de mídia.
const ROTAS = [
  /^\/\d+\/messages$/,
  /^\/\d+\/media$/,
  /^\/\d+\/message_templates(\?[A-Za-z0-9_=&%.-]*)?$/,
  /^\/\d+\/smb_app_data$/,
  /^\/\d+$/,
];

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const chave = process.env.DISPARA_KEY || '';
  const path = String(req.query.path || '');
  if (!path) {
    return res.status(200).json({ ok: true, configurado: Boolean(chave && process.env.CRM_SENHA) });
  }
  if (barrarSemSenha(req, res)) return;
  if (!chave) {
    return res.status(503).json({ message: 'Servidor sem a variável DISPARA_KEY. Crie a chave no painel da dispara.dev, salve na Vercel e faça um novo deploy.' });
  }
  if (path.includes('..') || !ROTAS.some((r) => r.test(path))) {
    return res.status(400).json({ message: 'Rota não permitida.' });
  }
  try {
    const temCorpo = !['GET', 'HEAD', 'DELETE'].includes(req.method);
    const r = await fetch(BASE + path, {
      method: req.method,
      headers: { Authorization: 'Bearer ' + chave, 'content-type': 'application/json' },
      body: temCorpo ? JSON.stringify(req.body || {}) : undefined,
    });
    const texto = await r.text();
    res.status(r.status);
    res.setHeader('content-type', r.headers.get('content-type') || 'application/json');
    return res.send(texto);
  } catch (e) {
    return res.status(502).json({ message: 'Não foi possível falar com a dispara.dev agora. Tente de novo em instantes.' });
  }
}
