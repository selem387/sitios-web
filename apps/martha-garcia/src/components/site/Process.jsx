import { Image } from "@/components/ui/image";
import { PROCESS_STEPS, IMAGES } from "@/lib/siteContent";

export default function Process() {
  return (
    <section id="proceso" className="bg-white py-24 lg:py-32">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left intro + image */}
          <div className="lg:col-span-5 lg:sticky lg:top-28">
            <div className="flex items-center gap-4 mb-5">
              <span className="h-px w-12 bg-[#E11B22]" />
              <span className="text-[11px] uppercase tracking-[0.3em] text-neutral-500">
                Supervisión Total
              </span>
            </div>
            <h2 className="font-display text-4xl lg:text-5xl leading-tight text-neutral-900">
              "Yo me encargo de todo"
            </h2>
            <p className="mt-6 text-[18px] leading-[1.6] text-neutral-700 max-w-md">
              Del primer contacto a la firma final, cada etapa está supervisada
              con precisión. Tú te enfocas en tu nueva vida; yo en los detalles.
            </p>
            <div className="mt-8 aspect-[3/2] overflow-hidden">
              <Image
                src={IMAGES.blueprint}
                alt="Plano arquitectónico"
                fittingType="cover"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Timeline */}
          <div className="lg:col-span-7 relative">
            <div className="absolute left-[7px] top-2 bottom-2 w-px bg-[#E11B22]" />
            <ol className="space-y-12">
              {PROCESS_STEPS.map((s) => (
                <li key={s.n} className="relative pl-12">
                  <span className="absolute left-0 top-1.5 h-4 w-4 rounded-full border-2 border-[#E11B22] bg-white" />
                  <div className="flex items-baseline gap-4">
                    <span className="font-display text-3xl text-[#003D7C]">
                      {s.n}
                    </span>
                    <h3 className="font-display text-2xl text-neutral-900">
                      {s.title}
                    </h3>
                  </div>
                  <p className="mt-3 text-[16px] leading-[1.6] text-neutral-600 max-w-lg">
                    {s.desc}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}