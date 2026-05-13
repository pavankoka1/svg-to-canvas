/**
 * Tiny dependency-free syntax highlighter for TS/TSX/JS snippets.
 *
 * Why not Prism / Shiki / highlight.js?
 *   - The snippets in this tutorial are short and use a narrow
 *     subset of TS/TSX. A regex-based tokenizer covers them in ~80
 *     lines and ~1 KB gzipped.
 *   - Real highlighters add 30–100 KB of bundle weight for a feature
 *     that's purely decorative on a single page.
 *
 * Coverage:
 *   - Line comments (`// ...`) and block comments (`/* ... *\/`)
 *   - Strings: single, double, template (no interpolation parsing)
 *   - JSX tags + attribute names
 *   - JS keywords + booleans + null/undefined
 *   - Numbers
 *   - Function call sites (`foo(` → `foo` highlighted)
 *   - PascalCase types/components
 *
 * Returns an HTML string. The output is escaped first, so callers
 * may safely render with `dangerouslySetInnerHTML`.
 */

type TokenKind =
  | "comment"
  | "string"
  | "keyword"
  | "type"
  | "fn"
  | "tag"
  | "attr"
  | "punct"
  | "num"
  | "text";

interface Token {
  kind: TokenKind;
  value: string;
}

const KEYWORDS = new Set([
  "import",
  "from",
  "export",
  "default",
  "const",
  "let",
  "var",
  "function",
  "return",
  "await",
  "async",
  "if",
  "else",
  "for",
  "while",
  "switch",
  "case",
  "break",
  "continue",
  "new",
  "class",
  "extends",
  "implements",
  "interface",
  "type",
  "as",
  "typeof",
  "instanceof",
  "in",
  "of",
  "void",
  "this",
  "super",
  "static",
  "public",
  "private",
  "protected",
  "readonly",
  "true",
  "false",
  "null",
  "undefined",
  "yield",
  "throw",
  "try",
  "catch",
  "finally",
]);

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = src.length;

  // Tracks whether the cursor is currently inside an opening JSX tag,
  // so we can highlight attribute names differently from regular
  // identifiers.
  let jsxAttrMode = false;

  const push = (kind: TokenKind, value: string) => {
    if (!value) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind) {
      prev.value += value;
    } else {
      tokens.push({ kind, value });
    }
  };

  while (i < n) {
    const c = src[i];
    const c2 = src.slice(i, i + 2);

    // Line comment.
    if (c2 === "//") {
      const end = src.indexOf("\n", i);
      const stop = end === -1 ? n : end;
      push("comment", src.slice(i, stop));
      i = stop;
      continue;
    }
    // Block comment.
    if (c2 === "/*") {
      const end = src.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      push("comment", src.slice(i, stop));
      i = stop;
      continue;
    }
    // Strings — single, double, backtick. Backslash escapes consumed.
    if (c === '"' || c === "'" || c === "`") {
      const quote = c;
      let j = i + 1;
      while (j < n && src[j] !== quote) {
        if (src[j] === "\\" && j + 1 < n) j += 2;
        else j += 1;
      }
      j = Math.min(n, j + 1);
      push("string", src.slice(i, j));
      i = j;
      continue;
    }
    // Numbers (very loose — fine for snippets).
    if (/[0-9]/.test(c) && (i === 0 || !/[a-zA-Z_$]/.test(src[i - 1]))) {
      let j = i;
      while (j < n && /[0-9.]/.test(src[j])) j += 1;
      push("num", src.slice(i, j));
      i = j;
      continue;
    }
    // JSX opening tag start: `<TagName` or `</TagName`.
    if (
      c === "<" &&
      i + 1 < n &&
      /[A-Za-z/]/.test(src[i + 1]) &&
      // Avoid matching JS comparison: `< 10`, `<=` etc.
      // Require either start-of-line / preceded by whitespace, `(`,
      // `{`, `[`, `,`, `;`, `=`, `>`, `?`, `:` to qualify as JSX.
      /(^|[\s([{,;=>?:])/.test(src.slice(Math.max(0, i - 1), i + 1))
    ) {
      const close = src.indexOf(">", i);
      const stop = close === -1 ? n : close + 1;
      // Inside the tag, split into pieces: `<`, tag name, attrs, `/>`/`>`.
      let j = i + 1;
      push("punct", "<");
      if (src[j] === "/") {
        push("punct", "/");
        j += 1;
      }
      // Tag name.
      const nameStart = j;
      while (j < n && /[A-Za-z0-9.$]/.test(src[j])) j += 1;
      const name = src.slice(nameStart, j);
      // Lowercase tag names are HTML-like; uppercase → React component.
      push(/^[A-Z]/.test(name) ? "type" : "tag", name);
      // Walk attributes / expressions until the closing `>`.
      jsxAttrMode = true;
      while (j < stop) {
        const ch = src[j];
        if (ch === ">") {
          push("punct", ">");
          j += 1;
          break;
        }
        if (ch === "/" && src[j + 1] === ">") {
          push("punct", "/>");
          j += 2;
          break;
        }
        // Strings inside the tag.
        if (ch === '"' || ch === "'" || ch === "`") {
          const quote = ch;
          let k = j + 1;
          while (k < n && src[k] !== quote) {
            if (src[k] === "\\" && k + 1 < n) k += 2;
            else k += 1;
          }
          k = Math.min(n, k + 1);
          push("string", src.slice(j, k));
          j = k;
          continue;
        }
        // Curly expression — emit `{`, then tokenize the inner JS as
        // a top-level scan continuation. To keep the highlighter
        // tractable, we just emit `{` and let the outer loop handle
        // the rest until the matching `}`.
        if (ch === "{") {
          push("punct", "{");
          j += 1;
          // Pop out of JSX attr mode while inside expressions.
          jsxAttrMode = false;
          break;
        }
        // Attribute name.
        if (/[A-Za-z]/.test(ch)) {
          const aStart = j;
          while (j < n && /[A-Za-z0-9_-]/.test(src[j])) j += 1;
          push("attr", src.slice(aStart, j));
          continue;
        }
        // Punctuation/whitespace.
        push("text", ch);
        j += 1;
      }
      i = j;
      continue;
    }
    // Closing `}` — flip JSX attr mode if we were tracking it.
    if (c === "}") {
      jsxAttrMode = false;
      push("punct", c);
      i += 1;
      continue;
    }
    // Identifiers / keywords / function calls / types.
    if (/[A-Za-z_$]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j += 1;
      const word = src.slice(i, j);
      if (KEYWORDS.has(word)) {
        push("keyword", word);
      } else if (jsxAttrMode) {
        push("attr", word);
      } else if (/^[A-Z]/.test(word)) {
        push("type", word);
      } else if (src[j] === "(") {
        push("fn", word);
      } else {
        push("text", word);
      }
      i = j;
      continue;
    }
    // Punctuation / operators / whitespace — pass through.
    if (/[(){}[\];,.:?!=<>+\-*/&|^~%]/.test(c)) {
      push("punct", c);
      i += 1;
      continue;
    }
    push("text", c);
    i += 1;
  }

  return tokens;
}

const CLASS_BY_KIND: Record<TokenKind, string> = {
  comment: "hl-com",
  string: "hl-str",
  keyword: "hl-kw",
  type: "hl-type",
  fn: "hl-fn",
  tag: "hl-tag",
  attr: "hl-attr",
  punct: "hl-punct",
  num: "hl-num",
  text: "",
};

export function highlight(code: string): string {
  const tokens = tokenize(code);
  let out = "";
  for (const tok of tokens) {
    const cls = CLASS_BY_KIND[tok.kind];
    const escaped = escapeHtml(tok.value);
    out += cls ? `<span class="${cls}">${escaped}</span>` : escaped;
  }
  return out;
}
