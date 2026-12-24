import "../../components/doc.css";
import "../../components/site.css";
import Nav from "../../components/Nav";
import Footer from "../../components/Footer";
import { SOURCES } from "../../lib/sources";
import { LINKS } from "../../lib/site";

export const metadata = { title: "Limits · Hesokuri" };

const LIMITS: [string, string, string][] = [
  ["A robber who knows you are rich can keep pushing", "The app cannot solve this", "Keep an everyday balance that fits your life, for example about $2,000 if people know you are wealthy"],
  ["A robber who knows Hesokuri knows that a second password can exist", "The app gives no sign of whether you use one, but cannot stop him from asking", "Same as above"],
  ["You cannot prove that your money is all gone", "The app cannot solve this", "Same as above"],
  ["The everyday balance can be lost", "By design", "Keep only what you can afford to lose there"],
  ["You wait 72 hours too", "By design: a fast way out for you is a fast way out for him", "Keep emergency money in the everyday balance or outside Hesokuri. Ask three days ahead"],
  ["The 5 secret words are handed over and you are held for more than 72 hours", "The app cannot solve this", "None"],
  ["You mix up the two passwords and type the secret one", "Your savings show. The app cannot warn you, because a warning would be a sign", "Practise once while you make the wallet. Savings still wait 72 hours and can be cancelled"],
  ["The 5 secret words open savings on a locked phone, without the PIN", "By design: one box for every code", "Never write them near your phone"],
  ["Opening savings sends one action a few seconds after the wallet opens", "Once looks like a normal Refresh. Someone who logs every opening for a long time could guess from the pattern", "Press Refresh on ordinary days too"],
  ["The robber takes your phone and every code", "Reduced by the recovery sheet", "Use the sheet before the 72 hours end"],
  ["The robber finds the 12 words on your recovery sheet", "He can set new codes, cut off your phone, spend the everyday balance at once and take the savings after 72 hours. During the wait you can cancel with your own copy, but he can start again", "Keep it in a bank box or with family, never at home. Do not use the 12 words in another wallet"],
  ["You forget the 5 secret words", "Reduced by the recovery sheet", "Keep the sheet safe"],
  ["Adding money is public, the amount is not", "On testnet every wallet makes the same $1,000,000 in public and puts in an encrypted part of it. Real dollars cannot be made this way, so on mainnet the amount you turn private would show", "On mainnet, bring money in through steps of equal size, or receive it from someone who already holds private dollars"],
  ["The list under Activity can be read by whoever forces the wallet open", "It only holds everyday Send, Receive and Add money, and says that it is not complete. Money that came from savings is not in it, so a careful reader could see that the numbers do not add up", "Move money from savings in ordinary amounts"],
  ["You lose the phone right after someone paid you", "Money you received waits at the phone's address until your next action. The recovery sheet cannot bring that part back", "Press Refresh after you receive a larger amount"],
  ["A new wallet that has done nothing yet", "It exists only on that device. The recovery sheet works after its first action", "Do one action before you rely on the sheet"],
  ["It depends on Zama's network and the stablecoin issuer", "Openly acknowledged", "Do not keep everything in one place"],
  ["Not audited", "Test network only", "Do not use real money"],
];

export default function Limits() {
  return (
    <main>
      <Nav solid />
      <div className="w doc">
        <a className="back" href="/">← Hesokuri</a>
        <h1>What it cannot do</h1>
        <p className="intro">Hesokuri protects money, not people. It cannot stop violence. Here is every limit we know about.</p>
        <div className="scroll">
          <table>
            <thead><tr><th>Limit</th><th>Status</th><th>What you can do</th></tr></thead>
            <tbody>{LIMITS.map(([a, b, c]) => <tr key={a}><td>{a}</td><td data-l="Status">{b}</td><td data-l="What you can do">{c}</td></tr>)}</tbody>
          </table>
        </div>
        <h2>Measured, not promised</h2>
        <p>Whether the chain can tell who uses savings is something we test, not assume. The results, including anything that leaks, are in the <a className="u" href={LINKS.traceReport}>trace report</a>.</p>
        <h2 id="sources">Sources</h2>
        <p>These are reports by victims or police, not court findings. “Leo” is an example character, not one of the victims.</p>
        <ol>
          <li><a className="u" href={SOURCES.certik.url}>{SOURCES.certik.name}</a>: 52 verified physical attacks in the first half of 2026, $124.1M at stake (up from $10.5M).</li>
          <li><a className="u" href={SOURCES.bali2026.url}>BaliNews</a> and <a className="u" href={SOURCES.bali2026b.url}>Hey Bali</a>: July 2026, a man reported being held about 30 hours until he gave up his crypto password.</li>
          <li><a className="u" href={SOURCES.bali2024.url}>Jakarta Globe</a> and <a className="u" href={SOURCES.bali2024b.url}>The Bali Times</a>: December 2024, a man reported being taken to a villa and forced to send about $214,000, police say.</li>
          <li><a className="u" href={SOURCES.bali2025.url}>The Jakarta Post</a>: October 2025, a man reported being kidnapped and forced to send about $4,600.</li>
          <li><a className="u" href={SOURCES.bali2025b.url}>Jakarta Globe</a>: July 2025, a man was reportedly kidnapped and forced to pay a crypto “debt”; police arrested four suspects.</li>
        </ol>
      </div>
      <Footer />
    </main>
  );
}
