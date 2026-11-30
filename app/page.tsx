import About from "@/components/About";
import ClientEffects from "@/components/ClientEffects";
import Experience from "@/components/Experience";
import Faq from "@/components/Faq";
import FloatingContact from "@/components/FloatingContact";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import MessageBand from "@/components/MessageBand";
import Nav from "@/components/Nav";
import Pains from "@/components/Pains";
import Pricing from "@/components/Pricing";
import Programs from "@/components/Programs";
import Roadmap from "@/components/Roadmap";
import Testimonials from "@/components/Testimonials";
import TrialForm from "@/components/TrialForm";
import { findImage } from "@/components/Portrait";
import { faqs } from "@/lib/content";
import { PRICE_PER_HOUR, SESSIONS, site } from "@/lib/site";

function JsonLd() {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "EducationalOrganization",
      name: "Fluent with Annie",
      url: site.siteUrl,
      email: site.email,
      sameAs: [site.facebookUrl],
      areaServed: "VN",
    },
    {
      "@context": "https://schema.org",
      "@type": "Course",
      name: "Business English Coaching 1-1",
      description: "Coaching tiếng Anh công sở 1-1 cho người đi làm, lộ trình tham khảo 24 buổi × 60 phút.",
      inLanguage: "vi",
      provider: { "@type": "Organization", name: "Fluent with Annie", sameAs: site.siteUrl },
      offers: {
        "@type": "Offer",
        price: PRICE_PER_HOUR * SESSIONS,
        priceCurrency: "VND",
        category: "Paid",
      },
      hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: "PT24H" },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

export default function Home() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-wine focus:px-5 focus:py-3 focus:text-white">
        Bỏ qua menu
      </a>
      <div className="scene" aria-hidden="true" />
      <Nav />
      <main id="main">
        <Hero />
        <MessageBand />
        <Pains />
        <About />
        <Programs />
        <Roadmap />
        <Experience />
        <Testimonials />
        <Pricing />
        <TrialForm contactImage={findImage("annie-contact")} avatar={findImage("annie-avatar")} />
        <Faq />
      </main>
      <Footer />
      <FloatingContact />
      <ClientEffects />
      <JsonLd />
    </>
  );
}
