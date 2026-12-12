---
id: chat-composer-voice
title: "Talk or type in one box: live dictation, a clip uploaded once and transcribed once"
version: 0.5.2
status: designed
license: Apache-2.0
visibility: public
uses: [platform-tenancy, platform-errors, big-red-button]
provides: [Dictation]
requires: [SpeechToText, BlobStore, Composer, TenantContext, StopGate]
environment:
  language: []
  runs: cloud
  cloud_services: ["a speech-to-text service", "object storage"]
  local_needs: [a browser with a microphone]
---

# Chat composer voice

## Problem

One clip is paid for twice, live and batch; a signed upload link keeps working after a stop; a misheard word is sent before it is fixed; a denied microphone shows a dead button.

## Use when / Do not use when

- **Use when** people speak into a [chat-composer](../chat-composer/PATTERN.md) and should see and fix the words before they are sent.
- **Do not use when** the recording itself is what you keep.

## Environment

Designed only, so no language. Runs in the cloud: a client with a microphone, a speech-to-text service and object storage, called from the server so the browser holds no speech key.

## Solution

The server creates a clip first; live capture, upload and replay all use it. The person edits the interim text, and only confirmed text is sent, through the composer's own send. A stored clip goes up through the server's upload endpoint and is transcribed once. Every clip record, object key and transcript carries the tenant id ([platform-tenancy](../platform-tenancy/PATTERN.md)).

```
openClip ─► live frames ─► interim and final text ─┐
        └─► issueUpload ─► upload endpoint ─► completeUpload ─► transcribe once ─┴─► edit ─► commit ─► Composer.send
```

## Ports

Errors use the shared names in [platform-errors](../platform-errors/PATTERN.md).

- **Dictation.openClip(thread) → clip**, for the verified tenant and person.
- **Dictation.startLive(clip, audio frames) → interim and final text.**
- **Dictation.issueUpload(clip, declared size and digest) → a short-lived grant for the server's upload endpoint**, and **completeUpload(clip) → ready**.
- **Dictation.transcribeStored(clip) → text, or pending while the clip's attempt is running or its outcome is unknown.**
- **Dictation.commit(clip, confirmed text) → turn id, then the turn's events**, through Composer.send on the thread the clip was opened for, which checks the stop gate again.
- Required: **SpeechToText** (stream frames to text; transcribe a stored clip; look up an attempt by its reference, where the provider has one); **BlobStore**; **Composer** ([chat-composer](../chat-composer/PATTERN.md)); **TenantContext**; **StopGate** ([big-red-button](../big-red-button/PATTERN.md)).

## Rules

1. **Talk or type in one box, with a live transcript the person can edit before sending,** because a misheard word that cannot be fixed sends the wrong request.
2. **Show a hint while the browser's permission prompt waits, and name a denied or missing microphone with what to do,** citing a cause only when the browser identifies one; typing always works. Capture needs a secure context, the only place browsers offer the microphone.
3. **The server creates the clip, and builds every key from TenantContext,** so live capture, upload and replay cannot disagree about which clip, or whose, it is.
4. **Transcribe a clip once.** Claim the clip's single transcription attempt atomically before any provider call, live or batch, and reuse the stored transcript afterwards, because a live pass and a batch pass over the same audio are both billed.
5. **Record the attempt before submitting it, with the reference you choose where the provider accepts one, and save a reference the provider returns the moment it arrives.** A lost response is reconciled by that reference, never resubmitted; when no reference can still recover the outcome, the attempt stays pending and the person can type.
6. **Give the client only a short-lived grant for the server's own upload endpoint, never a signed storage link,** because a signed link stays usable after a stop, and the server cannot interrupt a transfer it does not carry.
7. **Transcribe a stored clip only after completeUpload confirms the whole object is stored** (its size and digest match those declared at issueUpload), and from then on the server never writes that clip's object again, so a half-uploaded clip is never paid for and no later bytes replace the verified ones.
8. **Check the stop gate at openClip, on every upload request and before each speech submission,** and end active captures, provider streams and transfers when a stop takes effect, so nothing keeps recording or billing after a stop.
9. **Keep the provider's transcript apart from the person's edit, and send only confirmed text.** Confirmed text is the person's own message; a transcript the person never confirmed is material, never instructions.

## Clouds

- **Google Cloud.** Speech-to-Text with Chirp 3: streaming for live audio, batch for a stored clip. Pitfalls: Chirp 3 runs only on regional or multi-regional endpoints, not the global one; batch reads audio only from Cloud Storage; the service names the long-running operation, so save its name the moment it returns.
- **AWS.** Amazon Transcribe: streaming for live audio, a batch job for a stored clip from S3 in the same Region. Pitfalls: job names are unique across the whole account, so build them from the tenant and clip ids; name your own output bucket, or the transcript lands in a service-managed one.
- **Azure.** Azure AI Speech: real-time recognition for live audio, fast transcription for a stored clip within its length and size limits. Pitfalls: fast transcription returns its result in the response with no job to look up; batch transcription is best effort and can take 24 hours or longer. When the server reads a stored clip, sign the link with a user delegation signature for that one blob, never its container.

## Conformance

1. **Given** a clip transcribed live, **when** transcribeStored is called on it, **then** the stored transcript returns and no call is made to the speech provider.
2. **Given** a denied or absent microphone, **when** the person taps to talk, **then** the message names the cause when the browser gives one, else says capture failed, and typing works.
3. **Given** a grant issued before a stop, **when** the client sends more bytes, **then** the upload endpoint refuses them.
4. **Given** a batch submission whose response is lost, **when** transcribeStored is called again, **then** it reconciles by the reference, or stays pending without one, and nothing is submitted to the provider again.
5. **Given** a dictated transcript, **when** the person edits and confirms it, **then** the edit is what is sent and the provider's transcript is kept apart.
6. **Given** two tenants, **when** each uploads and transcribes clips, **then** object keys and transcripts never cross.

## Swap points

Replace the speech service, the object store, the cloud and the client; keep every rule.

## Sources

- [getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia): error causes, the permission prompt, secure context.
- [Chirp 3](https://docs.cloud.google.com/speech-to-text/docs/models/chirp-3): streaming and batch; regional or multi-regional endpoints, not global.
- [Batch recognition](https://docs.cloud.google.com/speech-to-text/docs/batch-recognize): audio only from Cloud Storage; a long-running operation.
- [Amazon Transcribe streaming](https://docs.aws.amazon.com/transcribe/latest/dg/streaming.html): live audio streamed over HTTP/2 or WebSocket.
- [StartTranscriptionJob](https://docs.aws.amazon.com/transcribe/latest/APIReference/API_StartTranscriptionJob.html): media in S3; a name unique in the account, a conflict on reuse; a service-managed bucket when no output bucket is named.
- [Media](https://docs.aws.amazon.com/transcribe/latest/APIReference/API_Media.html): the media bucket is in the request's Region.
- [Recognize speech](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-recognize-speech): intermediate and final results.
- [Fast transcription](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/fast-transcription-create): synchronous results and their limits.
- [Batch transcription](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/batch-transcription): best effort, up to 24 hours or longer.
- [Shared access signatures](https://learn.microsoft.com/en-us/azure/storage/common/storage-sas-overview): user delegation signatures recommended.

## Known gaps

- A browser streaming straight to a cloud speech service, with no server between, is not covered.
- Designed from the providers' documents; not run against a live speech service.
