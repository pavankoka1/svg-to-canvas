import { useMemo, useState } from "react";

import { highlight } from "./highlight";

/**
 * Code-snippet component.
 *
 *   • Tokenized via the tiny regex highlighter in `highlight.ts` —
 *     no Prism / Shiki / highlight.js dependency.
 *   • Output is HTML-escaped first, then injected via
 *     `dangerouslySetInnerHTML`. Safe because the input is always
 *     authored content from this repo, never user-provided.
 *   • Copy button is a real pill with hover/active feedback so it
 *     looks unambiguously clickable.
 */
export function CodeBlock({
  code,
  language,
  caption,
}: {
  code: string;
  language?: string;
  caption?: string;
}) {
  const [copied, setCopied] = useState(false);
  const html = useMemo(() => highlight(code), [code]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard permission denied — snippet is still selectable.
    }
  };

  return (
    <figure className="code-block">
      <header className="code-block__head">
        <span className="code-block__lang">
          <span className="code-block__dot" aria-hidden="true" />
          {language ?? "code"}
          {caption ? <span className="code-block__caption">· {caption}</span> : null}
        </span>
        <button
          type="button"
          onClick={copy}
          className={`code-block__copy${copied ? " is-copied" : ""}`}
          aria-label={copied ? "Copied" : "Copy code to clipboard"}
        >
          {copied ? (
            <>
              <CheckIcon />
              <span>Copied</span>
            </>
          ) : (
            <>
              <CopyIcon />
              <span>Copy</span>
            </>
          )}
        </button>
      </header>
      <pre className="code-block__pre">
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </figure>
  );
}

function CopyIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4.5" y="4.5" width="9" height="9" rx="1.5" />
      <path d="M2.5 11.5V3a1 1 0 0 1 1-1H11" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 8.5l3.5 3.5L13 4.5" />
    </svg>
  );
}
