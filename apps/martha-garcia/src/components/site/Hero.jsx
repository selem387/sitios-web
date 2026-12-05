import { ArrowDown, MessageCircle } from "lucide-react";
import { Image } from "@/components/ui/image";
import { waLink, SLOGAN, IMAGES, WHATSAPP_NUMBER, EMAIL } from "@/lib/siteContent";

export default function Hero() {
  return (
    <section id="inicio" className="relative bg-white pt-20">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-0 min-h-[calc(100vh-5rem)]">
          {/* Portrait — left */}
          <div className="lg:col-span-5 relative">
            <div className="relative h-[60vh] lg:h-[calc(100vh-5rem)] overflow-hidden rounded-3xl">
              <Image
                src={IMAGES.portrait}
                alt="Martha García Rojas, asesora inmobiliaria"
                fittingType="cover"
                className="h-full w-full object-cover"
              />
              <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
                <span className="text-white text-[11px] uppercase tracking-[0.3em] font-medium mix-blend-difference">
                  Martha García Rojas
                </span>
                <span className="text-white text-[11px] uppercase tracking-[0.3em] font-medium mix-blend-difference">
                  RE/MAX · Consulting
                </span>
              </div>
            </div>
          </div>

          {/* Slogan — right */}
          <div className="lg:col-span-7 relative flex flex-col justify-between lg:pl-16 py-10 lg:py-16">
            <div className="flex items-center gap-4">
              <span className="h-px w-12 bg-[#E11B22]" />
              <span className="text-[11px] uppercase tracking-[0.3em] text-neutral-500">
                Asesora Inmobiliaria Independiente
              </span>
            </div>

            <div className="my-10">
              <h1 className="font-display text-[2.6rem] sm:text-[3.4rem] lg:text-[4rem] xl:text-[4.6rem] leading-[1.02] tracking-tight text-neutral-900">
                ¿Quieres{" "}
                <span className="text-[#003D7C]">comprar</span>,{" "}
                <span className="text-[#003D7C]">vender</span> o{" "}
                <span className="text-[#003D7C]">rentar</span> tu propiedad?
              </h1>
              <p className="mt-8 max-w-xl text-[18px] leading-[1.6] text-neutral-700">
                Yo me encargo de todo el proceso para que obtengas el mejor
                resultado, con el respaldo de{" "}
                <span className="font-semibold text-neutral-900">
                  RE/MAX Consulting
                </span>
                .
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <a
                href={waLink(SLOGAN)}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex items-center gap-3 bg-[#003D7C] hover:bg-[#002b57] text-white px-7 h-14 rounded-full transition-all"
              >
                <MessageCircle className="h-5 w-5" />
                <span className="font-medium tracking-wide">Iniciar conversación</span>
                <span className="tabular-nums text-sm opacity-80">+52 {WHATSAPP_NUMBER}</span>
              </a>
              <a
                href="#propiedades"
                className="inline-flex items-center gap-2 text-[13px] uppercase tracking-[0.2em] text-neutral-600 hover:text-[#E11B22] transition-colors"
              >
                Ver propiedades
                <ArrowDown className="h-4 w-4" />
              </a>
            </div>

            {/* thin rules */}
            <div className="mt-12 hidden lg:grid grid-cols-3 gap-6 border-t border-neutral-200 pt-6">
              <div>
                <p className="text-2xl font-display text-[#003D7C]">+10</p>
                <p className="text-xs uppercase tracking-[0.2em] text-neutral-500 mt-1">Años de experiencia</p>
              </div>
              <div>
                <p className="text-2xl font-display text-[#003D7C]">200+</p>
                <p className="text-xs uppercase tracking-[0.2em] text-neutral-500 mt-1">Operaciones cerradas</p>
              </div>
              <div>
                <p className="text-2xl font-display text-[#003D7C]">RE/MAX</p>
                <p className="text-xs uppercase tracking-[0.2em] text-neutral-500 mt-1">Respaldo consultor</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}