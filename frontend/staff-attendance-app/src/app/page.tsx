import AnnouncementBar from "@/components/landing/announcement-bar";
import Navbar from "@/components/landing/navbar";
import HeroSection from "@/components/landing/hero-section";
import TrustStrip from "@/components/landing/trust-strip";
import FeaturesSection from "@/components/landing/features-section";
import QRAttendanceSection from "@/components/landing/qr-attendance-section";
import ReportsSection from "@/components/landing/reports-section";
import HowItWorks from "@/components/landing/how-it-works";
import PricingPreview from "@/components/landing/pricing-preview";
import FinalCta from "@/components/landing/final-cta";
import LandingFooter from "@/components/landing/footer";

export default function HomePage() {
  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <main>
        <HeroSection />
        <TrustStrip />
        <FeaturesSection />
        <QRAttendanceSection />
        <ReportsSection />
        <HowItWorks />
        <PricingPreview />
        <FinalCta />
      </main>
      <LandingFooter />
    </>
  );
}