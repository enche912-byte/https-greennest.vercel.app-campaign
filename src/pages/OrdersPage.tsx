import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import {
  CustomerOrderRecord,
  Language,
  OrderB2BSpec,
  OrderItemSnapshot,
  PRODUCTS,
  SUBSCRIPTION_CYCLE_LABELS,
  formatVnd,
  parseOrderSummaryItems,
} from '../data/greennestData';

interface OrdersPageProps {
  lang: Language;
  myOrders: CustomerOrderRecord[];
  refreshing: boolean;
  onRefreshOrders: () => Promise<void>;
  onLookupOrder: (orderCode: string, cancelToken: string) => Promise<boolean>;
  onCancelOrder: (
    orderCode: string,
    cancelToken: string,
    reason: string,
  ) => Promise<void>;
  onReorderB2C: (items: OrderItemSnapshot[]) => void;
  onReorderB2B: (spec: OrderB2BSpec) => void;
  onNavigateToShop: () => void;
}

const STATUS_LABEL: Record<
  CustomerOrderRecord['status'],
  { en: string; vi: string; style: string }
> = {
  Confirmed: {
    en: 'Confirmed · Ready to pack',
    vi: 'Đã tiếp nhận · Chờ xử lý',
    style: 'bg-[#C8A97E]/25 text-[#523418]',
  },
  'Mockup Sent': {
    en: 'Mockup Sent',
    vi: 'Đã gửi Mockup',
    style: 'bg-[#4A6B3E]/15 text-[#2D4739]',
  },
  'In Production': {
    en: 'In Production',
    vi: 'Đang sản xuất / Giao hàng',
    style: 'bg-[#2D4739]/15 text-[#2D4739]',
  },
  Delivered: {
    en: 'Delivered',
    vi: 'Đã giao thành công',
    style: 'bg-[#2D4739] text-white',
  },
  Cancelled: {
    en: 'Cancelled',
    vi: 'Đã hủy đơn',
    style: 'bg-[#9E2A2B]/12 text-[#9E2A2B]',
  },
};

type HistoryFilter = 'all' | 'active' | 'delivered' | 'cancelled';

export const OrdersPage: React.FC<OrdersPageProps> = ({
  lang,
  myOrders,
  refreshing,
  onRefreshOrders,
  onLookupOrder,
  onCancelOrder,
  onReorderB2C,
  onReorderB2B,
  onNavigateToShop,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const [lookupCode, setLookupCode] = useState('');
  const [lookupToken, setLookupToken] = useState('');
  const [lookupMsg, setLookupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);

  const counts = useMemo(() => {
    const active = myOrders.filter(
      (o) =>
        o.status === 'Confirmed' ||
        o.status === 'Mockup Sent' ||
        o.status === 'In Production',
    ).length;
    const delivered = myOrders.filter((o) => o.status === 'Delivered').length;
    const cancelled = myOrders.filter((o) => o.status === 'Cancelled').length;
    return { all: myOrders.length, active, delivered, cancelled };
  }, [myOrders]);

  const filteredOrders = useMemo(() => {
    if (filter === 'all') return myOrders;
    if (filter === 'active') {
      return myOrders.filter(
        (o) =>
          o.status === 'Confirmed' ||
          o.status === 'Mockup Sent' ||
          o.status === 'In Production',
      );
    }
    if (filter === 'delivered') {
      return myOrders.filter((o) => o.status === 'Delivered');
    }
    return myOrders.filter((o) => o.status === 'Cancelled');
  }, [myOrders, filter]);

  const resolveOrderItems = (order: CustomerOrderRecord): OrderItemSnapshot[] => {
    if (order.items && order.items.length > 0) return order.items;
    if (order.type === 'B2C Retail' || order.type === 'B2C Subscription') {
      return parseOrderSummaryItems(order.summary);
    }
    return [];
  };

  const recentRepeatableOrder = useMemo(() => {
    for (const order of myOrders) {
      if (order.type === 'B2C Retail' || order.type === 'B2C Subscription') {
        const items =
          order.items && order.items.length > 0
            ? order.items
            : parseOrderSummaryItems(order.summary);
        if (items.length > 0) return { order, items };
      }
    }
    return null;
  }, [myOrders]);

  const handleConfirmCancel = async (order: CustomerOrderRecord) => {
    if (busyCode) return;
    setActionError('');
    setBusyCode(order.orderCode);
    try {
      const reasonText =
        cancelReason.trim() ||
        (lang === 'en' ? 'Customer requested cancellation' : 'Khách hàng yêu cầu hủy đơn');
      await onCancelOrder(order.orderCode, order.cancelToken, reasonText);
      setCancellingCode(null);
      setCancelReason('');
    } catch {
      setActionError(
        lang === 'en'
          ? 'Could not cancel this order right now. Please refresh or send a request in Q&A.'
          : 'Không thể hủy đơn này lúc này. Vui lòng tải lại trạng thái hoặc gửi yêu cầu tại mục Hỏi đáp.',
      );
    } finally {
      setBusyCode(null);
    }
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lookupBusy) return;
    if (!lookupCode.trim() || !lookupToken.trim()) {
      setLookupMsg({
        type: 'err',
        text:
          lang === 'en'
            ? 'Please enter both Order Code and Security Token.'
            : 'Vui lòng nhập đủ Mã đơn hàng và Mã bảo mật.',
      });
      return;
    }
    setLookupBusy(true);
    setLookupMsg(null);
    try {
      const found = await onLookupOrder(lookupCode.trim(), lookupToken.trim());
      if (found) {
        setLookupMsg({
          type: 'ok',
          text:
            lang === 'en'
              ? 'Order added to your order history below.'
              : 'Đã tìm thấy đơn hàng và thêm vào lịch sử bên dưới.',
        });
        setLookupCode('');
        setLookupToken('');
      } else {
        setLookupMsg({
          type: 'err',
          text:
            lang === 'en'
              ? 'Order code or security token did not match.'
              : 'Không tìm thấy đơn hoặc Mã bảo mật không khớp.',
        });
      }
    } finally {
      setLookupBusy(false);
    }
  };

  return (
    <div className="py-14 lg:py-20">
      <div className="max-w-[1000px] mx-auto px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#2D4739]/14">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#4A6B3E]">
              {lang === 'en'
                ? 'Order History · Cancel · Repeat Delivery'
                : 'Lịch Sử Đặt Hàng · Hủy Đơn · Đặt Lại Chu Kỳ'}
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#2D4739] mt-1">
              {lang === 'en' ? 'Order History & Reorder' : 'Lịch Sử Đặt Hàng'}
            </h1>
            <p className="text-sm text-[#58635D] mt-1.5 max-w-2xl">
              {lang === 'en'
                ? 'Review every order you placed, cancel Confirmed orders anytime, or reorder the exact same products and delivery cycle in one click.'
                : 'Theo dõi tất cả đơn đã đặt, hủy đơn đang chờ xử lý, hoặc đặt đi đặt lại đúng sản phẩm và chu kỳ giao chỉ với 1 chạm.'}
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void onRefreshOrders()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#2D4739]/25 text-xs font-semibold text-[#2D4739] hover:bg-[#2D4739] hover:text-white transition-colors cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{lang === 'en' ? 'Refresh Status' : 'Cập nhật trạng thái'}</span>
          </button>
        </div>

        {/* Quick 1-click Repeat Last Order Banner */}
        {recentRepeatableOrder && (
          <div className="bg-[#2D4739] text-[#F5F2EB] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#C8A97E]">
                {lang === 'en' ? 'Quick Repeat Last Order' : 'Đặt lặp lại đơn gần nhất'}
              </div>
              <div className="font-display text-lg font-bold text-white">
                {recentRepeatableOrder.items
                  .map((it) => {
                    const p = PRODUCTS.find((pr) => pr.id === it.productId);
                    const cycleText =
                      lang === 'en'
                        ? SUBSCRIPTION_CYCLE_LABELS[it.cycle].shortEn
                        : SUBSCRIPTION_CYCLE_LABELS[it.cycle].shortVi;
                    return `${lang === 'en' ? p?.nameEn : p?.nameVi} ×${it.quantity} (${cycleText})`;
                  })
                  .join(' · ')}
              </div>
              <div className="text-xs text-[#F5F2EB]/75">
                {lang === 'en'
                  ? `From order ${recentRepeatableOrder.order.orderCode} · Same products & delivery cycle`
                  : `Từ đơn ${recentRepeatableOrder.order.orderCode} · Giữ nguyên sản phẩm & chu kỳ giao`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onReorderB2C(recentRepeatableOrder.items)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#C8A97E] text-[#1F2622] text-xs font-bold hover:bg-[#d8be98] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {lang === 'en' ? 'Reorder Same Plan' : 'Đặt lại đúng gói & chu kỳ'}
              </span>
            </button>
          </div>
        )}

        {/* Filter Tabs */}
        {myOrders.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', labelEn: `All (${counts.all})`, labelVi: `Tất cả (${counts.all})` },
                { id: 'active', labelEn: `Processing (${counts.active})`, labelVi: `Đang xử lý (${counts.active})` },
                { id: 'delivered', labelEn: `Delivered (${counts.delivered})`, labelVi: `Đã giao (${counts.delivered})` },
                { id: 'cancelled', labelEn: `Cancelled (${counts.cancelled})`, labelVi: `Đã hủy (${counts.cancelled})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  filter === t.id
                    ? 'bg-[#2D4739] text-white border-[#2D4739]'
                    : 'bg-white text-[#58635D] border-[#2D4739]/14 hover:text-[#2D4739]'
                }`}
              >
                {lang === 'en' ? t.labelEn : t.labelVi}
              </button>
            ))}
          </div>
        )}

        {actionError && (
          <div className="bg-[#9E2A2B]/10 border border-[#9E2A2B]/25 text-[#9E2A2B] rounded-xl p-3.5 text-xs font-semibold">
            {actionError}
          </div>
        )}

        {myOrders.length === 0 ? (
          <div className="bg-white rounded-[24px] p-10 border border-[#2D4739]/14 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#2D4739]/10 text-[#2D4739] grid place-items-center mx-auto">
              <PackageCheck className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#2D4739]">
              {lang === 'en' ? 'No orders in your history yet' : 'Chưa có đơn hàng nào trong lịch sử'}
            </h2>
            <p className="text-sm text-[#58635D] max-w-md mx-auto">
              {lang === 'en'
                ? 'Orders you place in the Shop Cart or B2B Quote form appear here automatically for easy cancellation and repeat ordering.'
                : 'Các đơn bạn đặt từ Giỏ hàng hoặc B2B sẽ tự động lưu tại đây để tiện theo dõi, hủy đơn hoặc đặt lặp lại đúng chu kỳ.'}
            </p>
            <button
              type="button"
              onClick={onNavigateToShop}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{lang === 'en' ? 'Browse GreenNest Shop' : 'Khám phá sản phẩm'}</span>
            </button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 border border-[#2D4739]/14 text-center text-sm text-[#58635D]">
            {lang === 'en'
              ? 'No orders match this status filter.'
              : 'Không có đơn hàng nào thuộc trạng thái này.'}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const badge = STATUS_LABEL[order.status] ?? STATUS_LABEL.Confirmed;
              const isConfirmingCancel = cancellingCode === order.orderCode;
              const canCancel = order.status === 'Confirmed';
              const items = resolveOrderItems(order);
              const isB2B = order.type === 'B2B Hotel Kit' || order.type === 'B2B Custom';

              return (
                <article
                  key={order.orderCode}
                  className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-[#2D4739]/10">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono-tech text-xs font-bold text-[#2D4739] bg-[#EAE4D7] px-2.5 py-0.5 rounded-full">
                          {order.orderCode}
                        </span>
                        <span className="text-xs font-semibold text-[#4A6B3E]">
                          {order.type}
                        </span>
                        <span className="text-xs text-[#58635D] tabular-nums">
                          {order.createdAt}
                        </span>
                      </div>

                      {items.length > 0 ? (
                        <div className="flex flex-wrap gap-2 pt-0.5">
                          {items.map((item, idx) => {
                            const product = PRODUCTS.find((p) => p.id === item.productId);
                            const cycleMap =
                              SUBSCRIPTION_CYCLE_LABELS[item.cycle] ??
                              SUBSCRIPTION_CYCLE_LABELS.once;
                            const cycleLabel = lang === 'en' ? cycleMap.en : cycleMap.vi;
                            return (
                              <div
                                key={`${item.productId}-${item.cycle}-${idx}`}
                                className="inline-flex flex-wrap items-center gap-1.5 bg-[#F5F2EB] border border-[#2D4739]/12 rounded-xl px-3 py-1.5 text-xs"
                              >
                                <span className="font-bold text-[#2D4739]">
                                  {lang === 'en'
                                    ? product?.nameEn ?? item.productId
                                    : product?.nameVi ?? item.productId}
                                </span>
                                {item.variant && (
                                  <span className="text-[#58635D]">({item.variant})</span>
                                )}
                                <span className="font-mono-tech font-bold text-[#1F2622]">
                                  ×{item.quantity}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-[#2D4739]/10 text-[#2D4739] text-[11px] font-semibold">
                                  {cycleLabel}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-sm font-semibold text-[#1F2622]">
                          {order.summary}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:items-end gap-2">
                      <span className={`text-xs font-bold px-3 py-1 rounded-full ${badge.style}`}>
                        {lang === 'en' ? badge.en : badge.vi}
                      </span>
                      <div className="font-display text-xl font-bold text-[#2D4739] tabular-nums">
                        {formatVnd(order.totalVnd)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#58635D]">
                    <div className="space-y-1">
                      {order.pointsEarned > 0 && order.status !== 'Cancelled' && (
                        <div className="text-[#4A6B3E] font-semibold">
                          +{order.pointsEarned} {lang === 'en' ? 'Green Points earned' : 'Điểm xanh đã tích'}
                        </div>
                      )}
                      {order.cancelReason && (
                        <div className="text-[#9E2A2B] font-medium">
                          {lang === 'en' ? 'Cancellation reason:' : 'Lý do hủy:'} {order.cancelReason}
                        </div>
                      )}
                      <div className="font-mono-tech text-[11px] text-[#58635D]/80">
                        {lang === 'en' ? 'Security Token:' : 'Mã bảo mật đơn:'} {order.cancelToken}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {items.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onReorderB2C(items)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'en'
                              ? 'Reorder Same Items & Cycle'
                              : 'Đặt lại sản phẩm & chu kỳ này'}
                          </span>
                        </button>
                      )}

                      {isB2B && order.b2bSpec && (
                        <button
                          type="button"
                          onClick={() => onReorderB2B(order.b2bSpec!)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'en' ? 'Reorder B2B Batch' : 'Đặt lại đơn B2B này'}
                          </span>
                        </button>
                      )}

                      {canCancel ? (
                        !isConfirmingCancel && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancellingCode(order.orderCode);
                              setCancelReason('');
                              setActionError('');
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#9E2A2B]/40 text-[#9E2A2B] text-xs font-semibold hover:bg-[#9E2A2B] hover:text-white transition-colors cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{lang === 'en' ? 'Cancel Order' : 'Hủy đơn hàng'}</span>
                          </button>
                        )
                      ) : order.status !== 'Cancelled' ? (
                        <span className="text-[11px] text-[#58635D]">
                          {lang === 'en'
                            ? 'In processing — leave your phone in Q&A for changes.'
                            : 'Đơn đang xử lý — nhập SĐT tại mục Hỏi đáp nếu cần đổi.'}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {isConfirmingCancel && (
                    <div className="bg-[#F5F2EB] rounded-xl p-4 border border-[#9E2A2B]/25 space-y-3">
                      <div className="text-xs font-bold text-[#9E2A2B]">
                        {lang === 'en'
                          ? `Confirm cancellation for ${order.orderCode}?`
                          : `Xác nhận hủy đơn hàng ${order.orderCode}?`}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(lang === 'en'
                          ? ['Ordered wrong quantity', 'Changed delivery address', 'Want to switch cycle']
                          : ['Đặt nhầm số lượng', 'Đổi địa chỉ nhận hàng', 'Muốn đổi chu kỳ giao']
                        ).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCancelReason(preset)}
                            className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer border ${
                              cancelReason === preset
                                ? 'bg-[#2D4739] text-white border-[#2D4739]'
                                : 'bg-white text-[#58635D] border-[#2D4739]/15'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        maxLength={300}
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder={
                          lang === 'en'
                            ? 'Optional reason for cancelling...'
                            : 'Nhập lý do hủy đơn (không bắt buộc)...'
                        }
                        className="w-full px-3 py-2 rounded-lg border border-[#2D4739]/18 bg-white text-xs"
                      />
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setCancellingCode(null)}
                          className="px-4 py-1.5 rounded-full border border-[#2D4739]/25 text-xs font-semibold text-[#2D4739] cursor-pointer"
                        >
                          {lang === 'en' ? 'Keep Order' : 'Giữ lại đơn'}
                        </button>
                        <button
                          type="button"
                          disabled={busyCode === order.orderCode}
                          onClick={() => void handleConfirmCancel(order)}
                          className="px-4 py-1.5 rounded-full bg-[#9E2A2B] text-white text-xs font-semibold hover:bg-[#7f2021] disabled:opacity-60 cursor-pointer"
                        >
                          {busyCode === order.orderCode
                            ? lang === 'en'
                              ? 'Cancelling...'
                              : 'Đang hủy...'
                            : lang === 'en'
                              ? 'Confirm Cancellation'
                              : 'Xác nhận hủy đơn'}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Cross-device Order Lookup */}
        <div className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 space-y-4">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-[#4A6B3E]" />
            <h2 className="font-display text-lg font-bold text-[#2D4739]">
              {lang === 'en'
                ? 'Look Up Order from Another Device'
                : 'Tra Cứu Lịch Sử Đơn Từ Thiết Bị Khác'}
            </h2>
          </div>
          <p className="text-xs text-[#58635D]">
            {lang === 'en'
              ? 'Enter the Order Code (e.g. GN-123456) and Security Token saved when you placed your order to view, cancel, or reorder it.'
              : 'Nhập Mã đơn hàng (VD: GN-123456) và Mã bảo mật được cấp khi đặt hàng để xem trạng thái, hủy đơn hoặc đặt lại cùng chu kỳ.'}
          </p>

          <form onSubmit={handleLookupSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder={lang === 'en' ? 'Order Code (GN-...)' : 'Mã đơn (GN-...)'}
              className="sm:col-span-4 px-3.5 py-2.5 rounded-lg border border-[#2D4739]/18 bg-[#F5F2EB] text-xs font-mono-tech"
            />
            <input
              type="text"
              value={lookupToken}
              onChange={(e) => setLookupToken(e.target.value)}
              placeholder={lang === 'en' ? 'Security Token' : 'Mã bảo mật đơn'}
              className="sm:col-span-5 px-3.5 py-2.5 rounded-lg border border-[#2D4739]/18 bg-[#F5F2EB] text-xs font-mono-tech"
            />
            <button
              type="submit"
              disabled={lookupBusy}
              className="sm:col-span-3 px-4 py-2.5 rounded-lg bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {lookupBusy
                ? lang === 'en'
                  ? 'Checking...'
                  : 'Đang tìm...'
                : lang === 'en'
                  ? 'Find Order'
                  : 'Tra cứu đơn'}
            </button>
          </form>

          {lookupMsg && (
            <div
              className={`flex items-center gap-2 text-xs font-semibold ${
                lookupMsg.type === 'ok' ? 'text-[#2D4739]' : 'text-[#9E2A2B]'
              }`}
            >
              {lookupMsg.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{lookupMsg.text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
