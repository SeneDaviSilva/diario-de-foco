import { describe, expect, it } from "vitest";
import manifest from "./manifest";

describe("PWA manifest", () => {
  it("defines required standalone metadata, icons, and shortcuts", () => {
    const data = manifest();

    expect(data.name).toBe("Diário de Foco");
    expect(data.display).toBe("standalone");
    expect(data.start_url).toBe("/");
    expect(data.lang).toBe("pt-BR");

    expect(data.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sizes: "192x192", purpose: "any" }),
        expect.objectContaining({ sizes: "512x512", purpose: "any" }),
        expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
      ]),
    );

    expect(data.shortcuts).toHaveLength(3);
    expect(data.shortcuts?.map((item) => item.url)).toEqual([
      "/foco",
      "/tarefas",
      "/diario",
    ]);
  });
});
