import type { CategoryId, Product, Shop } from '../types/market';
import { normDigits } from '../utils/format';
import { getProductDisplayPrice } from '../utils/pricing';

export interface FoodConcept {
  id: string;
  label: string;
  category?: CategoryId;
  terms: string[];
}

export interface BotSmallTalkReply {
  text: string;
  escalate?: boolean;
}

export function normalizeBotText(input: string): string {
  return normDigits(input || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // tashkeel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ـ+/g, '') // tatweel
    .replace(/(.)\1{2,}/g, '$1$1') // squash excessive repeats like بيتزاااا
    .replace(/[^\u0621-\u064Aa-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripArabicArticle(word: string): string {
  if (word.length > 4 && word.startsWith('ال')) return word.slice(2);
  if (word.length > 5 && (word.startsWith('وال') || word.startsWith('بال') || word.startsWith('كال') || word.startsWith('فال'))) {
    return word.slice(3);
  }
  if (word.length > 4 && (word.startsWith('لل'))) {
    return word.slice(2);
  }
  return word;
}

/**
 * Lightweight edit-distance-1 check for short Egyptian typos (e.g. بيتزه/بيتس/شاورمه/كشرئ).
 * Only compares words of length >= 4 to prevent false positives.
 */
export function isFuzzyWordMatch(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (la < 4 || lb < 4) return false;
  if (Math.abs(la - lb) > 1) return false;

  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (la > lb) i++;
      else if (lb > la) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < la || j < lb) edits++;
  return edits <= 1;
}

/**
 * Comprehensive world-food, Egyptian street-food, home cooking, grocery, snack, drink,
 * and dessert synonym dictionary covering Egyptian, Levantine, Gulf, and English names.
 */
export const WORLD_FOOD_CONCEPTS: FoodConcept[] = [
  // Egyptian & Street Food
  {
    id: 'koshary',
    label: 'كشري',
    category: 'food',
    terms: ['كشري', 'كشرى', 'كوشري', 'كشري مصري', 'كشري اسكندراني', 'طبق كشري', 'ابو طارق', 'دقه', 'شطه', 'كماله', 'koshary', 'koshari'],
  },
  {
    id: 'foul',
    label: 'فول',
    category: 'food',
    terms: ['فول', 'فول مدمس', 'مدمس', 'فول اسكندراني', 'فول بالزيت', 'فول بالسمنه', 'فول بالطحينه', 'فول معلب', 'عربيه فول', 'قدره فول', 'foul', 'ful', 'beans'],
  },
  {
    id: 'falafel',
    label: 'طعمية / فلافل',
    category: 'food',
    terms: ['طعميه', 'طعمية', 'فلافل', 'فلفل', 'قرص طعميه', 'طعميه محشيه', 'طعميه سخنه', 'ساندويتش طعميه', 'فلافل محشيه', 'taameya', 'taamiya', 'falafel'],
  },
  {
    id: 'hawawshi',
    label: 'حواوشي',
    category: 'food',
    terms: ['حواوشي', 'حواوشى', 'حواوشي بلدي', 'عيش باللحمه', 'عيش بلحمه', 'حواوشي اسكندراني', 'حواوشي وش بيتزا', 'hawawshi', 'hawawshy'],
  },
  {
    id: 'mahshi',
    label: 'محشي / ورق عنب',
    category: 'food',
    terms: ['محشي', 'محشى', 'ورق عنب', 'محشي كرنب', 'محشي كوسه', 'محشي بتنجان', 'محشي فلفل', 'ممبار', 'مومبار', 'يبرق', 'يالنجي', 'دولمه', 'كرمب', 'mahshi', 'warak enab', 'stuffed grape leaves', 'dolma'],
  },
  {
    id: 'molokhia',
    label: 'ملوخية',
    category: 'food',
    terms: ['ملوخيه', 'ملوخية', 'ملوخيه بالطشه', 'ملوخيه خضرا', 'ملوخيه بالارانب', 'molokhia', 'molokheya'],
  },
  {
    id: 'fatta',
    label: 'فتة',
    category: 'food',
    terms: ['فته', 'فتة', 'فتة لحمه', 'فتة شاورما', 'فتة فراخ', 'فتة كوارع', 'فتة حمص', 'فتة باذنجان', 'فته بالخل والتوم', 'fatta', 'fatteh'],
  },
  {
    id: 'liver_sausage',
    label: 'كبدة وسجق',
    category: 'food',
    terms: ['كبده', 'كبدة', 'كبده اسكندراني', 'كبده مشويه', 'كبده بالرده', 'سجق', 'سجق بلدي', 'سجق اسكندراني', 'مخ', 'كلاوي', 'بسطرمه', 'بسطرمة', 'سمين', 'فشه', 'نخاع', 'حلويات لحمه', 'kebda', 'liver', 'sogoq', 'sujuk'],
  },
  {
    id: 'feteer',
    label: 'فطير / فطائر',
    category: 'food',
    terms: ['فطير', 'فطيره', 'فطيرة', 'فطير مشلتت', 'فطير شرقي', 'فطير بالسجق', 'فطير بالجبنه', 'فطير بالسكر', 'فطير بالسمنه', 'فطير بالعسل', 'فطاير', 'فطائر', 'feteer', 'fateer', 'pie', 'savory pie'],
  },
  {
    id: 'moussaka',
    label: 'مسقعة وطواجن مصرية',
    category: 'food',
    terms: ['مسقعه', 'مسقعة', 'باميه', 'بامية', 'طاجن', 'طواجن', 'طاجن باميه', 'طاجن لحمه', 'طاجن عكاوي', 'عكاوي', 'كوارع', 'تورلي', 'طبيخ', 'قلقاس', 'بسله', 'فاصوليا', 'لوبيا', 'عدس', 'شوربه عدس', 'رز معمر', 'ارز معمر', 'رقاق', 'moussaka', 'tagine', 'bamya', 'okra', 'lentil soup'],
  },
  {
    id: 'egyptian_street_snacks',
    label: 'أكلات شعبية مصرية',
    category: 'food',
    terms: ['بطاطا مشويه', 'بطاطا حلوه', 'دره مشوي', 'ذره مشوي', 'حمص الشام', 'حلبسه', 'حمام محشي', 'حمام', 'بط', 'وز', 'ارنب', 'كشك', 'سمان', 'بلوبيف', 'شكشوكه', 'فول وطعميه'],
  },
  {
    id: 'salted_fish',
    label: 'فسيخ ورنجة',
    category: 'food',
    terms: ['فسيخ', 'رنجه', 'رنجة', 'ملوحه', 'سردين مملح', 'بصاره', 'بصارة', 'feseekh', 'renga', 'herring'],
  },

  // Shawarma, Grills, Arabic, Levantine & Gulf
  {
    id: 'shawarma',
    label: 'شاورما',
    category: 'food',
    terms: ['شاورما', 'شاورمه', 'شاورمة', 'شاورما فراخ', 'شاورما دجاج', 'شاورما لحم', 'شاورما عربي', 'سوري', 'صاج', 'فته شاورما', 'توميه', 'عيش سوري', 'دونر', 'شاورما تركي', 'shawarma', 'shawerma', 'doner'],
  },
  {
    id: 'kebab_kofta',
    label: 'كباب وكفتة ومشويات',
    category: 'food',
    terms: ['كباب', 'كفته', 'كفتة', 'مشويات', 'مشاوي', 'طرب', 'ريش', 'نيفه', 'كباب حله', 'اوصال', 'ميكس جريل', 'شوي', 'حاتي', 'فحم', 'لحمه مشويه', 'ضاني', 'بتلو', 'موزه', 'ورقه لحمه', 'barbecue', 'bbq', 'kebab', 'kofta', 'grill', 'mixed grill'],
  },
  {
    id: 'chicken_grill',
    label: 'فراخ مشوية وشيش طاووق',
    category: 'food',
    terms: ['فراخ', 'دجاج', 'فروج', 'فراخ مشويه', 'دجاج مشوي', 'فراخ على الفحم', 'شيش طاووق', 'شيش', 'تندوري', 'تكا', 'بروستد', 'بروست', 'فرايد تشيكن', 'فراخ مقرمشه', 'كنتاكي', 'فرخه', 'chicken', 'grilled chicken', 'fried chicken', 'broasted', 'shish tawook', 'rotisserie'],
  },
  {
    id: 'kabsa_mandi',
    label: 'كبسة ومندي وبرياني',
    category: 'food',
    terms: ['كبسه', 'كبسة', 'مندي', 'مندى', 'مظبي', 'حنيذ', 'برياني', 'مقلوبه', 'منسف', 'مسخن', 'مدفون', 'زربيان', 'بخاري', 'اوزي', 'رز بسمتي', 'kabsa', 'mandi', 'biryani', 'maqluba', 'mansaf'],
  },
  {
    id: 'mezze',
    label: 'مقبلات شرقية وسلطات',
    category: 'food',
    terms: ['سلطه', 'سلطة', 'تبوله', 'فتوش', 'حمص', 'متبل', 'بابا غنوج', 'كبه', 'كبيبه', 'سمبوسك', 'سمبوسه', 'توميه', 'ثوميه', 'طحينه', 'مخلل', 'طرشي', 'كلو سلو', 'كول سلو', 'سيزر سالاد', 'سلطه خضرا', 'سلطه طحينه', 'salad', 'tabbouleh', 'fattoush', 'hummus', 'baba ghanoush', 'kibbeh', 'sambousek', 'coleslaw'],
  },
  {
    id: 'manakeesh',
    label: 'مناقيش ومعجنات',
    category: 'food',
    terms: ['مناقيش', 'منقوشه', 'صفيحه', 'معجنات', 'زعتر', 'لحم بعجين', 'مخبوزات', 'سميط', 'باتيه', 'بوريك', 'قراقيش', 'قرص', 'فطاير', 'manakeesh', 'manoushe', 'lahmacun', 'pastry', 'pastries', 'bakery'],
  },

  // Western Fast Food: Burger, Pizza, Pasta, Crepe, Fries, Sandwiches
  {
    id: 'burger',
    label: 'برجر',
    category: 'food',
    terms: ['برجر', 'برغر', 'برقر', 'هامبرجر', 'همبرجر', 'تشيز برجر', 'بيف برجر', 'تشيكن برجر', 'دبل برجر', 'سماش برجر', 'مشروم برجر', 'سلايدر', 'كومبو برجر', 'burger', 'cheeseburger', 'hamburger', 'smash burger', 'beef burger', 'chicken burger'],
  },
  {
    id: 'pizza',
    label: 'بيتزا',
    category: 'food',
    terms: ['بيتزا', 'بيتسه', 'بيزا', 'بيتزه', 'بيتس', 'مارجريتا', 'مارغريتا', 'بيبروني', 'ببروني', 'سوبر سوبريم', 'سي فود بيتزا', 'تشيكن رانش', 'رانش', 'باربيكيو', 'اربع فصول', 'كالزوني', 'ايطالي', 'فطيره بيتزا', 'pizza', 'margherita', 'pepperoni', 'supreme', 'calzone', 'ranch pizza'],
  },
  {
    id: 'pasta',
    label: 'مكرونة / باستا',
    category: 'food',
    terms: ['مكرونه', 'مكرونة', 'باستا', 'معكرونه', 'بشاميل', 'مكرونه بشاميل', 'مكرونه فرن', 'نجرسكو', 'الفريدو', 'ألفريدو', 'بولونيز', 'بيستو', 'لازانيا', 'فيتوتشيني', 'سباجيتي', 'بيني', 'ارابياتا', 'ماك اند تشيز', 'رافايولي', 'كانيلوني', 'pasta', 'spaghetti', 'alfredo', 'lasagna', 'fettuccine', 'penne', 'mac and cheese', 'negresco', 'bechamel'],
  },
  {
    id: 'crepe',
    label: 'كريب',
    category: 'food',
    terms: ['كريب', 'كريب فراخ', 'كريب لحمه', 'كريب مشكل', 'كريب زنجر', 'كريب شاورما', 'كريب بطاطس', 'كريب حلو', 'كريب نوتيلا', 'كريب حادق', 'crepe', 'crepes'],
  },
  {
    id: 'fries',
    label: 'بطاطس مقلية',
    category: 'food',
    terms: ['بطاطس', 'بطاطا', 'فرايز', 'فرنش فرايز', 'بطاطس مقليه', 'بطاطس بالجبنه', 'بطاطس سوري', 'ودجز', 'كيرلي فرايز', 'بوم فريت', 'محمره', 'fries', 'french fries', 'wedges', 'curly fries', 'cheese fries', 'loaded fries'],
  },
  {
    id: 'nuggets_wings',
    label: 'ناجتس وأجنحة وستربس',
    category: 'food',
    terms: ['ناجتس', 'نجتس', 'ستربس', 'استربس', 'تندرز', 'اجنحه', 'وينجز', 'بافلو وينجز', 'بوب كورن تشيكن', 'كوردون بلو', 'بانيه', 'بانية', 'فراخ بانيه', 'سكالوب', 'شنيتزل', 'حلقات بصل', 'اصابع موتزاريلا', 'موتزاريلا ستيكس', 'كرسبي', 'nuggets', 'strips', 'tenders', 'wings', 'buffalo wings', 'onion rings', 'mozzarella sticks', 'cordon bleu', 'pane', 'schnitzel'],
  },
  {
    id: 'hotdog',
    label: 'هوت دوج وسوسيس',
    category: 'food',
    terms: ['هوت دوج', 'هوتدوج', 'سوسيس', 'فرانك', 'فرانكفورتر', 'كورن دوج', 'hotdog', 'hot dog', 'sausage', 'frankfurter', 'corn dog'],
  },
  {
    id: 'sandwiches',
    label: 'ساندويتشات',
    category: 'food',
    terms: ['ساندويتش', 'سندوتش', 'ساندوتش', 'ساندويتشات', 'سندوتشات', 'صمونه', 'راب', 'تورتيلا', 'كلوب ساندويتش', 'زنجر', 'بانيني', 'توست', 'صب واي', 'فيليه', 'sandwich', 'sandwiches', 'wrap', 'tortilla', 'panini', 'club sandwich', 'sub', 'zinger'],
  },
  {
    id: 'steak',
    label: 'ستيك ولحوم عالمية',
    category: 'food',
    terms: ['ستيك', 'ريب اي', 'تندرلوين', 'فيليه لحم', 'بريسكت', 'انتركوت', 'برجر لحم', 'بوفتيك', 'بيكاتا', 'ستروجانوف', 'بولو', 'لحمه', 'لحم', 'steak', 'ribeye', 'brisket', 'tenderloin', 'beef', 'veal', 'stroganoff', 'piccata'],
  },
  {
    id: 'soups',
    label: 'شوربة',
    category: 'food',
    terms: ['شوربه', 'شوربة', 'حساء', 'شوربه فراخ', 'شوربه كريمه', 'شوربه مشروم', 'شوربه عدس', 'شوربه خضار', 'شوربه بصل', 'شوربه لسان عصفور', 'شوربه سي فود', 'شوربه كوارع', 'soup', 'mushroom soup', 'chicken soup', 'seafood soup'],
  },

  // Seafood
  {
    id: 'seafood',
    label: 'أسماك ومأكولات بحرية',
    category: 'food',
    terms: ['سمك', 'اسماك', 'سي فود', 'مأكولات بحريه', 'بلطي', 'بوري', 'دنيس', 'قاروص', 'سلمون', 'تونه', 'تونة', 'ماكريل', 'فيليه سمك', 'جمبري', 'قريدس', 'روبيان', 'سبيط', 'كاليماري', 'كابوريا', 'سلطعون', 'استاكوزا', 'محار', 'جندوفلي', 'صياديه', 'بطارخ', 'fish', 'seafood', 'shrimp', 'prawns', 'calamari', 'squid', 'crab', 'salmon', 'lobster', 'tuna', 'tilapia'],
  },

  // Asian, Japanese, Korean, Chinese, Thai, Indian
  {
    id: 'sushi',
    label: 'سوشي وياباني',
    category: 'food',
    terms: ['سوشي', 'سوشى', 'ماكي', 'نيجيري', 'ساشيمي', 'كاليفورنيا رول', 'فيلادلفيا رول', 'تمبورا', 'ياباني', 'ترياكي', 'كاتسو', 'ميزو', 'ايدامامي', 'sushi', 'maki', 'nigiri', 'sashimi', 'tempura', 'teriyaki', 'katsu', 'japanese', 'edamame', 'poke'],
  },
  {
    id: 'noodles_ramen',
    label: 'نودلز ورامين وصيني',
    category: 'food',
    terms: ['نودلز', 'اندومي', 'إندومي', 'كوب نودلز', 'رامين', 'رامن', 'شعريه صيني', 'صيني', 'فرايد رايس', 'رز مقلي', 'سويت اند ساور', 'كانتون', 'سبرنج رول', 'دمبلينج', 'ديم سم', 'مومو', 'باد تاي', 'كوري', 'توكبوكي', 'كيمتشي', 'باو', 'noodles', 'indomie', 'ramen', 'chinese', 'fried rice', 'sweet and sour', 'spring roll', 'dumplings', 'dim sum', 'pad thai', 'thai', 'korean', 'tteokbokki', 'kimchi', 'bao', 'wok', 'chow mein'],
  },
  {
    id: 'indian',
    label: 'أكل هندي',
    category: 'food',
    terms: ['هندي', 'كاري', 'تيكا ماسالا', 'بتر تشيكن', 'تندوري', 'ماسالا', 'برياني', 'نان', 'خبز نان', 'بانيير', 'سموسه هنديه', 'دال', 'فندالو', 'indian', 'curry', 'tikka masala', 'butter chicken', 'naan', 'paneer', 'samosa', 'biryani', 'tandoori'],
  },

  // Mexican, Latin, African, Turkish, European
  {
    id: 'mexican',
    label: 'أكل مكسيكي',
    category: 'food',
    terms: ['مكسيكي', 'تاكو', 'تاكوس', 'بوريتو', 'كاساديا', 'فاهيتا', 'ناتشوز', 'جواكامولي', 'تشوروز', 'انشيلادا', 'تشيلي', 'mexican', 'taco', 'tacos', 'burrito', 'quesadilla', 'fajita', 'nachos', 'guacamole', 'enchilada', 'churros'],
  },
  {
    id: 'turkish_african',
    label: 'تركي ومغربي وأوروبي',
    category: 'food',
    terms: ['تركي', 'اسكندر', 'بيدا', 'لحم بعجين', 'سميت', 'كومبير', 'كسكسي', 'كسكس', 'طاجن مغربي', 'حريرة', 'بسطيلة', 'شخشوخة', 'عصيدة', 'بايلا', 'اسباني', 'فرنسي', 'يوناني', 'turkish', 'iskender', 'pide', 'kumpir', 'couscous', 'moroccan', 'pastilla', 'greek', 'gyros', 'souvlaki', 'paella'],
  },

  // Breakfast, Eggs, Bread, Dairy
  {
    id: 'eggs',
    label: 'بيض وفطار',
    category: 'grocery',
    terms: ['بيض', 'بيضه', 'كرتونه بيض', 'طبق بيض', 'بيض بلدي', 'بيض احمر', 'بيض ابيض', 'اومليت', 'شكشوكه', 'فطار', 'فطور', 'egg', 'eggs', 'omelette', 'omelet', 'shakshuka', 'breakfast'],
  },
  {
    id: 'dairy',
    label: 'ألبان وأجبان',
    category: 'grocery',
    terms: ['لبن', 'حليب', 'رايب', 'زبادي', 'لبنه', 'جبنه', 'جبن', 'جبنه رومي', 'جبنه قديمه', 'مش', 'شيدر', 'موتزاريلا', 'فيتا', 'براميلي', 'قريش', 'اسطنبولي', 'كيري', 'مثلثات', 'كريمي', 'بارميزان', 'حلوم', 'زبده', 'زبدة', 'سمنه', 'سمنة', 'قشطه', 'كريمه', 'milk', 'cheese', 'cheddar', 'mozzarella', 'feta', 'yogurt', 'butter', 'ghee', 'cream', 'dairy'],
  },
  {
    id: 'bread',
    label: 'عيش ومخبوزات',
    category: 'grocery',
    terms: ['عيش', 'رغيف', 'خبز', 'فينو', 'بلدي', 'عيش بلدي', 'عيش سياحي', 'شامي', 'توست', 'بيتي بان', 'باجيت', 'كرواسون', 'دنش', 'بريوش', 'بقسماط', 'جلاش', 'مولتو', 'باتيه', 'bread', 'toast', 'croissant', 'baguette', 'bun', 'bakery'],
  },

  // Grocery & Produce
  {
    id: 'rice_pasta_pantry',
    label: 'أرز ومكرونة وبقالة',
    category: 'grocery',
    terms: ['ارز', 'رز', 'رز مصري', 'رز بسمتي', 'شعريه', 'لسان عصفور', 'دقيق', 'طحين', 'سكر', 'ملح', 'عدس', 'فاصوليا', 'لوبيا', 'حمص', 'ترمس', 'زيت', 'زيت ذره', 'زيت عباد', 'زيت زيتون', 'خل', 'صلصه', 'معجون طماطم', 'بقوليات', 'خزين', 'خزين الشهر', 'بقاله', 'سوبر ماركت', 'مواد غذائيه', 'طلبات البيت', 'حاجات البيت', 'rice', 'flour', 'sugar', 'salt', 'oil', 'olive oil', 'tomato paste', 'grocery', 'pantry', 'lentils'],
  },
  {
    id: 'sauces',
    label: 'صوصات وتوابل',
    category: 'grocery',
    terms: ['صوص', 'صلصه', 'كاتشب', 'مايونيز', 'مسترده', 'مسطرده', 'باربيكيو', 'رانش', 'صويا صوص', 'تشيلي صوص', 'ثوميه', 'طحينه', 'دبس رمان', 'عسل اسود', 'عسل ابيض', 'عسل نحل', 'مربي', 'مربى', 'حلاوه', 'توابل', 'بهارات', 'كمون', 'فلفل اسود', 'قرفه', 'زعتر', 'بابريكا', 'ketchup', 'mayonnaise', 'mayo', 'mustard', 'bbq sauce', 'soy sauce', 'honey', 'jam', 'spices'],
  },
  {
    id: 'vegetables',
    label: 'خضار طازج',
    category: 'grocery',
    terms: ['خضار', 'خضروات', 'خضار مشكل', 'طماطم', 'قوطه', 'قوتة', 'بندوره', 'بطاطس', 'بصل', 'توم', 'ثوم', 'خيار', 'جزر', 'فلفل', 'بتنجان', 'باذنجان', 'كوسه', 'كرنب', 'قرنبيط', 'بروكلي', 'خس', 'جرجير', 'سبانخ', 'بقدونس', 'شبت', 'كزبره', 'ليمون', 'لمون', 'زيتون', 'فطر', 'مشروم', 'vegetables', 'veggies', 'tomato', 'potato', 'onion', 'garlic', 'cucumber', 'carrot', 'pepper', 'eggplant', 'broccoli', 'lemon', 'mushroom'],
  },
  {
    id: 'fruits',
    label: 'فاكهة طازجة',
    category: 'grocery',
    terms: ['فاكهه', 'فواكه', 'تفاح', 'موز', 'برتقال', 'يوسفي', 'استفندي', 'مانجو', 'مانجا', 'فراوله', 'عنب', 'بطيخ', 'شمام', 'كنتالوب', 'خوخ', 'مشمش', 'برقوق', 'كمثري', 'كمثرى', 'جوافه', 'رمان', 'كيوي', 'اناناس', 'تين', 'بلح', 'تمر', 'افوكادو', 'توت', 'fruit', 'fruits', 'apple', 'banana', 'orange', 'mango', 'strawberry', 'grapes', 'watermelon', 'peach', 'kiwi', 'pineapple', 'dates', 'avocado'],
  },
  {
    id: 'canned_food',
    label: 'معلبات',
    category: 'grocery',
    terms: ['معلبات', 'تونه', 'سردين', 'بلوبيف', 'فول معلب', 'ذره حلوه', 'مشروم معلب', 'صلصه طماطم', 'ورق عنب معلب', 'canned', 'tuna', 'sardines', 'corned beef'],
  },
  {
    id: 'household',
    label: 'منظفات ومستلزمات بيت',
    category: 'grocery',
    terms: ['منظفات', 'مسحوق غسيل', 'اريال', 'برسيل', 'تايد', 'اوكسي', 'صابون', 'سائل اطباق', 'بريل', 'فيري', 'كلور', 'ديتول', 'مناديل', 'ورق تواليت', 'مناديل مطبخ', 'معطر', 'شامبو', 'بلسم', 'شاور جل', 'معجون اسنان', 'فرشاه اسنان', 'بامبرز', 'حفاضات', 'detergent', 'soap', 'dish soap', 'tissues', 'shampoo', 'toothpaste', 'cleaning'],
  },

  // Snacks, Chips, Nuts, Chocolate
  {
    id: 'chips',
    label: 'شيبسي ومقرمشات',
    category: 'snacks',
    terms: ['شيبسي', 'شيبس', 'بطاطس شيبسي', 'مقرمشات', 'سناكس', 'سناك', 'تسالي', 'دوريتوس', 'شيتوس', 'تايجر', 'ليز', 'برينجلز', 'صن بايتس', 'كرانشي', 'ذره مقرمشه', 'مسليات', 'chips', 'crisps', 'snacks', 'doritos', 'cheetos', 'lays', 'pringles', 'crackers'],
  },
  {
    id: 'popcorn_nuts',
    label: 'فشار ومكسرات ولب',
    category: 'snacks',
    terms: ['فشار', 'بوشار', 'بوب كورن', 'لب', 'لب سوبر', 'لب سوري', 'لب ابيض', 'لب خشب', 'فول سوداني', 'سوداني', 'مكسرات', 'كاجو', 'لوز', 'فستق', 'بندق', 'عين جمل', 'زبيب', 'حمص مقرمش', 'مقلة', 'popcorn', 'nuts', 'peanuts', 'cashew', 'almond', 'pistachio', 'walnut', 'seeds'],
  },
  {
    id: 'biscuits_chocolate',
    label: 'بسكويت وشوكولاتة',
    category: 'snacks',
    terms: ['بسكويت', 'بسكوت', 'بسكوت ساده', 'ويفر', 'كوكيز', 'اوريو', 'بوريو', 'لوتس', 'شوكولاته', 'شيكولاته', 'شوكولاتة', 'نوتيلا', 'جلاكسي', 'كادبوري', 'سنيكرز', 'تويكس', 'كيت كات', 'مارس', 'كيندر', 'فيريرو', 'بونبون', 'مصاصه', 'كاندي', 'جيلي', 'مارشميلو', 'لبان', 'علكه', 'حلاوه', 'chocolate', 'biscuit', 'cookies', 'wafer', 'oreo', 'nutella', 'candy', 'gummy', 'marshmallow', 'gum'],
  },

  // Drinks, Juices, Hot Beverages
  {
    id: 'soda_drinks',
    label: 'مشروبات غازية وطاقة',
    category: 'snacks',
    terms: ['مشروب غازي', 'غازيات', 'بيبسي', 'كولا', 'كوكاكولا', 'سفن', 'سفن اب', 'سبرايت', 'فانتا', 'ميرندا', 'شويبس', 'صودا', 'فيروز', 'ريدبول', 'ستينج', 'مشروب طاقه', 'حاجه ساقعه', 'ساقع', 'كانز', 'بيبسى', 'pepsi', 'coca cola', 'cola', 'coke', 'sprite', '7up', 'fanta', 'miranda', 'soda', 'soft drink', 'energy drink', 'redbull'],
  },
  {
    id: 'juice_smoothie',
    label: 'عصائر وميلك شيك وسموثي',
    category: 'snacks',
    terms: ['عصير', 'عصاير', 'عصائر', 'عصير مانجو', 'عصير برتقال', 'عصير فراوله', 'عصير تفاح', 'عصير جوافه', 'قصب', 'سوبيا', 'تمر هندي', 'خروب', 'دوم', 'كركديه', 'عناب', 'ليمون بالنعناع', 'موهيتو', 'كوكتيل', 'سموثي', 'ميلك شيك', 'شيك', 'فرابيه', 'بوزو', 'juice', 'smoothie', 'milkshake', 'shake', 'mojito', 'lemonade', 'frappe'],
  },
  {
    id: 'water',
    label: 'مياه معدنية',
    category: 'snacks',
    terms: ['ميه', 'مياه', 'مياه معدنيه', 'ماء', 'قاروره ميه', 'ازازه ميه', 'زجاجه ميه', 'عطشان', 'water', 'mineral water', 'bottled water'],
  },
  {
    id: 'coffee_tea',
    label: 'شاي وقهوة ومشروبات ساخنة',
    category: 'grocery',
    terms: ['شاي', 'شاى', 'شاي اخضر', 'شاي بلبن', 'قهوه', 'قهوة', 'بن', 'تركي', 'اسبريسو', 'نسكافيه', 'كابتشينو', 'لاتيه', 'موكا', 'ايس كوفي', 'ايس لاتيه', 'هوت شوكليت', 'كاكاو', 'سحلب', 'ينسون', 'يانسون', 'نعناع', 'قرفه', 'جنزبيل', 'حلبه', 'مغات', 'حاجه سخنه', 'tea', 'coffee', 'espresso', 'nescafe', 'cappuccino', 'latte', 'mocha', 'iced coffee', 'hot chocolate', 'matcha', 'ماتشا'],
  },

  // Sweets & Desserts (Oriental & Western)
  {
    id: 'oriental_sweets',
    label: 'حلويات شرقية',
    category: 'sweets',
    terms: ['حلويات', 'حلوي', 'حلو', 'تحليه', 'مسكر', 'شرقي', 'حلويات شرقيه', 'كنافه', 'كنافة', 'نابلسيه', 'بسبوسه', 'بسبوسة', 'هريسه', 'بقلاوه', 'بقلاوة', 'جلاش', 'قطايف', 'زلابيه', 'لقمه القاضي', 'عوامات', 'بلح الشام', 'صوابع زينب', 'رموش الست', 'مشبك', 'عش البلبل', 'ام علي', 'أم علي', 'ارز بلبن', 'رز بلبن', 'مهلبيه', 'عاشوراء', 'كريم كراميل', 'قشطوطه', 'تريليتشا', 'حجازيه', 'كحك', 'غريبه', 'بيتي فور', 'sweets', 'dessert', 'desserts', 'kunafa', 'konafa', 'knafeh', 'basbousa', 'baklava', 'om ali', 'rice pudding', 'qatayef', 'zalabia'],
  },
  {
    id: 'cakes_western_sweets',
    label: 'كيك وتورتة ودوناتس',
    category: 'sweets',
    terms: ['كيك', 'تورته', 'تورتة', 'جاتوه', 'كب كيك', 'تشيز كيك', 'ريد فيلفت', 'تيراميسو', 'مولتن كيك', 'براونيز', 'براوني', 'دونات', 'دوناتس', 'سينابون', 'كلير', 'اكلير', 'ميل فاي', 'تارت', 'ماكرون', 'بروفترول', 'كريب حلو', 'cake', 'birthday cake', 'cupcake', 'cheesecake', 'brownie', 'brownies', 'donut', 'donuts', 'doughnut', 'tiramisu', 'cinnabon', 'macaron', 'eclair', 'mille feuille', 'molten cake'],
  },
  {
    id: 'waffle_pancake',
    label: 'وافل وبان كيك',
    category: 'sweets',
    terms: ['وافل', 'وافيل', 'بان كيك', 'فطيره تفاح', 'وافل نوتيلا', 'وافل شوكولاته', 'waffle', 'waffles', 'pancake', 'pancakes', 'apple pie'],
  },
  {
    id: 'ice_cream',
    label: 'آيس كريم وجيلاتو',
    category: 'sweets',
    terms: ['ايس كريم', 'آيس كريم', 'ايسكريم', 'جيلاتو', 'بوظه', 'مثلجات', 'سوربيه', 'كونو', 'سانداي', 'فروزن يوجرت', 'ice cream', 'gelato', 'sorbet', 'sundae', 'frozen yogurt'],
  },
];

export interface BotCatalogReply {
  text: string;
  items: Array<{
    productId: string;
    name: string;
    icon: string;
    shopId: string;
    shopName: string;
    priceLabel: string;
    available: boolean;
    shopOpen: boolean;
  }>;
  links: Array<{
    label: string;
    href: string;
  }>;
}

const AVAILABILITY_TRIGGER_RE =
  /(موجود|متاح|متوفر|عندكم|عندكو|عندكوا|فيه\s|في\s+عندكم|بتبيعوا|بتبيعو|بتقدموا|الاقي|ألاقي|هاتلي|هاتلى|جيبلي|ابعتلي|ممكن\s+اطلب|عايز\s+اطلب|عاوز\s+اطلب|عايزين|عاوزين|محتاج\s|محتاجه\s|عايز\s|عاوز\s|نفس[يى]\s+في|مشتهي|حاج[ةه]\s+حلو[ةه]|حاج[ةه]\s+ساقع[ةه]|حاج[ةه]\s+سخن[ةه]|do you have|available|order)/i;

const GENERIC_CATEGORY_LABELS: Record<CategoryId, string> = {
  food: 'أكل جاهز ومطاعم',
  snacks: 'شيبسي ومقرمشات ومشروبات',
  grocery: 'مواد غذائية وبقالة',
  sweets: 'حلويات ومخبوزات',
};

function toCatalogItem(product: Product, shop: Shop) {
  const dp = getProductDisplayPrice(product);
  return {
    productId: product.id,
    name: product.name,
    icon: product.icon || '🍽️',
    shopId: shop.id,
    shopName: shop.name,
    priceLabel: dp.isStartingFrom ? `يبدأ من ${dp.price} ج.م` : `${dp.price} ج.م`,
    available: product.available,
    shopOpen: shop.open,
  };
}

function expandTermsForQuery(normQuery: string): {
  matchedConcepts: FoodConcept[];
  searchTokens: Set<string>;
} {
  const tokens = normQuery
    .split(' ')
    .filter((w) => w.length >= 2)
    .map(stripArabicArticle);

  const matchedConcepts: FoodConcept[] = [];
  const seenConcepts = new Set<string>();
  const searchTokens = new Set<string>(tokens);

  for (const concept of WORLD_FOOD_CONCEPTS) {
    const normTerms = concept.terms.map((t) => normalizeBotText(t));
    let hit = false;

    for (const term of normTerms) {
      if (!term) continue;
      if (normQuery === term) {
        hit = true;
        break;
      }
      if (term.includes(' ')) {
        if (normQuery.includes(term)) {
          hit = true;
          break;
        }
      } else {
        const cleanTerm = stripArabicArticle(term);
        if (
          tokens.includes(cleanTerm) ||
          (cleanTerm.length >= 4 && normQuery.includes(cleanTerm)) ||
          (cleanTerm.length >= 4 && tokens.some((tok) => isFuzzyWordMatch(tok, cleanTerm)))
        ) {
          hit = true;
          break;
        }
      }
    }

    if (hit && !seenConcepts.has(concept.id)) {
      seenConcepts.add(concept.id);
      matchedConcepts.push(concept);
      for (const term of normTerms) {
        for (const w of term.split(' ')) {
          const cleanW = stripArabicArticle(w);
          if (cleanW.length >= 2) searchTokens.add(cleanW);
        }
      }
    }
  }

  return { matchedConcepts, searchTokens };
}

function productMatches(
  product: Product,
  shop: Shop,
  normQuery: string,
  searchTokens: Set<string>,
  rawQueryTokens: string[]
): number {
  const normName = normalizeBotText(product.name);
  const normSub = normalizeBotText(product.sub || '');
  const normDesc = normalizeBotText(product.desc || '');
  const normShop = normalizeBotText(shop.name);
  const combined = `${normName} ${normSub} ${normDesc} ${normShop}`;
  const combinedWords = combined.split(' ').map(stripArabicArticle).filter(Boolean);
  const combinedWordSet = new Set(combinedWords);
  const nameWordList = normName.split(' ').map(stripArabicArticle).filter(Boolean);
  const subWordList = normSub.split(' ').map(stripArabicArticle).filter(Boolean);

  let score = 0;

  if (normQuery.length >= 3 && (normName.includes(normQuery) || normShop.includes(normQuery))) {
    score += 10;
  }

  for (const tok of rawQueryTokens) {
    if (tok.length < 3) continue;
    if (normName.includes(tok)) score += 4;
    else if (normSub.includes(tok)) score += 3;
    else if (normShop.includes(tok)) score += 2.5;
    else if (normDesc.includes(tok)) score += 1.5;
    else if (tok.length >= 4 && nameWordList.some((w) => isFuzzyWordMatch(w, tok))) score += 3;
  }

  for (const tok of searchTokens) {
    if (tok.length < 2) continue;
    if (combinedWordSet.has(tok)) {
      if (nameWordList.includes(tok)) score += 3;
      else if (subWordList.includes(tok)) score += 2.5;
      else score += 1.2;
    } else if (tok.length >= 4 && normName.includes(tok)) {
      score += 2;
    } else if (tok.length >= 5 && combinedWords.some((w) => isFuzzyWordMatch(w, tok))) {
      score += 1.4;
    }
  }

  return score;
}

/**
 * Handles Egyptian craving, recommendation, budget, browsing, meal-time, and open-shops
 * questions using the REAL live catalog and shops!
 */
export function buildSuggestionReply(
  rawQuery: string,
  products: Product[],
  shops: Shop[]
): BotCatalogReply | null {
  const n = normalizeBotText(rawQuery);
  if (n.length < 2) return null;

  const shopById = new Map(shops.map((s) => [s.id, s]));
  const liveEntries = products
    .map((product) => {
      const shop = shopById.get(product.shopId);
      return shop ? { product, shop } : null;
    })
    .filter((x): x is { product: Product; shop: Shop } => Boolean(x && x.shop.open && x.product.available));

  // 1. Cheapest / budget options
  if (/(ارخص|رخيص|علي قد الايد|على قد الايد|في حدود|بسيط|سعر كويس|اسعار كويسه|اقل سعر)/i.test(n)) {
    const budget = liveEntries
      .map((entry) => ({ ...entry, price: getProductDisplayPrice(entry.product).price }))
      .filter((entry) => entry.price > 0)
      .sort((a, b) => a.price - b.price)
      .slice(0, 5);
    if (budget.length > 0) {
      return {
        text: 'من عينيا! دي أقل الأسعار المتاحة للطلب دلوقتي في المحلات المفتوحة:',
        items: budget.map((b) => toCatalogItem(b.product, b.shop)),
        links: [{ label: 'تصفح كل الأصناف', href: '#/search/' }],
      };
    }
  }

  // 2. Top-rated / best shops
  if (/(احسن محل|افضل محل|اعلي تقييم|اعلى تقييم|احلي مطعم|احلى مطعم|مشهور|اكتر مبيعا|أكتر مبيعا|الاكثر طلبا)/i.test(n)) {
    const getRating = (s: Shop) => (s.ratingCount > 0 ? s.ratingSum / s.ratingCount : 0);
    const topShops = [...shops]
      .sort((a, b) => {
        if (a.open !== b.open) return a.open ? -1 : 1;
        return getRating(b) - getRating(a);
      })
      .slice(0, 4);
    if (topShops.length > 0) {
      return {
        text: 'أحسن وأعلى المحلات تقييماً عندنا دلوقتي:',
        items: [],
        links: topShops.map((s) => {
          const avg = getRating(s);
          return {
            label: `${s.icon} ${s.name}${avg > 0 ? ` (${avg.toFixed(1)}⭐)` : ''}${s.open ? '' : ' · مغلق'}`,
            href: `#/shop/${s.id}`,
          };
        }),
      };
    }
  }

  // 3. Sweet cravings in Egyptian
  if (/(عايز حاجه حلوه|عاوز حاجه حلوه|نفسي في حاجه حلوه|نفسي احلي|عايز احلي|عاوز احلي|حاجه مسكره|تحليه)/i.test(n)) {
    const sweets = liveEntries.filter((e) => e.shop.cat === 'sweets').slice(0, 5);
    return {
      text: sweets.length > 0
        ? 'لو نفسك تحلّي، دي أحلى الحلويات المتاحة للطلب حالاً:'
        : 'ممكن تتصفح قسم الحلويات وتشوف كل المتاح دلوقتي:',
      items: sweets.map((e) => toCatalogItem(e.product, e.shop)),
      links: [{ label: 'افتح قسم الحلويات', href: '#/cat/sweets' }],
    };
  }

  // 4. Cold drink / thirsty cravings in Egyptian
  if (/(عطشان|عايز حاجه ساقعه|عاوز حاجه ساقعه|اشرب ايه|مشروب ساقع|عايز اشرب|عاوز اشرب)/i.test(n)) {
    const drinks = liveEntries
      .filter((e) => e.shop.cat === 'snacks' || /(عصير|بيبسي|كولا|شيك|مياه|سفن|فانتا|موهيتو|ليمون)/.test(e.product.name))
      .slice(0, 5);
    return {
      text: drinks.length > 0
        ? 'تحت أمرك! دي مشروبات وسناكس ساقعة متاحة دلوقتي:'
        : 'تقدر تدخل قسم السناكس والمشروبات وتختار اللي يبرد على قلبك:',
      items: drinks.map((e) => toCatalogItem(e.product, e.shop)),
      links: [{ label: 'قسم المشروبات والسناكس', href: '#/cat/snacks' }],
    };
  }

  // 5. Hunger / general recommendation / meal-time in Egyptian
  if (
    /(جعان|جوعان|هموت من الجوع|مش عارف اكل ايه|مش عارف اطلب ايه|اقترحلي|اقترح عليا|رشحلي|ايه الحلو عندكم|ايه احلي حاجه|ايه احلى حاجه|عايز اكل|عاوز اكل|نفسي في اكله|هتغدي ايه|هتغدى ايه|هتعشي ايه|هتعشى ايه|عايز اتغدي|عايز اتعشي|عايز افطر|عايز سحور|اكل خفيف|ايه العشاء|ايه الغدا|ايه الفطار)/i.test(
      n
    )
  ) {
    const foodItems = liveEntries.filter((e) => e.shop.cat === 'food').slice(0, 5);
    const pool = foodItems.length > 0 ? foodItems : liveEntries.slice(0, 5);
    if (pool.length > 0) {
      return {
        text: 'ولا تحتار! دي شوية اختيارات حلوة ومتاحة تطلبها حالاً:',
        items: pool.map((e) => toCatalogItem(e.product, e.shop)),
        links: [
          { label: 'كل المطاعم والأكل', href: '#/cat/food' },
          { label: 'حلويات ومخبوزات', href: '#/cat/sweets' },
          { label: 'سناكس ومشروبات', href: '#/cat/snacks' },
        ],
      };
    }
  }

  // 6. General menu / what shops are open / browse everything
  if (
    /(عندكم ايه|عندكو ايه|موجود ايه|بتبيعوا ايه|بتبيعو ايه|ايه المحلات|كل المحلات|المحلات المفتوحه|المنيو|المينيو|كل الاقسام|ايه الاقسام|الاصناف الموجوده|عايز اتفرج|وريني المنيو|ابعتلي المنيو|ابعت المنيو)/i.test(
      n
    )
  ) {
    const openShops = shops.filter((s) => s.open).slice(0, 4);
    const listText =
      openShops.length > 0
        ? `أهلاً بيك! عندنا ${openShops.length === 1 ? 'محل مفتوح' : `${shops.filter((s) => s.open).length} محلات مفتوحة`} دلوقتي عبر أقسام: الأكل الجاهز، السناكس والمشروبات، المواد الغذائية، والحلويات. تقدر تختار من هنا:`
        : 'أهلاً بيك! تقدر تتصفح كل أقسام سريع ماركت من هنا، وهتلاقي المنيو والأسعار واضحة:';
    return {
      text: listText,
      items: [],
      links: [
        { label: 'أكل جاهز ومطاعم', href: '#/cat/food' },
        { label: 'سناكس ومشروبات', href: '#/cat/snacks' },
        { label: 'مواد غذائية', href: '#/cat/grocery' },
        { label: 'حلويات ومخبوزات', href: '#/cat/sweets' },
        ...openShops.slice(0, 2).map((s) => ({
          label: `${s.icon} ${s.name}`,
          href: `#/shop/${s.id}`,
        })),
      ],
    };
  }

  return null;
}

/**
 * Checks the user's message against the real live catalog (products + shops + categories)
 * using comprehensive world-food synonyms and Egyptian/Levantine/Gulf/English aliases.
 * Returns null if the query doesn't look like a food/product/shop inquiry.
 */
export function buildCatalogFoodReply(
  rawQuery: string,
  products: Product[],
  shops: Shop[]
): BotCatalogReply | null {
  const normQuery = normalizeBotText(rawQuery);
  if (normQuery.length < 2) return null;

  const stop = new Set([
    'هل', 'في', 'فيه', 'عندكم', 'عندكو', 'عندكوا', 'موجود', 'موجوده', 'متاح', 'متاحه',
    'متوفر', 'متوفره', 'بتبيعوا', 'بتبيعو', 'بتقدموا', 'عايز', 'عاوز', 'عايزين', 'عاوزين',
    'اريد', 'محتاج', 'محتاجه', 'ممكن', 'اطلب', 'هاتلي', 'هات', 'جيبلي', 'ابعتلي', 'الاقي',
    'ولا', 'لا', 'مش', 'عند', 'من', 'علي', 'على', 'الي', 'إلى', 'عن', 'مع', 'او', 'ده', 'دي',
    'ايه', 'إيه', 'لو', 'سمحت', 'بعد', 'اذنك', 'انا', 'احنا', 'انتم', 'انتو', 'حاجات', 'اكل',
    'اكله', 'طعام', 'منتج', 'صنف', 'محل', 'مطعم', 'سعر', 'بكام', 'كم', 'يا', 'باشا', 'غالي',
    'فندم', 'عم', 'معلم', 'صاحبي', 'حبيبي', 'دلوقتي', 'حالا', 'have', 'do', 'you', 'is',
    'there', 'any', 'want', 'order', 'available', 'price',
  ]);

  const rawQueryTokens = normQuery
    .split(' ')
    .map(stripArabicArticle)
    .filter((w) => w.length >= 2 && !stop.has(w));

  const { matchedConcepts, searchTokens } = expandTermsForQuery(normQuery);
  const hasFoodConcept = matchedConcepts.length > 0;
  const asksAvailability = AVAILABILITY_TRIGGER_RE.test(rawQuery);

  const shopById = new Map(shops.map((s) => [s.id, s]));

  // Score every real product in the live database
  const scoredProducts: Array<{ product: Product; shop: Shop; score: number }> = [];
  for (const product of products) {
    const shop = shopById.get(product.shopId);
    if (!shop) continue;
    const score = productMatches(product, shop, normQuery, searchTokens, rawQueryTokens);
    if (score >= 2.5) {
      scoredProducts.push({ product, shop, score });
    }
  }

  // Sort: open & available first, then score
  scoredProducts.sort((a, b) => {
    const aLive = a.shop.open && a.product.available ? 1 : 0;
    const bLive = b.shop.open && b.product.available ? 1 : 0;
    if (aLive !== bLive) return bLive - aLive;
    return b.score - a.score;
  });

  // Match shops directly by name or category terms
  const matchedShops = shops.filter((s) => {
    const ns = normalizeBotText(`${s.name} ${s.desc}`);
    if (rawQueryTokens.some((t) => t.length >= 3 && ns.includes(t))) return true;
    return matchedConcepts.some((c) => c.terms.some((t) => ns.includes(normalizeBotText(t))));
  });

  if (!hasFoodConcept && scoredProducts.length === 0 && matchedShops.length === 0) {
    if (asksAvailability && rawQueryTokens.length > 0) {
      const asked = rawQueryTokens.slice(0, 3).join(' ');
      return {
        text: `دوّرتلك على «${asked}» في المنيو الحالي، بس بصراحة مش ظاهر كصنف متاح دلوقتي عند المحلات المسجلة. تقدر تبص على الأقسام الموجودة تحت، أو لو محتاج مساعدة أكتر كلم الدعم الفني:`,
        items: [],
        links: [
          { label: 'أكل جاهز ومطاعم', href: '#/cat/food' },
          { label: 'سناكس ومشروبات', href: '#/cat/snacks' },
          { label: 'مواد غذائية', href: '#/cat/grocery' },
          { label: 'حلويات', href: '#/cat/sweets' },
        ],
      };
    }
    return null;
  }

  // Case 1: Real matching products found!
  if (scoredProducts.length > 0) {
    const top = scoredProducts.slice(0, 5);
    const liveCount = scoredProducts.filter((x) => x.shop.open && x.product.available).length;
    const conceptTitle = matchedConcepts[0]?.label || rawQueryTokens.slice(0, 2).join(' ') || 'طلبك';

    const items = top.map(({ product, shop }) => toCatalogItem(product, shop));

    const uniqueShops = Array.from(new Map(top.map((t) => [t.shop.id, t.shop])).values()).slice(0, 3);
    const links = uniqueShops.map((s) => ({
      label: `افتح ${s.name}${s.open ? '' : ' (مغلق)'}`,
      href: `#/shop/${s.id}`,
    }));

    const text =
      liveCount > 0
        ? `أيوه موجود عندنا! 🎉 لقيتلك ${scoredProducts.length} ${scoredProducts.length === 1 ? 'صنف' : 'أصناف'} لـ «${conceptTitle}» (${liveCount} متاح للطلب حالاً):`
        : `لقيتلك «${conceptTitle}» عندنا في المنيو، بس حالياً خلص أو المحل مغلق دلوقتي. دي أقرب الأصناف المسجلة:`;

    return { text, items, links };
  }

  // Case 2: Matching shop(s) found
  if (matchedShops.length > 0) {
    const topShops = matchedShops.slice(0, 3);
    return {
      text: `أيوه! عندنا محلات مرتبطة باللي بتدور عليه، وتقدر تطلب منها دلوقتي:`,
      items: [],
      links: topShops.map((s) => ({
        label: `${s.icon} ${s.name}${s.open ? '' : ' (مغلق)'}`,
        href: `#/shop/${s.id}`,
      })),
    };
  }

  // Case 3: Known world food dish in our dictionary, NOT currently stocked in any shop
  const primary = matchedConcepts[0];
  const cat = primary.category || 'food';
  const catLabel = GENERIC_CATEGORY_LABELS[cat];
  const alternativeShops = shops.filter((s) => s.cat === cat && s.open).slice(0, 3);

  return {
    text: `فاهم طلبك كويس! «${primary.label}» للأسف مش مضاف حالياً في منيو المحلات المفتوحة دلوقتي. بس تقدر تشوف أقرب البدائل الموجودة في قسم «${catLabel}» من هنا:`,
    items: [],
    links: [
      { label: `تصفح ${catLabel}`, href: `#/cat/${cat}` },
      ...alternativeShops.map((s) => ({
        label: `${s.icon} ${s.name}`,
        href: `#/shop/${s.id}`,
      })),
    ],
  };
}

/**
 * Handles polite Egyptian Arabic greetings, small talk, compliments, identity questions,
 * farewells, and customer frustration empathetically.
 */
export function buildSmallTalkReply(
  rawQuery: string,
  storeName = 'سريع ماركت',
  supportPhone = ''
): BotSmallTalkReply | null {
  const n = normalizeBotText(rawQuery);
  if (!n) return null;

  const words = n.split(' ');

  // 1. Greetings (Egyptian & Arabic & English)
  if (
    /^(سلام|السلام عليكم|السلامو عليكم|سلامو عليكو|سلام عليكم|اهلا|أهلا|يا هلا|هلا والله|مرحبا|هاي|هلو|hi|hello|hey|ازيك|ازيكم|ازي حضرتك|عامل ايه|عاملين ايه|ايه الاخبار|اخبارك ايه|صباح الخير|صباح الفل|صباح النور|صباح الورد|صباح العسل|مساء الخير|مساء الفل|مساء النور|مساء الورد|مساء العسل|منور|منورين|اهلين|ازي الحال)(\s|$)/.test(
      n
    ) &&
    words.length <= 6
  ) {
    if (/صباح/.test(n)) {
      return {
        text: `صباح الخير! ☀️ محتاج مساعدة في إيه النهارده؟`,
      };
    }
    if (/مساء/.test(n)) {
      return {
        text: `مساء الخير! 🌙 محتاج مساعدة في إيه النهارده؟`,
      };
    }
    if (/(ازيك|عامل ايه|اخبارك|ازي الحال)/.test(n)) {
      return {
        text: `الحمد لله تمام! قولي محتاج تسأل عن إيه؟`,
      };
    }
    return {
      text: `أهلاً بيك في ${storeName}! 😊 قولي محتاج إيه وأنا تحت أمرك.`,
    };
  }

  // 2. Identity & capabilities
  if (
    /(انت مين|مين انت|اسمك ايه|انت روبوت|انت بوت|انت انسان|انسان ولا بوت|بتعمل ايه|بتفهم مصري|بتفهم عربي|تقدر تساعدني|ازاي تساعدني|بتعرف تعمل ايه|مين معايا|اكلم مين|كلمني مصري)/i.test(
      n
    )
  ) {
    return {
      text: `أنا مساعد ${storeName}. قولي بتدور على إيه أو محتاج مساعدة في طلبك وهرد عليك على طول.`,
    };
  }

  // 3. Frustration / upset / angry customer — calm empathy + real support phone!
  if (
    /(زهقت|اتخنقت|قرفان|زعلان|مضايق|مش فاهمني|انت مش فاهم|رد عدل|ده شغل ده|ايه القرف|وحش اوي|سيئ|بطئ اوي|خدمه وحشه|مش عاجبني|اتاخرتوا اوي|فين الناس|محدش بيرد|حرام عليكم|انا متعصب|نرفزتني)/i.test(
      n
    )
  ) {
    return {
      text: supportPhone
        ? `معلش لو في أي حاجة ضايقتك 🙏 تقدر تكلم الدعم الفني مباشرة على الرقم: ${supportPhone} وهيتابعوا معاك فوراً، أو افتح تذكرة من قسم الشكاوى.`
        : `معلش لو في أي حاجة ضايقتك 🙏 تقدر تبعتلنا مشكلتك من قسم الشكاوى والدعم الفني وهنتابعها معاك فوراً.`,
      escalate: true,
    };
  }

  // 4. Thanks & compliments
  if (
    /(شكرا|متشكر|تسلم|تسلم ايدك|ربنا يخليك|ربنا يكرمك|ربنا يباركلك|جزاك الله|كتر خيرك|الله يخليك|يعطيك العافيه|ميرسي|الف شكر|انت جامد|برافو|شاطر|زي الفل|ميه ميه|100 100|عسل|عظمه|فنان|حبيبي|يا كبير|يا ملك|thanks|thank you)/i.test(
      n
    ) &&
    words.length <= 7
  ) {
    return {
      text: `العفو، تحت أمرك دايماً! 🧡 لو احتجت أي حاجة تانية اسألني.`,
    };
  }

  // 5. Farewells
  if (/^(باي|مع السلامه|سلامو|goodbye|bye|تصبح علي خير|تصبحو علي خير|اشوفك بعدين|في امان الله)(\s|$)/.test(n)) {
    return {
      text: `مع السلامة! مستنيينك في ${storeName} في أي وقت. 👋`,
    };
  }

  // 6. Polite confirmations / short fillers
  if (/^(تمام|ماشي|ماشي يا عم|تمام التمام|اوكي|اوك|ok|okay|حاضر|فهمت|قشطه|حلو اوي|جميل|كويس|ممتاز|مفيش مشكله|ولا يهمك|خلاص|خلاص تمام|ايوه|ايوا|اه|طيب|يعني)$/.test(n)) {
    return {
      text: 'تمام! لو احتجت أي حاجة اكتبلي في أي وقت. 😊',
    };
  }

  // 7. Polite "No / something else"
  if (/^(لا|لا شكرا|مش ده|حاجه تانيه|غيره|لا مش عايز|خلاص مش محتاج)$/.test(n)) {
    return {
      text: 'ولا يهمك! اكتبلي السؤال أو الصنف اللي محتاجه وأنا أساعدك.',
    };
  }

  return null;
}

/**
 * Generates the fallback response when the bot exhausts all checks — always pointing to supportPhone.
 */
export function buildEscalationFallbackText(supportPhone: string, reason = 'unmatched'): string {
  if (reason === 'no_order') {
    return supportPhone
      ? `ما لقيتش طلب مطابق للبيانات دي في حسابك. راجع رقم الفاتورة والاسم ورقم التليفون، أو كلم الدعم الفني على الرقم: ${supportPhone}`
      : 'ما لقيتش طلب مطابق للبيانات دي في حسابك. راجع رقم الفاتورة والاسم ورقم التليفون، أو افتح تذكرة دعم فني.';
  }
  if (reason === 'human') {
    return supportPhone
      ? `تقدر تكلم الدعم الفني مباشرة على الرقم: ${supportPhone} أو افتح تذكرة من زر الدعم تحت.`
      : 'تقدر تبعت رسالة لفريق الدعم الفني والشكاوى من الزر تحت وهيردوا عليك في أسرع وقت.';
  }
  return supportPhone
    ? `معلش، ما قدرتش أوصل لإجابة دقيقة لسؤالك. تواصل مع الدعم الفني مباشرة على الرقم: ${supportPhone} أو افتح تذكرة من تحت وهيساعدوك فوراً.`
    : 'معلش، ما قدرتش أوصل لإجابة دقيقة لسؤالك. تقدر تفتح تذكرة مباشرة لفريق الدعم الفني والشكاوى من الزر تحت.';
}
