import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "./app-shell";

const usePathnameMock = vi.fn<() => string>();

vi.mock("next/navigation", () => ({
  usePathname: () => usePathnameMock(),
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({
    theme: "light",
    resolvedTheme: "light",
    setTheme: vi.fn(),
  }),
}));

vi.mock("@/features/auth/hooks/use-current-user", () => ({
  useCurrentUser: () => ({
    user: null,
    loading: false,
    configured: false,
    signOut: vi.fn(),
  }),
}));

describe("AppShell", () => {
  beforeEach(() => {
    usePathnameMock.mockReturnValue("/tarefas");
  });

  it("renders the skip link for keyboard navigation", () => {
    render(
      <AppShell>
        <div>Conteúdo principal</div>
      </AppShell>,
    );

    const skipLink = screen.getByRole("link", {
      name: /pular para o conteúdo principal/i,
    });
    expect(skipLink).toHaveAttribute("href", "#main-content");
  });

  it("renders desktop sidebar and mobile bottom navigation with all primary links", () => {
    render(
      <AppShell>
        <div>Conteúdo</div>
      </AppShell>,
    );

    const sidebar = screen.getByRole("complementary", {
      name: /navegação principal/i,
    });
    const bottomNav = screen.getByRole("navigation", {
      name: /navegação inferior/i,
    });

    for (const label of ["Início", "Tarefas", "Foco", "Matérias", "Diário"]) {
      expect(within(sidebar).getByRole("link", { name: label })).toBeInTheDocument();
      expect(within(bottomNav).getByRole("link", { name: label })).toBeInTheDocument();
    }

    expect(
      within(sidebar).getByRole("link", { name: "Configurações" }),
    ).toBeInTheDocument();
  });

  it("marks the active route with aria-current=page", () => {
    render(
      <AppShell>
        <div>Lista de tarefas</div>
      </AppShell>,
    );

    const sidebar = screen.getByRole("complementary", {
      name: /navegação principal/i,
    });
    const bottomNav = screen.getByRole("navigation", {
      name: /navegação inferior/i,
    });

    expect(within(sidebar).getByRole("link", { name: "Tarefas" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(bottomNav).getByRole("link", { name: "Tarefas" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(sidebar).getByRole("link", { name: "Início" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("renders children inside main landmark", () => {
    render(
      <AppShell>
        <h1>Título de teste</h1>
      </AppShell>,
    );

    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(within(main).getByRole("heading", { name: "Título de teste" })).toBeInTheDocument();
  });
});
