import { LINKS } from "../lib/site";
import { GitHub, Icon, Mark } from "./Icons";

const COLS: [string, [string, string][]][] = [
  ["Product", [["Live demo", "/#demo"], ["Try the wallet", "/app"], ["Privacy", "/#chain"], ["Security", "/#why"], ["FAQ", "/#faq"]]],
  ["Developers", [["Source code", LINKS.repo], ["Wallet contract", LINKS.hesokuri], ["Demo contract", LINKS.demo], ["Test report", LINKS.testReport], ["Summary for AI", "/llms.txt"]]],
  ["Trust", [["What stays encrypted", "/privacy"], ["Every limit", "/limits"], ["Trace report", LINKS.traceReport], ["News sources", "/limits#sources"]]],
];
const out = (h: string) => (h.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {});

export default function Footer() {
  return (
    <footer className="site w">
      <div className="cta">
        <h2>Try it before you need it.</h2>
        <a className="go" href="/app">Try the wallet<i><Icon n="arrow" /></i></a>
      </div>
      <div className="fg">
        <div className="about">
          <a className="logo" href="/#demo"><Mark />Hesokuri</a>
          <p>Hesokuri is Japanese for money you save in secret. This crypto wallet keeps it that way.</p>
          <a className="round" href={LINKS.repo} {...out(LINKS.repo)} aria-label="Hesokuri on GitHub" title="Hesokuri on GitHub"><GitHub /></a>
        </div>
        {COLS.map(([t, ls]) => <nav key={t} aria-label={t}><h3>{t}</h3>{ls.map(([n, h]) => <a key={n} href={h} {...out(h)}>{n}</a>)}</nav>)}
      </div>
      <div className="base">
        <span className="net"><i className="dot rec" />Prototype on BNB testnet. Not audited. Do not store real money.</span>
        <span>Built for BNB Privacy Hackathon</span>
        <a href={LINKS.license} {...out(LINKS.license)}>MIT License</a>
      </div>
      <div className="word" aria-hidden="true">Hesokuri</div>
    </footer>
  );
}
