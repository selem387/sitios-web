import Nav from "@/components/site/Nav";
import Hero from "@/components/site/Hero";
import Properties from "@/components/site/Properties";
import Process from "@/components/site/Process";
import Contact from "@/components/site/Contact";
import Footer from "@/components/site/Footer";

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      <Nav />
      <main>
        <Hero />
        <Properties />
        <Process />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}