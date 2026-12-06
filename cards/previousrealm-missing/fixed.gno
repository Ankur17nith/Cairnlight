package who

func Who(cur realm) string { return cur.Previous().Address().String() }
