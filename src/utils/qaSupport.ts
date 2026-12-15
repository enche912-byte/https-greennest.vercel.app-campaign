import {
  AdminRequestRecord,
  Language,
  StoreOrder,
  SupportMessageRecord,
} from '../data/greennestData';

export interface InfoTopicOption {
  id: string;
  labelVi: string;
  labelEn: string;
}

export const QA_INFO_TOPICS: InfoTopicOption[] = [
  {
    id: 'smile-box',
    labelVi: 'Tư vấn Smile Box & Gói định kỳ',
    labelEn: 'Smile Box & Subscriptions',
  },
  {
    id: 'b2b-quote',
    labelVi: 'Báo giá B2B / Hotel Kit khắc logo',
    labelEn: 'B2B / Hotel Kit Quote',
  },
  {
    id: 'order-check',
    labelVi: 'Kiểm tra / đổi thông tin đơn hàng',
    labelEn: 'Order Status & Changes',
  },
];

export interface FAQItem {
  id: string;
  qVi: string;
  qEn: string;
  aVi: string;
  aEn: string;
}

export const QA_FAQS: FAQItem[] = [
  {
    id: 'smile-box-price',
    qVi: 'Smile Box 3 tháng giá bao nhiêu, có miễn phí ship không?',
    qEn: 'How much is the 3-month Smile Box and is shipping free?',
    aVi: 'Gói định kỳ 3 tháng giá 84.150đ/hộp 4 bàn chải tre (~21.000đ/cây) và luôn miễn phí giao hàng toàn quốc.',
    aEn: 'The 3-month Smile Box is 84.150đ for 4 bamboo brushes (~21.000đ/brush) with free shipping on every subscription delivery.',
  },
  {
    id: 'b2b-moq',
    qVi: 'Đặt khắc logo khách sạn / doanh nghiệp tối thiểu bao nhiêu cây?',
    qEn: 'What is the minimum order for custom laser-engraved B2B brushes?',
    aVi: 'MOQ chỉ từ 100 cây (26.000đ/cây), từ 300 cây còn 21.000đ, từ 1.000 cây còn 16.000đ. Tặng mockup miễn phí trong 24h.',
    aEn: 'MOQ starts at 100 units (26.000đ/unit), 21.000đ for 300+, and 16.000đ for 1.000+. Free logo mockup within 24 hours.',
  },
  {
    id: 'order-cancel',
    qVi: 'Làm sao để hủy đơn hoặc đặt lặp lại đúng chu kỳ?',
    qEn: 'How do I cancel an order or repeat my subscription batch?',
    aVi: 'Vào mục Lịch sử đặt hàng trên thanh menu để hủy đơn đang chờ xử lý hoặc đặt lại cùng chu kỳ chỉ với 1 chạm.',
    aEn: 'Open Order History in the top bar to cancel Confirmed orders or reorder the exact same items and cycle in one click.',
  },
];

export function normalizePhone(raw: string): string {
  return raw.replace(/[\s.\-()]/g, '').trim();
}

export function validatePhoneInput(raw: string): {
  valid: boolean;
  normalized: string;
  digitsCount: number;
} {
  const cleaned = normalizePhone(raw);
  const digitsOnly = cleaned.replace(/\D/g, '');
  const validFormat = /^\+?\d{8,15}$/.test(cleaned);
  return {
    valid: validFormat && digitsOnly.length >= 8 && digitsOnly.length <= 15,
    normalized: raw.trim().slice(0, 40),
    digitsCount: digitsOnly.length,
  };
}

export function buildSupportQuestion(params: {
  selectedTopics: string[];
  customQuestion: string;
  lang: Language;
}): string {
  const topicLabels = params.selectedTopics
    .map((id) => QA_INFO_TOPICS.find((t) => t.id === id))
    .filter((t): t is InfoTopicOption => Boolean(t))
    .map((t) => (params.lang === 'en' ? t.labelEn : t.labelVi));

  const trimmedQuestion = params.customQuestion.trim();
  const parts: string[] = [];

  if (topicLabels.length > 0) {
    const prefix = params.lang === 'en' ? 'Info requested:' : 'Thông tin cần nhận:';
    parts.push(`${prefix} ${topicLabels.join(', ')}`);
  }

  if (trimmedQuestion) {
    parts.push(trimmedQuestion);
  } else if (parts.length === 0) {
    parts.push(
      params.lang === 'en'
        ? 'Requesting consultation & product information via phone.'
        : 'Khách để lại SĐT yêu cầu tư vấn & nhận thông tin sản phẩm.',
    );
  }

  return parts.join(' — ').slice(0, 600);
}

export type UnifiedRequestCategory = 'b2c' | 'b2b' | 'qa' | 'access';

export interface UnifiedRequestItem {
  id: string;
  category: UnifiedRequestCategory;
  code: string;
  title: string;
  contact: string;
  detail: string;
  statusLabel: string;
  isPending: boolean;
  amountVnd?: number;
  createdAt: string;
  targetTab: 'orders' | 'support' | 'access';
}

export function consolidateRequests(params: {
  orders: StoreOrder[];
  supportMessages: SupportMessageRecord[];
  adminRequests: AdminRequestRecord[];
}): {
  items: UnifiedRequestItem[];
  counts: {
    all: number;
    b2c: number;
    b2b: number;
    qa: number;
    access: number;
    pending: number;
  };
} {
  const items: UnifiedRequestItem[] = [];

  for (const order of params.orders) {
    const orderType = typeof order.type === 'string' ? order.type : 'B2C Retail';
    const isB2B = orderType.startsWith('B2B');
    items.push({
      id: `order-${order.id}`,
      category: isB2B ? 'b2b' : 'b2c',
      code: order.orderCode || order.id,
      title: order.customerName || '—',
      contact: order.contact || '—',
      detail: order.summary || '—',
      statusLabel: order.status || 'Confirmed',
      isPending: order.status === 'Confirmed',
      amountVnd: Number.isFinite(order.totalVnd) ? order.totalVnd : 0,
      createdAt: typeof order.createdAt === 'string' ? order.createdAt : '',
      targetTab: 'orders',
    });
  }

  for (const msg of params.supportMessages) {
    items.push({
      id: `qa-${msg.id}`,
      category: 'qa',
      code: msg.channel === 'Phone' ? 'SĐT' : msg.channel || 'SĐT',
      title: msg.customerName || '—',
      contact: msg.customerContact || '—',
      detail: msg.question || '—',
      statusLabel: msg.status || 'Open',
      isPending: msg.status === 'Open',
      createdAt: typeof msg.createdAt === 'string' ? msg.createdAt : '',
      targetTab: 'support',
    });
  }

  for (const req of params.adminRequests) {
    items.push({
      id: `access-${req.uid}`,
      category: 'access',
      code: 'ACCESS',
      title: req.displayName || req.email || '—',
      contact: req.email || '—',
      detail: req.note || 'Manager access request',
      statusLabel: req.status || 'pending',
      isPending: req.status === 'pending',
      createdAt:
        typeof req.updatedAt === 'string' && req.updatedAt
          ? req.updatedAt
          : typeof req.createdAt === 'string'
            ? req.createdAt
            : '',
      targetTab: 'access',
    });
  }

  items.sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));

  return {
    items,
    counts: {
      all: items.length,
      b2c: items.filter((i) => i.category === 'b2c').length,
      b2b: items.filter((i) => i.category === 'b2b').length,
      qa: items.filter((i) => i.category === 'qa').length,
      access: items.filter((i) => i.category === 'access').length,
      pending: items.filter((i) => i.isPending).length,
    },
  };
}
