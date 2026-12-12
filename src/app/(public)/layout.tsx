import Footer from "@/components/Footer";
import Header from "@/components/Header";
import StickyRegisterBar from "@/components/StickyRegisterBar";
import SmoothScroll from "@/components/ui/SmoothScroll";
import { getPublicRegistrationMeta } from "@/lib/data/public-site";

export default async function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { registrationOpen, votingOpenContestants, stickyBarText } =
    await getPublicRegistrationMeta();

  return (
    <SmoothScroll>
      <Header votingOpen={votingOpenContestants} />
      {children}
      <Footer />
      <StickyRegisterBar
        registrationOpen={registrationOpen}
        stickyBarText={stickyBarText}
      />
    </SmoothScroll>
  );
}
