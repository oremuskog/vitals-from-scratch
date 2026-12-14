# AI usage

This file lists the AI tools I used on this project and what for.

## Tools

| Tool | Used for |
|---|---|
| Claude (Anthropic) | Architecture review, debugging help |

## What I used AI for

| Area | How AI helped | What I did myself |
|---|---|---|
| Architecture | Discussing the options for zero data loss (QoS levels, persistent sessions, outbox pattern) | Chose the final design and checked each guarantee with a test |
| MQTT ingestion | Explaining how mqtt.js sends the PUBACK for QoS 1 messages and how to delay it until after the database commit | Wrote and tested the ingestion flow; checked the behaviour by stopping the API, the database and the broker |
| Database | Reviewing the migration and the indexes | Wrote the schema and the idempotent insert (`ON CONFLICT DO NOTHING`) |
| Outbox | Reviewing the publisher for race conditions (`FOR UPDATE SKIP LOCKED`) | Integrated it with alerts, real-time push and commands |
| Front end | A first version of the Web Audio alarm pattern | Adjusted the sound, wrote the state reducers and their tests |
| Tests | Suggestions of failure scenarios worth testing | Wrote the end-to-end tests and fixed the timeouts for my machine |
| Debugging | Help with environment issues (Docker on Windows) | Applied and verified the fixes |

## What I did not delegate

- The final architecture decisions and trade-offs.
- Running and checking every failure scenario by hand (API, database and broker stopped, duplicates, malformed messages).
- Reviewing every line before committing it.