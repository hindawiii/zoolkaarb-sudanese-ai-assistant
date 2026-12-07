import BackButton from "@/components/BackButton";
import { Upload, Download, Loader2, RotateCcw, Share2, Sparkles, Shirt, Crown, Glasses, Wand2, Check, Eye, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useUser } from "@/store/userStore";
import { consumeUse, getRemaining, grantAdReward } from "@/lib/studioQuota";
import { useRasmaSignature } from "@/hooks/useRasmaSignature";
import SignatureControls from "@/components/studio/SignatureControls";
import { optimizeStudioImage, SINGLE_IMAGE_MAX_DIM } from "@/lib/imageOptimize";
import { invokePhotoEdit } from "@/lib/invokePhotoEdit";
import RewardedAdModal from "@/components/studio/RewardedAdModal";
import QuotaBadge from "@/components/studio/QuotaBadge";
import EditPromptControls from "@/components/studio/EditPromptControls";
import { defaultEditOptions, type EditOptions } from "../../supabase/functions/photo-edit/promptMatrix";

const TOOL_ID = "clothes-changer" as const;

type CategoryId = "casual" | "heritage" | "formal" | "sport";
type Gender = "male" | "female";


const CATEGORIES: { id: CategoryId; labelAr: string; labelEn: string; emoji: string; tone: string }[] = [
  { id: "casual", labelAr: "كاجوال", labelEn: "Casual", emoji: "👕", tone: "from-sky-500/20 to-indigo-500/10" },
  { id: "heritage", labelAr: "تراثي", labelEn: "Heritage", emoji: "🕌", tone: "from-amber-500/25 to-yellow-500/10" },
  { id: "formal", labelAr: "رسمي", labelEn: "Formal", emoji: "🤵", tone: "from-slate-500/20 to-neutral-500/10" },
  { id: "sport", labelAr: "رياضي وبجامات", labelEn: "Sport & PJs", emoji: "🏃", tone: "from-emerald-500/20 to-teal-500/10" },
];

const HERITAGE_OPTIONS = [
  { id: "galabiya", labelAr: "جلابية بيضاء بسيطة", labelEn: "Simple White Galabiya", emoji: "👘" },
  { id: "galabiya-imma", labelAr: "جلابية بعمة", labelEn: "Galabiya + Imma", emoji: "👳🏽" },
  { id: "galabiya-imma-shawl-cane", labelAr: "جلابية وعمة وشال وعجاز", labelEn: "Galabiya + Imma + Shawl + Cane", emoji: "🪄" },
  { id: "galabiya-imma-shawl-cane-markoub", labelAr: "+ مركوب", labelEn: "+ Markoub shoes", emoji: "👞" },
  { id: "ansar", labelAr: "جلابية أنصارية", labelEn: "Ansar-style Galabiya", emoji: "🏳️" },
  // New premium heritage designs
  { id: "arban-blue", labelAr: "جلابية أرباب زرقاء", labelEn: "Arban Blue Jalabiya", emoji: "🔵" },
  { id: "emirati-white-cane", labelAr: "ثوب إماراتي بعصا", labelEn: "Emirati Thobe + Cane", emoji: "🪄" },
  { id: "sheikh-gold-embroidered", labelAr: "جلابية شيخ مطرزة ذهبي", labelEn: "Sheikh Gold-Embroidered", emoji: "👑" },
  { id: "sino-black-gold-shawl", labelAr: "جلابية بشال أسود وذهبي", labelEn: "Sino Black-Gold Shawl", emoji: "🖤" },
  { id: "dark-embroidered-jalabiya", labelAr: "جلابية داكنة مطرزة", labelEn: "Dark Embroidered Jalabiya", emoji: "🟫" },
  { id: "purple-thobe-turban", labelAr: "ثوب بنفسجي بعمامة", labelEn: "Purple Thobe + Turban", emoji: "🟣" },
  { id: "black-thobe-white-turban", labelAr: "ثوب أسود بعمامة بيضاء", labelEn: "Black Thobe + White Turban", emoji: "⚫" },
] as const;

const FORMAL_OPTIONS = [
  { id: "classic", labelAr: "بدلة كلاسيك", labelEn: "Classic suit", emoji: "🤵" },
  { id: "blazer", labelAr: "بليزر", labelEn: "Blazer + chinos", emoji: "🧥" },
  { id: "wedding", labelAr: "بدلة عرس", labelEn: "Wedding suit", emoji: "💍" },
  { id: "navy-slim-suit", labelAr: "بدلة كحلي سليم", labelEn: "Navy slim suit", emoji: "🔷" },
  { id: "charcoal-modern-suit", labelAr: "بدلة رمادي داكن", labelEn: "Charcoal modern", emoji: "⬛" },
  { id: "olive-green-suit", labelAr: "بدلة زيتي أنيقة", labelEn: "Olive green suit", emoji: "🟢" },
  { id: "ivory-summer-suit", labelAr: "بدلة صيفي أوف وايت", labelEn: "Ivory summer suit", emoji: "🤍" },
  { id: "double-breasted-navy", labelAr: "دبل بريستد كحلي", labelEn: "Double-breasted navy", emoji: "🧭" },
  { id: "double-breasted-black", labelAr: "دبل بريستد أسود", labelEn: "Double-breasted black", emoji: "🖤" },
  { id: "cream-blazer-turtleneck", labelAr: "بليزر كريمي وتيرتل", labelEn: "Cream blazer + turtleneck", emoji: "🧶" },
  { id: "overcoat-suit", labelAr: "بالطو فوق البدلة", labelEn: "Overcoat over suit", emoji: "🧥" },
  { id: "grey-suit-turtleneck", labelAr: "بدلة رمادي بتيرتل", labelEn: "Grey suit + turtleneck", emoji: "🩶" },
  { id: "light-blue-suit", labelAr: "بدلة سماوي فاتح", labelEn: "Light-blue suit", emoji: "🔵" },
] as const;

const CASUAL_OPTIONS = [
  // Shirt & Pant combo collection (from catalog reference)
  { id: "combo-skyblue-black", labelAr: "قميص سماوي وبنطلون أسود", labelEn: "Sky Blue shirt + Black pant", emoji: "💙" },
  { id: "combo-woodbrown-smokegray", labelAr: "قميص بني خشبي ورمادي دخاني", labelEn: "Wood Brown + Smoke Gray", emoji: "🟤" },
  { id: "combo-seagreen-bottlegreen", labelAr: "قميص أخضر بحري وبنطلون زجاجي", labelEn: "Light Sea Green + Bottle Green", emoji: "🟩" },
  { id: "combo-carbongray-khaki", labelAr: "قميص رمادي كربوني وكاكي فاتح", labelEn: "Carbon Gray + Light Khaki", emoji: "🩶" },
  { id: "combo-white-chocolate", labelAr: "قميص أبيض وبنطلون شوكولاتة", labelEn: "White + Chocolate Brown", emoji: "🤍" },
  { id: "combo-icegray-steelgray", labelAr: "قميص رمادي ثلجي وستيل", labelEn: "Ice Gray + Steel Gray", emoji: "🌫️" },
  { id: "combo-mauve-cobalt", labelAr: "قميص موف وبنطلون كوبالت", labelEn: "Dusty Mauve + Cobalt Blue", emoji: "🪻" },
  { id: "tshirt-jeans", labelAr: "تي شيرت وجينز", labelEn: "T-shirt & jeans", emoji: "👖" },
  { id: "hoodie", labelAr: "هودي ستريت", labelEn: "Streetwear hoodie", emoji: "🧢" },
  { id: "polo", labelAr: "بولو وشورت", labelEn: "Polo & shorts", emoji: "🩳" },
  { id: "denim-jacket", labelAr: "جاكيت جينز", labelEn: "Denim jacket", emoji: "🧥" },
  { id: "black-overshirt-set", labelAr: "أوفر شيرت أسود", labelEn: "Black overshirt set", emoji: "🖤" },
  { id: "brown-overshirt-beige", labelAr: "أوفر شيرت بني وبيج", labelEn: "Brown overshirt + beige", emoji: "🟤" },
  { id: "navy-overshirt-cream", labelAr: "أوفر شيرت كحلي وكريمي", labelEn: "Navy overshirt + cream", emoji: "🔷" },
  { id: "charcoal-overshirt-black", labelAr: "أوفر شيرت رمادي وأسود", labelEn: "Charcoal overshirt", emoji: "🩶" },
  { id: "grey-bomber-black", labelAr: "بومبر رمادي وجينز أسود", labelEn: "Grey bomber + black", emoji: "🧥" },
  { id: "camel-jacket-turtleneck", labelAr: "جاكيت جملي وتيرتل", labelEn: "Camel jacket + turtleneck", emoji: "🐫" },
] as const;



const SPORT_OPTIONS = [
  { id: "tracksuit-grey-black", labelAr: "تراك سوت رمادي وأسود", labelEn: "Grey & black tracksuit", emoji: "🎽" },
  { id: "tracksuit-dragon-navy", labelAr: "طقم دراغون كحلي", labelEn: "Dragon navy set", emoji: "🐉" },
  { id: "tracksuit-dragon-brown", labelAr: "طقم دراغون بني", labelEn: "Dragon brown set", emoji: "🟤" },
  { id: "tracksuit-adidas-white", labelAr: "تراك سوت أبيض بخطوط", labelEn: "White striped tracksuit", emoji: "⚪" },
  { id: "hoodie-dragon-black", labelAr: "هودي تنين أسود", labelEn: "Black dragon hoodie", emoji: "🖤" },
  { id: "hoodie-sakura-white", labelAr: "هودي ساكورا أبيض", labelEn: "White sakura hoodie", emoji: "🌸" },
  { id: "hoodie-berserk-white", labelAr: "هودي أنمي أبيض", labelEn: "White anime print hoodie", emoji: "⚔️" },
  { id: "hoodie-anime-black", labelAr: "هودي أنمي أسود", labelEn: "Black anime hoodie", emoji: "⚡" },
  { id: "hoodie-jujutsu-navy", labelAr: "هودي راجلن كحلي", labelEn: "Navy raglan hoodie", emoji: "🔷" },
  { id: "pajama-cotton-set", labelAr: "بجامة قطن مريحة", labelEn: "Cotton pajama set", emoji: "🌙" },
  { id: "pajama-silk-luxury", labelAr: "بجامة حرير فاخرة", labelEn: "Luxury silk pajamas", emoji: "🛌" },
  { id: "shorts-tank-gym", labelAr: "شورت وفانلة جيم", labelEn: "Gym shorts & tank", emoji: "💪" },
] as const;

const EYEWEAR = [
  { id: "none", labelAr: "بدون", labelEn: "None" },
  { id: "sunglasses-aviator", labelAr: "شمسية أفياتور", labelEn: "Aviator shades" },
  { id: "sunglasses-wayfarer", labelAr: "شمسية ويفرر", labelEn: "Wayfarer shades" },
  { id: "glasses-clear", labelAr: "نظارة طبية", labelEn: "Clear glasses" },
] as const;

const HEADWEAR = [
  { id: "none", labelAr: "بدون", labelEn: "None" },
  { id: "cap", labelAr: "كاب كاجوال", labelEn: "Casual cap" },
  { id: "taqiya", labelAr: "طاقية", labelEn: "Taqiya" },
  { id: "tarboush", labelAr: "طربوش", labelEn: "Tarboush" },
] as const;

const HEADWEAR_FEMALE = [
  { id: "none", labelAr: "بدون", labelEn: "None" },
  { id: "hijab", labelAr: "حجاب", labelEn: "Hijab" },
  { id: "tarha", labelAr: "طرحة", labelEn: "Tarha" },
  { id: "khimar", labelAr: "خمار", labelEn: "Khimar" },
  { id: "niqab", labelAr: "نقاب", labelEn: "Niqab" },
  { id: "tarha-sudani", labelAr: "طرحة سودانية", labelEn: "Sudanese Tarha" },
] as const;

const HERITAGE_OPTIONS_FEMALE = [
  { id: "w-thob-sudani-garmasees", labelAr: "ثوب سوداني قرمصيص", labelEn: "Sudanese Garmasees Thob", emoji: "🌺" },
  { id: "w-thob-chiffon-embroidered", labelAr: "ثوب شيفون مطرز", labelEn: "Embroidered chiffon Thob", emoji: "🪡" },
  { id: "w-thob-zaffa-bridal", labelAr: "ثوب زفة العروس", labelEn: "Bridal Zaffa Thob", emoji: "💐" },
  { id: "w-thob-white-classic", labelAr: "ثوب أبيض تقليدي", labelEn: "Classic white Thob", emoji: "🤍" },
  { id: "w-kaftan-moroccan", labelAr: "قفطان مغربي بالسفيفة", labelEn: "Moroccan Kaftan", emoji: "🧵" },
  { id: "w-takchita-belted", labelAr: "تكشيطة بحزام", labelEn: "Belted Takchita", emoji: "👑" },
  { id: "w-djellaba-hooded", labelAr: "جلابة مغربية بقُب", labelEn: "Hooded Djellaba", emoji: "🧥" },
  { id: "w-jabador-maghrebi", labelAr: "جبادور مغاربي", labelEn: "Maghrebi Jabador", emoji: "🌙" },
  { id: "w-melhfa-mauritanian", labelAr: "ملحفة موريتانية", labelEn: "Mauritanian Melhfa", emoji: "🏜️" },
  { id: "w-jebba-tunisian", labelAr: "جبة تونسية مطرزة", labelEn: "Tunisian Jebba", emoji: "✨" },
  { id: "w-karakou-algerian", labelAr: "كراكو جزائري", labelEn: "Algerian Karakou", emoji: "🪞" },
  { id: "w-abaya-black-embroidered", labelAr: "عباية سوداء مطرزة", labelEn: "Embroidered black Abaya", emoji: "🖤" },
  { id: "w-abaya-butterfly", labelAr: "عباية كِمّ فراشة", labelEn: "Butterfly Abaya", emoji: "🦋" },
  { id: "w-abaya-colored-cloche", labelAr: "عباية كلوش ملونة", labelEn: "Colored cloche Abaya", emoji: "🌸" },
  { id: "w-thob-nashal", labelAr: "ثوب النشل الخليجي", labelEn: "Thob Al-Nashal", emoji: "🪙" },
  { id: "w-daraa-emirati", labelAr: "درّاعة إماراتية", labelEn: "Emirati Daraa", emoji: "🌟" },
  { id: "w-jalabiya-egyptian", labelAr: "جلابية مصرية", labelEn: "Egyptian Jalabiya", emoji: "🌾" },
  { id: "w-thob-palestinian", labelAr: "ثوب فلسطيني مطرز", labelEn: "Palestinian Tatreez Thob", emoji: "🇵🇸" },
] as const;

const FORMAL_OPTIONS_FEMALE = [
  { id: "w-abaya-formal-plain", labelAr: "عباية رسمية سادة", labelEn: "Plain formal Abaya", emoji: "🖤" },
  { id: "w-abaya-blazer", labelAr: "عباية بليزر", labelEn: "Abaya blazer", emoji: "🧥" },
  { id: "w-blazer-wideleg-set", labelAr: "بليزر وبنطلون واسع", labelEn: "Blazer + wide-leg set", emoji: "🩶" },
  { id: "w-suit-maxi-skirt", labelAr: "بدلة بتنورة طويلة", labelEn: "Suit + maxi skirt", emoji: "👜" },
  { id: "w-navy-pleated-skirt-suit", labelAr: "بدلة كحلي بتنورة بليسيه", labelEn: "Navy pleated skirt suit", emoji: "🔷" },
  { id: "w-office-jilbab", labelAr: "جلباب مكتبي طويل", labelEn: "Office Jilbab", emoji: "🏢" },
  { id: "w-maxi-dress-modest", labelAr: "فستان ماكسي محتشم", labelEn: "Modest maxi dress", emoji: "👗" },
  { id: "w-evening-embroidered", labelAr: "فستان سهرة إسلامي مطرز", labelEn: "Embroidered evening gown", emoji: "💫" },
  { id: "w-modest-wedding-gown", labelAr: "فستان زفاف محتشم", labelEn: "Modest wedding gown", emoji: "💍" },
  { id: "w-kaftan-evening-belted", labelAr: "قفطان سهرة بحزام", labelEn: "Belted evening Kaftan", emoji: "👑" },
  { id: "w-chiffon-layered-gown", labelAr: "فستان شيفون بطبقات", labelEn: "Layered chiffon gown", emoji: "🕊️" },
  { id: "w-abaya-pearl-sleeves", labelAr: "عباية سوداء لؤلؤية", labelEn: "Pearl-sleeve Abaya", emoji: "🦪" },
  { id: "w-abaya-palm-silver", labelAr: "عباية تطريز نخيل فضي", labelEn: "Silver palm Abaya", emoji: "🌴" },
  { id: "w-abaya-floral-beige-wing", labelAr: "عباية أكمام جناحية بزهور", labelEn: "Floral wing Abaya", emoji: "🌼" },
  { id: "w-abaya-open-beige-white", labelAr: "عباية مفتوحة بيج", labelEn: "Open beige Abaya", emoji: "🥂" },
  { id: "w-abaya-open-rose-belted", labelAr: "عباية وردية بحزام", labelEn: "Belted rose Abaya", emoji: "🌷" },
  { id: "w-abaya-buttoned-camel", labelAr: "عباية بنية بأزرار", labelEn: "Buttoned camel Abaya", emoji: "🧴" },
  { id: "w-abaya-street-gulf", labelAr: "عباية ستريت خليجية", labelEn: "Gulf street Abaya", emoji: "🕶️" },
  { id: "w-abaya-jacquard-cape-mint", labelAr: "عباية كيب جاكار منت", labelEn: "Mint jacquard cape", emoji: "🌿" },
  { id: "w-abaya-sheer-sky-cloche", labelAr: "عباية كلوش سماوية", labelEn: "Sky cloche Abaya", emoji: "💙" },
  { id: "w-abaya-white-gold-band", labelAr: "عباية بيضاء بشريط ذهبي", labelEn: "White-gold band Abaya", emoji: "🤍" },
  { id: "w-abaya-ivory-open-black", labelAr: "عباية عاجية فوق أسود", labelEn: "Ivory over black", emoji: "🕯️" },
  { id: "w-abaya-white-dotted", labelAr: "عباية بيضاء منقطة", labelEn: "Dotted white Abaya", emoji: "⚫" },
  { id: "w-abaya-floral-cardigan", labelAr: "كارديجان مطرز زهور", labelEn: "Floral cardigan Abaya", emoji: "🌸" },
  { id: "w-jilbab-bat-sleeve", labelAr: "جلباب صلاة كم وطواط", labelEn: "Bat-sleeve Jilbab", emoji: "🕌" },
  { id: "w-abaya-2pc-ribbon-set", labelAr: "طقم عباية وطرحة", labelEn: "2-piece ribbon set", emoji: "🎀" },
  { id: "w-abaya-satin-bows", labelAr: "عباية ساتان بفيونكات", labelEn: "Satin bows Abaya", emoji: "🎗️" },
  { id: "w-abaya-pastel-plain", labelAr: "عباية سادة باستيل", labelEn: "Plain pastel Abaya", emoji: "🪶" },
  { id: "w-abaya-crepe-belted-pockets", labelAr: "عباية كريب بحزام وجيوب", labelEn: "Belted crepe Abaya", emoji: "👜" },
  { id: "w-abaya-satin-floral-emerald", labelAr: "عباية ساتان زمردية", labelEn: "Emerald satin Abaya", emoji: "💚" },
  { id: "w-jilbab-2pc-khimar", labelAr: "طقم خمار وفستان", labelEn: "2-piece Khimar set", emoji: "🧕🏽" },
] as const;

// ===== Collections: every category is organized into named professional collections =====
type CollectionDef = { id: string; titleAr: string; titleEn: string; emoji: string; ids: string[] };

const COLLECTIONS: Record<string, CollectionDef[]> = {
  casual: [
    { id: "c-combo", titleAr: "كومبو القميص والبنطلون", titleEn: "Shirt & Pant Combo", emoji: "👔", ids: ["combo-skyblue-black", "combo-woodbrown-smokegray", "combo-seagreen-bottlegreen", "combo-carbongray-khaki", "combo-white-chocolate", "combo-icegray-steelgray", "combo-mauve-cobalt"] },
    { id: "c-overshirt", titleAr: "تشكيلة الأوفر شيرت", titleEn: "Overshirt Collection", emoji: "🧥", ids: ["black-overshirt-set", "brown-overshirt-beige", "navy-overshirt-cream", "charcoal-overshirt-black"] },
    { id: "c-street", titleAr: "الستريت والهودي", titleEn: "Street & Hoodie", emoji: "🧢", ids: ["hoodie", "grey-bomber-black"] },
    { id: "c-jackets", titleAr: "الجاكيتات", titleEn: "Jackets", emoji: "🧷", ids: ["denim-jacket", "camel-jacket-turtleneck"] },
    { id: "c-basics", titleAr: "الأساسيات اليومية", titleEn: "Everyday Basics", emoji: "👕", ids: ["tshirt-jeans", "polo"] },
  ],
  sport: [
    { id: "s-tracksuit", titleAr: "تشكيلة التراك سوت", titleEn: "Tracksuit Collection", emoji: "🎽", ids: ["tracksuit-grey-black", "tracksuit-dragon-navy", "tracksuit-dragon-brown", "tracksuit-adidas-white"] },
    { id: "s-anime", titleAr: "هودي الأنمي", titleEn: "Anime Hoodies", emoji: "⚡", ids: ["hoodie-dragon-black", "hoodie-sakura-white", "hoodie-berserk-white", "hoodie-anime-black", "hoodie-jujutsu-navy"] },
    { id: "s-pajama", titleAr: "البجامات", titleEn: "Pajamas", emoji: "🌙", ids: ["pajama-cotton-set", "pajama-silk-luxury"] },
    { id: "s-gym", titleAr: "ملابس الجيم", titleEn: "Gym Wear", emoji: "💪", ids: ["shorts-tank-gym"] },
  ],
  "heritage-male": [
    { id: "hm-sudani", titleAr: "الجلابية السودانية", titleEn: "Sudanese Jalabiya", emoji: "🤍", ids: ["galabiya", "galabiya-imma", "galabiya-imma-shawl-cane", "galabiya-imma-shawl-cane-markoub", "ansar"] },
    { id: "hm-luxury", titleAr: "الجلاليب الفاخرة المطرزة", titleEn: "Luxury Embroidered", emoji: "👑", ids: ["sheikh-gold-embroidered", "sino-black-gold-shawl", "dark-embroidered-jalabiya", "arban-blue"] },
    { id: "hm-gulf", titleAr: "الأثواب الخليجية والعمائم", titleEn: "Gulf Thobes & Turbans", emoji: "🕌", ids: ["emirati-white-cane", "purple-thobe-turban", "black-thobe-white-turban"] },
  ],
  "heritage-female": [
    { id: "hf-sudani", titleAr: "الثوب السوداني", titleEn: "Sudanese Thob", emoji: "🌺", ids: ["w-thob-sudani-garmasees", "w-thob-chiffon-embroidered", "w-thob-zaffa-bridal", "w-thob-white-classic"] },
    { id: "hf-maghreb", titleAr: "الأزياء المغاربية", titleEn: "Maghrebi Fashion", emoji: "🧵", ids: ["w-kaftan-moroccan", "w-takchita-belted", "w-djellaba-hooded", "w-jabador-maghrebi", "w-jebba-tunisian", "w-karakou-algerian"] },
    { id: "hf-gulf", titleAr: "العبايات والأثواب الخليجية", titleEn: "Gulf Abayas & Thobes", emoji: "🖤", ids: ["w-abaya-black-embroidered", "w-abaya-butterfly", "w-abaya-colored-cloche", "w-thob-nashal", "w-daraa-emirati"] },
    { id: "hf-arab", titleAr: "أزياء عربية أخرى", titleEn: "Other Arab Heritage", emoji: "🌾", ids: ["w-melhfa-mauritanian", "w-jalabiya-egyptian", "w-thob-palestinian"] },
  ],
  "formal-male": [
    { id: "fm-classic", titleAr: "البدل الكلاسيك", titleEn: "Classic Suits", emoji: "🤵", ids: ["classic", "navy-slim-suit", "charcoal-modern-suit", "wedding"] },
    { id: "fm-double", titleAr: "الدبل بريستد", titleEn: "Double-breasted", emoji: "🧭", ids: ["double-breasted-navy", "double-breasted-black"] },
    { id: "fm-blazer", titleAr: "بليزر وتيرتل نك", titleEn: "Blazer & Turtleneck", emoji: "🧶", ids: ["blazer", "cream-blazer-turtleneck", "grey-suit-turtleneck", "overcoat-suit"] },
    { id: "fm-color", titleAr: "البدل الملوّنة والموسمية", titleEn: "Colored & Seasonal", emoji: "🎨", ids: ["olive-green-suit", "ivory-summer-suit", "light-blue-suit"] },
  ],
  "formal-female": [
    { id: "ff-daily", titleAr: "العبايات اليومية والرسمية", titleEn: "Daily & Formal Abayas", emoji: "🖤", ids: ["w-abaya-formal-plain", "w-abaya-blazer", "w-abaya-pastel-plain", "w-abaya-street-gulf"] },
    { id: "ff-luxury", titleAr: "العبايات الفاخرة المطرزة", titleEn: "Luxury Embroidered Abayas", emoji: "✨", ids: ["w-abaya-pearl-sleeves", "w-abaya-palm-silver", "w-abaya-floral-beige-wing", "w-abaya-satin-bows", "w-abaya-satin-floral-emerald", "w-abaya-white-gold-band", "w-abaya-jacquard-cape-mint", "w-abaya-sheer-sky-cloche", "w-abaya-white-dotted"] },
    { id: "ff-open", titleAr: "العبايات المفتوحة والكارديجان", titleEn: "Open Abayas & Cardigans", emoji: "🧥", ids: ["w-abaya-open-beige-white", "w-abaya-open-rose-belted", "w-abaya-buttoned-camel", "w-abaya-ivory-open-black", "w-abaya-floral-cardigan", "w-abaya-crepe-belted-pockets"] },
    { id: "ff-jilbab", titleAr: "أطقم الجلباب والخمار", titleEn: "Jilbab & Khimar Sets", emoji: "🧕🏽", ids: ["w-jilbab-bat-sleeve", "w-abaya-2pc-ribbon-set", "w-jilbab-2pc-khimar", "w-office-jilbab"] },
    { id: "ff-suits", titleAr: "البدل النسائية المحتشمة", titleEn: "Modest Women's Suits", emoji: "🏢", ids: ["w-blazer-wideleg-set", "w-suit-maxi-skirt", "w-navy-pleated-skirt-suit"] },
    { id: "ff-dress", titleAr: "الفساتين والقفاطين", titleEn: "Dresses & Kaftans", emoji: "👗", ids: ["w-maxi-dress-modest", "w-evening-embroidered", "w-modest-wedding-gown", "w-kaftan-evening-belted", "w-chiffon-layered-gown"] },
  ],
};


// Lightweight client-side pose-stub (Mediapipe-style placeholder). Returns pose hint string.
const detectPose = async (dataUrl: string): Promise<{ pose: string; hasFace: boolean }> => {
  try {
    const FD = (window as unknown as { FaceDetector?: new () => { detect: (img: HTMLImageElement) => Promise<unknown[]> } }).FaceDetector;
    if (FD) {
      const img = new Image();
      img.src = dataUrl;
      await new Promise((res) => (img.onload = res));
      const det = new FD();
      const faces = await det.detect(img);
      // Heuristic: portrait aspect → likely standing/sitting upright
      const aspect = img.width / img.height;
      const pose = aspect > 1.1 ? "leaning/sideways" : aspect < 0.85 ? "full-body upright" : "seated/upper-body";
      return { hasFace: faces.length > 0, pose };
    }
  } catch { /* ignore */ }
  return { hasFace: true, pose: "natural" };
};

const OutfitterStudio = () => {
  const navigate = useNavigate();
  const { language } = useUser();
  const isRtl = language === "ar";
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [image, setImage] = useState<string | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [pendingOutput, setPendingOutput] = useState<string | null>(null);
  const { signatureOptions, setSignatureOptions, signedOutput, signedPendingOutput, signatureError } = useRasmaSignature(output, pendingOutput);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [adOpen, setAdOpen] = useState(false);
  const [remaining, setRemaining] = useState(getRemaining(TOOL_ID));
  const [pose, setPose] = useState<string>("natural");
  const [aiCreditsExhausted, setAiCreditsExhausted] = useState(false);

  const [category, setCategory] = useState<CategoryId>("heritage");
  const [gender, setGender] = useState<Gender>("male");

  const [variant, setVariant] = useState<string>("galabiya-imma");
  const [eyewear, setEyewear] = useState<string>("none");
  const [headwear, setHeadwear] = useState<string>("none");
  const [mixMatch, setMixMatch] = useState(false);
  const [mixTarget, setMixTarget] = useState<string>("top");
  const [framing, setFraming] = useState<"full" | "half">("half");
  const [includeShoes, setIncludeShoes] = useState(false);
  const [includeCane, setIncludeCane] = useState(false);

  // Outfit preview (garment-only swatch + applied-on-user try-on)
  const [previewFor, setPreviewFor] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<"garment" | "onme">("garment");
  const [swatchCache, setSwatchCache] = useState<Record<string, string>>({});
  const [tryOnCache, setTryOnCache] = useState<Record<string, string>>({});
  const [previewLoading, setPreviewLoading] = useState(false);
  const [openCollection, setOpenCollection] = useState<string | null>(null);
  const [editOptions, setEditOptions] = useState<EditOptions>(defaultEditOptions("outfit"));


  useEffect(() => { setRemaining(getRemaining(TOOL_ID)); }, []);

  // sync default variant per category + gender
  useEffect(() => {
    const female = gender === "female";
    if (category === "heritage") setVariant(female ? "w-thob-sudani-garmasees" : "galabiya-imma");
    if (category === "formal") setVariant(female ? "w-abaya-formal-plain" : "classic");
    if (category === "casual") setVariant("combo-skyblue-black");
    if (category === "sport") setVariant("tracksuit-grey-black");
    setOpenCollection(null);

    if (female && category !== "casual" && category !== "sport") {
      setHeadwear((h) => (["none", "hijab", "tarha", "khimar", "niqab", "tarha-sudani"].includes(h) ? h : "hijab"));
    } else if (!female) {
      setHeadwear((h) => (["none", "cap", "taqiya", "tarboush"].includes(h) ? h : "none"));
    }
  }, [category, gender]);


  const handlePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const b64 = await optimizeStudioImage(file, { maxDimension: SINGLE_IMAGE_MAX_DIM });
      setImage(b64);
      setOutput(null);
      setAnalyzing(true);
      // Auto-detect framing from aspect ratio: portrait-ish → likely half-body / upper-body crop
      const probe = new Image();
      probe.src = b64;
      await new Promise((res) => (probe.onload = res));
      const aspect = probe.width / probe.height;
      const autoFraming: "full" | "half" = aspect < 0.6 ? "full" : "half";
      setFraming(autoFraming);
      setIncludeShoes(autoFraming === "full");
      setIncludeCane(false);
      const meta = await detectPose(b64);
      setPose(meta.pose);
      setAnalyzing(false);
      if (!meta.hasFace) toast({ title: isRtl ? "ما لقينا وجه واضح" : "No clear face" });
    } catch (err) {
      setAnalyzing(false);
      toast({ title: isRtl ? "صورة غير صالحة" : "Invalid image", description: err instanceof Error ? err.message : undefined, variant: "destructive" });
    }
  };

  const genderAware = category === "heritage" || category === "formal";
  const isFemale = genderAware && gender === "female";
  const variants: readonly { id: string; labelAr: string; labelEn: string; emoji: string }[] =
    category === "heritage" ? (isFemale ? HERITAGE_OPTIONS_FEMALE : HERITAGE_OPTIONS)
    : category === "formal" ? (isFemale ? FORMAL_OPTIONS_FEMALE : FORMAL_OPTIONS)
    : category === "sport" ? SPORT_OPTIONS : CASUAL_OPTIONS;
  const headwearOptions: readonly { id: string; labelAr: string; labelEn: string }[] = isFemale ? HEADWEAR_FEMALE : HEADWEAR;

  const collectionKey = genderAware ? `${category}-${gender}` : category;
  const collections: { def: CollectionDef; items: { id: string; labelAr: string; labelEn: string; emoji: string }[] }[] =
    (COLLECTIONS[collectionKey] ?? []).map((def) => ({
      def,
      items: def.ids
        .map((id) => variants.find((v) => v.id === id))
        .filter(Boolean) as { id: string; labelAr: string; labelEn: string; emoji: string }[],
    })).filter((c) => c.items.length > 0);




  const loadPreview = async (variantId: string, tab: "garment" | "onme") => {
    if (tab === "garment" && swatchCache[variantId]) return;
    if (tab === "onme" && tryOnCache[variantId]) return;
    if (tab === "onme" && !image) {
      toast({ title: isRtl ? "ارفع صورتك الأول" : "Upload your photo first", variant: "destructive" });
      return;
    }
    setPreviewLoading(true);
    try {
      const body = tab === "garment"
        ? { action: "outfit-swatch", outfitter: { variant: variantId } }
        : {
            ...(swatchCache[variantId] ? { images: [image, swatchCache[variantId]] } : { imageBase64: image }),
            action: "outfitter-studio",
            editOptions,
            outfitter: {
              category, gender, variant: variantId, eyewear, headwear,
              pose, framing,
              includeShoes: framing === "full" && includeShoes,
              includeCane: framing === "full" && includeCane,
            },
          };
      const { data, error: apiErr } = await invokePhotoEdit<{ imageUrl?: string }>(body, isRtl);
      if (apiErr) {
        if (apiErr.code === "AI_CREDITS_EXHAUSTED") setAiCreditsExhausted(true);
        throw new Error(apiErr.message);
      }
      if (!data?.imageUrl) throw new Error(isRtl ? "لم ترجع صورة من المحرك." : "No image returned.");
      if (tab === "garment") setSwatchCache((c) => ({ ...c, [variantId]: data.imageUrl }));
      else setTryOnCache((c) => ({ ...c, [variantId]: data.imageUrl }));
    } catch (err) {
      toast({ title: isRtl ? "ما زبط" : "Failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setPreviewLoading(false);
    }
  };

  const openPreview = (variantId: string) => {
    setPreviewFor(variantId);
    setPreviewTab("garment");
    loadPreview(variantId, "garment");
  };

  const reallyRun = async () => {
    if (!image) return;
    setLoading(true); setPendingOutput(null);
    try {
      const { data, error: apiErr } = await invokePhotoEdit<{ imageUrl?: string }>({
        ...(swatchCache[variant] ? { images: [image, swatchCache[variant]] } : { imageBase64: image }),
        action: "outfitter-studio",
        editOptions,
        outfitter: {
          category, gender, variant, eyewear, headwear,
          mixMatch, mixTarget: mixMatch ? mixTarget : undefined,
          pose, framing,
          includeShoes: framing === "full" && includeShoes,
          includeCane: framing === "full" && includeCane,
        },
      }, isRtl);
      if (apiErr) {
        if (apiErr.code === "AI_CREDITS_EXHAUSTED") setAiCreditsExhausted(true);
        toast({
          title: apiErr.code === "AI_CREDITS_EXHAUSTED"
            ? (isRtl ? "رصيد الذكاء الاصطناعي خلص" : "AI balance exhausted")
            : (isRtl ? "ما زبط" : "Failed"),
          description: apiErr.message,
          variant: "destructive",
        });
        return;
      }
      if (!data?.imageUrl) throw new Error(isRtl ? "لم ترجع صورة من المحرك." : "No image returned.");
      setAiCreditsExhausted(false);
      setPendingOutput(data.imageUrl);
      toast({ title: isRtl ? "معاينة جاهزة" : "Preview ready", description: isRtl ? "راجع اللبس قبل الحفظ" : "Review before saving" });
    } catch (err) {
      toast({ title: isRtl ? "ما زبط" : "Failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const acceptPreview = () => {
    if (!pendingOutput) return;
    setOutput(pendingOutput);
    setPendingOutput(null);
    const next = consumeUse(TOOL_ID);
    setRemaining(next);
    toast({ title: isRtl ? "تم الحفظ" : "Saved" });
  };
  const rejectPreview = () => { setPendingOutput(null); };

  const triggerRun = () => {
    if (loading || !image) return toast({ title: isRtl ? "ارفع صورة الأول" : "Upload an image first", variant: "destructive" });
    if (remaining <= 0) return setAdOpen(true);
    reallyRun();
  };

  const onAdRewarded = () => {
    const r = grantAdReward(TOOL_ID);
    setRemaining(r);
    setTimeout(reallyRun, 100);
  };

  const shareOutput = async () => {
    if (!signedOutput) return;
    try {
      const blob = await (await fetch(signedOutput)).blob();
      const file = new File([blob], "zool-outfitter.png", { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Rasma Outfitter" });
      } else {
        const a = document.createElement("a");
        a.href = signedOutput; a.download = "zool-outfitter.png"; a.click();
      }
    } catch { /* ignore */ }
  };

  const reset = () => { setImage(null); setOutput(null); setPendingOutput(null); };

  return (
    <div className="min-h-screen bg-background max-w-md mx-auto pb-32" dir={isRtl ? "rtl" : "ltr"}>
      <header className="flex items-center gap-3 px-4 py-3 border-b border-gold/30 bg-card/70 backdrop-blur-xl sticky top-0 z-10">
        <BackButton onClick={() => navigate("/studio")} />
        <div className="w-9 h-9 rounded-xl gradient-gold flex items-center justify-center">
          <Shirt className="w-4.5 h-4.5 text-primary-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-bold font-cairo text-foreground truncate">{isRtl ? "استوديو الملابس" : "Outfitter Studio"}</h1>
          <p className="text-[10px] text-muted-foreground font-cairo truncate">
            {isRtl ? `رصيد الفزعة: ${remaining}` : `Credits: ${remaining}`}
          </p>
        </div>
        <QuotaBadge remaining={remaining} isRtl={isRtl} />
      </header>

      <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePick} className="hidden" />

      <SignatureControls options={signatureOptions} onChange={setSignatureOptions} isRtl={isRtl} disabled={loading} error={signatureError} />

      {/* Preview */}
      <div className="px-4 mt-4">
        {output ? (
          <div className="rounded-3xl border border-gold/30 bg-card overflow-hidden relative">
            <img src={signedOutput ?? undefined} alt="result" className="w-full h-auto block" />
          </div>
        ) : pendingOutput ? (
          <div className="rounded-3xl border-2 border-gold bg-card overflow-hidden relative">
            <img src={signedPendingOutput ?? undefined} alt="preview" className="w-full h-auto block" />
            <div className="absolute top-2 start-2 px-2 py-1 rounded-full bg-gold/95 backdrop-blur text-[10px] font-bold font-cairo text-primary-foreground flex items-center gap-1">
              <Eye className="w-3 h-3" /> {isRtl ? "معاينة قبل الحفظ" : "Preview before saving"}
            </div>
          </div>
        ) : loading ? (
          <div className="rounded-3xl border border-gold/30 bg-card overflow-hidden aspect-square flex flex-col items-center justify-center gap-3 bg-muted/30">
            <Loader2 className="w-8 h-8 text-gold animate-spin" />
            <p className="text-xs text-foreground font-cairo text-center px-6 leading-relaxed">
              {isRtl ? "الخال شغال.. بظبط في الملابس" : "Tailoring your new look..."}
            </p>
            <div className="w-2/3 h-1.5 rounded-full bg-muted overflow-hidden">
              <div className="h-full gradient-gold animate-pulse" style={{ width: "70%" }} />
            </div>
          </div>
        ) : image ? (
          <div className="rounded-3xl border border-gold/30 bg-card overflow-hidden relative">
            <img src={image} alt="source" className="w-full h-auto block" />
            {analyzing && (
              <div className="absolute inset-0 bg-background/70 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-6 h-6 text-gold animate-spin" />
                <p className="text-[11px] font-cairo text-foreground">{isRtl ? "تحليل الوضعية والهيكل العظمي..." : "Detecting pose & skeleton..."}</p>
              </div>
            )}
            {!analyzing && (
              <div className="absolute top-2 end-2 px-2 py-1 rounded-full bg-black/60 backdrop-blur text-[10px] font-cairo text-gold">
                {isRtl ? `وضعية: ${pose}` : `pose: ${pose}`}
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full aspect-[4/5] rounded-3xl border-2 border-dashed border-gold/40 bg-card flex flex-col items-center justify-center gap-3 active:scale-95 transition-transform"
          >
            <div className="w-14 h-14 rounded-2xl gradient-gold flex items-center justify-center">
              <Upload className="w-6 h-6 text-primary-foreground" />
            </div>
            <p className="text-sm font-bold font-cairo text-foreground">{isRtl ? "ارفع صورتك" : "Upload your photo"}</p>
            <p className="text-[11px] text-muted-foreground font-cairo px-8 text-center leading-relaxed">
              {isRtl ? "بنحافظ على وضعيتك بالظبط (وقوف/جلوس)" : "We preserve your exact pose (sit/lean/stand)"}
            </p>
          </button>
        )}

        {pendingOutput && !output && (
          <div className="flex gap-2 mt-3">
            <button onClick={rejectPreview} className="flex-1 py-2.5 rounded-xl bg-card border border-border text-xs font-semibold text-foreground active:scale-95 flex items-center justify-center gap-1.5">
              <X className="w-3.5 h-3.5" />{isRtl ? "رفض" : "Reject"}
            </button>
            <button onClick={reallyRun} disabled={loading} className="flex-1 py-2.5 rounded-xl bg-secondary text-secondary-foreground text-xs font-semibold active:scale-95 flex items-center justify-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" />{isRtl ? "أعِد التوليد" : "Regenerate"}
            </button>
            <button onClick={acceptPreview} disabled={!signedPendingOutput} className="flex-1 py-2.5 rounded-xl gradient-gold text-primary-foreground text-xs font-bold active:scale-95 flex items-center justify-center gap-1.5">
              <Check className="w-3.5 h-3.5" />{isRtl ? "قبول وحفظ" : "Accept"}
            </button>
          </div>
        )}

        {output && (
          <div className="flex gap-2 mt-3">
            <button onClick={reset} className="flex-1 py-2.5 rounded-xl bg-card border border-border text-xs font-semibold text-foreground active:scale-95 flex items-center justify-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" />{isRtl ? "من جديد" : "Reset"}
            </button>
            <button onClick={shareOutput} disabled={!signedOutput} className="flex-1 py-2.5 rounded-xl bg-secondary text-secondary-foreground text-xs font-semibold active:scale-95 flex items-center justify-center gap-1.5">
              <Share2 className="w-3.5 h-3.5" />{isRtl ? "مشاركة" : "Share"}
            </button>
            <a href={signedOutput ?? undefined} download="zool-outfitter.png" className="flex-1 py-2.5 rounded-xl gradient-gold text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95">
              <Download className="w-3.5 h-3.5" />{isRtl ? "حفظ" : "Save"}
            </a>
          </div>
        )}

        {aiCreditsExhausted && !loading && (
          <div className="mt-3 rounded-2xl border border-destructive/40 bg-destructive/10 px-3 py-2.5">
            <p className="text-[12px] font-bold font-cairo text-foreground">
              {isRtl ? "رصيد Lovable AI خلص" : "Lovable AI balance is exhausted"}
            </p>
            <p className="text-[10.5px] text-muted-foreground font-cairo leading-relaxed mt-1">
              {isRtl
                ? "الصفحة شغالة، لكن تعديل الصور يحتاج شحن رصيد Cloud & AI من إعدادات مساحة العمل."
                : "The page is still working, but image editing needs more Cloud & AI balance in workspace settings."}
            </p>
          </div>
        )}
      </div>

      <EditPromptControls options={editOptions} onChange={setEditOptions} action="outfitter-studio" isRtl={isRtl} disabled={loading} detail={isRtl ? variants.find((v) => v.id === variant)?.labelAr : variants.find((v) => v.id === variant)?.labelEn} />

      {/* Categories */}
      <div className="px-4 mt-5">
        <p className="text-[11px] font-bold font-cairo text-gold mb-2">{isRtl ? "اختر النوع" : "Outfit Category"}</p>
        <div className="grid grid-cols-4 gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`rounded-2xl p-3 border bg-gradient-to-br ${c.tone} active:scale-95 ${
                category === c.id ? "border-gold ring-2 ring-gold/40" : "border-border/60"
              }`}
            >
              <div className="text-2xl">{c.emoji}</div>
              <p className="text-[11px] font-bold font-cairo text-foreground mt-1">{isRtl ? c.labelAr : c.labelEn}</p>
            </button>
          ))}
        </div>

        {genderAware && (
          <div className="mt-3">
            <p className="text-[11px] font-bold font-cairo text-gold mb-2">{isRtl ? "الصنف" : "Section"}</p>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: "male" as Gender, labelAr: "رجالي", labelEn: "Men", emoji: "🧔🏽" },
                { id: "female" as Gender, labelAr: "نسائي", labelEn: "Women", emoji: "🧕🏽" },
              ]).map((g) => (
                <button
                  key={g.id}
                  onClick={() => setGender(g.id)}
                  className={`py-2.5 rounded-xl border text-[12px] font-cairo font-bold active:scale-95 flex items-center justify-center gap-1.5 ${
                    gender === g.id ? "gradient-gold text-primary-foreground border-transparent" : "bg-card border-border text-foreground"
                  }`}
                >
                  <span className="text-base">{g.emoji}</span>
                  {isRtl ? g.labelAr : g.labelEn}
                </button>
              ))}
            </div>
            {isFemale && (
              <p className="text-[10px] text-muted-foreground font-cairo mt-2 leading-relaxed">
                {isRtl
                  ? "كل التصاميم النسائية محتشمة: أكمام طويلة، طول كامل، وقصّة فضفاضة."
                  : "All women's designs are modest: long sleeves, full length, loose cut."}
              </p>
            )}
          </div>
        )}
      </div>


      {/* Framing & footwear guardrails */}
      <div className="px-4 mt-5">
        <p className="text-[11px] font-bold font-cairo text-gold mb-2">
          {isRtl ? "نطاق الصورة" : "Photo Framing"}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => { setFraming("half"); setIncludeShoes(false); setIncludeCane(false); }}
            className={`p-3 rounded-2xl border text-start active:scale-95 ${
              framing === "half" ? "border-gold bg-gold/10" : "border-border bg-card"
            }`}
          >
            <div className="text-lg">🖼️</div>
            <p className="text-[11px] font-bold font-cairo text-foreground mt-1">
              {isRtl ? "نصفي / بورتريه" : "Half / Portrait"}
            </p>
            <p className="text-[9.5px] text-muted-foreground font-cairo leading-tight mt-0.5">
              {isRtl ? "الأقدام ما ظاهرة — بدون جزمة أو عكاز" : "Feet not visible — no shoes / cane"}
            </p>
          </button>
          <button
            onClick={() => setFraming("full")}
            className={`p-3 rounded-2xl border text-start active:scale-95 ${
              framing === "full" ? "border-gold bg-gold/10" : "border-border bg-card"
            }`}
          >
            <div className="text-lg">🧍</div>
            <p className="text-[11px] font-bold font-cairo text-foreground mt-1">
              {isRtl ? "كامل الجسم" : "Full body"}
            </p>
            <p className="text-[9.5px] text-muted-foreground font-cairo leading-tight mt-0.5">
              {isRtl ? "الصورة كاملة والأقدام ظاهرة" : "Feet visible in the frame"}
            </p>
          </button>
        </div>

        {framing === "full" && (
          <div className="grid grid-cols-2 gap-2 mt-2">
            <button
              onClick={() => setIncludeShoes((v) => !v)}
              className={`py-2.5 rounded-xl border text-[11px] font-cairo font-bold active:scale-95 flex items-center justify-center gap-1.5 ${
                includeShoes ? "gradient-gold text-primary-foreground border-transparent" : "bg-card border-border text-foreground"
              }`}
            >
              👞 {isRtl ? "إضافة جزمة" : "Add shoes"}
            </button>
            <button
              onClick={() => setIncludeCane((v) => !v)}
              className={`py-2.5 rounded-xl border text-[11px] font-cairo font-bold active:scale-95 flex items-center justify-center gap-1.5 ${
                includeCane ? "gradient-gold text-primary-foreground border-transparent" : "bg-card border-border text-foreground"
              }`}
            >
              🪄 {isRtl ? "إضافة عكاز" : "Add cane"}
            </button>
          </div>
        )}

        {framing === "half" && (
          <p className="text-[10px] text-muted-foreground font-cairo mt-2 leading-relaxed">
            {isRtl
              ? "الخال ما بضيف الجزمة أو العكاز عشان الصورة نصفية — عشان ما يبانو طايرين."
              : "Shoes & cane are auto-disabled for cropped/half-body shots to prevent floating artifacts."}
          </p>
        )}
      </div>

      {/* Collections */}
      <div className="px-4 mt-4">
        <p className="text-[11px] font-bold font-cairo text-gold mb-2">{isRtl ? "التشكيلات" : "Collections"}</p>
        <div className="flex flex-col gap-2">
          {collections.map(({ def, items }) => {
            const open = openCollection === def.id;
            const hasSelected = items.some((i) => i.id === variant);
            return (
              <div key={def.id} className={`rounded-2xl border overflow-hidden ${open || hasSelected ? "border-gold/60" : "border-border"} bg-card`}>
                <button
                  onClick={() => setOpenCollection(open ? null : def.id)}
                  className="w-full flex items-center gap-3 p-3 text-start active:scale-[0.99]"
                >
                  <span className="text-xl">{def.emoji}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[12.5px] font-bold font-cairo text-foreground truncate">
                      {isRtl ? def.titleAr : def.titleEn}
                    </span>
                    <span className="block text-[10px] text-muted-foreground font-cairo">
                      {isRtl ? `${items.length} استايل` : `${items.length} styles`}
                      {hasSelected ? (isRtl ? " · مختار" : " · selected") : ""}
                    </span>
                  </span>
                  <span className={`text-gold text-xs transition-transform ${open ? "rotate-180" : ""}`}>▼</span>
                </button>

                {open && (
                  <div className="px-2.5 pb-2.5 flex flex-col gap-2">
                    {items.map((v) => (
                      <div
                        key={v.id}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border ${
                          variant === v.id ? "border-gold bg-gold/10" : "border-border bg-background/40"
                        }`}
                      >
                        <button onClick={() => setVariant(v.id)} className="flex-1 flex items-center gap-3 text-start active:scale-[0.98]">
                          <span className="text-xl">{v.emoji}</span>
                          <span className="flex-1 text-[12px] font-bold font-cairo text-foreground">{isRtl ? v.labelAr : v.labelEn}</span>
                          {variant === v.id && <Check className="w-4 h-4 text-gold" />}
                        </button>
                        <button
                          onClick={() => { setVariant(v.id); openPreview(v.id); }}
                          className="px-2 py-1.5 rounded-lg border border-gold/40 text-gold active:scale-95 flex items-center gap-1"
                          aria-label={isRtl ? "معاينة" : "Preview"}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span className="text-[9px] font-cairo font-bold">{isRtl ? "معاينة" : "View"}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

      </div>

      {/* Accessories */}
      <div className="px-4 mt-5">
        <p className="text-[11px] font-bold font-cairo text-gold mb-2 flex items-center gap-1.5">
          <Glasses className="w-3.5 h-3.5" /> {isRtl ? "نظارات" : "Eyewear"}
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {EYEWEAR.map((e) => (
            <button
              key={e.id}
              onClick={() => setEyewear(e.id)}
              className={`py-1.5 px-1 rounded-lg border text-[9px] leading-tight font-cairo font-bold active:scale-95 ${
                eyewear === e.id ? "gradient-gold text-primary-foreground border-transparent" : "bg-card border-border text-foreground"
              }`}
            >
              {isRtl ? e.labelAr : e.labelEn}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 mt-4">
        <p className="text-[11px] font-bold font-cairo text-gold mb-2 flex items-center gap-1.5">
          <Crown className="w-3.5 h-3.5" /> {isRtl ? "غطاء الرأس" : "Headwear"}
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {headwearOptions.map((h) => (
            <button
              key={h.id}
              onClick={() => setHeadwear(h.id)}
              className={`py-1.5 px-1 rounded-lg border text-[9px] leading-tight font-cairo font-bold active:scale-95 ${
                headwear === h.id ? "gradient-gold text-primary-foreground border-transparent" : "bg-card border-border text-foreground"
              }`}
            >
              {isRtl ? h.labelAr : h.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Mix & Match */}
      <div className="px-4 mt-5">
        <button
          onClick={() => setMixMatch((v) => !v)}
          className={`w-full p-3 rounded-2xl border flex items-center gap-3 active:scale-[0.98] ${
            mixMatch ? "border-gold bg-gold/10" : "border-border bg-card"
          }`}
        >
          <Wand2 className={`w-5 h-5 ${mixMatch ? "text-gold" : "text-muted-foreground"}`} />
          <div className="flex-1 text-start">
            <p className="text-[12px] font-bold font-cairo text-foreground">{isRtl ? "تخصيص القطع" : "Customize Outfit"}</p>
            <p className="text-[10px] text-muted-foreground font-cairo">{isRtl ? "بدّل قطعة محددة فقط" : "Swap one specific piece only"}</p>
          </div>
          <div className={`w-10 h-6 rounded-full p-0.5 transition-colors ${mixMatch ? "bg-gold" : "bg-muted"}`}>
            <div className={`w-5 h-5 rounded-full bg-card transition-transform ${mixMatch ? "translate-x-4" : ""}`} />
          </div>
        </button>
        {mixMatch && (
          <div className="grid grid-cols-4 gap-2 mt-2">
            {[
              { id: "top", labelAr: "العلوي", labelEn: "Top" },
              { id: "bottom", labelAr: "السفلي", labelEn: "Bottom" },
              { id: "outer", labelAr: "خارجي", labelEn: "Outer" },
              { id: "shoes", labelAr: "حذاء", labelEn: "Shoes" },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setMixTarget(t.id)}
                className={`py-2 rounded-lg border text-[10.5px] font-cairo font-bold active:scale-95 ${
                  mixTarget === t.id ? "gradient-gold text-primary-foreground border-transparent" : "bg-card border-border text-foreground"
                }`}
              >
                {isRtl ? t.labelAr : t.labelEn}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* CTA */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-card/95 backdrop-blur-xl border-t border-gold/30" dir={isRtl ? "rtl" : "ltr"}>
        <div className="max-w-md mx-auto px-3 py-3">
          <button
            onClick={triggerRun}
            disabled={loading || !image || analyzing || !!pendingOutput}
            className="w-full py-3.5 rounded-xl gradient-gold text-primary-foreground font-bold font-cairo disabled:opacity-50 active:scale-95 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {pendingOutput ? (isRtl ? "راجع المعاينة أعلاه" : "Review preview above") : (isRtl ? "غيّر اللبس" : "Apply Outfit")}
          </button>
          <p className="text-[10px] text-center text-muted-foreground font-cairo mt-1.5">
            {isRtl
              ? remaining > 0 ? `${remaining} محاولات — يخصم فقط بعد "قبول وحفظ"` : "خلصت — شوف إعلان قصير +3"
              : remaining > 0 ? `${remaining} free uses — charged only on Accept` : "Out — short ad for +3"}
          </p>
        </div>
      </div>

      {/* Full-screen outfit preview */}
      {previewFor && (
        <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-xl flex flex-col" dir={isRtl ? "rtl" : "ltr"}>
          <div className="flex items-center gap-2 px-4 py-3 border-b border-gold/25">
            <button onClick={() => setPreviewFor(null)} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5 text-foreground" /></button>
            <p className="flex-1 text-[13px] font-bold font-cairo text-foreground truncate">
              {(() => { const v = variants.find((x) => x.id === previewFor); return v ? (isRtl ? v.labelAr : v.labelEn) : ""; })()}
            </p>
          </div>
          <div className="px-4 py-2 grid grid-cols-2 gap-2">
            {(["garment", "onme"] as const).map((t) => (
              <button
                key={t}
                onClick={() => { setPreviewTab(t); loadPreview(previewFor, t); }}
                className={`py-2 rounded-xl text-[11px] font-cairo font-bold border active:scale-95 ${
                  previewTab === t ? "gradient-gold text-primary-foreground border-transparent" : "bg-card border-border text-foreground"
                }`}
              >
                {t === "garment" ? (isRtl ? "اللبس منفصل" : "Garment only") : (isRtl ? "عليك أنت" : "On you")}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-auto px-4 pb-4 flex items-center justify-center">
            {previewLoading ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="w-8 h-8 text-gold animate-spin" />
                <p className="text-xs font-cairo text-foreground text-center px-6">
                  {isRtl ? "الخال شغال.. بظبط في الملابس" : "Preparing the look..."}
                </p>
              </div>
            ) : (previewTab === "garment" ? swatchCache[previewFor] : tryOnCache[previewFor]) ? (
              <img
                src={(previewTab === "garment" ? swatchCache[previewFor] : tryOnCache[previewFor]) as string}
                alt="outfit preview"
                className="w-full h-auto max-h-full object-contain rounded-2xl border border-gold/25"
              />
            ) : (
              <button onClick={() => loadPreview(previewFor, previewTab)} className="px-4 py-2 rounded-xl gradient-gold text-primary-foreground text-xs font-cairo font-bold">
                {isRtl ? "اعرض المعاينة" : "Load preview"}
              </button>
            )}
          </div>
          <div className="px-4 py-3 border-t border-gold/25 flex gap-2">
            <button onClick={() => setPreviewFor(null)} className="flex-1 py-2.5 rounded-xl bg-card border border-border text-xs font-cairo font-bold text-foreground">
              {isRtl ? "إغلاق" : "Close"}
            </button>
            <button
              onClick={() => { setVariant(previewFor); setPreviewFor(null); }}
              className="flex-1 py-2.5 rounded-xl gradient-gold text-primary-foreground text-xs font-cairo font-bold"
            >
              {isRtl ? "اختر هذا اللبس" : "Choose this outfit"}
            </button>
          </div>
          <p className="text-[9.5px] text-center text-muted-foreground font-cairo pb-2 px-4">
            {isRtl ? "المعاينة مجانية — الرصيد يخصم فقط بعد \"قبول وحفظ\"" : "Preview is free — credits are charged only on Accept"}
          </p>
        </div>
      )}

      <RewardedAdModal open={adOpen} isRtl={isRtl} onClose={() => setAdOpen(false)} onRewarded={onAdRewarded} />
    </div>
  );
};

export default OutfitterStudio;
