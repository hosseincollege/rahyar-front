'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { jalaliDateToGregorian, todayJalaliDate } from '@/lib/api/rahcom/jalali-date';
import { uiMessage } from '@/lib/ui-messages';
import { useRahcomDate } from './rahcom-date';

function persianParts(isoDate: string) {
  const parts = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
    timeZone: 'Asia/Tehran', year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(new Date(`${isoDate}T12:00:00Z`));
  const get = (type: 'year' | 'month' | 'day') => Number(parts.find((part) => part.type === type)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

function shiftedMonth(year: number, month: number, delta: number) {
  const value = year * 12 + month - 1 + delta;
  return { year: Math.floor(value / 12), month: ((value % 12) + 12) % 12 + 1 };
}

function shiftIsoDay(isoDate: string, delta: number) {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function localizedWeekdayInitial(label: string, locale: string) {
  const characters = Array.from(label.trim());
  return (locale.startsWith('zh') ? characters.at(-1) : characters[0]) ?? label;
}

function jalaliTextFromGregorian(isoDate: string) {
  const { year, month, day } = persianParts(isoDate);
  return `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
}

function startOfPersianWeek(isoDate: string) {
  const dayOfWeek = new Date(`${isoDate}T12:00:00Z`).getUTCDay();
  return shiftIsoDay(isoDate, -((dayOfWeek + 1) % 7));
}

export function RahcomHeaderDate({ loadMarkedDates, compact = false }: { loadMarkedDates?: (from: string, to: string) => Promise<string[]>; compact?: boolean }) {
  const { locale } = usePreferences();
  const { dateText, setDateText, date } = useRahcomDate();
  const direction = getLocaleDirection(locale);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const fallbackDate = useMemo(() => jalaliDateToGregorian(todayJalaliDate()) ?? new Date().toISOString().slice(0, 10), []);
  const activeDate = date ?? fallbackDate;
  const selectedDate = useMemo(() => date ? persianParts(date) : null, [date]);
  const activeMonth = useMemo(() => persianParts(activeDate), [activeDate]);
  const [open, setOpen] = useState(false);
  const [markedDates, setMarkedDates] = useState<string[]>([]);
  const [weekOpen, setWeekOpen] = useState(false);
  const [weekStart, setWeekStart] = useState(() => startOfPersianWeek(activeDate));
  const [popoverPosition, setPopoverPosition] = useState<{ top: number; left: number } | null>(null);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() => persianParts(activeDate));
  useEffect(() => {
    if (!open && !weekOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!wrapperRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
        setOpen(false);
        setWeekOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); setWeekOpen(false); } };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('pointerdown', onPointerDown); window.removeEventListener('keydown', onKeyDown); };
  }, [open, weekOpen]);
  useEffect(() => {
    if (!open && !weekOpen) return;
    const updatePosition = () => {
      const anchor = wrapperRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const width = weekOpen ? Math.min(208, window.innerWidth - 24) : Math.min(336, window.innerWidth - 24);
      const height = open ? 420 : 300;
      const left = Math.max(12, Math.min(anchor.right - width, window.innerWidth - width - 12));
      const top = anchor.bottom + height + 12 <= window.innerHeight
        ? anchor.bottom + 8
        : Math.max(12, anchor.top - height - 8);
      setPopoverPosition({ top, left });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, weekOpen]);
  const firstDay = jalaliDateToGregorian(`${viewMonth.year}/${viewMonth.month}/1`);
  const nextMonth = shiftedMonth(viewMonth.year, viewMonth.month, 1);
  const nextFirstDay = jalaliDateToGregorian(`${nextMonth.year}/${nextMonth.month}/1`);
  const monthLabel = firstDay
    ? new Intl.DateTimeFormat(locale, { calendar: 'persian', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${firstDay}T12:00:00Z`))
    : '';
  const days = firstDay && nextFirstDay
    ? Math.round((Date.parse(`${nextFirstDay}T12:00:00Z`) - Date.parse(`${firstDay}T12:00:00Z`)) / 86_400_000)
    : 31;
  const leadingEmptyDays = firstDay ? (new Date(`${firstDay}T12:00:00Z`).getUTCDay() + 1) % 7 : 0;
  useEffect(() => {
    if (!open || !loadMarkedDates || !firstDay || !nextFirstDay) return;
    let active = true;
    const last = new Date(`${nextFirstDay}T12:00:00Z`); last.setUTCDate(last.getUTCDate() - 1);
    // Let the calendar paint before starting the optional marked-date request.
    const frame = window.requestAnimationFrame(() => {
      void loadMarkedDates(firstDay, last.toISOString().slice(0, 10)).then((dates) => { if (active) setMarkedDates(dates); }).catch(() => { if (active) setMarkedDates([]); });
    });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, [open, viewMonth.year, viewMonth.month, loadMarkedDates, firstDay, nextFirstDay]);
  const markedDayNumbers = useMemo(() => new Set(markedDates.flatMap((isoDate) => {
    const parts = persianParts(isoDate);
    return parts.year === viewMonth.year && parts.month === viewMonth.month ? [parts.day] : [];
  })), [markedDates, viewMonth.year, viewMonth.month]);
  const cells = useMemo(() => [
    ...Array.from({ length: leadingEmptyDays }, (_, index) => `empty-${index}` as const),
    ...Array.from({ length: days }, (_, index) => index + 1),
  ], [days, leadingEmptyDays]);
  const weekdayLabels = useMemo(() => {
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
    return Array.from({ length: 7 }, (_, index) => {
      const fullLabel = weekday.format(new Date(Date.UTC(2024, 0, 6 + index, 12))).trim();
      return { fullLabel, initial: localizedWeekdayInitial(fullLabel, locale) };
    });
  }, [locale]);
  const number = useMemo(() => new Intl.NumberFormat(locale, { useGrouping: false }), [locale]);
  const todayDateText = useMemo(() => jalaliTextFromGregorian(fallbackDate), [fallbackDate]);
  const toggleCalendar = () => {
    setWeekOpen(false);
    const anchor = wrapperRef.current?.getBoundingClientRect();
    if (anchor) {
      const width = Math.min(336, window.innerWidth - 24);
      const height = 420;
      const left = Math.max(12, Math.min(anchor.right - width, window.innerWidth - width - 12));
      const top = anchor.bottom + height + 12 <= window.innerHeight
        ? anchor.bottom + 8
        : Math.max(12, anchor.top - height - 8);
      setPopoverPosition({ top, left });
    }
    setViewMonth(activeMonth);
    setOpen((value) => !value);
  };
  const weekday = date
    ? new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))
    : uiMessage(locale, 'rahcomInvalidJalaliDate');
  const weekDays = Array.from({ length: 7 }, (_, index) => shiftIsoDay(weekStart, index));

  const chooseDay = (day: number) => {
    setDateText(`${viewMonth.year}/${String(viewMonth.month).padStart(2, '0')}/${String(day).padStart(2, '0')}`);
    setOpen(false);
  };

  return <div ref={wrapperRef} className={`rahcom-header-date-capsule group/date-capsule grid ${compact ? 'h-9' : 'h-10'} w-[11.5rem] shrink-0 grid-cols-[0.9fr_1fr] overflow-hidden rounded-full border bg-background transition-colors ${open ? 'border-primary bg-primary/5 text-primary' : 'border-border'}`}>
    <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={weekday} onClick={toggleCalendar} className={`flex h-full min-w-0 items-center justify-center whitespace-nowrap px-1 text-sm font-semibold transition-colors hover:bg-transparent ${open ? 'text-primary' : 'text-foreground group-hover/date-capsule:text-primary'}`}>
      {weekday}
    </button>
    <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={uiMessage(locale, 'rahcomVisitDate')} onClick={toggleCalendar} className={`flex h-full min-w-0 items-center justify-center whitespace-nowrap border-s px-1 font-mono text-[13px] font-medium tabular-nums transition-colors hover:bg-transparent ${open ? 'border-primary text-primary' : 'border-border text-foreground group-hover/date-capsule:text-primary'}`}>
      <span dir="ltr">{dateText}</span>
    </button>
    {(open || weekOpen) && popoverPosition && typeof document !== 'undefined' && createPortal(<div ref={popoverRef} dir={direction} role="dialog" aria-label={uiMessage(locale, 'rahcomVisitDate')} className={`fixed z-[9999] ${weekOpen ? 'w-[min(13rem,calc(100vw-1.5rem))]' : 'w-[min(21rem,calc(100vw-1.5rem))]'} rounded-2xl border border-border p-4 text-foreground shadow-2xl ring-1 ring-black/10 dark:ring-white/10`} style={{ top: popoverPosition.top, left: popoverPosition.left, backgroundColor: 'var(--card)' }}>
      {open ? <>
        <div className="mb-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => { setDateText(todayJalaliDate()); setViewMonth(persianParts(fallbackDate)); setOpen(false); }} className="min-h-9 rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{uiMessage(locale, 'rahcomGoToToday')}</button>
          <div className="flex items-center gap-2">
            <button type="button" aria-label={uiMessage(locale, 'rahcomPreviousMonth')} onClick={() => setViewMonth((month) => shiftedMonth(month.year, month.month, -1))} className="grid size-9 place-items-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{direction === 'rtl' ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}</button>
            <strong className="min-w-24 text-center text-sm font-bold text-foreground">{monthLabel}</strong>
            <button type="button" aria-label={uiMessage(locale, 'rahcomNextMonth')} onClick={() => setViewMonth((month) => shiftedMonth(month.year, month.month, 1))} className="grid size-9 place-items-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{direction === 'rtl' ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}</button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground" role="row">{weekdayLabels.map(({ fullLabel, initial }, index) => <span key={`${index}-${fullLabel}`} role="columnheader" aria-label={fullLabel} title={fullLabel} className="grid h-8 place-items-center">{initial}</span>)}</div>
        <div className="grid grid-cols-7 gap-1" role="rowgroup">
          {cells.map((day) => typeof day === 'string'
            ? <span key={day} aria-hidden="true" />
            : (() => {
              const selected = selectedDate?.year === viewMonth.year && selectedDate.month === viewMonth.month && selectedDate.day === day;
              const marked = markedDayNumbers.has(day);
              const today = todayDateText === `${viewMonth.year}/${String(viewMonth.month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
              const dayLabel = `${number.format(day)} ${monthLabel}`;
              const dayStyle = selected
                ? { borderStyle: 'solid', borderWidth: 0, borderRadius: '9999px', borderColor: 'transparent', color: '#000', backgroundColor: 'var(--primary)' }
                : marked
                  ? { borderStyle: 'solid', borderWidth: 2, borderRadius: '9999px', borderColor: 'var(--primary)', backgroundColor: 'transparent' }
                  : undefined;
              return <button key={day} type="button" role="gridcell" aria-label={dayLabel} aria-selected={selected} aria-current={today ? 'date' : undefined} onClick={() => chooseDay(day)} style={dayStyle} className={`grid aspect-square place-items-center rounded-full text-sm font-medium tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${selected ? 'font-bold text-black hover:bg-primary hover:text-black' : marked ? 'text-foreground hover:bg-primary/10 hover:text-primary' : today ? 'border border-primary/50 text-foreground hover:bg-primary/10' : 'text-foreground hover:bg-muted'}`}>{number.format(day)}</button>;
            })())}
        </div>
      </> : <>
        <div className="mb-3 flex items-center justify-between gap-2">
          <button type="button" aria-label="هفتهٔ قبل" onClick={() => setWeekStart((start) => shiftIsoDay(start, -7))} className="grid size-9 place-items-center rounded-lg border border-border text-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{direction === 'rtl' ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}</button>
          <strong className="whitespace-nowrap text-xs text-foreground">{new Intl.DateTimeFormat(locale, { calendar: 'persian', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${weekDays[0]}T12:00:00Z`))} – {new Intl.DateTimeFormat(locale, { calendar: 'persian', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${weekDays[6]}T12:00:00Z`))}</strong>
          <button type="button" aria-label="هفتهٔ بعد" onClick={() => setWeekStart((start) => shiftIsoDay(start, 7))} className="grid size-9 place-items-center rounded-lg border border-border text-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{direction === 'rtl' ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}</button>
        </div>
        <div className="space-y-1">
          {weekDays.map((day) => {
            const isSelected = day === date;
            const dayDate = new Intl.DateTimeFormat(locale, { calendar: 'persian', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));
            const weekdayLabel = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));
            const weekdayInitial = localizedWeekdayInitial(weekdayLabel, locale);
            return <button key={day} type="button" aria-label={`${weekdayLabel} ${dayDate}`} title={weekdayLabel} aria-pressed={isSelected} onClick={() => { setDateText(jalaliTextFromGregorian(day)); setWeekOpen(false); }} className={`flex min-h-9 w-full items-center justify-between rounded-lg px-3 text-xs transition-colors hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${isSelected ? 'bg-primary text-primary-foreground hover:bg-primary' : 'text-foreground'}`}><span className="min-w-6 text-center text-sm font-semibold">{weekdayInitial}</span><span className="text-[11px] tabular-nums">{dayDate}</span></button>;
          })}
        </div>
      </>}
    </div>, document.body)}
  </div>;
}
