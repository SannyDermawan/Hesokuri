import { LINKS } from "../lib/site";
export default function Footer() {
  return (
    <footer className="site w">
      <div className="fg">
        <div><a className="logo" href="/">Hesokuri</a><p>Japanese for money you save in secret. A crypto wallet that keeps it that way.</p></div>
        <div><h4>Product</h4><a href="/#demo">Demo</a><a href="/app">Try the wallet</a><a href="/limits">Limits</a><a href="/#faq">Questions</a></div>
        <div><h4>Build</h4><a href={LINKS.repo}>GitHub</a><a href={LINKS.hesokuri}>Contract on BscScan</a><a href={LINKS.demo}>Demo contract</a><a href={LINKS.testReport}>Test report</a></div>
        <div><h4>Read</h4><a href="/privacy">What stays encrypted</a><a href="/limits#sources">News sources</a><a href={LINKS.license}>Licenses</a></div>
      </div>
      <div className="base"><span>Testnet prototype. Not audited. Do not store real money.</span><span>Built for BNB Privacy Hackathon</span></div>
    </footer>
  );
}
