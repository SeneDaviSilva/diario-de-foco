# Diário de Foco

Um web app (PWA) de diário de estudos com Pomodoro, organização de matérias e tarefas e acompanhamento de progresso — pensado para ser calmo, rápido e intuitivo tanto no desktop quanto no celular.

## Stack

- **Next.js (App Router)** + **TypeScript**
- **Tailwind CSS v4** + componentes estilo **shadcn/ui (Radix)** + **lucide-react**
- **next-themes** (tema claro/escuro/sistema)
- **Supabase** (Auth + Postgres com RLS — integração na Fase 2)
- **Zod + React Hook Form** (validação e formulários)
- **Recharts** (gráficos do dashboard)
- **Vitest** + **Testing Library** (testes automatizados)

## Pré-requisitos (Windows)

- **Node.js** 20+ (recomendado LTS)
- **npm**

## Como rodar localmente

```powershell
cd C:\Projects\diario-de-foco
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no navegador.

### Comandos úteis

- `npm run dev` — inicia o servidor de desenvolvimento
- `npm test` — executa a suíte de testes unitários e de componentes (Vitest)
- `npm run test:watch` — executa os testes em modo observação
- `npm run lint` — verifica regras de ESLint
- `npm run build` — gera o build de produção e valida tipos TypeScript

## Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha com as credenciais do seu projeto Supabase (a partir da Fase 2):

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

> Nunca versione o arquivo `.env.local` nem exponha chaves privadas no código.

## Fases de desenvolvimento

1. **Projeto, design system, layout e navegação** *(concluída)*
2. Autenticação e banco de dados (scripts SQL prontos para o SQL Editor do Supabase)
3. Matérias e tarefas (lista + Kanban)
4. Pomodoro e cronômetro livre (baseado em timestamps)
5. Diário de estudos
6. Dashboard e configurações (gráficos, streak, heatmap e exportação CSV/JSON)
7. PWA, acessibilidade e polimento
