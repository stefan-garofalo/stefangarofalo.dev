import { ThreadMesh } from "./thread-mesh/thread-mesh";
import { WorkflowMap } from "./workflow-map/workflow-map";

// The dithered scene behind an article's hero and its list card. An article
// may own a scene; every other article gets the workflow map seeded by its
// slug.

interface ArticleSceneProps {
  mode?: "hero" | "preview";
  slug: string;
}

const SCENES = new Map([
  [
    "orchestrating-agent-threads",
    {
      Scene: ThreadMesh,
      alt: "a dithered map of an Orchestrator linked to Track nodes across repos",
      hint: "Click to launch a Track. Click a gated Track to approve it.",
    },
  ],
]);

const DEFAULT_HINT = "Click the map to reroute the agent.";
const DEFAULT_ALT = "an ASCII workflow graph from start to completion";

const sceneFor = (slug: string) => SCENES.get(slug);

// What the Open Graph image (a capture of the hero) shows.
export const sceneAltFor = (slug: string) => sceneFor(slug)?.alt ?? DEFAULT_ALT;

export const sceneHintFor = (slug: string) => sceneFor(slug)?.hint ?? DEFAULT_HINT;

export const ArticleScene = ({ mode = "hero", slug }: ArticleSceneProps) => {
  const Scene = sceneFor(slug)?.Scene ?? WorkflowMap;
  return <Scene mode={mode} seed={slug} />;
};
