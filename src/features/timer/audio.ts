export function playTimerChime(kind: "focus_done" | "break_done"): void {
  if (typeof window === "undefined") {
    return;
  }

  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioContextClass) {
    return;
  }

  try {
    const context = new AudioContextClass();
    const now = context.currentTime;

    const frequencies =
      kind === "focus_done" ? [523.25, 659.25, 783.99] : [440, 554.37];

    frequencies.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const startTime = now + index * 0.14;

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.14, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.65);

      oscillator.connect(gain);
      gain.connect(context.destination);

      oscillator.start(startTime);
      oscillator.stop(startTime + 0.7);
    });

    window.setTimeout(() => {
      void context.close().catch(() => undefined);
    }, 1500);
  } catch {
    // Alguns navegadores bloqueiam áudio até uma interação do usuário
  }
}
