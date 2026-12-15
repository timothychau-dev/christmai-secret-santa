import { errorMessage, NOTICES } from "@/lib/errors";

export function Flash({
  error,
  notice,
  name,
}: {
  error?: string;
  notice?: string;
  name?: string;
}) {
  if (error) {
    return (
      <p className="alert" role="alert">
        {errorMessage(error, name)}
      </p>
    );
  }
  if (notice && NOTICES[notice]) {
    return (
      <p className="notice" role="status">
        {NOTICES[notice]}
      </p>
    );
  }
  return null;
}
