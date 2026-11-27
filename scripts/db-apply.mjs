// npm run db:apply: runs supabase/schema.sql against your Supabase database in one transaction,
// so it either all works or nothing changes. Needs SUPABASE_DB_URL in .env.local
// (Supabase dashboard → Connect → "Session pooler" connection string, with your database password).
import { readFileSync } from "node:fs";
import pg from "pg";

function readEnv(file) {
    try {
        return Object.fromEntries(
            readFileSync(file, "utf8")
                .split(/\r?\n/)
                .filter((line) => /^[A-Z_]+=/.test(line))
                .map((line) => {
                    const at = line.indexOf("=");
                    return [
                        line.slice(0, at),
                        line
                            .slice(at + 1)
                            .trim()
                            .replace(/^["']|["']$/g, ""),
                    ];
                }),
        );
    } catch {
        return {};
    }
}

const connectionString =
    process.env.SUPABASE_DB_URL ?? readEnv(".env.local").SUPABASE_DB_URL;
if (!connectionString || connectionString.includes("[YOUR-PASSWORD]")) {
    console.error(
        "SUPABASE_DB_URL is missing from .env.local (or still has [YOUR-PASSWORD] in it).\n" +
            "Supabase dashboard → Connect → Session pooler → copy the URI, put your database password in it.",
    );
    process.exit(1);
}

// postgresql://user:password@host:port/database, split by hand so a password with # @ / ? etc.
// in it works without URL-encoding (the password is everything between the first ":" after the
// user and the last "@").
function parseConnection(value) {
    const match =
        /^postgres(?:ql)?:\/\/([^:]+):(.*)@([^@:/]+)(?::(\d+))?\/([^?]+)/.exec(
            value,
        );
    if (!match) {
        console.error(
            "SUPABASE_DB_URL doesn't look like postgresql://user:password@host:port/postgres",
        );
        process.exit(1);
    }
    const [, user, password, host, port = "5432", database] = match;
    return { user, password, host, port: Number(port), database };
}

const connectionConfig = () => ({
    ...parseConnection(connectionString),
    ssl: { rejectUnauthorized: false },
});

const sql = readFileSync("supabase/schema.sql", "utf8");
const client = new pg.Client(connectionConfig());

try {
    await client.connect();
    await client.query("begin");
    await client.query(sql);
    await client.query("commit");
    // Ask the API to pick up new tables and columns straight away.
    await client.query("notify pgrst, 'reload schema'");
    console.log("✓ supabase/schema.sql applied.");
} catch (error) {
    await client.query("rollback").catch(() => {});
    console.error(
        "✗ Nothing was changed. The database said:\n ",
        error.message,
    );
    process.exitCode = 1;
} finally {
    await client.end();
}
