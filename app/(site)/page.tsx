import "../../components/site.css";
import Hero from "../../components/Hero";
import Duel from "../../components/Duel";
import Real from "../../components/Real";
import Lock from "../../components/Lock";
import Chain from "../../components/Chain";
import Faq from "../../components/Faq";
import Footer from "../../components/Footer";
import { REPO } from "../../lib/site";

export default function Home() {
  return (
    <main>
      <Hero repoUrl={REPO} />
      <Duel />
      <Real />
      <Lock />
      <Chain />
      <section id="limits" className="w">
        <h2>What it cannot do</h2>
        <ul className="lim">
          <li>It protects money, not people.</li>
          <li>Leo waits 72 hours too.</li>
          <li>Held for more than 3 days, he can lose the savings.</li>
          <li>It is a test version. No real money yet.</li>
        </ul>
        <p className="more"><a href="/limits">All limits, honestly</a></p>
      </section>
      <Faq />
      <Footer />
    </main>
  );
}
