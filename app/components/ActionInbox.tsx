'use client';

import { useMemo, useState } from 'react';
import { useLanguage } from './LanguageProvider';
import { t } from '../../lib/i18n';
import { AlertTriangle, ArrowUpLeft, CheckCircle2, ClipboardCheck, Inbox, Send } from 'lucide-react';
import {
  ActionInboxItem,
  InboxAccomplishmentRecord,
  InboxAssignmentRecord,
  InboxPlaneRecord,
  InboxPlanningItem,
  InboxTaskRecord,
  buildActionInbox,
} from '../../lib/action-inbox';

interface ActionInboxProps {
  session: { userId?: string; role?: string; permissions?: string[] } | null;
  aircraft: InboxPlaneRecord[];
  tasks: InboxTaskRecord[];
  accomplishments?: InboxAccomplishmentRecord[];
  planningItems: InboxPlanningItem[];
  assignments: InboxAssignmentRecord[];
  onAction: (item: ActionInboxItem) => void;
}

function ActionBadge({ kind }: { kind: ActionInboxItem['actionKind'] }) {
  const { lang } = useLanguage();
  if (kind === 'execute_overdue') {
    return (
      <span className="badge overdue">
        <AlertTriangle size={12} /> {t(lang,'ai.overdue','مستحق / متجاوز')}
      </span>
    );
  }
  if (kind === 'approve' || kind === 'execute_approve') {
    return (
      <span className="badge soon">
        <CheckCircle2 size={12} /> {kind === 'execute_approve' ? t(lang,'ai.awaitExecApprove','بانتظار اعتماد التنفيذ') : t(lang,'ai.awaitApprove','بانتظار الاعتماد')}
      </span>
    );
  }
  if (kind === 'review' || kind === 'execute_review') {
    return (
      <span className="badge soon">
        <ClipboardCheck size={12} /> {kind === 'execute_review' ? t(lang,'ai.awaitExecReview','بانتظار مراجعة التنفيذ') : t(lang,'ai.awaitReview','بانتظار المراجعة')}
      </span>
    );
  }
  return (
    <span className="badge">
      <Send size={12} /> {kind === 'execute_submit' ? t(lang,'ai.execDraft','مسودة تنفيذ') : t(lang,'ai.draft','مسودة')}
    </span>
  );
}

export default function ActionInbox({
  session,
  aircraft,
  tasks,
  accomplishments = [],
  planningItems,
  assignments,
  onAction,
}: ActionInboxProps) {
  const { lang } = useLanguage();
  const [onlyMine, setOnlyMine] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const items = useMemo(
    () =>
      buildActionInbox({
        session,
        aircraft,
        tasks,
        accomplishments,
        planningItems,
        assignments,
      }),
    [session, aircraft, tasks, accomplishments, planningItems, assignments]
  );

  const mineCount = items.filter((i) => i.assignedToMe).length;
  const visibleItems = onlyMine ? items.filter((i) => i.assignedToMe) : items;
  const displayed = showAll ? visibleItems : visibleItems.slice(0, 6);

  return (
    <section className="panel action-inbox" aria-label={t(lang,'ai.aria','صندوق الإجراءات المعلقة')}>
      <div className="sectionhead">
        <div>
          <div className="action-inbox-title">
            <Inbox size={18} />
            <h2>{t(lang,'ai.title','صندوق الإجراءات المعلقة')}</h2>
            <span className="badge ok">{items.length} {t(lang,'ai.action','إجراء')}</span>
          </div>
          <p>{t(lang,'ai.onlyAvailable','يعرض فقط المهام وحزم العمل المتاحة لصلاحياتك مع احترام فصل مهام الإعداد والمراجعة والاعتماد.')}</p>
        </div>
        <div className="action-inbox-controls">
          <button
            type="button"
            className={onlyMine ? 'primary' : 'secondary'}
            aria-pressed={onlyMine}
            onClick={() => setOnlyMine((v) => !v)}
          >
            {t(lang,'ai.assignedToMe','المعيّن لي')} ({mineCount})
          </button>
        </div>
      </div>

      {displayed.length ? (
        <div className="action-inbox-list">
          {displayed.map((item) => (
            <div className="action-inbox-row" key={item.id}>
              <div className="action-inbox-meta">
                <div className="action-inbox-badges">
                  <ActionBadge kind={item.actionKind} />
                  {item.assignedToMe && <span className="assignment-badge mine">{t(lang,'ai.assignedToMe','المعيّن لي')}</span>}
                </div>
                <strong>{item.title}</strong>
                <small>{item.subtitle}</small>
              </div>
              <button type="button" className="secondary" onClick={() => onAction(item)}>
                {item.actionLabel}
                <ArrowUpLeft size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty">
          {onlyMine
            ? t(lang,'ai.noMine','لا توجد عناصر معلقة معيّنة لك حاليًا.')
            : t(lang,'ai.none','لا توجد إجراءات معلقة تتطلب تدخلك وفق صلاحياتك الحالية.')}
        </div>
      )}

      {visibleItems.length > 6 && (
        <div className="action-inbox-foot">
          <button type="button" className="link" onClick={() => setShowAll((v) => !v)}>
            {showAll ? t(lang,'ai.show6','عرض 6 عناصر فقط') : `${t(lang,'ai.showAll','عرض جميع الإجراءات')} (${visibleItems.length})`}
          </button>
        </div>
      )}
    </section>
  );
}
