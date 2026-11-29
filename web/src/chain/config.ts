/**
 * Where the site reads from. Both values can be overridden at build time with
 * VITE_RPC_URL and VITE_REALM. With no realm configured the site shows fixtures
 * (see src/fixtures), so the UI works before anything is deployed.
 */
export const CHAIN = {
  rpcUrl: (import.meta.env.VITE_RPC_URL as string | undefined) ?? 'https://rpc.onyx.testnets.gno.land',
  /** Realm path, for example gno.land/r/<name>/cairnlight/v0. Empty until deployed. */
  realm: (import.meta.env.VITE_REALM as string | undefined) ?? '',
} as const

export const hasRealm = CHAIN.realm !== ''
