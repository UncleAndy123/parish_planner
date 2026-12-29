# Parish Planner

Works out who speaks where, so you don't have to.

If you have a list of guest speakers, a handful of churches, and a spreadsheet that gives you a headache, this is for you. It shares the visits out fairly, keeps speakers away from their own church, and won't send someone back to a place they've just been.

![The schedule, with a row for each month and a column for each church](docs/screenshot.png)

## Getting it

Go to the [latest release](https://github.com/UncleAndy123/parish_planner/releases/latest) and download one of these:

- **parish-planner.exe** if you're on Windows. Double-click it and it opens in its own window.
- **parish-planner.html** if you're on a Mac, on Linux, or just prefer your web browser. Double-click that instead.

They're the same app. Neither one needs installing, and both work without internet.

Windows may say it "protected your PC" the first time you open the exe. That's because the file isn't signed, which costs money every year. Click **More info**, then **Run anyway**. If that makes you uneasy, or your workplace blocks it, use the html file.

## Setting it up

It opens with made-up names so you can poke around first. When you're ready to put in the real ones:

1. **Churches.** Click Edit to rename the samples, and add or remove churches until the list is right. For each one, pick which Sunday they like and how often they want a guest. If a church has one every four months, you can also choose which months.
2. **Speakers.** Open "Paste a list of speakers" and paste them in, one per line, with their home church after a comma:

   ```
   John Smith, Cedar Grove
   Dave Miller, Fairview
   ```

   Then click **Replace the list**. This clears out the sample visits as well.
3. **Past visits.** If you know who went where over the last year or so, add it here. The more it knows, the better it does at not repeating itself. You can paste these too: `2026-05-03, Cedar Grove, John Smith`
4. Check the rules at the top of the page, then click **Generate schedule**.

Click Edit next to a speaker's name to fine-tune things for him:

- **Share of visits.** Everyone starts at 1. Set someone to 2 and he'll go out about twice as often as the rest; set him to 0.5 and it's about half. Handy for a senior man who should be heard more, or someone who's easing back.
- **Most visits in a year**, if he has a firm limit.
- **Churches he doesn't visit** and **months he's away**.

## When things change

They will. Click any name on the schedule to see who else could go. Anyone who'd break a rule is in red, with the reason. You can still pick him if you know better.

Anything you choose by hand gets **locked**, shown by a gold line. The app leaves locked visits alone.

**Somebody can't make it?** Click his name and pick someone else.

**Speaker going to a wedding or funeral at one of the churches?** Put it under **Other events**. He won't be sent to that church for a couple of weeks either side. If he was already down to go, that visit turns red.

**Red or empty spots?** Click **Fix open and red spots**. It sorts those out and leaves everything else as it was.

> Once you've handed a schedule out, don't click **Generate schedule** for those same months. It reshuffles everything that isn't locked. **Fix open and red spots** is the one you want.

## Planning the next year

Change **First month** to the month after your current schedule ends, then click **Generate schedule**. The old schedule moves to Past visits, and the new one takes it into account.

## Please make backups

Your schedule is saved on your computer as you work, but only there. If the computer dies, so does the schedule.

Every so often, go to **Save and share** and click **Download backup**. Keep the file somewhere safe. The same file moves your schedule to another computer, or from the html version to the exe. The two don't share data on their own.

If two people look after the schedule, let one person make the changes and send the other a backup. There's no live sharing.

**Download schedule** gives you a plain list of dates, churches and speakers that opens in Excel.

## Questions that come up

**Why are some spots empty?**
Nobody could go without breaking a rule. Try shortening "Months before returning to a church" or "Weeks between a speaker's visits", or fill the spot by hand.

**Why does one speaker go out more than another?**
It evens things out as well as it can, but home churches, months away and past visits all get in the way. Check his share of visits too. A difference of one or two is normal.

**Does it think about driving distance?**
No. If somewhere is too far for someone, edit the speaker and tick that church under "Churches this speaker doesn't visit".

**How do I update to a newer version?**
Download a backup, then replace the old file with the new one. The exe picks up where you left off. With the html file, restore your backup if the schedule isn't there.

## Working on the code

The whole app is one file, `index.html`. [AGENTS.md](AGENTS.md) explains how it works and what to watch out for. Found a problem? [Open an issue](https://github.com/UncleAndy123/parish_planner/issues).
