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

// src/pages.tsx
var import_frame = __toESM(require_frame(), 1);
var import_react = __toESM(require_react(), 1);
var import_jsx_runtime = __toESM(require_jsx_runtime(), 1);
var contract = "1.5";
async function ask(url, init) {
  const res = await fetch(url, init);
  const json = await res.json().catch(() => ({ ok: false, detail: `HTTP ${String(res.status)} with no JSON` }));
  return json.ok ? json : { ok: false, detail: String(json.detail ?? `HTTP ${String(res.status)}`), ...json.remedy === void 0 ? {} : { remedy: json.remedy } };
}
function useAnswer(url) {
  const [answer, setAnswer] = (0, import_react.useState)(void 0);
  (0, import_react.useEffect)(() => {
    let live = true;
    ask(url).then((a) => {
      if (live) setAnswer(a);
    }, (err) => {
      if (live) setAnswer({ ok: false, detail: String(err) });
    });
    return () => {
      live = false;
    };
  }, [url]);
  return answer;
}
function HelloPage(props) {
  const greeting = props.picks?.["greeting"] ?? "";
  const answer = useAnswer(`${props.apiBase}/hello?greeting=${encodeURIComponent(greeting)}`);
  if (answer === void 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "tb-faint", role: "status", children: "Asking hello\u2026" });
  if (!answer.ok) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_frame.Banner, { severity: "warning", message: answer.detail, remedy: answer.remedy ?? "Restart the hello piece's session, then reload." });
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { "aria-label": "Hello", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { className: "section-title", children: String(answer["text"]) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
      "Workspace: ",
      props.workspace?.name ?? props.workspaceId
    ] }),
    (props.projects ?? []).length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_frame.EmptyState, { title: "No project is chosen.", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Pick up to three in the rail to see them here." }) }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { children: (props.projects ?? []).map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: p }, p)) })
  ] });
}
function HelloSettings(props) {
  const answer = useAnswer(`${props.apiBase}/settings`);
  const [name, setName] = (0, import_react.useState)(void 0);
  const [said, setSaid] = (0, import_react.useState)(void 0);
  const shown = name ?? (answer?.ok === true ? String(answer["name"]) : "");
  const save = (e) => {
    e.preventDefault();
    ask(`${props.apiBase}/settings`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: shown }) }).then(setSaid, (err) => {
      setSaid({ ok: false, detail: String(err) });
    });
  };
  if (answer !== void 0 && !answer.ok) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_frame.Banner, { severity: "warning", message: answer.detail, remedy: "Restart the hello piece's session, then reload." });
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", { onSubmit: save, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "form-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "hello-name", children: "Who hello greets" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "hello-name", value: shown, onChange: (e) => {
        setName(e.target.value);
      } }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "submit", className: "btn-primary", children: "Save" })
    ] }),
    said === void 0 ? null : said.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { role: "status", children: "Saved." }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_frame.Banner, { severity: "warning", message: said.detail, remedy: "Change the name and save again." })
  ] });
}
var pages_default = { pages: { "/hello": HelloPage, "/hello/settings": HelloSettings } };
export {
  HelloPage,
  HelloSettings,
  contract,
  pages_default as default
};
