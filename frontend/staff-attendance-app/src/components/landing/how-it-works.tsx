const steps = [
  {
    number: "01",
    title: "Create your account",
    text: "Set up your business workspace.",
  },
  {
    number: "02",
    title: "Invite your team",
    text: "Add employees and assign access.",
  },
  {
    number: "03",
    title: "Start managing",
    text: "Configure workplaces and record attendance.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-[#f3f6f2]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.17em] text-[#16836f]">
            Getting started
          </p>

          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.045em] text-[#1b332d] sm:text-4xl">
            A clearer way to get your team organised.
          </h2>
        </div>

        <div className="mt-12 grid gap-8 md:grid-cols-3 md:gap-6">
          {steps.map((step, index) => (
            <article
              key={step.number}
              className="relative border-t-2 border-[#cbdad0] pt-5"
            >
              <span className="font-display text-3xl font-extrabold tracking-tight text-[#15977e]">
                {step.number}
              </span>

              <h3 className="mt-4 font-display text-lg font-bold text-[#263c34]">
                {step.title}
              </h3>

              <p className="mt-2 text-sm leading-6 text-[#718078]">
                {step.text}
              </p>

              {index < steps.length - 1 && (
                <span className="absolute right-0 top-[-7px] hidden h-3 w-3 bg-[#15977e] md:block" />
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}