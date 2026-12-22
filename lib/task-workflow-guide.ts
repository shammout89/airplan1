import { taskMode } from './task-approval';
import { tr, type Lang } from './i18n';

export type LifecycleStageStatus = 'done' | 'active' | 'pending' | 'blocked';

export interface LifecycleStage {
  key: 'prepare' | 'plan_approval' | 'execute_record' | 'execute_approval';
  step: number;
  title: string;
  status: LifecycleStageStatus;
  detail: string;
}

export interface TaskWorkflowGuide {
  stages: LifecycleStage[];
  summary: string;
  waitingOn: string;
  nextStep: string;
  executionBadgeLabel: string;
  executionGuidance: string | null;
  canCurrentUserActInExecution: boolean;
}

export interface TaskGuideTaskShape {
  name?: string;
  status?: string;
  reviewState?: string;
  programRevisionId?: string | null;
  schedule?: unknown;
  nextTaskId?: string | null;
  taskApproval?: {
    mode?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface TaskGuideAccomplishmentShape {
  state?: string | null;
  modified_by?: string | null;
  submitted_by?: string | null;
  reviewed_by?: string | null;
  [key: string]: unknown;
}

export interface TaskGuideProgramShape {
  state?: string | null;
  [key: string]: unknown;
}

export interface TaskGuideInput {
  lang?: Lang;
  taskData?: TaskGuideTaskShape | null;
  accomplishment?: TaskGuideAccomplishmentShape | null;
  program?: TaskGuideProgramShape | null;
  session?: {
    userId?: string;
    role?: string;
    permissions?: string[];
  } | null;
}

function hasPerm(permissions: string[] | undefined, perm: string): boolean {
  return Array.isArray(permissions) && permissions.includes(perm);
}

export function computeTaskWorkflowGuide({
  taskData,
  accomplishment,
  program,
  session,
  lang = 'ar',
}: TaskGuideInput): TaskWorkflowGuide {
  const t: TaskGuideTaskShape = taskData || {};
  const permissions = session?.permissions || [];
  const userId = session?.userId || '';
  const role = session?.role || '';
  const reviewState = t.reviewState || 'draft';
  const mode = taskMode(t);
  const needsInit = Boolean(t.programRevisionId && !t.schedule && !['closed', 'withdrawn'].includes(t.status ?? ''));
  const isClosed = t.status === 'closed';
  const isWithdrawn = t.status === 'withdrawn';
  const execState = accomplishment?.state || null;

  const canRecord = hasPerm(permissions, 'record_execution');
  const canEditTask = hasPerm(permissions, 'edit_task');
  const canSubmit = hasPerm(permissions, 'submit');
  const canReview = hasPerm(permissions, 'review');
  const canApprove = hasPerm(permissions, 'approve');

  // Stage statuses & guidance
  let stage1: LifecycleStage = {
    key: 'prepare',
    step: 1,
    title: tr(lang, 'إعداد وتخطيط المهمة'),
    status: 'done',
    detail: t.schedule ? tr(lang, 'الاستحقاق الآلي مهيأ') : tr(lang, 'بيانات التخطيط جاهزة'),
  };
  let stage2: LifecycleStage = {
    key: 'plan_approval',
    step: 2,
    title: tr(lang, 'اعتماد التخطيط'),
    status: reviewState === 'approved' ? 'done' : 'pending',
    detail: reviewState === 'approved' ? tr(lang, 'معتمد للتخطيط') : tr(lang, 'بانتظار الاعتماد'),
  };
  let stage3: LifecycleStage = {
    key: 'execute_record',
    step: 3,
    title: tr(lang, 'توثيق وإرسال التنفيذ'),
    status: 'pending',
    detail: tr(lang, 'بعد اعتماد التخطيط'),
  };
  let stage4: LifecycleStage = {
    key: 'execute_approval',
    step: 4,
    title: tr(lang, 'مراجعة واعتماد التنفيذ'),
    status: 'pending',
    detail: tr(lang, 'توليد المرة التالية / الإغلاق'),
  };

  let summary = '';
  let waitingOn = '';
  let nextStep = '';
  let executionBadgeLabel = tr(lang, 'التنفيذ: ينتظر اعتماد التخطيط');
  let executionGuidance: string | null = null;
  let canCurrentUserActInExecution = false;

  if (isWithdrawn) {
    stage1 = { ...stage1, status: 'blocked', detail: tr(lang, 'مسحوبة بخطة انتقال') };
    stage2 = { ...stage2, status: 'blocked', detail: tr(lang, 'أوقفت المهمة') };
    stage3 = { ...stage3, status: 'blocked', detail: tr(lang, 'غير مطلوب') };
    stage4 = { ...stage4, status: 'blocked', detail: tr(lang, 'مغلقة بالسحب') };
    return {
      stages: [stage1, stage2, stage3, stage4],
      summary: tr(lang, 'تم سحب هذه المهمة ضمن خطة انتقال إصدار برنامج الصيانة.'),
      waitingOn: tr(lang, 'مكتمل (مسحوبة)'),
      nextStep: tr(lang, 'لا يلزم أي إجراء على هذه النسخة المسحوبة.'),
      executionBadgeLabel: tr(lang, 'مسحوبة بخطة انتقال'),
      executionGuidance: tr(lang, 'هذه المهمة مسحوبة بخطة انتقال ولا تقبل تنفيذًا جديدًا.'),
      canCurrentUserActInExecution: false,
    };
  }

  if (isClosed || execState === 'approved') {
    stage1 = { ...stage1, status: 'done', detail: t.schedule ? tr(lang, 'مهيأة آليًا') : tr(lang, 'مكتملة') };
    stage2 = { ...stage2, status: 'done', detail: tr(lang, 'معتمد للتخطيط') };
    stage3 = { ...stage3, status: 'done', detail: tr(lang, 'تم توثيق الإنجاز') };
    stage4 = { ...stage4, status: 'done', detail: t.nextTaskId ? tr(lang, 'اعتمد وأُنشئت المرة التالية') : tr(lang, 'اعتمد وأُغلقت المرة') };
    return {
      stages: [stage1, stage2, stage3, stage4],
      summary: t.nextTaskId
        ? tr(lang, 'اكتملت دورة هذه المرة: اعتُمد التنفيذ وأُنشئت المرة التالية تلقائيًا.')
        : tr(lang, 'اكتملت دورة هذه المهمة: اعتُمد التنفيذ وأُغلقت المهمة.'),
      waitingOn: tr(lang, 'مكتمل'),
      nextStep: t.nextTaskId ? tr(lang, 'افتح المرة التالية لمتابعة الاستحقاق الجديد.') : tr(lang, 'السجل مغلق ومؤرشف للتدقيق.'),
      executionBadgeLabel: tr(lang, 'التنفيذ: معتمد ومغلق'),
      executionGuidance: null,
      canCurrentUserActInExecution: false,
    };
  }

  if (needsInit) {
    stage1 = { ...stage1, status: 'active', detail: tr(lang, 'بحاجة لتهيئة الاستحقاق الأول') };
    stage2 = { ...stage2, status: 'pending', detail: tr(lang, 'يبدأ بعد التهيئة') };
    summary = tr(lang, 'المهمة مربوطة ببرنامج صيانة، وتحتاج أولًا إلى «تهيئة الاستحقاق الأول» لتطبيق قواعد البرنامج.');
    waitingOn = tr(lang, 'المخطط أو مدير النظام');
    nextStep = tr(lang, 'افتح تبويب «التهيئة والقواعد والتسامح» واضغط «تهيئة الاستحقاق الأول».');
    executionBadgeLabel = tr(lang, 'بحاجة لتهيئة الحساب الآلي');
    canCurrentUserActInExecution = canEditTask && (!program || program.state === 'approved');
    if (!canCurrentUserActInExecution) {
      executionGuidance = canEditTask
        ? tr(lang, 'يلزم اعتماد إصدار البرنامج المرتبط أولًا قبل تهيئة الاستحقاق الآلي.')
        : tr(lang, 'المهمة بانتظار المخطط أو مدير النظام لتهيئة الاستحقاق الأول من تبويب التهيئة، ثم اعتماد التخطيط قبل بدء التنفيذ.');
    }
    return {
      stages: [stage1, stage2, stage3, stage4],
      summary,
      waitingOn,
      nextStep,
      executionBadgeLabel,
      executionGuidance,
      canCurrentUserActInExecution,
    };
  }

  if (reviewState !== 'approved') {
    if (reviewState === 'draft') {
      stage1 = { ...stage1, status: 'active', detail: tr(lang, 'مسودة تخطيط') };
      stage2 = { ...stage2, status: 'pending', detail: tr(lang, 'بانتظار الإرسال للمراجعة') };
      summary = tr(lang, 'تخطيط المهمة لا يزال في حالة «مسودة» ولم يُرسل بعد للاعتماد.');
      waitingOn = tr(lang, 'المخطط أو مدير النظام');
      nextStep = tr(lang, 'من جدول «خطة الصيانة» أو «مسار الاعتماد وسجله»، أرسل التخطيط للمراجعة أولًا.');
    } else if (reviewState === 'submitted') {
      stage2 = {
        ...stage2,
        status: 'active',
        detail: mode === 'two_person' ? tr(lang, 'بانتظار المراجعة والاعتماد') : tr(lang, 'بانتظار المراجعة الفنية'),
      };
      summary =
        mode === 'two_person'
          ? tr(lang, 'تخطيط المهمة مُرسل وبانتظار مراجعته واعتماده في «مسار الاعتماد وسجله».')
          : tr(lang, 'تخطيط المهمة مُرسل وبانتظار المراجعة الفنية من حساب المراجع.');
      waitingOn = mode === 'two_person' ? tr(lang, 'المعتمد') : tr(lang, 'المراجع');
      nextStep = tr(lang, 'أكمل اعتماد التخطيط من «خطة الصيانة» حتى تصبح الحالة «معتمد للتخطيط» قبل إرسال التنفيذ.');
    } else {
      stage2 = { ...stage2, status: 'active', detail: tr(lang, 'بانتظار الاعتماد النهائي للتخطيط') };
      summary = tr(lang, 'تمت مراجعة التخطيط، وبانتظار اعتماد التخطيط من حساب المعتمد.');
      waitingOn = tr(lang, 'المعتمد');
      nextStep = tr(lang, 'من حساب المعتمد في «خطة الصيانة»، اعتمد التخطيط لفتح مسار إرسال التنفيذ.');
    }

    // Even before planning approval, record_execution can save a draft if allowed
    if (!execState) {
      executionBadgeLabel = tr(lang, 'التنفيذ: بانتظار اعتماد التخطيط');
      canCurrentUserActInExecution = canRecord;
      executionGuidance =
        tr(lang, 'ملاحظة مهمة: هذه المرحلة لا تزال في «اعتماد التخطيط». يمكن حفظ مسودة تنفيذ الآن، لكن لن يظهر زر «إرسال التنفيذ للمراجعة» أو أزرار المراجعة والاعتماد للتنفيذ إلا بعد اعتماد تخطيط المهمة أولًا من «خطة الصيانة».');
    } else if (execState === 'draft') {
      stage3 = { ...stage3, status: 'active', detail: tr(lang, 'مسودة تنفيذ محفوظة') };
      executionBadgeLabel = tr(lang, 'التنفيذ: مسودة (ينتظر اعتماد التخطيط)');
      canCurrentUserActInExecution = canRecord;
      executionGuidance =
        tr(lang, 'تم حفظ مسودة التنفيذ، ولكن إرسالها للمراجعة متوقف حتى يصبح تخطيط المهمة «معتمد للتخطيط» في خطة الصيانة.');
    }
    return {
      stages: [stage1, stage2, stage3, stage4],
      summary,
      waitingOn,
      nextStep,
      executionBadgeLabel,
      executionGuidance,
      canCurrentUserActInExecution,
    };
  }

  // Planning IS approved -> now focus on Execution (Stages 3 & 4)
  if (!execState) {
    stage3 = { ...stage3, status: 'active', detail: tr(lang, 'لم يُسجل تنفيذ بعد') };
    summary = tr(lang, 'تخطيط المهمة معتمد. الخطوة الحالية هي تسجيل بيانات التنفيذ الفعلي وإرسالها للمراجعة.');
    waitingOn = tr(lang, 'المنفذ / المخطط أو مدير النظام');
    nextStep = tr(lang, 'أدخل تاريخ التنفيذ والعدادات ومرجع أمر العمل واسم المنفذ، ثم اضغط «حفظ مسودة التنفيذ» وبعدها «إرسال التنفيذ للمراجعة».');
    executionBadgeLabel = tr(lang, 'التنفيذ: لم يُسجل بعد');
    canCurrentUserActInExecution = canRecord;
    if (!canRecord) {
      executionGuidance =
        tr(lang, 'تخطيط المهمة معتمد بالفعل، ولكن سجل التنفيذ لم يُنشأ بعد. بانتظار قيام المنفذ أو المخطط أو مدير النظام بحفظ مسودة التنفيذ وإرسالها للمراجعة، وعندها ستظهر أزرار المراجعة ثم «اعتماد التنفيذ وحساب التالي» للمعتمد.');
    }
    return {
      stages: [stage1, stage2, stage3, stage4],
      summary,
      waitingOn,
      nextStep,
      executionBadgeLabel,
      executionGuidance,
      canCurrentUserActInExecution,
    };
  }

  if (execState === 'draft') {
    stage3 = { ...stage3, status: 'active', detail: tr(lang, 'مسودة تنفيذ غير مرسلة') };
    summary = tr(lang, 'سجل التنفيذ محفوظ كمسودة فقط، ولم يُرسل للمراجعة بعد.');
    waitingOn = tr(lang, 'المخطط أو مدير النظام (صاحب صلاحية الإرسال)');
    nextStep = tr(lang, 'اضغط «إرسال التنفيذ للمراجعة» لتنتقل المهمة إلى المراجع.');
    executionBadgeLabel = tr(lang, 'التنفيذ: مسودة (بانتظار الإرسال)');
    canCurrentUserActInExecution = canRecord || canSubmit;
    if (!canCurrentUserActInExecution) {
      executionGuidance =
        tr(lang, 'توجد مسودة تنفيذ محفوظة لكنها لم تُرسل للمراجعة بعد. يجب أن يضغط المخطط أو مدير النظام زر «إرسال التنفيذ للمراجعة» أولًا قبل أن تظهر للمراجع أو المعتمد.');
    }
    return {
      stages: [stage1, stage2, stage3, stage4],
      summary,
      waitingOn,
      nextStep,
      executionBadgeLabel,
      executionGuidance,
      canCurrentUserActInExecution,
    };
  }

  if (execState === 'submitted') {
    stage3 = { ...stage3, status: 'done', detail: tr(lang, 'أُرسل التنفيذ للمراجعة') };
    stage4 = { ...stage4, status: 'active', detail: tr(lang, 'بانتظار تأكيد المراجعة') };
    const sameAuthor = Boolean(userId && (accomplishment?.modified_by === userId || accomplishment?.submitted_by === userId));
    const canReviewerAct = canReview && !sameAuthor;
    summary = tr(lang, 'سجل التنفيذ مُرسل وبانتظار تأكيد المراجعة الفنية المستقلة.');
    waitingOn = tr(lang, 'المراجع');
    nextStep = tr(lang, 'من حساب المراجع: اضغط «تأكيد مراجعة التنفيذ»، وبعدها سينتقل الطلب إلى المعتمد لظهور «اعتماد التنفيذ وحساب التالي».');
    executionBadgeLabel = tr(lang, 'التنفيذ: بانتظار المراجعة');
    canCurrentUserActInExecution = canReviewerAct || canRecord;
    if (sameAuthor && canReview) {
      executionGuidance =
        tr(lang, 'لقد أعددت أو أرسلت سجل التنفيذ هذا بنفسك؛ التزامًا بفصل الصلاحيات يجب أن يضغط مستخدم مستقل بصلاحية المراجع زر «تأكيد مراجعة التنفيذ».');
      canCurrentUserActInExecution = canRecord;
    } else if (!canReview) {
      executionGuidance = canApprove
        ? tr(lang, 'سجل التنفيذ الآن بانتظار المراجع لتأكيد المراجعة أولًا؛ فور تأكيد المراجعة سيظهر لك هنا زر «اعتماد التنفيذ وحساب التالي».')
        : tr(lang, 'سجل التنفيذ مرسل وبانتظار مراجعة حساب المراجع ثم اعتماد المعتمد.');
    }
    return {
      stages: [stage1, stage2, stage3, stage4],
      summary,
      waitingOn,
      nextStep,
      executionBadgeLabel,
      executionGuidance,
      canCurrentUserActInExecution,
    };
  }

  if (execState === 'reviewed') {
    stage3 = { ...stage3, status: 'done', detail: tr(lang, 'أُرسل التنفيذ للمراجعة') };
    stage4 = { ...stage4, status: 'active', detail: tr(lang, 'بانتظار اعتماد التنفيذ وحساب التالي') };
    const sameAuthorOrReviewer = Boolean(
      userId &&
        (accomplishment?.modified_by === userId ||
          accomplishment?.submitted_by === userId ||
          accomplishment?.reviewed_by === userId)
    );
    const canApproverAct = canApprove && !sameAuthorOrReviewer;
    summary = tr(lang, 'تمت مراجعة التنفيذ فنيًا، وهو جاهز الآن للاعتماد النهائي وتوليد المرة التالية.');
    waitingOn = tr(lang, 'المعتمد');
    nextStep = tr(lang, 'من حساب المعتمد: اضغط «اعتماد التنفيذ وحساب التالي» لإغلاق هذه المرة وإنشاء المرة التالية تلقائيًا.');
    executionBadgeLabel = tr(lang, 'التنفيذ: بانتظار الاعتماد');
    canCurrentUserActInExecution = canApproverAct || canRecord;
    if (sameAuthorOrReviewer && canApprove) {
      executionGuidance =
        tr(lang, 'التزامًا بفصل الصلاحيات، لا يمكن لمن أعدّ أو راجع التنفيذ أن يعتمده. يجب تسجيل الدخول بحساب معتمد مستقل (أو دور المعتمد) ليظهر زر «اعتماد التنفيذ وحساب التالي».');
      canCurrentUserActInExecution = canRecord;
    } else if (!canApprove) {
      executionGuidance =
        role === 'reviewer'
          ? tr(lang, 'تمت مراجعتك بنجاح! ينتظر السجل الآن تسجيل الدخول بحساب «المعتمد» ليظهر له زر «اعتماد التنفيذ وحساب التالي».')
          : tr(lang, 'تمت مراجعة التنفيذ وبانتظار حساب «المعتمد» لتنفيذ الاعتماد النهائي وحساب المرة التالية.');
    }
    return {
      stages: [stage1, stage2, stage3, stage4],
      summary,
      waitingOn,
      nextStep,
      executionBadgeLabel,
      executionGuidance,
      canCurrentUserActInExecution,
    };
  }

  return {
    stages: [stage1, stage2, stage3, stage4],
    summary: tr(lang, 'راجع حالة المهمة وسجل التنفيذ.'),
    waitingOn: tr(lang, 'غير محدد'),
    nextStep: tr(lang, 'راجع التفاصيل المتاحة.'),
    executionBadgeLabel: tr(lang, 'قيد المتابعة'),
    executionGuidance: null,
    canCurrentUserActInExecution: canRecord,
  };
}
