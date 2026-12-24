# Diário de Foco

Um web app (**PWA instalável no PC e no celular**) de diário de estudos com Pomodoro, organização de matérias e tarefas e acompanhamento de progresso — pensado para ser calmo, rápido e intuitivo (comece a estudar em até 2 cliques).

## Funcionalidades

- **Matérias:** criar, editar e arquivar com cor, ícone e meta semanal em horas.
- **Tarefas:** vinculadas a matérias, com prioridade, prazo, pomodoros estimados, visão em **Lista** e **Quadro Kanban** (drag-and-drop no desktop + menu rápido *"Mover para..."* no celular), filtros, destaque de atrasadas, botão **"Estudar agora"** e exclusão com **"Desfazer"**.
- **Pomodoro & Cronômetro livre:** motor puro baseado em timestamps (preciso em segundo plano, reload ou reabertura), pausa/retomada acumuladas, ciclos até pausa longa, som (Web Audio API), notificações, tempo no título da aba, atalho **`Espaço`**, modo foco em tela cheia e salvamento idempotente (`client_id`).
- **Diário:** modal opcional pós-foco (*O que estudei?*, *Dificuldades*, nota de foco 1–5), linha do tempo agrupada por dia no fuso local, busca sem acentos, filtros, lançamento/edição manual e exclusão com **"Desfazer"**.
- **Dashboard:** KPIs (hoje, semana seg–dom, mês), botão grande **"Começar a focar"** / timer ao vivo, gráfico de horas por dia (7/14/30d), distribuição por matéria, progresso da meta diária e metas semanais, streak + recorde, mapa de calor anual, concluídas × pendentes, próximos prazos e atrasadas.
- **Configurações & Exportação:** durações, auto-iniciar, meta diária, som/notificações, tema claro/escuro/sistema, instalação PWA e exportação em **CSV** (UTF-8 BOM para Excel) e **JSON**.
- **PWA & Offline:** manifest com atalhos, ícones instaláveis (`192`, `512` e `maskable`), Service Worker (`sw.js`) com fallback offline (`/offline.html`), aviso discreto de conexão perdida e fila local de reenvio automático para sessões concluídas sem internet.

## Stack

- **Next.js 16 (App Router)** + **TypeScript**
- **Tailwind CSS v4** + componentes estilo **shadcn/ui (Radix)** + **lucide-react**
- **Supabase** (Auth + Postgres com RLS)
- **Zod** + **React Hook Form**
- **@dnd-kit** (Kanban)
- **Recharts** (gráficos) + **next-themes** (tema claro/escuro)
- **Vitest** + **Testing Library** (testes automatizados)

## Pré-requisitos (Windows)

- **Node.js** 20+
- **npm**
- Projeto criado no [Supabase](https://supabase.com/dashboard)

## Como rodar localmente

```powershell
cd C:\Projects\diario-de-foco
npm install
Copy-Item .env.example .env.local
# Preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no .env.local
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no navegador.

### Comandos úteis

- `npm run dev` — servidor de desenvolvimento
- `npm test` — executa todos os testes automatizados (Vitest)
- `npm run test:watch` — testes em modo observação
- `npm run lint` — verificação ESLint
- `npm run build` — build de produção e checagem TypeScript
- `npm start` — serve o build de produção (necessário para testar PWA completo em `localhost:3000`)

## Banco de dados (Supabase SQL Editor)

Execute os scripts em `supabase/sql/` **nesta ordem exata** pelo SQL Editor do Supabase (todos são idempotentes):

1. `supabase/sql/01_schema.sql` — cria `subjects`, `tasks`, `study_sessions` e `user_settings`.
2. `supabase/sql/02_rls.sql` — concede permissões, habilita RLS e cria políticas por usuário.
3. `supabase/sql/03_indexes_and_triggers.sql` — cria índices, unicidade de idempotência (`client_id`), `updated_at`, trigger automático de `user_settings` e `notify pgrst, 'reload schema'`.

No painel do Supabase em **Authentication → URL Configuration**:

- **Site URL:** `http://localhost:3000` *(ou seu domínio de produção)*
- **Redirect URLs:** `http://localhost:3000/auth/callback`

## Instalar como PWA

- **Windows (Chrome / Edge):** abra o app publicado (ou `npm run build && npm start` em `localhost:3000`), clique no ícone de instalação na barra de endereços ou em **Configurações → Instalar aplicativo (PWA)**.
- **Android (Chrome):** menu `⋮` → **Instalar app** / **Adicionar à tela inicial**.
- **iPhone / iPad (Safari):** toque em **Compartilhar** → **Adicionar à Tela de Início**.

## Estrutura de pastas

```text
src/
├── app/
│   ├── (auth)/          # login, cadastro, esqueci-senha, redefinir-senha
│   ├── (app)/           # /, /foco, /tarefas, /materias, /diario, /configuracoes
│   ├── auth/callback/   # confirmação de e-mail / recuperação de senha
│   ├── manifest.ts      # /manifest.webmanifest (PWA)
│   └── not-found.tsx    # página 404
├── components/
│   ├── ui/              # primitivos de UI (Radix + Tailwind)
│   ├── layout/          # AppShell (Sidebar desktop + BottomNav mobile)
│   └── shared/          # ThemeToggle, EmptyState, PageHeader, OfflineBanner, PwaRegister
├── features/
│   ├── auth/            # schemas, erros, hook e formulários de autenticação
│   ├── subjects/        # matérias (CRUD + arquivamento)
│   ├── tasks/           # tarefas (Lista + Kanban + regras puras + testes)
│   ├── timer/           # motor por timestamps, storage, áudio, notificações, provider e UI
│   ├── journal/         # diário agrupado por dia, filtros e lançamento manual
│   ├── dashboard/       # KPIs, gráficos Recharts, streak, metas e heatmap anual
│   └── settings/        # preferências, instalação PWA e exportação CSV/JSON
├── lib/
│   ├── supabase/        # client, server, proxy, env, errors e route-rules
│   ├── date.ts          # utilitários de fuso local e semana começando na segunda
│   └── utils.ts         # cn(), formatação de relógio e durações
└── proxy.ts             # proteção de rotas autenticadas (Next.js 16)
```

## Fases de desenvolvimento

1. **Projeto, design system, layout e navegação** *(concluída)*
2. **Autenticação e banco de dados** *(concluída)*
3. **Matérias e tarefas (lista + Kanban)** *(concluída)*
4. **Pomodoro e cronômetro livre (baseado em timestamps)** *(concluída)*
5. **Diário de estudos** *(concluída)*
6. **Dashboard e configurações (gráficos, streak, heatmap e exportação CSV/JSON)** *(concluída)*
7. **PWA, acessibilidade e polimento** *(concluída)*
