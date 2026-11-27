/**
 * A currency symbol inside RichRounded numerals. The font (the original's digits, subset) carries
 * ¥ $ € £ and the letters of HK$ and C$, so every symbol is drawn in it like the digits.
 */
export function MoneySymbol({ symbol }: { symbol: string }) {
  return <>{symbol}</>;
}
