export const siteConfig = {
  brandName: "EFOY PAY",
  market: "Ethiopia",
  registrationPath:
    import.meta.env.VITE_MERCHANT_REGISTER_URL?.trim() || "/register",
  merchantLoginUrl:
    import.meta.env.VITE_MERCHANT_LOGIN_URL?.trim() || "",
  googlePlayUrl:
    import.meta.env.VITE_GOOGLE_PLAY_URL?.trim() || "",
  appStoreUrl:
    import.meta.env.VITE_APP_STORE_URL?.trim() || "",
  androidDownloadUrl:
    import.meta.env.VITE_ANDROID_DOWNLOAD_URL?.trim() || "",
  supportEmail:
    import.meta.env.VITE_SUPPORT_EMAIL?.trim() || "",
  supportPhone:
    import.meta.env.VITE_SUPPORT_PHONE?.trim() || "",
  privacyPolicyUrl:
    import.meta.env.VITE_PRIVACY_POLICY_URL?.trim() || "",
  termsUrl:
    import.meta.env.VITE_TERMS_URL?.trim() || "",
  refundPolicyUrl:
    import.meta.env.VITE_REFUND_POLICY_URL?.trim() || "",
};
