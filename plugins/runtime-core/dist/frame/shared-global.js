"use client";
import * as NextLink from "next/link.js";
import * as NextNavigation from "next/navigation.js";
import * as React from "react";
import * as ReactDOM from "react-dom";
import * as ReactDOMClient from "react-dom/client";
import * as JSXRuntime from "react/jsx-runtime";
import { SHARED_GLOBAL } from "../page-bundle/index.js";
import * as Frame from "./index.js";
const { default: LinkComponent, ...linkNamed } = NextLink;
function RuntimeLink(props) {
    return React.createElement(LinkComponent, props);
}
const shared = {
    react: React,
    "react-dom": ReactDOM,
    "react-dom/client": ReactDOMClient,
    "react/jsx-runtime": JSXRuntime,
    "next/link": Object.assign(RuntimeLink, linkNamed, { default: RuntimeLink }),
    "next/navigation": NextNavigation,
    "@meerkatops/runtime-core/frame": Frame,
};
globalThis[SHARED_GLOBAL] = shared;
export function SharedModules() {
    return null;
}
//# sourceMappingURL=shared-global.js.map