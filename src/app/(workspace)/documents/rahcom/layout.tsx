import type { ReactNode } from 'react';
import { RahcomProvinceGate } from '@/app/(workspace)/rahcom/_shared/rahcom-province-gate';

export default function DocumentsRahcomLayout({ children }: { children: ReactNode }) {
  return <RahcomProvinceGate>{children}</RahcomProvinceGate>;
}
