import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  HelpCircle,
  Phone,
  Send,
  X,
} from 'lucide-react';
import { Language, SupportSettings } from '../data/greennestData';
import {
  QA_FAQS,
  QA_INFO_TOPICS,
  buildSupportQuestion,
  validatePhoneInput,
} from '../utils/qaSupport';

interface ContactWidgetProps {
  lang: Language;
  supportSettings: SupportSettings;
  onSubmitSupportMessage: (payload: {
    channel: 'Phone' | 'Zalo' | 'Messenger';
    customerName: string;
    customerContact: string;
    question: string;
  }) => Promise<void>;
  onNavigateToBusiness: () => void;
}

export const ContactWidget: React.FC<ContactWidgetProps> = ({
  lang,
  supportSettings,
  onSubmitSupportMessage,
  onNavigateToBusiness,
}) => {
  const [open, setOpen] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<string[]>(['smile-box']);
  const [customQuestion, setCustomQuestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentPhone, setSentPhone] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [copiedHotline, setCopiedHotline] = useState(false);

  const toggleTopic = (topicId: string) => {
    setSelectedTopics((prev) =>
      prev.includes(topicId)
        ? prev.filter((id) => id !== topicId)
        : [...prev, topicId],
    );
  };

  const handleCopyHotline = async () => {
    try {
      await navigator.clipboard.writeText(supportSettings.zaloPhone);
      setCopiedHotline(true);
      setTimeout(() => setCopiedHotline(false), 2000);
    } catch {
      setCopiedHotline(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const phoneCheck = validatePhoneInput(phone);
    if (!phoneCheck.valid) {
      setErr(
        lang === 'en'
          ? 'Please enter a valid phone number (8–15 digits) so we can send you information.'
          : 'Vui lòng nhập số điện thoại hợp lệ (8–15 chữ số) để nhận thông tin.',
      );
      return;
    }

    const compiledQuestion = buildSupportQuestion({
      selectedTopics,
      customQuestion,
      lang,
    });

    setErr('');
    setSubmitting(true);
    try {
      await onSubmitSupportMessage({
        channel: 'Phone',
        customerName:
          customerName.trim().slice(0, 140) ||
          (lang === 'en' ? 'Customer (Phone Inquiry)' : 'Khách nhận thông tin qua SĐT'),
        customerContact: phoneCheck.normalized,
        question: compiledQuestion,
      });
      setSentPhone(phoneCheck.normalized);
      setPhone('');
      setCustomerName('');
      setCustomQuestion('');
    } catch {
      setErr(
        lang === 'en'
          ? 'Could not send request right now. Please try again.'
          : 'Chưa thể gửi yêu cầu lúc này. Vui lòng thử lại.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2.5">
      {open && (
        <div
          role="dialog"
          aria-label={lang === 'en' ? 'GreenNest Q&A' : 'Hỏi đáp GreenNest'}
          className="w-[340px] sm:w-[375px] bg-white rounded-2xl border border-[#2D4739]/18 shadow-2xl p-4 space-y-3.5 max-h-[84vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between border-b border-[#2D4739]/10 pb-2.5">
            <div>
              <span className="font-display font-bold text-sm text-[#2D4739] block">
                {lang === 'en' ? 'GreenNest Q&A' : 'Hỏi đáp GreenNest'}
              </span>
              <span className="text-[11px] text-[#58635D]">
                {lang === 'en'
                  ? 'Quick answers & leave your phone to receive info'
                  : 'Giải đáp nhanh & nhập SĐT để nhận thông tin'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[#58635D] hover:text-[#1F2622] p-1 cursor-pointer"
              aria-label={lang === 'en' ? 'Close Q&A' : 'Đóng hộp hỏi đáp'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Q&A Accordion */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#4A6B3E]">
              {lang === 'en' ? 'Frequently Asked Questions' : 'Câu hỏi thường gặp'}
            </div>
            {QA_FAQS.map((item) => {
              const isExpanded = openFaqId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#F5F2EB] border border-[#2D4739]/12 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setOpenFaqId(isExpanded ? null : item.id)}
                    className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs font-semibold text-[#2D4739] cursor-pointer hover:bg-[#EAE4D7]/60 transition-colors"
                  >
                    <span>{lang === 'en' ? item.qEn : item.qVi}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isExpanded && (
                    <div className="px-3 pb-2.5 text-[11px] text-[#58635D] leading-relaxed border-t border-[#2D4739]/8 pt-1.5">
                      {lang === 'en' ? item.aEn : item.aVi}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Customer Phone Info Capture Form */}
          {sentPhone ? (
            <div className="bg-[#F5F2EB] rounded-xl p-4 border border-[#2D4739]/14 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#2D4739] mx-auto" />
              <div className="font-display font-bold text-sm text-[#2D4739]">
                {lang === 'en' ? 'Phone Number Received!' : 'Đã nhận thông tin đăng ký!'}
              </div>
              <p className="text-xs text-[#58635D] leading-relaxed">
                {lang === 'en'
                  ? `GreenNest will send detailed information & consultation to ${sentPhone} shortly.`
                  : `GreenNest sẽ liên hệ và gửi đầy đủ thông tin đến số ${sentPhone} trong thời gian sớm nhất.`}
              </p>
              <button
                type="button"
                onClick={() => setSentPhone(null)}
                className="px-4 py-1.5 rounded-full bg-[#2D4739] text-white text-xs font-semibold cursor-pointer hover:bg-[#4A6B3E] transition-colors"
              >
                {lang === 'en' ? 'Send another request' : 'Gửi thêm yêu cầu khác'}
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-2.5 pt-2.5 border-t border-[#2D4739]/10"
              noValidate
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D4739]">
                <Phone className="w-3.5 h-3.5 text-[#4A6B3E]" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'Enter your phone number to receive info'
                    : 'Nhập số điện thoại để nhận thông tin'}
                </span>
              </div>

              <div>
                <label
                  htmlFor="qa-phone-input"
                  className="block text-[11px] font-semibold text-[#58635D] mb-1"
                >
                  {lang === 'en' ? 'Phone number *' : 'Số điện thoại *'}
                </label>
                <input
                  id="qa-phone-input"
                  type="tel"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={lang === 'en' ? 'e.g. 0968 240 126' : 'VD: 0968 240 126'}
                  className="w-full px-3 py-2 rounded-lg border border-[#2D4739]/22 bg-[#F5F2EB] text-xs font-medium focus:outline-2 focus:outline-[#2D4739]"
                />
              </div>

              <div>
                <label
                  htmlFor="qa-name-input"
                  className="block text-[11px] font-semibold text-[#58635D] mb-1"
                >
                  {lang === 'en' ? 'Your name (optional)' : 'Tên của bạn (không bắt buộc)'}
                </label>
                <input
                  id="qa-name-input"
                  type="text"
                  maxLength={140}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={lang === 'en' ? 'e.g. Minh Anh' : 'VD: Minh Anh'}
                  className="w-full px-3 py-2 rounded-lg border border-[#2D4739]/18 bg-[#F5F2EB] text-xs"
                />
              </div>

              <div className="space-y-1">
                <span className="block text-[11px] font-semibold text-[#58635D]">
                  {lang === 'en' ? 'Information you want to receive:' : 'Thông tin bạn muốn nhận:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QA_INFO_TOPICS.map((topic) => {
                    const active = selectedTopics.includes(topic.id);
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleTopic(topic.id)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#2D4739] text-white border-[#2D4739]'
                            : 'bg-[#F5F2EB] text-[#58635D] border-[#2D4739]/16 hover:text-[#2D4739]'
                        }`}
                      >
                        {lang === 'en' ? topic.labelEn : topic.labelVi}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="qa-question-input"
                  className="block text-[11px] font-semibold text-[#58635D] mb-1"
                >
                  {lang === 'en' ? 'Your question (optional)' : 'Câu hỏi cần giải đáp (không bắt buộc)'}
                </label>
                <textarea
                  id="qa-question-input"
                  rows={2}
                  maxLength={450}
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  placeholder={
                    lang === 'en'
                      ? 'Ask about Smile Box, delivery schedule, or custom B2B quotes...'
                      : 'Nhập câu hỏi về sản phẩm, đơn hàng hoặc báo giá B2B...'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#2D4739]/18 bg-[#F5F2EB] text-xs resize-none"
                />
              </div>

              {err && (
                <p role="alert" className="text-[11px] font-semibold text-[#9E2A2B]">
                  {err}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-3 rounded-lg bg-[#2D4739] text-white text-xs font-semibold hover:bg-[#4A6B3E] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {submitting
                    ? lang === 'en'
                      ? 'Sending...'
                      : 'Đang gửi...'
                    : lang === 'en'
                      ? 'Send Phone & Get Info'
                      : 'Gửi SĐT để nhận thông tin'}
                </span>
              </button>
            </form>
          )}

          {/* Direct Hotline + B2B Mockup shortcut */}
          <div className="pt-2 border-t border-[#2D4739]/10 space-y-2">
            <div className="flex items-center justify-between gap-2 bg-[#F5F2EB] rounded-lg px-3 py-2 border border-[#2D4739]/12 text-xs">
              <div className="flex items-center gap-1.5 text-[#2D4739] min-w-0">
                <Phone className="w-3.5 h-3.5 shrink-0 text-[#4A6B3E]" aria-hidden="true" />
                <span className="font-semibold">Hotline:</span>
                <span className="font-mono-tech font-bold truncate">
                  {supportSettings.zaloPhone}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyHotline}
                className="text-[11px] font-semibold text-[#4A6B3E] inline-flex items-center gap-1 cursor-pointer shrink-0 hover:text-[#2D4739]"
              >
                {copiedHotline ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedHotline ? (lang === 'en' ? 'Copied' : 'Đã chép') : (lang === 'en' ? 'Copy' : 'Sao chép')}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigateToBusiness();
              }}
              className="w-full py-2 px-3 rounded-lg bg-[#EAE4D7] text-[#2D4739] text-xs font-semibold hover:bg-[#DFD6C3] transition-colors cursor-pointer"
            >
              {lang === 'en' ? 'Request B2B Laser Mockup →' : 'Nhận mockup khắc logo B2B →'}
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#2D4739] text-white text-xs font-semibold shadow-lg hover:bg-[#4A6B3E] transition-colors cursor-pointer"
        aria-label={lang === 'en' ? 'Q&A Support' : 'Hỏi đáp'}
      >
        <HelpCircle className="w-4 h-4" aria-hidden="true" />
        <span>{lang === 'en' ? 'Q&A' : 'Hỏi đáp'}</span>
      </button>
    </div>
  );
};
