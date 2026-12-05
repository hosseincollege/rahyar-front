'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { CarFront, Cctv, Check, ClipboardList, Copy, Hash, Images, Info, MapPin, MapPinned, Maximize2, Minimize2, Send, X, Zap } from 'lucide-react';
import { hasRahcomCoordinates, iranProvinces, type RahcomSystem } from '@/lib/api/rahcom/rahcom-api';
import { formatRahcomCoordinates } from '@/lib/api/rahcom/rahcom-api';
import { rahcomLongOutageReasonLabel } from '@/lib/api/rahcom/solar-status';
import { RahcomSystemHistory } from '@/app/(workspace)/rahcom/_shared/rahcom-system-history';
import { RahcomCopyPreview } from '@/app/(workspace)/rahcom/_shared/rahcom-copy-preview';
import { RahcomInformation, RahcomInformationWindow } from '@/components/windows/information';
import { RahcomFilledEditIcon, RahcomOutlineEditIcon } from '@/components/windows/edit-icons';
import { RahcomInformationDetails, type RahcomInformationSection } from '@/components/windows/information-details';
import { RahcomElectricity } from '@/components/windows/electricity';
import { RahcomSite } from '@/components/windows/site';
import { RahcomMissionDetails } from '@/components/windows/mission-details';
import { RahcomSiteEdit } from '@/components/windows/site-edit';
import { rahcomMissionPersonKey, type RahcomMissionPopupField } from '@/components/windows/mission';
import type { RahcomElectricityDetail } from '@/components/windows/electricity';
import type { RahcomInfoField } from '@/components/windows/information';
import type { MissionCrmNumberCaptureResult, MissionCrmTransferResult } from '@/lib/rahcom/mission-crm-extension';
import { usePreferences } from '@/components/providers/preferences-provider';
import { uiMessage } from '@/lib/ui-messages';

export type { RahcomElectricityDetail } from '@/components/windows/electricity';
export type { RahcomInfoField } from '@/components/windows/information';

type PopupPosition = { top: number; left: number; maxWidth: number; maxHeight: number };
const missionCrmFieldNames: Record<string, string> = {
  requestType: 'نوع درخواست', manager: 'مدیر', description: 'توضیحات', user: 'کاربر', missionField: 'زمینه مأموریت',
  startDate: 'شروع مأموریت', startTime: 'ساعت شروع', endDate: 'پایان مأموریت', endTime: 'ساعت پایان',
  originProvince: 'استان مبدأ', originCity: 'شهر مبدأ', destinationProvince: 'استان مقصد', destinationCity: 'شهر مقصد',
  supervisor: 'سرپرست دفتر استان', operationsExpert: 'کارشناس عملیات استان', jobDescription: 'توضیحات شغلی',
  distance: 'مسافت', travelCost: 'هزینه سفر', radius: 'شعاع مأموریت', perDiem: 'حق مأموریت',
  fourGTransfer: 'هزینه نصب 4G', transportCost: 'هزینه حمل‌ونقل', accommodationCost: 'هزینه اقامت', vehicle: 'وسیله نقلیه',
  companions: 'نفرات همراه', nodes: 'نودها',
};
const missionCrmFieldList = (fields: string[]) => fields.map((field) => missionCrmFieldNames[field] ?? field).join('، ');
type RowInfoPopup = { title: string; systemCode: string; fields: RahcomInfoField[]; position: PopupPosition; trigger: HTMLButtonElement; system?: RahcomSystem | null; onEdit?: () => void; onSaveEdit?: (value: string) => void; onShowAttachments?: () => void; onSaveMission?: (fields: RahcomMissionPopupField[]) => Promise<void>; onTransferMission?: (handoffId: string, missionKey: string, retryPending?: boolean) => Promise<MissionCrmTransferResult>; onCaptureMissionNumber?: (handoffId: string) => Promise<MissionCrmNumberCaptureResult>; onCompleteMissionHandoff?: (handoffId: string) => Promise<boolean>; missionPeople?: string[]; missionKey?: string; editValue?: string; electricityDetails?: RahcomElectricityDetail[]; previewBeforeCopy?: boolean; kind?: 'site' | 'mission' };

function getWorkspaceMainBounds() {
  const workspaceMain = document.querySelector<HTMLElement>('[data-workspace-main]');
  if (workspaceMain) return workspaceMain.getBoundingClientRect();
  const pageMain = document.querySelector('main');
  return pageMain?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
}

export function openRahcomRowInfo(title: string, fields: RahcomInfoField[], trigger?: HTMLElement | null, point?: { x: number; y: number }, systemCode = '', system?: RahcomSystem | null, onEdit?: () => void, electricityDetails?: RahcomElectricityDetail[], previewBeforeCopy = false, kind?: 'site' | 'mission', editValue?: string, onSaveEdit?: (value: string) => void, onShowAttachments?: () => void, onSaveMission?: (fields: RahcomMissionPopupField[]) => Promise<void>, onTransferMission?: (handoffId: string, missionKey: string, retryPending?: boolean) => Promise<MissionCrmTransferResult>, onCaptureMissionNumber?: (handoffId: string) => Promise<MissionCrmNumberCaptureResult>, onCompleteMissionHandoff?: (handoffId: string) => Promise<boolean>, missionPeople?: string[], missionKey?: string) {
  const resolvedCode = systemCode || fields.find((field) => /system\s*code|کد\s*(?:سامانه|ایستگاه)/i.test(field.label))?.value || '';
  const resolvedTitle = fields.find((field) => /system\s*name|systemname|نام\s*(?:سامانه|ایستگاه)|nome.*sistema|nom.*système|nombre.*sistema|назван.*систем|系统名称|システム名|اسم النظام/i.test(field.label) && field.value.trim())?.value || title;
  const systemFields = fields.filter((field) => field.value.trim() !== '' && field.value !== resolvedCode && field.value !== resolvedTitle && /axis|محور|استان|province|província|provincia|провинц|محافظة|المحافظ|ولاية|จังหวัด|省/i.test(field.label));
  const bounds = getWorkspaceMainBounds();
  const rect = trigger?.getBoundingClientRect();
  const maxWidth = Math.max(240, Math.min(340, bounds.width - 24));
  const maxHeight = Math.max(160, Math.min(window.innerHeight * 0.8, 440, bounds.height - 24));
  const pointX = point?.x ?? (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
  const pointY = point?.y ?? (rect ? rect.bottom : window.innerHeight / 2);
  const left = Math.max(bounds.left + 12, Math.min(pointX + 12, bounds.right - maxWidth - 12));
  const top = Math.max(bounds.top + 12, Math.min(pointY + 8, bounds.bottom - maxHeight - 12));
  const popupTrigger = (trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : document.createElement('button'))) as HTMLButtonElement;
  document.querySelector<HTMLButtonElement>('[data-rahcom-info-trigger][aria-expanded="true"]')?.setAttribute('aria-expanded', 'false');
  popupTrigger.setAttribute('data-rahcom-info-trigger', '');
  popupTrigger.setAttribute('aria-expanded', 'true');
  window.dispatchEvent(new CustomEvent<RowInfoPopup>('rahyar:row-info-open', { detail: { title: resolvedTitle, systemCode: resolvedCode, fields: system ? systemFields : fields, system, onEdit, onSaveEdit, onShowAttachments, onSaveMission, onTransferMission, onCaptureMissionNumber, onCompleteMissionHandoff, missionPeople, missionKey, editValue, electricityDetails, previewBeforeCopy, kind, position: { top, left, maxWidth, maxHeight }, trigger: popupTrigger } }));
}

export function RahcomSiteIcon({ size = 17 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-7 18M12 3l7 18M8 13h8M6.5 17h11M10 8h4M10 3h4" /></svg>;
}

function RahcomBoxIcon({ size = 16 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 9 4.5L12 12 3 7.5 12 3Z" /><path d="M3 7.5v9l9 4.5 9-4.5v-9" /><path d="M12 12v9" /></svg>;
}

export function RahcomInfoHeader({ icon = 'info' }: { icon?: 'info' | 'tower' | 'mission' | 'warehouse' | 'camera' }) {
  return <span role="img" aria-label={icon === 'warehouse' ? 'انبار' : icon === 'mission' ? 'ماموریت' : '\u0627\u0637\u0644\u0627\u0639\u0627\u062a \u0631\u062f\u06cc\u0641'} className="inline-grid size-5 place-items-center text-muted-foreground">{icon === 'tower' ? <RahcomSiteIcon size={15} /> : icon === 'mission' ? <CarFront size={15} /> : icon === 'warehouse' ? <RahcomBoxIcon size={15} /> : icon === 'camera' ? <Cctv size={20} style={{ transform: 'scaleX(-1)' }} /> : <Info size={15} />}</span>;
}

export function RahcomRowInfo({ title, systemCode = '', fields, system, onEdit, onSaveEdit, onSaveMission, onTransferMission, onCaptureMissionNumber, onCompleteMissionHandoff, missionPeople, missionKey, editValue, electricityDetails, previewBeforeCopy = false, icon = 'info', kind, matchToolbarSize = false }: { title: string; systemCode?: string; fields: RahcomInfoField[]; system?: RahcomSystem | null; onEdit?: () => void; onSaveEdit?: (value: string) => Promise<void> | void; onSaveMission?: (fields: RahcomMissionPopupField[]) => Promise<void>; onTransferMission?: (handoffId: string, missionKey: string, retryPending?: boolean) => Promise<MissionCrmTransferResult>; onCaptureMissionNumber?: (handoffId: string) => Promise<MissionCrmNumberCaptureResult>; onCompleteMissionHandoff?: (handoffId: string) => Promise<boolean>; missionPeople?: string[]; missionKey?: string; editValue?: string; electricityDetails?: RahcomElectricityDetail[]; previewBeforeCopy?: boolean; icon?: 'info' | 'tower' | 'mission' | 'warehouse' | 'camera'; kind?: 'site' | 'mission'; matchToolbarSize?: boolean }) {
  const infoLabel = icon === 'mission' ? 'اطلاعات ماموریت' : '\u0627\u0637\u0644\u0627\u0639\u0627\u062a';
  const iconSize = icon === 'camera' ? 20 : matchToolbarSize ? 17 : 16;
  return <button type="button" aria-label={`${infoLabel} ${title}`} title={`${infoLabel} ${title}`} aria-haspopup="dialog" aria-expanded="false" onClick={(event) => {
      event.stopPropagation();
      openRahcomRowInfo(title, fields, event.currentTarget, { x: event.clientX, y: event.clientY }, system?.systemCode || systemCode, system, onEdit, electricityDetails, previewBeforeCopy, kind, editValue, onSaveEdit, undefined, onSaveMission, onTransferMission, onCaptureMissionNumber, onCompleteMissionHandoff, missionPeople, missionKey);
    }} className={`inline-grid ${matchToolbarSize ? 'size-9' : 'size-7'} place-items-center rounded-full text-muted-foreground transition-colors hover:text-primary aria-expanded:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary`} data-rahcom-info-trigger>{icon === 'tower' ? <RahcomSiteIcon size={iconSize} /> : icon === 'mission' ? <CarFront size={iconSize} /> : icon === 'warehouse' ? <RahcomBoxIcon size={iconSize} /> : icon === 'camera' ? <Cctv size={iconSize} style={{ transform: 'scaleX(-1)' }} /> : <Info size={iconSize} />}</button>;
}

export function RahcomRowInfoHost() {
  const { locale } = usePreferences();
  const [popup, setPopup] = useState<RowInfoPopup | null>(null);
  const [copyPreview, setCopyPreview] = useState('');
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [coordinatesCopied, setCoordinatesCopied] = useState(false);
  const [electricityCopiedKey, setElectricityCopiedKey] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [panel, setPanel] = useState<'location' | 'history' | 'electricity' | null>(null);
  const [editingSiteType, setEditingSiteType] = useState(false);
  const [siteTypeDraft, setSiteTypeDraft] = useState('');
  const [editingMission, setEditingMission] = useState(false);
  const [missionDraft, setMissionDraft] = useState<RahcomMissionPopupField[]>([]);
  const [missionSaving, setMissionSaving] = useState(false);
  const [missionSaveError, setMissionSaveError] = useState('');
  const [missionTransferBusy, setMissionTransferBusy] = useState(false);
  const [missionTransferResult, setMissionTransferResult] = useState<MissionCrmTransferResult | null>(null);
  const [missionHandoffId, setMissionHandoffId] = useState('');
  const [pendingRecoveryHandoffId, setPendingRecoveryHandoffId] = useState('');
  const [missionNumberCaptureBusy, setMissionNumberCaptureBusy] = useState(false);
  const [missionNumberCaptureStatus, setMissionNumberCaptureStatus] = useState<'ready' | 'conflict' | 'saved' | 'not-ready' | 'failed' | ''>('');
  const [capturedMissionNumber, setCapturedMissionNumber] = useState('');
  const [manualMissionNumber, setManualMissionNumber] = useState('');
  const activeTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const openPopup = (event: Event) => {
      const nextPopup = (event as CustomEvent<RowInfoPopup>).detail;
      activeTrigger.current = nextPopup.trigger;
      setCopied(false);
      setCodeCopied(false);
      setCoordinatesCopied(false);
      setElectricityCopiedKey('');
      setExpanded(false);
      setPanel(null);
      setEditingSiteType(false);
      setSiteTypeDraft(nextPopup.editValue ?? '');
      setEditingMission(false);
      setMissionDraft(nextPopup.fields as RahcomMissionPopupField[]);
      setMissionSaving(false);
      setMissionSaveError('');
      setMissionTransferBusy(false);
      setMissionTransferResult(null);
      setMissionHandoffId('');
      setPendingRecoveryHandoffId('');
      setMissionNumberCaptureBusy(false);
      setMissionNumberCaptureStatus('');
      setCapturedMissionNumber('');
      setManualMissionNumber('');
      flushSync(() => setPopup(nextPopup));
    };
    window.addEventListener('rahyar:row-info-open', openPopup);
    return () => window.removeEventListener('rahyar:row-info-open', openPopup);
  }, []);
  useEffect(() => {
    if (!popup) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { activeTrigger.current = null; popup.trigger.setAttribute('aria-expanded', 'false'); setPopup(null); } };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [popup]);
  const close = () => {
    activeTrigger.current = null;
    popup?.trigger.setAttribute('aria-expanded', 'false');
    setPanel(null);
    setEditingSiteType(false);
    setEditingMission(false);
    setMissionSaving(false);
    flushSync(() => setPopup(null));
  };
  if (!popup || typeof document === 'undefined') return null;
  const contentBounds = getWorkspaceMainBounds();
  const axisLabel = 'محور:';
  const visibleFields = popup.system
    ? [{ label: axisLabel, value: `${popup.system.announcedAxis || '\u2014'}${popup.system.axisCode ? ` (${popup.system.axisCode})` : ''}` }].filter((field) => field.value.trim() && field.value !== '\u2014')
    : popup.kind === 'mission' ? popup.fields : popup.fields.filter((field) => field.value.trim() !== '');
  const canonicalCode = popup.system?.systemCode || popup.systemCode;
  const canonicalTitle = popup.system?.systemName || popup.title;
  const saveSiteType = () => {
    const value = siteTypeDraft.trim() || 'USO';
    popup.onSaveEdit?.(value);
    setPopup((current) => current ? { ...current, editValue: value } : current);
    setEditingSiteType(false);
  };
  const updateMissionDraft = (key: RahcomMissionPopupField['key'], value: string) => {
    setMissionDraft((current) => {
      const next = current.map((field) => field.key === key ? { ...field, value } : field);
      if (key === 'user') {
        const primaryKey = rahcomMissionPersonKey(value);
        return next.map((field) => field.key === 'companions'
          ? { ...field, value: field.value.split(/[،,;|]+/).map((name) => name.trim()).filter((name) => name && rahcomMissionPersonKey(name) !== primaryKey).join('، ') }
          : field);
      }
      return next;
    });
  };
  const saveMission = async () => {
    if (!popup.onSaveMission || missionSaving) return;
    setMissionSaving(true);
    setMissionSaveError('');
    try {
      const primary = missionDraft.find((field) => field.key === 'user')?.value ?? '';
      const primaryKey = rahcomMissionPersonKey(primary);
      const safeDraft = missionDraft.map((field) => field.key === 'companions'
        ? { ...field, value: field.value.split(/[،,;|]+/).map((name) => name.trim()).filter((name) => name && rahcomMissionPersonKey(name) !== primaryKey).join('، ') }
        : field);
      await popup.onSaveMission(safeDraft);
      if (missionNumberCaptureStatus === 'ready' && missionHandoffId) {
        await popup.onCompleteMissionHandoff?.(missionHandoffId);
        setMissionHandoffId('');
      }
      setMissionDraft(safeDraft);
      setPopup((current) => current ? { ...current, fields: safeDraft } : current);
      setEditingMission(false);
      if (missionNumberCaptureStatus === 'ready') setMissionNumberCaptureStatus('saved');
    } catch (error) {
      setMissionSaveError(error instanceof Error ? error.message : 'ذخیرهٔ مأموریت انجام نشد.');
    } finally {
      setMissionSaving(false);
    }
  };
  const transferMission = async (retryPending = false) => {
    if (!popup.onTransferMission || missionTransferBusy) return;
    const handoffId = window.crypto.randomUUID();
    setMissionTransferBusy(true);
    setMissionTransferResult(null);
    setPendingRecoveryHandoffId('');
    setMissionNumberCaptureStatus('');
    try {
      const missionKey = popup.missionKey || JSON.stringify(popup.fields.map((field) => `${field.label}:${field.value}`));
      const transferResult = await popup.onTransferMission(handoffId, missionKey, retryPending);
      const result = retryPending && transferResult.status === 'pending-number'
        ? { status: 'extension-reload-required' as const }
        : transferResult;
      setMissionTransferResult(result);
      const reusableHandoffId = result.status === 'filled'
        ? handoffId
        : result.status === 'pending-number' && result.missionMatches ? result.handoffId ?? '' : '';
      setMissionHandoffId(reusableHandoffId);
      setPendingRecoveryHandoffId(result.status === 'pending-number' && !result.missionMatches ? result.handoffId ?? '' : '');
    } catch {
      setMissionTransferResult({ status: 'failed' });
    } finally {
      setMissionTransferBusy(false);
    }
  };
  const stageManualMissionNumber = () => {
    const value = manualMissionNumber.trim();
    if (!value) return;
    const currentNumber = missionDraft.find((field) => field.key === 'missionNumber')?.value.trim() ?? '';
    if (currentNumber && currentNumber !== '—' && currentNumber !== value) {
      setCapturedMissionNumber(value);
      setMissionNumberCaptureStatus('conflict');
      return;
    }
    setMissionDraft((current) => current.some((field) => field.key === 'missionNumber')
      ? current.map((field) => field.key === 'missionNumber' ? { ...field, value } : field)
      : [...current, { key: 'missionNumber', label: 'شماره', value }]);
    setCapturedMissionNumber(value);
    setManualMissionNumber('');
    setMissionNumberCaptureStatus('ready');
    setEditingMission(true);
    setExpanded(true);
  };
  const captureMissionNumber = async (handoffId = missionHandoffId) => {
    if (!popup.onCaptureMissionNumber || missionNumberCaptureBusy) return;
    setMissionNumberCaptureBusy(true);
    setMissionNumberCaptureStatus('');
    try {
      const result = await popup.onCaptureMissionNumber(handoffId);
      if (result.status !== 'captured') {
        setMissionNumberCaptureStatus(result.status === 'not-ready' ? 'not-ready' : 'failed');
        return;
      }
      setCapturedMissionNumber(result.missionNumber);
      setMissionHandoffId('');
      setPendingRecoveryHandoffId('');
      setMissionTransferResult(null);
      const currentNumber = missionDraft.find((field) => field.key === 'missionNumber')?.value.trim() ?? '';
      if (currentNumber && currentNumber !== '—' && currentNumber !== result.missionNumber) {
        setMissionNumberCaptureStatus('conflict');
        return;
      }
      setMissionDraft((current) => {
        const hasNumberField = current.some((field) => field.key === 'missionNumber');
        return hasNumberField
          ? current.map((field) => field.key === 'missionNumber' ? { ...field, value: result.missionNumber } : field)
          : [...current, { key: 'missionNumber', label: 'شماره', value: result.missionNumber }];
      });
      setMissionNumberCaptureStatus('ready');
      setEditingMission(true);
      setExpanded(true);
    } catch {
      setMissionNumberCaptureStatus('failed');
    } finally {
      setMissionNumberCaptureBusy(false);
    }
  };
  const electricityDetails = [
    ...(popup.system?.electricityBillId ? [{ label: '\u0634\u0646\u0627\u0633\u0647 \u0642\u0628\u0636 \u0628\u0631\u0642', value: popup.system.electricityBillId }] : []),
    ...(popup.electricityDetails ?? []),
  ].filter((detail, index, details) => detail.value.trim() && details.findIndex((candidate) => candidate.label === detail.label && candidate.value === detail.value) === index);
  const copyAll = async () => {
    const copyText = popup.system
      ? `سامانه ${canonicalCode} موقعیت ${canonicalTitle}\nمحور ${popup.system.announcedAxis || '—'}${popup.system.axisCode ? ` (${popup.system.axisCode})` : ''}`
      : `${canonicalCode ? `${canonicalCode}\n` : ''}${canonicalTitle}\n${visibleFields.map((field) => `${field.label}: ${field.value}`).join('\n')}`;
    if (popup.previewBeforeCopy) { setCopyPreview(copyText); return; }
    await navigator.clipboard.writeText(copyText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1000);
  };
  const copyCode = async () => {
    await navigator.clipboard.writeText(canonicalCode);
    setCodeCopied(true);
    window.setTimeout(() => setCodeCopied(false), 900);
  };
  const coordinates = popup.system && hasRahcomCoordinates(popup.system)
    ? formatRahcomCoordinates(popup.system.latitude, popup.system.longitude)
    : '';
  const incidentTypeLabel = popup.system?.incidentType === 'THEFT' ? 'سرقت' : popup.system?.incidentType === 'DAMAGE' ? 'تخریب' : popup.system?.incidentType === 'THEFT_AND_DAMAGE' ? 'سرقت و تخریب' : popup.system?.incidentType === 'WIDENING_RELOCATION' ? 'تعریض و جابجایی' : '';
  const provinceLabel = popup.system
    ? iranProvinces.find(([id]) => id === popup.system?.province)?.[1] ?? popup.system.province
    : '';
  const expandedSections: RahcomInformationSection[] = popup.kind === 'site'
    ? [{ title: popup.title, fields: popup.fields, kind: 'site' }]
    : popup.system
    ? [
        {
          title: 'سامانه و موقعیت',
          fields: [
            { label: 'کد سامانه', value: popup.system.systemCode },
            { label: 'نام سامانه', value: popup.system.systemName },
            { label: 'استان', value: provinceLabel },
            { label: 'نام ایستگاه', value: popup.system.stationName || '—' },
            { label: 'کد تجمیع', value: popup.system.aggregationCode || '—' },
            { label: 'نام محور', value: popup.system.announcedAxis || '—' },
            { label: 'کد محور', value: popup.system.axisCode || '—' },
            { label: 'مختصات', value: coordinates || '—' },
            { label: 'عرض جغرافیایی', value: String(popup.system.latitude ?? '—') },
            { label: 'طول جغرافیایی', value: String(popup.system.longitude ?? '—') },
          ],
        },
        {
          title: 'برق و تجهیزات',
          kind: 'electricity',
          fields: [
            { label: 'شناسه قبض برق', value: popup.system.electricityBillId || '—' },
            { label: 'IP سیم‌کارت', value: popup.system.simIp || '—' },
            { label: 'IP رادار', value: popup.system.radarIp || '—' },
            { label: 'IP دوربین', value: popup.system.cameraIp || '—' },
            { label: 'IP کامپیوتر', value: popup.system.pcIp || '—' },
            { label: 'IP روتر', value: popup.system.routerIp || '—' },
            { label: 'IP لپ‌تاپ', value: popup.system.laptopIp || '—' },
          ],
        },
        {
          title: 'وضعیت و توضیحات',
          fields: [
            { label: 'نوع سرقت و تخریب', value: incidentTypeLabel || 'ندارد' },
            { label: 'جزئیات سرقت و تخریب', value: popup.system.incidentDetails || '—' },
            { label: 'قطعی زمان‌بر', value: popup.system.longOutage ? 'دارد' : 'ندارد' },
            { label: 'دلیل قطعی زمان‌بر', value: popup.system.longOutageReason ? rahcomLongOutageReasonLabel(popup.system.longOutageReason, popup.system.longOutageDetails) : '—' },
            { label: 'توضیحات قطعی زمان‌بر', value: popup.system.longOutageDetails || '—' },
            { label: 'توضیحات سامانه', value: popup.system.details || '—' },
          ],
        },
        {
          title: 'اطلاعات ثبت',
          fields: [
            { label: 'تاریخ ایجاد', value: new Date(popup.system.createdAt).toLocaleString('fa-IR') },
            { label: 'آخرین ویرایش', value: new Date(popup.system.updatedAt).toLocaleString('fa-IR') },
          ],
        },
      ]
    : [{ title: canonicalTitle, fields: popup.fields }];
  const googleMapsUrl = () => {
    const [latitude, longitude] = coordinates.split(', ');
    return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  };
  const appShell = document.querySelector<HTMLElement>('.erp-app-shell');
  // Keep the compact popup on its original document-level theme. Expanded
  // details live inside the app shell so they inherit the active workspace theme.
  const portalRoot = expanded ? appShell ?? document.body : document.body;
  const copyElectricityDetail = (detail: RahcomElectricityDetail) => {
    const copyKey = `${detail.label}:${detail.value}`;
    void navigator.clipboard.writeText(detail.value).then(() => {
      setElectricityCopiedKey(copyKey);
      window.setTimeout(() => setElectricityCopiedKey(''), 900);
    });
  };
  return createPortal(<>
  <div className="fixed inset-0 z-[1000] bg-transparent" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
    <RahcomInformationWindow expanded={expanded} title={canonicalTitle} position={popup.position} bounds={contentBounds}>
      <div className={`rahcom-system-popup${expanded ? ' rahcom-system-popup-expanded' : ''}`}>
        {popup.kind === 'site' ? <RahcomSite title={canonicalTitle} code={canonicalCode} fields={visibleFields} copiedCode={codeCopied} /> : <RahcomInformation title={canonicalTitle} code={canonicalCode} fields={visibleFields} copiedCode={codeCopied} onCopyCode={popup.system ? () => void copyCode() : undefined} axis={popup.system ? { name: popup.system.announcedAxis ?? '', code: popup.system.axisCode ?? undefined } : undefined} />}
        {popup.kind === 'site' && editingSiteType && <RahcomSiteEdit value={siteTypeDraft} onChange={setSiteTypeDraft} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); saveSiteType(); } if (event.key === 'Escape') setEditingSiteType(false); }} />}
        <div className={`rahcom-popup-actions${expanded ? ' rahcom-popup-actions-expanded' : ''}`}>
          {popup.kind === 'mission' && popup.onTransferMission && <button type="button" onClick={() => void transferMission()} disabled={missionTransferBusy} aria-label={uiMessage(locale, 'missionCrmTransfer')} title={uiMessage(locale, 'missionCrmTransfer')} className="disabled:opacity-50">{missionTransferBusy ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Send size={16} />}</button>}
          {popup.kind === 'mission' && popup.onCaptureMissionNumber && missionHandoffId && <button type="button" onClick={() => void captureMissionNumber()} disabled={missionNumberCaptureBusy} aria-label={uiMessage(locale, 'missionCrmCaptureNumber')} title={uiMessage(locale, 'missionCrmCaptureNumber')} className="disabled:opacity-50">{missionNumberCaptureBusy ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Hash size={16} />}</button>}
          <button type="button" className="danger" onClick={close} aria-label="بستن" title="بستن"><X size={16} /></button>
          {popup.onShowAttachments && <button type="button" onClick={() => { popup.onShowAttachments?.(); close(); }} aria-label="نمایش تصاویر سند" title="نمایش تصاویر سند"><Images size={16} /></button>}
          {editingMission && popup.onSaveMission ? <>
            <button type="button" onClick={() => void saveMission()} disabled={missionSaving} aria-label="ذخیرهٔ مأموریت" title="ذخیرهٔ مأموریت" className="disabled:opacity-50">{missionSaving ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Check size={16} />}</button>
            <button type="button" onClick={() => { setMissionDraft(popup.fields as RahcomMissionPopupField[]); setMissionSaveError(''); setEditingMission(false); }} disabled={missionSaving} aria-label="انصراف از ویرایش" title="انصراف از ویرایش"><X size={16} /></button>
          </> : editingSiteType && popup.onSaveEdit ? <>
            <button type="button" onClick={saveSiteType} aria-label={uiMessage(locale, 'rahcomSave')} title={uiMessage(locale, 'rahcomSave')}><Check size={16} /></button>
            <button type="button" onClick={() => setEditingSiteType(false)} aria-label={uiMessage(locale, 'rahcomCancel')} title={uiMessage(locale, 'rahcomCancel')}><X size={16} /></button>
          </> : popup.kind === 'mission' && popup.onSaveMission ? <button type="button" onClick={() => { setMissionDraft((popup.fields as RahcomMissionPopupField[]).map((field) => ({ ...field, value: field.value === '—' ? '' : field.value }))); setMissionSaveError(''); setEditingMission(true); setExpanded(true); }} aria-label="ویرایش مأموریت" title="ویرایش مأموریت">{expanded ? <RahcomFilledEditIcon /> : <RahcomOutlineEditIcon />}</button> : (popup.onEdit || popup.onSaveEdit) && <button type="button" onClick={() => {
            if (popup.kind === 'site' && popup.onSaveEdit) {
              setSiteTypeDraft(popup.editValue ?? 'USO');
              setEditingSiteType(true);
              return;
            }
            const edit = popup.onEdit;
            close();
            edit?.();
          }} aria-label={uiMessage(locale, popup.kind === 'site' ? 'rahcomEditSiteType' : 'rahcomEditSystem')} title={uiMessage(locale, popup.kind === 'site' ? 'rahcomEditSiteType' : 'rahcomEditSystem')}>{expanded ? <RahcomFilledEditIcon /> : <RahcomOutlineEditIcon />}</button>}
          {!popup.system && <button type="button" data-popup-action="expand" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)} aria-label={expanded ? 'کوچک‌کردن پنجره' : 'نمایش جزئیات'} title={expanded ? 'کوچک‌کردن پنجره' : 'نمایش جزئیات'}>{expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>}
          {popup.system && <button type="button" data-popup-action="electricity" aria-expanded={panel === 'electricity'} onClick={() => setPanel((current) => current === 'electricity' ? null : 'electricity')} aria-label="اطلاعات برق" title="اطلاعات برق"><Zap size={16} /></button>}
          {popup.system && <button type="button" onClick={() => void copyAll()} aria-label="کپی اطلاعات" title="کپی اطلاعات">{copied ? <Check size={16} /> : <Copy size={16} />}</button>}
          {popup.system && hasRahcomCoordinates(popup.system) && <button type="button" data-popup-action="route" aria-expanded={panel === 'location'} onClick={() => setPanel((current) => current === 'location' ? null : 'location')} aria-label="مسیریابی و مختصات" title="مسیریابی و مختصات"><MapPin size={16} /></button>}
          {popup.system && <button type="button" data-popup-action="history" aria-expanded={panel === 'history'} onClick={() => setPanel((current) => current === 'history' ? null : 'history')} aria-label="تاریخچه مراجعات" title="تاریخچه مراجعات"><ClipboardList size={16} /></button>}
          {popup.system && <button type="button" data-popup-action="expand" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)} aria-label={expanded ? 'کوچک‌کردن پنجره' : 'نمایش جزئیات سامانه'} title={expanded ? 'کوچک‌کردن پنجره' : 'نمایش جزئیات سامانه'}>{expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>}
        </div>
        {missionTransferBusy && <p role="status" className="mt-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-foreground">{uiMessage(locale, 'missionCrmTransferWorking')}</p>}
        {missionTransferResult && <div role="status" className="mt-2 space-y-1 rounded-lg border border-border bg-background px-3 py-2 text-xs leading-5 text-foreground">
          <p>{uiMessage(locale, ({
            filled: 'missionCrmTransferSuccess',
            'no-form': 'missionCrmTransferNoForm',
            'multiple-forms': 'missionCrmTransferMultipleForms',
            'no-fields': 'missionCrmTransferNoFields',
            'no-extension': 'missionCrmTransferNoExtension',
            failed: 'missionCrmTransferFailed',
            rejected: 'missionCrmTransferFailed',
            'tabs-not-connected': 'missionCrmTabsNotConnected',
            'existing-number': 'missionCrmNumberExists',
            'pending-number': 'missionCrmNumberPending',
            'extension-reload-required': 'missionCrmExtensionReloadRequired',
          } as const)[missionTransferResult.status])}</p>
          {missionTransferResult.filledFields?.length ? <p className="text-muted-foreground">پرشده: {missionCrmFieldList(missionTransferResult.filledFields)}</p> : null}
          {missionTransferResult.skippedFields?.length ? <p className="text-destructive">در CRM پیدا یا پذیرفته نشد: {missionCrmFieldList(missionTransferResult.skippedFields)}</p> : null}
          {missionTransferResult.missingDataFields?.length ? <p className="text-muted-foreground">در اطلاعات این ردیف مقدار ندارد: {missionCrmFieldList(missionTransferResult.missingDataFields)}</p> : null}
          {pendingRecoveryHandoffId && <button type="button" onClick={() => void captureMissionNumber(pendingRecoveryHandoffId)} disabled={missionNumberCaptureBusy} className="rounded-md border border-primary/40 px-2 py-1 text-xs font-medium text-primary disabled:opacity-50">{uiMessage(locale, 'missionCrmCaptureNumber')}</button>}
          {missionTransferResult.status === 'existing-number' && popup.onCaptureMissionNumber && <button type="button" onClick={() => void captureMissionNumber('')} disabled={missionNumberCaptureBusy} className="rounded-md border border-primary/40 px-2 py-1 text-xs font-medium text-primary disabled:opacity-50">{uiMessage(locale, 'missionCrmCaptureNumber')}</button>}
          {['filled', 'pending-number', 'existing-number'].includes(missionTransferResult.status) && <div className="flex gap-2 pt-1">
            <input value={manualMissionNumber} onChange={(event) => setManualMissionNumber(event.target.value)} inputMode="text" autoComplete="off" aria-label={uiMessage(locale, 'missionCrmEnterNumber')} placeholder={uiMessage(locale, 'missionCrmEnterNumber')} className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground" />
            <button type="button" onClick={stageManualMissionNumber} disabled={!manualMissionNumber.trim()} className="rounded-md border border-primary/40 px-2 py-1 text-xs font-medium text-primary disabled:opacity-50">{uiMessage(locale, 'missionCrmUseNumber')}</button>
          </div>}
          {['pending-number', 'extension-reload-required', 'existing-number'].includes(missionTransferResult.status) && <button type="button" onClick={() => void transferMission(true)} disabled={missionTransferBusy} className="rounded-md border border-destructive/40 px-2 py-1 text-xs font-medium text-destructive disabled:opacity-50">{uiMessage(locale, 'missionCrmRetryTransfer')}</button>}
          {missionTransferResult.manualFields?.length ? <p className="text-muted-foreground">CRM هنوز باید دستی تکمیل شود: {missionCrmFieldList(missionTransferResult.manualFields)}</p> : null}
        </div>}
        {missionNumberCaptureBusy && <p role="status" className="mt-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-foreground">{uiMessage(locale, 'missionCrmTransferWorking')}</p>}
        {missionNumberCaptureStatus && <div role="status" className="mt-2 space-y-1 rounded-lg border border-border bg-background px-3 py-2 text-xs leading-5 text-foreground">
          <p>{uiMessage(locale, ({
            ready: 'missionCrmNumberReady',
            conflict: 'missionCrmNumberConflict',
            saved: 'missionCrmNumberSaved',
            'not-ready': 'missionCrmNumberNotReady',
            failed: 'missionCrmTransferFailed',
          } as const)[missionNumberCaptureStatus])}</p>
          {capturedMissionNumber && <bdi dir="ltr" className="inline-block rounded bg-muted px-2 py-1 font-mono">{capturedMissionNumber}</bdi>}
        </div>}
        {panel === 'electricity' && <RahcomElectricity details={electricityDetails} copiedKey={electricityCopiedKey} onCopy={copyElectricityDetail} />}
        {expanded && (popup.kind === 'mission'
          ? <RahcomMissionDetails fields={missionDraft} editing={editingMission} onChange={updateMissionDraft} people={popup.missionPeople} error={missionSaveError} />
          : <RahcomInformationDetails sections={expandedSections} />)}
        {panel === 'location' && popup.system && hasRahcomCoordinates(popup.system) && <div className="mt-1 flex min-h-9 items-center gap-1.5 text-xs">
          {coordinates && <><bdi dir="ltr" className="min-w-0 shrink-0 text-end text-foreground">{coordinates}</bdi><button type="button" onClick={() => { void navigator.clipboard.writeText(coordinates).then(() => { setCoordinatesCopied(true); window.setTimeout(() => setCoordinatesCopied(false), 900); }); }} className="rahcom-popup-icon-button rounded-md" aria-label="کپی مختصات" title="کپی مختصات">{coordinatesCopied ? <Check size={16} /> : <Copy size={16} />}</button><a href={googleMapsUrl()} target="_blank" rel="noreferrer" className="rahcom-popup-icon-button rounded-md font-bold text-base text-[#4285f4] hover:bg-muted" aria-label="Google Maps" title="Google Maps">G</a><button type="button" onClick={() => { if (!popup.system) return; window.dispatchEvent(new CustomEvent('rahyar:show-system-on-map', { detail: { systemId: popup.system.id, systemCode: popup.system.systemCode } })); close(); }} className="rahcom-popup-icon-button rounded-md" aria-label="نمایش سامانه روی نقشه" title="نمایش روی نقشه"><MapPinned size={16} /></button></>}
          {!coordinates && <span className="px-2 py-1 text-muted-foreground">مختصات برای این سامانه ثبت نشده است.</span>}
        </div>}
        {panel === 'history' && <div className="mt-1 max-h-64 overflow-y-auto rounded-lg border border-border bg-background p-2">{popup.system ? <RahcomSystemHistory system={popup.system} /> : <span className="text-xs text-muted-foreground">سامانهٔ متناظر پیدا نشد.</span>}</div>}
      </div>
    </RahcomInformationWindow>
  </div>
  <RahcomCopyPreview open={Boolean(copyPreview)} title={uiMessage(locale, 'rahcomCopy')} text={copyPreview} locale={locale} onClose={() => setCopyPreview('')} />
  </>, portalRoot);
}
