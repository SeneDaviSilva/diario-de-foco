# Diário de Foco

Um web app (**PWA instalável no PC e no celular**) de diário de estudos com Pomodoro, organização de matérias, tarefas e livros lidos, além de acompanhamento de progresso — pensado para ser calmo, rápido e intuitivo (comece a estudar em até 2 cliques).

## Funcionalidades

- **Matérias & Grupos:** criar, editar, arquivar, excluir com confirmação segura, **empacotar em grupos** (criar, renomear, recolher/expandir, reordenar grupos e **arrastar e soltar** matérias dentro e entre grupos), além de busca sem acentos, filtro por grupo e 7 opções de ordenação (personalizada, alfabética/numérica natural, data de criação e meta semanal).
- **Estante de Livros (em Matérias):** registro de livros com status (*Quero ler*, *Lendo*, *Lido*), busca automática no **Google Books** (título, autor ou ISBN via rota server-side protegida por sessão), **conexão OAuth opcional com o Google Play Livros** (importa livros comprados das estantes oficiais, evita duplicatas por `google_volume_id` e registra a última atividade de leitura via `readingpositions`), **capa real** com fallback para lombada colorida, link externo para o Google Livros, matéria vinculada opcional, avaliação (`1–5`), barra de progresso (`+10 págs` / `Concluir`), **fichamento opcional** (*O que eu entendi*, *Principais aprendizados*, *Trechos marcantes*), modo leitura, exclusão com *"Desfazer"* e exportação/sincronização em Markdown para o Obsidian (`06_Biblioteca/`).
- **Tarefas:** vinculadas a matérias, com prioridade, prazo, pomodoros estimados, visão em **Lista** e **Quadro Kanban** (arrastar e soltar no desktop + menu rápido *"Mover para..."* no celular), filtros, destaque de atrasadas, botão **"Estudar agora"** e exclusão com **"Desfazer"**.
- **Pomodoro & Cronômetro livre:** motor puro baseado em timestamps (preciso em segundo plano, ao recarregar ou fechar e reabrir o app), pausa/retomada acumuladas, ciclos até pausa longa, som (Web Audio API), notificações do navegador, tempo no título da aba, atalho **`Espaço`**, modo foco em tela cheia e salvamento idempotente (`client_id`).
- **Diário:** modal opcional pós-foco (*O que estudei?*, *Dificuldades*, nota de foco 1–5), linha do tempo agrupada por dia no fuso local, busca sem acentos, filtros, lançamento/edição manual e exclusão com **"Desfazer"**.
- **Dashboard:** KPIs (hoje, semana seg–dom, mês), botão grande **"Começar a focar"** / timer ao vivo, gráfico de horas por dia (7/14/30d), distribuição por matéria, progresso da meta diária e metas semanais, streak + recorde, mapa de calor anual, concluídas × pendentes, próximos prazos e atrasadas.
- **Configurações, Exportação & Obsidian:** durações, auto-iniciar, meta diária, som/notificações, tema claro/escuro/sistema, instalação PWA, exportação em **CSV** (UTF-8 BOM para Excel), **JSON** e **Markdown (.md) compatível com Obsidian**, além de sincronização com cofre local via File System Access API (no navegador) ou script local (`npm run sync:obsidian`).
- **PWA & Offline:** manifest com atalhos, ícones instaláveis (`192`, `512` e `maskable`), Service Worker (`sw.js`) com fallback offline (`/offline.html`), aviso discreto de conexão perdida e fila local de reenvio para sessões concluídas sem internet.

## Regras de negócio

- **Apenas foco conta como estudo:** pausas curtas e longas nunca são gravadas no banco nem entram em totais, gráficos ou streak.
- **Sessão encerrada antes do fim:** conta o tempo real se tiver **`>= 60 segundos`** (`01:00` exato ou mais). Sessões abaixo de 1 minuto são descartadas.
- **Streak:** dias seguidos (no fuso local do navegador) com pelo menos um foco registrado. Se você estudou ontem e ainda não estudou hoje, a sequência permanece ativa até o fim do dia.
- **Semana e datas:** a semana sempre começa na **segunda-feira** (seg–dom) e todas as datas seguem o fuso horário do navegador.

## Design System e Acessibilidade

- **Estilo:** "caderno de estudos moderno" — limpo, calmo e com bastante respiro.
- **Temas:**
  - **Claro:** fundo `#FAF8F4`, texto `#1E2230`.
  - **Escuro:** fundo `#14161C`, texto `#ECEBE6`.
  - **Foco:** `#E5533D` (tomate) · **Pausa:** `#2F9E7A`.
  - Variações ajustadas para garantir contraste **AA** em textos pequenos e botões sólidos nos dois temas.
- **Tipografia:** **Sora** nos títulos, **Inter** no corpo de texto e números tabulares (`tabular-nums`) no cronômetro e indicadores.
- **Navegação:** barra lateral no desktop e barra inferior fixa no celular com botão **Foco** em destaque central.
- **Acessibilidade:** link *"Pular para o conteúdo principal"*, navegação por teclado (`Tab`, `Espaço` no timer, `Esc` no modo tela cheia), rótulos para leitor de tela e respeito a `prefers-reduced-motion`.

## Stack

- **Next.js 16 (App Router)** + **TypeScript**
- **Tailwind CSS v4** + componentes estilo **shadcn/ui (Radix)** + **lucide-react**
- **Supabase** (Auth + Postgres com RLS)
- **TanStack Query** (cache compartilhado, invalidação e mutações otimistas com rollback)
- **Zod** + **React Hook Form**
- **@dnd-kit** (Kanban e ordenação de matérias)
- **Recharts** (gráficos) + **next-themes** (tema claro/escuro)
- **Vitest** + **Testing Library** (testes automatizados)
- **GitHub Actions** (CI: lint, typecheck, testes e build)

## Pré-requisitos

- **Node.js** 20+ *(CI executa em Node 22)*
- **npm**
- Projeto criado no [Supabase](https://supabase.com/dashboard)

## Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha com as chaves públicas do seu projeto Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-publica-aqui

# Opcional: chave dedicada para a busca do Google Books (somente servidor)
# GOOGLE_BOOKS_API_KEY=

# Opcional: credenciais OAuth 2.0 (Web) para conectar o Google Play Livros (somente servidor)
# GOOGLE_CLIENT_ID=
# GOOGLE_CLIENT_SECRET=
```

> **Segurança:** nunca versione `.env.local` e **nunca** coloque a chave `service_role` / `secret` em variáveis `NEXT_PUBLIC_`.

## Como rodar localmente

```bash
git clone https://github.com/SeneDaviSilva/diario-de-foco.git
cd diario-de-foco
npm install
cp .env.example .env.local
# No Windows PowerShell: Copy-Item .env.example .env.local
# Preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no .env.local
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no navegador.

### Comandos úteis

- `npm run dev` — servidor de desenvolvimento
- `npm test` — executa toda a suíte de testes automatizados (Vitest)
- `npm run test:watch` — testes em modo observação
- `npm run lint` — verificação ESLint
- `npx tsc --noEmit` — checagem de tipos TypeScript sem emitir arquivos
- `npm run build` — build de produção e checagem TypeScript
- `npm start` — serve o build de produção (necessário para testar o PWA completo em `localhost:3000`)
- `npm run sync:obsidian` — sincroniza matérias, diários, dificuldades e livros com o cofre local do Obsidian (usa o mesmo login do app)
- `npm run db:push:dry` — simula o envio de novas migrations para o projeto Supabase remoto (`--remote --dry-run`)
- `npm run db:push` — aplica migrations pendentes no projeto Supabase remoto (`--remote`)
- `npm run db:types` — gera `src/types/database.generated.ts` em UTF-8 a partir do schema remoto

## Banco de dados (Supabase CLI e SQL Editor)

O projeto usa **Supabase CLI** com migrations versionadas em `supabase/migrations/` (configuração em `supabase/config.jsonc`):

- `npm run db:push:dry` — valida o que seria aplicado no banco remoto sem alterar dados.
- `npm run db:push` — envia migrations pendentes para o banco remoto.
- `npm run db:types` — atualiza `src/types/database.generated.ts` em UTF-8 (via `scripts/generate-db-types.mjs`, evitando o problema de UTF-16 do redirecionamento `>` no PowerShell 5.1).

> Os comandos com `--remote` operam direto no projeto linkado e **não exigem Docker Desktop** — Docker só é necessário para comandos locais como `supabase start` e `supabase db diff`.

Os 11 arquivos em `supabase/migrations/` correspondem **nesta ordem exata** aos scripts idempotentes mantidos em `supabase/sql/` como referência para o SQL Editor:

1. `20260101000001_schema.sql` (`supabase/sql/01_schema.sql`) — cria `subjects`, `tasks`, `study_sessions` e `user_settings`.
2. `20260101000002_rls.sql` (`supabase/sql/02_rls.sql`) — concede permissões, habilita RLS e cria políticas por usuário.
3. `20260101000003_indexes_and_triggers.sql` (`supabase/sql/03_indexes_and_triggers.sql`) — cria índices, unicidade de idempotência (`client_id`), `updated_at`, trigger automático de `user_settings` e `notify pgrst, 'reload schema'`.
4. `20260101000004_subject_groups.sql` (`supabase/sql/04_subject_groups.sql`) — cria `subject_groups` (grupos/pacotes de matérias) e adiciona `group_id` opcional em `subjects`.
5. `20260101000005_subject_ordering.sql` (`supabase/sql/05_subject_ordering.sql`) — adiciona `position` em `subjects` para persistir a ordenação personalizada via arrastar e soltar, com preenchimento inicial seguro e índice composto.
6. `20260101000006_books.sql` (`supabase/sql/06_books.sql`) — cria o enum `book_status` e a tabela `books` (estante de livros com progresso, avaliação, resumo, aprendizados e citações), com RLS, índices e trigger `updated_at`.
7. `20260101000007_delete_subject_rpc.sql` (`supabase/sql/07_delete_subject_rpc.sql`) — cria a função Postgres `delete_subject_atomic` (`security invoker`) para excluir uma matéria (e opcionalmente suas sessões) em uma única transação atômica, respeitando RLS.
8. `20260101000008_atomic_operations_rpc.sql` (`supabase/sql/08_atomic_operations_rpc.sql`) — cria as funções Postgres `reorder_tasks_atomic`, `reorder_subjects_atomic`, `reorder_subject_groups_atomic` e `create_subject_group_with_subjects` (`security invoker`) para executar reordenação de Kanban, matérias/grupos e criação de grupo já com matérias em transação única.
9. `20260101000009_performance_and_rls.sql` (`supabase/sql/09_performance_and_rls.sql`) — cria `normalize_search_text`, as RPCs `get_dashboard_summary` (agregados/streak no fuso do navegador) e `list_journal_sessions_page` (paginação + busca sem acentos sobre todo o histórico), índice parcial para o Diário e otimiza todas as políticas RLS com `(select auth.uid())` e `to authenticated`.
10. `20260101000010_books_google_metadata.sql` (`supabase/sql/10_books_google_metadata.sql`) — adiciona em `books` as colunas `cover_url`, `google_volume_id`, `external_url` e `last_synced_at`, constraints HTTPS e índice único parcial por `(user_id, google_volume_id)`.
11. `20260101000011_google_books_connections.sql` (`supabase/sql/11_google_books_connections.sql`) — cria `google_books_connections` (tokens OAuth server-side com RLS) e adiciona `last_read_at` em `books`.

No painel do Supabase em **Authentication → URL Configuration**, configure:

- **Site URL:** `http://localhost:3000` *(ou seu domínio de produção)*
- **Redirect URLs:** `http://localhost:3000/auth/callback` *(adicione também `https://seu-dominio/auth/callback` após o deploy)*

### Google Play Livros (opcional, gratuito)

Para habilitar o botão **Conectar Google Play Livros** na Estante de Livros:

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto gratuito e ative a **Books API**.
2. Em **OAuth consent screen**, escolha **External**, preencha nome e e-mail, adicione o escopo `https://www.googleapis.com/auth/books` e cadastre seu e-mail em **Test users**.
3. Em **Credentials → Create Credentials → OAuth client ID** (*Web application*), adicione as **Authorized redirect URIs**:
   - `http://localhost:3000/api/google-books/callback`
   - `https://seu-app.vercel.app/api/google-books/callback`
4. Defina `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no `.env.local` e nas variáveis de ambiente da Vercel (somente servidor — nunca use prefixo `NEXT_PUBLIC_`).

> **Limitações conhecidas da API do Google:** `mylibrary` lista livros comprados/adicionados do catálogo da Google Play Store (PDFs/EPUBs enviados manualmente não costumam aparecer), e `readingpositions` informa a data da última leitura (e página aproximada em livros `GBS.PA<N>`), sem porcentagem pronta para EPUBs.

## Arquitetura

### Padrão adotado

O projeto adota **organização por funcionalidade (*feature-based*)** sobre o **Next.js 16 App Router** (`cacheComponents: true`). Cada domínio de negócio vive isolado em `src/features/<modulo>/`, separando regras puras (`domain/`) da camada de interface (`components/`), sem adicionar camadas formais de Clean Architecture ou DDD (repositórios abstratos, casos de uso genéricos, *mappers* desnecessários) que trariam complexidade acima do porte da aplicação.

```text
.github/workflows/
└── ci.yml               # CI em push/PR: npm ci, lint, tsc --noEmit, test e build
public/
├── icons/               # ícones PWA (192, 512, maskable, apple-touch-icon, svg)
├── offline.html         # fallback offline de navegação
└── sw.js                # Service Worker manual (Network-First + Cache-First)
scripts/
├── generate-db-types.mjs # gera database.generated.ts em UTF-8 via Supabase CLI
└── sync-obsidian.mjs     # sincronização local 1-comando para o cofre do Obsidian
supabase/
├── config.jsonc          # configuração do projeto no Supabase CLI
├── migrations/           # migrations versionadas (20260101000001..11_*.sql)
└── sql/                  # scripts idempotentes de referência para o SQL Editor
    ├── 01_schema.sql
    ├── 02_rls.sql
    ├── 03_indexes_and_triggers.sql
    ├── 04_subject_groups.sql
    ├── 05_subject_ordering.sql
    ├── 06_books.sql
    ├── 07_delete_subject_rpc.sql
    ├── 08_atomic_operations_rpc.sql
    ├── 09_performance_and_rls.sql
    ├── 10_books_google_metadata.sql
    └── 11_google_books_connections.sql
src/
├── app/
│   ├── (auth)/          # login, cadastro, esqueci-senha, redefinir-senha
│   ├── (app)/           # /, /foco, /tarefas, /materias, /diario, /configuracoes
│   ├── api/google-books/ # Route Handlers: search, status, connect, callback, sync, disconnect
│   ├── auth/callback/   # Route Handler: troca code por sessão via cookies
│   ├── manifest.ts      # /manifest.webmanifest (PWA)
│   └── not-found.tsx    # página 404
├── components/
│   ├── ui/              # primitivos reutilizáveis (Radix + Tailwind)
│   ├── layout/          # AppShell (Sidebar desktop + BottomNav mobile)
│   └── shared/          # ThemeToggle, EmptyState, PageHeader, OfflineBanner, PwaRegister, QueryProvider
├── features/
│   ├── auth/            # components, hooks, schemas e tradução de erros de auth
│   ├── books/           # components, domain, hooks, services, schemas e constants
│   ├── dashboard/       # components, domain, hooks e services (KPIs, Recharts, streak, heatmap)
│   ├── journal/         # components, domain, hooks, services e schemas
│   ├── settings/        # components, domain, lib (obsidian-fs-sync) e services
│   ├── subjects/        # components, domain, hooks, services, schemas e constants
│   ├── tasks/           # components, domain, hooks, services, schemas e constants
│   └── timer/           # components, context, domain, hooks, services, store, audio e notifications
├── lib/
│   ├── query/           # query-client e query-keys centralizadas (TanStack Query)
│   ├── supabase/        # client, server, proxy, env, errors, pagination e route-rules
│   ├── date.ts          # utilitários de fuso local e semana começando na segunda
│   ├── pwa-install-store.ts # captura global do evento beforeinstallprompt
│   └── utils.ts         # cn(), formatação de relógio e durações
├── types/
│   ├── database.generated.ts # tipos gerados pelo Supabase CLI (fonte do schema)
│   └── database.ts      # deriva Database com refinamento dos campos CHECK e aliases
└── proxy.ts             # proteção de rotas autenticadas (convenção Next.js 16)
```

### Papel de cada camada

- **`src/app/`**: define rotas, layouts, metadados, tratamento de erro (`error.tsx`, `not-found.tsx`), `manifest.ts` e o Route Handler `/auth/callback`. Mantém as páginas enxutas, delegando a interface para componentes em `src/features/`.
- **`src/features/<modulo>/`**:
  - `components/`: componentes React de interface da funcionalidade.
  - `hooks/`: orquestração de estado e cache com **TanStack Query** (`useQuery` / `useMutation`, chaves centralizadas em `src/lib/query/query-keys.ts`, atualizações otimistas com rollback e invalidação cruzada) em `use-tasks`, `use-subjects`, `use-journal` e `use-dashboard`. *(Exceção atual: `use-books.ts` ainda usa estado local com `useState` + `useEffect`.)*
  - `services/`: comunicação direta com o Supabase (`select`, `insert`, `update`, `delete`).
  - `domain/`: lógica pura e determinística (cálculos do timer, streak, heatmap, ordenação, filtros, exportadores CSV/JSON/Obsidian), testada diretamente com Vitest sem depender de DOM ou banco.
  - `schemas.ts`: validação de formulários com Zod.
  - Estruturas específicas: `timer/` separa `context/` (`TimerContext` de controle × `TimerClockContext` do relógio), `hooks/` (`use-timer-persistence`, `use-timer-ticker`, `use-focus-shortcuts`) e `store/` (`timer-store.ts` com `useSyncExternalStore`); `settings/` usa `lib/obsidian-fs-sync.ts` para integrar a File System Access API e o IndexedDB.
- **`src/components/`**: peças compartilhadas sem regra de negócio específica (`ui/` com primitivos Radix, `layout/` com o `AppShell` responsivo e `shared/` com utilitários globais como `OfflineBanner` e `PwaRegister`).
- **`src/lib/`**: infraestrutura transversal — configuração e chaves centralizadas do TanStack Query (`src/lib/query/`), clients Supabase (`client.ts` para browser, `server.ts` para servidor/route handlers, `proxy.ts` para renovação de sessão), paginação completa via `.range()` (`pagination.ts`, evitando o teto padrão de 1.000 linhas do PostgREST), tradução de erros (`errors.ts`), regras de redirecionamento e sanitização de `next` (`route-rules.ts` rejeitando barra invertida, caracteres de controle e validando origem com `new URL()`), datas locais (`date.ts`) e captura global de instalação PWA (`pwa-install-store.ts`).
- **`src/proxy.ts`**: ponto de entrada da proteção de rotas do Next.js 16 (substitui o antigo `middleware.ts`), excluindo assets estáticos, `sw.js`, `manifest.webmanifest` e `/offline.html`.

### Fluxo de dados

O fluxo padrão de leitura e escrita do aplicativo segue a direção abaixo:

```mermaid
flowchart LR
    UI["Tela / Componente (src/features/*/components)"]
    Hook["Hook (TanStack Query: useQuery / useMutation)"]
    Cache[("QueryClient Cache (query-keys.ts)")]
    Service["Service (*-service.ts)"]
    Supabase["Supabase Client (Browser + RLS)"]
    DB[("Postgres (RLS por user_id)")]

    UI --> Hook
    Hook <--> Cache
    Hook --> Service
    Service --> Supabase
    Supabase --> DB
```

Os hooks `use-tasks`, `use-subjects`, `use-journal` (`useInfiniteQuery` paginado no servidor), `use-dashboard` (agregados SQL via `get_dashboard_summary`) e o componente `focus-view.tsx` compartilham as mesmas chaves de `src/lib/query/query-keys.ts` (`subjects`, `subjectGroups`, `tasks`, `studySessions`, `dashboard`, `journal`, `userSettings`), evitando recargas duplicadas ao alternar abas. Mutações de movimentação, ordenação, arquivamento e exclusão aplicam atualização otimista com rollback automático em `onError`; o `TimerProvider` invalida `studySessions`, `dashboard` e `journal` ao salvar ou sincronizar sessões e reflexões; e o logout (`signOut` ou evento `SIGNED_OUT` em `use-current-user.ts`) executa `queryClient.clear()` para nunca vazar cache entre contas.

**Onde o código atual foge desse fluxo padrão:**

- **Autenticação (`src/features/auth/`):** `login-form.tsx`, `register-form.tsx`, `forgot-password-form.tsx`, `reset-password-form.tsx` e `use-current-user.ts` chamam `createClient()` / `supabase.auth.*` diretamente, sem passar por um arquivo `service`.
- **Configurações e exclusão de matéria:** `appearance-settings.tsx`, `study-preferences-card.tsx`, `data-export-card.tsx` e `delete-subject-dialog.tsx` instanciam `createClient()` e invocam `services` diretamente no componente, sem hook intermediário.
- **Timer:** `use-timer-persistence.ts` (chamado por `TimerProvider`) acessa `createClient()` e `timer-service.ts` diretamente e invalida as queries do TanStack Query após persistências.
- **Livros (`use-books.ts`):** ainda gerencia carregamento e mutações com `useState` / `useEffect` locais em vez de TanStack Query.
- **Sincronização Obsidian no navegador:** `src/features/settings/lib/obsidian-fs-sync.ts` instancia `createClient()` e consome services de leitura diretamente fora de um hook.
- **Callback OAuth/e-mail:** `src/app/auth/callback/route.ts` usa `src/lib/supabase/server.ts` (client server-side com cookies), como esperado para um Route Handler.

### Autenticação, RLS e persistência

1. Cada requisição protegida passa por `src/proxy.ts` → `updateSession()` (`src/lib/supabase/proxy.ts`).
2. `updateSession()` chama `supabase.auth.getUser()` para validar e renovar os cookies de sessão no servidor, e delega a decisão de redirecionamento para `getAuthRedirect()` (`src/lib/supabase/route-rules.ts`).
3. O Route Handler `src/app/auth/callback/route.ts` conclui confirmações de e-mail e recuperação de senha usando o client server-side.
4. Todas as **7 tabelas** (`subjects`, `subject_groups`, `tasks`, `study_sessions`, `user_settings`, `books` e `google_books_connections`) possuem **Row Level Security (RLS)** habilitada com políticas restritas a **`to authenticated`** usando **`(select auth.uid())`** (otimização de *initPlan* no Postgres), garantindo que cada usuário autenticado acesse apenas registros cujo `user_id` corresponda à sua conta. O Dashboard agrega totais, streak e séries no Postgres (`get_dashboard_summary`, recebendo o fuso do navegador), o Diário pagina via `useInfiniteQuery` + `list_journal_sessions_page` com busca sem acentos sobre todo o histórico, e leituras completas para exportação/Obsidian (`listStudySessions`, `listTasks` e `scripts/sync-obsidian.mjs`) usam paginação por `.range()`. Operações compostas (`delete_subject_atomic`, `reorder_tasks_atomic`, `reorder_subjects_atomic`, `reorder_subject_groups_atomic`, `create_subject_group_with_subjects`) executam em transação única via RPC Postgres `security invoker`. Os detalhes e a ordem exata de criação estão na seção [Banco de dados (Supabase CLI e SQL Editor)](#banco-de-dados-supabase-cli-e-sql-editor) (`20260101000001_schema.sql` até `20260101000011_google_books_connections.sql`).

### Timer por timestamps, fila offline e PWA

- **Precisão independente de `setInterval`:** o motor puro (`src/features/timer/domain/timer-engine.ts`) calcula tempo decorrido/restante usando `startedAtMs`, `pausedAtMs` e `accumulatedPausedMs`. O intervalo só dispara atualizações visuais, garantindo que o relógio continue exato em abas em segundo plano, após recarregar ou fechar e reabrir o navegador.
- **Store persistente e contextos separados:** `src/features/timer/store/timer-store.ts` centraliza o estado do timer em `localStorage` e expõe assinaturas via `useSyncExternalStore`. Os contextos em `src/features/timer/context/timer-context.ts` separam **controle/configuração** (`TimerContext`) do **tique do relógio** (`TimerClockContext`, atualizado a cada `250 ms`), garantindo que apenas os componentes que exibem tempo/anel (`FocusTimerRing`, `ActiveTimerPill`, `FullscreenTimerRing`, relógio do `StudyNowHero`) re-renderizem a cada tique.
- **Fila offline e idempotência:** se uma sessão de foco (`>= 60 s`) não puder ser enviada (sem internet ou falha transitória), `offline-session-sync.ts` lê a sessão local com `getSession()` (sem depender de rede), grava o item em `localStorage` (`timer-storage.ts`) com `client_id` único e `userId` da conta atual, e só exibe *"Sessão expirada"* quando não há sessão local. O reenvio acontece no carregamento e no evento `"online"` do navegador, sincronizando apenas os registros da conta autenticada; a constraint de unicidade em `study_sessions` impede duplicatas.
- **PWA e Service Worker:** `src/app/manifest.ts` gera o manifest dinâmico e `public/sw.js` implementa *Network-First* para navegações (com fallback para `/offline.html`) e *Cache-First* para `/_next/static/` e `/icons/`. O componente `OfflineBanner` alerta perda de conexão e `src/lib/pwa-install-store.ts` captura o evento `beforeinstallprompt` globalmente em `PwaRegister`.

### Decisões técnicas

| Escolha | Motivo |
| :--- | :--- |
| **Feature-based em vez de Clean Architecture / DDD** | Mantém coesão por funcionalidade e regras puras testáveis em `domain/`, evitando boilerplate de camadas abstratas desnecessárias para o escopo atual. |
| **Next.js 16 App Router com `src/proxy.ts`** | Acompanha a convenção oficial desta versão do Next.js (substituindo `middleware.ts`) e aproveita `cacheComponents: true` com separação clara entre rotas públicas `(auth)` e privadas `(app)`. |
| **Supabase + RLS + migrations CLI e tipos gerados** | Elimina a necessidade de manter uma API intermediária para CRUD simples, delegando isolamento de dados ao próprio Postgres. As migrations em `supabase/migrations/` versionam o histórico do schema (sem exigir Docker para comandos `--remote`), `supabase/sql/` permanece como referência idempotente para o SQL Editor e `src/types/database.generated.ts` (refinado em `src/types/database.ts`) mantém os tipos sincronizados com o banco real. |
| **RPCs Postgres `security invoker` para operações compostas** | Garante atomicidade em exclusões, reordenações em lote e criação de grupo com matérias em uma única transação, mantendo o respeito às políticas RLS do usuário autenticado. |
| **Agregados do Dashboard e busca do Diário no Postgres + RLS otimizado** | Evita baixar todo o histórico de sessões para o navegador a cada abertura, preserva fuso local/semana seg–dom, mantém busca sem acentos em todo o histórico via `useInfiniteQuery` e evita reavaliação por linha nas políticas RLS com `(select auth.uid())` + `to authenticated`. |
| **TanStack Query com query keys centralizadas** | Elimina `useEffect` repetidos e recargas redundantes entre rotas, padroniza mutações otimistas com rollback e garante limpeza completa do cache no logout (`queryClient.clear()`). |
| **Motor de timer por timestamps + `client_id`** | Evita *drift* causado por throttling do navegador em segundo plano e garante idempotência no salvamento e reenvio de sessões offline. |
| **Separação `TimerContext` × `TimerClockContext`** | Isola o tique visual (`250 ms`) apenas nos componentes de relógio/anel, evitando re-renders contínuos no restante da árvore (`FocusView`, `StudyPreferencesCard`, `Dashboard`). |
| **Service Worker manual (`public/sw.js`)** | Entrega instalação PWA e fallback offline com código auditável e previsível, sem depender de plugins de bundler sujeitos a incompatibilidades com Turbopack. |
| **`@dnd-kit` (Kanban e matérias)** | Suporta ponteiro, toque (com atraso para não travar rolagem) e teclado com acessibilidade adequada. |
| **Vitest sobre módulos puros (`domain/`)** | Garante testes rápidos e determinísticos para cálculo de timer, streak, ordenação, filtros e exportadores sem acoplamento ao banco. |
| **Dupla sincronização com Obsidian (File System Access API + script Node)** | O Brave desativa `showDirectoryPicker` por padrão; manter `scripts/sync-obsidian.mjs` permite sincronizar em 1 comando sem alterar flags do navegador. |
| **OAuth 2.0 server-side para Google Play Livros (`/api/google-books/*`)** | Mantém `GOOGLE_CLIENT_SECRET`, `access_token` e `refresh_token` exclusivamente no servidor com proteção CSRF por cookie `HttpOnly`, sem expor tokens ao navegador e preservando sempre resumos/fichamentos do usuário durante sincronizações idempotentes. |

## Testes automatizados

A suíte **Vitest** cobre:

- Motor do Pomodoro e cronômetro livre por timestamps (pausa/retomada, segundo plano, reload, ciclos, regra de 1 minuto, idempotência e título da aba), persistência local isolada por `userId`, fila offline (`getSession()` + evento `"online"`) e isolamento de re-render entre `TimerContext` e `TimerClockContext`.
- Cálculos do Dashboard (funções puras e helpers `*FromTotals`), serviço RPC `get_dashboard_summary`, streak, recorde, totais, distribuição por matéria, metas semanais, mapa de calor anual e resumo de tarefas.
- Regras de matérias (grupos, ordenação personalizada/natural, filtros e movimentação), tarefas (atrasos, semana seg–dom, busca sem acentos e Kanban) e livros (progresso, KPIs, filtros, ordenação, Markdown e normalização/sanitização do Google Books).
- Hooks e services com TanStack Query (`useTasks`, `useJournal` com `useInfiniteQuery`, `useCurrentUser` limpando cache no logout), paginação `.range()` e chamadas RPC atômicas (`delete_subject_atomic`, `reorder_*_atomic`, `create_subject_group_with_subjects`, `list_journal_sessions_page`).
- Regras do Diário (agrupamento por dia no fuso local, filtros e timestamps manuais).
- Exportadores CSV (UTF-8 BOM / RFC 4180), JSON e planejador de sincronização com o Obsidian.
- Autenticação (schemas Zod, tradução de erros, proteção de rotas e `sanitizeNextPath`), manifest PWA e banner offline.

Para executar a suíte e conferir a contagem atual de arquivos e testes aprovados:

```bash
npm test
```

## Instalar como PWA

- **Windows (Chrome / Edge / Brave):** abra o app publicado (ou `npm run build && npm start` em `localhost:3000`), clique no ícone de instalação na barra de endereços ou em **Configurações → Instalar aplicativo (PWA)**.
- **Android (Chrome):** menu `⋮` → **Instalar app** / **Adicionar à tela inicial**.
- **iPhone / iPad (Safari):** toque em **Compartilhar** → **Adicionar à Tela de Início**.

## Deploy (Vercel)

1. Importe o repositório `SeneDaviSilva/diario-de-foco` na [Vercel](https://vercel.com/).
2. Em **Settings → Environment Variables**, adicione:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Faça o deploy e copie a URL gerada (`https://seu-app.vercel.app`).
4. No **Supabase → Authentication → URL Configuration**, atualize:
   - **Site URL:** `https://seu-app.vercel.app`
   - **Redirect URLs:** adicione `https://seu-app.vercel.app/auth/callback`
5. Abra a URL no celular e no PC para instalar como PWA.

## Fases de desenvolvimento

1. **Projeto, design system, layout e navegação** *(concluída)*
2. **Autenticação e banco de dados** *(concluída)*
3. **Matérias e tarefas (lista + Kanban)** *(concluída)*
4. **Pomodoro e cronômetro livre (baseado em timestamps)** *(concluída)*
5. **Diário de estudos** *(concluída)*
6. **Dashboard e configurações (gráficos, streak, heatmap e exportação CSV/JSON)** *(concluída)*
7. **PWA, acessibilidade e polimento** *(concluída)*
