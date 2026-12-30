# Nestwise

A shared cleaning planner for two phones. Chores repeat every N days/weeks/months, optionally only in
chosen months; a bar fills as each one comes due. Log who did it and how long it took (or time it),
skip or snooze chores, and see a weekly report.

## 1. Create the database (Supabase, free)

1. Sign up at supabase.com → **New project** (name: nestwise, pick the nearest region).
2. **SQL Editor → New query**: paste all of `supabase/schema.sql`, click **Run**.
   (`schema.sql` already includes vacation mode. A project set up before vacation mode needs `supabase/vacations.sql` run once.)
3. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up".
4. **Authentication → Users → Add user → Create new user**: add an account (email + password) for
   each of you. Tick "Auto confirm user".
5. **Project Settings → API**: copy the **Project URL** and the **anon public** key into `config.js`.

## 2. Put it online (free)

Any static host works, as long as it serves over https. Two easy choices:

- **Netlify Drop**: go to app.netlify.com/drop and drag this whole folder onto the page.
- **GitHub Pages**: push this folder to a repo → Settings → Pages → deploy from the main branch.

## 3. Install on each Android phone

Open the site in Chrome → menu ⋮ → **Add to Home screen / Install app**. Sign in with your own account,
enter your name once, and you're set. Changes show up on the other phone within a second or two.

## How scheduling works

- **Due date** = last done + the repeat interval (or the "last done (roughly)" date for new chores).
- **Active months**: outside them the chore rests and is hidden from To do. When its season starts it
  becomes due right away, then repeats normally.
- **Skip this time** resets the bar without counting toward the report.
- **Snooze** hides a chore until a date (e.g. "until May"); it becomes due on that date.
- **Timer**: start it from a chore, stop when finished, and the minutes are logged. You can save the
  time as the chore's estimate, and the chore shows the average of all timed runs.
