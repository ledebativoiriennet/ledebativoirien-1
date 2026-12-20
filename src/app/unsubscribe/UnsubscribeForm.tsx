"use client";

import { useActionState } from "react";
import { unsubscribeNewsletter } from "@/app/actions/newsletter";

type State = { success: boolean; error?: string } | null;

export default function UnsubscribeForm() {
  const [state, action, pending] = useActionState(
    (_previous: State, formData: FormData): Promise<State> => unsubscribeNewsletter(formData),
    null
  );

  if (state?.success) {
    return <p role="status">C&apos;est fait : cette adresse ne recevra plus nos e-mails.</p>;
  }

  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <label htmlFor="unsubscribe-email" style={{ fontWeight: 700 }}>Adresse e-mail qui reçoit nos messages</label>
      <input id="unsubscribe-email" type="email" name="email" required autoComplete="email" className="input" />
      {state?.error && <p role="alert" style={{ color: "var(--primary)", fontWeight: 700 }}>{state.error}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Désinscription…" : "Se désabonner"}
      </button>
    </form>
  );
}
