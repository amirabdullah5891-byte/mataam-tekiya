'use client'

import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import {
  ShoppingCart, Search, Plus, Minus, X, Loader2, Utensils,
  MapPin, Phone, CheckCircle2, Wallet, ArrowLeft, Star, Bell,
  MessageSquare, AlertCircle, RefreshCw, Clock,
  // أيقونات الميزات الجديدة
  Play, Pause, Volume2, VolumeX, Video, Image as ImageIcon,
  Flame, Leaf, Wheat, Sparkles, ChefHat, TrendingUp, Tag, Crown,
  Bot, Package, Gift, Award, ChevronLeft, ChevronRight,
  Mic, Square, Info, Heart, ShoppingCart as CartIcon,
  Languages, Trophy, Coins, User, Lock, Fingerprint,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Card, CardContent,
} from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Checkbox } from '@/components/ui/checkbox'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Progress } from '@/components/ui/progress'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { formatCurrency } from '@/lib/format'
import { RESTAURANT_INFO } from '@/lib/restaurant'
import { getDishImage, getCategoryIcon, getCategoryColor } from '@/lib/dish-images'
import { playSound } from '@/lib/sounds'
import { InstallPrompt } from '@/components/restaurant/install-prompt'
import { isBiometricSupported, registerBiometric, verifyBiometric } from '@/lib/biometric'

// ============================================================
//                    الأنواع (Types)
// ============================================================

type Language = 'ar' | 'en' | 'fr'

type Customization = {
  id: string
  type: string // addon | size | spice_level | option
  name: string
  nameEn?: string | null
  price: number
  isRequired: boolean
  sortOrder: number
  isActive: boolean
}

type MenuItem = {
  id: string
  name: string
  nameEn?: string | null
  nameFr?: string | null
  category: string
  price: number
  discountedPrice?: number
  discountPercent?: number
  description: string | null
  descriptionEn?: string | null
  descriptionFr?: string | null
  imageUrl: string | null
  videoUrl?: string | null
  prepTime: number | null
  isAvailable: boolean
  // الشارات الذكية
  isVegetarian?: boolean
  isSpicy?: boolean
  isGlutenFree?: boolean
  isNew?: boolean
  isChefSpecial?: boolean
  isBestSeller?: boolean
  // المعلومات الغذائية
  calories?: number | null
  protein?: number | null
  carbs?: number | null
  fat?: number | null
  ingredients?: string | null
  story?: string | null
  // التقييم
  avgRating: number
  totalReviews: number
  // التخصيصات
  customizations?: Customization[]
}

type CartItem = {
  menuItemId: string
  name: string
  price: number
  quantity: number
  notes?: string
  customizations?: { id: string; name: string; price: number; type: string }[]
  customizationsPrice?: number
}

type Review = {
  id: string
  customerName: string | null
  rating: number
  comment: string | null
  createdAt: string
}

type Notification = {
  id: string
  message: string
  type: string
  reference: string | null
  createdAt: string
}

type RecommendationSet = {
  personalized: MenuItem[]
  bestSellers: MenuItem[]
  topRated: MenuItem[]
  chefSpecials: MenuItem[]
  newDishes: MenuItem[]
}

type TrackedOrder = {
  orderNumber: string
  status: string
  total: number
  paymentMethod: string
  paymentStatus: string
  orderType: string
  itemCount: number
  createdAt: string
  completedAt?: string | null
  items: { name: string; quantity: number; total: number }[]
}

type LoyaltyInfo = {
  customer: {
    id: string
    name: string | null
    phone: string
    loyaltyPoints: number
    pointsValue: number
    tier: string
    tierLabel: string
    nextTier: string | null
    nextTierLabel: string | null
    totalSpent: number
    totalOrders: number
    balance: number
    progressToNext: number
    remainingToNext: number
    memberSince: string
  } | null
  rewards?: { id: string; name: string; pointsCost: number; value: number; icon: string; available: boolean }[]
  message?: string
}

type AIResult = {
  recommendations: (MenuItem & { matchScore?: number })[]
  bundle?: {
    name: string
    items: (MenuItem & { quantity: number })[]
    totalPrice: number
    savings: number
  } | null
  message: string
  criteria: { mood: string; peopleCount: number; budget: number; weather: string; mealTime: string }
}

// ============================================================
//                ترجمة الواجهة (i18n)
// ============================================================

const UI_TEXTS: Record<Language, Record<string, string>> = {
  ar: {
    back: 'العودة',
    search: 'ابحث عن طبق...',
    all: 'الكل',
    add: 'إضافة',
    addToCart: 'أضف للسلة',
    cart: 'سلة الطلبات',
    cartEmpty: 'السلة فارغة',
    continue: 'متابعة الطلب',
    total: 'الإجمالي',
    reviewCart: 'راجع طلبك قبل الإرسال',
    name: 'الاسم',
    phone: 'رقم الهاتف',
    tableNumber: 'رقم الطاولة',
    waiter: 'اسم الويتر/الكاشير (اختياري)',
    notes: 'ملاحظات',
    paymentMethod: 'طريقة الدفع',
    cash: 'نقداً',
    wallet: 'المحفظة',
    dineIn: 'داخل المحل',
    takeaway: 'سفري',
    address: 'عنوان التوصيل',
    sendOrder: 'إرسال الطلب',
    orderReceived: 'تم استلام طلبك!',
    continueBrowsing: 'متابعة التصفح',
    reviews: 'تقييمات',
    noReviews: 'لا توجد تقييمات بعد',
    addReview: 'أضف تقييمك',
    rate: 'التقييم',
    comment: 'التعليق',
    sendReview: 'إرسال التقييم',
    cancel: 'إلغاء',
    notifications: 'الإشعارات',
    noNotifications: 'لا توجد إشعارات',
    notAvailable: 'غير متاح حالياً',
    noItems: 'لا توجد أصناف متاحة',
    loading: 'جاري تحميل القائمة...',
    retry: 'إعادة المحاولة',
    orderType: 'نوع الطلب',
    tip: 'إكرامية',
    custom: 'مخصص',
    confirmOrder: 'تأكيد الطلب',
    orderSummary: 'ملخص الطلب',
    walletPin: 'كلمة مرور المحفظة',
    // توصيات
    recommendations: 'ننصح بـ',
    chefPicks: 'اختيارات الشيف',
    bestSellers: 'الأكثر مبيعاً',
    topRated: 'الأعلى تقييماً',
    newDishes: 'جديد',
    // مساعد AI
    aiSuggest: 'اقترح لي',
    peopleCount: 'كم عددكم؟',
    mood: 'ما مزاجك؟',
    mealTime: 'ما وجبتك؟',
    weather: 'كيف الطقس؟',
    budget: 'ميزانيتك؟',
    hungry: 'جائع',
    light: 'خفيف',
    celebratory: 'احتفالي',
    healthy: 'صحي',
    spicy: 'حار',
    breakfast: 'فطور',
    lunch: 'غداء',
    dinner: 'عشاء',
    snack: 'سناك',
    hot: 'حار',
    cold: 'بارد',
    rainy: 'ممطر',
    suggest: 'اقترح الآن',
    matchScore: 'نسبة التطابق',
    bundle: 'باقة مقترحة',
    // تتبع
    trackOrder: 'تتبع طلبي',
    orderTracking: 'تتبع الطلبات',
    enterPhone: 'أدخل رقم هاتفك',
    track: 'تتبع',
    noOrders: 'لا توجد طلبات',
    rateOrder: 'تقييم الطلب',
    // ولاء
    loyalty: 'عضوية التكية',
    points: 'نقاط',
    memberSince: 'عضو منذ',
    availableRewards: 'المكافآت المتاحة',
    lockedRewards: 'مكافآت قادمة',
    // تخصيص
    addons: 'إضافات',
    size: 'الحجم',
    spiceLevel: 'مستوى الحراوة',
    options: 'خيارات',
    finalPrice: 'السعر النهائي',
    // تفاصيل الطبق
    ingredients: 'المكونات',
    nutrition: 'المعلومات الغذائية',
    calories: 'سعرات',
    protein: 'بروتين',
    carbs: 'كربو',
    fatDh: 'دهون',
    dishStory: 'قصة الطبق',
    // TTS
    readAloud: 'اقرأ لي',
    stopReading: 'إيقاف القراءة',
    // video
    showVideo: 'عرض الفيديو',
    showImage: 'عرض الصورة',
  },
  en: {
    back: 'Back',
    search: 'Search for a dish...',
    all: 'All',
    add: 'Add',
    addToCart: 'Add to cart',
    cart: 'Cart',
    cartEmpty: 'Cart is empty',
    continue: 'Continue',
    total: 'Total',
    reviewCart: 'Review your order',
    name: 'Name',
    phone: 'Phone number',
    tableNumber: 'Table number',
    waiter: 'Waiter name (optional)',
    notes: 'Notes',
    paymentMethod: 'Payment method',
    cash: 'Cash',
    wallet: 'Wallet',
    dineIn: 'Dine-in',
    takeaway: 'Takeaway',
    address: 'Delivery address',
    sendOrder: 'Send order',
    orderReceived: 'Order received!',
    continueBrowsing: 'Continue browsing',
    reviews: 'Reviews',
    noReviews: 'No reviews yet',
    addReview: 'Add your review',
    rate: 'Rating',
    comment: 'Comment',
    sendReview: 'Send review',
    cancel: 'Cancel',
    notifications: 'Notifications',
    noNotifications: 'No notifications',
    notAvailable: 'Not available',
    noItems: 'No items available',
    loading: 'Loading menu...',
    retry: 'Retry',
    orderType: 'Order type',
    tip: 'Tip',
    custom: 'Custom',
    confirmOrder: 'Confirm order',
    orderSummary: 'Order summary',
    walletPin: 'Wallet PIN',
    recommendations: 'We recommend',
    chefPicks: 'Chef picks',
    bestSellers: 'Best sellers',
    topRated: 'Top rated',
    newDishes: 'New dishes',
    aiSuggest: 'Suggest for me',
    peopleCount: 'How many people?',
    mood: "What's your mood?",
    mealTime: 'Which meal?',
    weather: 'How is the weather?',
    budget: 'Your budget?',
    hungry: 'Hungry',
    light: 'Light',
    celebratory: 'Celebratory',
    healthy: 'Healthy',
    spicy: 'Spicy',
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    snack: 'Snack',
    hot: 'Hot',
    cold: 'Cold',
    rainy: 'Rainy',
    suggest: 'Suggest now',
    matchScore: 'Match score',
    bundle: 'Suggested bundle',
    trackOrder: 'Track order',
    orderTracking: 'Order tracking',
    enterPhone: 'Enter your phone',
    track: 'Track',
    noOrders: 'No orders',
    rateOrder: 'Rate order',
    loyalty: 'Tekiya Membership',
    points: 'points',
    memberSince: 'Member since',
    availableRewards: 'Available rewards',
    lockedRewards: 'Upcoming rewards',
    addons: 'Add-ons',
    size: 'Size',
    spiceLevel: 'Spice level',
    options: 'Options',
    finalPrice: 'Final price',
    ingredients: 'Ingredients',
    nutrition: 'Nutrition facts',
    calories: 'Calories',
    protein: 'Protein',
    carbs: 'Carbs',
    fatDh: 'Fat',
    dishStory: 'Dish story',
    readAloud: 'Read aloud',
    stopReading: 'Stop reading',
    showVideo: 'Show video',
    showImage: 'Show image',
  },
  fr: {
    back: 'Retour',
    search: 'Rechercher un plat...',
    all: 'Tout',
    add: 'Ajouter',
    addToCart: 'Ajouter au panier',
    cart: 'Panier',
    cartEmpty: 'Le panier est vide',
    continue: 'Continuer',
    total: 'Total',
    reviewCart: 'Vérifiez votre commande',
    name: 'Nom',
    phone: 'Téléphone',
    tableNumber: 'Numéro de table',
    waiter: 'Nom du serveur (optionnel)',
    notes: 'Notes',
    paymentMethod: 'Méthode de paiement',
    cash: 'Espèces',
    wallet: 'Portefeuille',
    dineIn: 'Sur place',
    takeaway: 'À emporter',
    address: 'Adresse de livraison',
    sendOrder: 'Envoyer la commande',
    orderReceived: 'Commande reçue!',
    continueBrowsing: 'Continuer la navigation',
    reviews: 'Avis',
    noReviews: "Pas d'avis",
    addReview: 'Ajouter un avis',
    rate: 'Note',
    comment: 'Commentaire',
    sendReview: 'Envoyer',
    cancel: 'Annuler',
    notifications: 'Notifications',
    noNotifications: 'Aucune notification',
    notAvailable: 'Indisponible',
    noItems: 'Aucun plat disponible',
    loading: 'Chargement du menu...',
    retry: 'Réessayer',
    orderType: 'Type de commande',
    tip: 'Pourboire',
    custom: 'Personnalisé',
    confirmOrder: 'Confirmer',
    orderSummary: 'Récapitulatif',
    walletPin: 'Code portefeuille',
    recommendations: 'Nous recommandons',
    chefPicks: 'Choix du chef',
    bestSellers: 'Meilleures ventes',
    topRated: 'Mieux notés',
    newDishes: 'Nouveautés',
    aiSuggest: 'Suggérer',
    peopleCount: 'Combien de personnes?',
    mood: 'Votre humeur?',
    mealTime: 'Quel repas?',
    weather: 'Comment est le temps?',
    budget: 'Votre budget?',
    hungry: 'Affamé',
    light: 'Léger',
    celebratory: 'Festif',
    healthy: 'Sain',
    spicy: 'Épicé',
    breakfast: 'Petit-déjeuner',
    lunch: 'Déjeuner',
    dinner: 'Dîner',
    snack: 'Collation',
    hot: 'Chaud',
    cold: 'Froid',
    rainy: 'Pluvieux',
    suggest: 'Suggérer',
    matchScore: 'Compatibilité',
    bundle: 'Menu suggéré',
    trackOrder: 'Suivre',
    orderTracking: 'Suivi de commande',
    enterPhone: 'Votre téléphone',
    track: 'Suivre',
    noOrders: 'Aucune commande',
    rateOrder: 'Évaluer',
    loyalty: 'Membre Tekiya',
    points: 'points',
    memberSince: 'Membre depuis',
    availableRewards: 'Récompenses disponibles',
    lockedRewards: 'Récompenses à venir',
    addons: 'Suppléments',
    size: 'Taille',
    spiceLevel: 'Niveau épicé',
    options: 'Options',
    finalPrice: 'Prix final',
    ingredients: 'Ingrédients',
    nutrition: 'Valeurs nutritionnelles',
    calories: 'Calories',
    protein: 'Protéines',
    carbs: 'Glucides',
    fatDh: 'Lipides',
    dishStory: 'Histoire du plat',
    readAloud: 'Lire à voix haute',
    stopReading: 'Arrêter',
    showVideo: 'Voir vidéo',
    showImage: 'Voir image',
  },
}

function t(lang: Language, key: string): string {
  return UI_TEXTS[lang]?.[key] || UI_TEXTS.ar[key] || key
}

// الحصول على الاسم/الوصف باللغة المناسبة
function getItemName(item: MenuItem, lang: Language): string {
  if (lang === 'en' && item.nameEn) return item.nameEn
  if (lang === 'fr' && item.nameFr) return item.nameFr
  return item.name
}
function getItemDesc(item: MenuItem, lang: Language): string | null {
  if (lang === 'en' && item.descriptionEn) return item.descriptionEn
  if (lang === 'fr' && item.descriptionFr) return item.descriptionFr
  return item.description
}

// ============================================================
//                    المكوّن الرئيسي
// ============================================================

export default function MenuPage() {
  // --- اللغة (تُحفظ في localStorage) ---
  const [lang, setLang] = useState<Language>('ar')
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('menu-lang') : null
    if (saved === 'ar' || saved === 'en' || saved === 'fr') {
      setLang(saved)
      document.documentElement.lang = saved === 'en' ? 'en' : saved === 'fr' ? 'fr' : 'ar'
      document.documentElement.dir = saved === 'ar' ? 'rtl' : 'ltr'
    }
  }, [])
  const changeLang = (l: Language) => {
    setLang(l)
    if (typeof window !== 'undefined') localStorage.setItem('menu-lang', l)
    document.documentElement.lang = l === 'en' ? 'en' : l === 'fr' ? 'fr' : 'ar'
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'
  }

  // --- المنيو الأساسي ---
  const [items, setItems] = useState<MenuItem[]>([])
  const [grouped, setGrouped] = useState<Record<string, MenuItem[]>>({})
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<string>('all')

  // --- السلة والدفع ---
  const [cart, setCart] = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [lastOrder, setLastOrder] = useState<any>(null)
  const [orderTimer, setOrderTimer] = useState<number | null>(null)
  const [orderTimerFormatted, setOrderTimerFormatted] = useState<string>('')
  const [orderExpired, setOrderExpired] = useState(false)
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [tableNumber, setTableNumber] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'wallet'>('cash')
  const [notes, setNotes] = useState('')
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway'>('dine_in')
  const [waiterName, setWaiterName] = useState('')
  const [cashierCode, setCashierCode] = useState('')
  const [availableCashiers, setAvailableCashiers] = useState<Array<{code: string, name: string}>>([])
  const [address, setAddress] = useState('')
  // الإكرامية وكلمة مرور المحفظة
  const [tipPercent, setTipPercent] = useState<number>(0)
  const [customTip, setCustomTip] = useState<string>('')
  const [walletPin, setWalletPin] = useState('')
  const [walletInfo, setWalletInfo] = useState<{balance: number, name: string} | null>(null)
  const [walletSetupOpen, setWalletSetupOpen] = useState(false)
  const [walletSetupMode, setWalletSetupMode] = useState<'create' | 'set_pin'>('create')
  const [walletSetupName, setWalletSetupName] = useState('')
  const [walletSetupPin, setWalletSetupPin] = useState('')
  const [walletSetupOldPin, setWalletSetupOldPin] = useState('')
  const [walletSetupLoading, setWalletSetupLoading] = useState(false)
  const [useBiometric, setUseBiometric] = useState(false)
  const [biometricEnabled, setBiometricEnabled] = useState(false)
  const [showWalletForm, setShowWalletForm] = useState(false)

  // فحص البصمة المحفوظة عند التحميل
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('biometric_enabled') === 'true'
      if (saved && isBiometricSupported()) {
        setBiometricEnabled(true)
      }
    }
  }, [])

  // --- طلب شحن المحفظة ---
  const [topupRequestOpen, setTopupRequestOpen] = useState(false)
  const [topupMethod, setTopupMethod] = useState<'bank_transfer' | 'cash'>('bank_transfer')
  const [topupAmount, setTopupAmount] = useState('')
  const [topupBankTxnLast4, setTopupBankTxnLast4] = useState('')
  const [topupReceiptFile, setTopupReceiptFile] = useState<File | null>(null)
  const [topupReceiptUrl, setTopupReceiptUrl] = useState<string | null>(null)
  const [topupUploading, setTopupUploading] = useState(false)
  const [topupSubmitting, setTopupSubmitting] = useState(false)

  // --- التقييمات ---
  const [reviewsOpen, setReviewsOpen] = useState<MenuItem | null>(null)
  const [reviewList, setReviewList] = useState<Review[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)
  const [reviewItem, setReviewItem] = useState<MenuItem | null>(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewName, setReviewName] = useState('')
  const [reviewSubmitting, setReviewSubmitting] = useState(false)

  // --- الإشعارات ---
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])

  // --- الميزة 6: التوصيات الذكية ---
  const [recommendations, setRecommendations] = useState<RecommendationSet | null>(null)
  const [recsLoading, setRecsLoading] = useState(false)
  const [recTab, setRecTab] = useState<string>('chef')

  // --- الميزة 3: التخصيصات ---
  const [customizeItem, setCustomizeItem] = useState<MenuItem | null>(null)
  const [customizeOpen, setCustomizeOpen] = useState(false)

  // --- الميزة 16: تفاصيل الطبق التفاعلية ---
  const [detailsItem, setDetailsItem] = useState<MenuItem | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)

  // --- الميزة 5: TTS (نطق اسم/وصف/سعر الطبق) ---
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const speakingRef = useRef<string | null>(null)

  // --- الميزة 10: مساعد الذكاء الاصطناعي ---
  const [aiOpen, setAiOpen] = useState(false)
  const [aiMood, setAiMood] = useState('hungry')
  const [aiPeople, setAiPeople] = useState('2')
  const [aiMeal, setAiMeal] = useState('lunch')
  const [aiWeather, setAiWeather] = useState('hot')
  const [aiBudget, setAiBudget] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiResult, setAiResult] = useState<AIResult | null>(null)

  // --- الميزة 11: تتبع الطلب المباشر ---
  const [trackOpen, setTrackOpen] = useState(false)
  const [trackPhone, setTrackPhone] = useState('')
  const [trackOrders, setTrackOrders] = useState<TrackedOrder[]>([])
  const [trackLoading, setTrackLoading] = useState(false)
  const [trackError, setTrackError] = useState<string | null>(null)
  const [lastTrackStatuses, setLastTrackStatuses] = useState<Record<string, string>>({})
  const [rateOrderNumber, setRateOrderNumber] = useState<string | null>(null)
  const [rateOrderValue, setRateOrderValue] = useState(5)
  const [rateOrderFeedback, setRateOrderFeedback] = useState('')

  // --- الميزة 15: الولاء ---
  const [loyaltyOpen, setLoyaltyOpen] = useState(false)
  const [loyaltyInfo, setLoyaltyInfo] = useState<LoyaltyInfo | null>(null)
  const [loyaltyLoading, setLoyaltyLoading] = useState(false)

  // ============================================================
  //                جلب المنيو
  // ============================================================
  const fetchMenu = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await fetch('/api/public/menu')
      if (!res.ok) throw new Error('فشل الاتصال بالخادم')
      const json = await res.json()
      setItems(json.items || [])
      setGrouped(json.grouped || {})
      setCategories(json.categories || [])
    } catch (e: any) {
      setLoadError(e.message || 'تعذر جلب القائمة. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchMenu()
  }, [fetchMenu])

  // جلب قائمة الكاشيرات النشطين (لكي يختار الزبون كود الكاشير)
  useEffect(() => {
    fetch('/api/public/cashiers')
      .then(r => r.json())
      .then(json => {
        if (json.cashiers) setAvailableCashiers(json.cashiers)
      })
      .catch(() => {})
  }, [])

  // مؤقت الطلب: عد تنازلي + تنظيف تلقائي + استدعاء cleanup API
  useEffect(() => {
    if (orderTimer === null || orderTimer <= 0) return

    // تحديث النص المنسق
    const mins = Math.floor(orderTimer / 60)
    const secs = orderTimer % 60
    setOrderTimerFormatted(`${mins}:${String(secs).padStart(2, '0')}`)

    // العد التنازلي
    const interval = setInterval(() => {
      setOrderTimer(prev => {
        if (prev === null || prev <= 1) {
          // انتهى الوقت - استدعاء cleanup
          setOrderExpired(true)
          // استدعاء API التنظيف
          fetch('/api/public/cleanup-orders').catch(() => {})
          return 0
        }
        const newVal = prev - 1
        const m = Math.floor(newVal / 60)
        const s = newVal % 60
        setOrderTimerFormatted(`${m}:${String(s).padStart(2, '0')}`)
        return newVal
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [orderTimer])

  // تنظيف دوري للطلبات منتهية الصلاحية (كل دقيقة)
  useEffect(() => {
    const interval = setInterval(() => {
      fetch('/api/public/cleanup-orders').catch(() => {})
    }, 60000) // كل دقيقة
    return () => clearInterval(interval)
  }, [])

  // جلب التوصيات عند تحميل الصفحة
  const fetchRecommendations = useCallback(async () => {
    setRecsLoading(true)
    try {
      const res = await fetch('/api/public/recommendations')
      const json = await res.json()
      setRecommendations({
        personalized: json.personalized || [],
        bestSellers: json.bestSellers || [],
        topRated: json.topRated || [],
        chefSpecials: json.chefSpecials || [],
        newDishes: json.newDishes || [],
      })
    } catch {
      // تجاهل
    } finally {
      setRecsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRecommendations()
  }, [fetchRecommendations])

  // ============================================================
  //                الإشعارات (كما هو)
  // ============================================================
  const fetchNotifications = useCallback(async () => {
    if (!customerPhone.trim()) {
      setNotifications([])
      return
    }
    try {
      const res = await fetch(`/api/public/notifications?phone=${encodeURIComponent(customerPhone.trim())}`)
      const json = await res.json()
      setNotifications(json.notifications || [])
    } catch {
      // تجاهل
    }
  }, [customerPhone])

  useEffect(() => {
    if (customerPhone.length >= 9) {
      fetchNotifications()
    }
  }, [customerPhone, fetchNotifications])

  useEffect(() => {
    if (!customerPhone.trim() || customerPhone.length < 9) return
    const interval = setInterval(fetchNotifications, 15000)
    return () => clearInterval(interval)
  }, [customerPhone, fetchNotifications])

  // ============================================================
  //          الميزة 15: جلب بيانات الولاء
  // ============================================================
  const fetchLoyalty = useCallback(async () => {
    if (!customerPhone.trim() || customerPhone.trim().length < 6) {
      setLoyaltyInfo(null)
      return
    }
    setLoyaltyLoading(true)
    try {
      const res = await fetch(`/api/public/loyalty?phone=${encodeURIComponent(customerPhone.trim())}`)
      const json = await res.json()
      setLoyaltyInfo(json)
    } catch {
      setLoyaltyInfo(null)
    } finally {
      setLoyaltyLoading(false)
    }
  }, [customerPhone])

  // عند إدخال رقم هاتف صحيح، اجلب بيانات الولاء تلقائياً
  useEffect(() => {
    if (customerPhone.length >= 9) {
      fetchLoyalty()
    } else {
      setLoyaltyInfo(null)
    }
  }, [customerPhone, fetchLoyalty])

  // ============================================================
  //                الفلترة
  // ============================================================
  const filteredItems = items.filter(it => {
    const name = getItemName(it, lang)
    const desc = getItemDesc(it, lang) || ''
    const matchSearch = !search ||
      name.toLowerCase().includes(search.toLowerCase()) ||
      desc.toLowerCase().includes(search.toLowerCase())
    const matchCat = activeCategory === 'all' || it.category === activeCategory
    return matchSearch && matchCat
  })

  // ============================================================
  //                السلة
  // ============================================================
  const cartCount = cart.reduce((s, it) => s + it.quantity, 0)
  const cartSubtotal = cart.reduce(
    (s, it) => s + (it.price + (it.customizationsPrice || 0)) * it.quantity,
    0
  )
  // حساب الإكرامية
  const tipAmount = useMemo(() => {
    if (tipPercent === -1) {
      // مخصص
      const v = parseFloat(customTip)
      return isNaN(v) ? 0 : v
    }
    return (cartSubtotal * tipPercent) / 100
  }, [tipPercent, customTip, cartSubtotal])
  const cartTotal = cartSubtotal + tipAmount

  // الميزة 3: فتح نافذة التخصيص عند الضغط على "أضف للسلة"
  const handleAddClick = (item: MenuItem) => {
    if (!item.isAvailable) {
      toast.error(t(lang, 'notAvailable'))
      return
    }
    // إذا كان له تخصيصات، افتح النافذة
    if (item.customizations && item.customizations.length > 0) {
      setCustomizeItem(item)
      setCustomizeOpen(true)
    } else {
      // أضف مباشرة
      addSimpleItem(item)
    }
  }

  const addSimpleItem = (item: MenuItem) => {
    const effectivePrice = item.discountedPrice ?? item.price
    setCart(prev => {
      const existing = prev.find(c => c.menuItemId === item.id && !c.customizations?.length)
      if (existing) {
        return prev.map(c =>
          c.menuItemId === item.id && !c.customizations?.length
            ? { ...c, quantity: c.quantity + 1 }
            : c
        )
      }
      return [...prev, {
        menuItemId: item.id,
        name: getItemName(item, lang),
        price: effectivePrice,
        quantity: 1,
      }]
    })
    toast.success(`${t(lang, 'add')}: ${getItemName(item, lang)}`)
  }

  // إضافة بند مخصص (من نافذة التخصيص)
  const addCustomizedItem = (
    item: MenuItem,
    selectedCustomizations: Customization[],
    customNotes: string
  ) => {
    const effectivePrice = item.discountedPrice ?? item.price
    const customizationsPrice = selectedCustomizations.reduce((s, c) => s + c.price, 0)
    const newCartItem: CartItem = {
      menuItemId: item.id,
      name: getItemName(item, lang),
      price: effectivePrice,
      quantity: 1,
      customizations: selectedCustomizations.map(c => ({
        id: c.id,
        name: c.name,
        price: c.price,
        type: c.type,
      })),
      customizationsPrice,
      notes: customNotes.trim() || undefined,
    }
    setCart(prev => [...prev, newCartItem])
    toast.success(`${t(lang, 'add')}: ${getItemName(item, lang)}`)
    setCustomizeOpen(false)
    setCustomizeItem(null)
  }

  const updateQty = (index: number, delta: number) => {
    setCart(prev =>
      prev
        .map((c, i) => i === index ? { ...c, quantity: Math.max(0, c.quantity + delta) } : c)
        .filter(c => c.quantity > 0)
    )
  }

  const removeFromCart = (index: number) => {
    setCart(prev => prev.filter((_, i) => i !== index))
  }

  // ============================================================
  //                الميزة 5: تحويل النص إلى كلام (TTS)
  // ============================================================
  const speakItem = (item: MenuItem) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      toast.error('المتصفح لا يدعم القراءة الصوتية')
      return
    }
    // إذا كان نفس البند قيد القراءة، أوقفه
    if (speakingRef.current === item.id) {
      window.speechSynthesis.cancel()
      setSpeakingId(null)
      speakingRef.current = null
      return
    }
    window.speechSynthesis.cancel()
    const name = getItemName(item, lang)
    const desc = getItemDesc(item, lang) || ''
    const effectivePrice = item.discountedPrice ?? item.price
    const text = `${name}. ${desc}. السعر ${effectivePrice} جنيه سوداني.`
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = lang === 'ar' ? 'ar-SA' : lang === 'en' ? 'en-US' : 'fr-FR'
    utter.rate = 0.95
    utter.onend = () => {
      setSpeakingId(null)
      speakingRef.current = null
    }
    utter.onerror = () => {
      setSpeakingId(null)
      speakingRef.current = null
    }
    speakingRef.current = item.id
    setSpeakingId(item.id)
    window.speechSynthesis.speak(utter)
  }

  // إيقاف كل القراءات عند إغلاق النوافذ
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  // ============================================================
  //                الميزة 10: مساعد الذكاء الاصطناعي
  // ============================================================
  const submitAI = async () => {
    setAiLoading(true)
    setAiResult(null)
    try {
      const res = await fetch('/api/public/ai-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mood: aiMood,
          peopleCount: parseInt(aiPeople) || 1,
          budget: aiBudget ? parseFloat(aiBudget) : undefined,
          weather: aiWeather,
          mealTime: aiMeal,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'فشل في توليد الاقتراحات')
      setAiResult(json)
    } catch (e: any) {
      toast.error(e.message || 'فشل في توليد الاقتراحات')
    } finally {
      setAiLoading(false)
    }
  }

  // ============================================================
  //                الميزة 11: تتبع الطلب
  // ============================================================
  const fetchTrackedOrders = async () => {
    if (!trackPhone.trim()) {
      setTrackError(t(lang, 'enterPhone'))
      return
    }
    setTrackLoading(true)
    setTrackError(null)
    try {
      const res = await fetch(`/api/public/order-tracking?phone=${encodeURIComponent(trackPhone.trim())}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'فشل في جلب الطلبات')
      const newOrders = json.orders || []

      // كشف تغيرات الحالة وتشغيل النغمات المناسبة
      const newStatuses: Record<string, string> = {}
      for (const order of newOrders) {
        newStatuses[order.orderNumber] = order.status
        const oldStatus = lastTrackStatuses[order.orderNumber]
        if (oldStatus && oldStatus !== order.status) {
          // الحالة تغيرت - شغل النغمة المناسبة
          if (order.status === 'confirmed') {
            playSound('order_confirmed')
            toast.success(`🔔 تم تأكيد طلبك ${order.orderNumber}!`, { duration: 5000 })
          } else if (order.status === 'preparing') {
            playSound('order_preparing')
            toast.info(`🍳 طلبك ${order.orderNumber} قيد التحضير الآن`, { duration: 5000 })
          } else if (order.status === 'ready') {
            playSound('order_ready')
            toast.success(`✅ طلبك ${order.orderNumber} جاهز للاستلام!`, { duration: 6000 })
          } else if (order.status === 'completed') {
            playSound('order_completed')
            toast.success(`🎉 تم تسليم طلبك ${order.orderNumber}. شكراً لك!`, { duration: 6000 })
          } else if (order.status === 'cancelled') {
            playSound('order_cancelled')
            toast.error(`❌ تم إلغاء طلبك ${order.orderNumber}`, { duration: 5000 })
          }
        }
      }
      setLastTrackStatuses(newStatuses)
      setTrackOrders(newOrders)
    } catch (e: any) {
      setTrackError(e.message)
      setTrackOrders([])
    } finally {
      setTrackLoading(false)
    }
  }

  // تحديث تلقائي للطلبات المتتبعة كل 15 ثانية (إذا كان الـ dialog مفتوحاً)
  useEffect(() => {
    if (!trackOpen || !trackPhone.trim()) return
    const interval = setInterval(() => {
      fetchTrackedOrders()
    }, 15000)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackOpen, trackPhone])

  // ============================================================
  //                فحص المحفظة الرقمية
  // ============================================================
  const checkWallet = async (phone: string) => {
    if (!phone.trim() || phone.trim().length < 9) {
      setWalletInfo(null)
      return
    }
    try {
      const res = await fetch(`/api/public/wallet-verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim(), pin: '0000' }), // PIN وهمي للفحص
      })
      const json = await res.json()

      if (json.requiresPinSetup) {
        // محفظة موجودة لكن بدون PIN
        setWalletInfo({ balance: json.balance || 0, name: '' })
      } else if (json.valid === false && json.error?.includes('غير صحيحة')) {
        // محفظة موجودة ولديها PIN (الخطأ يعني أن PIN الوهمي خاطئ - هذا جيد!)
        // نحتاج لجلب الرصيد بطريقة أخرى
        setWalletInfo({ balance: 0, name: '' })
        // نضع placeholder ونجلب الرصيد لاحقاً عند إدخال PIN الصحيح
      } else if (json.valid === true) {
        setWalletInfo({ balance: json.balance, name: json.name || '' })
      } else if (json.error?.includes('لا توجد محفظة')) {
        setWalletInfo(null)
      }
    } catch {
      // تجاهل
    }
  }

  // فحص المحفظة عند تغيير رقم الهاتف
  useEffect(() => {
    const timer = setTimeout(() => {
      if (customerPhone.trim().length >= 9 && paymentMethod === 'wallet') {
        checkWallet(customerPhone)
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [customerPhone, paymentMethod])

  // ============================================================
  //                إنشاء/تغيير محفظة
  // ============================================================
  const handleWalletSetup = async () => {
    if (!customerPhone.trim()) {
      toast.error(lang === 'ar' ? 'أدخل رقم الهاتف أولاً' : 'Enter phone first')
      return
    }
    if (!walletSetupPin || walletSetupPin.length < 4) {
      toast.error(lang === 'ar' ? 'كلمة المرور يجب أن تكون 4 أرقام على الأقل' : 'PIN must be 4+ digits')
      return
    }

    setWalletSetupLoading(true)
    try {
      const res = await fetch('/api/public/wallet-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: customerPhone.trim(),
          name: walletSetupName.trim() || undefined,
          pin: walletSetupPin,
          oldPin: walletSetupOldPin || undefined,
          action: walletSetupMode,
        }),
      })
      const json = await res.json()

      if (!res.ok) {
        toast.error(json.error || 'فشل')
        return
      }

      toast.success(json.message || 'تم بنجاح')
      setWalletSetupOpen(false)
      setWalletSetupPin('')
      setWalletSetupOldPin('')
      setWalletSetupName('')
      setWalletPin('')

      // إذا اختار البصمة، سجلها
      if (useBiometric && walletSetupMode === 'create') {
        const bioResult = await registerBiometric(json.customer?.id || customerPhone)
        if (bioResult.success) {
          setBiometricEnabled(true)
          localStorage.setItem('biometric_enabled', 'true')
          toast.success(lang === 'ar' ? '✅ تم تفعيل البصمة' : 'Biometric enabled')
        } else if (bioResult.error !== 'تم إلغاء العملية') {
          toast.error(bioResult.error || 'فشل تفعيل البصمة')
        }
      }

      // إعادة فتح صفحة الدفع + فحص المحفظة
      await checkWallet(customerPhone)
      setCheckoutOpen(true)
    } catch {
      toast.error('خطأ في الاتصال')
    } finally {
      setWalletSetupLoading(false)
    }
  }

  // ============================================================
  //                طلب شحن المحفظة
  // ============================================================
  const uploadReceipt = async (file: File): Promise<string | null> => {
    setTopupUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/wallet/upload-receipt', {
        method: 'POST',
        body: formData,
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في رفع الصورة')
        return null
      }
      return json.url
    } catch {
      toast.error('خطأ في رفع الصورة')
      return null
    } finally {
      setTopupUploading(false)
    }
  }

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      toast.error('حجم الصورة يتجاوز 10 ميجابايت')
      return
    }
    setTopupReceiptFile(file)
    const url = await uploadReceipt(file)
    setTopupReceiptUrl(url)
  }

  const submitTopupRequest = async () => {
    if (!customerPhone.trim()) {
      toast.error(lang === 'ar' ? 'أدخل رقم الهاتف أولاً' : 'Enter phone first')
      return
    }
    const amount = Number(topupAmount)
    if (!amount || amount <= 0) {
      toast.error(lang === 'ar' ? 'أدخل مبلغاً صحيحاً' : 'Enter valid amount')
      return
    }
    if (topupMethod === 'bank_transfer') {
      if (!topupBankTxnLast4 || !/^\d{4}$/.test(topupBankTxnLast4)) {
        toast.error(lang === 'ar' ? 'أدخل آخر 4 أرقام من رقم العملية' : 'Enter last 4 digits')
        return
      }
    }
    setTopupSubmitting(true)
    try {
      const res = await fetch('/api/public/wallet-topup-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: customerPhone.trim(),
          method: topupMethod,
          amount,
          bankTxnLast4: topupMethod === 'bank_transfer' ? topupBankTxnLast4 : undefined,
          bankReceiptUrl: topupMethod === 'bank_transfer' ? topupReceiptUrl : undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في إرسال الطلب')
        return
      }
      toast.success(
        lang === 'ar'
          ? 'تم إرسال طلب الشحن. سيتم شحن محفظتك بعد مراجعة المحاسب'
          : 'Topup request sent. Your wallet will be credited after review.'
      )
      // إغلاق وإعادة ضبط
      setTopupRequestOpen(false)
      setTopupAmount('')
      setTopupBankTxnLast4('')
      setTopupReceiptFile(null)
      setTopupReceiptUrl(null)
    } catch {
      toast.error('خطأ في الاتصال')
    } finally {
      setTopupSubmitting(false)
    }
  }

  const submitOrderRating = async () => {
    if (!rateOrderNumber) return
    try {
      const res = await fetch('/api/public/order-rating', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: rateOrderNumber,
          rating: rateOrderValue,
          feedback: rateOrderFeedback,
          customerPhone: trackPhone || customerPhone,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      toast.success(json.message || 'شكراً لتقييمك!')
      setRateOrderNumber(null)
      setRateOrderFeedback('')
      setRateOrderValue(5)
      // إعادة جلب
      if (trackPhone) fetchTrackedOrders()
    } catch (e: any) {
      toast.error(e.message || 'فشل في إرسال التقييم')
    }
  }

  // ============================================================
  //                إرسال الطلب
  // ============================================================
  const handleSubmitOrder = async () => {
    if (cart.length === 0) {
      toast.error(t(lang, 'cartEmpty'))
      return
    }
    if (!customerPhone.trim() && paymentMethod === 'wallet') {
      toast.error('يجب إدخال رقم الهاتف للدفع من المحفظة')
      return
    }
    if (orderType === 'takeaway') {
      if (!customerPhone.trim()) {
        toast.error('رقم الهاتف مطلوب للطلبات السفرية')
        return
      }
      if (!address.trim()) {
        toast.error('العنوان مطلوب للطلبات السفرية')
        return
      }
    }
    // التحقق من اختيار كود الكاشير
    if (availableCashiers.length > 0 && !cashierCode.trim()) {
      toast.error(lang === 'ar' ? 'يجب اختيار كود الكاشير المسؤول' : 'Please select a cashier code')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/public/place-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          tableNumber: tableNumber.trim(),
          items: cart,
          paymentMethod,
          notes: notes.trim(),
          orderType,
          waiterName: waiterName.trim(),
          address: address.trim(),
          cashierCode: cashierCode || undefined,
          tip: tipAmount,
          walletPin: paymentMethod === 'wallet' ? walletPin : undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        throw new Error(json.error || 'فشل في إرسال الطلب')
      }
      setLastOrder(json.order)
      setOrderExpired(false)
      // بدء المؤقت: 10 دقائق = 600 ثانية
      setOrderTimer(600)
      setCart([])
      setCheckoutOpen(false)
      setCustomerName(''); setTableNumber(''); setNotes('')
      setWaiterName(''); setAddress('')
      setCashierCode('')
      setPaymentMethod('cash')
      setOrderType('dine_in')
      setTipPercent(0); setCustomTip(''); setWalletPin('')
      toast.success(json.message)
    } catch (e: any) {
      toast.error(e.message || 'فشل في إرسال الطلب')
    } finally {
      setSubmitting(false)
    }
  }

  // التقييمات (من الكود الأصلي)
  const openReviews = async (item: MenuItem) => {
    setReviewsOpen(item)
    setReviewsLoading(true)
    try {
      const res = await fetch(`/api/public/reviews?menuItemId=${item.id}`)
      const json = await res.json()
      setReviewList(json.reviews || [])
    } catch {
      toast.error('تعذر جلب التقييمات')
    } finally {
      setReviewsLoading(false)
    }
  }

  const openReviewDialog = (item: MenuItem) => {
    setReviewItem(item)
    setReviewRating(5)
    setReviewComment('')
    setReviewName(customerName || '')
    setReviewDialogOpen(true)
  }

  const submitReview = async () => {
    if (!reviewItem) return
    if (!reviewComment.trim() && !reviewName.trim()) {
      toast.error('أضف تعليقاً أو اسمك على الأقل')
      return
    }
    setReviewSubmitting(true)
    try {
      const res = await fetch('/api/public/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          menuItemId: reviewItem.id,
          customerName: reviewName.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          rating: reviewRating,
          comment: reviewComment.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      toast.success('شكراً لك! تم إضافة تقييمك')
      setReviewDialogOpen(false)
      fetchMenu()
      if (reviewsOpen?.id === reviewItem.id) {
        openReviews(reviewItem)
      }
    } catch (e: any) {
      toast.error(e.message || 'فشل في إضافة التقييم')
    } finally {
      setReviewSubmitting(false)
    }
  }

  const unreadCount = notifications.length

  // ============================================================
  //                العرض (JSX)
  // ============================================================
  return (
    <div className="min-h-screen bg-gradient-to-b from-accent/20 to-background">
      {/* لافتة المطعم في الأعلى */}
      <div className="w-full bg-black">
        { }
        <img
          src="/menu-banner.png"
          alt="لافتة مطعم التكية"
          className="w-full max-h-[300px] object-cover object-center"
        />
      </div>

      {/* رأس الصفحة */}
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-md border-b shadow-sm">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <a href="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" />
              {t(lang, 'back')}
            </a>
            <div className="text-center flex-1">
              <h1 className="text-base font-bold">{RESTAURANT_INFO.name}</h1>
              <p className="text-xs text-primary">{RESTAURANT_INFO.subtitle}</p>
            </div>
            <div className="flex items-center gap-1">
              {/* الميزة 11: زر تتبع الطلب */}
              <button
                onClick={() => setTrackOpen(true)}
                className="p-2 rounded-lg hover:bg-muted transition-colors"
                aria-label={t(lang, 'trackOrder')}
                title={t(lang, 'trackOrder')}
              >
                <Package className="h-5 w-5" />
              </button>
              {/* الميزة 15: زر الولاء */}
              <button
                onClick={() => { setLoyaltyOpen(true); fetchLoyalty() }}
                className="p-2 rounded-lg hover:bg-muted transition-colors"
                aria-label={t(lang, 'loyalty')}
                title={t(lang, 'loyalty')}
              >
                <Crown className="h-5 w-5" />
              </button>
              {/* الميزة 7: تبديل اللغة */}
              <LanguageSwitcher lang={lang} onChange={changeLang} />
              <button
                onClick={() => setNotificationsOpen(true)}
                className="relative p-2 rounded-lg hover:bg-muted transition-colors"
                aria-label={t(lang, 'notifications')}
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -left-1 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full h-4 min-w-4 px-1 flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* شعار المطعم */}
      <div className="bg-primary text-primary-foreground py-6">
        <div className="container mx-auto px-4 text-center">
          <div className="inline-flex w-14 h-14 rounded-2xl bg-primary-foreground/20 items-center justify-center mb-2">
            <Utensils className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold">{RESTAURANT_INFO.name}</h2>
          <p className="text-sm opacity-90">{RESTAURANT_INFO.subtitle}</p>
          <div className="flex items-center justify-center gap-4 mt-2 text-xs opacity-90">
            <span className="flex items-center gap-1">
              <MapPin className="h-3 w-3" /> {RESTAURANT_INFO.address}
            </span>
            <span className="flex items-center gap-1" dir="ltr">
              <Phone className="h-3 w-3" /> {RESTAURANT_INFO.phones[0]}
            </span>
          </div>
        </div>
      </div>

      {/* تنبيه رقم الهاتف للاطلاع على الإشعارات */}
      {customerPhone && customerPhone.length >= 9 && unreadCount > 0 && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-sm text-amber-800">
          لديك {unreadCount} إشعار جديد. <button onClick={() => setNotificationsOpen(true)} className="font-bold underline">عرض</button>
        </div>
      )}

      {/* الميزة 15: بطاقة الولاء المصغّرة عند إدخال الهاتف */}
      {loyaltyInfo?.customer && (
        <button
          onClick={() => { setLoyaltyOpen(true) }}
          className="w-full bg-gradient-to-l from-amber-50 to-yellow-50 border-b border-amber-200 px-4 py-3 text-right hover:bg-amber-100/50 transition-colors"
        >
          <div className="container mx-auto max-w-4xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <TierIcon tier={loyaltyInfo.customer.tier} className="h-9 w-9" />
              <div>
                <p className="text-sm font-bold text-amber-900">
                  {t(lang, 'loyalty')} - {loyaltyInfo.customer.tierLabel}
                </p>
                <p className="text-xs text-amber-700">
                  {loyaltyInfo.customer.loyaltyPoints} {t(lang, 'points')} · {formatCurrency(loyaltyInfo.customer.pointsValue)}
                </p>
              </div>
            </div>
            <div className="flex-1 max-w-32">
              <Progress value={loyaltyInfo.customer.progressToNext} className="h-2" />
              {loyaltyInfo.customer.nextTier && (
                <p className="text-[10px] text-amber-600 mt-1 text-center">
                  {formatCurrency(loyaltyInfo.customer.remainingToNext)} → {loyaltyInfo.customer.nextTierLabel}
                </p>
              )}
            </div>
          </div>
        </button>
      )}

      {/* الميزة 6: قسم التوصيات الذكية */}
      {!loading && !loadError && recommendations && (
        <RecommendationsSection
          recs={recommendations}
          loading={recsLoading}
          lang={lang}
          recTab={recTab}
          setRecTab={setRecTab}
          onAdd={handleAddClick}
          onDetails={(item) => { setDetailsItem(item); setDetailsOpen(true) }}
        />
      )}

      {/* البحث */}
      <div className="sticky top-[60px] z-20 bg-background/95 backdrop-blur border-b">
        <div className="container mx-auto px-4 py-3">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t(lang, 'search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9"
            />
          </div>
          {/* فئات أفقية */}
          <div className="flex gap-2 mt-3 overflow-x-auto pb-2 scrollbar-thin">
            <button
              onClick={() => setActiveCategory('all')}
              className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                activeCategory === 'all'
                  ? 'bg-primary text-primary-foreground shadow-md scale-105'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              🍽️ {t(lang, 'all')}
            </button>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-1 ${
                  activeCategory === cat
                    ? 'bg-primary text-primary-foreground shadow-md scale-105'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
              >
                <span>{getCategoryIcon(cat)}</span>
                <span>{cat}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* القائمة */}
      <main className="container mx-auto px-4 py-4 pb-32">
        {loading ? (
          <div className="flex flex-col justify-center items-center py-20 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">{t(lang, 'loading')}</p>
          </div>
        ) : loadError ? (
          <div className="py-20 text-center">
            <AlertCircle className="h-12 w-12 mx-auto mb-3 text-destructive" />
            <p className="text-destructive mb-4 px-4">{loadError}</p>
            <Button onClick={fetchMenu} variant="outline">
              <RefreshCw className="h-4 w-4 ml-2" /> {t(lang, 'retry')}
            </Button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground">
            <Utensils className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>{t(lang, 'noItems')}</p>
          </div>
        ) : (
          <div className="space-y-8">
            {activeCategory === 'all' ? (
              Object.entries(grouped).map(([category, catItems]) => (
                <section key={category}>
                  <div className="flex items-center gap-2 mb-4 px-1">
                    <span className="text-2xl">{getCategoryIcon(category)}</span>
                    <h2 className="text-xl font-bold">{category}</h2>
                    <span className="text-sm text-muted-foreground">({catItems.length})</span>
                    <div className="flex-1 h-px bg-border mr-2"></div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {catItems.map(item => (
                      <MenuItemCard
                        key={item.id}
                        item={item}
                        lang={lang}
                        speaking={speakingId === item.id}
                        onAdd={handleAddClick}
                        onViewReviews={openReviews}
                        onAddReview={openReviewDialog}
                        onSpeak={speakItem}
                        onDetails={(it) => { setDetailsItem(it); setDetailsOpen(true) }}
                      />
                    ))}
                  </div>
                </section>
              ))
            ) : (
              <section>
                <div className="flex items-center gap-2 mb-4 px-1">
                  <span className="text-2xl">{getCategoryIcon(activeCategory)}</span>
                  <h2 className="text-xl font-bold">{activeCategory}</h2>
                  <span className="text-sm text-muted-foreground">({filteredItems.length})</span>
                  <div className="flex-1 h-px bg-border mr-2"></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredItems.map(item => (
                    <MenuItemCard
                      key={item.id}
                      item={item}
                      lang={lang}
                      speaking={speakingId === item.id}
                      onAdd={handleAddClick}
                      onViewReviews={openReviews}
                      onAddReview={openReviewDialog}
                      onSpeak={speakItem}
                      onDetails={(it) => { setDetailsItem(it); setDetailsOpen(true) }}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {/* زر السلة العائم */}
      {cart.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-full max-w-md px-4">
          <Button
            onClick={() => setCartOpen(true)}
            className="w-full h-14 rounded-full shadow-lg flex items-center justify-between px-6"
            size="lg"
          >
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              <span className="font-medium">{cartCount} {lang === 'ar' ? 'صنف' : lang === 'fr' ? 'articles' : 'items'}</span>
            </div>
            <span className="font-bold">{formatCurrency(cartTotal)}</span>
          </Button>
        </div>
      )}

      {/* الميزة 10: زر مساعد الذكاء الاصطناعي العائم */}
      <button
        onClick={() => setAiOpen(true)}
        className="fixed bottom-24 right-4 z-40 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:scale-110 transition-transform"
        aria-label={t(lang, 'aiSuggest')}
        title={t(lang, 'aiSuggest')}
      >
        <Bot className="h-6 w-6" />
        <span className="absolute -top-1 -right-1 text-[10px] bg-amber-400 text-black rounded-full h-5 min-w-5 px-1 flex items-center justify-center font-bold">AI</span>
      </button>

      {/* ============================================================ */}
      {/*                نافذة السلة (مع الميزة 20: إكرامية + دفع)     */}
      {/* ============================================================ */}
      <Dialog open={cartOpen} onOpenChange={setCartOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" /> {t(lang, 'cart')}
            </DialogTitle>
            <DialogDescription>{t(lang, 'reviewCart')}</DialogDescription>
          </DialogHeader>

          {cart.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">{t(lang, 'cartEmpty')}</p>
          ) : (
            <div className="space-y-3">
              <ScrollArea className="max-h-[260px] -mx-2 px-2">
                <div className="space-y-2">
                  {cart.map((item, idx) => (
                    <div key={idx} className="p-2 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{item.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatCurrency(item.price + (item.customizationsPrice || 0))} × {item.quantity}
                          </p>
                          {/* عرض التخصيصات المختارة */}
                          {item.customizations && item.customizations.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {item.customizations.map(c => (
                                <span key={c.id} className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                                  {c.name}
                                  {c.price > 0 && ` +${formatCurrency(c.price)}`}
                                </span>
                              ))}
                            </div>
                          )}
                          {item.notes && (
                            <p className="text-[10px] text-amber-600 mt-1">📝 {item.notes}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="outline" type="button" onClick={() => updateQty(idx, -1)} className="h-7 w-7 p-0">
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-6 text-center text-sm font-medium">{item.quantity}</span>
                          <Button size="sm" variant="outline" type="button" onClick={() => updateQty(idx, 1)} className="h-7 w-7 p-0">
                            <Plus className="h-3 w-3" />
                          </Button>
                          <Button size="sm" variant="ghost" type="button" onClick={() => removeFromCart(idx)} className="h-7 w-7 p-0 text-destructive">
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>

              {/* الميزة 20: الإكرامية */}
              <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-100">
                <Label className="text-xs font-medium mb-2 block">{t(lang, 'tip')}</Label>
                <div className="flex gap-2 flex-wrap">
                  {[
                    { v: 0, label: '0%' },
                    { v: 5, label: '5%' },
                    { v: 10, label: '10%' },
                    { v: 15, label: '15%' },
                    { v: -1, label: t(lang, 'custom') },
                  ].map(opt => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => setTipPercent(opt.v)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                        tipPercent === opt.v
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'bg-background border hover:bg-muted'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {tipPercent === -1 && (
                  <Input
                    type="number"
                    value={customTip}
                    onChange={(e) => setCustomTip(e.target.value)}
                    placeholder={t(lang, 'custom')}
                    className="mt-2 h-8 text-sm"
                    dir="ltr"
                  />
                )}
                {tipAmount > 0 && (
                  <p className="text-xs text-amber-700 mt-2">
                    {t(lang, 'tip')}: {formatCurrency(tipAmount)}
                  </p>
                )}
              </div>

              <div className="p-3 rounded-lg bg-muted space-y-1">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>{lang === 'ar' ? 'المجموع الفرعي' : 'Subtotal'}</span>
                  <span>{formatCurrency(cartSubtotal)}</span>
                </div>
                {tipAmount > 0 && (
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>{t(lang, 'tip')}</span>
                    <span>{formatCurrency(tipAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base pt-1 border-t">
                  <span>{t(lang, 'total')}</span>
                  <span className="text-primary">{formatCurrency(cartTotal)}</span>
                </div>
              </div>

              <Button
                onClick={() => { setCartOpen(false); setCheckoutOpen(true) }}
                className="w-full"
                size="lg"
              >
                {t(lang, 'continue')}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ============================================================ */}
      {/*     نافذة إتمام الطلب (مع الميزة 20: دفع المحفظة + كلمة المرور) */}
      {/* ============================================================ */}
      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t(lang, 'confirmOrder')}</DialogTitle>
            <DialogDescription>{t(lang, 'orderSummary')}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* اختيار نوع الطلب */}
            <div className="space-y-2">
              <Label>{t(lang, 'orderType')}</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOrderType('dine_in')}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    orderType === 'dine_in' ? 'border-primary bg-primary/10' : 'border-border'
                  }`}
                >
                  <div className="text-center">
                    <p className="text-2xl mb-1">🍽️</p>
                    <p className="text-sm font-medium">{t(lang, 'dineIn')}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType('takeaway')}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    orderType === 'takeaway' ? 'border-primary bg-primary/10' : 'border-border'
                  }`}
                >
                  <div className="text-center">
                    <p className="text-2xl mb-1">🛍️</p>
                    <p className="text-sm font-medium">{t(lang, 'takeaway')}</p>
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="customerName">{t(lang, 'name')}</Label>
              <Input
                id="customerName"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t(lang, 'name')}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="customerPhone">{t(lang, 'phone')} *</Label>
              <Input
                id="customerPhone"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="0123456789"
                dir="ltr"
                required
              />
              <p className="text-xs text-muted-foreground">
                {lang === 'ar' ? 'يُستخدم لربط الطلب بمحفظتك وتلقي إشعارات حالة الطلب' : 'Used to link with your wallet and notifications'}
              </p>
              {customerPhone.length >= 9 && unreadCount > 0 && (
                <p className="text-xs text-amber-600 flex items-center gap-1">
                  <Bell className="h-3 w-3" />
                  {unreadCount} {t(lang, 'notifications')}
                </p>
              )}
            </div>

            {orderType === 'dine_in' && (
              <div className="space-y-2">
                <Label htmlFor="tableNumber">{t(lang, 'tableNumber')}</Label>
                <Input
                  id="tableNumber"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder="5"
                />
              </div>
            )}

            {orderType === 'takeaway' && (
              <div className="space-y-2">
                <Label htmlFor="address">{t(lang, 'address')} *</Label>
                <Input
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t(lang, 'address')}
                  required
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="waiterName">{t(lang, 'waiter')}</Label>
              <Input
                id="waiterName"
                value={waiterName}
                onChange={(e) => setWaiterName(e.target.value)}
              />
            </div>

            {/* اختيار كود الكاشير */}
            {availableCashiers.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="cashierCode">
                  {lang === 'ar' ? '👨‍💼 كود الكاشير المسؤول' : lang === 'en' ? '👨‍💼 Cashier Code' : '👨‍💼 Code du caissier'}
                  <span className="text-red-500 ml-1">*</span>
                </Label>
                <select
                  id="cashierCode"
                  value={cashierCode}
                  onChange={(e) => setCashierCode(e.target.value)}
                  className="w-full p-3 rounded-lg border-2 border-border bg-background text-foreground"
                  required
                >
                  <option value="">
                    {lang === 'ar' ? 'اختر الكاشير المسؤول' : lang === 'en' ? 'Select cashier' : 'Sélectionner le caissier'}
                  </option>
                  {availableCashiers.map(c => (
                    <option key={c.code} value={c.code}>
                      {c.code} - {c.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  {lang === 'ar'
                    ? 'سيستلم هذا الكاشير طلبك ويقوم بمحاسبتك'
                    : lang === 'en'
                    ? 'This cashier will receive your order and process payment'
                    : 'Ce caissier recevra votre commande et procédera au paiement'}
                </p>
              </div>
            )}

            {/* طريقة الدفع */}
            <div className="space-y-2">
              <Label>{t(lang, 'paymentMethod')}</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    paymentMethod === 'cash' ? 'border-primary bg-primary/10' : 'border-border'
                  }`}
                >
                  <div className="text-center">
                    <Wallet className="h-5 w-5 mx-auto mb-1" />
                    <p className="text-sm font-medium">{t(lang, 'cash')}</p>
                    <p className="text-xs text-muted-foreground">{lang === 'ar' ? 'عند الاستلام' : 'On delivery'}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('wallet')}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    paymentMethod === 'wallet' ? 'border-primary bg-primary/10' : 'border-border'
                  }`}
                >
                  <div className="text-center">
                    <Wallet className="h-5 w-5 mx-auto mb-1" />
                    <p className="text-sm font-medium">{t(lang, 'wallet')}</p>
                    <p className="text-xs text-muted-foreground">{lang === 'ar' ? 'شحن مسبق' : 'Prepaid'}</p>
                  </div>
                </button>
              </div>
              {paymentMethod === 'wallet' && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-3">
                  {/* حالة المحفظة */}
                  {walletInfo ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between bg-white rounded-lg p-2 border border-amber-300">
                        <div>
                          <p className="text-xs text-muted-foreground">{lang === 'ar' ? 'رصيد المحفظة' : 'Balance'}</p>
                          <p className="text-lg font-bold text-amber-700">{formatCurrency(walletInfo.balance)}</p>
                        </div>
                        <Badge className="bg-green-500 text-white">✓ {lang === 'ar' ? 'محفظة نشطة' : 'Active'}</Badge>
                      </div>
                      {/* حقل PIN + زر البصمة */}
                      <div className="space-y-1">
                        <Label htmlFor="walletPin" className="text-xs flex items-center gap-1">
                          <Lock className="h-3 w-3" />
                          {t(lang, 'walletPin')}
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            id="walletPin"
                            type="password"
                            value={walletPin}
                            onChange={(e) => setWalletPin(e.target.value)}
                            placeholder="****"
                            dir="ltr"
                            className="h-8 flex-1"
                          />
                          {biometricEnabled && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 px-3"
                              onClick={async () => {
                                const result = await verifyBiometric()
                                if (result.success) {
                                  setWalletPin('__biometric_verified__')
                                  toast.success(lang === 'ar' ? '✅ تم التحقق بالبصمة' : 'Biometric verified')
                                } else {
                                  toast.error(result.error || 'فشل التحقق')
                                }
                              }}
                            >
                              <Fingerprint className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => { 
                          setWalletSetupMode('set_pin')
                          setShowWalletForm(true)
                        }}
                        className="text-xs text-blue-600 hover:underline"
                      >
                        {lang === 'ar' ? 'نسيت كلمة المرور؟ تغيير PIN' : 'Forgot PIN? Reset'}
                      </button>
                    </div>
                  ) : showWalletForm ? (
                    /* نموذج إنشاء المحفظة - يظهر مكان رسالة "لا توجد محفظة" */
                    <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-blue-700 flex items-center gap-1">
                          <Wallet className="h-4 w-4" />
                          {walletSetupMode === 'create'
                            ? (lang === 'ar' ? '💳 إنشاء محفظة جديدة' : 'Create Wallet')
                            : (lang === 'ar' ? '🔑 تغيير كلمة المرور' : 'Change PIN')}
                        </h4>
                        <button type="button" onClick={() => setShowWalletForm(false)}>
                          <X className="h-4 w-4 text-muted-foreground" />
                        </button>
                      </div>

                      {walletSetupMode === 'create' && (
                        <div>
                          <Label className="text-xs font-semibold">{lang === 'ar' ? 'الاسم' : 'Name'}</Label>
                          <Input
                            value={walletSetupName}
                            onChange={(e) => setWalletSetupName(e.target.value)}
                            placeholder={lang === 'ar' ? 'اسمك الكامل' : 'Your name'}
                            className="mt-1 h-8"
                          />
                        </div>
                      )}

                      {walletSetupMode === 'set_pin' && (
                        <div>
                          <Label className="text-xs font-semibold">{lang === 'ar' ? 'كلمة المرور الحالية' : 'Current PIN'}</Label>
                          <Input
                            type="password"
                            value={walletSetupOldPin}
                            onChange={(e) => setWalletSetupOldPin(e.target.value)}
                            placeholder="****"
                            dir="ltr"
                            className="mt-1 h-8"
                          />
                        </div>
                      )}

                      <div>
                        <Label className="text-xs font-semibold flex items-center gap-1">
                          <Lock className="h-3 w-3" />
                          {lang === 'ar' ? 'كلمة مرور المحفظة (PIN)' : 'Wallet PIN'}
                        </Label>
                        <Input
                          type="password"
                          value={walletSetupPin}
                          onChange={(e) => setWalletSetupPin(e.target.value)}
                          placeholder="****"
                          dir="ltr"
                          className="mt-1 h-8"
                          maxLength={6}
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          {lang === 'ar' ? '4-6 أرقام' : '4-6 digits'}
                        </p>
                      </div>

                      {/* البصمة */}
                      <div className="flex items-center gap-2 bg-white rounded-lg p-2 border border-blue-200">
                        <input
                          type="checkbox"
                          id="useBiometric"
                          checked={useBiometric}
                          onChange={(e) => setUseBiometric(e.target.checked)}
                          className="w-4 h-4"
                        />
                        <Label htmlFor="useBiometric" className="text-xs flex items-center gap-1 cursor-pointer">
                          <Fingerprint className="h-3 w-3 text-blue-600" />
                          {lang === 'ar' ? 'تفعيل البصمة (Touch ID / Face ID)' : 'Enable Biometric'}
                        </Label>
                      </div>

                      <div className="flex gap-2">
                        <Button type="button" variant="outline" size="sm" className="flex-1" onClick={() => setShowWalletForm(false)}>
                          {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1"
                          disabled={walletSetupLoading}
                          onClick={async () => {
                            if (!customerPhone.trim()) {
                              toast.error(lang === 'ar' ? 'أدخل رقم الهاتف أولاً' : 'Enter phone first')
                              return
                            }
                            if (!walletSetupPin || walletSetupPin.length < 4) {
                              toast.error(lang === 'ar' ? 'كلمة المرور 4 أرقام على الأقل' : 'PIN must be 4+')
                              return
                            }
                            setWalletSetupLoading(true)
                            try {
                              const res = await fetch('/api/public/wallet-setup', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  phone: customerPhone.trim(),
                                  name: walletSetupName.trim() || undefined,
                                  pin: walletSetupPin,
                                  oldPin: walletSetupOldPin || undefined,
                                  action: walletSetupMode,
                                }),
                              })
                              const json = await res.json()
                              if (!res.ok) {
                                toast.error(json.error || 'فشل')
                                return
                              }
                              toast.success(json.message || 'تم بنجاح')
                              setShowWalletForm(false)
                              setWalletSetupPin('')
                              setWalletSetupOldPin('')
                              setWalletSetupName('')
                              setWalletPin('')
                              if (useBiometric && walletSetupMode === 'create') {
                                const bioResult = await registerBiometric(customerPhone)
                                if (bioResult.success) {
                                  setBiometricEnabled(true)
                                  localStorage.setItem('biometric_enabled', 'true')
                                  toast.success(lang === 'ar' ? '✅ تم تفعيل البصمة' : 'Biometric enabled')
                                }
                              }
                              await checkWallet(customerPhone)
                            } catch {
                              toast.error('خطأ في الاتصال')
                            } finally {
                              setWalletSetupLoading(false)
                            }
                          }}
                        >
                          {walletSetupLoading
                            ? (lang === 'ar' ? 'جارٍ...' : '...')
                            : (walletSetupMode === 'create'
                              ? (lang === 'ar' ? 'إنشاء' : 'Create')
                              : (lang === 'ar' ? 'تغيير' : 'Change'))
                          }
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-red-50 border border-red-300 rounded-lg p-2">
                      <p className="text-xs text-red-700 font-semibold">
                        {lang === 'ar' ? '⚠️ لا توجد محفظة بهذا الرقم' : 'No wallet found'}
                      </p>
                      <p className="text-xs text-red-600 mt-1">
                        {lang === 'ar' ? 'رقم الهاتف: ' + customerPhone : 'Phone: ' + customerPhone}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        className="mt-2 w-full"
                        onClick={() => { 
                          setWalletSetupMode('create')
                          setShowWalletForm(true)
                        }}
                      >
                        {lang === 'ar' ? '💳 إنشاء محفظة جديدة' : 'Create wallet'}
                      </Button>
                    </div>
                  )}

                  {/* زر شحن المحفظة */}
                  {walletInfo && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="w-full border-amber-400 text-amber-700 hover:bg-amber-100"
                      onClick={() => {
                        setTopupMethod('bank_transfer')
                        setTopupAmount('')
                        setTopupBankTxnLast4('')
                        setTopupReceiptFile(null)
                        setTopupReceiptUrl(null)
                        setTopupRequestOpen(true)
                      }}
                    >
                      <Wallet className="h-4 w-4 ml-1" />
                      {lang === 'ar' ? 'شحن المحفظة' : 'Top up wallet'}
                    </Button>
                  )}

                  <p className="text-xs text-amber-700">
                    {lang === 'ar' ? 'سيتم خصم المبلغ من رصيد محفظتك' : 'Amount will be deducted from your wallet'}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">{t(lang, 'notes')}</Label>
              <Input
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: بدون بصل، حار...' : 'e.g. no onions, spicy...'}
              />
            </div>

            {/* ملخص الطلب */}
            <div className="p-3 rounded-lg bg-muted space-y-1">
              <div className="flex justify-between text-sm">
                <span>{lang === 'ar' ? 'المجموع الفرعي' : 'Subtotal'}</span>
                <span>{formatCurrency(cartSubtotal)}</span>
              </div>
              {tipAmount > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>{t(lang, 'tip')}</span>
                  <span>{formatCurrency(tipAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base pt-1 border-t">
                <span>{t(lang, 'total')}</span>
                <span className="text-primary">{formatCurrency(cartTotal)}</span>
              </div>
            </div>


            <Button
              onClick={handleSubmitOrder}
              disabled={submitting || showWalletForm}
              className="w-full"
              size="lg"
            >
              {submitting && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              {t(lang, 'sendOrder')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* نافذة نجاح الطلب */}
      <Dialog open={!!lastOrder} onOpenChange={(o) => !o && setLastOrder(null)}>
        <DialogContent className="max-w-md">
          <div className="text-center py-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-bold mb-2">{t(lang, 'orderReceived')}</h3>
            <p className="text-muted-foreground mb-4">
              {lang === 'ar' ? 'رقم طلبك:' : 'Order #:'}{' '}
              <span className="font-mono font-bold text-primary">{lastOrder?.orderNumber}</span>
            </p>
            {lastOrder?.paymentMethod === 'wallet' ? (
              <p className="text-sm bg-emerald-50 text-emerald-700 p-3 rounded-lg mb-4">
                {lang === 'ar' ? `تم خصم ${formatCurrency(lastOrder?.total)} من محفظتك` : `Deducted ${formatCurrency(lastOrder?.total)} from wallet`}
              </p>
            ) : (
              <p className="text-sm bg-muted p-3 rounded-lg mb-4">
                {lang === 'ar' ? 'سيتم تأكيد طلبك قريباً. الدفع نقداً عند الاستلام.' : 'Your order will be confirmed soon. Cash on delivery.'}
              </p>
            )}

            {/* مؤقت سحب الطلب + رسالة للكاشير */}
            {!orderExpired && orderTimer !== null && orderTimer > 0 ? (
              <div className="bg-amber-50 border-2 border-amber-300 p-4 rounded-lg mb-4">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Clock className="h-5 w-5 text-amber-600" />
                  <span className="font-bold text-amber-700">
                    {lang === 'ar' ? 'سيتم سحب الطلب خلال' : 'Order will be withdrawn in'}
                  </span>
                </div>
                <div className="text-3xl font-mono font-bold text-amber-600 mb-2">
                  {orderTimerFormatted}
                </div>
                <p className="text-xs text-amber-700">
                  {lang === 'ar'
                    ? '⚠️ الرجاء من الكاشير محاسبة الطلب قبل انتهاء الوقت'
                    : '⚠️ Cashier must process payment before time expires'}
                </p>
              </div>
            ) : orderExpired ? (
              <div className="bg-red-50 border-2 border-red-300 p-4 rounded-lg mb-4">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                  <span className="font-bold text-red-700">
                    {lang === 'ar' ? 'تم سحب الطلب' : 'Order withdrawn'}
                  </span>
                </div>
                <p className="text-sm text-red-600">
                  {lang === 'ar'
                    ? 'لم يتم تأكيد الطلب في الوقت المحدد وتم سحبه تلقائياً'
                    : 'Order was not confirmed in time and has been withdrawn'}
                </p>
              </div>
            ) : null}

            <p className="text-xs text-muted-foreground mb-4 flex items-center justify-center gap-1">
              <Bell className="h-3 w-3" />
              {lang === 'ar' ? 'ستتلقى إشعارات بحالة طلبك على رقم هاتفك' : 'You will receive order status notifications'}
            </p>
            <Button
              onClick={() => {
                setLastOrder(null)
                setOrderTimer(null)
                setOrderExpired(false)
                fetchMenu()
              }}
              variant="outline"
              className="w-full"
            >
              {t(lang, 'continueBrowsing')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ============================================================ */}
      {/*                الميزة 3: نافذة التخصيص التفاعلي              */}
      {/* ============================================================ */}
      {customizeItem && (
        <CustomizeDialog
          key={`customize-${customizeItem.id}`}
          item={customizeItem}
          open={customizeOpen}
          onOpenChange={setCustomizeOpen}
          lang={lang}
          onConfirm={addCustomizedItem}
        />
      )}

      {/* ============================================================ */}
      {/*     الميزة 16: نافذة تفاصيل الطبق التفاعلية                  */}
      {/* ============================================================ */}
      {detailsItem && (
        <DishDetailsDialog
          key={`details-${detailsItem.id}`}
          item={detailsItem}
          open={detailsOpen}
          onOpenChange={setDetailsOpen}
          lang={lang}
          onAdd={handleAddClick}
          onViewReviews={openReviews}
          onAddReview={openReviewDialog}
          speaking={speakingId === detailsItem.id}
          onSpeak={speakItem}
        />
      )}

      {/* نافذة التقييمات */}
      <Dialog open={!!reviewsOpen} onOpenChange={(o) => !o && setReviewsOpen(null)}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star className="h-5 w-5 text-amber-500" />
              {t(lang, 'reviews')}: {reviewsOpen ? getItemName(reviewsOpen, lang) : ''}
            </DialogTitle>
            <DialogDescription>
              {reviewsOpen && (
                <span className="flex items-center gap-2 mt-1">
                  <span className="flex items-center gap-1">
                    <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                    <span className="font-bold">{reviewsOpen.avgRating}</span>
                  </span>
                  <span className="text-muted-foreground">
                    ({reviewsOpen.totalReviews} {lang === 'ar' ? 'تقييم' : 'reviews'})
                  </span>
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {reviewsLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : reviewList.length === 0 ? (
              <div className="text-center py-8">
                <MessageSquare className="h-10 w-10 mx-auto mb-2 text-muted-foreground opacity-50" />
                <p className="text-muted-foreground text-sm">{t(lang, 'noReviews')}</p>
                <p className="text-muted-foreground text-xs">
                  {lang === 'ar' ? 'كن أول من يقيّم هذا الطبق!' : 'Be the first to review!'}
                </p>
              </div>
            ) : (
              <ScrollArea className="max-h-[400px] -mx-2 px-2">
                <div className="space-y-3">
                  {reviewList.map(review => (
                    <div key={review.id} className="p-3 rounded-lg bg-muted/50">
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-medium text-sm">{review.customerName || (lang === 'ar' ? 'زبون' : 'Customer')}</p>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map(n => (
                            <Star
                              key={n}
                              className={`h-3 w-3 ${
                                n <= review.rating
                                  ? 'fill-amber-500 text-amber-500'
                                  : 'text-muted-foreground'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      {review.comment && (
                        <p className="text-sm text-muted-foreground">{review.comment}</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(review.createdAt).toLocaleDateString('ar-SD')}
                      </p>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}

            {reviewsOpen && (
              <Button
                onClick={() => openReviewDialog(reviewsOpen)}
                variant="outline"
                className="w-full"
              >
                <Star className="h-4 w-4 ml-2" />
                {t(lang, 'addReview')}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* نافذة إضافة تقييم */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t(lang, 'addReview')}: {reviewItem ? getItemName(reviewItem, lang) : ''}</DialogTitle>
            <DialogDescription>{lang === 'ar' ? 'شاركنا رأيك في هذا الطبق' : 'Share your opinion'}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t(lang, 'rate')} *</Label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className="p-1"
                  >
                    <Star
                      className={`h-8 w-8 transition-colors ${
                        n <= reviewRating
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-muted-foreground hover:text-amber-400'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reviewName">{t(lang, 'name')}</Label>
              <Input
                id="reviewName"
                value={reviewName}
                onChange={(e) => setReviewName(e.target.value)}
                placeholder={t(lang, 'name')}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reviewComment">{t(lang, 'comment')}</Label>
              <Textarea
                id="reviewComment"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={lang === 'ar' ? 'كيف كان الطعم؟ هل تنصح به؟' : 'How was the taste?'}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>{t(lang, 'cancel')}</Button>
            <Button onClick={submitReview} disabled={reviewSubmitting}>
              {reviewSubmitting && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              {t(lang, 'sendReview')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* نافذة الإشعارات */}
      <Dialog open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              {t(lang, 'notifications')}
            </DialogTitle>
            <DialogDescription>
              {customerPhone
                ? `${lang === 'ar' ? 'مرتبطة برقم:' : 'Linked to:'} ${customerPhone}`
                : (lang === 'ar' ? 'أدخل رقم هاتفك في نموذج الطلب لرؤية إشعاراتك' : 'Enter your phone in the order form')}
            </DialogDescription>
          </DialogHeader>

          {notifications.length === 0 ? (
            <div className="text-center py-8">
              <Bell className="h-10 w-10 mx-auto mb-2 text-muted-foreground opacity-50" />
              <p className="text-muted-foreground text-sm">{t(lang, 'noNotifications')}</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[500px] -mx-2 px-2">
              <div className="space-y-2">
                {notifications.map(notif => (
                  <div key={notif.id} className="p-3 rounded-lg bg-muted/50 border-r-4 border-primary">
                    <p className="text-sm">{notif.message}</p>
                    {notif.reference && (
                      <p className="text-xs text-muted-foreground mt-1 font-mono">
                        {lang === 'ar' ? 'طلب' : 'Order'}: {notif.reference}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(notif.createdAt).toLocaleString('ar-SD')}
                    </p>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      {/* ============================================================ */}
      {/*     الميزة 10: نافذة مساعد الذكاء الاصطناعي                  */}
      {/* ============================================================ */}
      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-primary" />
              {t(lang, 'aiSuggest')}
            </DialogTitle>
            <DialogDescription>
              {lang === 'ar' ? 'أخبرنا عن احتياجك ونقترح لك الأنسب' : 'Tell us your needs and we suggest the best'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">{t(lang, 'peopleCount')}</Label>
                <Select value={aiPeople} onValueChange={setAiPeople}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1</SelectItem>
                    <SelectItem value="2">2</SelectItem>
                    <SelectItem value="3">3</SelectItem>
                    <SelectItem value="4">4</SelectItem>
                    <SelectItem value="5">5+</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t(lang, 'budget')}</Label>
                <Input
                  type="number"
                  value={aiBudget}
                  onChange={(e) => setAiBudget(e.target.value)}
                  placeholder="0"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t(lang, 'mood')}</Label>
                <Select value={aiMood} onValueChange={setAiMood}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hungry">{t(lang, 'hungry')} 🍖</SelectItem>
                    <SelectItem value="light">{t(lang, 'light')} 🥗</SelectItem>
                    <SelectItem value="celebratory">{t(lang, 'celebratory')} 🎉</SelectItem>
                    <SelectItem value="healthy">{t(lang, 'healthy')} 🌱</SelectItem>
                    <SelectItem value="spicy">{t(lang, 'spicy')} 🌶️</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t(lang, 'mealTime')}</Label>
                <Select value={aiMeal} onValueChange={setAiMeal}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="breakfast">{t(lang, 'breakfast')}</SelectItem>
                    <SelectItem value="lunch">{t(lang, 'lunch')}</SelectItem>
                    <SelectItem value="dinner">{t(lang, 'dinner')}</SelectItem>
                    <SelectItem value="snack">{t(lang, 'snack')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs">{t(lang, 'weather')}</Label>
                <Select value={aiWeather} onValueChange={setAiWeather}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hot">{t(lang, 'hot')} ☀️</SelectItem>
                    <SelectItem value="cold">{t(lang, 'cold')} ❄️</SelectItem>
                    <SelectItem value="rainy">{t(lang, 'rainy')} 🌧️</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button onClick={submitAI} disabled={aiLoading} className="w-full" size="lg">
              {aiLoading && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              <Bot className="h-4 w-4 ml-2" /> {t(lang, 'suggest')}
            </Button>

            {/* النتائج */}
            {aiResult && (
              <div className="space-y-3 pt-2 border-t">
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 text-sm">
                  <p className="font-medium">{aiResult.message}</p>
                </div>

                {/* الباقة المقترحة */}
                {aiResult.bundle && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <Gift className="h-4 w-4 text-amber-600" />
                      <p className="font-bold text-amber-900 text-sm">{t(lang, 'bundle')}: {aiResult.bundle.name}</p>
                    </div>
                    <ul className="text-xs text-amber-800 space-y-1 mb-2">
                      {aiResult.bundle.items.map((bi, i) => (
                        <li key={i} className="flex justify-between">
                          <span>{getItemName(bi, lang)} × {bi.quantity}</span>
                          <span>{formatCurrency((bi.discountedPrice || bi.price) * bi.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex justify-between font-bold text-sm border-t border-amber-300 pt-2">
                      <span>{t(lang, 'total')}</span>
                      <span>{formatCurrency(aiResult.bundle.totalPrice)}</span>
                    </div>
                    {aiResult.bundle.savings > 0 && (
                      <p className="text-xs text-emerald-600 mt-1">
                        {lang === 'ar' ? 'توفير:' : 'Savings:'} {formatCurrency(aiResult.bundle.savings)}
                      </p>
                    )}
                    <Button
                      size="sm"
                      className="w-full mt-2"
                      onClick={() => {
                        aiResult.bundle!.items.forEach(bi => {
                          const effectivePrice = bi.discountedPrice ?? bi.price
                          for (let i = 0; i < bi.quantity; i++) {
                            addSimpleItem(bi)
                          }
                          // ضبط الكمية الصحيحة (لأن addSimpleItem يزيد 1 في كل مرة)
                        })
                        // بدلاً من ذلك نضيف مرة واحدة بعدّة كميات يدوياً
                        setCart(prev => {
                          aiResult.bundle!.items.forEach(bi => {
                            const effectivePrice = bi.discountedPrice ?? bi.price
                            const existing = prev.find(c => c.menuItemId === bi.id && !c.customizations?.length)
                            if (existing) {
                              prev = prev.map(c =>
                                c.menuItemId === bi.id && !c.customizations?.length
                                  ? { ...c, quantity: c.quantity + bi.quantity - 1 }
                                  : c
                              )
                            } else {
                              prev = [...prev, {
                                menuItemId: bi.id,
                                name: getItemName(bi, lang),
                                price: effectivePrice,
                                quantity: bi.quantity,
                              }]
                            }
                          })
                          return [...prev]
                        })
                        toast.success(lang === 'ar' ? 'تمت إضافة الباقة للسلة' : 'Bundle added to cart')
                        setAiOpen(false)
                      }}
                    >
                      {t(lang, 'addToCart')}
                    </Button>
                  </div>
                )}

                {/* قائمة الأطباق المقترحة */}
                <div className="space-y-2">
                  {aiResult.recommendations.slice(0, 6).map(rec => (
                    <div key={rec.id} className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 border">
                      {/* match score */}
                      <div className="flex-shrink-0 w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                        {rec.matchScore}%
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{getItemName(rec, lang)}</p>
                        <p className="text-xs text-muted-foreground">
                          {rec.category} · {formatCurrency(rec.discountedPrice ?? rec.price)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleAddClick(rec as MenuItem)}
                        disabled={!rec.isAvailable}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ============================================================ */}
      {/*     الميزة 11: نافذة تتبع الطلب المباشر                       */}
      {/* ============================================================ */}
      <Dialog open={trackOpen} onOpenChange={setTrackOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              {t(lang, 'orderTracking')}
            </DialogTitle>
            <DialogDescription>
              {lang === 'ar' ? 'أدخل رقم هاتفك لعرض كل طلباتك وحالاتها' : 'Enter your phone to view your orders'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex gap-2">
              <Input
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
                placeholder={t(lang, 'enterPhone')}
                dir="ltr"
                onKeyDown={(e) => e.key === 'Enter' && fetchTrackedOrders()}
              />
              <Button onClick={fetchTrackedOrders} disabled={trackLoading}>
                {trackLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              </Button>
            </div>

            {trackError && (
              <p className="text-sm text-destructive">{trackError}</p>
            )}

            {!trackLoading && trackOrders.length === 0 && !trackError && trackPhone && (
              <div className="text-center py-6">
                <Package className="h-10 w-10 mx-auto mb-2 text-muted-foreground opacity-50" />
                <p className="text-muted-foreground text-sm">{t(lang, 'noOrders')}</p>
              </div>
            )}

            <ScrollArea className="max-h-[60vh] -mx-2 px-2">
              <div className="space-y-3">
                {trackOrders.map(order => (
                  <div key={order.orderNumber} className="p-3 rounded-lg border bg-card">
                    {/* رأس الطلب */}
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-mono font-bold text-sm">{order.orderNumber}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(order.createdAt).toLocaleDateString('ar-SD')}
                        </p>
                      </div>
                      <OrderStatusBadge status={order.status} lang={lang} />
                    </div>

                    {/* البنود */}
                    <div className="text-xs text-muted-foreground space-y-0.5 mb-3">
                      {order.items.map((it, i) => (
                        <div key={i} className="flex justify-between">
                          <span>{it.name} × {it.quantity}</span>
                          <span>{formatCurrency(it.total)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between border-t pt-2 mb-3">
                      <span className="text-sm font-bold">{t(lang, 'total')}</span>
                      <span className="text-sm font-bold text-primary">{formatCurrency(order.total)}</span>
                    </div>

                    {/* شريط التتبع (Timeline) */}
                    <OrderTimeline status={order.status} />

                    {/* زر التقييم للطلبات المكتملة */}
                    {order.status === 'completed' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full mt-3"
                        onClick={() => {
                          setRateOrderNumber(order.orderNumber)
                          setRateOrderValue(5)
                          setRateOrderFeedback('')
                        }}
                      >
                        <Star className="h-3 w-3 ml-1" />
                        {t(lang, 'rateOrder')}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>

      {/* نافذة تقييم الطلب */}
      <Dialog open={!!rateOrderNumber} onOpenChange={(o) => !o && setRateOrderNumber(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t(lang, 'rateOrder')}</DialogTitle>
            <DialogDescription className="font-mono">{rateOrderNumber}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-1 py-2">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" onClick={() => setRateOrderValue(n)} className="p-1">
                  <Star className={`h-8 w-8 transition-colors ${n <= rateOrderValue ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground hover:text-amber-400'}`} />
                </button>
              ))}
            </div>
            <Textarea
              value={rateOrderFeedback}
              onChange={(e) => setRateOrderFeedback(e.target.value)}
              placeholder={lang === 'ar' ? 'ملاحظاتك...' : 'Your feedback...'}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRateOrderNumber(null)}>{t(lang, 'cancel')}</Button>
            <Button onClick={submitOrderRating}>{t(lang, 'sendReview')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============================================================ */}
      {/*     الميزة 15: نافذة الولاء                                   */}
      {/* ============================================================ */}
      <Dialog open={loyaltyOpen} onOpenChange={setLoyaltyOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              {t(lang, 'loyalty')}
            </DialogTitle>
            <DialogDescription>
              {lang === 'ar' ? 'برنامج الولاء والمكافآت' : 'Loyalty & rewards'}
            </DialogDescription>
          </DialogHeader>

          {!customerPhone.trim() && (
            <div className="bg-muted/50 p-4 rounded-lg text-center">
              <Crown className="h-10 w-10 mx-auto mb-2 text-amber-500/50" />
              <p className="text-sm text-muted-foreground">
                {lang === 'ar' ? 'أدخل رقم هاتفك في نموذج الطلب لعرض عضويتك' : 'Enter your phone in the order form to view your membership'}
              </p>
            </div>
          )}

          {loyaltyLoading && (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          )}

          {!loyaltyLoading && customerPhone.trim() && loyaltyInfo?.customer && (
            <LoyaltyCard info={loyaltyInfo} lang={lang} />
          )}

          {!loyaltyLoading && customerPhone.trim() && loyaltyInfo && !loyaltyInfo.customer && (
            <div className="bg-muted/50 p-4 rounded-lg text-center">
              <User className="h-10 w-10 mx-auto mb-2 text-muted-foreground opacity-50" />
              <p className="text-sm text-muted-foreground">
                {loyaltyInfo.message || (lang === 'ar' ? 'لا يوجد حساب مرتبط بهذا الرقم' : 'No account linked to this number')}
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                {lang === 'ar' ? 'أنشئ طلبك الأول للانضمام لبرنامج الولاء!' : 'Place your first order to join!'}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ============================================================
//                مكوّن تبديل اللغة (Language Switcher)
// ============================================================

function LanguageSwitcher({ lang, onChange }: { lang: Language; onChange: (l: Language) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="p-2 rounded-lg hover:bg-muted transition-colors flex items-center gap-1"
        aria-label="Language"
        title="Language"
      >
        <Languages className="h-5 w-5" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 mt-1 bg-popover border rounded-lg shadow-lg z-20 min-w-32 overflow-hidden">
            {[
              { code: 'ar' as Language, label: '🇸🇩 عربي' },
              { code: 'en' as Language, label: '🇬🇧 English' },
              { code: 'fr' as Language, label: '🇫🇷 Français' },
            ].map(opt => (
              <button
                key={opt.code}
                onClick={() => { onChange(opt.code); setOpen(false) }}
                className={`w-full text-right px-3 py-2 text-sm hover:bg-muted transition-colors ${lang === opt.code ? 'bg-primary/10 font-medium' : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ============================================================
//                مكوّن قسم التوصيات الذكية
// ============================================================

function RecommendationsSection({
  recs, loading, lang, recTab, setRecTab, onAdd, onDetails,
}: {
  recs: RecommendationSet
  loading: boolean
  lang: Language
  recTab: string
  setRecTab: (v: string) => void
  onAdd: (item: MenuItem) => void
  onDetails: (item: MenuItem) => void
}) {
  const [scrollRef, setScrollRef] = useState<HTMLDivElement | null>(null)

  const scrollBy = (delta: number) => {
    if (scrollRef) scrollRef.scrollBy({ left: delta, behavior: 'smooth' })
  }

  const tabs = [
    { id: 'chef', label: t(lang, 'chefPicks'), items: recs.chefSpecials, icon: '👨‍🍳' },
    { id: 'best', label: t(lang, 'bestSellers'), items: recs.bestSellers, icon: '🔥' },
    { id: 'top', label: t(lang, 'topRated'), items: recs.topRated, icon: '⭐' },
    { id: 'new', label: t(lang, 'newDishes'), items: recs.newDishes, icon: '✨' },
  ]

  const activeTab = tabs.find(tb => tb.id === recTab) || tabs[0]
  const activeItems = activeTab.items

  if (loading) return null
  if (activeItems.length === 0) return null

  return (
    <section className="bg-gradient-to-b from-primary/5 to-transparent py-4 border-b">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            {t(lang, 'recommendations')}
          </h3>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => scrollBy(-300)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => scrollBy(300)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* تبويبات التوصيات */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3">
          {tabs.map(tb => (
            <button
              key={tb.id}
              onClick={() => setRecTab(tb.id)}
              disabled={tb.items.length === 0}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1 ${
                recTab === tb.id
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80 disabled:opacity-40'
              }`}
            >
              <span>{tb.icon}</span>
              <span>{tb.label}</span>
              <span className="opacity-60">({tb.items.length})</span>
            </button>
          ))}
        </div>

        {/* Carousel أفقي */}
        <div
          ref={setScrollRef}
          className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin"
          style={{ scrollSnapType: 'x mandatory' }}
        >
          {activeItems.map(item => (
            <div
              key={item.id}
              className="flex-shrink-0 w-56 bg-card rounded-xl border shadow-sm overflow-hidden hover:shadow-md transition-shadow"
              style={{ scrollSnapAlign: 'start' }}
            >
              <button
                onClick={() => onDetails(item)}
                className="block w-full text-right"
              >
                <div className="aspect-video bg-muted relative overflow-hidden">
                  { }
                  <img
                    src={getDishImage(item.imageUrl, item.category)}
                    alt={getItemName(item, lang)}
                    className="w-full h-full object-cover"
                  />
                  {/* شارة سريعة */}
                  {item.discountPercent && item.discountPercent > 0 ? (
                    <div className="absolute top-1 right-1 bg-red-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                      -{item.discountPercent}%
                    </div>
                  ) : null}
                </div>
                <div className="p-2">
                  <p className="font-bold text-sm line-clamp-1">{getItemName(item, lang)}</p>
                  <p className="text-xs text-muted-foreground line-clamp-1 mb-1">
                    {getItemDesc(item, lang) || item.category}
                  </p>
                </div>
              </button>
              <div className="px-2 pb-2 flex items-center justify-between gap-1">
                <span className="font-bold text-sm text-primary">
                  {formatCurrency(item.discountedPrice ?? item.price)}
                </span>
                <Button
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => onAdd(item)}
                  disabled={!item.isAvailable}
                >
                  <Plus className="h-3 w-3 ml-1" /> {t(lang, 'add')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ============================================================
//                مكوّن بطاقة الطبق (MenuItemCard)
//                الميزات: 1 (فيديو) + 2 (شارات) + 5 (TTS) + 16 (تفاصيل)
// ============================================================

function MenuItemCard({
  item, lang, speaking, onAdd, onViewReviews, onAddReview, onSpeak, onDetails,
}: {
  item: MenuItem
  lang: Language
  speaking: boolean
  onAdd: (item: MenuItem) => void
  onViewReviews: (item: MenuItem) => void
  onAddReview: (item: MenuItem) => void
  onSpeak: (item: MenuItem) => void
  onDetails: (item: MenuItem) => void
}) {
  const dishImage = getDishImage(item.imageUrl, item.category)
  const categoryIcon = getCategoryIcon(item.category)
  const name = getItemName(item, lang)
  const desc = getItemDesc(item, lang)
  const effectivePrice = item.discountedPrice ?? item.price
  const hasVideo = !!item.videoUrl
  const [showVideo, setShowVideo] = useState(true)

  // الشارات الذكية (Feature 2)
  const badges = useMemo(() => {
    const arr: { label: string; color: string; icon?: React.ReactNode }[] = []
    if (item.isSpicy) arr.push({ label: t(lang, 'spicy'), color: 'bg-red-100 text-red-700', icon: <Flame className="h-3 w-3" /> })
    if (item.isVegetarian) arr.push({ label: t(lang, 'healthy'), color: 'bg-green-100 text-green-700', icon: <Leaf className="h-3 w-3" /> })
    if (item.isGlutenFree) arr.push({ label: lang === 'ar' ? 'بدون جلوتين' : 'Gluten free', color: 'bg-amber-100 text-amber-700', icon: <Wheat className="h-3 w-3" /> })
    if (item.isNew) arr.push({ label: t(lang, 'newDishes'), color: 'bg-emerald-100 text-emerald-700', icon: <Sparkles className="h-3 w-3" /> })
    if (item.isChefSpecial) arr.push({ label: t(lang, 'chefPicks'), color: 'bg-purple-100 text-purple-700', icon: <ChefHat className="h-3 w-3" /> })
    if (item.isBestSeller) arr.push({ label: t(lang, 'bestSellers'), color: 'bg-orange-100 text-orange-700', icon: <TrendingUp className="h-3 w-3" /> })
    if ((item.discountPercent ?? 0) > 0) arr.push({ label: `${item.discountPercent}% ${lang === 'ar' ? 'خصم' : 'off'}`, color: 'bg-red-600 text-white', icon: <Tag className="h-3 w-3" /> })
    if (item.avgRating > 0) arr.push({ label: `${item.avgRating}⭐`, color: 'bg-amber-100 text-amber-800' })
    return arr
  }, [item, lang])

  return (
    <Card className={`overflow-hidden hover:shadow-lg transition-all duration-300 hover:-translate-y-1 ${!item.isAvailable ? 'opacity-60' : ''}`}>
      {/* صورة أو فيديو الطبق */}
      <div className="aspect-video bg-muted overflow-hidden relative group">
        {/* الميزة 16: النقر على الصورة يفتح التفاصيل */}
        <button
          onClick={() => onDetails(item)}
          className="block w-full h-full"
          aria-label={name}
        >
          {/* الميزة 1: الفيديو القصير */}
          {hasVideo && showVideo ? (
            <video
              src={item.videoUrl!}
              autoPlay
              muted
              loop
              playsInline
              className="w-full h-full object-cover"
              onError={() => setShowVideo(false)}
            />
          ) : (
             
            <img
              src={dishImage}
              alt={name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              onError={(e) => { e.currentTarget.style.display = 'none' }}
            />
          )}
        </button>

        {/* أيقونة الفئة */}
        <div className="absolute top-2 right-2 bg-black/50 backdrop-blur-sm text-white text-xs px-2 py-1 rounded-full pointer-events-none">
          {categoryIcon} {item.category}
        </div>

        {/* الميزة 1: زر التبديل بين الصورة والفيديو */}
        {hasVideo && (
          <button
            onClick={(e) => { e.stopPropagation(); setShowVideo(s => !s) }}
            className="absolute top-2 left-2 bg-black/60 backdrop-blur-sm text-white p-1.5 rounded-full hover:bg-black/80 transition-colors"
            title={showVideo ? t(lang, 'showImage') : t(lang, 'showVideo')}
          >
            {showVideo ? <ImageIcon className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
          </button>
        )}

        {/* شارة غير متاح */}
        {!item.isAvailable && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center pointer-events-none">
            <span className="bg-red-600 text-white text-sm font-bold px-3 py-1 rounded-full">
              {t(lang, 'notAvailable')}
            </span>
          </div>
        )}

        {/* وقت التحضير */}
        {item.prepTime && (
          <div className="absolute bottom-2 left-2 bg-black/50 backdrop-blur-sm text-white text-xs px-2 py-1 rounded-full flex items-center gap-1 pointer-events-none">
            ⏱ {item.prepTime} {lang === 'ar' ? 'د' : 'min'}
          </div>
        )}
      </div>

      <CardContent className="p-4">
        {/* الميزة 2: الشارات الذكية */}
        {badges.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {badges.slice(0, 4).map((b, i) => (
              <span key={i} className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full flex items-center gap-0.5 ${b.color}`}>
                {b.icon}
                {b.label}
              </span>
            ))}
            {badges.length > 4 && (
              <span className="text-[10px] text-muted-foreground px-1 py-0.5">+{badges.length - 4}</span>
            )}
          </div>
        )}

        {/* الاسم */}
        <h4 className="font-bold text-base mb-1 line-clamp-1">{name}</h4>

        {/* الوصف */}
        {desc && (
          <p className="text-xs text-muted-foreground mb-3 line-clamp-2 min-h-[2rem]">{desc}</p>
        )}

        {/* التقييم */}
        {item.totalReviews > 0 ? (
          <button
            onClick={() => onViewReviews(item)}
            className="flex items-center gap-1.5 mb-3 text-xs hover:underline"
          >
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map(n => (
                <Star
                  key={n}
                  className={`h-3.5 w-3.5 ${n <= Math.round(item.avgRating) ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground'}`}
                />
              ))}
            </div>
            <span className="font-bold">{item.avgRating}</span>
            <span className="text-muted-foreground">({item.totalReviews})</span>
          </button>
        ) : (
          <div className="mb-3 text-xs text-muted-foreground">{t(lang, 'noReviews')}</div>
        )}

        {/* السعر والأزرار */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t">
          <div className="flex flex-col">
            {(item.discountPercent ?? 0) > 0 ? (
              <>
                <span className="text-[10px] text-muted-foreground line-through">{formatCurrency(item.price)}</span>
                <span className="text-lg font-bold text-primary">{formatCurrency(effectivePrice)}</span>
              </>
            ) : (
              <span className="text-lg font-bold text-primary">{formatCurrency(effectivePrice)}</span>
            )}
          </div>
          <div className="flex gap-1">
            {/* الميزة 5: زر القراءة الصوتية */}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onSpeak(item)}
              className="px-2"
              title={speaking ? t(lang, 'stopReading') : t(lang, 'readAloud')}
              aria-label={speaking ? t(lang, 'stopReading') : t(lang, 'readAloud')}
            >
              {speaking ? <Square className="h-4 w-4 text-red-500" /> : <Mic className="h-4 w-4" />}
            </Button>
            {/* زر إضافة تقييم */}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onAddReview(item)}
              className="px-2"
              title={t(lang, 'addReview')}
            >
              <Star className="h-4 w-4" />
            </Button>
            {/* زر إضافة للسلة - يفتح نافذة التخصيص */}
            <Button
              size="sm"
              onClick={() => onAdd(item)}
              disabled={!item.isAvailable}
              className="px-4"
            >
              <Plus className="h-4 w-4 ml-1" /> {t(lang, 'add')}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
//                الميزة 3: نافذة التخصيص التفاعلي
// ============================================================

function CustomizeDialog({
  item, open, onOpenChange, lang, onConfirm,
}: {
  item: MenuItem | null
  open: boolean
  onOpenChange: (o: boolean) => void
  lang: Language
  onConfirm: (item: MenuItem, selected: Customization[], notes: string) => void
}) {
  const [selectedAddons, setSelectedAddons] = useState<Set<string>>(new Set())
  const [selectedSizes, setSelectedSizes] = useState<string | null>(null)
  const [selectedSpice, setSelectedSpice] = useState<string | null>(null)
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({})
  const [customNotes, setCustomNotes] = useState('')

  if (!item) return null

  const customizations = item.customizations || []
  const addons = customizations.filter(c => c.type === 'addon')
  const sizes = customizations.filter(c => c.type === 'size')
  const spiceLevels = customizations.filter(c => c.type === 'spice_level')
  const options = customizations.filter(c => c.type === 'option')

  // حساب السعر النهائي
  const basePrice = item.discountedPrice ?? item.price
  const addonsPrice = addons
    .filter(a => selectedAddons.has(a.id))
    .reduce((s, a) => s + a.price, 0)
  const sizePrice = sizes.find(s => s.id === selectedSizes)?.price || 0
  const spicePrice = spiceLevels.find(s => s.id === selectedSpice)?.price || 0
  const optionsPrice = Object.values(selectedOptions).reduce((s, id) => {
    const opt = options.find(o => o.id === id)
    return s + (opt?.price || 0)
  }, 0)
  const finalPrice = basePrice + addonsPrice + sizePrice + spicePrice + optionsPrice

  // تجميع التخصيصات المختارة
  const selectedAll: Customization[] = []
  addons.filter(a => selectedAddons.has(a.id)).forEach(a => selectedAll.push(a))
  if (selectedSizes) {
    const sz = sizes.find(s => s.id === selectedSizes)
    if (sz) selectedAll.push(sz)
  }
  if (selectedSpice) {
    const sp = spiceLevels.find(s => s.id === selectedSpice)
    if (sp) selectedAll.push(sp)
  }
  Object.values(selectedOptions).forEach(id => {
    const opt = options.find(o => o.id === id)
    if (opt) selectedAll.push(opt)
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Utensils className="h-5 w-5" />
            {getItemName(item, lang)}
          </DialogTitle>
          <DialogDescription>
            {lang === 'ar' ? 'خصص طلبك ثم أضفه للسلة' : 'Customize your order then add to cart'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* الإضافات (multi-select) */}
          {addons.length > 0 && (
            <div className="space-y-2">
              <Label className="font-medium flex items-center gap-1">
                <Plus className="h-4 w-4" /> {t(lang, 'addons')}
              </Label>
              <div className="space-y-1.5">
                {addons.map(a => (
                  <label key={a.id} className="flex items-center gap-2 p-2 rounded-lg border hover:bg-muted/50 cursor-pointer">
                    <Checkbox
                      checked={selectedAddons.has(a.id)}
                      onCheckedChange={(v) => {
                        setSelectedAddons(prev => {
                          const next = new Set(prev)
                          if (v) next.add(a.id)
                          else next.delete(a.id)
                          return next
                        })
                      }}
                    />
                    <span className="flex-1 text-sm">{a.name}</span>
                    {a.price > 0 && (
                      <span className="text-xs text-primary font-medium">+{formatCurrency(a.price)}</span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* الحجم (radio) */}
          {sizes.length > 0 && (
            <div className="space-y-2">
              <Label className="font-medium">{t(lang, 'size')}</Label>
              <RadioGroup value={selectedSizes || undefined} onValueChange={setSelectedSizes}>
                {sizes.map(s => (
                  <label key={s.id} className="flex items-center gap-2 p-2 rounded-lg border hover:bg-muted/50 cursor-pointer">
                    <RadioGroupItem value={s.id} id={`size-${s.id}`} />
                    <span className="flex-1 text-sm">{s.name}</span>
                    {s.price > 0 && (
                      <span className="text-xs text-primary font-medium">+{formatCurrency(s.price)}</span>
                    )}
                  </label>
                ))}
              </RadioGroup>
            </div>
          )}

          {/* مستوى الحراوة (radio) */}
          {spiceLevels.length > 0 && (
            <div className="space-y-2">
              <Label className="font-medium flex items-center gap-1">
                <Flame className="h-4 w-4" /> {t(lang, 'spiceLevel')}
              </Label>
              <RadioGroup value={selectedSpice || undefined} onValueChange={setSelectedSpice}>
                {spiceLevels.map(s => (
                  <label key={s.id} className="flex items-center gap-2 p-2 rounded-lg border hover:bg-muted/50 cursor-pointer">
                    <RadioGroupItem value={s.id} id={`spice-${s.id}`} />
                    <span className="flex-1 text-sm">{s.name}</span>
                    {s.price > 0 && (
                      <span className="text-xs text-primary font-medium">+{formatCurrency(s.price)}</span>
                    )}
                  </label>
                ))}
              </RadioGroup>
            </div>
          )}

          {/* خيارات (radio per group) - معاملة كل خيار كمجموعة منفصلة */}
          {options.length > 0 && (
            <div className="space-y-2">
              <Label className="font-medium">{t(lang, 'options')}</Label>
              <div className="grid grid-cols-2 gap-2">
                {options.map(o => (
                  <label
                    key={o.id}
                    className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                      selectedOptions['group'] === o.id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="option-group"
                      checked={selectedOptions['group'] === o.id}
                      onChange={() => setSelectedOptions({ group: o.id })}
                      className="h-4 w-4 accent-primary"
                    />
                    <span className="flex-1 text-sm">{o.name}</span>
                    {o.price > 0 && (
                      <span className="text-xs text-primary font-medium">+{formatCurrency(o.price)}</span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* ملاحظات */}
          <div className="space-y-2">
            <Label htmlFor="custom-notes">{t(lang, 'notes')}</Label>
            <Textarea
              id="custom-notes"
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: بدون بصل، حار...' : 'e.g. no onions, spicy...'}
              rows={2}
            />
          </div>

          {/* السعر النهائي */}
          <div className="p-3 rounded-lg bg-muted space-y-1">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>{lang === 'ar' ? 'السعر الأساسي' : 'Base price'}</span>
              <span>{formatCurrency(basePrice)}</span>
            </div>
            {(addonsPrice + sizePrice + spicePrice + optionsPrice) > 0 && (
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>{lang === 'ar' ? 'الإضافات' : 'Add-ons'}</span>
                <span>+{formatCurrency(addonsPrice + sizePrice + spicePrice + optionsPrice)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base pt-1 border-t">
              <span>{t(lang, 'finalPrice')}</span>
              <span className="text-primary">{formatCurrency(finalPrice)}</span>
            </div>
          </div>

          <Button
            onClick={() => onConfirm(item, selectedAll, customNotes)}
            className="w-full"
            size="lg"
            disabled={sizes.some(s => s.isRequired) && !selectedSizes}
          >
            <ShoppingCart className="h-4 w-4 ml-2" />
            {t(lang, 'addToCart')} - {formatCurrency(finalPrice)}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================
//                الميزة 16: نافذة تفاصيل الطبق التفاعلية
// ============================================================

function DishDetailsDialog({
  item, open, onOpenChange, lang, onAdd, onViewReviews, onAddReview, speaking, onSpeak,
}: {
  item: MenuItem | null
  open: boolean
  onOpenChange: (o: boolean) => void
  lang: Language
  onAdd: (item: MenuItem) => void
  onViewReviews: (item: MenuItem) => void
  onAddReview: (item: MenuItem) => void
  speaking: boolean
  onSpeak: (item: MenuItem) => void
}) {
  const [showVideo, setShowVideo] = useState(true)

  if (!item) return null

  const name = getItemName(item, lang)
  const desc = getItemDesc(item, lang)
  const effectivePrice = item.discountedPrice ?? item.price
  const hasVideo = !!item.videoUrl

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg">{name}</DialogTitle>
          <DialogDescription>
            {item.category} · {item.prepTime ? `${item.prepTime} ${lang === 'ar' ? 'دقيقة' : 'min'}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* صورة/فيديو كبير */}
          <div className="aspect-video bg-muted rounded-lg overflow-hidden relative">
            {hasVideo && showVideo ? (
              <video
                src={item.videoUrl!}
                autoPlay
                muted
                loop
                playsInline
                controls
                className="w-full h-full object-cover"
                onError={() => setShowVideo(false)}
              />
            ) : (
               
              <img
                src={getDishImage(item.imageUrl, item.category)}
                alt={name}
                className="w-full h-full object-cover"
              />
            )}
            {hasVideo && (
              <button
                onClick={() => setShowVideo(s => !s)}
                className="absolute top-2 left-2 bg-black/60 backdrop-blur-sm text-white p-2 rounded-full"
              >
                {showVideo ? <ImageIcon className="h-4 w-4" /> : <Video className="h-4 w-4" />}
              </button>
            )}
          </div>

          {/* الشارات */}
          <SmartBadges item={item} lang={lang} />

          {/* الوصف */}
          {desc && (
            <p className="text-sm text-muted-foreground">{desc}</p>
          )}

          {/* المكونات */}
          {item.ingredients && (
            <div>
              <h4 className="font-bold text-sm mb-1 flex items-center gap-1">
                <Leaf className="h-4 w-4" /> {t(lang, 'ingredients')}
              </h4>
              <p className="text-xs text-muted-foreground whitespace-pre-line">{item.ingredients}</p>
            </div>
          )}

          {/* المعلومات الغذائية */}
          {(item.calories || item.protein || item.carbs || item.fat) && (
            <div>
              <h4 className="font-bold text-sm mb-2 flex items-center gap-1">
                <Info className="h-4 w-4" /> {t(lang, 'nutrition')}
              </h4>
              <div className="grid grid-cols-4 gap-2">
                {item.calories != null && (
                  <div className="bg-orange-50 border border-orange-100 rounded-lg p-2 text-center">
                    <p className="text-xs text-muted-foreground">{t(lang, 'calories')}</p>
                    <p className="font-bold text-sm text-orange-700">{item.calories}</p>
                  </div>
                )}
                {item.protein != null && (
                  <div className="bg-red-50 border border-red-100 rounded-lg p-2 text-center">
                    <p className="text-xs text-muted-foreground">{t(lang, 'protein')}</p>
                    <p className="font-bold text-sm text-red-700">{item.protein}g</p>
                  </div>
                )}
                {item.carbs != null && (
                  <div className="bg-amber-50 border border-amber-100 rounded-lg p-2 text-center">
                    <p className="text-xs text-muted-foreground">{t(lang, 'carbs')}</p>
                    <p className="font-bold text-sm text-amber-700">{item.carbs}g</p>
                  </div>
                )}
                {item.fat != null && (
                  <div className="bg-yellow-50 border border-yellow-100 rounded-lg p-2 text-center">
                    <p className="text-xs text-muted-foreground">{t(lang, 'fatDh')}</p>
                    <p className="font-bold text-sm text-yellow-700">{item.fat}g</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* قصة الطبق */}
          {item.story && (
            <div className="bg-amber-50 border-r-4 border-amber-300 p-3 rounded-lg">
              <h4 className="font-bold text-sm mb-1 flex items-center gap-1 text-amber-800">
                <Heart className="h-4 w-4" /> {t(lang, 'dishStory')}
              </h4>
              <p className="text-xs text-amber-700 whitespace-pre-line">{item.story}</p>
            </div>
          )}

          {/* التقييم */}
          {item.totalReviews > 0 && (
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map(n => (
                    <Star
                      key={n}
                      className={`h-4 w-4 ${n <= Math.round(item.avgRating) ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground'}`}
                    />
                  ))}
                </div>
                <span className="font-bold">{item.avgRating}</span>
                <span className="text-xs text-muted-foreground">({item.totalReviews})</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => { onOpenChange(false); onViewReviews(item) }}>
                {t(lang, 'reviews')}
              </Button>
            </div>
          )}

          {/* السعر */}
          <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
            <div>
              {(item.discountPercent ?? 0) > 0 && (
                <span className="text-xs text-muted-foreground line-through block">{formatCurrency(item.price)}</span>
              )}
              <span className="text-xl font-bold text-primary">{formatCurrency(effectivePrice)}</span>
            </div>
            {/* TTS */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => onSpeak(item)}
              className="flex items-center gap-1"
            >
              {speaking ? <Square className="h-4 w-4 text-red-500" /> : <Volume2 className="h-4 w-4" />}
              {speaking ? t(lang, 'stopReading') : t(lang, 'readAloud')}
            </Button>
          </div>

          {/* أزرار */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => { onOpenChange(false); onAddReview(item) }}
            >
              <Star className="h-4 w-4 ml-1" /> {t(lang, 'addReview')}
            </Button>
            <Button
              className="flex-1"
              onClick={() => { onOpenChange(false); onAdd(item) }}
              disabled={!item.isAvailable}
            >
              <Plus className="h-4 w-4 ml-1" /> {t(lang, 'addToCart')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// مكوّن مساعد للشارات في نافذة التفاصيل
function SmartBadges({ item, lang }: { item: MenuItem; lang: Language }) {
  const badges: { label: string; color: string }[] = []
  if (item.isSpicy) badges.push({ label: `🌶️ ${t(lang, 'spicy')}`, color: 'bg-red-100 text-red-700' })
  if (item.isVegetarian) badges.push({ label: `🌱 ${t(lang, 'healthy')}`, color: 'bg-green-100 text-green-700' })
  if (item.isGlutenFree) badges.push({ label: lang === 'ar' ? '🚫 بدون جلوتين' : '🚫 Gluten free', color: 'bg-amber-100 text-amber-700' })
  if (item.isNew) badges.push({ label: `🆕 ${t(lang, 'newDishes')}`, color: 'bg-emerald-100 text-emerald-700' })
  if (item.isChefSpecial) badges.push({ label: `👨‍🍳 ${t(lang, 'chefPicks')}`, color: 'bg-purple-100 text-purple-700' })
  if (item.isBestSeller) badges.push({ label: `🔥 ${t(lang, 'bestSellers')}`, color: 'bg-orange-100 text-orange-700' })

  if (badges.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {badges.map((b, i) => (
        <span key={i} className={`text-xs font-medium px-2 py-1 rounded-full ${b.color}`}>{b.label}</span>
      ))}
    </div>
  )
}

// ============================================================
//                مكوّنات الحالة (Status Badges)
// ============================================================

function OrderStatusBadge({ status, lang }: { status: string; lang: Language }) {
  const map: Record<string, { label: string; color: string }> = {
    pending: { label: lang === 'ar' ? 'قيد الانتظار' : 'Pending', color: 'bg-gray-100 text-gray-700' },
    confirmed: { label: lang === 'ar' ? 'مؤكد' : 'Confirmed', color: 'bg-blue-100 text-blue-700' },
    preparing: { label: lang === 'ar' ? 'قيد التحضير' : 'Preparing', color: 'bg-amber-100 text-amber-700' },
    ready: { label: lang === 'ar' ? 'جاهز' : 'Ready', color: 'bg-purple-100 text-purple-700' },
    completed: { label: lang === 'ar' ? 'مكتمل' : 'Completed', color: 'bg-emerald-100 text-emerald-700' },
    cancelled: { label: lang === 'ar' ? 'ملغى' : 'Cancelled', color: 'bg-red-100 text-red-700' },
  }
  const s = map[status] || { label: status, color: 'bg-gray-100 text-gray-700' }
  return <span className={`text-xs font-medium px-2 py-1 rounded-full ${s.color}`}>{s.label}</span>
}

// شريط تتبع الطلب (Timeline)
function OrderTimeline({ status }: { status: string }) {
  const steps = [
    { key: 'pending', label: 'استلام', icon: '📥' },
    { key: 'confirmed', label: 'تأكيد', icon: '✓' },
    { key: 'preparing', label: 'تحضير', icon: '👨‍🍳' },
    { key: 'ready', label: 'جاهز', icon: '🔔' },
    { key: 'completed', label: 'تسليم', icon: '✅' },
  ]
  const order = ['pending', 'confirmed', 'preparing', 'ready', 'completed']
  const currentIdx = order.indexOf(status)
  const isCancelled = status === 'cancelled'

  if (isCancelled) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-2 text-center">
        <p className="text-xs text-red-700">❌ تم إلغاء هذا الطلب</p>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-between">
      {steps.map((step, i) => {
        const done = i <= currentIdx
        const isCurrent = i === currentIdx
        return (
          <div key={step.key} className="flex flex-col items-center flex-1 relative">
            {/* الخط الواصل */}
            {i < steps.length - 1 && (
              <div
                className={`absolute top-3 right-1/2 w-full h-0.5 ${i < currentIdx ? 'bg-primary' : 'bg-muted'}`}
              />
            )}
            <div
              className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                done ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              } ${isCurrent ? 'ring-2 ring-primary/40 ring-offset-1' : ''}`}
            >
              {done ? step.icon : i + 1}
            </div>
            <span className={`text-[10px] mt-1 ${done ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
              {step.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

// ============================================================
//                الميزة 15: بطاقة الولاء الكاملة
// ============================================================

function LoyaltyCard({ info, lang }: { info: LoyaltyInfo; lang: Language }) {
  const c = info.customer!
  const tierColors: Record<string, string> = {
    regular: 'from-gray-400 to-gray-600',
    silver: 'from-slate-300 to-slate-500',
    gold: 'from-amber-400 to-yellow-600',
    platinum: 'from-cyan-300 to-purple-500',
  }

  return (
    <div className="space-y-3">
      {/* البطاقة الرئيسية */}
      <div className={`bg-gradient-to-br ${tierColors[c.tier]} text-white rounded-xl p-4 shadow-lg`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5" />
            <span className="font-bold">{c.tierLabel}</span>
          </div>
          <Trophy className="h-5 w-5 opacity-80" />
        </div>
        <p className="text-2xl font-bold">{c.loyaltyPoints}</p>
        <p className="text-xs opacity-90 mb-3">{t(lang, 'points')}</p>
        <div className="text-xs opacity-90 space-y-0.5">
          <div className="flex justify-between">
            <span>{lang === 'ar' ? 'قيمة النقاط' : 'Points value'}</span>
            <span className="font-medium">{formatCurrency(c.pointsValue)}</span>
          </div>
          <div className="flex justify-between">
            <span>{lang === 'ar' ? 'رصيد المحفظة' : 'Wallet balance'}</span>
            <span className="font-medium">{formatCurrency(c.balance)}</span>
          </div>
          <div className="flex justify-between">
            <span>{lang === 'ar' ? 'إجمالي الإنفاق' : 'Total spent'}</span>
            <span className="font-medium">{formatCurrency(c.totalSpent)}</span>
          </div>
          <div className="flex justify-between">
            <span>{lang === 'ar' ? 'عدد الطلبات' : 'Total orders'}</span>
            <span className="font-medium">{c.totalOrders}</span>
          </div>
        </div>
        <p className="text-[10px] opacity-70 mt-3">
          {t(lang, 'memberSince')}: {new Date(c.memberSince).toLocaleDateString('ar-SD')}
        </p>
      </div>

      {/* شريط التقدم نحو الفئة التالية */}
      {c.nextTier && (
        <div className="p-3 bg-muted/50 rounded-lg">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-muted-foreground">
              {lang === 'ar' ? 'التقدم نحو فئة' : 'Progress to'} <strong>{c.nextTierLabel}</strong>
            </span>
            <span className="font-medium text-primary">{c.progressToNext}%</span>
          </div>
          <Progress value={c.progressToNext} className="h-2" />
          <p className="text-xs text-muted-foreground mt-2">
            {lang === 'ar' ? 'يبقى' : 'Remaining'}: {formatCurrency(c.remainingToNext)}
          </p>
        </div>
      )}

      {/* المكافآت */}
      {info.rewards && info.rewards.length > 0 && (
        <div>
          <h4 className="font-bold text-sm mb-2 flex items-center gap-1">
            <Gift className="h-4 w-4" /> {t(lang, 'availableRewards')}
          </h4>
          <div className="space-y-2">
            {info.rewards.map(r => (
              <div
                key={r.id}
                className={`flex items-center gap-2 p-2 rounded-lg border ${
                  r.available ? 'bg-emerald-50 border-emerald-200' : 'bg-muted/30 border-border opacity-70'
                }`}
              >
                <span className="text-xl">{r.icon}</span>
                <div className="flex-1">
                  <p className="text-sm font-medium">{r.name}</p>
                  <p className="text-xs text-muted-foreground">{r.pointsCost} {t(lang, 'points')}</p>
                </div>
                {r.available ? (
                  <Badge className="bg-emerald-600 text-white">{lang === 'ar' ? 'متاح' : 'Ready'}</Badge>
                ) : (
                  <Lock className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* زر تثبيت التطبيق (PWA) */}
      <InstallPrompt />

      {/* ============ Dialog إنشاء/تغيير المحفظة ============ */}
      <Dialog open={walletSetupOpen} onOpenChange={setWalletSetupOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {walletSetupMode === 'create'
                ? (lang === 'ar' ? '💳 إنشاء محفظة جديدة' : 'Create Wallet')
                : (lang === 'ar' ? '🔑 تغيير كلمة مرور المحفظة' : 'Reset Wallet PIN')}
            </DialogTitle>
            <DialogDescription>
              {lang === 'ar'
                ? 'أدخل بياناتك لإنشاء محفظة رقمية آمنة'
                : 'Enter your details to create a secure digital wallet'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {walletSetupMode === 'create' && (
              <div>
                <Label className="text-sm font-semibold">{lang === 'ar' ? 'الاسم' : 'Name'}</Label>
                <Input
                  value={walletSetupName}
                  onChange={(e) => setWalletSetupName(e.target.value)}
                  placeholder={lang === 'ar' ? 'اسمك الكامل' : 'Your name'}
                  className="mt-1"
                />
              </div>
            )}

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 text-xs text-blue-700">
              📱 {lang === 'ar' ? `رقم الهاتف: ${customerPhone}` : `Phone: ${customerPhone}`}
            </div>

            {walletSetupMode === 'set_pin' && (
              <div>
                <Label className="text-sm font-semibold">
                  {lang === 'ar' ? 'كلمة المرور الحالية' : 'Current PIN'}
                </Label>
                <Input
                  type="password"
                  value={walletSetupOldPin}
                  onChange={(e) => setWalletSetupOldPin(e.target.value)}
                  placeholder="****"
                  dir="ltr"
                  className="mt-1"
                />
              </div>
            )}

            <div>
              <Label className="text-sm font-semibold flex items-center gap-1">
                <Lock className="h-4 w-4" />
                {lang === 'ar' ? 'كلمة مرور المحفظة (PIN)' : 'Wallet PIN'}
              </Label>
              <Input
                type="password"
                value={walletSetupPin}
                onChange={(e) => setWalletSetupPin(e.target.value)}
                placeholder="****"
                dir="ltr"
                className="mt-1"
                maxLength={6}
              />
              <p className="text-xs text-muted-foreground mt-1">
                {lang === 'ar'
                  ? '4-6 أرقام. احفظها جيداً - ستحتاجها لكل عملية شراء.'
                  : '4-6 digits. Remember it - needed for every purchase.'}
              </p>
            </div>

            {/* خيار البصمة (Biometric) */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="useBiometric"
                  checked={useBiometric}
                  onChange={(e) => setUseBiometric(e.target.checked)}
                  className="w-4 h-4"
                />
                <Label htmlFor="useBiometric" className="text-sm font-semibold flex items-center gap-1 cursor-pointer">
                  <Fingerprint className="h-4 w-4 text-blue-600" />
                  {lang === 'ar' ? 'تفعيل البصمة (Touch ID / Face ID)' : 'Enable Biometric'}
                </Label>
              </div>
              {useBiometric && (
                <p className="text-xs text-blue-600">
                  {lang === 'ar'
                    ? 'يمكنك الدفع بالمحفظة باستخدام البصمة بدلاً من PIN'
                    : 'Pay with fingerprint instead of PIN'}
                </p>
              )}
              {!useBiometric && (
                <p className="text-xs text-muted-foreground">
                  {lang === 'ar'
                    ? 'اختياري: استخدم بصمة جوالك للدفع السريع'
                    : 'Optional: use fingerprint for faster checkout'}
                </p>
              )}
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs text-amber-700">
              🔒 {lang === 'ar'
                ? 'كلمة المرور مشفرة وآمنة. لا يمكن لأحد رؤيتها.'
                : 'Your PIN is encrypted and secure.'}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWalletSetupOpen(false)}>
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button onClick={handleWalletSetup} disabled={walletSetupLoading}>
              {walletSetupLoading
                ? (lang === 'ar' ? 'جارٍ...' : 'Loading...')
                : (walletSetupMode === 'create'
                  ? (lang === 'ar' ? 'إنشاء المحفظة' : 'Create Wallet')
                  : (lang === 'ar' ? 'تغيير كلمة المرور' : 'Change PIN'))
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ Dialog طلب شحن المحفظة ============ */}
      <Dialog open={topupRequestOpen} onOpenChange={setTopupRequestOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-amber-600" />
              {lang === 'ar' ? 'شحن المحفظة' : 'Top up wallet'}
            </DialogTitle>
            <DialogDescription>
              {lang === 'ar'
                ? `رقم الهاتف: ${customerPhone} - الرصيد الحالي: ${formatCurrency(walletInfo?.balance || 0)}`
                : `Phone: ${customerPhone} - Balance: ${formatCurrency(walletInfo?.balance || 0)}`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {/* اختيار طريقة الشحن */}
            <div>
              <Label className="text-sm font-semibold">
                {lang === 'ar' ? 'طريقة الشحن' : 'Top up method'}
              </Label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setTopupMethod('bank_transfer')}
                  className={`p-3 rounded-lg border-2 text-center transition-all ${
                    topupMethod === 'bank_transfer'
                      ? 'border-amber-500 bg-amber-50'
                      : 'border-border hover:border-amber-300'
                  }`}
                >
                  <Wallet className="h-5 w-5 mx-auto mb-1" />
                  <p className="text-xs font-medium">
                    {lang === 'ar' ? 'تحويل بنكي' : 'Bank transfer'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setTopupMethod('cash')}
                  className={`p-3 rounded-lg border-2 text-center transition-all ${
                    topupMethod === 'cash'
                      ? 'border-amber-500 bg-amber-50'
                      : 'border-border hover:border-amber-300'
                  }`}
                >
                  <Wallet className="h-5 w-5 mx-auto mb-1" />
                  <p className="text-xs font-medium">
                    {lang === 'ar' ? 'نقدي' : 'Cash'}
                  </p>
                </button>
              </div>
            </div>

            {/* محتوى طريقة التحويل البنكي */}
            {topupMethod === 'bank_transfer' && (
              <div className="space-y-3 bg-blue-50 border border-blue-200 rounded-lg p-3">
                <div className="text-xs text-blue-800 space-y-1">
                  <p className="font-bold">
                    {lang === 'ar' ? 'معلومات بنك الخرطوم:' : 'Bank of Khartoum:'}
                  </p>
                  <p>{lang === 'ar' ? 'اسم الحساب: مطعم التكية - أبو أمنة الشعبي' : 'Account: Restaurant Al-Takiya'}</p>
                  <p className="font-mono" dir="ltr">{lang === 'ar' ? 'رقم الحساب: 1234567890123456' : 'Account No: 1234567890123456'}</p>
                </div>
              </div>
            )}

            {/* محتوى طريقة النقدي */}
            {topupMethod === 'cash' && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-xs text-amber-800">
                  {lang === 'ar'
                    ? 'اذهب للمحاسب المختص لتسليم المبلغ النقدي، ثم أرسل طلب الشحن بانتظار التفعيل.'
                    : 'Go to the cashier to deliver the cash, then submit this request.'}
                </p>
              </div>
            )}

            {/* المبلغ المطلوب */}
            <div>
              <Label className="text-sm font-semibold">
                {lang === 'ar' ? 'المبلغ المطلوب شحنه (ج.س)' : 'Amount to top up (SDG)'}
              </Label>
              <Input
                type="number"
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                placeholder="0"
                dir="ltr"
                className="text-right mt-1"
              />
            </div>

            {/* بيانات التحويل البنكي */}
            {topupMethod === 'bank_transfer' && (
              <>
                <div>
                  <Label className="text-sm font-semibold">
                    {lang === 'ar' ? 'آخر 4 أرقام من رقم عملية التحويل' : 'Last 4 digits of transaction'}
                  </Label>
                  <Input
                    type="text"
                    value={topupBankTxnLast4}
                    onChange={(e) => setTopupBankTxnLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="****"
                    dir="ltr"
                    maxLength={4}
                    className="text-center text-lg font-mono mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {lang === 'ar'
                      ? 'آخر 4 أرقام من رقم عملية التحويل البنكي (مرجع للتحقق)'
                      : 'Last 4 digits of the bank transaction reference'}
                  </p>
                </div>

                <div>
                  <Label className="text-sm font-semibold">
                    {lang === 'ar' ? 'رفع صورة الإشعار (اختياري)' : 'Upload receipt (optional)'}
                  </Label>
                  <Input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleReceiptFileChange}
                    className="mt-1"
                    disabled={topupUploading}
                  />
                  {topupUploading && (
                    <p className="text-xs text-blue-600 mt-1">
                      {lang === 'ar' ? 'جارٍ رفع الصورة...' : 'Uploading...'}
                    </p>
                  )}
                  {topupReceiptUrl && !topupUploading && (
                    <div className="mt-2">
                      <img
                        src={topupReceiptUrl}
                        alt="إشعار التحويل"
                        className="max-h-32 rounded border"
                      />
                      <p className="text-xs text-emerald-600 mt-1">
                        {lang === 'ar' ? 'تم رفع الصورة' : 'Receipt uploaded'}
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* رسالة تأكيد */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2 text-xs text-emerald-700">
              {lang === 'ar'
                ? 'سيتم شحن محفظتك بعد مراجعة المحاسب وإتمام التحويل.'
                : 'Your wallet will be credited after the accountant reviews the transfer.'}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTopupRequestOpen(false)}>
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700"
              onClick={submitTopupRequest}
              disabled={topupSubmitting || topupUploading}
            >
              {topupSubmitting
                ? (lang === 'ar' ? 'جارٍ الإرسال...' : 'Sending...')
                : (lang === 'ar' ? 'إرسال طلب الشحن' : 'Submit request')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ============================================================
//                مكوّن مساعد لأيقونة الفئة
// ============================================================

function TierIcon({ tier, className }: { tier: string; className?: string }) {
  const map: Record<string, React.ReactNode> = {
    regular: <User className={className} />,
    silver: <Award className={className} />,
    gold: <Trophy className={className} />,
    platinum: <Crown className={className} />,
  }
  return <>{map[tier] || <User className={className} />}</>
}
