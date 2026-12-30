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
    // ignore
  }
  return 'en';
}

export function saveLang(lang: LangCode): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

export interface TranslationDict {
  // Nav & common
  benefits: string;
  workflow: string;
  freelancer: string;
  client: string;
  getStarted: string;
  seeHowItWorks: string;
  jumpToSignIn: string;
  scrollToGetStarted: string;
  backToTop: string;
  // Home Hero & Demo
  freelancerEyebrow: string;
  freelancerHeadlineTop: string;
  freelancerHeadlineAccent: string;
  freelancerSubtitle: string;
  freelancerCalloutLabel: string;
  freelancerCalloutText: string;
  clientEyebrow: string;
  clientHeadlineTop: string;
  clientHeadlineAccent: string;
  clientSubtitle: string;
  clientCalloutLabel: string;
  clientCalloutText: string;
  interactiveDemoTitle: string;
  livePreview: string;
  clientRequestLabel: string;
  sampleRequestQuote: string;
  // Home Benefits & Workflow
  freelancerBenefitsEyebrow: string;
  freelancerBenefitsTitle: string;
  freelancerBenefitsSubtitle: string;
  clientBenefitsEyebrow: string;
  clientBenefitsTitle: string;
  clientBenefitsSubtitle: string;
  interactiveWorkflowEyebrow: string;
  freelancerWorkflowTitle: string;
  clientWorkflowTitle: string;
  // Login Window
  readyToStart: string;
  readyToStartSub: string;
  freelancerSignIn: string;
  freelancerSignInSub: string;
  clientSignIn: string;
  clientSignInSub: string;
  fillDemo: string;
  freelancerIdentityLabel: string;
  clientIdentityLabel: string;
  workspaceTokenLabel: string;
  clientTokenLabel: string;
  openWorkspaceBtn: string;
  openIntakeBtn: string;
  opening: string;
  createProject: string;
  footerText: string;
  // Intake Page
  clientPortal: string;
  describeProject: string;
  describeProjectSub: string;
  showRankedQuestions: string;
  recheckQuestions: string;
  checkingBrief: string;
  rankedQuestionsTitle: string;
  rankedQuestionsSub: string;
  addressedLabel: string;
  answerBtn: string;
  editAnswerBtn: string;
  decideLaterBtn: string;
  undoDecideLaterBtn: string;
  saveAnswerBtn: string;
  cancelBtn: string;
  submitBriefBtn: string;
  submittingBtn: string;
  // Workspace Page
  freelancerWorkspace: string;
  copyClientLink: string;
  linkCopied: string;
  copyUpdate: string;
  updateCopied: string;
  freezeBrief: string;
  unfreezeBrief: string;
  frozenBanner: string;
  projectProgress: string;
  tasksCompleted: string;
  confirmed: string;
  unclear: string;
  missing: string;
  originalMessage: string;
  originalMessageSub: string;
  newRequestTitle: string;
  newRequestSub: string;
  flagRequestBtn: string;
  flaggedChangesTitle: string;
  taskChecklist: string;
  taskChecklistSub: string;
  mindMap: string;
  mindMapSub: string;
}

export const TRANSLATIONS: Record<LangCode, TranslationDict> = {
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
    freelancerEyebrow: 'For Freelancers · AI Scope Gatekeeper',
    freelancerHeadlineTop: 'Stop guessing.',
    freelancerHeadlineAccent: 'Start with verified scope.',
    freelancerSubtitle:
      'Turn vague client messages into evidence-backed, editable briefs, linked deliverables, and protected scope.',
    freelancerCalloutLabel: 'Proof or ask',
    freelancerCalloutText: 'Every confirmed fact has a source.',
    clientEyebrow: 'For Clients · Guided Project Intake',
    clientHeadlineTop: 'Share your vision.',
    clientHeadlineAccent: 'Skip the technical jargon.',
    clientSubtitle:
      'Describe what you want in plain language. BriefReady confirms what is clear, highlights what is missing, and keeps your project on track.',
    clientCalloutLabel: 'Client Promise',
    clientCalloutText: 'No surprises, no hidden assumptions.',
    interactiveDemoTitle: 'Interactive Demo · Click an outcome',
    livePreview: 'Live preview',
    clientRequestLabel: 'Client request',
    sampleRequestQuote: '“Modern website, 5 pages. ASAP.”',
    freelancerBenefitsEyebrow: 'Benefits for Freelancers',
    freelancerBenefitsTitle: 'A gatekeeper, not a guesser',
    freelancerBenefitsSubtitle:
      'Inspect every requirement against exact client quotes before quoting, building, or agreeing to revisions.',
    clientBenefitsEyebrow: 'Benefits for Clients',
    clientBenefitsTitle: 'Clarity without the back-and-forth',
    clientBenefitsSubtitle:
      'Spend under 3 minutes answering focused questions so your freelancer builds exactly what you expect.',
    interactiveWorkflowEyebrow: 'Interactive Workflow · Click any step',
    freelancerWorkflowTitle: 'Your workflow from raw brief to protected scope',
    clientWorkflowTitle: 'How your project moves from idea to launch',
    readyToStart: 'Ready to start with verified scope?',
    readyToStartSub:
      'Choose your role below and sign in to open your Workspace or Client Intake Portal.',
    freelancerSignIn: 'Freelancer Sign In',
    freelancerSignInSub: 'Open your workspace or create a new project',
    clientSignIn: 'Client Intake Sign In',
    clientSignInSub: 'Enter your details and invite link to begin',
    fillDemo: 'Fill demo',
    freelancerIdentityLabel: 'Freelancer name or email',
    clientIdentityLabel: 'Your name or email',
    workspaceTokenLabel: 'Workspace token (leave blank for demo)',
    clientTokenLabel: 'Client invite link or session token',
    openWorkspaceBtn: 'Get Started · Open Workspace',
    openIntakeBtn: 'Get Started · Open Intake Portal',
    opening: 'Opening…',
    createProject: '+ Create new project & share intake link',
    footerText: 'Team Ctrl Alt Elite · BriefReady · Proof or Ask',
    clientPortal: 'Client Intake Portal',
    describeProject: 'Describe your project',
    describeProjectSub:
      'Write or paste what you need in plain language. No technical jargon required.',
    showRankedQuestions: 'Show ranked questions',
    recheckQuestions: 'Re-check questions',
    checkingBrief: 'Checking brief…',
    rankedQuestionsTitle: 'Ranked questions',
    rankedQuestionsSub: 'Answer what you know now, or click "Decide later".',
    addressedLabel: 'addressed',
    answerBtn: 'Answer',
    editAnswerBtn: 'Edit answer',
    decideLaterBtn: 'Decide later',
    undoDecideLaterBtn: 'Undo decide later',
    saveAnswerBtn: 'Save answer',
    cancelBtn: 'Cancel',
    submitBriefBtn: 'Submit brief',
    submittingBtn: 'Submitting…',
    freelancerWorkspace: 'Freelancer Workspace',
    copyClientLink: 'Copy client link',
    linkCopied: 'Link copied!',
    copyUpdate: 'Copy update',
    updateCopied: 'Update copied!',
    freezeBrief: 'Freeze brief',
    unfreezeBrief: 'Unfreeze brief',
    frozenBanner:
      'Brief is frozen. Editing existing requirements is locked. New requests added below will be flagged as scope changes.',
    projectProgress: 'Project progress',
    tasksCompleted: 'tasks completed',
    confirmed: 'Confirmed',
    unclear: 'Unclear',
    missing: 'Missing',
    originalMessage: 'Original message',
    originalMessageSub: 'Click a requirement to highlight its exact quote here.',
    newRequestTitle: 'New request',
    newRequestSub:
      'Log a new client message. If frozen, it is flagged as a scope change.',
    flagRequestBtn: 'Flag request',
    flaggedChangesTitle: 'Flagged changes',
    taskChecklist: 'Task checklist',
    taskChecklistSub:
      'Check off tasks as work moves forward to update the progress bar.',
    mindMap: 'Verified requirements mind map',
    mindMapSub: 'Built from confirmed requirements, grouped by category.',
  },
  hi: {
    benefits: 'लाभ',
    workflow: 'कार्यप्रवाह',
    freelancer: 'फ़्रीलांसर',
    client: 'क्लाइंट',
    getStarted: 'शुरू करें',
    seeHowItWorks: 'यह कैसे काम करता है देखें ↓',
    jumpToSignIn: 'साइन इन पर जाएँ',
    scrollToGetStarted: 'शुरू करने के लिए स्क्रॉल करें ↓',
    backToTop: 'ऊपर जाएँ ↑',
    freelancerEyebrow: 'फ़्रीलांसरों के लिए · AI स्कोप गेटकीपर',
    freelancerHeadlineTop: 'अंदाज़ा लगाना बंद करें।',
    freelancerHeadlineAccent: 'सत्यापित स्कोप से शुरू करें।',
    freelancerSubtitle:
      'अस्पष्ट क्लाइंट संदेशों को साक्ष्य-आधारित, संपादन योग्य ब्रीफ, कार्य सूची और सुरक्षित स्कोप में बदलें।',
    freelancerCalloutLabel: 'प्रमाण या प्रश्न',
    freelancerCalloutText: 'हर पुष्ट तथ्य का एक स्रोत होता है।',
    clientEyebrow: 'क्लाइंट्स के लिए · सरल प्रोजेक्ट इनटेक',
    clientHeadlineTop: 'अपना विचार साझा करें।',
    clientHeadlineAccent: 'तकनीकी जटिलता छोड़ें।',
    clientSubtitle:
      'सरल भाषा में बताएं कि आपको क्या चाहिए। BriefReady स्पष्ट बातें पुष्ट करता है और अधूरी जानकारी सामने लाता है।',
    clientCalloutLabel: 'क्लाइंट वादा',
    clientCalloutText: 'कोई आश्चर्य नहीं, कोई छिपा अनुमान नहीं।',
    interactiveDemoTitle: 'इंटरैक्टिव डेमो · किसी एक पर क्लिक करें',
    livePreview: 'लाइव प्रीव्यू',
    clientRequestLabel: 'क्लाइंट अनुरोध',
    sampleRequestQuote: '“आधुनिक वेबसाइट, 5 पेज। जल्दी चाहिए।”',
    freelancerBenefitsEyebrow: 'फ़्रीलांसरों के लिए लाभ',
    freelancerBenefitsTitle: 'अंदाज़ा नहीं, सटीक जांच',
    freelancerBenefitsSubtitle:
      'काम शुरू करने या कोटेशन देने से पहले हर आवश्यकता को क्लाइंट के सटीक उद्धरण से मिलाएं।',
    clientBenefitsEyebrow: 'क्लाइंट्स के लिए लाभ',
    clientBenefitsTitle: 'बिना बार-बार पूछे पूरी स्पष्टता',
    clientBenefitsSubtitle:
      '3 मिनट से कम में मुख्य सवालों के जवाब दें ताकि आपका प्रोजेक्ट बिल्कुल आपकी उम्मीद के मुताबिक बने।',
    interactiveWorkflowEyebrow: 'इंटरैक्टिव कार्यप्रवाह · किसी चरण पर क्लिक करें',
    freelancerWorkflowTitle: 'कच्चे संदेश से सुरक्षित स्कोप तक का सफर',
    clientWorkflowTitle: 'आपका प्रोजेक्ट आइडिया से लॉन्च तक कैसे जाता है',
    readyToStart: 'सत्यापित स्कोप के साथ शुरू करने के लिए तैयार हैं?',
    readyToStartSub:
      'अपनी भूमिका चुनें और वर्कस्पेस या क्लाइंट इनटेक पोर्टल खोलने के लिए साइन इन करें।',
    freelancerSignIn: 'फ़्रीलांसर साइन इन',
    freelancerSignInSub: 'अपना वर्कस्पेस खोलें या नया प्रोजेक्ट बनाएं',
    clientSignIn: 'क्लाइंट इनटेक साइन इन',
    clientSignInSub: 'शुरू करने के लिए अपना नाम और आमंत्रण लिंक दर्ज करें',
    fillDemo: 'डेमो भरें',
    freelancerIdentityLabel: 'फ़्रीलांसर का नाम या ईमेल',
    clientIdentityLabel: 'आपका नाम या ईमेल',
    workspaceTokenLabel: 'वर्कस्पेस टोकन (डेमो के लिए खाली छोड़ें)',
    clientTokenLabel: 'क्लाइंट आमंत्रण लिंक या सेशन टोकन',
    openWorkspaceBtn: 'शुरू करें · वर्कस्पेस खोलें',
    openIntakeBtn: 'शुरू करें · इनटेक पोर्टल खोलें',
    opening: 'खुल रहा है…',
    createProject: '+ नया प्रोजेक्ट बनाएं और लिंक साझा करें',
    footerText: 'टीम Ctrl Alt Elite · BriefReady · प्रमाण या प्रश्न',
    clientPortal: 'क्लाइंट इनटेक पोर्टल',
    describeProject: 'अपने प्रोजेक्ट का वर्णन करें',
    describeProjectSub:
      'सरल भाषा में लिखें या पेस्ट करें। किसी तकनीकी शब्द की आवश्यकता नहीं।',
    showRankedQuestions: 'प्रमुख प्रश्न दिखाएं',
    recheckQuestions: 'प्रश्न फिर से जांचें',
    checkingBrief: 'ब्रीफ जांचा जा रहा है…',
    rankedQuestionsTitle: 'प्रमुख प्रश्न',
    rankedQuestionsSub: 'जो पता है उसका उत्तर दें, या "बाद में तय करें" चुनें।',
    addressedLabel: 'पूर्ण',
    answerBtn: 'उत्तर दें',
    editAnswerBtn: 'उत्तर संपादित करें',
    decideLaterBtn: 'बाद में तय करें',
    undoDecideLaterBtn: 'पूर्ववत करें',
    saveAnswerBtn: 'उत्तर सहेजें',
    cancelBtn: 'रद्द करें',
    submitBriefBtn: 'ब्रीफ सबमिट करें',
    submittingBtn: 'सबमिट हो रहा है…',
    freelancerWorkspace: 'फ़्रीलांसर वर्कस्पेस',
    copyClientLink: 'क्लाइंट लिंक कॉपी करें',
    linkCopied: 'लिंक कॉपी हुआ!',
    copyUpdate: 'अपडेट कॉपी करें',
    updateCopied: 'अपडेट कॉपी हुआ!',
    freezeBrief: 'ब्रीफ फ़्रीज़ करें',
    unfreezeBrief: 'ब्रीफ अनफ़्रीज़ करें',
    frozenBanner:
      'ब्रीफ फ़्रीज़ है। मौजूदा आवश्यकताओं में बदलाव बंद है। नीचे जोड़े गए नए अनुरोध स्कोप बदलाव के रूप में चिह्नित होंगे।',
    projectProgress: 'प्रोजेक्ट प्रगति',
    tasksCompleted: 'कार्य पूर्ण',
    confirmed: 'पुष्ट',
    unclear: 'अस्पष्ट',
    missing: 'गायब',
    originalMessage: 'मूल संदेश',
    originalMessageSub: 'स्रोत संदेश में सटीक उद्धरण हाइलाइट करने के लिए किसी कार्ड पर क्लिक करें।',
    newRequestTitle: 'नया अनुरोध',
    newRequestSub: 'नया क्लाइंट संदेश जोड़ें। फ़्रीज़ होने पर यह स्कोप बदलाव दिखेगा।',
    flagRequestBtn: 'अनुरोध जोड़ें',
    flaggedChangesTitle: 'चिह्नित बदलाव',
    taskChecklist: 'कार्य सूची',
    taskChecklistSub: 'प्रगति बार अपडेट करने के लिए पूर्ण कार्यों पर टिक करें।',
    mindMap: 'सत्यापित आवश्यकताओं का माइंड मैप',
    mindMapSub: 'पुष्ट आवश्यकताओं से श्रेणी के अनुसार निर्मित।',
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
    freelancerEyebrow: 'फ्रीलान्सरका लागि · AI स्कोप गेटकीपर',
    freelancerHeadlineTop: 'अनुमान गर्न छोड्नुहोस्।',
    freelancerHeadlineAccent: 'प्रमाणित स्कोपबाट सुरु गर्नुहोस्।',
    freelancerSubtitle:
      'अस्पष्ट ग्राहक सन्देशहरूलाई प्रमाण-आधारित, सम्पादन योग्य ब्रीफ र कार्य सूचीमा बदल्नुहोस्।',
    freelancerCalloutLabel: 'प्रमाण वा प्रश्न',
    freelancerCalloutText: 'प्रत्येक पुष्टि भएको तथ्यको स्रोत हुन्छ।',
    clientEyebrow: 'ग्राहकका लागि · सरल प्रोजेक्ट इनटेक',
    clientHeadlineTop: 'आफ्नो विचार साझा गर्नुहोस्।',
    clientHeadlineAccent: 'प्राविधिक जटिलता छोड्नुहोस्।',
    clientSubtitle:
      'सरल भाषामा तपाईंलाई के चाहिन्छ लेख्नुहोस्। BriefReady ले स्पष्ट कुरा पुष्टि गर्छ र नपुगेको कुरा देखाउँछ।',
    clientCalloutLabel: 'ग्राहक वाचा',
    clientCalloutText: 'कुनै अचम्म छैन, कुनै लुकेको अनुमान छैन।',
    interactiveDemoTitle: 'इन्टर्याक्टिभ डेमो · कुनै एकमा क्लिक गर्नुहोस्',
    livePreview: 'लाइभ प्रिभ्यू',
    clientRequestLabel: 'ग्राहक अनुरोध',
    sampleRequestQuote: '“आधुनिक वेबसाइट, ५ पेज। छिटो चाहियो।”',
    freelancerBenefitsEyebrow: 'फ्रीलान्सरका फाइदाहरू',
    freelancerBenefitsTitle: 'अनुमान होइन, स्पष्ट जाँच',
    freelancerBenefitsSubtitle:
      'काम सुरु गर्नुअघि प्रत्येक आवश्यकतालाई ग्राहकको ठोस उद्धरणसँग मिलाउनुहोस्।',
    clientBenefitsEyebrow: 'ग्राहकका फाइदाहरू',
    clientBenefitsTitle: 'बारम्बार नसोधी स्पष्टता',
    clientBenefitsSubtitle:
      '३ मिनेटभन्दा कम समयमा मुख्य प्रश्नहरूको उत्तर दिनुहोस्।',
    interactiveWorkflowEyebrow: 'इन्टर्याक्टिभ कार्यप्रवाह · चरणमा क्लिक गर्नुहोस्',
    freelancerWorkflowTitle: 'कच्चा सन्देशबाट सुरक्षित स्कोपसम्म',
    clientWorkflowTitle: 'तपाईंको प्रोजेक्ट आइडियाबाट लन्चसम्म',
    readyToStart: 'प्रमाणित स्कोपबाट सुरु गर्न तयार हुनुहुन्छ?',
    readyToStartSub: 'आफ्नो भूमिका छान्नुहोस् र साइन इन गर्नुहोस्।',
    freelancerSignIn: 'फ्रीलान्सर साइन इन',
    freelancerSignInSub: 'वर्कस्पेस खोल्नुहोस् वा नयाँ प्रोजेक्ट बनाउनुहोस्',
    clientSignIn: 'ग्राहक इनटेक साइन इन',
    clientSignInSub: 'सुरु गर्न आफ्नो नाम र निमन्त्रणा लिङ्क राख्नुहोस्',
    fillDemo: 'डेमो भर्नुहोस्',
    freelancerIdentityLabel: 'फ्रीलान्सरको नाम वा इमेल',
    clientIdentityLabel: 'तपाईंको नाम वा इमेल',
    workspaceTokenLabel: 'वर्कस्पेस टोकन (डेमोका लागि खाली छोड्नुहोस्)',
    clientTokenLabel: 'ग्राहक निमन्त्रणा लिङ्क वा टोकन',
    openWorkspaceBtn: 'सुरु गर्नुहोस् · वर्कस्पेस खोल्नुहोस्',
    openIntakeBtn: 'सुरु गर्नुहोस् · इनटेक पोर्टल खोल्नुहोस्',
    opening: 'खुल्दैछ…',
    createProject: '+ नयाँ प्रोजेक्ट बनाउनुहोस् र लिङ्क पठाउनुहोस्',
    footerText: 'टिम Ctrl Alt Elite · BriefReady · प्रमाण वा प्रश्न',
    clientPortal: 'ग्राहक इनटेक पोर्टल',
    describeProject: 'आफ्नो प्रोजेक्ट वर्णन गर्नुहोस्',
    describeProjectSub: 'सरल भाषामा लेख्नुहोस् वा पेस्ट गर्नुहोस्।',
    showRankedQuestions: 'मुख्य प्रश्नहरू देखाउनुहोस्',
    recheckQuestions: 'फेरि जाँच गर्नुहोस्',
    checkingBrief: 'जाँच हुँदैछ…',
    rankedQuestionsTitle: 'मुख्य प्रश्नहरू',
    rankedQuestionsSub: 'थाहा भएको उत्तर दिनुहोस्, वा "पछि तय गर्ने" थिच्नुहोस्।',
    addressedLabel: 'सम्पन्न',
    answerBtn: 'उत्तर दिनुहोस्',
    editAnswerBtn: 'उत्तर सच्याउनुहोस्',
    decideLaterBtn: 'पछि तय गर्ने',
    undoDecideLaterBtn: 'फिर्ता लिनुहोस्',
    saveAnswerBtn: 'उत्तर सुरक्षित गर्नुहोस्',
    cancelBtn: 'रद्द गर्नुहोस्',
    submitBriefBtn: 'ब्रीफ बुझाउनुहोस्',
    submittingBtn: 'बुझाइँदैछ…',
    freelancerWorkspace: 'फ्रीलान्सर वर्कस्पेस',
    copyClientLink: 'ग्राहक लिङ्क कपी गर्नुहोस्',
    linkCopied: 'लिङ्क कपी भयो!',
    copyUpdate: 'अपडेट कपी गर्नुहोस्',
    updateCopied: 'अपडेट कपी भयो!',
    freezeBrief: 'ब्रीफ फ्रिज गर्नुहोस्',
    unfreezeBrief: 'ब्रीफ अनफ्रिज गर्नुहोस्',
    frozenBanner: 'ब्रीफ फ्रिज गरिएको छ। नयाँ अनुरोधहरू स्कोप परिवर्तनको रूपमा देखिनेछन्।',
    projectProgress: 'प्रोजेक्ट प्रगति',
    tasksCompleted: 'कार्य सम्पन्न',
    confirmed: 'पुष्टि भएको',
    unclear: 'अस्पष्ट',
    missing: 'नभएको',
    originalMessage: 'मूल सन्देश',
    originalMessageSub: 'उद्धरण हाइलाइट गर्न आवश्यकतामा क्लिक गर्नुहोस्।',
    newRequestTitle: 'नयाँ अनुरोध',
    newRequestSub: 'नयाँ ग्राहक सन्देश थप्नुहोस्।',
    flagRequestBtn: 'अनुरोध थप्नुहोस्',
    flaggedChangesTitle: 'चिन्हित परिवर्तनहरू',
    taskChecklist: 'कार्य सूची',
    taskChecklistSub: 'प्रगति अपडेट गर्न कार्यहरूमा टिक लगाउनुहोस्।',
    mindMap: 'प्रमाणित आवश्यकताहरूको माइन्ड म्याप',
    mindMapSub: 'पुष्टि भएका आवश्यकताहरूबाट श्रेणी अनुसार निर्मित।',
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
    freelancerEyebrow: 'ಫ್ರೀಲ್ಯಾನ್ಸರ್‌ಗಳಿಗಾಗಿ · AI ಸ್ಕೋಪ್ ಗೇಟ್‌ಕೀಪರ್',
    freelancerHeadlineTop: 'ಊಹಿಸುವುದನ್ನು ನಿಲ್ಲಿಸಿ.',
    freelancerHeadlineAccent: 'ಪರಿಶೀಲಿಸಿದ ವ್ಯಾಪ್ತಿಯೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಿ.',
    freelancerSubtitle:
      'ಅಸ್ಪಷ್ಟ ಗ್ರಾಹಕ ಸಂದೇಶಗಳನ್ನು ಪುರಾವೆ-ಆಧಾರಿತ ಬ್ರೀಫ್‌ಗಳು ಮತ್ತು ಕಾರ್ಯಗಳಾಗಿ ಪರಿವರ್ತಿಸಿ.',
    freelancerCalloutLabel: 'ಪುರಾವೆ ಅಥವಾ ಪ್ರಶ್ನೆ',
    freelancerCalloutText: 'ಪ್ರತಿ ದೃಢೀಕರಿಸಿದ ಸಂಗತಿಗೂ ಮೂಲವಿದೆ.',
    clientEyebrow: 'ಗ್ರಾಹಕರಿಗಾಗಿ · ಸರಳ ಪ್ರಾಜೆಕ್ಟ್ ಇಂಟೇಕ್',
    clientHeadlineTop: 'ನಿಮ್ಮ ಕಲ್ಪನೆಯನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.',
    clientHeadlineAccent: 'ತಾಂತ್ರಿಕ ಪದಗಳನ್ನು ಬಿಡಿ.',
    clientSubtitle:
      'ಸರಳ ಭಾಷೆಯಲ್ಲಿ ನಿಮಗೆ ಬೇಕಾದುದನ್ನು ವಿವರಿಸಿ. BriefReady ಸ್ಪಷ್ಟತೆಯನ್ನು ಖಚಿತಪಡಿಸುತ್ತದೆ.',
    clientCalloutLabel: 'ಗ್ರಾಹಕ ಭರವಸೆ',
    clientCalloutText: 'ಯಾವುದೇ ಗೊಂದಲವಿಲ್ಲ, ಗುಪ್ತ ಊಹೆಗಳಿಲ್ಲ.',
    interactiveDemoTitle: 'ಇಂಟರಾಕ್ಟಿವ್ ಡೆಮೊ · ಒಂದನ್ನು ಕ್ಲಿಕ್ ಮಾಡಿ',
    livePreview: 'ಲೈವ್ ಪೂರ್ವವೀಕ್ಷಣೆ',
    clientRequestLabel: 'ಗ್ರಾಹಕ ವಿನಂತಿ',
    sampleRequestQuote: '“ಆಧುನಿಕ ವೆಬ್‌ಸೈಟ್, 5 ಪುಟಗಳು. ತಕ್ಷಣ ಬೇಕು.”',
    freelancerBenefitsEyebrow: 'ಫ್ರೀಲ್ಯಾನ್ಸರ್ ಪ್ರಯೋಜನಗಳು',
    freelancerBenefitsTitle: 'ಊಹೆ ಅಲ್ಲ, ನಿಖರ ಪರಿಶೀಲನೆ',
    freelancerBenefitsSubtitle:
      'ಕೆಲಸ ಪ್ರಾರಂಭಿಸುವ ಮೊದಲು ಪ್ರತಿ ಅವಶ್ಯಕತೆಯನ್ನು ಗ್ರಾಹಕರ ಉಲ್ಲೇಖದೊಂದಿಗೆ ಪರಿಶೀಲಿಸಿ.',
    clientBenefitsEyebrow: 'ಗ್ರಾಹಕ ಪ್ರಯೋಜನಗಳು',
    clientBenefitsTitle: 'ಗೊಂದಲವಿಲ್ಲದ ಸ್ಪಷ್ಟತೆ',
    clientBenefitsSubtitle: '3 ನಿಮಿಷಕ್ಕಿಂತ ಕಡಿಮೆ ಅವಧಿಯಲ್ಲಿ ಪ್ರಮುಖ ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸಿ.',
    interactiveWorkflowEyebrow: 'ಕಾರ್ಯವಿಧಾನ · ಹಂತವನ್ನು ಕ್ಲಿಕ್ ಮಾಡಿ',
    freelancerWorkflowTitle: 'ಕಚ್ಚಾ ಸಂದೇಶದಿಂದ ಸುರಕ್ಷಿತ ವ್ಯಾಪ್ತಿಯವರೆಗೆ',
    clientWorkflowTitle: 'ನಿಮ್ಮ ಪ್ರಾಜೆಕ್ಟ್ ಕಲ್ಪನೆಯಿಂದ ಲಾಂಚ್‌ವರೆಗೆ',
    readyToStart: 'ಪರಿಶೀಲಿಸಿದ ವ್ಯಾಪ್ತಿಯೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ?',
    readyToStartSub: 'ನಿಮ್ಮ ಪಾತ್ರವನ್ನು ಆರಿಸಿ ಮತ್ತು ಸೈನ್ ಇನ್ ಮಾಡಿ.',
    freelancerSignIn: 'ಫ್ರೀಲ್ಯಾನ್ಸರ್ ಸೈನ್ ಇನ್',
    freelancerSignInSub: 'ನಿಮ್ಮ ವರ್ಕ್‌ಸ್ಪೇಸ್ ತೆರೆಯಿರಿ ಅಥವಾ ಹೊಸ ಪ್ರಾಜೆಕ್ಟ್ ರಚಿಸಿ',
    clientSignIn: 'ಗ್ರಾಹಕ ಇಂಟೇಕ್ ಸೈನ್ ಇನ್',
    clientSignInSub: 'ಪ್ರಾರಂಭಿಸಲು ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಲಿಂಕ್ ನಮೂದಿಸಿ',
    fillDemo: 'ಡೆಮೊ ತುಂಬಿ',
    freelancerIdentityLabel: 'ಫ್ರೀಲ್ಯಾನ್ಸರ್ ಹೆಸರು ಅಥವಾ ಇಮೇಲ್',
    clientIdentityLabel: 'ನಿಮ್ಮ ಹೆಸರು ಅಥವಾ ಇಮೇಲ್',
    workspaceTokenLabel: 'ವರ್ಕ್‌ಸ್ಪೇಸ್ ಟೋಕನ್ (ಡೆಮೊಗಾಗಿ ಖಾಲಿ ಬಿಡಿ)',
    clientTokenLabel: 'ಗ್ರಾಹಕ ಆಹ್ವಾನ ಲಿಂಕ್ ಅಥವಾ ಟೋಕನ್',
    openWorkspaceBtn: 'ಪ್ರಾರಂಭಿಸಿ · ವರ್ಕ್‌ಸ್ಪೇಸ್ ತೆರೆಯಿರಿ',
    openIntakeBtn: 'ಪ್ರಾರಂಭಿಸಿ · ಇಂಟೇಕ್ ಪೋರ್ಟಲ್ ತೆರೆಯಿರಿ',
    opening: 'ತೆರೆಯುತ್ತಿದೆ…',
    createProject: '+ ಹೊಸ ಪ್ರಾಜೆಕ್ಟ್ ರಚಿಸಿ ಮತ್ತು ಲಿಂಕ್ ಹಂಚಿಕೊಳ್ಳಿ',
    footerText: 'ತಂಡ Ctrl Alt Elite · BriefReady',
    clientPortal: 'ಗ್ರಾಹಕ ಇಂಟೇಕ್ ಪೋರ್ಟಲ್',
    describeProject: 'ನಿಮ್ಮ ಪ್ರಾಜೆಕ್ಟ್ ವಿವರಿಸಿ',
    describeProjectSub: 'ಸರಳ ಭಾಷೆಯಲ್ಲಿ ಬರೆಯಿರಿ ಅಥವಾ ಪೇಸ್ಟ್ ಮಾಡಿ.',
    showRankedQuestions: 'ಪ್ರಮುಖ ಪ್ರಶ್ನೆಗಳನ್ನು ತೋರಿಸಿ',
    recheckQuestions: 'ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ',
    checkingBrief: 'ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
    rankedQuestionsTitle: 'ಪ್ರಮುಖ ಪ್ರಶ್ನೆಗಳು',
    rankedQuestionsSub: 'ಈಗ ಉತ್ತರಿಸಿ ಅಥವಾ "ನಂತರ ನಿರ್ಧರಿಸಿ" ಕ್ಲಿಕ್ ಮಾಡಿ.',
    addressedLabel: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
    answerBtn: 'ಉತ್ತರಿಸಿ',
    editAnswerBtn: 'ಉತ್ತರ ತಿದ್ದುಪಡಿ',
    decideLaterBtn: 'ನಂತರ ನಿರ್ಧರಿಸಿ',
    undoDecideLaterBtn: 'ರದ್ದುಮಾಡಿ',
    saveAnswerBtn: 'ಉತ್ತರ ಉಳಿಸಿ',
    cancelBtn: 'ರದ್ದು',
    submitBriefBtn: 'ಬ್ರೀಫ್ ಸಲ್ಲಿಸಿ',
    submittingBtn: 'ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ…',
    freelancerWorkspace: 'ಫ್ರೀಲ್ಯಾನ್ಸರ್ ವರ್ಕ್‌ಸ್ಪೇಸ್',
    copyClientLink: 'ಗ್ರಾಹಕ ಲಿಂಕ್ ನಕಲಿಸಿ',
    linkCopied: 'ಲಿಂಕ್ ನಕಲಿಸಲಾಗಿದೆ!',
    copyUpdate: 'ಅಪ್‌ಡೇಟ್ ನಕಲಿಸಿ',
    updateCopied: 'ಅಪ್‌ಡೇಟ್ ನಕಲಿಸಲಾಗಿದೆ!',
    freezeBrief: 'ಬ್ರೀಫ್ ಫ್ರೀಜ್ ಮಾಡಿ',
    unfreezeBrief: 'ಬ್ರೀಫ್ ಅನ್‌ಫ್ರೀಜ್ ಮಾಡಿ',
    frozenBanner: 'ಬ್ರೀಫ್ ಫ್ರೀಜ್ ಆಗಿದೆ. ಹೊಸ ವಿನಂತಿಗಳನ್ನು ಸ್ಕೋಪ್ ಬದಲಾವಣೆ ಎಂದು ಗುರುತಿಸಲಾಗುತ್ತದೆ.',
    projectProgress: 'ಪ್ರಾಜೆಕ್ಟ್ ಪ್ರಗತಿ',
    tasksCompleted: 'ಕಾರ್ಯಗಳು ಪೂರ್ಣ',
    confirmed: 'ದೃಢೀಕರಿಸಲಾಗಿದೆ',
    unclear: 'ಅಸ್ಪಷ್ಟ',
    missing: 'ಕಾಣೆಯಾಗಿದೆ',
    originalMessage: 'ಮೂಲ ಸಂದೇಶ',
    originalMessageSub: 'ಉಲ್ಲೇಖವನ್ನು ಹೈಲೈಟ್ ಮಾಡಲು ಅವಶ್ಯಕತೆಯ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ.',
    newRequestTitle: 'ಹೊಸ ವಿನಂತಿ',
    newRequestSub: 'ಹೊಸ ಗ್ರಾಹಕ ಸಂದೇಶವನ್ನು ಸೇರಿಸಿ.',
    flagRequestBtn: 'ವಿನಂತಿ ಸೇರಿಸಿ',
    flaggedChangesTitle: 'ಗುರುತಿಸಿದ ಬದಲಾವಣೆಗಳು',
    taskChecklist: 'ಕಾರ್ಯಗಳ ಪಟ್ಟಿ',
    taskChecklistSub: 'ಪ್ರಗತಿಯನ್ನು ನವೀಕರಿಸಲು ಕಾರ್ಯಗಳನ್ನು ಗುರುತಿಸಿ.',
    mindMap: 'ದೃಢೀಕರಿಸಿದ ಅವಶ್ಯಕತೆಗಳ ಮೈಂಡ್ ಮ್ಯಾಪ್',
    mindMapSub: 'ದೃಢೀಕರಿಸಿದ ಅವಶ್ಯಕತೆಗಳಿಂದ ವರ್ಗದ ಪ್ರಕಾರ ನಿರ್ಮಿಸಲಾಗಿದೆ.',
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
    freelancerEyebrow: 'फ्रीलान्सरसाठी · AI स्कोप गेटकीपर',
    freelancerHeadlineTop: 'अंदाज बांधणे थांबवा.',
    freelancerHeadlineAccent: 'पडताळलेल्या स्कोपने सुरुवात करा.',
    freelancerSubtitle:
      'अस्पष्ट क्लायंट संदेशांचे पुरावा-आधारित ब्रीफ आणि स्पष्ट कामांमध्ये रूपांतर करा.',
    freelancerCalloutLabel: 'पुरावा किंवा प्रश्न',
    freelancerCalloutText: 'प्रत्येक निश्चित गोष्टीला मूळ स्रोत आहे.',
    clientEyebrow: 'क्लायंटसाठी · सोपा प्रोजेक्ट इनटेक',
    clientHeadlineTop: 'तुमची कल्पना शेअर करा.',
    clientHeadlineAccent: 'तांत्रिक गुंतागुंत टाळा.',
    clientSubtitle:
      'सोप्या भाषेत तुम्हाला काय हवे ते सांगा. BriefReady स्पष्ट बाबी निश्चित करते.',
    clientCalloutLabel: 'क्लायंट वचन',
    clientCalloutText: 'कोणतेही आश्चर्य नाही, कोणतेही लपलेले अंदाज नाहीत.',
    interactiveDemoTitle: 'इंटरअॅक्टिव्ह डेमो · एकावर क्लिक करा',
    livePreview: 'लाइव्ह प्रिव्ह्यू',
    clientRequestLabel: 'क्लायंट विनंती',
    sampleRequestQuote: '“आधुनिक वेबसाइट, ५ पाने. लवकरात लवकर.”',
    freelancerBenefitsEyebrow: 'फ्रीलान्सरसाठी फायदे',
    freelancerBenefitsTitle: 'अंदाज नाही, अचूक तपासणी',
    freelancerBenefitsSubtitle:
      'काम सुरू करण्यापूर्वी प्रत्येक गरज क्लायंटच्या मूळ वाक्याशी तपासा.',
    clientBenefitsEyebrow: 'क्लायंटसाठी फायदे',
    clientBenefitsTitle: 'गोंधळाशिवाय स्पष्टता',
    clientBenefitsSubtitle: '३ मिनिटांपेक्षा कमी वेळेत महत्त्वाच्या प्रश्नांची उत्तरे द्या.',
    interactiveWorkflowEyebrow: 'कार्यप्रवाह · टप्प्यावर क्लिक करा',
    freelancerWorkflowTitle: 'संदेशापासून सुरक्षित स्कोपपर्यंत',
    clientWorkflowTitle: 'तुमचा प्रोजेक्ट कल्पनेपासून लॉन्चपर्यंत',
    readyToStart: 'पडताळलेल्या स्कोपसह सुरू करण्यास तयार आहात?',
    readyToStartSub: 'तुमची भूमिका निवडा आणि साइन इन करा.',
    freelancerSignIn: 'फ्रीलान्सर साइन इन',
    freelancerSignInSub: 'वर्कस्पेस उघडा किंवा नवीन प्रोजेक्ट तयार करा',
    clientSignIn: 'क्लायंट इनटेक साइन इन',
    clientSignInSub: 'सुरू करण्यासाठी तुमचे नाव आणि लिंक टाका',
    fillDemo: 'डेमो भरा',
    freelancerIdentityLabel: 'फ्रीलान्सरचे नाव किंवा ईमेल',
    clientIdentityLabel: 'तुमचे नाव किंवा ईमेल',
    workspaceTokenLabel: 'वर्कस्पेस टोकन (डेमोसाठी रिकामे ठेवा)',
    clientTokenLabel: 'क्लायंट आमंत्रण लिंक किंवा टोकन',
    openWorkspaceBtn: 'सुरू करा · वर्कस्पेस उघडा',
    openIntakeBtn: 'सुरू करा · इनटेक पोर्टल उघडा',
    opening: 'उघडत आहे…',
    createProject: '+ नवीन प्रोजेक्ट तयार करा आणि लिंक शेअर करा',
    footerText: 'टीम Ctrl Alt Elite · BriefReady',
    clientPortal: 'क्लायंट इनटेक पोर्टल',
    describeProject: 'तुमच्या प्रोजेक्टचे वर्णन करा',
    describeProjectSub: 'सोप्या भाषेत लिहा किंवा पेस्ट करा.',
    showRankedQuestions: 'मुख्य प्रश्न दाखवा',
    recheckQuestions: 'पुन्हा तपासा',
    checkingBrief: 'तपासत आहे…',
    rankedQuestionsTitle: 'मुख्य प्रश्न',
    rankedQuestionsSub: 'माहित असलेली उत्तरे द्या किंवा "नंतर ठरवू" निवडा.',
    addressedLabel: 'पूर्ण',
    answerBtn: 'उत्तर द्या',
    editAnswerBtn: 'उत्तर संपादित करा',
    decideLaterBtn: 'नंतर ठरवू',
    undoDecideLaterBtn: 'पूर्ववत करा',
    saveAnswerBtn: 'उत्तर जतन करा',
    cancelBtn: 'रद्द करा',
    submitBriefBtn: 'ब्रीफ सबमिट करा',
    submittingBtn: 'सबमिट होत आहे…',
    freelancerWorkspace: 'फ्रीलान्सर वर्कस्पेस',
    copyClientLink: 'क्लायंट लिंक कॉपी करा',
    linkCopied: 'लिंक कॉपी झाली!',
    copyUpdate: 'अपडेट कॉपी करा',
    updateCopied: 'अपडेट कॉपी झाले!',
    freezeBrief: 'ब्रीफ फ्रीझ करा',
    unfreezeBrief: 'ब्रीफ अनफ्रीझ करा',
    frozenBanner: 'ब्रीफ फ्रीझ आहे. नवीन विनंत्या स्कोप बदल म्हणून नोंदवल्या जातील.',
    projectProgress: 'प्रोजेक्ट प्रगती',
    tasksCompleted: 'कामे पूर्ण',
    confirmed: 'निश्चित',
    unclear: 'अस्पष्ट',
    missing: 'गहाळ',
    originalMessage: 'मूळ संदेश',
    originalMessageSub: 'मूळ वाक्य हायलाइट करण्यासाठी गरजेवर क्लिक करा.',
    newRequestTitle: 'नवीन विनंती',
    newRequestSub: 'नवीन क्लायंट संदेश नोंदवा.',
    flagRequestBtn: 'विनंती नोंदवा',
    flaggedChangesTitle: 'नोंदवलेले बदल',
    taskChecklist: 'कामांची यादी',
    taskChecklistSub: 'प्रगती अद्यतनित करण्यासाठी कामांवर टिक करा.',
    mindMap: 'निश्चित गरजांचा माइंड मॅप',
    mindMapSub: 'निश्चित गरजांवरून श्रेणीनुसार तयार केलेला.',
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
    freelancerEyebrow: 'ফ্রিল্যান্সারদের জন্য · AI স্কোপ গেটকিপার',
    freelancerHeadlineTop: 'অনুমান করা বন্ধ করুন।',
    freelancerHeadlineAccent: 'যাচাইকৃত স্কোপ দিয়ে শুরু করুন।',
    freelancerSubtitle:
      'অস্পষ্ট ক্লায়েন্ট বার্তাকে প্রমাণ-ভিত্তিক ব্রিফ এবং স্পষ্ট কাজে রূপান্তর করুন।',
    freelancerCalloutLabel: 'প্রমাণ বা প্রশ্ন',
    freelancerCalloutText: 'প্রতিটি নিশ্চিত তথ্যের একটি উৎস আছে।',
    clientEyebrow: 'ক্লায়েন্টদের জন্য · সহজ প্রজেক্ট ইনটেক',
    clientHeadlineTop: 'আপনার ধারণা শেয়ার করুন।',
    clientHeadlineAccent: 'জটিল প্রযুক্তিগত ভাষা এড়িয়ে যান।',
    clientSubtitle:
      'সহজ ভাষায় আপনার কী প্রয়োজন তা লিখুন। BriefReady সবকিছু স্পষ্ট করে দেয়।',
    clientCalloutLabel: 'ক্লায়েন্ট প্রতিশ্রুতি',
    clientCalloutText: 'কোনো চমক নেই, কোনো গোপন অনুমান নেই।',
    interactiveDemoTitle: 'ইন্টারেক্টিভ ডেমো · একটিতে ক্লিক করুন',
    livePreview: 'লাইভ প্রিভিউ',
    clientRequestLabel: 'ক্লায়েন্ট অনুরোধ',
    sampleRequestQuote: '“আধুনিক ওয়েবসাইট, ৫টি পেজ। তাড়াতাড়ি দরকার।”',
    freelancerBenefitsEyebrow: 'ফ্রিল্যান্সারদের সুবিধা',
    freelancerBenefitsTitle: 'অনুমান নয়, সঠিক যাচাই',
    freelancerBenefitsSubtitle:
      'কাজ শুরু করার আগে প্রতিটি প্রয়োজন ক্লায়েন্টের মূল কথার সাথে মিলিয়ে নিন।',
    clientBenefitsEyebrow: 'ক্লায়েন্টদের সুবিধা',
    clientBenefitsTitle: 'বিভ্রান্তি ছাড়াই স্বচ্ছতা',
    clientBenefitsSubtitle: '৩ মিনিটের কম সময়ে মূল প্রশ্নগুলোর উত্তর দিন।',
    interactiveWorkflowEyebrow: 'কার্যপ্রণালী · যেকোনো ধাপে ক্লিক করুন',
    freelancerWorkflowTitle: 'বার্তা থেকে সুরক্ষিত স্কোপ পর্যন্ত',
    clientWorkflowTitle: 'আপনার প্রজেক্ট ধারণা থেকে লঞ্চ পর্যন্ত',
    readyToStart: 'যাচাইকৃত স্কোপ দিয়ে শুরু করতে প্রস্তুত?',
    readyToStartSub: 'আপনার ভূমিকা নির্বাচন করুন এবং সাইন ইন করুন।',
    freelancerSignIn: 'ফ্রিল্যান্সার সাইন ইন',
    freelancerSignInSub: 'ওয়ার্কস্পেস খুলুন বা নতুন প্রজেক্ট তৈরি করুন',
    clientSignIn: 'ক্লায়েন্ট ইনটেক সাইন ইন',
    clientSignInSub: 'শুরু করতে আপনার নাম ও ইনভাইট লিংক দিন',
    fillDemo: 'ডেমো পূরণ করুন',
    freelancerIdentityLabel: 'ফ্রিল্যান্সারের নাম বা ইমেইল',
    clientIdentityLabel: 'আপনার নাম বা ইমেইল',
    workspaceTokenLabel: 'ওয়ার্কস্পেস টোকেন (ডেমোর জন্য খালি রাখুন)',
    clientTokenLabel: 'ক্লায়েন্ট ইনভাইট লিংক বা টোকেন',
    openWorkspaceBtn: 'শুরু করুন · ওয়ার্কস্পেস খুলুন',
    openIntakeBtn: 'শুরু করুন · ইনটেক পোর্টাল খুলুন',
    opening: 'খুলছে…',
    createProject: '+ নতুন প্রজেক্ট তৈরি করুন ও লিংক শেয়ার করুন',
    footerText: 'টিম Ctrl Alt Elite · BriefReady',
    clientPortal: 'ক্লায়েন্ট ইনটেক পোর্টাল',
    describeProject: 'আপনার প্রজেক্ট বর্ণনা করুন',
    describeProjectSub: 'সহজ ভাষায় লিখুন বা পেস্ট করুন।',
    showRankedQuestions: 'গুরুত্বপূর্ণ প্রশ্ন দেখুন',
    recheckQuestions: 'আবার যাচাই করুন',
    checkingBrief: 'যাচাই হচ্ছে…',
    rankedQuestionsTitle: 'গুরুত্বপূর্ণ প্রশ্ন',
    rankedQuestionsSub: 'জানা উত্তর দিন, অথবা "পরে ঠিক করব" নির্বাচন করুন।',
    addressedLabel: 'সম্পন্ন',
    answerBtn: 'উত্তর দিন',
    editAnswerBtn: 'উত্তর সম্পাদনা',
    decideLaterBtn: 'পরে ঠিক করব',
    undoDecideLaterBtn: 'বাতিল করুন',
    saveAnswerBtn: 'উত্তর সংরক্ষণ',
    cancelBtn: 'বাতিল',
    submitBriefBtn: 'ব্রিফ জমা দিন',
    submittingBtn: 'জমা হচ্ছে…',
    freelancerWorkspace: 'ফ্রিল্যান্সার ওয়ার্কস্পেস',
    copyClientLink: 'ক্লায়েন্ট লিংক কপি করুন',
    linkCopied: 'লিংক কপি হয়েছে!',
    copyUpdate: 'আপডেট কপি করুন',
    updateCopied: 'আপডেট কপি হয়েছে!',
    freezeBrief: 'ব্রিফ ফ্রিজ করুন',
    unfreezeBrief: 'ব্রিফ আনফ্রিজ করুন',
    frozenBanner: 'ব্রিফ ফ্রিজ করা হয়েছে। নতুন অনুরোধ স্কোপ পরিবর্তন হিসেবে চিহ্নিত হবে।',
    projectProgress: 'প্রজেক্ট অগ্রগতি',
    tasksCompleted: 'কাজ সম্পন্ন',
    confirmed: 'নিশ্চিত',
    unclear: 'অস্পষ্ট',
    missing: 'অনুপস্থিত',
    originalMessage: 'মূল বার্তা',
    originalMessageSub: 'উদ্ধৃতি হাইলাইট করতে যেকোনো কার্ডে ক্লিক করুন।',
    newRequestTitle: 'নতুন অনুরোধ',
    newRequestSub: 'নতুন ক্লায়েন্ট বার্তা যোগ করুন।',
    flagRequestBtn: 'অনুরোধ যোগ করুন',
    flaggedChangesTitle: 'চিহ্নিত পরিবর্তন',
    taskChecklist: 'কাজের তালিকা',
    taskChecklistSub: 'অগ্রগতি আপডেট করতে কাজগুলোতে টিক দিন।',
    mindMap: 'নিশ্চিত প্রয়োজনীয়তার মাইন্ড ম্যাপ',
    mindMapSub: 'নিশ্চিত প্রয়োজনীয়তা থেকে বিভাগ অনুযায়ী তৈরি।',
  },
};
