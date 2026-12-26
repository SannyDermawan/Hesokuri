import "../../components/doc.css";
import "../../components/site.css";
import Nav from "../../components/Nav";
import Footer from "../../components/Footer";
import { SOURCES } from "../../lib/sources";
import { LINKS } from "../../lib/site";

export const metadata = { title: "Limits · Hesokuri" };

const LIMITS: [string, string, string][] = [
  ["A robber who knows you are rich can keep pushing", "The app cannot solve this", "Keep an everyday balance that fits your life, for example about $2,000 if people know you are wealthy"],
  ["A robber who knows Hesokuri knows that a second set of 5 words can exist", "The app gives no sign of whether you use one, but cannot stop him from asking", "Same as above"],
  ["You cannot prove that your money is all gone", "The app cannot solve this", "Same as above"],
  ["The everyday balance can be lost", "By design", "Keep only what you can afford to lose there"],
  ["You wait 72 hours too", "By design: a fast way out for you is a fast way out for him", "Keep emergency money in the everyday balance or outside Hesokuri. Ask three days ahead"],
  ["The 5 secret words are handed over and you are held for more than 72 hours", "The app cannot solve this", "None"],
  ["You mix up the two sets of 5 words and type the secret one", "Your savings show. The app cannot warn you, because a warning would be a sign", "Practise once while you make the wallet. Savings still wait 72 hours and can be cancelled"],
  ["The 5 secret words open savings on a locked phone, without the PIN", "By design: one box for every code", "Never write them near your phone"],
  ["The first time you open savings on a phone that did not create the wallet, the app sends one action a few seconds later", "It looks like a normal Refresh. After that, a sealed note on the phone remembers the amount, and opening sends nothing", "Nothing to do"],
  ["Both wallets have the same screens, but they do not act the same", "Money in savings can only be sent to your own address, and after such a send the app shows the time left. Someone who makes you send money can notice that", "Open savings only when you are alone"],
  ["The robber takes your phone and every code", "Reduced by the recovery sheet. With the 12 backup words and your 5 secret words you replace every key at once and cancel every move. With the 12 backup words alone, his phone cannot send anything from that moment, and you get in after 7 days", "Use the sheet before the 72 hours end"],
  ["Someone finds the 12 backup words on your recovery sheet", "He can only ask for your wallet, and has to wait 7 days. From that moment no money can leave your phone either, until you stop him with your 5 secret words. After that he cannot ask again, and a new sheet makes his worthless", "Open the wallet at least once a week. Keep the sheet in a bank box or with family"],
  ["Someone finds your 12 backup words and your 5 secret words together", "The app cannot solve this. Whoever has both is the owner", "Never keep the two papers in one place"],
  ["You do not open the wallet for 7 days while someone uses your 12 backup words", "He gets the wallet. The app cannot send you a message", "Make a new sheet as soon as you think that someone saw the old one"],
  ["You skipped or forgot the 5 secret words", "The 12 backup words let you in after 7 days, but you cannot stop someone else who found them", "Set new codes in Settings. You get new secret words after 7 days"],
  ["You replace the sheet because it leaked", "For 7 days the old one still works together with your 5 secret words. That is on purpose, so that a robber who has your phone and was told the words cannot shut you out", "Keep the old sheet until the new one counts, then destroy it"],
  ["Everyone can see that a wallet was asked for, stopped or recovered", "By design. It says nothing about savings, because every wallet has the same steps", "Nothing to do"],
  ["Adding money is public, the amount is not", "On testnet every wallet makes the same $1,000,000 in public and puts in an encrypted part of it. Real dollars cannot be made this way, so on mainnet the amount you turn private would show", "On mainnet, bring money in through steps of equal size, or receive it from someone who already holds private dollars"],
  ["The list under Activity can be read by whoever forces the wallet open", "It only holds everyday Send, Receive and Add money, and says that it is not complete. Money that came from savings is not in it, so a careful reader could see that the numbers do not add up", "Move money from savings in ordinary amounts"],
  ["You lose the phone right after someone paid you from outside Hesokuri", "Money from an ordinary wallet waits at the phone's address until your next action. The recovery sheet cannot bring that part back. Money from another Hesokuri wallet is safe at once", "Press Refresh after you receive a larger amount"],
  ["Test dollars to or from an ordinary wallet, such as MetaMask", "They work, but everyone can see that amount and both addresses", "Use Hesokuri wallets on both sides"],
  ["You lose the phone in the middle of a send to an ordinary wallet", "It takes several steps. If only the app closes, it goes on by itself the next time. If the phone is gone in the few seconds after the money left your balance, that amount is lost", "Keep the app open until it says that the money was sent"],
  ["A new wallet without any test BNB", "It exists only on that device. The recovery sheet does not work yet, and everyone can see the amounts sent to it, also from Hesokuri wallets", "New wallets get their first test BNB from us, as long as our stock lasts. If yours got none, send it a little and open it once"],
  ["The first test money comes from us", "Testnet only. One public address sends every new wallet its first test BNB, and the same encrypted test dollars into both balances. So everyone can see that they are Hesokuri wallets and when they were made. It is the same for a wallet that skipped the 5 secret words, so it tells nobody who has savings", "There is no such gift on mainnet. Bring your own BNB for fees there"],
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
