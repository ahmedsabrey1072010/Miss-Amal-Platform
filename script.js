// script.js - Main client-side application logic for Global Code and AI Academy
'use strict';

const ENV = window.ACADEMY_ENV || {};
const SUPABASE_URL = ENV.SUPABASE_URL || '';
const SUPABASE_ANON_KEY = ENV.SUPABASE_ANON_KEY || '';
const STORAGE_BUCKET = ENV.STORAGE_BUCKET || 'academy-media';
const MAX_LOGIN_ATTEMPTS = Number(ENV.MAX_LOGIN_ATTEMPTS) || 5;
const MAX_IMAGE_BYTES = Number(ENV.MAX_IMAGE_BYTES) || (1.5 * 1024 * 1024);
const GRADES_LIST = Array.isArray(ENV.GRADES_LIST)
  ? ENV.GRADES_LIST
  : ['الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'];

const _supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===================== SECURITY & SANITIZATION HELPERS =====================
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(String(url).trim(), window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch (_) {
    return false;
  }
}

function isSafeImageSrc(src) {
  if (!src || typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  return isSafeUrl(trimmed);
}

function sanitizeSessionUser(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') return null;
  const { pass, password, pass_hash, ...safeFields } = rawUser;
  return safeFields;
}

async function hashPassword(plainText) {
  const normalized = String(plainText || '');
  if (window.crypto && window.crypto.subtle) {
    const data = new TextEncoder().encode(normalized);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return normalized;
}

function normalizePhone(phone) {
  return String(phone || '').trim().replace(/\s+/g, '');
}

// ===================== TRANSLATIONS =====================
const TRANSLATIONS = {
  ar: {
    dir: 'rtl',
    menuBtnLabel: 'القائمة',
    loadingText: 'جاري المعالجة...',
    loadingSub: 'يرجى الانتظار حتى اكتمال العملية',
    loginSuccessToast: 'تم تسجيل دخولك بنجاح',
    welcomePrefix: 'أهلاً بك يا',
    sidebarTrack: 'ثانوية عامة • برمجة وذكاء اصطناعي',
    navHome: 'الرئيسية',
    navBooks: 'الكتب والملخصات',
    navVideos: 'الفيديوهات التعليمية',
    navPlatforms: 'المنصات التعليمية',
    navExams: 'الامتحانات والأسئلة',
    navForum: 'منتدى الطلاب',
    navEditors: 'منطقة المحررات',
    navProfile: 'الملف الشخصي',
    notifDropdownTitle: 'التنبيهات الأخيرة',
    noNotifs: 'لا توجد إشعارات جديدة',
    loginBtn: 'تسجيل الدخول',
    heroPill: 'Global Code and AI Academy • البرمجة والذكاء الاصطناعي',
    heroTitle: 'ذاكر، طبّق الكود، واستعد للتفوق في البرمجة والذكاء الاصطناعي',
    heroSupervisor: 'Global Code and AI Academy • بيئة تعليمية متكاملة',
    heroDesc: 'مساحة مذاكرة منظمة تجمع ملخصات المنهج، الشروحات المرئية، الاختبارات التفاعلية، ومحررات الأكواد المباشرة في مكان واحد.',
    heroCta: 'ابدأ رحلتك الآن',
    quickBooks: 'مذكرات المنهج',
    quickQuiz: 'تدريب سريع',
    quickLab: 'معمل الأكواد',
    quickForum: 'نقاش الطلاب',
    benefitsTitle: 'ماذا ستستفيد داخل المنصة؟',
    benefitsSub: 'سجل حسابك وفعّله لتصل إلى جميع الأدوات التفاعلية',
    featEditorsTitle: 'محررات أكواد حية',
    featEditorsDesc: 'اكتب ونفذ أكواد HTML و CSS و JavaScript و Python مباشرة.',
    featBooksTitle: 'مذكرات وكتب شاملة',
    featBooksDesc: 'ملخصات ومراجع منظمة حسب الصف الدراسي.',
    featVideosTitle: 'شروحات فيديو',
    featVideosDesc: 'دروس مرئية واضحة لتثبيت المفاهيم البرمجية.',
    featForumTitle: 'منتدى تفاعلي',
    featForumDesc: 'اسأل وتناقش مع زملائك والمعلمين في أي وقت.',
    newsSectionTitle: 'أحدث الإشعارات والأخبار التعليمية',
    loadingNews: 'جاري تحميل الإشعارات...',
    honorSectionTitle: 'لوحة الطلاب المتميزين',
    loadingHonor: 'جاري تحميل لوحة الشرف...',
    booksTitle: 'مكتبة المذكرات والكتب',
    bookSearchPlaceholder: 'بحث عن كتاب أو مرحلة...',
    noBooks: 'لا توجد مذكرات أو كتب متاحة.',
    downloadOpen: 'تحميل أو فتح',
    videosTitle: 'الفيديوهات التعليمية والشروحات',
    loadingVideos: 'جاري تحميل الفيديوهات...',
    noVideos: 'لا توجد فيديوهات منشورة.',
    watchLesson: 'مشاهدة الدرس الآن',
    platformsTitle: 'المنصات التعليمية المعتمدة',
    loadingPlatforms: 'جاري تحميل المنصات التعليمية...',
    noPlatforms: 'لا توجد منصات تعليمية مضافة حالياً.',
    visitPlatform: 'زيارة المنصة',
    examsTitle: 'الامتحانات والأسئلة التفاعلية',
    quickQuizBankTitle: 'بنك الأسئلة التفاعلية للتدريب',
    quickQuizBankSub: 'حل الأسئلة التفاعلية وتابع نتيجتك قبل بدء الاختبارات',
    resetQuizBtn: 'إعادة المحاولة',
    scorePrefix: 'الدرجة',
    q1Badge: 'سؤال 1 • أساسيات الويب',
    q1Text: 'أي لغة تُستخدم لبناء هيكل صفحات الويب الأساسية؟',
    q2Badge: 'سؤال 2 • JavaScript',
    q2Text: 'أي دالة تُستخدم في JavaScript لطباعة رسالة في Console؟',
    q3Badge: 'سؤال 3 • الذكاء الاصطناعي',
    q3Text: 'ما الذي يميز التعلم الآلي (Machine Learning)؟',
    q3OptA: 'التعلم من البيانات واكتشاف الأنماط',
    q3OptB: 'تنفيذ أوامر ثابتة فقط دون بيانات',
    q3OptC: 'توصيل كابلات الشبكة يدوياً',
    q4Badge: 'سؤال 4 • التنسيق والواجهات',
    q4Text: 'أي خاصية CSS تُستخدم لتدوير حواف الكروت والعناصر؟',
    q0Correct: 'أحسنت! HTML هي لغة بناء هيكل صفحات الويب.',
    q1Correct: 'ممتاز! console.log() تطبع الرسائل في وحدة التحكم.',
    q2Correct: 'رائع! التعلم الآلي يعتمد على البيانات لاكتشاف الأنماط.',
    q3Correct: 'دقيق جداً! border-radius تتحكم في استدارة الحواف.',
    qWrong: 'إجابة غير صحيحة، جرّب اختياراً آخر.',
    scheduledExamsTitle: 'الاختبارات والامتحانات المجدولة',
    loadingExams: 'جاري تحميل الاختبارات...',
    noExams: 'لا توجد امتحانات أو اختبارات متاحة حالياً.',
    startExam: 'بدء الاختبار الآن',
    forumTitle: 'منتدى المحادثة المباشر',
    forumOnline: 'متصل الآن',
    forumOffline: 'غير متصل بالإنترنت',
    chatPlaceholder: 'اكتب رسالتك للمجموعة هنا...',
    sendBtn: 'إرسال',
    chatEmpty: 'لا توجد رسائل سابقة. ابدأ النقاش الآن!',
    editorSubDesc: 'اختر نوع المحرر المناسب أو استخدم القوالب الجاهزة للتدريب السريع',
    tplCard: 'قالب بطاقة',
    tplForm: 'قالب نموذج',
    tplGradient: 'تدرج ألوان',
    tplShadow: 'ظل وحواف',
    tplProfile: 'بطاقة تعريف',
    tplLoop: 'حلقة تكرار',
    tplFunc: 'دالة حسابية',
    tplPyHello: 'طباعة نص',
    tplPyMath: 'متغيرات وحساب',
    runHtmlBtn: 'معاينة HTML',
    runCssBtn: 'تطبيق CSS',
    updatePreviewBtn: 'تحديث المعاينة',
    runJsBtn: 'تنفيذ JS',
    runPyBtn: 'تشغيل الكود',
    previewLabel: 'المعاينة',
    livePreviewLabel: 'المعاينة الحية',
    consoleLabel: 'وحدة التحكم (Console):',
    pyOutputLabel: 'شاشة المخرجات (Output):',
    profileTitle: 'إعدادات الملف الشخصي',
    profileSub: 'بياناتك الشخصية، كروت التقييم الخاصة بك، وتفاصيل جهازك',
    joinDateLabel: 'تاريخ الانضمام',
    deviceLabel: 'الجهاز',
    notRecorded: 'غير مسجل',
    evalCardsTitle: 'كروت التقييم الخاصة بالطالب',
    evalPrivateBadge: 'خاص بالطالب والإدارة',
    evalPractical: 'التطبيق العملي',
    evalExams: 'الاختبارات',
    evalAttendance: 'الحضور',
    evalParticipation: 'المشاركة',
    fieldRealName: 'الاسم الحقيقي',
    fieldUsername: 'اسم المستخدم',
    fieldUsernameOpt: 'اسم المستخدم المستعار (اختياري)',
    fieldPhone: 'رقم الهاتف',
    fieldParentPhone: 'رقم ولي الأمر',
    fieldOptEmail: 'البريد الإلكتروني للحصص الأونلاين (اختياري)',
    fieldEmail: 'البريد الإلكتروني',
    fieldPass: 'كلمة المرور',
    fieldPassConfirm: 'تأكيد كلمة المرور',
    fieldNewPass: 'كلمة المرور الجديدة',
    fieldRole: 'الصفة',
    fieldGrade: 'الصف الدراسي',
    roleStudent: 'طالب',
    roleTeacher: 'معلم',
    roleAdmin: 'مشرف عام',
    roleAssistant: 'مشرف مساعد',
    grade1: 'الصف الأول الثانوي',
    grade2: 'الصف الثاني الثانوي',
    grade3: 'الصف الثالث الثانوي',
    saveChangesBtn: 'حفظ التعديلات',
    logoutBtn: 'تسجيل الخروج',
    registerBtn: 'إنشاء حساب جديد',
    noAccountYet: 'إذا لم يكن لديك حساب؟',
    createAccountLink: 'قم بإنشاء حساب',
    haveAccount: 'لديك حساب بالفعل؟',
    adminDashTitle: 'لوحة تحكم الأدمن',
    adminLogoutBtn: 'خروج الأدمن',
    statPending: 'الطلبات المعلقة',
    statLocked: 'الحسابات الموقوفة',
    statApproved: 'الأعضاء المفعلين',
    statLogs: 'السجلات',
    adminMenuTitle: 'أقسام الإدارة والرقابة',
    tabPending: 'طلبات الانضمام',
    tabLocked: 'الحسابات الموقوفة وطلبات الفك',
    tabMembers: 'الطلاب وفريق العمل',
    tabContactStaff: 'فريق الدعم والمعلمين',
    tabLogs: 'السجلات',
    tabNews: 'الإشعارات',
    tabHonor: 'المتميزين',
    tabBooks: 'المذكرات',
    tabVideos: 'الفيديوهات',
    tabPlatforms: 'المنصات',
    tabExams: 'الامتحانات',
    manageContactTitle: 'إدارة فريق الدعم الفني والمعلمين المتاحين للتواصل',
    catSupport: 'الدعم الفني (Admin)',
    catTeacher: 'معلم (Teacher)',
    addContactMemberBtn: 'إضافة إلى قائمة التواصل',
    contactDirectoryTitle: 'فريق الدعم والمعلمون',
    supportStaffTab: 'الدعم الفني (Admin)',
    teachersListTab: 'المعلمون',
    whatsappChatBtn: 'تواصل واتساب',
    pendingListTitle: 'طلبات الانضمام — اختر الفئة لفتحها',
    reqStudentsGroup: 'طلبات انضمام الطلاب',
    reqTeachersGroup: 'طلبات انضمام المعلمين',
    reqStaffGroup: 'طلبات انضمام الأدمن والمشرفين',
    lockedSectionTitle: 'الحسابات الموقوفة وطلبات فك الحساب',
    unlockRequestsSubTitle: 'طلبات فك الحساب الواردة',
    lockedListSubTitle: 'الحسابات الموقوفة حالياً (طلاب وأدمن)',
    approvedListTitle: 'الطلاب وفريق العمل المفعلون',
    approvedStudentsGroup: 'الطلاب المفعلون',
    approvedTeachersGroup: 'المعلمون المفعلون',
    approvedStaffGroup: 'المساعدون والأدمن المفعلون',
    logsTitle: 'سجلات النشاط والتدقيق',
    logsStudents: 'سجلات الطلاب',
    logsTeachers: 'سجلات المعلمين',
    logsAdmin: 'سجلات الأدمن',
    publishNotifBtn: 'نشر الإشعار',
    addHonorBtn: 'إضافة للشرف',
    publishBookBtn: 'نشر الكتاب',
    publishVideoBtn: 'نشر الفيديو',
    addPlatformBtn: 'إضافة منصة',
    addExamBtn: 'إضافة اختبار',
    adminModalTitle: 'دخول لوحة الأدمن',
    adminModalSub: 'أدخل بيانات المشرف السحابية (5 محاولات كحد أقصى)',
    adminLoginBtn: 'تسجيل دخول الأدمن',
    requestUnlockBtn: 'طلب فك قفل الحساب',
    unlockModalTitle: 'طلب فك قفل الحساب',
    unlockModalSub: 'تم إيقاف الحساب بعد 5 محاولات خاطئة. أرسل طلب فك الحساب ليراجعه الأدمن.',
    unlockNoteLabel: 'سبب أو توضيح للمراجعة',
    sendUnlockRequestBtn: 'إرسال طلب فك الحساب',
    staffJoinBtn: 'طلب انضمام لفريق العمل',
    staffJoinSub: 'قدم طلبك للانضمام كمشرف عام أو مشرف مساعد',
    staffRoleLabel: 'الصفة المطلوبة',
    sendRequestBtn: 'إرسال طلب الانضمام',
    backToAdminLogin: 'العودة لتسجيل دخول الأدمن',
    footerTagline: 'منصة تعليمية متكاملة للبرمجة والذكاء الاصطناعي — مذكرات، شروحات، اختبارات ومحررات أكواد حية.',
    footerQuickLinks: 'أقسام المنصة',
    footerRights: 'جميع الحقوق محفوظة © للمطور أحمد صبري — Global Code and AI Academy',
    contactTeacher: 'تواصل مع المعلم',
    contactSupport: 'تواصل مع الدعم الفني',
    floatingMenuTitle: 'المساعدة السريعة والدعم',
    savedSuccessMsg: 'تم حفظ البيانات ونشرها بنجاح!',
    protectedAlert: 'هذا القسم متاح فقط للحسابات المفعلة بعد تسجيل الدخول.',
    copiedMsg: 'تم نسخ الكود إلى الحافظة',
    imageTooLarge: 'حجم الصورة كبير جداً. الحد الأقصى المسموح 1.5 ميجابايت.'
  },
  en: {
    dir: 'ltr',
    menuBtnLabel: 'Menu',
    loadingText: 'Processing...',
    loadingSub: 'Please wait until the operation completes',
    loginSuccessToast: 'Signed in successfully',
    welcomePrefix: 'Welcome,',
    sidebarTrack: 'High School • Code & AI',
    navHome: 'Home',
    navBooks: 'Books & Notes',
    navVideos: 'Video Lessons',
    navPlatforms: 'Learning Platforms',
    navExams: 'Exams & Quizzes',
    navForum: 'Student Forum',
    navEditors: 'Code Editors',
    navProfile: 'Profile',
    notifDropdownTitle: 'Recent Alerts',
    noNotifs: 'No new notifications',
    loginBtn: 'Sign In',
    heroPill: 'Global Code and AI Academy • Programming & AI',
    heroTitle: 'Study Smart, Write Code, and Excel in Programming & AI',
    heroSupervisor: 'Global Code and AI Academy • Complete Learning Hub',
    heroDesc: 'An organized study workspace combining curriculum notes, video lessons, interactive quizzes, and live code editors in one place.',
    heroCta: 'Start Your Journey',
    quickBooks: 'Study Notes',
    quickQuiz: 'Quick Quiz',
    quickLab: 'Code Lab',
    quickForum: 'Forum Chat',
    benefitsTitle: 'What Will You Get Inside?',
    benefitsSub: 'Sign in and activate your account to unlock all interactive tools',
    featEditorsTitle: 'Live Code Editors',
    featEditorsDesc: 'Write and run HTML, CSS, JavaScript, and Python directly.',
    featBooksTitle: 'Books & Summaries',
    featBooksDesc: 'Structured study notes organized by grade level.',
    featVideosTitle: 'Video Explanations',
    featVideosDesc: 'Clear video lessons to master core coding concepts.',
    featForumTitle: 'Interactive Forum',
    featForumDesc: 'Ask questions and discuss with peers and instructors.',
    newsSectionTitle: 'Latest Announcements & Study News',
    loadingNews: 'Loading announcements...',
    honorSectionTitle: 'Honor Roll Students',
    loadingHonor: 'Loading honor roll...',
    booksTitle: 'Books & Study Notes Library',
    bookSearchPlaceholder: 'Search book or grade...',
    noBooks: 'No books or notes available.',
    downloadOpen: 'Open / Download',
    videosTitle: 'Educational Videos & Lessons',
    loadingVideos: 'Loading videos...',
    noVideos: 'No videos published yet.',
    watchLesson: 'Watch Lesson',
    platformsTitle: 'Approved Learning Platforms',
    loadingPlatforms: 'Loading platforms...',
    noPlatforms: 'No learning platforms added yet.',
    visitPlatform: 'Visit Platform',
    examsTitle: 'Exams & Interactive Questions',
    quickQuizBankTitle: 'Interactive Practice Question Bank',
    quickQuizBankSub: 'Solve interactive questions and track your score before scheduled exams',
    resetQuizBtn: 'Reset Quiz',
    scorePrefix: 'Score',
    q1Badge: 'Q1 • Web Basics',
    q1Text: 'Which language structures the basic skeleton of web pages?',
    q2Badge: 'Q2 • JavaScript',
    q2Text: 'Which function prints a message to the JavaScript Console?',
    q3Badge: 'Q3 • Artificial Intelligence',
    q3Text: 'What defines Machine Learning?',
    q3OptA: 'Learning from data and discovering patterns',
    q3OptB: 'Running fixed rules only without data',
    q3OptC: 'Wiring network cables manually',
    q4Badge: 'Q4 • Styling & UI',
    q4Text: 'Which CSS property rounds the corners of cards and boxes?',
    q0Correct: 'Great job! HTML structures web pages and content.',
    q1Correct: 'Awesome! console.log() prints messages to the console.',
    q2Correct: 'Well done! Machine Learning learns patterns from data.',
    q3Correct: 'Spot on! border-radius controls corner rounding.',
    qWrong: 'Not quite right, try another option.',
    scheduledExamsTitle: 'Scheduled Exams & Quizzes',
    loadingExams: 'Loading exams...',
    noExams: 'No exams available right now.',
    startExam: 'Start Quiz',
    forumTitle: 'Live Discussion Forum',
    forumOnline: 'Online Now',
    forumOffline: 'Offline',
    chatPlaceholder: 'Write a message to the group...',
    sendBtn: 'Send',
    chatEmpty: 'No messages yet. Start the discussion!',
    editorSubDesc: 'Pick an editor mode or insert ready-made code templates',
    tplCard: 'Card Template',
    tplForm: 'Form Template',
    tplGradient: 'Gradient Style',
    tplShadow: 'Shadow & Radius',
    tplProfile: 'Profile Card',
    tplLoop: 'For Loop',
    tplFunc: 'Math Function',
    tplPyHello: 'Print Text',
    tplPyMath: 'Variables & Math',
    runHtmlBtn: 'Preview HTML',
    runCssBtn: 'Apply CSS',
    updatePreviewBtn: 'Update Preview',
    runJsBtn: 'Run JS',
    runPyBtn: 'Run Code',
    previewLabel: 'Preview',
    livePreviewLabel: 'Live Preview',
    consoleLabel: 'Console Output:',
    pyOutputLabel: 'Output Screen:',
    profileTitle: 'Profile Settings',
    profileSub: 'Your personal info, private evaluation cards, and device details',
    joinDateLabel: 'Joined Date',
    deviceLabel: 'Device',
    notRecorded: 'Not recorded',
    evalCardsTitle: 'Student Evaluation Cards',
    evalPrivateBadge: 'Student & Staff Only',
    evalPractical: 'Practical Work',
    evalExams: 'Exams',
    evalAttendance: 'Attendance',
    evalParticipation: 'Participation',
    fieldRealName: 'Full Name',
    fieldUsername: 'Username',
    fieldUsernameOpt: 'Nickname / Username (Optional)',
    fieldPhone: 'Phone Number',
    fieldParentPhone: 'Parent Phone Number',
    fieldOptEmail: 'Online Classes Email (Optional)',
    fieldEmail: 'Email Address',
    fieldPass: 'Password',
    fieldPassConfirm: 'Confirm Password',
    fieldNewPass: 'New Password',
    fieldRole: 'Role',
    fieldGrade: 'Grade Level',
    roleStudent: 'Student',
    roleTeacher: 'Teacher',
    roleAdmin: 'Lead Supervisor',
    roleAssistant: 'Assistant Supervisor',
    grade1: 'الصف الأول الثانوي',
    grade2: 'الصف الثاني الثانوي',
    grade3: 'الصف الثالث الثانوي',
    saveChangesBtn: 'Save Changes',
    logoutBtn: 'Sign Out',
    registerBtn: 'Create New Account',
    noAccountYet: "Don't have an account?",
    createAccountLink: 'Create Account',
    haveAccount: 'Already have an account?',
    adminDashTitle: 'Admin Control Panel',
    adminLogoutBtn: 'Admin Logout',
    statPending: 'Pending Requests',
    statLocked: 'Locked Accounts',
    statApproved: 'Active Members',
    statLogs: 'Activity Logs',
    adminMenuTitle: 'Management Sections',
    tabPending: 'Join Requests',
    tabLocked: 'Locked & Unlock Requests',
    tabMembers: 'Students & Staff',
    tabContactStaff: 'Support & Teachers',
    tabLogs: 'Logs',
    tabNews: 'Announcements',
    tabHonor: 'Honor Roll',
    tabBooks: 'Books',
    tabVideos: 'Videos',
    tabPlatforms: 'Platforms',
    tabExams: 'Exams',
    manageContactTitle: 'Manage Support Staff & Teachers Directory',
    catSupport: 'Technical Support (Admin)',
    catTeacher: 'Teacher',
    addContactMemberBtn: 'Add to Contact Directory',
    contactDirectoryTitle: 'Support & Teachers',
    supportStaffTab: 'Technical Support (Admin)',
    teachersListTab: 'Teachers',
    whatsappChatBtn: 'WhatsApp Chat',
    pendingListTitle: 'Join Requests — Select a Category to Open',
    reqStudentsGroup: 'Student Join Requests',
    reqTeachersGroup: 'Teacher Join Requests',
    reqStaffGroup: 'Admin & Supervisor Requests',
    lockedSectionTitle: 'Locked Accounts & Unlock Requests',
    unlockRequestsSubTitle: 'Incoming Unlock Requests',
    lockedListSubTitle: 'Currently Locked Accounts (Students & Admins)',
    approvedListTitle: 'Activated Students & Staff',
    approvedStudentsGroup: 'Activated Students',
    approvedTeachersGroup: 'Activated Teachers',
    approvedStaffGroup: 'Activated Assistants & Admins',
    logsTitle: 'Activity & Audit Logs',
    logsStudents: 'Student Logs',
    logsTeachers: 'Teacher Logs',
    logsAdmin: 'Admin Logs',
    publishNotifBtn: 'Publish Alert',
    addHonorBtn: 'Add to Honor Roll',
    publishBookBtn: 'Publish Book',
    publishVideoBtn: 'Publish Video',
    addPlatformBtn: 'Add Platform',
    addExamBtn: 'Add Exam',
    adminModalTitle: 'Admin Access',
    adminModalSub: 'Enter supervisor credentials (max 5 attempts)',
    adminLoginBtn: 'Sign In as Admin',
    requestUnlockBtn: 'Request Account Unlock',
    unlockModalTitle: 'Request Account Unlock',
    unlockModalSub: 'Account locked after 5 wrong attempts. Submit an unlock request for admin review.',
    unlockNoteLabel: 'Reason / Note for Review',
    sendUnlockRequestBtn: 'Submit Unlock Request',
    staffJoinBtn: 'Request to Join Staff',
    staffJoinSub: 'Apply as a Lead or Assistant Supervisor',
    staffRoleLabel: 'Requested Role',
    sendRequestBtn: 'Submit Request',
    backToAdminLogin: 'Back to Admin Login',
    footerTagline: 'Complete educational platform for Programming & Artificial Intelligence — study notes, videos, exams & live code editors.',
    footerQuickLinks: 'Platform Sections',
    footerRights: 'All Rights Reserved © Ahmed Sabry — Global Code and AI Academy',
    contactTeacher: 'Contact Teacher',
    contactSupport: 'Contact Support',
    floatingMenuTitle: 'Quick Help & Support',
    savedSuccessMsg: 'Saved and published successfully!',
    protectedAlert: 'Please sign in with an activated account to access this section.',
    copiedMsg: 'Code copied to clipboard',
    imageTooLarge: 'Image is too large. Maximum allowed size is 1.5 MB.'
  },
  ja: {
    dir: 'ltr',
    menuBtnLabel: 'メニュー',
    loadingText: '処理中...',
    loadingSub: '完了するまでしばらくお待ちください',
    loginSuccessToast: 'ログインしました',
    welcomePrefix: 'ようこそ、',
    sidebarTrack: '高校課程 • プログラミング＆AI',
    navHome: 'ホーム',
    navBooks: '教材・ノート',
    navVideos: '解説動画',
    navPlatforms: '学習サイト',
    navExams: '試験・クイズ',
    navForum: '生徒フォーラム',
    navEditors: 'コードエディタ',
    navProfile: 'プロフィール',
    notifDropdownTitle: '最新のお知らせ',
    noNotifs: '新しい通知はありません',
    loginBtn: 'ログイン',
    heroPill: 'Global Code and AI Academy • プログラミング＆AI',
    heroTitle: '効率よく学び、コードを書いてプログラミングとAIを極めよう',
    heroSupervisor: 'Global Code and AI Academy • 総合学習プラットフォーム',
    heroDesc: '教科書ノート、解説動画、インタラクティブ問題、ライブコードエディタをひとつにまとめた学習スペースです。',
    heroCta: '学習を始める',
    quickBooks: '学習ノート',
    quickQuiz: 'クイック演習',
    quickLab: 'コード実験室',
    quickForum: '生徒チャット',
    benefitsTitle: 'アカデミーで得られる機能',
    benefitsSub: 'ログインして承認されると全インタラクティブ機能が使えます',
    featEditorsTitle: 'ライブコードエディタ',
    featEditorsDesc: 'HTML、CSS、JavaScript、Pythonをその場で記述・実行。',
    featBooksTitle: '教材・まとめ資料',
    featBooksDesc: '学年別に整理された学習ノートと参考資料。',
    featVideosTitle: '動画レッスン',
    featVideosDesc: 'プログラミングの基礎をわかりやすく解説。',
    featForumTitle: 'インタラクティブ掲示板',
    featForumDesc: '仲間や先生と気軽に質問・ディスカッション。',
    newsSectionTitle: '最新のお知らせ・学習ニュース',
    loadingNews: 'お知らせを読み込み中...',
    honorSectionTitle: '優秀生徒一覧',
    loadingHonor: '優秀生徒を読み込み中...',
    booksTitle: '教材・ノートライブラリ',
    bookSearchPlaceholder: '教材や学年を検索...',
    noBooks: '利用可能な教材はありません。',
    downloadOpen: '開く / ダウンロード',
    videosTitle: '学習動画・レッスン',
    loadingVideos: '動画を読み込み中...',
    noVideos: '公開中の動画はありません。',
    watchLesson: 'レッスンを見る',
    platformsTitle: '認定学習プラットフォーム',
    loadingPlatforms: 'プラットフォームを読み込み中...',
    noPlatforms: '登録済みのプラットフォームはありません。',
    visitPlatform: 'サイトを開く',
    examsTitle: '試験・インタラクティブ問題',
    quickQuizBankTitle: 'インタラクティブ練習問題バンク',
    quickQuizBankSub: '問題に答えてスコアを確認してから本試験に進みましょう',
    resetQuizBtn: 'やり直す',
    scorePrefix: 'スコア',
    q1Badge: '第1問 • Web基礎',
    q1Text: 'Webページの基本構造を作る言語はどれですか？',
    q2Badge: '第2問 • JavaScript',
    q2Text: 'JavaScriptでコンソールにメッセージを出す関数は？',
    q3Badge: '第3問 • AI',
    q3Text: '機械学習（Machine Learning）の特徴はどれですか？',
    q3OptA: 'データから学習してパターンを見つけること',
    q3OptB: 'データなしで固定命令のみを実行すること',
    q3OptC: 'ネットワークケーブルを手作業で配線すること',
    q4Badge: '第4問 • スタイル設計',
    q4Text: 'カードや要素の角を丸くするCSSプロパティはどれですか？',
    q0Correct: '正解！HTMLはWebページの構造を作ります。',
    q1Correct: '素晴らしい！console.log()はコンソールに出力します。',
    q2Correct: 'よくできました！機械学習はデータからパターンを学びます。',
    q3Correct: '大正解！border-radiusで角の丸みを指定できます。',
    qWrong: '不正解です。別の選択肢を試してください。',
    scheduledExamsTitle: '予定されている試験・テスト',
    loadingExams: '試験を読み込み中...',
    noExams: '現在予定されている試験はありません。',
    startExam: 'テストを開始',
    forumTitle: 'ライブディスカッション掲示板',
    forumOnline: 'オンライン中',
    forumOffline: 'オフライン',
    chatPlaceholder: 'グループにメッセージを入力...',
    sendBtn: '送信',
    chatEmpty: 'まだメッセージはありません。会話を始めましょう！',
    editorSubDesc: 'エディタを選択するか、サンプルテンプレートを挿入して練習できます',
    tplCard: 'カード雛形',
    tplForm: 'フォーム雛形',
    tplGradient: 'グラデーション',
    tplShadow: '影と角丸',
    tplProfile: 'プロフィール',
    tplLoop: '繰り返し処理',
    tplFunc: '計算関数',
    tplPyHello: 'テキスト出力',
    tplPyMath: '変数と計算',
    runHtmlBtn: 'HTMLプレビュー',
    runCssBtn: 'CSSを適用',
    updatePreviewBtn: 'プレビュー更新',
    runJsBtn: 'JSを実行',
    runPyBtn: 'コードを実行',
    previewLabel: 'プレビュー',
    livePreviewLabel: 'ライブプレビュー',
    consoleLabel: 'コンソール出力:',
    pyOutputLabel: '実行結果:',
    profileTitle: 'プロフィール設定',
    profileSub: '個人情報、非公開の評価カード、端末情報',
    joinDateLabel: '登録日',
    deviceLabel: '端末',
    notRecorded: '未記録',
    evalCardsTitle: '生徒専用 評価カード',
    evalPrivateBadge: '生徒・管理者限定',
    evalPractical: '実習・課題',
    evalExams: 'テスト',
    evalAttendance: '出席',
    evalParticipation: '参加度',
    fieldRealName: '氏名',
    fieldUsername: 'ユーザー名',
    fieldUsernameOpt: 'ニックネーム（任意）',
    fieldPhone: '電話番号',
    fieldParentPhone: '保護者連絡先',
    fieldOptEmail: 'オンライン授業用メール（任意）',
    fieldEmail: 'メールアドレス',
    fieldPass: 'パスワード',
    fieldPassConfirm: 'パスワード確認',
    fieldNewPass: '新しいパスワード',
    fieldRole: '区分',
    fieldGrade: '学年',
    roleStudent: '生徒',
    roleTeacher: '教員',
    roleAdmin: '主任管理者',
    roleAssistant: '副管理者',
    grade1: 'الصف الأول الثانوي',
    grade2: 'الصف الثاني الثانوي',
    grade3: 'الصف الثالث الثانوي',
    saveChangesBtn: '変更を保存',
    logoutBtn: 'ログアウト',
    registerBtn: '新規アカウント作成',
    noAccountYet: 'アカウントをお持ちでないですか？',
    createAccountLink: 'アカウント作成',
    haveAccount: 'すでにアカウントをお持ちですか？',
    adminDashTitle: '管理者ダッシュボード',
    adminLogoutBtn: '管理者ログアウト',
    statPending: '承認待ち申請',
    statLocked: 'ロック中アカウント',
    statApproved: '有効メンバー',
    statLogs: 'ログ件数',
    adminMenuTitle: '管理メニュー',
    tabPending: '参加申請',
    tabLocked: 'ロック中＆解除申請',
    tabMembers: '生徒・スタッフ',
    tabContactStaff: 'サポート・教員管理',
    tabLogs: 'ログ',
    tabNews: 'お知らせ',
    tabHonor: '優秀生徒',
    tabBooks: '教材',
    tabVideos: '動画',
    tabPlatforms: '学習サイト',
    tabExams: '試験',
    manageContactTitle: 'サポートスタッフ・教員連絡先の管理',
    catSupport: 'テクニカルサポート (Admin)',
    catTeacher: '教員 (Teacher)',
    addContactMemberBtn: '連絡先リストに追加',
    contactDirectoryTitle: 'サポート＆教員一覧',
    supportStaffTab: 'サポート (Admin)',
    teachersListTab: '教員',
    whatsappChatBtn: 'WhatsAppで連絡',
    pendingListTitle: '参加申請 — カテゴリーを選択して開く',
    reqStudentsGroup: '生徒の参加申請',
    reqTeachersGroup: '教員の参加申請',
    reqStaffGroup: '管理者・副管理者の申請',
    lockedSectionTitle: 'ロック中アカウント＆解除申請',
    unlockRequestsSubTitle: '届いたロック解除申請',
    lockedListSubTitle: '現在ロック中のアカウント（生徒・管理者）',
    approvedListTitle: '有効化済みメンバー',
    approvedStudentsGroup: '有効な生徒',
    approvedTeachersGroup: '有効な教員',
    approvedStaffGroup: '有効な管理者・スタッフ',
    logsTitle: 'アクティビティ＆監査ログ',
    logsStudents: '生徒ログ',
    logsTeachers: '教員ログ',
    logsAdmin: '管理者ログ',
    publishNotifBtn: 'お知らせを公開',
    addHonorBtn: '優秀生徒に追加',
    publishBookBtn: '教材を公開',
    publishVideoBtn: '動画を公開',
    addPlatformBtn: 'サイトを追加',
    addExamBtn: '試験を追加',
    adminModalTitle: '管理者ログイン',
    adminModalSub: '認証情報を入力してください（最大5回）',
    adminLoginBtn: '管理者としてログイン',
    requestUnlockBtn: 'アカウント解除を申請',
    unlockModalTitle: 'アカウントロック解除申請',
    unlockModalSub: '5回連続で間違えたためロックされました。解除申請を送信してください。',
    unlockNoteLabel: '補足メモ',
    sendUnlockRequestBtn: '解除申請を送信',
    staffJoinBtn: 'スタッフ参加申請',
    staffJoinSub: '主任管理者または副管理者として申請します',
    staffRoleLabel: '希望する役割',
    sendRequestBtn: '申請を送信',
    backToAdminLogin: '管理者ログインへ戻る',
    footerTagline: 'プログラミングとAIの総合学習プラットフォーム — 教材・動画・試験・ライブエディタ。',
    footerQuickLinks: 'プラットフォーム一覧',
    footerRights: 'All Rights Reserved © Ahmed Sabry — Global Code and AI Academy',
    contactTeacher: '先生に連絡',
    contactSupport: 'サポートに連絡',
    floatingMenuTitle: 'クイックヘルプ＆サポート',
    savedSuccessMsg: '正常に保存・公開されました！',
    protectedAlert: 'このセクションを利用するには承認済みアカウントでログインしてください。',
    copiedMsg: 'コードをクリップボードにコピーしました',
    imageTooLarge: '画像サイズが大きすぎます。最大1.5MBまでです。'
  }
};

// ===================== STATE (100% Cloud-Backed via Supabase) =====================
let currentLang = sessionStorage.getItem('platform_lang') || 'ar';
let toastTimer = null;
let pendingConfirmCallback = null;

let users = [];
let adminsList = [];
let contactDirectory = [];
let unlockRequests = [];
let notifications = [];
let honorStudents = [];
let books = [];
let videos = [];
let platforms = [];
let exams = [];
let chatMessages = [];
let auditLogs = [];
let studentLogs = [];
let teacherLogs = [];
let adminLogs = [];

let currentUser = null;
let currentAdmin = null;
let isAdminLoggedIn = false;
let currentAdminRole = 'admin';
let cachedDeviceSummary = '';
let currentEditorMode = 'html';
let activeContactTab = 'support';

let authModal, adminAuthModal, unlockRequestModal, imageLightboxModal, confirmActionModal;

function t(key) {
  return (TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][key]) || TRANSLATIONS.ar[key] || key;
}

function showToast(message, type = 'info', title = '') {
  const toast = document.getElementById('appToast');
  const titleEl = document.getElementById('appToastTitle');
  const msgEl = document.getElementById('appToastMessage');
  const iconEl = document.getElementById('appToastIcon');
  if (!toast || !titleEl || !msgEl || !iconEl) return;

  toast.classList.remove('success', 'error', 'warning');
  if (type === 'success') {
    toast.classList.add('success');
    iconEl.className = 'fa-solid fa-check';
    titleEl.textContent = title || (currentLang === 'en' ? 'Success' : (currentLang === 'ja' ? '完了' : 'تم بنجاح'));
  } else if (type === 'error') {
    toast.classList.add('error');
    iconEl.className = 'fa-solid fa-triangle-exclamation';
    titleEl.textContent = title || (currentLang === 'en' ? 'Notice' : (currentLang === 'ja' ? '注意' : 'تنبيه'));
  } else if (type === 'warning') {
    toast.classList.add('warning');
    iconEl.className = 'fa-solid fa-circle-info';
    titleEl.textContent = title || (currentLang === 'en' ? 'Alert' : (currentLang === 'ja' ? 'お知らせ' : 'تنبيه'));
  } else {
    iconEl.className = 'fa-solid fa-sparkles';
    titleEl.textContent = title || 'Global Code and AI Academy';
  }

  msgEl.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3800);
}

function askConfirmation(message, onConfirm, titleText = null) {
  pendingConfirmCallback = onConfirm;
  document.getElementById('confirmModalTitle').textContent = titleText || (currentLang === 'en' ? 'Confirm Action' : (currentLang === 'ja' ? '確認' : 'تأكيد الإجراء'));
  document.getElementById('confirmModalMessage').textContent = message;
  document.getElementById('confirmCancelBtn').textContent = currentLang === 'en' ? 'Cancel' : (currentLang === 'ja' ? 'キャンセル' : 'إلغاء');
  document.getElementById('confirmProceedBtn').textContent = currentLang === 'en' ? 'Confirm' : (currentLang === 'ja' ? '確定' : 'تأكيد');
  confirmActionModal.show();
}


Object.assign(TRANSLATIONS.ar, {
  navSettings: 'الإعدادات والتخصيص',
  settingsTitle: 'الإعدادات وتخصيص المنصة',
  settingsSub: 'تحكم في كل تفاصيل الشكل والمظهر وتنظيم المنصة على ذوقك مع معاينة فورية',
  bentoStyleLabel: 'تنظيم الاختصارات السريعة',
  homeOrderLabel: 'ترتيب الصفحة الرئيسية',
  featExamsTitle: 'اختبارات وتقييم فوري',
  featExamsDesc: 'تدرّب على الأسئلة واعرف مستواك ونقاط قوتك فوراً.',
  featCustomTitle: 'واجهة على ذوقك بالكامل',
  featCustomDesc: 'غيّر الألوان والخطوط والحواف وكثافة المحتوى من صفحة الإعدادات.',
  tourWelcomeTitle: 'أهلاً بك في المنصة!',
  tourWelcomeDesc: 'هل تحب أن نأخذك في جولة سريعة بالأسهم للتعرف على كل أزرار وأقسام المنصة خطوة بخطوة؟',
  tourStartBtn: 'ابدأ',
  tourSkipBtn: 'تخطي',
  guidedTourBtn: 'دليل الاستخدام'
});
Object.assign(TRANSLATIONS.en, {
  navSettings: 'Settings & Theme',
  settingsTitle: 'Platform Settings & Customization',
  settingsSub: 'Customize colors, fonts, corners, density, and layout with live preview',
  bentoStyleLabel: 'Quick Shortcuts Layout',
  homeOrderLabel: 'Home Page Order',
  featExamsTitle: 'Instant Exams & Scoring',
  featExamsDesc: 'Practice questions and check your level and strengths right away.',
  featCustomTitle: 'Fully Customizable UI',
  featCustomDesc: 'Adjust colors, fonts, corners, and layout density from Settings.',
  tourWelcomeTitle: 'Welcome to the Platform!',
  tourWelcomeDesc: 'Would you like a quick guided tour with arrows to explore every section of the platform?',
  tourStartBtn: 'Start',
  tourSkipBtn: 'Skip',
  guidedTourBtn: 'Guided Tour'
});
Object.assign(TRANSLATIONS.ja, {
  navSettings: '設定・カスタマイズ',
  settingsTitle: 'プラットフォーム設定とカスタマイズ',
  settingsSub: '色、フォント、角丸、表示密度、レイアウトをリアルタイムプレビューで自由に調整できます',
  bentoStyleLabel: 'ショートカット表示形式',
  homeOrderLabel: 'ホーム画面の並び順',
  featExamsTitle: '即時テストと評価',
  featExamsDesc: '練習問題で実力と得意分野をすぐに確認できます。',
  featCustomTitle: '自由なUIカスタマイズ',
  featCustomDesc: '設定ページから色・フォント・角丸・レイアウトを自由に変更できます。',
  tourWelcomeTitle: 'プラットフォームへようこそ！',
  tourWelcomeDesc: 'プラットフォームの全機能とセクションを矢印付きガイドで順番にご案内しましょうか？',
  tourStartBtn: '開始',
  tourSkipBtn: 'スキップ',
  guidedTourBtn: '使い方ガイド'
});

function applyLanguage(lang) {
  currentLang = TRANSLATIONS[lang] ? lang : 'ar';
  sessionStorage.setItem('platform_lang', currentLang);

  const pack = TRANSLATIONS[currentLang];
  document.documentElement.lang = currentLang;
  document.documentElement.dir = pack.dir;

  document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.remove('active'));
  const activeLangBtn = document.getElementById(`langBtn-${currentLang}`);
  if (activeLangBtn) activeLangBtn.classList.add('active');

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (pack[key] !== undefined) {
      const icon = el.querySelector('i');
      if (icon && el.childNodes.length > 1) {
        el.innerHTML = '';
        el.appendChild(icon);
        el.appendChild(document.createTextNode(' ' + pack[key]));
      } else {
        el.textContent = pack[key];
      }
    }
  });

  const bookSearch = document.getElementById('bookSearch');
  if (bookSearch) bookSearch.placeholder = t('bookSearchPlaceholder');
  const chatInput = document.getElementById('chatInput');
  if (chatInput) chatInput.placeholder = t('chatPlaceholder');

  updateConnectionStatusUI();
  updateScoreBadge();
  refreshQuizFeedbackTexts();
  renderContactDrawerList();
  updateUI();
}

function setLanguage(lang) {
  applyLanguage(lang);
}

// ===================== THEME, APPEARANCE & HEADER =====================
const DEFAULT_UI_PREFS = {
  themeMode: 'auto',
  accentColor: '#3b49df',
  secondaryColor: '#0891b2',
  radiusStyle: 'rounded',
  fontFamily: 'cairo',
  fontScale: 'medium',
  density: 'comfortable',
  cardStyle: 'elevated',
  motionMode: 'normal',
  bentoStyle: 'grid',
  homeOrder: 'news-first',
  soundNotifs: true
};

function getSystemOrTimeTheme() {
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
    const hour = new Date().getHours();
    return (hour >= 18 || hour < 6) ? 'dark' : 'light';
  }
  const hour = new Date().getHours();
  return (hour >= 18 || hour < 6) ? 'dark' : 'light';
}

function getStoredUiPrefs() {
  try {
    const raw = sessionStorage.getItem('academy_ui_prefs');
    return raw ? { ...DEFAULT_UI_PREFS, ...JSON.parse(raw) } : { ...DEFAULT_UI_PREFS };
  } catch (_) {
    return { ...DEFAULT_UI_PREFS };
  }
}

function hexToRgba(hex, alpha) {
  const clean = String(hex || '#3b49df').replace('#', '');
  if (clean.length !== 6) return `rgba(59, 73, 223, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function applyTheme(modeValue) {
  const mode = ['light', 'dark', 'auto'].includes(modeValue) ? modeValue : 'auto';
  const resolved = mode === 'auto' ? getSystemOrTimeTheme() : mode;
  document.body.setAttribute('data-theme', resolved);
  document.body.setAttribute('data-theme-mode', mode);
  const tIcon = document.getElementById('themeIcon');
  const tBtn = document.getElementById('themeToggleBtn');
  if (tIcon) {
    if (mode === 'auto') tIcon.className = 'fa-solid fa-circle-half-stroke text-info';
    else if (resolved === 'dark') tIcon.className = 'fa-solid fa-sun text-warning';
    else tIcon.className = 'fa-solid fa-moon';
  }
  if (tBtn) {
    const labels = { light: 'الوضع النهاري', dark: 'الوضع الليلي', auto: 'الوضع التلقائي' };
    tBtn.title = `${labels[mode]} (اضغط للتبديل)`;
  }
}

function applyAppearancePreferences(prefsInput) {
  const prefs = { ...DEFAULT_UI_PREFS, ...(prefsInput || getStoredUiPrefs()) };
  document.documentElement.style.setProperty('--accent-primary', prefs.accentColor);
  document.documentElement.style.setProperty('--accent-secondary', prefs.secondaryColor || DEFAULT_UI_PREFS.secondaryColor);
  document.documentElement.style.setProperty('--focus-ring', `0 0 0 3px ${hexToRgba(prefs.accentColor, 0.35)}`);
  document.documentElement.setAttribute('data-font-scale', prefs.fontScale || 'medium');
  document.body.setAttribute('data-font', prefs.fontFamily || 'cairo');
  document.body.setAttribute('data-density', prefs.density || 'comfortable');
  document.body.setAttribute('data-radius', prefs.radiusStyle || 'rounded');
  document.body.setAttribute('data-card-style', prefs.cardStyle || 'elevated');
  document.body.setAttribute('data-motion', prefs.motionMode || 'normal');
  document.body.setAttribute('data-bento', prefs.bentoStyle || 'grid');
  const homeGrid = document.getElementById('homeBottomGrid');
  if (homeGrid) homeGrid.setAttribute('data-order', prefs.homeOrder || 'news-first');
  applyTheme(prefs.themeMode);

  const meta = document.getElementById('previewMetaLabel');
  if (meta) {
    const densityNames = { compact: 'مضغوط', comfortable: 'متوازن', spacious: 'مريح' };
    const radiusNames = { sharp: 'حادة', rounded: 'ناعمة', pill: 'دائرية' };
    const fontNames = { cairo: 'Cairo', tajawal: 'Tajawal', ibm: 'IBM Arabic', jakarta: 'Jakarta', system: 'النظام' };
    meta.textContent = `${fontNames[prefs.fontFamily] || prefs.fontFamily} • ${densityNames[prefs.density] || prefs.density} • ${radiusNames[prefs.radiusStyle] || 'ناعمة'}`;
  }
}

function loadAppearancePreferencesIntoUI(prefsInput) {
  const prefs = { ...DEFAULT_UI_PREFS, ...(prefsInput || getStoredUiPrefs()) };
  const mapVal = {
    prefAccentColor: prefs.accentColor,
    prefSecondaryColor: prefs.secondaryColor || DEFAULT_UI_PREFS.secondaryColor,
    prefRadiusStyle: prefs.radiusStyle || 'rounded',
    prefFontFamily: prefs.fontFamily || 'cairo',
    prefFontScale: prefs.fontScale || 'medium',
    prefDensity: prefs.density || 'comfortable',
    prefCardStyle: prefs.cardStyle || 'elevated',
    prefMotionMode: prefs.motionMode || 'normal',
    prefBentoStyle: prefs.bentoStyle || 'grid',
    prefHomeOrder: prefs.homeOrder || 'news-first'
  };
  Object.entries(mapVal).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.value = val;
  });

  const soundChk = document.getElementById('prefSoundNotifs');
  if (soundChk) soundChk.checked = prefs.soundNotifs !== false;
  const radio = document.querySelector(`input[name="prefThemeMode"][value="${prefs.themeMode}"]`);
  if (radio) radio.checked = true;

  document.querySelectorAll('.color-swatch-btn').forEach(btn => {
    btn.classList.toggle('active', (btn.getAttribute('data-color') || '').toLowerCase() === prefs.accentColor.toLowerCase());
  });
  applyAppearancePreferences(prefs);
}

function selectAccentPreset(hexColor, btnEl) {
  const colorInput = document.getElementById('prefAccentColor');
  if (colorInput) colorInput.value = hexColor;
  document.querySelectorAll('.color-swatch-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  previewAppearanceChange();
}

function previewAppearanceChange() {
  const themeRadio = document.querySelector('input[name="prefThemeMode"]:checked');
  const prefs = {
    themeMode: themeRadio ? themeRadio.value : 'auto',
    accentColor: document.getElementById('prefAccentColor')?.value || DEFAULT_UI_PREFS.accentColor,
    secondaryColor: document.getElementById('prefSecondaryColor')?.value || DEFAULT_UI_PREFS.secondaryColor,
    radiusStyle: document.getElementById('prefRadiusStyle')?.value || DEFAULT_UI_PREFS.radiusStyle,
    fontFamily: document.getElementById('prefFontFamily')?.value || DEFAULT_UI_PREFS.fontFamily,
    fontScale: document.getElementById('prefFontScale')?.value || DEFAULT_UI_PREFS.fontScale,
    density: document.getElementById('prefDensity')?.value || DEFAULT_UI_PREFS.density,
    cardStyle: document.getElementById('prefCardStyle')?.value || DEFAULT_UI_PREFS.cardStyle,
    motionMode: document.getElementById('prefMotionMode')?.value || DEFAULT_UI_PREFS.motionMode,
    bentoStyle: document.getElementById('prefBentoStyle')?.value || DEFAULT_UI_PREFS.bentoStyle,
    homeOrder: document.getElementById('prefHomeOrder')?.value || DEFAULT_UI_PREFS.homeOrder,
    soundNotifs: document.getElementById('prefSoundNotifs') ? document.getElementById('prefSoundNotifs').checked : true
  };
  sessionStorage.setItem('academy_ui_prefs', JSON.stringify(prefs));
  applyAppearancePreferences(prefs);
}

async function saveAppearancePreferences() {
  previewAppearanceChange();
  const prefs = getStoredUiPrefs();
  if (currentUser && currentUser.id) {
    try {
      await _supabase.from('profiles').update({ ui_preferences: prefs }).eq('id', currentUser.id);
    } catch (_) {
      // Fallback gracefully if ui_preferences column is not yet added in Supabase
    }
  }
  showFormFeedback('appearanceFormFeedback', 'تم حفظ تفضيلات المظهر وتطبيقها على البروفايل بنجاح', false);
  showToast('تم حفظ إعدادات المظهر', 'success');
}

function resetAppearancePreferences() {
  sessionStorage.setItem('academy_ui_prefs', JSON.stringify(DEFAULT_UI_PREFS));
  loadAppearancePreferencesIntoUI(DEFAULT_UI_PREFS);
  showFormFeedback('appearanceFormFeedback', 'تمت استعادة الإعدادات الافتراضية', false);
}

function applyQuickPreset(presetKey) {
  const presets = {
    classic: { themeMode: 'light', accentColor: '#3b49df', secondaryColor: '#0891b2', radiusStyle: 'rounded', fontFamily: 'cairo', fontScale: 'medium', density: 'comfortable', cardStyle: 'elevated', motionMode: 'normal' },
    emerald: { themeMode: 'light', accentColor: '#059669', secondaryColor: '#0d9488', radiusStyle: 'rounded', fontFamily: 'tajawal', fontScale: 'medium', density: 'comfortable', cardStyle: 'flat', motionMode: 'normal' },
    midnight: { themeMode: 'dark', accentColor: '#7c3aed', secondaryColor: '#38bdf8', radiusStyle: 'pill', fontFamily: 'ibm', fontScale: 'medium', density: 'comfortable', cardStyle: 'glass', motionMode: 'normal' },
    warm: { themeMode: 'light', accentColor: '#d97706', secondaryColor: '#e11d48', radiusStyle: 'pill', fontFamily: 'cairo', fontScale: 'large', density: 'spacious', cardStyle: 'elevated', motionMode: 'normal' }
  };
  const chosen = presets[presetKey] || DEFAULT_UI_PREFS;
  sessionStorage.setItem('academy_ui_prefs', JSON.stringify(chosen));
  loadAppearancePreferencesIntoUI(chosen);
  showFormFeedback('appearanceFormFeedback', 'تم تطبيق القالب في المعاينة الفورية — اضغط حفظ لتثبيته في البروفايل', false);
}

if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    const prefs = getStoredUiPrefs();
    if (prefs.themeMode === 'auto') applyTheme('auto');
  });
}

applyAppearancePreferences(getStoredUiPrefs());

function toggleTheme() {
  const prefs = getStoredUiPrefs();
  const order = ['light', 'dark', 'auto'];
  const nextMode = order[(order.indexOf(prefs.themeMode) + 1) % order.length];
  prefs.themeMode = nextMode;
  sessionStorage.setItem('academy_ui_prefs', JSON.stringify(prefs));
  loadAppearancePreferencesIntoUI(prefs);
}

let lastScrollY = window.scrollY;
window.addEventListener('scroll', () => {
  const header = document.getElementById('mainTopHeader');
  if (!header) return;
  const currentScrollY = window.scrollY;
  header.classList.toggle('scrolled', currentScrollY > 12);
  if (currentScrollY > 140 && currentScrollY > lastScrollY) {
    header.classList.add('header-hidden');
  } else {
    header.classList.remove('header-hidden');
  }
  lastScrollY = currentScrollY;
}, { passive: true });

function updateConnectionStatusUI() {
  const badge = document.getElementById('forumConnectionBadge');
  const textEl = document.getElementById('forumConnectionText');
  if (!badge || !textEl) return;
  const isOnline = navigator.onLine;
  badge.classList.toggle('online', isOnline);
  badge.classList.toggle('offline', !isOnline);
  textEl.textContent = isOnline ? t('forumOnline') : t('forumOffline');
}
window.addEventListener('online', updateConnectionStatusUI);
window.addEventListener('offline', updateConnectionStatusUI);

function showFormFeedback(bannerId, message, isError = false) {
  const banner = document.getElementById(bannerId);
  if (!banner) return;
  banner.className = `form-feedback-banner show ${isError ? 'error' : 'success'}`;
  banner.innerHTML = `<i class="fa-solid ${isError ? 'fa-circle-exclamation' : 'fa-circle-check'}"></i><span>${escapeHtml(message)}</span>`;
  setTimeout(() => banner.classList.remove('show'), 4200);
}

function toggleFloatingSupport() {
  const menu = document.getElementById('floatingSupportMenu');
  const icon = document.getElementById('floatingSupportIcon');
  if (!menu) return;
  const isOpen = menu.classList.toggle('show');
  if (icon) icon.className = isOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-headset';
}

document.addEventListener('click', (e) => {
  const notifContainer = document.getElementById('notificationContainer');
  const notifDropdown = document.getElementById('notificationDropdown');
  if (notifContainer && notifDropdown && !notifContainer.contains(e.target)) {
    notifDropdown.classList.remove('show');
  }

  const floatContainer = document.getElementById('floatingSupportContainer');
  const floatMenu = document.getElementById('floatingSupportMenu');
  const floatIcon = document.getElementById('floatingSupportIcon');
  if (floatContainer && floatMenu && !floatContainer.contains(e.target)) {
    floatMenu.classList.remove('show');
    if (floatIcon) floatIcon.className = 'fa-solid fa-headset';
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeNavDrawer();
    closeContactDrawer();
  }
});

// ===================== SUPABASE STORAGE & IMAGE UPLOAD =====================
function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(',');
  const mime = (header.match(/:(.*?);/) || [])[1] || 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function compressImageToDataUrl(file, maxWidth = 640, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / (img.width || maxWidth));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.width || maxWidth) * scale));
        canvas.height = Math.max(1, Math.round((img.height || maxWidth) * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function readValidatedImageFile(file, callback) {
  if (!file) return;
  const validTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  if (!validTypes.includes(file.type)) {
    showToast('PNG / JPG / WEBP / GIF', 'error');
    return;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    compressImageToDataUrl(file)
      .then((compressed) => {
        if (isSafeImageSrc(compressed)) callback(compressed);
        else showToast(t('imageTooLarge'), 'error');
      })
      .catch(() => showToast(t('imageTooLarge'), 'error'));
    return;
  }
  const reader = new FileReader();
  reader.onload = (ev) => {
    if (ev.target && isSafeImageSrc(ev.target.result)) {
      callback(ev.target.result);
    }
  };
  reader.readAsDataURL(file);
}

async function uploadImageToSupabase(file, folder = 'general') {
  const compressedDataUrl = await compressImageToDataUrl(file, folder === 'avatars' ? 400 : 800, 0.82);
  const blob = dataUrlToBlob(compressedDataUrl);
  const filePath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;

  try {
    const { error } = await _supabase.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, blob, { contentType: 'image/jpeg', upsert: true });

    if (!error) {
      const { data } = _supabase.storage.from(STORAGE_BUCKET).getPublicUrl(filePath);
      if (data && data.publicUrl) return data.publicUrl;
    }
  } catch (err) {
    console.warn('Storage upload fallback to data URL:', err);
  }
  return compressedDataUrl;
}

// ===================== INIT & SESSION RESTORE =====================
window.addEventListener('DOMContentLoaded', async () => {
  authModal = new bootstrap.Modal(document.getElementById('authModal'));
  adminAuthModal = new bootstrap.Modal(document.getElementById('adminAuthModal'));
  unlockRequestModal = new bootstrap.Modal(document.getElementById('unlockRequestModal'));
  imageLightboxModal = new bootstrap.Modal(document.getElementById('imageLightboxModal'));
  confirmActionModal = new bootstrap.Modal(document.getElementById('confirmActionModal'));

  document.getElementById('confirmProceedBtn').addEventListener('click', async () => {
    const cb = pendingConfirmCallback;
    pendingConfirmCallback = null;
    confirmActionModal.hide();
    if (typeof cb === 'function') await cb();
  });

  const modalEl = document.getElementById('adminAuthModal');
  if (modalEl) {
    modalEl.addEventListener('hidden.bs.modal', () => toggleStaffRequestView(false));
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  cachedDeviceSummary = await getDetailedDeviceInfo();
  applyLanguage(currentLang);
  await restoreSessionFromSupabase();
  await fetchSupabaseData();
  setupRealtimeListeners();
});

async function restoreSessionFromSupabase() {
  const savedUserId = sessionStorage.getItem('academy_user_id');
  if (savedUserId) {
    const { data: u } = await _supabase
      .from('profiles')
      .select('id, name, username, role, grade, phone, parent_phone, optional_email, avatar_url, device_info, status, created_at')
      .eq('id', Number(savedUserId))
      .maybeSingle();

    if (u && u.status === 'approved') {
      currentUser = sanitizeSessionUser(u);
    } else {
      sessionStorage.removeItem('academy_user_id');
      currentUser = null;
    }
  }

  const adminFlag = sessionStorage.getItem('admin_logged_in') === 'true';
  const adminId = sessionStorage.getItem('admin_id');
  const adminSource = sessionStorage.getItem('admin_source') || 'admins';

  if (adminFlag && adminId) {
    if (adminSource === 'admins') {
      const { data: adm } = await _supabase
        .from('admins')
        .select('id, name, phone, role, status, avatar_url, device_info')
        .eq('id', Number(adminId))
        .maybeSingle();
      if (adm && adm.status !== 'locked') {
        isAdminLoggedIn = true;
        currentAdmin = sanitizeSessionUser(adm);
        currentAdminRole = adm.role || 'admin';
      } else {
        clearAdminSession();
      }
    } else {
      const { data: staff } = await _supabase
        .from('profiles')
        .select('id, name, phone, role, status, avatar_url, device_info')
        .eq('id', Number(adminId))
        .maybeSingle();
      if (staff && staff.status === 'approved' && ['admin', 'assistant_admin'].includes(staff.role)) {
        isAdminLoggedIn = true;
        currentAdmin = sanitizeSessionUser(staff);
        currentAdminRole = staff.role;
      } else {
        clearAdminSession();
      }
    }
  }
}

function clearAdminSession() {
  isAdminLoggedIn = false;
  currentAdmin = null;
  currentAdminRole = 'admin';
  sessionStorage.removeItem('admin_logged_in');
  sessionStorage.removeItem('admin_id');
  sessionStorage.removeItem('admin_source');
  sessionStorage.removeItem('admin_role');
  sessionStorage.removeItem('admin_name');
}

function setupRealtimeListeners() {
  try {
    _supabase
      .channel('academy-live-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, () => fetchSupabaseData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => fetchSupabaseData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => fetchSupabaseData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_team' }, () => fetchSupabaseData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'unlock_requests' }, () => fetchSupabaseData())
      .subscribe();
  } catch (_) {}
}

// ===================== DEVICE DETECTION =====================
function parseDeviceModelFromUA(ua) {
  if (!ua) return '';
  const androidBuildMatch = ua.match(/Android[^;)]*;\s*([^;)]+?)\s+Build\//i);
  if (androidBuildMatch && androidBuildMatch[1]) {
    const rawModel = androidBuildMatch[1].trim();
    if (!/^wv$/i.test(rawModel) && !/^K$/i.test(rawModel)) return rawModel;
  }
  if (/ipad/i.test(ua)) return 'iPad';
  if (/iphone/i.test(ua)) return 'iPhone';
  if (/macintosh|mac os x/i.test(ua)) return 'Mac';
  if (/windows nt/i.test(ua)) return 'PC Windows';
  if (/cros/i.test(ua)) return 'Chromebook';
  return '';
}

async function getDetailedDeviceInfo() {
  const ua = navigator.userAgent || '';
  let deviceType = 'Desktop / Laptop';
  if (/tablet|ipad|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    deviceType = 'Tablet';
  } else if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) {
    deviceType = 'Mobile';
  }

  let osName = 'Unknown OS';
  if (/android/i.test(ua)) osName = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) osName = 'iOS';
  else if (/windows nt/i.test(ua)) osName = 'Windows';
  else if (/mac os x/i.test(ua)) osName = 'macOS';
  else if (/cros/i.test(ua)) osName = 'ChromeOS';
  else if (/linux/i.test(ua)) osName = 'Linux';

  let browserName = 'Browser';
  if (/edg/i.test(ua)) browserName = 'Edge';
  else if (/opr|opera/i.test(ua)) browserName = 'Opera';
  else if (/chrome|crios/i.test(ua)) browserName = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browserName = 'Firefox';
  else if (/safari/i.test(ua)) browserName = 'Safari';

  let modelName = parseDeviceModelFromUA(ua);

  if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
    try {
      const hints = await navigator.userAgentData.getHighEntropyValues(['model', 'platform']);
      if (hints.model && hints.model.trim()) modelName = hints.model.trim();
      if (hints.platform && hints.platform.trim()) osName = hints.platform.trim();
    } catch (_) {}
  }

  const label = modelName ? `${deviceType} (${modelName})` : deviceType;
  return `${label} • ${osName} - ${browserName}`;
}

function detectDeviceInfo() {
  return cachedDeviceSummary || 'Device';
}

// ===================== CONTENT MODERATION & OVERLAY =====================
const BAD_WORDS = [
  'شتيمة', 'تافه', 'غبي', 'حيوان', 'كلب', 'حمار', 'زبالة', 'وسخ', 'قذر',
  'احمق', 'معتوه', 'لعنة', 'يلعن'
];

function containsBadWords(text) {
  if (!text) return false;
  const lower = text.toLowerCase();
  return BAD_WORDS.some(w => lower.includes(w.toLowerCase()));
}

function showLoadingOverlay(text) {
  document.getElementById('globalLoadingText').innerText = text;
  document.getElementById('globalLoadingOverlay').classList.add('show');
}
function hideLoadingOverlay() {
  document.getElementById('globalLoadingOverlay').classList.remove('show');
}

function hasPlatformAccess() {
  return (currentUser && currentUser.status === 'approved') || isAdminLoggedIn;
}

function inferGradeFromText(text) {
  const raw = String(text || '');
  if (raw.includes('الأول')) return 'الصف الأول الثانوي';
  if (raw.includes('الثالث')) return 'الصف الثالث الثانوي';
  return 'الصف الثاني الثانوي';
}

// ===================== FETCH ALL DATA FROM SUPABASE =====================
async function fetchSupabaseData() {
  const { data: p } = await _supabase
    .from('profiles')
    .select('id, name, username, role, grade, optional_email, avatar_url, device_info, status, failed_attempts, created_at')
    .order('id', { ascending: true });
  if (p) {
    users = p;
    if (currentUser) {
      const freshMe = p.find(x => Number(x.id) === Number(currentUser.id));
      if (freshMe && freshMe.status === 'approved') {
        currentUser = sanitizeSessionUser({
          ...freshMe,
          phone: currentUser.phone,
          parent_phone: currentUser.parent_phone
        });
      } else if (freshMe && freshMe.status !== 'approved') {
        logout();
      }
    }
  }

  const { data: adm } = await _supabase
    .from('admins')
    .select('id, name, role, status, failed_attempts, avatar_url, device_info, created_at')
    .order('id', { ascending: true });
  if (adm) {
    adminsList = adm.map(a => ({ ...a, role: a.role || 'admin' }));
    if (isAdminLoggedIn && currentAdmin && sessionStorage.getItem('admin_source') === 'admins') {
      const freshAdm = adminsList.find(a => Number(a.id) === Number(currentAdmin.id));
      if (freshAdm) currentAdmin = sanitizeSessionUser(freshAdm);
    }
  }

  const { data: st } = await _supabase.from('support_team').select('*').order('id', { ascending: true });
  if (st) contactDirectory = st;

  const { data: ur } = await _supabase
    .from('unlock_requests')
    .select('id, account_type, name, note, device_info, status, created_at')
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (ur) unlockRequests = ur;

  const { data: n } = await _supabase.from('notifications').select('*').order('id', { ascending: false });
  if (n) {
    notifications = n.map(item => ({
      id: item.id,
      title: item.title,
      content: item.content,
      grade: item.grade || inferGradeFromText(`${item.title || ''} ${item.content || ''}`),
      date: new Date(item.created_at || Date.now()).toLocaleDateString(currentLang === 'ja' ? 'ja-JP' : (currentLang === 'en' ? 'en-US' : 'ar-EG'))
    }));
    renderDropdownNotifications();
  }

  const { data: h } = await _supabase.from('honor_students').select('*').order('id', { ascending: true });
  if (h) {
    honorStudents = h.map(item => ({
      ...item,
      grade: item.grade || inferGradeFromText(item.achievement || '')
    }));
  }

  const { data: b } = await _supabase.from('books').select('*').order('id', { ascending: true });
  if (b) books = b;

  const { data: v } = await _supabase.from('educational_videos').select('*').order('id', { ascending: true });
  if (v) videos = v;

  const { data: pl } = await _supabase.from('platforms').select('*').order('id', { ascending: true });
  if (pl) {
    platforms = pl.map(item => ({
      ...item,
      grade: item.grade || inferGradeFromText(item.title || '')
    }));
  }

  const { data: ex } = await _supabase.from('exams').select('*').order('id', { ascending: true });
  if (ex) {
    exams = ex.map(item => ({
      ...item,
      grade: item.grade || inferGradeFromText(item.title || '')
    }));
  }

  const { data: l } = await _supabase.from('audit_logs').select('*').order('id', { ascending: false });
  if (l) {
    auditLogs = l;
    teacherLogs = l.filter(item =>
      item.role === 'teacher' || (typeof item.action === 'string' && item.action.includes('معلم'))
    );
    studentLogs = l.filter(item =>
      item.role === 'student' || (typeof item.action === 'string' && !item.action.includes('معلم') && (item.action.includes('طالب') || item.action.includes('انضمام')))
    );
    adminLogs = l.filter(item =>
      item.role === 'admin' || (typeof item.action === 'string' && !item.action.includes('طالب') && !item.action.includes('معلم') && !item.action.includes('انضمام'))
    );
  }

  const { data: m } = await _supabase.from('chat_messages').select('*').order('id', { ascending: true });
  if (m) {
    chatMessages = m.map(item => ({
      id: item.id,
      sender: item.sender || 'User',
      senderAvatar: item.sender_avatar || null,
      text: item.content || '',
      img: item.image_url || null
    }));
  }

  renderContactDrawerList();
  updateUI();
  if (isAdminLoggedIn) loadAdminDashboard();
}

async function logAction(actionDesc, logRole = null, actorName = null) {
  const inferredRole = logRole || (actionDesc.includes('معلم') ? 'teacher' : ((actionDesc.includes('طالب') || actionDesc.includes('انضمام')) ? 'student' : 'admin'));
  const inferredName = actorName || (currentUser ? currentUser.name : (isAdminLoggedIn ? (sessionStorage.getItem('admin_name') || 'Admin') : null));
  try {
    await _supabase.from('audit_logs').insert([{
      action: actionDesc,
      role: inferredRole,
      name: inferredName,
      created_at: new Date().toISOString()
    }]);
  } catch (err) {
    console.error(err);
  }
}

// ===================== CONTACT DRAWER =====================
function openContactDrawer(tabName = 'support') {
  activeContactTab = tabName === 'teachers' ? 'teachers' : 'support';
  switchContactDrawerTab(activeContactTab);
  document.getElementById('contactSideDrawer').classList.add('open');
  document.getElementById('contactDrawerBackdrop').classList.add('show');
}

function closeContactDrawer() {
  document.getElementById('contactSideDrawer').classList.remove('open');
  document.getElementById('contactDrawerBackdrop').classList.remove('show');
}

function switchContactDrawerTab(tabName) {
  activeContactTab = tabName === 'teachers' ? 'teachers' : 'support';
  document.getElementById('contactTabSupport').classList.toggle('active', activeContactTab === 'support');
  document.getElementById('contactTabTeachers').classList.toggle('active', activeContactTab === 'teachers');
  renderContactDrawerList();
}

function renderContactDrawerList() {
  const container = document.getElementById('contactDrawerList');
  if (!container) return;
  const targetCat = activeContactTab === 'teachers' ? 'teacher' : 'support';
  const filtered = contactDirectory.filter(item => item.category === targetCat);

  if (!filtered.length) {
    container.innerHTML = '<p class="text-center small py-4">-</p>';
    return;
  }

  container.innerHTML = filtered.map(person => {
    const cleanPhone = String(person.phone || '').replace(/[^\d]/g, '');
    const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(person.name || 'Staff')}&background=${targetCat === 'support' ? '0891b2' : '059669'}&color=fff`;
    const avatarSrc = isSafeImageSrc(person.avatar) ? person.avatar : fallbackAvatar;
    return `
      <div class="contact-person-card">
        <img src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(person.name)}" class="contact-person-avatar">
        <div class="contact-person-info">
          <span class="badge ${targetCat === 'support' ? 'bg-info-subtle text-info' : 'bg-success-subtle text-success'} rounded-pill mb-1" style="font-size: 0.72rem;">
            ${escapeHtml(person.role)}
          </span>
          <h6 class="fw-bold m-0 text-truncate">${escapeHtml(person.name)}</h6>
          <a href="https://wa.me/${escapeHtml(cleanPhone)}" target="_blank" rel="noopener noreferrer" class="contact-whatsapp-cta">
            <i class="fa-brands fa-whatsapp"></i>
            <span>${escapeHtml(t('whatsappChatBtn'))}</span>
          </a>
        </div>
      </div>
    `;
  }).join('');
}

function renderAdminContactLists() {
  const supList = document.getElementById('adminSupportContactsList');
  const teaList = document.getElementById('adminTeacherContactsList');
  if (!supList || !teaList) return;

  const supports = contactDirectory.filter(p => p.category === 'support');
  const teachers = contactDirectory.filter(p => p.category === 'teacher');

  supList.innerHTML = supports.length ? supports.map(p => `
    <div class="d-flex justify-content-between align-items-center p-2 border rounded-3" style="background: var(--bg-elevated);">
      <div>
        <strong>${escapeHtml(p.name)}</strong><br>
        <small>${escapeHtml(p.role)} • ${escapeHtml(p.phone)}</small>
      </div>
      <button type="button" class="btn btn-danger btn-sm" onclick="deleteContactMember(${Number(p.id)})">✕</button>
    </div>
  `).join('') : '<p class="small m-0">-</p>';

  teaList.innerHTML = teachers.length ? teachers.map(p => `
    <div class="d-flex justify-content-between align-items-center p-2 border rounded-3" style="background: var(--bg-elevated);">
      <div>
        <strong>${escapeHtml(p.name)}</strong><br>
        <small>${escapeHtml(p.role)} • ${escapeHtml(p.phone)}</small>
      </div>
      <button type="button" class="btn btn-danger btn-sm" onclick="deleteContactMember(${Number(p.id)})">✕</button>
    </div>
  `).join('') : '<p class="small m-0">-</p>';
}

async function addContactMember(e) {
  e.preventDefault();
  const category = document.getElementById('contactCategory').value;
  const name = document.getElementById('contactPersonName').value.trim();
  const role = document.getElementById('contactPersonRole').value.trim();
  const phone = document.getElementById('contactPersonPhone').value.trim().replace(/[^\d]/g, '');
  const file = document.getElementById('contactPersonAvatar')?.files?.[0];

  showLoadingOverlay(t('loadingText'));
  let avatarUrl = '';
  if (file) {
    avatarUrl = await uploadImageToSupabase(file, 'contacts');
  }

  const { error } = await _supabase.from('support_team').insert([{ category, name, role, phone, avatar: avatarUrl }]);
  hideLoadingOverlay();

  if (error) {
    showFormFeedback('adminFormFeedback', error.message, true);
    showToast(error.message, 'error');
    return;
  }

  await logAction(`إضافة عضو تواصل (${role}): ${name}`, 'admin', name);
  e.target.reset();
  await fetchSupabaseData();
  showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

function deleteContactMember(id) {
  askConfirmation(
    currentLang === 'en' ? 'Remove this contact member?' : 'هل تريد حذف هذا العضو من قائمة التواصل؟',
    async () => {
      await _supabase.from('support_team').delete().eq('id', Number(id));
      await fetchSupabaseData();
      showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
      showToast(t('savedSuccessMsg'), 'success');
    }
  );
}

// ===================== UI RENDERING & AVATARS (SUPABASE) =====================
function updateUI() {
  const isLoggedIn = hasPlatformAccess();
  const heroBtn = document.getElementById('heroStartBtn');
  const guestSec = document.getElementById('guestFeaturesSection');
  if (heroBtn) heroBtn.style.display = isLoggedIn ? 'none' : 'inline-block';
  if (guestSec) guestSec.style.display = isLoggedIn ? 'none' : 'block';
  const navSettings = document.getElementById('nav-settingsSection');
  const headerSettings = document.getElementById('headerSettingsBtn');
  const heroSettingsBtn = document.getElementById('heroSettingsBtn');
  if (navSettings) navSettings.style.display = isLoggedIn ? 'flex' : 'none';
  if (headerSettings) headerSettings.style.display = isLoggedIn ? 'inline-flex' : 'none';
  if (heroSettingsBtn) heroSettingsBtn.style.display = isLoggedIn ? 'inline-block' : 'none';
  const settingsSec = document.getElementById('settingsSection');
  if (!isLoggedIn && settingsSec && settingsSec.style.display !== 'none') {
    document.querySelectorAll('.main-container > section').forEach(sec => sec.style.display = 'none');
    const homeSec = document.getElementById('homeSection');
    if (homeSec) homeSec.style.display = 'flex';
  }

  if (currentUser && currentUser.status === 'approved') {
    document.getElementById('authContainer').style.display = 'none';
    document.getElementById('loggedInUserPill').style.display = 'flex';
    document.getElementById('headerUserName').innerText = (currentUser.name || 'User').split(' ')[0];
    document.getElementById('profileNavItem').style.display = 'flex';
    document.getElementById('profName').value = currentUser.name || '';
    document.getElementById('profUsername').value = currentUser.username || '';
    document.getElementById('profPhone').value = currentUser.phone || '';
    document.getElementById('profParentPhone').value = currentUser.parent_phone || '';
    const profEmailEl = document.getElementById('profOptionalEmail');
    if (profEmailEl) profEmailEl.value = currentUser.optional_email || '';

    const isTeacher = currentUser.role === 'teacher';
    const profDisplayName = document.getElementById('profDisplayName');
    if (profDisplayName) profDisplayName.textContent = currentUser.name || t('profileTitle');
    const profRoleBadge = document.getElementById('profRoleBadge');
    if (profRoleBadge) {
      profRoleBadge.textContent = isTeacher ? 'معلم' : 'طالب';
      profRoleBadge.className = isTeacher
        ? 'badge bg-success-subtle text-success rounded-pill px-3 py-1 fw-bold'
        : 'badge bg-primary-subtle text-primary rounded-pill px-3 py-1 fw-bold';
    }
    const profAcademicBadge = document.getElementById('profAcademicBadge');
    if (profAcademicBadge) {
      if (isTeacher) {
        profAcademicBadge.textContent = 'هيئة التدريس';
      } else {
        const parts = [currentUser.grade || ''];
        if (currentUser.grade === 'الصف الثاني الثانوي') {
          if (currentUser.system_type) parts.push(currentUser.system_type);
          if (currentUser.track) parts.push(currentUser.track);
        }
        profAcademicBadge.textContent = parts.filter(Boolean).join(' • ') || '-';
      }
    }
    const profAcademicGroup = document.getElementById('profAcademicGroup');
    if (profAcademicGroup) profAcademicGroup.style.display = isTeacher ? 'none' : 'block';
    const profParentGroup = document.getElementById('profParentPhoneGroup');
    if (profParentGroup) profParentGroup.style.display = isTeacher ? 'none' : 'block';
    const profGradeEl = document.getElementById('profGrade');
    if (profGradeEl && currentUser.grade) profGradeEl.value = currentUser.grade;
    const profSysEl = document.getElementById('profSystem');
    if (profSysEl && currentUser.system_type) profSysEl.value = currentUser.system_type;
    const profTrkEl = document.getElementById('profTrack');
    if (profTrkEl && currentUser.track) profTrkEl.value = currentUser.track;
    toggleProfileGradeSelect();

    const profJoinEl = document.getElementById('profJoinDate');
    if (profJoinEl) {
      profJoinEl.innerText = currentUser.created_at
        ? new Date(currentUser.created_at).toLocaleDateString(currentLang === 'ja' ? 'ja-JP' : (currentLang === 'en' ? 'en-US' : 'ar-EG'))
        : t('notRecorded');
    }
    const profDeviceEl = document.getElementById('profDeviceInfo');
    if (profDeviceEl) profDeviceEl.innerText = currentUser.device_info || detectDeviceInfo();
    applyAvatarsToUI();
    renderProfileBadges();
  } else if (isAdminLoggedIn) {
    document.getElementById('authContainer').style.display = 'none';
    document.getElementById('loggedInUserPill').style.display = 'flex';
    document.getElementById('headerUserName').innerText = (currentAdmin && currentAdmin.name) || sessionStorage.getItem('admin_name') || 'Admin';
    document.getElementById('profileNavItem').style.display = 'none';
    applyAvatarsToUI();
  } else {
    document.getElementById('authContainer').style.display = 'block';
    document.getElementById('loggedInUserPill').style.display = 'none';
    document.getElementById('profileNavItem').style.display = 'none';
  }

  renderHomeNotifications();
  renderHomeHonor();
  renderBooks(books);
  renderVideos(videos);
  renderPlatforms();
  renderExams();
  renderChat();
}

function applyAvatarsToUI() {
  if (currentUser) {
    const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.name || 'User')}&background=3b49df&color=fff`;
    const safeUserSrc = isSafeImageSrc(currentUser.avatar_url) ? currentUser.avatar_url : fallback;
    document.getElementById('profileAvatarPreview').src = safeUserSrc;
    document.getElementById('headerUserAvatar').src = safeUserSrc;
  }
  const adminAvatarUrl = currentAdmin && currentAdmin.avatar_url;
  const adminFallback = `https://ui-avatars.com/api/?name=${encodeURIComponent((currentAdmin && currentAdmin.name) || 'Admin')}&background=f59e0b&color=000`;
  const safeAdminSrc = isSafeImageSrc(adminAvatarUrl) ? adminAvatarUrl : adminFallback;
  const adminAvatarEl = document.getElementById('adminAvatarPreview');
  if (adminAvatarEl) adminAvatarEl.src = safeAdminSrc;
  if (isAdminLoggedIn && !currentUser) {
    document.getElementById('headerUserAvatar').src = safeAdminSrc;
  }
}

async function handleProfileAvatarChange(e) {
  const file = e.target.files[0];
  if (!file || !currentUser) return;
  showLoadingOverlay(t('loadingText'));
  const avatarUrl = await uploadImageToSupabase(file, 'avatars');
  const { error } = await _supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', currentUser.id);
  hideLoadingOverlay();

  if (error) {
    showToast(error.message, 'error');
  } else {
    currentUser.avatar_url = avatarUrl;
    applyAvatarsToUI();
    renderChat();
    showToast(t('savedSuccessMsg'), 'success');
    await logAction(`تحديث الصورة الشخصية: ${currentUser.name}`, currentUser.role || 'student', currentUser.name);
  }
  e.target.value = '';
}

async function handleAdminAvatarChange(e) {
  const file = e.target.files[0];
  if (!file || !isAdminLoggedIn || !currentAdmin) return;
  showLoadingOverlay(t('loadingText'));
  const avatarUrl = await uploadImageToSupabase(file, 'avatars');
  const table = sessionStorage.getItem('admin_source') === 'profiles' ? 'profiles' : 'admins';
  const { error } = await _supabase
    .from(table)
    .update({ avatar_url: avatarUrl })
    .eq('id', currentAdmin.id);
  hideLoadingOverlay();

  if (error) {
    showToast(error.message, 'error');
  } else {
    currentAdmin.avatar_url = avatarUrl;
    applyAvatarsToUI();
    renderChat();
    showToast(t('savedSuccessMsg'), 'success');
    await logAction(`تحديث صورة المشرف: ${currentAdmin.name}`, 'admin', currentAdmin.name);
  }
  e.target.value = '';
}

function getSenderAvatarForChat(senderName, isMine, msgAvatar) {
  if (isSafeImageSrc(msgAvatar)) return msgAvatar;
  if (isMine) {
    if (currentUser && isSafeImageSrc(currentUser.avatar_url)) return currentUser.avatar_url;
    if (isAdminLoggedIn && currentAdmin && isSafeImageSrc(currentAdmin.avatar_url)) return currentAdmin.avatar_url;
  }
  const matchedUser = users.find(u => u.name === senderName || u.username === senderName);
  if (matchedUser && isSafeImageSrc(matchedUser.avatar_url)) return matchedUser.avatar_url;
  const matchedAdmin = adminsList.find(a => a.name === senderName);
  if (matchedAdmin && isSafeImageSrc(matchedAdmin.avatar_url)) return matchedAdmin.avatar_url;
  return '';
}

// ===================== CHAT / FORUM =====================
function renderChat() {
  const container = document.getElementById('chatContainer');
  if (!container) return;
  const myName = currentUser ? currentUser.name : (isAdminLoggedIn ? ((currentAdmin && currentAdmin.name) || sessionStorage.getItem('admin_name') || 'Admin') : '');

  container.innerHTML = '';
  if (!chatMessages.length) {
    const emptyP = document.createElement('p');
    emptyP.className = 'text-center my-auto';
    emptyP.textContent = t('chatEmpty');
    container.appendChild(emptyP);
    return;
  }

  const roomFiltered = chatMessages.filter(m => {
    const raw = String(m.text || '');
    const roomMatch = raw.match(/^\[غرفة:([^\]]+)\]\n?/);
    const msgRoom = roomMatch ? roomMatch[1] : 'all';
    return currentForumRoom === 'all' ? msgRoom === 'all' : msgRoom === currentForumRoom;
  });

  if (!roomFiltered.length) {
    const emptyP = document.createElement('p');
    emptyP.className = 'text-center my-auto text-secondary';
    emptyP.textContent = currentForumRoom === 'all' ? t('chatEmpty') : `لا توجد رسائل في غرفة (${currentForumRoom}) بعد`;
    container.appendChild(emptyP);
    return;
  }

  roomFiltered.forEach(m => {
    const senderText = String(m.sender || 'User');
    const isMine = Boolean(myName && senderText === myName);
    const matchedAdmin = adminsList.find(a => a.name === senderText);
    const matchedUser = users.find(u => u.name === senderText);
    const senderRole = matchedAdmin
      ? 'admin'
      : (matchedUser && (matchedUser.role === 'admin' || matchedUser.role === 'assistant_admin')
        ? 'admin'
        : (matchedUser && matchedUser.role === 'teacher' ? 'teacher' : 'student'));

    const isTeacherViewingStudent = Boolean(currentUser && currentUser.role === 'teacher' && senderRole === 'student');
    const canDelete = isMine || isAdminLoggedIn || isTeacherViewingStudent;
    const msgText = String(m.text || '').replace(/^\[غرفة:([^\]]+)\]\n?/, '');

    const roleClass = senderRole === 'admin' ? 'chat-msg-admin' : (senderRole === 'teacher' ? 'chat-msg-teacher' : '');
    const msgWrap = document.createElement('div');
    msgWrap.className = `chat-message ${isMine ? 'sent' : 'received'} ${roleClass}`.trim();

    const headerDiv = document.createElement('div');
    headerDiv.className = 'chat-msg-header';

    const senderInfo = document.createElement('div');
    senderInfo.className = 'chat-sender-info';

    const avatarSrc = getSenderAvatarForChat(senderText, isMine, m.senderAvatar);
    if (avatarSrc) {
      const avImg = document.createElement('img');
      avImg.src = avatarSrc;
      avImg.alt = senderText;
      avImg.className = 'chat-msg-avatar';
      senderInfo.appendChild(avImg);
    } else {
      const avDot = document.createElement('span');
      avDot.className = 'chat-msg-avatar empty-avatar';
      avDot.setAttribute('aria-hidden', 'true');
      senderInfo.appendChild(avDot);
    }

    const nameSmall = document.createElement('small');
    nameSmall.className = 'fw-bold';
    nameSmall.style.fontSize = '0.8rem';
    nameSmall.textContent = senderText;
    senderInfo.appendChild(nameSmall);
    if (senderRole === 'admin') {
      const rb = document.createElement('span');
      rb.className = 'chat-role-badge admin';
      rb.innerHTML = '<i class="fa-solid fa-crown"></i> مشرف';
      senderInfo.appendChild(rb);
    } else if (senderRole === 'teacher') {
      const rb = document.createElement('span');
      rb.className = 'chat-role-badge teacher';
      rb.innerHTML = '<i class="fa-solid fa-chalkboard-user"></i> معلم';
      senderInfo.appendChild(rb);
    }
    headerDiv.appendChild(senderInfo);

    if (m.id) {
      const actionsDiv = document.createElement('div');
      actionsDiv.className = 'chat-msg-actions';

      const replyBtn = document.createElement('button');
      replyBtn.type = 'button';
      replyBtn.setAttribute('aria-label', 'Reply');
      replyBtn.title = 'رد على الرسالة';
      replyBtn.innerHTML = '<i class="fa-solid fa-reply"></i>';
      replyBtn.onclick = () => replyToMessage(Number(m.id));
      actionsDiv.appendChild(replyBtn);

      if ((isAdminLoggedIn || (currentUser && currentUser.role === 'teacher')) && msgText) {
        const pinBtn = document.createElement('button');
        pinBtn.type = 'button';
        pinBtn.setAttribute('aria-label', 'Pin message');
        pinBtn.title = 'تثبيت الرسالة';
        pinBtn.innerHTML = '<i class="fa-solid fa-thumbtack"></i>';
        pinBtn.onclick = () => pinChatMessage(Number(m.id));
        actionsDiv.appendChild(pinBtn);
      }

      if (canDelete) {
        if (isMine && msgText && msgText !== '[صورة]' && !msgText.startsWith('[صوت]')) {
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.setAttribute('aria-label', 'Edit message');
        editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
        editBtn.onclick = () => editChatMessage(Number(m.id));
        actionsDiv.appendChild(editBtn);
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.setAttribute('aria-label', 'Delete message');
      delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
        delBtn.onclick = () => deleteChatMessage(Number(m.id));
        actionsDiv.appendChild(delBtn);
      }

      headerDiv.appendChild(actionsDiv);
    }

    msgWrap.appendChild(headerDiv);

    if (msgText.startsWith('[صوت]')) {
      const audioUrl = msgText.slice(5).trim();
      if (isSafeImageSrc(audioUrl) || audioUrl.startsWith('blob:') || audioUrl.startsWith('data:audio/') || audioUrl.startsWith('data:video/mp4')) {
        const audioEl = document.createElement('audio');
        audioEl.controls = true;
        audioEl.preload = 'metadata';
        audioEl.setAttribute('playsinline', '');
        audioEl.src = audioUrl;
        audioEl.className = 'chat-audio-player';
        msgWrap.appendChild(audioEl);
      }
    } else if (msgText && msgText !== '[صورة]') {
      if (msgText.startsWith('↪️ [')) {
        const nl = msgText.indexOf('\n');
        const quoteLine = nl !== -1 ? msgText.slice(3, nl) : msgText;
        const bodyText = nl !== -1 ? msgText.slice(nl + 1) : '';
        const qDiv = document.createElement('div');
        qDiv.className = 'chat-reply-quote';
        qDiv.textContent = quoteLine;
        msgWrap.appendChild(qDiv);
        if (bodyText) {
          const p = document.createElement('p');
          p.className = 'm-0';
          p.textContent = bodyText;
          msgWrap.appendChild(p);
        }
      } else {
        const p = document.createElement('p');
        p.className = 'm-0';
        p.textContent = msgText;
        msgWrap.appendChild(p);
      }
    }

    if (m.img && isSafeImageSrc(m.img)) {
      const img = document.createElement('img');
      img.src = m.img;
      img.alt = 'Attachment';
      img.className = 'chat-img-preview';
      img.onclick = () => openImageLightbox(m.img);
      msgWrap.appendChild(img);
    }

    if (m.id) {
      const reactRow = document.createElement('div');
      reactRow.className = 'chat-reactions-row';
      const msgReacts = getMessageReactions(m.id);
      CHAT_REACTIONS.forEach(emoji => {
        const info = msgReacts[emoji] || { count: 0, mine: false };
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chat-react-pill ${info.mine ? 'reacted' : ''}`;
        btn.innerHTML = info.count > 0 ? `<span>${emoji}</span><span>${info.count}</span>` : `<span>${emoji}</span>`;
        btn.onclick = () => toggleMessageReaction(Number(m.id), emoji);
        reactRow.appendChild(btn);
      });
      msgWrap.appendChild(reactRow);
    }

    container.appendChild(msgWrap);
  });

  container.scrollTop = container.scrollHeight;
}

const CHAT_REACTIONS = ['👍', '❤️', '🔥', '👏', '💡'];

function getAllChatReactionsMap() {
  try {
    return JSON.parse(sessionStorage.getItem('academy_chat_reactions') || '{}');
  } catch (_) {
    return {};
  }
}

function getMessageReactions(msgId) {
  const all = getAllChatReactionsMap();
  return all[String(msgId)] || {};
}

function toggleMessageReaction(msgId, emoji) {
  const all = getAllChatReactionsMap();
  const key = String(msgId);
  if (!all[key]) all[key] = {};
  const cur = all[key][emoji] || { count: 0, mine: false };
  if (cur.mine) {
    cur.count = Math.max(0, cur.count - 1);
    cur.mine = false;
  } else {
    cur.count += 1;
    cur.mine = true;
  }
  all[key][emoji] = cur;
  sessionStorage.setItem('academy_chat_reactions', JSON.stringify(all));
  renderChat();
}

function toggleChatAttachPopover(e) {
  if (e) e.stopPropagation();
  const pop = document.getElementById('chatAttachPopover');
  if (pop) pop.classList.toggle('show');
}

let inAppCameraStream = null;
let inAppCameraModalInstance = null;
let inAppCameraFacing = 'environment';

function getInAppCameraModal() {
  const el = document.getElementById('inAppCameraModal');
  if (!el) return null;
  if (!inAppCameraModalInstance) {
    inAppCameraModalInstance = new bootstrap.Modal(el);
    el.addEventListener('hidden.bs.modal', stopInAppCameraStream);
  }
  return inAppCameraModalInstance;
}

function stopInAppCameraStream() {
  if (inAppCameraStream) {
    inAppCameraStream.getTracks().forEach(t => t.stop());
    inAppCameraStream = null;
  }
  const video = document.getElementById('inAppCameraVideo');
  if (video) video.srcObject = null;
}

async function openInAppCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('متصفحك لا يدعم فتح الكاميرا مباشرة داخل الموقع', 'error');
    return;
  }
  stopInAppCameraStream();
  try {
    inAppCameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: inAppCameraFacing },
      audio: false
    });
    const video = document.getElementById('inAppCameraVideo');
    if (video) video.srcObject = inAppCameraStream;
    const modal = getInAppCameraModal();
    if (modal) modal.show();
  } catch (err) {
    const msg = (err && err.name === 'NotAllowedError')
      ? 'يرجى السماح للمتصفح بالوصول إلى الكاميرا أولاً'
      : 'تعذر تشغيل الكاميرا — تأكد من توصيل الكاميرا ومنح الإذن';
    showToast(msg, 'warning');
  }
}

async function switchInAppCamera() {
  inAppCameraFacing = inAppCameraFacing === 'environment' ? 'user' : 'environment';
  await openInAppCamera();
}

async function captureAndSendInAppPhoto() {
  const video = document.getElementById('inAppCameraVideo');
  const canvas = document.getElementById('inAppCameraCanvas');
  if (!video || !canvas || !video.videoWidth) {
    showToast('الكاميرا غير جاهزة بعد', 'warning');
    return;
  }
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

  canvas.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], `camera_${Date.now()}.jpg`, { type: 'image/jpeg' });
    const modal = getInAppCameraModal();
    if (modal) modal.hide();
    stopInAppCameraStream();

    showLoadingOverlay(t('loadingText'));
    const imgUrl = await uploadImageToSupabase(file, 'chat');
    const senderName = currentUser ? currentUser.name : ((currentAdmin && currentAdmin.name) || 'Admin');
    const senderAvatar = currentUser ? (currentUser.avatar_url || '') : ((currentAdmin && currentAdmin.avatar_url) || '');
    await _supabase.from('chat_messages').insert([{
      sender: senderName,
      sender_avatar: senderAvatar,
      content: '[صورة]',
      image_url: imgUrl
    }]);
    hideLoadingOverlay();
    await fetchSupabaseData();
    showToast('تم التقاط وإرسال الصورة بنجاح', 'success');
  }, 'image/jpeg', 0.88);
}

function triggerChatAttach(mode) {
  const pop = document.getElementById('chatAttachPopover');
  if (pop) pop.classList.remove('show');
  if (mode === 'camera') {
    openInAppCamera();
  } else {
    document.getElementById('chatImageInput')?.click();
  }
}

document.addEventListener('click', (e) => {
  const pop = document.getElementById('chatAttachPopover');
  if (pop && pop.classList.contains('show') && !e.target.closest('.chat-plus-wrap')) {
    pop.classList.remove('show');
  }
});

let voiceMediaRecorder = null;
let voiceAudioChunks = [];
let voiceTimerInterval = null;
let voiceSeconds = 0;
let voiceCancelled = false;

function formatVoiceTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

async function toggleVoiceRecording() {
  if (!hasPlatformAccess()) return;
  if (voiceMediaRecorder && voiceMediaRecorder.state === 'recording') {
    stopAndSendVoice();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast('متصفحك لا يدعم تسجيل الصوت مباشرة', 'error');
    return;
  }
  let stream = null;
  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
    } catch (_) {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }

    voiceAudioChunks = [];
    voiceCancelled = false;
    voiceSeconds = 0;
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4;codecs=mp4a.40.2',
      'audio/mp4',
      'audio/ogg;codecs=opus',
      'audio/ogg',
      'audio/wav'
    ];
    const mimeType = typeof MediaRecorder.isTypeSupported === 'function'
      ? (candidates.find(c => MediaRecorder.isTypeSupported(c)) || '')
      : '';
    voiceMediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

    voiceMediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) voiceAudioChunks.push(ev.data);
    };

    voiceMediaRecorder.onerror = () => {
      try { stream.getTracks().forEach(t => t.stop()); } catch (_) {}
      clearInterval(voiceTimerInterval);
      document.getElementById('chatVoiceBtn')?.classList.remove('recording');
      document.getElementById('chatVoiceStatus')?.classList.remove('active');
      showToast('حدث خطأ أثناء تسجيل الصوت، حاول مرة أخرى', 'error');
    };

    voiceMediaRecorder.onstop = async () => {
      try { stream.getTracks().forEach(t => t.stop()); } catch (_) {}
      clearInterval(voiceTimerInterval);
      document.getElementById('chatVoiceBtn')?.classList.remove('recording');
      document.getElementById('chatVoiceStatus')?.classList.remove('active');

      const totalSize = voiceAudioChunks.reduce((sum, chunk) => sum + (chunk ? chunk.size : 0), 0);
      if (voiceCancelled || totalSize < 250) {
        if (!voiceCancelled) showToast('التسجيل قصير جداً، حاول التحدث لمدة أطول قليلاً', 'warning');
        voiceMediaRecorder = null;
        return;
      }

      const finalType = voiceMediaRecorder.mimeType || mimeType || 'audio/webm';
      const ext = finalType.includes('mp4') ? 'm4a' : (finalType.includes('ogg') ? 'ogg' : (finalType.includes('wav') ? 'wav' : 'webm'));
      const blob = new Blob(voiceAudioChunks, { type: finalType });
      const file = new File([blob], `voice_${Date.now()}.${ext}`, { type: finalType });
      voiceMediaRecorder = null;
      await sendVoiceMessageFile(file);
    };

    voiceMediaRecorder.start(250);
    document.getElementById('chatVoiceBtn')?.classList.add('recording');
    document.getElementById('chatVoiceStatus')?.classList.add('active');
    const timerEl = document.getElementById('chatVoiceTimer');
    if (timerEl) timerEl.textContent = '00:00';
    voiceTimerInterval = setInterval(() => {
      voiceSeconds += 1;
      if (timerEl) timerEl.textContent = formatVoiceTime(voiceSeconds);
      if (voiceSeconds >= 120) stopAndSendVoice();
    }, 1000);
  } catch (_) {
    if (stream) {
      try { stream.getTracks().forEach(t => t.stop()); } catch (__) {}
    }
    clearInterval(voiceTimerInterval);
    document.getElementById('chatVoiceBtn')?.classList.remove('recording');
    document.getElementById('chatVoiceStatus')?.classList.remove('active');
    voiceMediaRecorder = null;
    showToast('يرجى السماح بالوصول إلى الميكروفون لتسجيل رسالة صوتية', 'warning');
  }
}

function stopAndSendVoice() {
  if (voiceMediaRecorder && voiceMediaRecorder.state === 'recording') {
    voiceCancelled = false;
    try { voiceMediaRecorder.requestData?.(); } catch (_) {}
    voiceMediaRecorder.stop();
  }
}

function cancelVoiceRecording() {
  if (voiceMediaRecorder && voiceMediaRecorder.state === 'recording') {
    voiceCancelled = true;
    voiceMediaRecorder.stop();
  }
}

async function sendVoiceMessageFile(file) {
  showLoadingOverlay(t('loadingText'));
  let audioUrl = '';
  const nameExt = (file.name && file.name.includes('.')) ? file.name.split('.').pop().toLowerCase() : '';
  const mimeType = file.type || 'audio/webm';
  const ext = nameExt || (mimeType.includes('mp4') ? 'm4a' : (mimeType.includes('ogg') ? 'ogg' : (mimeType.includes('wav') ? 'wav' : 'webm')));

  try {
    const filePath = `chat-audio/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: upErr } = await _supabase.storage.from(STORAGE_BUCKET).upload(filePath, file, { contentType: mimeType, upsert: true });
    if (!upErr) {
      const { data: pub } = _supabase.storage.from(STORAGE_BUCKET).getPublicUrl(filePath);
      audioUrl = pub?.publicUrl || '';
    }
  } catch (_) {}

  if (!audioUrl) {
    audioUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }

  if (!audioUrl) {
    hideLoadingOverlay();
    showToast('تعذر تجهيز أو رفع الرسالة الصوتية', 'error');
    return;
  }

  const senderName = currentUser ? currentUser.name : ((currentAdmin && currentAdmin.name) || 'Admin');
  const senderAvatar = currentUser
    ? (currentUser.avatar_url || '')
    : ((currentAdmin && currentAdmin.avatar_url) || '');

  const roomPrefix = (typeof currentForumRoom !== 'undefined' && currentForumRoom !== 'all')
    ? `[غرفة:${currentForumRoom}]
`
    : '';

  const { error: insErr } = await _supabase.from('chat_messages').insert([{
    sender: senderName,
    sender_avatar: senderAvatar,
    content: `${roomPrefix}[صوت]${audioUrl}`,
    image_url: null
  }]);
  hideLoadingOverlay();
  if (insErr) {
    showToast('تعذر حفظ الرسالة الصوتية في المنتدى', 'error');
    return;
  }
  await fetchSupabaseData();
  showToast('تم إرسال الرسالة الصوتية', 'success');
}

function openImageLightbox(src) {
  if (!isSafeImageSrc(src)) return;
  document.getElementById('lightboxImageTarget').src = src;
  imageLightboxModal.show();
}

async function sendChatMessage() {
  if (!hasPlatformAccess()) return;
  const input = document.getElementById('chatInput');
  let text = input.value.trim();
  if (!text) return;
  if (activeChatReply) {
    text = `↪️ [${activeChatReply.sender}: ${activeChatReply.snippet}]\n${text}`;
  }
  if (currentForumRoom !== 'all') {
    text = `[غرفة:${currentForumRoom}]\n${text}`;
  }
  if (!text) return;

  if (containsBadWords(text)) {
    showToast(currentLang === 'en' ? 'Message blocked by content filter.' : 'عذراً، تحتوي الرسالة على ألفاظ غير لائقة ومرفوضة تلقائياً.', 'error');
    return;
  }

  const senderName = currentUser ? currentUser.name : ((currentAdmin && currentAdmin.name) || 'Admin');
  const senderAvatar = currentUser
    ? (currentUser.avatar_url || '')
    : ((currentAdmin && currentAdmin.avatar_url) || '');

  input.value = '';
  clearChatReply();
  await _supabase.from('chat_messages').insert([{
    sender: senderName,
    sender_avatar: senderAvatar,
    content: text
  }]);
  await fetchSupabaseData();
}

let siteEditModalInstance = null;
let activeEditContext = null;

function getSiteEditModal() {
  const el = document.getElementById('siteEditModal');
  if (!el) return null;
  if (!siteEditModalInstance) siteEditModalInstance = new bootstrap.Modal(el);
  return siteEditModalInstance;
}

function openSiteEditModal(table, id) {
  const modal = getSiteEditModal();
  if (!modal) return;
  const numId = Number(id);

  const titleEl = document.getElementById('siteEditModalTitle');
  const pGrp = document.getElementById('siteEditPrimaryGroup');
  const pLbl = document.getElementById('siteEditPrimaryLabel');
  const pInp = document.getElementById('siteEditPrimaryInput');
  const sGrp = document.getElementById('siteEditSecondaryGroup');
  const sLbl = document.getElementById('siteEditSecondaryLabel');
  const sInp = document.getElementById('siteEditSecondaryInput');
  const uGrp = document.getElementById('siteEditUrlGroup');
  const uLbl = document.getElementById('siteEditUrlLabel');
  const uInp = document.getElementById('siteEditUrlInput');
  const gGrp = document.getElementById('siteEditGradeGroup');
  const gInp = document.getElementById('siteEditGradeInput');

  pGrp.style.display = 'none'; pInp.required = false; pInp.value = '';
  sGrp.style.display = 'none'; sInp.required = false; sInp.value = '';
  uGrp.style.display = 'none'; uInp.required = false; uInp.value = '';
  gGrp.style.display = 'none';

  if (table === 'chat_messages') {
    const item = chatMessages.find(m => Number(m.id) === numId);
    if (!item) return;
    titleEl.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> تعديل الرسالة';
    sGrp.style.display = 'block'; sLbl.textContent = 'نص الرسالة'; sInp.value = item.text || ''; sInp.required = true;
  } else if (table === 'notifications') {
    const item = notifications.find(n => Number(n.id) === numId);
    if (!item) return;
    titleEl.innerHTML = '<i class="fa-solid fa-bullhorn"></i> تعديل الإشعار';
    pGrp.style.display = 'block'; pLbl.textContent = 'عنوان الإشعار'; pInp.value = item.title || ''; pInp.required = true;
    sGrp.style.display = 'block'; sLbl.textContent = 'محتوى الإشعار'; sInp.value = item.content || ''; sInp.required = true;
    gGrp.style.display = 'block'; gInp.value = item.grade || GRADES_LIST[1];
  } else if (table === 'honor_students') {
    const item = honorStudents.find(h => Number(h.id) === numId);
    if (!item) return;
    titleEl.innerHTML = '<i class="fa-solid fa-trophy"></i> تعديل بيانات الطالب المتميز';
    pGrp.style.display = 'block'; pLbl.textContent = 'اسم الطالب'; pInp.value = item.name || ''; pInp.required = true;
    sGrp.style.display = 'block'; sLbl.textContent = 'اللقب / الإنجاز'; sInp.value = item.achievement || ''; sInp.required = true;
    gGrp.style.display = 'block'; gInp.value = item.grade || GRADES_LIST[1];
  } else if (table === 'books') {
    const item = books.find(b => Number(b.id) === numId);
    if (!item) return;
    titleEl.innerHTML = '<i class="fa-solid fa-book"></i> تعديل بيانات الكتاب / المذكرة';
    pGrp.style.display = 'block'; pLbl.textContent = 'اسم الكتاب / المذكرة'; pInp.value = item.title || ''; pInp.required = true;
    uGrp.style.display = 'block'; uLbl.textContent = 'رابط التحميل'; uInp.value = item.url || ''; uInp.required = true;
    gGrp.style.display = 'block'; gInp.value = item.grade || GRADES_LIST[1];
  } else if (table === 'platforms') {
    const item = platforms.find(p => Number(p.id) === numId);
    if (!item) return;
    titleEl.innerHTML = '<i class="fa-solid fa-globe"></i> تعديل المنصة التعليمية';
    pGrp.style.display = 'block'; pLbl.textContent = 'اسم المنصة'; pInp.value = item.title || ''; pInp.required = true;
    uGrp.style.display = 'block'; uLbl.textContent = 'رابط المنصة'; uInp.value = item.url || ''; uInp.required = true;
    gGrp.style.display = 'block'; gInp.value = item.grade || GRADES_LIST[1];
  } else if (table === 'exams') {
    const item = exams.find(ex => Number(ex.id) === numId);
    if (!item) return;
    titleEl.innerHTML = '<i class="fa-solid fa-file-pen"></i> تعديل الاختبار';
    pGrp.style.display = 'block'; pLbl.textContent = 'عنوان الاختبار'; pInp.value = item.title || ''; pInp.required = true;
    uGrp.style.display = 'block'; uLbl.textContent = 'رابط الاختبار'; uInp.value = item.url || ''; uInp.required = true;
    gGrp.style.display = 'block'; gInp.value = item.grade || GRADES_LIST[1];
  } else if (table === 'educational_videos') {
    const item = videos.find(v => Number(v.id) === numId);
    if (!item) return;
    titleEl.innerHTML = '<i class="fa-solid fa-video"></i> تعديل الفيديو التعليمي';
    pGrp.style.display = 'block'; pLbl.textContent = 'عنوان الفيديو'; pInp.value = item.title || ''; pInp.required = true;
    uGrp.style.display = 'block'; uLbl.textContent = 'رابط الفيديو'; uInp.value = item.url || ''; uInp.required = true;
  } else if (table === 'support_team') {
    const item = contactDirectory.find(c => Number(c.id) === numId);
    if (!item) return;
    titleEl.innerHTML = '<i class="fa-solid fa-headset"></i> تعديل بيانات عضو الفريق';
    pGrp.style.display = 'block'; pLbl.textContent = 'الاسم'; pInp.value = item.name || ''; pInp.required = true;
    sGrp.style.display = 'block'; sLbl.textContent = 'الصفة / التخصص'; sInp.value = item.role || ''; sInp.required = true;
  } else if (table === 'profiles') {
    const item = users.find(u => Number(u.id) === numId);
    if (!item) return;
    titleEl.innerHTML = '<i class="fa-solid fa-user-pen"></i> تعديل بيانات العضو';
    pGrp.style.display = 'block'; pLbl.textContent = 'الاسم'; pInp.value = item.name || ''; pInp.required = true;
    if (item.role === 'student') {
      gGrp.style.display = 'block'; gInp.value = item.grade || GRADES_LIST[1];
    }
  } else {
    return;
  }

  activeEditContext = { table, id: numId };
  modal.show();
}

async function handleSiteEditSubmit(e) {
  e.preventDefault();
  if (!activeEditContext) return;
  const { table, id } = activeEditContext;
  const primaryVal = (document.getElementById('siteEditPrimaryInput')?.value || '').trim();
  const secondaryVal = (document.getElementById('siteEditSecondaryInput')?.value || '').trim();
  const urlVal = (document.getElementById('siteEditUrlInput')?.value || '').trim();
  const gradeVal = document.getElementById('siteEditGradeInput')?.value || GRADES_LIST[1];

  let payload = null;
  if (table === 'chat_messages') {
    if (!secondaryVal) return;
    if (containsBadWords(secondaryVal)) {
      showToast(currentLang === 'en' ? 'Filtered words not allowed.' : 'عذراً، النص يحتوي على ألفاظ غير لائقة.', 'error');
      return;
    }
    payload = { content: secondaryVal };
  } else if (table === 'notifications') {
    payload = { title: primaryVal, content: secondaryVal, grade: gradeVal };
  } else if (table === 'honor_students') {
    payload = { name: primaryVal, achievement: secondaryVal, grade: gradeVal };
  } else if (table === 'books' || table === 'platforms' || table === 'exams') {
    payload = { title: primaryVal, url: urlVal, grade: gradeVal };
  } else if (table === 'educational_videos') {
    payload = { title: primaryVal, url: urlVal };
  } else if (table === 'support_team') {
    payload = { name: primaryVal, role: secondaryVal };
  } else if (table === 'profiles') {
    const target = users.find(u => Number(u.id) === id);
    payload = target && target.role === 'student' ? { name: primaryVal, grade: gradeVal } : { name: primaryVal };
  }
  if (!payload) return;

  showLoadingOverlay(t('loadingText'));
  const { error } = await _supabase.from(table).update(payload).eq('id', id);
  hideLoadingOverlay();
  if (error) {
    showToast(error.message, 'error');
    return;
  }

  const modal = getSiteEditModal();
  if (modal) modal.hide();
  activeEditContext = null;
  await fetchSupabaseData();
  showToast(t('savedSuccessMsg'), 'success');
}

async function editChatMessage(msgId) {
  openSiteEditModal('chat_messages', msgId);
}

function deleteChatMessage(msgId) {
  askConfirmation(
    currentLang === 'en' ? 'Delete this message?' : 'هل أنت متأكد من حذف هذه الرسالة؟',
    async () => {
      await _supabase.from('chat_messages').delete().eq('id', Number(msgId));
      await fetchSupabaseData();
      showToast(t('savedSuccessMsg'), 'success');
    }
  );
}

async function handleImageUpload(e) {
  if (!hasPlatformAccess()) return;
  const file = e.target.files[0];
  if (!file) return;
  showLoadingOverlay(t('loadingText'));
  const imgUrl = await uploadImageToSupabase(file, 'chat');
  const senderName = currentUser ? currentUser.name : ((currentAdmin && currentAdmin.name) || 'Admin');
  const senderAvatar = currentUser
    ? (currentUser.avatar_url || '')
    : ((currentAdmin && currentAdmin.avatar_url) || '');

  await _supabase.from('chat_messages').insert([{
    sender: senderName,
    sender_avatar: senderAvatar,
    content: '[صورة]',
    image_url: imgUrl
  }]);
  hideLoadingOverlay();
  await fetchSupabaseData();
  e.target.value = '';
}

// ===================== QUICK QUIZ =====================
const QUICK_ANSWERS = {
  0: { correct: 'html', okKey: 'q0Correct' },
  1: { correct: 'console.log', okKey: 'q1Correct' },
  2: { correct: 'ml', okKey: 'q2Correct' },
  3: { correct: 'radius', okKey: 'q3Correct' }
};
const answeredQuestions = {};

function refreshQuizFeedbackTexts() {
  Object.keys(answeredQuestions).forEach(idx => {
    const feedbackEl = document.getElementById(`quizFeedback${idx}`);
    if (!feedbackEl) return;
    if (answeredQuestions[idx] === true) {
      feedbackEl.textContent = t(QUICK_ANSWERS[idx].okKey);
    } else if (answeredQuestions[idx] === false) {
      feedbackEl.textContent = t('qWrong');
    }
  });
}

function answerQuickQuestion(qIndex, chosenValue, btnEl) {
  const rule = QUICK_ANSWERS[qIndex];
  const feedbackEl = document.getElementById(`quizFeedback${qIndex}`);
  const card = btnEl.closest('.sub-tile');
  const isRight = chosenValue === rule.correct;

  card.querySelectorAll('.quiz-opt-btn').forEach(b => {
    b.classList.remove('btn-success', 'btn-danger', 'text-white');
    b.classList.add('btn-outline-secondary');
  });

  btnEl.classList.remove('btn-outline-secondary');
  if (isRight) {
    btnEl.classList.add('btn-success', 'text-white');
    feedbackEl.className = 'small mt-3 fw-bold text-success';
    feedbackEl.textContent = t(rule.okKey);
    answeredQuestions[qIndex] = true;
  } else {
    btnEl.classList.add('btn-danger', 'text-white');
    feedbackEl.className = 'small mt-3 fw-bold text-danger';
    feedbackEl.textContent = t('qWrong');
    answeredQuestions[qIndex] = false;
  }
  updateScoreBadge();
}

function updateScoreBadge() {
  const total = Object.keys(QUICK_ANSWERS).length;
  const score = Object.values(answeredQuestions).filter(v => v === true).length;
  const answeredCount = Object.keys(answeredQuestions).length;
  const pct = Math.round((answeredCount / total) * 100);

  const badge = document.getElementById('quickQuizScoreBadge');
  if (badge) badge.textContent = `${t('scorePrefix')}: ${score} / ${total}`;

  const bar = document.getElementById('quizProgressBar');
  if (bar) bar.style.width = `${pct}%`;

  const pctLabel = document.getElementById('quizProgressPercent');
  if (pctLabel) pctLabel.textContent = `${pct}%`;

  for (let i = 0; i < total; i++) {
    const dot = document.getElementById(`quizDot${i}`);
    if (!dot) continue;
    dot.classList.remove('correct', 'wrong');
    if (answeredQuestions[i] === true) dot.classList.add('correct');
    else if (answeredQuestions[i] === false) dot.classList.add('wrong');
  }
}

function resetQuickQuiz() {
  Object.keys(answeredQuestions).forEach(k => delete answeredQuestions[k]);
  document.querySelectorAll('#quickQuestionsContainer .quiz-opt-btn').forEach(b => {
    b.classList.remove('btn-success', 'btn-danger', 'text-white');
    b.classList.add('btn-outline-secondary');
  });
  for (let i = 0; i < 4; i++) {
    const fb = document.getElementById(`quizFeedback${i}`);
    if (fb) fb.textContent = '';
  }
  updateScoreBadge();
}

// ===================== NAVIGATION & CODE EDITORS =====================
function toggleNavDrawer() {
  const drawer = document.getElementById('topNavDrawer');
  const backdrop = document.getElementById('topDrawerBackdrop');
  const btn = document.getElementById('drawerTriggerBtn');
  const icon = document.getElementById('drawerTriggerIcon');
  if (!drawer) return;
  const isOpen = drawer.classList.toggle('open');
  if (backdrop) backdrop.classList.toggle('show', isOpen);
  if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  if (icon) icon.className = isOpen ? 'fa-solid fa-angles-up' : 'fa-solid fa-angles-down';
}

function closeNavDrawer() {
  const drawer = document.getElementById('topNavDrawer');
  const backdrop = document.getElementById('topDrawerBackdrop');
  const btn = document.getElementById('drawerTriggerBtn');
  const icon = document.getElementById('drawerTriggerIcon');
  if (!drawer) return;
  drawer.classList.remove('open');
  if (backdrop) backdrop.classList.remove('show');
  if (btn) btn.setAttribute('aria-expanded', 'false');
  if (icon) icon.className = 'fa-solid fa-angles-down';
}

function toggleEditorsSubmenu(e, btnEl) {
  if (e) e.preventDefault();
  const submenu = document.getElementById('editorsSubmenu');
  const chevron = document.getElementById('editorsChevron');
  if (!submenu) return;
  const isOpen = submenu.classList.toggle('open');
  if (chevron) chevron.classList.toggle('rotated', isOpen);
  if (btnEl) btnEl.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
}

function openEditorMode(e, mode, el) {
  if (e) e.preventDefault();
  if (!hasPlatformAccess()) {
    closeNavDrawer();
    showToast(t('protectedAlert'), 'warning');
    showAuthModal('login');
    return;
  }

  currentEditorMode = mode;
  document.querySelectorAll('.main-container > section').forEach(sec => sec.style.display = 'none');
  document.getElementById('editorsStudioSection').style.display = 'flex';

  document.querySelectorAll('#topNavDrawer .drawer-nav-link').forEach(link => link.classList.remove('active'));
  const submenu = document.getElementById('editorsSubmenu');
  const chevron = document.getElementById('editorsChevron');
  if (submenu) submenu.classList.add('open');
  if (chevron) chevron.classList.add('rotated');

  document.querySelectorAll('.editor-sub-link').forEach(item => {
    item.classList.toggle('active-mode', item.getAttribute('data-editor') === mode);
  });
  if (el) el.classList.add('active-mode');

  document.querySelectorAll('.studio-mode-pane').forEach(p => p.style.display = 'none');
  const titleMap = {
    'html': '<i class="fa-brands fa-html5 text-danger"></i> HTML Editor',
    'css': '<i class="fa-brands fa-css3-alt text-primary"></i> CSS Editor',
    'html-css': '<i class="fa-solid fa-laptop-code text-info"></i> HTML & CSS Live Studio',
    'js': '<i class="fa-brands fa-js text-warning"></i> JavaScript Console',
    'python': '<i class="fa-brands fa-python text-warning"></i> Python Sandbox'
  };
  const paneMap = {
    'html': 'studioModeHtml',
    'css': 'studioModeCss',
    'html-css': 'studioModeHtmlCss',
    'js': 'studioModeJs',
    'python': 'studioModePython'
  };

  document.getElementById('activeEditorTitle').innerHTML = titleMap[mode] || 'Editors';
  const activePane = document.getElementById(paneMap[mode]);
  if (activePane) activePane.style.display = 'block';

  ['html', 'css', 'html-css', 'js', 'python'].forEach(m => {
    const b = document.getElementById(`editorModeBtn-${m}`);
    if (b) {
      b.style.outline = (m === mode) ? '2px solid var(--accent-primary)' : 'none';
      b.style.outlineOffset = '2px';
    }
  });

  if (mode === 'html') runHtmlOnlyCode();
  if (mode === 'css') runCssOnlyCode();
  if (mode === 'html-css') saveStudentSiteCode();

  closeNavDrawer();
}

function insertTemplate(mode, type) {
  if (mode === 'html') {
    const el = document.getElementById('htmlOnlyInput');
    el.value = type === 'card'
      ? `<div style="font-family:sans-serif; padding:20px; border:1px solid #cbd5e1; border-radius:14px; max-width:340px;">\n  <h3 style="margin-top:0; color:#3b49df;">Global Code & AI</h3>\n  <p>HTML Structure Practice Card</p>\n  <button style="padding:8px 16px; border:none; border-radius:8px; background:#3b49df; color:#fff;">Start</button>\n</div>`
      : `<form style="font-family:sans-serif; display:grid; gap:10px; max-width:320px;">\n  <label>Student Name</label>\n  <input type="text" placeholder="Enter name" style="padding:8px; border-radius:8px; border:1px solid #94a3b8;">\n  <button type="button" style="padding:8px; background:#059669; color:#fff; border:none; border-radius:8px;">Submit</button>\n</form>`;
    runHtmlOnlyCode();
  } else if (mode === 'css') {
    const el = document.getElementById('cssOnlyInput');
    el.value = type === 'gradient'
      ? `.demo-box {\n  padding: 24px;\n  border-radius: 18px;\n  background: linear-gradient(135deg, #3b49df, #0891b2);\n  color: #ffffff;\n  font-family: sans-serif;\n  text-align: center;\n}`
      : `.demo-box {\n  padding: 24px;\n  border-radius: 22px;\n  background: #ffffff;\n  color: #0f172a;\n  border: 2px solid #3b49df;\n  box-shadow: 0 14px 30px rgba(59, 73, 223, 0.25);\n  font-family: sans-serif;\n}`;
    runCssOnlyCode();
  } else if (mode === 'html-css') {
    document.getElementById('studentSiteCode').value = `<div class="profile-card">\n  <h2>Ahmed Sabry</h2>\n  <p>Front-End & AI Student</p>\n</div>`;
    document.getElementById('combinedCssCode').value = `.profile-card {\n  font-family: sans-serif;\n  padding: 22px;\n  border-radius: 16px;\n  background: #0f172a;\n  color: #f8fafc;\n  border-left: 5px solid #22d3ee;\n}`;
    saveStudentSiteCode();
  } else if (mode === 'js') {
    const el = document.getElementById('jsCodeInput');
    el.value = type === 'loop'
      ? `for (let i = 1; i <= 5; i++) {\n  console.log("Step #" + i);\n}`
      : `function calcAverage(a, b, c) {\n  return (a + b + c) / 3;\n}\nconsole.log("Average:", calcAverage(90, 95, 100));`;
  } else if (mode === 'python') {
    const el = document.getElementById('pythonCodeInput');
    el.value = type === 'hello'
      ? `print("Welcome to Global Code and AI Academy")\nprint("Python Sandbox Ready")`
      : `score = 95\nbonus = 5\nprint("Total Score:", score + bonus)`;
  }
}

function copyCode(textareaId) {
  const el = document.getElementById(textareaId);
  if (!el) return;
  navigator.clipboard?.writeText(el.value);
  showToast(t('copiedMsg'), 'success');
}

function clearCode(textareaId, callback) {
  const el = document.getElementById(textareaId);
  if (!el) return;
  el.value = '';
  if (typeof callback === 'function') callback();
}

function updateCursorMeta(textareaId, metaId) {
  const el = document.getElementById(textareaId);
  const meta = document.getElementById(metaId);
  if (!el || !meta) return;
  const lines = el.value.split('\n').length;
  meta.textContent = `Lines: ${lines} • Chars: ${el.value.length}`;
}

function runHtmlOnlyCode() {
  const rawHtml = (document.getElementById('htmlOnlyInput').value || '<h3>HTML Preview</h3>')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  document.getElementById('htmlOnlyPreview').srcdoc = `<!DOCTYPE html><html><body style="padding:14px;">${rawHtml}</body></html>`;
}

function runCssOnlyCode() {
  const rawCss = (document.getElementById('cssOnlyInput').value || '.demo-box { padding: 18px; background: #3b49df; color: #fff; border-radius: 12px; }')
    .replace(/<\/style>/gi, '');
  document.getElementById('cssOnlyPreview').srcdoc = `<!DOCTYPE html><html><head><style>${rawCss}</style></head><body style="padding:16px;"><div class="demo-box"><h3>CSS Sample Element</h3><p>Live CSS styling box (.demo-box)</p></div></body></html>`;
}

function saveStudentSiteCode() {
  const html = (document.getElementById('studentSiteCode').value || '<div class="card"><h3>HTML &amp; CSS</h3></div>')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  const css = (document.getElementById('combinedCssCode').value || '.card { padding: 18px; background: #eef2ff; border-radius: 12px; }')
    .replace(/<\/style>/gi, '');
  document.getElementById('sitePreview').srcdoc = `<!DOCTYPE html><html><head><style>${css}</style></head><body style="padding:14px;">${html}</body></html>`;
}

// Sandboxed JS execution inside an isolated iframe (no access to parent DOM, _supabase, or sessionStorage)
let jsRunNonce = 0;
window.addEventListener('message', (event) => {
  const frame = document.getElementById('jsSandboxFrame');
  if (!frame || event.source !== frame.contentWindow) return;
  const payload = event.data;
  if (!payload || payload.type !== 'js-sandbox-result' || payload.nonce !== jsRunNonce) return;
  const out = document.getElementById('jsOutput');
  if (out) out.innerText = payload.output || 'Done.';
});

function runJsCode() {
  const code = document.getElementById('jsCodeInput').value;
  const out = document.getElementById('jsOutput');
  const frame = document.getElementById('jsSandboxFrame');
  if (!out || !frame) return;

  out.innerText = '...';
  jsRunNonce += 1;
  const currentNonce = jsRunNonce;
  const encoded = JSON.stringify(code);

  frame.srcdoc = `<!DOCTYPE html><html><body><script>
    (function() {
      const logs = [];
      const customConsole = {
        log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
        error: (...args) => logs.push('Error: ' + args.join(' ')),
        warn: (...args) => logs.push('Warn: ' + args.join(' '))
      };
      try {
        const fn = new Function('console', '"use strict";\\n' + ${encoded});
        fn(customConsole);
        parent.postMessage({ type: 'js-sandbox-result', nonce: ${currentNonce}, output: logs.join('\\n') || 'Done.' }, '*');
      } catch (err) {
        parent.postMessage({ type: 'js-sandbox-result', nonce: ${currentNonce}, output: 'Error: ' + err.message }, '*');
      }
    })();
  <\/script></body></html>`;
}

function safeEvalArithmetic(expr) {
  const cleaned = String(expr || '').replace(/\s+/g, '');
  if (!/^[0-9+\-*/().]+$/.test(cleaned)) throw new Error('Unsupported expression');
  let pos = 0;
  function parseExpr() {
    let val = parseTerm();
    while (cleaned[pos] === '+' || cleaned[pos] === '-') {
      const op = cleaned[pos++];
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }
  function parseTerm() {
    let val = parseFactor();
    while (cleaned[pos] === '*' || cleaned[pos] === '/') {
      const op = cleaned[pos++];
      const right = parseFactor();
      if (op === '/' && right === 0) throw new Error('ZeroDivisionError');
      val = op === '*' ? val * right : val / right;
    }
    return val;
  }
  function parseFactor() {
    if (cleaned[pos] === '(') {
      pos++;
      const val = parseExpr();
      if (cleaned[pos++] !== ')') throw new Error('SyntaxError');
      return val;
    }
    if (cleaned[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    const match = cleaned.slice(pos).match(/^[0-9]+(\.[0-9]+)?/);
    if (!match) throw new Error('SyntaxError');
    pos += match[0].length;
    return Number(match[0]);
  }
  const result = parseExpr();
  if (pos !== cleaned.length) throw new Error('SyntaxError');
  return result;
}

function runPythonCode() {
  const code = document.getElementById('pythonCodeInput').value;
  const out = document.getElementById('pythonOutput');
  out.innerText = '';
  try {
    const lines = code.split('\n');
    const outputLines = [];
    const vars = {};

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;

      const assignMatch = line.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
      if (assignMatch && !line.startsWith('print')) {
        const varName = assignMatch[1];
        const expr = assignMatch[2].trim();
        if ((expr.startsWith('"') && expr.endsWith('"')) || (expr.startsWith("'") && expr.endsWith("'"))) {
          vars[varName] = expr.slice(1, -1);
        } else if (/^[0-9+\-*/().\s]+$/.test(expr)) {
          vars[varName] = safeEvalArithmetic(expr);
        } else if (expr in vars) {
          vars[varName] = vars[expr];
        }
        continue;
      }

      const printMatch = line.match(/^print\((.*)\)$/);
      if (printMatch) {
        const inner = printMatch[1].trim();
        const parts = inner.split(',').map(part => {
          const p = part.trim();
          if ((p.startsWith('"') && p.endsWith('"')) || (p.startsWith("'") && p.endsWith("'"))) {
            return p.slice(1, -1);
          }
          if (p in vars) return String(vars[p]);
          const replaced = p.replace(/\b([a-zA-Z_]\w*)\b/g, (m) => (m in vars && typeof vars[m] === 'number') ? vars[m] : m);
          if (/^[0-9+\-*/().\s]+$/.test(replaced)) {
            return String(safeEvalArithmetic(replaced));
          }
          return p;
        });
        outputLines.push(parts.join(' '));
      }
    }
    out.innerText = outputLines.join('\n') || 'Done.';
  } catch (e) {
    out.innerText = 'Error: ' + e.message;
  }
}

function showSection(e, sectionId, element) {
  if (e) e.preventDefault();
  const protectedSections = ['booksSection', 'videosSection', 'platformsSection', 'examsSection', 'scheduleSection', 'forumSection', 'profileSection', 'settingsSection'];
  if (protectedSections.includes(sectionId) && !hasPlatformAccess()) {
    closeNavDrawer();
    showToast(t('protectedAlert'), 'warning');
    showAuthModal('login');
    return;
  }

  document.querySelectorAll('.main-container > section').forEach(sec => sec.style.display = 'none');
  document.getElementById(sectionId).style.display = 'flex';
  document.querySelectorAll('#topNavDrawer .drawer-nav-link').forEach(link => link.classList.remove('active'));
  document.querySelectorAll('.editor-sub-link').forEach(item => item.classList.remove('active-mode'));
  if (element) element.classList.add('active');
  if (sectionId === 'forumSection') renderChat();
  if (sectionId === 'scheduleSection') renderLiveSchedules();
  try { sessionStorage.setItem('academy_last_section', sectionId); } catch (_) {}

  closeNavDrawer();
}

// ===================== AUTHENTICATION & LOCKING (SUPABASE) =====================
function openAdminAccess() {
  if (isAdminLoggedIn) {
    showSection(null, 'adminSection', null);
    loadAdminDashboard();
  } else {
    toggleStaffRequestView(false);
    adminAuthModal.show();
  }
}

function toggleStaffRequestView(showRequest) {
  const loginView = document.getElementById('adminLoginView');
  const reqView = document.getElementById('staffRequestView');
  const modalTitle = document.getElementById('adminModalTitle');
  if (!loginView || !reqView) return;
  if (showRequest) {
    loginView.style.display = 'none';
    reqView.style.display = 'block';
    if (modalTitle) modalTitle.innerText = t('staffJoinBtn');
  } else {
    loginView.style.display = 'block';
    reqView.style.display = 'none';
    if (modalTitle) modalTitle.innerText = t('adminModalTitle');
  }
}

function openUnlockRequestModal(accountType) {
  document.getElementById('unlockAccountType').value = accountType || 'student';
  if (accountType === 'admin') {
    const phoneVal = document.getElementById('adminPhoneInput').value.trim();
    if (phoneVal) document.getElementById('unlockPhoneInput').value = phoneVal;
    if (adminAuthModal) adminAuthModal.hide();
  } else {
    const phoneVal = document.getElementById('loginPhone').value.trim();
    if (phoneVal) document.getElementById('unlockPhoneInput').value = phoneVal;
    if (authModal) authModal.hide();
  }
  unlockRequestModal.show();
}

async function submitUnlockRequest(e) {
  e.preventDefault();
  const accountType = document.getElementById('unlockAccountType').value;
  const name = document.getElementById('unlockNameInput').value.trim();
  const phone = normalizePhone(document.getElementById('unlockPhoneInput').value);
  const note = document.getElementById('unlockNoteInput').value.trim();
  const deviceInfo = await getDetailedDeviceInfo();

  showLoadingOverlay(t('loadingText'));
  const { error } = await _supabase.from('unlock_requests').insert([{
    account_type: accountType,
    name,
    phone,
    note: note || '-',
    device_info: deviceInfo,
    status: 'pending'
  }]);
  hideLoadingOverlay();

  if (error) {
    showToast(error.message, 'error');
    return;
  }

  await logAction(`طلب فك قفل حساب (${accountType === 'admin' ? 'أدمن' : 'طالب'}): ${name}`, accountType === 'admin' ? 'admin' : 'student', name);
  e.target.reset();
  unlockRequestModal.hide();
  await fetchSupabaseData();
  showToast(t('savedSuccessMsg'), 'success');
}

async function handleStaffJoinRequest(e) {
  e.preventDefault();
  const name = document.getElementById('staffReqName').value.trim();
  const email = document.getElementById('staffReqEmail').value.trim();
  const phone = normalizePhone(document.getElementById('staffReqPhone').value);
  const pass = document.getElementById('staffReqPass').value.trim();
  const role = document.getElementById('staffReqRole').value;
  const roleLabel = role === 'admin' ? t('roleAdmin') : t('roleAssistant');

  showLoadingOverlay(t('loadingText'));
  const { data: existing } = await _supabase.from('profiles').select('id').eq('phone', phone);
  if (existing && existing.length > 0) {
    hideLoadingOverlay();
    showToast(currentLang === 'en' ? 'Phone already exists' : 'رقم الهاتف مسجل بالفعل', 'error');
    return;
  }

  const passHash = await hashPassword(pass);
  const deviceSummary = await getDetailedDeviceInfo();

  const { error } = await _supabase.from('profiles').insert([{
    name,
    username: email,
    role,
    grade: roleLabel,
    phone,
    parent_phone: '-',
    optional_email: email,
    pass_hash: passHash,
    device_info: deviceSummary,
    failed_attempts: 0,
    status: 'pending'
  }]);

  hideLoadingOverlay();
  if (error) {
    showToast(error.message, 'error');
    return;
  }

  await logAction(`طلب انضمام لفريق العمل (${roleLabel}): ${name}`, 'admin', name);
  e.target.reset();
  toggleStaffRequestView(false);
  adminAuthModal.hide();
  showToast(t('savedSuccessMsg'), 'success');
  await fetchSupabaseData();
}

async function checkAdminAuth(e) {
  e.preventDefault();
  const phoneInput = normalizePhone(document.getElementById('adminPhoneInput').value);
  const passInput = document.getElementById('adminPassInput').value.trim();
  const passHash = await hashPassword(passInput);

  showLoadingOverlay(t('loadingText'));

  // 1. Check admins table
  const { data: adminByPhone } = await _supabase
    .from('admins')
    .select('id, name, phone, role, status, failed_attempts, avatar_url, pass_hash')
    .eq('phone', phoneInput)
    .maybeSingle();

  if (adminByPhone) {
    if (adminByPhone.status === 'locked') {
      hideLoadingOverlay();
      showToast(t('unlockModalSub'), 'error');
      return;
    }
    if (adminByPhone.pass_hash === passHash) {
      const deviceSummary = await getDetailedDeviceInfo();
      await _supabase
        .from('admins')
        .update({ failed_attempts: 0, device_info: deviceSummary })
        .eq('id', adminByPhone.id);

      isAdminLoggedIn = true;
      currentAdmin = sanitizeSessionUser({ ...adminByPhone, device_info: deviceSummary });
      currentAdminRole = adminByPhone.role || 'admin';
      sessionStorage.setItem('admin_logged_in', 'true');
      sessionStorage.setItem('admin_id', String(adminByPhone.id));
      sessionStorage.setItem('admin_source', 'admins');
      sessionStorage.setItem('admin_role', currentAdminRole);
      sessionStorage.setItem('admin_name', adminByPhone.name || 'Admin');

      adminAuthModal.hide();
      await logAction(`دخول الأدمن السحابي (${adminByPhone.name}) • ${deviceSummary}`, 'admin', adminByPhone.name);
      await fetchSupabaseData();
      hideLoadingOverlay();
      showSection(null, 'adminSection', null);
      loadAdminDashboard();
      showToast(`${t('welcomePrefix')} ${adminByPhone.name} • ${t('loginSuccessToast')}`, 'success');
      return;
    } else {
      const nextAttempts = (adminByPhone.failed_attempts || 0) + 1;
      const shouldLock = nextAttempts >= MAX_LOGIN_ATTEMPTS;
      await _supabase
        .from('admins')
        .update({ failed_attempts: nextAttempts, status: shouldLock ? 'locked' : (adminByPhone.status || 'approved') })
        .eq('id', adminByPhone.id);
      if (shouldLock) {
        await logAction(`إيقاف حساب أدمن بعد 5 محاولات خاطئة (${adminByPhone.name})`, 'admin', adminByPhone.name);
      }
      hideLoadingOverlay();
      showToast(shouldLock ? t('unlockModalSub') : `Invalid credentials (${nextAttempts}/${MAX_LOGIN_ATTEMPTS})`, 'error');
      return;
    }
  }

  // 2. Check staff in profiles table
  const { data: staffByPhone } = await _supabase
    .from('profiles')
    .select('id, name, phone, role, status, failed_attempts, avatar_url, pass_hash')
    .eq('phone', phoneInput)
    .in('role', ['admin', 'assistant_admin'])
    .maybeSingle();

  if (staffByPhone) {
    if (staffByPhone.status === 'locked') {
      hideLoadingOverlay();
      showToast(t('unlockModalSub'), 'error');
      return;
    }
    if (staffByPhone.status !== 'approved') {
      hideLoadingOverlay();
      showToast('Account pending approval', 'warning');
      return;
    }
    if (staffByPhone.pass_hash === passHash) {
      const deviceSummary = await getDetailedDeviceInfo();
      await _supabase
        .from('profiles')
        .update({ failed_attempts: 0, device_info: deviceSummary })
        .eq('id', staffByPhone.id);

      isAdminLoggedIn = true;
      currentAdmin = sanitizeSessionUser({ ...staffByPhone, device_info: deviceSummary });
      currentAdminRole = staffByPhone.role;
      sessionStorage.setItem('admin_logged_in', 'true');
      sessionStorage.setItem('admin_id', String(staffByPhone.id));
      sessionStorage.setItem('admin_source', 'profiles');
      sessionStorage.setItem('admin_role', staffByPhone.role);
      sessionStorage.setItem('admin_name', staffByPhone.name);

      adminAuthModal.hide();
      await logAction(`دخول مشرف (${staffByPhone.name}) • ${deviceSummary}`, 'admin', staffByPhone.name);
      await fetchSupabaseData();
      hideLoadingOverlay();
      showSection(null, 'adminSection', null);
      loadAdminDashboard();
      showToast(`${t('welcomePrefix')} ${staffByPhone.name} • ${t('loginSuccessToast')}`, 'success');
      return;
    } else {
      const nextAttempts = (staffByPhone.failed_attempts || 0) + 1;
      const shouldLock = nextAttempts >= MAX_LOGIN_ATTEMPTS;
      await _supabase
        .from('profiles')
        .update({ failed_attempts: nextAttempts, status: shouldLock ? 'locked' : staffByPhone.status })
        .eq('id', staffByPhone.id);
      if (shouldLock) {
        await logAction(`إيقاف حساب مشرف بعد 5 محاولات خاطئة (${staffByPhone.name})`, 'admin', staffByPhone.name);
      }
      hideLoadingOverlay();
      showToast(shouldLock ? t('unlockModalSub') : `Invalid credentials (${nextAttempts}/${MAX_LOGIN_ATTEMPTS})`, 'error');
      return;
    }
  }

  hideLoadingOverlay();
  showToast('Invalid credentials', 'error');
}

function adminLogout() {
  clearAdminSession();
  updateUI();
  showSection(null, 'homeSection', document.getElementById('nav-homeSection'));
}

function showAuthModal(type, event) {
  if (event) event.preventDefault();
  document.getElementById('loginForm').style.display = type === 'login' ? 'block' : 'none';
  document.getElementById('registerForm').style.display = type === 'register' ? 'block' : 'none';
  document.getElementById('authModalTitle').innerText = type === 'login' ? t('loginBtn') : t('registerBtn');
  authModal.show();
}

function toggleGradeSelect() {
  const isStudent = document.getElementById('regRole').value === 'student';
  const selectedGrade = document.getElementById('regGrade')?.value || '';
  const showGrade2Extras = isStudent && selectedGrade === GRADES_LIST[1];

  document.getElementById('gradeGroup').style.display = isStudent ? 'block' : 'none';
  document.getElementById('parentPhoneGroup').style.display = isStudent ? 'block' : 'none';

  const sysGrp = document.getElementById('systemGroup');
  const trkGrp = document.getElementById('trackGroup');
  if (sysGrp) sysGrp.style.display = showGrade2Extras ? 'block' : 'none';
  if (trkGrp) trkGrp.style.display = showGrade2Extras ? 'block' : 'none';

  const parentInp = document.getElementById('regParentPhone');
  const sysInp = document.getElementById('regSystem');
  const trkInp = document.getElementById('regTrack');
  if (parentInp) parentInp.required = isStudent;
  if (sysInp) sysInp.required = showGrade2Extras;
  if (trkInp) trkInp.required = showGrade2Extras;
}

let currentRegStep = 1;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function showRegisterStep(stepNum) {
  currentRegStep = stepNum;
  [1, 2, 3, 4].forEach(n => {
    const pane = document.getElementById(`regStep${n}`);
    const pill = document.getElementById(`regStepIndicator${n}`);
    if (pane) pane.style.display = n === stepNum ? 'block' : 'none';
    if (pill) {
      pill.classList.remove('active', 'done');
      if (n === stepNum) pill.classList.add('active');
      else if (n < stepNum) pill.classList.add('done');
    }
  });
}

function validateRegisterEmailLive() {
  const emailEl = document.getElementById('regEmail');
  const fb = document.getElementById('regEmailFeedback');
  if (!emailEl || !fb) return true;
  const val = emailEl.value.trim();
  if (!val) {
    fb.textContent = '';
    return false;
  }
  const ok = EMAIL_REGEX.test(val);
  fb.textContent = ok ? 'البريد الإلكتروني صالح ✓' : 'يرجى إدخال بريد إلكتروني صحيح (مثال: name@example.com)';
  fb.className = ok ? 'd-block mt-1 text-success fw-semibold' : 'd-block mt-1 text-danger fw-semibold';
  return ok;
}

function nextRegisterStep(targetStep) {
  const currentPane = document.getElementById(`regStep${currentRegStep}`);
  if (currentPane) {
    const inputs = currentPane.querySelectorAll('input[required], select[required]');
    for (const inp of inputs) {
      if (inp.closest('#gradeGroup')?.style.display === 'none') continue;
      if (inp.closest('#systemGroup')?.style.display === 'none') continue;
      if (inp.closest('#trackGroup')?.style.display === 'none') continue;
      if (inp.closest('#parentPhoneGroup')?.style.display === 'none') continue;
      if (!inp.value.trim() || !inp.checkValidity()) {
        inp.reportValidity();
        return;
      }
    }
  }
  if (currentRegStep === 3) {
    const emailEl = document.getElementById('regEmail');
    if (emailEl && !EMAIL_REGEX.test(emailEl.value.trim())) {
      validateRegisterEmailLive();
      emailEl.focus();
      showToast('يرجى إدخال بريد إلكتروني صحيح', 'error');
      return;
    }
  }
  showRegisterStep(targetStep);
}

function prevRegisterStep(targetStep) {
  showRegisterStep(targetStep);
}

async function handleRegister(e) {
  e.preventDefault();
  const role = document.getElementById('regRole').value;
  const phone = normalizePhone(document.getElementById('regPhone').value);
  const email = (document.getElementById('regEmail')?.value || '').trim();
  const pass = document.getElementById('regPass').value.trim();
  const passConfirm = document.getElementById('regPassConfirm').value.trim();

  if (!EMAIL_REGEX.test(email)) {
    showRegisterStep(3);
    validateRegisterEmailLive();
    showToast('يرجى إدخال بريد إلكتروني صحيح', 'error');
    return;
  }

  if (pass.length < 6) {
    showToast('كلمة المرور يجب أن لا تقل عن 6 أحرف', 'error');
    return;
  }

  if (pass !== passConfirm) {
    showToast(currentLang === 'en' ? 'Passwords do not match' : 'كلمتا المرور غير متطابقتين', 'error');
    return;
  }

  showLoadingOverlay(t('loadingText'));
  const { data: existing } = await _supabase.from('profiles').select('id').eq('phone', phone);
  if (existing && existing.length > 0) {
    hideLoadingOverlay();
    showRegisterStep(3);
    showToast(currentLang === 'en' ? 'Phone already registered' : 'رقم الهاتف مسجل بالفعل', 'error');
    return;
  }

  const firstName = (document.getElementById('regFirstName')?.value || '').trim();
  const secondName = (document.getElementById('regSecondName')?.value || '').trim();
  const thirdName = (document.getElementById('regThirdName')?.value || '').trim();
  const fourthName = (document.getElementById('regFourthName')?.value || '').trim();
  const name = [firstName, secondName, thirdName, fourthName].filter(Boolean).join(' ');
  const username = document.getElementById('regUsername').value.trim();
  const grade = role === 'student' ? document.getElementById('regGrade').value : t('roleTeacher');
  const isGrade2Student = role === 'student' && grade === GRADES_LIST[1];
  const systemType = isGrade2Student ? (document.getElementById('regSystem')?.value || '') : '';
  const track = isGrade2Student ? (document.getElementById('regTrack')?.value || '') : '';
  if (systemType) sessionStorage.setItem('academy_pending_system', systemType);
  if (track) sessionStorage.setItem('academy_pending_track', track);
  const parent_phone = role === 'student' ? document.getElementById('regParentPhone').value.trim() : '-';
  const deviceSummary = await getDetailedDeviceInfo();
  const passHash = await hashPassword(pass);

  const { error } = await _supabase.from('profiles').insert([{
    name,
    username,
    role,
    grade,
    phone,
    parent_phone,
    optional_email: email,
    pass_hash: passHash,
    device_info: deviceSummary,
    failed_attempts: 0,
    status: 'pending'
  }]);

  hideLoadingOverlay();
  if (error) {
    showToast(error.message, 'error');
    return;
  }

  await logAction(`طلب انضمام جديد (${role === 'teacher' ? 'معلم' : 'طالب'}): ${name}${systemType ? ' • ' + systemType : ''}${track ? ' • ' + track : ''} • ${deviceSummary}`, role, name);
  e.target.reset();
  showRegisterStep(1);
  authModal.hide();
  showToast(t('savedSuccessMsg'), 'success');
  await fetchSupabaseData();
}

async function handleLogin(e) {
  e.preventDefault();
  const phone = normalizePhone(document.getElementById('loginPhone').value);
  const pass = document.getElementById('loginPass').value.trim();
  const passHash = await hashPassword(pass);

  showLoadingOverlay(t('loadingText'));

  const { data: u } = await _supabase
    .from('profiles')
    .select('id, name, username, role, grade, phone, parent_phone, optional_email, avatar_url, device_info, status, failed_attempts, pass_hash, created_at')
    .eq('phone', phone)
    .maybeSingle();

  if (!u) {
    hideLoadingOverlay();
    showToast('Invalid credentials', 'error');
    return;
  }

  if (u.status === 'locked') {
    hideLoadingOverlay();
    showToast(t('unlockModalSub'), 'error');
    return;
  }

  if (u.pass_hash !== passHash) {
    const nextAttempts = (u.failed_attempts || 0) + 1;
    const shouldLock = nextAttempts >= MAX_LOGIN_ATTEMPTS;
    await _supabase
      .from('profiles')
      .update({
        failed_attempts: nextAttempts,
        status: shouldLock ? 'locked' : u.status
      })
      .eq('id', u.id);

    if (shouldLock) {
      await logAction(`إيقاف الحساب مؤقتاً بعد 5 محاولات خاطئة (${u.name})`, u.role, u.name);
    }
    hideLoadingOverlay();
    showToast(shouldLock ? t('unlockModalSub') : `Invalid credentials (${nextAttempts}/${MAX_LOGIN_ATTEMPTS})`, 'error');
    return;
  }

  if (u.status !== 'approved') {
    hideLoadingOverlay();
    showToast(currentLang === 'en' ? 'Account pending approval' : 'الحساب قيد المراجعة من الإدارة', 'warning');
    return;
  }

  const deviceSummary = await getDetailedDeviceInfo();
  await _supabase
    .from('profiles')
    .update({ failed_attempts: 0, device_info: deviceSummary })
    .eq('id', u.id);

  currentUser = sanitizeSessionUser({ ...u, device_info: deviceSummary });
  sessionStorage.setItem('academy_user_id', String(u.id));
  authModal.hide();

  await logAction(`دخول (${u.role === 'teacher' ? 'معلم' : 'طالب'}): ${u.name} • ${deviceSummary}`, u.role, u.name);
  await fetchSupabaseData();
  hideLoadingOverlay();
  showToast(`${t('welcomePrefix')} ${u.name} • ${t('loginSuccessToast')}`, 'success');
  setTimeout(() => maybePromptGuidedTour(u.id), 650);
}

function logout() {
  currentUser = null;
  sessionStorage.removeItem('academy_user_id');
  updateUI();
  showSection(null, 'homeSection', document.getElementById('nav-homeSection'));
}

function toggleProfileGradeSelect() {
  const isTeacher = currentUser && currentUser.role === 'teacher';
  const grade = document.getElementById('profGrade')?.value || '';
  const isGrade2 = !isTeacher && grade === 'الصف الثاني الثانوي';
  const sysGroup = document.getElementById('profSystemGroup');
  const trkGroup = document.getElementById('profTrackGroup');
  if (sysGroup) sysGroup.style.display = isGrade2 ? 'block' : 'none';
  if (trkGroup) trkGroup.style.display = isGrade2 ? 'block' : 'none';
}

async function updateProfile(e) {
  e.preventDefault();
  if (!currentUser) return;
  const isTeacher = currentUser.role === 'teacher';
  const name = document.getElementById('profName').value.trim();
  const username = document.getElementById('profUsername').value.trim();
  const phone = normalizePhone(document.getElementById('profPhone').value);
  const parent_phone = isTeacher ? '' : normalizePhone(document.getElementById('profParentPhone').value);
  const optional_email = (document.getElementById('profOptionalEmail')?.value || '').trim();
  const newPass = document.getElementById('profPass').value.trim();

  if (!name || !phone) {
    showFormFeedback('profileFormFeedback', 'يرجى إدخال الاسم ورقم الهاتف بشكل صحيح', true);
    return;
  }
  if (optional_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(optional_email)) {
    showFormFeedback('profileFormFeedback', 'يرجى إدخال بريد إلكتروني صحيح', true);
    return;
  }

  const grade = isTeacher ? (currentUser.grade || 'الصف الثاني الثانوي') : (document.getElementById('profGrade')?.value || currentUser.grade || 'الصف الثاني الثانوي');
  const isGrade2Student = !isTeacher && grade === 'الصف الثاني الثانوي';
  const system_type = isGrade2Student ? (document.getElementById('profSystem')?.value || '') : '';
  const track = isGrade2Student ? (document.getElementById('profTrack')?.value || '') : '';

  const updates = { name, username, phone, parent_phone, optional_email, grade, system_type, track };
  if (newPass) {
    updates.pass_hash = await hashPassword(newPass);
  }

  showLoadingOverlay(t('loadingText'));
  let { error } = await _supabase.from('profiles').update(updates).eq('id', currentUser.id);
  if (error && /column|system_type|track/i.test(error.message || '')) {
    const fallbackUpdates = { name, username, phone, parent_phone, optional_email, grade };
    if (updates.pass_hash) fallbackUpdates.pass_hash = updates.pass_hash;
    const retry = await _supabase.from('profiles').update(fallbackUpdates).eq('id', currentUser.id);
    error = retry.error;
  }
  hideLoadingOverlay();

  if (error) {
    showFormFeedback('profileFormFeedback', error.message, true);
    showToast(error.message, 'error');
    return;
  }

  currentUser = sanitizeSessionUser({ ...currentUser, ...updates });
  document.getElementById('profPass').value = '';
  await fetchSupabaseData();
  updateUIForAuth();
  showFormFeedback('profileFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

// ===================== NOTIFICATIONS, HONOR & CONTENT =====================
function toggleNotificationDropdown() {
  const dd = document.getElementById('notificationDropdown');
  if (dd) dd.classList.toggle('show');
}

let showAllDropdownNotifs = false;
let showAllHomeNotifs = false;

function toggleAllDropdownNotifs(e) {
  if (e) e.stopPropagation();
  showAllDropdownNotifs = !showAllDropdownNotifs;
  renderDropdownNotifications();
}

function toggleAllHomeNotifs() {
  showAllHomeNotifs = !showAllHomeNotifs;
  renderHomeNotifications();
}

function renderDropdownNotifications() {
  const badge = document.getElementById('notificationBadge');
  const list = document.getElementById('dropdownNotificationsList');
  if (!badge || !list) return;

  if (notifications.length > 0) {
    badge.style.display = 'inline-block';
    badge.innerText = notifications.length > 99 ? '99+' : notifications.length;
    const visible = showAllDropdownNotifs ? notifications : notifications.slice(0, 1);
    const itemsHtml = visible.map(n => {
      const rawContent = String(n.content || '').trim();
      const snippet = rawContent.length > 85 ? `${rawContent.slice(0, 85)}…` : rawContent;
      return `
      <div class="notif-item-card">
        <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
          <strong class="small text-primary d-flex align-items-center gap-1">
            <i class="fa-solid fa-circle-dot" style="font-size:0.5rem;"></i>
            <span>${escapeHtml(n.title)}</span>
          </strong>
          <span class="badge bg-primary-subtle text-primary flex-shrink-0" style="font-size:0.62rem;">${escapeHtml(n.grade || 'الكل')}</span>
        </div>
        <p class="small text-secondary m-0 mb-1" style="line-height:1.45;">${escapeHtml(snippet)}</p>
        <small class="text-muted" style="font-size:0.68rem;"><i class="fa-regular fa-clock me-1"></i>${escapeHtml(n.date || '')}</small>
      </div>
    `;
    }).join('');

    const toggleBtn = notifications.length > 1
      ? `<button type="button" class="btn btn-outline-primary btn-sm rounded-pill w-100 mt-1 fw-bold" style="font-size:0.76rem;" onclick="toggleAllDropdownNotifs(event)">
          ${showAllDropdownNotifs ? 'إظهار آخر إشعار فقط' : `عرض كل الإشعارات (${notifications.length})`}
        </button>`
      : '';

    list.innerHTML = itemsHtml + toggleBtn;
  } else {
    badge.style.display = 'none';
    list.innerHTML = `<div class="text-center py-3 text-secondary small"><i class="fa-regular fa-bell-slash d-block fs-5 mb-1"></i>${escapeHtml(t('noNotifs'))}</div>`;
  }
}

function renderHomeNotifications() {
  const c = document.getElementById('homeNotificationsContainer');
  if (!c) return;
  if (!notifications.length) {
    c.innerHTML = `<p class="m-0">${escapeHtml(t('noNotifs'))}</p>`;
    return;
  }
  const visible = showAllHomeNotifs ? notifications : notifications.slice(0, 1);
  const cardsHtml = visible.map(n => `
    <div class="sub-tile border-start border-4 border-primary">
      <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <h6 class="fw-bold m-0">${escapeHtml(n.title)}</h6>
        <div class="d-flex align-items-center gap-2">
          <span class="badge bg-primary-subtle text-primary rounded-pill">${escapeHtml(n.grade || '')}</span>
          <small>${escapeHtml(n.date)}</small>
        </div>
      </div>
      <p class="m-0 small">${escapeHtml(n.content)}</p>
    </div>
  `).join('');

  const toggleBtn = notifications.length > 1
    ? `<button type="button" class="btn btn-outline-primary btn-sm rounded-pill align-self-start px-3 fw-bold" onclick="toggleAllHomeNotifs()">
        <i class="fa-solid ${showAllHomeNotifs ? 'fa-chevron-up' : 'fa-chevron-down'} me-1"></i>
        ${showAllHomeNotifs ? 'إخفاء وعرض آخر إشعار فقط' : `عرض كل الإشعارات (${notifications.length})`}
      </button>`
    : '';

  c.innerHTML = cardsHtml + toggleBtn;
}

function scrollHonorStrip(offsetY) {
  const track = document.getElementById('homeHonorContainer');
  if (track) {
    track.scrollBy({ top: offsetY, behavior: 'smooth' });
  }
}

function renderHomeHonor() {
  const c = document.getElementById('homeHonorContainer');
  const countLabel = document.getElementById('honorCountLabel');
  if (!c) return;

  if (countLabel) {
    countLabel.textContent = `${honorStudents.length} ${currentLang === 'en' ? 'Students' : (currentLang === 'ja' ? '名' : 'متميزين')}`;
  }

  if (!honorStudents.length) {
    c.innerHTML = '<p class="text-center m-0 py-3">-</p>';
    return;
  }

  c.innerHTML = honorStudents.map((s, idx) => {
    const safeImg = isSafeImageSrc(s.img)
      ? s.img
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name || 'Student')}&background=f59e0b&color=000`;
    return `
      <div class="honor-strip-item">
        <span class="badge bg-warning text-dark rounded-pill fw-bold px-2 py-1">#${idx + 1}</span>
        <img src="${escapeHtml(safeImg)}" class="honor-avatar" alt="${escapeHtml(s.name)}">
        <div class="honor-strip-body">
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-1">
            <h6 class="fw-bold m-0">${escapeHtml(s.name)}</h6>
            <span class="badge bg-warning-subtle text-warning rounded-pill px-3 py-1">${escapeHtml(s.grade || '')}</span>
          </div>
          <p class="small m-0 text-secondary">${escapeHtml(s.achievement)}</p>
        </div>
      </div>
    `;
  }).join('');
}

function renderBooks(list) {
  const c = document.getElementById('booksContainer');
  if (!c) return;
  c.innerHTML = list.length ? list.map(b => {
    const safeHref = isSafeUrl(b.url) ? b.url : '#';
    return `
      <div class="col-md-4">
        <div class="sub-tile h-100 d-flex flex-column justify-content-between">
          <div>
            <span class="badge bg-primary-subtle text-primary mb-2">${escapeHtml(b.grade)}</span>
            <h6 class="fw-bold mb-3">${escapeHtml(b.title)}</h6>
          </div>
          <a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-academy-primary btn-sm w-100 mt-2">
            <i class="fa-solid fa-download"></i> ${escapeHtml(t('downloadOpen'))}
          </a>
        </div>
      </div>
    `;
  }).join('') : `<div class="col-12 text-center">${escapeHtml(t('noBooks'))}</div>`;
}

function filterBooks() {
  const q = document.getElementById('bookSearch').value.toLowerCase();
  renderBooks(books.filter(b => (b.title || '').toLowerCase().includes(q) || (b.grade || '').toLowerCase().includes(q)));
}

function renderVideos(list) {
  const c = document.getElementById('videosContainer');
  if (!c) return;
  c.innerHTML = list.length ? list.map(v => {
    const safeHref = isSafeUrl(v.url) ? v.url : '#';
    return `
      <div class="col-md-4">
        <div class="sub-tile h-100 d-flex flex-column justify-content-between">
          <div class="mb-3">
            <i class="fa-brands fa-youtube text-danger fa-2x mb-2"></i>
            <h6 class="fw-bold m-0">${escapeHtml(v.title)}</h6>
          </div>
          <a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-danger btn-sm w-100 fw-bold">${escapeHtml(t('watchLesson'))}</a>
        </div>
      </div>
    `;
  }).join('') : `<div class="col-12 text-center">${escapeHtml(t('noVideos'))}</div>`;
}

function renderPlatforms() {
  const c = document.getElementById('platformsContainer');
  if (!c) return;
  c.innerHTML = platforms.length ? platforms.map(p => {
    const safeHref = isSafeUrl(p.url) ? p.url : '#';
    return `
      <div class="col-md-4">
        <div class="sub-tile h-100 d-flex flex-column justify-content-between">
          <div class="mb-3">
            <span class="badge bg-warning-subtle text-warning mb-2">${escapeHtml(p.grade || '')}</span>
            <h6 class="fw-bold m-0"><i class="fa-solid fa-globe text-warning"></i> ${escapeHtml(p.title)}</h6>
          </div>
          <a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-warning btn-sm w-100 fw-bold text-dark">${escapeHtml(t('visitPlatform'))}</a>
        </div>
      </div>
    `;
  }).join('') : `<div class="col-12 text-center">${escapeHtml(t('noPlatforms'))}</div>`;
}

function renderExams() {
  const c = document.getElementById('examsContainer');
  if (!c) return;
  c.innerHTML = exams.length ? exams.map(ex => {
    const safeHref = isSafeUrl(ex.url) ? ex.url : '#';
    return `
      <div class="col-md-4">
        <div class="sub-tile h-100 d-flex flex-column justify-content-between">
          <div class="mb-3">
            <span class="badge bg-success-subtle text-success mb-2">${escapeHtml(ex.grade || '')}</span>
            <h6 class="fw-bold m-0"><i class="fa-solid fa-file-pen text-success"></i> ${escapeHtml(ex.title)}</h6>
          </div>
          <a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-success btn-sm w-100 fw-bold">${escapeHtml(t('startExam'))}</a>
        </div>
      </div>
    `;
  }).join('') : `<div class="col-12 text-center">${escapeHtml(t('noExams'))}</div>`;
}

// ===================== ADMIN DASHBOARD =====================
function toggleAdminGroup(bodyId, chevId) {
  const body = document.getElementById(bodyId);
  const chev = document.getElementById(chevId);
  if (!body) return;
  const isOpen = body.classList.toggle('open');
  if (chev) chev.classList.toggle('rotated', isOpen);
  const btn = body.previousElementSibling;
  if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
}

const ADMIN_ONLY_TABS = ['manageContactStaffTab', 'logsTab'];

function isMainAdmin() {
  return currentAdminRole === 'admin';
}

function switchAdminTab(e, tabId, element) {
  if (e) e.preventDefault();
  if (!isMainAdmin() && ADMIN_ONLY_TABS.includes(tabId)) {
    showToast('هذا القسم متاح للمشرف العام فقط', 'warning');
    return;
  }
  document.querySelectorAll('.admin-tab-pane').forEach(p => p.style.display = 'none');
  document.getElementById(tabId).style.display = 'block';
  document.querySelectorAll('.admin-nav-link').forEach(l => l.classList.remove('active'));
  if (element) element.classList.add('active');
}

function loadAdminDashboard() {
  if (!isAdminLoggedIn) return;
  const mainAdmin = isMainAdmin();
  const roleText = mainAdmin ? t('roleAdmin') : t('roleAssistant');
  document.getElementById('adminWelcomeLabel').innerText = `${(currentAdmin && currentAdmin.name) || sessionStorage.getItem('admin_name') || 'Admin'} (${roleText})`;
  const roleBadge = document.getElementById('adminRoleBadge');
  if (roleBadge) {
    roleBadge.textContent = mainAdmin ? 'صلاحيات كاملة' : 'صلاحيات مساعد محدودة';
    roleBadge.className = mainAdmin ? 'badge bg-warning text-dark rounded-pill ms-1' : 'badge bg-info text-dark rounded-pill ms-1';
  }
  document.querySelectorAll('[data-admin-only="true"]').forEach(el => {
    el.style.display = mainAdmin ? 'flex' : 'none';
  });

  const pending = users.filter(u => u.status === 'pending');
  const approved = users.filter(u => u.status === 'approved');
  const lockedUsersDb = users.filter(u => u.status === 'locked');
  const lockedAdminsDb = adminsList.filter(a => a.status === 'locked');

  const pendingStudents = pending.filter(u => u.role === 'student');
  const pendingTeachers = pending.filter(u => u.role === 'teacher');
  const pendingStaff = pending.filter(u => u.role === 'admin' || u.role === 'assistant_admin');

  const approvedStudents = approved.filter(u => u.role === 'student');
  const approvedTeachers = approved.filter(u => u.role === 'teacher');
  const approvedStaff = approved.filter(u => u.role === 'admin' || u.role === 'assistant_admin');

  const combinedLocked = [
    ...lockedUsersDb.map(lu => ({
      id: lu.id,
      sourceTable: 'profiles',
      accountType: lu.role === 'admin' || lu.role === 'assistant_admin' ? 'admin' : 'student',
      name: lu.name,
      deviceInfo: lu.device_info || '-'
    })),
    ...lockedAdminsDb.map(la => ({
      id: la.id,
      sourceTable: 'admins',
      accountType: 'admin',
      name: la.name,
      deviceInfo: la.device_info || '-'
    }))
  ];

  document.getElementById('pendingCount').innerText = pending.length;
  document.getElementById('lockedCount').innerText = combinedLocked.length;
  document.getElementById('studentsCount').innerText = approved.length + adminsList.length;
  document.getElementById('logsCount').innerText = auditLogs.length;

  document.getElementById('pendingStudentsBadge').innerText = pendingStudents.length;
  document.getElementById('pendingTeachersBadge').innerText = pendingTeachers.length;
  document.getElementById('pendingStaffBadge').innerText = pendingStaff.length;
  document.getElementById('unlockReqsBadge').innerText = unlockRequests.length;
  document.getElementById('lockedCurrBadge').innerText = combinedLocked.length;
  document.getElementById('approvedStudentsBadge').innerText = approvedStudents.length;
  document.getElementById('approvedTeachersBadge').innerText = approvedTeachers.length;
  document.getElementById('approvedStaffBadge').innerText = approvedStaff.length + adminsList.length;

  document.getElementById('pendingStudentsBody').innerHTML = pendingStudents.map(u => `
    <tr>
      <td data-label="Name"><strong>${escapeHtml(u.name)}</strong><br><small>${escapeHtml(u.username || '')}</small></td>
      <td data-label="Info">${escapeHtml(u.grade || '')}<br><small class="text-info">${escapeHtml(u.device_info || '-')}</small></td>
      <td data-label="Action">
        <button type="button" class="btn btn-success btn-sm" onclick="approveUser(${Number(u.id)})">✓</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteUser(${Number(u.id)})">✕</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="3" class="text-center">-</td></tr>';

  document.getElementById('pendingTeachersBody').innerHTML = pendingTeachers.map(u => `
    <tr>
      <td data-label="Name"><strong>${escapeHtml(u.name)}</strong><br><small>${escapeHtml(u.username || '')}</small></td>
      <td data-label="Device"><small class="text-info">${escapeHtml(u.device_info || '-')}</small></td>
      <td data-label="Action">
        <button type="button" class="btn btn-success btn-sm" onclick="approveUser(${Number(u.id)})">✓</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteUser(${Number(u.id)})">✕</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="3" class="text-center">-</td></tr>';

  document.getElementById('pendingStaffBody').innerHTML = pendingStaff.map(u => `
    <tr>
      <td data-label="Name"><strong>${escapeHtml(u.name)}</strong> <span class="badge bg-warning text-dark">${escapeHtml(u.grade || u.role)}</span><br><small>${escapeHtml(u.username || '')}</small></td>
      <td data-label="Device"><small class="text-info">${escapeHtml(u.device_info || '-')}</small></td>
      <td data-label="Action">
        <button type="button" class="btn btn-success btn-sm" onclick="approveUser(${Number(u.id)})">✓</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteUser(${Number(u.id)})">✕</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="3" class="text-center">-</td></tr>';

  document.getElementById('unlockRequestsTableBody').innerHTML = unlockRequests.map(r => `
    <tr>
      <td data-label="Account"><strong>${escapeHtml(r.name)}</strong> <span class="badge bg-secondary">${escapeHtml(r.account_type)}</span></td>
      <td data-label="Reason"><small>${escapeHtml(r.note)}</small><br><small class="text-info">${escapeHtml(r.device_info || '')}</small></td>
      <td data-label="Action">
        <button type="button" class="btn btn-success btn-sm" onclick="unlockByRequestId(${Number(r.id)})">✓</button>
        <button type="button" class="btn btn-outline-danger btn-sm" onclick="dismissUnlockRequest(${Number(r.id)})">✕</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="3" class="text-center">-</td></tr>';

  document.getElementById('lockedAccountsTableBody').innerHTML = combinedLocked.map(item => `
    <tr>
      <td data-label="Account"><strong>${escapeHtml(item.name)}</strong> <span class="badge bg-danger">${escapeHtml(item.accountType)}</span></td>
      <td data-label="Device"><small class="text-info">${escapeHtml(item.deviceInfo || '-')}</small></td>
      <td data-label="Action"><button type="button" class="btn btn-success btn-sm fw-bold" onclick="unlockLockedAccount('${escapeHtml(item.sourceTable)}', ${Number(item.id)}, '${escapeHtml(item.name)}')">✓</button></td>
    </tr>
  `).join('') || '<tr><td colspan="3" class="text-center">-</td></tr>';

  const sQuery = (document.getElementById('adminStudentSearch')?.value || '').trim().toLowerCase();
  const sGrade = document.getElementById('adminStudentGradeFilter')?.value || '';
  const sTrack = document.getElementById('adminStudentTrackFilter')?.value || '';
  const filteredStudents = approvedStudents.filter(u => {
    const matchName = !sQuery || (u.name || '').toLowerCase().includes(sQuery) || (u.username || '').toLowerCase().includes(sQuery);
    const matchGrade = !sGrade || u.grade === sGrade;
    const matchTrack = !sTrack || (u.track || '').includes(sTrack) || (u.device_info || '').includes(sTrack);
    return matchName && matchGrade && matchTrack;
  });

  document.getElementById('approvedStudentsBody').innerHTML = filteredStudents.map(u => {
    const lastSeenStr = u.last_seen ? new Date(u.last_seen).toLocaleDateString('ar-EG') : (u.created_at ? new Date(u.created_at).toLocaleDateString('ar-EG') : '-');
    const lockBtn = mainAdmin
      ? `<button type="button" class="btn btn-outline-warning btn-sm" onclick="toggleUserLockStatus(${Number(u.id)}, '${escapeHtml(u.status)}')" title="إيقاف مؤقت"><i class="fa-solid fa-lock"></i></button>`
      : '';
    return `
    <tr>
      <td data-label="Name"><strong>${escapeHtml(u.name)}</strong><br><small class="text-secondary">${escapeHtml(u.username || '')}</small></td>
      <td data-label="Grade">${escapeHtml(u.grade || '')}${u.track ? ` • <small class="text-primary">${escapeHtml(u.track)}</small>` : ''}<br><small class="text-info">آخر ظهور: ${escapeHtml(lastSeenStr)}</small></td>
      <td data-label="Action"><div class="d-flex gap-1">${lockBtn}<button type="button" class="btn btn-outline-danger btn-sm" onclick="deleteUser(${Number(u.id)})">✕</button></div></td>
    </tr>
  `;
  }).join('') || '<tr><td colspan="3" class="text-center">-</td></tr>';

  const exportBar = document.getElementById('adminExportBar');
  if (exportBar) exportBar.style.display = mainAdmin ? 'flex' : 'none';

  document.getElementById('approvedTeachersBody').innerHTML = approvedTeachers.map(u => `
    <tr>
      <td data-label="Name"><strong>${escapeHtml(u.name)}</strong></td>
      <td data-label="Device"><small class="text-info">${escapeHtml(u.device_info || '-')}</small></td>
      <td data-label="Action"><button type="button" class="btn btn-outline-danger btn-sm" onclick="deleteUser(${Number(u.id)})">✕</button></td>
    </tr>
  `).join('') || '<tr><td colspan="3" class="text-center">-</td></tr>';

  const cloudAdminsRows = adminsList.map(a => `
    <tr>
      <td data-label="Name"><strong>${escapeHtml(a.name)}</strong> <span class="badge bg-warning text-dark">${escapeHtml(a.role || 'Supervisor')}</span></td>
      <td data-label="Role"><small class="text-info">${escapeHtml(a.device_info || '-')}</small></td>
      <td data-label="Action"><span class="badge bg-success">Active</span></td>
    </tr>
  `).join('');
  const staffRows = approvedStaff.map(u => `
    <tr>
      <td data-label="Name"><strong>${escapeHtml(u.name)}</strong> <span class="badge bg-info text-dark">${escapeHtml(u.grade || u.role)}</span></td>
      <td data-label="Role"><small class="text-info">${escapeHtml(u.device_info || '-')}</small></td>
      <td data-label="Action"><button type="button" class="btn btn-outline-danger btn-sm" onclick="deleteUser(${Number(u.id)})">✕</button></td>
    </tr>
  `).join('');
  document.getElementById('approvedStaffBody').innerHTML = (cloudAdminsRows + staffRows) || '<tr><td colspan="3" class="text-center">-</td></tr>';

  renderAdminContactLists();

  document.getElementById('studentLogsTableBody').innerHTML = studentLogs.map(l => `
    <tr><td>${escapeHtml(l.action)}</td><td class="small" dir="ltr">${escapeHtml(new Date(l.created_at).toLocaleString())}</td></tr>
  `).join('') || '<tr><td colspan="2" class="text-center">-</td></tr>';

  document.getElementById('teacherLogsTableBody').innerHTML = teacherLogs.map(l => `
    <tr><td>${escapeHtml(l.action)}</td><td class="small" dir="ltr">${escapeHtml(new Date(l.created_at).toLocaleString())}</td></tr>
  `).join('') || '<tr><td colspan="2" class="text-center">-</td></tr>';

  document.getElementById('adminLogsTableBody').innerHTML = adminLogs.map(l => `
    <tr><td>${escapeHtml(l.action)}</td><td class="small" dir="ltr">${escapeHtml(new Date(l.created_at).toLocaleString())}</td></tr>
  `).join('') || '<tr><td colspan="2" class="text-center">-</td></tr>';

  renderAdminGroupedLists();
}

function renderAdminGroupedLists() {
  const gradeTargets = [
    { grade: GRADES_LIST[0], newsList: 'adminNewsG1List', newsBadge: 'newsG1Badge', honorList: 'adminHonorG1List', honorBadge: 'honorG1Badge', booksList: 'adminBooksG1List', booksBadge: 'booksG1Badge', platList: 'adminPlatG1List', platBadge: 'platG1Badge', examList: 'adminExamG1List', examBadge: 'examG1Badge' },
    { grade: GRADES_LIST[1], newsList: 'adminNewsG2List', newsBadge: 'newsG2Badge', honorList: 'adminHonorG2List', honorBadge: 'honorG2Badge', booksList: 'adminBooksG2List', booksBadge: 'booksG2Badge', platList: 'adminPlatG2List', platBadge: 'platG2Badge', examList: 'adminExamG2List', examBadge: 'examG2Badge' },
    { grade: GRADES_LIST[2], newsList: 'adminNewsG3List', newsBadge: 'newsG3Badge', honorList: 'adminHonorG3List', honorBadge: 'honorG3Badge', booksList: 'adminBooksG3List', booksBadge: 'booksG3Badge', platList: 'adminPlatG3List', platBadge: 'platG3Badge', examList: 'adminExamG3List', examBadge: 'examG3Badge' }
  ];

  gradeTargets.forEach(cfg => {
    const gNews = notifications.filter(n => n.grade === cfg.grade);
    document.getElementById(cfg.newsBadge).innerText = gNews.length;
    document.getElementById(cfg.newsList).innerHTML = gNews.map(n => `
      <div class="d-flex justify-content-between align-items-center p-2 border rounded-3 gap-2" style="background: var(--bg-surface);">
        <span>${escapeHtml(n.title)}</span>
        <div class="d-flex gap-1 flex-shrink-0">
          <button type="button" class="btn btn-outline-primary btn-sm" onclick="openSiteEditModal('notifications', ${Number(n.id)})" title="تعديل"><i class="fa-solid fa-pen"></i></button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteItem('notifications', ${Number(n.id)})">✕</button>
        </div>
      </div>
    `).join('') || '<p class="small m-0">-</p>';

    const gHonor = honorStudents.filter(h => h.grade === cfg.grade);
    document.getElementById(cfg.honorBadge).innerText = gHonor.length;
    document.getElementById(cfg.honorList).innerHTML = gHonor.map(h => `
      <div class="d-flex justify-content-between align-items-center p-2 border rounded-3 gap-2" style="background: var(--bg-surface);">
        <span>${escapeHtml(h.name)} — <small>${escapeHtml(h.achievement)}</small></span>
        <div class="d-flex gap-1 flex-shrink-0">
          <button type="button" class="btn btn-outline-primary btn-sm" onclick="openSiteEditModal('honor_students', ${Number(h.id)})" title="تعديل"><i class="fa-solid fa-pen"></i></button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteItem('honor_students', ${Number(h.id)})">✕</button>
        </div>
      </div>
    `).join('') || '<p class="small m-0">-</p>';

    const gBooks = books.filter(b => b.grade === cfg.grade);
    document.getElementById(cfg.booksBadge).innerText = gBooks.length;
    document.getElementById(cfg.booksList).innerHTML = gBooks.map(b => `
      <div class="d-flex justify-content-between align-items-center p-2 border rounded-3 gap-2" style="background: var(--bg-surface);">
        <span>${escapeHtml(b.title)}</span>
        <div class="d-flex gap-1 flex-shrink-0">
          <button type="button" class="btn btn-outline-primary btn-sm" onclick="openSiteEditModal('books', ${Number(b.id)})" title="تعديل"><i class="fa-solid fa-pen"></i></button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteItem('books', ${Number(b.id)})">✕</button>
        </div>
      </div>
    `).join('') || '<p class="small m-0">-</p>';

    const gPlat = platforms.filter(p => p.grade === cfg.grade);
    document.getElementById(cfg.platBadge).innerText = gPlat.length;
    document.getElementById(cfg.platList).innerHTML = gPlat.map(p => `
      <div class="d-flex justify-content-between align-items-center p-2 border rounded-3 gap-2" style="background: var(--bg-surface);">
        <span>${escapeHtml(p.title)}</span>
        <div class="d-flex gap-1 flex-shrink-0">
          <button type="button" class="btn btn-outline-primary btn-sm" onclick="openSiteEditModal('platforms', ${Number(p.id)})" title="تعديل"><i class="fa-solid fa-pen"></i></button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteItem('platforms', ${Number(p.id)})">✕</button>
        </div>
      </div>
    `).join('') || '<p class="small m-0">-</p>';

    const gExam = exams.filter(ex => ex.grade === cfg.grade);
    document.getElementById(cfg.examBadge).innerText = gExam.length;
    document.getElementById(cfg.examList).innerHTML = gExam.map(ex => `
      <div class="d-flex justify-content-between align-items-center p-2 border rounded-3 gap-2" style="background: var(--bg-surface);">
        <span>${escapeHtml(ex.title)}</span>
        <div class="d-flex gap-1 flex-shrink-0">
          <button type="button" class="btn btn-outline-primary btn-sm" onclick="openSiteEditModal('exams', ${Number(ex.id)})" title="تعديل"><i class="fa-solid fa-pen"></i></button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteItem('exams', ${Number(ex.id)})">✕</button>
        </div>
      </div>
    `).join('') || '<p class="small m-0">-</p>';
  });

  document.getElementById('adminVideosList').innerHTML = videos.map(v => `
    <div class="d-flex justify-content-between align-items-center p-2 border rounded-3 gap-2" style="background: var(--bg-elevated);">
      <span>${escapeHtml(v.title)}</span>
      <div class="d-flex gap-1 flex-shrink-0">
        <button type="button" class="btn btn-outline-primary btn-sm" onclick="openSiteEditModal('educational_videos', ${Number(v.id)})" title="تعديل"><i class="fa-solid fa-pen"></i></button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteItem('educational_videos', ${Number(v.id)})">✕</button>
      </div>
    </div>
  `).join('') || '<p class="small m-0">-</p>';
}

async function unlockByRequestId(requestId) {
  const { data: req } = await _supabase
    .from('unlock_requests')
    .select('id, account_type, name, phone')
    .eq('id', Number(requestId))
    .maybeSingle();

  if (req && req.phone) {
    const cleanPhone = normalizePhone(req.phone);
    await _supabase
      .from('profiles')
      .update({ status: 'approved', failed_attempts: 0 })
      .eq('phone', cleanPhone);

    if (req.account_type === 'admin') {
      await _supabase
        .from('admins')
        .update({ status: 'approved', failed_attempts: 0 })
        .eq('phone', cleanPhone);
    }
  }

  await _supabase.from('unlock_requests').update({ status: 'resolved' }).eq('id', Number(requestId));
  await logAction(`فك قفل الحساب (${(req && req.account_type) || 'user'}): ${(req && req.name) || requestId}`, 'admin', (req && req.name) || '');
  await fetchSupabaseData();
  showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

async function unlockLockedAccount(sourceTable, id, accountName = '') {
  const table = sourceTable === 'admins' ? 'admins' : 'profiles';
  await _supabase
    .from(table)
    .update({ status: 'approved', failed_attempts: 0 })
    .eq('id', Number(id));

  await logAction(`فك قفل الحساب: ${accountName || id}`, 'admin', accountName);
  await fetchSupabaseData();
  showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

async function dismissUnlockRequest(requestId) {
  await _supabase.from('unlock_requests').update({ status: 'dismissed' }).eq('id', Number(requestId));
  await fetchSupabaseData();
}

async function approveUser(id) {
  const targetUser = users.find(u => Number(u.id) === Number(id));
  if (!isMainAdmin() && targetUser && (targetUser.role === 'admin' || targetUser.role === 'assistant_admin')) {
    showToast('اعتماد المشرفين متاح للمشرف العام فقط', 'warning');
    return;
  }
  await _supabase.from('profiles').update({ status: 'approved', failed_attempts: 0 }).eq('id', Number(id));
  if (targetUser) {
    await logAction(`قبول وتفعيل حساب (${targetUser.role}): ${targetUser.name}`, targetUser.role, targetUser.name);
  }
  await fetchSupabaseData();
  showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

function deleteUser(id) {
  if (!isMainAdmin()) {
    showToast('حذف الحسابات متاح للمشرف العام فقط', 'warning');
    return;
  }
  askConfirmation(
    currentLang === 'en' ? 'Delete this user permanently?' : 'هل أنت متأكد من حذف هذا المستخدم نهائياً؟',
    async () => {
      const targetUser = users.find(u => Number(u.id) === Number(id));
      await _supabase.from('profiles').delete().eq('id', Number(id));
      if (targetUser) {
        await logAction(`حذف حساب (${targetUser.role}): ${targetUser.name}`, targetUser.role, targetUser.name);
      }
      await fetchSupabaseData();
      showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
      showToast(t('savedSuccessMsg'), 'success');
    }
  );
}

async function addNotification(e) {
  e.preventDefault();
  const grade = document.getElementById('notifGrade').value;
  const title = document.getElementById('notifTitle').value.trim();
  const content = document.getElementById('notifContent').value.trim();

  await _supabase.from('notifications').insert([{ title, content, grade }]);
  await logAction(`نشر إشعار (${grade}): ${title}`, 'admin');
  e.target.reset();
  await fetchSupabaseData();
  showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

async function addHonorStudent(e) {
  e.preventDefault();
  const grade = document.getElementById('honorGrade').value;
  const name = document.getElementById('honorName').value.trim();
  const achievement = document.getElementById('honorTitle').value.trim();
  const file = document.getElementById('honorImgFile').files[0];
  if (!file) return;

  showLoadingOverlay(t('loadingText'));
  const imgUrl = await uploadImageToSupabase(file, 'honor');
  await _supabase.from('honor_students').insert([{ name, achievement, img: imgUrl, grade }]);
  hideLoadingOverlay();

  await logAction(`إضافة طالب متميز (${grade}): ${name}`, 'student', name);
  e.target.reset();
  await fetchSupabaseData();
  showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

async function addBook(e) {
  e.preventDefault();
  const title = document.getElementById('bookTitle').value.trim();
  const grade = document.getElementById('bookGrade').value;
  const url = document.getElementById('bookUrl').value.trim();
  if (!isSafeUrl(url)) {
    showToast('Invalid URL', 'error');
    return;
  }
  await _supabase.from('books').insert([{ title, grade, url }]);
  await logAction(`نشر كتاب (${grade}): ${title}`, 'admin');
  e.target.reset();
  await fetchSupabaseData();
  showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

async function addVideo(e) {
  e.preventDefault();
  const title = document.getElementById('videoTitle').value.trim();
  const url = document.getElementById('videoUrl').value.trim();
  if (!isSafeUrl(url)) {
    showToast('Invalid URL', 'error');
    return;
  }
  await _supabase.from('educational_videos').insert([{ title, url }]);
  await logAction(`نشر فيديو: ${title}`, 'admin');
  e.target.reset();
  await fetchSupabaseData();
  showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

async function addPlatform(e) {
  e.preventDefault();
  const grade = document.getElementById('platGrade').value;
  const title = document.getElementById('platTitle').value.trim();
  const url = document.getElementById('platUrl').value.trim();
  if (!isSafeUrl(url)) {
    showToast('Invalid URL', 'error');
    return;
  }
  await _supabase.from('platforms').insert([{ title, url, grade }]);
  await logAction(`إضافة منصة (${grade}): ${title}`, 'admin');
  e.target.reset();
  await fetchSupabaseData();
  showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

async function addExam(e) {
  e.preventDefault();
  const grade = document.getElementById('examGrade').value;
  const title = document.getElementById('examTitle').value.trim();
  const url = document.getElementById('examUrl').value.trim();
  if (!isSafeUrl(url)) {
    showToast('Invalid URL', 'error');
    return;
  }
  await _supabase.from('exams').insert([{ title, url, grade }]);
  await logAction(`إضافة اختبار (${grade}): ${title}`, 'admin');
  e.target.reset();
  await fetchSupabaseData();
  showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
  showToast(t('savedSuccessMsg'), 'success');
}

function deleteItem(table, id) {
  askConfirmation(
    currentLang === 'en' ? 'Delete this item?' : 'هل أنت متأكد من حذف هذا العنصر؟',
    async () => {
      await _supabase.from(table).delete().eq('id', Number(id));
      await fetchSupabaseData();
      showFormFeedback('adminFormFeedback', t('savedSuccessMsg'), false);
      showToast(t('savedSuccessMsg'), 'success');
    }
  );
}


document.addEventListener('DOMContentLoaded', () => {
  loadAppearancePreferencesIntoUI();
});


// ===================== INTERACTIVE GUIDED TOUR (ALL SECTIONS, 3 LANGUAGES) =====================
function getGuidedTourSteps() {
  const L = currentLang || 'ar';
  const pick = (ar, en, ja) => (L === 'en' ? en : (L === 'ja' ? ja : ar));
  const rawSteps = [
    {
      selector: '#drawerTriggerBtn',
      drawerStep: false,
      title: pick('قائمة التنقل الرئيسية', 'Main Navigation Menu', 'メインナビゲーション'),
      desc: pick('من هنا تفتح القائمة الشاملة للوصول إلى جميع أقسام المنصة بضغطة واحدة.', 'Open the full navigation drawer to jump to any section of the platform.', 'ここからプラットフォームの全セクションへ移動できます。')
    },
    {
      selector: '#globalSearchTriggerBtn',
      drawerStep: false,
      title: pick('البحث الشامل الموحد (Ctrl + K)', 'Unified Global Search (Ctrl + K)', '統合グローバル検索 (Ctrl + K)'),
      desc: pick('ابحث فوراً في الكتب، الفيديوهات، الامتحانات، المنصات، وجدول الحصص من مكان واحد.', 'Search books, videos, exams, platforms, and live schedules in one place.', '教材・動画・テスト・スケジュールを一括で検索できます。')
    },
    {
      selector: '#nav-booksSection',
      drawerStep: true,
      title: pick('مكتبة الكتب والملاحظات الشخصية', 'Books & Personal Study Notes', '教材ライブラリ＆学習メモ'),
      desc: pick('تصفح الكتب والملخصات مع وضع التركيز للمذاكرة وتدوين ملاحظاتك الشخصية.', 'Browse books and summaries with Focus Mode and personal study notes.', '集中モードや個人メモ機能付きで教材を学習できます。')
    },
    {
      selector: '#nav-videosSection',
      drawerStep: true,
      title: pick('الفيديوهات التعليمية', 'Educational Videos', '解説動画'),
      desc: pick('شاهد شروحات الفيديو العملية لتثبيت المفاهيم البرمجية خطوة بخطوة.', 'Watch clear step-by-step video lessons to master coding concepts.', '分かりやすい解説動画でプログラミングの基礎を定着させます。')
    },
    {
      selector: '#nav-scheduleSection',
      drawerStep: true,
      title: pick('جدول الحصص المباشرة والعد التنازلي', 'Live Schedule & Countdown', 'ライブ授業スケジュール'),
      desc: pick('تابع مواعيد الحصص القادمة مع عداد تنازلي لحظي وروابط الانضمام المباشرة.', 'Track upcoming live sessions with a real-time countdown and join links.', 'ライブ授業の開始カウントダウンと参加リンクを確認できます。')
    },
    {
      selector: '#nav-platformsSection',
      drawerStep: true,
      title: pick('المنصات التعليمية', 'Learning Platforms', '学習プラットフォーム'),
      desc: pick('روابط وأدوات تعليمية مساعدة وموصى بها لصفك الدراسي.', 'Recommended external learning platforms and study tools for your grade.', '学習に役立つおすすめ外部プラットフォーム集です。')
    },
    {
      selector: '#nav-examsSection',
      drawerStep: true,
      title: pick('الامتحانات والأسئلة التفاعلية', 'Exams & Interactive Quizzes', 'テスト・練習問題'),
      desc: pick('اختبر نفسك في الأسئلة السريعة والاختبارات المجدولة واعرف نتيجتك فوراً.', 'Test yourself with quick quizzes and scheduled exams with instant feedback.', 'クイズや定期テストで理解度をすぐに確認できます。')
    },
    {
      selector: '#nav-forumSection',
      drawerStep: true,
      title: pick('منتدى الطلاب وغرف النقاش', 'Live Forum & Grade/Track Rooms', 'ライブ掲示板＆学年ルーム'),
      desc: pick('ناقش زملاءك داخل غرفة صفك أو مسارك، وأرسل رسائل صوتية، صوراً، كاميرا، وتفاعلات.', 'Join grade and track rooms, send voice notes, images, camera shots, and reactions.', '学年・コース別ルームで音声や画像・リアクションを使って交流できます。')
    },
    {
      selector: '#nav-editorsGroup',
      drawerStep: true,
      title: pick('معمل الأكواد وحفظ المشاريع', 'Code Studio & Saved Projects', 'コードスタジオ＆保存'),
      desc: pick('اكتب وجرّب أكواد HTML وCSS وJavaScript وPython واحفظ مشاريعك في حسابك.', 'Run HTML, CSS, JavaScript, and Python live and save your projects to your account.', 'コードを実行してアカウントにプロジェクトを保存できます。')
    },
    {
      selector: '#notificationContainer',
      drawerStep: false,
      title: pick('الإشعارات والتنبيهات الصوتية', 'Notifications & Alerts', '通知・アラート'),
      desc: pick('تابع أحدث الإشعارات الخاصة بصفك مع تنبيهات صوتية وتنبيهات المتصفح.', 'Stay updated with announcements, sound alerts, and browser notifications.', 'お知らせや音声・ブラウザ通知を確認できます。')
    },
    {
      selector: '#headerSettingsBtn',
      drawerStep: false,
      title: pick('استوديو التخصيص والمظهر', 'Customization Studio', 'カスタマイズスタジオ'),
      desc: pick('عدّل الألوان، الحواف، الخطوط، الكثافة، وترتيب الصفحة الرئيسية مع مزامنة عبر الأجهزة.', 'Customize colors, corners, fonts, density, and sync across your devices.', '配色やフォント・レイアウトを好みに合わせて同期できます。')
    },
    {
      selector: '#themeToggleBtn',
      drawerStep: false,
      title: pick('تبديل المظهر (نهاري / ليلي / تلقائي)', 'Theme Mode (Light / Dark / Auto)', 'テーマ切替 (ライト/ダーク/自動)'),
      desc: pick('بدّل بضغطة واحدة بين الوضع النهاري والليلي أو الوضع التلقائي حسب نظام جهازك.', 'Switch between Light, Dark, and Auto system theme with one click.', 'ライト・ダーク・自動テーマをワンクリックで切り替えられます。')
    },
    {
      selector: '#loggedInUserPill',
      drawerStep: false,
      title: pick('الملف الشخصي، الأوسمة، والشهادة', 'Profile, Badges & Certificate', 'プロフィール・バッジ・証明書'),
      desc: pick('حدّث بياناتك وصفك ومسارك، وتابع أوسمة التفوق واطبع شهادتك الرقمية.', 'Edit your profile, grade, and track, view badges, and print your digital certificate.', 'プロフィール編集・バッジ・デジタル証明書を確認できます。')
    },
    {
      selector: '#installPwaBtn',
      drawerStep: false,
      optional: true,
      title: pick('تثبيت المنصة كتطبيق', 'Install Platform App', 'アプリをインストール'),
      desc: pick('ثبّت المنصة كتطبيق مستقل على هاتفك أو جهازك للوصول السريع.', 'Install the academy as a standalone app on your phone or computer.', 'スマホやPCにアプリとしてインストールできます。')
    },
    {
      selector: '#floatingSupportContainer',
      drawerStep: false,
      title: pick('الدعم الفني والعلمي', 'Technical & Academic Support', '技術・学習サポート'),
      desc: pick('تحتاج مساعدة؟ تواصل مباشرة مع فريق الدعم الفني أو المعلمين من هنا في أي وقت.', 'Need help? Reach out to technical support or teachers anytime from here.', '困った時はいつでもここから技術サポートや先生に連絡できます。')
    }
  ];
  return rawSteps.filter(s => !s.optional || (document.querySelector(s.selector)?.offsetParent !== null));
}

let tourWelcomeModalInstance = null;
let currentTourIndex = 0;

function getTourWelcomeModal() {
  const el = document.getElementById('tourWelcomeModal');
  if (!el) return null;
  if (!tourWelcomeModalInstance) tourWelcomeModalInstance = new bootstrap.Modal(el);
  return tourWelcomeModalInstance;
}

function maybePromptGuidedTour(userId) {
  if (!userId) return;
  if (sessionStorage.getItem(`academy_tour_done_${userId}`) === '1') return;
  const modal = getTourWelcomeModal();
  if (modal) modal.show();
}

function markTourDone() {
  if (currentUser && currentUser.id) {
    sessionStorage.setItem(`academy_tour_done_${currentUser.id}`, '1');
  }
}

function skipGuidedTour() {
  markTourDone();
  const modal = getTourWelcomeModal();
  if (modal) modal.hide();
  endGuidedTour();
}

function startGuidedTour(forceFromStart) {
  const modal = getTourWelcomeModal();
  if (modal) modal.hide();
  if (forceFromStart) currentTourIndex = 0;
  document.querySelectorAll('.main-container > section').forEach(sec => sec.style.display = 'none');
  const homeSec = document.getElementById('homeSection');
  if (homeSec) homeSec.style.display = 'flex';
  renderTourStep(currentTourIndex);
}

function clearTourHighlights() {
  document.querySelectorAll('.tour-spotlight-target').forEach(el => el.classList.remove('tour-spotlight-target'));
}

function renderTourStep(idx) {
  clearTourHighlights();
  const steps = getGuidedTourSteps();
  const step = steps[idx];
  if (!step) {
    endGuidedTour();
    return;
  }

  const drawer = document.getElementById('topNavDrawer');
  if (step.drawerStep) {
    if (drawer && !drawer.classList.contains('open')) toggleNavDrawer();
  } else {
    if (drawer && drawer.classList.contains('open')) closeNavDrawer();
  }

  setTimeout(() => {
    const target = document.querySelector(step.selector);
    const backdrop = document.getElementById('tourBackdrop');
    const card = document.getElementById('tourTooltipCard');
    const arrow = document.getElementById('tourArrowPointer');
    if (!backdrop || !card || !arrow) return;

    backdrop.classList.add('active');
    card.classList.add('active');

    const L = currentLang || 'ar';
    document.getElementById('tourStepCounter').textContent = `${idx + 1} / ${steps.length}`;
    const progressEl = document.getElementById('tourProgressFill');
    if (progressEl) progressEl.style.width = `${Math.round(((idx + 1) / steps.length) * 100)}%`;
    const skipLink = document.getElementById('tourSkipLink');
    if (skipLink) skipLink.textContent = L === 'en' ? 'Skip' : (L === 'ja' ? 'スキップ' : 'تخطي');
    document.getElementById('tourStepTitle').textContent = step.title;
    document.getElementById('tourStepDesc').textContent = step.desc;
    document.getElementById('tourPrevBtn').disabled = idx === 0;
    document.getElementById('tourPrevBtn').textContent = L === 'en' ? 'Previous' : (L === 'ja' ? '前へ' : 'السابق');
    document.getElementById('tourNextBtn').textContent = idx === steps.length - 1
      ? (L === 'en' ? 'Finish' : (L === 'ja' ? '完了' : 'إنهاء'))
      : (L === 'en' ? 'Next' : (L === 'ja' ? '次へ' : 'التالي'));

    const spotlightBox = document.getElementById('tourSpotlightBox');
    if (target && target.offsetParent !== null) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        const rect = target.getBoundingClientRect();
        const pad = 6;
        if (spotlightBox) {
          spotlightBox.classList.add('active');
          spotlightBox.style.left = `${Math.max(4, rect.left - pad)}px`;
          spotlightBox.style.top = `${Math.max(4, rect.top - pad)}px`;
          spotlightBox.style.width = `${rect.width + pad * 2}px`;
          spotlightBox.style.height = `${rect.height + pad * 2}px`;
        }
        const cardW = Math.min(340, window.innerWidth - 24);
        const cardH = Math.max(185, card.offsetHeight || 200);
        const left = Math.max(12, Math.min(rect.left + rect.width / 2 - cardW / 2, window.innerWidth - cardW - 12));
        const placeBelow = rect.bottom + cardH + 28 < window.innerHeight;
        const rawTop = placeBelow ? rect.bottom + 18 : rect.top - cardH - 18;
        const top = Math.max(12, Math.min(rawTop, window.innerHeight - cardH - 12));

        card.style.left = `${left}px`;
        card.style.top = `${top}px`;
        arrow.className = `tour-arrow-pointer ${placeBelow ? 'top' : 'bottom'}`;
        const arrowLeft = Math.max(18, Math.min(rect.left + rect.width / 2 - left - 7, cardW - 28));
        arrow.style.left = `${arrowLeft}px`;
      }, 180);
    } else {
      if (spotlightBox) spotlightBox.classList.remove('active');
      card.style.left = `${Math.max(12, (window.innerWidth - 330) / 2)}px`;
      card.style.top = '120px';
    }
  }, step.drawerStep ? 220 : 40);
}

function nextTourStep() {
  const steps = getGuidedTourSteps();
  if (currentTourIndex >= steps.length - 1) {
    markTourDone();
    endGuidedTour();
    showToast(currentLang === 'en' ? 'Tour completed! Good luck!' : (currentLang === 'ja' ? 'ガイド完了！頑張ってください！' : 'انتهت الجولة التعريفية! بالتوفيق في دراستك'), 'success');
    return;
  }
  currentTourIndex += 1;
  renderTourStep(currentTourIndex);
}

function prevTourStep() {
  if (currentTourIndex > 0) {
    currentTourIndex -= 1;
    renderTourStep(currentTourIndex);
  }
}

function endGuidedTour() {
  clearTourHighlights();
  markTourDone();
  closeNavDrawer();
  document.getElementById('tourBackdrop')?.classList.remove('active');
  document.getElementById('tourSpotlightBox')?.classList.remove('active');
  document.getElementById('tourTooltipCard')?.classList.remove('active');
}


// ===================== V2: PROJECTS, REPLY/PIN, SOUND/PUSH, BADGES, NOTES, FOCUS, EXPORT =====================
let activeChatReply = null;

function replyToMessage(msgId) {
  const m = chatMessages.find(x => Number(x.id) === Number(msgId));
  if (!m) return;
  const raw = String(m.text || '').replace(/^↪️ \[[^\]]+\]\n/, '');
  const snippet = raw.startsWith('[صوت]') ? 'رسالة صوتية' : (raw === '[صورة]' ? 'صورة' : raw.slice(0, 60));
  activeChatReply = { id: Number(m.id), sender: m.sender || 'User', snippet };
  const bar = document.getElementById('chatReplyPreviewBar');
  if (bar) {
    document.getElementById('chatReplySender').textContent = activeChatReply.sender;
    document.getElementById('chatReplySnippet').textContent = activeChatReply.snippet;
    bar.classList.add('show');
  }
  document.getElementById('chatInput')?.focus();
}

function clearChatReply() {
  activeChatReply = null;
  document.getElementById('chatReplyPreviewBar')?.classList.remove('show');
}

function renderPinnedChatBanner(pinnedObj) {
  const banner = document.getElementById('chatPinnedBanner');
  const txt = document.getElementById('chatPinnedText');
  const unpin = document.getElementById('chatUnpinBtn');
  if (!banner || !txt) return;
  if (pinnedObj && pinnedObj.text) {
    txt.textContent = `${pinnedObj.sender}: ${pinnedObj.text}`;
    banner.classList.add('show');
    if (unpin) unpin.style.display = (isAdminLoggedIn || (currentUser && currentUser.role === 'teacher')) ? 'inline-block' : 'none';
  } else {
    banner.classList.remove('show');
  }
}

async function pinChatMessage(msgId) {
  const m = chatMessages.find(x => Number(x.id) === Number(msgId));
  if (!m) return;
  const pinnedData = { id: Number(m.id), sender: m.sender || 'Admin', text: (m.text || '').slice(0, 110) };
  sessionStorage.setItem('academy_pinned_chat', JSON.stringify(pinnedData));
  renderPinnedChatBanner(pinnedData);
  try {
    await _supabase.from('chat_messages').update({ is_pinned: false }).neq('id', 0);
    await _supabase.from('chat_messages').update({ is_pinned: true }).eq('id', Number(msgId));
  } catch (_) {}
  showToast('تم تثبيت الرسالة أعلى المنتدى', 'success');
}

async function unpinChatMessage() {
  sessionStorage.removeItem('academy_pinned_chat');
  renderPinnedChatBanner(null);
  try {
    await _supabase.from('chat_messages').update({ is_pinned: false }).neq('id', 0);
  } catch (_) {}
}

// --- Code Projects Save / Load / Delete ---
function getActiveStudioMode() {
  if (document.getElementById('studioModeHtml')?.style.display !== 'none') return 'html';
  if (document.getElementById('studioModeCss')?.style.display !== 'none') return 'css';
  if (document.getElementById('studioModeCombined')?.style.display !== 'none') return 'html-css';
  if (document.getElementById('studioModeJs')?.style.display !== 'none') return 'js';
  return 'python';
}

function getSavedCodeProjects() {
  try {
    return JSON.parse(sessionStorage.getItem('academy_code_projects') || '[]');
  } catch (_) {
    return [];
  }
}

function renderSavedProjectsDropdown() {
  const sel = document.getElementById('savedProjectsSelect');
  if (!sel) return;
  const list = getSavedCodeProjects();
  sel.innerHTML = '<option value="">-- اختر مشروعاً محفوظاً --</option>' +
    list.map((p, idx) => `<option value="${idx}">${escapeHtml(p.name)} (${escapeHtml(p.mode.toUpperCase())})</option>`).join('');
}

async function saveCurrentCodeProject() {
  const nameInp = document.getElementById('newProjectNameInput');
  const name = (nameInp?.value || '').trim() || `مشروع ${new Date().toLocaleTimeString('ar-EG')}`;
  const mode = getActiveStudioMode();
  const payload = {
    name,
    mode,
    html: document.getElementById('htmlOnlyInput')?.value || '',
    css: document.getElementById('cssOnlyInput')?.value || '',
    combHtml: document.getElementById('studentSiteCode')?.value || '',
    combCss: document.getElementById('combinedCssCode')?.value || '',
    js: document.getElementById('jsCodeInput')?.value || '',
    py: document.getElementById('pyCodeInput')?.value || '',
    savedAt: new Date().toISOString()
  };
  const list = getSavedCodeProjects().filter(x => x.name !== name);
  list.unshift(payload);
  sessionStorage.setItem('academy_code_projects', JSON.stringify(list.slice(0, 20)));
  if (nameInp) nameInp.value = '';
  renderSavedProjectsDropdown();
  if (currentUser && currentUser.id) {
    try { await _supabase.from('profiles').update({ code_projects: list.slice(0, 20) }).eq('id', currentUser.id); } catch (_) {}
  }
  showToast('تم حفظ المشروع البرمجي بنجاح', 'success');
}

function loadSelectedCodeProject() {
  const sel = document.getElementById('savedProjectsSelect');
  if (!sel || sel.value === '') return;
  const list = getSavedCodeProjects();
  const proj = list[Number(sel.value)];
  if (!proj) return;
  openEditorMode(null, proj.mode);
  if (document.getElementById('htmlOnlyInput')) document.getElementById('htmlOnlyInput').value = proj.html || '';
  if (document.getElementById('cssOnlyInput')) document.getElementById('cssOnlyInput').value = proj.css || '';
  if (document.getElementById('studentSiteCode')) document.getElementById('studentSiteCode').value = proj.combHtml || '';
  if (document.getElementById('combinedCssCode')) document.getElementById('combinedCssCode').value = proj.combCss || '';
  if (document.getElementById('jsCodeInput')) document.getElementById('jsCodeInput').value = proj.js || '';
  if (document.getElementById('pyCodeInput')) document.getElementById('pyCodeInput').value = proj.py || '';
  showToast(`تم تحميل مشروع: ${proj.name}`, 'success');
}

async function deleteSelectedCodeProject() {
  const sel = document.getElementById('savedProjectsSelect');
  if (!sel || sel.value === '') return;
  const list = getSavedCodeProjects();
  list.splice(Number(sel.value), 1);
  sessionStorage.setItem('academy_code_projects', JSON.stringify(list));
  renderSavedProjectsDropdown();
  if (currentUser && currentUser.id) {
    try { await _supabase.from('profiles').update({ code_projects: list }).eq('id', currentUser.id); } catch (_) {}
  }
  showToast('تم حذف المشروع', 'info');
}

// --- Focus Mode & Personal Study Notes ---
let studyNotesModalInstance = null;
function toggleStudyFocusMode() {
  document.body.classList.toggle('study-focus-mode');
  const active = document.body.classList.contains('study-focus-mode');
  showToast(active ? 'تم تفعيل وضع التركيز للمذاكرة' : 'تم الخروج من وضع التركيز', 'info');
}

function openStudyNotesModal() {
  const el = document.getElementById('studyNotesModal');
  if (!el) return;
  if (!studyNotesModalInstance) studyNotesModalInstance = new bootstrap.Modal(el);
  const ta = document.getElementById('studyNotesTextarea');
  if (ta) ta.value = sessionStorage.getItem('academy_study_notes') || '';
  studyNotesModalInstance.show();
}

async function saveStudyNotes() {
  const text = document.getElementById('studyNotesTextarea')?.value || '';
  sessionStorage.setItem('academy_study_notes', text);
  if (currentUser && currentUser.id) {
    try { await _supabase.from('profiles').update({ study_notes: text }).eq('id', currentUser.id); } catch (_) {}
  }
  if (studyNotesModalInstance) studyNotesModalInstance.hide();
  showToast('تم حفظ ملاحظاتك الشخصية', 'success');
}

// --- Sound & Browser Push Notifications ---
function playNotificationChime() {
  const prefs = getStoredUiPrefs();
  if (prefs.soundNotifs === false) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch (_) {}
}

async function requestBrowserNotificationsPermission() {
  if (!('Notification' in window)) {
    showToast('متصفحك لا يدعم إشعارات النظام', 'warning');
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    playNotificationChime();
    new Notification('Global Code & AI Academy', { body: 'تم تفعيل تنبيهات المتصفح بنجاح!' });
    showToast('تم تفعيل إشعارات المتصفح', 'success');
  } else {
    showToast('لم يتم منح إذن إشعارات المتصفح', 'warning');
  }
}

// --- Achievement Badges & Digital Certificate ---
let certificateModalInstance = null;
function renderProfileBadges() {
  const grid = document.getElementById('profileBadgesGrid');
  if (!grid || !currentUser) return;
  const projectsCount = getSavedCodeProjects().length;
  const myMsgsCount = chatMessages.filter(m => m.sender === currentUser.name).length;
  const isHonored = honorStudents.some(h => h.name === currentUser.name);

  const badges = [
    { title: 'بداية موفقة', desc: 'تفعيل الحساب في الأكاديمية', icon: 'fa-rocket', unlocked: true },
    { title: 'مبرمج نشط', desc: 'حفظ مشروع في معمل الأكواد', icon: 'fa-code', unlocked: projectsCount > 0 },
    { title: 'متفاعل بالمنتدى', desc: 'المشاركة برسالة في المنتدى', icon: 'fa-comments', unlocked: myMsgsCount > 0 },
    { title: 'نجم لوحة الشرف', desc: 'الإدراج في قائمة المتميزين', icon: 'fa-crown', unlocked: isHonored }
  ];

  grid.innerHTML = badges.map(b => `
    <div class="col-6 col-md-3">
      <div class="badge-achievement-card ${b.unlocked ? 'unlocked' : 'locked'} h-100">
        <i class="fa-solid ${b.icon} fs-4 ${b.unlocked ? 'text-warning' : 'text-secondary'} mb-2"></i>
        <div class="fw-bold small">${b.title}</div>
        <small class="text-secondary d-block" style="font-size:0.72rem;">${b.desc}</small>
      </div>
    </div>
  `).join('');
}

function openDigitalCertificate() {
  const el = document.getElementById('certificateModal');
  if (!el || !currentUser) return;
  if (!certificateModalInstance) certificateModalInstance = new bootstrap.Modal(el);
  document.getElementById('certStudentName').textContent = currentUser.name || '-';
  document.getElementById('certStudentMeta').textContent = `${currentUser.grade || ''} ${currentUser.track ? '• ' + currentUser.track : ''}`;
  document.getElementById('certIssueDate').textContent = new Date().toLocaleDateString('ar-EG');
  certificateModalInstance.show();
}

// --- Admin Quick Lock/Unlock & CSV Export ---
async function toggleUserLockStatus(id, currentStatus) {
  if (!isMainAdmin()) {
    showToast('هذا الإجراء متاح للمشرف العام فقط', 'warning');
    return;
  }
  const nextStatus = currentStatus === 'locked' ? 'approved' : 'locked';
  await _supabase.from('profiles').update({ status: nextStatus }).eq('id', Number(id));
  await logAction(`${nextStatus === 'locked' ? 'إيقاف مؤقت' : 'إعادة تفعيل'} حساب #${id}`, 'admin');
  await fetchSupabaseData();
  showToast(nextStatus === 'locked' ? 'تم إيقاف الحساب مؤقتاً' : 'تم تفعيل الحساب', 'success');
}

function exportAdminReportCSV(type) {
  if (!isMainAdmin()) {
    showToast('التصدير متاح للمشرف العام فقط', 'warning');
    return;
  }
  let rows = [];
  let filename = 'report.csv';
  if (type === 'students') {
    filename = `academy_members_${new Date().toISOString().slice(0, 10)}.csv`;
    rows = [['ID', 'Name', 'Role', 'Grade', 'Status', 'Device', 'Created']];
    users.forEach(u => rows.push([u.id, u.name, u.role, u.grade, u.status, u.device_info || '', u.created_at || '']));
  } else {
    filename = `academy_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    rows = [['ID', 'Action', 'Role', 'User', 'Date']];
    auditLogs.forEach(l => rows.push([l.id, l.action, l.role || '', l.user_name || '', l.created_at || '']));
  }
  const csvStr = '\uFEFF' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('تم تصدير التقرير بنجاح', 'success');
}

document.addEventListener('DOMContentLoaded', () => {
  renderSavedProjectsDropdown();
  renderProfileBadges();
  try {
    const savedPin = JSON.parse(sessionStorage.getItem('academy_pinned_chat') || 'null');
    if (savedPin) renderPinnedChatBanner(savedPin);
  } catch (_) {}
});


// ===================== HIGH-END 7S SPLASH, OFFLINE, BACK-TO-TOP & RELIABILITY =====================
window.__academyInitialLoadDone = false;

function dismissAcademySplash() {
  const splash = document.getElementById('academySplashScreen');
  if (!splash || splash.classList.contains('fade-out')) return;
  sessionStorage.setItem('academy_splash_shown', '1');
  splash.classList.add('fade-out');
  setTimeout(() => { splash.style.display = 'none'; }, 960);
}

(function initAcademySplash7s() {
  const splash = document.getElementById('academySplashScreen');
  if (!splash) return;
  if (sessionStorage.getItem('academy_splash_shown') === '1') {
    splash.style.display = 'none';
    return;
  }

  const greetEl = document.getElementById('splashDynamicGreeting');
  const savedName = sessionStorage.getItem('admin_name') || '';
  if (greetEl) {
    if (savedName) {
      greetEl.textContent = `أهلاً بعودتك يا ${savedName} — جاري تجهيز المنصة...`;
    } else {
      const taglines = [
        'تعلّم • طبّق • أبدع — جاري تجهيز بيئة البرمجة لك...',
        'بيئة تفاعلية للبرمجة والذكاء الاصطناعي — لحظات وتبدأ...',
        'نجهز لك المذكرات والمعمل والمنتدى الآن...'
      ];
      greetEl.textContent = taglines[Math.floor(Math.random() * taglines.length)];
    }
  }

  setTimeout(() => {
    document.getElementById('splashSkipBtn')?.classList.add('visible');
  }, 1000);

  let minTimePassed = false;
  setTimeout(() => {
    minTimePassed = true;
    if (window.__academyInitialLoadDone) dismissAcademySplash();
  }, 7000);

  // Safety max timeout (10.5s) so slow networks never trap the user
  setTimeout(dismissAcademySplash, 10500);

  const checkReadyInterval = setInterval(() => {
    if (minTimePassed && window.__academyInitialLoadDone) {
      clearInterval(checkReadyInterval);
      dismissAcademySplash();
    }
  }, 200);
})();

// --- Offline / Online Smart Banner ---
function syncNetworkBanner() {
  const banner = document.getElementById('offlineStatusBanner');
  if (!banner) return;
  banner.classList.toggle('show', !navigator.onLine);
}
window.addEventListener('offline', () => {
  syncNetworkBanner();
  showToast('انقطع الاتصال بالإنترنت', 'warning');
});
window.addEventListener('online', () => {
  syncNetworkBanner();
  showToast('عاد الاتصال بالإنترنت!', 'success');
  if (typeof fetchSupabaseData === 'function') fetchSupabaseData();
});

// --- Back-to-Top Button ---
window.addEventListener('scroll', () => {
  const btn = document.getElementById('backToTopBtn');
  if (btn) btn.classList.toggle('show', window.scrollY > 320);
}, { passive: true });

// --- Double-Submit Guard & Safe Restore of Last Section ---
document.addEventListener('submit', (ev) => {
  const overlay = document.getElementById('globalLoadingOverlay');
  if (overlay && overlay.classList.contains('show')) {
    ev.preventDefault();
    return false;
  }
  if (!navigator.onLine) {
    ev.preventDefault();
    showToast('لا يوجد اتصال بالإنترنت حالياً — تأكد من الشبكة أولاً', 'error');
    return false;
  }
}, true);

window.addEventListener('unhandledrejection', (ev) => {
  if (ev && ev.reason) {
    // Prevent uncaught promise crashes from freezing UI
    hideLoadingOverlay();
  }
});

document.addEventListener('DOMContentLoaded', () => {
  syncNetworkBanner();
  setTimeout(() => {
    window.__academyInitialLoadDone = true;
    const lastSec = sessionStorage.getItem('academy_last_section');
    if (lastSec && lastSec !== 'homeSection' && document.getElementById(lastSec)) {
      const protectedSections = ['booksSection', 'videosSection', 'platformsSection', 'examsSection', 'forumSection', 'profileSection', 'settingsSection'];
      if (!protectedSections.includes(lastSec) || hasPlatformAccess()) {
        showSection(null, lastSec, document.getElementById(`nav-${lastSec}`));
      }
    }
  }, 900);
});


// ===================== V3: PWA INSTALL, GLOBAL SEARCH (Ctrl+K), LIVE SCHEDULE & FORUM ROOMS =====================
let currentForumRoom = 'all';

function switchForumRoom(roomKey, btnEl) {
  currentForumRoom = roomKey || 'all';
  document.querySelectorAll('.forum-room-pill').forEach(p => p.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderChat();
}

// --- PWA Install Prompt ---
let deferredPwaPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
  const btn = document.getElementById('installPwaBtn');
  if (btn) btn.style.display = 'inline-flex';
});

async function triggerPwaInstall() {
  if (!deferredPwaPrompt) {
    showToast('يمكنك تثبيت المنصة من قائمة المتصفح (Add to Home Screen)', 'info');
    return;
  }
  deferredPwaPrompt.prompt();
  const { outcome } = await deferredPwaPrompt.userChoice;
  if (outcome === 'accepted') {
    const btn = document.getElementById('installPwaBtn');
    if (btn) btn.style.display = 'none';
  }
  deferredPwaPrompt = null;
}

// --- Global Unified Search (Ctrl+K) ---
let globalSearchModalInstance = null;
function openGlobalSearchModal() {
  const el = document.getElementById('globalSearchModal');
  if (!el) return;
  if (!globalSearchModalInstance) globalSearchModalInstance = new bootstrap.Modal(el);
  globalSearchModalInstance.show();
  setTimeout(() => {
    const inp = document.getElementById('globalSearchInput');
    if (inp) { inp.focus(); runGlobalSearch(); }
  }, 220);
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openGlobalSearchModal();
  }
});

function runGlobalSearch() {
  const q = (document.getElementById('globalSearchInput')?.value || '').trim().toLowerCase();
  const container = document.getElementById('globalSearchResults');
  if (!container) return;

  const items = [];
  books.forEach(b => items.push({ type: 'كتاب / مذكرة', icon: 'fa-book-open text-danger', title: b.title, meta: b.grade || '', section: 'booksSection', url: b.url }));
  videos.forEach(v => items.push({ type: 'فيديو', icon: 'fa-video text-info', title: v.title, meta: 'شرح فيديو', section: 'videosSection', url: v.url }));
  platforms.forEach(p => items.push({ type: 'منصة', icon: 'fa-globe text-warning', title: p.title, meta: p.grade || '', section: 'platformsSection', url: p.url }));
  exams.forEach(ex => items.push({ type: 'اختبار', icon: 'fa-file-pen text-success', title: ex.title, meta: ex.grade || '', section: 'examsSection', url: ex.url }));
  notifications.forEach(n => items.push({ type: 'إشعار', icon: 'fa-bullhorn text-primary', title: n.title, meta: n.grade || n.date || '', section: 'homeSection' }));
  liveSchedules.forEach(s => items.push({ type: 'حصة مباشرة', icon: 'fa-calendar-days text-primary', title: s.title, meta: s.grade || '', section: 'scheduleSection', url: s.meeting_url }));

  const matched = q
    ? items.filter(i => (i.title || '').toLowerCase().includes(q) || (i.meta || '').toLowerCase().includes(q) || i.type.includes(q))
    : items.slice(0, 8);

  if (!matched.length) {
    container.innerHTML = '<p class="text-center text-secondary small py-3 m-0">لا توجد نتائج مطابقة</p>';
    return;
  }

  container.innerHTML = matched.slice(0, 15).map(item => `
    <div class="global-search-item" onclick="handleGlobalSearchClick('${item.section}', '${escapeHtml(item.url || '')}')">
      <div class="d-flex align-items-center gap-2">
        <i class="fa-solid ${item.icon}"></i>
        <div>
          <div class="fw-bold small">${escapeHtml(item.title)}</div>
          <small class="text-secondary">${escapeHtml(item.type)} ${item.meta ? '• ' + escapeHtml(item.meta) : ''}</small>
        </div>
      </div>
      <i class="fa-solid fa-arrow-left text-secondary small"></i>
    </div>
  `).join('');
}

function handleGlobalSearchClick(sectionId, url) {
  if (globalSearchModalInstance) globalSearchModalInstance.hide();
  if (url && (url.startsWith('http://') || url.startsWith('https://')) && !hasPlatformAccess()) {
    showToast(t('protectedAlert'), 'warning');
    showAuthModal('login');
    return;
  }
  showSection(null, sectionId, document.getElementById(`nav-${sectionId}`));
}

// --- Live Schedules & 1-Second Countdown ---
let liveSchedules = [];
let scheduleCountdownTimer = null;

async function loadLiveSchedules() {
  try {
    const { data, error } = await _supabase.from('live_schedules').select('*').order('start_time', { ascending: true });
    if (!error && data) {
      liveSchedules = data;
      sessionStorage.setItem('academy_live_schedules', JSON.stringify(data));
    } else {
      liveSchedules = JSON.parse(sessionStorage.getItem('academy_live_schedules') || '[]');
    }
  } catch (_) {
    liveSchedules = JSON.parse(sessionStorage.getItem('academy_live_schedules') || '[]');
  }
  renderLiveSchedules();
  renderAdminSchedules();
}

function formatCountdown(targetIso) {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (isNaN(diff)) return { text: '-', live: false };
  if (diff <= 0 && diff > -7200000) return { text: 'مباشر الآن!', live: true };
  if (diff <= -7200000) return { text: 'انتهت الحصة', live: false };
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  const parts = [];
  if (d > 0) parts.push(`${d}ي`);
  parts.push(`${String(h).padStart(2, '0')}س`);
  parts.push(`${String(m).padStart(2, '0')}د`);
  parts.push(`${String(s).padStart(2, '0')}ث`);
  return { text: `متبقي: ${parts.join(' ')}`, live: false };
}

function renderLiveSchedules() {
  const c = document.getElementById('liveSchedulesContainer');
  if (!c) return;
  const gFilter = document.getElementById('scheduleGradeFilter')?.value || '';
  const list = gFilter ? liveSchedules.filter(s => s.grade === gFilter) : liveSchedules;

  if (!list.length) {
    c.innerHTML = '<div class="col-12 text-center text-secondary py-4">لا توجد حصص مجدولة حالياً</div>';
    return;
  }

  c.innerHTML = list.map(s => {
    const cd = formatCountdown(s.start_time);
    const dateStr = new Date(s.start_time).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
    const linkBtn = s.meeting_url && isSafeImageSrc(s.meeting_url)
      ? `<a href="${escapeHtml(s.meeting_url)}" target="_blank" rel="noopener" class="btn btn-academy-primary btn-sm rounded-pill px-3">دخول الحصة</a>`
      : '';
    return `
    <div class="col-md-6">
      <div class="sub-tile h-100 d-flex flex-column justify-content-between gap-2">
        <div class="d-flex justify-content-between align-items-start gap-2">
          <div>
            <h6 class="fw-bold mb-1">${escapeHtml(s.title)}</h6>
            <small class="text-secondary d-block">${escapeHtml(s.grade || '')}${s.track ? ' • ' + escapeHtml(s.track) : ''}</small>
            <small class="text-info d-block mt-1"><i class="fa-regular fa-clock me-1"></i>${escapeHtml(dateStr)}</small>
          </div>
          <span class="schedule-countdown-pill ${cd.live ? 'live-now' : ''}" data-countdown-iso="${escapeHtml(s.start_time)}">
            <i class="fa-solid ${cd.live ? 'fa-tower-broadcast' : 'fa-hourglass-half'}"></i>
            <span>${escapeHtml(cd.text)}</span>
          </span>
        </div>
        ${linkBtn ? `<div class="mt-2">${linkBtn}</div>` : ''}
      </div>
    </div>
  `;
  }).join('');

  if (!scheduleCountdownTimer) {
    scheduleCountdownTimer = setInterval(() => {
      document.querySelectorAll('[data-countdown-iso]').forEach(el => {
        const cd = formatCountdown(el.getAttribute('data-countdown-iso'));
        el.classList.toggle('live-now', cd.live);
        const span = el.querySelector('span');
        if (span) span.textContent = cd.text;
      });
    }, 1000);
  }
}

function renderAdminSchedules() {
  const c = document.getElementById('adminScheduleList');
  const badge = document.getElementById('adminScheduleCountBadge');
  if (badge) badge.textContent = `${liveSchedules.length} حصة`;
  if (!c) return;
  c.innerHTML = liveSchedules.map(s => {
    const cd = formatCountdown(s.start_time);
    return `
    <div class="d-flex justify-content-between align-items-center p-3 border rounded-3 gap-2 flex-wrap" style="background: var(--bg-elevated);">
      <div>
        <div class="d-flex align-items-center gap-2 flex-wrap">
          <strong class="small">${escapeHtml(s.title)}</strong>
          <span class="badge ${cd.live ? 'bg-danger' : 'bg-primary-subtle text-primary'} rounded-pill" style="font-size:0.7rem;">${escapeHtml(cd.text)}</span>
        </div>
        <small class="d-block text-secondary mt-1">${escapeHtml(s.grade)}${s.track ? ' • ' + escapeHtml(s.track) : ''} • ${new Date(s.start_time).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</small>
      </div>
      <div class="d-flex gap-1">
        <button type="button" class="btn btn-outline-primary btn-sm rounded-pill px-2" onclick="editLiveSchedule(${Number(s.id)})" title="تعديل الحصة" aria-label="تعديل الحصة"><i class="fa-solid fa-pen"></i></button>
        <button type="button" class="btn btn-outline-danger btn-sm rounded-pill px-2" onclick="deleteLiveSchedule(${Number(s.id)})" title="حذف الحصة" aria-label="حذف الحصة"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>
  `;
  }).join('') || '<p class="small text-secondary m-0 text-center py-3">لا توجد حصص مجدولة حالياً</p>';
}

function toLocalDatetimeInputValue(isoStr) {
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function editLiveSchedule(id) {
  const s = liveSchedules.find(x => Number(x.id) === Number(id));
  if (!s) return;
  const editEl = document.getElementById('schedEditId');
  if (editEl) editEl.value = String(s.id);
  document.getElementById('schedTitle').value = s.title || '';
  document.getElementById('schedGrade').value = s.grade || 'الصف الثاني الثانوي';
  document.getElementById('schedTrack').value = s.track || '';
  document.getElementById('schedStartTime').value = toLocalDatetimeInputValue(s.start_time);
  document.getElementById('schedMeetingUrl').value = s.meeting_url || '';
  const btn = document.getElementById('schedSubmitBtn');
  if (btn) btn.innerHTML = '<i class="fa-solid fa-check me-1"></i> حفظ التعديل';
  const cancelBtn = document.getElementById('schedCancelEditBtn');
  if (cancelBtn) cancelBtn.style.display = 'inline-block';
  document.getElementById('schedTitle')?.focus();
}

function cancelEditLiveSchedule() {
  const form = document.getElementById('adminScheduleForm');
  if (form) form.reset();
  const editEl = document.getElementById('schedEditId');
  if (editEl) editEl.value = '';
  const btn = document.getElementById('schedSubmitBtn');
  if (btn) btn.innerHTML = '<i class="fa-solid fa-plus me-1"></i> إضافة حصة';
  const cancelBtn = document.getElementById('schedCancelEditBtn');
  if (cancelBtn) cancelBtn.style.display = 'none';
}

async function addLiveSchedule(e) {
  e.preventDefault();
  const editId = document.getElementById('schedEditId')?.value || '';
  const title = document.getElementById('schedTitle').value.trim();
  const grade = document.getElementById('schedGrade').value;
  const track = (document.getElementById('schedTrack').value || '').trim();
  const startRaw = document.getElementById('schedStartTime').value;
  const meeting_url = document.getElementById('schedMeetingUrl').value.trim();
  const start_time = new Date(startRaw).toISOString();

  const row = { title, grade, track, start_time, meeting_url };
  if (editId) {
    let updated = false;
    try {
      const { error } = await _supabase.from('live_schedules').update(row).eq('id', Number(editId));
      if (!error) updated = true;
    } catch (_) {}
    if (!updated) {
      liveSchedules = liveSchedules.map(s => Number(s.id) === Number(editId) ? { ...s, ...row } : s);
      sessionStorage.setItem('academy_live_schedules', JSON.stringify(liveSchedules));
    } else {
      await loadLiveSchedules();
    }
    cancelEditLiveSchedule();
    renderLiveSchedules();
    renderAdminSchedules();
    showToast('تم تحديث الحصة بنجاح', 'success');
    return;
  }

  let inserted = false;
  try {
    const { error } = await _supabase.from('live_schedules').insert([row]);
    if (!error) inserted = true;
  } catch (_) {}

  if (!inserted) {
    liveSchedules.push({ id: Date.now(), ...row });
    sessionStorage.setItem('academy_live_schedules', JSON.stringify(liveSchedules));
  } else {
    await loadLiveSchedules();
  }
  cancelEditLiveSchedule();
  renderLiveSchedules();
  renderAdminSchedules();
  showToast('تمت إضافة الحصة للجدول بنجاح', 'success');
}

async function deleteLiveSchedule(id) {
  try {
    await _supabase.from('live_schedules').delete().eq('id', Number(id));
  } catch (_) {}
  liveSchedules = liveSchedules.filter(s => Number(s.id) !== Number(id));
  sessionStorage.setItem('academy_live_schedules', JSON.stringify(liveSchedules));
  renderLiveSchedules();
  renderAdminSchedules();
  showToast('تم حذف الحصة', 'info');
}

document.addEventListener('DOMContentLoaded', () => {
  loadLiveSchedules();
});

document.addEventListener('keydown', (e) => {
  const card = document.getElementById('tourTooltipCard');
  if (!card || !card.classList.contains('active')) return;
  if (e.key === 'Escape') { endGuidedTour(); return; }
  if (e.key === 'Enter') { e.preventDefault(); nextTourStep(); }
});
window.addEventListener('resize', () => {
  const card = document.getElementById('tourTooltipCard');
  if (card && card.classList.contains('active')) {
    renderTourStep(currentTourIndex);
  }
});

function downloadEditorCode(inputId, filename) {
  const el = document.getElementById(inputId);
  if (!el) return;
  const content = el.value || '';
  if (!content.trim()) {
    showToast('المحرر فارغ، اكتب كوداً أولاً قبل التنزيل', 'warning');
    return;
  }
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast(`تم تنزيل ${filename}`, 'success');
}
