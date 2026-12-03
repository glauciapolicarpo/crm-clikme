// Recebe os webhooks da dispara.dev (mesmo formato da WhatsApp Cloud API da Meta),
// transforma em eventos simples e guarda no Redis para o CRM buscar.
// Cadastre no painel da dispara.dev: https://SEU-PROJETO.vercel.app/api/dispara-webhook?token=DISPARA_WEBHOOK_TOKEN
import { iguais, temBanco, redis } from '../lib/comum.js';

const CHAVE = 'clikme:dispara:eventos';
const LIMITE = 5000;

function texto(m) {
  if (!m) return '';
  if (m.text?.body) return m.text.body;
  if (m.interactive?.button_reply?.title) return m.interactive.button_reply.title;
  if (m.interactive?.list_reply?.title) return m.interactive.list_reply.title;
  if (m.button?.text) return m.button.text;
  if (m.image) return m.image.caption ? '[imagem] ' + m.image.caption : '[imagem]';
  if (m.video) return m.video.caption ? '[vídeo] ' + m.video.caption : '[vídeo]';
  if (m.document) return '[documento] ' + (m.document.filename || m.document.caption || '');
  if (m.audio) return '[áudio]';
  if (m.sticker) return '[figurinha]';
  if (m.location) return '[localização]';
  if (m.contacts) return '[contato]';
  if (m.template?.name) return '[template ' + m.template.name + ']';
  if (m.type === 'media_placeholder') return '[mídia]';
  return m.type ? '[' + m.type + ']' : '';
}

export function eventosDo(corpo, agora = Date.now()) {
  const out = [];
  let seq = 0;
  const push = (e) => out.push({ r: agora + seq++ / 1000, ...e });
  for (const entry of corpo?.entry || []) {
    for (const ch of entry.changes || []) {
      const v = ch.value || {};
      const empresa = v.metadata?.display_phone_number || '';
      const nomes = Object.fromEntries((v.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']));
      if (ch.field === 'messages') {
        for (const m of v.messages || []) {
          push({ tipo: 'msg', de: 'ele', num: m.from, nome: nomes[m.from] || '', wid: m.id, t: +m.timestamp || 0, txt: texto(m), midia: m.image?.id || m.audio?.id || m.video?.id || m.document?.id || '' });
        }
        for (const s of v.statuses || []) {
          push({ tipo: 'status', wid: s.id, status: s.status, num: s.recipient_id, t: +s.timestamp || 0, erro: s.errors?.[0]?.message || s.errors?.[0]?.title || '' });
        }
      } else if (ch.field === 'smb_message_echoes') {
        for (const m of v.message_echoes || []) {
          push({ tipo: 'msg', de: 'eu', num: m.to, wid: m.id, t: +m.timestamp || 0, txt: texto(m), app: true });
        }
      } else if (ch.field === 'history') {
        for (const h of v.history || []) {
          if (h.errors?.length) { push({ tipo: 'aviso', txt: 'A empresa não compartilhou o histórico do app (código ' + (h.errors[0].code || '') + ').' }); continue; }
          for (const th of h.threads || []) {
            const num = th.id || th.context?.wa_id || '';
            for (const m of th.messages || []) {
              push({ tipo: 'msg', de: m.from && m.from === empresa ? 'eu' : 'ele', num, wid: m.id, t: +m.timestamp || 0, txt: texto(m), historico: true });
            }
          }
          if (h.metadata?.progress === 100) push({ tipo: 'aviso', txt: 'Histórico do WhatsApp sincronizado.' });
        }
      } else if (ch.field === 'smb_app_state_sync') {
        for (const s of v.state_sync || []) {
          if (s.type === 'contact' && s.contact?.phone_number) {
            push({ tipo: 'contato', acao: s.action, num: s.contact.phone_number, nome: s.contact.full_name || s.contact.first_name || '' });
          }
        }
      }
    }
  }
  return out;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).json({ ok: true });
  const token = process.env.DISPARA_WEBHOOK_TOKEN || '';
  if (!token || !iguais(req.query.token, token)) return res.status(401).json({ message: 'Token do webhook inválido.' });
  if (!temBanco()) return res.status(503).json({ message: 'Sem banco Redis configurado (Upstash Redis na Vercel).' });
  const eventos = eventosDo(req.body);
  if (eventos.length) {
    try {
      await redis([
        ['LPUSH', CHAVE, ...eventos.map((e) => JSON.stringify(e))],
        ['LTRIM', CHAVE, '0', String(LIMITE - 1)],
      ]);
    } catch (e) {
      return res.status(500).json({ message: 'Não foi possível guardar os eventos.' });
    }
  }
  return res.status(200).json({ ok: true, eventos: eventos.length });
}
