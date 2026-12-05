import { MessageCircle } from "lucide-react";
import { Image } from "@/components/ui/image";
import { PROPERTIES, waLink } from "@/lib/siteContent";

export default function Properties() {
  return (
    <section id="propiedades" className="bg-[#F4F4F4] py-24 lg:py-32">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
          <div>
            <div className="flex items-center gap-4 mb-5">
              <span className="h-px w-12 bg-[#E11B22]" />
              <span className="text-[11px] uppercase tracking-[0.3em] text-neutral-500">
                Inventario Curado
              </span>
            </div>
            <h2 className="font-display text-4xl lg:text-5xl leading-tight text-neutral-900 max-w-2xl">
              Propiedades como oportunidades de vida
            </h2>
          </div>
          <p className="max-w-sm text-[16px] leading-[1.6] text-neutral-600">
            Una selección de propiedades destacadas. Cada una cuenta una historia
            de diseño, ubicación y potencial.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {PROPERTIES.map((p) => (
            <article
              key={p.id}
              className="group bg-white flex flex-col overflow-hidden"
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                <Image
                  src={p.image}
                  alt={p.title}
                  fittingType="cover"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <span className="absolute top-4 left-4 bg-[#E11B22] text-white text-[10px] uppercase tracking-[0.2em] font-medium px-3 py-1.5 rounded-full">
                  {p.status}
                </span>
              </div>
              <div className="flex flex-col p-6 flex-1">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="font-display text-xl text-neutral-900 leading-snug">
                    {p.title}
                  </h3>
                </div>
                <p className="text-xs uppercase tracking-[0.2em] text-neutral-500 mt-2">
                  {p.location}
                </p>
                <p className="text-[15px] leading-[1.6] text-neutral-600 mt-4 flex-1">
                  {p.description}
                </p>
                <div className="flex items-center justify-between mt-6 pt-5 border-t border-neutral-200">
                  <span className="font-display text-lg text-[#003D7C]">
                    {p.price}
                  </span>
                  <a
                    href={waLink(`Hola Martha, me interesa la propiedad "${p.title}". ¿Me puedes dar más información?`)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-[13px] font-medium text-neutral-900 hover:text-[#E11B22] transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Consultar
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}