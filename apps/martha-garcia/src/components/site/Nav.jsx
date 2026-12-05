import { useEffect, useState } from "react";
import { Phone, Mail } from "lucide-react";
import { waLink, mailLink, WHATSAPP_NUMBER } from "@/lib/siteContent";

const LINKS = [
  { label: "Inicio", href: "#inicio" },
  { label: "Propiedades", href: "#propiedades" },
  { label: "Proceso", href: "#proceso" },
  { label: "Contacto", href: "#contacto" }
];

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-white shadow-[0_1px_0_0_rgba(225,27,34,1)]"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12 flex items-center justify-between h-20">
        <a href="#inicio" className="flex flex-col leading-none">
          <span
            className="font-display text-xl tracking-tight"
            style={{ color: scrolled ? "#003D7C" : "#003D7C" }}
          >
            Martha García Rojas
          </span>
          <span
            className="text-[10px] tracking-[0.25em] uppercase mt-1"
            style={{ color: scrolled ? "#E11B22" : "#E11B22" }}
          >
            Asesora Inmobiliaria · RE/MAX Consulting
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-9">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-[13px] uppercase tracking-[0.15em] font-medium text-neutral-700 hover:text-[#E11B22] transition-colors"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <a
            href={mailLink()}
            className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-300 text-[#003D7C] hover:border-[#003D7C] transition-colors"
            aria-label="Correo"
          >
            <Mail className="h-4 w-4" />
          </a>
          <a
            href={waLink()}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 bg-[#003D7C] hover:bg-[#002b57] text-white text-[13px] font-medium px-5 h-10 rounded-full transition-colors"
          >
            <Phone className="h-4 w-4" />
            <span className="hidden sm:inline">WhatsApp</span>
            <span className="tabular-nums">{WHATSAPP_NUMBER}</span>
          </a>
        </div>
      </div>
    </header>
  );
}