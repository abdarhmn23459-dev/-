import type { HelpArticle, HelpArticleCategory } from '../types/market';
import { isFuzzyWordMatch, normalizeBotText, stripArabicArticle } from './foodSynonyms';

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
    question: 'إزاي أعمل طلب جديد؟',
    answer:
      'سهل خالص! اختار القسم أو المحل اللي يعجبك من الرئيسية، ضيف الأصناف للسلة (ولو الصنف ليه أحجام اختار الحجم اللي يناسبك + أي إضافات أو ملاحظات)، وبعدها افتح السلة واضغط «إتمام الطلب»، واكتب عنوانك ورقم الموبايل واختار المندوب وطريقة الدفع وأكّد الطلب.',
    keywords:
      'طلب جديد اشتري ازاي اطلب عايز اطلب عاوز اطلب سله منتج محل شراء اوردر حجز اضافه للسله اكمل الطلب كيف اطلب كيف اشتري خطوات الطلب ابدا طلب اعمل اوردر اطلب اكل order buy cart checkout',
    category: 'orders',
    active: true,
  },
  {
    question: 'إزاي أختار حجم المنتج وسعره؟',
    answer:
      'المنتجات اللي فيها أكتر من حجم (زي وسط / كبير / دبل) مكتوب عليها «يبدأ من أقل سعر». اضغط على «اختر» وهتلاقي سعر كل حجم النهائي واضح لوحده، اختار الحجم اللي يعجبك وضيفه للسلة على طول.',
    keywords:
      'حجم احجام مقاس وسط كبير صغير عادي دبل سوبر جامبو السعر الاساسي سعر الحجم خيارات اضافات تعديل الصنف فرق السعر سعره كام بكام الحجم size sizes option price',
    category: 'orders',
    active: true,
  },
  {
    question: 'إزاي أتابع طلبي وهو جاي؟',
    answer:
      'ادخل على «طلباتي» أو اضغط «استعلام عن طلب» هنا واكتب رقم الفاتورة (زي SM-123456). هتلاقي حالة طلبك بتتحدث لحظة بلحظة: تم استلام الطلب ← جاري التحضير ← المندوب في الطريق ← تم التوصيل، وكمان الخريطة الحية ومكان المندوب.',
    keywords:
      'متابعه تتبع حاله الطلب وصل فين اوردر تأخير تاخر رقم الفاتوره موقع المندوب لوكيشن المندوب اين طلبي فين الاكل قرب ولا لسه لسه بدري هيجي امتى متابعة الاوردر track order status where',
    category: 'delivery',
    active: true,
  },
  {
    question: 'بتوصلوا فين والطلب بياخد وقت قد إيه؟',
    answer:
      'الوقت التقريبي للتوصيل بيكون مكتوب واضح على كارت كل محل قبل ما تطلب، وكمان بعد ما تأكد الطلب بتتابع المسافة والوقت المتوقع على الخريطة الحية لحظة بلحظة. لو عايز تتأكد من منطقتك بالظبط، حدد موقعك على الخريطة أو كلم الدعم الفني.',
    keywords:
      'بتوصلوا فين مناطق التوصيل الاماكن بتروحوا فين وقت التوصيل مدة التوصيل بياخد كام دقيقه قد ايه يوصل امتى هيوصل بسرعه سرعه التوصيل تغطيه مكان توصيل delivery time area coverage minutes',
    category: 'delivery',
    active: true,
  },
  {
    question: 'أعمل إيه لو الطلب اتأخر عليا؟',
    answer:
      'معلش على التأخير! بص الأول على حالة الطلب في «طلباتي» وشوف المندوب فين على الخريطة، وابعت له رسالة سريعة من جوه الطلب. ولو اتأخر فعلاً، سجل التأخير في التقييم أو كلم الدعم الفني أو افتح شكوى وهنتابعها معاك فوراً.',
    keywords:
      'تأخير تاخير متاخر اتاخر اتاخرتوا موعد التوصيل بطيء وقت طويل لسه موصلش اتاخروا عليا المندوب اتاخر فين الاوردر لسه مجاش مطول اوي late delay slow waiting',
    category: 'delivery',
    active: true,
  },
  {
    question: 'أقدر ألغي أو أعدل الطلب بعد ما أكدته؟',
    answer:
      'أيوه طبعاً! طالما حالة الطلب لسه «تم استلام الطلب» ومابدأش التحضير، افتح «طلباتي» ← اضغط «إلغاء». إنما لو المحل بدأ يجهّز الأكل، كلم الدعم الفني فوراً أو ابعت رسالة للمندوب من جوه الطلب.',
    keywords:
      'الغاء الغي طلب تعديل ارجاع كنسل كنسله الغي الاوردر عايز الغي مش عايز الطلب حذف الطلب بطلت اعدل الصنف ازود صنف اشيل صنف cancel modify edit return',
    category: 'orders',
    active: true,
  },
  {
    question: 'إزاي أستخدم رقم موبايل تاني وقت الطلب؟',
    answer:
      'في شاشة «إتمام الطلب» هتلاقي اختيارين واضحين: «رقمي المسجل في الحساب» أو «رقم آخر لهذا الطلب». اكتب أي رقم تاني للطلب ده بس من غير ما يتغير رقم حسابك الأساسي، ولو عايز تحفظه كمان للحساب هتلاقي مربع جاهز تعلّم عليه.',
    keywords:
      'رقم تاني موبايل تاني تليفون مختلف غير رقمي اطلب لشخص تاني رقم بديل واتساب تاني رقم غير الحساب رقم جديد فون تاني phone number different another mobile',
    category: 'orders',
    active: true,
  },
  {
    question: 'عايز أبعت طلب هدية أو لحد تاني؟',
    answer:
      'أكيد تقدر! في شاشة «إتمام الطلب» اختار «رقم آخر لهذا الطلب» واكتب رقم الشخص اللي هيستلم، وحدد عنوانه على الخريطة أو ابحث باسم منطقته، واكتب في الملاحظات أي تفاصيل تحبها (مثلاً: «طلب هدية» أو «اتصل عند الوصول»).',
    keywords:
      'هديه هدية لحد تاني لصاحبي لاهلي لعنوان تاني لبيتي التاني لشخص اخر ابعت طلب اوصل لحد gift send someone else',
    category: 'orders',
    active: true,
  },
  {
    question: 'إيه طرق الدفع المتاحة؟',
    answer:
      'متاح عندنا حالياً: الدفع كاش عند الاستلام، أو فودافون كاش (Vodafone Cash)، أو إنستاباي (InstaPay). بتختار الطريقة اللي تريحك قبل ما تأكد الطلب.',
    keywords:
      'دفع كاش فودافون انستاباي فلوس حساب فاتوره تحويل محفظه فيزا بطاقه عند الاستلام ادفع ازاي اونلاين دفع الكتروني فيزا كارد ماستر كارد payment cash vodafone instapay pay visa',
    category: 'payment',
    active: true,
  },
  {
    question: 'معايا فكة أو فلوس كبيرة لما أدفع كاش؟',
    answer:
      'لو هتدفع كاش ومعاك ورقة كبيرة (زي 200 جنيه أو محتاج فكة)، اكتبها في خانة الملاحظات وقت تأكيد الطلب أو ابعت رسالة سريعة للمندوب من جوه الطلب عشان يعمل حسابه في الباقي ويوصل لك مرتاح.',
    keywords:
      'فكه فكة باقي ميتين جنيه مائتين جنيه 200 100 ورقه كبيره صرف كاش لما يجي باقي الحساب change cash bill',
    category: 'payment',
    active: true,
  },
  {
    question: 'كام رسوم التوصيل وإمتى بيكون مجاني؟',
    answer:
      'رسوم التوصيل بتبانلك واضحة تحت كل محل وفي السلة قبل ما تأكد الطلب. ولو طلبك وصل للحد الأدنى للتوصيل المجاني المحدد من المتجر، بيظهرلك تلقائياً شريط التوصيل المجاني (0 ج.م).',
    keywords:
      'توصيل مجاني رسوم التوصيل شحن مصاريف توصيل دليفري بكام سعر التوصيل فري دليفري خدمة توصيل توصيل ببلاش مصاريف الشحن delivery fee free shipping cost',
    category: 'delivery',
    active: true,
  },
  {
    question: 'إزاي أستخدم كود خصم أو كوبون؟',
    answer:
      'لو معاك كود خصم، اكتبه في خانة «كود الخصم» في شاشة «إتمام الطلب» واضغط «تطبيق» قبل ما تأكد الأوردر، وهيتخصم المبلغ من الإجمالي على طول.',
    keywords:
      'كود خصم كوبون برومو برومو كود عرض عروض تخفيض تخفيضات اوفر هديه خصومات في خصم عندكم خصم voucher coupon promo discount code offer deals',
    category: 'payment',
    active: true,
  },
  {
    question: 'إزاي أحدد موقعي على الخريطة أو أشغل القمر الصناعي؟',
    answer:
      'في شاشة «إتمام الطلب» أو صفحة «حسابي» اضغط زر «موقعي الآن» وهيحدد مكانك بضغطة واحدة. تقدر كمان تبحث باسم منطقتك أو شارعك فوق الخريطة، وتبدّل بين عرض «خريطة» و«قمر صناعي» علشان تشوف الشجر والبيوت بوضوح.',
    keywords:
      'موقع لوكيشن gps خريطه قمر صناعي مكان بيتي عنوان تلقائي بحث عن منطقه دبوس خرائط مش عارف احدد موقعي زرار الموقع ستلايت satellite location map pin address',
    category: 'delivery',
    active: true,
  },
  {
    question: 'إزاي أتواصل مع المندوب؟',
    answer:
      'أول ما تأكد طلبك، ادخل على تفاصيل الطلب من «طلباتي» وهتلاقي قسم «رسائل سريعة مع المندوب» تبعت له منه فوراً (زي: «أنا نازل»، «رن الجرس»، «عند البوابة»)، وكمان هتلاقي متابعة مكانه المباشر على الخريطة.',
    keywords:
      'مندوب تواصل رساله شات اكلم المندوب دليفري كابتن موبايل المندوب رسالة سريعة اكلمه رقم المندوب المندوب فين courier chat message driver call',
    category: 'delivery',
    active: true,
  },
  {
    question: 'المندوب مش بيرد أو كتبت العنوان غلط؟',
    answer:
      'لو المندوب ما ردش أو اكتشفت إن العنوان فيه غلطة بعد ما طلبت، ابعت له رسالة سريعة من جوه تفاصيل الطلب في «طلباتي» فيها العنوان الصح فوراً، وكمان تواصل مع الدعم الفني لو محتاج مساعدة سريعة علشان نبلّغ المندوب مباشرة.',
    keywords:
      'المندوب مش بيرد تليفون المندوب مقفول قفل موبايله كتبت العنوان غلط العنوان غلط غير العنوان تعديل العنوان لوكيشن غلط unreachable wrong address',
    category: 'delivery',
    active: true,
  },
  {
    question: 'إزاي أحفظ عناويني أو المفضلة وأعيد طلب سابق؟',
    answer:
      'اضغط علامة القلب ❤️ على أي محل أو صنف عشان يتحفظ في المفضلة بالرئيسية. وتقدر تعيد أي طلب قديم بضغطة واحدة من «أعد طلبك»، وتحفظ أكتر من عنوان (البيت / الشغل) في صفحة «حسابي».',
    keywords:
      'مفضله قلب اعاده طلب طلب سابق نفس الطلب عناوين محفوظه بيت شغل عنواني حفظ كرر الطلب اطلب تاني نفس الاوردر favorite reorder repeat saved address',
    category: 'orders',
    active: true,
  },
  {
    question: 'إزاي أقيّم المحل والمندوب؟',
    answer:
      'التقييم بيفتحلك بعد ما تستلم طلبك فعلياً (حالة الطلب: تم التوصيل). افتح «طلباتي» واضغط «قيّم الطلب» — هتقيّم المحل والمندوب وتحدد لو وصل في معاده أو اتأخر، وتكتب رأيك أو أي شكوى.',
    keywords:
      'تقييم اقيم نجوم تعليق راي رايي محل مندوب توصيل فيدباك مراجعه رايك نجمه اديله كام rate review stars feedback comment',
    category: 'rating',
    active: true,
  },
  {
    question: 'الطلب وصل ناقص أو غلط أو بارد؟',
    answer:
      'حقك علينا ومعلش جداً! افتح قسم «الدعم والشكاوى» ← تبويب «شكاوى»، واكتب رقم الطلب وإيه اللي حصل (ناقص / غلط / بارد)، أو اكتبها في التقييم بعد الاستلام، والإدارة هتراجع المشكلة وتتواصل معاك في أسرع وقت. ولو تحب تكلمنا مباشرة رقم الدعم موجود.',
    keywords:
      'ناقص غلط تالف بارد وحش مشكله شكوى شكوي استبدال تعويض صنف مختلف نسوا حاجه خطا الاكل وحش مش سخن طعمه وحش جالي طلب غلط missing wrong cold damaged complaint refund',
    category: 'delivery',
    active: true,
  },
  {
    question: 'الأكل نضيف وطازج وحلال؟',
    answer:
      'أيوه، كل المطاعم والمحلات المتعاقدة مع سريع ماركت بتجهّز الطلبات طازجة وقت ما تطلب وبمعايير نظافة وجودة عالية، وتقدر كمان تشوف تقييمات العملاء الحقيقية تحت كل محل قبل ما تطلب.',
    keywords:
      'نضيف نظيف طازج فريش حلال مضمون جوده جودة سخن كويس امان ثقه موثوق halal fresh clean quality',
    category: 'general',
    active: true,
  },
  {
    question: 'فلوسي أو فرق الحساب هيرجع إزاي؟',
    answer:
      'لو في أي فرق حساب أو تحويل فودافون كاش / إنستاباي محتاج مراجعة أو استرجاع بسبب إلغاء طلب أو صنف ناقص، ابعت رقم الفاتورة في قسم «الدعم والشكاوى» أو تواصل مع رقم الدعم الفني مباشرة وهنراجع التحويل ونرجعه لك فوراً.',
    keywords:
      'فلوسي فلوس راحت فين استرجاع استرداد المبلغ فرق الحساب حولت فلوس رجعولي فلوسي الفلوس اتخصمت تحويل بالغلط refund money back',
    category: 'payment',
    active: true,
  },
  {
    question: 'مش عارف أسجل دخول أو نسيت كلمة المرور؟',
    answer:
      'تقدر تدخل بسرعة بضغطة واحدة عبر حساب Google لو كنت مسجل بيه. ولو مسجل ببريد أو رقم موبايل ونسيت كلمة المرور أو واجهتك مشكلة في الدخول، اتواصل مع الدعم الفني فوراً وهيساعدك تسترجع حسابك.',
    keywords:
      'نسيت الباسورد كلمة المرور كلمه السر مش عارف ادخل تسجيل دخول جوجل حسابي مش بيفتح ايميل غلط لوج ان password forgot login error',
    category: 'account',
    active: true,
  },
  {
    question: 'إزاي أعدّل بياناتي أو أغيّر الوضع الليلي والخط؟',
    answer:
      'اضغط على التلات شرط في أعلى الشاشة: ادخل «حسابي» لتعديل الاسم والرقم والعناوين، وادخل «الإعدادات» لتغيير المظهر (فاتح / دافئ / ليلي) وتكبير الخط أو حجم الكروت براحتك.',
    keywords:
      'حساب موبايل هاتف عنوان عناوين رقم تعديل اعدادات وضع ليلي دارك مود ثيم خط مظهر تلات شرط الوان خلفية بيضاء خلفية سوداء تكبير الخط account profile dark mode theme settings font',
    category: 'account',
    active: true,
  },
  {
    question: 'المحل مكتوب عليه مغلق، أقدر أطلب منه؟',
    answer:
      'لو المحل مكتوب عليه «مغلق» حالياً مش هتقدر تبعت طلب جديد منه لحد ما يفتح، بس تقدر تحفظه في المفضلة بعلامة القلب ❤️ أو تشوف المحلات المفتوحة دلوقتي في نفس القسم.',
    keywords:
      'مغلق مفتوح مواعيد العمل ساعات العمل شغال امتى بتفتحوا امتى بتقفلوا اجازه قافلين فاتحين مقفول open closed hours working time',
    category: 'general',
    active: true,
  },
  {
    question: 'إزاي أشتغل كمندوب توصيل في سريع ماركت؟',
    answer:
      'منوّرنا! لو معاك موتوسيكل أو عربية أو عجلة وحابب تنضم لينا كمندوب توصيل، افتح صفحة التسجيل واختار «إنشاء حساب جديد» ← «كمندوب»، أو افتح القائمة وقدم طلب انضمام، والإدارة هتراجع بياناتك وتفعّل حسابك في أسرع وقت.',
    keywords:
      'شغل وظيفه مندوب دليفري كابتن توصيل انضمام اشتغل معاكم تقديم طلب سائق مرتب ارباح توصيل driver courier job work apply',
    category: 'account',
    active: true,
  },
  {
    question: 'التطبيق معلق أو فيه زرار مش شغال؟',
    answer:
      'جرب تعمل تحديث للصفحة (Refresh) أو تقفل وتفتح التطبيق تاني وتأكد من سرعة الإنترنت عندك. ولو المشكلة لسه مستمرة، ابعتلنا تفاصيلها من «الدعم والشكاوى» أو كلم الدعم الفني وهنحلها لك على طول.',
    keywords:
      'معلق بيهنج مش شغال الزرار مش شغال ايرور خطا مش بيحمل صفحه بيضاء التطبيق واقع عطل فني bug error crash freeze loading',
    category: 'general',
    active: true,
  },
  {
    question: 'المنتج اللي بدور عليه مش موجود أو مكتوب نفذ؟',
    answer:
      'لو صنف مكتوب عليه «نفذ» أو مش ظاهر في المنيو حالياً، اكتبلي اسمه وهجيبلك أقرب البدائل الموجودة دلوقتي، أو ابعت اقتراح في «الدعم والشكاوى» علشان نضيفه لك قريباً.',
    keywords:
      'نفذ خلص مش لاقي غير متوفر اقتراح اضافه صنف اضافه محل منتج ناقص مش موجود عندكم out of stock suggest request',
    category: 'general',
    active: true,
  },
  {
    question: 'إيه هو سريع ماركت وإيه اللي بيقدمه؟',
    answer:
      'سريع ماركت منصة تسوق وتوصيل سريعة بتربطك بأقرب المطاعم والمحلات، السوبر ماركت، السناكس، والحلويات، مع تتبع مباشر للمندوب على الخريطة، رسائل سريعة معاه، وطرق دفع مرنة (كاش / فودافون كاش / إنستاباي).',
    keywords:
      'مين انتو ايه هو سريع ماركت عن التطبيق معلومات عنكم فكره التطبيق نبذه تعرفني about app info what is',
    category: 'general',
    active: true,
  },
  {
    question: 'إزاي أتصفح العروض والخصومات؟',
    answer:
      'هتلاقي في الصفحة الرئيسية قسم مخصوص للعروض اليومية والأصناف الأكثر مبيعاً، وكمان لو معاك كود خصم تقدر تكتبه في خانة الكوبون داخل «إتمام الطلب». ولو حابب تشوف أقل الأسعار المتاحة دلوقتي اكتبلي «أرخص حاجة».',
    keywords:
      'عروض اليوم عروض يوميه تخفيض خصم عروض النهارده ايه العروض في عروض اوفرات offers daily deals sale',
    category: 'payment',
    active: true,
  },
];

// Rich Egyptian / Arabic / English synonym groups for intent matching
const INTENT_SYNONYMS: string[][] = [
  ['الغاء', 'الغي', 'كنسل', 'كنسله', 'احذف', 'حذف', 'وقف', 'رجوع', 'بطلت', 'cancel'],
  ['دفع', 'ادفع', 'فلوس', 'سداد', 'محفظه', 'تحويل', 'كاش', 'فودافون', 'انستاباي', 'فيزا', 'ماستر', 'pay', 'payment', 'cash'],
  ['فكه', 'باقي', 'صرف', 'ميتين', 'change'],
  ['استرجاع', 'استرداد', 'ارجاع', 'رجعولي', 'refund'],
  ['خصم', 'كوبون', 'كود', 'برومو', 'اوفر', 'عرض', 'عروض', 'تخفيض', 'تخفيضات', 'discount', 'coupon', 'promo', 'voucher'],
  ['توصيل', 'شحن', 'دليفري', 'رسوم', 'مصاريف', 'فري', 'delivery', 'shipping', 'fee'],
  ['تاخير', 'تاخر', 'متاخر', 'اتاخر', 'اتاخرتوا', 'بطيء', 'لسه', 'مطول', 'delay', 'late', 'slow'],
  ['موقع', 'لوكيشن', 'خريطه', 'خرائط', 'عنوان', 'مكان', 'قمر', 'صناعي', 'ستلايت', 'دبوس', 'location', 'map', 'gps', 'satellite'],
  ['مندوب', 'كابتن', 'سائق', 'دليفري', 'courier', 'driver'],
  ['تقييم', 'اقيم', 'نجوم', 'راي', 'رايي', 'تعليق', 'نجمه', 'فيدباك', 'rate', 'review', 'stars'],
  ['شكوي', 'شكوى', 'مشكله', 'ناقص', 'غلط', 'تالف', 'بارد', 'تعويض', 'وحش', 'خطا', 'complaint', 'missing', 'wrong'],
  ['حساب', 'بروفايل', 'بياناتي', 'اعدادات', 'تسجيل', 'دخول', 'جوجل', 'ايميل', 'باسورد', 'سر', 'account', 'login', 'settings', 'password'],
  ['ليلي', 'دارك', 'مظلم', 'ثيم', 'مظهر', 'لون', 'الوان', 'خط', 'تكبير', 'dark', 'theme', 'night', 'font'],
  ['رقم', 'موبايل', 'تليفون', 'هاتف', 'واتساب', 'فون', 'phone', 'mobile', 'whatsapp'],
  ['حجم', 'احجام', 'مقاس', 'وسط', 'كبير', 'صغير', 'دبل', 'سوبر', 'size', 'option'],
  ['مفضله', 'قلب', 'اعاده', 'سابق', 'كرر', 'favorite', 'reorder', 'repeat'],
  ['مغلق', 'مفتوح', 'مواعيد', 'ساعات', 'قافلين', 'فاتحين', 'مقفول', 'open', 'closed', 'hours'],
  ['شغل', 'وظيفه', 'تقديم', 'انضمام', 'اشتغل', 'job', 'work', 'apply'],
  ['معلق', 'بيهنج', 'ايرور', 'عطل', 'bug', 'error', 'crash', 'freeze'],
  ['هديه', 'صاحبي', 'اهلي', 'gift'],
  ['نضيف', 'نظيف', 'طازج', 'حلال', 'جوده', 'fresh', 'halal', 'clean'],
];

const STOP_WORDS = new Set([
  'من', 'في', 'على', 'علي', 'الى', 'الي', 'عن', 'مع', 'لو', 'او', 'و', 'يا', 'انا',
  'انت', 'هو', 'هي', 'ده', 'دي', 'ايه', 'إيه', 'ازاي', 'كيف', 'ليه', 'فين', 'متى',
  'امتى', 'هل', 'ممكن', 'عايز', 'عاوز', 'عايزين', 'عاوزين', 'اريد', 'مش', 'لا', 'ما',
  'كان', 'يكون', 'اللي', 'بتاع', 'عندي', 'طيب', 'سمحت', 'يعني', 'بس', 'عندكم', 'عندكو',
  'فيه', 'باشا', 'غالي', 'فندم', 'عم', 'معلم', 'دلوقتي', 'حالا',
]);

function tokenizeArabic(input: string): string[] {
  return normalizeBotText(input)
    .split(' ')
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    .map(stripArabicArticle);
}

function expandIntentTokens(tokens: string[]): Set<string> {
  const expanded = new Set(tokens);
  for (const tok of tokens) {
    for (const group of INTENT_SYNONYMS) {
      const normGroup = group.map((g) => stripArabicArticle(normalizeBotText(g)));
      if (normGroup.includes(tok) || normGroup.some((g) => isFuzzyWordMatch(tok, g))) {
        for (const item of normGroup) expanded.add(item);
      }
    }
  }
  return expanded;
}

export function findBestHelpArticle(
  query: string,
  dbArticles: HelpArticle[],
  minScore = 2.8
): HelpArticle | null {
  const activeDb = dbArticles.filter((a) => a.active);
  const mergedDefaults: HelpArticle[] = DEFAULT_HELP_ARTICLES.map((a, idx) => ({
    ...a,
    id: `default_${idx}`,
  }));
  const pool: HelpArticle[] = activeDb.length > 0 ? [...activeDb, ...mergedDefaults] : mergedDefaults;

  const normQuery = normalizeBotText(query);
  if (normQuery.length < 2) return null;

  const queryTokens = tokenizeArabic(query);
  const expandedQueryTokens = expandIntentTokens(queryTokens);

  let best: { article: HelpArticle; score: number } | null = null;

  for (const article of pool) {
    const normQ = normalizeBotText(article.question);
    const normK = normalizeBotText(article.keywords);
    const normA = normalizeBotText(article.answer);

    let score = 0;

    if (normQuery.length >= 5 && (normQ.includes(normQuery) || normQuery.includes(normQ))) {
      score += 8;
    }

    const qTokenList = tokenizeArabic(article.question);
    const kTokenList = tokenizeArabic(article.keywords);
    const qTokens = new Set(qTokenList);
    const kTokens = new Set(kTokenList);

    for (const token of queryTokens) {
      if (kTokens.has(token)) {
        score += 4;
      } else if (normK.includes(token) && token.length >= 3) {
        score += 2.5;
      } else if (token.length >= 4 && kTokenList.some((k) => isFuzzyWordMatch(token, k))) {
        score += 2.2;
      }
      if (qTokens.has(token)) {
        score += 3;
      } else if (normQ.includes(token) && token.length >= 3) {
        score += 1.5;
      } else if (token.length >= 4 && qTokenList.some((q) => isFuzzyWordMatch(token, q))) {
        score += 1.4;
      }
      if (normA.includes(token) && token.length >= 4) {
        score += 0.5;
      }
    }

    let synBonus = 0;
    for (const syn of expandedQueryTokens) {
      if (queryTokens.includes(syn)) continue;
      if (kTokens.has(syn)) synBonus += 2.2;
      else if (qTokens.has(syn)) synBonus += 1.5;
    }
    score += Math.min(synBonus, 5);

    const isCustomDb = !article.id.startsWith('default_');
    if (isCustomDb && score > 0) score += 0.4;

    if (score > (best?.score ?? 0)) {
      best = { article, score };
    }
  }

  return best && best.score >= minScore ? best.article : null;
}
