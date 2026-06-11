# Project brief

> MBAi Vibecoding Workshop · participant brief · generated 2026-06-06

## Shape
Family: **Dashboard** — Patterns for decisions.

Why this shape fits: I need a streamlined way to keep track of my clinical activities and billing data to make informed decisions about the kind of work I choose.

## Friction — the problem this app actually solves
Doctors struggle to keep track of their hours of work, type of task, and associated remuneration because there is no centralized place to collect all of these data.

Currently, a manual spreadsheet is the only way to painstakingly collect this information and then generate pivot tables and the like to display the data.

With a simple dashboarding app to easily enter and display this information, doctors can make better decisions about time management that will support the revenue of their practice. Most clinicians do not track this at all because it is so laborious.

## Win — who uses it and what's concretely different
Just me, on my iphone, at the end of each working day.

After looking at the app, I will know my hours of work for the week, the type of work (clinical, academic, administrative), the total remuneration for that work and the hourly rate. I will be able at a glance to be able to make an informed choice about future work to optimize revenue.

The app must surface weekly and hourly revenue by type of work, and compare it to past performance.

## Memory — what the app remembers between sessions
Remember:
- date
- task name
- location
- start time
- end time
- type of work
- if clinical, surgical service and surgeon
- trainee present
- scheduled day or on-call
- on-call stipend amount
- non-insured revenue amount
- whether qualified for weekday sessional stipend and amount
- OHIP revenue
- AFP points (1 point = $100)

Relationships:
- every day has at least one task, and may have many
- every task has a date, start time, and end time
- not every task has an associated revenue amount
- weekday sessional stipends are only payable monday to friday
- weekday sessional stipends are paid at $440 for 7.5 hours plus, and $220 for less than 7.5 hours of clinical work only
- weekday sessional stipends are only paid for in-hospital work
- not every task has a trainee present
- trainees can be student, resident or fellow
- every on-call shift has an associated on-call stipend

Do not remember:
- filters
- sort order

## Scope
**Dream (someday, everything):**
Full clinical time planning and revenue management environment for physicians to track and optimize scheduling and revenue.

**Workshop Build (the MVP — what ships by end of Session 3):**
- Add time and revenue details for a task
- Show daily, weekly, and monthly summaries of revenue by category and time spent by category
- Email a monthly summary of time and revenue for decision support

**Next Expansion (the single most logical add-on after the workshop):**
Weekly insights based on data entered

## Hand-off — my context + questions for you, the agent
I'm a beginner - use the simplest possible stack and explain each step in plain English before you do it. No paid services for v1. Must work on iPhone 15.

Before you write any code, please answer:
- What assumptions are you making that I didn't tell you?
- What's the simplest possible version of this - can we cut any features further?
- What part of this is going to be hardest, and why?
- What stack would you recommend, and why?

---

**Instructions for you, the agent.** Read this brief end to end before doing anything else. Then, before you plan anything, interview me one question at a time — in plain English, about what the app does and how it feels, not the tech — until you're about 95% sure what I want the first version to be; let me answer "I don't know, you decide" on any question, and play back what you heard before planning. Once I confirm, produce your plan in writing — the assumptions you're making, the simplest version you can ship, the part that's going to be hardest, and the stack you recommend. Do not edit any files until I approve that plan.
