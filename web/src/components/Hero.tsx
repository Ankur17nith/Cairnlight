import { REPO_URL, VIDEO_URL } from '../content'
import { ErrorInput } from '../hero/ErrorInput'
import { Sphere } from '../hero/Sphere'
import { ChainChip } from './ChainChip'

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap hero-grid">
        <div className="hero-copy">
        <ul className="chips" aria-label="Status">
          <li className="on">pre-alpha</li>
          <ChainChip />
          <li>gno v1.8.0</li>
        </ul>
        <h1 id="hero-title">
          <span className="line">Paste the error.</span>{' '}
          <span className="line">
            Get a fix that was <span className="accent">actually run.</span>
          </span>
        </h1>
        <p className="lede">
          Gno changes fast enough that tutorials, chat answers and AI assistants go stale within a release or two.
          Cairnlight keeps fixes on-chain, and a fix only counts once independent verifiers have run it.
        </p>
        <div className="hero-actions">
          <a className="btn primary" href="#proof">
            How it works
          </a>
          <a className="btn" href={VIDEO_URL}>
            Watch the demo (2:37) ↗
          </a>
          <a className="btn" href={REPO_URL}>
            Source on GitHub ↗
          </a>
        </div>
        <ErrorInput />
        <figure className="sample">
          <div className="row err">tipjar.gno:3:8: package std is not in std (…/gnovm/stdlibs/std)</div>
          <div className="row fix">
            <b>fix</b> std was split into chain, chain/runtime and chain/banker
          </div>
          <figcaption>From the proof of concept in the repo.</figcaption>
        </figure>
        </div>
        <Sphere />
      </div>
    </section>
  )
}
