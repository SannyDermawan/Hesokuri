const QA: [string, string][] = [
  ["What if the robber already knows this app?", "He can guess, but the app and the chain show him nothing that proves savings exist. Every wallet has a savings slot, and an empty one looks just like a full one."],
  ["Can he force me to say the 5 words?", "He could. The money still won’t move for 72 hours. Once you’re safe, use your recovery sheet to cancel it."],
  ["Won’t $300 look fake?", "It might, if people know you’re rich. Keep an amount that fits your life. For some people, that’s $2,000."],
  ["I need my savings today. Can I skip the wait?", "No, and neither can he. Keep a little emergency money in your everyday balance."],
  ["Do I type 5 words every day?", "No. Your PIN is enough for daily use. The words are only for savings."],
  ["What if I forget them?", "Use your recovery sheet to set new ones. Keep that sheet away from your home and your phone."],
  ["Can your team see or freeze my money?", "No. We don’t hold your keys, and the contract has no owner, no pause and no upgrade. Nobody can change the 72-hour rule. Not even us."],
  ["Can I use it with real money?", "Not yet. It runs on a test network and hasn’t been audited."],
];
export default function Faq() {
  return (
    <section id="faq" className="w">
      <div className="faq">
        <div className="ask"><h2>You might be wondering</h2><p>Eight honest answers, in plain words.</p></div>
        <div>{QA.map(([q, a], i) => <details key={q} name="faq" open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div>
    </section>
  );
}
