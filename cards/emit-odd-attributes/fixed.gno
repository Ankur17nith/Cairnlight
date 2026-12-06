package ev

import "chain"

func Fire() { chain.Emit("Fired", "key", "value") }
