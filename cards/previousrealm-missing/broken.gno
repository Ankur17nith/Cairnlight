package who

import "chain/runtime"

func Who() string { return runtime.PreviousRealm().Address().String() }
