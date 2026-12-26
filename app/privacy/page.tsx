import "../../components/doc.css";
import "../../components/site.css";
import Nav from "../../components/Nav";
import Footer from "../../components/Footer";
import { LINKS } from "../../lib/site";

export const metadata = { title: "What stays encrypted · Hesokuri" };

const ROWS: [string, boolean, string][] = [
  ["Everyday balance", false, "The daily viewer key, opened by your PIN or your 5 everyday words"],
  ["Savings balance", false, "A fresh one-time key that the app makes for each action. It shows your savings if your 5 secret words are right, and a zero if they are not"],
  ["Amount you send to another Hesokuri wallet", false, "You and the person who receives it"],
  ["Requests to move savings, and cancels", false, "Nobody. The contract uses them without opening them"],
  ["Sender and receiver addresses", true, "Everyone"],
  ["Time of each transaction", true, "Everyone"],
  ["Amount you add", false, "Nobody. A one-time address puts it in, and its key is thrown away"],
  ["That you added money, and when", true, "Everyone. Every wallet shows the same $1,000,000 of test dollars being made, whatever it adds"],
  ["Amounts to or from an ordinary wallet, such as MetaMask", true, "Everyone"],
  ["That a recovery was asked for, stopped or finished", true, "Everyone. It says nothing about savings"],
];

export default function Privacy() {
  return (
    <main>
      <Nav solid />
      <div className="w doc">
        <a className="back" href="/">← Hesokuri</a>
        <h1>What stays encrypted</h1>
        <p className="intro">Hesokuri keeps two balances. Both are encrypted on BNB Chain with Zama&apos;s FHE, so the contract can add, subtract and compare them without anyone seeing the numbers.</p>
        <div className="scroll">
          <table>
            <thead><tr><th>Data</th><th>Public?</th><th>Who can open it</th></tr></thead>
            <tbody>{ROWS.map(([d, pub, who]) => <tr key={d}><td>{d}</td><td data-l="Public" className={pub ? "yes" : "no"}>{pub ? "Yes" : "No"}</td><td data-l="Who can open it">{who}</td></tr>)}</tbody>
          </table>
        </div>
        <h2>Every action looks the same</h2>
        <p>Sending money, asking to move savings, putting everyday money into savings, cancelling a request and the Refresh button all call the same function with the same encrypted fields. Fields you do not use are filled with an encrypted zero, and every action writes one savings request slot, even when it is empty. We measured this on BNB testnet: see the <a className="u" href={LINKS.traceReport}>trace report</a>.</p>
        <h2>Reading savings leaves no trail</h2>
        <p>Zama&apos;s network keeps a public record of every request to open a number, with the address that asked. A fixed savings key would show up there each time you look. So the app uses a new one-time key for every action and opens the result every time, whether or not you typed the 5 secret words. For actions without them, the result is zero.</p>
        <h2>Money that others send you</h2>
        <p>From another Hesokuri wallet it lands in your balance at once, and only you and the sender know the amount. From an ordinary wallet it arrives at your address first. If it came as plain test dollars, everyone can see that amount. Your next action puts it into your encrypted balance, in the same way whichever code opened the wallet.</p>
        <h2>Money that you send</h2>
        <p>To another Hesokuri wallet, the amount stays private. To an ordinary wallet, such as MetaMask, the app turns it into ordinary test dollars on the way, so everyone can see the amount, your address and theirs. The app tells you before you send. What you have left stays private.</p>
        <h2>What stays on your phone</h2>
        <ul className="list">
          <li>Three sealed boxes of the same size, in random order. Your PIN opens one, your 5 everyday words open one, your 5 secret words open the third. If you skipped the secret words, the third box is random bytes, so the phone does not show whether you use savings.</li>
          <li>A sealed note with your last savings balance, so that savings open as fast as everyday money. Every wallet has one of the same size, and every opening rewrites all of it. If you skipped the secret words, it holds random data.</li>
          <li>While a send to an ordinary wallet is not finished, the sealed key of the one-time address it goes through. It is removed when the dollars have arrived.</li>
          <li>No code is ever stored. Every code you type, right or wrong, costs the phone the same work, and anything wrong gets the same answer: “Wrong code”.</li>
          <li>The 12 backup words of your recovery sheet are not kept on the phone. They exist only on the paper you write them on.</li>
          <li>A list of your everyday Send, Receive and Add money, sealed so that only your codes can read it. Nothing about savings is ever written to it.</li>
        </ul>
        <h2>Who holds what</h2>
        <p>There is no admin, owner, pause or upgrade in the contract. We cannot see your balances, freeze your money or change the waiting times. The contract code and the tests are on <a className="u" href={LINKS.repo}>GitHub</a>.</p>
      </div>
      <Footer />
    </main>
  );
}
