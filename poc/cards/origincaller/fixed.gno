package who

import "chain/runtime/unsafe"

func Who() string {
	return unsafe.OriginCaller().String()
}
