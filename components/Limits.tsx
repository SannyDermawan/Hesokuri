import { Icon } from "./Icons";
const CAN: [string, string][] = [
  ["Show a robber only a small balance", "Your PIN and your 5 everyday words open a small balance, for example $300. Your savings open only with 5 other words that you keep secret."],
  ["Hide your balances from everyone online", "Both balances are encrypted on BNB Chain. Anyone who looks up your wallet address sees no amount."],
  ["Keep payments private", "When you pay another Hesokuri wallet, only you and that person know how much was sent."],
  ["Leave no sign that you have savings", "Every action on the chain looks alike, and your phone stores the same amount of data whether you have savings or not."],
  ["Make a robber wait 3 days", "Savings take 72 hours to leave, even if he forces out your 5 secret words. Nobody can skip the wait, not even us."],
  ["Let you cancel once you are safe", "Your recovery paper (12 backup words) and your 5 secret words cancel the move and lock out the phone he took, at once."],
  ["Stop someone who finds your recovery paper", "With the paper alone he has to wait 7 days. Your phone and your 5 secret words stop him, and the paper cannot ask again."],
];
const CANNOT: [string, string][] = [
  ["Protect people", "It protects money only. It cannot stop anyone from hurting you."],
  ["Stop a robber from asking for more", "Someone who knows Hesokuri knows that a second set of 5 words can exist, and may ask for it. The app gives no sign of whether you have one."],
  ["Hold out longer than 72 hours", "If he has your 5 secret words and keeps you for more than 3 days, he can take the savings."],
  ["Warn you while the app is closed", "If someone uses your recovery paper and you do not open the wallet for 7 days, he gets the wallet. There is no notification."],
  ["Keep your money free while someone uses your paper", "Until you stop him, nothing can leave your wallet, not even everyday money."],
  ["Help if your 12 words and 5 secret words are found together", "He replaces every key at once and you can no longer cancel. Your savings still take 72 hours to leave, but he gets them. Keep the two apart."],
  ["Protect you if you skip the 5 secret words", "Without them you cannot stop someone who finds your recovery paper."],
  ["Hide amounts from ordinary wallets", "Money sent to or from a wallet like MetaMask shows its amount to everyone."],
  ["Hold real money yet", "It is a test version and has not been audited."],
];
const List = ({ rows, n }: { rows: [string, string][]; n: string }) => <ul>{rows.map(([t, d]) => <li key={t}><i><Icon n={n} /></i><div><b>{t}</b><p>{d}</p></div></li>)}</ul>;

export default function Limits() {
  return (
    <section id="limits" className="w">
      <h2>What it can and cannot do</h2>
      <div className="lims">
        <div className="lm can"><h3>It can</h3><List rows={CAN} n="check" /></div>
        <div className="lm cannot"><h3>It cannot</h3><List rows={CANNOT} n="cross" /></div>
      </div>
      <div className="act"><a className="go" href="/limits">Read every limit<i><Icon n="arrow" /></i></a></div>
    </section>
  );
}
