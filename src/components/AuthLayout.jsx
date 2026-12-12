export default function AuthLayout({ children }) {
  return <main className="auth-layout">
    <section className="auth-story">
      <div className="wordmark"><span className="brand-mark">q</span>quickchat</div>
      <span className="eyebrow">GOOD CONVERSATIONS LIVE HERE</span>
      <h1>A little hello.<br /><span>A lot closer.</span></h1>
      <p>Share the everyday moments with your favorite people.</p>
      <div className="auth-art" aria-hidden="true">
        <div className="art-message received">Made it home? ✨</div>
        <div className="art-message sent">Just did. Already miss you.</div>
        <div className="art-message received">Same time tomorrow? 💜</div>
        <div className="art-reaction">❤️</div>
      </div>
      <span className="auth-story-footer">Less distance. More connection.</span>
    </section>
    <section className="auth-form-side">{children}</section>
  </main>;
}
