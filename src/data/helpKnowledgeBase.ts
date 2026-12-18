import type { HelpArticle, HelpArticleCategory } from '../types/market';
import { normDigits } from '../utils/format';

export const HELP_CATEGORY_LABELS: Record<HelpArticleCategory, string> = {
  orders: 'الطلبات',
  delivery: 'التوصيل',
  payment: 'الدفع',
  rating: 'التقييمات',
  account: 'الحساب',
  general: 'عام',
};

export const DEFAULT_HELP_ARTICLES: Array<Omit<HelpArticle, 'id' | 'updatedAt'>> = [
  {
    question: 'إزاي أعمل طلب جديد من المحلات؟',
    answer:
      'اختار القسم أو المحل اللي تحبه من الصفحة الرئيسية، أضف المنتجات للسلة (وممكن تختار الحجم والإضافات والملاحظات)، وبعدها افتح السلة واضغط «إتمام الطلب»، واكتب عنوانك واختار المندوب وطريقة الدفع ثم أكّد الطلب.',
    keywords: 'طلب جديد اشتري ازاي اطلب سله منتج محل شراء اوردر',
    category: 'orders',
    active: true,
  },
  {
    question: 'إزاي أتابع حالة طلبي؟',
    answer:
      'ادخل على صفحة «طلباتي» من القائمة الرئيسية، وهتلاقي شريط مراحل الطلب بيتحدث تلقائياً أول بأول: تم استلام الطلب ← جاري التحضير ← المندوب في الطريق ← تم التوصيل.',
    keywords: 'متابعه تتبع حاله الطلب وصل فين اوردر تأخير تاخر',
    category: 'delivery',
    active: true,
  },
  {
    question: 'أعمل إيه لو الطلب اتأخر عن الموعد؟',
    answer:
      'تأكد أولاً من حالة الطلب في صفحة «طلباتي» وشوف مرحلة التوصيل الحالية. لو الطلب استُلم بالفعل يمكنك تسجيل التأخير وكتابة تفاصيله في شاشة التقييم، أو تقدر تفتح شكوى من قسم «الدعم والشكاوى» وهيتابع فريقنا معاك فوراً.',
    keywords: 'تأخير تاخير متاخر اتاخر موعد التوصيل بطيء وقت',
    category: 'delivery',
    active: true,
  },
  {
    question: 'هل أقدر ألغي الطلب بعد ما أكدته؟',
    answer:
      'أيوه، تقدر تلغي الطلب طالما حالته لسه «تم استلام الطلب» ومابدأش التحضير من المحل. افتح «طلباتي» ← اضغط «إلغاء». لو المحل بدأ يجهّز الطلب، تواصل مع الدعم الفني فوراً.',
    keywords: 'الغاء الغي طلب تعديل ارجاع كنسل',
    category: 'orders',
    active: true,
  },
  {
    question: 'إيه طرق الدفع المتاحة؟',
    answer:
      'متاح حالياً: الدفع نقداً عند الاستلام (كاش)، أو فودافون كاش، أو إنستاباي (InstaPay). بتختار طريقة الدفع اللي تناسبك وقت تأكيد الطلب في خطوة إتمام الشراء.',
    keywords: 'دفع كاش فودافون انستاباي فلوس حساب فاتوره تحويل',
    category: 'payment',
    active: true,
  },
  {
    question: 'إزاي أقيّم المحل والمندوب ومدة التوصيل؟',
    answer:
      'التقييم متاح بعد ما تستلم طلبك فعلياً (حالة الطلب: تم التوصيل). افتح «طلباتي» واضغط زر «قيّم الطلب» — هتقدر تقيّم المحل، المندوب، تحدد لو التوصيل وصل في موعده أو اتأخر، وتكتب تعليقك أو أي شكوى.',
    keywords: 'تقييم اقيم نجوم تعليق راي محل مندوب توصيل',
    category: 'rating',
    active: true,
  },
  {
    question: 'الطلب وصل ناقص أو فيه مشكلة في المنتجات، أعمل إيه؟',
    answer:
      'نعتذر لك عن أي إزعاج! ادخل على قسم «الدعم والشكاوى» واختار تبويب «شكاوى»، اكتب رقم الطلب وتفاصيل المشكلة (أو اكتبها في خانة الشكوى بعد استلام الطلب)، وهيتم مراجعتها والرد عليك من الإدارة في أسرع وقت.',
    keywords: 'ناقص غلط تالف بارد مشكله شكوى شكوي استبدال تعويض',
    category: 'delivery',
    active: true,
  },
  {
    question: 'إزاي أضيف أو أعدّل رقم الموبايل أو العناوين المحفوظة؟',
    answer:
      'من القائمة (الثلاث شرط) ادخل على «حسابي»، وهتلاقي مكان لتحديث الاسم ورقم الموبايل وإضافة أو حذف العناوين المحفوظة عشان الطلب الجاي يبقى أسرع.',
    keywords: 'حساب موبايل هاتف عنوان عناوين رقم تعديل تسجيل دخول',
    category: 'account',
    active: true,
  },
];

function normalizeArabicText(input: string): string {
  return normDigits(input || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove tashkeel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\u0621-\u064Aa-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeArabic(input: string): string[] {
  const stopWords = new Set([
    'من',
    'في',
    'على',
    'علي',
    'الى',
    'الي',
    'عن',
    'مع',
    'لو',
    'او',
    'و',
    'يا',
    'انا',
    'انت',
    'هو',
    'هي',
    'ده',
    'دي',
    'ايه',
    'إيه',
    'ازاي',
    'كيف',
    'ليه',
    'فين',
    'متى',
    'امتى',
    'هل',
    'ممكن',
    'عايز',
    'عاوز',
    'اريد',
    'مش',
    'لا',
    'ما',
    'كان',
    'يكون',
    'اللي',
    'بتاع',
    'عندي',
    'ليه',
  ]);
  return normalizeArabicText(input)
    .split(' ')
    .filter((w) => w.length >= 2 && !stopWords.has(w))
    .map((w) => (w.length > 4 && w.startsWith('ال') ? w.slice(2) : w));
}

export function findBestHelpArticle(
  query: string,
  dbArticles: HelpArticle[]
): HelpArticle | null {
  const activeDb = dbArticles.filter((a) => a.active);
  const pool: HelpArticle[] =
    activeDb.length > 0
      ? activeDb
      : DEFAULT_HELP_ARTICLES.map((a, idx) => ({ ...a, id: `default_${idx}` }));

  const normQuery = normalizeArabicText(query);
  if (normQuery.length < 2) return null;
  const queryTokens = tokenizeArabic(query);

  let best: { article: HelpArticle; score: number } | null = null;

  for (const article of pool) {
    const normQ = normalizeArabicText(article.question);
    const normK = normalizeArabicText(article.keywords);
    const normA = normalizeArabicText(article.answer);

    let score = 0;

    if (normQ.includes(normQuery) || normQuery.includes(normQ)) {
      score += 8;
    }

    const qTokens = new Set(tokenizeArabic(article.question));
    const kTokens = new Set(tokenizeArabic(article.keywords));

    for (const token of queryTokens) {
      if (kTokens.has(token)) {
        score += 4;
      } else if (normK.includes(token) && token.length >= 3) {
        score += 2.5;
      }
      if (qTokens.has(token)) {
        score += 3;
      } else if (normQ.includes(token) && token.length >= 3) {
        score += 1.5;
      }
      if (normA.includes(token) && token.length >= 4) {
        score += 0.5;
      }
    }

    if (score > (best?.score ?? 0)) {
      best = { article, score };
    }
  }

  return best && best.score >= 2.5 ? best.article : null;
}
