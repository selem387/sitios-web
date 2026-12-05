import { useState } from "react";
import { Mail, Phone, Send } from "lucide-react";
import { waLink, mailLink, WHATSAPP_NUMBER, EMAIL } from "@/lib/siteContent";

export default function Contact() {
  const [form, setForm] = useState({ name: "", phone: "", message: "" });

  const submit = (e) => {
    e.preventDefault();
    const text = `Hola Martha, soy ${form.name}. Mi teléfono es ${form.phone}. ${form.message}`;
    window.open(waLink(text), "_blank");
  };

  return (
    <section id="contacto" className="bg-[#003D7C] text-white py-24 lg:py-32">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
        <div className="flex items-center gap-4 mb-6">
          <span className="h-px w-12 bg-[#E11B22]" />
          <span className="text-[11px] uppercase tracking-[0.3em] text-white/70">
            Puerta Directa
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-start">
          {/* Big contact info */}
          <div>
            <h2 className="font-display text-4xl lg:text-6xl leading-[1.05]">
              Comencemos tu proceso
            </h2>
            <p className="mt-6 text-[18px] leading-[1.6] text-white/80 max-w-md">
              Escríbeme directamente por WhatsApp o correo. Respuesta personal
              y sin intermediarios.
            </p>

            <div className="mt-12 space-y-8">
              <a
                href={waLink()}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-5 group"
              >
                <span className="h-12 w-12 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-[#E11B22] transition-colors">
                  <Phone className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[11px] uppercase tracking-[0.25em] text-white/60">
                    WhatsApp
                  </span>
                  <span className="font-display text-2xl lg:text-3xl tabular-nums">
                    +52 {WHATSAPP_NUMBER}
                  </span>
                </span>
              </a>

              <a href={mailLink()} className="flex items-center gap-5 group">
                <span className="h-12 w-12 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-[#E11B22] transition-colors">
                  <Mail className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[11px] uppercase tracking-[0.25em] text-white/60">
                    Correo
                  </span>
                  <span className="font-display text-xl lg:text-2xl break-all">
                    {EMAIL}
                  </span>
                </span>
              </a>
            </div>
          </div>

          {/* Form */}
          <form
            onSubmit={submit}
            className="bg-white text-neutral-900 p-8 lg:p-10 rounded-sm"
          >
            <h3 className="font-display text-2xl mb-6">Solicita una llamada</h3>
            <div className="space-y-5">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.2em] text-neutral-500 mb-2">
                  Nombre
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-12 px-4 bg-[#F4F4F4] border border-transparent focus:border-[#003D7C] focus:bg-white outline-none transition-colors rounded-sm"
                  placeholder="Tu nombre completo"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.2em] text-neutral-500 mb-2">
                  Teléfono
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full h-12 px-4 bg-[#F4F4F4] border border-transparent focus:border-[#003D7C] focus:bg-white outline-none transition-colors rounded-sm"
                  placeholder="Tu número de contacto"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.2em] text-neutral-500 mb-2">
                  Mensaje (opcional)
                </label>
                <textarea
                  rows={3}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full px-4 py-3 bg-[#F4F4F4] border border-transparent focus:border-[#003D7C] focus:bg-white outline-none transition-colors rounded-sm resize-none"
                  placeholder="¿Quieres comprar, vender o rentar?"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 bg-[#E11B22] hover:bg-[#b8141c] text-white font-medium h-14 rounded-full transition-colors"
              >
                <Send className="h-4 w-4" />
                Iniciar mi proceso
              </button>
              <p className="text-xs text-neutral-500 text-center">
                Al enviar, te redirijo a WhatsApp con tu mensaje listo para enviar.
              </p>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}