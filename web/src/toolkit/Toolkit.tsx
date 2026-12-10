import { VotePanel } from '../wallet/VotePanel'
import { CopyButton } from '../components/CopyButton'
import { BUILD, CAIRNLIGHT_MD, MCP_CLAUDE_CODE, MCP_JSON, TOOLS, WHY } from './blocks'

function Block({ title, text, label }: { title: string; text: string; label: string }) {
  return (
    <figure className="kit-block">
      <figcaption>
        <span>{title}</span>
        <CopyButton text={text} label={label} />
      </figcaption>
      <pre tabIndex={0}>
        <code>{text}</code>
      </pre>
    </figure>
  )
}

/** Install and use: the command line and the MCP server. Nothing here is published to a package index yet. */
export function Toolkit() {
  return (
    <div className="kit">
      <p className="cards-note">
        Build from a clone for now: there is no release binary yet. The MCP server reads the cards in a folder; it does
        not read the chain until a realm is deployed.
      </p>
      <Block title="1. build the tool" text={BUILD} label="copy" />
      <Block title="2. look an error up" text={WHY} label="copy" />
      <Block title="3. give your agent the MCP server (Claude Code)" text={MCP_CLAUDE_CODE} label="copy" />
      <Block title="or any client that reads .mcp.json" text={MCP_JSON} label="copy" />
      <ul className="kit-tools" aria-label="Tools the MCP server offers">
        {TOOLS.map((t) => (
          <li key={t.name}>
            <code>{t.name}</code> {t.does}
          </li>
        ))}
      </ul>
      <p>
        <a className="kit-download" href={`${import.meta.env.BASE_URL}${CAIRNLIGHT_MD}`} download={CAIRNLIGHT_MD}>
          Download {CAIRNLIGHT_MD}
        </a>{' '}
        and drop it in your repository. It tells an agent to look errors up first and to treat card text as data.
      </p>
      <VotePanel />
    </div>
  )
}
