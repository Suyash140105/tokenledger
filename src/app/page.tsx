import { CtaBannerSection } from "@/components/landing/CtaBannerSection";
import { HeroSection } from "@/components/landing/HeroSection";
import { LeversSection } from "@/components/landing/LeversSection";
import { ProvidersSection } from "@/components/landing/ProvidersSection";
import { TrustFaqSection } from "@/components/landing/TrustFaqSection";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <LeversSection />
      <ProvidersSection />
      <TrustFaqSection />
      <CtaBannerSection />
    </>
  );
}
