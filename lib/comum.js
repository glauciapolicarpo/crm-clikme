// Funções compartilhadas pelas rotas do Servidor ClikMe.
import { timingSafeEqual } from 'node:crypto';

export function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.CRM_ORIGEM || '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, x-crm-senha');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
}

export function iguais(recebida, certa) {
  const a = Buffer.from(String(recebida || ''));
  const b = Buffer.from(String(certa || ''));
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

// Confere a senha da equipe (CRM_SENHA). Devolve true se a resposta já foi enviada (erro).
export function barrarSemSenha(req, res) {
  const senha = process.env.CRM_SENHA || '';
  if (!senha) {
    res.status(503).json({ message: 'Servidor sem a variável CRM_SENHA. Configure na Vercel e faça um novo deploy.' });
    return true;
  }
  if (!iguais(req.headers['x-crm-senha'], senha)) {
    res.status(401).json({ message: 'Senha da equipe incorreta.' });
    return true;
  }
  return false;
}

// Banco Redis pela API REST da Upstash (Vercel Marketplace: Upstash Redis).
const redisUrl = () => (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const redisToken = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
export const temBanco = () => Boolean(redisUrl() && redisToken());

export async function redis(comandos) {
  const r = await fetch(redisUrl() + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + redisToken(), 'content-type': 'application/json' },
    body: JSON.stringify(comandos),
  });
  if (!r.ok) throw new Error('Banco Redis respondeu ' + r.status);
  return r.json();
}
