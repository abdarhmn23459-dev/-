import type { Category, Coupon, Courier, MarketDB, Product, ProductExtraOption, ProductSizeOption, Shop } from '../types/market';

export const HERO_IMAGE = '/src/assets/images/hero_market_spread_1797540634284.jpg';
export const BURGER_IMAGE = '/src/assets/images/prod_signature_burger_1797540634834.jpg';

export const CATEGORIES: Category[] = [
  {
    id: 'food',
    name: 'أكل جاهز',
    icon: '🍔',
    tint: '#fff1e6',
    desc: 'مطاعم ووجبات ساخنة تصلك فور تحضيرها',
    image: '/src/assets/images/cat_food_meals_1797540634477.jpg',
  },
  {
    id: 'snacks',
    name: 'شيبسي ومقرمشات',
    icon: '🍿',
    tint: '#fff8d6',
    desc: 'سناكس ومقرمشات ومشروبات منعشة',
    image: '/src/assets/images/cat_snacks_drinks_1797540634284.jpg',
  },
  {
    id: 'grocery',
    name: 'مواد غذائية',
    icon: '🛒',
    tint: '#e6f7ef',
    desc: 'خضار وألبان ومعلبات واحتياجات البيت',
    image: '/src/assets/images/cat_grocery_fresh_1797540634491.jpg',
  },
  {
    id: 'sweets',
    name: 'حلويات',
    icon: '🍰',
    tint: '#fdeaf2',
    desc: 'حلويات شرقية وغربية وآيس كريم',
    image: '/src/assets/images/cat_sweets_bakery_1797540634027.jpg',
  },
];

export const PRODUCT_ICONS = [
  '🍔', '🍕', '🌭', '🥙', '🌯', '🍗', '🍖', '🍟', '🍝', '🍜', '🍲', '🥗', '🍣', '🥪', '🥐', '🍞',
  '🧀', '🥚', '🥛', '🥩', '🥦', '🍅', '🥔', '🍎', '🍌', '🍇', '🍿', '🥨', '🍫', '🍬', '🍪', '🍩',
  '🧁', '🍰', '🎂', '🍦', '🍨', '🍯', '☕', '🥤', '🧃', '💧', '🛒', '🧺', '🧴', '🧻', '🥫', '🥜',
];

export function categoryById(id: string): Category | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

function buildSandwichSizes(basePrice: number): ProductSizeOption[] {
  return [
    { id: 'sm', label: 'عادي', price: basePrice, priceDelta: basePrice },
    { id: 'lg', label: 'دبل / كبير', price: basePrice + 20, priceDelta: basePrice + 20 },
  ];
}

function buildPizzaSizes(basePrice: number): ProductSizeOption[] {
  return [
    { id: 'med', label: 'وسط', price: basePrice, priceDelta: basePrice },
    { id: 'lg', label: 'كبير', price: basePrice + 35, priceDelta: basePrice + 35 },
  ];
}

const FOOD_EXTRAS: ProductExtraOption[] = [
  { id: 'cheese', label: 'جبنة زيادة', price: 15 },
  { id: 'garlic', label: 'ثومية / صوص خاص', price: 10 },
  { id: 'spicy', label: 'سبايسي (حار)', price: 0 },
];

const SWEET_EXTRAS: ProductExtraOption[] = [
  { id: 'nutella', label: 'صوص شوكولاتة زيادة', price: 15 },
  { id: 'pistachio', label: 'فستق مجروش', price: 20 },
];

export interface SeedCourierBundle {
  courier: Courier;
  privateContact: {
    phone: string;
    email: string;
  };
}

export interface SeedPayload {
  shops: Shop[];
  products: Product[];
  courierBundles: SeedCourierBundle[];
  coupons: Coupon[];
}

export function createSeedDatabase(): SeedPayload {
  const shops: Shop[] = [
    { id: 's1', name: 'بيت الشاورما', cat: 'food', desc: 'شاورما دجاج ولحم وسندوتشات شرقية طازجة', eta: 30, fee: 15, icon: '🥙', open: true, ratingSum: 24, ratingCount: 5 },
    { id: 's2', name: 'بيتزا الفرن', cat: 'food', desc: 'بيتزا بعجينة طازجة ومعجنات ساخنة', eta: 40, fee: 20, icon: '🍕', open: true, ratingSum: 19, ratingCount: 4 },
    { id: 's3', name: 'برجر ستيشن', cat: 'food', desc: 'برجر لحم مشوي مع بطاطس مقرمشة', eta: 35, fee: 15, icon: '🍔', open: true, ratingSum: 29, ratingCount: 6 },
    { id: 's4', name: 'كشري الحارة', cat: 'food', desc: 'كشري مصري أصلي وأطباق شعبية', eta: 25, fee: 10, icon: '🍲', open: true, ratingSum: 23, ratingCount: 5 },
    { id: 's5', name: 'كرانشي هاوس', cat: 'snacks', desc: 'شيبسي ومقرمشات ومكسرات بكل النكهات', eta: 20, fee: 10, icon: '🍿', open: true, ratingSum: 14, ratingCount: 3 },
    { id: 's6', name: 'سناك بوكس', cat: 'snacks', desc: 'وجبات خفيفة ومشروبات غازية وعصائر', eta: 20, fee: 10, icon: '🥨', open: true, ratingSum: 18, ratingCount: 4 },
    { id: 's7', name: 'سوبر ماركت السلام', cat: 'grocery', desc: 'خضار وفاكهة وألبان وبقوليات لبيتك', eta: 45, fee: 20, icon: '🛒', open: true, ratingSum: 24, ratingCount: 5 },
    { id: 's8', name: 'ميني ماركت الخير', cat: 'grocery', desc: 'بقالة ومعلبات ومنظفات ومستلزمات يومية', eta: 30, fee: 12, icon: '🧺', open: true, ratingSum: 14, ratingCount: 3 },
    { id: 's9', name: 'حلويات الشرق', cat: 'sweets', desc: 'كنافة وبسبوسة وبقلاوة وحلويات شرقية', eta: 35, fee: 15, icon: '🍯', open: true, ratingSum: 25, ratingCount: 5 },
    { id: 's10', name: 'دوناتس لاند', cat: 'sweets', desc: 'دوناتس وكب كيك وكوكيز طازجة يومياً', eta: 25, fee: 12, icon: '🍩', open: true, ratingSum: 19, ratingCount: 4 },
    { id: 's11', name: 'جيلاتو كافيه', cat: 'sweets', desc: 'آيس كريم وميلك شيك وحلويات باردة', eta: 30, fee: 15, icon: '🍦', open: true, ratingSum: 23, ratingCount: 5 },
  ];

  const rows: Array<[string, string, number, string, string, string, number]> = [
    ['s1', 'ساندويتش شاورما دجاج', 55, 'ساندويتشات', 'مع الثومية والمخلل والبطاطس', '🥙', 1],
    ['s1', 'ساندويتش شاورما لحم', 75, 'ساندويتشات', 'لحم بلدي متبل على الفحم', '🌯', 1],
    ['s1', 'وجبة شاورما دجاج', 95, 'وجبات', 'طبق مع أرز وبطاطس وسلطة', '🍗', 1],
    ['s1', 'طبق فتة شاورما', 110, 'وجبات', 'فتة بالأرز والصلصة والعيش المحمص', '🍲', 1],
    ['s1', 'بطاطس مقلية', 25, 'إضافات', 'حصة كبيرة مقرمشة', '🍟', 1],
    ['s1', 'مشروب غازي', 15, 'مشروبات', 'علبة 330 مل باردة', '🥤', 1],

    ['s2', 'بيتزا مارجريتا', 120, 'بيتزا', 'صلصة طماطم وجبنة موزاريلا', '🍕', 1],
    ['s2', 'بيتزا بيبروني', 150, 'بيتزا', 'شرائح بيبروني وجبنة إضافية', '🍕', 1],
    ['s2', 'بيتزا خضار', 130, 'بيتزا', 'فلفل وزيتون ومشروم وذرة', '🥗', 1],
    ['s2', 'فطيرة جبنة', 60, 'معجنات', 'فطيرة مخبوزة بالجبنة الرومي', '🥐', 1],
    ['s2', 'عيش بالثوم', 35, 'إضافات', 'خبز مقرمش بزبدة الثوم', '🍞', 1],
    ['s2', 'مشروب غازي', 15, 'مشروبات', 'علبة 330 مل باردة', '🥤', 1],

    ['s3', 'برجر كلاسيك', 90, 'برجر', 'لحم بقري وخس وطماطم وصوص خاص', '🍔', 1],
    ['s3', 'تشيز برجر دبل', 140, 'برجر', 'قطعتان لحم مع جبنة شيدر مضاعفة', '🍔', 1],
    ['s3', 'برجر دجاج مقرمش', 100, 'برجر', 'صدر دجاج مقرمش مع مايونيز', '🍗', 1],
    ['s3', 'بطاطس بالجبنة', 45, 'إضافات', 'بطاطس مغطاة بصوص الجبنة', '🍟', 1],
    ['s3', 'ناجتس 6 قطع', 60, 'إضافات', 'قطع دجاج ذهبية مقرمشة', '🍗', 1],
    ['s3', 'ميلك شيك شوكولاتة', 55, 'مشروبات', 'كريمي بالشوكولاتة الغنية', '🥤', 1],

    ['s4', 'كشري وسط', 30, 'أطباق', 'أرز ومكرونة وعدس وحمص وصلصة', '🍲', 1],
    ['s4', 'كشري كبير', 45, 'أطباق', 'حصة كبيرة مع شطة ودقة', '🍜', 1],
    ['s4', 'ورق عنب', 65, 'أطباق', 'ورق عنب محشي بالأرز والأعشاب', '🥬', 1],
    ['s4', 'مكرونة بشاميل', 55, 'أطباق', 'مكرونة بصلصة البشاميل واللحم', '🍝', 1],
    ['s4', 'أرز بلبن', 20, 'حلو', 'أرز بلبن بالقرفة', '🍨', 1],

    ['s5', 'شيبسي ملح كبير', 15, 'شيبسي', 'بطاطس مقرمشة بالملح', '🥔', 1],
    ['s5', 'شيبسي جبنة', 15, 'شيبسي', 'نكهة الجبنة المميزة', '🧀', 1],
    ['s5', 'شيبسي كاتشب', 15, 'شيبسي', 'نكهة الكاتشب', '🍅', 1],
    ['s5', 'ذرة مقرمشة', 12, 'مقرمشات', 'سناك ذرة بنكهة الجبنة', '🌽', 1],
    ['s5', 'بوشار بالزبدة', 20, 'مقرمشات', 'كيس بوشار كبير', '🍿', 1],
    ['s5', 'لب سوبر', 25, 'مكسرات', 'لب محمص مملح', '🥜', 1],
    ['s5', 'فول سوداني محمص', 30, 'مكسرات', 'فول سوداني محمص طازج', '🥜', 1],

    ['s6', 'كوب نودلز', 18, 'سناكس', 'كوب جاهز بنكهة الدجاج', '🍜', 1],
    ['s6', 'ناتشوز بالجبنة', 35, 'سناكس', 'ناتشوز مع صوص الجبنة', '🌮', 1],
    ['s6', 'بسكويت شوكولاتة', 12, 'سناكس', 'بسكويت محشو بكريمة الشوكولاتة', '🍪', 1],
    ['s6', 'عصير مانجو', 14, 'مشروبات', 'عصير مانجو 250 مل', '🧃', 1],
    ['s6', 'مشروب غازي', 15, 'مشروبات', 'علبة 330 مل باردة', '🥤', 1],
    ['s6', 'مياه معدنية', 8, 'مشروبات', 'زجاجة 600 مل', '💧', 1],

    ['s7', 'لبن كامل الدسم 1 لتر', 38, 'ألبان', 'لبن طازج معقم', '🥛', 1],
    ['s7', 'جبنة رومي 250 جم', 85, 'ألبان', 'جبنة رومي قديمة', '🧀', 1],
    ['s7', 'بيض 30 بيضة', 140, 'ألبان', 'كرتونة بيض بلدي', '🥚', 1],
    ['s7', 'أرز مصري 1 كجم', 38, 'بقوليات', 'أرز أبيض معبأ', '🍚', 1],
    ['s7', 'سكر 1 كجم', 32, 'بقوليات', 'سكر أبيض ناعم', '🧂', 1],
    ['s7', 'زيت عباد الشمس 1 لتر', 75, 'زيوت', 'زيت للطبخ والقلي', '🫒', 1],
    ['s7', 'مكرونة 400 جم', 14, 'بقوليات', 'مكرونة قصيرة', '🍝', 1],
    ['s7', 'طماطم 1 كجم', 18, 'خضار وفاكهة', 'طماطم طازجة', '🍅', 1],
    ['s7', 'بطاطس 1 كجم', 20, 'خضار وفاكهة', 'بطاطس للقلي والسلق', '🥔', 1],
    ['s7', 'تفاح 1 كجم', 60, 'خضار وفاكهة', 'تفاح أحمر طازج', '🍎', 1],

    ['s8', 'مسحوق غسيل 1 كجم', 85, 'منظفات', 'للغسالات الأوتوماتيك', '🧴', 1],
    ['s8', 'سائل أطباق', 40, 'منظفات', 'سائل تنظيف برائحة الليمون', '🧴', 1],
    ['s8', 'مناديل ورقية', 25, 'منظفات', 'علبة مناديل 200 منديل', '🧻', 1],
    ['s8', 'شاي 100 جم', 45, 'مشروبات ساخنة', 'شاي أسود فاخر', '☕', 1],
    ['s8', 'قهوة 100 جم', 70, 'مشروبات ساخنة', 'قهوة تركي محوجة', '☕', 1],
    ['s8', 'تونة معلبة', 45, 'معلبات', 'قطع تونة في الزيت', '🥫', 1],
    ['s8', 'فول معلب', 18, 'معلبات', 'فول مدمس جاهز', '🥫', 1],
    ['s8', 'صلصة طماطم', 12, 'معلبات', 'صلصة طماطم مركزة', '🍅', 1],

    ['s9', 'كنافة بالقشطة', 85, 'شرقي', 'طبق كنافة ساخنة بالقشطة', '🍯', 1],
    ['s9', 'بسبوسة سادة', 45, 'شرقي', 'قطعة كبيرة بالشربات', '🍰', 1],
    ['s9', 'بسبوسة بالقشطة', 55, 'شرقي', 'بسبوسة محشوة بالقشطة', '🍰', 1],
    ['s9', 'بقلاوة مشكلة نصف كيلو', 190, 'شرقي', 'تشكيلة بقلاوة بالمكسرات', '🥮', 0],
    ['s9', 'أم علي', 40, 'ساخن', 'أم علي بالمكسرات والقشطة', '🍮', 1],

    ['s10', 'دونات سكر', 12, 'دوناتس', 'دونات طري برشة سكر', '🍩', 1],
    ['s10', 'دونات شوكولاتة', 18, 'دوناتس', 'مغطى بالشوكولاتة', '🍩', 1],
    ['s10', 'علبة 6 دوناتس', 95, 'دوناتس', 'تشكيلة منوعة', '🍩', 1],
    ['s10', 'كب كيك فانيليا', 25, 'كيك', 'مع كريمة الزبدة', '🧁', 1],
    ['s10', 'كوكيز شوكولاتة', 22, 'كيك', 'كوكيز بقطع الشوكولاتة', '🍪', 1],
    ['s10', 'براونيز', 35, 'كيك', 'براونيز غني بالكاكاو', '🍫', 1],

    ['s11', 'آيس كريم فانيليا', 30, 'آيس كريم', 'كوب 3 مغارف', '🍦', 1],
    ['s11', 'آيس كريم فراولة', 30, 'آيس كريم', 'كوب 3 مغارف', '🍨', 1],
    ['s11', 'ميلك شيك فراولة', 55, 'مشروبات', 'ميلك شيك كريمي', '🥤', 1],
    ['s11', 'ميلك شيك أوريو', 60, 'مشروبات', 'مع قطع البسكويت', '🥤', 1],
    ['s11', 'سموثي مانجو', 50, 'مشروبات', 'مانجو طازجة مثلجة', '🧃', 1],
    ['s11', 'وافل بالشوكولاتة', 70, 'حلويات ساخنة', 'وافل مع صوص الشوكولاتة', '🧇', 1],
  ];

  const products: Product[] = rows.map((r, idx) => {
    const name = r[1];
    const sub = r[3];
    let sizes: ProductSizeOption[] | undefined;
    let extras: ProductExtraOption[] | undefined;

    if (sub === 'ساندويتشات' || sub === 'برجر') {
      sizes = buildSandwichSizes(r[2]);
      extras = FOOD_EXTRAS;
    } else if (sub === 'بيتزا') {
      sizes = buildPizzaSizes(r[2]);
      extras = FOOD_EXTRAS.slice(0, 2);
    } else if (sub === 'شرقي' || sub === 'حلويات ساخنة') {
      extras = SWEET_EXTRAS;
    }

    const p: Product = {
      id: 'p' + (idx + 1),
      shopId: r[0],
      name,
      price: r[2],
      sub,
      desc: r[4],
      icon: r[5],
      image: name.includes('برجر') ? BURGER_IMAGE : '',
      available: !!r[6],
    };
    if (sizes) p.sizes = sizes;
    if (extras) p.extras = extras;
    return p;
  });

  const courierBundles: SeedCourierBundle[] = [
    {
      courier: { id: 'c1', name: 'أحمد سمير', vehicle: 'moto', status: 'available', uid: '', ratingSum: 24, ratingCount: 5 },
      privateContact: { phone: '01012345678', email: '' },
    },
    {
      courier: { id: 'c2', name: 'محمود علي', vehicle: 'moto', status: 'available', uid: '', ratingSum: 19, ratingCount: 4 },
      privateContact: { phone: '01123456789', email: '' },
    },
    {
      courier: { id: 'c3', name: 'كريم حسن', vehicle: 'car', status: 'available', uid: '', ratingSum: 15, ratingCount: 3 },
      privateContact: { phone: '01234567890', email: '' },
    },
    {
      courier: { id: 'c4', name: 'يوسف إبراهيم', vehicle: 'bike', status: 'busy', uid: '', ratingSum: 14, ratingCount: 3 },
      privateContact: { phone: '01512345678', email: '' },
    },
    {
      courier: { id: 'c5', name: 'مصطفى عادل', vehicle: 'moto', status: 'available', uid: '', ratingSum: 20, ratingCount: 4 },
      privateContact: { phone: '01098765432', email: '' },
    },
  ];

  const coupons: Coupon[] = [
    { id: 'SARI310', code: 'SARI310', type: 'percent', value: 10, minSubtotal: 150, active: true },
    { id: 'WELCOME25', code: 'WELCOME25', type: 'fixed', value: 25, minSubtotal: 200, active: true },
  ];

  return {
    shops,
    products,
    courierBundles,
    coupons,
  };
}
