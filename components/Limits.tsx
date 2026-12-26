import { Icon } from "./Icons";
const CAN: [string, string][] = [
  ["Hide your savings", "The PIN and the 5 everyday words both show only the $300."],
  ["Hide your balance on the chain", "Both balances are encrypted on BNB Chain. Whoever looks up your address sees no amount."],
  ["Keep payments private", "Between Hesokuri wallets, only you and the other person know how much was sent."],
  ["Leave no sign of savings", "Your phone and your actions on the chain look the same whether you use savings or not."],
  ["Slow a thief down", "Savings cannot move for 72 hours, even with the 5 secret words."],
  ["Let you cancel", "Once you are safe, your 12 backup words and your 5 secret words cancel the move and cut off his phone at once."],
  ["Stop whoever finds your paper", "With only your 12 backup words he has to wait 7 days. Your phone and your 5 secret words stop him."],
];
const CANNOT: [string, string][] = [
  ["Protect people", "It only protects money. It cannot stop someone from hurting you."],
  ["Stop him from asking", "If he knows this app, he can ask for a second set of 5 words. It gives no sign that you use one."],
  ["Hold out for more than 3 days", "If he has the secret words and holds you longer than that, you can lose the savings."],
  ["Warn you while the app is closed", "If someone has your paper and you do not open the wallet for 7 days, he gets it."],
  ["Help if both are found together", "Whoever has your 12 backup words and your 5 secret words replaces every key at once, so you can no longer cancel. He gets the everyday money at once and the savings after 72 hours. Keep the two apart."],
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
