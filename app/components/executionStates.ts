// Execution state labels live in their own module so the page and the list can
// read them without pulling the whole Execution screen into the first paint.
export const executionStates: Record<string, string> = {
  draft: 'مسودة تنفيذ',
  submitted: 'بانتظار المراجعة',
  reviewed: 'بانتظار الاعتماد',
  approved: 'تنفيذ معتمد داخليًا',
};
