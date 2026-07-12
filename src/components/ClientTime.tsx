import { useEffect, useState } from "react";

/**
 * Renders `iso` formatted in the client's locale/timezone.
 * SSR-safe: renders a placeholder on server, real value after mount.
 */
export function LocalTime({
  iso,
  formatter,
  placeholder = "—",
  className,
}: {
  iso: string;
  formatter: (d: Date) => string;
  placeholder?: string;
  className?: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <span className={className} suppressHydrationWarning>
      {mounted ? formatter(new Date(iso)) : placeholder}
    </span>
  );
}

/**
 * "3 hours ago" style. SSR-safe.
 */
export function TimeAgo({
  iso,
  className,
  placeholder = "just now",
}: {
  iso: string;
  className?: string;
  placeholder?: string;
}) {
  const [label, setLabel] = useState(placeholder);
  useEffect(() => {
    let cancelled = false;
    void import("date-fns").then(({ formatDistanceToNow }) => {
      if (cancelled) return;
      setLabel(formatDistanceToNow(new Date(iso), { addSuffix: true }));
    });
    return () => {
      cancelled = true;
    };
  }, [iso]);
  return (
    <span className={className} suppressHydrationWarning>
      {label}
    </span>
  );
}
