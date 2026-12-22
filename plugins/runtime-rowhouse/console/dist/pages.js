var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// runtime-shared:@meerkatops/runtime-core/frame
var require_frame = __commonJS({
  "runtime-shared:@meerkatops/runtime-core/frame"(exports, module) {
    module.exports = globalThis["__runtime_shared__"]["@meerkatops/runtime-core/frame"];
  }
});

// runtime-shared:next/link
var require_link = __commonJS({
  "runtime-shared:next/link"(exports, module) {
    module.exports = globalThis["__runtime_shared__"]["next/link"];
  }
});

// runtime-shared:react
var require_react = __commonJS({
  "runtime-shared:react"(exports, module) {
    module.exports = globalThis["__runtime_shared__"]["react"];
  }
});

// runtime-shared:react/jsx-runtime
var require_jsx_runtime = __commonJS({
  "runtime-shared:react/jsx-runtime"(exports, module) {
    module.exports = globalThis["__runtime_shared__"]["react/jsx-runtime"];
  }
});

// src/plan.tsx
var import_frame6 = __toESM(require_frame(), 1);
var import_link = __toESM(require_link(), 1);
var import_react5 = __toESM(require_react(), 1);

// src/data.ts
var import_react = __toESM(require_react(), 1);
var words = (err) => err instanceof Error ? err.message : String(err);
async function get(url) {
  const res = await fetch(url);
  const body = await res.json();
  if (!res.ok) throw new Error(body.reason);
  return body;
}
async function post(url, body = {}) {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const answer = await res.json();
    return "text" in answer ? { text: answer.text, failed: answer.isError } : { text: answer.reason, failed: true };
  } catch (err) {
    return { text: words(err), failed: true };
  }
}
function useAnswer(url) {
  const [version, setVersion] = (0, import_react.useState)(0);
  const [got, setGot] = (0, import_react.useState)({ url });
  (0, import_react.useEffect)(() => {
    let live = true;
    get(url).then(
      (data) => {
        if (live) setGot({ url, data });
      },
      (err) => {
        if (live) setGot((was) => ({ url, data: was.url === url ? was.data : void 0, error: words(err) }));
      }
    );
    return () => {
      live = false;
    };
  }, [url, version]);
  const reload = (0, import_react.useCallback)(() => {
    setVersion((v) => v + 1);
  }, []);
  return got.url === url ? { data: got.data, error: got.error, reload } : { reload };
}
function useWrite(done) {
  const [busy, setBusy] = (0, import_react.useState)(false);
  const [refusal, setRefusal] = (0, import_react.useState)(void 0);
  const send = (url, body) => {
    setBusy(true);
    setRefusal(void 0);
    void post(url, body).then((said) => {
      setBusy(false);
      if (said.failed) setRefusal(said.text);
      else done(said.text);
    });
  };
  return { busy, refusal, send };
}
var planUrl = (apiBase, plan) => `${apiBase}/plans/${encodeURIComponent(plan)}`;
var cardUrl = (base, card) => `${base}/cards/${encodeURIComponent(card)}`;

// src/in-flight.tsx
var import_frame2 = __toESM(require_frame(), 1);

// src/card-actions.tsx
var import_jsx_runtime = __toESM(require_jsx_runtime(), 1);
function CardActions(props) {
  const { card, manage } = props;
  const id = card.id;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "form-row", style: { marginTop: "var(--space-1)" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { "data-agentic-control-id": "rowhouse.card.tasks", "data-agentic-control-value": id, type: "button", className: "tb-chipbtn", onClick: () => {
      manage.open({ kind: "tasks", card });
    }, children: [
      "Tasks ",
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "tnum", children: [
        card.tasks.done,
        "/",
        card.tasks.total
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { "data-agentic-control-id": "rowhouse.card.edit", "data-agentic-control-value": id, type: "button", className: "tb-chipbtn", onClick: () => {
      manage.open({ kind: "card", card });
    }, children: "Edit" }),
    card.holder === null ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { "data-agentic-control-id": "rowhouse.card.release", "data-agentic-control-value": id, type: "button", className: "tb-chipbtn", onClick: () => {
      manage.open({ kind: "release", card });
    }, children: "Release" }),
    card.state === "dropped" ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { "data-agentic-control-id": "rowhouse.card.drop", "data-agentic-control-value": id, type: "button", className: "tb-chipbtn", onClick: () => {
      manage.open({ kind: "drop", card });
    }, children: "Drop" })
  ] });
}

// src/parts.tsx
var import_frame = __toESM(require_frame(), 1);

// src/words.ts
var CARD_STATE = { not_started: "Not started", in_flight: "In flight", completed: "Completed", landed: "Landed", dropped: "Dropped" };
var PHASE_STATE = { done: "Done", completed: "Completed", held: "Held", blocked: "Blocked", open: "Open", out: "Dropped from the plan" };
var DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
var when = (at) => at === null ? "time not recorded" : DATE.format(new Date(at));
var todoWords = (todo) => todo.total === 0 ? "No todo" : `${String(todo.ticked)}/${String(todo.total)}`;
var name = (row) => row.title ?? row.id;

// src/parts.tsx
var import_jsx_runtime2 = __toESM(require_jsx_runtime(), 1);
function Refusal(props) {
  if (props.text === void 0) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { whiteSpace: "pre-wrap", marginTop: "var(--space-2)" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_frame.Banner, { severity: "critical", message: props.text }) });
}
function Loading(props) {
  if (props.error !== void 0) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Refusal, { text: props.error });
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("p", { className: "tb-faint", role: "status", children: [
    "Loading ",
    props.what,
    "\u2026"
  ] });
}
function CardName(props) {
  const { card } = props;
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { children: name(card) }),
      " ",
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "tb-path", children: card.id })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { style: { color: "var(--text-mid)", maxWidth: "62ch" }, children: card.outcome ?? "No outcome written" })
  ] });
}
function StateWord(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { style: { whiteSpace: "nowrap", color: props.state === "in_flight" ? "var(--status-live-text)" : void 0 }, children: CARD_STATE[props.state] });
}
function HolderWords(props) {
  if (props.holder === null) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "tb-faint", children: "None" });
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { children: props.holder.agent }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "tb-faint tnum", children: [
      "since ",
      when(props.holder.since)
    ] })
  ] });
}
function HolderNote(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("p", { children: [
    props.holder.agent,
    " has held ",
    props.card,
    " since ",
    when(props.holder.since),
    ". ",
    props.effect
  ] });
}

// src/in-flight.tsx
var import_jsx_runtime3 = __toESM(require_jsx_runtime(), 1);
function InFlight(props) {
  const held = props.cards.filter((c) => c.holder !== null);
  const phase = (id) => {
    const found = props.phases.find((p) => p.id === id);
    return found === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "tb-faint", children: "None" }) : `${found.number ?? ""} ${name(found)}`.trim();
  };
  const columns = [
    { key: "card", heading: "Card", cell: (c) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(CardName, { card: c }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(CardActions, { card: c, manage: props.manage })
    ] }) },
    { key: "holder", heading: "Held by", cell: (c) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HolderWords, { holder: c.holder }) },
    { key: "phase", heading: "Phase", cell: (c) => phase(c.phase) },
    { key: "todo", heading: "Todo", numeric: true, cell: (c) => todoWords(c.todo) }
  ];
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("section", { "aria-label": "In flight", className: "section", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h2", { className: "section-title", children: "In flight" }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_frame2.DataTable, { columns, rows: held, rowKey: (c) => c.id, empty: "No card is held" })
  ] });
}

// src/panel.tsx
var import_frame4 = __toESM(require_frame(), 1);

// src/edit-forms.tsx
var import_react3 = __toESM(require_react(), 1);

// src/fields-form.tsx
var import_react2 = __toESM(require_react(), 1);
var import_jsx_runtime4 = __toESM(require_jsx_runtime(), 1);
var BOX = { width: "100%", background: "var(--bg-focus)", color: "var(--text-strong)", border: "1px solid var(--border-strong)", borderRadius: "var(--radius-chip)", padding: "var(--space-1) var(--space-2)" };
function FieldsForm(props) {
  const [typed, setTyped] = (0, import_react2.useState)({});
  const values = Object.fromEntries(props.fields.map((f) => [f.key, typed[f.key] ?? f.initial ?? ""]));
  const blank = props.fields.some((f) => f.required === true && (typed[f.key] ?? f.initial ?? "").trim() === "");
  const submit = (e) => {
    e.preventDefault();
    props.onSubmit(values);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("form", { onSubmit: submit, children: [
    props.fields.map((f) => {
      const shared = {
        "data-agentic-control-id": f.controlId,
        value: values[f.key],
        "aria-required": f.required,
        style: BOX,
        onChange: (e) => {
          setTyped((was) => ({ ...was, [f.key]: e.target.value }));
        }
      };
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { style: { display: "block", marginBottom: "var(--space-3)" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "tb-faint", children: f.label }),
        f.long === true ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("textarea", { rows: 4, ...shared }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { ...shared })
      ] }, f.key);
    }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { "data-agentic-control-id": props.controlId, type: "submit", className: "btn-primary", disabled: props.busy || blank, children: props.submit }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Refusal, { text: props.refusal })
  ] });
}

// src/edit-forms.tsx
var import_jsx_runtime5 = __toESM(require_jsx_runtime(), 1);
var REASON = { key: "reason", label: "Reason" };
var overHold = (held) => held ? { over_hold: true } : {};
function EditForm(props) {
  const write = useWrite(props.done);
  const [unchanged, setUnchanged] = (0, import_react3.useState)(void 0);
  const save = (values) => {
    const changed = props.fields.filter((f) => values[f.key] !== (f.initial ?? ""));
    setUnchanged(changed.length === 0 ? "Change a field first." : void 0);
    if (changed.length > 0) write.send(props.url, { ...Object.fromEntries([...changed, props.reason].map((f) => [f.key, values[f.key]])), ...props.extra });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(FieldsForm, { controlId: props.controlId, fields: [...props.fields, props.reason], submit: "Save", busy: write.busy, refusal: unchanged ?? write.refusal, onSubmit: save });
}
function EditCard(props) {
  const { card } = props;
  const url = cardUrl(props.base, card.id);
  const { data, error } = useAnswer(url);
  if (data === void 0) return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Loading, { error, what: "the card" });
  const fields = [
    { key: "title", controlId: "rowhouse.card.edit.title", label: "Title", initial: card.title ?? "" },
    { key: "outcome", controlId: "rowhouse.card.edit.outcome", label: "Outcome", initial: card.outcome ?? "", long: true },
    { key: "check", controlId: "rowhouse.card.edit.check", label: "Check", initial: card.check ?? "", long: true },
    { key: "why", controlId: "rowhouse.card.edit.why", label: "Why", initial: data.why ?? "", long: true }
  ];
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
    card.holder === null ? null : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(HolderNote, { holder: card.holder, card: "this card", effect: "They keep it; your change is made while they hold it." }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(EditForm, { controlId: "rowhouse.card.edit.submit", reason: { ...REASON, controlId: "rowhouse.card.edit.reason" }, url: `${url}/update`, fields, extra: overHold(card.holder !== null), done: props.done })
  ] });
}
function EditPhase(props) {
  const { phase } = props;
  const fields = [
    { key: "title", controlId: "rowhouse.phase.edit.title", label: "Title", initial: phase.title ?? "" },
    { key: "outcome", controlId: "rowhouse.phase.edit.outcome", label: "Outcome", initial: phase.outcome ?? "", long: true },
    { key: "check", controlId: "rowhouse.phase.edit.check", label: "Check", initial: phase.check ?? "", long: true }
  ];
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(EditForm, { controlId: "rowhouse.phase.edit.submit", reason: { ...REASON, controlId: "rowhouse.phase.edit.reason" }, url: `${props.base}/phases/${encodeURIComponent(phase.id)}/update`, fields, done: props.done });
}
function ReleaseCard(props) {
  const { card } = props;
  const write = useWrite(props.done);
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
    card.holder === null ? null : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(HolderNote, { holder: card.holder, card: "this card", effect: "That session will lose the card and may still be working on it." }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(FieldsForm, { controlId: "rowhouse.card.release.submit", fields: [{ ...REASON, label: "Reason (required)", controlId: "rowhouse.card.release.reason", required: true }], submit: "Release card", busy: write.busy, refusal: write.refusal, onSubmit: (v) => {
      write.send(`${cardUrl(props.base, card.id)}/release`, { ...v, ...overHold(card.holder !== null) });
    } })
  ] });
}
function DropCard(props) {
  const write = useWrite(props.done);
  const { holder } = props.card;
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
    holder === null ? null : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(HolderNote, { holder, card: "this card", effect: "That session loses the card." }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(FieldsForm, { controlId: "rowhouse.card.drop.submit", fields: [{ ...REASON, controlId: "rowhouse.card.drop.reason" }], submit: "Drop card", busy: write.busy, refusal: write.refusal, onSubmit: (v) => {
      write.send(`${cardUrl(props.base, props.card.id)}/drop`, v);
    } })
  ] });
}
function SaveOrder(props) {
  const write = useWrite(props.done);
  const ids = props.cards.map((c) => c.id);
  const held = props.cards.some((c) => c.holder !== null);
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("ol", { children: ids.map((id) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("li", { className: "tb-path", children: id }, id)) }),
    props.cards.map((c) => c.holder === null ? null : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(HolderNote, { holder: c.holder, card: c.id, effect: "They keep it." }, c.id)),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(FieldsForm, { controlId: "rowhouse.order.submit", fields: [{ ...REASON, controlId: "rowhouse.order.reason" }], submit: "Save order", busy: write.busy, refusal: write.refusal, onSubmit: (v) => {
      write.send(`${props.base}/reorder`, { ...v, cards: ids, ...overHold(held) });
    } })
  ] });
}
function ArchivePlan(props) {
  const write = useWrite(props.done);
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("p", { children: [
      "Archive the plan ",
      props.plan,
      "? It leaves this page's list, and Rowhouse refuses further changes to it."
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(FieldsForm, { controlId: "rowhouse.plan.archive-confirm.submit", fields: [], submit: "Archive plan", busy: write.busy, refusal: write.refusal, onSubmit: () => {
      write.send(`${props.base}/archive`);
    } })
  ] });
}

// src/tasks-panel.tsx
var import_frame3 = __toESM(require_frame(), 1);
var import_react4 = __toESM(require_react(), 1);
var import_jsx_runtime6 = __toESM(require_jsx_runtime(), 1);
var COLUMNS = [
  { key: "title", heading: "Task", cell: (t) => t.title },
  { key: "state", heading: "State", cell: (t) => t.state.replaceAll("_", " ") }
];
function TasksPanel(props) {
  const url = cardUrl(props.base, props.card);
  const { data, error, reload } = useAnswer(url);
  const [added, setAdded] = (0, import_react4.useState)({ text: "", n: 0 });
  const write = useWrite((text) => {
    setAdded((was) => ({ text, n: was.n + 1 }));
    reload();
    props.changed(text);
  });
  if (data === void 0) return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Loading, { error, what: "tasks" });
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Refusal, { text: error }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_frame3.DataTable, { columns: COLUMNS, rows: data.tasks, rowKey: (t) => t.id, empty: "No task on this card" }),
    added.text === "" ? null : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { role: "status", style: { whiteSpace: "pre-wrap" }, children: added.text }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { style: { marginTop: "var(--space-4)" }, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(FieldsForm, { controlId: "rowhouse.card.add-task.submit", fields: [{ key: "title", label: "New task", controlId: "rowhouse.card.add-task.title" }], submit: "Add task", busy: write.busy, refusal: write.refusal, onSubmit: (v) => {
      write.send(`${url}/tasks`, v);
    } }, added.n) })
  ] });
}

// src/panel.tsx
var import_jsx_runtime7 = __toESM(require_jsx_runtime(), 1);
function title(panel) {
  switch (panel.kind) {
    case "tasks":
      return `Tasks of ${name(panel.card)}`;
    case "card":
      return `Edit ${name(panel.card)}`;
    case "release":
      return `Release ${name(panel.card)}`;
    case "drop":
      return `Drop ${name(panel.card)}`;
    case "phase":
      return `Edit phase ${name(panel.phase)}`;
    case "reorder":
      return "Save the new order";
    case "archive":
      return "Archive plan";
  }
}
function Body(props) {
  const { panel, manage: { base }, done } = props;
  switch (panel.kind) {
    case "tasks":
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(TasksPanel, { base, card: panel.card.id, changed: props.changed });
    case "card":
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(EditCard, { base, card: panel.card, done });
    case "release":
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ReleaseCard, { base, card: panel.card, done });
    case "drop":
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(DropCard, { base, card: panel.card, done });
    case "phase":
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(EditPhase, { base, phase: panel.phase, done });
    case "reorder":
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(SaveOrder, { base, cards: panel.cards, done });
    case "archive":
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ArchivePlan, { base, plan: panel.plan, done });
  }
}
function Flyout(props) {
  const { panel, close } = props;
  if (panel === void 0) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_frame4.Drawer, { open: true, title: title(panel), onClose: close, children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Body, { panel, manage: props.manage, done: props.done, changed: props.changed }) });
}

// src/phase.tsx
var import_frame5 = __toESM(require_frame(), 1);
var import_jsx_runtime8 = __toESM(require_jsx_runtime(), 1);
function Head(props) {
  const { phase, manage } = props;
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "form-row", style: { alignItems: "baseline" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("h2", { className: "section-title", style: { margin: 0 }, children: [
        phase.number,
        " ",
        name(phase)
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "tb-faint", children: PHASE_STATE[phase.state] }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { "data-agentic-control-id": "rowhouse.phase.edit", "data-agentic-control-value": phase.id, type: "button", className: "tb-chipbtn", onClick: () => {
        manage.open({ kind: "phase", phase });
      }, children: "Edit phase" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("p", { style: { margin: "0 0 var(--space-1)" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "tb-faint", children: "Outcome:" }),
      " ",
      phase.outcome ?? "Not written"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("p", { style: { margin: "0 0 var(--space-2)" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "tb-faint", children: "Check:" }),
      " ",
      phase.check ?? "Not written"
    ] })
  ] });
}
function Move(props) {
  const { ids, id, by, order } = props;
  const at = ids.indexOf(id);
  const way = by < 0 ? "up" : "down";
  const move = () => {
    const next = [...ids];
    next.splice(at, 1);
    next.splice(at + by, 0, id);
    order.set(next);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { "data-agentic-control-id": `rowhouse.card.move-${way}`, "data-agentic-control-value": id, type: "button", className: "tb-chipbtn", "aria-label": `Move ${id} ${way}`, disabled: at + by < 0 || at + by >= ids.length, onClick: move, children: by < 0 ? "\u2191" : "\u2193" });
}
function PhaseSection(props) {
  const { phase, order, manage } = props;
  const stored = [...props.cards].sort((a, b) => a.order - b.order).map((c) => c.id);
  const ids = order.draft ?? stored;
  const rows = ids.flatMap((id) => props.cards.filter((c) => c.id === id));
  const columns = [
    { key: "card", heading: "Card", cell: (c) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(CardName, { card: c }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(CardActions, { card: c, manage })
    ] }) },
    { key: "state", heading: "State", cell: (c) => /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(StateWord, { state: c.state }) },
    { key: "holder", heading: "Held by", cell: (c) => /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(HolderWords, { holder: c.holder }) }
  ];
  const move = { key: "move", heading: "Order", cell: (c) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { style: { display: "flex", gap: "var(--space-1)" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Move, { ids, id: c.id, by: -1, order }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Move, { ids, id: c.id, by: 1, order })
  ] }) };
  const changed = phase !== void 0 && order.draft !== void 0 && ids.join("\n") !== stored.join("\n");
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("section", { "aria-label": phase === void 0 ? "Cards in no phase" : name(phase), className: "section", children: [
    phase === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("h2", { className: "section-title", children: "Cards in no phase" }) : /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Head, { phase, manage }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(import_frame5.DataTable, { columns: phase === void 0 ? columns : [...columns, move], rows, rowKey: (c) => c.id, empty: "No card in this phase" }),
    !changed ? null : /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "form-row", style: { marginTop: "var(--space-2)" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { role: "status", children: "Order not saved." }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { "data-agentic-control-id": "rowhouse.order.save", "data-agentic-control-value": phase.id, type: "button", className: "btn-primary", onClick: () => {
        manage.open({ kind: "reorder", phase: phase.id, cards: rows });
      }, children: "Save order" }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { "data-agentic-control-id": "rowhouse.order.discard", "data-agentic-control-value": phase.id, type: "button", className: "tb-chipbtn", onClick: () => {
        order.set(void 0);
      }, children: "Discard" })
    ] })
  ] });
}

// src/plan.tsx
var import_jsx_runtime9 = __toESM(require_jsx_runtime(), 1);
var NO_PHASE = "";
function Said(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { role: "status", style: { position: "sticky", top: 0, zIndex: 1, background: "var(--bg-primary)", whiteSpace: "pre-wrap" }, children: props.text === void 0 ? null : /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "app-banner app-banner-info", children: props.text }) });
}
function Back() {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(import_link.default, { "data-agentic-control-id": "rowhouse.plans.open", href: "/plans", children: "All plans" });
}
function Body2(props) {
  const { detail, manage } = props;
  const known = new Set(detail.phases.map((p) => p.id));
  const loose = detail.cards.filter((c) => c.phase === null || !known.has(c.phase));
  const order = (phase) => ({ draft: props.drafts[phase], set: (ids) => {
    props.setDraft(phase, ids);
  } });
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(import_jsx_runtime9.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(InFlight, { cards: detail.cards, phases: detail.phases, manage }),
    detail.phases.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(import_frame6.EmptyState, { title: "This plan has no phase" }) : null,
    detail.phases.map((phase) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PhaseSection, { phase, cards: detail.cards.filter((c) => c.phase === phase.id), order: order(phase.id), manage }, phase.id)),
    loose.length === 0 ? null : /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PhaseSection, { phase: void 0, cards: loose, order: order(NO_PHASE), manage })
  ] });
}
function PlanPage(props) {
  const base = planUrl(props.apiBase, props.plan);
  const { data, error, reload } = useAnswer(base);
  const [panel, setPanel] = (0, import_react5.useState)(void 0);
  const [said, setSaid] = (0, import_react5.useState)(void 0);
  const [drafts, setDrafts] = (0, import_react5.useState)({});
  const [archived, setArchived] = (0, import_react5.useState)(false);
  const close = (0, import_react5.useCallback)(() => {
    setPanel(void 0);
  }, []);
  const setDraft = (phase, ids) => {
    setDrafts((was) => Object.fromEntries(Object.entries({ ...was, [phase]: ids }).filter((e) => e[1] !== void 0)));
  };
  const changed = (text) => {
    setSaid(text);
    reload();
  };
  const done = (text) => {
    if (panel?.kind === "reorder") setDraft(panel.phase, void 0);
    setPanel(void 0);
    if (panel?.kind === "archive") {
      setSaid(text);
      setArchived(true);
    } else changed(text);
  };
  if (archived) return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(import_jsx_runtime9.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Said, { text: said }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Back, {})
  ] });
  if (data === void 0) return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(import_jsx_runtime9.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Loading, { error, what: props.plan }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Back, {})
  ] });
  const manage = { base, open: setPanel, done: changed };
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(import_jsx_runtime9.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "form-row", style: { justifyContent: "space-between", maxWidth: "60rem" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Back, {}),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { "data-agentic-control-id": "rowhouse.plan.archive", type: "button", className: "tb-chipbtn", onClick: () => {
        setPanel({ kind: "archive", plan: props.plan });
      }, children: "Archive plan" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Said, { text: said }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Refusal, { text: error }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Body2, { detail: data, manage, drafts, setDraft }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Flyout, { panel, manage, close, done, changed })
  ] });
}

// src/plans-list.tsx
var import_frame7 = __toESM(require_frame(), 1);
var import_link2 = __toESM(require_link(), 1);
var import_jsx_runtime10 = __toESM(require_jsx_runtime(), 1);
var count = (n) => n === null ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "tb-faint", children: "Not counted" }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: n === 0 ? "tb-faint" : void 0, children: n });
var COLUMNS2 = [
  { key: "plan", heading: "Plan", cell: (p) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(import_link2.default, { "data-agentic-control-id": "rowhouse.plan.open", "data-agentic-control-value": p.plan, href: `/plans/${encodeURIComponent(p.plan)}`, children: p.plan }) },
  { key: "phases", heading: "Phases", numeric: true, cell: (p) => count(p.phases) },
  { key: "cards", heading: "Cards", numeric: true, cell: (p) => count(p.cards) },
  { key: "held", heading: "Held", numeric: true, cell: (p) => count(p.held) }
];
function PlansList(props) {
  const { data, error } = useAnswer(`${props.apiBase}/plans`);
  if (data === void 0) return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Loading, { error, what: "plans" });
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("section", { "aria-label": "Plans", className: "section", children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Refusal, { text: error }),
    data.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(import_frame7.EmptyState, { title: "No plan yet", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { children: "Rowhouse on this laptop holds no plan." }) }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(import_frame7.DataTable, { columns: COLUMNS2, rows: data, rowKey: (p) => p.plan, empty: "No plan yet" })
  ] });
}

// src/pages.tsx
var import_jsx_runtime11 = __toESM(require_jsx_runtime(), 1);
var contract = "1.6";
function PlansPage(props) {
  const plan = props.slug[0];
  if (plan === void 0) return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(PlansList, { apiBase: props.apiBase });
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(PlanPage, { apiBase: props.apiBase, plan }, plan);
}
var pages_default = { pages: { "/plans": PlansPage, "/plans/:plan": PlansPage } };
export {
  PlansPage,
  contract,
  pages_default as default
};
