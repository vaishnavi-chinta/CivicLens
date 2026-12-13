# CivicLens

Run `npm install` and `npm run dev` from this folder. Use `npm run lint`, `npm run build` and `npm run preview` for verification.

Open the citizen portal and register a demo account, or select demo citizen access. Submit a report with a small photo, then open the authority workspace through demo authority access. Assign a maintenance team, record a repair and resolve the complaint. Sign back in as the same citizen to see the updated complaint. The seeded Park Avenue history provides an immediate example of recurring failures.

Demo accounts, incidents, photos, repairs and inspection outcomes persist in the current browser. Use sample credentials and photos. The demo authority entry is intentionally open and browser-local role checks are for navigation. Production requires backend auth and authorization, durable storage and a confirmed API contract.

The storage adapter and configurable `VITE_API_BASE_URL` are in `src/memory.js`. Demo mode performs no network requests. Wire the adapter to the teammate's contract when it is available. Photo size is capped at 700 KB per image to limit browser storage usage.

A related incident has the same category at the same location or within 75 m. Nearby associations are possible matches. The recurrence interval uses the latest eligible completed repair, preferring the same location. The hotspot map plots longitude and latitude without external tiles. Inspection recommendations use visible reporting, recurrence and aging rules and support human review.

