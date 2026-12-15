import React, { useEffect, useState } from 'react';
import { CheckCircle2, Minus, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import {
  CartItem,
  CustomerProfile,
  Language,
  OrderItemSnapshot,
  PRODUCTS,
  SUBSCRIPTION_CYCLE_LABELS,
  SubscriptionCycle,
  formatVnd,
} from '../data/greennestData';

interface CartDrawerProps {
  open: boolean;
  lang: Language;
  items: CartItem[];
  greenPoints: number;
  savedProfile?: CustomerProfile | null;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onUpdateCycle: (key: string, nextCycle: SubscriptionCycle) => void;
  onRemoveItem: (key: string) => void;
  onCheckout: (payload: {
    customerName: string;
    phoneOrEmail: string;
    address: string;
    pointsRedeemed: number;
    pointsEarned: number;
    finalTotal: number;
    hasSubscription: boolean;
  }) => Promise<{ orderId: string; cancelToken: string }>;
  onRepeatItems: (items: OrderItemSnapshot[]) => void;
  onViewOrders: () => void;
}

const CYCLE_OPTIONS: SubscriptionCycle[] = ['once', '1m', '2m', '3m'];

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  lang,
  items,
  greenPoints,
  savedProfile,
  onClose,
  onUpdateQty,
  onUpdateCycle,
  onRemoveItem,
  onCheckout,
  onRepeatItems,
  onViewOrders,
}) => {
  const [redeemPoints, setRedeemPoints] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [phoneOrEmail, setPhoneOrEmail] = useState('');
  const [address, setAddress] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderId: string;
    cancelToken: string;
    orderedItems: OrderItemSnapshot[];
  } | null>(null);

  useEffect(() => {
    if (!open || !savedProfile) return;
    if (!customerName && savedProfile.customerName) {
      setCustomerName(savedProfile.customerName);
    }
    if (!phoneOrEmail && savedProfile.phoneOrEmail) {
      setPhoneOrEmail(savedProfile.phoneOrEmail);
    }
    if (!address && savedProfile.address) {
      setAddress(savedProfile.address);
    }
  }, [open, savedProfile, customerName, phoneOrEmail, address]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const hasSubscription = items.some((item) => item.cycle !== 'once');

  const shippingFee =
    items.length === 0 ? 0 : hasSubscription || subtotal >= 200000 ? 0 : 20000;

  const maxRedeemablePts = Math.min(greenPoints, Math.floor(subtotal / 20));
  const pointsUsed = redeemPoints ? maxRedeemablePts : 0;
  const pointsDiscount = pointsUsed * 20;

  const finalTotal = Math.max(0, subtotal - pointsDiscount + shippingFee);
  const pointsEarned = Math.floor(Math.max(0, subtotal - pointsDiscount) / 1000);

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!customerName.trim() || phoneOrEmail.trim().length < 3 || !address.trim()) {
      setErrorMsg(
        lang === 'en'
          ? 'Please enter your name, valid phone or email (min 3 characters), and delivery address.'
          : 'Vui lòng điền đầy đủ họ tên, SĐT/Email hợp lệ (tối thiểu 3 ký tự) và địa chỉ giao hàng.',
      );
      return;
    }
    const orderedSnapshot: OrderItemSnapshot[] = items.map((i) => ({
      productId: i.productId,
      variant: i.variant,
      cycle: i.cycle,
      quantity: i.quantity,
    }));
    setErrorMsg('');
    setSubmitting(true);
    try {
      const result = await onCheckout({
        customerName: customerName.trim(),
        phoneOrEmail: phoneOrEmail.trim(),
        address: address.trim(),
        pointsRedeemed: pointsUsed,
        pointsEarned,
        finalTotal,
        hasSubscription,
      });
      setConfirmedOrder({
        orderId: result.orderId,
        cancelToken: result.cancelToken,
        orderedItems: orderedSnapshot,
      });
      setRedeemPoints(false);
    } catch {
      setErrorMsg(
        lang === 'en'
          ? 'Could not submit order right now. Please try again.'
          : 'Chưa thể gửi đơn hàng lúc này. Vui lòng thử lại.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1F2622]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'en' ? 'Shopping Cart' : 'Giỏ hàng'}
    >
      <div className="w-full max-w-md bg-[#F5F2EB] h-full flex flex-col border-l border-[#2D4739]/18 shadow-2xl">
        <div className="px-6 py-4 bg-white border-b border-[#2D4739]/14 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#2D4739]">
            {lang === 'en' ? 'Your GreenNest Cart' : 'Giỏ hàng GreenNest'}
          </h2>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            className="p-2 rounded-full hover:bg-[#EAE4D7] text-[#1F2622] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {confirmedOrder ? (
            <div className="bg-white rounded-2xl p-6 border border-[#2D4739]/14 text-center space-y-3.5">
              <div className="w-12 h-12 rounded-full bg-[#2D4739]/10 text-[#2D4739] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="font-mono-tech text-xs font-bold text-[#4A6B3E]">
                {confirmedOrder.orderId}
              </div>
              <h3 className="font-display text-2xl font-bold text-[#2D4739]">
                {lang === 'en' ? 'Order Confirmed!' : 'Đặt hàng thành công!'}
              </h3>
              <p className="text-sm text-[#58635D]">
                {lang === 'en'
                  ? 'Your order has been received by the GreenNest team and added to your Order History.'
                  : 'Đơn hàng đã được gửi đến GreenNest và lưu vào Lịch sử đặt hàng của bạn.'}
              </p>
              <div className="bg-[#F5F2EB] rounded-lg p-2.5 text-[11px] font-mono-tech text-[#58635D] break-all">
                {lang === 'en' ? 'Order Security Token:' : 'Mã bảo mật tra cứu/hủy:'}{' '}
                <strong className="text-[#2D4739]">{confirmedOrder.cancelToken}</strong>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                {confirmedOrder.orderedItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const itemsToRepeat = confirmedOrder.orderedItems;
                      setConfirmedOrder(null);
                      onRepeatItems(itemsToRepeat);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#2D4739] text-white text-sm font-semibold cursor-pointer hover:bg-[#4A6B3E] transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>
                      {lang === 'en'
                        ? 'Order Another Same Batch'
                        : 'Đặt lặp lại đúng đơn này'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedOrder(null);
                    onClose();
                    onViewOrders();
                  }}
                  className="px-5 py-2.5 rounded-full border border-[#2D4739] text-[#2D4739] text-xs font-semibold cursor-pointer hover:bg-[#2D4739] hover:text-white transition-colors"
                >
                  {lang === 'en'
                    ? 'Order History & Cancel Order'
                    : 'Xem lịch sử đặt hàng / Hủy đơn'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedOrder(null);
                    onClose();
                  }}
                  className="px-5 py-2 rounded-full text-[#58635D] text-xs font-semibold cursor-pointer hover:text-[#2D4739]"
                >
                  {lang === 'en' ? 'Continue Shopping' : 'Tiếp tục mua sắm'}
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-[#2D4739]/12 text-center space-y-3">
              <p className="text-sm text-[#58635D]">
                {lang === 'en'
                  ? 'Your cart is empty. Try the Smile Box 3-month subscription for 84.150đ with free shipping.'
                  : 'Giỏ hàng đang trống. Hãy thử Smile Box gói 3 tháng chỉ 84.150đ và miễn phí giao hàng.'}
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {items.map((item) => {
                  const product = PRODUCTS.find((p) => p.id === item.productId);
                  if (!product) return null;
                  return (
                    <div
                      key={item.key}
                      className="bg-white rounded-xl p-4 border border-[#2D4739]/14 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-display font-bold text-sm text-[#2D4739]">
                            {lang === 'en' ? product.nameEn : product.nameVi}
                          </div>
                          {item.variant && (
                            <div className="text-xs text-[#58635D]">{item.variant}</div>
                          )}
                          <div className="text-xs font-semibold text-[#4A6B3E] mt-0.5">
                            {lang === 'en'
                              ? (SUBSCRIPTION_CYCLE_LABELS[item.cycle] ?? SUBSCRIPTION_CYCLE_LABELS.once).en
                              : (SUBSCRIPTION_CYCLE_LABELS[item.cycle] ?? SUBSCRIPTION_CYCLE_LABELS.once).vi}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          className="text-[#58635D] hover:text-[#9E2A2B] p-1 cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {product.subPrices && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {CYCLE_OPTIONS.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => onUpdateCycle(item.key, opt)}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer transition-colors ${
                                item.cycle === opt
                                  ? 'bg-[#2D4739] text-white border-[#2D4739]'
                                  : 'bg-[#F5F2EB] text-[#58635D] border-[#2D4739]/14 hover:text-[#2D4739]'
                              }`}
                            >
                              {lang === 'en'
                                ? SUBSCRIPTION_CYCLE_LABELS[opt].shortEn
                                : SUBSCRIPTION_CYCLE_LABELS[opt].shortVi}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-[#2D4739]/10">
                        <div className="inline-flex items-center border border-[#2D4739]/20 rounded-full">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, -1)}
                            className="p-1.5 text-[#2D4739] cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-xs font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, 1)}
                            className="p-1.5 text-[#2D4739] cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="font-bold text-sm text-[#2D4739] tabular-nums">
                          {formatVnd(item.unitPrice * item.quantity)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-white rounded-xl p-4 border border-dashed border-[#C8A97E] space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#58635D]">
                    {lang === 'en' ? 'Subtotal' : 'Tạm tính'}
                  </span>
                  <span className="font-semibold tabular-nums">{formatVnd(subtotal)}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-[#58635D]">
                    {lang === 'en' ? 'Shipping' : 'Phí giao hàng'}
                  </span>
                  <span className="font-semibold text-[#2D4739] tabular-nums">
                    {shippingFee === 0
                      ? lang === 'en'
                        ? 'FREE'
                        : 'Miễn phí'
                      : formatVnd(shippingFee)}
                  </span>
                </div>
                <p className="text-[11px] text-[#58635D]">
                  {hasSubscription
                    ? lang === 'en'
                      ? 'Free shipping applied (Subscription order).'
                      : 'Miễn phí giao hàng cho mọi đơn gói định kỳ.'
                    : subtotal >= 200000
                      ? lang === 'en'
                        ? 'Free shipping applied (Retail order ≥ 200.000đ).'
                        : 'Miễn phí giao hàng (Đơn lẻ từ 200.000đ).'
                      : lang === 'en'
                        ? 'Retail under 200.000đ: 20.000đ shipping. Add a subscription for free shipping.'
                        : 'Đơn lẻ dưới 200.000đ phí ship 20.000đ. Chọn gói định kỳ để được miễn phí.'}
                </p>

                {greenPoints > 0 && (
                  <label className="flex items-center justify-between pt-2 border-t border-[#2D4739]/10 cursor-pointer">
                    <span className="text-xs font-semibold text-[#2D4739]">
                      {lang === 'en'
                        ? `Redeem ${maxRedeemablePts} Green Points (−${formatVnd(maxRedeemablePts * 20)})`
                        : `Dùng ${maxRedeemablePts} Điểm xanh (−${formatVnd(maxRedeemablePts * 20)})`}
                    </span>
                    <input
                      type="checkbox"
                      checked={redeemPoints}
                      onChange={(e) => setRedeemPoints(e.target.checked)}
                      className="accent-[#2D4739] w-4 h-4"
                    />
                  </label>
                )}

                <div className="flex justify-between pt-2 border-t border-[#2D4739]/14 font-bold text-base text-[#2D4739]">
                  <span>{lang === 'en' ? 'Total' : 'Tổng thanh toán'}</span>
                  <span className="tabular-nums">{formatVnd(finalTotal)}</span>
                </div>

                <div className="text-xs font-semibold text-[#4A6B3E] tabular-nums">
                  {lang === 'en'
                    ? `You will earn +${pointsEarned} Green Points (${formatVnd(pointsEarned * 20)} off next order)`
                    : `Tích thêm +${pointsEarned} Điểm xanh (giảm ${formatVnd(pointsEarned * 20)} đơn sau)`}
                </div>
              </div>

              <form onSubmit={handleCheckoutSubmit} className="space-y-3">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={lang === 'en' ? 'Full name' : 'Họ và tên'}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#2D4739]/18 bg-white text-sm"
                />
                <input
                  type="text"
                  value={phoneOrEmail}
                  onChange={(e) => setPhoneOrEmail(e.target.value)}
                  placeholder={lang === 'en' ? 'Phone or Email' : 'Số điện thoại hoặc Email'}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#2D4739]/18 bg-white text-sm"
                />
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={lang === 'en' ? 'Delivery address (Hanoi / Nationwide)' : 'Địa chỉ nhận hàng'}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#2D4739]/18 bg-white text-sm"
                />
                {errorMsg && (
                  <p className="text-xs font-semibold text-[#9E2A2B]">{errorMsg}</p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-6 rounded-full bg-[#2D4739] text-white text-sm font-semibold hover:bg-[#4A6B3E] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting
                    ? lang === 'en'
                      ? 'Submitting Order...'
                      : 'Đang gửi đơn hàng...'
                    : lang === 'en'
                      ? 'Place Order'
                      : 'Xác nhận đặt hàng'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
