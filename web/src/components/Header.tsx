import { useTheme } from '../hooks/useTheme'
import { WalletButton } from '../wallet/Wallet'
import { Brand } from './Brand'

export function Header() {
  const { theme, toggle } = useTheme()
  return (
    <header className="header">
      <div className="wrap">
        <Brand theme={theme} />
        <nav className="nav" aria-label="Sections">
          <a href="#errors">Errors</a>
          <a href="#proof">Proof</a>
          <a href="#drift">Drift</a>
          <a href="#fixes">Fixes</a>
          <a href="#bench">Bench</a>
        </nav>
        <div className="header-actions">
          <button
            type="button"
            className="btn toggle"
            onClick={toggle}
            aria-label={`${theme === 'night' ? 'Night' : 'Day'} theme, switch to ${theme === 'night' ? 'day' : 'night'}`}
          >
            [ {theme === 'night' ? 'NIGHT' : 'DAY'} ]
          </button>
          <WalletButton />
          <a className="btn primary" href="#ask">
            Ask ↗
          </a>
        </div>
      </div>
    </header>
  )
}
