import { LandingPage } from "@/components/landing/LandingPage";

export default function HomePage() {
  const businessPhone = process.env.NEXT_PUBLIC_BUSINESS_PHONE ?? "";
  const whatsappNumber =
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? businessPhone;

  return (
    <LandingPage
      businessPhone={businessPhone}
      whatsappNumber={whatsappNumber}
    />
  );
}
