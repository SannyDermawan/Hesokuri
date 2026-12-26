import "../../components/site.css";
import Nav from "../../components/Nav";
import Hero from "../../components/Hero";
import Duel from "../../components/Duel";
import Real from "../../components/Real";
import Why from "../../components/Why";
import Lock from "../../components/Lock";
import Lost from "../../components/Lost";
import Chain from "../../components/Chain";
import Reasons from "../../components/Reasons";
import Limits from "../../components/Limits";
import Faq from "../../components/Faq";
import Footer from "../../components/Footer";

export default function Home() {
  return (
    <main>
      <Nav />
      <Hero />
      <Duel />
      <Chain />
      <Real />
      <Why />
      <Lock />
      <Lost />
      <Reasons />
      <Limits />
      <Faq />
      <Footer />
    </main>
  );
}
