// نظام التنبيهات الصوتية لمطعم التكية
// يستخدم Web Audio API لإنشاء نغمات احترافية بدون ملفات صوتية

type SoundType =
  | 'new_order'        // طلب جديد في المطبخ
  | 'order_ready'      // الطلب جاهز للتقديم
  | 'order_confirmed'  // تم تأكيد الطلب (للزبون)
  | 'order_preparing'  // قيد التحضير (للزبون)
  | 'order_completed'  // تم الإكتمال (للزبون)
  | 'order_cancelled'  // تم الإلغاء (للزبون)
  | 'payment_received' // تم استلام الدفع
  | 'error'            // خطأ
  | 'success'          // نجاح

let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioContext) {
    try {
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
    } catch {
      return null
    }
  }
  // إعادة تفعيل السياق إذا كان معلقاً (سياسة المتصفحات)
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {})
  }
  return audioContext
}

// تشغيل نغمة واحدة
function playTone(
  ctx: AudioContext,
  frequency: number,
  duration: number,
  startTime: number,
  volume = 0.3,
  type: OscillatorType = 'sine'
) {
  const oscillator = ctx.createOscillator()
  const gainNode = ctx.createGain()

  oscillator.connect(gainNode)
  gainNode.connect(ctx.destination)

  oscillator.frequency.value = frequency
  oscillator.type = type

  gainNode.gain.setValueAtTime(0, startTime)
  gainNode.gain.linearRampToValueAtTime(volume, startTime + 0.01)
  gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration)

  oscillator.start(startTime)
  oscillator.stop(startTime + duration)
}

// تشغيل نغمة مركبة (عدة نغمات متتالية)
function playSequence(
  ctx: AudioContext,
  notes: Array<{ freq: number; duration: number; volume?: number; type?: OscillatorType }>,
  interval = 0
) {
  let currentTime = ctx.currentTime + 0.05
  for (const note of notes) {
    playTone(ctx, note.freq, note.duration, currentTime, note.volume || 0.3, note.type || 'sine')
    currentTime += note.duration + interval
  }
}

// النغمات حسب النوع
const SOUND_PATTERNS: Record<SoundType, (ctx: AudioContext) => void> = {
  // طلب جديد: 3 نغمات تصاعدية (إنذار)
  new_order: (ctx) => {
    playSequence(ctx, [
      { freq: 880, duration: 0.15, volume: 0.4 },   // La5
      { freq: 988, duration: 0.15, volume: 0.4 },   // B5
      { freq: 1047, duration: 0.3, volume: 0.4 },   // C6
    ], 0.05)
    // تكرار بعد فترة قصيرة
    setTimeout(() => {
      const c = getAudioContext()
      if (c) playSequence(c, [
        { freq: 880, duration: 0.15, volume: 0.4 },
        { freq: 988, duration: 0.15, volume: 0.4 },
        { freq: 1047, duration: 0.3, volume: 0.4 },
      ], 0.05)
    }, 500)
  },

  // الطلب جاهز: نغمة فرح (ارتفاع وانخفاض)
  order_ready: (ctx) => {
    playSequence(ctx, [
      { freq: 523, duration: 0.12, volume: 0.35 },   // C5
      { freq: 659, duration: 0.12, volume: 0.35 },   // E5
      { freq: 784, duration: 0.12, volume: 0.35 },   // G5
      { freq: 1047, duration: 0.3, volume: 0.4 },    // C6
    ], 0.03)
  },

  // تم تأكيد الطلب (للزبون): نغمة هادئة إيجابية
  order_confirmed: (ctx) => {
    playSequence(ctx, [
      { freq: 659, duration: 0.15, volume: 0.25 },   // E5
      { freq: 880, duration: 0.25, volume: 0.25 },   // A5
    ], 0.02)
  },

  // قيد التحضير (للزبون): نغمة متوسطة
  order_preparing: (ctx) => {
    playSequence(ctx, [
      { freq: 587, duration: 0.15, volume: 0.22 },   // D5
      { freq: 698, duration: 0.15, volume: 0.22 },   // F5
      { freq: 880, duration: 0.2, volume: 0.22 },    // A5
    ], 0.02)
  },

  // تم الإكتمال (للزبون): نغمة نجاح فرحة
  order_completed: (ctx) => {
    playSequence(ctx, [
      { freq: 523, duration: 0.12, volume: 0.28 },   // C5
      { freq: 659, duration: 0.12, volume: 0.28 },   // E5
      { freq: 784, duration: 0.12, volume: 0.28 },   // G5
      { freq: 1047, duration: 0.12, volume: 0.28 },  // C6
      { freq: 784, duration: 0.12, volume: 0.28 },   // G5
      { freq: 1047, duration: 0.3, volume: 0.3 },    // C6
    ], 0.02)
  },

  // تم الإلغاء (للزبون): نغمة هابطة
  order_cancelled: (ctx) => {
    playSequence(ctx, [
      { freq: 440, duration: 0.2, volume: 0.25 },    // A4
      { freq: 392, duration: 0.3, volume: 0.25 },    // G4
    ], 0.05)
  },

  // تم استلام الدفع: نغمة كاشير (تقرير سريع)
  payment_received: (ctx) => {
    playSequence(ctx, [
      { freq: 1047, duration: 0.08, volume: 0.3 },   // C6
      { freq: 1319, duration: 0.15, volume: 0.3 },   // E6
    ], 0.01)
  },

  // خطأ: نغمة منخفضة
  error: (ctx) => {
    playSequence(ctx, [
      { freq: 220, duration: 0.15, volume: 0.3, type: 'square' },
      { freq: 196, duration: 0.3, volume: 0.3, type: 'square' },
    ], 0.02)
  },

  // نجاح: نغمة قصيرة
  success: (ctx) => {
    playSequence(ctx, [
      { freq: 880, duration: 0.1, volume: 0.3 },
      { freq: 1047, duration: 0.2, volume: 0.3 },
    ], 0.01)
  },
}

// الدالة الرئيسية لتشغيل الصوت
export function playSound(type: SoundType): void {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    SOUND_PATTERNS[type](ctx)
  } catch (error) {
    console.error('Sound playback error:', error)
  }
}

// تفعيل الصوت (يجب استدعاؤها بعد أول تفاعل من المستخدم)
export function enableSound(): void {
  const ctx = getAudioContext()
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
}

// تشغيل رنين متكرر (للطلبات الجديدة في المطبخ)
export function playRingtone(repeat = 3, interval = 500): void {
  let count = 0
  const playOnce = () => {
    playSound('new_order')
    count++
    if (count < repeat) {
      setTimeout(playOnce, interval)
    }
  }
  playOnce()
}
