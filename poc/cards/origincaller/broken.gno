package who

import "chain/runtime"

func Who() string {
	return runtime.OriginCaller().String()
}
