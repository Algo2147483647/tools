export const EXAMPLE_WORKSPACES = [
  {
    id: "spatial-atlas",
    title: "Spatial Atlas",
    kind: "Spatial",
    description:
      "Explore the night sky, cities around the world, and metro networks in Beijing and Shanghai through interactive spatial maps.",
    detail: "All-sky stars · 8,097 world cities · Beijing & Shanghai metro",
    accent: "#497fa5",
  },
  {
    id: "china-history",
    title: "Human History",
    kind: "Timeline",
    description:
      "Trace the changing states, societies, and ideas of China and Europe across connected timelines, with reading guides and sources.",
    detail: "2 timelines · 1871 events & periods · 2995 relationships · c. 1900 BCE–2026",
    accent: "#a36c43",
  },
  {
    id: "commerce",
    title: "Commerce operations",
    kind: "Nested node-link",
    description:
      "Follow an order from checkout and payment to fulfillment and returns. Expand each domain to explore the processes and connections within.",
    detail: "46 nodes · 14 parents · 3 journeys",
    accent: "#527f82",
  },
  {
    id: "mathematics",
    title: "Mathematics",
    kind: "Knowledge graph",
    description:
      "Connect concepts across analysis, algebra, geometry, and probability. Follow prerequisites into theorems, worked examples, and study notes.",
    detail: "202 concepts · 10 subjects",
    accent: "#5576a9",
  },
  {
    id: "space-history",
    title: "History of Technology",
    kind: "Timeline",
    description:
      "Follow discoveries in spaceflight, mathematics, physics, and AI. Explore the milestones, research programs, and ideas that connect them.",
    detail: "3 timelines · 804 events & phases · 1209 relationships · c. 1850 BCE–2026",
    accent: "#6675a8",
  },
  {
    id: "factorio",
    title: "Factorio production",
    kind: "Sankey diagrams",
    description:
      "Trace raw resources through production chains to all twelve science packs or a launch-ready rocket. Inspect recipes, flow rates, and material balances.",
    detail: "2 production targets · Space Age 2.0.65",
    accent: "#3e948a",
  },
] as const;

export function isExampleId(id: unknown): id is string {
  return EXAMPLE_WORKSPACES.some((example) => example.id === id);
}
