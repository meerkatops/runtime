import { Agent, type ClientRequestArgs } from "node:http";
import type { Duplex } from "node:stream";
import { type PeerLookup } from "./peer.js";
export declare class OwnAgent extends Agent {
    #private;
    constructor(lookup?: PeerLookup);
    createConnection(options: ClientRequestArgs, oncreate?: (err: Error | null, stream: Duplex) => void): undefined;
}
export declare const ownAgent: OwnAgent;
