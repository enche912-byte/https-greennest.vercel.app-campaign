import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardList,
  Clock,
  Copy,
  Link2,
  LogIn,
  LogOut,
  MessageSquare,
  Phone,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AdminAccountRecord,
  AdminRequestRecord,
  BlogPost,
  Language,
  PRODUCTS,
  StoreOrder,
  SupportMessageRecord,
  SupportSettings,
  formatVnd,
} from '../data/greennestData';
import {
  OWNER_ADMIN_EMAILS,
  getUserEmail,
  isOwnerAdminEmail,
} from '../firebase';
import {
  buildPortalLinks,
  splitManagerAccounts,
} from '../utils/adminPortal';
import {
  UnifiedRequestCategory,
  consolidateRequests,
} from '../utils/qaSupport';

interface AdminPageProps {
  lang: Language;
  authReady: boolean;
  user: User | null;
  isAdminUser: boolean;
  authError: string;
  myAdminRequest: AdminRequestRecord | null;
  adminRequests: AdminRequestRecord[];
  adminAccounts: AdminAccountRecord[];
  orders: StoreOrder[];
  ordersLoading: boolean;
  supportMessages: SupportMessageRecord[];
  supportSettings: SupportSettings;
  posts: BlogPost[];
  stockState: Record<string, boolean>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSubmitAdminRequest: (payload: { displayName: string; note: string }) => Promise<void>;
  onApproveAdminRequest: (req: AdminRequestRecord) => Promise<void>;
  onRejectOrRevokeAdmin: (uid: string) => Promise<void>;
  onDeleteAdminAccount: (uid: string) => Promise<void>;
  onToggleStock: (productId: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: StoreOrder['status']) => Promise<void>;
  onSaveAdminNote: (orderId: string, adminNote: string) => Promise<void>;
  onReplySupportMessage: (msgId: string, reply: string, status: 'Open' | 'Replied') => Promise<void>;
  onSaveSupportSettings: (next: SupportSettings) => Promise<void>;
}

export const AdminPage: React.FC<AdminPageProps> = ({
  lang,
  authReady,
  user,
  isAdminUser,
  authError,
  myAdminRequest,
  adminRequests,
  adminAccounts,
  orders,
  ordersLoading,
  supportMessages,
  supportSettings,
  posts,
  stockState,
  onSignIn,
  onSignOut,
  onSubmitAdminRequest,
  onApproveAdminRequest,
  onRejectOrRevokeAdmin,
  onDeleteAdminAccount,
  onToggleStock,
  onUpdateOrderStatus,
  onSaveAdminNote,
  onReplySupportMessage,
  onSaveSupportSettings,
}) => {
  const [tab, setTab] = useState<'summary' | 'orders' | 'support' | 'products' | 'blog' | 'access' | 'managers'>('summary');
  const [summaryFilter, setSummaryFilter] = useState<'all' | UnifiedRequestCategory>('all');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [channelFilter, setChannelFilter] = useState<'all' | 'b2c' | 'b2b'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StoreOrder['status']>('all');
  const [copiedLinkType, setCopiedLinkType] = useState<'portal' | 'store' | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);
  const [settingsForm, setSettingsForm] = useState<SupportSettings>(supportSettings);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [reqName, setReqName] = useState('');
  const [reqNote, setReqNote] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState('');
  const [actionBusyUid, setActionBusyUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    setSettingsForm(supportSettings);
  }, [supportSettings]);

  const userEmail = getUserEmail(user);

  useEffect(() => {
    if (user && !reqName) {
      setReqName(user.displayName || userEmail.split('@')[0] || '');
    }
  }, [user, userEmail, reqName]);

  const portalLinks = buildPortalLinks(
    typeof window !== 'undefined' ? window.location.origin : '',
  );
  const portalUrl = portalLinks.publicUrl;
  const ownerListText = OWNER_ADMIN_EMAILS.join(', ');
  const { owners: ownerAccounts, managers: managerAccounts } = splitManagerAccounts({
    ownerEmails: OWNER_ADMIN_EMAILS,
    adminAccounts,
  });

  const reportActionError = (err: unknown, fallbackVi: string, fallbackEn: string) => {
    const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
    setActionError(
      lang === 'en' ? `${fallbackEn}${detail}` : `${fallbackVi}${detail}`,
    );
  };

  const handleCopyPortalLink = async (target: 'portal' | 'store') => {
    const value = target === 'store' ? portalLinks.publicStoreUrl : portalLinks.publicUrl;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedLinkType(target);
      setTimeout(() => setCopiedLinkType(null), 2500);
    } catch {
      setCopiedLinkType(null);
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reqSubmitting) return;
    if (!reqName.trim()) {
      setReqError(
        lang === 'en'
          ? 'Please enter your name.'
          : 'Vui lòng nhập họ tên của bạn.',
      );
      return;
    }
    setReqError('');
    setReqSubmitting(true);
    try {
      await onSubmitAdminRequest({
        displayName: reqName.trim(),
        note: reqNote.trim(),
      });
    } catch {
      setReqError(
        lang === 'en'
          ? 'Could not send request. Please try again.'
          : 'Chưa thể gửi yêu cầu lúc này. Vui lòng thử lại.',
      );
    } finally {
      setReqSubmitting(false);
    }
  };

  const filteredOrders = orders.filter((order) => {
    const orderType = typeof order.type === 'string' ? order.type : 'B2C Retail';
    if (channelFilter === 'b2c' && !orderType.startsWith('B2C')) return false;
    if (channelFilter === 'b2b' && !orderType.startsWith('B2B')) return false;
    if (statusFilter !== 'all' && order.status !== statusFilter) return false;
    return true;
  });

  const totalRevenue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((s, o) => s + (Number.isFinite(o.totalVnd) ? o.totalVnd : 0), 0);
  const pendingOrders = orders.filter((o) => o.status === 'Confirmed').length;
  const openMessagesCount = supportMessages.filter((m) => m.status === 'Open').length;
  const pendingRequestsCount = adminRequests.filter((r) => r.status === 'pending').length;

  const consolidated = consolidateRequests({
    orders,
    supportMessages,
    adminRequests,
  });

  const filteredUnifiedRequests = consolidated.items.filter((item) =>
    summaryFilter === 'all' ? true : item.category === summaryFilter,
  );

  const handleCopySummaryReport = async () => {
    const lines = [
      `GreenNest — ${lang === 'en' ? 'Consolidated Requests' : 'Tổng hợp yêu cầu'} (${portalUrl})`,
      `${lang === 'en' ? 'Total' : 'Tổng'}: ${consolidated.counts.all} (B2C: ${consolidated.counts.b2c}, B2B: ${consolidated.counts.b2b}, Q&A/Phone: ${consolidated.counts.qa}, Access: ${consolidated.counts.access})`,
      '',
      ...filteredUnifiedRequests.map(
        (item, idx) =>
          `${idx + 1}. [${item.category.toUpperCase()}] ${item.code} | ${item.title} (${item.contact}) | ${item.statusLabel} | ${item.detail}`,
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      setCopiedSummary(false);
    }
  };

  return (
    <div className="py-12 lg:py-16">
      <div className="max-w-[1180px] mx-auto px-6 space-y-8">
        {/* Top Banner + Dedicated Shareable Business Link */}
        <div className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#4A6B3E]">
              {lang === 'en'
                ? 'GreenNest Business Portal · Order Reception & Access Control'
                : 'Cổng Quản Lý Bán Hàng · Tiếp Nhận Đơn & Phân Quyền'}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2D4739] mt-1">
              {lang === 'en'
                ? 'Business Order Management'
                : 'Quản Lý Bán Hàng & Đơn Hàng'}
            </h1>
          </div>

          <div className="flex flex-col gap-2 bg-[#F5F2EB] p-3 rounded-xl border border-[#2D4739]/14 max-w-full lg:max-w-[560px]">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex items-center gap-2 px-2 text-xs text-[#2D4739] min-w-0 flex-1">
                <Link2 className="w-4 h-4 shrink-0 text-[#4A6B3E]" aria-hidden="true" />
                <span className="font-mono-tech truncate">{portalUrl}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyPortalLink('portal')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedLinkType === 'portal' ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{lang === 'en' ? 'Copied' : 'Đã sao chép'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{lang === 'en' ? 'Copy Public Admin Link' : 'Sao chép link public quản lý'}</span>
                  </>
                )}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-[11px] text-[#58635D]">
              <span className="truncate">
                {lang === 'en' ? 'Public Storefront: ' : 'Link bán hàng public: '}
                <strong className="font-mono-tech text-[#2D4739]">{portalLinks.publicStoreUrl}</strong>
              </span>
              <button
                type="button"
                onClick={() => void handleCopyPortalLink('store')}
                className="font-semibold text-[#2D4739] underline cursor-pointer shrink-0"
              >
                {copiedLinkType === 'store'
                  ? lang === 'en'
                    ? 'Copied store link'
                    : 'Đã chép link bán hàng'
                  : lang === 'en'
                    ? 'Copy store link'
                    : 'Chép link bán hàng'}
              </button>
            </div>
          </div>
        </div>

        {/* Open Portal Gate: Sign in + Request Manager Access */}
        {!authReady ? (
          <div className="bg-white rounded-2xl p-12 border border-[#2D4739]/14 text-center text-sm text-[#58635D]">
            {lang === 'en' ? 'Verifying session...' : 'Đang kiểm tra phiên đăng nhập...'}
          </div>
        ) : !user ? (
          <div className="bg-white rounded-2xl p-8 sm:p-12 border border-[#2D4739]/14 max-w-xl mx-auto text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-[#2D4739]/10 text-[#2D4739] grid place-items-center mx-auto">
              <ShieldCheck className="w-7 h-7" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold text-[#2D4739]">
                {lang === 'en'
                  ? 'Sign In to Enter or Request Manager Access'
                  : 'Đăng nhập để vào hoặc Yêu cầu quyền truy cập'}
              </h2>
              <p className="text-sm text-[#58635D] leading-relaxed">
                {lang === 'en'
                  ? `Anyone opening this public portal link can sign in with Google to submit a manager access request. Owners (${ownerListText}) enter immediately, and approved team members unlock orders automatically.`
                  : `Bất kỳ ai mở link public này đều có thể đăng nhập Google để gửi Yêu cầu quyền truy cập. Tài khoản chủ shop (${ownerListText}) vào thẳng; tài khoản khác sẽ mở khóa ngay sau khi được duyệt.`}
              </p>
            </div>

            {authError && (
              <p className="text-xs font-semibold text-[#9E2A2B] bg-[#9E2A2B]/8 py-2 px-3 rounded-lg">
                {authError}
              </p>
            )}

            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#2D4739] text-white text-sm font-semibold hover:bg-[#4A6B3E] transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>
                {lang === 'en'
                  ? 'Continue with Google'
                  : 'Đăng nhập bằng Google'}
              </span>
            </button>
          </div>
        ) : !isAdminUser ? (
          <div className="bg-white rounded-2xl p-8 sm:p-10 border border-[#2D4739]/14 max-w-xl mx-auto space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#2D4739]/12">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#4A6B3E]">
                  {lang === 'en' ? 'Signed in as' : 'Đang đăng nhập'}
                </span>
                <div className="font-display text-lg font-bold text-[#2D4739] mt-0.5">
                  {userEmail}
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#2D4739]/25 text-xs font-semibold text-[#2D4739] hover:bg-[#2D4739] hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'en' ? 'Switch Account' : 'Đổi tài khoản'}</span>
              </button>
            </div>

            {myAdminRequest?.status === 'pending' ? (
              <div className="bg-[#F5F2EB] rounded-2xl p-6 border border-[#2D4739]/14 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#C8A97E]/25 text-[#2D4739] grid place-items-center mx-auto">
                  <Clock className="w-6 h-6" aria-hidden="true" />
                </div>
                <h2 className="font-display text-xl font-bold text-[#2D4739]">
                  {lang === 'en'
                    ? 'Manager Access Request Pending'
                    : 'Đã gửi yêu cầu quyền truy cập'}
                </h2>
                <p className="text-sm text-[#58635D] leading-relaxed">
                  {lang === 'en'
                    ? `Your request (${myAdminRequest.displayName}) is waiting for approval from the shop owner (${ownerListText}). This page will unlock automatically once approved.`
                    : `Yêu cầu của bạn (${myAdminRequest.displayName}) đang chờ chủ shop (${ownerListText}) duyệt. Trang sẽ tự động mở khóa ngay khi được chấp thuận.`}
                </p>
                {myAdminRequest.note && (
                  <p className="text-xs text-[#58635D] italic">
                    {lang === 'en' ? 'Note:' : 'Ghi chú:'} "{myAdminRequest.note}"
                  </p>
                )}
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <h2 className="font-display text-2xl font-bold text-[#2D4739]">
                    {myAdminRequest?.status === 'rejected'
                      ? lang === 'en'
                        ? 'Previous Request Was Not Approved'
                        : 'Yêu cầu trước chưa được duyệt'
                      : lang === 'en'
                        ? 'Request Sales Management Access'
                        : 'Yêu cầu quyền truy cập bán hàng'}
                  </h2>
                  <p className="text-sm text-[#58635D]">
                    {lang === 'en'
                      ? `Not everyone has automatic access to customer order details. Send a request below so an owner (${ownerListText}) can grant you manager access.`
                      : `Để bảo mật thông tin khách hàng, tài khoản mới cần gửi yêu cầu để chủ shop (${ownerListText}) cấp quyền quản lý.`}
                  </p>
                </div>

                <div>
                  <label htmlFor="req-name-input" className="block text-xs font-bold text-[#2D4739] mb-1">
                    {lang === 'en' ? 'Your Name' : 'Họ và tên'}
                  </label>
                  <input
                    id="req-name-input"
                    type="text"
                    maxLength={140}
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    placeholder={lang === 'en' ? 'e.g., Minh Anh (COO)' : 'VD: Minh Anh (Phụ trách vận hành)'}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#2D4739]/18 bg-[#F5F2EB] text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="req-note-input" className="block text-xs font-bold text-[#2D4739] mb-1">
                    {lang === 'en' ? 'Role / Reason (optional)' : 'Vai trò / Ghi chú (không bắt buộc)'}
                  </label>
                  <input
                    id="req-note-input"
                    type="text"
                    maxLength={300}
                    value={reqNote}
                    onChange={(e) => setReqNote(e.target.value)}
                    placeholder={
                      lang === 'en'
                        ? 'e.g., B2B sales lead, fulfillment staff, instructor review'
                        : 'VD: Thành viên nhóm phụ trách đơn B2B, nhân viên kho...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#2D4739]/18 bg-[#F5F2EB] text-sm"
                  />
                </div>

                {reqError && (
                  <p className="text-xs font-semibold text-[#9E2A2B]">{reqError}</p>
                )}

                <button
                  type="submit"
                  disabled={reqSubmitting}
                  className="w-full py-3 px-6 rounded-full bg-[#2D4739] text-white text-sm font-semibold hover:bg-[#4A6B3E] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {reqSubmitting
                      ? lang === 'en'
                        ? 'Sending Request...'
                        : 'Đang gửi yêu cầu...'
                      : myAdminRequest?.status === 'rejected'
                        ? lang === 'en'
                          ? 'Re-send Manager Request'
                          : 'Gửi lại yêu cầu quản lý'
                        : lang === 'en'
                          ? 'Request Manager Access'
                          : 'Gửi yêu cầu quyền quản lý'}
                  </span>
                </button>
              </form>
            )}
          </div>
        ) : (
          <>
            {/* Admin Controls & Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex flex-wrap p-1.5 rounded-2xl bg-[#EAE4D7] border border-[#2D4739]/14 gap-1">
                <button
                  type="button"
                  onClick={() => setTab('summary')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                    tab === 'summary' ? 'bg-[#2D4739] text-white' : 'text-[#58635D]'
                  }`}
                >
                  <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'en'
                      ? `All Requests (${consolidated.counts.all})`
                      : `Tổng hợp yêu cầu (${consolidated.counts.all})`}
                  </span>
                  {consolidated.counts.pending > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                        tab === 'summary'
                          ? 'bg-[#C8A97E] text-[#1F2622]'
                          : 'bg-[#2D4739] text-white'
                      }`}
                    >
                      {consolidated.counts.pending}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    tab === 'orders' ? 'bg-[#2D4739] text-white' : 'text-[#58635D]'
                  }`}
                >
                  {lang === 'en'
                    ? `Incoming Orders (${orders.length})`
                    : `Đơn tiếp nhận (${orders.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('support')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                    tab === 'support' ? 'bg-[#2D4739] text-white' : 'text-[#58635D]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'en' ? 'Q&A & Phone' : 'Hỏi đáp & SĐT'}</span>
                  {openMessagesCount > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                        tab === 'support'
                          ? 'bg-[#C8A97E] text-[#1F2622]'
                          : 'bg-[#2D4739] text-white'
                      }`}
                    >
                      {openMessagesCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('products')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    tab === 'products' ? 'bg-[#2D4739] text-white' : 'text-[#58635D]'
                  }`}
                >
                  {lang === 'en' ? 'Products (5)' : 'Sản phẩm (5)'}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('blog')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    tab === 'blog' ? 'bg-[#2D4739] text-white' : 'text-[#58635D]'
                  }`}
                >
                  {lang === 'en' ? `Blog Posts (${posts.length})` : `Bài Blog (${posts.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('access')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                    tab === 'access' ? 'bg-[#2D4739] text-white' : 'text-[#58635D]'
                  }`}
                >
                  <span>{lang === 'en' ? 'Access Requests' : 'Yêu cầu truy cập'}</span>
                  {pendingRequestsCount > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                        tab === 'access'
                          ? 'bg-[#C8A97E] text-[#1F2622]'
                          : 'bg-[#2D4739] text-white'
                      }`}
                    >
                      {pendingRequestsCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('managers')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                    tab === 'managers' ? 'bg-[#2D4739] text-white' : 'text-[#58635D]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'en'
                      ? `Manager Accounts (${ownerAccounts.length + managerAccounts.length})`
                      : `Tài khoản quản lý (${ownerAccounts.length + managerAccounts.length})`}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="text-[#58635D] font-medium">{userEmail}</span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#2D4739]/25 text-[#2D4739] font-semibold hover:bg-[#2D4739] hover:text-white transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'en' ? 'Sign Out' : 'Đăng xuất'}</span>
                </button>
              </div>
            </div>

            {actionError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 bg-[#9E2A2B]/8 border border-[#9E2A2B]/30 text-[#9E2A2B] px-4 py-3 rounded-xl text-xs font-semibold"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="break-words">{actionError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActionError('')}
                  className="p-1 rounded-md hover:bg-[#9E2A2B]/12 cursor-pointer shrink-0"
                  aria-label={lang === 'en' ? 'Dismiss error' : 'Đóng thông báo lỗi'}
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Summary KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-[#2D4739]/14">
                <div className="text-xs text-[#58635D]">
                  {lang === 'en' ? 'New / Confirmed Orders' : 'Đơn mới chờ xử lý'}
                </div>
                <div className="font-display text-3xl font-bold text-[#2D4739] tabular-nums mt-1">
                  {pendingOrders}
                </div>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-[#2D4739]/14">
                <div className="text-xs text-[#58635D]">
                  {lang === 'en' ? 'Total Orders & B2B Quotes' : 'Tổng đơn & Báo giá B2B'}
                </div>
                <div className="font-display text-3xl font-bold text-[#2D4739] tabular-nums mt-1">
                  {orders.length}
                </div>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-[#2D4739]/14">
                <div className="text-xs text-[#58635D]">
                  {lang === 'en' ? 'Active Pipeline Value' : 'Giá trị đơn hoạt động'}
                </div>
                <div className="font-display text-3xl font-bold text-[#2D4739] tabular-nums mt-1">
                  {formatVnd(totalRevenue)}
                </div>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-[#2D4739]/14">
                <div className="text-xs text-[#58635D]">
                  {lang === 'en' ? 'Open Q&A · Access Req' : 'Câu hỏi mới · Chờ duyệt'}
                </div>
                <div className="font-display text-3xl font-bold text-[#2D4739] tabular-nums mt-1">
                  {openMessagesCount} · {pendingRequestsCount}
                </div>
              </div>
            </div>

            {/* Tab 0: Consolidated Requests Overview */}
            {tab === 'summary' && (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#2D4739]">
                        {lang === 'en'
                          ? 'Consolidated Incoming Requests'
                          : 'Tổng Hợp Tất Cả Yêu Cầu Khách Hàng'}
                      </h2>
                      <p className="text-xs text-[#58635D] mt-1">
                        {lang === 'en'
                          ? 'Unified feed of B2C orders, B2B laser quotes, Q&A phone requests, and manager access requests.'
                          : 'Tổng hợp đầy đủ đơn B2C, báo giá B2B, yêu cầu nhận thông tin qua SĐT (Hỏi đáp) và phân quyền.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopySummaryReport}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full border border-[#2D4739] text-[#2D4739] text-xs font-semibold hover:bg-[#2D4739] hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      {copiedSummary ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Summary Copied' : 'Đã sao chép tổng hợp'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Copy Summary' : 'Sao chép bảng tổng hợp'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    {(
                      [
                        {
                          id: 'all',
                          labelEn: `All (${consolidated.counts.all})`,
                          labelVi: `Tất cả (${consolidated.counts.all})`,
                        },
                        {
                          id: 'qa',
                          labelEn: `Q&A & Phone (${consolidated.counts.qa})`,
                          labelVi: `Hỏi đáp & SĐT (${consolidated.counts.qa})`,
                        },
                        {
                          id: 'b2c',
                          labelEn: `B2C Orders (${consolidated.counts.b2c})`,
                          labelVi: `Đơn B2C (${consolidated.counts.b2c})`,
                        },
                        {
                          id: 'b2b',
                          labelEn: `B2B Quotes (${consolidated.counts.b2b})`,
                          labelVi: `Báo giá B2B (${consolidated.counts.b2b})`,
                        },
                        {
                          id: 'access',
                          labelEn: `Access (${consolidated.counts.access})`,
                          labelVi: `Quyền quản lý (${consolidated.counts.access})`,
                        },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setSummaryFilter(chip.id)}
                        className={`px-3.5 py-1.5 rounded-full font-semibold cursor-pointer transition-colors ${
                          summaryFilter === chip.id
                            ? 'bg-[#2D4739] text-white'
                            : 'bg-[#F5F2EB] text-[#58635D] hover:text-[#2D4739]'
                        }`}
                      >
                        {lang === 'en' ? chip.labelEn : chip.labelVi}
                      </button>
                    ))}
                  </div>

                  {ordersLoading ? (
                    <div className="bg-[#F5F2EB] rounded-xl p-8 text-center text-sm text-[#58635D]">
                      {lang === 'en' ? 'Loading requests...' : 'Đang tổng hợp yêu cầu...'}
                    </div>
                  ) : filteredUnifiedRequests.length === 0 ? (
                    <div className="bg-[#F5F2EB] rounded-xl p-8 text-center text-sm text-[#58635D]">
                      {lang === 'en'
                        ? 'No incoming requests in this category yet.'
                        : 'Chưa có yêu cầu nào trong mục này.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredUnifiedRequests.map((item) => (
                        <div
                          key={item.id}
                          className="bg-[#F5F2EB] rounded-xl p-4 border border-[#2D4739]/14 flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#2D4739] text-white">
                                {item.category === 'qa'
                                  ? lang === 'en'
                                    ? 'Q&A / Phone'
                                    : 'Hỏi đáp & SĐT'
                                  : item.category === 'b2b'
                                    ? 'B2B'
                                    : item.category === 'b2c'
                                      ? 'B2C'
                                      : lang === 'en'
                                        ? 'Access'
                                        : 'Phân quyền'}
                              </span>
                              <span className="font-mono-tech text-xs font-bold text-[#2D4739] bg-white px-2 py-0.5 rounded-full border border-[#2D4739]/12">
                                {item.code}
                              </span>
                              <span className="font-display font-bold text-sm text-[#2D4739]">
                                {item.title}
                              </span>
                              <span className="font-mono-tech text-xs text-[#4A6B3E] font-semibold">
                                {item.contact}
                              </span>
                              <span className="text-xs text-[#58635D] tabular-nums">
                                {item.createdAt}
                              </span>
                            </div>
                            <p className="text-xs text-[#1F2622] line-clamp-2">{item.detail}</p>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            {typeof item.amountVnd === 'number' && (
                              <span className="font-display font-bold text-sm text-[#2D4739] tabular-nums">
                                {formatVnd(item.amountVnd)}
                              </span>
                            )}
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                item.isPending
                                  ? 'bg-[#C8A97E]/35 text-[#523418]'
                                  : 'bg-[#2D4739]/12 text-[#2D4739]'
                              }`}
                            >
                              {item.statusLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() => setTab(item.targetTab)}
                              className="px-3 py-1.5 rounded-lg bg-white border border-[#2D4739]/20 text-xs font-semibold text-[#2D4739] hover:bg-[#2D4739] hover:text-white transition-colors cursor-pointer"
                            >
                              {lang === 'en' ? 'Handle →' : 'Xử lý →'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 1: Incoming Orders & B2B Quotes */}
            {tab === 'orders' && (
              <div className="space-y-4">
                {/* Filter Bar */}
                <div className="bg-white rounded-2xl p-4 border border-[#2D4739]/14 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#2D4739] mr-1">
                      {lang === 'en' ? 'Channel:' : 'Kênh:'}
                    </span>
                    {(['all', 'b2c', 'b2b'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setChannelFilter(c)}
                        className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
                          channelFilter === c
                            ? 'bg-[#2D4739] text-white'
                            : 'bg-[#F5F2EB] text-[#58635D]'
                        }`}
                      >
                        {c === 'all'
                          ? lang === 'en'
                            ? 'All'
                            : 'Tất cả'
                          : c.toUpperCase()}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-[#2D4739]">
                      {lang === 'en' ? 'Status:' : 'Trạng thái:'}
                    </span>
                    <select
                      value={statusFilter}
                      onChange={(e) =>
                        setStatusFilter(e.target.value as 'all' | StoreOrder['status'])
                      }
                      className="px-3 py-1.5 rounded-lg border border-[#2D4739]/20 bg-[#F5F2EB] font-semibold"
                    >
                      <option value="all">{lang === 'en' ? 'All statuses' : 'Tất cả'}</option>
                      <option value="Confirmed">Confirmed</option>
                      <option value="Mockup Sent">Mockup Sent</option>
                      <option value="In Production">In Production</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>

                {ordersLoading ? (
                  <div className="bg-white rounded-2xl p-10 border border-[#2D4739]/14 text-center text-sm text-[#58635D]">
                    {lang === 'en' ? 'Loading incoming orders...' : 'Đang tải danh sách đơn hàng...'}
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div className="bg-white rounded-2xl p-10 border border-[#2D4739]/14 text-center space-y-2">
                    <div className="font-display text-lg font-bold text-[#2D4739]">
                      {lang === 'en' ? 'No orders yet' : 'Chưa có đơn hàng nào'}
                    </div>
                    <p className="text-sm text-[#58635D]">
                      {lang === 'en'
                        ? 'Orders submitted from the Shop Cart or Business B2B Quote form will appear here in real time.'
                        : 'Các đơn đặt hàng từ Giỏ hàng hoặc yêu cầu báo giá từ trang Doanh nghiệp sẽ xuất hiện ngay tại đây.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredOrders.map((order) => {
                      const draftNote = noteDrafts[order.id] ?? order.adminNote ?? '';
                      return (
                        <article
                          key={order.id}
                          className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 space-y-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-[#2D4739]/10">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="font-mono-tech text-xs font-bold text-[#2D4739] bg-[#EAE4D7] px-2.5 py-0.5 rounded-full">
                                  {order.orderCode}
                                </span>
                                <span className="text-xs font-bold text-[#4A6B3E]">
                                  {order.type}
                                </span>
                                <span className="text-xs text-[#58635D] tabular-nums">
                                  {order.createdAt}
                                </span>
                              </div>
                              <h3 className="font-display text-lg font-bold text-[#2D4739]">
                                {order.customerName}
                              </h3>
                              <div className="text-xs text-[#58635D]">
                                {lang === 'en' ? 'Contact:' : 'Liên hệ:'}{' '}
                                <strong className="text-[#1F2622]">{order.contact}</strong>
                                {order.address ? (
                                  <>
                                    {' · '}
                                    {lang === 'en' ? 'Address:' : 'Địa chỉ:'}{' '}
                                    <strong className="text-[#1F2622]">{order.address}</strong>
                                  </>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex flex-col sm:items-end gap-2">
                              <div className="font-display text-xl font-bold text-[#2D4739] tabular-nums">
                                {formatVnd(order.totalVnd)}
                              </div>
                              <select
                                value={order.status}
                                onChange={async (e) => {
                                  setActionError('');
                                  try {
                                    await onUpdateOrderStatus(
                                      order.id,
                                      e.target.value as StoreOrder['status'],
                                    );
                                  } catch (err) {
                                    reportActionError(
                                      err,
                                      'Chưa thể cập nhật trạng thái đơn hàng.',
                                      'Could not update order status.',
                                    );
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg border border-[#2D4739]/25 bg-[#F5F2EB] text-xs font-bold text-[#2D4739] cursor-pointer"
                              >
                                <option value="Confirmed">Confirmed</option>
                                <option value="Mockup Sent">Mockup Sent</option>
                                <option value="In Production">In Production</option>
                                <option value="Delivered">Delivered</option>
                                <option value="Cancelled">Cancelled</option>
                              </select>
                            </div>
                          </div>

                          <div className="text-sm text-[#1F2622] space-y-1">
                            <div>
                              <span className="font-semibold text-[#58635D]">
                                {lang === 'en' ? 'Order Details:' : 'Chi tiết đơn:'}{' '}
                              </span>
                              {order.summary}
                            </div>
                            {order.brandText && (
                              <div className="text-xs text-[#58635D]">
                                {lang === 'en' ? 'Laser Engraving:' : 'Nội dung khắc:'}{' '}
                                <strong className="text-[#2D4739]">{order.brandText}</strong>
                                {order.logoFileName ? ` (${order.logoFileName})` : ''}
                              </div>
                            )}
                            {order.notes && (
                              <div className="text-xs text-[#58635D]">
                                {lang === 'en' ? 'Customer Note:' : 'Ghi chú khách hàng:'}{' '}
                                {order.notes}
                              </div>
                            )}
                            {order.status === 'Cancelled' && (
                              <div className="text-xs font-semibold text-[#9E2A2B] bg-[#9E2A2B]/8 px-3 py-1.5 rounded-lg inline-block">
                                {lang === 'en' ? 'Cancelled by customer/admin' : 'Đơn đã hủy'}
                                {order.cancelReason ? ` · ${order.cancelReason}` : ''}
                              </div>
                            )}
                          </div>

                          <div className="pt-3 border-t border-[#2D4739]/10 flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              maxLength={500}
                              value={draftNote}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }))
                              }
                              placeholder={
                                lang === 'en'
                                  ? 'Internal staff note (tracking number, mockup status...)'
                                  : 'Ghi chú nội bộ (mã vận đơn, tình trạng gửi mockup...)'
                              }
                              className="flex-1 px-3 py-2 rounded-lg border border-[#2D4739]/18 bg-[#F5F2EB] text-xs"
                            />
                            <button
                              type="button"
                              disabled={savingId === order.id}
                              onClick={async () => {
                                setActionError('');
                                setSavingId(order.id);
                                try {
                                  await onSaveAdminNote(order.id, draftNote);
                                  setSavedId(order.id);
                                  setTimeout(() => setSavedId(null), 2000);
                                } catch (err) {
                                  reportActionError(
                                    err,
                                    'Chưa thể lưu ghi chú đơn hàng.',
                                    'Could not save order note.',
                                  );
                                } finally {
                                  setSavingId(null);
                                }
                              }}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#2D4739] text-[#2D4739] text-xs font-semibold hover:bg-[#2D4739] hover:text-white transition-colors cursor-pointer shrink-0"
                            >
                              {savedId === order.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{lang === 'en' ? 'Saved' : 'Đã lưu'}</span>
                                </>
                              ) : (
                                <>
                                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{lang === 'en' ? 'Save Note' : 'Lưu ghi chú'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Tab 1.5: Customer Q&A & Phone Requests + Hotline Settings */}
            {tab === 'support' && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#2D4739]">
                      {lang === 'en'
                        ? 'Customer Q&A & Phone Info Requests'
                        : 'Hộp Thư Hỏi Đáp & SĐT Nhận Thông Tin'}
                    </h2>
                    <p className="text-xs text-[#58635D] mt-1">
                      {lang === 'en'
                        ? 'Phone numbers and questions submitted by customers through the Q&A widget appear here.'
                        : 'Số điện thoại và câu hỏi khách hàng gửi từ mục Hỏi đáp trên website hiển thị tại đây.'}
                    </p>
                  </div>

                  {supportMessages.length === 0 ? (
                    <div className="bg-[#F5F2EB] rounded-xl p-8 text-center text-sm text-[#58635D]">
                      {lang === 'en'
                        ? 'No customer questions or phone requests yet.'
                        : 'Chưa có yêu cầu hỏi đáp hoặc số điện thoại nào từ khách hàng.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {supportMessages.map((msg) => {
                        const draftReply = replyDrafts[msg.id] ?? msg.adminReply ?? '';
                        return (
                          <div
                            key={msg.id}
                            className="bg-[#F5F2EB] rounded-xl p-4 border border-[#2D4739]/14 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                                    msg.channel === 'Phone'
                                      ? 'bg-[#2D4739] text-white'
                                      : 'bg-[#4A6B3E] text-white'
                                  }`}
                                >
                                  {msg.channel === 'Phone' && (
                                    <Phone className="w-3 h-3" aria-hidden="true" />
                                  )}
                                  <span>
                                    {msg.channel === 'Phone'
                                      ? lang === 'en'
                                        ? 'Phone Callback'
                                        : 'SĐT nhận tin'
                                      : msg.channel}
                                  </span>
                                </span>
                                <span className="font-display font-bold text-sm text-[#2D4739]">
                                  {msg.customerName}
                                </span>
                                <span className="text-xs text-[#2D4739] font-mono-tech font-bold bg-white px-2 py-0.5 rounded-md border border-[#2D4739]/12">
                                  {msg.customerContact}
                                </span>
                                <span className="text-xs text-[#58635D] tabular-nums">
                                  {msg.createdAt}
                                </span>
                              </div>
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                  msg.status === 'Open'
                                    ? 'bg-[#C8A97E]/30 text-[#523418]'
                                    : 'bg-[#2D4739]/12 text-[#2D4739]'
                                }`}
                              >
                                {msg.status === 'Open'
                                  ? lang === 'en'
                                    ? 'Needs Follow-up'
                                    : 'Chờ liên hệ'
                                  : lang === 'en'
                                    ? 'Contacted'
                                    : 'Đã gửi thông tin'}
                              </span>
                            </div>

                            <p className="text-sm text-[#1F2622] bg-white rounded-lg p-3 border border-[#2D4739]/10">
                              {msg.question}
                            </p>

                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                maxLength={500}
                                value={draftReply}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({
                                    ...prev,
                                    [msg.id]: e.target.value,
                                  }))
                                }
                                placeholder={
                                  lang === 'en'
                                    ? 'Log call summary / info sent to customer...'
                                    : 'Ghi chú đã gọi / gửi thông tin cho khách...'
                                }
                                className="flex-1 px-3 py-2 rounded-lg border border-[#2D4739]/18 bg-white text-xs"
                              />
                              <button
                                type="button"
                                disabled={replyBusyId === msg.id}
                                onClick={async () => {
                                  setActionError('');
                                  setReplyBusyId(msg.id);
                                  try {
                                    await onReplySupportMessage(
                                      msg.id,
                                      draftReply,
                                      'Replied',
                                    );
                                  } catch (err) {
                                    reportActionError(
                                      err,
                                      'Chưa thể cập nhật trạng thái hỏi đáp.',
                                      'Could not update Q&A request status.',
                                    );
                                  } finally {
                                    setReplyBusyId(null);
                                  }
                                }}
                                className="px-4 py-2 rounded-lg bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] disabled:opacity-60 transition-colors cursor-pointer shrink-0"
                              >
                                {lang === 'en' ? 'Mark Contacted' : 'Đã gửi thông tin'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Official Hotline & Support Info Config */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      settingsForm.zaloName.trim().length < 1 ||
                      settingsForm.zaloPhone.trim().length < 3 ||
                      settingsForm.messengerName.trim().length < 1 ||
                      settingsForm.messengerHandle.trim().length < 2
                    ) {
                      setActionError(
                        lang === 'en'
                          ? 'Please fill in a valid support name, hotline (min 3 characters), and handle.'
                          : 'Vui lòng nhập đầy đủ tên bộ phận, số hotline (ít nhất 3 ký tự) và tên định danh.',
                      );
                      return;
                    }
                    setActionError('');
                    setSettingsSaving(true);
                    try {
                      await onSaveSupportSettings(settingsForm);
                      setSettingsSaved(true);
                      setTimeout(() => setSettingsSaved(false), 2500);
                    } catch (err) {
                      reportActionError(
                        err,
                        'Chưa thể lưu cấu hình Hotline.',
                        'Could not save hotline settings.',
                      );
                    } finally {
                      setSettingsSaving(false);
                    }
                  }}
                  className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 space-y-4"
                >
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#2D4739]">
                      {lang === 'en'
                        ? 'Support Hotline & Contact Settings'
                        : 'Cấu Hình Hotline Tư Vấn'}
                    </h3>
                    <p className="text-xs text-[#58635D]">
                      {lang === 'en'
                        ? 'Displayed inside the customer Q&A widget across the public storefront.'
                        : 'Số hotline hiển thị trực tiếp trong mục Hỏi đáp trên trang bán hàng.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-[#F5F2EB] rounded-xl p-4 space-y-3 border border-[#2D4739]/12">
                      <div className="text-xs font-bold uppercase text-[#2D4739]">
                        {lang === 'en' ? 'Customer Hotline' : 'Hotline Tư Vấn'}
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#58635D] mb-1">
                          {lang === 'en' ? 'Support Desk Name' : 'Tên bộ phận hỗ trợ'}
                        </label>
                        <input
                          type="text"
                          value={settingsForm.zaloName}
                          onChange={(e) =>
                            setSettingsForm((prev) => ({ ...prev, zaloName: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#2D4739]/18 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#58635D] mb-1">
                          {lang === 'en' ? 'Hotline Phone Number' : 'Số điện thoại Hotline'}
                        </label>
                        <input
                          type="text"
                          value={settingsForm.zaloPhone}
                          onChange={(e) =>
                            setSettingsForm((prev) => ({ ...prev, zaloPhone: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#2D4739]/18 bg-white text-xs"
                        />
                      </div>
                    </div>

                    <div className="bg-[#F5F2EB] rounded-xl p-4 space-y-3 border border-[#2D4739]/12">
                      <div className="text-xs font-bold uppercase text-[#2D4739]">
                        {lang === 'en' ? 'Contact Email / Handle' : 'Kênh Liên Hệ Bổ Sung'}
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#58635D] mb-1">
                          {lang === 'en' ? 'Display Name' : 'Tên hiển thị'}
                        </label>
                        <input
                          type="text"
                          value={settingsForm.messengerName}
                          onChange={(e) =>
                            setSettingsForm((prev) => ({ ...prev, messengerName: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#2D4739]/18 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#58635D] mb-1">
                          {lang === 'en' ? 'Official Handle' : 'Tên định danh'}
                        </label>
                        <input
                          type="text"
                          value={settingsForm.messengerHandle}
                          onChange={(e) =>
                            setSettingsForm((prev) => ({
                              ...prev,
                              messengerHandle: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#2D4739]/18 bg-white text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3">
                    {settingsSaved && (
                      <span className="text-xs font-semibold text-[#4A6B3E]">
                        {lang === 'en' ? 'Saved!' : 'Đã cập nhật thông tin hỗ trợ!'}
                      </span>
                    )}
                    <button
                      type="submit"
                      disabled={settingsSaving}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        {settingsSaving
                          ? lang === 'en'
                            ? 'Saving...'
                            : 'Đang lưu...'
                          : lang === 'en'
                            ? 'Save Hotline Settings'
                            : 'Lưu cấu hình Hotline'}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Tab 2: Products Catalog Table */}
            {tab === 'products' && (
              <div className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 overflow-x-auto">
                <h2 className="font-display text-xl font-bold text-[#2D4739] mb-4">
                  {lang === 'en'
                    ? 'B2C Product Catalog & Subscription Pricing'
                    : 'Danh sách Sản phẩm B2C & Giá gói định kỳ'}
                </h2>
                <table className="w-full text-left border-collapse min-w-[740px] text-sm">
                  <thead>
                    <tr className="border-b border-[#2D4739]/20 text-xs text-[#58635D] uppercase">
                      <th className="py-3 pr-4">{lang === 'en' ? 'Product' : 'Sản phẩm'}</th>
                      <th className="py-3 px-3 text-right">{lang === 'en' ? 'Retail' : 'Giá lẻ'}</th>
                      <th className="py-3 px-3 text-right">1 Mo (−10%)</th>
                      <th className="py-3 px-3 text-right">2 Mo (−12%)</th>
                      <th className="py-3 px-3 text-right">3 Mo (−15%)</th>
                      <th className="py-3 pl-3 text-right">{lang === 'en' ? 'Availability' : 'Trạng thái'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2D4739]/10 tabular-nums">
                    {PRODUCTS.map((p) => {
                      const active = stockState[p.id] ?? true;
                      return (
                        <tr key={p.id}>
                          <td className="py-3.5 pr-4 font-semibold text-[#2D4739]">
                            {lang === 'en' ? p.nameEn : p.nameVi}
                          </td>
                          <td className="py-3.5 px-3 text-right">{formatVnd(p.retailPrice)}</td>
                          <td className="py-3.5 px-3 text-right">
                            {p.subPrices ? formatVnd(p.subPrices['1m']) : '—'}
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            {p.subPrices ? formatVnd(p.subPrices['2m']) : '—'}
                          </td>
                          <td className="py-3.5 px-3 text-right font-bold text-[#4A6B3E]">
                            {p.subPrices ? formatVnd(p.subPrices['3m']) : '—'}
                          </td>
                          <td className="py-3.5 pl-3 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                setActionError('');
                                try {
                                  await onToggleStock(p.id);
                                } catch (err) {
                                  reportActionError(
                                    err,
                                    'Chưa thể cập nhật trạng thái tồn kho.',
                                    'Could not update product availability.',
                                  );
                                }
                              }}
                              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                                active
                                  ? 'bg-[#2D4739]/10 text-[#2D4739]'
                                  : 'bg-[#EAE4D7] text-[#58635D]'
                              }`}
                            >
                              {active
                                ? lang === 'en'
                                  ? 'In Stock'
                                  : 'Còn hàng'
                                : lang === 'en'
                                  ? 'Paused'
                                  : 'Tạm ẩn'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Tab 3: Blog Posts */}
            {tab === 'blog' && (
              <div className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 overflow-x-auto">
                <h2 className="font-display text-xl font-bold text-[#2D4739] mb-4">
                  {lang === 'en'
                    ? 'Published Journal Articles & Engagement'
                    : 'Danh sách Bài Blog & Tương tác'}
                </h2>
                <table className="w-full text-left border-collapse min-w-[680px] text-sm">
                  <thead>
                    <tr className="border-b border-[#2D4739]/20 text-xs text-[#58635D] uppercase">
                      <th className="py-3 pr-4">{lang === 'en' ? 'Title' : 'Tiêu đề'}</th>
                      <th className="py-3 px-3">{lang === 'en' ? 'Author' : 'Tác giả'}</th>
                      <th className="py-3 px-3">{lang === 'en' ? 'Date' : 'Ngày đăng'}</th>
                      <th className="py-3 pl-3 text-right">{lang === 'en' ? 'Likes' : 'Lượt thích'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2D4739]/10">
                    {posts.map((post) => (
                      <tr key={post.id}>
                        <td className="py-3.5 pr-4 font-semibold text-[#2D4739]">
                          {lang === 'en' ? post.titleEn : post.titleVi}
                        </td>
                        <td className="py-3.5 px-3 text-xs text-[#58635D]">{post.author}</td>
                        <td className="py-3.5 px-3 text-xs tabular-nums text-[#58635D]">
                          {post.date}
                        </td>
                        <td className="py-3.5 pl-3 text-right font-bold text-[#4A6B3E] tabular-nums">
                          {post.likes}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Tab 4: Public Link & Manager Access Requests */}
            {tab === 'access' && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <h2 className="font-display text-lg font-bold text-[#2D4739]">
                      {lang === 'en'
                        ? 'Public Portal & Storefront Links'
                        : 'Link Public Trang Bán Hàng & Quản Lý'}
                    </h2>
                    <p className="text-xs text-[#58635D] leading-relaxed max-w-2xl">
                      {lang === 'en'
                        ? 'Anyone can open the public storefront to shop, while the public admin portal link requires Google sign-in and an approved access request.'
                        : 'Khách hàng có thể mở link bán hàng public để mua ngay; còn link public trang quản lý yêu cầu đăng nhập Google và gửi Yêu cầu quyền truy cập để bạn duyệt.'}
                    </p>
                    <div className="text-xs text-[#2D4739] pt-1 space-y-1 break-all">
                      <div>
                        <span className="font-semibold text-[#58635D]">
                          {lang === 'en' ? 'Public Storefront: ' : 'Trang bán hàng public: '}
                        </span>
                        <span className="font-mono-tech">{portalLinks.publicStoreUrl}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-[#58635D]">
                          {lang === 'en' ? 'Public Sales Portal: ' : 'Trang quản lý public: '}
                        </span>
                        <span className="font-mono-tech">{portalUrl}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyPortalLink('store')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-[#2D4739] text-[#2D4739] text-xs font-semibold hover:bg-[#2D4739] hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      {copiedLinkType === 'store' ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{lang === 'en' ? 'Copied' : 'Đã sao chép'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{lang === 'en' ? 'Copy Store Link' : 'Chép link bán hàng'}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyPortalLink('portal')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] transition-colors cursor-pointer shrink-0"
                    >
                      {copiedLinkType === 'portal' ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{lang === 'en' ? 'Copied' : 'Đã sao chép'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{lang === 'en' ? 'Copy Admin Link' : 'Chép link quản lý'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#2D4739]">
                      {lang === 'en'
                        ? 'Manager Access Requests'
                        : 'Yêu Cầu Cấp Quyền Truy Cập'}
                    </h2>
                    <p className="text-xs text-[#58635D] mt-1">
                      {lang === 'en'
                        ? 'Review team members who opened the public portal link and requested permission to manage orders.'
                        : 'Duyệt các thành viên đã mở link public và gửi yêu cầu được xem, xử lý đơn hàng.'}
                    </p>
                  </div>

                  {adminRequests.length === 0 ? (
                    <div className="bg-[#F5F2EB] rounded-xl p-6 text-center text-sm text-[#58635D]">
                      {lang === 'en'
                        ? 'No manager access requests yet.'
                        : 'Chưa có yêu cầu cấp quyền nào.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {adminRequests.map((req) => (
                        <div
                          key={req.uid}
                          className="bg-[#F5F2EB] rounded-xl p-4 border border-[#2D4739]/14 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display font-bold text-base text-[#2D4739]">
                                {req.displayName}
                              </span>
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                  req.status === 'pending'
                                    ? 'bg-[#C8A97E]/30 text-[#523418]'
                                    : req.status === 'approved'
                                      ? 'bg-[#2D4739]/12 text-[#2D4739]'
                                      : 'bg-[#9E2A2B]/12 text-[#9E2A2B]'
                                }`}
                              >
                                {req.status === 'pending'
                                  ? lang === 'en'
                                    ? 'Pending'
                                    : 'Chờ duyệt'
                                  : req.status === 'approved'
                                    ? lang === 'en'
                                      ? 'Approved'
                                      : 'Đã duyệt'
                                    : lang === 'en'
                                      ? 'Declined'
                                      : 'Đã từ chối'}
                              </span>
                            </div>
                            <div className="text-xs text-[#58635D]">{req.email}</div>
                            {req.note && (
                              <div className="text-xs text-[#1F2622]">
                                {lang === 'en' ? 'Note:' : 'Ghi chú:'} {req.note}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {req.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={actionBusyUid === req.uid}
                                onClick={async () => {
                                  setActionError('');
                                  setActionBusyUid(req.uid);
                                  try {
                                    await onApproveAdminRequest(req);
                                  } catch (err) {
                                    reportActionError(
                                      err,
                                      'Chưa thể duyệt quyền cho tài khoản này.',
                                      'Could not approve manager access.',
                                    );
                                  } finally {
                                    setActionBusyUid(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] disabled:opacity-60 transition-colors cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{lang === 'en' ? 'Approve' : 'Duyệt quyền'}</span>
                              </button>
                            )}
                            {!isOwnerAdminEmail(req.email) && req.status === 'pending' && (
                              <button
                                type="button"
                                disabled={actionBusyUid === req.uid}
                                onClick={async () => {
                                  setActionError('');
                                  setActionBusyUid(req.uid);
                                  try {
                                    await onRejectOrRevokeAdmin(req.uid);
                                  } catch (err) {
                                    reportActionError(
                                      err,
                                      'Chưa thể từ chối yêu cầu này.',
                                      'Could not decline request.',
                                    );
                                  } finally {
                                    setActionBusyUid(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#9E2A2B]/35 text-[#9E2A2B] text-xs font-semibold hover:bg-[#9E2A2B] hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
                              >
                                <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{lang === 'en' ? 'Decline' : 'Từ chối'}</span>
                              </button>
                            )}
                            {!isOwnerAdminEmail(req.email) && (
                              <button
                                type="button"
                                disabled={actionBusyUid === req.uid}
                                onClick={async () => {
                                  setActionError('');
                                  setActionBusyUid(req.uid);
                                  try {
                                    await onDeleteAdminAccount(req.uid);
                                  } catch (err) {
                                    reportActionError(
                                      err,
                                      'Chưa thể xóa tài khoản quản lý này.',
                                      'Could not remove this account.',
                                    );
                                  } finally {
                                    setActionBusyUid(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#9E2A2B]/35 text-[#9E2A2B] text-xs font-semibold hover:bg-[#9E2A2B] hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {req.status === 'approved'
                                    ? lang === 'en'
                                      ? 'Delete Account'
                                      : 'Xóa tài khoản'
                                    : lang === 'en'
                                      ? 'Remove'
                                      : 'Xóa yêu cầu'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 5: Tài Khoản Đang Có Quyền Quản Lý (with Account Deletion) */}
            {tab === 'managers' && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#2D4739]">
                        {lang === 'en'
                          ? 'Accounts With Management Access'
                          : 'Tài Khoản Đang Có Quyền Quản Lý'}
                      </h2>
                      <p className="text-xs text-[#58635D] mt-1">
                        {lang === 'en'
                          ? 'Review every account authorized to view orders and customer phone requests, or delete manager accounts below.'
                          : 'Danh sách toàn bộ tài khoản đang được phép xem đơn hàng và thông tin khách. Bạn có thể xóa tài khoản quản lý bất kỳ lúc nào.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('access')}
                      className="px-4 py-2 rounded-full border border-[#2D4739]/25 text-xs font-semibold text-[#2D4739] hover:bg-[#2D4739] hover:text-white transition-colors cursor-pointer self-start sm:self-auto"
                    >
                      {lang === 'en'
                        ? `Pending Requests (${pendingRequestsCount})`
                        : `Xem yêu cầu chờ duyệt (${pendingRequestsCount})`}
                    </button>
                  </div>

                  <div className="divide-y divide-[#2D4739]/10 text-sm">
                    {ownerAccounts.map((ownerEmail) => (
                      <div
                        key={ownerEmail}
                        className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-semibold text-[#2D4739]">{ownerEmail}</div>
                          <div className="text-xs text-[#4A6B3E] font-semibold mt-0.5">
                            {lang === 'en'
                              ? 'Primary Owner (Protected)'
                              : 'Chủ shop (Mặc định hệ thống)'}
                          </div>
                        </div>
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#2D4739]/10 text-[#2D4739]">
                          {lang === 'en' ? 'Always Active' : 'Đang hoạt động'}
                        </span>
                      </div>
                    ))}

                    {managerAccounts.length === 0 ? (
                      <div className="py-6 text-center text-xs text-[#58635D]">
                        {lang === 'en'
                          ? 'No additional manager accounts added yet. Approve a request in "Access Requests" to grant access, then manage or delete accounts here.'
                          : 'Chưa có tài khoản nhân viên/quản lý nào được duyệt thêm. Sau khi duyệt ở mục "Yêu cầu truy cập", tài khoản sẽ hiện tại đây cùng nút Xóa tài khoản.'}
                      </div>
                    ) : (
                      managerAccounts.map((acc) => {
                        const isConfirming = confirmDeleteUid === acc.uid;
                        return (
                          <div
                            key={acc.uid}
                            className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <div className="font-semibold text-[#2D4739]">{acc.email}</div>
                              <div className="text-xs text-[#58635D] mt-0.5 tabular-nums">
                                {lang === 'en' ? 'Approved Manager' : 'Quản lý đã duyệt'} ·{' '}
                                {acc.createdAt}
                              </div>
                            </div>

                            {isConfirming ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={actionBusyUid === acc.uid}
                                  onClick={async () => {
                                    setActionError('');
                                    setActionBusyUid(acc.uid);
                                    try {
                                      await onDeleteAdminAccount(acc.uid);
                                      setConfirmDeleteUid(null);
                                    } catch (err) {
                                      reportActionError(
                                        err,
                                        'Chưa thể xóa tài khoản quản lý này.',
                                        'Could not delete this manager account.',
                                      );
                                    } finally {
                                      setActionBusyUid(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#9E2A2B] text-white text-xs font-semibold hover:bg-[#7d1f20] disabled:opacity-60 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    {actionBusyUid === acc.uid
                                      ? lang === 'en'
                                        ? 'Deleting...'
                                        : 'Đang xóa...'
                                      : lang === 'en'
                                        ? 'Confirm Delete'
                                        : 'Xác nhận xóa'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actionBusyUid === acc.uid}
                                  onClick={() => setConfirmDeleteUid(null)}
                                  className="px-3 py-1.5 rounded-lg border border-[#2D4739]/25 text-xs font-semibold text-[#2D4739] cursor-pointer"
                                >
                                  {lang === 'en' ? 'Cancel' : 'Hủy'}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={actionBusyUid === acc.uid}
                                onClick={() => setConfirmDeleteUid(acc.uid)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#9E2A2B]/35 text-[#9E2A2B] text-xs font-semibold hover:bg-[#9E2A2B] hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {lang === 'en' ? 'Delete Account' : 'Xóa tài khoản'}
                                </span>
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
