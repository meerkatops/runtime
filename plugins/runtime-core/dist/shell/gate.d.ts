import { type Server } from "node:http";
import { type PeerLookup } from "./peer.js";
export interface Gate {
    close(): void;
}
export declare const MAX_REFUSED = 32;
export declare function gateConnections(server: Server, lookup: PeerLookup, log: (line: string) => void): Gate;
