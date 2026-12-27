# Quotes Dataset Specification

## Schema (`assets/quotes.js`)

Exports two globals:

- `window.QUOTES_CATEGORIES`: ordered array of the 10 field names.
- `window.QUOTES_DATA`: array of exactly 200 objects with shape:

```js
{
  id: 1,                  // Unique integer 1..200
  category: 'Bhagavad Gita',
  text: '...',            // Clean English quote text, no wrapping quotation marks
  author: '...',          // Author or scripture name
  source: '...'           // Chapter/verse, book, speech, or context
}
```

## Exact Category Counts

| Category | Count |
| --- | --- |
| Bhagavad Gita | 30 |
| Philosophy | 20 |
| Stoicism | 20 |
| Science | 20 |
| Literature | 20 |
| Leadership | 20 |
| Arts & Design | 20 |
| Life & Wisdom | 20 |
| Innovation | 15 |
| Humor & Wit | 15 |
| **Total** | **200** |

## Curation & Typography Rules

- Do not wrap `text` in literal outer quotation marks; CSS renders balanced editorial quotation framing or typographic styling.
- Use typographic curly apostrophes (`’`) and inner quotes (`‘’`) instead of straight ASCII equivalents inside quote prose.
- Avoid em dashes (`—`) and emojis across all fields.
- Keep attributions concise and accurate; cite chapter and verse for all 30 Bhagavad Gita entries (`Chapter X, Verse Y`).
- Every `id` and normalized `text` value must be strictly unique.
