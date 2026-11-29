# Product

Back to the [README](../README.md). This is what tendfile is for, who it is for, and what it will not become. The [information architecture](INFORMATION-ARCHITECTURE.md) says where things live, and the [roadmap](ROADMAP.md) says what comes next. [Principles and interface design](DESIGN.md) covers how the files are handled.

## Tend to what matters

tendfile is a personal productivity environment built on files you own. Tasks, projects, notes and journal entries are different views of one folder of ordinary Markdown. It helps you capture something, decide what it means, see what deserves your attention today, and follow through. There is no account, no server and no proprietary database.

It is not trying to be the best note editor, the most powerful task manager, or a team project-management suite. Its value is the connection between them: the same files support planning, doing, reference and reflection.

**The test for every screen and feature:** can a person open tendfile, understand what deserves attention, capture something new, and get on with their day without thinking about how to use the application, while knowing their files remain theirs?

## Who it is for

One person managing their own life and work. Choices favour that person's clarity and follow-through over team permissions, assignments and collaboration.

## Promises

| Promise | What it means |
| --- | --- |
| File-first | Markdown files are the source of truth. tendfile is an interface and organiser, not a data store. Every index and count can be rebuilt from the files. |
| Personal | Built for one person. No sharing, roles or assignments. |
| Connected | Tasks, projects, notes and journal entries reference one another. |
| Action-oriented | It helps you decide what to do next, not only collect information. |
| Portable | The folder stays useful without tendfile: open it in any editor, sync it with anything. |
| Calm | Little clutter, no noisy dashboards, nothing to configure before it is useful. |

## What it will not become

- A team collaboration or enterprise project-management platform.
- A proprietary note database or a closed ecosystem.
- A replacement for a full calendar service.
- A plugin marketplace or extension platform.
- A product that needs AI. AI may assist later, but every core workflow works without it.

## The feature test

Before accepting a feature, ask:

1. Does it make capture, organising, planning, doing, finding or trusting the vault meaningfully better?
2. Does it fit one person's use?
3. Can it be a view or workflow over the files and objects that already exist, rather than a new data model?

If the answer to any is no, challenge the priority. Progress is measured by how reliably and effortlessly the everyday workflow works, not by the number of features.

## What does not change

- Markdown is the source of truth, and existing vaults open without migration.
- Writes are the smallest possible edit, guarded against outside changes, and reversible (history, trash, Undo).
- No mandatory backend, database or sync engine.
- The TypeScript core, the storage interface and the test suite stay. Changes are small pull requests, each with tests.

## How we will know it is working

| Measure | What to observe |
| --- | --- |
| Capture | A new item takes seconds and needs almost no decisions. |
| Inbox | Captured items turn into organised, actionable things. |
| Daily clarity | Home makes the day's priorities clear at a glance. |
| Execution | Common task changes take minimal navigation. |
| Project clarity | A project shows its outcome, next action and progress. |
| Retrieval | A note or task can be found quickly. |
| Trust | No silent data loss, corruption or unexpected rewrites. |

This is a one-person product, so these are checked by use: keep a short list of what got in the way each week and review it.
