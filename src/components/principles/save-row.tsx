import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";

/** The end of a form: the save, an optional way out, and what went wrong. */
export function SaveRow({
  label,
  saving,
  problem,
  onSave,
  onClose,
}: {
  label: string;
  saving: boolean;
  problem: React.ReactNode;
  onSave: () => void;
  onClose?: () => void;
}) {
  return (
    <div className="flex flex-col gap-step-3">
      {problem && <FieldError>{problem}</FieldError>}
      <div className="flex flex-wrap items-center gap-step-2">
        <Button size="tap" onClick={onSave} disabled={saving}>
          {saving && <Spinner data-icon="inline-start" />}
          {label}
        </Button>
        {onClose && (
          <Button size="tap" variant="ghost" onClick={onClose} disabled={saving}>
            Close
          </Button>
        )}
      </div>
    </div>
  );
}
