/** Empty-state block (design.md §11): muted icon + one-line explanation. */
export function EmptyState({
  icon: IconComponent,
  message,
}: {
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  message: string;
}) {
  const I = IconComponent;
  return (
    <div className="flex flex-col items-center gap-2 pt-8 text-center">
      <I size={24} strokeWidth={1.75} className="text-[var(--text-muted)]" />
      <p className="max-w-[200px] text-sm text-[var(--text-muted)]">{message}</p>
    </div>
  );
}
