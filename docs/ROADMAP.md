# Roadmap

Back to the [README](../README.md). Work is small, independently testable pull requests. Each has a defined scope, compatibility checks, tests and updated docs. The detailed list is in [BACKLOG.md](../BACKLOG.md). Priorities follow the [product](PRODUCT.md) and [information architecture](INFORMATION-ARCHITECTURE.md) pages.

## Done

- The core: parsing, guarded minimal writes, history and trash, the storage contract across a local folder, Dropbox and OneDrive.
- Tasks (inline and as files), projects with sub-projects, notes, journal, calendar, people, search, the weekly review, vault health.
- A simpler header: four places, a Calendar icon and one ⋯ menu.
- Trust fixes from the technical review: no test hooks in the shipped app, dependency audit, exact pins, saving on tab hide, a cache keyed by folder.

## Next, in order

1. **Product documents** (this set). Agree the decisions they record.
2. **Home and navigation.** Home loses its row of shortcut chips; a Search icon joins the header.
3. **Inbox.** A tab and a workflow: review each captured item and turn it into a task, note or project item, defer it, or discard it, with safe file operations.
4. **Projects.** Each project shows its outcome, next action and progress, on its card and on Home.
5. **First-run vault.** A new, empty folder offers the recommended structure, without touching existing vaults.
6. **The `.tendfile/` folder.** An explicit, optional, reversible update of the hidden folder, with both names read forever.

## Later

Mobile share into the Inbox, saved searches and better ranking, recurring-task and weekly-review refinements, project timelines, further cloud-provider work where use supports it. Security hardening (a content security policy) needs a real sign-in check and is done when that is possible.

## Deferred

Graph and neighbourhood exploration, advanced insights, deeper project hierarchies, a plugin system, broad support for every Markdown convention, and AI features. None of these is removed; they are not being added to.

## Done means

Unit tests, the type check and the production build pass; the relevant browser tests pass; existing vaults and Markdown are unaffected; outside edits and conflicts are handled safely; the layout works on a phone; keyboard use, focus, labels and contrast are checked; the docs, changelog and screenshots are updated.
