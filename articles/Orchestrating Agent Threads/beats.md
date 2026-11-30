# Orchestrating Agent Threads

The [Home Repo pattern](https://www.aihero.dev/the-home-repo-pattern) gives a coding agent one starting directory with pointers to sibling repositories and isolated worktrees per feature. An **Orchestrator** is the next layer on top of that setup: a long-lived agent thread started in the Home Repo that coordinates parallel agent threads across those repositories. Running cross-dependent agent threads in parallel requires an explicit orchestration protocol that keeps state on disk, delegates waits, and reserves human attention for a short list of gates.
