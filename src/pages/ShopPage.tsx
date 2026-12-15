import React, { useState } from 'react';
import { Info, RotateCcw, ShoppingBag } from 'lucide-react';
import {
  CustomerOrderRecord,
  Language,
  OrderItemSnapshot,
  PRODUCTS,
  Product,
  SUBSCRIPTION_CYCLE_LABELS,
  SubscriptionCycle,
  formatVnd,
  parseOrderSummaryItems,
} from '../data/greennestData';

interface ShopPageProps {
  lang: Language;
  stockState?: Record<string, boolean>;
  recentRepeatOrder?: CustomerOrderRecord | null;
  onReorderB2C?: (items: OrderItemSnapshot[]) => void;
  onAddToCart: (product: Product, cycle: SubscriptionCycle, variant?: string) => void;
}

const CYCLE_OPTIONS: { id: SubscriptionCycle; labelEn: string; labelVi: string }[] = [
  { id: 'once', labelEn: 'One-time', labelVi: 'Mua lẻ' },
  { id: '1m', labelEn: '1 Mo (−10%)', labelVi: '1 Tháng (−10%)' },
  { id: '2m', labelEn: '2 Mo (−12%)', labelVi: '2 Tháng (−12%)' },
  { id: '3m', labelEn: '3 Mo (−15%)', labelVi: '3 Tháng (−15%)' },
];

export const ShopPage: React.FC<ShopPageProps> = ({
  lang,
  stockState,
  recentRepeatOrder,
  onReorderB2C,
  onAddToCart,
}) => {
  const [selectedCycles, setSelectedCycles] = useState<Record<string, SubscriptionCycle>>({
    'smile-box': '3m',
    'cotton-swabs': '3m',
    'shampoo-bar': '3m',
    'adult-brush': 'once',
    'kids-brush': 'once',
  });

  const [selectedVariantIdx, setSelectedVariantIdx] = useState<number>(0);

  const getActivePrice = (product: Product, cycle: SubscriptionCycle): number => {
    if (cycle === 'once' || !product.subPrices) return product.retailPrice;
    return product.subPrices[cycle];
  };

  return (
    <div className="py-14 lg:py-20">
      <div className="max-w-[1180px] mx-auto px-6 space-y-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#2D4739]/14">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#4A6B3E]">
              {lang === 'en' ? 'B2C Eco Essentials · 5 Products' : 'Danh mục B2C · 5 Sản phẩm'}
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#2D4739] mt-2">
              {lang === 'en' ? 'GreenNest Shop' : 'Cửa Hàng GreenNest'}
            </h1>
            <p className="text-sm sm:text-base text-[#58635D] mt-2 max-w-2xl">
              {lang === 'en'
                ? 'Choose a 1-, 2-, or 3-month delivery cycle right on each eligible product card for automatic savings and free shipping.'
                : 'Chọn chu kỳ giao 1, 2 hoặc 3 tháng ngay trên thẻ sản phẩm để được giảm đến 15% và miễn phí giao hàng mọi đơn định kỳ.'}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-[#2D4739]/14 text-xs space-y-1.5 shrink-0">
            <div className="font-bold text-[#2D4739]">
              {lang === 'en' ? 'Shipping & Green Points Policy' : 'Chính sách giao hàng & Điểm xanh'}
            </div>
            <div className="text-[#58635D]">
              {lang === 'en'
                ? '• Subscription: FREE shipping on all orders'
                : '• Gói định kỳ: Miễn phí giao hàng mọi đơn'}
            </div>
            <div className="text-[#58635D]">
              {lang === 'en'
                ? '• Retail: Free ≥ 200.000đ (else 20.000đ)'
                : '• Đơn lẻ: Miễn phí từ 200.000đ (dưới mức này 20.000đ)'}
            </div>
            <div className="text-[#4A6B3E] font-semibold">
              {lang === 'en'
                ? '• 1 Green Point / 1.000đ · 1 pt = 20đ off next order'
                : '• 1 điểm / 1.000đ · 1 điểm = 20đ trừ đơn sau'}
            </div>
          </div>
        </div>

        {recentRepeatOrder && onReorderB2C && (() => {
          const repeatItems =
            recentRepeatOrder.items && recentRepeatOrder.items.length > 0
              ? recentRepeatOrder.items
              : parseOrderSummaryItems(recentRepeatOrder.summary);
          if (repeatItems.length === 0) return null;
          return (
            <div className="bg-white rounded-2xl p-5 border border-[#2D4739]/18 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#4A6B3E]">
                  {lang === 'en'
                    ? `Repeat Your Recent Order (${recentRepeatOrder.orderCode})`
                    : `Đặt lại nhanh từ lịch sử (${recentRepeatOrder.orderCode})`}
                </div>
                <div className="text-sm font-semibold text-[#2D4739]">
                  {repeatItems
                    .map((it) => {
                      const p = PRODUCTS.find((pr) => pr.id === it.productId);
                      const cycleInfo =
                        SUBSCRIPTION_CYCLE_LABELS[it.cycle] ?? SUBSCRIPTION_CYCLE_LABELS.once;
                      const cycleLabel = lang === 'en' ? cycleInfo.shortEn : cycleInfo.shortVi;
                      return `${lang === 'en' ? p?.nameEn : p?.nameVi} ×${it.quantity} (${cycleLabel})`;
                    })
                    .join(' · ')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onReorderB2C(repeatItems)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {lang === 'en'
                    ? 'Reorder Same Products & Cycle'
                    : 'Đặt lại đúng sản phẩm & chu kỳ'}
                </span>
              </button>
            </div>
          );
        })()}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {PRODUCTS.map((product) => {
            const cycle = product.subPrices ? selectedCycles[product.id] ?? '3m' : 'once';
            const activePrice = getActivePrice(product, cycle);
            const earnedPoints = Math.floor(activePrice / 1000);
            const variantLabel = product.variantsEn
              ? lang === 'en'
                ? product.variantsEn[selectedVariantIdx]
                : product.variantsVi?.[selectedVariantIdx]
              : undefined;

            return (
              <article
                key={product.id}
                className={`bg-white rounded-[20px] p-6 border flex flex-col justify-between transition-all ${
                  product.isFlagship
                    ? 'border-[#2D4739] shadow-[0_14px_30px_-15px_rgba(45,71,57,0.22)]'
                    : 'border-[#2D4739]/14'
                }`}
              >
                <div className="space-y-4">
                  <div className="bg-[#EAE4D7] rounded-xl aspect-[4/3] overflow-hidden relative group">
                    <img
                      src={product.imageUrl}
                      alt={lang === 'en' ? product.nameEn : product.nameVi}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#2D4739] bg-white/90 backdrop-blur-xs px-2.5 py-1 rounded-full absolute top-3 left-3 shadow-xs">
                      {product.isFlagship
                        ? lang === 'en'
                          ? 'Flagship · Best Value'
                          : 'Chủ lực · Tiết kiệm nhất'
                        : product.subPrices
                          ? lang === 'en'
                            ? 'Subscription Available'
                            : 'Có gói định kỳ'
                          : lang === 'en'
                            ? 'Single Unit'
                            : 'Mua lẻ'}
                    </span>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-[#4A6B3E]">
                      {lang === 'en' ? product.subtitleEn : product.subtitleVi}
                    </div>
                    <h2 className="font-display text-2xl font-bold text-[#2D4739] mt-0.5">
                      {lang === 'en' ? product.nameEn : product.nameVi}
                    </h2>
                    <p className="text-sm text-[#58635D] mt-2 leading-relaxed">
                      {lang === 'en' ? product.descEn : product.descVi}
                    </p>
                  </div>

                  {product.variantsEn && (
                    <div>
                      <div className="text-xs font-bold text-[#1F2622] mb-1.5">
                        {lang === 'en' ? 'Choose Box Mix:' : 'Chọn phân loại hộp:'}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {product.variantsEn.map((v, idx) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setSelectedVariantIdx(idx)}
                            className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                              selectedVariantIdx === idx
                                ? 'bg-[#2D4739] text-white border-[#2D4739]'
                                : 'bg-[#F5F2EB] text-[#58635D] border-[#2D4739]/14'
                            }`}
                          >
                            {lang === 'en' ? v : product.variantsVi?.[idx]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {product.subPrices ? (
                    <div>
                      <div className="text-xs font-bold text-[#1F2622] mb-1.5">
                        {lang === 'en' ? 'Delivery Frequency:' : 'Chọn chu kỳ giao:'}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {CYCLE_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setSelectedCycles((prev) => ({
                                ...prev,
                                [product.id]: opt.id,
                              }))
                            }
                            className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              cycle === opt.id
                                ? 'bg-[#2D4739] text-white border-[#2D4739]'
                                : 'bg-[#F5F2EB] text-[#58635D] border-[#2D4739]/14 hover:text-[#1F2622]'
                            }`}
                          >
                            {lang === 'en' ? opt.labelEn : opt.labelVi}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs bg-[#F5F2EB] rounded-lg px-3 py-2 text-[#58635D]">
                      {lang === 'en'
                        ? 'Retail only — for 10–15% recurring savings, subscribe via Smile Box.'
                        : 'Chỉ bán lẻ — muốn mua định kỳ giảm 10–15%, hãy chọn gói Smile Box.'}
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#2D4739]/12 text-xs text-[#58635D] space-y-1">
                    <div className="flex items-start gap-1.5">
                      <Info className="w-3.5 h-3.5 text-[#2D4739] mt-0.5 shrink-0" />
                      <span>
                        <strong className="text-[#1F2622]">
                          {lang === 'en' ? 'Materials: ' : 'Thành phần: '}
                        </strong>
                        {lang === 'en' ? product.materialNoteEn : product.materialNoteVi}
                      </span>
                    </div>
                    <p className="pl-5 text-[11px]">
                      {lang === 'en' ? product.disposalEn : product.disposalVi}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-[#2D4739]/14 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <div className="font-display text-2xl font-bold text-[#2D4739] tabular-nums">
                        {formatVnd(activePrice)}
                        <span className="text-xs font-normal text-[#58635D]">
                          /{lang === 'en' ? product.unitEn : product.unitVi}
                        </span>
                      </div>
                      {cycle !== 'once' && (
                        <div className="text-[11px] text-[#58635D] tabular-nums">
                          <span className="line-through mr-1.5">
                            {formatVnd(product.retailPrice)}
                          </span>
                          <span className="text-[#4A6B3E] font-semibold">
                            {lang === 'en' ? 'Free shipping' : 'Miễn phí ship'}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="text-right text-xs font-semibold text-[#4A6B3E] tabular-nums">
                      +{earnedPoints} {lang === 'en' ? 'pts' : 'điểm'}
                      <div className="text-[11px] text-[#58635D] font-normal">
                        ({formatVnd(earnedPoints * 20)})
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={stockState?.[product.id] === false}
                    onClick={() => onAddToCart(product, cycle, variantLabel)}
                    className="w-full py-3 px-5 rounded-full bg-[#2D4739] text-white text-sm font-semibold hover:bg-[#4A6B3E] disabled:bg-[#58635D]/50 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {stockState?.[product.id] === false
                        ? lang === 'en'
                          ? 'Temporarily Out of Stock'
                          : 'Tạm hết hàng'
                        : lang === 'en'
                          ? 'Add to Cart'
                          : 'Thêm vào giỏ hàng'}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};
