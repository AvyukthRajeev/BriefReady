export type LangCode = 'en' | 'hi' | 'ne' | 'kn' | 'mr' | 'bn';

export const LANGUAGES: Array<{ code: LangCode; label: string; native: string }> = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'ne', label: 'Nepali', native: 'नेपाली' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
];

const STORAGE_KEY = 'briefready_lang';

export function getSavedLang(): LangCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as LangCode | null;
    if (saved && LANGUAGES.some((l) => l.code === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function saveLang(lang: LangCode): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export const TRANSLATIONS: Record<
  LangCode,
  {
    benefits: string;
    workflow: string;
    freelancer: string;
    client: string;
    getStarted: string;
    seeHowItWorks: string;
    jumpToSignIn: string;
    scrollToGetStarted: string;
    backToTop: string;
    readyToStart: string;
    freelancerSignIn: string;
    clientSignIn: string;
    fillDemo: string;
    createProject: string;
    clientPortal: string;
    freelancerWorkspace: string;
    copyClientLink: string;
    copyUpdate: string;
    freezeBrief: string;
    unfreezeBrief: string;
    confirmed: string;
    unclear: string;
    missing: string;
    originalMessage: string;
    taskChecklist: string;
    mindMap: string;
  }
> = {
  en: {
    benefits: 'Benefits',
    workflow: 'Workflow',
    freelancer: 'Freelancer',
    client: 'Client',
    getStarted: 'Get Started',
    seeHowItWorks: 'See how it works ↓',
    jumpToSignIn: 'Jump to Sign In',
    scrollToGetStarted: 'Scroll to Get Started ↓',
    backToTop: 'Back to top ↑',
    readyToStart: 'Ready to start with verified scope?',
    freelancerSignIn: 'Freelancer Sign In',
    clientSignIn: 'Client Intake Sign In',
    fillDemo: 'Fill demo',
    createProject: '+ Create new project & share intake link',
    clientPortal: 'Client Intake Portal',
    freelancerWorkspace: 'Freelancer Workspace',
    copyClientLink: 'Copy client link',
    copyUpdate: 'Copy update',
    freezeBrief: 'Freeze brief',
    unfreezeBrief: 'Unfreeze brief',
    confirmed: 'Confirmed',
    unclear: 'Unclear',
    missing: 'Missing',
    originalMessage: 'Original message',
    taskChecklist: 'Task checklist',
    mindMap: 'Verified requirements mind map',
  },
  hi: {
    benefits: 'लाभ',
    workflow: 'कार्यप्रवाह',
    freelancer: 'फ़्रीलांसर',
    client: 'क्लाइंट',
    getStarted: 'शुरू करें',
    seeHowItWorks: 'जानें यह कैसे काम करता है ↓',
    jumpToSignIn: 'साइन इन पर जाएँ',
    scrollToGetStarted: 'शुरू करने के लिए स्क्रॉल करें ↓',
    backToTop: 'ऊपर जाएँ ↑',
    readyToStart: 'सत्यापित स्कोप के साथ शुरू करने के लिए तैयार हैं?',
    freelancerSignIn: 'फ़्रीलांसर साइन इन',
    clientSignIn: 'क्लाइंट इनटेक साइन इन',
    fillDemo: 'डेमो भरें',
    createProject: '+ नया प्रोजेक्ट बनाएँ और लिंक साझा करें',
    clientPortal: 'क्लाइंट इनटेक पोर्टल',
    freelancerWorkspace: 'फ़्रीलांसर वर्कस्पेस',
    copyClientLink: 'क्लाइंट लिंक कॉपी करें',
    copyUpdate: 'अपडेट कॉपी करें',
    freezeBrief: 'ब्रीफ फ़्रीज़ करें',
    unfreezeBrief: 'ब्रीफ अनफ़्रीज़ करें',
    confirmed: 'पुष्ट',
    unclear: 'अस्पष्ट',
    missing: 'गायब',
    originalMessage: 'मूल संदेश',
    taskChecklist: 'कार्य सूची',
    mindMap: 'सत्यापित आवश्यकताओं का माइंड मैप',
  },
  ne: {
    benefits: 'फाइदाहरू',
    workflow: 'कार्यप्रवाह',
    freelancer: 'फ्रीलान्सर',
    client: 'ग्राहक',
    getStarted: 'सुरु गर्नुहोस्',
    seeHowItWorks: 'कसरी काम गर्छ हेर्नुहोस् ↓',
    jumpToSignIn: 'साइन इनमा जानुहोस्',
    scrollToGetStarted: 'सुरु गर्न स्क्रोल गर्नुहोस् ↓',
    backToTop: 'माथि जानुहोस् ↑',
    readyToStart: 'प्रमाणित स्कोपबाट सुरु गर्न तयार हुनुहुन्छ?',
    freelancerSignIn: 'फ्रीलान्सर साइन इन',
    clientSignIn: 'ग्राहक इनटेक साइन इन',
    fillDemo: 'डेमो भर्नुहोस्',
    createProject: '+ नयाँ प्रोजेक्ट बनाउनुहोस् र लिङ्क पठाउनुहोस्',
    clientPortal: 'ग्राहक इनटेक पोर्टल',
    freelancerWorkspace: 'फ्रीलान्सर वर्कस्पेस',
    copyClientLink: 'ग्राहक लिङ्क कपी गर्नुहोस्',
    copyUpdate: 'अपडेट कपी गर्नुहोस्',
    freezeBrief: 'ब्रीफ फ्रिज गर्नुहोस्',
    unfreezeBrief: 'ब्रीफ अनफ्रिज गर्नुहोस्',
    confirmed: 'पुष्टि भएको',
    unclear: 'अस्पष्ट',
    missing: 'नभएको',
    originalMessage: 'मूल सन्देश',
    taskChecklist: 'कार्य सूची',
    mindMap: 'प्रमाणित आवश्यकताहरूको माइन्ड म्याप',
  },
  kn: {
    benefits: 'ಪ್ರಯೋಜನಗಳು',
    workflow: 'ಕಾರ್ಯವಿಧಾನ',
    freelancer: 'ಫ್ರೀಲ್ಯಾನ್ಸರ್',
    client: 'ಗ್ರಾಹಕ',
    getStarted: 'ಪ್ರಾರಂಭಿಸಿ',
    seeHowItWorks: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ ನೋಡಿ ↓',
    jumpToSignIn: 'ಸೈನ್ ಇನ್‌ಗೆ ಹೋಗಿ',
    scrollToGetStarted: 'ಪ್ರಾರಂಭಿಸಲು ಸ್ಕ್ರಾಲ್ ಮಾಡಿ ↓',
    backToTop: 'ಮೇಲಕ್ಕೆ ಹೋಗಿ ↑',
    readyToStart: 'ಪರಿಶೀಲಿಸಿದ ವ್ಯಾಪ್ತಿಯೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ?',
    freelancerSignIn: 'ಫ್ರೀಲ್ಯಾನ್ಸರ್ ಸೈನ್ ಇನ್',
    clientSignIn: 'ಗ್ರಾಹಕ ಇಂಟೇಕ್ ಸೈನ್ ಇನ್',
    fillDemo: 'ಡೆಮೊ ತುಂಬಿ',
    createProject: '+ ಹೊಸ ಪ್ರಾಜೆಕ್ಟ್ ರಚಿಸಿ ಮತ್ತು ಲಿಂಕ್ ಹಂಚಿಕೊಳ್ಳಿ',
    clientPortal: 'ಗ್ರಾಹಕ ಇಂಟೇಕ್ ಪೋರ್ಟಲ್',
    freelancerWorkspace: 'ಫ್ರೀಲ್ಯಾನ್ಸರ್ ವರ್ಕ್‌ಸ್ಪೇಸ್',
    copyClientLink: 'ಗ್ರಾಹಕ ಲಿಂಕ್ ನಕಲಿಸಿ',
    copyUpdate: 'ಅಪ್‌ಡೇಟ್ ನಕಲಿಸಿ',
    freezeBrief: 'ಬ್ರೀಫ್ ಫ್ರೀಜ್ ಮಾಡಿ',
    unfreezeBrief: 'ಬ್ರೀಫ್ ಅನ್‌ಫ್ರೀಜ್ ಮಾಡಿ',
    confirmed: 'ದೃಢೀಕರಿಸಲಾಗಿದೆ',
    unclear: 'ಅಸ್ಪಷ್ಟ',
    missing: 'ಕಾಣೆಯಾಗಿದೆ',
    originalMessage: 'ಮೂಲ ಸಂದೇಶ',
    taskChecklist: 'ಕಾರ್ಯಗಳ ಪಟ್ಟಿ',
    mindMap: 'ದೃಢೀಕರಿಸಿದ ಅವಶ್ಯಕತೆಗಳ ಮೈಂಡ್ ಮ್ಯಾಪ್',
  },
  mr: {
    benefits: 'फायदे',
    workflow: 'कार्यप्रवाह',
    freelancer: 'फ्रीलान्सर',
    client: 'क्लायंट',
    getStarted: 'सुरू करा',
    seeHowItWorks: 'हे कसे कार्य करते पहा ↓',
    jumpToSignIn: 'साइन इन वर जा',
    scrollToGetStarted: 'सुरू करण्यासाठी स्क्रोल करा ↓',
    backToTop: 'वर जा ↑',
    readyToStart: 'पडताळलेल्या स्कोपसह सुरू करण्यास तयार आहात?',
    freelancerSignIn: 'फ्रीलान्सर साइन इन',
    clientSignIn: 'क्लायंट इनटेक साइन इन',
    fillDemo: 'डेमो भरा',
    createProject: '+ नवीन प्रोजेक्ट तयार करा आणि लिंक शेअर करा',
    clientPortal: 'क्लायंट इनटेक पोर्टल',
    freelancerWorkspace: 'फ्रीलान्सर वर्कस्पेस',
    copyClientLink: 'क्लायंट लिंक कॉपी करा',
    copyUpdate: 'अपडेट कॉपी करा',
    freezeBrief: 'ब्रीफ फ्रीझ करा',
    unfreezeBrief: 'ब्रीफ अनफ्रीझ करा',
    confirmed: 'निश्चित',
    unclear: 'अस्पष्ट',
    missing: 'गहाळ',
    originalMessage: 'मूळ संदेश',
    taskChecklist: 'कामांची यादी',
    mindMap: 'निश्चित गरजांचा माइंड मॅप',
  },
  bn: {
    benefits: 'সুবিধা',
    workflow: 'কার্যপ্রণালী',
    freelancer: 'ফ্রিল্যান্সার',
    client: 'ক্লায়েন্ট',
    getStarted: 'শুরু করুন',
    seeHowItWorks: 'কিভাবে কাজ করে দেখুন ↓',
    jumpToSignIn: 'সাইন ইন-এ যান',
    scrollToGetStarted: 'শুরু করতে স্ক্রল করুন ↓',
    backToTop: 'উপরে যান ↑',
    readyToStart: 'যাচাইকৃত স্কোপ দিয়ে শুরু করতে প্রস্তুত?',
    freelancerSignIn: 'ফ্রিল্যান্সার সাইন ইন',
    clientSignIn: 'ক্লায়েন্ট ইনটেক সাইন ইন',
    fillDemo: 'ডেমো পূরণ করুন',
    createProject: '+ নতুন প্রজেক্ট তৈরি করুন এবং লিংক শেয়ার করুন',
    clientPortal: 'ক্লায়েন্ট ইনটেক পোর্টাল',
    freelancerWorkspace: 'ফ্রিল্যান্সার ওয়ার্কস্পেস',
    copyClientLink: 'ক্লায়েন্ট লিংক কপি করুন',
    copyUpdate: 'আপডেট কপি করুন',
    freezeBrief: 'ব্রিফ ফ্রিজ করুন',
    unfreezeBrief: 'ব্রিফ আনফ্রিজ করুন',
    confirmed: 'নিশ্চিত',
    unclear: 'অস্পষ্ট',
    missing: 'অনুপস্থিত',
    originalMessage: 'মূল বার্তা',
    taskChecklist: 'কাজের তালিকা',
    mindMap: 'নিশ্চিত প্রয়োজনীয়তার মাইন্ড ম্যাপ',
  },
};
