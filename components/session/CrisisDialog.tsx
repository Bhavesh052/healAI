"use client";

import { useEffect, useRef } from "react";
import CrisisResources from "@/components/CrisisResources";
import { CloseIcon } from "@/components/Icons";
import { CRISIS_DIALOG_TEXT } from "@/lib/resources";

interface CrisisDialogProps {
  open: boolean;
  onDismiss: () => void;
  onEndCall?: () => void;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Support sheet shown when the safety layer detects risk, or when someone
 * asks for crisis numbers themselves. It is deliberately easy to reach real
 * people from: phone links first, close/continue second.
 */
export default function CrisisDialog({
  open,
  onDismiss,
  onEndCall,
}: CrisisDialogProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    if (!open) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const card = cardRef.current;
    const focusables = () =>
      Array.from(card?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
        (el) => el.offsetParent !== null,
      );

    // Put focus on the first support link rather than the close button.
    const initial = window.setTimeout(() => {
      const items = focusables();
      const firstLink = items.find((el) => el.tagName === "A");
      (firstLink ?? items[0] ?? card)?.focus();
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dismissRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        card?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || active === card) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(initial);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="crisisOverlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismissRef.current();
      }}
    >
      <div
        ref={cardRef}
        className="crisisDialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="crisis-dialog-title"
        aria-describedby="crisis-dialog-desc"
        tabIndex={-1}
      >
        <div className="crisisDialogHead">
          <div>
            <p className="crisisDialogKicker">Crisis support</p>
            <h2 id="crisis-dialog-title" className="crisisDialogTitle">
              You deserve support right now.
            </h2>
          </div>
          <button
            type="button"
            className="iconButton crisisClose"
            onClick={() => dismissRef.current()}
            aria-label="Close crisis support"
          >
            <CloseIcon />
          </button>
        </div>

        <p id="crisis-dialog-desc" className="crisisDialogText">
          {CRISIS_DIALOG_TEXT}
        </p>

        <CrisisResources
          tone="light"
          showEmergencyNote
          headingLevel="h3"
        />

        <div className="crisisDialogActions">
          {onEndCall ? (
            <button type="button" className="btn btnQuietLight" onClick={onEndCall}>
              End call
            </button>
          ) : null}
          <button
            type="button"
            className="btn btnInk"
            onClick={() => dismissRef.current()}
          >
            {onEndCall ? "I'm safe for now — continue" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}
