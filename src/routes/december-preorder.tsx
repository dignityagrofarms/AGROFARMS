import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/december-preorder")({
  beforeLoad: () => {
    throw redirect({ to: "/flash-sale", replace: true });
  },
});
