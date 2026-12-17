import { useState } from "react";
import { Footer } from "../components/layout/Footer";
import { Header } from "../components/layout/Header";
import { PublicModals, type PublicModalKind } from "../components/layout/PublicModals";
import { AboutSection } from "../components/sections/AboutSection";
import { AppGallerySection } from "../components/sections/AppGallerySection";
import { BenefitsSection } from "../components/sections/BenefitsSection";
import { FAQSection } from "../components/sections/FAQSection";
import { FeaturesSection } from "../components/sections/FeaturesSection";
import { HeroSection } from "../components/sections/HeroSection";
import { HowItWorks } from "../components/sections/HowItWorks";
import { IndustrySolutions } from "../components/sections/IndustrySolutions";
import { MerchantCTA } from "../components/sections/MerchantCTA";
import { MobilePosShowcase } from "../components/sections/MobilePosShowcase";
import { PaymentEcosystem } from "../components/sections/PaymentEcosystem";
import { PricingSection } from "../components/sections/PricingSection";
import { ProblemSolution } from "../components/sections/ProblemSolution";
import { SecuritySection } from "../components/sections/SecuritySection";

export function PublicSitePage() {
  const [activeModal, setActiveModal] = useState<PublicModalKind>(null);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F5F7FA] text-[#17202A]">
      <Header onBecomeMerchantClick={() => setActiveModal("becomeMerchant")} />

      <main>
        <HeroSection onBecomeMerchantClick={() => setActiveModal("becomeMerchant")} />
        <MobilePosShowcase
          onBecomeMerchantClick={() => setActiveModal("becomeMerchant")}
        />
        <PaymentEcosystem />
        <ProblemSolution />
        <HowItWorks />
        <AppGallerySection />
        <FeaturesSection />
        <IndustrySolutions />
        <AboutSection />
        <BenefitsSection />
        <PricingSection />
        <SecuritySection />
        <FAQSection />
        <MerchantCTA
          onBecomeMerchantClick={() => setActiveModal("becomeMerchant")}
          onContactClick={() => setActiveModal("contact")}
        />
      </main>

      <Footer onOpenModal={setActiveModal} />
      <PublicModals modal={activeModal} onClose={() => setActiveModal(null)} />
    </div>
  );
}
