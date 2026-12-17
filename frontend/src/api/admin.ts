import { apiRequest } from '../lib/auth';

// Mirrors backend/docs/ADMIN_REPORT_API.md (BMA-76).
export type ReportFilter = 'PENDING' | 'DONE';
export type ReportStatus = 'PENDING_REVIEW' | 'RESOLVED' | 'REJECTED' | 'COUNTED';
export type SanctionAction = 'NONE' | 'WARNING' | 'SUSPEND' | 'BAN';
export type ReportUser = {
  userId: number;
  nickname: string | null;
  email: string | null;
  userStatus: string;
};
export type AdminReportSummary = {
  reportId: number;
  reportType: string;
  reportTypeName: string;
  status: ReportStatus;
  immediateReview: boolean;
  description: string | null;
  matchId: number | null;
  messagePreview: string | null;
  reporter: ReportUser;
  target: ReportUser & { reportCount: number };
  reportedAt: string;
  processedAt: string | null;
  actionCode: SanctionAction | null;
};
export type AuditLog = {
  auditLogId: number;
  adminEmail: string;
  actionCode: string;
  detail: string | null;
  actionDate: string;
};
export type AdminReportDetail = AdminReportSummary & { auditLogs: AuditLog[] };
export type ReportCounts = { pending: number; done: number; all: number };
export type AdminAccount = { userId: number; email: string; userRole: string };

// ADMIN_REPORT_API.md §1: there is no admin profile endpoint; S12-09 reads GET /users/me.
// A non-admin gets the AUTH_005 the /admin APIs would answer, so the page shows its 403 view.
export async function readAdminAccount(signal: AbortSignal) {
  const result = await apiRequest<{ data: AdminAccount }>('/api/v1/users/me', { signal }, true);
  if (result.data.userRole !== 'ADMIN') {
    const cause = Object.assign(new Error('관리자 권한이 필요합니다.'), { code: 'AUTH_005' });
    throw new Error(cause.message, { cause });
  }
  return result.data;
}

export async function readReports(status: ReportFilter, signal: AbortSignal) {
  // Paged (PageResponse); the S12 list shows the newest 100 of a tab.
  const result = await apiRequest<{ data: { content: AdminReportSummary[] } }>(
    `/api/v1/admin/reports?status=${status}&size=100`,
    { signal },
    true,
  );
  return result.data.content;
}

export async function readReportCounts(signal: AbortSignal) {
  const result = await apiRequest<{ data: ReportCounts }>(
    '/api/v1/admin/reports/counts',
    { signal },
    true,
  );
  return result.data;
}

export async function readReport(reportId: number, signal: AbortSignal) {
  const result = await apiRequest<{ data: AdminReportDetail }>(
    `/api/v1/admin/reports/${reportId}`,
    { signal },
    true,
  );
  return result.data;
}

export async function reviewReport(reportId: number, decision: 'APPROVE' | 'REJECT') {
  const result = await apiRequest<{
    data: { report: AdminReportSummary; actionTaken: SanctionAction; reportCountAfter: number };
  }>(
    `/api/v1/admin/reports/${reportId}/review`,
    // Omitting `action` lets the server pick the BMA-30 step from the accumulated count.
    { method: 'POST', body: JSON.stringify({ decision }) },
    true,
  );
  return result.data;
}
