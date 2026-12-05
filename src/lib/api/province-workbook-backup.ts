'use client';

import * as XLSX from 'xlsx';
import { getAccessToken } from '@/lib/api-client';

export type ProvinceWorkbookBackupKey = 'electricity' | 'inventory' | 'invoices' | 'sites' | 'missions' | 'systems';

export async function saveProvinceWorkbookBackup(moduleKey: ProvinceWorkbookBackupKey, workbook: XLSX.WorkBook) {
  const token = getAccessToken();
  if (!token) throw new Error('backup_unauthorized');

  const bytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const response = await fetch(`/api/provinces/isfahan/backups/${moduleKey}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    },
    body: bytes,
    cache: 'no-store',
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(payload.error ?? 'backup_save_failed');
  }
  return response.json() as Promise<{ saved: true; fileName: string }>;
}
