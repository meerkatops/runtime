// The example piece's pages: Hello, and its settings section. React and the frame come from the shell's page.
import { Banner, EmptyState } from "@meerkatops/runtime-core/frame";
import type { PageProps } from "@meerkatops/runtime-core/shell/contract";
import { useEffect, useState, type FormEvent } from "react";

export const contract = "1.5";

type Answer = { readonly ok: true; readonly [k: string]: unknown } | { readonly ok: false; readonly detail: string; readonly remedy?: string };

async function ask(url: string, init?: RequestInit): Promise<Answer> {
  const res = await fetch(url, init);
  const json = (await res.json().catch(() => ({ ok: false, detail: `HTTP ${String(res.status)} with no JSON` }))) as Answer;
  return json.ok ? json : { ok: false, detail: String(json.detail ?? `HTTP ${String(res.status)}`), ...(json.remedy === undefined ? {} : { remedy: json.remedy }) };
}

function useAnswer(url: string): Answer | undefined {
  const [answer, setAnswer] = useState<Answer | undefined>(undefined);
  useEffect(() => {
    let live = true;
    ask(url).then((a) => { if (live) setAnswer(a); }, (err: unknown) => { if (live) setAnswer({ ok: false, detail: String(err) }); });
    return () => { live = false; };
  }, [url]);
  return answer;
}

export function HelloPage(props: PageProps): React.JSX.Element {
  const greeting = props.picks?.["greeting"] ?? "";
  const answer = useAnswer(`${props.apiBase}/hello?greeting=${encodeURIComponent(greeting)}`);
  if (answer === undefined) return <p className="tb-faint" role="status">Asking hello…</p>;
  if (!answer.ok) return <Banner severity="warning" message={answer.detail} remedy={answer.remedy ?? "Restart the hello piece's session, then reload."} />;
  return (
    <section aria-label="Hello">
      <h2 className="section-title">{String(answer["text"])}</h2>
      <p>Workspace: {props.workspace?.name ?? props.workspaceId}</p>
      {(props.projects ?? []).length === 0
        ? <EmptyState title="No project is chosen."><p>Pick up to three in the rail to see them here.</p></EmptyState>
        : <ul>{(props.projects ?? []).map((p) => <li key={p}>{p}</li>)}</ul>}
    </section>
  );
}

export function HelloSettings(props: PageProps): React.JSX.Element {
  const answer = useAnswer(`${props.apiBase}/settings`);
  const [name, setName] = useState<string | undefined>(undefined);
  const [said, setSaid] = useState<Answer | undefined>(undefined);
  const shown = name ?? (answer?.ok === true ? String(answer["name"]) : "");
  const save = (e: FormEvent) => {
    e.preventDefault();
    ask(`${props.apiBase}/settings`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: shown }) }).then(setSaid, (err: unknown) => { setSaid({ ok: false, detail: String(err) }); });
  };
  if (answer !== undefined && !answer.ok) return <Banner severity="warning" message={answer.detail} remedy="Restart the hello piece's session, then reload." />;
  return (
    <form onSubmit={save}>
      <div className="form-row">
        <label htmlFor="hello-name">Who hello greets</label>
        <input id="hello-name" value={shown} onChange={(e) => { setName(e.target.value); }} />
        <button type="submit" className="btn-primary">Save</button>
      </div>
      {said === undefined ? null : said.ok ? <p role="status">Saved.</p> : <Banner severity="warning" message={said.detail} remedy="Change the name and save again." />}
    </form>
  );
}

export default { pages: { "/hello": HelloPage, "/hello/settings": HelloSettings } };
