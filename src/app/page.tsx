import { LandingPage } from "@/components/landing/LandingPage";

export default function HomePage() {
  const businessPhone =
    process.env.NEXT_PUBLIC_BUSINESS_PHONE ?? "+91 88940 57705";
  const whatsappNumber =
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "918894057705";

  return (
    <LandingPage
      businessPhone={businessPhone}
      whatsappNumber={whatsappNumber}
    />
  );
}
