# CRM ClikMe

CRM da ClikMe com funil em Kanban, atendimento e disparos no WhatsApp pela Evolution API, agente de IA, agendamentos, reuniões no Google Meet, portfólio, prospecção (Maps, LinkedIn e Instagram) e e-mail pelo Gmail. Visual do design system ClikMe Web, nos temas noite e marfim.

O guia completo de replicação e o histórico de versões ficam no rodapé do próprio CRM, na sanfona "Como replicar este CRM".

## O que tem aqui

| Arquivo | Para que serve |
|---|---|
| `index.html` | O CRM inteiro, num único arquivo (HTML, CSS e JavaScript, sem build). |
| `api/evo.js` | Servidor ClikMe: repassa os pedidos do CRM para a Evolution API. A chave fica só nas variáveis de ambiente. |
| `api/dispara.js` | Servidor ClikMe: repassa os pedidos do CRM para a API oficial do WhatsApp da dispara.dev (mensagens, templates, sincronização). |
| `api/dispara-webhook.js` | Recebe os webhooks da dispara.dev (mensagens recebidas, status, respostas pelo celular, histórico) e guarda no Upstash Redis. |
| `api/dispara-eventos.js` | Entrega ao CRM os eventos que chegaram pelo webhook. |
| `lib/comum.js` | CORS, conferência da senha da equipe e acesso ao Redis. |
| `servidor.html` | Página que mostra se o servidor está configurado e como configurar. |
| `package.json` | Marca o projeto como módulo ES para a função da Vercel. |

## Publicar na Vercel

1. Na Vercel, toque em **Add New → Project** e importe este repositório (`crm-clikme`). Não escolha framework nem comando de build.
2. Em **Settings → Environment Variables**, crie:
   - `EVOLUTION_URL`: endereço da sua Evolution API, com `https://`.
   - `EVOLUTION_API_KEY`: chave global da Evolution (`AUTHENTICATION_API_KEY` do servidor).
   - `CRM_SENHA`: senha que a equipe digita no CRM.
   - `CRM_ORIGEM` (opcional): o endereço do CRM, para só ele poder chamar o servidor.
   - Para a API oficial pela dispara.dev: `DISPARA_KEY` (chave do número, no painel da Dispara) e `DISPARA_WEBHOOK_TOKEN` (uma senha longa sua).
   - Para receber mensagens da API oficial: em **Storage**, conecte um banco **Upstash Redis** ao projeto. Ele cria `KV_REST_API_URL` e `KV_REST_API_TOKEN`.
3. Em **Deployments**, faça **Redeploy** para as variáveis valerem.
4. Se usar a Dispara, cadastre no painel dela, em Webhooks do número: `https://SEU-PROJETO.vercel.app/api/dispara-webhook?token=SEU_DISPARA_WEBHOOK_TOKEN`.
5. Abra o endereço do projeto. O CRM encontra o servidor sozinho. Em **Conexão Evolution**, digite a senha da equipe e toque em **Gerar QR Code**.

A cada `git push` neste repositório a Vercel publica a versão nova.

## Segurança

- A API key da Evolution nunca vai para o navegador: só a função `api/evo.js` a usa.
- A função confere a senha da equipe (cabeçalho `x-crm-senha`) e só aceita rotas da Evolution (`/instance`, `/message`, `/webhook`, `/chat`, `/group`).
- No navegador, a senha da equipe pode ficar no **Cofre de credenciais** (AES-GCM 256 com senha). Nada sensível é gravado em texto puro.
- Não coloque chaves neste repositório. Ele é público.

## Limites desta versão

- Os dados do CRM (contatos, conversas, funil) ficam no navegador de cada pessoa. Para a equipe dividir os mesmos dados, o próximo passo é um banco (Postgres ou Supabase).
- Evolution: as conversas são buscadas na própria Evolution a cada 20 s. Dispara: as mensagens chegam por webhook e o CRM busca no servidor a cada 15 s.
- Na API oficial, texto livre só vale até 24 h depois da última mensagem do cliente; fora disso, o CRM exige um template aprovado.
- Maps, LinkedIn, Instagram, Gmail e Google Agenda estão em modo demonstração até as integrações do backend.
