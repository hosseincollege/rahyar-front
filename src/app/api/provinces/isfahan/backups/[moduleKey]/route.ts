import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { SERVER_API_BASE_URL } from '@/lib/api-environment';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const workbookByModule = {
  electricity: 'ESF-electricity.xlsx',
  inventory: 'ESF-inventory-requests.xlsx',
  invoices: 'ESF-invoices.xlsx',
  sites: 'ESF-sites.xlsx',
  missions: 'ESF-missions.xlsx',
  systems: 'ESF-systems.xlsx',
} as const;

type ModuleKey = keyof typeof workbookByModule;
type RouteContext = { params: Promise<{ moduleKey: string }> };

function errorResponse(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

async function atomicWrite(filePath: string, bytes: Buffer) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryPath, bytes, { flag: 'wx' });
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true }).catch(() => undefined);
    throw error;
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const authorization = request.headers.get('authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return errorResponse(401, 'unauthorized');

  const { moduleKey } = await params;
  if (!Object.hasOwn(workbookByModule, moduleKey)) return errorResponse(404, 'backup_module_not_found');
  const fileName = workbookByModule[moduleKey as ModuleKey];
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.includes('spreadsheetml.sheet')) return errorResponse(400, 'invalid_workbook');

  try {
    const accessResponse = await fetch(`${SERVER_API_BASE_URL}/rahcom/me`, {
      headers: { Authorization: authorization, Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!accessResponse.ok) return errorResponse(accessResponse.status === 401 ? 401 : 403, 'unauthorized');
    const accessPayload = await accessResponse.json() as {
      data?: { isAdmin?: boolean; province?: string | null; provinces?: string[] };
      isAdmin?: boolean; province?: string | null; provinces?: string[];
    };
    const access = accessPayload.data ?? accessPayload;
    if (!access.provinces?.includes('isfahan') || (!access.isAdmin && access.province !== 'isfahan')) {
      return errorResponse(403, 'forbidden');
    }

    const bytes = Buffer.from(await request.arrayBuffer());
    if (!bytes.length || bytes.length > 20 * 1024 * 1024) return errorResponse(400, 'invalid_workbook');
    const workbook = XLSX.read(bytes, { type: 'buffer', bookFiles: false });
    if (!workbook.SheetNames.length || !workbook.Sheets[workbook.SheetNames[0]]) return errorResponse(400, 'invalid_workbook');

    const roots = new Set([
      path.resolve(process.env.RAHYAR_FRONTEND_SOURCE_ROOT || process.cwd()),
      path.resolve(process.cwd()),
    ]);
    for (const root of roots) {
      await atomicWrite(path.join(root, 'src', 'province-backup', fileName), bytes);
    }
    return NextResponse.json({ saved: true, fileName });
  } catch {
    return errorResponse(500, 'backup_save_failed');
  }
}
