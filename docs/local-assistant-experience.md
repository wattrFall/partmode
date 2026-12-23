# Local CAD assistant workspace

Interaction findings from using an independent CAD-assistant reference (observations only, no third-party source or assets reused): a quiet dedicated right rail, resizeable width, minimal top controls, a bottom composer, inline user messages and plain readable assistant replies. Actual operations should appear as a time-stamped activity summary rather than invented reasoning. A successful operation should update the CAD canvas using real kernel output, never merely assert that geometry exists.

Acceptance checklist:
- Existing CAD tools and property inspector remain reachable. Assistant can resize or close on mobile.
- Conversation clarifies broad designs, carries bounded text context across turns, and restores the local transcript on reload; New chat clears the local text transcript. Images are memory-only and not saved in conversation storage.
- Model selector remains local-only. Failed connections are understandable and recoverable; Retry repeats an explicit message only, Stop cancels active inference/pending validation without committing geometry. No fabricated progress or chain-of-thought.
- User-supplied dimensions and exact typed preview/approval are mandatory; complex plans are discussion, not completed CAD. No automatic application, and stale document revisions cannot be applied.
- Capture actual browser evidence for a broad data hall discussion, a follow-up, narrow exact geometry, a failed connection, retry, stop, reload and mobile layout.

Local preview may need a user-session service on macOS, because a process started from an ephemeral terminal can exit when the session disconnects. Use a dedicated launchd label and isolated state dir, loopback only, with `PARTMODE_LOCAL_AGENT=1`. Avoid committing machine-specific paths or private drawings; remove that service with `launchctl bootout gui/$(id -u)/com.wattr.partmode.vision-local` if you created it.

### Hall draft decision state

The bounded illustrative hall follows an explicit local conversation stage, independent of model phrasing: offer → review named assumptions → exact detached preview → explicit Apply. The two draft-stage buttons are Propose example and Preview this layout. Natural affirmative replies advance the current stage; a greeting keeps the stage, and a requested change to the fixed fixture cannot silently confirm it. Draft stage persists with the transcript; legacy transcripts recover conservatively at offer, and New chat clears the stage. A reload never automatically applies a preview. The actual browser regression covers "Build me a data hall" → "yes go ahead" → reload → "hello??" → "yes go ahead", then verifies nine exact solid bodies only after Apply and atomic Undo, plus a paraphrased server-room request and button-driven preview/discard.
