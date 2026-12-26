const QA: [string, React.ReactNode][] = [
  ["Why not just two PINs?", <>He can copy the locked data off your phone and try all 1,000,000 PINs on a laptop in about 9 hours. That would find your savings. Five words would take billions of years. A Ledger can link a second PIN to hidden accounts because the device <a className="u" href="https://www.ledger.com/academy/topics/security/ledger-pin-code-what-you-need-to-know" target="_blank" rel="noreferrer">resets after three wrong tries</a>. A web app cannot do that.</>],
  ["What if the robber already knows this app?", "He knows a second set of 5 words can exist, and he can ask for it. But you may have skipped the 5 secret words, and a wallet without them looks the same on the phone and on the chain. So you can say “I skipped them, this is all I have”, and he cannot check."],
  ["Can he force me to say the secret words?", "He could. The money still won’t move for 72 hours. Once you’re safe, your recovery sheet and those words cancel it at once."],
  ["Won’t $300 look fake?", "It might, if people know you’re rich. Keep an amount that fits your life. For some people, that’s $2,000."],
  ["I need my savings today. Can I skip the wait?", "No, and neither can he. Keep a little emergency money in your everyday balance."],
  ["What is the difference between the two sets of 5 words?", "They look alike and you type them in the same box, but they open different balances. The 5 everyday words open the small one, like your PIN. The 5 secret words open your savings."],
  ["What if I mix them up?", "Your savings would show. They still can’t move for 72 hours, and you can cancel. You practise once when you make the wallet. The app can’t warn you later, because a warning would give you away."],
  ["What if I forget the words?", "Your recovery sheet sets new ones after a wait of 7 days. It holds your 12 backup words, on paper. Keep it away from your home, your phone and your secret words."],
  ["Can your team see or freeze my money?", "No. We don’t hold your keys, and the contract has no owner, no pause and no upgrade. Nobody can change the 72-hour rule. Not even us."],
  ["Can I use it with real money?", "Not yet. It runs on a test network and hasn’t been audited."],
];
export default function Faq() {
  return (
    <section id="faq" className="w">
      <div className="faq">
        <div className="ask"><h2>You might be wondering</h2><p>Ten honest answers, in plain words.</p></div>
        <div>{QA.map(([q, a], i) => <details key={q} name="faq" open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div>
    </section>
  );
}
