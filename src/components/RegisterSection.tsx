import RegistrationForm from "@/components/RegistrationForm";
import Reveal from "@/components/Reveal";

interface RegisterSectionProps {
  categories: { id: string; name: string }[];
  registrationOpen: boolean;
}

export default function RegisterSection({
  categories,
  registrationOpen,
}: RegisterSectionProps) {
  return (
    <section
      id="register"
      className="relative z-[1] bg-soft text-ink py-[72px] md:py-[110px] scroll-mt-20"
    >
      <div className="mx-auto max-w-[1280px] px-6">
        <Reveal>
          <div className="rounded-[28px] bg-white p-[clamp(28px,4.5vw,56px)] shadow-[0_24px_70px_rgba(10,11,13,0.06)]">
            <div className="mb-10 max-w-[780px]">
              <p className="font-sans text-[0.82rem] font-bold uppercase tracking-[0.3em] text-gold-deep">
                Icons @ UNIBEN · First Edition
              </p>
              <h2 className="font-display mt-3.5 text-[clamp(2.5rem,4.6vw,3.8rem)] leading-[1.08] text-ink">
                Register your interest
              </h2>
              <p className="mt-4 text-[1.125rem] leading-[1.6] text-muted">
                Applying for Mr ICON, Miss ICON, an Icon Award nomination, or
                joining the grand finale audience in Benin City? Complete your
                registration below. Enquiries:{" "}
                <a
                  href="tel:+2348136820173"
                  className="font-bold text-ink underline hover:text-gold-deep"
                >
                  0813 682 0173
                </a>
                .
              </p>
            </div>

            <RegistrationForm
              source="homepage"
              categories={categories}
              registrationOpen={registrationOpen}
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
