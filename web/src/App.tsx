import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Section } from './components/Section'
import { SECTIONS } from './content'

export default function App() {
  return (
    <div id="top">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        {SECTIONS.map((s) => (
          <Section key={s.id} {...s} />
        ))}
      </main>
      <Footer />
    </div>
  )
}
