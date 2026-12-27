import type { Metadata } from "next";
import { Palette } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AccountSettingsCard } from "@/features/auth/components/account-settings-card";
import { AppearanceSettings } from "@/features/settings/components/appearance-settings";
import { DataExportCard } from "@/features/settings/components/data-export-card";
import { ObsidianIntegrationCard } from "@/features/settings/components/obsidian-integration-card";
import { PwaInstallCard } from "@/features/settings/components/pwa-install-card";
import { StudyPreferencesCard } from "@/features/settings/components/study-preferences-card";

export const metadata: Metadata = {
  title: "Configurações",
};

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Configurações"
        description="Ajuste aparência, durações do timer, metas, alertas e exportação dos seus registros."
      />

      <StudyPreferencesCard />

      <Card>
        <CardHeader className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Palette className="size-4 text-focus-strong" aria-hidden="true" />
            Aparência
          </CardTitle>
          <CardDescription>
            Alterne entre os temas claro, escuro ou acompanhe o sistema operacional.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AppearanceSettings />
        </CardContent>
      </Card>

      <PwaInstallCard />

      <ObsidianIntegrationCard />

      <DataExportCard />

      <AccountSettingsCard />
    </div>
  );
}
