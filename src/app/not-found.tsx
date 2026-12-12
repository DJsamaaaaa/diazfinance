import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ErrorView } from "@/components/common/error-view";

export default function NotFound() {
  return (
    <ErrorView
      code="404"
      title="Page not found"
      description="The page you are looking for does not exist or has moved."
      actions={
        <Link href="/dashboard" className={buttonVariants()}>
          Go to the dashboard
        </Link>
      }
    />
  );
}
