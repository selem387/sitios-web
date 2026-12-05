export const WHATSAPP_NUMBER = "5610324416";
export const EMAIL = "contacto@marthagarcia.casa";
export const SLOGAN = "¿Quieres comprar, vender o rentar tu propiedad? Yo me encargo de todo el proceso para que obtengas el mejor resultado, con el respaldo de RE/MAX Consulting.";

export const waLink = (message = "Hola Martha, me gustaría más información sobre propiedades.") =>
  `https://wa.me/52${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

export const mailLink = () =>
  `mailto:${EMAIL}?subject=${encodeURIComponent("Contacto desde el sitio web")}`;

export const IMAGES = {
  portrait: "/media/f82785586_WhatsAppImage2026-07-20at140948.jpg",
  propertyInt: "/media/761374ba6_generated_5456258d.png",
  propertyExt: "/media/45e325e04_generated_6af929e9.png",
  propertyMacro: "/media/579cd7ef9_generated_c29d6a51.png",
  blueprint: "/media/8923fd836_generated_87aa00dc.png"
};

export const PROPERTIES = [
  {
    id: "p1",
    title: "Residencia Bosque Real",
    location: "Bosque Real, Estado de México",
    price: "$18,500,000 MXN",
    status: "Venta",
    image: IMAGES.propertyExt,
    description: "Casa contemporánea de 450 m² con jardín privado, doble altura y acabados de lujo."
  },
  {
    id: "p2",
    title: "Departamento Polanco",
    location: "Polanco, CDMX",
    price: "$9,200,000 MXN",
    status: "Venta",
    image: IMAGES.propertyInt,
    description: "Acogedor piso con vista panorámica, pisos de mármol y amenidades de edificio."
  },
  {
    id: "p3",
    title: "Loft Santa Fe",
    location: "Santa Fe, CDMX",
    price: "$45,000 MXN / mes",
    status: "Renta",
    image: IMAGES.propertyMacro,
    description: "Loft de diseño industrial en torre corporativa, ideal para ejecutivos."
  }
];

export const PROCESS_STEPS = [
  {
    n: "01",
    title: "Consulta inicial",
    desc: "Conozco tus objetivos, necesidades y expectativas en una conversación clara y sin compromiso."
  },
  {
    n: "02",
    title: "Estrategia a medida",
    desc: "Diseño un plan de comercialización o búsqueda basado en datos y posicionamiento de mercado."
  },
  {
    n: "03",
    title: "Gestión total",
    desc: "Me encargo de la documentación, valuación, marketing profesional y negociación de principio a fin."
  },
  {
    n: "04",
    title: "Cierre y respaldo",
    desc: "Firmamos con tranquilidad bajo el respaldo de RE/MAX Consulting y el acompañamiento que mereces."
  }
];