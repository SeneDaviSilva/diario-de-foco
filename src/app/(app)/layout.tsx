import { AppShell } from "@/components/layout/app-shell";
import { TimerProvider } from "@/features/timer/context/timer-provider";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <TimerProvider>
      <AppShell>{children}</AppShell>
    </TimerProvider>
  );
}
