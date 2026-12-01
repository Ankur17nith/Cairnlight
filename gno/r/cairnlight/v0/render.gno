package cairnlight

// Render is the front page. It prints only numbers: nothing a caller typed is
// ever written into the output, so there is nothing to inject. The pages that
// do show card text come later and will sanitize it.
func Render(_ string) string {
	return "# Cairnlight\n\n" +
		"Gno fixes that were actually run.\n\n" +
		itoa(CardCount()) + " cards, " + itoa(QuestionCount()) + " questions.\n"
}
