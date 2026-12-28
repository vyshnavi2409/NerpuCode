import type { ReactNode } from "react";

// Render AI output as plain React text and a small safe subset of Markdown.
// No HTML injection or remote images/links.
function inline(value: string): ReactNode[] {
  return value.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> :
    part.startsWith("`") && part.endsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : part);
}

export default function StudyAnswer({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length;) {
    const key = i;
    const line = lines[i].trim();
    i++;
    if (!line) continue;
    if (line.startsWith("```")) {
      const code: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith("```")) code.push(lines[i++]);
      if (i < lines.length) i++;
      blocks.push(<pre key={key}><code>{code.join("\n")}</code></pre>);
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading) { blocks.push(<h3 key={key}>{inline(heading[1])}</h3>); continue; }
    const marker = line.match(/^([-*]|\d+[.)])\s+(.+)$/);
    if (marker) {
      const ordered = /^\d/.test(marker[1]);
      const items = [marker[2]];
      while (i < lines.length) {
        const next = lines[i].trim().match(/^([-*]|\d+[.)])\s+(.+)$/);
        if (!next || /^\d/.test(next[1]) !== ordered) break;
        items.push(next[2]);
        i++;
      }
      const Tag = ordered ? "ol" : "ul";
      blocks.push(<Tag key={key}>{items.map((item, n) => <li key={n}>{inline(item)}</li>)}</Tag>);
      continue;
    }
    blocks.push(<p key={key}>{inline(line)}</p>);
  }
  return <div className="studyAnswer">{blocks}</div>;
}
