# Features

Everything tendfile does, by area. Back to the [README](../README.md).

- **Rename a person:** on their page, Rename person previews every `@mention` and `people:` value that would change, rewrites them with guarded writes, renames their person note and the links to it (keeping the old name as an alias if you like), and offers Undo for the text changes.
- **Meetings and topics:** one note per meeting (`type: meeting`, or in `meetings/`), so you can see that it happened, and topic notes (`type: topic`, or in `topics/`) where you consolidate what you know. A meeting links to the topics it discussed, so a topic's meetings are its back-links. On a meeting note, the New meeting form asks for a **Series** (it offers the recurring meetings you already have). **Next meeting…** makes the next dated note from the Meeting template (the same gap as between the last two meetings, else a week): it keeps the people and project, adds `series:` and `previous: "[[Meeting]]"`, puts the topics you tick under the agenda (ticked to start with: topics on the last agenda that still have open actions, and topics gone quiet for more than two weeks) and carries over the open actions you tick as task notes that both meetings link to, so ticking one ticks it in both. The file is shown before it is made, and only the lines of the last meeting that were carried change. A new meeting starts with empty `series:` and `previous:` lines to fill in, and a meeting's Properties panel has a **Series** box (with the series you already use) and a **Previous** picker (the meetings of the same series first, newest first) that write them, so existing meetings can be connected by hand. **Previous** and **Next** buttons follow the `previous:` links (Next is worked out, never stored), and the meeting's side panel lists its topics with when each came up before. **Topics** (under ⋯) lists every topic with when a meeting last discussed it (dashed after two weeks), how many meetings, and its open actions (a task on a line that links the topic, indented under a list item that does, or written in the topic note); a meeting dated after today has not discussed anything yet. + New, Topic makes one. The cheat sheet has a section on it.
- **People:** everyone in your notes (from @mentions and people fields, joined by person notes), with their open
  tasks, what you are waiting on, meetings and notes.
- **Calendar:** one place for everything with a day on it, opening on the **Agenda** (the past two weeks and the next thirty days; Month and Week are the other views). Journal entries (▪), notes (◇) and tasks (☐) each have a switch, all on to start. A **task** is drawn from its `start:` to the day it was finished, or if it has not been finished to its due date, or on its due date alone when it has no start; the days after its first are shown as continuing it. A **journal** is on its day, a note on its `date:` (a meeting) or else the day in its `created:` line, and a note with neither is not on the calendar. Click an item to open its file. Drag a task to another day to change its due date in its own file. The day panel lists the day's tasks, journal and notes, with **Start the journal for this day** (today's at once, another day asks first, and makes `journal/<date>.md` from the Daily journal template) and **Open today's journal** on the bar. Home has a button for today's journal, the latest, Yesterday and All journals (which opens the Calendar). A journal is a note of `type: journal` (or `daily`), or one in a `journal/` or `daily/` folder, with its day in `date:`, its file name or its title. There is no separate Journal screen.
- **Share outside markdown:** copy a note (or a selection) as formatted text for Word, Docs or email, or print it to PDF, cleanly (no frontmatter or tags).
- **Tasks (all projects):** the Tasks tab, a place to start the day and add tasks from one line, opens the project hub over every task, from every project and from notes outside any; group by Project, person, status or date, filter, and use the board and timeline as usual.
- **Tasks, opened on All:** there is no separate Today screen: the **Tasks** tab opens on **All** open tasks, grouped by date (overdue, due today, this week, later, no date). The four date counts never overlap: **Overdue** is before today, **Today** is due today, **Upcoming** is after today, **No date** has none. Typing in the search box looks through every date. The list comes first: search, a **View** menu (List, Board, Notes, Activity; Group by; **Detailed rows**) and four date counts that work as filters (Overdue, Today, Upcoming, No date). Rows are short by default: the title and one line (date, people, tags, project, a status that says something, "1 of 3", repeat), and "3d late" on the right for a late task. Detailed rows adds every chip (status, added date, file) and is remembered on this device. Click a task's title to open its note, or its date line to select it and see its lines in the file, Reschedule and Move to Trash; j / k move down and up, x ticks, e opens, 1 2 3 0 set priority.
- **Created filter:** a **Created** section in the filters panel keeps the tasks made today, in the last 7 days, in the last 30 days, older than 30 days, or with no created date (from `created:`, `➕` or `[created::`). Its chip can be removed from the row of active filters.
- **Filters panel:** every filter is in one panel. On a wide screen it is docked on the left (**« Hide** folds it away, **Filters** brings it back); on a phone it is a flyout from the left with **Show N tasks** at the bottom. It holds **Show done** (finished tasks are hidden by default), Show (All, Late, Today, Upcoming, Inbox for tasks in no project, No date, Follow-ups for the `#followup` lines, with counts), Status (every status your tasks use), Project (and All projects), People, Tags, Priority, and the tools Select tasks and Select all shown. Counts say what each choice would leave.
- **The task editor (split view):** on a wide screen, clicking a task opens its whole file in the live editor on the right, beside the list, which stays where it is. It is the same editor as Notes (autosave, history, type-ahead), and a task line inside a note opens that note at its line. The header has **Open in full ↗** (the Notes page at that line) and a close button. A **Details** fold under it has the exact lines, Reschedule and, for a task that is its own note, **Move to Trash** (with Undo). Ticking a task or changing its date from the list saves what you have typed first and then brings the change into the editor, so the two never conflict, and a saved edit to a task's title, date, status or priority shows in the list. With no task selected the column shows the project's progress, who has what, what is due soonest and done per week. On a phone a task opens as a sheet instead. With bulk **Select tasks** on, clicks choose rows as before.
- **Next action:** each project shows the task to do next, on its card, on Home and under its name (click it to open the task). A task under way comes first, then the higher priority, then the earlier date; a task that is waiting or has not started is chosen only when nothing else is open. Everything in the project's folders, however deep, counts. It is worked out from the notes and never stored.
- **Close out a project:** a project's page shows Active or Archived and has Close out / Reopen. Closing writes `active: false` and `completed:` in the project note and moves it under Archived. Its finished tasks leave the Tasks tab; any task still open keeps showing there and on Home, wherever it lives. It can also move the whole folder to `archive/` (and back on Reopen), rewriting every link, with a preview; nothing is deleted.
- **Subtask progress:** a task with nested checkboxes shows "1 of 3" wherever tasks are listed.
- **If something breaks:** an error bar offers Copy details for a bug report, and Reload. Nothing is sent or collected.
- **Install:** an Install button in the footer, where the browser offers it, makes tendfile an app with its own window and offline copy, with New task, Today and Search shortcuts on its icon.
- **Editor keys:** Tab and Shift+Tab nest list items, and a numbered list renumbers as you nest (an indented item starts at 1, a taken-out item takes the next number of its level, and the items after it close the gap); paste a web address over selected text to make a link.
- **Inbox:** a tab (with a count) for what you captured and have not decided about: quick notes in `inbox/` and task notes with no project, date or tags. Each card offers **File** (a project and tags), **Do it** (a due date: Today, Tomorrow, Next week or a date, for tasks), **Not now** (Tomorrow or Next week: writes `start:` and the item comes back that day), **Keep as a note** (moves it to `notes/`, fixing links) and **Discard** (to the trash, with Undo). Every choice is the same guarded edit used elsewhere and shows the exact lines changed. The one-line capture box is on the page too, and Home's Inbox card opens it.
- **Home and the weekly review:** a landing screen (capture, today, what needs filing, what
  you are waiting on, the week ahead, project progress) and a four-step review that files, reschedules and plans
  with small guarded edits to your own notes. Home has no row of shortcut buttons; Search, Calendar and the other screens are in the header.
- **Priority:** `(A)`, `(B)`, `(C)` straight after the checkbox (or `priority: A` in a task note, or an Obsidian Tasks emoji) shows as a badge and sorts first. Start a quick add with `(A)`, press 1, 2, 3 or 0 on a selected task on Tasks, or filter and bulk-set it in a project. Each change edits one letter in the file.
- **Start date:** `start:2026-11-25` (also todo.txt `t:`, Obsidian Tasks `🛫`, Dataview `[start:: ]`, and `start:` in a task note) keeps a task out of Overdue, Today and the weekly review until that day. Its row says "starts Dec 1", and it waits in a collapsed **Starts later** group by date. Quick add takes `start:mon`.
- **Status on a checkbox line:** `status:doing` or `status:waiting` on an inline task, like `due:`. It shows as a chip (also while typing, with `status:` offering the values) and in status groups, bulk Set status sets it, and ticking the box (done) removes it.
- **A task line as its own note:** on a checkbox line, "Make this its own task note" (in the Tasks pane, on a right-click of the line in the editor, by typing `/tasknote` at the end of the line, or as "Make this task line its own task note" in the Go to palette with the cursor on the line) creates `tasks/<title>.md` (in the project's `tasks/` folder when the note is in a project) with the line's `due:`, `@people`, `#tags` and status, a `created` date and `source: "[[Note]]"`, and replaces only that line with `- [ ] [[Task note]]`. The task note's `status` is the task's state and the line's checkbox mirrors it: tick either one, or tick it in another program and check for changes, and both follow, whichever was changed last, with the exact lines shown (a tie follows the task note). Tasks lists it once, and the task pane says where it came from (`From Note › Heading`). Renaming either note in the app rewrites the link, and a `source:` link to a note that is gone shows in Vault health as a broken link.
- **When a task was finished:** ticking records `done:2026-11-23` on the line (`completed:` in a task note) and reopening removes it; Done per week uses it instead of an estimate.
- **Repeating tasks:** `rec:1w` (or `rec:+3d` from the day finished) on a checkbox line, or `repeat: weekly` in a task note. Finishing one makes the next, shown in the readout and undone by unticking. Quick add reads `every monday`, `every 2 weeks`, `daily`. Obsidian's 🔁 is read.
- **Pinned on Home:** pinned notes (⋯ More, Pin to top) are on a Pinned card on Home.
- **Ticking** a box changes one character (and adds the date it was done) in the file and shows the exact before and after lines.
- **New task form:** + New > Task, and + Task on a project page (project fixed, you stay on the page), take a task line with `(A)`, `@people`, `#tags` and `due:` as well as a priority list, due-date picks, people and tags fields.
- **Every task is its own note** (`tasks/<title>.md`, or inside its project), so it has room for details,
  and it shows in Tasks and your Inbox.
- **+project on a task line:** a checkbox line can name its project with `+name` (the todo.txt convention), whatever note it is in. Typing `+` on a checkbox line offers your projects, and the name shows as a chip. The task is listed in that project (its Tasks list, page, next action, portfolio counts) as well as in its own note's project, and "Make this its own task note" files the new note there. The name has to be a project's title, folder or file name (hyphens for spaces); `+3d`, `rec:+1w` and `C++` are not projects.
- **One-line quick add:** `Call Dana +Website @dana #launch due:tomorrow`. Natural dates (`today`,
  `tomorrow`, `mon`, `next-week`, `+3d`), a preview before you save, and type-ahead for people, tags
  and projects, and `due:` day words. A date in plain words at the end of the line works too: `Call Dana
  tomorrow`, `Send report next fri`, `Renew in 3 days`, `Pay rent end of month` (an explicit `due:`
  wins). Every task gets a created date.
- **Projects:** a hub per project built for hundreds of tasks: the filters panel (with a project list), tabs (Tasks, Board,
  Notes, Activity), grouping by due date, status, person or tag, a status column,
  bulk changes with a preview and Undo, and a sortable portfolio table. A project is a folder with an `index.md`; notes elsewhere
  belong to it when their `project:` names it. Notebook projects (`active`, `sortOrder`) still work.
- **Uniform fields without requiring them:** frontmatter is read tolerantly; Vault health has a **Fields to tidy** check that offers one-line
  fixes to the standard field names and values (each changes one line in one note when you press it, or Fix all).
- **Web links:** a web address in a note is a link (bare, `<angle>` or `[text](https://…)`); clicking it opens a new tab and nothing is added to the file. Exports and printed pages open links in a new tab too.
- **Notes:** click a link in a note to go to it (or to create it, if it does not exist yet); hide the list and details panes to use the whole window on a wide screen (a Hide button in each panel, or the Notes list and Details buttons; an edge tab brings a hidden panel back).
- **Note kinds:** an icon beside each note in the list says what it is: project (folder), person (head), task (tick box), meeting (speech bubble), journal (calendar) or note (page), read from its `type`, fields or folder.
- **Tasks as a table:** on a wide screen the tabs, search and View share one line; quick add is the first row of the table (on All tasks); and each task is one line of task, project, who and due, with the full title in the tooltip. The count tiles are gone from the top (the filters panel has the same counts, and small pills appear if you fold it). A task open beside the list gets a wider editor, and the table keeps Task and Due while it is open. A phone keeps its layout, and View ▸ Detailed rows brings the longer rows back.
- **The details panel in tabs:** beside a note, Properties (with Contents), Links (what links here, with the line each mention sits on, and a meeting's topics) and History (with Compare and Restore) are three tabs, and Links and History show a count. A long list of people shows the first four and "+N more".
- **Frontmatter slips:** a missing space after a colon (`series:Weekly`) no longer makes the whole frontmatter unreadable. The note is read as intended, the Properties panel names the line, and "Add the missing space" fixes it. `series:` offers the recurring meetings you already have.
- **A calmer editor:** a note's frontmatter shows in full when the note opens, under a bar that folds it into one line (`Properties · meeting · 2026-11-30 · transformhj · 7 people · #meeting`) when pressed and opens it again when pressed again. It never folds or opens by itself when you click away, and each note remembers how you left it (the Tasks pane, which is small, starts folded). X-ray shows everything. The tools in the editor header (Undo, Redo, Notes list, Details, Focus) are one small group of icon buttons, with ⋯ More beside them. Text stops at about 100 characters a line on a wide screen, since that reads faster, and is kept at the left so the title, the Properties line and the text share one edge (the editor has no inner card and fills the pane); tables and pictures keep the full width, and ⋯ More has "Let text fill the width" to turn it off.
- **Notes:** reopens where you left off, or shows a home with pinned, modified-today and recent notes.
  One live editor where `- [ ] ` becomes a checkbox as you type; Ctrl/Cmd+B and Ctrl/Cmd+I bold and italic the selection. X-ray (in ⋯ More, or Ctrl/Cmd+Shift+X) shows raw
  markdown, focus mode hides the noise (Details and Notes list still open over the note), and a properties panel edits frontmatter. A button adds
  default frontmatter to a note that has none. Autosave, Undo and Redo, version history with restore,
  and delete to a trash you can restore from.
- **Move, duplicate, pin:** move a note to another folder with a preview of the links it fixes and an
  Undo, duplicate it, or pin it to the top. They live in a **⋯ More** menu on the note and in a
  right-click or long-press menu in the list.
- **Comments:** `<!-- a note to yourself -->` shows quietly in the editor and is left out of copies and exports.
- **Copy file path:** beside a note's path (and in ⋯ More), copies its full path on your computer (you tell the app where the folder is once; browsers cannot know), its Dropbox path, or the path inside the folder.
- **Quick note:** one click (on the Notes page, Home or **+ New**) or Alt+N (Option+N on a Mac) makes a note titled with the date and time, ready to type; tag it later. The list on the left of the editor is only for finding notes, so it has no create button.
- **Go to… and quick keys:** Ctrl/Cmd+P finds a note by a few letters, adds a task from a typed sentence (`Call Dana @dana due:friday`), creates a note, or runs an action
  ("move kick"). It also searches inside your notes and tasks: under its own results it lists the first three that mention what you typed
  (the same matching as Search, so `tag:launch` works) and a row that opens them all in Search. F2 renames, Ctrl/Cmd+Shift+M moves, Ctrl/Cmd+Shift+X toggles X-ray.
- **Paste images:** paste a screenshot or drop an image into a note; it is saved in `_attachments/`, linked
- **The Notes list, four ways:** each note is one line (the full title is in the tooltip), and a sort menu under the filter box arranges the list by **Folders**, **A to Z**, **Changed** or **Type**, with the folder (or the time) on each row in the flat views, a note count, "Show N more" paging (100 at a time, 300 in Folders), and the choice remembered in this browser. The filter works in every view.
- **Reload reopens your service:** if Dropbox or OneDrive was the open vault, a reload opens it again without a click. Change folder or service (or opening a folder) clears that.
- **Change folder or service:** the header's ⋯ menu (the More tab on a phone) has **Change folder or service…**, which goes back to the first screen to open another folder, Dropbox, OneDrive or the sample vault. Nothing is closed or signed out.
- **Moved pictures:** in Vault health, Missing images offers "Point to …" when a picture was moved outside the app and exactly one unused file has the same name. Only the link's address changes.
- **Weekly review, step by step:** four steps (Triage, Overdue, Waiting on, Plan the week), each opening with what it wants and how many are left. Tasks are cards with a labelled Move to line (Tomorrow, Next week, any date) and quiet Done / No date links; what you handled collapses to a line with Undo, and an empty step says All caught up.
- **File name and title:** when a note's written `title:` and its file name say different things, a notice offers **Rename the file to “…”** (Rename opens with that name ready) or **Keep it**. Matching in spirit (case, spaces, hyphens) is not flagged, nor is a project's `index` note. Nothing is renamed on its own.
- **Contents:** a note with two or more headings gets a Contents list in the side panel, under Properties. Click a heading to jump to it; **Hide** folds it away. It updates as you type and never writes to the file.
- **Tables:** type `/table` at the start of a line and it asks how many columns and rows (a hover grid or two boxes; a header row is always included). A markdown table is drawn as a real table and edited as one: click a cell and type. Tab and Shift+Tab move between cells (Tab in the last cell adds a row), Enter moves down (in the last row it adds one), Shift+Enter is a line break in the cell, and Escape leaves. A toolbar appears above the table you are in with + Row, + Column, Delete row, Delete column, Left, Center and Right alignment, B, I, code, Link and **Show markdown**. A cell holds any inline markdown (bold, italic, code, links, `[[links]]`): you edit its plain text and it is drawn formatted when you leave it. Only the lines of that table are rewritten, a row you did not change keeps its own text, a typed `|` is written `\|`, and a table with a row that has more cells than its header is left as text so nothing is lost. X-ray shows the raw text.
- **Priority on any note:** the Properties panel has a Priority list (None, A, B, C; any other letter already in the note is kept) and a **+ Priority** button. Only the `priority:` line changes. In the editor, `priority:` offers A, B and C.
- **Take your notes out:** ⋯ More has Copy as formatted text (pictures included), and Print or save as PDF. The copy leaves out the frontmatter and the #tags, @people and due: markers. Moving or renaming a note keeps its version history.
- **Insert image…** (⋯ More) picks an image file, for phones where pasting one is awkward.
  relative to the note and shown inline.
- **Type-ahead:** `[[` links, `#` tags, `@` people, `due:` days and frontmatter values while you type. A company you have used before is offered in the New person form and after `company:` in a note, written as it was before (capitals and spaces kept).
- **People on any note:** the Properties panel has a People row beside Projects: type a name (spaces are fine), pick from the people you already have, add or remove with one click. Only the `people:` line changes.
- **Projects on any note:** add a note to one or more projects from its properties, and it shows on
  each project's dashboard with its tasks.
- **Search:** words plus `tag:`, `folder:`, `type:`, `is:open`, `due:`, `@person`, `modified:` and
  `created:`, with "Modified today" chips and a recent-notes list.
- **Explore connections** (the ⋯ menu, or the Explore switch at the top of Search): related notes (shared tags, links, project, similar text) and a graph.
- **Templates:** markdown files in `.plainfile/templates/`, with questions, date variables and a
  cursor position. Built in: Quick note, Task, Project, Meeting (people and project), Journal, Person. A note with a title of your choosing is made from Go to…: type its name and choose New note.
- **Rename and links:** renaming a note rewrites every link to it, with a preview. Renames made
  outside the app are detected and offered as a one-click fix.
- **Vault health:** broken links, duplicates, orphans and unused attachments, with one-click fixes.
  It never blocks your work.
- **Fast reopening:** a saved copy of the parsed notes (only a cache) means a big folder, local or Dropbox, reads
  only what changed. Dropbox rescans ask just for the changes.
- **Big folders:** a progress bar with counts and a Cancel button while a large folder is read.
  Files that cannot be read are skipped and listed, so one bad file never blocks the folder.
- **A strict Content Security Policy:** the page runs scripts from its own site only (no inline scripts, no eval, nothing loaded from elsewhere) and can connect only to its own site, Dropbox and Microsoft (sign-in, Graph and OneDrive's download and upload hosts). A browser test uses every screen under it and fails if anything is blocked; a unit test checks that every address the cloud code uses is allowed.
- **OneDrive:** open a vault stored in OneDrive (personal, or work or school) from any browser. Files go only between your browser and Microsoft, sign-in uses PKCE with no server, writes are sent with OneDrive's own revision (`If-Match`) so another device's edit is never overwritten, and large images are uploaded in pieces. A browser sign-in lasts a day, then it asks you to sign in again. The card shows once the site has a registered app (see [ONEDRIVE.md](ONEDRIVE.md)). Google Drive is not built (see [GOOGLE-DRIVE.md](GOOGLE-DRIVE.md)).
- **Dropbox:** open a vault stored in Dropbox from any browser. Files go only between your browser and
  Dropbox, sign-in uses PKCE with no server, and writes are checked against Dropbox revisions.
- **Install it:** works as an app on desktop and phone, and opens offline after the first visit.

Opening a local folder needs Chrome, Edge, Brave or Opera (desktop or Android). In any other browser,
including Safari and iPhone, **connect Dropbox** instead (see below), or try the sample vault. The app has no server and no accounts, and nothing leaves your
device.

The previous app, Notebook, is preserved at commit
[`76ac8ba`](https://github.com/adambeltz2/tendfile/tree/76ac8bab2b96dbd24463fea5f825702dc1c3a441).
Design mockups are in [`mockups.html`](mockups.html).

## What exists so far (checklist)

| Piece | File |
|---|---|
| Storage interface (browser, server and in-memory all implement it) | `src/storage.ts` |
| Parser: frontmatter, inline tasks, tags, links, embeds | `src/parse.ts` |
| Index: incremental scan, link resolution, back-links, rename detection | `src/index.ts` |
| Today view and search operators | `src/query.ts` |
| Safe checkbox and status write-back | `src/writeback.ts` |
| Vault health checks | `src/health.ts` |
| Folder storage and CLI | `src/node-storage.ts`, `src/cli.ts` |
| Browser folder access (File System Access API) | `src/fsa-storage.ts`, `web/handle-store.ts` |
| Browser app: shell and screens (Tasks, Projects, Notes, Search, Health, New menu) | `web/main.ts`, `web/today.ts` (quick add and the selected-task panel), `web/project.ts`, `web/notes.ts`, `web/search.ts`, `web/health.ts`, `web/newmenu.ts` |
| Live editor | `web/editor.ts` |
| Rename screen | `web/rename.ts`, `src/rename.ts` |
| Dropbox storage and sign-in | `src/dropbox-storage.ts`, `src/dropbox-auth.ts`, `web/cloud.ts` |
| OneDrive storage and sign-in | `src/onedrive-storage.ts`, `src/onedrive-auth.ts`, `web/cloud-onedrive.ts` |
| Move and duplicate notes | `src/move.ts`, `web/move.ts`, `web/menu.ts`, `web/palette.ts` |
| Templates, quick add and its one-line parser, link fixes, frontmatter edits | `src/templates.ts`, `src/capture.ts`, `src/quickline.ts`, `src/fixes.ts`, `src/frontmatter.ts` |
| Projects and the project dashboard | `src/projects.ts` |

Next: a small local server as a fallback for browsers that cannot open a folder.

**Install it:** in Chrome, Edge or Safari use the install button in the address bar (or
"Add to Home Screen" on a phone). It then opens in its own window, and the app itself
opens offline after the first visit.
