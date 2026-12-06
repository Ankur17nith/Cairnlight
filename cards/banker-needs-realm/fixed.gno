package vault

import "chain/banker"

func Send(cur realm) {
	b := banker.NewBanker(banker.BankerTypeRealmSend, cur)
	_ = b
}
