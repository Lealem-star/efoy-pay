export type SiteLang = "en" | "am";

export const translations = {
  en: {
    meta: {
      title: "Efoy Pay | Simplified Digital Payments for Ethiopian Businesses",
      description:
        "One platform. Multiple payment methods. Simpler business payments for Ethiopian merchants without building separate integrations.",
    },
    nav: {
      home: "Home",
      howItWorks: "How It Works",
      solutions: "Solutions",
      features: "Features",
      pricing: "Pricing",
      about: "About",
      merchantLogin: "Merchant Login",
      becomeMerchant: "Download the App",
      menuLabel: "Toggle navigation menu",
    },
    hero: {
      eyebrow: "DIGITAL PAYMENTS MADE SIMPLE",
      headline: "Accept Payments. Focus on Growing Your Business.",
      description:
        "Efoy Pay brings digital payment acceptance directly to your business through an easy-to-use mobile POS application. Let your cashiers initiate payments, let customers authorize securely, and manage your business transactions from one platform.",
      primaryCta: "Download the App",
      secondaryCta: "Explore the App",
      supportingMessage:
        "One platform. Multiple payment options. Simpler business payments.",
      phoneCaptions: {
        login: "Cashier & Owner Login",
        pos: "Mobile POS Dashboard",
        payment: "Customer Payment Flow",
      },
    },
    mobileShowcase: {
      eyebrow: "EFOY PAY MOBILE POS",
      heading: "Meet the Efoy Pay Mobile POS.",
      subheading:
        "A simple mobile payment experience designed to help businesses accept payments without complicated payment infrastructure.",
      screens: [
        {
          id: "login" as const,
          title: "Owner & Cashier Login",
          tag: "Access",
          description:
            "Sign in seamlessly with Ethiopian phone numbers (+251) and English or Amharic language selection right from the login screen.",
          points: [
            "Dedicated Cashier PIN & Business Owner sign-in",
            "Built-in +251 phone formatting & SMS OTP PIN setup",
            "Instant EN / አማ language switching",
          ],
        },
        {
          id: "register" as const,
          title: "Business Registration",
          tag: "Onboarding",
          description:
            "Onboard your business in minutes by submitting your business details, industry type, and primary owner contact for verification.",
          points: [
            "Supports restaurants, healthcare, schools, and retail",
            "No custom gateway coding or hardware purchase needed",
            "Branch and cashier setup unlocked after review",
          ],
        },
        {
          id: "posHome" as const,
          title: "POS Dashboard",
          tag: "Daily POS",
          description:
            "Cashiers and owners monitor daily sales, cash totals, separate cashier tips balance, and recent transactions at a glance.",
          points: [
            "Strict separation of business sales and cashier tips",
            "Direct access to product catalog or one-time sales",
            "Live branch totals with balance privacy toggle",
          ],
        },
        {
          id: "oneTimeSale" as const,
          title: "One-Time Sale",
          tag: "Fast Entry",
          description:
            "Sell negotiated or off-catalog items immediately by entering an item name and ETB amount directly on the POS screen.",
          points: [
            "Add multiple catalog and custom items to one sale",
            "Exact ETB amount entry with automatic cart subtotals",
            "Transparent commission & fee breakdown before confirmation",
          ],
        },
        {
          id: "paymentRequest" as const,
          title: "Customer Payment Request",
          tag: "Checkout",
          description:
            "Select a supported payment channel, enter the customer's phone number, add optional tips, and initiate a secure authorization request.",
          points: [
            "Supports Cash POS plus Telebirr, CBE Birr, M-Pesa & Awash",
            "Clear customer-paid fee breakdown before confirmation",
            "Efoy Pay never collects or stores customer PINs",
          ],
        },
        {
          id: "paymentSuccess" as const,
          title: "Payment Confirmation",
          tag: "Verified",
          description:
            "Transactions move to Paid only after authoritative provider confirmation — eliminating guesswork for your frontline counter staff.",
          points: [
            "Clear Paid, Pending, Cancelled, Failed, or Expired states",
            "Zero false positives or silent cash conversion on pending prompts",
            "Immediate transition to the customer's digital receipt",
          ],
        },
        {
          id: "receipt" as const,
          title: "Digital Receipt",
          tag: "Receipts",
          description:
            "Present itemized ETB digital receipts containing business name, branch, cashier name, payment method, fees, and reference ID.",
          points: [
            "Unique #EFY transaction reference on every paid order",
            "Itemized pricing showing merchant proceeds vs customer fee",
            "One-tap copy & share summary for customers",
          ],
        },
        {
          id: "history" as const,
          title: "Transaction History",
          tag: "Analytics",
          description:
            "Filter branch sales by Today, This Week, or This Month, search by reference ID, and compare Cash vs Digital totals and tips.",
          points: [
            "Real-time Cash vs Digital volume breakdown",
            "Status and payment method filters for quick reconciliation",
            "Tap any paid order to reopen its digital receipt",
          ],
        },
      ],
    },
    ecosystem: {
      eyebrow: "PAYMENT ECOSYSTEM",
      heading: "One Platform. Multiple Ways to Pay.",
      description:
        "Manage supported digital payment channels through a single Efoy Pay interface rather than building separate merchant connections for each provider.",
      footnote:
        "Provider availability depends on finalized commercial and technical gateway activation.",
      channels: [
        {
          name: "Telebirr",
          category: "Mobile Money",
          status: "Planned Integration · Subject to Confirmation",
          description:
            "Designed for customer mobile prompt and QR authorization flows directly through Telebirr.",
        },
        {
          name: "CBE Birr",
          category: "Bank Wallet",
          status: "Planned Integration · Subject to Confirmation",
          description:
            "Structured to support Commercial Bank of Ethiopia mobile wallet checkout requests.",
        },
        {
          name: "M-Pesa",
          category: "Mobile Money",
          status: "Planned Integration · Subject to Confirmation",
          description:
            "Built to accommodate mobile money authorization prompts on Ethiopia's growing wallet ecosystem.",
        },
        {
          name: "Bank Cards",
          category: "Card Rails",
          status: "Availability Subject to Gateway Confirmation",
          description:
            "Card acceptance workflows planned alongside supported payment gateway rail activation.",
        },
      ],
    },
    problemSolution: {
      eyebrow: "WHY EFOY PAY",
      heading: "Your Business Deserves a Simpler Way to Accept Payments.",
      subheading:
        "While multiple digital payment gateways exist in Ethiopia, businesses often cannot adopt them because each requires custom engineering and separate workflows.",
      challengeLabel: "The Challenge",
      solutionLabel: "Efoy Pay Solution",
      items: [
        {
          challenge: "Multiple payment channels are difficult to manage.",
          challengeDetail:
            "Handling separate wallets, confirmation screens, and daily totals across counters creates confusion and reconciliation delays.",
          solution: "Centralized payment acceptance.",
          solutionDetail:
            "Unify supported payment methods, cashier operations, and transaction tracking in one platform built for Ethiopian businesses.",
        },
        {
          challenge: "Building payment integrations is expensive.",
          challengeDetail:
            "Connecting directly to payment gateways forces merchants to hire software developers, build custom systems, and maintain APIs.",
          solution: "Ready-to-use payment infrastructure.",
          solutionDetail:
            "Onboard onto Efoy Pay without writing API code or building your own checkout system from scratch.",
        },
        {
          challenge: "Cashiers need a simple payment process.",
          challengeDetail:
            "Frontline staff should never juggle complicated tools or guess whether a customer payment truly succeeded.",
          solution: "Cashier-initiated payment requests.",
          solutionDetail:
            "Cashiers select the amount and payment method, initiate a clean authorization request, and receive verified status updates.",
        },
      ],
    },
    howItWorks: {
      eyebrow: "HOW THE MOBILE APP WORKS",
      heading: "From Payment Request to Confirmation. Simple.",
      subheading:
        "Select any step to preview the exact Efoy Pay mobile screen — customers always authorize via their provider's secure PIN channel.",
      steps: [
        {
          step: "01",
          screen: "oneTimeSale" as const,
          title: "Cashier Prepares the Sale",
          description:
            "Cashier prepares the sale using the Efoy Pay mobile application from the product catalog or quick one-time sale entry.",
        },
        {
          step: "02",
          screen: "paymentRequest" as const,
          title: "Enter Phone & Select Method",
          description:
            "Cashier enters the customer's phone number and selects a supported payment method with transparent customer fee calculation.",
        },
        {
          step: "03",
          screen: "paymentRequest" as const,
          title: "Customer Receives Request",
          description:
            "Customer receives the payment authorization request directly through their supported mobile money or banking provider.",
        },
        {
          step: "04",
          screen: "paymentSuccess" as const,
          title: "Secure Provider PIN Authorization",
          description:
            "Customer authorizes payment using the provider's secure PIN process on their own device. Efoy Pay never collects PINs.",
        },
        {
          step: "05",
          screen: "receipt" as const,
          title: "Verified Confirmation & Receipt",
          description:
            "Efoy Pay displays verified payment confirmation and generates an itemized digital receipt immediately for the customer.",
        },
      ],
    },
    appGallery: {
      eyebrow: "MOBILE APP GALLERY",
      heading: "Everything Your Business Needs. Right in Your Pocket.",
      subheading:
        "Browse the complete Efoy Pay mobile experience built for Ethiopian business owners and frontline cashiers.",
      prevLabel: "Previous",
      nextLabel: "Next",
    },
    features: {
      eyebrow: "PLATFORM CAPABILITIES",
      heading: "Everything Your Business Needs to Manage Digital Payments.",
      subheading:
        "Focused payment acceptance and operational visibility tools — without forcing you into bloated ERP or accounting software.",
      cards: [
        {
          title: "Payment Requests",
          description:
            "Initiate structured customer payment requests at checkout with unique references and clear expiration tracking.",
        },
        {
          title: "Multiple Payment Methods",
          description:
            "Operate multiple supported payment channels from a single workflow as provider integrations activate.",
        },
        {
          title: "Transaction Management",
          description:
            "Monitor payment statuses clearly across branches — pending, successful, failed, or requiring verification.",
        },
        {
          title: "Cashier Management",
          description:
            "Assign cashiers to specific branches with server-enforced branch scoping and activity visibility.",
        },
        {
          title: "Settlement Tracking",
          description:
            "Track settled vs. open batches with clear ledger separation between merchant proceeds and platform fees.",
        },
        {
          title: "Digital Receipts",
          description:
            "Generate itemized transaction receipts with merchant, branch, method, timestamp, and payment reference.",
        },
      ],
    },
    industries: {
      eyebrow: "INDUSTRY SOLUTIONS",
      heading: "One Payment Platform. Different Business Needs.",
      subheading:
        "Built to match how Ethiopian service counters, reception desks, and retail checkouts actually operate.",
      cards: [
        {
          title: "Restaurants and Hospitality",
          description:
            "Serve tables and takeaway counters faster with clean order checkout, itemized digital receipts, and optional separate cashier tip tracking.",
          tag: "Hospitality",
        },
        {
          title: "Healthcare and Pharmacies",
          description:
            "Handle reception, lab, and pharmacy counter payments smoothly with reference-based billing that keeps patient medical records private.",
          tag: "Healthcare",
        },
        {
          title: "Schools and Educational Institutions",
          description:
            "Organize tuition and administrative fee payments across campus counters with clear student reference records and verified transaction logs.",
          tag: "Education",
        },
        {
          title: "Retail and Shops",
          description:
            "Accept catalog-priced or negotiated item sales at the counter while tracking branch transactions in one organized dashboard.",
          tag: "Retail",
        },
      ],
    },
    about: {
      eyebrow: "ABOUT EFOY PAY",
      heading: "Making Digital Payments Easier for Ethiopian Businesses.",
      intro:
        "Efoy Pay aims to simplify how businesses accept and manage digital payments by bringing multiple payment channels together through one centralized platform. We believe businesses should focus on serving customers and growing their operations, not struggling with complicated payment infrastructure.",
      pillars: [
        {
          label: "Our Mission",
          text: "Remove technical and operational barriers so any Ethiopian business can accept and manage digital payments reliably from a single platform.",
        },
        {
          label: "Our Vision",
          text: "Become the trusted payment acceptance layer connecting Ethiopian merchants, cashiers, and supported payment providers effortlessly.",
        },
        {
          label: "Core Values",
          text: "Transparency in pricing, strict security boundaries around customer PINs, clarity in transaction records, and practical simplicity for merchants.",
        },
      ],
    },
    benefits: {
      eyebrow: "MERCHANT BENEFITS",
      heading: "Spend Less Time Managing Payments. More Time Growing Your Business.",
      list: [
        "Simplified payment acceptance",
        "Centralized payment management",
        "Reduced need for separate payment integrations",
        "Better transaction visibility",
        "Convenient cashier operations",
        "Transparent transaction fees",
        "Multiple supported payment channels",
      ],
      previewTitle: "Clear Separation of Funds",
      previewItems: [
        { label: "Merchant Sale Proceeds", value: "100% to Business" },
        { label: "Standard Commission", value: "1% Baseline (Flexible Tiers)" },
        { label: "Customer Wallet PIN", value: "Handled Strictly by Provider" },
      ],
    },
    pricing: {
      eyebrow: "PRICING",
      heading: "Flexible, Volume-Ready Transaction Pricing.",
      subheading:
        "Transparent pricing structured around your business size and monthly transaction volume, starting from a 1% standard rate.",
      rateBadge: "From 1%",
      exampleLabel: "Standard 1% Example",
      exampleRows: [
        { label: "Transaction amount", value: "ETB 1,000" },
        { label: "Standard commission (1%)", value: "ETB 10" },
        { label: "Customer total", value: "ETB 1,010" },
        { label: "Merchant proceeds", value: "ETB 1,000" },
      ],
      exampleNote:
        "Illustrative customer-paid 1% standard rate. Final commercial rates and flat-fee arrangements are confirmed during merchant onboarding.",
      tiersTitle: "Commercial Pricing Options",
      tiers: [
        {
          name: "Standard Commission",
          rate: "1% per transaction",
          text: "Simple standard commission rate per digital transaction for retail stores, cafés, and service businesses.",
        },
        {
          name: "Large Businesses",
          rate: "1% · Volume plan",
          text: "Tailored commercial package built around the 1% baseline for established high-throughput businesses.",
        },
        {
          name: "Standard Flat Fee",
          rate: "Fixed per transaction",
          text: "Predictable flat-fee transaction structure designed for qualifying everyday merchants.",
        },
        {
          name: "Major High-Volume Businesses",
          rate: "Preferential flat fee",
          text: "Dedicated high-volume flat-fee pricing for major enterprises processing large daily transaction counts.",
        },
        {
          name: "Strategic Partnerships",
          rate: "Up to 2% · Custom terms",
          text: "Flexible commercial partnership pricing up to 2% tailored for multi-branch networks and strategic partners.",
        },
      ],
      benefitsTitle: "Included Commercial Capabilities",
      benefits: [
        {
          title: "Real-Time Settlement Options",
          text: "Real-time transaction settlement availability, subject to the agreed commercial setup and supported banking arrangements.",
        },
        {
          title: "Digital Tipping Support",
          text: "Allows customers to tip waiters and cashiers conveniently through digital payments, subject to supported product setup.",
        },
        {
          title: "Flexible Integration & Setup",
          text: "Payment workflows and fee configurations tailored to your business structure and transaction volume.",
        },
      ],
    },
    security: {
      eyebrow: "SECURITY & TRUST",
      heading: "Your Payments Deserve Transparency and Protection.",
      subheading:
        "Efoy Pay is architected with strict boundaries so customer authorization credentials never cross into merchant or cashier applications.",
      items: [
        {
          title: "Provider-Handled Authorization",
          text: "Customers authorize digital payments strictly through the supported provider's official confirmation channel.",
        },
        {
          title: "Zero Customer PIN Collection",
          text: "PIN authorization is always handled by the appropriate payment provider. Efoy Pay never asks for, collects, or stores customer payment PINs.",
        },
        {
          title: "Verified Transaction Statuses",
          text: "A payment is marked successful only after verified provider confirmation — uncertain attempts are never silently treated as successful or converted to cash.",
        },
        {
          title: "Merchant & Cashier Access Controls",
          text: "Role-based authorization and branch-level isolation keep merchants and cashiers scoped strictly to their assigned data.",
        },
        {
          title: "Immutable Transaction Records",
          text: "Every order, fee snapshot, and payment attempt carries a unique reference code and double-entry accounting trail.",
        },
        {
          title: "Customer Information Protection",
          text: "Customer references remain minimal without storing unnecessary medical or sensitive personal data.",
        },
        {
          title: "Failed & Disputed Payment Procedures",
          text: "Failed or unresolved payment attempts are clearly surfaced with structured reconciliation and support escalation paths.",
        },
      ],
    },
    faq: {
      eyebrow: "FREQUENTLY ASKED QUESTIONS",
      heading: "Clear Answers Before You Register.",
      items: [
        {
          q: "What is Efoy Pay?",
          a: "Efoy Pay is a centralized multi-merchant digital payment acceptance platform in Ethiopia. It enables businesses to initiate, track, and manage digital payments across supported payment channels from one platform without building separate payment integrations.",
        },
        {
          q: "Who can become an Efoy Pay merchant?",
          a: "Eligible Ethiopian businesses across hospitality, clinics, pharmacies, schools, retail shops, and service counters can submit a merchant onboarding application for review and activation.",
        },
        {
          q: "How does Efoy Pay work?",
          a: "Once a merchant onboards, cashiers enter the order amount and customer phone number (or present a supported payment request). The customer confirms via their provider's authorization channel, and Efoy Pay records the verified payment status.",
        },
        {
          q: "Which payment methods are supported?",
          a: "Efoy Pay is designed around Ethiopian digital payment channels including Telebirr, CBE Birr, M-Pesa, and Bank Cards, with live channel availability subject to final provider integration and commercial confirmation.",
        },
        {
          q: "How does a cashier initiate payment?",
          a: "Cashiers log into their assigned branch on the Efoy Pay Mobile App, select items or enter a sale amount, choose a supported payment provider, enter the customer's phone number, and send the payment authorization request.",
        },
        {
          q: "Does a customer need an Efoy Pay account?",
          a: "No. Customers do not need an Efoy Pay account — they simply pay using their existing supported mobile wallet or banking provider.",
        },
        {
          q: "How does a customer authorize payment?",
          a: "The customer receives an authorization prompt from their payment provider and enters their PIN strictly inside their provider's secure USSD or mobile wallet screen. Efoy Pay never collects customer PINs.",
        },
        {
          q: "How much does Efoy Pay charge?",
          a: "Efoy Pay offers flexible pricing options based on business size and transaction volume, starting at a standard 1% commission per transaction (e.g., on an ETB 1,000 sale, the illustrative 1% fee is ETB 10, customer total is ETB 1,010, and merchant proceeds are ETB 1,000). Volume flat-fee plans and custom partnership terms up to 2% are also available during onboarding.",
        },
        {
          q: "How do merchants receive their money?",
          a: "Eligible merchant sales are tracked separately from platform fees in double-entry ledger records. Final settlement schedules and payout bank configurations are established during merchant onboarding and provider commercial confirmation.",
        },
        {
          q: "What happens when a payment fails?",
          a: "Failed, expired, or unresolved payments are clearly marked as unconfirmed and never treated as successful. Cashiers can see the exact status and initiate a new attempt or follow reconciliation procedures.",
        },
        {
          q: "Can a business register multiple cashiers?",
          a: "Yes. Businesses can configure multiple branches and assign individual cashier accounts to specific branches with separate activity tracking.",
        },
        {
          q: "How can I contact Efoy Pay support?",
          a: "You can reach Efoy Pay support via the Contact / Support section in the footer or submit an inquiry directly through our configurable support channel.",
        },
      ],
    },
    cta: {
      headline: "Ready to Make Payments Easier?",
      description:
        "Bring your business into a simpler digital payment experience with Efoy Pay.",
      primary: "Download the App",
      secondary: "Contact Support",
    },
    footer: {
      tagline: "ONE PLATFORM. MULTIPLE PAYMENT METHODS. SIMPLER BUSINESS PAYMENTS.",
      company: "Company",
      aboutEfoy: "About Efoy Pay",
      ourMission: "Our Mission",
      platform: "Platform",
      howItWorks: "How It Works",
      features: "Features",
      pricing: "Pricing",
      merchants: "Merchants",
      becomeMerchant: "Become a Merchant",
      merchantLogin: "Merchant Login",
      support: "Support",
      contact: "Contact",
      faqs: "FAQs",
      reportIssue: "Report a Payment Issue",
      legal: "Legal",
      terms: "Terms of Service",
      privacy: "Privacy Policy",
      refund: "Refund Policy",
      language: "Language",
      copyright: "© 2026 Efoy Pay. All Rights Reserved.",
    },
    dialogs: {
      close: "Close",
      merchantLoginTitle: "Download the Efoy Pay App",
      merchantLoginBody:
        "Merchant registration, owner management, and cashier POS operations run inside the dedicated Efoy Pay Mobile App. Download the app to register your business and start accepting digital payments.",
      downloadAppTitle: "Efoy Pay Mobile App",
      googlePlayLabel: "Google Play",
      googlePlaySub: "Android 8.0+ Devices",
      appStoreLabel: "App Store",
      appStoreSub: "iPhone & iPad",
      directDownloadLabel: "Direct Android Installer (APK)",
      directDownloadSub: "Provided directly upon merchant activation",
      storeOpenBtn: "Download",
      storeComingSoon: "Available Soon",
      merchantLoginNote:
        "Open the Efoy Pay mobile app and tap \"Create owner account\" to submit your business onboarding request directly from your phone.",
      contactTitle: "Contact Efoy Pay Support",
      contactBody:
        "Need onboarding guidance or need to report a payment discrepancy? Share your inquiry using the contact form below or configure VITE_SUPPORT_EMAIL / VITE_SUPPORT_PHONE for direct deployment links.",
      nameLabel: "Business / Contact Name",
      phoneLabel: "Phone or Email",
      topicLabel: "Inquiry Type",
      messageLabel: "Message",
      sendBtn: "Prepare Support Request",
      sentTitle: "Inquiry Prepared",
      sentBody:
        "Thank you. Please connect a live support inbox via environment configuration (VITE_SUPPORT_EMAIL) before production launch.",
      validationRequired: "Please fill in all required fields before submitting.",
      legalTitles: {
        terms: "Terms of Service",
        privacy: "Privacy Policy",
        refund: "Refund Policy",
      },
      legalNotice:
        "Final commercial, regulatory, and provider-specific legal terms will be linked via environment configuration (VITE_TERMS_URL, VITE_PRIVACY_POLICY_URL, VITE_REFUND_POLICY_URL) prior to production rollout.",
    },
  },
  am: {
    meta: {
      title: "እፎይ ፔይ | ለንግዶች ቀላል ዲጂታል ክፍያ",
      description:
        "አንድ መድረክ። ብዙ የክፍያ አማራጮች። ለኢትዮጵያ ንግዶች የተለያዩ Integration ሳይገነቡ ቀላል ዲጂታል ክፍያ መቀበያ።",
    },
    nav: {
      home: "መነሻ",
      howItWorks: "እንዴት ይሰራል",
      solutions: "መፍትሄዎች",
      features: "ባህሪያት",
      pricing: "ዋጋ",
      about: "ስለ እኛ",
      merchantLogin: "የነጋዴ መግቢያ",
      becomeMerchant: "መተግበሪያውን ያውርዱ",
      menuLabel: "ማውጫ ክፈት ወይም ዝጋ",
    },
    hero: {
      eyebrow: "ዲጂታል ክፍያ ቀላል ተደርጓል",
      headline: "ክፍያዎችን ይቀበሉ። ንግድዎን በማሳደግ ላይ ያተኩሩ።",
      description:
        "እፎይ ፔይ (Efoy Pay) ለመጠቀም ቀላል በሆነ የሞባይል POS መተግበሪያ ዲጂታል ክፍያ መቀበልን በቀጥታ ወደ ንግድዎ ያመጣል። ካሸሮችዎ ክፍያ እንዲጠይቁ፣ ደንበኞች በደህንነት እንዲያረጋግጡ እና ግብይቶችዎን ከአንድ መድረክ እንዲያስተዳድሩ ያስችላል።",
      primaryCta: "መተግበሪያውን ያውርዱ",
      secondaryCta: "መተግበሪያውን ይመልከቱ",
      supportingMessage: "አንድ መድረክ። ብዙ የክፍያ አማራጮች። ቀላል የንግድ ክፍያዎች።",
      phoneCaptions: {
        login: "የካሸር እና ባለቤት መግቢያ",
        pos: "የሞባይል POS ዳሽቦርድ",
        payment: "የደንበኛ ክፍያ ሂደት",
      },
    },
    mobileShowcase: {
      eyebrow: "የእፎይ ፔይ ሞባይል POS",
      heading: "የእፎይ ፔይ ሞባይል POSን ይተዋወቁ።",
      subheading:
        "ንግዶች ውስብስብ የክፍያ መሰረተ ልማት ሳያስፈልጋቸው ክፍያዎችን እንዲቀበሉ የተነደፈ ቀላል የሞባይል ክፍያ ተሞክሮ።",
      screens: [
        {
          id: "login" as const,
          title: "የባለቤት እና ካሸር መግቢያ",
          tag: "መግቢያ",
          description:
            "በኢትዮጵያ ስልክ ቁጥር (+251) እና ከመግቢያ ገጹ ላይ ባለ የእንግሊዝኛ ወይም የአማርኛ ቋንቋ ምርጫ በቀላሉ ይግቡ።",
          points: [
            "ለካሸር በPIN እና ለንግድ ባለቤት በይለፍ ቃል መግቢያ",
            "የ+251 ስልክ ቁጥር እና በSMS OTP የPIN ማዘጋጃ",
            "ፈጣን የEN / አማ ቋንቋ መቀየሪያ",
          ],
        },
        {
          id: "register" as const,
          title: "የንግድ ምዝገባ",
          tag: "Onboarding",
          description:
            "የንግድ ስምዎን፣ የስራ ዘርፍዎን እና የባለቤት ስልክ ቁጥር በማስገባት ንግድዎን በደቂቃዎች ውስጥ ያስመዝግቡ።",
          points: [
            "ለሬስቶራንት፣ ለጤና ተቋማት፣ ለትምህርት ቤት እና ለሱቆች የተዘጋጀ",
            "የራስዎ API ኮድ መጻፍ ወይም ተጨማሪ ሃርድዌር መግዛት አይጠይቅም",
            "ከማረጋገጫ በኋላ ቅርንጫፎችን እና ካሸሮችን ማስተዳደር ይጀምራሉ",
          ],
        },
        {
          id: "posHome" as const,
          title: "የPOS ዳሽቦርድ",
          tag: "ዕለታዊ POS",
          description:
            "ካሸሮች እና ባለቤቶች የዕለቱን ሽያጭ፣ የጥሬ ገንዘብ መጠን፣ የተለየ የቲፕ ሂሳብ እና የቅርብ ግብይቶችን በአንድ ገጽ ይከታተላሉ።",
          points: [
            "የንግድ ገቢ እና የካሸር ቲፕ በግልጽ ተለይቶ ይያዛል",
            "ወደ ምርት ዝርዝር ወይም የአንድ ጊዜ ሽያጭ ፈጣን መግቢያ",
            "የቀሪ ሂሳብ መደበቂያ (Privacy toggle) እና የቅርንጫፍ መረጃ",
          ],
        },
        {
          id: "oneTimeSale" as const,
          title: "የአንድ ጊዜ ሽያጭ",
          tag: "ፈጣን ሽያጭ",
          description:
            "ከምርት ዝርዝር ውጭ ወይም በድርድር የሚሸጡ እቃዎችን ስም እና የብር መጠን በማስገባት ወዲያውኑ ሽያጭ ይመዝግቡ።",
          points: [
            "የዝርዝር እና የአንድ ጊዜ እቃዎችን በአንድ ግብይት ማጣመር",
            "ትክክለኛ የብር ድምር እና ፈጣን ጋሪ ማስተካከያ",
            "የዲጂታል ኮሚሽን እና የክፍያ ዝርዝር በግልጽ ይታያል",
          ],
        },
        {
          id: "paymentRequest" as const,
          title: "የደንበኛ ክፍያ ጥያቄ",
          tag: "ክፍያ",
          description:
            "የክፍያ ዘዴ ይምረጡ፣ የደንበኛውን ስልክ ቁጥር እና አማራጭ ቲፕ ያስገቡ እና የተረጋገጠ የክፍያ ጥያቄ ይላኩ።",
          points: [
            "ጥሬ ገንዘብ POS እንዲሁም Telebirr፣ CBE Birr፣ M-Pesa እና Awash",
            "ከማረጋገጥ በፊት የደንበኛ ክፍያ ዝርዝር በግልጽ ይታያል",
            "እፎይ ፔይ የደንበኛ PIN በፍጹም አይጠይቅም አያስቀምጥም",
          ],
        },
        {
          id: "paymentSuccess" as const,
          title: "የክፍያ ማረጋገጫ",
          tag: "የተረጋገጠ",
          description:
            "ግብይቶች የተከፈሉ የሚባሉት ከክፍያ አቅራቢው ትክክለኛ ማረጋገጫ ሲደርስ ብቻ ነው።",
          points: [
            "ግልጽ የተከፈለ፣ በመጠባበቅ ላይ፣ የተሰረዘ ወይም ያልተሳካ ሁኔታ",
            "ያልተረጋገጠ ክፍያን በስህተት እንደተከፈለ አይቆጥርም",
            "ወዲያውኑ ዲጂታል ደረሰኝ የመመልከት አማራጭ",
          ],
        },
        {
          id: "receipt" as const,
          title: "ዲጂታል ደረሰኝ",
          tag: "ደረሰኝ",
          description:
            "የንግዱን ስም፣ ቅርንጫፍ፣ ካሸር፣ እቃዎች፣ የክፍያ ዘዴ እና ልዩ የግብይት መለያ (#EFY) የያዘ ደረሰኝ ያቀርባል።",
          points: [
            "በእያንዳንዱ የተከፈለ ግብይት ላይ ልዩ #EFY መለያ",
            "የንግድ ገቢ እና የደንበኛ ክፍያ በግልጽ የተከፋፈለ",
            "በአንድ ንክኪ ደረሰኝ የመቅዳት እና የማጋራት አማራጭ",
          ],
        },
        {
          id: "history" as const,
          title: "የግብይት ታሪክ",
          tag: "ትንታኔ",
          description:
            "የቅርንጫፍ ሽያጮችን በዛሬ፣ በሳምንት ወይም በወር ይከፋፍሉ፤ የጥሬ ገንዘብ፣ ዲጂታል እና ቲፕ ድምርን ይመልከቱ።",
          points: [
            "የጥሬ ገንዘብ እና የዲጂታል ሽያጭ ንጽጽር",
            "በሁኔታ፣ በክፍያ መንገድ እና በመለያ ቁጥር ፍለጋ",
            "ማንኛውንም የተከፈለ ግብይት በመንካት ደረሰኝ መክፈት",
          ],
        },
      ],
    },
    ecosystem: {
      eyebrow: "የክፍያ ስነ-ምህዳር",
      heading: "አንድ መድረክ። ብዙ የመክፈያ መንገዶች።",
      description:
        "ለእያንዳንዱ አቅራቢ የተለያየ ሲስተም ከመገንባት ይልቅ የሚደገፉ የክፍያ መንገዶችን በአንድ የእፎይ ፔይ መድረክ ያስተዳድሩ።",
      footnote: "የአገልግሎት አቅራቢዎች ተደራሽነት በመጨረሻ የንግድ እና የቴክኒክ ማረጋገጫ ላይ የተመሰረተ ነው።",
      channels: [
        {
          name: "Telebirr",
          category: "ሞባይል ገንዘብ",
          status: "የታቀደ Integration · በማረጋገጫ ላይ",
          description: "ደንበኞች በሞባይል Prompt ወይም QR በቀጥታ በTelebirr እንዲያረጋግጡ የተዘጋጀ።",
        },
        {
          name: "CBE Birr",
          category: "የባንክ ዋሌት",
          status: "የታቀደ Integration · በማረጋገጫ ላይ",
          description: "የኢትዮጵያ ንግድ ባንክ የሞባይል ዋሌት ክፍያ ጥያቄዎችን ለማስተናገድ የተነደፈ።",
        },
        {
          name: "M-Pesa",
          category: "ሞባይል ገንዘብ",
          status: "የታቀደ Integration · በማረጋገጫ ላይ",
          description: "በኢትዮጵያ እያደገ ላለው የM-Pesa ሞባይል ገንዘብ ክፍያ ዝግጁ እንዲሆን የተሰራ።",
        },
        {
          name: "Bank Cards",
          category: "የባንክ ካርዶች",
          status: "ተደራሽነቱ በGateway ማረጋገጫ ይወሰናል",
          description: "በሚደገፉ የPayment Gateway መስመሮች የካርድ ክፍያ አማራጭ ለማካተት የታቀደ።",
        },
      ],
    },
    problemSolution: {
      eyebrow: "ለምን እፎይ ፔይ",
      heading: "ንግድዎ ክፍያ ለመቀበል የበለጠ ቀላል መንገድ ይገባዋል።",
      subheading:
        "ብዙ የክፍያ መንገዶች ቢኖሩም እያንዳንዱ የተለየ ሲስተም እና የቴክኒክ ስራ ስለሚጠይቅ ንግዶች በቀላሉ መጠቀም ይቸገራሉ።",
      challengeLabel: "ችግሩ",
      solutionLabel: "የእፎይ ፔይ መፍትሄ",
      items: [
        {
          challenge: "ብዙ የክፍያ መንገዶችን በአንድ ላይ ማስተዳደር ከባድ ነው።",
          challengeDetail:
            "የተለያዩ ዋሌቶችን፣ የክፍያ ማረጋገጫዎችን እና የዕለት ሂሳብን በየካውንተሩ መከታተል ስህተትና መዘግየት ይፈጥራል።",
          solution: "የተማከለ የክፍያ መቀበያ ስርዓት።",
          solutionDetail:
            "የሚደገፉ የክፍያ መንገዶችን፣ የካሸር ስራዎችን እና የግብይት ክትትልን በአንድ ቦታ ያገናኙ።",
        },
        {
          challenge: "የክፍያ Integration መገንባት ውድና ውስብስብ ነው።",
          challengeDetail:
            "ከክፍያ አቅራቢዎች ጋር በቀጥታ መገናኘት ፕሮግራመሮችን መቅጠር፣ ኮድ መጻፍ እና ሲስተም ማስጠገን ይጠይቃል።",
          solution: "ለመጠቀም ዝግጁ የሆነ የክፍያ መሰረተ ልማት።",
          solutionDetail:
            "ምንም ዓይነት API ኮድ ሳይጽፉ ወይም አዲስ ሲስተም ሳይገነቡ በእፎይ ፔይ ክፍያ መቀበል ይጀምሩ።",
        },
        {
          challenge: "ካሸሮች ቀላል የክፍያ አሰራር ይፈልጋሉ።",
          challengeDetail:
            "ካሸሮች ውስብስብ መተግበሪያዎችን መጠቀም ወይም ክፍያ መድረሱን መገመት የለባቸውም።",
          solution: "በካሸር የሚጀመር ግልጽ የክፍያ ጥያቄ።",
          solutionDetail:
            "ካሸሩ የክፍያ መጠን እና አማራጭ መርጦ ጥያቄ ይልካል፤ እፎይ ፔይ የተረጋገጠውን ውጤት ወዲያውኑ ያሳያል።",
        },
      ],
    },
    howItWorks: {
      eyebrow: "የሞባይል መተግበሪያው እንዴት ይሰራል",
      heading: "ከክፍያ ጥያቄ እስከ ማረጋገጫ — ቀላል ሂደት።",
      subheading:
        "ትክክለኛውን የእፎይ ፔይ ሞባይል ገጽ ለማየት እያንዳንዱን ደረጃ ይምረጡ — ደንበኞች ሁልጊዜ በራሳቸው አቅራቢ PIN ያረጋግጣሉ።",
      steps: [
        {
          step: "01",
          screen: "oneTimeSale" as const,
          title: "ካሸሩ ሽያጩን ያዘጋጃል",
          description:
            "ካሸሩ የእፎይ ፔይ ሞባይል መተግበሪያን በመጠቀም ከምርት ዝርዝር ወይም በአንድ ጊዜ ሽያጭ ግዢውን ያዘጋጃል።",
        },
        {
          step: "02",
          screen: "paymentRequest" as const,
          title: "ስልክ እና የክፍያ ዘዴ መምረጥ",
          description:
            "ካሸሩ የደንበኛውን ስልክ ቁጥር ያስገባል እና የሚደገፍ የክፍያ ዘዴ ከግልጽ ክፍያ ዝርዝር ጋር ይመርጣል።",
        },
        {
          step: "03",
          screen: "paymentRequest" as const,
          title: "ደንበኛው የክፍያ ጥያቄ ይደርሰዋል",
          description:
            "ደንበኛው በሚደገፈው የሞባይል ገንዘብ ወይም የባንክ አቅራቢ በኩል የክፍያ ማረጋገጫ ጥያቄ ይቀበላል።",
        },
        {
          step: "04",
          screen: "paymentSuccess" as const,
          title: "በአቅራቢው ደህንነቱ የተጠበቀ PIN ማረጋገጥ",
          description:
            "ደንበኛው በራሱ ስልክ ላይ የአቅራቢውን PIN በመጠቀም ክፍያውን ያረጋግጣል። እፎይ ፔይ PIN አይሰበስብም።",
        },
        {
          step: "05",
          screen: "receipt" as const,
          title: "የተረጋገጠ ውጤት እና ዲጂታል ደረሰኝ",
          description:
            "እፎይ ፔይ የተረጋገጠውን ክፍያ አሳይቶ ወዲያውኑ ዝርዝር ዲጂታል ደረሰኝ ለደንበኛው ያዘጋጃል።",
        },
      ],
    },
    appGallery: {
      eyebrow: "የመተግበሪያው ገጾች",
      heading: "ንግድዎ የሚያስፈልገው ሁሉ። በኪስዎ ውስጥ።",
      subheading:
        "ለኢትዮጵያ የንግድ ባለቤቶች እና ካሸሮች የተዘጋጀውን ሙሉ የእፎይ ፔይ የሞባይል POS ተሞክሮ ይመልከቱ።",
      prevLabel: "ቀዳሚ",
      nextLabel: "ቀጣይ",
    },
    features: {
      eyebrow: "የመድረኩ አቅሞች",
      heading: "ንግድዎ ዲጂታል ክፍያዎችን ለማስተዳደር የሚያስፈልገው ሁሉ።",
      subheading:
        "ለክፍያ መቀበያ እና ለግብይት ክትትል ብቻ ያተኮሩ አስፈላጊ መሳሪያዎች — ያለ አላስፈላጊ ውስብስብነት።",
      cards: [
        {
          title: "የክፍያ ጥያቄዎች",
          description:
            "በእያንዳንዱ ሽያጭ ላይ ልዩ መለያ (Reference) እና የጊዜ ገደብ ያለው የክፍያ ጥያቄ ይላኩ።",
        },
        {
          title: "ብዙ የክፍያ አማራጮች",
          description:
            "የክፍያ አቅራቢዎች ሲነቁ የሚደገፉ መንገዶችን በሙሉ ከአንድ ቦታ ያስተዳድሩ።",
        },
        {
          title: "የግብይት አስተዳደር",
          description:
            "በመጠባበቅ ላይ ያሉ፣ የተሳኩ፣ ያልተሳኩ ወይም ማረጋገጫ የሚያስፈልጋቸውን ግብይቶች በግልጽ ይከታተሉ።",
        },
        {
          title: "የካሸር አስተዳደር",
          description:
            "ካሸሮችን ለተወሰኑ ቅርንጫፎች በመመደብ ደህንነቱ የተጠበቀ የቅርንጫፍ ቁጥጥር ያድርጉ።",
        },
        {
          title: "የሂሳብ ማጣሪያ (Settlement) ክትትል",
          description:
            "የንግድ ገቢን እና የመድረክ ክፍያዎችን በግልጽ በመለየት የSettlement ሁኔታን ይከታተሉ።",
        },
        {
          title: "ዲጂታል ደረሰኞች",
          description:
            "የንግዱን ስም፣ ቅርንጫፍ፣ እቃዎች፣ ሰዓት እና የክፍያ መለያ የያዘ ንጹህ ደረሰኝ ያግኙ።",
        },
      ],
    },
    industries: {
      eyebrow: "የዘርፍ መፍትሄዎች",
      heading: "አንድ የክፍያ መድረክ። ለተለያዩ የንግድ ፍላጎቶች።",
      subheading: "በኢትዮጵያ ለሚገኙ ካውንተሮች፣ መቀበያዎች እና የሽያጭ ቦታዎች ተስማሚ ሆኖ የተዘጋጀ።",
      cards: [
        {
          title: "ሬስቶራንቶች እና መስተንግዶ",
          description:
            "በጠረጴዛ እና በካውንተር ላይ ፈጣን ክፍያዎችን፣ ዝርዝር ደረሰኞችን እና የተለየ የካሸር ቲፕ ክትትልን ያቀላጥፉ።",
          tag: "መስተንግዶ",
        },
        {
          title: "ጤና እና ፋርማሲዎች",
          description:
            "የታካሚ ሚስጥራዊ የህክምና መረጃን ሳያስቀምጡ በመቀበያ፣ በላብራቶሪ እና በፋርማሲ ክፍያዎችን በፍጥነት ያስተናግዱ።",
          tag: "ጤና",
        },
        {
          title: "ትምህርት ቤቶች እና የትምህርት ተቋማት",
          description:
            "የተማሪ ትምህርት ቤት ክፍያዎችን በቅርንጫፍ ደረጃ በተደራጀ የመለያ ቁጥር እና በተረጋገጠ መዝገብ ይከታተሉ።",
          tag: "ትምህርት",
        },
        {
          title: "ሱቆች እና ችርቻሮ ንግድ",
          description:
            "የእቃ ዝርዝር ወይም ድርድር ሽያጮችን በካውንተር ላይ በቀላሉ በማስከፈል የቅርንጫፍ ግብይቶችን ይቆጣጠሩ።",
          tag: "ችርቻሮ",
        },
      ],
    },
    about: {
      eyebrow: "ስለ እፎይ ፔይ",
      heading: "ለኢትዮጵያ ንግዶች ዲጂታል ክፍያን ቀላል ማድረግ።",
      intro:
        "እፎይ ፔይ ብዙ የክፍያ መንገዶችን በአንድ የተማከለ መድረክ በማገናኘት ንግዶች ዲጂታል ክፍያዎችን እንዴት እንደሚቀበሉና እንደሚያስተዳድሩ ለማቅለል ያለመ ነው። ንግዶች ውስብስብ የክፍያ መሰረተ ልማት ላይ ከመታገል ይልቅ ደንበኞቻቸውን በማገልገል እና ስራቸውን በማሳደግ ላይ ማተኮር አለባቸው ብለን እናምናለን።",
      pillars: [
        {
          label: "ተልዕኳችን",
          text: "የቴክኒክ እና የአሰራር እንቅፋቶችን በማስወገድ ማንኛውም የኢትዮጵያ ንግድ ከአንድ መድረክ በአስተማማኝ ሁኔታ ዲጂታል ክፍያ እንዲቀበል ማስቻል።",
        },
        {
          label: "ራዕያችን",
          text: "የኢትዮጵያ ነጋዴዎችን፣ ካሸሮችን እና የሚደገፉ የክፍያ አቅራቢዎችን በቀላሉ የሚያገናኝ የታመነ የክፍያ መድረክ መሆን።",
        },
        {
          label: "ዋና እሴቶቻችን",
          text: "የዋጋ ግልጽነት፣ በደንበኛ PIN ላይ ጥብቅ የደህንነት ጥበቃ፣ ትክክለኛ የግብይት መዝገብ እና ለነጋዴዎች ቀላል አጠቃቀም።",
        },
      ],
    },
    benefits: {
      eyebrow: "የነጋዴ ጥቅሞች",
      heading: "ክፍያን በማስተዳደር የሚባክነውን ጊዜ ይቀንሱ። ንግድዎን ያሳድጉ።",
      list: [
        "ቀላል የክፍያ መቀበያ ሂደት",
        "የተማከለ የክፍያ አስተዳደር",
        "የተለያዩ የክፍያ Integration የመስራት ፍላጎትን መቀነስ",
        "ግልጽ የግብይት እይታ እና ቁጥጥር",
        "ለካሸሮች ምቹ የስራ ሂደት",
        "ግልጽ የግብይት ክፍያ ተመን",
        "ብዙ የሚደገፉ የክፍያ አማራጮች",
      ],
      previewTitle: "ግልጽ የገንዘብ መለያየት",
      previewItems: [
        { label: "የንግዱ ሽያጭ ገቢ", value: "100% ለነጋዴው" },
        { label: "መደበኛ ኮሚሽን", value: "ከ1% ጀምሮ (ተለዋዋጭ)" },
        { label: "የደንበኛ ዋሌት PIN", value: "በአቅራቢው ብቻ የሚስተናገድ" },
      ],
    },
    pricing: {
      eyebrow: "የዋጋ አወጣጥ",
      heading: "በንግድዎ መጠን ላይ የተመሰረተ ተለዋዋጭ ዋጋ።",
      subheading:
        "እንደ ንግድዎ ፍላጎት እና የግብይት መጠን ከ1% መደበኛ ተመን ጀምሮ ተለዋዋጭ የኮሚሽን እና የቋሚ ክፍያ አማራጮችን እናቀርባለን።",
      rateBadge: "ከ1% ጀምሮ",
      exampleLabel: "የመደበኛ 1% ምሳሌ",
      exampleRows: [
        { label: "የግብይቱ መጠን", value: "ETB 1,000" },
        { label: "መደበኛ ኮሚሽን (1%)", value: "ETB 10" },
        { label: "ደንበኛው የሚከፍለው ጠቅላላ", value: "ETB 1,010" },
        { label: "ለነጋዴው የሚደርሰው ገቢ", value: "ETB 1,000" },
      ],
      exampleNote:
        "ለማሳያ የቀረበ የ1% መደበኛ ተመን ምሳሌ። የመጨረሻው የክፍያ ተመን እና ቋሚ ክፍያ ስምምነት በንግድ Onboarding ወቅት ይወሰናል።",
      tiersTitle: "የንግድ የክፍያ አማራጮች",
      tiers: [
        {
          name: "መደበኛ ኮሚሽን (Standard)",
          rate: "በግብይት 1%",
          text: "ለመደበኛ ንግዶች እና አገልግሎት ሰጪዎች በእያንዳንዱ ግብይት 1% መደበኛ የኮሚሽን ተመን።",
        },
        {
          name: "ትላልቅ ንግዶች (Large Businesses)",
          rate: "1% · ለከፍተኛ ግብይት",
          text: "ከፍተኛ ግብይት ላላቸው ትላልቅ ንግዶች በ1% መሰረት የተዘጋጀ ተመጣጣኝ የንግድ አማራጭ።",
        },
        {
          name: "መደበኛ ቋሚ ክፍያ (Standard Flat Fee)",
          rate: "ቋሚ የግብይት ክፍያ",
          text: "ለግብይቶች በቋሚ የብር መጠን የሚሰላ ግልጽ እና ተገማች የክፍያ አማራጭ።",
        },
        {
          name: "ከፍተኛ መጠን ያላቸው ድርጅቶች",
          rate: "ልዩ ቋሚ ክፍያ",
          text: "ከፍተኛ የዕለት ተዕለት ግብይት ላላቸው ትላልቅ ድርጅቶች የተዘጋጀ ልዩ የቋሚ ክፍያ ፓኬጅ።",
        },
        {
          name: "ስትራቴጂካዊ አጋርነቶች",
          rate: "እስከ 2% · ልዩ ስምምነት",
          text: "ለብዙ ቅርንጫፍ አውታረ መረቦች እና ስትራቴጂካዊ አጋሮች እስከ 2% ድረስ የሚዘጋጅ ተለዋዋጭ ስምምነት።",
        },
      ],
      benefitsTitle: "ተጨማሪ የንግድ ጥቅሞች",
      benefits: [
        {
          title: "ቀጥተኛ (Real-Time) የገንዘብ ማስተላለፊያ አማራጭ",
          text: "በተስማማበት አሰራር እና በሚደገፉ የባንክ ዝግጅቶች መሰረት ቀጥተኛ የግብይት ማወራረጃ (Settlement) አማራጮች።",
        },
        {
          title: "ዲጂታል ቲፕ (Digital Tipping)",
          text: "ደንበኞች በዲጂታል ክፍያ ለአስተናጋጆች እና ካሸሮች በቀላሉ ቲፕ እንዲሰጡ ያስችላል (በምርቱ ስምምነት መሰረት ከንግድ ገቢ ተለይቶ ይያዛል)።",
        },
        {
          title: "ተለዋዋጭ የክፍያ ውህደት",
          text: "ለንግድዎ አሰራር እና ፍላጎት የተመቻቸ የዲጂታል ክፍያ አቀባበል እና አስተዳደር።",
        },
      ],
    },
    security: {
      eyebrow: "ደህንነት እና እምነት",
      heading: "ክፍያዎችዎ ግልጽነትና ጥበቃ ይገባቸዋል።",
      subheading:
        "የደንበኛ የይለፍ መረጃ ወደ ነጋዴ ወይም ካሸር ስርዓቶች እንዳይገባ እፎይ ፔይ በጥብቅ የደህንነት ወሰን ተገንብቷል።",
      items: [
        {
          title: "በአቅራቢው የሚፈጸም ማረጋገጫ",
          text: "ደንበኞች ዲጂታል ክፍያን ሁልጊዜ በተመረጠው የክፍያ አቅራቢ ይፋዊ መንገድ ብቻ ያጸድቃሉ።",
        },
        {
          title: "ምንም የደንበኛ PIN አይሰበሰብም",
          text: "የPIN ማረጋገጫ ሁልጊዜ በሚመለከተው አቅራቢ ይከናወናል። እፎይ ፔይ የደንበኛ PIN አይጠይቅም፣ አያስቀምጥም።",
        },
        {
          title: "የተረጋገጡ የግብይት ሁኔታዎች",
          text: "አንድ ክፍያ ስኬታማ የሚባለው ከአቅራቢው ትክክለኛ ማረጋገጫ ሲደርስ ብቻ ነው — ያልተረጋገጠ ክፍያ እንደ ተከፈለ አይቆጠርም።",
        },
        {
          title: "የነጋዴ እና የካሸር መዳረሻ ቁጥጥር",
          text: "በሚና ላይ የተመሰረተ ፈቃድ እና የቅርንጫፍ ገደብ እያንዳንዱ ሰራተኛ በተመደበበት ክልል ብቻ እንዲሰራ ያደርጋል።",
        },
        {
          title: "ትክክለኛ የግብይት መዝገብ እና መለያ",
          text: "እያንዳንዱ ትዕዛዝ እና ክፍያ ልዩ መለያ ቁጥር (Reference) እና የDouble-Entry ሂሳብ መዝገብ አለው።",
        },
        {
          title: "የደንበኛ መረጃ ጥበቃ",
          text: "አላስፈላጊ የግል ወይም የህክምና መረጃ ሳይቀመጥ አስፈላጊ የግብይት መለያዎች ብቻ ይያዛሉ።",
        },
        {
          title: "ያልተሳኩ እና አከራካሪ ክፍያዎች አሰራር",
          text: "ያልተሳኩ ወይም ያልተጠናቀቁ ግብይቶች በግልጽ ተለይተው በማጣሪያ እና በድጋፍ ሂደት ይፈታሉ።",
        },
      ],
    },
    faq: {
      eyebrow: "ተደጋጋሚ ጥያቄዎች",
      heading: "ከመመዝገብዎ በፊት ግልጽ መልሶች።",
      items: [
        {
          q: "እፎይ ፔይ ምንድነው?",
          a: "እፎይ ፔይ በኢትዮጵያ ውስጥ ብዙ ነጋዴዎችን የሚያገለግል የተማከለ የዲጂታል ክፍያ መቀበያ መድረክ ነው። ንግዶች የተለያዩ Integration ሳይገነቡ በሚደገፉ የክፍያ መንገዶች ክፍያ እንዲቀበሉ ያስችላል።",
        },
        {
          q: "የእፎይ ፔይ ነጋዴ መሆን የሚችለው ማነው?",
          a: "በኢትዮጵያ ውስጥ ያሉ ሬስቶራንቶች፣ ሆስፒታሎች፣ ፋርማሲዎች፣ ትምህርት ቤቶች፣ ሱቆች እና የአገልግሎት መስጫ ተቋማት ለነጋዴነት መመዝገብ ይችላሉ።",
        },
        {
          q: "እፎይ ፔይ እንዴት ይሰራል?",
          a: "ነጋዴው Onboarding ካጠናቀቀ በኋላ ካሸሩ የሽያጭ መጠን እና የደንበኛ ስልክ ቁጥር ያስገባል። ደንበኛው በአቅራቢው በኩል ክፍያውን ያረጋግጣል፤ እፎይ ፔይም የተረጋገጠውን ውጤት ይመዘግባል።",
        },
        {
          q: "የትኞቹ የክፍያ መንገዶች ይደገፋሉ?",
          a: "እፎይ ፔይ Telebirr፣ CBE Birr፣ M-Pesa እና የባንክ ካርዶችን ጨምሮ የኢትዮጵያ ዲጂታል ክፍያዎችን ለማስተናገድ የተነደፈ ሲሆን ተግባራዊ አገልግሎታቸው በአቅራቢዎች ማረጋገጫ ላይ ይወሰናል።",
        },
        {
          q: "ካሸር ክፍያ እንዴት ይጀምራል?",
          a: "ካሸሩ በተመደበበት ቅርንጫፍ በሞባይል አፕ ገብቶ መጠኑን እና የክፍያ አቅራቢውን ይመርጣል፤ የደንበኛውን ስልክ ቁጥር አስገብቶ የክፍያ ማረጋገጫ ጥያቄ ይልካል።",
        },
        {
          q: "ደንበኛው የእፎይ ፔይ መለያ (Account) ያስፈልገዋል?",
          a: "አያስፈልገውም። ደንበኞች ያላቸውን የሞባይል ዋሌት ወይም የባንክ አገልግሎት በመጠቀም በቀጥታ መክፈል ይችላሉ።",
        },
        {
          q: "ደንበኛው ክፍያን እንዴት ያረጋግጣል?",
          a: "ደንበኛው ከራሱ የክፍያ አቅራቢ ጥያቄ ደርሶት በራሱ የዋሌት ወይም የUSSD ስክሪን ላይ PIN በማስገባት ያረጋግጣል። እፎይ ፔይ የደንበኛ PIN አይቀበልም።",
        },
        {
          q: "እፎይ ፔይ ምን ያህል ክፍያ ያስከፍላል?",
          a: "እፎይ ፔይ እንደ ንግድዎ መጠን ከ1% መደበኛ ኮሚሽን ጀምሮ ተለዋዋጭ አማራጮችን ያቀርባል (ለምሳሌ በETB 1,000 ሽያጭ ETB 10 ክፍያ፣ ጠቅላላ ETB 1,010 ሆኖ ለነጋዴው ETB 1,000 ይደርሳል)። ለትላልቅ ድርጅቶች የቋሚ ክፍያ አማራጮች እና እስከ 2% የሚደርሱ ልዩ የአጋርነት ስምምነቶች በOnboarding ወቅት ይዘጋጃሉ።",
        },
        {
          q: "ነጋዴዎች ገንዘባቸውን እንዴት ይቀበላሉ?",
          a: "የነጋዴ ሽያጭ ገቢ ከመድረክ ክፍያዎች ተለይቶ ይመዘገባል። የመጨረሻ የSettlement የጊዜ ሰሌዳ እና የባንክ ማስተላለፊያ ሁኔታ በነጋዴ Onboarding ወቅት ይወሰናሉ።",
        },
        {
          q: "ክፍያ ካልተሳካ ምን ይሆናል?",
          a: "ያልተሳካ ወይም ያልተረጋገጠ ክፍያ በፍጹም እንደ ተከፈለ አይቆጠርም። ካሸሩ ትክክለኛውን ሁኔታ አይቶ አዲስ ሙከራ ማድረግ ወይም የማጣሪያ ሂደቱን መከተል ይችላል።",
        },
        {
          q: "አንድ ንግድ ብዙ ካሸሮችን መመዝገብ ይችላል?",
          a: "አዎ። ንግዶች ብዙ ቅርንጫፎችን እና ለእያንዳንዱ ቅርንጫፍ የተለዩ የካሸር መለያዎችን መመዝገብ ይችላሉ።",
        },
        {
          q: "የእፎይ ፔይ ድጋፍን (Support) እንዴት ማግኘት እችላለሁ?",
          a: "ከታች በFooters ውስጥ ባለው የመገኛ / ድጋፍ አማራጭ መልዕክት መላክ ወይም የቀረበውን የድጋፍ አድራሻ መጠቀም ይችላሉ።",
        },
      ],
    },
    cta: {
      headline: "ክፍያን ለንግድዎ ማቅለል ይፈልጋሉ?",
      description: "ከእፎይ ፔይ ጋር የንግድዎን የክፍያ ሂደት ዘመናዊና ቀላል ያድርጉ።",
      primary: "መተግበሪያውን ያውርዱ",
      secondary: "ድጋፍን ያግኙ",
    },
    footer: {
      tagline: "አንድ መድረክ። ብዙ የክፍያ መንገዶች። ለንግድ ቀላል ክፍያዎች።",
      company: "ኩባንያ",
      aboutEfoy: "ስለ እፎይ ፔይ",
      ourMission: "ተልዕኳችን",
      platform: "መድረክ",
      howItWorks: "እንዴት ይሰራል",
      features: "ባህሪያት",
      pricing: "ዋጋ",
      merchants: "ነጋዴዎች",
      becomeMerchant: "ነጋዴ ይሁኑ",
      merchantLogin: "የነጋዴ መግቢያ",
      support: "ድጋፍ",
      contact: "ያግኙን",
      faqs: "ተደጋጋሚ ጥያቄዎች",
      reportIssue: "የክፍያ ችግር ሪፖርት ያድርጉ",
      legal: "ህጋዊ",
      terms: "የአገልግሎት ውል",
      privacy: "የግላዊነት ፖሊሲ",
      refund: "የተመላሽ ፖሊሲ",
      language: "ቋንቋ",
      copyright: "© 2026 Efoy Pay. All Rights Reserved.",
    },
    dialogs: {
      close: "ዝጋ",
      merchantLoginTitle: "የእፎይ ፔይ መተግበሪያን ያውርዱ",
      merchantLoginBody:
        "የነጋዴ ምዝገባ፣ የንግድ ባለቤት መቆጣጠሪያ እና የካሸር POS ስራዎች በሙሉ የሚከናወኑት በተዘጋጀው የእፎይ ፔይ ሞባይል መተግበሪያ ውስጥ ነው። ንግድዎን ለመመዝገብ እና ክፍያ መቀበል ለመጀመር መተግበሪያውን ያውርዱ።",
      downloadAppTitle: "እፎይ ፔይ ሞባይል መተግበሪያ",
      googlePlayLabel: "Google Play",
      googlePlaySub: "ለአንድሮይድ 8.0+ ስልኮች",
      appStoreLabel: "App Store",
      appStoreSub: "ለiPhone እና iPad",
      directDownloadLabel: "ቀጥተኛ የአንድሮይድ መጫኛ (APK)",
      directDownloadSub: "መለያዎ ሲጸድቅ በቀጥታ ይላክልዎታል",
      storeOpenBtn: "አውርድ",
      storeComingSoon: "በቅርቡ ይገኛል",
      merchantLoginNote:
        "የእፎይ ፔይ ሞባይል መተግበሪያን ይክፈቱና \"የባለቤት መለያ ይፍጠሩ\" የሚለውን በመንካት የንግድ ማመልከቻዎን በቀጥታ ከስልክዎ ያስገቡ።",
      contactTitle: "የእፎይ ፔይ ድጋፍን ያግኙ",
      contactBody:
        "ስለ ምዝገባ ጥያቄ ወይም የክፍያ ጉዳይ ካለዎት ከታች መልዕክትዎን ያዘጋጁ። የድጋፍ ኢሜይል በEnvironment Configuration (VITE_SUPPORT_EMAIL) ይገናኛል።",
      nameLabel: "የንግድ ወይም የግለሰብ ስም",
      phoneLabel: "ስልክ ወይም ኢሜይል",
      topicLabel: "የጥያቄው ዓይነት",
      messageLabel: "መልዕክት",
      sendBtn: "የድጋፍ ጥያቄ አዘጋጅ",
      sentTitle: "ጥያቄው ተዘጋጅቷል",
      sentBody:
        "እናመሰግናለን። ከመጀመሩ በፊት የድጋፍ መቀበያ አድራሻ በEnvironment Configuration (VITE_SUPPORT_EMAIL) ይገናኛል።",
      validationRequired: "እባክዎ ከመላክዎ በፊት ሁሉንም አስፈላጊ ቦታዎች ይሙሉ።",
      legalTitles: {
        terms: "የአገልግሎት ውል",
        privacy: "የግላዊነት ፖሊሲ",
        refund: "የተመላሽ ፖሊሲ",
      },
      legalNotice:
        "የመጨረሻው የንግድ እና የህግ ሰነድ ከመጀመሩ በፊት በEnvironment Configuration (VITE_TERMS_URL, VITE_PRIVACY_POLICY_URL, VITE_REFUND_POLICY_URL) ይያያዛል።",
    },
  },
} as const;

export type TranslationDictionary = (typeof translations)[SiteLang];
