import { NextRequest, NextResponse } from 'next/server';
import { SERVER_API_BASE_URL } from '@/lib/api-environment';
import * as XLSX from 'xlsx';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  try {
    const accessResponse = await fetch(`${SERVER_API_BASE_URL}/rahcom/me`, {
      headers: { Authorization: authorization, Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!accessResponse.ok) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const payload = await accessResponse.json() as { data?: { isAdmin?: boolean; province?: string | null; provinces?: string[] }; isAdmin?: boolean; province?: string | null; provinces?: string[] };
    const access = payload.data ?? payload;
    if (!access.provinces?.includes('isfahan') || (!access.isAdmin && access.province !== 'isfahan')) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }

    const missionsResponse = await fetch(`${SERVER_API_BASE_URL}/rahcom/missions?province=isfahan`, {
      headers: { Authorization: authorization, Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!missionsResponse.ok) return NextResponse.json({ error: 'backup_unavailable' }, { status: 502 });
    const missionPayload = await missionsResponse.json() as {
      data?: { headers?: unknown; rows?: unknown } | null;
      headers?: unknown;
      rows?: unknown;
    } | null;
    const missionList = missionPayload && typeof missionPayload === 'object' && 'data' in missionPayload
      ? missionPayload.data
      : missionPayload;
    const headers = missionList && typeof missionList === 'object' ? missionList.headers : undefined;
    const rows = missionList && typeof missionList === 'object' ? missionList.rows : undefined;
    const hasStringHeaders = (value: unknown): value is string[] => Array.isArray(value) && value.every((header) => typeof header === 'string');
    const hasStringRows = (value: unknown): value is string[][] => Array.isArray(value)
      && value.every((row) => Array.isArray(row) && row.every((cell) => typeof cell === 'string'));
    if (!hasStringHeaders(headers) || !hasStringRows(rows) || rows.some((row) => row.length !== headers.length)) {
      return NextResponse.json({ error: 'backup_unavailable' }, { status: 404 });
    }

    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(workbook, sheet, 'Data-Rp');
    const bytes = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="ESF-missions.xlsx"',
        'Cache-Control': 'private, no-store, max-age=0',
      },
    });
  } catch {
    return NextResponse.json({ error: 'backup_unavailable' }, { status: 404 });
  }
}
