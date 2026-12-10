import { BootScreen } from './boot/BootScreen'
import { useBoot } from './boot/useBoot'
import { Footer } from './components/Footer'
import { ClassGrid } from './errors/ClassGrid'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Scrubber } from './drift/Scrubber'
import { Bench } from './bench/Bench'
import { Toolkit } from './toolkit/Toolkit'
import { Leaderboard } from './verifiers/Leaderboard'
import { Timeline } from './proof/Timeline'
import { CardFeed } from './components/CardFeed'
import { Section } from './components/Section'
import { SECTIONS } from './content'
import { Counters } from './signal/Counters'
import { WalletProvider } from './wallet/Wallet'
import { AskPanel } from './wallet/AskPanel'
import { Faq } from './components/Faq'
import { Tape } from './signal/Tape'

export default function App() {
  const { show, finish } = useBoot()
  return (
    <WalletProvider>
      {show && <BootScreen onDone={finish} />}
      <div id="top">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header />
        <main id="main">
          <Hero />
          <Tape />
          <Counters />
          {SECTIONS.map((s) =>
            s.id === 'fixes' ? (
              <Section key={s.id} {...s} built>
                <CardFeed />
              </Section>
            ) : s.id === 'errors' ? (
              <Section key={s.id} {...s} built>
                <ClassGrid />
              </Section>
            ) : s.id === 'proof' ? (
              <Section key={s.id} {...s} built>
                <Timeline />
              </Section>
            ) : s.id === 'drift' ? (
              <Section key={s.id} {...s} built>
                <Scrubber />
              </Section>
            ) : s.id === 'verifiers' ? (
              <Section key={s.id} {...s} built>
                <Leaderboard />
              </Section>
            ) : s.id === 'bench' ? (
              <Section key={s.id} {...s} built>
                <Bench />
              </Section>
            ) : s.id === 'toolkit' ? (
              <Section key={s.id} {...s} built>
                <Toolkit />
              </Section>
            ) : s.id === 'ask' ? (
              <Section key={s.id} {...s} built>
                <AskPanel />
              </Section>
            ) : s.id === 'faq' ? (
              <Section key={s.id} {...s} built>
                <Faq />
              </Section>
            ) : (
              <Section key={s.id} {...s} />
            ),
          )}
        </main>
        <Footer />
      </div>
    </WalletProvider>
  )
}
