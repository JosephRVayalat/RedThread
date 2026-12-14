import { Share2 } from "lucide-react";
import { canReceiveFrom } from "../../lib/blood";
import { shareMessage } from "../../lib/format";
import { Button, useToast } from "../ui";

// Shares a ready-made message about a request (WhatsApp, SMS…) with
// the system share sheet, or copies it where there is none.
export default function ShareButton({ request, variant = "outline", size = "md", className }) {
  const toast = useToast();

  async function share() {
    const url = `${window.location.origin}/requests/${request.id}`;
    const text = shareMessage({ ...request, compatible: canReceiveFrom(request.blood_group) }, url);
    if (navigator.share) {
      try {
        await navigator.share({ title: `${request.blood_group} blood needed`, text });
        return;
      } catch (e) {
        if (e.name === "AbortError") return; // closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Message copied", "Paste it into WhatsApp, SMS or email.");
    } catch {
      toast.error("Couldn't copy the message", "Your browser blocked clipboard access.");
    }
  }

  return (
    <Button variant={variant} size={size} onClick={share} className={className}>
      <Share2 className="h-4 w-4" aria-hidden="true" />
      Share
    </Button>
  );
}
