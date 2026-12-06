package ev

import "chain"

func Fire() { chain.Emit("Fired", "only-a-key") }
