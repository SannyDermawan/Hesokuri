import { Icon } from "./Icons";
const CAN: [string, string][] = [
  ["Hide your savings", "The PIN and the everyday password both show only the $300."],
  ["Slow a thief down", "Savings cannot move for 72 hours, even with the 5 secret words."],
  ["Let you cancel", "Once you are safe, your recovery sheet stops the move."],
];
const CANNOT: [string, string][] = [
  ["Protect people", "It only protects money. It cannot stop someone from hurting you."],
  ["Skip the wait for you", "You wait 72 hours too. Keep emergency money in your everyday balance."],
  ["Stop him from asking", "If he knows this app, he can ask for a second password. It gives no sign that you use one."],
  ["Hold out for more than 3 days", "If he has the secret words and holds you longer than that, you can lose the savings."],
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
