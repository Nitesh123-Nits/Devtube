## In one minute

- On **31 January 2017**, while fighting database load caused by spammers and a **replication lag** problem, a GitLab engineer accidentally ran a delete command on the **primary** database server instead of the secondary, wiping about **300 GB** of production data.
- When they turned to backups, they discovered that **none of their backup and replication methods worked reliably**. They restored from a **staging snapshot taken about 6 hours earlier**, permanently losing six hours of database data (projects, issues, comments, users).
- GitLab was **radically transparent**: a public live doc, a YouTube live stream of the recovery, and a detailed postmortem.

## What happened (simplified)

1. **Spam attack**: spammers were creating snippets, increasing database load and causing lockups.
2. **Replication lag**: the secondary database (db2) fell far behind the primary (db1), and replication eventually stopped.
3. The engineer worked to rebuild replication: wipe db2's data directory and re-sync from db1 using `pg_basebackup`, which kept failing or hanging.
4. Late at night, after many attempts, the engineer decided to remove the (supposedly db2) data directory again, but ran the command in a terminal **connected to db1, the primary**. They noticed within seconds and stopped it, but around **300 GB** was already gone; only a few GB remained.
5. Recovery began, and the backup problems surfaced.

## The backup failures

GitLab had several layers of protection on paper. In practice:

- **Regular `pg_dump` backups** to S3 were **silently failing**: they used the wrong PostgreSQL version's tools (9.2 binaries against a 9.6 database), producing tiny or empty files.
- **Failure notifications** were sent by email but were **rejected** (DMARC), so nobody saw the errors.
- **Azure disk snapshots** were not enabled for the database servers.
- **Replication** was the thing that had just broken.
- What saved them: an **LVM snapshot** taken about 6 hours earlier, made manually by an engineer to copy data to **staging**. They restored from it. Copying the data took many hours because staging used slow disks.

GitLab.com was down for about **18 hours**; roughly **5,000 projects, 5,000 comments and 700 new user accounts** created in that window were lost. Git repositories and wikis were not affected (they're stored separately).

> **Key idea:** "A backup you haven't restored is not a backup." Untested backups fail exactly when you need them.

## The transparency

- They tweeted the problem immediately.
- They opened their **incident Google Doc** to the public.
- They **live-streamed** the recovery on YouTube.
- They published a detailed postmortem with root causes and action items, and publicly supported the engineer (blameless culture).

Many in the industry praised this, and it became a reference for honest incident communication.

## Root causes and improvements

GitLab's postmortem used the "**5 whys**" method and listed improvements, including:

1. **Backups**: monitor that backups succeed (and are of plausible size), and **regularly test restoring** them (later automated restore testing).
2. **Alerting**: make sure failure notifications reach people (don't rely on email that might bounce).
3. **Replication**: better tooling and documentation for re-syncing replicas; upgraded procedures.
4. **Human factors**: make the server you're connected to obvious (shell prompts showing hostname and role, e.g. a production prompt in red); avoid risky manual commands late at night when tired; add safety checks to destructive operations.
5. **Recovery speed**: faster disks and procedures for restoring data.
6. **Ownership**: clear responsibility for the backup system.

## Lessons

1. **Test restores regularly**; automate it.
2. **Monitor backups for success *and* size.**
3. **Make destructive commands hard to run by accident**: confirmation, clear prompts, two-person rule for production data operations.
4. **Fatigue causes mistakes**: hand over long incidents.
5. **Several "independent" protections can share hidden weaknesses.** Verify each one works.
6. **Transparency builds trust** when things go wrong.

## Use it in your Spring Boot services

1. **Automated restore drills**: a scheduled job restores the latest backup into a scratch database, runs sanity queries (row counts, latest timestamps) and alerts on failure.
2. **Backup monitoring**: alert if the newest backup is too old or suspiciously small.
3. **Point-in-time recovery**: enable WAL archiving or binlog retention (managed databases like RDS/Aurora support PITR); test it.
4. **Production safety**: separate credentials and roles for production, read-only access by default, coloured prompts, and guarded migration tools (Flyway/Liquibase with reviewed scripts, no manual DDL).
5. **Soft deletes and delayed replicas** for extra safety against accidental deletes.

## Interview angle

**Q: What went wrong in the GitLab 2017 incident beyond the accidental delete?**
All backup mechanisms had silent problems (pg_dump version mismatch, failure emails bouncing, snapshots not enabled), so recovery depended on a manually taken staging snapshot, losing about 6 hours of data.

**Q: How do you make sure backups actually work?**
Automate regular restore tests into a separate environment with data validation, monitor backup freshness and size, and make sure alerts reach on-call reliably.
