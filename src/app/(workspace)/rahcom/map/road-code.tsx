import type { ReactNode } from 'react';

export function roadCodeFromSystemCode(systemCode: string) {
  const latinCode = systemCode.normalize('NFKC').replace(/[\u06f0-\u06f9\u0660-\u0669]/g, (digit) => {
    const value = digit.charCodeAt(0);
    return String(value >= 0x06f0 && value <= 0x06f9 ? value - 0x06f0 : value - 0x0660);
  });
  return latinCode.match(/^\d{3}/)?.[0] ?? '';
}

export function RoadCode({ code, children }: { code: string; children?: ReactNode }) {
  return <span dir="ltr" className="inline-flex items-center rounded-full border border-primary/70 bg-background px-2.5 py-1 font-mono text-sm font-semibold text-primary">
    {code}
    {children}
  </span>;
}
