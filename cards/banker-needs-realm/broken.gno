package vault

import "chain/banker"

func Send() {
	b := banker.NewBanker(banker.BankerTypeRealmSend)
	_ = b
}
