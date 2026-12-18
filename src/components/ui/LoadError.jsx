import { WifiOff } from "lucide-react";
import Button from "./Button";
import EmptyState from "./EmptyState";

/**
 * Shown when we couldn't get an answer from the server. Saying "No orders yet"
 * or "Product not found" here would tell a customer their things are gone.
 */
function LoadError({ what, onRetry, isRetrying = false }) {
  return (
    <div role="alert">
      <EmptyState
        icon={WifiOff}
        title={`We couldn't load ${what}`}
        description="Nothing is lost. Check your internet connection and try again in a minute."
        action={
          <Button type="button" onClick={() => onRetry()} loading={isRetrying}>
            Try again
          </Button>
        }
      />
    </div>
  );
}

export default LoadError;
