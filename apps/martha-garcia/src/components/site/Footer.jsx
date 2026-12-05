import { WHATSAPP_NUMBER, EMAIL, waLink, mailLink } from "@/lib/siteContent";

export default function Footer() {
  return (
    <footer className="bg-neutral-950 text-white">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <p className="font-display text-2xl">Martha García Rojas</p>
            <p className="text-[11px] uppercase tracking-[0.25em] text-[#E11B22] mt-2">
              Asesora Inmobiliaria · RE/MAX Consulting
            </p>
            <p className="mt-5 text-sm text-white/60 max-w-xs">
              Acompañamiento personalizado en compra, venta y renta de
              propiedades, con el respaldo de RE/MAX Consulting.
            </p>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.25em] text-white/40 mb-4">
              Contacto
            </p>
            <ul className="space-y-2 text-sm">
              <li>
                <a href={waLink()} target="_blank" rel="noreferrer" className="hover:text-[#E11B22] transition-colors">
                  WhatsApp: +52 {WHATSAPP_NUMBER}
                </a>
              </li>
              <li>
                <a href={mailLink()} className="hover:text-[#E11B22] transition-colors break-all">
                  {EMAIL}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.25em] text-white/40 mb-4">
              Navegación
            </p>
            <ul className="space-y-2 text-sm">
              <li><a href="#inicio" className="hover:text-[#E11B22] transition-colors">Inicio</a></li>
              <li><a href="#propiedades" className="hover:text-[#E11B22] transition-colors">Propiedades</a></li>
              <li><a href="#proceso" className="hover:text-[#E11B22] transition-colors">Proceso</a></li>
              <li><a href="#contacto" className="hover:text-[#E11B22] transition-colors">Contacto</a></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/40">
          <p>© {new Date().getFullYear()} Martha García Rojas. Todos los derechos reservados.</p>
          <p>Trabajando en alianza con RE/MAX Consulting.</p>
        </div>
      </div>
    </footer>
  );
}