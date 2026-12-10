export type CreationAnalysis = {
  hook: string;
  videoFormat: string;
  whyItSpread: string;
  replicablePattern: string;
  cta: string;
};

export function creationPrompt(analysis: CreationAnalysis, topic: string): string {
  return `تو کارگردان ریلز اینستاگرام هستی. موضوع: «${topic}».
من عکس و ویدیوهای خودم را پیوست می‌کنم. فقط از همان فایل‌ها استفاده کن و دارایی جدید نساز. اگر نمایی در فایل‌ها نیست، بگو کدام برداشت را با گوشی بگیرم.

این الگوی دیده‌شده را تکرار کن:
- قلاب سه ثانیه اول: ${analysis.hook}
- قالب تصویر: ${analysis.videoFormat}
- چرا دیده شده: ${analysis.whyItSpread}
- الگوی قابل تکرار: ${analysis.replicablePattern}
- دعوت به اقدام: ${analysis.cta}

خروجی:
۱. سناریو شات‌به‌شات: ثانیه، نما، متن روی تصویر، صدای محیط یا نریشن کوتاه
۲. هر شات با کدام فایل من
۳. کپشن و دعوت به اقدام
۴. اگر فایلی برای قلاب ندارم، یک برداشت جایگزین با گوشی`;
}
