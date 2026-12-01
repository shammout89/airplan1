'use client';

import {useEffect, useMemo, useRef, useState} from 'react';
import {useLanguage} from './LanguageProvider';
import {t, type Lang} from '../../lib/i18n';
import {
  BookOpen,
  Boxes,
  ClipboardList,
  Compass,
  Layers,
  Plane,
  PlaneTakeoff,
  Search,
  Settings2,
  X,
} from 'lucide-react';
import {
  GlobalSearchResult,
  SearchRecordLike,
  SearchResultKind,
  searchWorkspace,
} from '../../lib/global-search';

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
  aircraft: SearchRecordLike[];
  tasks: SearchRecordLike[];
  flights?: SearchRecordLike[];
  programs: SearchRecordLike[];
  planningItems: SearchRecordLike[];
  navigationItems: Array<{ key: string; label: string }>;
  settingsItems: Array<{ id: string; title: string; description?: string; topic?: string }>;
  onSelect: (result: GlobalSearchResult) => void;
}

const KIND_LABELS = (lang: Lang): Record<SearchResultKind, string> => ({
  navigation: t(lang,'gs.screen','شاشة'),
  settings: t(lang,'gs.settings','إعدادات'),
  aircraft: t(lang,'gs.aircraft','طائرة'),
  task: t(lang,'gs.task','مهمة'),
  flight: t(lang,'gs.flight','رحلة'),
  program: t(lang,'gs.program','برنامج'),
  package: t(lang,'gs.package','حزمة عمل'),
  component: t(lang,'gs.component','مكوّن'),
});

function KindIcon({ kind }: { kind: SearchResultKind }) {
  switch (kind) {
    case 'aircraft':
      return <Plane size={16} />;
    case 'task':
      return <ClipboardList size={16} />;
    case 'flight':
      return <PlaneTakeoff size={16} />;
    case 'program':
      return <BookOpen size={16} />;
    case 'package':
      return <Layers size={16} />;
    case 'component':
      return <Boxes size={16} />;
    case 'settings':
      return <Settings2 size={16} />;
    default:
      return <Compass size={16} />;
  }
}

export default function GlobalSearch({
  open,
  onClose,
  aircraft,
  tasks,
  flights,
  programs,
  planningItems,
  navigationItems,
  settingsItems,
  onSelect,
}: GlobalSearchProps) {
  const {lang}=useLanguage();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 10);
    return () => clearTimeout(timer);
  }, [open]);

  const results = useMemo(
    () =>
      searchWorkspace({
        query,
        aircraft,
        tasks,
        flights,
        programs,
        planningItems,
        navigationItems,
        settingsItems,
        limit: 16,
      }),
    [query, aircraft, tasks, flights, programs, planningItems, navigationItems, settingsItems]
  );

  if (!open) return null;

  const safeIndex = results.length ? Math.min(activeIndex, results.length - 1) : 0;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length ? (prev - 1 + results.length) % results.length : 0
      );
      return;
    }
    if (e.key === 'Enter' && results[safeIndex]) {
      e.preventDefault();
      onSelect(results[safeIndex]);
    }
  }

  return (
    <div
      className="overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="modal global-search-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t(lang,'gs.title','البحث الشامل')}
        onKeyDown={handleKeyDown}
      >
        <div className="global-search-bar">
          <Search size={18} />
          <input
            ref={inputRef}
            type="search"
            aria-label={t(lang,'gs.searchIn','ابحث في الطائرات والرحلات والمهام وحزم العمل والشاشات')}
            placeholder={t(lang,'gs.placeholder','ابحث عن طائرة، رحلة، مهمة، مرجع MPD، حزمة عمل، مكوّن أو شاشة…')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
          />
          <kbd className="kbd-hint">Esc</kbd>
          <button type="button" className="iconbutton" onClick={onClose} aria-label={t(lang,'gs.close','إغلاق البحث')}>
            <X size={18} />
          </button>
        </div>

        <div className="global-search-results" role="listbox" aria-label={t(lang,'gs.results','نتائج البحث')}>
          {results.length ? (
            results.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === safeIndex}
                className={`global-search-item${idx === safeIndex ? ' active' : ''}`}
                onClick={() => onSelect(item)}
                onMouseEnter={() => setActiveIndex(idx)}
              >
                <span className="global-search-icon">
                  <KindIcon kind={item.kind} />
                </span>
                <span className="global-search-text">
                  <strong>{item.title}</strong>
                  <small>{item.subtitle}</small>
                </span>
                <span className="badge">{KIND_LABELS(lang)[item.kind]}</span>
              </button>
            ))
          ) : (
            <div className="empty">{t(lang,'gs.noResults','لا توجد نتائج مطابقة لـ')} «{query}». {t(lang,'gs.tryReg','جرّب تسجيل الطائرة أو مرجع المهمة.')}</div>
          )}
        </div>

        <div className="global-search-foot">
          <span>{t(lang,'gs.shortcutOpen','اختصار الفتح')}: Ctrl+K</span>
          <span>{t(lang,'gs.navEnter','التنقل بالأسهم والفتح بـ Enter')}</span>
        </div>
      </section>
    </div>
  );
}
