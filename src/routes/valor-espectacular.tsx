import { createFileRoute } from "@tanstack/react-router";
import ValorEspectacular from "@/pages/ValorEspectacular";

export const Route = createFileRoute("/valor-espectacular")({
  component: ValorEspectacular,
});
